# Hardware Hunter

Aplicação para buscar anúncios de hardware na OLX, pontuar oportunidades e manter pesquisas salvas, resultados, favoritos e histórico no PostgreSQL.

## Rodar localmente com Docker

Requer Docker Desktop ativo. Na pasta `hardware-hunter`:

```bash
docker compose up --build -d
```

A interface abre em `http://localhost:5173` e a API em `http://localhost:3000`. O Compose inicia um PostgreSQL local e preserva os dados nos volumes `hunter_postgres_data` e `hunter_node_modules_v2`. Para parar sem apagar dados:

```bash
docker compose down
```

`docker compose down -v` também apaga o banco local.

## Deploy

`render.yaml` descreve o serviço Node da API e o PostgreSQL gratuito do Render. O banco gratuito expira após 30 dias. A Vercel hospeda apenas o frontend; configure `VITE_API_BASE_URL` no projeto Vercel com a URL pública do serviço Render, sem barra final.

Na máquina local, deixe `VITE_API_BASE_URL` vazio: o Vite encaminha `/api` para `localhost:3000`. Configure `ACCESS_CODE` como variável secreta no serviço da API no Render; ela protege a plataforma e as rotas da API. Em desenvolvimento local, a tela fica liberada.

Ao iniciar, o servidor importa as pesquisas salvas compatíveis com OLX que ainda não existirem no PostgreSQL, preservando as pesquisas já salvas.

## Comandos

```bash
npm run typecheck
npm run build
npm run test
npm run lint
npm run seed
```

## Arquitetura

```text
OLX → cliente HTTP → parser → filtros → tags e score → PostgreSQL → API Express → React
```

- `apps/server/src/olx/`: montagem de URLs, cliente, parser e configuração OLX
- `apps/server/src/repositories/`: consultas assíncronas ao PostgreSQL
- `apps/web/`: React, Vite e interface
- `shared/types.ts`: contratos compartilhados pela API e interface
- `compose.yaml`: ambiente local com frontend, API e PostgreSQL
- `render.yaml`: API e PostgreSQL no Render

O backend não tenta resolver desafios ou captchas. Se a OLX recusar a requisição, a busca termina com uma mensagem de erro.
