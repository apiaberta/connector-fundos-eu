export function parseNumber (value) {
    if (value == null || value === '') return null
    if (typeof value === 'number' && Number.isFinite(value)) return value
    const text = String(value).trim().replace(/\s/g, '').replace(',', '.')
    if (!text) return null
    const n = Number(text)
    return Number.isFinite(n) ? n : null
}

export function parseDate (value) {
    if (value == null || value === '') return null
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString().slice(0, 10)
    }
    const text = String(value).trim()
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
    const n = Number(text)
    // Excel serial dates used by AD&C (days since 1899-12-30).
    if (Number.isFinite(n) && n > 20000 && n < 80000) {
        const utc = Date.UTC(1899, 11, 30) + Math.round(n) * 86400000
        return new Date(utc).toISOString().slice(0, 10)
    }
    return null
}

export function cleanText (value) {
    if (value == null) return null
    const text = String(value).replace(/\s+/g, ' ').trim()
    return text || null
}
