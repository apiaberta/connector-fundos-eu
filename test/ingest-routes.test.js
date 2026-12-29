import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { EuEntity, EuParticipation, EuProject } from '../src/db/models.js'
import { runIngest } from '../src/ingest/run.js'
import { iterateXlsxRows } from '../src/lib/xlsxStream.js'
import { localFixtureFiles, startTestApp, fixturePath } from './helpers.js'

describe('streaming fixtures', () => {
    it('reads the PT2020 beneficiaries sheet without loading the workbook API', async () => {
        const rows = []
        for await (const row of iterateXlsxRows(fixturePath('pt2020-beneficiarios.xlsx'), {
            sheetName: 'Dados.gov - 6 - Beneficiários'
        })) {
            rows.push(row)
        }
        assert.equal(rows[0][2], 'NIF das Entidades Beneficiárias')
        assert.equal(rows.length, 5)
    })
})

describe('ingest + HTTP routes', () => {
    let app
    let close

    before(async () => {
        const ctx = await startTestApp()
        app = ctx.app
        close = ctx.close
        await runIngest({ localFiles: localFixtureFiles(), force: true })
    })

    after(async () => {
        await close()
    })

    it('does not store anonymised names or NIFs', async () => {
        const leaked = await EuParticipation.find({
            $or: [
                { nome: /NOME PESSOAL|NOME MAR|NOME PT2030|RGPD/i },
                { nif: { $in: ['AA012049', 'AB0000776', 'A00015227', '85653004'] } }
            ]
        }).lean()
        assert.equal(leaked.length, 0)

        const anon = await EuParticipation.find({ tipo: 'individual-anonymised' }).lean()
        assert.ok(anon.length >= 4)
        for (const row of anon) {
            assert.equal(row.nif, null)
            assert.equal(row.nome, null)
        }

        const entityDump = JSON.stringify(await EuEntity.find({}).lean())
        assert.equal(entityDump.includes('NOME PESSOAL'), false)
        assert.equal(entityDump.includes('NOME MAR'), false)
    })

    it('flags invalid NIFs instead of dropping them', async () => {
        const invalid = await EuEntity.findOne({ nif: '500000001' }).lean()
        assert.ok(invalid)
        assert.equal(invalid.nif_valido, false)
        const project = await EuProject.findOne({ codigo_operacao: 'OP-PT2020-2' }).lean()
        assert.equal(project.nif_principal, '500000001')
    })

    it('GET /health matches the connector health shape', async () => {
        const health = await app.inject({ method: 'GET', url: '/health' })
        assert.equal(health.statusCode, 200)
        assert.equal(health.json().status, 'ok')
        assert.equal(health.json().service, 'connector-fundos-eu')
        assert.ok(health.json().timestamp)
        const status = await app.inject({ method: 'GET', url: '/status' })
        assert.equal(status.statusCode, 200)
        assert.equal(status.json().service, 'connector-fundos-eu')
    })

    it('lists beneficiaries, projects, stats and fontes with official traceability', async () => {
        const benef = await app.inject({ method: 'GET', url: '/fundos-eu/beneficiarios?nif=500000000' })
        assert.equal(benef.statusCode, 200)
        assert.equal(benef.json().data[0].nif, '500000000')
        assert.equal(benef.json().data[0].tipo, 'empresa')
        assert.ok(Array.isArray(benef.json().fontes))
        assert.ok(benef.json().fontes[0].dataset_url.includes('dados.gov.pt'))

        const byName = await app.inject({ method: 'GET', url: '/fundos-eu/beneficiarios?nome=Municipio' })
        assert.equal(byName.json().data[0].nif, '600000001')

        const detail = await app.inject({ method: 'GET', url: '/fundos-eu/beneficiarios/500000000' })
        assert.equal(detail.statusCode, 200)
        assert.ok(detail.json().data.participacoes.length >= 2)
        assert.ok(detail.json().fontes.length >= 1)

        const anonList = await app.inject({ method: 'GET', url: '/fundos-eu/beneficiarios?tipo=individual-anonymised' })
        assert.equal(anonList.statusCode, 400)

        const projetos = await app.inject({ method: 'GET', url: '/fundos-eu/projetos?fonte=prr&concelho=Lisboa' })
        assert.equal(projetos.statusCode, 200)
        assert.ok(projetos.json().data.some(p => p.codigo_operacao === '01/C01/2022.P1'))

        const one = await app.inject({ method: 'GET', url: `/fundos-eu/projetos/${encodeURIComponent('prr:01/C01/2022.P1')}` })
        assert.equal(one.statusCode, 200)
        const parts = one.json().data.participacoes
        assert.ok(parts.some(p => p.nif === '500000000'))
        const anonPart = parts.find(p => p.tipo === 'individual-anonymised')
        if (anonPart) {
            assert.equal(anonPart.nif, null)
            assert.equal(anonPart.nome, null)
        }

        const stats = await app.inject({ method: 'GET', url: '/fundos-eu/stats' })
        assert.equal(stats.statusCode, 200)
        assert.ok(stats.json().data.empresas >= 1)
        assert.ok(stats.json().data.participacoes_individuos_anonimizados >= 4)
        assert.ok(stats.json().fontes.length >= 1)

        const fontes = await app.inject({ method: 'GET', url: '/fundos-eu/fontes' })
        assert.equal(fontes.statusCode, 200)
        assert.ok(fontes.json().data.length >= 4)
        assert.ok(fontes.json().data[0].licenca)
    })

    it('is idempotent on a second ingest of the same fixtures', async () => {
        const before = await EuProject.countDocuments()
        await runIngest({ localFiles: localFixtureFiles(), force: true })
        const after = await EuProject.countDocuments()
        assert.equal(after, before)
        const company = await EuEntity.findOne({ nif: '500000000' }).lean()
        assert.ok(company.projetos >= 2)
    })
})

describe('mongoose connection is local', () => {
    it('tests never point at a remote host', () => {
        const host = mongoose.connection.host
        if (host) assert.ok(['localhost', '127.0.0.1'].includes(host))
    })
})
