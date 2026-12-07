# Decisions

The three decisions the brief asks for, caching during a drop, and the AI workflow. File paths are
given so each claim can be checked against the code.

## 1. Inventory and concurrency

Options considered: (a) one atomic conditional `UPDATE` with the invariant in `WHERE`;
(b) `SELECT … FOR UPDATE` and a check in code; (c) optimistic `version` column with retry;
(d) a Redis Lua script.

Choice: (a). `offer_inventory` holds `stock_total`, `stock_reserved`, `stock_sold`. A reservation
is `INSERT reservations` followed by
`UPDATE offer_inventory … WHERE opens_at <= $now AND stock_reserved + stock_sold + $qty <= stock_total`;
zero affected rows means sold out (or not open yet, read once afterwards only to name the reason).
Under READ COMMITTED Postgres re-evaluates the `WHERE` on the newest row version after the lock
wait, so 200 concurrent requests serialize on one row and exactly 20 pass. `CHECK` constraints
(`stock_reserved >= 0`, `stock_sold >= 0`, `stock_reserved + stock_sold <= stock_total`) are the
last line of defence; a partial unique index allows one active reservation per player and offer.
Lock order everywhere: `payments → reservations → offer_inventory`.
Code: `apps/api/src/modules/inventory/infrastructure/repositories/reservation.repository.ts`,
migration `apps/api/prisma/migrations/*_init`.

Trade-off: one hot row per offer (fine for pooled stock); losers pay an `INSERT` plus rollback.

## 2. Reservation expiry

Options: (a) per-reservation timers or Redis TTL; (b) a periodic sweeper; (c) releasing inside the
reserve transaction; (d) a sweeper plus release on demand in its own transaction.

Choice: (d). State is `status` + `expires_at` on the row; nothing is scheduled per reservation.
One SQL statement `releaseExpired(now, offerId?)` flips expired active rows and returns their
units (`stock_reserved -= qty`, re-checked with `stock_reserved >= qty`). A `setInterval` sweeper
runs it for all offers every `SWEEP_INTERVAL_SECONDS`; the reserve service runs it for one offer
only after `SOLD_OUT` / `ALREADY_RESERVED`, in a separate short transaction, and retries once if
something was released. It is deliberately not inside the reserve transaction: a `SOLD_OUT`
rollback would undo the release and every loser would take the hot row twice. Time comes from a
`Clock` port, so the tests advance a fake clock and call the function; the interval never starts
in tests. The SPA computes `active | expired` from `expiresAt` and the server clock, then re-reads
the cache; the server stays the judge on every write.
Code: `apps/api/src/modules/inventory/application/services/reservation.service.ts`,
`apps/api/src/modules/inventory/infrastructure/schedulers/expiry.scheduler.ts`,
`apps/web/src/shared/time/status.ts`.

Trade-off: displayed availability may lag by one sweep interval; losers pay one extra short transaction.

## 3. Webhooks

Options considered for idempotency: (a) an inbox table keyed by `eventId`; (b) a status check on
the payment only; (c) both in one transaction.

Choice: (c), in this order: verify the HMAC-SHA256 signature over `eventId.paymentId.status`
before any transaction; then `SELECT … FROM payments WHERE id = $p FOR UPDATE` (an unknown payment
is a 404 before anything is written); then `INSERT webhook_inbox … ON CONFLICT (event_id) DO
NOTHING` — a conflict returns the stored outcome with `duplicate: true`; then the effects; then the
outcome is stored. `succeeded` converts the reservation (`status = 'active' AND expires_at > $now`)
and creates the order; `failed` cancels it and returns the units at once.

A `succeeded` webhook that arrives after the window ended and the units were resold: the
conditional update of the reservation affects zero rows, so no order is created, the units are
released if the sweeper had not done it yet, the payment becomes `refund_required` and the
provider gets 200. Re-reserving on a late webhook would need a second reservation path and could
break the stock invariant under contention; "first to pay inside the window wins" is the drop's contract.
Code: `apps/api/src/modules/checkout/application/services/webhook.service.ts`,
`apps/api/test/checkout.test.ts` (R12, R13, R19).

## Caching during a live drop

- Cache freely: the games list, the offer catalogue metadata (names, prices, opening times), the
  SPA bundle — none of it changes while a drop runs.
- Never cache: `available` / `stock_reserved` counters, the player's live reservations, payment
  status — the SPA reads them straight from the API with short polls and the API reads them from
  the row the transactions write.
- In between: the offer list may be a few seconds stale (polled every 5 s); the reserve button is
  never decided from it, only the server's conditional `UPDATE` is.

## AI workflow

Claude Code was the main development tool. `CLAUDE.md` holds the six invariants, the technical
rules (time only through a `Clock` port, conditional updates, lock order, `Result` instead of
throws), the module layout with lint-enforced boundaries and probe files that must fail, and the
front-end working agreement. `docs/PLAN.md` was written and approved before the first line of
code; every commit ran the same gate (lint, boundary probes, prettier, typecheck, tests) and
`AI_LOG.md` carries every prompt verbatim in the commit it produced.

Two real cases where Claude was wrong. First, the initial `POST /api/payments` (commit 4) checked
for an existing payment before locking the reservation row, so two parallel clicks on "Pay" both
passed the check, the second `INSERT` hit the unique index and the recovery `SELECT` ran in a
transaction Postgres had already aborted — a 500 instead of the same payment twice. The review of
commits 2–5 caught it by reading the lock sequence (`AI_LOG.md`, prompt 5, item 4); commit 6
re-checks the payment after the reservation lock and the test "two parallel payment requests …
both answer 201 with the same id" in `apps/api/test/checkout.test.ts` pins it.

Second, the SPA's 401 handling: a listener invalidated the `Session` tag — the very tag the
rejected `auth/me` query still provided (RTK Query records `providesTags` on rejection too). Every
anonymous load refetched `auth/me` in a loop at about 100 requests per second. Tests and the gate
never saw it because no test started the whole application; the live run caught it in the Network
tab and the api log. Commit 11 keeps `Session` out of the 401 invalidation, guards `sessionExpired`
behind "not auth/me" and "a player is signed in", and the regression test in
`apps/web/src/app/store.spec.ts` asserts that a 401 from `me` starts no new request.
