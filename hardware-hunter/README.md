# Hardware Hunter

Aplicação web local para pesquisar a categoria Informática da OLX, consolidar anúncios, pontuar oportunidades e guardar histórico neste computador. Ela não é a extensão de navegador da raiz do repositório.

A interface abre em `http://localhost:5173`. Nesta versão o histórico fica no IndexedDB do navegador. Quem baixa cada página da OLX é a função `/api/olx`; filtro, score e gravação acontecem na aba aberta.

## Arquitetura

```text
URL Builder na aba → /api/olx baixa uma página → parser
→ filtros → tags → score → IndexedDB → React
```

Tudo que é específico da OLX fica em `apps/server/src/olx/`. O restante trabalha com anúncios normalizados.

```text
hardware-hunter/
├── api/olx.ts       uma página da OLX por chamada
├── apps/server/     parser, ranking e o Express antigo
├── apps/web/        React, Vite e IndexedDB
└── shared/types.ts  contratos
```

## Stack

Node.js, TypeScript, Cheerio, Zod, React, Vite, Tailwind CSS, TanStack Query, IndexedDB e Vitest.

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

## Dados no navegador

Anúncios, favoritos, pesquisas salvas, tags e execuções ficam no IndexedDB deste navegador. Tema e layout continuam no `localStorage`. Limpar os dados do site apaga o histórico. Ele não sincroniza com outro computador. O arquivo SQLite antigo, se existir em `data/`, não entra no site publicado.

## Como funciona a busca OLX

1. O formulário monta um pedido.
2. `OlxUrlBuilder` gera uma URL por subcategoria.
3. A aba pede uma página por vez em `/api/olx`, com timeout de 8 segundos. Não há Chrome de reserva nem tentativa de resolver desafio ou captcha.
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

## Publicar na Vercel

A raiz do projeto na Vercel é a pasta `hardware-hunter`. O build é `npm run build` e a saída é `dist/web`. A branch desta versão é `deploys-dbless`.

Defina `ACCESS_CODE` nas variáveis de ambiente de Production. Em produção a interface pede essa senha uma vez por sessão. No `npm run dev` local a senha fica desligada.

O plano Hobby basta: cada chamada baixa uma página só. Se o IP da Vercel for bloqueado, a busca termina com `A OLX recusou a requisição.`

## Limites

Não há proxy nem tentativa de passar por bloqueio. A atualização automática e a notificação funcionam só com esta aba aberta. Os dados somem se o navegador limpar o site.
