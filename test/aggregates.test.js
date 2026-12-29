import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { EuProject } from '../src/db/models.js'
import { rebuildAggregates } from '../src/ingest/aggregates.js'
import { runIngest } from '../src/ingest/run.js'
import { localFixtureFiles, startTestApp } from './helpers.js'

describe('dashboard aggregates', () => {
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

    it('resumo totals match project amounts and do not add participation amounts', async () => {
        const projects = await EuProject.find({}).lean()
        const expected = projects.reduce((sum, row) => sum + (row.montante_aprovado || 0), 0)
        const res = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/resumo' })
        assert.equal(res.statusCode, 200)
        const body = res.json()
        assert.equal(body.totais.projetos, projects.length)
        assert.ok(Math.abs(body.totais.montante_aprovado - expected) < 0.01)
        assert.ok(body.ultima_atualizacao)
        assert.ok(body.cobertura.projetos >= 1)
        assert.match(body.regra_dupla_contagem, /eu_projects/)

        const prr = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/resumo?fonte=prr' })
        assert.ok(prr.json().data.every(row => row.fonte === 'prr'))
        assert.equal(prr.json().totais.projetos, 2)
    })

    it('ranking excludes anonymised individuals and returns identified companies', async () => {
        const res = await app.inject({
            method: 'GET',
            url: '/fundos-eu/agregados/ranking?por=beneficiario&tipo=empresa&limit=10'
        })
        assert.equal(res.statusCode, 200)
        const rows = res.json().data
        assert.ok(rows.length >= 1)
        assert.ok(rows.every(row => row.tipo === 'empresa'))
        assert.ok(rows.every(row => row.nif && row.nome))
        assert.equal(rows.some(row => /NOME PESSOAL|RGPD/i.test(row.nome || '')), false)
        assert.ok(rows[0].por_fonte)
    })

    it('regioes, programas and serie include coverage metadata', async () => {
        const nuts = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/regioes?nivel=nuts2' })
        assert.equal(nuts.statusCode, 200)
        assert.ok(nuts.json().data.some(row => row.regiao === 'Lisboa' && row.projetos >= 1))

        const concelho = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/regioes?nivel=concelho' })
        assert.ok(concelho.json().data.some(row => row.regiao === 'Lisboa'))

        const bad = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/regioes?nivel=distrito' })
        assert.equal(bad.statusCode, 400)

        const programas = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/programas' })
        assert.ok(programas.json().data.length >= 1)
        assert.ok(programas.json().ultima_atualizacao)

        const serie = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/serie?granularidade=ano' })
        assert.equal(serie.statusCode, 200)
        assert.ok(serie.json().data.some(row => row.ano === '2024'))
        assert.ok(serie.json().cobertura.nota_ano)
    })

    it('rebuild is idempotent', async () => {
        const first = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/resumo' })
        await rebuildAggregates()
        const second = await app.inject({ method: 'GET', url: '/fundos-eu/agregados/resumo' })
        assert.equal(second.json().totais.projetos, first.json().totais.projetos)
        assert.equal(second.json().totais.montante_aprovado, first.json().totais.montante_aprovado)
    })
})
