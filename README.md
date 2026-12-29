# API Aberta — Conector de Fundos Europeus

Microserviço das listas oficiais de beneficiários e projetos de fundos europeus em Portugal: Portugal 2020 (incluindo REACT-EU), MAR 2020, Portugal 2030 e PRR.

Os dados são públicos, sem autenticação na origem, e ficam indexados por NIF quando a entidade não é uma pessoa singular anonimizada.

## Fontes e licenças

Todas as listas são resolvidas em tempo de ingestão pela API de [dados.gov.pt](https://dados.gov.pt). O conector guarda o URL do recurso, o `last_modified` e o hash do ficheiro. Se o `last_modified` não mudou, o ficheiro não é descarregado outra vez.

| Fonte | Dataset | Entidade | Licença |
|---|---|---|---|
| PT2020 + REACT-EU | [datasets-do-portugal-2020](https://dados.gov.pt/datasets/datasets-do-portugal-2020) — Lista de Beneficiários, Lista de Projetos Aprovados (operações), Lista de Projetos Aprovados MAR 2020 | AD&C | CC-BY 4.0 |
| PT2030 operações | [datasets-pt2030-03-lista-de-operacoes-pt2030](https://dados.gov.pt/datasets/datasets-pt2030-03-lista-de-operacoes-pt2030) | AD&C | Licença não especificada na origem |
| PT2030 entidades | [datasets-pt2030-05-lista-de-entidades-pt2030](https://dados.gov.pt/datasets/datasets-pt2030-05-lista-de-entidades-pt2030) | AD&C | Licença não especificada na origem |
| PRR projetos | [dataset-estrutura-de-missao-prr-projetos-2](https://dados.gov.pt/datasets/dataset-estrutura-de-missao-prr-projetos-2) | Estrutura de Missão Recuperar Portugal | Licença não especificada na origem |
| PRR entidades | [dataset-estrutura-de-missao-prr-entidades-1](https://dados.gov.pt/datasets/dataset-estrutura-de-missao-prr-entidades-1) | Estrutura de Missão Recuperar Portugal | Licença não especificada na origem |

Cada resposta da API inclui o bloco `fontes` com o dataset oficial, a licença, o URL do recurso e o `last_modified`.

Os XLSX são lidos em *streaming* (ExcelJS). O ficheiro completo nunca é carregado para memória.

## Memória

Medição local da ingestão de **PRR entidades** (859 117 linhas, XLSX de 46 MiB), RSS do processo Node:

| Corrida | Pico de RSS |
|---|---|
| Sem limite (`UPSERT_BATCH_SIZE=500`, mapa de concelhos em memória) | **1043,2 MiB** |
| Com limite (`--max-old-space-size=320`, lotes de 50, concelhos gravados em *streaming*) | **378,2 MiB** |

O servidor de produção tem pouca RAM. `npm start`, `npm run ingest` e o PM2 usam `--max-old-space-size=320`. O pico limitado ficou abaixo de 400 MiB.

## Privacidade

As pessoas singulares já vêm pseudonimizadas nas fontes:

- PT2020, MAR 2020 e PT2030 usam códigos que começam por `A` / `AA` / `AB` em vez do NIF. O nome ainda aparece no ficheiro oficial; este conector **não o guarda nem o expõe**.
- O PRR substitui o nome por `RGPD` e trunca o NIF a 8 dígitos. Também não se guarda o NIF truncado nem o nome.

Essas linhas ficam com `tipo: individual-anonymised`, sem NIF e sem nome, e só entram em contagens e agregados. `GET /fundos-eu/beneficiarios?tipo=individual-anonymised` devolve 400.

Os NIF portugueses são validados pelo dígito de controlo. Um NIF inválido **não é descartado em silêncio**: fica gravado com `nif_valido: false`.

Classificação:

- `empresa` — NIF válido começado por 5
- `organismo-publico` — NIF válido começado por 6
- `outro` — restantes identificadores (incluindo NIF inválidos e fornecedores estrangeiros)
- `individual-anonymised` — pessoas singulares

## Endpoints

O gateway deverá expor estes caminhos como `/v1/fundos-eu/...`.

- `GET /health` — estado do serviço (o collector chama este caminho)
- `GET /status` / `GET /fundos-eu/status` — estado, última ingestão e fontes
- `GET /meta` / `GET /fundos-eu/meta` — metadados
- `GET /fundos-eu/beneficiarios?nif=&nome=&fonte=&periodo=&tipo=`
- `GET /fundos-eu/beneficiarios/:nif` — todos os fundos europeus desse NIF, por fonte e programa
- `GET /fundos-eu/projetos?nif=&fonte=&programa=&concelho=`
- `GET /fundos-eu/projetos/:id` — `id` = `fonte:codigo_operacao`
- `GET /fundos-eu/stats` — totais por fonte, NIF distintos, empresas, última actualização
- `GET /fundos-eu/fontes` — cada fonte com URL oficial, licença, `last_modified` e contagens
- `GET /fundos-eu/agregados/resumo?fonte=&periodo=` — totais pré-calculados por fonte e programa
- `GET /fundos-eu/agregados/ranking?por=beneficiario&fonte=&programa=&regiao=&tipo=&limit=` — maiores beneficiários identificados
- `GET /fundos-eu/agregados/regioes?nivel=nuts2|concelho` — montantes e projetos por região
- `GET /fundos-eu/agregados/programas` — por programa e fundo
- `GET /fundos-eu/agregados/serie?granularidade=ano` — evolução por ano

Os agregados são recalculados no fim de cada ingestão. No arranque, se as coleções de agregados estiverem vazias e já houver projetos, o pré-cálculo corre uma vez. Todas as respostas de agregados incluem `ultima_atualizacao`, `cobertura` e `regra_dupla_contagem`.

### Regra de não duplicação

- Resumo, regiões, programas e série somam **apenas** `eu_projects` (uma linha por fonte + código da operação).
- A lista de beneficiários PT2020/REACT-EU **não** é somada à lista de operações.
- No PRR, os montantes dos projetos **não** são somados aos montantes das entidades.
- O ranking usa participações com NIF, uma vez por fonte + operação + NIF (fica o maior montante se o mesmo NIF tiver vários papéis). Ficam de fora os indivíduos anonimizados e o papel `Fornecedor`.
- Quando a participação PT2020 não traz montante, o ranking reparte o montante da operação pela percentagem do beneficiário.

As listas devolvem `{ data, meta, fontes }` (`page`, `limit`, `total`, `pages`). Os nomes dos campos estão em português, em `snake_case`.

O concelho só existe nas entidades do PRR (`localizacao_sede`). As listas PT2020/PT2030 desta fase não trazem concelho.

## Recolha

Ingestão diária às **04:00 Europe/Lisbon** (`node-cron`), e no arranque se `eu_projects` estiver vazia. Cada recurso é um *upsert* idempotente por fonte + código da operação + NIF (as pessoas anonimizadas usam uma chave interna sem NIF).

```bash
npm run ingest
npm run ingest -- --force
npm run ingest -- --only=prr-projetos,prr-entidades
```

## Configuração

```bash
npm install
cp .env.example .env
npm start
```

| Variável | Predefinição |
|---|---|
| `PORT` | `3022` |
| `NODE_ENV` | `production` no PM2 |
| `MONGO_URI` | `mongodb://localhost:27017/apiaberta-fundos-eu` |
| `MONGODB_URI` | alias de `MONGO_URI` |
| `DATA_DIR` | `./data` |
| `XLSX_MAX_SIZE` | `262144000` (250 MiB) |
| `UPSERT_BATCH_SIZE` | `50` |
| `QUERY_MAX_TIME_MS` | `5000` |

Fora de `NODE_ENV=production` o conector recusa MongoDB remoto (incluindo Atlas). Os testes usam Mongo em memória.

```bash
npm test
```

## Arranque (PM2)

```bash
pm2 start ecosystem.config.cjs
```

Nome do processo: `apiaberta-fundos-eu`. Porta **3022**. A porta 3021 está reservada a `transparencia.apiaberta.pt`.

## Gateway (`/v1/fundos-eu`)

Não altere o gateway neste repositório. No `apiaberta/gateway` é preciso:

1. `src/config.js` — acrescentar `{ name: 'Fundos Europeus (PT2020 / PT2030 / PRR)', prefix: '/fundos-eu', target: process.env.FUNDOS_EU_SERVICE_URL || 'http://localhost:3022' }`
2. `.env.example` — `FUNDOS_EU_SERVICE_URL=http://localhost:3022`
3. `src/plugins/cache.js` — TTL sugerido `/fundos-eu`: `3600` (as fontes PT2020 são mensais; o PRR actualiza todos os dias)

O proxy já tira o prefixo `/v1` e reencaminha `/fundos-eu/...` para este conector. O collector de estado chama `GET http://localhost:3022/health`.

## Licença

MIT
