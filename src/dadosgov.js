import { DADOS_GOV_API, FETCH_TIMEOUT_MS, USER_AGENT } from './config.js'

export async function fetchDataset (slug, { fetchImpl = globalThis.fetch } = {}) {
    const url = `${DADOS_GOV_API}/${slug}/`
    const res = await fetchImpl(url, {
        headers: {
            Accept: 'application/json',
            'User-Agent': USER_AGENT
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching dataset ${slug}`)
    return res.json()
}

export function pickResource (dataset, titleMatch) {
    const resources = Array.isArray(dataset?.resources) ? dataset.resources : []
    const xlsx = resources.filter(r => String(r.format || '').toLowerCase() === 'xlsx' || /\.xlsx$/i.test(r.title || r.url || ''))
    const matched = xlsx.filter(r => titleMatch.test(String(r.title || '')))
    if (!matched.length) {
        throw new Error(`No XLSX resource matching ${titleMatch} in dataset ${dataset?.slug || ''}`)
    }
    matched.sort((a, b) => String(b.last_modified || '').localeCompare(String(a.last_modified || '')))
    return matched[0]
}

export function resourceDownloadUrl (resource) {
    return resource.latest || resource.url
}

export function resourceChecksum (resource) {
    return resource?.checksum?.value || resource?.extras?.['analysis:checksum'] || null
}
