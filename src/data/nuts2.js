/**
 * Concelho → NUTS II (rótulos usados no dashboard).
 * Nomes ambíguos entre continente e ilhas ficam sem NUTS II.
 */

const GROUPS = {
    Norte: [
        'Arcos de Valdevez', 'Caminha', 'Melgaço', 'Monção', 'Paredes de Coura', 'Ponte da Barca',
        'Ponte de Lima', 'Valença', 'Viana do Castelo', 'Vila Nova de Cerveira',
        'Amares', 'Barcelos', 'Braga', 'Cabeceiras de Basto', 'Celorico de Basto', 'Esposende',
        'Fafe', 'Guimarães', 'Póvoa de Lanhoso', 'Terras de Bouro', 'Vieira do Minho',
        'Vila Nova de Famalicão', 'Vila Verde', 'Vizela',
        'Amarante', 'Baião', 'Felgueiras', 'Gondomar', 'Lousada', 'Maia', 'Marco de Canaveses',
        'Matosinhos', 'Paços de Ferreira', 'Paredes', 'Penafiel', 'Porto', 'Póvoa de Varzim',
        'Santo Tirso', 'Trofa', 'Valongo', 'Vila do Conde', 'Vila Nova de Gaia',
        'Alijó', 'Boticas', 'Chaves', 'Mesão Frio', 'Mondim de Basto', 'Montalegre', 'Murça',
        'Peso da Régua', 'Ribeira de Pena', 'Sabrosa', 'Santa Marta de Penaguião',
        'Valpaços', 'Vila Pouca de Aguiar', 'Vila Real',
        'Alfândega da Fé', 'Bragança', 'Carrazeda de Ansiães', 'Freixo de Espada à Cinta',
        'Macedo de Cavaleiros', 'Miranda do Douro', 'Mirandela', 'Mogadouro', 'Torre de Moncorvo',
        'Vila Flor', 'Vimioso', 'Vinhais',
        'Espinho', 'Santa Maria da Feira', 'Oliveira de Azeméis', 'São João da Madeira', 'Vale de Cambra',
        'Arouca', 'Castelo de Paiva'
    ],
    Centro: [
        'Águeda', 'Albergaria-a-Velha', 'Anadia', 'Aveiro', 'Estarreja', 'Ílhavo', 'Mealhada',
        'Murtosa', 'Oliveira do Bairro', 'Ovar', 'Sever do Vouga', 'Vagos',
        'Agueda',
        'Carregal do Sal', 'Castro Daire', 'Cinfães', 'Lamego', 'Mangualde', 'Moimenta da Beira',
        'Mortágua', 'Nelas', 'Oliveira de Frades', 'Penalva do Castelo', 'Penedono', 'Resende',
        'Santa Comba Dão', 'São João da Pesqueira', 'São Pedro do Sul', 'Sátão', 'Sernancelhe',
        'Tabuaço', 'Tarouca', 'Tondela', 'Vila Nova de Paiva', 'Viseu', 'Vouzela', 'Armamar',
        'Aguiar da Beira', 'Almeida', 'Belmonte', 'Celorico da Beira', 'Figueira de Castelo Rodrigo',
        'Fornos de Algodres', 'Gouveia', 'Guarda', 'Manteigas', 'Mêda', 'Pinhel', 'Sabugal',
        'Seia', 'Trancoso', 'Vila Nova de Foz Côa',
        'Arganil', 'Cantanhede', 'Coimbra', 'Condeixa-a-Nova', 'Figueira da Foz', 'Góis', 'Lousã',
        'Mira', 'Miranda do Corvo', 'Montemor-o-Velho', 'Oliveira do Hospital', 'Pampilhosa da Serra',
        'Penacova', 'Penela', 'Soure', 'Tábua', 'Vila Nova de Poiares',
        'Alcobaça', 'Alvaiázere', 'Ansião', 'Batalha', 'Bombarral', 'Caldas da Rainha',
        'Castanheira de Pêra', 'Figueiró dos Vinhos', 'Leiria', 'Marinha Grande', 'Nazaré',
        'Óbidos', 'Pedrógão Grande', 'Peniche', 'Pombal', 'Porto de Mós',
        'Belmonte', 'Castelo Branco', 'Covilhã', 'Fundão', 'Idanha-a-Nova', 'Oleiros',
        'Penamacor', 'Proença-a-Nova', 'Sertã', 'Vila de Rei', 'Vila Velha de Ródão',
        'Mação', 'Ourém', 'Tomar', 'Torres Novas', 'Abrantes', 'Alcanena', 'Constância',
        'Entroncamento', 'Ferreira do Zêzere', 'Sardoal', 'Vila Nova da Barquinha'
    ],
    Lisboa: [
        'Amadora', 'Cascais', 'Lisboa', 'Loures', 'Odivelas', 'Oeiras', 'Sintra',
        'Vila Franca de Xira', 'Azambuja', 'Mafra', 'Sobral de Monte Agraço',
        'Alcochete', 'Almada', 'Barreiro', 'Moita', 'Montijo', 'Palmela', 'Seixal',
        'Sesimbra', 'Setúbal'
    ],
    Alentejo: [
        'Alter do Chão', 'Arronches', 'Avis', 'Campo Maior', 'Castelo de Vide', 'Crato',
        'Elvas', 'Fronteira', 'Gavião', 'Marvão', 'Monforte', 'Nisa', 'Ponte de Sor', 'Portalegre',
        'Alandroal', 'Arraiolos', 'Borba', 'Estremoz', 'Évora', 'Montemor-o-Novo', 'Mora',
        'Mourão', 'Portel', 'Redondo', 'Reguengos de Monsaraz', 'Vendas Novas', 'Viana do Alentejo',
        'Vila Viçosa',
        'Aljustrel', 'Almodôvar', 'Alvito', 'Barrancos', 'Beja', 'Castro Verde', 'Cuba',
        'Ferreira do Alentejo', 'Mértola', 'Moura', 'Ourique', 'Serpa', 'Vidigueira',
        'Alcácer do Sal', 'Grândola', 'Odemira', 'Santiago do Cacém', 'Sines',
        'Almeirim', 'Alpiarça', 'Benavente', 'Cartaxo', 'Chamusca', 'Coruche', 'Golegã',
        'Rio Maior', 'Salvaterra de Magos', 'Santarém'
    ],
    Algarve: [
        'Albufeira', 'Alcoutim', 'Aljezur', 'Castro Marim', 'Faro', 'Lagoa', 'Lagos', 'Loulé',
        'Monchique', 'Olhão', 'Portimão', 'São Brás de Alportel', 'Silves', 'Tavira',
        'Vila do Bispo', 'Vila Real de Santo António'
    ],
    Açores: [
        'Angra do Heroísmo', 'Calheta', 'Corvo', 'Horta', 'Lajes das Flores', 'Lajes do Pico',
        'Madalena', 'Nordeste', 'Ponta Delgada', 'Povoação', 'Ribeira Grande', 'Santa Cruz da Graciosa',
        'Santa Cruz das Flores', 'São Roque do Pico', 'Velas', 'Vila do Porto',
        'Vila Franca do Campo', 'Vila da Praia da Vitória'
    ],
    Madeira: [
        'Calheta', 'Câmara de Lobos', 'Funchal', 'Machico', 'Ponta do Sol', 'Porto Moniz',
        'Porto Santo', 'Ribeira Brava', 'Santa Cruz', 'Santana', 'São Vicente'
    ]
}

const AMBIGUOUS = new Set(['Calheta', 'Lagoa'])

const BY_CONCELHO = new Map()
for (const [nuts2, names] of Object.entries(GROUPS)) {
    for (const name of names) {
        if (AMBIGUOUS.has(name)) continue
        if (!BY_CONCELHO.has(name)) BY_CONCELHO.set(name, nuts2)
    }
}

export function nuts2FromConcelho (concelho) {
    if (!concelho) return null
    const name = String(concelho).trim()
    if (!name || name === 'Nacional') return null
    if (AMBIGUOUS.has(name)) return null
    return BY_CONCELHO.get(name) || null
}

export function nuts2FromPrograma (programa) {
    const text = String(programa || '')
    if (/açores|acores/i.test(text)) return 'Açores'
    if (/madeira/i.test(text)) return 'Madeira'
    if (/lisboa/i.test(text)) return 'Lisboa'
    if (/alentejo/i.test(text)) return 'Alentejo'
    if (/algarve/i.test(text)) return 'Algarve'
    if (/norte/i.test(text)) return 'Norte'
    if (/centro/i.test(text)) return 'Centro'
    return null
}

export function projectRegion (project) {
    const concelho = project?.concelho || null
    const nuts2 = nuts2FromConcelho(concelho) || nuts2FromPrograma(project?.programa) || null
    return {
        concelho: concelho || null,
        nuts2: nuts2 || 'sem região'
    }
}
