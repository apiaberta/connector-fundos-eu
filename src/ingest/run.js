import { UPSERT_BATCH_SIZE } from '../config.js'
import {
    EuBeneficiary,
    EuEntity,
    EuParticipation,
    EuProject,
    IngestRun,
    StatsSnapshot,
    STATS_ID
} from '../db/models.js'
import { fetchDataset, pickResource, resourceChecksum, resourceDownloadUrl } from '../dadosgov.js'
import { cell, headerIndex, iterateXlsxRows } from '../lib/xlsxStream.js'
import { TIPO_INDIVIDUAL } from '../lib/privacy.js'
import { SOURCES } from '../sources.js'
import { downloadToFile, localPathFor } from './download.js'
import {
    mapPrrEntidade,
    mapPrrProjeto,
    mapPt2020Beneficiario,
    mapPt2020Operacao,
    mapPt2030Entidade,
    mapPt2030Operacao
} from './map.js'

let ingestLock = false

export function isIngestRunning () {
    return ingestLock
}

export function resetIngestLock () {
    ingestLock = false
}

function logLine (log, obj, msg) {
    if (log?.info) log.info(obj, msg)
    else console.log(msg, obj || '')
}

function logError (log, obj, msg) {
    if (log?.error) log.error(obj, msg)
    else console.error(msg, obj || '')
}

async function lastSuccess (recurso) {
    return IngestRun.findOne({ recurso, estado: 'ok', skipped: { $ne: true } })
        .sort({ finished_at: -1 })
        .lean()
}

function participationKey (part, anonSeq) {
    if (part.classified?.anonimizado || !part.classified?.nif) {
        const id = part.classified?.nif || part.classified?.identificador_invalido || `anon-${anonSeq}`
        return `${part.fonte}|${part.codigo_operacao}|${id}|${part.papel || ''}|${part.classified?.anonimizado ? anonSeq : ''}`
    }
    return `${part.fonte}|${part.codigo_operacao}|${part.classified.nif}|${part.papel || ''}`
}

async function flush (Model, ops) {
    if (!ops.length) return
    await Model.bulkWrite(ops, { ordered: false })
    ops.length = 0
}

function projectOp (doc, now) {
    return {
        updateOne: {
            filter: { fonte: doc.fonte, codigo_operacao: doc.codigo_operacao },
            update: { $set: { ...doc, synced_at: now } },
            upsert: true
        }
    }
}

function participationOp (doc, now) {
    return {
        updateOne: {
            filter: { chave: doc.chave },
            update: { $set: { ...doc, synced_at: now } },
            upsert: true
        }
    }
}

function beneficiaryOp (doc, now) {
    const filter = doc.nif
        ? { fonte: doc.fonte, nif: doc.nif }
        : { fonte: doc.fonte, identificador_invalido: doc.identificador_invalido, nif: null }
    const update = {
        $set: {
            fonte: doc.fonte,
            periodo: doc.periodo,
            nif: doc.nif,
            nome: doc.nome,
            tipo: doc.tipo,
            nif_valido: doc.nif_valido,
            identificador_invalido: doc.identificador_invalido,
            synced_at: now
        }
    }
    if (doc.nome) update.$addToSet = { nomes: doc.nome }
    return { updateOne: { filter, update, upsert: true } }
}

function toParticipationDoc (part, anonSeq) {
    const c = part.classified
    return {
        chave: participationKey(part, anonSeq),
        fonte: part.fonte,
        periodo: part.periodo,
        codigo_operacao: part.codigo_operacao,
        nif: c.nif,
        nome: c.nome,
        tipo: c.tipo,
        nif_valido: c.nif_valido,
        identificador_invalido: c.identificador_invalido,
        papel: part.papel || null,
        percentagem: part.percentagem ?? null,
        principal: part.principal ?? null,
        montante_aprovado: part.montante_aprovado ?? null,
        montante_ue: part.montante_ue ?? null,
        montante_pago: part.montante_pago ?? null,
        concelho: part.concelho ?? null,
        programa: part.programa ?? null,
        recurso: part.recurso
    }
}

async function parseResource (source, filePath, { log, runStarted }) {
    const counts = {
        linhas: 0,
        projetos: 0,
        participacoes: 0,
        beneficiarios: 0,
        anonimizados: 0,
        nifs_invalidos: 0
    }
    const projectOps = []
    const partOps = []
    const benefOps = []
    const seenBenef = new Set()
    let header = null
    let index = null
    let anonSeq = 0
    const now = runStarted
    const concelhosByProject = new Map()

    for await (const row of iterateXlsxRows(filePath, { sheetName: source.sheetName || undefined })) {
        if (!header) {
            header = row.map(v => String(v ?? '').trim())
            index = headerIndex(header)
            continue
        }
        if (row.every(v => v === '' || v == null)) continue
        counts.linhas += 1

        if (source.kind === 'pt2020-operacoes' || source.kind === 'mar2020-operacoes') {
            const mapped = mapPt2020Operacao(row, index, source)
            if (!mapped) continue
            projectOps.push(projectOp(mapped.project, now))
            counts.projetos += 1
            const part = mapped.participation
            if (part.classified.anonimizado) {
                anonSeq += 1
                counts.anonimizados += 1
            } else if (part.classified.nif_valido === false) {
                counts.nifs_invalidos += 1
            }
            partOps.push(participationOp(toParticipationDoc(part, anonSeq), now))
            counts.participacoes += 1
            queueBeneficiary(part, seenBenef, benefOps, counts, now)
        } else if (source.kind === 'pt2020-beneficiarios') {
            const part = mapPt2020Beneficiario(row, index, source)
            if (!part) continue
            if (part.classified.anonimizado) {
                anonSeq += 1
                counts.anonimizados += 1
            } else if (part.classified.nif_valido === false) {
                counts.nifs_invalidos += 1
            }
            partOps.push(participationOp(toParticipationDoc(part, anonSeq), now))
            counts.participacoes += 1
            queueBeneficiary(part, seenBenef, benefOps, counts, now)
        } else if (source.kind === 'pt2030-operacoes') {
            const mapped = mapPt2030Operacao(row, index, source)
            if (!mapped) continue
            projectOps.push(projectOp(mapped.project, now))
            counts.projetos += 1
            const part = mapped.participation
            if (part.classified.anonimizado) {
                anonSeq += 1
                counts.anonimizados += 1
            } else if (part.classified.nif_valido === false) {
                counts.nifs_invalidos += 1
            }
            partOps.push(participationOp(toParticipationDoc(part, anonSeq), now))
            counts.participacoes += 1
            queueBeneficiary(part, seenBenef, benefOps, counts, now)
        } else if (source.kind === 'pt2030-entidades') {
            const part = mapPt2030Entidade(row, index, source)
            if (!part) continue
            if (part.classified.anonimizado) {
                anonSeq += 1
                counts.anonimizados += 1
            } else if (part.classified.nif_valido === false) {
                counts.nifs_invalidos += 1
            }
            partOps.push(participationOp(toParticipationDoc(part, anonSeq), now))
            counts.participacoes += 1
            queueBeneficiary(part, seenBenef, benefOps, counts, now)
        } else if (source.kind === 'prr-projetos') {
            const project = mapPrrProjeto(row, index, source)
            if (!project) continue
            projectOps.push(projectOp(project, now))
            counts.projetos += 1
        } else if (source.kind === 'prr-entidades') {
            const part = mapPrrEntidade(row, index, source)
            if (!part) continue
            if (part.classified.anonimizado) {
                anonSeq += 1
                counts.anonimizados += 1
            } else if (part.classified.nif_valido === false) {
                counts.nifs_invalidos += 1
            }
            partOps.push(participationOp(toParticipationDoc(part, anonSeq), now))
            counts.participacoes += 1
            queueBeneficiary(part, seenBenef, benefOps, counts, now)
            if (part.concelho) {
                const key = `${part.fonte}|${part.codigo_operacao}`
                if (!concelhosByProject.has(key)) concelhosByProject.set(key, new Set())
                concelhosByProject.get(key).add(part.concelho)
            }
        }

        if (projectOps.length >= UPSERT_BATCH_SIZE) await flush(EuProject, projectOps)
        if (partOps.length >= UPSERT_BATCH_SIZE) await flush(EuParticipation, partOps)
        if (benefOps.length >= UPSERT_BATCH_SIZE) await flush(EuBeneficiary, benefOps)

        if (counts.linhas % 50000 === 0) {
            logLine(log, { recurso: source.id, linhas: counts.linhas }, 'Ingest progress')
        }
    }

    await flush(EuProject, projectOps)
    await flush(EuParticipation, partOps)
    await flush(EuBeneficiary, benefOps)

    if (concelhosByProject.size) {
        const ops = []
        for (const [key, set] of concelhosByProject) {
            const [fonte, ...rest] = key.split('|')
            const codigo = rest.join('|')
            const concelhos = [...set]
            ops.push({
                updateOne: {
                    filter: { fonte, codigo_operacao: codigo },
                    update: {
                        $set: {
                            concelhos,
                            concelho: concelhos[0] || null
                        }
                    }
                }
            })
            if (ops.length >= UPSERT_BATCH_SIZE) await flush(EuProject, ops)
        }
        await flush(EuProject, ops)
    }

    // Drop rows from this resource that disappeared in the new file.
    await EuProject.deleteMany({ recurso: source.id, synced_at: { $lt: runStarted } })
    await EuParticipation.deleteMany({ recurso: source.id, synced_at: { $lt: runStarted } })

    return counts
}

function queueBeneficiary (part, seenBenef, benefOps, counts, now) {
    const c = part.classified
    if (c.anonimizado || c.tipo === TIPO_INDIVIDUAL) return
    const key = `${part.fonte}|${c.nif || c.identificador_invalido || ''}`
    if (!c.nif && !c.identificador_invalido) return
    if (!seenBenef.has(key)) {
        seenBenef.add(key)
        counts.beneficiarios += 1
    }
    benefOps.push(beneficiaryOp({
        fonte: part.fonte,
        periodo: part.periodo,
        nif: c.nif,
        nome: c.nome,
        tipo: c.tipo,
        nif_valido: c.nif_valido,
        identificador_invalido: c.identificador_invalido
    }, now))
}

export async function rebuildEntities () {
    // Group by NIF + fonte + periodo and SUM amounts. Do not $push every
    // participation: large public bodies exceed the 16 MiB BSON document limit.
    const cursor = EuParticipation.aggregate([
        { $match: { nif: { $type: 'string' }, tipo: { $ne: TIPO_INDIVIDUAL } } },
        {
            $group: {
                _id: { nif: '$nif', fonte: '$fonte', periodo: '$periodo' },
                nomes: { $addToSet: '$nome' },
                tipos: { $addToSet: '$tipo' },
                nif_valido: { $min: '$nif_valido' },
                projetos: { $addToSet: '$codigo_operacao' },
                montante_aprovado: { $sum: { $ifNull: ['$montante_aprovado', 0] } },
                montante_ue: { $sum: { $ifNull: ['$montante_ue', 0] } },
                montante_pago: { $sum: { $ifNull: ['$montante_pago', 0] } },
                participacoes: { $sum: 1 }
            }
        }
    ]).allowDiskUse(true).cursor({ batchSize: 500 })

    const byNif = new Map()
    for await (const row of cursor) {
        const nif = row._id.nif
        if (!byNif.has(nif)) {
            byNif.set(nif, {
                nif,
                nomes: new Set(),
                tipos: new Set(),
                nif_valido: true,
                fontes: new Set(),
                periodos: new Set(),
                projetos: new Set(),
                totais: {}
            })
        }
        const entity = byNif.get(nif)
        for (const nome of row.nomes || []) {
            if (nome) entity.nomes.add(nome)
        }
        for (const tipo of row.tipos || []) entity.tipos.add(tipo)
        if (row.nif_valido === false) entity.nif_valido = false
        entity.fontes.add(row._id.fonte)
        entity.periodos.add(row._id.periodo)
        for (const codigo of row.projetos || []) {
            entity.projetos.add(`${row._id.fonte}|${codigo}`)
        }
        entity.totais[`${row._id.fonte}|${row._id.periodo}`] = {
            fonte: row._id.fonte,
            periodo: row._id.periodo,
            montante_aprovado: row.montante_aprovado || 0,
            montante_ue: row.montante_ue || 0,
            montante_pago: row.montante_pago || 0,
            participacoes: row.participacoes || 0
        }
    }

    const now = new Date()
    const ops = []
    for (const entity of byNif.values()) {
        const nomes = [...entity.nomes]
        const tipos = [...entity.tipos]
        const tipo = tipos.includes('empresa')
            ? 'empresa'
            : tipos.includes('organismo-publico')
                ? 'organismo-publico'
                : (tipos[0] || 'outro')
        ops.push({
            updateOne: {
                filter: { nif: entity.nif },
                update: {
                    $set: {
                        nif: entity.nif,
                        nome: nomes[0] || null,
                        nomes,
                        tipo,
                        nif_valido: entity.nif_valido,
                        fontes: [...entity.fontes],
                        periodos: [...entity.periodos],
                        totais: entity.totais,
                        projetos: entity.projetos.size,
                        synced_at: now
                    }
                },
                upsert: true
            }
        })
        if (ops.length >= UPSERT_BATCH_SIZE) await flush(EuEntity, ops)
    }
    await flush(EuEntity, ops)
    await EuEntity.deleteMany({ synced_at: { $lt: now } })
    return byNif.size
}

export async function computeStats () {
    const fontes = ['pt2020', 'react-eu', 'mar2020', 'pt2030', 'prr']
    const porFonte = []
    for (const fonte of fontes) {
        const [projetos, participacoes, nifs, empresas, anonimizados, last] = await Promise.all([
            EuProject.countDocuments({ fonte }),
            EuParticipation.countDocuments({ fonte }),
            EuParticipation.distinct('nif', { fonte, nif: { $type: 'string' } }),
            EuEntity.countDocuments({ fontes: fonte, tipo: 'empresa' }),
            EuParticipation.countDocuments({ fonte, tipo: TIPO_INDIVIDUAL }),
            IngestRun.findOne({
                fonte: fonte === 'react-eu' ? 'pt2020' : fonte,
                estado: 'ok'
            }).sort({ finished_at: -1 }).lean()
        ])
        porFonte.push({
            fonte,
            projetos,
            participacoes,
            nifs_distintos: nifs.length,
            empresas,
            individuos_anonimizados: anonimizados,
            ultima_atualizacao: last?.finished_at || null,
            last_modified: last?.last_modified || null
        })
    }

    const [nifsDistintos, empresas, organismos, outros, invalidos, anonPart, projetos, entidades] = await Promise.all([
        EuEntity.countDocuments({ nif_valido: { $ne: false } }),
        EuEntity.countDocuments({ tipo: 'empresa' }),
        EuEntity.countDocuments({ tipo: 'organismo-publico' }),
        EuEntity.countDocuments({ tipo: 'outro' }),
        EuEntity.countDocuments({ nif_valido: false }),
        EuParticipation.countDocuments({ tipo: TIPO_INDIVIDUAL }),
        EuProject.estimatedDocumentCount(),
        EuEntity.estimatedDocumentCount()
    ])

    return {
        projetos,
        entidades,
        nifs_distintos: nifsDistintos,
        empresas,
        organismos_publicos: organismos,
        outros,
        nifs_invalidos: invalidos,
        participacoes_individuos_anonimizados: anonPart,
        por_fonte: porFonte,
        atualizado_em: new Date().toISOString()
    }
}

export async function saveStatsSnapshot (stats) {
    await StatsSnapshot.updateOne(
        { _id: STATS_ID },
        { $set: { payload: stats, updated_at: new Date() } },
        { upsert: true }
    )
}

async function ingestOne (source, { force, fetchImpl, log, localFile }) {
    const started = new Date()
    const run = await IngestRun.create({
        recurso: source.id,
        fonte: source.fonte,
        dataset: source.dataset,
        estado: 'running',
        started_at: started
    })

    try {
        let resource
        let dataset
        if (!localFile) {
            dataset = await fetchDataset(source.dataset, { fetchImpl })
            resource = pickResource(dataset, source.titleMatch)
        }

        const lastModified = resource?.last_modified || dataset?.last_modified || null
        const checksum = resource ? resourceChecksum(resource) : null
        const url = resource ? resourceDownloadUrl(resource) : localFile
        run.source_url = url
        run.resource_id = resource?.id || null
        run.last_modified = lastModified
        run.checksum_oficial = checksum
        await run.save()

        if (!force && !localFile) {
            const prev = await lastSuccess(source.id)
            if (prev && prev.last_modified && lastModified && prev.last_modified === lastModified) {
                run.estado = 'ok'
                run.skipped = true
                run.hash = prev.hash
                run.linhas = prev.linhas
                run.projetos = prev.projetos
                run.participacoes = prev.participacoes
                run.beneficiarios = prev.beneficiarios
                run.anonimizados = prev.anonimizados
                run.nifs_invalidos = prev.nifs_invalidos
                run.finished_at = new Date()
                run.duration_ms = run.finished_at - started
                await run.save()
                logLine(log, { recurso: source.id, last_modified: lastModified }, 'Skip unchanged resource')
                return run.toObject()
            }
        }

        const dest = localFile || localPathFor(source.id)
        let downloaded
        if (localFile) {
            downloaded = { path: localFile, hash: null, size: null }
        } else {
            downloaded = await downloadToFile(url, dest, { fetchImpl })
        }
        run.hash = downloaded.hash
        await run.save()

        if (!force && downloaded.hash) {
            const prev = await lastSuccess(source.id)
            if (prev?.hash && prev.hash === downloaded.hash) {
                run.estado = 'ok'
                run.skipped = true
                run.finished_at = new Date()
                run.duration_ms = run.finished_at - started
                await run.save()
                logLine(log, { recurso: source.id, hash: downloaded.hash }, 'Skip unchanged hash')
                return run.toObject()
            }
        }

        const counts = await parseResource(source, downloaded.path, { log, runStarted: started })
        Object.assign(run, counts)
        run.estado = 'ok'
        run.finished_at = new Date()
        run.duration_ms = run.finished_at - started
        await run.save()
        logLine(log, { recurso: source.id, ...counts, duration_ms: run.duration_ms }, 'Resource ingested')
        return run.toObject()
    } catch (err) {
        run.estado = 'error'
        run.erros = [err.message]
        run.finished_at = new Date()
        run.duration_ms = run.finished_at - started
        await run.save()
        logError(log, { err, recurso: source.id }, 'Resource ingest failed')
        throw err
    }
}

export async function runIngest ({
    force = false,
    fetchImpl = globalThis.fetch,
    log,
    only,
    localFiles
} = {}) {
    if (ingestLock) {
        const err = new Error('Ingest already running')
        err.statusCode = 409
        throw err
    }
    ingestLock = true
    const started = Date.now()
    const results = []
    try {
        const list = only ? SOURCES.filter(s => only.includes(s.id) || only.includes(s.fonte)) : SOURCES
        for (const source of list) {
            const localFile = localFiles?.[source.id]
            const result = await ingestOne(source, { force, fetchImpl, log, localFile })
            results.push(result)
        }
        const entidades = await rebuildEntities()
        const stats = await computeStats()
        await saveStatsSnapshot(stats)
        const summary = {
            duration_ms: Date.now() - started,
            entidades,
            stats,
            results
        }
        logLine(log, { duration_ms: summary.duration_ms, entidades }, 'Ingest finished')
        return summary
    } finally {
        ingestLock = false
    }
}

export async function latestRunsByResource () {
    const out = {}
    for (const source of SOURCES) {
        out[source.id] = await IngestRun.findOne({ recurso: source.id, estado: 'ok' })
            .sort({ finished_at: -1 })
            .lean()
    }
    return out
}
