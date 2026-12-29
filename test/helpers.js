import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildApp } from '../src/app.js'
import { ensureIndexes } from '../src/db/indexes.js'

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures')

export function fixturePath (name) {
    return join(FIXTURES, name)
}

export function localFixtureFiles () {
    return {
        'pt2020-beneficiarios': fixturePath('pt2020-beneficiarios.xlsx'),
        'pt2020-operacoes': fixturePath('pt2020-operacoes.xlsx'),
        'mar2020-operacoes': fixturePath('mar2020-operacoes.xlsx'),
        'pt2030-operacoes': fixturePath('pt2030-operacoes.xlsx'),
        'pt2030-entidades': fixturePath('pt2030-entidades.xlsx'),
        'prr-projetos': fixturePath('prr-projetos.xlsx'),
        'prr-entidades': fixturePath('prr-entidades.xlsx')
    }
}

export async function startTestMongo () {
    const mongod = await MongoMemoryServer.create()
    const uri = mongod.getUri()
    await mongoose.connect(uri)
    await ensureIndexes()
    return {
        uri,
        async stop () {
            await mongoose.disconnect()
            await mongod.stop()
        }
    }
}

export async function startTestApp () {
    const mongo = await startTestMongo()
    const app = await buildApp({ logger: false })
    return {
        app,
        async close () {
            await app.close()
            await mongo.stop()
        }
    }
}
