#!/usr/bin/env node
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import mongoose from 'mongoose'
import { resolveMongoUri } from '../src/config.js'
import { ensureIndexes } from '../src/db/indexes.js'
import { assertSafeMongoTarget } from '../src/db/mongoUri.js'
import { runIngest } from '../src/ingest/run.js'

const envPath = resolve(process.cwd(), '.env')
if (existsSync(envPath)) process.loadEnvFile(envPath)

const force = process.argv.includes('--force')
const onlyArg = process.argv.find(a => a.startsWith('--only='))
const only = onlyArg ? onlyArg.slice('--only='.length).split(',').filter(Boolean) : undefined

const MONGO_URI = resolveMongoUri()
assertSafeMongoTarget(MONGO_URI)

await mongoose.connect(MONGO_URI)
await ensureIndexes()

const started = Date.now()
try {
    const result = await runIngest({ force, only, log: console })
    const stats = result.stats
    console.log(JSON.stringify({
        duration_ms: Date.now() - started,
        entidades: result.entidades,
        projetos: stats.projetos,
        nifs_distintos: stats.nifs_distintos,
        empresas: stats.empresas,
        por_fonte: stats.por_fonte,
        results: result.results.map(r => ({
            recurso: r.recurso,
            estado: r.estado,
            skipped: r.skipped,
            linhas: r.linhas,
            projetos: r.projetos,
            participacoes: r.participacoes,
            anonimizados: r.anonimizados,
            nifs_invalidos: r.nifs_invalidos,
            duration_ms: r.duration_ms,
            last_modified: r.last_modified
        }))
    }, null, 2))
} finally {
    await mongoose.disconnect()
}
