# DropVault Lite

A small store for limited in-game offer drops: fixed units, a set opening time, 1–3 units reserved
for a short window (5 minutes by default), and a purchase that completes only when the mock payment
provider confirms it through a webhook. First to pay inside the window wins; a late confirmation
sells nothing and is marked `refund_required`. Stack: Fastify 5 + Prisma 7 + PostgreSQL 17, Vite +
React 19 + RTK Query, shared zod contracts. Built with Claude Code (`AI_LOG.md`, `DECISIONS.md`, `CLAUDE.md`).

## Run it

```bash
docker compose up --build
```

Then open http://localhost:8080. The api container migrates, seeds (2 players, 2 games, 40 offers,
one opening 2 minutes after start) and serves on :3000; nginx serves the SPA and proxies `/api`.
`GET /api/health` is liveness (process up), `GET /api/ready` is readiness (database answers) and the probe compose waits on. http://localhost:3000/docs is Swagger UI (loaded from jsDelivr) over `/docs/json`, the OpenAPI 3.1 document generated from the route zod schemas; every operation lists the canonical error body as its `default` response.
`docker compose logs -f api` shows one `event` line per step (`reservation.created`, `payment.created`,
`webhook.applied` with `duplicate: true` on a repeat, `security.rejected`). A restart with the saved
volume does not reseed; for a fresh demo run `docker compose down -v && docker compose up --build`.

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

Needs Node 22+. Unit tests plus integration tests against `dropvault_test`, created by the compose
init script when the `db` volume is first created and migrated by the test setup; if the volume
predates it, run `docker compose down -v` or create the database by hand. The two tests the brief requires: `apps/api/test/reservations.test.ts` (R18: 200 parallel
players on 20 units → exactly 20) and `apps/api/test/checkout.test.ts` (R19: controlled clock,
expiry, webhook delivered twice → one order). `npm run gate` adds lint, probes, prettier, typecheck.

## Develop locally

```bash
docker compose up -d db
npm install
npm run dev
```

`npm run dev` migrates, seeds, starts the api on :3000 and Vite on :5173 (`/api` proxied); `.env` from `.env.example`.

## Optional items (brief §6)

Done: per-player purchase limit, QR code on each paid receipt, minimal admin page (create a drop,
list orders), webhook signature check (HMAC-SHA256).
Live stock: done by polling (list 5 s, offer 2 s, pending payment 1 s, 5 s after two minutes), not by push; cache write-up:
the "Caching during a live drop" section of `DECISIONS.md`. Nothing was cut from the plan; known limitations are in
`docs/PLAN.md` §8 (single api instance, sweeper without LIMIT; the cookie is not `Secure` because compose
serves plain http — set `COOKIE_SECURE=true` behind https; login is limited to 10/min per ip+username, 429).
