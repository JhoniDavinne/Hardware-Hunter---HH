# Hardware Hunter

Aplicação web local para pesquisar a categoria Informática da OLX, consolidar anúncios, pontuar oportunidades e guardar histórico neste computador. Ela não é a extensão de navegador da raiz do repositório.

A interface abre em `http://localhost:5173`. A API fica em `http://localhost:3000`. O navegador fala só com a API local. Quem acessa a OLX é o backend.

## Arquitetura

```text
URL Builder → cliente HTTP → parser → anúncio normalizado
→ filtros → tags → score → SQLite → API → React
```

Tudo que é específico da OLX fica em `apps/server/src/olx/`. O restante trabalha com anúncios normalizados.

```text
hardware-hunter/
├── apps/server/     Express, SQLite, coleta e ranking
├── apps/web/        React e Vite
├── shared/types.ts  contratos da API
└── data/            hardware-hunter.sqlite
```

## Stack

Node.js, TypeScript, Express, better-sqlite3, Cheerio, Zod, React, Vite, Tailwind CSS, TanStack Query e Vitest.

## Instalação

Na pasta `hardware-hunter`:

```bash
npm install
npm run dev
```

Na raiz do repositório, o mesmo efeito é `npm run dev:web`.

Outros comandos:

```bash
npm run build
npm run test
npm run typecheck
npm run lint
npm run seed
```

`npm run seed` grava três anúncios de exemplo para a interface funcionar sem a OLX.

## Banco SQLite

O arquivo `data/hardware-hunter.sqlite` é criado na primeira execução. Tabelas:

- `advertisements`: anúncio, preço, URL, imagem, local, score, tags e datas de visto
- `favorites`: anúncios marcados
- `saved_searches`: pesquisas nomeadas
- `search_runs`: cada execução, com progresso e métricas
- `search_run_ads`: o que entrou na execução e se era novo

## Como funciona a busca OLX

1. O formulário monta um pedido.
2. `OlxUrlBuilder` gera uma URL por subcategoria.
3. O backend baixa o HTML com concorrência limitada, timeout e nova tentativa. Se a OLX recusar o HTTP do Node, a mesma URL é aberta no Chrome ou no Edge instalado na máquina, uma página por vez, com uma pausa curta entre as visitas. Não há tentativa de resolver desafio ou captcha.
4. O parser tenta, nesta ordem: `__NEXT_DATA__`, JSON-LD, links semânticos e uma heurística de URL.
5. Duplicados saem pelo id numérico da URL.
6. Filtros, tags e score rodam localmente.
7. O anúncio novo fica `NOVO`. Se o id já existia, fica `VISTO` e `last_seen_at` é atualizado.

A paginação usa o parâmetro `o`, inclusive `o=1` na primeira página. Sem subcategoria marcada, a URL fica em `/informatica/{local}`. Se a OLX repetir os mesmos ids ou devolver duas páginas vazias, a coleta daquela categoria para.

## Parâmetros suportados

Centralizados em `apps/server/src/olx/config/params.ts`.

| Uso | Parâmetro |
| --- | --- |
| Texto | `q` |
| Benefício OLX | `opst` (1 pago online, 2 entrega, 3 frete grátis, 4 sem juros) |
| Anunciante | `f` (`p` particular, `c` profissional) |
| Mais recente | `sf=1` |
| Menor preço | `sp=1` |
| Maior preço | `sp=5` |
| Preço mínimo e máximo | `ps`, `pe` |
| Página | `o` |

O caminho usado é `/informatica/{subcategoria}/{local}`. Sem subcategoria, `/informatica/{local}`. Brasil usa o slug `brasil`. São Paulo usa `estado-sp`.

A OLX recebe um valor de `opst` por vez. Se vários benefícios forem marcados, a busca usa o primeiro e avisa.

## Como adicionar categorias

Edite `apps/server/src/olx/config/categories.ts`. O slug precisa ser o da URL real da OLX. O peso entra no score pela tabela `CATEGORY_SCORE` em `ranking/scoreRules.ts`.

## Como adicionar filtros

Filtros nativos: só em `olx/config/params.ts` e no `OlxUrlBuilder`.

Filtros locais (palavras, obrigatoriedade ANY/ALL, exclusão ocultar ou penalizar, score mínimo): `filters/localFilters.ts`. A ordenação local é só no frontend e não muda a URL da OLX.

## Como criar novas tags

Inclua um item em `apps/server/src/ranking/tagRules.ts`:

```ts
{ tag: "B760", keywords: ["b760"] }
```

Não é preciso criar um `if` novo.

## Como alterar o score

Edite `apps/server/src/ranking/scoreRules.ts`. Cada regra vira uma linha do detalhamento (`+30 não liga`). Preço, categoria e anúncio recente também estão no `scoreEngine.ts`.

## Como atualizar o parser OLX

Se a OLX mudar o HTML, ajuste a estratégia correspondente em `apps/server/src/olx/parser/strategies.ts`. Os seletores CSS ficam em `olx/selectors/selectors.ts`. Uma página HTTP 200 sem anúncios gera o aviso `Possível alteração no HTML da OLX.`

## Como rodar os testes

```bash
npm run test
```

Cobrem URL, normalização, id, preço, filtros, tags, score, deduplicação e o parser com HTML de exemplo.

## Limites

Não há login, proxy, nem tentativa de passar por bloqueio. Se a OLX recusar a requisição, a busca termina com `A OLX recusou a requisição.` A atualização automática e a notificação funcionam só com esta aba aberta.
