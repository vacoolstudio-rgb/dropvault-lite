# DropVault Lite — CLAUDE.md

## 0. Sources of truth

1. The candidate brief (AC10, Dec 3 2026). Nothing that is not in it gets built.
2. `docs/PLAN.md` — the approved plan: requirements R1…R24, API, schema, decisions, commit order.
3. This file — how the work is done.

Rule for every decision: the simplest option that holds all six invariants below.

## 1. Invariants (stop if a change breaks any of them)

1. `stock_reserved >= 0` and `stock_sold >= 0`.
2. `stock_reserved + stock_sold <= stock_total` — always, under any concurrency.
3. A purchase is confirmed only by the provider webhook, never by a browser redirect or a client call.
4. The same webhook delivered twice yields exactly one order.
5. A reservation is never extended; when its window ends the units return to stock for everyone.
6. A player reads only their own purchases; the owner is resolved on the server from the cookie, never from a request parameter.

If a change does not hold all six: stop and say so. Do not work around it.

## 2. Technical rules

- **Time** only through the `Clock` port (`clock.now()`), passed into SQL as a parameter. No `now()`, `CURRENT_TIMESTAMP`, `Date.now()`, bare `new Date()` in domain, application or SQL (lint enforces this). Every transaction reads the clock once at its start and passes that value to all statements.
- **Stock changes** only by a conditional `UPDATE` that re-checks the invariant in `WHERE` (`... AND stock_reserved + stock_sold + $qty <= stock_total`) and inspects the affected row count. No read-then-write of counters in code.
- **Raw SQL** only as tagged templates (`$queryRaw\`…\``, `$executeRaw\`…\``). Never `$queryRawUnsafe`, never string concatenation.
- **Money** in integer minor units (`price_minor`, `amount_minor`) plus an ISO-4217 currency code. No floats.
- **Isolation**: `READ COMMITTED` is set explicitly on every transaction (the `TransactionRunner` and the seed alike), never assumed.
- **Lock order**: `payments → reservations → offer_inventory`. A transaction never acquires these locks in another order; returning to an earlier table without taking a new lock is fine (creating a payment re-checks `payments` after locking the reservation).
- **UnitOfWork** commits on `Ok` and rolls back on `Err`. Services return `Result<T, E>`; they do not throw. A throw is a bug and maps to 500.
- **Pool settings** (`max`, `idleTimeoutMillis`) go to the pg adapter as options, never as `DATABASE_URL` query parameters.
- **Logging**: services log through the `Logger` port in `shared/core` (pino child per module in the wiring, `NullLogger` in tests); domain and application never import pino or fastify. Every business event is one line with `event: <module>.<what_happened>` and identifiers only — never request bodies, never secrets. Security events (401, 403, bad webhook signature) are `warn` lines from the error handler with code, method, url, ip and reqId; other 4xx are not logged. Polling routes (`GET /api/offers`, `/api/offers/:id`, `/api/games`, `/api/me/reservations`, `/api/payments/:id`, `/api/me/purchases`) run at `logLevel: 'warn'` so request logs stay readable during a demo; writes and errors stay at info and above. Pino redacts `req.headers.cookie`, the signature header and `res.headers["set-cookie"]`; 5xx log lines pass through a secret masker (session and webhook secrets, the database password). Every response carries `x-request-id`.

## 3. Structure

Modular monolith, four modules, four layers each, a role folder inside every layer.

```
apps/api/src/
  app.module.ts        AppModule: composition root — builds Fastify, creates the modules, registers
                       them in an explicit order (the comment there says why that order)
  main.ts              process only: config, database client, listen, graceful shutdown
  modules/<identity|catalog|inventory|checkout>/
    domain/
      entities/*.entity.ts  value-objects/*.vo.ts  policies/*.policy.ts  queries/*.query.ts
      repositories/*.repository.interface.ts  interfaces/*.interface.ts (other ports)
      <module>.errors.ts  index.ts
    application/
      services/*.service.ts  interfaces/*.interface.ts (public ports of the module, its Tx type)  index.ts
    infrastructure/
      repositories/*.repository.ts  read-models/*.read-model.ts  providers/*.adapter.ts
      schedulers/*.scheduler.ts  *.factory.ts  index.ts
    presentation/
      controllers/*.controller.ts  dto/*.dto.ts  mappers/*.mapper.ts  index.ts
    <module>.module.ts   create<Module>Module(deps): wiring, manual DI, the only import surface for others
  shared/
    core/              result.ts, clock.interface.ts, id-generator.interface.ts, logger.interface.ts,
                       ttl-cache.interface.ts, domain-error.ts, invariant-violation.ts — the only shared code domain may import
    clock/             system.clock.ts, fake.clock.ts
    config/            env.schema.ts, config.service.ts
    db/                prisma.client.ts, transaction-runner.ts, pg-error.ts (infrastructure and wiring only)
    ids/               random-id.generator.ts, sequential-id.generator.ts
    http/              app.types.ts, http-error.ts, error-status.ts, error-handler.ts, unwrap.ts,
                       zod-dto.ts, session.ts, cache-policy.ts, secret-mask.ts, route-log-level.ts, openapi.ts
    cache/             in-memory-ttl.cache.ts (TtlCache implementation on the Clock)
    logging/           pino.logger.ts, null.logger.ts (Logger implementations)
    security/          password-hash.ts
  seed/, seed.ts       idempotent seed (process entry + function)
apps/web/src/          app/ (store, router, shell, hooks), shared/{api,time,ui}/, features/<auth|catalog|reservations|checkout|orders|admin>/
packages/contracts/    zod schemas, inferred types, error codes — used by api and web
```

- A file lies only in its role folder, and the suffix pins the folder in both directions
  (`*.mapper.ts` only in `presentation/mappers/` and nothing else there). Enforced by
  `scripts/check-file-suffixes.mjs` inside `npm run lint`. `index.ts` is the only suffix-less file,
  one per layer; it exports the layer's public types and classes, and imports between layers go
  through it. Specs sit next to the file they test.
- Services return `Result`. Controllers call the service, pass the `Result` through the single
  `unwrap()` in `shared/http` (code → status table in `error-status.ts`) and hand the value to a
  mapper; mappers turn entities into response DTOs, controllers never assemble responses by hand.
- DTOs are classes over zod schemas from `packages/contracts`, created by the single utility
  `zodDto(schema)`; the SPA imports the same schemas.
- Controllers are classes with `register(app)`; modules return their controllers, AppModule registers them.
- Dependency rule (enforced by `eslint-plugin-boundaries`, proven by `npm run lint:probes`):
  - `domain` → own `domain`, `shared/core` only.
  - `application` → own `domain`, own `application`, `shared/*`.
  - `infrastructure` → own `domain`, `application`, `infrastructure`, `shared/*`.
  - `presentation` → own `domain`, `application`, `presentation`, `shared/*`, `contracts`
    (never `infrastructure`; `presentation/mappers → infrastructure` has its own probe).
  - `<module>.module.ts` → anything in its own module, other modules' `*.module.ts`, `shared/*`.
  - `app.module.ts`, `main.ts`, `seed/` → `*.module.ts`, `shared/*`.
  - `shared/*` never imports a module. `shared/core` imports only `shared/core`.
- Cross-module work goes through ports declared by the consumer and implemented by the owner:
  checkout declares `ReservationFulfilment { lockAndInspect, convert, release }` in its
  `application/interfaces`, inventory implements it in its `infrastructure` over its own tables, and
  `AppModule` hands checkout the factory `fulfilmentFor(db)`. Checkout never touches `reservations`
  or `offer_inventory` directly; the lock order payments → reservations → offer_inventory holds
  because checkout calls its payment repository before the port.
- A module's `UnitOfWork` hands repositories to the use case (`InventoryTx { reservations }`,
  `CheckoutTx { payments, inbox, orders, fulfilment }`), never a database handle. `Tx` and
  `UnitOfWork` live in the module's `application/interfaces`, the assembly in `infrastructure/*.factory.ts`
  over `shared/db/transaction-runner.ts`, the wiring in `<module>.module.ts`. `application` imports
  nothing from `shared/db` (boundaries element `shared-db`, probed).
- External packages: `domain` and `application` import neither `fastify`, `@fastify/*`,
  `@prisma/client`, `pg` nor `node:crypto` (`boundaries/external` plus `no-restricted-imports`,
  both probed). `@dropvault/contracts` stays allowed as the source of enums and event types.
  Ids come from the `IdGenerator` port in `shared/core` (`RandomIdGenerator` in `shared/ids`,
  `SequentialIdGenerator` for tests); time from `Clock`.
- Entities with transitions are classes with readonly fields that return a new instance in a
  `Result` (`Payment.succeed/fail/requireRefund`, `Order.paid`); repositories persist what the entity
  returned and never decide state.

## 4. Typing and lint

**Typing, no exceptions.** `tsconfig.base.json` has `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`, `isolatedModules`, `allowUnreachableCode: false`, `allowUnusedLabels: false`. Forbidden: `any`, non-null assertions outside tests, `as` except `as const`, `@ts-ignore`; `@ts-expect-error` only with a reason. Compiler options are never weakened to make code compile — the code is fixed. Everything that comes from outside (body, query, params, env, the provider's response) is parsed by a zod schema from `packages/contracts`; API responses are serialized through the same schemas.

**Lint, as strict as it gets, from the first commit.** `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `unicorn` recommended, `sonarjs` recommended, `import-x` (`no-cycle`, `no-default-export` outside config files, import order), `promise`, `eslint-plugin-boundaries` with the typescript resolver and the probes in `npm run lint:probes`, and for the SPA `react` + `react-hooks` + `react-refresh` + `jsx-a11y`. Prettier runs separately via `prettier --check`. `eslint . --max-warnings 0`. Every `eslint-disable` carries a reason on the same line (`eslint-comments/require-description`). `npm run lint` also runs the file-suffix script. Lint and typing were installed in full in the first commit and are never weakened afterwards. Rules that are turned off or relaxed are listed below, with the reason; adding to this list later requires the user's approval.

Rules turned off or relaxed (decided in commit 1):

| Rule                                                            | Scope                                                                                | Reason                                                                                                                                     |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `unicorn/prevent-abbreviations`, `unicorn/name-replacements`    | everywhere                                                                           | they ban `env`, `dto`, `req`/`res`, `props`, `err`, `Err`; those are the Fastify, React, nest and `Result` idioms this project is built on |
| `unicorn/no-null`                                               | everywhere                                                                           | SQL, Prisma and pg return `null` for absent values; with `exactOptionalPropertyTypes` the `null`/`undefined` distinction is meaningful     |
| `unicorn/filename-case`                                         | configured, not off                                                                  | kebab-case plus PascalCase (React components); nest suffixes (`*.entity.ts`, `fake.clock.ts`) are ignored by pattern                       |
| `react/prop-types`                                              | `apps/web/src`                                                                       | TypeScript types the props                                                                                                                 |
| `react` `settings.version`                                      | pinned to `19.3.1`                                                                   | `detect` calls `context.getFilename()`, removed in ESLint 10; bump the pin together with React                                             |
| `@typescript-eslint/no-confusing-void-expression`               | `ignoreArrowShorthand: true`                                                         | `onClick={() => setX(1)}` is the React idiom                                                                                               |
| `@typescript-eslint/restrict-template-expressions`              | `allowNumber: true`                                                                  | ids, ports and counts in log and error messages                                                                                            |
| `import-x/no-default-export`                                    | off in `*.config.{js,mjs,ts}`, `vite.config.ts`                                      | ESLint, Vite, Vitest and commitlint require a default export                                                                               |
| `no-console`, `unicorn/no-process-exit`                         | off in `scripts/**`, `.husky/**`                                                     | CLI scripts report to stdout and exit with a code                                                                                          |
| `@typescript-eslint/no-non-null-assertion`                      | off in `*.spec.ts`, `*.spec.tsx`, `apps/api/test/**`                                 | the typing rule above allows `!` in tests                                                                                                  |
| `no-restricted-syntax`, `no-restricted-properties` (time rules) | off in `shared/clock/system.clock.ts`, `web/app/server-clock.ts`, `eslint.config.js` | the two clock sources are the only wall-clock readers; the config file contains the selectors themselves                                   |
| all type-aware rules                                            | off in `*.js`, `*.mjs`, `*.cjs` and `*.probe.ts`                                     | those files are in no tsconfig on purpose (tool scripts; probes must not compile into dist)                                                |

Per-line disables, each with its reason in place: `unicorn/prefer-spread` in `apps/web/src/app/store.ts` (RTK middleware tuple survives only `concat`), `@typescript-eslint/no-invalid-void-type` in the `*.api.ts` files (RTK Query's "no argument" contract is `void`), `unicorn/prefer-await` in `apps/web/src/app/router.tsx` (the agreed `React.lazy` shape), `import-x/default` in `eslint.config.js` (CJS plugin), `no-console` in `apps/api/src/main.ts` (the logger is configured from the env that failed to parse), `@typescript-eslint/no-extraneous-class` in `shared/http/zod-dto.ts` (a class that carries a schema), `sonarjs/no-hardcoded-passwords` in `seed/run-seed.ts` (the documented demo password).

**Boundaries proof.** `*.probe.ts` files sit inside the layer folders and contain deliberately forbidden imports (layer, cross-module, `shared/db`, external packages, `node:crypto`); `*.allowed.probe.ts` are their targets and positive controls. They are excluded from every tsconfig and from `npm run lint`. `npm run lint:probes` lints them with `eslint.probes.config.js` and passes only if every probe is rejected by `boundaries/dependencies`, `boundaries/external` or `no-restricted-imports` and nothing else, and every control is clean. If a probe passes, the rule is broken and the gate is red.

## 5. Env

- At most 12 variables. One zod schema in `apps/api/src/shared/config/env.schema.ts`. A typed `ConfigService` is the only reader of `process.env`.
- Current set (11): `NODE_ENV`, `PORT`, `DATABASE_URL`, `DB_POOL_MAX`, `SESSION_SECRET`, `WEBHOOK_SECRET`, `RESERVATION_TTL_MINUTES` (default 5), `SWEEP_INTERVAL_SECONDS`, `LOG_LEVEL`, `SESSION_TTL_HOURS` (default 24), `COOKIE_SECURE` (default false; set true behind an https proxy).

## 6. Tests

- **Unit** (Vitest project `unit`): domain entities, value objects, policies, shared helpers. No DB, no Fastify.
- **Integration** (Vitest project `integration`, `apps/api/test`): real Postgres (`dropvault_test`), requests through `app.inject`, `FakeClock` injected instead of `SystemClock`, the sweeper interval is not started. No `sleep`, no `retry`, no `setTimeout` waits. Tests create their own players and offers.
- Mandatory by the brief, must stay green:
  1. 200 parallel reservations from 200 distinct players on an offer with 20 units → exactly 20 succeed, `stock_reserved = 20`, the rest get 409 `SOLD_OUT`.
  2. With `FakeClock`: a reservation expires and its units return; a webhook delivered twice gives exactly one order.

## 7. Frontend — working agreement (not a wish list)

**Data**

- One base query (`shared/api/base-query.ts`): sends cookies; retries only `GET` (string args or
  `method ?? 'GET'`), never a `POST`; every successful response is validated
  with the endpoint's zod schema from `packages/contracts` (`extraOptions.schema`), a mismatch becomes a
  `CONTRACT_MISMATCH` failure and a banner on the page, never a blank screen; the canonical error body
  is parsed into `RequestFailure { status, code, message }`; retries at most twice and only on
  network / 502 / 503 / 504, never on a 4xx; `X-Server-Time` of every response syncs the shared clock.
- A 401 on any endpoint except `auth/me`, and only while the session slice holds a player, raises
  `sessionExpired`: the slice clears and the private data caches (`Reservation`, `Payment`,
  `Purchases`, `AdminOrders`) are invalidated. `Session` is never invalidated from the 401 handler:
  `me` provides that tag only when it succeeded, and invalidating it after a 401 refetches `me`, which
  answers 401 again — the request storm found in the live run (fixed in commit 11, pinned by
  `app/store.spec.ts`). The session slice reads `me` strictly: a 401 means anonymous; a duplicate
  in-flight request (RTK `condition` rejection) changes nothing; a network or 5xx failure leaves the
  session unresolved and `RequireAuth` shows a retry instead of redirecting a deep link to `/login`.
  Login and logout invalidate the same private data caches; the session state itself follows their
  `matchFulfilled` in the slice. Branch on `code` only, never on `message`.
- Tags: `Session`, `Games`, `Offers`, `Offer`, `Reservation`, `Payment`, `Purchases`, `AdminOrders`. A
  mutation invalidates exactly what it changed: reserve → `Offer` + `Reservation`; settle → `Payment`,
  `Purchases`, `Offer`, `Reservation`, `AdminOrders` (the paid reservation is converted); create drop → `Offers`.
- Server data lives only in the RTK Query cache: nothing server-derived in `useState` or
  `localStorage`, no `useEffect` + fetch, no manual `refetch`. Every URL sits in a `*.api.ts`
  (`injectEndpoints`), nowhere else. One agreed exception: the webhook delivery log on the pay and
  payment pages is an interaction log of that page kept in `useState`; it is not a cache of server
  state and it disappears on reload.

**Time and status**

- `shared/time/server-clock.ts` is the single ticking source: one offset, one `setInterval`,
  subscriptions through `useSyncExternalStore`. The clock syncs only from fresh answers: responses
  whose `Cache-Control` says `no-cache` or `no-store` and that carry no `Age` header; a cached
  `/api/games` (max-age 60) must never move the clock backwards. `useServerNow()` re-renders once a second;
  `useHasPassed(at)` and the status hooks are boundary subscriptions that re-render once, when the
  answer changes. No intervals inside components, no clock slice in redux.
- `shared/time/status.ts` computes `upcoming | live | sold_out` for an offer and `active | expired`
  for a reservation from `opensAt` / `expiresAt` and the server clock exactly as the server does. The
  Reserve button wakes up at the opening second, a reservation shows expired at its ending second and
  the reservation cache is then re-read. The server stays the judge on every write.
- `Countdown` subscribes to the clock itself; nobody passes `now` as a prop; a catalog card never
  re-renders because a neighbour ticked.
- Polling: offer list 5 s, offer page 2 s, pending payment 1 s and 0 once terminal; the interval is
  derived from the cached status by a function (`paymentPollMs`), never toggled in an effect;
  nothing polls in a hidden tab (`skipPollingIfUnfocused`, `setupListeners` for visibilitychange).
- Cache lifetimes (`keepUnusedDataFor`, seconds after the last subscriber leaves): games 600,
  offers and offer 60, private data (session, reservations, purchases, admin orders) 30, payment 0.
- Formatting: `Intl`, `en-US`, the device time zone; minor units by currency from `Intl`
  (USD 2, JPY 0), never a hard-coded `/100`.

**Render and structure**

- A page owns the hooks; everything it renders is `memo` with flat props; handlers are `useCallback`;
  selectors and `selectFromResult` return primitives; lists are keyed by id; inline objects and arrays
  in props are forbidden; filter input goes through `useDeferredValue`.
- Filters and the page live in the URL: `/offers?q&gameId&category&opensFrom&opensTo&live&page`;
  typing replaces the history entry, other changes push one; the search box debounces 300 ms inside
  the filters component; the URL ↔ filters codec is `features/catalog/offers-filter.ts` with a unit test.
- Every route is lazy with a Suspense fallback and an `errorElement` (`RouteError`); unknown paths
  render `NotFoundPage`; `RequireAuth` wraps everything except `/login`, `/offers` and `/offers/:id`
  (the storefront is public; an anonymous visitor sees "Sign in to reserve" on the offer page and
  comes back to it after login); the session is resolved in the
  shell so the header shows Sign in / Sign out correctly on the catalog too. Components are function
  declarations with named exports; lazy pages are `import().then((m) => ({ default: m.Page }))`.
- Lint for web: `react-hooks/exhaustive-deps` as error, `react/jsx-no-leaked-render`,
  `react/function-component-definition`, `react-refresh/only-export-components`, `jsx-a11y`
  recommended; every clickable thing is a `<button>`, every field has a `<label>`.
- Styles: one `styles.css`, no UI library, readable flat markup.

**Player flow**

- Reserve is disabled when `sold_out` and before opening; with a live reservation from
  `GET /api/me/reservations` the form is hidden and the reservation card with its countdown and Pay is shown.
- Pay first creates the payment (`POST /api/payments`, idempotent), then goes to `/pay/:paymentId`;
  the pay page shows the amount, succeed / fail / "deliver again" and the list of deliveries made with
  the webhook's answer (duplicates visible); after a delivery it goes to `/payments/:id`.
- `/payments/:id` trusts the API only: pending → poll, succeeded → confirmed with `orderId` and QR,
  failed → link back to the offer, refund_required → honest text; no dead ends: every state links to
  the offer or to purchases.
- My purchases: every attempt with its status, QR (`qrcode.react`, encodes `orderId`) on the paid
  ones, newest first.
- `/admin`: create-drop form validated with the same `offerDraftSchema` and an orders table with
  pagination; the header link appears for the admin role only.

**Tests (vitest, no jsdom):** server clock, status rules, offers-filter codec, formatting, the
unauthorized middleware. Component tests are out of scope.

## 8. Commits

- Conventional Commits (`commitlint`, enforced by the `commit-msg` hook). `lint-staged` runs eslint and `prettier --check` on staged files in `pre-commit`.
- `AI_LOG.md` is appended with the verbatim prompt (Russian original plus a one-line English gloss) in the same commit as the work that prompt produced.
- History is never rewritten: no amend, no rebase, no squash.
- Author comes from the global git configuration; never override it. No push: the user owns the remote.
- Commit yourself when the gate is green and the work is inside the approved plan; otherwise stop and report. Cutting anything from the plan is announced before, not after.

## 9. Gate

```
npm run gate   # = lint && lint:probes && format && typecheck && test
```

## 10. Out of scope (brief §7, verbatim)

Numbered stock, gifting, full back office, design-system work, scale write-up, real payments, real email, cloud deployment, mobile, multi-language.
Plus the "Not doing" list in `docs/PLAN.md`.

## 11. Stack (pinned exactly; checked with `npm view` on 2026-12-07)

| Package                                                      | Version                         | Note                                                                                                                                                           |
| ------------------------------------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| node / npm                                                   | 26.9.0 / 11.19.1                | `.nvmrc` = 26; image `node:26-alpine`                                                                                                                          |
| typescript                                                   | 5.9.3                           | 7.0.2 is latest, but `typescript-eslint` 8.75 declares `typescript <6.1.0`                                                                                     |
| fastify                                                      | 5.12.8                          |                                                                                                                                                                |
| fastify-type-provider-zod                                    | 7.0.0                           | hard peer on `@fastify/swagger` — installed by npm, never registered                                                                                           |
| @fastify/cookie                                              | 11.1.5                          | signed session cookie (commit 5)                                                                                                                               |
| zod                                                          | 4.6.7                           |                                                                                                                                                                |
| prisma / @prisma/client / @prisma/adapter-pg                 | 7.10.1                          | the `latest` tag of `prisma` is `8.0.0-rc.40`; pinned explicitly (commit 2)                                                                                    |
| pg / @types/pg                                               | 8.23.1                          | (commit 2)                                                                                                                                                     |
| vitest                                                       | 5.1.2                           | projects `unit` and `integration`                                                                                                                              |
| vite / @vitejs/plugin-react                                  | 8.4.1 / 6.3.1                   |                                                                                                                                                                |
| react / react-dom                                            | 19.3.1                          | @types/react 19.3.3, @types/react-dom 19.3.0                                                                                                                   |
| @reduxjs/toolkit / react-redux                               | 2.16.0 / 9.3.1                  |                                                                                                                                                                |
| react-router                                                 | 8.5.3                           |                                                                                                                                                                |
| qrcode.react                                                 | 4.2.0                           | renders SVG locally                                                                                                                                            |
| eslint / @eslint/js                                          | 10.16.0 / 10.0.1                | `overrides: { eslint: "$eslint" }` because `eslint-plugin-react` 7.37.5 and `jsx-a11y` 6.10.2 declare peer `^9`; both run on 10 (react version pinned, see §4) |
| typescript-eslint                                            | 8.75.0                          |                                                                                                                                                                |
| eslint-plugin-boundaries                                     | 7.4.5                           | v7 syntax: folder descriptors with `partialMatch: false`, `boundaries/dependencies` policies                                                                   |
| eslint-plugin-import-x / eslint-import-resolver-typescript   | 4.19.0 / 4.4.6                  |                                                                                                                                                                |
| eslint-plugin-unicorn                                        | 80.0.0                          |                                                                                                                                                                |
| eslint-plugin-sonarjs                                        | 4.2.3                           |                                                                                                                                                                |
| eslint-plugin-promise                                        | 7.3.0                           |                                                                                                                                                                |
| eslint-plugin-react / react-hooks / react-refresh / jsx-a11y | 7.37.5 / 7.1.1 / 0.5.8 / 6.10.2 |                                                                                                                                                                |
| @eslint-community/eslint-plugin-eslint-comments              | 4.8.1                           | `require-description`, `no-unlimited-disable`, `no-unused-disable`                                                                                             |
| prettier / eslint-config-prettier                            | 3.10.2 / 10.1.9                 |                                                                                                                                                                |
| husky / lint-staged / @commitlint/cli, config-conventional   | 9.1.7 / 17.7.0 / 21.3.0         |                                                                                                                                                                |
| globals / @types/node / tsx                                  | 17.15.0 / 26.6.11 / 4.23.15     |                                                                                                                                                                |
| postgres (docker)                                            | `postgres:17-alpine`            | second database `dropvault_test` created by `docker/postgres/01-test-database.sql`                                                                             |
