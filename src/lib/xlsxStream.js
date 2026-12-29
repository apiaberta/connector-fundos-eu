/**
 * Row-by-row XLSX reader. ExcelJS stream parser keeps the event loop free
 * and avoids loading the whole sheet into memory.
 */

import ExcelJS from 'exceljs'

export function stringifyCell (value) {
    if (value == null || value === '') return ''
    if (value instanceof Date) return value
    if (typeof value === 'number' || typeof value === 'boolean') return value
    if (typeof value === 'string') return value
    if (typeof value === 'object') {
        if (Array.isArray(value.richText)) {
            return value.richText.map(part => part.text ?? '').join('')
        }
        if (value.result != null) return stringifyCell(value.result)
        if (value.text != null) return stringifyCell(value.text)
        if (typeof value.sharedString === 'string') return value.sharedString
    }
    return String(value)
}

export function rowToArray (row) {
    if (Array.isArray(row) && !(row.values)) {
        return row.map(stringifyCell)
    }
    const values = row?.values
    let max = 0
    if (Array.isArray(values)) max = Math.max(max, values.length - 1)
    if (typeof row?.cellCount === 'number') max = Math.max(max, row.cellCount)
    const out = Array(Math.max(max, 0)).fill('')
    if (Array.isArray(values)) {
        for (let i = 1; i < values.length; i++) {
            out[i - 1] = stringifyCell(values[i])
        }
    }
    if (typeof row?.eachCell === 'function') {
        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
            if (colNumber >= 1) out[colNumber - 1] = stringifyCell(cell.value)
        })
    }
    return out
}

function* asRows (item) {
    if (Array.isArray(item) && item.length && item[0] && typeof item[0].eachCell === 'function') {
        yield* item
        return
    }
    yield item
}

async function* iterateXlsxRowsOnce (filePath, { sheetName } = {}) {
    const reader = new ExcelJS.stream.xlsx.WorkbookReader(filePath, {
        sharedStrings: 'cache',
        hyperlinks: 'ignore',
        styles: 'ignore',
        worksheets: 'emit',
        entries: 'ignore'
    })

    let matched = false
    let consumedFirst = false
    for await (const worksheetReader of reader) {
        const name = worksheetReader.name || ''
        const take = sheetName ? name === sheetName : !consumedFirst
        if (take) {
            matched = true
            consumedFirst = true
            for await (const item of worksheetReader) {
                for (const row of asRows(item)) {
                    yield rowToArray(row)
                }
            }
        } else {
            // Drain unused sheets so the zip iterator finishes cleanly.
            for await (const item of worksheetReader) {
                void item
            }
        }
    }
    if (sheetName && !matched) {
        throw new Error(`Worksheet not found: ${sheetName}`)
    }
}

function isExcelJsStreamFlake (err) {
    return /reading 'sheets'|reading \"sheets\"/.test(String(err?.message || err))
}

export async function* iterateXlsxRows (filePath, opts = {}) {
    let lastErr
    for (let attempt = 1; attempt <= 3; attempt++) {
        let yielded = 0
        try {
            for await (const row of iterateXlsxRowsOnce(filePath, opts)) {
                yielded += 1
                yield row
            }
            return
        } catch (err) {
            lastErr = err
            // Retry only if the stream failed before any row was emitted.
            if (!isExcelJsStreamFlake(err) || yielded > 0 || attempt === 3) throw err
            await new Promise(resolve => setTimeout(resolve, 50 * attempt))
        }
    }
    throw lastErr
}

export function headerIndex (headerRow) {
    const index = new Map()
    headerRow.forEach((cell, i) => {
        const key = String(cell ?? '').trim()
        if (key) index.set(key, i)
    })
    return index
}

export function cell (row, index, name) {
    const i = index.get(name)
    if (i == null) return ''
    return row[i] ?? ''
}
