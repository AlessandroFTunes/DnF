# core

Regras de negócio, API e banco de dados do DnF (Hono + Drizzle + Postgres).

O backend tem três camadas por módulo:

- **domain** — fora do core, em `packages/domain` (`@dnf/domain/<módulo>`): `<módulo>.domain.ts` (schemas Zod e regras
  puras) e `<módulo>.sql.ts` (a tabela Drizzle)
- **repository** — `src/<módulo>/<módulo>.repository.ts`: só as consultas ao banco
- **controller** — `src/api/<módulo>/<módulo>.controller.ts` + `<módulo>.routes.ts`: lê a requisição, valida com o
  domain, decide quem pode o quê e chama o repository

O resto:

- `src/<módulo>/index.ts` — as chamadas do app à API (`@dnf/core/<módulo>`), com os schemas reexportados do domain
- `src/db/` — a conexão (`Db`) e a listagem paginada (`listing`)
- `src/api/` — `Api.create` e um controller por módulo (só o servidor importa)
- `src/http/` — o cliente da API que o app e o DM-Control usam
- `drizzle/` — migrations (geradas com `bun run db:generate`; rodam sozinhas ao subir a API)
- `server.ts` — entrada da API (`bun run api`)
- `deploy/` — modelo do compose do NAS
- `piper-http/` — ponte HTTP do Piper (voz de reserva do Grande Sábio)

Rodar local: `docker compose up -d --wait api` na raiz. Detalhes e variáveis no `CLAUDE.md` da raiz.
