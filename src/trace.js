import { latestRunsByResource } from './ingest/run.js'
import { SOURCES, fontesPublicas } from './sources.js'

export async function sourceTrace (fonte) {
    const runs = await latestRunsByResource()
    const sources = fonte ? SOURCES.filter(s => s.fonte === fonte || (fonte === 'pt2020' && s.fonte === 'pt2020') || (fonte === 'react-eu' && s.id.startsWith('pt2020'))) : SOURCES
    return sources.map(source => {
        const run = runs[source.id]
        return {
            recurso: source.id,
            fonte: source.fonte,
            entidade: source.entidade,
            dataset_url: source.dataset_url,
            licenca: source.licenca,
            licenca_url: source.licenca_url,
            source_url: run?.source_url || null,
            last_modified: run?.last_modified || null,
            linhas: run?.linhas ?? null,
            atualizado_em: run?.finished_at || null
        }
    })
}

export async function fontesPayload () {
    const runs = await latestRunsByResource()
    return fontesPublicas().map(fonte => ({
        ...fonte,
        recursos: SOURCES.filter(s => s.fonte === fonte.fonte).map(source => {
            const run = runs[source.id]
            return {
                id: source.id,
                dataset_url: source.dataset_url,
                source_url: run?.source_url || null,
                last_modified: run?.last_modified || null,
                hash: run?.hash || null,
                linhas: run?.linhas ?? null,
                projetos: run?.projetos ?? null,
                participacoes: run?.participacoes ?? null,
                anonimizados: run?.anonimizados ?? null,
                nifs_invalidos: run?.nifs_invalidos ?? null,
                skipped: run?.skipped ?? null,
                atualizado_em: run?.finished_at || null
            }
        })
    }))
}
