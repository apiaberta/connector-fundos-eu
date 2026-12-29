import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { DATA_DIR, FETCH_TIMEOUT_MS, USER_AGENT, XLSX_MAX_SIZE } from '../config.js'

export async function downloadToFile (url, destPath, {
    fetchImpl = globalThis.fetch,
    maxSize = XLSX_MAX_SIZE
} = {}) {
    await mkdir(path.dirname(destPath), { recursive: true })
    const res = await fetchImpl(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        redirect: 'follow'
    })
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`)
    const length = Number(res.headers.get('content-length') || 0)
    if (length && length > maxSize) {
        throw new Error(`File too large (${length} bytes, cap ${maxSize})`)
    }
    if (!res.body) throw new Error(`Empty body downloading ${url}`)

    const hash = createHash('sha256')
    let size = 0
    const nodeStream = Readable.fromWeb(res.body)
    nodeStream.on('data', chunk => {
        size += chunk.length
        if (size > maxSize) {
            nodeStream.destroy(new Error(`File exceeded size cap of ${maxSize} bytes`))
            return
        }
        hash.update(chunk)
    })
    await pipeline(nodeStream, createWriteStream(destPath))
    const info = await stat(destPath)
    return { path: destPath, size: info.size, hash: hash.digest('hex') }
}

export function localPathFor (resourceId, filename = 'source.xlsx') {
    return path.join(DATA_DIR, resourceId, filename)
}
