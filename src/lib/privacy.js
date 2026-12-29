import {
    isPseudonymCode,
    isRgpdName,
    isTruncatedPersonalNif,
    isValidNif,
    nifPrefix,
    normalizeNif
} from './nif.js'

export const TIPO_EMPRESA = 'empresa'
export const TIPO_PUBLICO = 'organismo-publico'
export const TIPO_OUTRO = 'outro'
export const TIPO_INDIVIDUAL = 'individual-anonymised'

/**
 * Classify a source identifier + name.
 * Individuals already pseudonymised in the official files stay anonymous:
 * no NIF and no name are kept.
 */
export function classifyBeneficiary ({ nif, nome } = {}) {
    const rawId = nif == null ? '' : String(nif).trim()
    const rawName = nome == null ? '' : String(nome).trim()

    if (isPseudonymCode(rawId) || isRgpdName(rawName) || isTruncatedPersonalNif(rawId)) {
        return anonymised()
    }

    const normalised = normalizeNif(rawId)
    if (normalised && isValidNif(normalised)) {
        const prefix = nifPrefix(normalised)
        // Valid personal NIF that the source failed to pseudonymise.
        if (prefix === '1' || prefix === '2' || prefix === '3') {
            return anonymised()
        }
        return {
            tipo: prefix === '5' ? TIPO_EMPRESA : prefix === '6' ? TIPO_PUBLICO : TIPO_OUTRO,
            nif: normalised,
            nome: rawName || null,
            nif_valido: true,
            identificador_invalido: null,
            anonimizado: false
        }
    }

    // Keep the source identifier so invalid NIFs are flagged, never dropped silently.
    // Do not keep a personal-looking name when the identifier is not a usable NIF
    // and the source already marked the row as RGPD (handled above).
    return {
        tipo: TIPO_OUTRO,
        nif: normalised,
        nome: rawName || null,
        nif_valido: false,
        identificador_invalido: rawId || null,
        anonimizado: false
    }
}

function anonymised () {
    return {
        tipo: TIPO_INDIVIDUAL,
        nif: null,
        nome: null,
        nif_valido: null,
        identificador_invalido: null,
        anonimizado: true
    }
}

export function publicBeneficiaryFields (classified) {
    if (!classified || classified.anonimizado) {
        return {
            nif: null,
            nome: null,
            tipo: TIPO_INDIVIDUAL,
            nif_valido: null
        }
    }
    return {
        nif: classified.nif,
        nome: classified.nome,
        tipo: classified.tipo,
        nif_valido: classified.nif_valido,
        identificador_invalido: classified.identificador_invalido
    }
}
