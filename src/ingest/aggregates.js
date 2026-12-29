/**
 * Pré-cálculo dos agregados do dashboard.
 *
 * Regra de não duplicação:
 * - Totais de resumo, regiões, programas e série somam só `eu_projects`
 *   (uma linha por fonte + código da operação).
 * - A lista de beneficiários PT2020 não é somada à lista de operações.
 * - Os montantes das entidades PRR não são somados aos montantes dos projetos PRR.
 * - O ranking usa participações identificadas, uma vez por (fonte, operação, NIF),
 *   e exclui indivíduos anonimizados e o papel Fornecedor.
 */

import { UPSERT_BATCH_SIZE } from '../config.js'
import {
    EuAggMeta,
    EuAggPrograma,
    EuAggRanking,
    EuAggRegiao,
    EuAggResumo,
    EuAggSerie,
    EuParticipation,
    EuProject,
    AGG_META_ID
} from '../db/models.js'
import { projectRegion } from '../data/nuts2.js'
import { TIPO_INDIVIDUAL } from '../lib/privacy.js'

export const REGRA_DUPLA_CONTAGEM = [
    'Os totais de resumo, regiões, programas e série somam apenas eu_projects, uma vez por fonte e código da operação.',
    'A lista de beneficiários PT2020/REACT-EU não é somada à lista de operações: as operações já trazem o montante da operação.',
    'No PRR, os montantes dos projetos não são somados aos montantes das entidades.',
    'O ranking atribui a cada NIF, em cada operação, o maior montante das suas participações identificadas, sem somar papéis repetidos.',
    'Indivíduos anonimizados e participações com papel Fornecedor ficam fora do ranking.'
].join(' ')

function num (value) {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
}

async function flush (Model, ops) {
    if (!ops.length) return
    await Model.bulkWrite(ops, { ordered: false })
    ops.length = 0
}

function approvalYear (project) {
    if (project.data_inicio && /^\d{4}/.test(project.data_inicio)) {
        return project.data_inicio.slice(0, 4)
    }
    const match = String(project.codigo_operacao || '').match(/\/(20\d{2})(?:\.|\/|$)/)
    return match ? match[1] : null
}

export async function aggregatesEmpty () {
    const count = await EuAggMeta.estimatedDocumentCount()
    return count === 0
}

export async function rebuildAggregates ({ log } = {}) {
    const started = Date.now()
    const now = new Date()

    await Promise.all([
        EuAggResumo.deleteMany({}),
        EuAggRanking.deleteMany({}),
        EuAggRegiao.deleteMany({}),
        EuAggPrograma.deleteMany({}),
        EuAggSerie.deleteMany({})
    ])

    const resumo = new Map()
    const regioes = new Map()
    const programas = new Map()
    const serie = new Map()
    let projetos = 0
    let projetosComConcelho = 0
    let projetosComAno = 0

    const projectCursor = EuProject.find({})
        .select({
            fonte: 1,
            periodo: 1,
            programa: 1,
            fundo: 1,
            codigo_operacao: 1,
            montante_aprovado: 1,
            montante_ue: 1,
            montante_pago: 1,
            data_inicio: 1,
            concelho: 1
        })
        .lean()
        .cursor({ batchSize: 200 })

    for await (const project of projectCursor) {
        projetos += 1
        const fonte = project.fonte || 'desconhecida'
        const periodo = project.periodo || 'desconhecido'
        const programa = project.programa || 'sem programa'
        const fundo = project.fundo || 'sem fundo'
        const region = projectRegion(project)
        if (region.concelho) projetosComConcelho += 1
        const ano = approvalYear(project)
        if (ano) projetosComAno += 1

        bump(resumo, `${fonte}|${periodo}|${programa}`, {
            fonte, periodo, programa,
            montante_aprovado: 0, montante_ue: 0, montante_pago: 0,
            projetos: 0, beneficiarios: 0, empresas: 0
        }, project)

        bump(programas, `${fonte}|${programa}|${fundo}`, {
            fonte, programa, fundo,
            montante_aprovado: 0, montante_ue: 0, montante_pago: 0, projetos: 0
        }, project)

        bump(regioes, `nuts2|${region.nuts2}`, {
            nivel: 'nuts2', regiao: region.nuts2,
            montante_aprovado: 0, montante_ue: 0, montante_pago: 0, projetos: 0
        }, project)

        const concelhoKey = region.concelho || 'sem concelho'
        bump(regioes, `concelho|${concelhoKey}`, {
            nivel: 'concelho', regiao: concelhoKey,
            montante_aprovado: 0, montante_ue: 0, montante_pago: 0, projetos: 0
        }, project)

        const serieKey = ano || 'sem ano'
        bump(serie, serieKey, {
            ano: serieKey,
            montante_aprovado: 0, montante_ue: 0, montante_pago: 0, projetos: 0
        }, project)
    }

    const benefCursor = EuParticipation.aggregate([
        {
            $match: {
                nif: { $type: 'string' },
                tipo: { $ne: TIPO_INDIVIDUAL },
                papel: { $ne: 'Fornecedor' }
            }
        },
        {
            $group: {
                _id: { nif: '$nif', fonte: '$fonte', codigo: '$codigo_operacao' },
                nome: { $first: '$nome' },
                tipo: { $first: '$tipo' },
                periodo: { $first: '$periodo' },
                programa: { $first: '$programa' },
                concelho: { $first: '$concelho' },
                montante_aprovado: { $max: { $ifNull: ['$montante_aprovado', 0] } },
                montante_ue: { $max: { $ifNull: ['$montante_ue', 0] } },
                montante_pago: { $max: { $ifNull: ['$montante_pago', 0] } },
                percentagem: { $max: '$percentagem' }
            }
        },
        {
            $lookup: {
                from: 'eu_projects',
                let: { fonte: '$_id.fonte', codigo: '$_id.codigo' },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ['$fonte', '$$fonte'] },
                                    { $eq: ['$codigo_operacao', '$$codigo'] }
                                ]
                            }
                        }
                    },
                    {
                        $project: {
                            montante_aprovado: 1,
                            montante_ue: 1,
                            montante_pago: 1,
                            programa: 1,
                            concelho: 1
                        }
                    }
                ],
                as: 'projeto'
            }
        },
        { $sort: { '_id.nif': 1 } }
    ]).allowDiskUse(true).cursor({ batchSize: 100 })

    const seenBenef = new Map()
    const rankingOps = []
    let current = null

    const closeRanking = async () => {
        if (!current) return
        rankingOps.push({
            updateOne: {
                filter: { nif: current.nif },
                update: { $set: current },
                upsert: true
            }
        })
        if (rankingOps.length >= UPSERT_BATCH_SIZE) await flush(EuAggRanking, rankingOps)
        current = null
    }

    for await (const row of benefCursor) {
        const nif = row._id.nif
        if (!current || current.nif !== nif) {
            await closeRanking()
            current = {
                nif,
                nome: row.nome || null,
                tipo: row.tipo || 'outro',
                montante_aprovado: 0,
                montante_ue: 0,
                montante_pago: 0,
                projetos: 0,
                fontes: [],
                programas: [],
                regioes: [],
                concelhos: [],
                por_fonte: {},
                synced_at: now
            }
        }

        const project = row.projeto?.[0]
        let aprovado = num(row.montante_aprovado)
        let ue = num(row.montante_ue)
        let pago = num(row.montante_pago)
        if (aprovado === 0 && ue === 0 && pago === 0 && row.percentagem != null) {
            const share = num(row.percentagem) / 100
            aprovado = num(project?.montante_aprovado) * share
            ue = num(project?.montante_ue) * share
            pago = num(project?.montante_pago) * share
        }
        if (!row.programa && project?.programa) row.programa = project.programa
        if (!row.concelho && project?.concelho) row.concelho = project.concelho

        current.montante_aprovado += aprovado
        current.montante_ue += ue
        current.montante_pago += pago
        current.projetos += 1
        if (row.nome && !current.nome) current.nome = row.nome
        addUnique(current.fontes, row._id.fonte)
        addUnique(current.programas, row.programa)
        const region = projectRegion({ concelho: row.concelho, programa: row.programa })
        addUnique(current.regioes, region.nuts2)
        addUnique(current.concelhos, region.concelho)

        const fonte = row._id.fonte
        if (!current.por_fonte[fonte]) {
            current.por_fonte[fonte] = {
                montante_aprovado: 0,
                montante_ue: 0,
                montante_pago: 0,
                projetos: 0
            }
        }
        current.por_fonte[fonte].montante_aprovado += aprovado
        current.por_fonte[fonte].montante_ue += ue
        current.por_fonte[fonte].montante_pago += pago
        current.por_fonte[fonte].projetos += 1

        const countKey = `${fonte}|${row.programa || 'sem programa'}`
        if (!seenBenef.has(countKey)) seenBenef.set(countKey, { nifs: new Set(), empresas: new Set() })
        seenBenef.get(countKey).nifs.add(nif)
        if (row.tipo === 'empresa') seenBenef.get(countKey).empresas.add(nif)
    }
    await closeRanking()
    await flush(EuAggRanking, rankingOps)

    for (const row of resumo.values()) {
        const counts = seenBenef.get(`${row.fonte}|${row.programa}`)
        row.beneficiarios = counts ? counts.nifs.size : 0
        row.empresas = counts ? counts.empresas.size : 0
    }

    await writeMap(EuAggResumo, resumo, now)
    await writeMap(EuAggRegiao, regioes, now)
    await writeMap(EuAggPrograma, programas, now)
    await writeMap(EuAggSerie, serie, now)

    const cobertura = {
        projetos,
        projetos_com_concelho: projetosComConcelho,
        projetos_com_ano_aprovacao: projetosComAno,
        projetos_sem_ano_aprovacao: projetos - projetosComAno,
        nota_ano: 'O ano vem de data_inicio (PT2030 e PRR) ou do ano no código PRR. As listas PT2020, REACT-EU e MAR 2020 desta fase não trazem data de aprovação.',
        nota_regiao: 'O concelho só existe no PRR (localizacao_sede). Nas outras fontes a NUTS II é inferida pelo nome do programa quando este é regional; os programas nacionais ficam em "sem região".'
    }

    await EuAggMeta.updateOne(
        { _id: AGG_META_ID },
        {
            $set: {
                ultima_atualizacao: now,
                cobertura,
                regra_dupla_contagem: REGRA_DUPLA_CONTAGEM,
                duration_ms: Date.now() - started
            }
        },
        { upsert: true }
    )

    log?.info?.({ duration_ms: Date.now() - started, projetos }, 'Aggregates rebuilt')
    return { duration_ms: Date.now() - started, projetos, cobertura }
}

function bump (map, key, base, project) {
    if (!map.has(key)) map.set(key, { ...base })
    const row = map.get(key)
    row.montante_aprovado += num(project.montante_aprovado)
    row.montante_ue += num(project.montante_ue)
    row.montante_pago += num(project.montante_pago)
    row.projetos += 1
}

function addUnique (list, value) {
    if (value && !list.includes(value)) list.push(value)
}

async function writeMap (Model, map, now) {
    const ops = []
    for (const row of map.values()) {
        ops.push({
            insertOne: { document: { ...row, synced_at: now } }
        })
        if (ops.length >= UPSERT_BATCH_SIZE) await flush(Model, ops)
    }
    await flush(Model, ops)
}

export async function readAggMeta () {
    return EuAggMeta.findById(AGG_META_ID).lean()
}
