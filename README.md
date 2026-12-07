# DropVault Lite

A small store for limited in-game offer drops: fixed units, a set opening time, 1–3 units reserved
for a short window (5 minutes by default), and a purchase that completes only when the mock payment
provider confirms it through a webhook.

Stack: Fastify 5 + Prisma 7 + PostgreSQL 17, Vite + React 19 + RTK Query, zod contracts shared by
both. Built with Claude Code (see `AI_LOG.md`, `DECISIONS.md`, `CLAUDE.md`).

## Run it

```bash
docker compose up --build
```

Then open http://localhost:8080. The api container migrates, seeds (2 players, 2 games, 40 offers,
one opening 2 minutes after start) and serves on :3000; nginx serves the SPA and proxies `/api`.
`GET /api/health` is the liveness probe compose waits on. A second start with the saved volume does
not reseed; for a fresh demo run `docker compose down -v && docker compose up --build`.

## Test logins

| Player | Password  | Role                  |
| ------ | --------- | --------------------- |
| alice  | dropvault | admin (also a player) |
| bob    | dropvault | player                |

## Run the tests

```bash
docker compose up -d db
npm install
npm test
```

Unit tests plus integration tests against the `dropvault_test` database (migrated by the test
setup). The two tests the brief requires: `apps/api/test/reservations.test.ts` (R18: 200 parallel
players on 20 units → exactly 20) and `apps/api/test/checkout.test.ts` (R19: controlled clock,
expiry, webhook delivered twice → one order). `npm run gate` adds lint, probes, prettier, typecheck.

## Develop locally

```bash
docker compose up -d db
npm install
npm run dev
```

`npm run dev` migrates and seeds, then starts the api on :3000 and Vite on :5173 with `/api`
proxied. Variables come from `.env` (copy `.env.example`).

## Optional items (brief §6)

Done: per-player purchase limit, QR code on each paid receipt, minimal admin page (create a drop,
list orders), webhook signature check (HMAC-SHA256).
Not done: live stock push (the SPA polls: list 5 s, offer 2 s, pending payment 1 s), cache write-up
(three lines in `DECISIONS.md`). Nothing was cut from the plan; known limitations are in
`docs/PLAN.md` §8 (single api instance, sweeper without LIMIT, cookie not `Secure` behind plain http).
