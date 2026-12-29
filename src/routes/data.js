import { QUERY_MAX_TIME_MS } from '../config.js'
import { EuEntity, EuParticipation, EuProject } from '../db/models.js'
import { formatBeneficiary, formatParticipation, formatProject } from '../format.js'
import { envelope, parsePageLimit } from '../lib/pagination.js'
import { TIPO_INDIVIDUAL } from '../lib/privacy.js'
import { QueryError, beneficiaryFilter, parseNifParam, projectFilter } from '../query.js'
import { sourceTrace } from '../trace.js'

async function withFontes (payload, fonte) {
    return {
        ...payload,
        fontes: await sourceTrace(fonte)
    }
}

export async function dataRoutes (app) {
    app.get('/fundos-eu/beneficiarios', {
        schema: {
            description: 'Beneficiários identificados de fundos europeus',
            tags: ['Fundos EU'],
            querystring: {
                type: 'object',
                properties: {
                    nif: { type: 'string' },
                    nome: { type: 'string' },
                    fonte: { type: 'string' },
                    periodo: { type: 'string' },
                    tipo: { type: 'string' },
                    page: { type: 'integer', default: 1, minimum: 1 },
                    limit: { type: 'integer', default: 20, maximum: 100 }
                }
            }
        }
    }, async (req, reply) => {
        try {
            const { page, limit, skip } = parsePageLimit(req.query)
            const filter = beneficiaryFilter(req.query)
            const [rows, total] = await Promise.all([
                EuEntity.find(filter).sort({ nome: 1, nif: 1 }).skip(skip).limit(limit).maxTimeMS(QUERY_MAX_TIME_MS).lean(),
                EuEntity.countDocuments(filter).maxTimeMS(QUERY_MAX_TIME_MS)
            ])
            return withFontes(envelope(rows.map(formatBeneficiary), { page, limit, total }), req.query.fonte)
        } catch (err) {
            if (err instanceof QueryError) return reply.code(err.statusCode).send({ error: err.message })
            throw err
        }
    })

    app.get('/fundos-eu/beneficiarios/:nif', {
        schema: {
            description: 'Todos os fundos europeus de um NIF, por fonte e programa',
            tags: ['Fundos EU']
        }
    }, async (req, reply) => {
        try {
            const nif = parseNifParam(req.params.nif)
            const entity = await EuEntity.findOne({ nif }).lean()
            if (!entity) return reply.code(404).send({ error: 'Beneficiary not found' })
            const parts = await EuParticipation.find({ nif, tipo: { $ne: TIPO_INDIVIDUAL } })
                .sort({ fonte: 1, codigo_operacao: 1 })
                .maxTimeMS(QUERY_MAX_TIME_MS)
                .lean()
            const projetos = await EuProject.find({
                $or: [
                    { nif_principal: nif },
                    { codigo_operacao: { $in: parts.map(p => p.codigo_operacao) }, fonte: { $in: parts.map(p => p.fonte) } }
                ]
            }).maxTimeMS(QUERY_MAX_TIME_MS).lean()
            return withFontes({
                data: {
                    ...formatBeneficiary(entity),
                    participacoes: parts.map(formatParticipation),
                    projetos: projetos.map(formatProject)
                }
            })
        } catch (err) {
            if (err instanceof QueryError) return reply.code(err.statusCode).send({ error: err.message })
            throw err
        }
    })

    app.get('/fundos-eu/projetos', {
        schema: {
            description: 'Projetos e operações financiados por fundos europeus',
            tags: ['Fundos EU']
        }
    }, async (req, reply) => {
        try {
            const { page, limit, skip } = parsePageLimit(req.query)
            let filter = projectFilter(req.query)
            if (req.query.nif) {
                const nif = parseNifParam(req.query.nif)
                const parts = await EuParticipation.find({ nif }).select({ fonte: 1, codigo_operacao: 1 }).lean()
                const keys = parts.map(p => ({ fonte: p.fonte, codigo_operacao: p.codigo_operacao }))
                filter = {
                    ...filter,
                    $or: [
                        { nif_principal: nif },
                        ...(keys.length ? keys : [])
                    ]
                }
                delete filter.nif_principal
            }
            const [rows, total] = await Promise.all([
                EuProject.find(filter).sort({ fonte: 1, codigo_operacao: 1 }).skip(skip).limit(limit).maxTimeMS(QUERY_MAX_TIME_MS).lean(),
                EuProject.countDocuments(filter).maxTimeMS(QUERY_MAX_TIME_MS)
            ])
            return withFontes(envelope(rows.map(formatProject), { page, limit, total }), req.query.fonte)
        } catch (err) {
            if (err instanceof QueryError) return reply.code(err.statusCode).send({ error: err.message })
            throw err
        }
    })

    const projectDetail = async (req, reply) => {
        const raw = decodeURIComponent(req.params.id || req.params['*'] || '')
        let fonte = req.query.fonte
        let codigo = raw
        if (raw.includes(':')) {
            const idx = raw.indexOf(':')
            fonte = raw.slice(0, idx)
            codigo = raw.slice(idx + 1)
        }
        const filter = fonte ? { fonte, codigo_operacao: codigo } : { codigo_operacao: codigo }
        const project = await EuProject.findOne(filter).lean()
        if (!project) return reply.code(404).send({ error: 'Project not found' })
        const parts = await EuParticipation.find({
            fonte: project.fonte,
            codigo_operacao: project.codigo_operacao
        }).lean()
        return withFontes({
            data: {
                ...formatProject(project),
                participacoes: parts.map(formatParticipation)
            }
        }, project.fonte)
    }

    app.get('/fundos-eu/projetos/:id', {
        schema: {
            description: 'Detalhe de um projeto (id = fonte:codigo_operacao, ou código com ?fonte=)',
            tags: ['Fundos EU']
        }
    }, projectDetail)

    // PRR operation codes contain slashes (ex.: 01/C01/2022.P1).
    app.get('/fundos-eu/projetos/*', projectDetail)
}
