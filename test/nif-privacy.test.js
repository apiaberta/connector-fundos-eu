import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isPseudonymCode, isValidNif, normalizeNif } from '../src/lib/nif.js'
import { classifyBeneficiary, TIPO_EMPRESA, TIPO_INDIVIDUAL, TIPO_PUBLICO } from '../src/lib/privacy.js'

describe('NIF validation', () => {
    it('accepts valid check digits and rejects invalid ones', () => {
        assert.equal(normalizeNif('500 000 000'), '500000000')
        assert.equal(isValidNif('500000000'), true)
        assert.equal(isValidNif('600000001'), true)
        assert.equal(isValidNif('500000001'), false)
        assert.equal(isValidNif('123'), false)
    })

    it('recognises AD&C pseudonym codes', () => {
        assert.equal(isPseudonymCode('AA012049'), true)
        assert.equal(isPseudonymCode('AB0000776'), true)
        assert.equal(isPseudonymCode('A00015227'), true)
        assert.equal(isPseudonymCode('500000000'), false)
    })
})

describe('privacy classification', () => {
    it('never keeps name or NIF for anonymised individuals', () => {
        const a = classifyBeneficiary({ nif: 'AA012049', nome: 'NOME PESSOAL NAO GUARDAR' })
        assert.equal(a.tipo, TIPO_INDIVIDUAL)
        assert.equal(a.nif, null)
        assert.equal(a.nome, null)

        const b = classifyBeneficiary({ nif: '85653004', nome: 'RGPD' })
        assert.equal(b.tipo, TIPO_INDIVIDUAL)
        assert.equal(b.nif, null)
        assert.equal(b.nome, null)
    })

    it('classifies companies, public bodies and flags invalid NIFs', () => {
        const company = classifyBeneficiary({ nif: '500000000', nome: 'EMPRESA TESTE LDA' })
        assert.equal(company.tipo, TIPO_EMPRESA)
        assert.equal(company.nif_valido, true)

        const pub = classifyBeneficiary({ nif: '600000001', nome: 'MUNICIPIO TESTE' })
        assert.equal(pub.tipo, TIPO_PUBLICO)

        const invalid = classifyBeneficiary({ nif: '500000001', nome: 'NIF INVALIDO LDA' })
        assert.equal(invalid.nif_valido, false)
        assert.equal(invalid.nif, '500000001')
        assert.equal(invalid.nome, 'NIF INVALIDO LDA')
    })

    it('keeps foreign 9-digit suppliers that fail the Portuguese check digit', () => {
        const foreign = classifyBeneficiary({ nif: '199901016', nome: 'INSEAD' })
        assert.equal(foreign.tipo, 'outro')
        assert.equal(foreign.nif_valido, false)
        assert.equal(foreign.nome, 'INSEAD')
    })
})
