# DropVault Lite — Plan

Budget: 4 h for api, web, verification and documents. Rule: for every decision, the simplest option that
holds the six invariants in CLAUDE.md. Optional items from brief §6: three planned (R21–R23), they go last in
their slice and are cut first; the HMAC webhook signature is the fourth optional item and is kept as part of
invariant 3 (without it the webhook can be forged from the browser). README lists all four as done.

## 1. Requirements (Given / When / Then; ref = brief section)

- **R1** (2.1) Given seeded offers / When `GET /api/offers?q=pack` / Then only offers whose name contains "pack" case-insensitively are returned. _Done: commit 5, `catalog.test.ts` R1._
- **R2** (2.1) Given offers across 2 games / When filtering by `gameId`, `category`, `opensFrom`, `opensTo`, `live=true`, `page` / Then the list matches all filters; `live` = opened and `available > 0`; filters and page are in the URL. _Done: commit 5 (`catalog.test.ts` R2) + commits 7–8 (URL codec `offers-filter.spec.ts`)._
- **R3** (2.1) Given an offer with `opensAt` in the future / When the player views it / Then a countdown from serverTime is shown and `POST /api/reservations` returns 409 `OFFER_NOT_OPEN`. _Done: commit 3 (`reservations.test.ts` R3) + commit 8 (`status.spec.ts`, Reserve disabled until the opening second)._
- **R4** (2.1) Given a fresh database / When the seed runs / Then ≈40 offers exist across 2 games and 3 categories, each with price, opensAt and stock; at least one opens 2 minutes after seed time. _Done: commit 2, `apps/api/test/seed.test.ts`._
- **R5** (2.2) Given an open offer with available ≥ qty / When a logged-in player reserves qty ∈ [1,3] / Then one reservation is created for all qty units with `expiresAt = now + RESERVATION_TTL_MINUTES`. _Done: commit 3, `reservations.test.ts` R5._
- **R6** (2.2, 3) Given an offer with N units / When any number of parallel reservation requests arrive / Then `stock_reserved + stock_sold <= stock_total` and no counter is negative, enforced by conditional UPDATE and CHECK. _Done: commit 3 (conditional UPDATE + CHECK), proven by R18._
- **R7** (2.2) Given an active reservation / When serverTime passes `expiresAt` / Then its units return to stock for everyone (release before a retried reserve, or the sweeper) and the reservation cannot be renewed (no such endpoint). _Done: commit 3, `reservations.test.ts` R7 (retry path and sweeper entry point)._
- **R8** (2.2, derived) Given a player with an active reservation on an offer / When the same player reserves the same offer again / Then 409 `ALREADY_RESERVED` (partial unique index); `GET /api/me/reservations` returns the player's active reservations so the SPA shows the live countdown instead of the form after a reload. _Done: commit 3, `reservations.test.ts` R8._
- **R9** (2.3) Given an active, unexpired reservation owned by the caller / When `POST /api/payments` / Then one pending payment exists for it (repeat call returns the same payment) with `amountMinor = qty × priceMinor`. _Done: commit 4, `checkout.test.ts` R9._
- **R10** (2.3) Given a pending payment / When the player picks succeed or fail on the SPA pay page / Then the mock provider does one HMAC-signed POST to `/api/webhooks/payment`. _Done: commit 4; tested since optional B through the transport seam (`settle.test.ts`)._
- **R11** (2.3) Given a succeeded webhook for a pending payment with an active reservation / When processed / Then one order is created, `stock_reserved -= qty`, `stock_sold += qty`, payment `succeeded`; the SPA shows "confirmed" only after `GET /api/payments/:id` says `succeeded`. _Done: commit 4 (`checkout.test.ts` R11/R12) + commit 8 (`/payments/:id` polls until terminal, `payment-state.spec.ts`)._
- **R12** (2.3, 3) Given a webhook already processed / When the same `eventId` arrives again / Then 200 with `duplicate: true` and still exactly one order. _Done: commit 4, `checkout.test.ts` R11/R12 and R19._
- **R13** (4.3) Given a succeeded webhook for a reservation whose window ended / When processed / Then no order, payment → `refund_required` (nobody refunds anything in this mock; the status says so), units are (or already were) back in stock, provider gets 200. _Done: commit 4, `checkout.test.ts` R13._
- **R14** (2.3) Given a failed webhook for a pending payment / When processed / Then payment `failed`, reservation `cancelled`, units return to stock immediately. _Done: commit 4, `checkout.test.ts` R14._
- **R15** (2.4) Given 2 seeded players / When `POST /api/auth/login` with valid credentials / Then an httpOnly signed cookie is set; no registration endpoint exists. _Done: commit 3, `auth.test.ts`._
- **R16** (2.4) Given a logged-in player / When `GET /api/me/purchases` / Then their payments with offer name, qty, time, status and orderId (when succeeded), newest first. _Done: commit 5, `purchases-admin.test.ts` R16._
- **R17** (2.4) Given player A's reservation/payment/purchases / When player B requests them by id / Then 404; the owner comes from the session cookie only. _Done: commits 3–5 (`reservations`, `checkout`, `purchases-admin` tests)._
- **R18** (3) Given an offer with 20 units and 200 players created by the test / When 200 reservations run in parallel / Then exactly 20 succeed and `stock_reserved = 20`. _Done: commit 3, `reservations.test.ts` R18._
- **R19** (3) Given FakeClock / When a reservation is created, the clock passes expiry and release runs, then a new reservation is paid and its webhook is delivered twice / Then units returned after expiry and exactly one order exists; same result every run, no waiting. _Done: commit 4, `checkout.test.ts` R19._
- **R20** (5) Given an empty machine with Docker / When `docker compose up --build` / Then db, api (migrate + seed + serve) and web are up; README lists test logins and what was cut.
- **R21** (6, optional) Given an offer with `perPlayerLimit = L` / When a player's converted + active units plus qty would exceed L / Then 409 `PLAYER_LIMIT_EXCEEDED`, checked inside the reservation transaction; covered by an integration test. _Done: commit 3, `reservations.test.ts` R21._
- **R22** (6, optional) Given a succeeded payment / When the receipt renders / Then a QR code encoding the order id is drawn locally (qrcode.react), no external service. _Done: commit 8 (`Receipt`, `PurchaseItem`)._
- **R23** (6, optional) Given a seeded player with role `admin` / When they open `/admin` / Then they can create a drop (`POST /api/admin/offers`) and see all orders (`GET /api/admin/orders`); non-admins get 403, role comes from the session. _Done: commit 5 (`purchases-admin.test.ts` R23) + commit 9 (`/admin` page, role-gated route and header link)._
- **R24** (3, derived) Given any response / When it is sent / Then it carries `X-Server-Time` from Clock; all countdowns and "open/closed" states in the SPA derive from it via one ticking source.

## 2. API

Error body everywhere: `{ "error": { "code": "SOLD_OUT", "message": "…", "details"?: unknown } }`. Validation → 400 `VALIDATION_ERROR` with zod issues in `details`. No session → 401 `UNAUTHORIZED`. All responses carry `X-Server-Time`.

| Method | Path                      | Body / query                                                                    | Success                                              | Errors                                                                                                       |
| ------ | ------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| GET    | /api/health               | —                                                                               | 200 `{ok:true}`                                      | —                                                                                                            |
| POST   | /api/auth/login           | `{username,password}`                                                           | 200 `{player}` + Set-Cookie                          | 400, 401 `INVALID_CREDENTIALS`                                                                               |
| POST   | /api/auth/logout          | —                                                                               | 204                                                  | —                                                                                                            |
| GET    | /api/auth/me              | —                                                                               | 200 `{player:{id,username,role}}`                    | 401                                                                                                          |
| GET    | /api/games                | —                                                                               | 200 `{items:[{id,name}]}`                            | —                                                                                                            |
| GET    | /api/offers               | `q, gameId, category, opensFrom, opensTo, live, page, pageSize`                 | 200 `{items:[OfferView], page, pageSize, total}`     | 400                                                                                                          |
| GET    | /api/offers/:id           | —                                                                               | 200 `OfferView`                                      | 404 `OFFER_NOT_FOUND`                                                                                        |
| POST   | /api/reservations         | `{offerId, qty}`                                                                | 201 `ReservationView`                                | 401, 404 `OFFER_NOT_FOUND`, 409 `OFFER_NOT_OPEN` / `SOLD_OUT` / `ALREADY_RESERVED` / `PLAYER_LIMIT_EXCEEDED` |
| GET    | /api/reservations/:id     | —                                                                               | 200 `ReservationView` (owner only)                   | 401, 404                                                                                                     |
| GET    | /api/me/reservations      | —                                                                               | 200 `{items:[ReservationView]}` (active, owner only) | 401                                                                                                          |
| POST   | /api/payments             | `{reservationId}`                                                               | 201 `PaymentView`                                    | 401, 404, 409 `RESERVATION_NOT_ACTIVE`                                                                       |
| GET    | /api/payments/:id         | —                                                                               | 200 `PaymentView` (owner only)                       | 401, 404                                                                                                     |
| POST   | /api/mock-provider/settle | `{paymentId, outcome:"succeeded"\|"failed"}`                                    | 200 `{delivered:true, webhook:{outcome,duplicate}}`  | 401, 404, 502 `PROVIDER_DELIVERY_FAILED`                                                                     |
| POST   | /api/webhooks/payment     | `{eventId, paymentId, status}` + `X-Signature`                                  | 200 `{outcome, duplicate}`                           | 400, 401 `INVALID_SIGNATURE`, 404 `PAYMENT_NOT_FOUND`                                                        |
| GET    | /api/me/purchases         | —                                                                               | 200 `{items:[PurchaseView]}`                         | 401                                                                                                          |
| POST   | /api/admin/offers         | `{gameId,name,category,priceMinor,currency,opensAt,stockTotal,perPlayerLimit?}` | 201 `OfferView`                                      | 400, 401, 403 `FORBIDDEN`                                                                                    |
| GET    | /api/admin/orders         | `page, pageSize`                                                                | 200 `{items:[AdminOrderView], total}`                | 401, 403                                                                                                     |

Views: `OfferView {id, gameId, gameName, name, category, priceMinor, currency, opensAt, stockTotal, stockReserved, available, perPlayerLimit}` (available = total − reserved − sold);
`ReservationView {id, offerId, qty, status, expiresAt, createdAt}`; `PaymentView {id, reservationId, offerId, qty, amountMinor, currency, status, orderId?, createdAt}`;
`PurchaseView {paymentId, orderId?, offerName, qty, amountMinor, currency, status, createdAt}`; `AdminOrderView {id, playerUsername, offerName, qty, amountMinor, currency, createdAt}`.
Pagination: `page` 1-based (max 100), `pageSize` default 20, max 50. All ids are UUID strings; timestamps ISO-8601 UTC. Payment status ∈ `pending | succeeded | failed | refund_required`. An invalid id in the path is 404 `NOT_FOUND`; a database outage is 503 `SERVICE_UNAVAILABLE`.

## 3. Database (Prisma schema + hand-written SQL in the same migration)

```
players          id uuid pk, username text unique, password_hash text, role enum PlayerRole, created_at timestamptz
games            id uuid pk, name text unique
offers           id uuid pk, game_id fk, name text, category enum OfferCategory,
                 price_minor int CHECK (>= 0), currency char(3), opens_at timestamptz, created_at timestamptz
offer_inventory  offer_id pk fk, stock_total int, stock_reserved int default 0, stock_sold int default 0, per_player_limit int null
reservations     id uuid pk, offer_id fk, player_id fk, qty int CHECK (BETWEEN 1 AND 3),
                 status enum ReservationStatus, expires_at timestamptz, created_at timestamptz
payments         id uuid pk, reservation_id fk unique, player_id fk, offer_id fk, qty int, amount_minor int, currency char(3),
                 status enum PaymentStatus, created_at, updated_at timestamptz
orders           id uuid pk, payment_id fk unique, player_id fk, offer_id fk, qty int, amount_minor int, currency char(3), created_at timestamptz
webhook_inbox    event_id text pk, payment_id fk, status text, outcome text, received_at timestamptz
```

```sql
ALTER TABLE offer_inventory ADD CONSTRAINT inv_non_negative CHECK (stock_reserved >= 0 AND stock_sold >= 0);
ALTER TABLE offer_inventory ADD CONSTRAINT inv_capacity     CHECK (stock_reserved + stock_sold <= stock_total);
CREATE UNIQUE INDEX reservations_one_active_per_player_offer ON reservations (player_id, offer_id) WHERE status = 'active';
CREATE INDEX reservations_active_expires_at ON reservations (expires_at) WHERE status = 'active';
CREATE INDEX offers_opens_at ON offers (opens_at);
```

**Reserve transaction** (READ COMMITTED, `now` read once from Clock; statement order respects `reservations → offer_inventory`), no release of expired rows inside it:

0. `SELECT o.opens_at, i.per_player_limit FROM offers o JOIN offer_inventory i …` (no lock): none → Err `OFFER_NOT_FOUND`; `opens_at > now` → Err `OFFER_NOT_OPEN`. Fast refusals before any write, so a drop's opening second leaves no dead tuples; the conditional UPDATE below stays the only guard of stock and time.
1. `INSERT reservations (status='active', expires_at = now + ttl)`; unique violation → Err `ALREADY_RESERVED`.
2. if the offer has `per_player_limit`: `SELECT SUM(qty) WHERE player_id, offer_id AND (status='converted' OR (status='active' AND expires_at > now))`; `> limit` → Err `PLAYER_LIMIT_EXCEEDED`.
3. `UPDATE offer_inventory i SET stock_reserved = i.stock_reserved + $qty FROM offers o WHERE o.id = i.offer_id AND i.offer_id = $o AND o.opens_at <= $now AND i.stock_reserved + i.stock_sold + $qty <= i.stock_total`; 0 rows → read `opens_at` once, only to name the cause: `opens_at > now` → Err `OFFER_NOT_OPEN`, else Err `SOLD_OUT`.

**Retry flow** (application service, outside the transaction): if the result is `SOLD_OUT` or `ALREADY_RESERVED`, run `releaseExpired(now, offerId)` in its own short transaction; if it released anything, retry the reserve transaction once; return the second result, or the first one when nothing was released.

**releaseExpired(now, offerId?)**, one statement, one transaction, `reservations → offer_inventory`:
`WITH exp AS (UPDATE reservations SET status='expired' WHERE status='active' AND expires_at <= $now [AND offer_id=$o] RETURNING offer_id, qty), agg AS (SELECT offer_id, SUM(qty)::int AS q FROM exp GROUP BY offer_id) UPDATE offer_inventory i SET stock_reserved = i.stock_reserved - agg.q FROM agg WHERE i.offer_id = agg.offer_id RETURNING i.offer_id, agg.q`.
The sweeper runs it without the offer filter every `SWEEP_INTERVAL_SECONDS`; tests call it directly.

## 4. Decisions (brief §4)

**D1 Inventory and concurrency.** Options: (a) atomic conditional UPDATE with the invariant in WHERE; (b) `SELECT … FOR UPDATE` then check in code; (c) optimistic version column with retry; (d) Redis Lua script.
Choice: (a), with CHECK constraints as the last line of defence and the open-time check joined into the same WHERE. Under READ COMMITTED Postgres re-evaluates the WHERE on the newest row version after the lock wait, so 200 concurrent updates serialize on one row and exactly 20 pass; the rest roll back their own INSERT.
Trade-off: one hot row per offer (fine, pooled stock per offer is the brief's model); losers do a wasted INSERT + rollback; no cross-offer atomicity, which nothing needs.

**D2 Reservation expiry.** Options: (a) per-reservation timers or Redis TTL; (b) periodic sweeper; (c) release inside the reserve transaction; (d) sweeper + release on demand in a separate transaction.
Choice: (d). State is `status` + `expires_at` on the row. `releaseExpired` is one SQL statement; a `setInterval` sweeper runs it for all offers so displayed availability stays fresh, and the reserve service runs it for one offer only after a `SOLD_OUT`/`ALREADY_RESERVED`, in its own short transaction, then retries once. It is deliberately not inside the reserve transaction: there a `SOLD_OUT` rollback would undo the release too, and every one of 200 losers would take the hot row twice. Time always comes from Clock, so tests advance a FakeClock and call the function; the interval is not started in tests.
Trade-off: displayed availability may lag by up to one sweep interval; the loser path costs one extra short transaction.

**D3 Webhooks.** Options for idempotency: (a) inbox table keyed by `eventId`; (b) payment status check only; (c) both in one transaction.
Choice: (c), in this order: `SELECT … FROM payments WHERE id=$p FOR UPDATE` (unknown payment → 404 before any write, otherwise the inbox FK would fail first), then `INSERT webhook_inbox … ON CONFLICT DO NOTHING` (conflict → return the stored outcome with 200, `duplicate: true`), then effects, then store the outcome. Signature: HMAC-SHA256 over `eventId.paymentId.status` with `WEBHOOK_SECRET`, checked before the transaction.
Late `succeeded` after expiry: the conditional `UPDATE reservations SET status='converted' WHERE id=$r AND status='active' AND expires_at > $now` affects 0 rows → no order, payment → `refund_required`, units released now if the sweeper had not done it yet, 200 to the provider.
Trade-off: a player who paid late sees "refund required" instead of goods. Re-reserving on a late webhook would need a second reservation path and could break invariant 2 under contention; "first to pay inside the window wins" is the drop's contract.

## 5. Mock provider

- The pay page is an SPA route `/pay/:paymentId` reading `GET /api/payments/:id`. Buttons: "Pay (succeed)", "Fail". Each calls `POST /api/mock-provider/settle`.
- `settle` (checkout module, infrastructure adapter) builds `{eventId: "evt_<paymentId>_<outcome>", paymentId, status}`, signs it, does one `fetch` POST to `http://127.0.0.1:${PORT}/api/webhooks/payment`, and returns the webhook's response. Then the SPA navigates to `/payments/:id` and polls it every 1 s until the status is terminal.
- "Deliver again" button on the pay page and on the receipt re-sends the same settle → same `eventId` → webhook answers `duplicate: true`; the order count stays 1. This is the live demo of R12.
- No queues, no timeouts, no retries. If the self-POST fails, `settle` answers 502 and the user may press again.
- Tests go through `settle` with an in-process transport (`app.inject`) and also post to the webhook directly with a valid signature.

## 6. Not doing (one-line reason each)

- Live stock push via polling/SSE/WS — optional §6 outside the chosen items; offer page refetches on navigation and focus.
- Cache write-up — optional §6 outside the chosen items.
- Money or stock ledger — counters + CHECK + inbox already hold the invariants; a ledger is a second source of truth to keep in sync.
- Metrics, tracing — not in the brief; the structured application log (request lines with `x-request-id`, one business event per step, warn-level security events, secrets redacted) is what a demo and a live session need.
- Rate limiters beyond the login one — not in the brief; a per-IP limiter collides with the 200-parallel test from one inject IP.
- helmet, swagger — not in the brief; SPA is served same-origin behind a proxy, contracts live in zod.
- Saga, outbox, circuit breaker, partitioning — one database, one transaction per use case; scale is out of scope (§7).
- CORS — Vite dev proxy and nginx in compose make the SPA same-origin.
- Registration, password reset, sessions table, refresh tokens — 2 seeded players and a signed cookie cover §2.4.
- Browser/e2e UI tests — budget; the two required tests are API-level.
- Everything in brief §7.

## 7. Commit order and time

| #     | Commit                                                                                                                   | Min     |
| ----- | ------------------------------------------------------------------------------------------------------------------------ | ------- |
| 1     | chore: npm workspaces, tsconfig, eslint + boundaries + probes, husky/commitlint, docker compose, CLAUDE.md, PLAN, AI_LOG | 30      |
| 2     | feat(db): prisma schema, hand-written SQL, seed (2 players, 2 games, ≈40 offers)                                         | 20      |
| 3     | feat(inventory): reserve + releaseExpired + retry, per-player limit, sweeper, test R18 (+ R21 test)                      | 35      |
| 4     | feat(checkout): payments, webhook with inbox + HMAC, mock provider settle, test R19                                      | 35      |
| 5     | feat(api): catalog list + filters, auth, my reservations, my purchases, admin endpoints                                  | 25      |
| 6     | review: `verification` skill report, no commit                                                                           | 10      |
| 7     | feat(web): scaffold, store, server clock, login, offers list with URL filters, offer page, reservation countdown         | 25      |
| 8     | feat(web): pay page, payment status polling, receipt with QR, my purchases                                               | 20      |
| 9     | feat(web): admin page (box: 15 min, cut if over)                                                                         | 15      |
| 10–11 | fix: after manual run and review                                                                                         | 15      |
| 12    | docs: README, DECISIONS.md, final AI_LOG.md                                                                              | 10      |
|       | **Total**                                                                                                                | **240** |

Cut order if late: 9 → R22 QR → R21 limit. Any cut is announced to the user before it happens, never after.

## 8. Assumptions and implementation decisions

- D4 (commit 2) Enumerations (`role`, `category`, reservation and payment status) are Postgres enum types generated by Prisma instead of `text + CHECK`: same invariant, typed client. Counters, qty, price and limit keep hand-written CHECKs.
- D5 (commit 2) Generator `prisma-client-js` (deprecated in 7, still supported): no generated source inside `src/`, so the strict compiler flags apply to our code only. `prisma` CLI is a runtime dependency because the api container runs `migrate deploy` itself.
- D7 (commit 3) Module layout refined (role folders per layer, `index.ts` per layer, mappers, `unwrap()`); the session guard lives in `shared/http/session.ts` and is fed by identity's `resolveSession`, so other modules depend on identity only through `AppModule`.
- D8 (commit 6) Checkout orchestration moved into application services over typed units of work; inventory offers the `ReservationFulfilment` port; `Payment`/`Order` are entities with transitions. Behaviour unchanged except the double-click fix: a second parallel `POST /api/payments` on one reservation now returns the same payment instead of 500 (re-check under the reservation lock; a unique violation afterwards is an invariant breach).
- D12 (commit 19) The SPA clock syncs only from fresh, non-cacheable answers; `me` rejections are read strictly (401 → anonymous, condition → no change, other → unresolved with retry); the session cookie carries `issuedAt` and is refused after `SESSION_TTL_HOURS` by the server clock. Not done, by decision: purchases pagination (B8), a sessions table (B1), reservation rules moved into the domain (A1, the hottest path half an hour before hand-in), module options objects (A4).
- D11 (optional B) The mock provider delivers through a `WebhookTransport` port: `HttpWebhookTransport` (one POST over loopback, 5 s abort) in the process, an `app.inject` transport in tests; the webhook URL is composed by `AppModule`. R10 is now covered by tests (owner check, duplicate through settle, 502 on transport failure and on a non-2xx answer).
- D10 (commit 13) Reserve refuses unknown and not-yet-open offers before the INSERT (no dead tuples at the opening second); the conditional UPDATE remains the only guard of stock and time. The inbox refuses an `eventId` reused for another payment with 409 `WEBHOOK_EVENT_MISMATCH`. `POST /api/payments` answers 201 on creation and 200 on the idempotent repeat. `GET /api/ready` (SELECT 1 under 1 s) is the compose healthcheck; `/api/health` stays liveness. P2028 is a 500, not a 503. Deadlocks and serialization failures are retried once. Codes `RESERVATION_NOT_FOUND` and `GAME_NOT_FOUND` replace the generic `NOT_FOUND` for domain lookups.
- D9 (fix(db)) Transactions carry explicit `maxWait`/`timeout` 10 s; database unreachable/lost/saturated (P1001, P1002, P1008, P1017, P2024, P2028, connection error texts) answers 503 `SERVICE_UNAVAILABLE`; `releaseExpired` re-checks `stock_reserved >= q` in WHERE and treats a short update as an invariant breach; payments index `(player_id, created_at DESC, id DESC)`, CHECKs on payment and order amounts and qty, `offer_inventory` fillfactor 70; `page` ≤ 100. `GET /api/health` is a liveness probe (process up), not readiness.
- Known limitations (one list):
  - Rate limiting only on `POST /api/auth/login` (10 per minute per ip+username, 429 `TOO_MANY_REQUESTS` with `Retry-After`, off under `NODE_ENV=test`); no limiter on reserve: a per-IP one collides with the 200-parallel test behind the docker bridge, a per-player one is the next step if abuse shows up.
  - Logout clears the cookie in the browser; the cookie value carries its issue time and the server refuses it after `SESSION_TTL_HOURS` by its own clock, so an intercepted value dies with the TTL, but there is no revocation list before that (no session table by design); resolved sessions are cached in process for 30 s, so a deleted or demoted player is accepted for up to 30 s (logout evicts the entry at once).
  - The sweeper runs without LIMIT — batch it with `FOR UPDATE SKIP LOCKED` at thousands of active reservations; one api instance is assumed (sweeper, seed and the in-process caches are not multi-instance safe).
  - The admin orders list takes `total` and rows in two snapshots; primary keys are UUID v4 (v7 through `IdGenerator` when the tables grow); `ILIKE` search has no `pg_trgm` index; `webhook_inbox(payment_id)` has no index because nothing reads the inbox by payment.
  - The session cookie is `Secure` only when `COOKIE_SECURE=true` (compose serves plain http); the webhook delivery log on the pay and payment pages lives in page memory and is gone after a reload; `Order.refundRequired` was not introduced because D3/R13 record no order for a late success.
- D6 (commit 2) `overrides: { "@prisma/config": { "effect": "3.22.6" } }` lifts `effect` past GHSA-7589-6fvf-x4pw (ReDoS); `@prisma/config` pins 3.20.0. Audit stays clean.
- Tests use `DATABASE_URL_TEST` (default: the compose `dropvault_test` database); it is a test-runner setting, not one of the app's 11 variables. `vitest` global setup runs `prisma migrate deploy` against it.

- Logins: `alice / dropvault` (role admin, also a player), `bob / dropvault`. Passwords hashed with `node:crypto` scrypt.
- Session: signed httpOnly cookie `sid` holding the player id (`@fastify/cookie`, `SESSION_SECRET`), SameSite=Lax.
- Docker images: `postgres:17-alpine`, `node:26-alpine` (matches local 26.9.0), `nginx:alpine` serving `apps/web/dist` with `try_files $uri /index.html` for SPA routes and `proxy_pass` of `/api/` to the api container.
- Seed `opensAt` values are relative to seed time (Clock), so one drop opens 2 minutes after `docker compose up`.
- SPA routes: `/login`, `/offers`, `/offers/:id`, `/pay/:paymentId`, `/payments/:id`, `/me/purchases`, `/admin` (the live reservation is shown on the offer page, there is no `/reservations/:id` page).
