/**
 * Portuguese NIF helpers.
 * Check digit: weights 9..2 on the first 8 digits; check = 11 - (sum % 11);
 * if that is >= 10 the check digit is 0.
 */

const NIF_DIGITS = /^\d{9}$/

export function digitsOnly (value) {
    if (value == null || value === '') return ''
    return String(value).trim().replace(/[\s.\-]/g, '')
}

export function normalizeNif (value) {
    const digits = digitsOnly(value)
    return NIF_DIGITS.test(digits) ? digits : null
}

export function nifCheckDigit (nif8) {
    const digits = String(nif8)
    if (!/^\d{8}$/.test(digits)) return null
    let sum = 0
    for (let i = 0; i < 8; i++) {
        sum += Number(digits[i]) * (9 - i)
    }
    const mod = sum % 11
    const check = 11 - mod
    return check >= 10 ? 0 : check
}

export function isValidNif (value) {
    const nif = normalizeNif(value)
    if (!nif) return false
    return nifCheckDigit(nif.slice(0, 8)) === Number(nif[8])
}

export function nifPrefix (value) {
    const nif = normalizeNif(value)
    return nif ? nif[0] : null
}

/**
 * Pseudonym codes used by AD&C for natural persons: A, AA, AB, followed by digits.
 * Company names may start with A, but the identifier field does not.
 */
export function isPseudonymCode (value) {
    const raw = String(value ?? '').trim()
    if (!raw) return false
    return /^A{1,2}B?\d+$/i.test(raw)
}

export function isTruncatedPersonalNif (value) {
    return /^\d{8}$/.test(digitsOnly(value))
}

export function isRgpdName (value) {
    return String(value ?? '').trim().toUpperCase() === 'RGPD'
}
