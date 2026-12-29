import mongoose from 'mongoose'

mongoose.set('autoIndex', false)

const EuProjectSchema = new mongoose.Schema({
    fonte: { type: String, required: true },
    periodo: { type: String, required: true },
    programa: { type: String, default: null },
    codigo_programa: { type: String, default: null },
    codigo_operacao: { type: String, required: true },
    titulo: { type: String, default: null },
    resumo: { type: String, default: null },
    fundo: { type: String, default: null },
    estado: { type: String, default: null },
    montante_aprovado: { type: Number, default: null },
    montante_ue: { type: Number, default: null },
    montante_pago: { type: Number, default: null },
    data_inicio: { type: String, default: null },
    data_fim: { type: String, default: null },
    data_conclusao: { type: String, default: null },
    regiao: { type: String, default: null },
    concelho: { type: String, default: null },
    concelhos: { type: [String], default: [] },
    nif_principal: { type: String, default: null },
    enquadramento: { type: String, default: null },
    recurso: { type: String, default: null },
    synced_at: { type: Date, default: Date.now }
}, { collection: 'eu_projects' })

const EuBeneficiarySchema = new mongoose.Schema({
    fonte: { type: String, required: true },
    periodo: { type: String, required: true },
    nif: { type: String, default: null },
    nome: { type: String, default: null },
    nomes: { type: [String], default: [] },
    tipo: { type: String, required: true },
    nif_valido: { type: Boolean, default: null },
    identificador_invalido: { type: String, default: null },
    synced_at: { type: Date, default: Date.now }
}, { collection: 'eu_beneficiaries' })

const EuParticipationSchema = new mongoose.Schema({
    chave: { type: String, required: true },
    fonte: { type: String, required: true },
    periodo: { type: String, required: true },
    codigo_operacao: { type: String, required: true },
    nif: { type: String, default: null },
    nome: { type: String, default: null },
    tipo: { type: String, required: true },
    nif_valido: { type: Boolean, default: null },
    identificador_invalido: { type: String, default: null },
    papel: { type: String, default: null },
    percentagem: { type: Number, default: null },
    principal: { type: Boolean, default: null },
    montante_aprovado: { type: Number, default: null },
    montante_ue: { type: Number, default: null },
    montante_pago: { type: Number, default: null },
    concelho: { type: String, default: null },
    programa: { type: String, default: null },
    recurso: { type: String, default: null },
    synced_at: { type: Date, default: Date.now }
}, { collection: 'eu_participations' })

const EuEntitySchema = new mongoose.Schema({
    nif: { type: String, required: true },
    nome: { type: String, default: null },
    nomes: { type: [String], default: [] },
    tipo: { type: String, required: true },
    nif_valido: { type: Boolean, default: null },
    fontes: { type: [String], default: [] },
    periodos: { type: [String], default: [] },
    totais: { type: mongoose.Schema.Types.Mixed, default: {} },
    projetos: { type: Number, default: 0 },
    synced_at: { type: Date, default: Date.now }
}, { collection: 'eu_entities' })

const IngestRunSchema = new mongoose.Schema({
    recurso: { type: String, required: true },
    fonte: { type: String, required: true },
    dataset: { type: String, default: null },
    source_url: { type: String, default: null },
    resource_id: { type: String, default: null },
    last_modified: { type: String, default: null },
    hash: { type: String, default: null },
    checksum_oficial: { type: String, default: null },
    estado: { type: String, default: 'running' },
    skipped: { type: Boolean, default: false },
    linhas: { type: Number, default: 0 },
    projetos: { type: Number, default: 0 },
    participacoes: { type: Number, default: 0 },
    beneficiarios: { type: Number, default: 0 },
    anonimizados: { type: Number, default: 0 },
    nifs_invalidos: { type: Number, default: 0 },
    erros: { type: [String], default: [] },
    started_at: { type: Date, default: Date.now },
    finished_at: { type: Date, default: null },
    duration_ms: { type: Number, default: null }
}, { collection: 'ingest_runs' })

const StatsSnapshotSchema = new mongoose.Schema({
    _id: { type: String },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    updated_at: { type: Date, default: Date.now }
}, { collection: 'eu_stats' })

const aggOpts = { strict: false }

const EuAggResumoSchema = new mongoose.Schema({
    fonte: String,
    periodo: String,
    programa: String,
    montante_aprovado: Number,
    montante_ue: Number,
    montante_pago: Number,
    projetos: Number,
    beneficiarios: Number,
    empresas: Number,
    synced_at: Date
}, { collection: 'eu_agg_resumo', ...aggOpts })

const EuAggRankingSchema = new mongoose.Schema({
    nif: { type: String, required: true },
    nome: String,
    tipo: String,
    montante_aprovado: Number,
    montante_ue: Number,
    montante_pago: Number,
    projetos: Number,
    fontes: [String],
    programas: [String],
    regioes: [String],
    concelhos: [String],
    por_fonte: mongoose.Schema.Types.Mixed,
    synced_at: Date
}, { collection: 'eu_agg_ranking', ...aggOpts })

const EuAggRegiaoSchema = new mongoose.Schema({
    nivel: String,
    regiao: String,
    montante_aprovado: Number,
    montante_ue: Number,
    montante_pago: Number,
    projetos: Number,
    synced_at: Date
}, { collection: 'eu_agg_regioes', ...aggOpts })

const EuAggProgramaSchema = new mongoose.Schema({
    fonte: String,
    programa: String,
    fundo: String,
    montante_aprovado: Number,
    montante_ue: Number,
    montante_pago: Number,
    projetos: Number,
    synced_at: Date
}, { collection: 'eu_agg_programas', ...aggOpts })

const EuAggSerieSchema = new mongoose.Schema({
    ano: String,
    montante_aprovado: Number,
    montante_ue: Number,
    montante_pago: Number,
    projetos: Number,
    synced_at: Date
}, { collection: 'eu_agg_serie', ...aggOpts })

const EuAggMetaSchema = new mongoose.Schema({
    _id: String,
    ultima_atualizacao: Date,
    cobertura: mongoose.Schema.Types.Mixed,
    regra_dupla_contagem: String,
    duration_ms: Number
}, { collection: 'eu_agg_meta' })

export const EuProject = mongoose.model('EuProject', EuProjectSchema)
export const EuBeneficiary = mongoose.model('EuBeneficiary', EuBeneficiarySchema)
export const EuParticipation = mongoose.model('EuParticipation', EuParticipationSchema)
export const EuEntity = mongoose.model('EuEntity', EuEntitySchema)
export const IngestRun = mongoose.model('IngestRun', IngestRunSchema)
export const StatsSnapshot = mongoose.model('StatsSnapshot', StatsSnapshotSchema)
export const EuAggResumo = mongoose.model('EuAggResumo', EuAggResumoSchema)
export const EuAggRanking = mongoose.model('EuAggRanking', EuAggRankingSchema)
export const EuAggRegiao = mongoose.model('EuAggRegiao', EuAggRegiaoSchema)
export const EuAggPrograma = mongoose.model('EuAggPrograma', EuAggProgramaSchema)
export const EuAggSerie = mongoose.model('EuAggSerie', EuAggSerieSchema)
export const EuAggMeta = mongoose.model('EuAggMeta', EuAggMetaSchema)

export const STATS_ID = 'fundos-eu'
export const AGG_META_ID = 'fundos-eu'
