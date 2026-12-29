import Fastify from 'fastify'
import { aggregateRoutes } from './routes/aggregates.js'
import { dataRoutes } from './routes/data.js'
import { metaRoutes } from './routes/meta.js'
import { SERVICE_NAME, SERVICE_VERSION } from './version.js'

export { SERVICE_NAME, SERVICE_VERSION }

export async function buildApp (opts = {}) {
    const app = Fastify({
        logger: opts.logger === false
            ? false
            : {
                transport: process.env.NODE_ENV !== 'production'
                    ? { target: 'pino-pretty' }
                    : undefined
            }
    })

    const health = async () => ({
        status: 'ok',
        service: SERVICE_NAME,
        version: SERVICE_VERSION,
        timestamp: new Date().toISOString()
    })

    app.get('/health', health)
    app.get('/fundos-eu/health', health)

    await app.register(metaRoutes)
    await app.register(dataRoutes)
    await app.register(aggregateRoutes)
    return app
}
