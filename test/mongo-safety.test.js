import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertSafeMongoTarget, isLocalMongoUri } from '../src/db/mongoUri.js'
import { resolveMongoUri } from '../src/config.js'

describe('Mongo target guard', () => {
    it('allows localhost and memory-server URIs', () => {
        assert.equal(isLocalMongoUri('mongodb://localhost:27017/apiaberta-fundos-eu'), true)
        assert.equal(isLocalMongoUri('mongodb://127.0.0.1:27017/test'), true)
        assert.equal(
            assertSafeMongoTarget('mongodb://localhost:27017/apiaberta-fundos-eu', 'test'),
            'mongodb://localhost:27017/apiaberta-fundos-eu'
        )
    })

    it('refuses Atlas and other remote hosts outside production', () => {
        assert.throws(
            () => assertSafeMongoTarget('mongodb+srv://user:pass@cluster0.mongodb.net/apiaberta', 'development'),
            /non-local/
        )
        assert.throws(
            () => assertSafeMongoTarget('mongodb://prod.example.com:27017/db', 'test'),
            /non-local/
        )
        assert.doesNotThrow(() =>
            assertSafeMongoTarget('mongodb+srv://cluster0.mongodb.net/db', 'production')
        )
    })

    it('accepts MONGO_URI and MONGODB_URI', () => {
        assert.equal(
            resolveMongoUri({ MONGO_URI: 'mongodb://localhost:27017/a' }),
            'mongodb://localhost:27017/a'
        )
        assert.equal(
            resolveMongoUri({ MONGODB_URI: 'mongodb://localhost:27017/b' }),
            'mongodb://localhost:27017/b'
        )
    })
})
