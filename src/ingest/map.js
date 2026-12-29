import { cleanText, parseDate, parseNumber } from '../lib/dates.js'
import { classifyBeneficiary } from '../lib/privacy.js'
import { cell } from '../lib/xlsxStream.js'

function periodoFromEnquadramento (enquadramento, fallback) {
    const text = String(enquadramento || '').toUpperCase()
    if (text.includes('REACT')) return '2014-2020'
    return fallback
}

function fonteFromEnquadramento (enquadramento, fallback) {
    const text = String(enquadramento || '').toUpperCase().replace('-', '_')
    if (text.includes('REACT')) return 'react-eu'
    return fallback
}

export function mapPt2020Operacao (row, index, source) {
    const codigo = cleanText(cell(row, index, 'Código da Operação'))
    if (!codigo) return null
    const enquadramento = cleanText(cell(row, index, 'Enquadramento'))
    const classified = classifyBeneficiary({
        nif: cell(row, index, 'NIF Beneficiário Principal da Operação'),
        nome: cell(row, index, 'Beneficiário Principal da Operação')
    })
    const aprovado = parseNumber(cell(row, index, 'Apoio Total Aprovado - Em Vigor'))
    const executado = parseNumber(cell(row, index, 'Apoio Executado'))
    return {
        project: {
            fonte: fonteFromEnquadramento(enquadramento, source.fonte),
            periodo: periodoFromEnquadramento(enquadramento, source.periodo),
            programa: cleanText(cell(row, index, 'Designação do Programa Operacional da Operação')),
            codigo_programa: cleanText(cell(row, index, 'Código do Programa Operacional da Operação')),
            codigo_operacao: codigo,
            titulo: cleanText(cell(row, index, 'Designação da Operação')),
            resumo: cleanText(cell(row, index, 'Resumo da Operação')),
            fundo: cleanText(cell(row, index, 'Sigla do Fundo da Operação')),
            estado: cleanText(cell(row, index, 'Estado da Operação')),
            montante_aprovado: aprovado,
            montante_ue: aprovado,
            montante_pago: executado,
            data_fim: parseDate(cell(row, index, 'Data Prevista Conclusão')),
            data_conclusao: parseDate(cell(row, index, 'Data Efetiva Conclusão da Operação')),
            nif_principal: classified.nif,
            enquadramento,
            recurso: source.id
        },
        participation: {
            fonte: fonteFromEnquadramento(enquadramento, source.fonte),
            periodo: periodoFromEnquadramento(enquadramento, source.periodo),
            codigo_operacao: codigo,
            papel: 'Beneficiário Principal',
            principal: true,
            percentagem: 100,
            montante_aprovado: aprovado,
            montante_ue: aprovado,
            montante_pago: executado,
            programa: cleanText(cell(row, index, 'Designação do Programa Operacional da Operação')),
            recurso: source.id,
            classified
        }
    }
}

export function mapPt2020Beneficiario (row, index, source) {
    const codigo = cleanText(cell(row, index, 'Código da Operação'))
    if (!codigo) return null
    const enquadramento = cleanText(cell(row, index, 'Enquadramento'))
    const classified = classifyBeneficiary({
        nif: cell(row, index, 'NIF das Entidades Beneficiárias'),
        nome: cell(row, index, 'Designação da Entidade')
    })
    const principal = String(cell(row, index, 'Principal') || '').trim().toUpperCase() === 'SIM'
    return {
        fonte: fonteFromEnquadramento(enquadramento, source.fonte),
        periodo: periodoFromEnquadramento(enquadramento, source.periodo),
        codigo_operacao: codigo,
        papel: principal ? 'Beneficiário Principal' : 'Outros Beneficiários',
        principal,
        percentagem: parseNumber(cell(row, index, 'Percentagem Beneficiário da operação')),
        recurso: source.id,
        classified
    }
}

export function mapPt2030Operacao (row, index, source) {
    const codigo = cleanText(cell(row, index, 'Código da Operação'))
    if (!codigo) return null
    const classified = classifyBeneficiary({
        nif: cell(row, index, 'Nif Beneficiário'),
        nome: cell(row, index, 'Nome do Beneficiário')
    })
    const aprovado = parseNumber(cell(row, index, 'Custo Total Elegível Aprovado'))
    const fundo = parseNumber(cell(row, index, 'Fundo Aprovado'))
    const pago = parseNumber(cell(row, index, 'Fundo Pago'))
    return {
        project: {
            fonte: source.fonte,
            periodo: source.periodo,
            programa: cleanText(cell(row, index, 'Designação do Programa')),
            codigo_programa: cleanText(cell(row, index, 'Código do Programa')),
            codigo_operacao: codigo,
            titulo: cleanText(cell(row, index, 'Nome da Operação')),
            resumo: cleanText(cell(row, index, 'Finalidade da Operação')),
            fundo: cleanText(cell(row, index, 'Sigla do Fundo')),
            estado: cleanText(cell(row, index, 'Designação do estado da Operação')),
            montante_aprovado: aprovado,
            montante_ue: fundo,
            montante_pago: pago,
            data_inicio: parseDate(cell(row, index, 'Data de Inicio Efetiva')) || parseDate(cell(row, index, 'Data de Inicio Prevista')),
            data_fim: parseDate(cell(row, index, 'Data de Conclusão Prevista')),
            data_conclusao: parseDate(cell(row, index, 'Data de Conclusão Efetiva')),
            nif_principal: classified.nif,
            enquadramento: cleanText(cell(row, index, 'Enquadramento')),
            recurso: source.id
        },
        participation: {
            fonte: source.fonte,
            periodo: source.periodo,
            codigo_operacao: codigo,
            papel: 'Beneficiário Principal',
            principal: true,
            percentagem: 100,
            montante_aprovado: aprovado,
            montante_ue: fundo,
            montante_pago: pago,
            programa: cleanText(cell(row, index, 'Designação do Programa')),
            recurso: source.id,
            classified
        }
    }
}

export function mapPt2030Entidade (row, index, source) {
    const codigo = cleanText(cell(row, index, 'Código da Operação'))
    if (!codigo) return null
    const classified = classifyBeneficiary({
        nif: cell(row, index, 'Nif entidade'),
        nome: cell(row, index, 'Designação da entidade')
    })
    const papel = cleanText(cell(row, index, 'Papel da entidade')) || 'Beneficiário'
    return {
        fonte: source.fonte,
        periodo: source.periodo,
        codigo_operacao: codigo,
        papel,
        principal: /principal/i.test(papel),
        percentagem: parseNumber(cell(row, index, 'Percentagem Beneficiário na Operação')),
        montante_aprovado: parseNumber(cell(row, index, 'Valor contratualizado')),
        montante_ue: parseNumber(cell(row, index, 'Fundo Aprovado')),
        montante_pago: parseNumber(cell(row, index, 'Fundo Pago')),
        recurso: source.id,
        classified
    }
}

export function mapPrrProjeto (row, index, source) {
    const codigo = cleanText(cell(row, index, 'cd_projeto'))
    if (!codigo) return null
    const aprovado = parseNumber(cell(row, index, 'valor_aprovado'))
    const pago = parseNumber(cell(row, index, 'valor_pago'))
    return {
        fonte: source.fonte,
        periodo: source.periodo,
        programa: 'PRR',
        codigo_programa: cleanText(cell(row, index, 'cd_investimento')),
        codigo_operacao: codigo,
        titulo: cleanText(cell(row, index, 'ds_projeto')),
        resumo: cleanText(cell(row, index, 'sumario')),
        fundo: 'PRR',
        montante_aprovado: aprovado,
        montante_ue: aprovado,
        montante_pago: pago,
        data_inicio: parseDate(cell(row, index, 'dt_inicio')),
        data_fim: parseDate(cell(row, index, 'dt_prevista_conclusao')),
        data_conclusao: parseDate(cell(row, index, 'dt_efetiva_conclusao')),
        recurso: source.id
    }
}

export function mapPrrEntidade (row, index, source) {
    const codigo = cleanText(cell(row, index, 'cd_projeto'))
    if (!codigo) return null
    const classified = classifyBeneficiary({
        nif: cell(row, index, 'nif_entidade'),
        nome: cell(row, index, 'ds_entidade')
    })
    return {
        fonte: source.fonte,
        periodo: source.periodo,
        codigo_operacao: codigo,
        papel: cleanText(cell(row, index, 'papel_entidade')) || 'Beneficiário',
        principal: /final|direto/i.test(String(cell(row, index, 'papel_entidade') || '')),
        montante_aprovado: parseNumber(cell(row, index, 'valor_contratado')),
        montante_ue: parseNumber(cell(row, index, 'valor_contratado')),
        montante_pago: parseNumber(cell(row, index, 'valor_pago')),
        concelho: cleanText(cell(row, index, 'localizacao_sede')),
        programa: 'PRR',
        recurso: source.id,
        classified
    }
}
