export function stripAccents (text) {
    return String(text ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
}

const VOWEL_CLASS = {
    a: '[aàáâãä]',
    e: '[eèéêë]',
    i: '[iìíîï]',
    o: '[oòóôõö]',
    u: '[uùúûü]',
    c: '[cç]'
}

export function accentInsensitiveRegex (text) {
    const plain = stripAccents(text).trim()
    const pattern = [...plain].map(ch => {
        const cls = VOWEL_CLASS[ch.toLowerCase()]
        return cls ?? ch.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')
    }).join('')
    return new RegExp(pattern, 'i')
}

export function escapeRegex (text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
