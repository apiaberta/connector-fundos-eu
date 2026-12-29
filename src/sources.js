/**
 * Official dados.gov.pt sources for Phase 1.
 * Resource URLs are resolved at ingest time from the dataset API.
 */

export const SOURCES = [
    {
        id: 'pt2020-beneficiarios',
        fonte: 'pt2020',
        periodo: '2014-2020',
        kind: 'pt2020-beneficiarios',
        dataset: 'datasets-do-portugal-2020',
        dataset_url: 'https://dados.gov.pt/datasets/datasets-do-portugal-2020',
        titleMatch: /lista de benefici/i,
        sheetName: 'Dados.gov - 6 - Beneficiários',
        entidade: 'Agência para o Desenvolvimento e Coesão, I.P. (AD&C)',
        licenca: 'CC-BY-4.0',
        licenca_url: 'https://creativecommons.org/licenses/by/4.0/'
    },
    {
        id: 'pt2020-operacoes',
        fonte: 'pt2020',
        periodo: '2014-2020',
        kind: 'pt2020-operacoes',
        dataset: 'datasets-do-portugal-2020',
        dataset_url: 'https://dados.gov.pt/datasets/datasets-do-portugal-2020',
        titleMatch: /lista de projetos aprovados do portugal 2020|lista de opera/i,
        sheetName: null,
        entidade: 'Agência para o Desenvolvimento e Coesão, I.P. (AD&C)',
        licenca: 'CC-BY-4.0',
        licenca_url: 'https://creativecommons.org/licenses/by/4.0/'
    },
    {
        id: 'mar2020-operacoes',
        fonte: 'mar2020',
        periodo: '2014-2020',
        kind: 'mar2020-operacoes',
        dataset: 'datasets-do-portugal-2020',
        dataset_url: 'https://dados.gov.pt/datasets/datasets-do-portugal-2020',
        titleMatch: /lista de projetos aprovados mar 2020/i,
        sheetName: null,
        entidade: 'Agência para o Desenvolvimento e Coesão, I.P. (AD&C)',
        licenca: 'CC-BY-4.0',
        licenca_url: 'https://creativecommons.org/licenses/by/4.0/'
    },
    {
        id: 'pt2030-operacoes',
        fonte: 'pt2030',
        periodo: '2021-2027',
        kind: 'pt2030-operacoes',
        dataset: 'datasets-pt2030-03-lista-de-operacoes-pt2030',
        dataset_url: 'https://dados.gov.pt/datasets/datasets-pt2030-03-lista-de-operacoes-pt2030',
        titleMatch: /opera/i,
        sheetName: null,
        entidade: 'Agência para o Desenvolvimento e Coesão, I.P. (AD&C)',
        licenca: 'nao-especificada',
        licenca_url: null
    },
    {
        id: 'pt2030-entidades',
        fonte: 'pt2030',
        periodo: '2021-2027',
        kind: 'pt2030-entidades',
        dataset: 'datasets-pt2030-05-lista-de-entidades-pt2030',
        dataset_url: 'https://dados.gov.pt/datasets/datasets-pt2030-05-lista-de-entidades-pt2030',
        titleMatch: /entidad/i,
        sheetName: null,
        entidade: 'Agência para o Desenvolvimento e Coesão, I.P. (AD&C)',
        licenca: 'nao-especificada',
        licenca_url: null
    },
    {
        id: 'prr-projetos',
        fonte: 'prr',
        periodo: 'prr',
        kind: 'prr-projetos',
        dataset: 'dataset-estrutura-de-missao-prr-projetos-2',
        dataset_url: 'https://dados.gov.pt/datasets/dataset-estrutura-de-missao-prr-projetos-2',
        titleMatch: /projeto/i,
        sheetName: null,
        entidade: 'Estrutura de Missão Recuperar Portugal',
        licenca: 'nao-especificada',
        licenca_url: null
    },
    {
        id: 'prr-entidades',
        fonte: 'prr',
        periodo: 'prr',
        kind: 'prr-entidades',
        dataset: 'dataset-estrutura-de-missao-prr-entidades-1',
        dataset_url: 'https://dados.gov.pt/datasets/dataset-estrutura-de-missao-prr-entidades-1',
        titleMatch: /entidad/i,
        sheetName: null,
        entidade: 'Estrutura de Missão Recuperar Portugal',
        licenca: 'nao-especificada',
        licenca_url: null
    }
]

export function sourceById (id) {
    return SOURCES.find(s => s.id === id) || null
}

export function fontesPublicas () {
    const seen = new Map()
    for (const source of SOURCES) {
        if (!seen.has(source.fonte)) {
            seen.set(source.fonte, {
                fonte: source.fonte,
                periodo: source.periodo,
                entidade: source.entidade,
                licenca: source.licenca,
                licenca_url: source.licenca_url,
                dataset_url: source.dataset_url,
                recursos: []
            })
        }
        seen.get(source.fonte).recursos.push(source.id)
    }
    return [...seen.values()]
}
