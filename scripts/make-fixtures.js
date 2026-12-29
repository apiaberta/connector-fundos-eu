#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../test/fixtures')
await mkdir(dir, { recursive: true })

async function writeSheet (filename, sheetName, rows) {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet(sheetName)
    for (const row of rows) ws.addRow(row)
    const dest = path.join(dir, filename)
    await wb.xlsx.writeFile(dest)
    await reorderForStreaming(dest)
}

/**
 * ExcelJS streaming reader expects workbook.xml (and shared strings) before
 * worksheets. ExcelJS writer emits worksheets first, which makes the stream
 * reader flake with `model.sheets`.
 */
async function reorderForStreaming (filePath) {
    const JSZip = require('jszip')
    const zip = await JSZip.loadAsync(await readFile(filePath))
    const preferred = [
        '[Content_Types].xml',
        '_rels/.rels',
        'xl/workbook.xml',
        'xl/_rels/workbook.xml.rels',
        'xl/sharedStrings.xml',
        'xl/styles.xml'
    ]
    const out = new JSZip()
    const names = Object.keys(zip.files)
    const ordered = [
        ...preferred.filter(name => names.includes(name)),
        ...names.filter(name => !preferred.includes(name) && !zip.files[name].dir)
    ]
    for (const name of ordered) {
        out.file(name, await zip.files[name].async('nodebuffer'))
    }
    await writeFile(filePath, await out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }))
}

await writeSheet('pt2020-beneficiarios.xlsx', 'Dados.gov - 6 - Beneficiários', [
    ['Data', 'Código da Operação', 'NIF das Entidades Beneficiárias', 'Designação da Entidade', 'Percentagem Beneficiário da operação', 'Principal', 'Enquadramento'],
    [46068, 'OP-PT2020-1', '500000000', 'EMPRESA TESTE LDA', 70, 'SIM', 'PT2020'],
    [46068, 'OP-PT2020-1', '600000001', 'MUNICIPIO TESTE', 30, 'NÃO', 'PT2020'],
    [46068, 'OP-REACT-1', 'AA012049', 'NOME PESSOAL NAO GUARDAR', 100, 'SIM', 'REACT_EU'],
    [46068, 'OP-PT2020-2', '500000001', 'NIF INVALIDO LDA', 100, 'SIM', 'PT2020']
])

await writeSheet('pt2020-operacoes.xlsx', 'Dados.gov - 1 - Lista Operações', [
    ['Data', 'Código da Operação', 'Designação da Operação', 'Resumo da Operação', 'Código do Programa Operacional da Operação', 'Designação do Programa Operacional da Operação', 'Código do Fundo da Operação', 'Sigla do Fundo da Operação', 'Designação do Fundo da Operação', 'Código do Domínio Temático da Operação', 'Designação Domínio Temático da Operação', 'Área Temática', 'Código do Estado da Operação', 'Estado da Operação', 'Código Natureza do Investimento da Operação', 'Natureza do Investimento da Operação', 'NIF Beneficiário Principal da Operação', 'Beneficiário Principal da Operação', 'Apoio Total Aprovado - Em Vigor', 'Apoio Executado', 'Data Prevista Conclusão', 'Data Efetiva Conclusão da Operação', 'Enquadramento'],
    [46068, 'OP-PT2020-1', 'Projecto empresa', 'Resumo', '01', 'COMPETE 2020', '01', 'FEDER', 'FEDER', '01', 'I&D', 'I&D', '12', 'Encerrada', '1', 'Infra', '500000000', 'EMPRESA TESTE LDA', 1000, 800, 44500, 44490, 'PT2020'],
    [46068, 'OP-REACT-1', 'Projecto pessoa', 'Resumo', '01', 'COMPETE 2020', '01', 'FEDER', 'FEDER', '01', 'I&D', 'I&D', '12', 'Encerrada', '1', 'Infra', 'AA012049', 'NOME PESSOAL NAO GUARDAR', 500, 500, 44500, 44490, 'REACT_EU'],
    [46068, 'OP-PT2020-2', 'Projecto nif invalido', 'Resumo', '01', 'COMPETE 2020', '01', 'FEDER', 'FEDER', '01', 'I&D', 'I&D', '12', 'Encerrada', '1', 'Infra', '500000001', 'NIF INVALIDO LDA', 200, 0, 44500, null, 'PT2020']
])

await writeSheet('mar2020-operacoes.xlsx', 'tabela 1', [
    ['Data', 'Código da Operação', 'Designação da Operação', 'Resumo da Operação', 'Código do Programa Operacional da Operação', 'Designação do Programa Operacional da Operação', 'Código do Fundo da Operação', 'Sigla do Fundo da Operação', 'Designação do Fundo da Operação', 'Código do Domínio Temático da Operação', 'Designação Domínio Temático da Operação', 'Área Temática', 'Código do Estado da Operação', 'Estado da Operação', 'Código Natureza do Investimento da Operação', 'Natureza do Investimento da Operação', 'NIF Beneficiário Principal da Operação', 'Beneficiário Principal da Operação', 'Apoio Total Aprovado - Em Vigor', 'Apoio Executado', 'Data Prevista Conclusão', 'Data Efetiva Conclusão da Operação', 'Enquadramento'],
    [46068, 'MAR-1', 'Barco teste', 'Resumo mar', '16', 'MAR 2020', '05', 'FEAMP', 'FEAMP', '08', 'Pescas', 'Pescas', '12', 'Encerrada', null, null, 'AB0000776', 'NOME MAR NAO GUARDAR', 1500, 1500, 43100, 43131, 'PT2020']
])

await writeSheet('pt2030-operacoes.xlsx', 'sheet1', [
    ['Data', 'Código da Operação', 'Nome da Operação', 'Finalidade da Operação', 'Código do Programa', 'Designação do Programa', 'Código do Objetivo Estratégico', 'Designação do Objetivo Estratégico', 'Código do Objetivo Específico', 'Designação do Objetivo Específico', 'Código Área Temática', 'Área Temática', 'Percentagem do Cofinanciamento', 'Nif Beneficiário', 'Nome do Beneficiário', 'Código do Fundo', 'Sigla do Fundo', 'Designação do Fundo', 'Custo Total Elegível Aprovado', 'Fundo Aprovado', 'Custo Total Elegível Executado', 'Fundo Executado', 'Fundo Pago', 'Modalidade', 'Código CAE da Operação', 'Designação CAE da Operação', 'Código estado da operação', 'Designação do estado da Operação', 'Data de Inicio Prevista', 'Data de Inicio Efetiva', 'Data de Conclusão Prevista', 'Data de Conclusão Efetiva', 'Código do Aviso da operação', 'Designação do aviso', 'Nota final de candidatura', 'Enquadramento'],
    [46356, 'PT2030-1', 'Hotel teste', 'Finalidade', '01', 'COMPETE 2030', 'OP1', 'Inteligente', 'RSO1.3', 'PME', '52', 'PME', 40, '500000000', 'EMPRESA TESTE LDA', '01', 'FEDER', 'FEDER', 2000, 800, 100, 40, 40, 'Subvenção', '55111', 'Hotéis', '06', 'Em Execução', 45075, 45587, 46387, null, 'AV', 'Aviso', 4.2, 'PT2030'],
    [46356, 'PT2030-2', 'Apoio pessoa', 'Finalidade', '01', 'COMPETE 2030', 'OP1', 'Inteligente', 'RSO1.3', 'PME', '52', 'PME', 40, 'A00015227', 'NOME PT2030 NAO GUARDAR', '01', 'FEDER', 'FEDER', 300, 100, 0, 0, 0, 'Subvenção', '55111', 'Hotéis', '06', 'Em Execução', 45075, 45587, 46387, null, 'AV', 'Aviso', 4.2, 'PT2030']
])

await writeSheet('pt2030-entidades.xlsx', 'sheet1', [
    ['Data', 'Código da Operação', 'Nif entidade', 'Designação da entidade', 'Papel da entidade', 'Percentagem Beneficiário na Operação', 'Valor contratualizado', 'Fundo Aprovado', 'Fundo Executado', 'Fundo Pago', 'Enquadramento'],
    [46356, 'PT2030-1', '500000000', 'EMPRESA TESTE LDA', 'Beneficiário Principal', 60, 2000, 800, 40, 40, 'PT2030'],
    [46356, 'PT2030-1', '600000001', 'MUNICIPIO TESTE', 'Outros Beneficiários', 40, 2000, 800, 40, 40, 'PT2030']
])

await writeSheet('prr-projetos.xlsx', 'Sheet1', [
    ['cd_projeto', 'dt_referencia', 'ds_projeto', 'sumario', 'valor_aprovado', 'valor_pago', 'subvencoes', 'emprestimos', 'nota_final_candidatura', 'cd_investimento', 'dt_inicio', 'dt_prevista_conclusao', 'dt_efetiva_conclusao'],
    ['01/C01/2022.P1', '2026-12-29', 'Projecto PRR empresa', 'Sumario', 10000, 2500, 10000, 0, 12, 'C01-i01', '2024-01-01', '2026-12-31', null],
    ['01/C01/2022.P2', '2026-12-29', 'Projecto PRR pessoa', 'Sumario', 1000, 0, 1000, 0, 10, 'C01-i01', '2024-02-01', '2026-12-31', null]
])

await writeSheet('prr-entidades.xlsx', 'Sheet1', [
    ['cd_entidade', 'dt_referencia', 'nif_entidade', 'ds_entidade', 'papel_entidade', 'atividade_economica', 'localizacao_sede', 'valor_contratado', 'valor_pago', 'cd_projeto'],
    ['500000000', '2026-12-29', '500000000', 'EMPRESA TESTE LDA', 'Beneficiário Direto', '62010', 'Lisboa', 10000, 2500, '01/C01/2022.P1'],
    ['85653004', '2026-12-29', '85653004', 'RGPD', 'Beneficiário Final', '47910', 'Tomar', 1000, 0, '01/C01/2022.P2'],
    ['199901016', '2026-12-29', '199901016', 'INSEAD', 'Fornecedor', '85420', 'Lisboa', 100, 100, '01/C01/2022.P1']
])

console.log('fixtures written to', dir)
