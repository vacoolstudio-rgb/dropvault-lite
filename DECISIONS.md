# Decisions

The three decisions the brief asks for, caching, and the AI workflow; paths point at the code.

## 1. Inventory and concurrency

Options: (a) a conditional `UPDATE` with the invariant in `WHERE`; (b) `SELECT … FOR UPDATE` and a
check in code; (c) an optimistic `version` column with retry; (d) a Redis Lua script.

Choice: (a). `offer_inventory` holds `stock_total`, `stock_reserved`, `stock_sold`. A reservation is
`INSERT reservations` then `UPDATE offer_inventory … WHERE opens_at <= $now AND stock_reserved +
stock_sold + $qty <= stock_total`; zero rows means sold out (or not open, read once to name it).
Under READ COMMITTED Postgres re-evaluates the `WHERE` on the newest row version after the lock
wait, so 200 concurrent requests serialize on one row and exactly 20 pass. `CHECK` constraints on
the counters are the last line of defence; a partial unique index allows one active reservation per
player and offer. Lock order everywhere: `payments → reservations → offer_inventory`.
Code: `apps/api/src/modules/inventory/infrastructure/repositories/reservation.repository.ts`, migration `*_init`.

Trade-off: one hot row per offer (fine for pooled stock); losers pay an `INSERT` plus rollback.

## 2. Reservation expiry

Options: (a) per-reservation timers or Redis TTL; (b) a periodic sweeper; (c) releasing inside the
reserve transaction; (d) a sweeper plus release on demand in its own transaction.

Choice: (d). State is `status` + `expires_at` on the row; nothing is scheduled per reservation. One
SQL statement `releaseExpired(now, offerId?)` flips expired active rows and returns their units
(`stock_reserved -= qty`, re-checked with `stock_reserved >= qty`). A `setInterval` sweeper runs it
for all offers every `SWEEP_INTERVAL_SECONDS`; the reserve service runs it for one offer only after
`SOLD_OUT` / `ALREADY_RESERVED`, in a separate short transaction, and retries once if something was
released — not inside the reserve transaction, where a `SOLD_OUT` rollback would undo the release
and every loser would take the hot row twice. Time comes from a `Clock` port, so tests advance a fake
clock; the SPA computes `active | expired` the same way and re-reads the cache; the server judges.
Code: `apps/api/src/modules/inventory/application/services/reservation.service.ts`,
`.../infrastructure/schedulers/expiry.scheduler.ts`, `apps/web/src/shared/time/status.ts`.

Trade-off: availability may lag by one sweep interval; a loser pays one extra short transaction.

## 3. Webhooks

Options for idempotency: (a) an inbox keyed by `eventId`; (b) a payment status check only; (c) both.
Choice: (c), in this order: verify the HMAC-SHA256 signature over `eventId.paymentId.status`
before any transaction; then `SELECT … FROM payments WHERE id = $p FOR UPDATE` (an unknown payment
is a 404 before anything is written); then `INSERT webhook_inbox … ON CONFLICT (event_id) DO
NOTHING` — a conflict returns the stored outcome with `duplicate: true`; then the effects; then the
outcome is stored. `succeeded` converts the reservation (`status = 'active' AND expires_at > $now`)
and creates the order; `failed` cancels it and returns the units at once.

A `succeeded` webhook after the window ended and the units were resold: the conditional update of
the reservation affects zero rows, so no order is created, the units are released if the sweeper
had not done it yet, the payment becomes `refund_required` and the provider gets 200. Re-reserving
would need a second reservation path and could break the stock invariant; "first to pay inside the
window wins" is the drop's contract.
Code: `apps/api/src/modules/checkout/application/services/webhook.service.ts`, `apps/api/test/checkout.test.ts`.

## Caching during a live drop

- Never, enforced by `Cache-Control: no-store`: everything personal or transactional (session,
  reservations, payments, purchases, admin orders, the webhook); no browser or proxy keeps it.
- Validated, never trusted stale: `GET /api/offers` and `/api/offers/:id` go out as
  `private, no-cache` with a weak ETag; a repeat with `If-None-Match` costs a 304 and no body, and
  a reservation changes the ETag because the counters are in the body. The Reserve button is never
  decided from a cached list, only by the conditional `UPDATE` on the server.
- Cached briefly: `GET /api/games` is `public, max-age=60, stale-while-revalidate=300`; hashed SPA
  bundles are `immutable` for a year, `index.html` is `no-cache` (nginx).
- In process, behind the `TtlCache` port on the `Clock`: resolved sessions for 30 s per player (a
  deleted or demoted player is accepted for up to 30 s, logout evicts at once), games for 60 s.
- SPA cache lifetimes after the last subscriber leaves: games 600 s, offers 60 s, private 30 s,
  payment 0. Price: the catalogue can lag by one poll interval; stock itself never does.

## Logging, and why no metrics or tracing

Request lines carry `x-request-id`; every business step is one structured `event` line through a
`Logger` port; 401 / 403 and bad signatures are `warn` security events; cookies, signatures and
secrets are redacted. Login is rate-limited (10/min per ip+username, 429); nothing else is. Metrics and
tracing are out of the brief. Not done by decision: purchases pagination, a sessions table, reservation
rules in the domain, module option objects.

## AI workflow

Claude Code was the main development tool. `CLAUDE.md` holds the six invariants, the technical
rules (time through a `Clock` port, conditional updates, lock order, `Result` instead of throws),
the lint-enforced module boundaries with probe files that must fail, and the front-end agreement.
`docs/PLAN.md` was approved before the first line of code; every commit ran the same gate (lint,
probes, prettier, typecheck, tests); `AI_LOG.md` carries every prompt verbatim in the commit it
produced, except entries 8–9, which landed one commit late (see their headings).

Two real cases where Claude was wrong. First, the initial `POST /api/payments` (commit 4) checked
for an existing payment before locking the reservation row: two parallel clicks on "Pay" both passed
the check, the second `INSERT` hit the unique index and the recovery `SELECT` ran in an already
aborted transaction — a 500 instead of the same payment twice. The review of commits 2–5 caught it
by reading the lock sequence (`AI_LOG.md`, prompt 5, item 4); commit 6 re-checks the payment after
the reservation lock and the parallel-payment test in `apps/api/test/checkout.test.ts` pins it.

Second, the SPA's 401 handling: a listener invalidated the `Session` tag — the very tag the rejected
`auth/me` query still provided (RTK Query records `providesTags` on rejection too), so every anonymous
load refetched `auth/me` in a loop at about 100 requests per second. Tests and the gate never saw it
because no test started the whole application; the live run caught it in the Network tab and the api
log. Commit 11 keeps `Session` out of the 401 invalidation and guards `sessionExpired` behind "not
auth/me" and "a player is signed in"; `apps/web/src/app/store.spec.ts` pins it.
