export function formatProject (doc) {
    if (!doc) return null
    return {
        id: `${doc.fonte}:${doc.codigo_operacao}`,
        fonte: doc.fonte,
        periodo: doc.periodo,
        programa: doc.programa ?? null,
        codigo_programa: doc.codigo_programa ?? null,
        codigo_operacao: doc.codigo_operacao,
        titulo: doc.titulo ?? null,
        resumo: doc.resumo ?? null,
        fundo: doc.fundo ?? null,
        estado: doc.estado ?? null,
        montante_aprovado: doc.montante_aprovado ?? null,
        montante_ue: doc.montante_ue ?? null,
        montante_pago: doc.montante_pago ?? null,
        data_inicio: doc.data_inicio ?? null,
        data_fim: doc.data_fim ?? null,
        data_conclusao: doc.data_conclusao ?? null,
        regiao: doc.regiao ?? null,
        concelho: doc.concelho ?? null,
        concelhos: doc.concelhos || [],
        nif_principal: doc.nif_principal ?? null,
        enquadramento: doc.enquadramento ?? null
    }
}

export function formatBeneficiary (doc) {
    if (!doc) return null
    return {
        nif: doc.nif ?? null,
        nome: doc.nome ?? null,
        nomes: doc.nomes || (doc.nome ? [doc.nome] : []),
        tipo: doc.tipo,
        nif_valido: doc.nif_valido ?? null,
        identificador_invalido: doc.identificador_invalido ?? null,
        fonte: doc.fonte ?? null,
        periodo: doc.periodo ?? null,
        fontes: doc.fontes || undefined,
        periodos: doc.periodos || undefined,
        totais: doc.totais || undefined,
        projetos: doc.projetos ?? undefined
    }
}

export function formatParticipation (doc) {
    if (!doc) return null
    const anon = doc.tipo === 'individual-anonymised'
    return {
        fonte: doc.fonte,
        periodo: doc.periodo,
        codigo_operacao: doc.codigo_operacao,
        nif: anon ? null : (doc.nif ?? null),
        nome: anon ? null : (doc.nome ?? null),
        tipo: doc.tipo,
        nif_valido: anon ? null : (doc.nif_valido ?? null),
        papel: doc.papel ?? null,
        percentagem: doc.percentagem ?? null,
        principal: doc.principal ?? null,
        montante_aprovado: doc.montante_aprovado ?? null,
        montante_ue: doc.montante_ue ?? null,
        montante_pago: doc.montante_pago ?? null,
        concelho: doc.concelho ?? null,
        programa: doc.programa ?? null
    }
}
