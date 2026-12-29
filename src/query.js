import { QUERY_MAX_TIME_MS } from './config.js'
import { normalizeNif } from './lib/nif.js'
import { accentInsensitiveRegex } from './lib/normalize.js'
import { TIPO_INDIVIDUAL } from './lib/privacy.js'

export class QueryError extends Error {
    constructor (message, statusCode = 400) {
        super(message)
        this.statusCode = statusCode
    }
}

export function parseNifParam (value) {
    if (value == null || value === '') return null
    const nif = normalizeNif(value)
    if (!nif) throw new QueryError('nif must be exactly 9 digits')
    return nif
}

export function beneficiaryFilter (query = {}) {
    const filter = { tipo: { $ne: TIPO_INDIVIDUAL } }
    if (query.nif) filter.nif = parseNifParam(query.nif)
    if (query.nome) filter.nome = accentInsensitiveRegex(query.nome)
    if (query.fonte) filter.fontes = query.fonte
    if (query.periodo) filter.periodos = query.periodo
    if (query.tipo) {
        if (query.tipo === TIPO_INDIVIDUAL) {
            throw new QueryError('individual-anonymised beneficiaries are only available as aggregates')
        }
        filter.tipo = query.tipo
    }
    return filter
}

export function projectFilter (query = {}) {
    const filter = {}
    if (query.nif) filter.nif_principal = parseNifParam(query.nif)
    if (query.fonte) filter.fonte = query.fonte
    if (query.programa) filter.programa = accentInsensitiveRegex(query.programa)
    if (query.concelho) {
        const rx = accentInsensitiveRegex(query.concelho)
        filter.$or = [{ concelho: rx }, { concelhos: rx }]
    }
    if (query.periodo) filter.periodo = query.periodo
    return filter
}

export function withMaxTime (query) {
    return query.maxTimeMS(QUERY_MAX_TIME_MS)
}
