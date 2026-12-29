import { EuProject, StatsSnapshot, STATS_ID } from '../db/models.js'
import { computeStats } from '../ingest/run.js'
import { SERVICE_NAME, SERVICE_VERSION } from '../version.js'
import { fontesPayload, sourceTrace } from '../trace.js'

export async function metaPayload () {
    const [statsDoc, projetos, fontes] = await Promise.all([
        StatsSnapshot.findById(STATS_ID).lean(),
        EuProject.estimatedDocumentCount(),
        fontesPayload()
    ])
    const stats = statsDoc?.payload || await computeStats()
    return {
        connector: SERVICE_NAME,
        version: SERVICE_VERSION,
        description: 'Beneficiários e projetos de fundos europeus em Portugal (PT2020, REACT-EU, MAR 2020, PT2030, PRR), a partir das listas oficiais em dados.gov.pt.',
        source: fontes.map(f => f.dataset_url),
        attribution: fontes.map(f => `${f.entidade} — ${f.licenca}`),
        fontes,
        update_freq: 'Daily at 04:00 Europe/Lisbon; skip download when last_modified is unchanged',
        endpoints: [
            { path: '/v1/fundos-eu/beneficiarios', method: 'GET', description: 'Lista de beneficiários identificados por NIF' },
            { path: '/v1/fundos-eu/beneficiarios/{nif}', method: 'GET', description: 'Fundos europeus de um NIF por fonte e programa' },
            { path: '/v1/fundos-eu/projetos', method: 'GET', description: 'Lista de projetos / operações' },
            { path: '/v1/fundos-eu/projetos/{id}', method: 'GET', description: 'Detalhe de um projeto' },
            { path: '/v1/fundos-eu/stats', method: 'GET', description: 'Totais por fonte' },
            { path: '/v1/fundos-eu/fontes', method: 'GET', description: 'Fontes oficiais, licenças e last_modified' },
            { path: '/v1/fundos-eu/meta', method: 'GET', description: 'Metadados do conector' },
            { path: '/v1/fundos-eu/agregados/resumo', method: 'GET', description: 'Totais pré-calculados por fonte e programa' },
            { path: '/v1/fundos-eu/agregados/ranking', method: 'GET', description: 'Maiores beneficiários identificados' },
            { path: '/v1/fundos-eu/agregados/regioes', method: 'GET', description: 'Montantes por NUTS II ou concelho' },
            { path: '/v1/fundos-eu/agregados/programas', method: 'GET', description: 'Montantes por programa e fundo' },
            { path: '/v1/fundos-eu/agregados/serie', method: 'GET', description: 'Evolução por ano' }
        ],
        stats: {
            ...stats,
            projetos: stats.projetos ?? projetos,
            last_ingest: stats.atualizado_em ?? null
        }
    }
}

export async function statusPayload () {
    const meta = await metaPayload()
    return {
        status: 'ok',
        service: SERVICE_NAME,
        version: SERVICE_VERSION,
        timestamp: new Date().toISOString(),
        last_ingest: meta.stats.last_ingest,
        sources: meta.fontes
    }
}

export async function metaRoutes (app) {
    app.get('/meta', async () => metaPayload())
    app.get('/fundos-eu/meta', async () => metaPayload())
    app.get('/status', async () => statusPayload())
    app.get('/fundos-eu/status', async () => statusPayload())
    app.get('/fundos-eu/stats', async () => {
        const statsDoc = await StatsSnapshot.findById(STATS_ID).lean()
        const stats = statsDoc?.payload || await computeStats()
        return {
            data: stats,
            fontes: await sourceTrace()
        }
    })
    app.get('/fundos-eu/fontes', async () => ({
        data: await fontesPayload(),
        fontes: await sourceTrace()
    }))
}
