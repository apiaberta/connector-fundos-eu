import {
    EuBeneficiary,
    EuEntity,
    EuParticipation,
    EuProject,
    EuAggPrograma,
    EuAggRanking,
    EuAggRegiao,
    EuAggResumo,
    EuAggSerie,
    IngestRun,
    StatsSnapshot
} from './models.js'

export const INDEXES = {
    eu_projects: [
        { keys: { fonte: 1, codigo_operacao: 1 }, options: { unique: true, name: 'fonte_1_codigo_operacao_1' } },
        { keys: { nif_principal: 1 }, options: { name: 'nif_principal_1' } },
        { keys: { fonte: 1, programa: 1 }, options: { name: 'fonte_1_programa_1' } },
        { keys: { concelho: 1 }, options: { name: 'concelho_1' } },
        { keys: { concelhos: 1 }, options: { name: 'concelhos_1' } },
        { keys: { periodo: 1, fonte: 1 }, options: { name: 'periodo_1_fonte_1' } }
    ],
    eu_beneficiaries: [
        { keys: { fonte: 1, nif: 1 }, options: { unique: true, name: 'fonte_1_nif_1', partialFilterExpression: { nif: { $type: 'string' } } } },
        { keys: { nif: 1 }, options: { name: 'nif_1' } },
        { keys: { nome: 1 }, options: { name: 'nome_1' } },
        { keys: { tipo: 1, fonte: 1 }, options: { name: 'tipo_1_fonte_1' } },
        { keys: { periodo: 1 }, options: { name: 'periodo_1' } }
    ],
    eu_participations: [
        { keys: { chave: 1 }, options: { unique: true, name: 'chave_1' } },
        { keys: { nif: 1, fonte: 1 }, options: { name: 'nif_1_fonte_1' } },
        { keys: { fonte: 1, codigo_operacao: 1 }, options: { name: 'fonte_1_codigo_operacao_1' } },
        { keys: { tipo: 1, fonte: 1 }, options: { name: 'tipo_1_fonte_1' } },
        { keys: { concelho: 1 }, options: { name: 'concelho_1' } }
    ],
    eu_entities: [
        { keys: { nif: 1 }, options: { unique: true, name: 'nif_1' } },
        { keys: { nome: 1 }, options: { name: 'nome_1' } },
        { keys: { tipo: 1 }, options: { name: 'tipo_1' } },
        { keys: { fontes: 1 }, options: { name: 'fontes_1' } }
    ],
    ingest_runs: [
        { keys: { recurso: 1, started_at: -1 }, options: { name: 'recurso_1_started_at_-1' } },
        { keys: { fonte: 1, finished_at: -1 }, options: { name: 'fonte_1_finished_at_-1' } },
        { keys: { estado: 1, started_at: -1 }, options: { name: 'estado_1_started_at_-1' } }
    ],
    eu_stats: [
        { keys: { updated_at: -1 }, options: { name: 'updated_at_-1' } }
    ],
    eu_agg_resumo: [
        { keys: { fonte: 1, periodo: 1, programa: 1 }, options: { name: 'fonte_1_periodo_1_programa_1' } }
    ],
    eu_agg_ranking: [
        { keys: { nif: 1 }, options: { unique: true, name: 'nif_1' } },
        { keys: { tipo: 1, montante_aprovado: -1 }, options: { name: 'tipo_1_montante_aprovado_-1' } },
        { keys: { fontes: 1, montante_aprovado: -1 }, options: { name: 'fontes_1_montante_aprovado_-1' } }
    ],
    eu_agg_regioes: [
        { keys: { nivel: 1, montante_aprovado: -1 }, options: { name: 'nivel_1_montante_aprovado_-1' } }
    ],
    eu_agg_programas: [
        { keys: { fonte: 1, programa: 1, fundo: 1 }, options: { name: 'fonte_1_programa_1_fundo_1' } }
    ],
    eu_agg_serie: [
        { keys: { ano: 1 }, options: { unique: true, name: 'ano_1' } }
    ]
}

const MODEL_BY_COLLECTION = {
    eu_projects: () => EuProject,
    eu_beneficiaries: () => EuBeneficiary,
    eu_participations: () => EuParticipation,
    eu_entities: () => EuEntity,
    ingest_runs: () => IngestRun,
    eu_stats: () => StatsSnapshot,
    eu_agg_resumo: () => EuAggResumo,
    eu_agg_ranking: () => EuAggRanking,
    eu_agg_regioes: () => EuAggRegiao,
    eu_agg_programas: () => EuAggPrograma,
    eu_agg_serie: () => EuAggSerie
}

export async function ensureIndexes (models = {}) {
    const created = []
    for (const [collection, specs] of Object.entries(INDEXES)) {
        const Model = models[collection] ?? MODEL_BY_COLLECTION[collection]()
        for (const spec of specs) {
            const name = await Model.collection.createIndex(spec.keys, spec.options)
            created.push({ collection, name })
        }
    }
    return created
}
