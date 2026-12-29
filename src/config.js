export const PORT = parseInt(process.env.PORT || '3021', 10)

export const DEFAULT_MONGO_URI = 'mongodb://localhost:27017/apiaberta-fundos-eu'

export function resolveMongoUri (env = process.env) {
    return env.MONGO_URI || env.MONGODB_URI || DEFAULT_MONGO_URI
}

export const USER_AGENT = 'apiaberta.pt/1.0 (open-data connector)'
export const FETCH_TIMEOUT_MS = 120_000
export const DADOS_GOV_API = 'https://dados.gov.pt/api/1/datasets'

export const DATA_DIR = process.env.DATA_DIR || './data'
export const XLSX_MAX_SIZE = parseInt(process.env.XLSX_MAX_SIZE || String(250 * 1024 * 1024), 10)
export const UPSERT_BATCH_SIZE = parseInt(process.env.UPSERT_BATCH_SIZE || '500', 10)
export const QUERY_MAX_TIME_MS = parseInt(process.env.QUERY_MAX_TIME_MS || '5000', 10)

export const INGEST_CRON = '0 4 * * *'
export const CRON_TZ = 'Europe/Lisbon'

export const DEFAULT_PAGE = 1
export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 100
