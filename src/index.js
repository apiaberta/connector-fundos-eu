import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import mongoose from 'mongoose'
import cron from 'node-cron'
import { buildApp } from './app.js'
import { CRON_TZ, INGEST_CRON, PORT, resolveMongoUri } from './config.js'
import { ensureIndexes } from './db/indexes.js'
import { EuProject } from './db/models.js'
import { assertSafeMongoTarget } from './db/mongoUri.js'
import { aggregatesEmpty, rebuildAggregates } from './ingest/aggregates.js'
import { runIngest } from './ingest/run.js'

const envPath = resolve(process.cwd(), '.env')
if (existsSync(envPath)) {
    process.loadEnvFile(envPath)
}

mongoose.set('autoIndex', false)

const MONGO_URI = resolveMongoUri()
assertSafeMongoTarget(MONGO_URI)

const app = await buildApp()

await mongoose.connect(MONGO_URI)
app.log.info('Connected to MongoDB')

const indexResult = await ensureIndexes()
app.log.info({ indexes: indexResult.length }, 'MongoDB indexes ensured')

async function runDaily (reason) {
    try {
        const result = await runIngest({ log: app.log })
        app.log.info({ reason, duration_ms: result.duration_ms }, 'EU funds ingest finished')
        return result
    } catch (err) {
        app.log.error({ err, reason }, 'EU funds ingest failed')
        throw err
    }
}

cron.schedule(INGEST_CRON, () => {
    runDaily('cron').catch(() => {})
}, { timezone: CRON_TZ })

await app.listen({ port: PORT, host: '0.0.0.0' })
app.log.info(`connector-fundos-eu listening on port ${PORT}`)

setImmediate(async () => {
    try {
        const count = await EuProject.estimatedDocumentCount()
        if (count === 0) {
            app.log.info('eu_projects empty — running initial ingest')
            await runDaily('startup-empty').catch(() => {})
        } else if (await aggregatesEmpty()) {
            app.log.info('aggregate collections empty — rebuilding dashboard aggregates')
            await rebuildAggregates({ log: app.log }).catch(err => {
                app.log.error({ err }, 'Startup aggregate rebuild failed')
            })
        }
    } catch (err) {
        app.log.error({ err }, 'Startup ingest failed')
    }
})
