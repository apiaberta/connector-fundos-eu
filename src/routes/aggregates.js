import {
    EuAggPrograma,
    EuAggRanking,
    EuAggRegiao,
    EuAggResumo,
    EuAggSerie
} from '../db/models.js'
import { readAggMeta } from '../ingest/aggregates.js'
import { sourceTrace } from '../trace.js'

function clean (doc) {
    if (!doc) return null
    const { _id, synced_at, ...rest } = doc
    return rest
}

async function metaBlock () {
    const meta = await readAggMeta()
    return {
        ultima_atualizacao: meta?.ultima_atualizacao || null,
        cobertura: meta?.cobertura || null,
        regra_dupla_contagem: meta?.regra_dupla_contagem || null
    }
}

export async function aggregateRoutes (app) {
    app.get('/fundos-eu/agregados/resumo', async (req) => {
        const filter = {}
        if (req.query.fonte) filter.fonte = String(req.query.fonte)
        if (req.query.periodo) filter.periodo = String(req.query.periodo)
        const rows = await EuAggResumo.find(filter).sort({ fonte: 1, programa: 1 }).lean()
        const totais = rows.reduce((acc, row) => {
            acc.montante_aprovado += row.montante_aprovado || 0
            acc.montante_ue += row.montante_ue || 0
            acc.montante_pago += row.montante_pago || 0
            acc.projetos += row.projetos || 0
            return acc
        }, { montante_aprovado: 0, montante_ue: 0, montante_pago: 0, projetos: 0 })
        return {
            data: rows.map(clean),
            totais,
            ...(await metaBlock()),
            fontes: await sourceTrace(req.query.fonte)
        }
    })

    app.get('/fundos-eu/agregados/ranking', async (req, reply) => {
        const por = req.query.por || 'beneficiario'
        if (por !== 'beneficiario') {
            return reply.code(400).send({ error: 'por must be beneficiario' })
        }
        const filter = { tipo: { $ne: 'individual-anonymised' } }
        if (req.query.tipo) filter.tipo = String(req.query.tipo)
        if (req.query.fonte) filter.fontes = String(req.query.fonte)
        if (req.query.programa) filter.programas = String(req.query.programa)
        if (req.query.regiao) {
            filter.$or = [{ regioes: String(req.query.regiao) }, { concelhos: String(req.query.regiao) }]
        }
        let limit = parseInt(req.query.limit, 10)
        if (!Number.isFinite(limit) || limit < 1) limit = 20
        if (limit > 100) limit = 100

        const sortField = req.query.fonte
            ? `por_fonte.${req.query.fonte}.montante_aprovado`
            : 'montante_aprovado'
        const rows = await EuAggRanking.find(filter).sort({ [sortField]: -1, nif: 1 }).limit(limit).lean()
        const data = rows.map(row => {
            const fonte = req.query.fonte
            const slice = fonte ? row.por_fonte?.[fonte] : null
            return {
                nif: row.nif,
                nome: row.nome,
                tipo: row.tipo,
                montante_aprovado: slice ? slice.montante_aprovado : row.montante_aprovado,
                montante_ue: slice ? slice.montante_ue : row.montante_ue,
                montante_pago: slice ? slice.montante_pago : row.montante_pago,
                projetos: slice ? slice.projetos : row.projetos,
                por_fonte: row.por_fonte
            }
        })
        return {
            data,
            ...(await metaBlock()),
            fontes: await sourceTrace(req.query.fonte)
        }
    })

    app.get('/fundos-eu/agregados/regioes', async (req, reply) => {
        const nivel = req.query.nivel || 'nuts2'
        if (nivel !== 'nuts2' && nivel !== 'concelho') {
            return reply.code(400).send({ error: 'nivel must be nuts2 or concelho' })
        }
        const rows = await EuAggRegiao.find({ nivel }).sort({ montante_aprovado: -1, regiao: 1 }).lean()
        return {
            data: rows.map(clean),
            ...(await metaBlock()),
            fontes: await sourceTrace()
        }
    })

    app.get('/fundos-eu/agregados/programas', async (req) => {
        const filter = {}
        if (req.query.fonte) filter.fonte = String(req.query.fonte)
        const rows = await EuAggPrograma.find(filter).sort({ montante_aprovado: -1 }).lean()
        return {
            data: rows.map(clean),
            ...(await metaBlock()),
            fontes: await sourceTrace(req.query.fonte)
        }
    })

    app.get('/fundos-eu/agregados/serie', async (req, reply) => {
        const granularidade = req.query.granularidade || 'ano'
        if (granularidade !== 'ano') {
            return reply.code(400).send({ error: 'granularidade must be ano' })
        }
        const rows = await EuAggSerie.find({}).sort({ ano: 1 }).lean()
        return {
            data: rows.map(clean),
            ...(await metaBlock()),
            fontes: await sourceTrace()
        }
    })
}
