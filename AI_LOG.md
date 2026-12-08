# AI_LOG

Prompts given to Claude Code (model: Claude Fable 5.1), verbatim and in order, as required by brief §5.4.
Originals are in Russian; each entry carries a one-line English gloss. Claude's answers are not logged:
the commits and the documents are the answers. Every entry is appended in the same commit as the work it
produced.

## 1 — Planning (2026-12-07, before commit 1)

_Gloss: read the brief, fix the 4-hour budget, the three optional items and the stack (npm workspaces,
Fastify 5 + zod type provider, Prisma 7 + pg adapter, Postgres, Vitest, Vite + React 19 + RTK Query,
docker compose), verify versions with `npm view`, and show CLAUDE.md and docs/PLAN.md in full for approval,
with at most five questions at the end._

```text
пока только текст в чате, файлов не создавай

рабочая папка проекта: /Users/vacool/WebstormProjects/payhub/commit_test_task — я её создал специально, весь проект живёт в ней, когда дойдём до файлов
бриф: /Users/vacool/Downloads/AC10_FullStack_DropVault_Lite_Candidate_Brief.pdf — изучи требования, всё строится только на нём

бюджет на всё — 4 часа, включая фронт, проверку и документы. правило выбора: для каждого решения самое простое, что держит инварианты брифа. из optional-раздела брифа делаем ровно три пункта: лимит юнитов на игрока по офферу, QR-код на чеке покупки, минимальная admin-страница (создать дроп, список заказов). они планируются сразу, но идут последними в своих слайсах и режутся первыми. всё остальное optional и всё, чего в брифе нет, не делаем. отдельно не планируй: денежный или складской ledger, метрики и трейсинг, рейт-лимитеры сверх одного на запись, helmet, swagger, сагу, outbox, партиционирование, circuit breaker.

стек фиксирован: npm workspaces (apps/api, apps/web, packages/contracts), Fastify 5 + fastify-type-provider-zod, Prisma 7 с pg-адаптером, Postgres, Vitest, Vite + React 19 + Redux Toolkit + RTK Query, docker compose для всего стека. версии не из памяти — проверяй npm view перед тем, как записать.

подготовь два документа и покажи целиком на апрув:

1 CLAUDE.md
 - шесть инвариантов, дословно: 1 stock_reserved >= 0 и stock_sold >= 0; 2 stock_reserved + stock_sold <= stock_total всегда и при любой конкуренции; 3 покупка подтверждается только вебхуком провайдера, никогда редиректом браузера или вызовом с клиента; 4 один и тот же вебхук, доставленный дважды, даёт ровно один заказ; 5 бронь никогда не продлевается, по окончании окна юниты возвращаются в сток для всех; 6 игрок читает только свои покупки, владелец определяется на сервере из куки, не из параметра запроса. если изменение не держит все шесть — остановиться и сказать, а не обходить
 - технические правила: время только через порт Clock и параметром в SQL, никакого now(); стоки меняются только условным UPDATE с перепроверкой в WHERE; raw SQL только тегированными шаблонами; деньги в целых минорных единицах; READ COMMITTED задаётся явно; порядок блокировок payments → reservations → offer_inventory; UnitOfWork коммитит на Ok и откатывает на Err; сервисы возвращают Result, не бросают; настройки пула передаются адаптеру опциями, не параметрами DATABASE_URL
 - структура: модульный монолит identity | catalog | inventory | checkout, слои domain / application / infrastructure / presentation, nest-стиль именования (*.entity.ts, *.vo.ts, *.service.ts, *.repository.ts, *.controller.ts, *.module.ts, *.interface.ts), контроллеры — классы с register(app), DTO — классы над zod-схемами из packages/contracts через одну утилиту zodDto, те же схемы использует SPA
 - линт: typescript-eslint strictTypeChecked + stylisticTypeChecked, eslint-plugin-boundaries с typescript-резолвером, import-x, react-hooks, prettier, --max-warnings 0. при настройке boundaries обязательно файлы-пробы, которые должны упасть, иначе правило считается неработающим
 - env: не больше 12 переменных, zod-схема в одном файле, типизированный ConfigService
 - тесты: unit для домена, интеграционные против Postgres через app.inject с FakeClock, без sleep и retry. два теста брифа обязательны: 200 параллельных броней на 20 юнитов → ровно 20; истечение с управляемыми часами + вебхук дважды → один заказ
 - фронт: серверные данные только через RTK Query, ничего серверного в localStorage; всё время-зависимое считается от serverTime из ответов через один общий тикающий источник; покупка показывается подтверждённой только когда GET /api/payments/:id отвечает succeeded; фильтры и страница в URL; страницы smart, всё внутри dumb + memo; lazy-роуты
 - коммиты: Conventional Commits; AI_LOG.md дополняется дословным промптом в том же коммите, что и работа по нему; история не переписывается; коммитишь сам, если gate зелёный и работа в рамках утверждённого плана, иначе останавливаешься
 - out of scope дословно из брифа

2 docs/PLAN.md, не длиннее 200 строк
 - требования R1…Rn в Given/When/Then, не больше 24, каждое со ссылкой на пункт брифа; три опциональных пункта — отдельными R с пометкой optional: лимит на игрока проверяется внутри транзакции брони и покрыт тестом; QR кодирует id заказа и рисуется локально, без внешних сервисов; admin — роль у сидированного игрока, два эндпоинта и одна страница, доступ по роли из сессии
 - таблица API: метод, путь, тело, ответ, коды ошибок; единый формат ошибки
 - схема БД и ручной SQL: CHECK на счётчики, partial unique index на активную бронь игрока по офферу, индекс по expires_at для истёкших
 - три решения брифа: варианты, выбор, цена — по 5–8 строк. в вебхуке сначала lock платежа, потом запись в inbox, потом эффекты, иначе неизвестный платёж упадёт на FK раньше 404; все транзакции читают время один раз через Clock
 - мок-провайдер: pay-страница в SPA, settle делает один POST на наш вебхук с HMAC, отдельная кнопка «доставить ещё раз» для демонстрации дубля. без очередей, таймаутов и повторов
 - раздел «не делаем» с причиной в одну строку
 - порядок коммитов с оценкой времени: 1 скаффолд + документы, 2 схема + сид, 3 inventory с лимитом на игрока, 4 checkout + вебхук + провайдер, 5 каталог + логин + покупки + admin-эндпоинты, 6 ревью-отчёт без коммита, 7–8 SPA с QR на чеке, 9 admin-страница (бокс 15 минут), 10–11 правки после проверки, 12 документы

вопросы, без которых план не сходится, одним списком в конце. не больше пяти.
```

## 2 — Answers, plan corrections, scaffold and first commit (2026-12-07, commit 1)

_Gloss: answers to the five questions (keep HMAC, no rate limiter, local git only with the global author
and no push, English documents, both prompts logged verbatim); eight mandatory plan corrections (full
typing and lint rule set, expiry release moved out of the reserve transaction, opens_at checked in the
UPDATE's WHERE, `GET /api/me/reservations`, `refund_required` instead of `refunded`, the `shared/`
dependency rule, nginx SPA fallback, cut order with prior notice); then: git init, scaffold per
CLAUDE.md, show tsconfig, disabled rules, lint:probes and lint output, run the full gate, show diffstat
and commit message, commit._

```text
ответы на вопросы:
1 HMAC оставляем: это часть инварианта «покупка только по вебхуку», без подписи вебхук подделывается из браузера. в README он идёт как четвёртый optional-пункт, который сделан
2 рейт-лимитер не ставим вовсе, строка в Not doing остаётся
3 git init локально, коммиты делаешь ты, автор — моя глобальная git-конфигурация, ничего не переопределяй. репозиторий на GitHub создам сам, push не делай
4 английский, подтверждаю
5 да: обе записи дословно в коммите 1, оригинал по-русски плюс однострочный английский глосс, так же для каждого следующего промпта

правки к плану, без них не утверждаю:

1 типизация и линт. раздел 4 CLAUDE.md заменить целиком на два правила:
типизация, без исключений: tsconfig strict плюс noUncheckedIndexedAccess, exactOptionalPropertyTypes, noImplicitReturns, noImplicitOverride, noFallthroughCasesInSwitch, noUnusedLocals, noUnusedParameters, noPropertyAccessFromIndexSignature, verbatimModuleSyntax, isolatedModules, allowUnreachableCode: false, allowUnusedLabels: false. запрещены any, non-null assertion вне тестов, as кроме as const, ts-ignore; ts-expect-error только с причиной. опции компилятора не ослабляются ради компиляции — чинится код. всё, что приходит снаружи (тело, query, params, env, ответ провайдера), парсится zod-схемой из contracts; ответы API сериализуются через те же схемы
линт, максимально строгий с первого коммита: typescript-eslint strictTypeChecked + stylisticTypeChecked, unicorn recommended, sonarjs recommended, import-x (no-cycle, no-default-export вне конфигов, порядок импортов), promise, eslint-plugin-boundaries с typescript-резолвером и пробами lint:probes, для SPA react + react-hooks + react-refresh + jsx-a11y; prettier отдельно через prettier --check; --max-warnings 0; каждый eslint-disable с причиной на той же строке; правила, которые решено выключить, перечисляются в CLAUDE.md с причиной в первом коммите, а не по ходу; скрипт в npm run lint проверяет, что суффикс файла совпадает с папкой (entity в domain, repository в infrastructure и т.д.). линт и типизация ставятся в первом коммите целиком и потом не ослабляются

2 транзакция резерва: шаг 4 (освобождение истёкших) убрать из транзакции резерва. иначе Err по SOLD_OUT откатывает и освобождение, а каждый из 200 запросов берёт горячую строку дважды. делаем так: транзакция резерва без освобождения; если она вернула SOLD_OUT или ALREADY_RESERVED — отдельная короткая транзакция releaseExpired(offerId) и один повтор резерва; если и повтор отказал — отдаём отказ. свипер зовёт ту же releaseExpired без фильтра по офферу. D2 поправить

3 проверка opens_at — в WHERE условного UPDATE через join с offers, а не отдельным чтением до него; чтение остаётся только чтобы назвать причину отказа после 0 строк

4 добавить GET /api/me/reservations (только active, владелец из куки): после перезагрузки страницы SPA показывает игроку его живую бронь с отсчётом вместо формы, иначе он упрётся в 409 без выхода. R8 дополнить этим

5 статус платежа refunded переименовать в refund_required: деньги никто не возвращает, статус должен говорить правду. R13 и D3 поправить

6 в правиле зависимостей записать место shared/: domain импортирует из shared только result и порт Clock; остальной shared доступен application и выше; shared сам не импортирует модули. пробы boundaries покрывают и это

7 nginx: try_files $uri /index.html для роутов SPA и proxy_pass /api на api, одной строкой в плане, чтобы не ловить 404 на /pay/:id после перезагрузки

8 таблица времени принимается, порядок среза остаётся 9 → R22 → R21, о любом срезе сообщаешь до, а не после

после правок: git init в /Users/vacool/WebstormProjects/payhub/commit_test_task, скаффолд по CLAUDE.md — workspaces, tsconfig.base со всем списком флагов, eslint со всем списком плагинов и --max-warnings 0, prettier, vitest с проектами unit и integration, lint:probes, husky + lint-staged + commitlint, docker-compose с postgres, api и web (nginx), Dockerfile, .env.example, .nvmrc. npm audit чистый. покажи мне: итоговый tsconfig.base.json, список выключенных правил линта с причиной каждого, вывод lint:probes (должен упасть) и вывод lint на пустом проекте (должен пройти).
в первый коммит входят CLAUDE.md, docs/PLAN.md с правками, AI_LOG.md с промптами 1–2 дословно. прогони полный gate, покажи diffstat и сообщение коммита, коммить.
```

## 3 — Commits 2–5 with hard time boxes (2026-12-07, logged in commit 2)

_Gloss: retry only after a real release (as planned), deviations 1–6 accepted; implement commits 2–5
without approval pauses under hard boxes (15/30/30/20 min), closing a slice with the minimal green
variant if a box overruns; detailed content of each commit, execution rules (full gate after every
commit, stop only on a test red twice, a deviation from PLAN or an invariant at risk), AI_LOG and PLAN
updates per commit, final report with R → test → commit, deferred list and actual times._

```text
по пункту 4 согласен: повтор только если releaseExpired что-то вернул, как записано в плане. остальные отклонения 1–6 принимаю, менять ничего не нужно.

реализация по PLAN.md, коммиты 2–5, без пауз на одобрение. время пошло: коммит 1 занял час вместо 30 минут, поэтому боксы жёсткие — 2: 15 минут, 3: 30, 4: 30, 5: 20. если бокс выходит — закрывай слайс минимальным зелёным вариантом, остальное в список отложенного, и дальше по плану.

2 prisma 7.10.1 + адаптер pg с max из DB_POOL_MAX, prisma.config.ts, схема из §3 плана, миграция с ручным SQL (CHECK, partial unique index, индексы); после неё prisma migrate diff от базы к схеме даёт пустой скрипт — покажи. сид: 2 игрока (alice admin, bob), 2 игры, 3 категории, 40 офферов с opensAt относительно SystemClock, минимум один открывается через 2 минуты после сида; сид идемпотентен (пропуск, если игры уже есть). migrate deploy + seed в старте api-контейнера. в тестах база dropvault_test, миграции накатываются тестовым setup

3 сначала identity, он нужен броням: guard по подписанной куке, POST /api/auth/login (scrypt), logout, GET /api/auth/me, тестовый helper, который логинит игрока и отдаёт куку. единый обработчик ошибок с каноническим телом из §2 плана и zod-ошибки → 400 тоже здесь. потом inventory по §3 плана: тесты красные → реализация → зелёные. обязательные тесты: R18 (200 игроков, созданных тестом, 20 юнитов → ровно 20 и stock_reserved = 20), R7 с FakeClock (истекла → releaseExpired → юниты вернулись, повторная бронь проходит), R8 (409 ALREADY_RESERVED, GET /api/me/reservations отдаёт живую бронь), R21 (лимит на игрока внутри транзакции), R3 (OFFER_NOT_OPEN до opens_at). свипер на setInterval, в тестах не стартует

4 checkout по D3: POST /api/payments (повтор отдаёт тот же платёж), GET /api/payments/:id только владельцу, вебхук с проверкой HMAC до транзакции, затем payment FOR UPDATE → inbox ON CONFLICT → эффекты → исход; settle мок-провайдера с одним POST на 127.0.0.1:PORT и 502 при неудаче. тесты: R12 (тот же eventId дважды → один заказ, duplicate: true), R19 полный сценарий с FakeClock, R13 (успех после истечения → refund_required, заказа нет, юниты в стоке), R14 (провал → cancelled, юниты вернулись сразу), неверная подпись → 401, неизвестный платёж → 404 без записей в inbox. тесты бьют в вебхук напрямую с валидной подписью, settle не трогают

5 каталог: GET /api/games, GET /api/offers с q, gameId, category, opensFrom, opensTo, live, page, pageSize и стабильной сортировкой, GET /api/offers/:id с available; GET /api/me/purchases; admin: POST /api/admin/offers и GET /api/admin/orders, 403 без роли. тест R17: чужая бронь, платёж и покупки → 404, 401 без куки. R2 и R16 тестами на фильтры и порядок

правила исполнения:
- после каждого коммита полный gate; коммитишь сам при зелёном
- останавливаешься и спрашиваешь только если: тест не зеленеет за две попытки, нужно отступить от PLAN.md, или под угрозой инвариант. вопросы по вкусу не задавай, решай по правилу «самое простое, что держит инварианты» и записывай решение в PLAN
- каждый коммит дополняет AI_LOG.md (этот промпт — один раз, в коммите 2) и отмечает выполненные R в PLAN.md
- в конце отчёт: таблица R → тест → коммит, список отложенного, фактическое время каждого коммита
```

## 4 — Module layout refinement (2026-12-07, sent during commit 2, applied in commit 3)

_Gloss: role folders inside every layer with a fixed suffix per folder, the suffix script checks
folder ↔ suffix both ways and allows one `index.ts` per layer, `app.ts` becomes `app.module.ts` with
an `AppModule` composition root and `main.ts` holds process concerns only, mappers build response
DTOs and controllers translate `Result` through one shared function, CLAUDE.md §3 rewritten and one
more boundaries probe (presentation/mappers → infrastructure)._

```text
уточнение структуры, применить до первого файла в apps/api/src/modules, то есть до коммита 3. поведение и boundaries не меняются, только раскладка и список суффиксов.

1 внутри каждого слоя — подпапки по роли, файл лежит только в своей:
 domain/entities/*.entity.ts  domain/value-objects/*.vo.ts  domain/policies/*.policy.ts  domain/queries/*.query.ts  domain/repositories/*.repository.interface.ts  domain/interfaces/*.interface.ts (прочие порты)  domain/<module>.errors.ts
 application/services/*.service.ts  application/interfaces/*.interface.ts (публичные порты модуля и его Tx-тип)
 infrastructure/repositories/*.repository.ts  infrastructure/read-models/*.read-model.ts  infrastructure/providers/*.adapter.ts  infrastructure/schedulers/*.scheduler.ts  infrastructure/*.factory.ts
 presentation/controllers/*.controller.ts  presentation/dto/*.dto.ts  presentation/mappers/*.mapper.ts
2 scripts/check-file-suffixes.mjs расширить: подпапка ↔ суффикс в обе стороны (mapper только в presentation/mappers и наоборот), добавить суффиксы query, read-model, scheduler, factory, mapper; index.ts разрешён как единственный файл без суффикса — один на слой, экспортирует публичные типы и интерфейсы слоя; импорты между слоями идут через него
3 app.ts переименовать в app.module.ts — класс AppModule как композиционный корень: строит Fastify, создаёт модули, регистрирует их в явном порядке с комментарием, почему порядок такой; main.ts только процесс: config, база, graceful shutdown
4 мапперы превращают сущность в response DTO, контроллер не собирает ответ руками; сервисы возвращают Result, контроллер только переводит его в статус через одну функцию в shared
5 CLAUDE.md §3 переписать под это дерево целиком, пробы boundaries дополнить одной на presentation/mappers → infrastructure (должна упасть). всё это входит в коммит 3 вместе с первым модулем, отдельного коммита не нужно
```

## 5 — Quality commit 6, then SPA commits 7–9 (2026-12-07, logged in commit 6)

_Gloss: one refactor(api) commit in a 25-minute box — checkout orchestration moves from the
repository into application services with `Payment`/`Order` entities, inventory publishes a
`ReservationFulfilment` port, typed units of work hand out repositories instead of a Db, the
double-click payment bug is fixed with a test, `boundaries/external` keeps fastify/prisma/pg/
node:crypto out of domain and application with two probes, an `IdGenerator` port, fetch timeout,
catalog total on an empty page, compose restart/healthchecks, two known limitations recorded.
Then the SPA without pauses: structure of apps/web, rules (RTK Query only, server clock, URL state,
tag invalidation), commit 7 shell + login + catalog, commit 8 offer/reservation/pay/payment/purchases
with QR, commit 9 admin page in a 15-minute box; vitest unit tests for pure logic only; gate and
auto-commit after each; this prompt logged in commit 6; final report with content and actual time
per commit._

```text
посмотрел коммиты 2–5, бэкенд закрыт раньше боксов, ядро верное. запас времени тратим на один коммит качества, потом без паузы фронт.

коммит 6, бокс 25 минут, refactor(api) без изменения поведения, кроме пункта 4:

1 логика checkout уходит из репозитория в application. WebhookService сам оркеструет транзакцию: payments.lockById → inbox.record → эффекты → inbox.setOutcome; PaymentService — создание платежа. репозитории только читают и пишут строки. Payment — класс с readonly-полями и переходами succeed(now), fail(now), requireRefund(now), каждый возвращает Result и Err, если статус не pending; Order.paid(...) и Order.refundRequired(...) — фабрики; репозиторий сохраняет то, что вернула сущность

2 checkout не трогает таблицы reservations и offer_inventory напрямую. inventory публикует в application/interfaces порт ReservationFulfilment { convert(reservationId, now), release(reservationId, now, reason), lockAndInspect(reservationId) }, реализует его в своей infrastructure, композиционный корень отдаёт checkout фабрику fulfilmentFor(tx). порядок блокировок payments → reservations → offer_inventory сохраняется

3 UnitOfWork отдаёт репозитории, а не Db: InventoryTx { reservations }, CheckoutTx { payments, inbox, orders, fulfilment }. тип Tx и UnitOfWork<Tx> в application/interfaces модуля, сборка в infrastructure, проводка в <module>.module.ts. repositoryFor из сервисов убрать; application не импортирует ничего из shared/db

4 баг двойного клика по оплате: проверка существующего платежа идёт до FOR UPDATE брони, второй параллельный запрос вставляет, ловит unique violation и делает SELECT в уже aborted транзакции → 500. после блокировки брони повторить проверку платежа; unique violation после этого — invariant breach, бросать. тест: два параллельных POST /api/payments на одну бронь → оба 201 с одним id

5 границы на внешние пакеты через boundaries/external: domain и application не импортируют fastify, @fastify/*, @prisma/client, pg, node:crypto; @dropvault/contracts разрешён как источник enum-ов и типов событий. две пробы: domain → @prisma/client и application → fastify, обе падают. порт IdGenerator в shared/core, RandomIdGenerator в shared/ids, SequentialIdGenerator для тестов; randomUUID из сервисов уходит туда

6 мелочи: fetch в MockProviderAdapter с AbortSignal.timeout(5000); total каталога считать отдельным COUNT, когда страница пуста; compose: restart: unless-stopped на db, api, web, healthcheck у api через wget на /api/health, web ждёт api по service_healthy. куку Secure по NODE_ENV не делать — compose ходит по http и логин сломается; в PLAN known limitations: Secure за https-прокси, дубликат eventId для другого платежа вернёт чужой исход

gate зелёный, 46 тестов остаются зелёными плюс новый, CLAUDE.md §3 дополнен портом fulfilment и правилом про внешние пакеты, коммит сам.

дальше сразу SPA, коммиты 7–9, без пауз. контракты и эндпоинты — как в коммите 5, менять их нельзя; не хватает поля — остановись и предложи.

структура apps/web/src:
 main.tsx; app/ store.ts, router.tsx (lazy-роуты, RequireAuth, errorElement), hooks.ts
 shared/api/ api.ts (один createApi с tagTypes), base-query.ts (fetchBaseQuery, читает X-Server-Time в общие часы, 401 → сброс сессии и приватных кэшей), api-error.ts (ветвление только по code)
 shared/time/ server-clock.ts (один тикающий источник на useSyncExternalStore, useServerNow, useHasPassed), format.ts (Intl en-US, деньги из минорных единиц по валюте)
 shared/ui/ Layout, Button, Badge, Countdown, ErrorNotice — глупые, memo
 features/<auth|catalog|reservations|checkout|orders|admin>/ <flow>.api.ts (injectEndpoints — единственное место с URL), <Name>Page.tsx (smart: хуки, селекторы, useCallback-хендлеры), <Name>.tsx (dumb: memo, props), session.slice.ts только в auth

правила: серверные данные только через RTK Query, в localStorage ничего серверного; открыт/закрыт и активна/истекла — от серверных часов, не от опрошенного status; отдельный тикающий Countdown не перерисовывает соседей; покупка показывается подтверждённой только когда GET /api/payments/:id отвечает succeeded; фильтры и страница — в URL; мутация инвалидирует теги, ручных refetch нет; ключи списков — id

коммит 7: shell, store, роутер, серверные часы, логин, каталог с поиском, фильтрами по игре/категории/датам, переключателем live, пагинацией и отсчётом до открытия на карточке
коммит 8: страница оффера с формой брони 1–3 и живой бронью из GET /api/me/reservations вместо формы, отсчёт брони, кнопка оплаты → POST /api/payments; pay-страница /pay/:paymentId с succeed / fail / «доставить ещё раз» через settle; /payments/:id с опросом раз в секунду до терминального статуса; мои покупки с QR (qrcode.react, кодирует orderId) на каждой оплаченной; 404 и error-страницы
коммит 9: /admin — форма создать дроп и список заказов, видна только роли admin; бокс 15 минут, не укладывается — остановись и скажи, что отрезать

тесты SPA: vitest без jsdom на чистую логику — серверные часы, правила статуса, кодек фильтров в URL, формат денег; компонентные не нужны. gate после каждого коммита: typecheck, lint с react-правилами, prettier, тесты; автокоммит при зелёном. AI_LOG дополнить этим промптом в коммите 6. в конце — что вошло в каждый коммит и фактическое время
```

## 6 — SPA working agreement (2026-12-07, sent during commit 8; applied in commit 8, written into CLAUDE.md §7)

_Gloss: binding front-end rules — one schema-validating base query with bounded retries and
`RequestFailure`, 401 middleware, the exact tag list and invalidation map, nothing server-side in
component state, `stockReserved` added to OfferView; one server clock module with boundary
subscriptions and a `status.ts`, polling intervals derived from cached status, Intl formatting;
pages own hooks and render memo components with flat props, URL filters with replace/push and a
debounced search, lazy routes with Suspense, RequireAuth on everything but /login, function
declarations, the web lint set; the player flow for reserve, pay, payment status, purchases and admin;
the five pure-logic test areas. Commit 7 was already in history, so the rules were applied in commit 8
with a retrofit of the commit-7 files._

```text
дополнение к правилам SPA, применить с коммита 7, до первого файла в apps/web/src/features. коммит 6 не трогает. всё это также записать в CLAUDE.md §7 целиком, это рабочее соглашение по фронту, а не пожелание

данные
- один base-query: отправляет куки; каждый успешный ответ валидируется zod-схемой эндпоинта из contracts (schema в extraOptions), расхождение → ошибка CONTRACT_MISMATCH и баннер на странице, а не пустой экран; канонический error body парсится в RequestFailure { status, code, message }; ретрай не больше двух раз и только на network/502/503/504, 4xx никогда; X-Server-Time каждого ответа синхронизирует общие часы
- middleware на 401: сбрасывает сессию и приватные кэши (Reservation, Payment, Purchases, Session); то же при логине и логауте. ветвление по ошибке только по code, никогда по message
- теги: Session, Games, Offers, Offer, Reservation, Payment, Purchases, AdminOrders; мутация инвалидирует ровно то, что изменила: бронь → Offer и Reservation, settle → Payment, Purchases, Offer, AdminOrders, создание дропа → Offers
- ничего серверного в useState и localStorage, никаких useEffect + fetch, никаких ручных refetch
- в OfferView добавить stockReserved (аддитивно: contracts, маппер, тест) — чтобы показывать «распродано, N юнитов удерживаются и могут вернуться», когда available 0 и reserved > 0

время и статусы
- shared/time/server-clock.ts: один модуль с serverOffset и одним setInterval, подписка через useSyncExternalStore; useServerNow() и useHasPassed(at) — пограничная подписка, которая перерисовывает компонент один раз, когда ответ меняется. никаких интервалов внутри компонентов, никакого clock-слайса в redux
- shared/time/status.ts: upcoming | live | sold_out для оффера и active | expired для брони вычисляются на клиенте из opensAt/expiresAt и серверных часов так же, как сервер; кнопка Reserve оживает в секунду открытия, бронь показывает expired в секунду окончания, затем кэш брони перечитывается. сервер остаётся судьёй на каждой записи
- Countdown подписан на часы сам; никто не передаёт now пропсом, карточка каталога не перерисовывается от тиков соседей
- опросы: список 5 с, оффер 2 с, pending-платёж 1 с и ноль после терминального статуса — интервал выводится из закэшированного статуса функцией pollingInterval, не переключается в эффекте; в скрытой вкладке ничего не опрашивается (skipPollingIfUnfocused + visibilitychange)
- формат: Intl en-US, пояс устройства; минорные единицы по валюте из Intl (USD 2, JPY 0), никакого /100

рендер и структура
- страница владеет хуками, всё, что она рендерит, — memo с плоскими пропсами; хендлеры useCallback; селекторы и selectFromResult возвращают примитивы; списки по id; инлайн-объекты и массивы в пропсах запрещены; ввод в фильтры через useDeferredValue
- фильтры и страница — URL: /offers?q&gameId&category&opensFrom&opensTo&live&page; ввод заменяет запись истории, остальные изменения пушат; поиск debounce 300 мс внутри компонента фильтров; кодек URL ↔ фильтры в offers-filter.ts с unit-тестом
- каждый роут lazy с Suspense-фолбэком и errorElement (RouteError), NotFound на неизвестный путь; RequireAuth на всём, кроме /login; сессия резолвится в Layout, чтобы шапка на каталоге показывала Sign in / Sign out верно; компоненты — function declarations, именованные экспорты, lazy через import().then(m => ({ default: m.Page }))
- lint для web: react-hooks/exhaustive-deps error, react/jsx-no-leaked-render, react/function-component-definition, react-refresh/only-export-components, jsx-a11y recommended; все кнопки — button, у полей label
- стили: один styles.css, без UI-библиотек, читаемая плоская вёрстка

сценарий игрока
- Reserve disabled при sold_out и до открытия; при живой брони из GET /api/me/reservations форма скрыта, показана карточка брони с отсчётом и Pay
- Pay сначала создаёт платёж (POST /api/payments, идемпотентно), затем ведёт на /pay/:paymentId; pay-страница показывает сумму, кнопки succeed / fail / «доставить ещё раз» и список сделанных доставок с ответом вебхука (duplicate видно глазами); после доставки — на /payments/:id
- /payments/:id верит только API: pending → опрос, succeeded → подтверждено с orderId и QR, failed → ссылка на оффер, refund_required — честный текст; тупиков нет: из любого состояния есть ссылка на оффер или покупки
- мои покупки: каждая попытка со статусом, QR на оплаченных (qrcode.react, orderId), сортировка новые сверху
- /admin: форма создать дроп (валидация той же zod-схемой offerDraftSchema) и таблица заказов с пагинацией; ссылка в шапке только роли admin

тесты SPA (vitest, без jsdom): server-clock, status, offers-filter кодек, format, unauthorized middleware. gate как раньше. в отчёте по коммитам 7–9: какие правила из этого списка выполнены где, и что из них не удалось
```

## 7 — fix(db): transaction resilience and schema hardening (2026-12-07, sent during commit 8, applied after it)

_Gloss: 15-minute box, happy path unchanged — explicit transaction maxWait/timeout, database
unavailability mapped to 503 with a saturated-pool test, a guarded releaseExpired decrement,
a migration with a payments index, CHECKs and fillfactor (migrate diff empty), page capped at 100,
/api/health documented as liveness, known limitations listed in PLAN._

```text
коммит fix(db): устойчивость транзакций и схема, бокс 15 минут, поведение в happy path не меняется

1 UnitOfWork: явные maxWait 10000 и timeout 10000 в $transaction; дефолтные 2 с на соединение дадут P2024 и 500 на медленной машине ревьюера в тесте на 200 параллельных
2 обработчик ошибок: P1001, P1002, P1008, P1017, P2024, P2028 и ошибки соединения по тексту «can't reach database server», «server closed the connection», «Connection terminated» → 503 SERVICE_UNAVAILABLE, код добавить в contracts; тест: пул из одного соединения и занятая транзакция → 503, не 500
3 releaseExpired: декремент inventory с защитным условием AND i.stock_reserved >= agg.q и проверкой числа строк, как требует правило «каждый UPDATE перепроверяет условие в WHERE»; 0 строк при непустом agg — invariant breach
4 миграция: индекс payments (player_id, created_at DESC, id DESC); CHECK payments.amount_minor >= 0, orders.qty >= 1, orders.amount_minor >= 0; ALTER TABLE offer_inventory SET (fillfactor = 70); после миграции prisma migrate diff пустой — покажи
5 contracts: page не больше 100, VALIDATION_ERROR выше
6 /api/health переименовать в смысле, не в пути: в README назвать liveness; compose healthcheck остаётся на нём
7 known limitations в PLAN одним списком: свипер без LIMIT, батч с FOR UPDATE SKIP LOCKED при тысячах активных броней; один экземпляр api (свипер и сид не рассчитаны на несколько); admin-список заказов считает total и строки двумя снимками; UUID v4 в PK, v7 через IdGenerator при росте; ILIKE без pg_trgm
```

## 8 — Commit 10 fixes and the README / DECISIONS drafts (2026-12-07; the work landed in commit 10; this entry was meant for commit 11 and landed in commit 12 — the append step failed silently on a shell encoding error and was noticed after commit 11)

_Gloss: D3 stays (no Order.refundRequired); the delivery log in useState is an accepted exception to
record in CLAUDE.md §7; commit 10 in a 15-minute box: public catalog and offer page with "Sign in to
reserve", settle tag by offer id or whole Offer type, "Reserve" without the hard-coded window,
memoised payment selector, poll myReservations, silent /api/health in the log, 404 for an invalid id
in params, PLAN line about the delivery log; then README (≤ 60 lines) and DECISIONS (≤ 100 lines,
with an AI-workflow section and one real mistake) as drafts in chat, not committed._

```text
отчёт принял, по пункту 3: Order.refundRequired не нужен, решение в D3 правильное, оставь как есть. по пункту 2: журнал доставок в useState допустим как журнал взаимодействия страницы — запиши это исключение одной строкой в CLAUDE.md §7, чтобы правило не выглядело нарушенным молча.

коммит 10, fix(web) + fix(api), бокс 15 минут. живой прогон идёт параллельно, его находки придут отдельным списком для коммита 11.

1 каталог и страница оффера должны быть публичными: сейчас /offers редиректит на /login, а это витрина. RequireAuth остаётся на бронях, оплате, покупках и admin; на оффере без сессии форма брони заменяется кнопкой «Sign in to reserve» с возвратом на этот оффер после логина. GET /api/offers и /api/offers/:id уже без guard — проверь, что GET /api/games тоже. CLAUDE.md §7 поправить: «RequireAuth на всём, кроме /login, /offers и /offers/:id»
2 settle инвалидирует { type: 'Offer', id: body.paymentId } — это id платежа, тег в никуда. брать offerId из закэшированного платежа через getState() + checkoutApi.endpoints.payment.select(paymentId) в invalidatesTags, либо инвалидировать тип Offer целиком
3 ReserveForm: «Reserve for 5 minutes» захардкожено, TTL настраивается. подпись «Reserve», окно видно по отсчёту уже созданной брони
4 PaymentPage: селектор checkoutApi.endpoints.payment.select(id) создаётся на каждый рендер; статус брать из того же usePaymentQuery и считать pollingInterval из него, либо селектор в useMemo по id
5 myReservations не опрашивается: бронь с другого устройства появится только по фокусу вкладки. на странице оффера pollingInterval 5000 + skipPollingIfUnfocused для myReservations
6 api: healthcheck раз в 3 секунды засоряет лог «incoming request / request completed». для /api/health logLevel: 'silent' на роуте (или disableRequestLogging с ручным логом остальных) — лог демо должен читаться
7 api: /api/offers/ с хвостовым слешем и /api/offers/not-a-uuid отвечают 400; невалидный id в params — это 404 NOT_FOUND, ресурса с таким именем нет (тело и query остаются 400). одно место в обработчике ошибок: zod-ошибка в params → 404
8 PLAN known limitations: один api-инстанс, свипер без LIMIT и прочее уже есть; добавь строку, что журнал доставок живёт в памяти страницы и пропадает при перезагрузке

после коммита 10 без паузы: черновики README.md (не длиннее 60 строк: что это, запуск в три команды, тестовые логины включая admin, как запустить тесты, что из optional сделано и что вырезано, /api/health как liveness) и DECISIONS.md (не длиннее 100 строк: три решения брифа с вариантами и ценой, три строки «что кэшировать во время дропа и что никогда», раздел AI workflow: как настроен Claude и один реальный случай из этой сессии, где ты ошибся и как это поймали — из AI_LOG и коммитов, не выдуманный). черновики покажи в чате, не коммить: коммит 12 пойдёт после правок по ручному прогону, чтобы документы совпадали с финальным кодом
```

## 9 — Commit 11: the auth/me request storm, then docs (2026-12-08; the fix landed in commit 11, this entry in commit 12 for the same reason as entry 8)

_Gloss: blocker found in the live run — an anonymous SPA load looped on GET /api/auth/me (about 100
rps) because the rejected `me` query still provided the `Session` tag and the 401 listener
invalidated it; four-part fix (listener without Session, baseQuery guards for auth/me and for an
actually signed-in session, login/logout not invalidating Session, `me` providing the tag only on
success) with a store.spec test and a manual check (one GET /api/auth/me per 30 s anonymous, again
after login and sign out); README fence and local-development lines; DECISIONS gets this storm as a
second real mistake; CLAUDE.md §7 line rewritten to the fix; then commit 12 docs with a claims check
against the code and a clean-volume compose run; final report._

```text
коммит 10 принят. AI_LOG: да, промпт по коммиту 10 и этот — в коммит 11 с пометкой, к какому коммиту относится, историю не трогаем.

коммит 11, fix(web), бокс 15 минут, сначала блокер:

0 БЛОКЕР: при любой анонимной загрузке SPA (первое открытие, после Sign out, протухшая кука) приложение уходит в бесконечный цикл GET /api/auth/me — 3 300 запросов за 50 секунд при первом открытии /login, 22 000 за весь прогон, около 100 rps на API; видно в логах api и во вкладке Network. Механика: RTK Query записывает providesTags и при rejectedWithValue, поэтому me после 401 остаётся поставщиком тега Session; baseQuery на 401 диспатчит sessionExpired → listener инвалидирует PRIVATE_TAGS вместе с Session → me перезапрашивается → снова 401 → по кругу. Лечение: (а) listener на sessionExpired инвалидирует PRIVATE_TAGS без Session; (б) baseQuery не диспатчит sessionExpired для самого auth/me и только когда в session slice сейчас есть player (api.getState()); (в) login и logout не инвалидируют Session, состояние сессии меняет slice по matchFulfilled; (г) у me providesTags: (result) => result ? ['Session'] : [] как страховка. тест в store.spec: после me.rejected(401) и sessionExpired новый запрос me не стартует (следить за состоянием api.queries, что нет pending-записи). ручная проверка перед коммитом: docker compose up, открыть http://localhost:8080/login анонимно, в логе api ровно один GET /api/auth/me за 30 секунд; затем логин, Sign out — снова один
1 README: закрыть code fence после docker compose up — в черновике он не закрыт и всё после уезжает в блок кода; добавить строку: повторный запуск с сохранённым volume не пересеивает, для свежего демо с дропом через 2 минуты — docker compose down -v && docker compose up --build; три строки «Develop locally»: docker compose up -d db, npm install, npm run dev (api на 3000, vite на 5173 с прокси /api), если укладывается в 60 строк
2 DECISIONS: черновик принимаю. в разделе AI workflow добавь второй случай одним абзацем — этот шторм auth/me: придуман listener, который инвалидирует тот же тег, что предоставляет упавший запрос; тесты и gate его не видели, потому что ни один тест не поднимал приложение целиком; пойман живым прогоном по вкладке Network и логу api, закрыт в коммите 11 с тестом в store.spec. это честнее и сильнее, чем один пример, лимит 100 строк соблюдай
3 CLAUDE.md §7: строка про sessionExpired переписать по факту исправления: что инвалидируется, что нет, и почему Session никогда не инвалидируется из обработчика 401

после коммита 11 без паузы коммит 12, docs: README.md и DECISIONS.md из черновиков с правками выше, финальный AI_LOG.md, сверка каждого утверждения README/DECISIONS/PLAN с кодом (расхождения чинить в документах). перед коммитом: docker compose down -v && docker compose up --build с чистого тома, сценарий из README проходит (логин alice, бронь, оплата, повторная доставка → duplicate, покупки с QR). полный gate, коммит.

финальный отчёт: список всех коммитов с хэшами и временем, итоговое число тестов и проб, что из брифа покрыто чем, known limitations одним списком. push не делать.
```

## 10 — Audit triage: commits 13–16 and optional A–D (2026-12-08, commit 13)

_Gloss: triage of a parallel code audit — commit 13 fix(api) in a 30-minute box (engines node >=22,
reserve refuses before INSERT, inbox event/payment mismatch → 409, session cookie maxAge and Secure
from two new variables, InvariantViolation with whitelisted 5xx logging and a fixed 4xx table,
RESERVATION_NOT_FOUND / GAME_NOT_FOUND, P2028 out of the 503 set plus GET /api/ready, one transaction
retry on deadlock/serialization, 201/200 on POST /api/payments, seed isolation, SERVER_TIME_HEADER in
contracts, USER node, T1/T2/T4/T6 tests); commit 14 fix(web); commit 15 caching (Cache-Control table,
ETag, TtlCache, nginx, keepUnusedDataFor); commit 16 docs; optional A–D only if time remains before
01:30. Full gate per commit, AI_LOG in the same commit, no push._

```text
финальный отчёт принят. параллельный аудит кода дал список находок; ниже триаж: что чиним, что записываем как решение, что отклонено. push по-прежнему не делать. каждый коммит — полный gate, AI_LOG дополняется в том же коммите, этот промпт — в коммите 13.

коммит 13, fix(api), бокс 30 минут
1 engines: в package.json стоит node >=26 при engine-strict=true в .npmrc — ревьюер с Node 22 или 24 не поставит зависимости. поставить engines.node >=22, образ оставить node:26-alpine, README: «Node 22+»; проверить, что ничего в коде не требует 26 (process.loadEnvFile есть с 20.12)
2 reserve(): INSERT идёт до проверки opens_at, каждый отказ «ещё не открылось» оставляет мёртвый кортеж в reservations и двух партиальных индексах ровно в момент дропа. первый SELECT читать как JOIN offers + offer_inventory (opens_at, per_player_limit); opens_at > now → Err OFFER_NOT_OPEN до INSERT. условный UPDATE остаётся единственным стражем стока и времени, предварительная проверка — только быстрый отказ; тест R3 должен подтвердить, что строки в reservations не появилось
3 inbox: ON CONFLICT по event_id с другим payment_id сейчас возвращает чужой исход как duplicate. при конфликте сравнивать payment_id записанной строки → 409 WEBHOOK_EVENT_MISMATCH (код в contracts); заодно record + outcomeOf одним INSERT … ON CONFLICT DO NOTHING RETURNING плюс один SELECT только на конфликте. тест
4 сессия: куке добавить maxAge из SESSION_TTL_HOURS (новая переменная, default 24) и secure из COOKIE_SECURE (auto | true | false, default auto = NODE_ENV === 'production' && не localhost … нет, проще: default false, в compose явно false с комментарием). это 11-я переменная из 12. PLAN/README: «Secure включается переменной за https-прокси» становится правдой. случайный session id с таблицей сессий не делаем — записать в known limitations: logout не отзывает куку до истечения TTL
5 ошибки: класс InvariantViolation в shared/core; все throw new Error('invariant…') в репозиториях и в WebhookService.settled() → InvariantViolation; обработчик логирует их уровнем fatal с полями { name, message, stack } без Prisma meta и отвечает 500 INTERNAL; остальные 5xx тоже логируются по белому списку полей; 4xx не-HttpError (413, 415, 429) → фиксированная таблица статус → код и безопасное сообщение, сырой текст Fastify наружу не уходит
6 коды ошибок: NOT_FOUND разбить на RESERVATION_NOT_FOUND и GAME_NOT_FOUND (contracts, ERROR_STATUS, SPA ветвится только по коду, тесты поправить); createOffer принимает доменную команду через маппер, а не OfferDraft из contracts
7 db-availability: P2028 убрать из набора «база недоступна» — это таймаут транзакции и lock wait, маскировать его в 503 нельзя; добавить GET /api/ready: SELECT 1 под таймаутом 1 с → 200 или 503, logLevel silent; compose healthcheck переводить на /api/ready; /api/health остаётся liveness
8 TransactionRunner: один повтор при 40P01 и 40001 (deadlock, serialization) с логом; тест с подменой runner-а или unit на функцию классификации
9 POST /api/payments: сервис возвращает { payment, created }, контроллер отдаёт 201 на созданный и 200 на существующий; тест R9 обновить
10 мелочи: сид выполняет $transaction с явным ReadCommitted как требует §2; SERVER_TIME_HEADER переезжает в contracts и импортируется оттуда и API, и SPA; Dockerfile api: USER node в runtime-слое; FK webhook_inbox(payment_id) без индекса оставляем, по нему никто не читает — строка в PLAN
11 тесты: T1 — параллельная доставка одного события Promise.all([deliver, deliver]) → один заказ, ровно один duplicate: true; T2 — тест «без записи в inbox при 401» проверяет count до и после, отдельный случай вообще без заголовка подписи, переменные названы по смыслу; T4 — TRUNCATE всех таблиц CASCADE в globalSetup перед прогоном; T6 частично — 401 без куки на каждом приватном маршруте одним параметризованным тестом, вебхук с битым JSON → 400, X-Server-Time на любом ответе, логин alice и bob с паролем из сида

коммит 14, fix(web), бокс 20 минут
1 session.slice: me.matchRejected обнуляет игрока только при status 401; сетевой сбой при возврате во вкладку не должен разлогинивать
2 base-query: ретраи только для GET; POST никогда (504 после коммита даёт второй дроп у админа, FETCH_ERROR после резерва даёт 409 при реально созданной брони)
3 base-query: при PARSING_ERROR смотреть originalStatus — HTML 502/504 от nginx должны ретраиться как 5xx и показываться как «сервис недоступен», а не Request failed (PARSING_ERROR)
4 settle инвалидирует ещё и 'Reservation' — после оплаты страница оффера до 5 секунд показывает Reserved / Pay now для уже сконвертированной брони; CLAUDE.md §7 поправить
5 на me.matchRejected с 401 инвалидировать приватные теги без Session (пассивное истечение сессии не чистит кэш прошлого игрока)
6 OfferFilters: draft поиска синхронизировать с prop q (Back и клик «Drops» оставляют старый текст); busy у формы брони только isLoading, не isFetching на каждом полле
7 границы URL как в контракте: page clamp ≤ 100, gameId только uuid, q ≤ 100 символов — молча нормализуются, а не 400-баннер; Pager знает предел страниц
8 pending-платёж: опрос раз в секунду не дольше 2 минут, потом раз в 5 секунд; в покупках у pending ссылка «Continue payment» на /pay/:id
9 формы и маршруты: «Deliver again» disabled при refund_required; DropForm: пустая цена не превращается в 0 (required и валидация до Number), ошибки без path показываются общим баннером, форма сбрасывается после успеха; редирект на логин сохраняет search; errorElement на дочерних роутах, чтобы шапка оставалась, без сырого error.message; ошибка logout показывается; подпись у фильтра дат «UTC day»
10 мёртвый код и дубли: MAX_QTY и QTY_OPTIONS из RESERVATION_MAX_QTY контрактов; liveReservationFor, isPaymentTerminal, isServerTimeSynced удалить, если используются только тестами
11 store.spec: убрать setTimeout(20), ждать конкретный переход статуса запроса или vi.useFakeTimers с runAllTimersAsync

коммит 15, feat(api,web): кэширование, бокс 25 минут
1 политика Cache-Control одной таблицей в shared/http/cache-policy.ts и одним onSend-хуком: /api/games → public, max-age=60, stale-while-revalidate=300; GET /api/offers и /api/offers/:id → private, no-cache с ETag; всё остальное под /api → no-store. интеграционный тест по одному запросу каждого класса
2 ETag для каталога через @fastify/etag (weak, по телу); тест: 200 с ETag, повтор с If-None-Match → 304 без тела и с X-Server-Time; после брони ETag меняется. serverTime остаётся в заголовке, в тело не попадает
3 порт TtlCache<K, V> в shared/core на Clock (get/set/delete, без Date.now), InMemoryTtlCache в shared/cache с ограничением размера, unit-тест с FakeClock
4 resolveSession через TtlCache на 30 секунд по id игрока, logout удаляет ключ; тест: удалённый игрок проходит до истечения TTL и получает 401 после сдвига FakeClock; известное ограничение записать
5 listGames через тот же TtlCache на 60 секунд
6 nginx: location /assets/ { try_files $uri =404; Cache-Control public, max-age=31536000, immutable }; index.html → no-cache; X-Content-Type-Options nosniff; resolver 127.0.0.11 valid=10s и upstream через переменную в proxy_pass, чтобы пересоздание api не давало 502 до рестарта web; /favicon.ico → 204
7 SPA: keepUnusedDataFor по классам: games 600, offers/offer 60, приватные 30, payment 0 — строкой в CLAUDE.md §7
8 DECISIONS «Caching during a live drop» переписать под сделанное, не длиннее 15 строк: что никогда и каким заголовком принуждено, что валидируется, что кэшируется и на сколько, кэш в процессе и его цена

коммит 16, docs, бокс 15 минут
1 DECISIONS AI workflow: «every prompt verbatim in the commit it produced» неправда для коммитов 10 и 11 — написать как есть: кроме записей 8–9, см. пометки в AI_LOG
2 README: откуда берётся dropvault_test (init-скрипт compose при первом создании volume; если db поднимали раньше — down -v или создать базу руками), Node 22+, строка «first to pay inside the window wins», optional «live stock» = done via polling, /api/ready и /api/health
3 CLAUDE.md: дерево web привести к факту (features/, shared/, app/), пути per-line disables, описание lint-probes, формулировки lock order («повторная проверка платежа после блокировки брони допустима») и READ COMMITTED (сид теперь явный); PLAN §2/§3/§8: POST /api/admin/offers даёт 404 GAME_NOT_FOUND, stockReserved в OfferView, page/pageSize в admin orders, enum вместо text CHECK, порядок транзакции резерва после правки 13.2, убрать маршрут /reservations/:id из списка SPA
4 known limitations одним списком: нет рейт-лимитинга (решение: конфликт с тестом на 200 параллельных и один IP за docker-мостом; план — @fastify/rate-limit на логин по ip+username и на reserve по игроку), logout не отзывает куку до TTL, свипер без LIMIT, один экземпляр, журнал доставок в памяти страницы, Order.refundRequired не вводился
5 docker compose down -v && up --build с чистого тома, сценарий README проходит, gate, коммит

опционально, только после коммита 16 и только если до 01:30 есть время; каждый — отдельный коммит с боксом, при красном gate или выходе из бокса — git checkout . и не коммитить:
А богатый домен inventory (аудит A1), 20 минут: Reservation.open(...) и ReservationPolicy.check(limit, used, qty) в domain, репозиторий сводится к insert() и acquireStock() → 'acquired' | 'not_open' | 'sold_out'; поведение и тесты R3/R5/R8/R18/R21 без изменений
Б транспортный шов settle (B4, T3), 15 минут: порт WebhookTransport у адаптера провайдера, HTTP-реализация по умолчанию, в тестах in-process через app.inject; URL вебхука собирает композиционный корень; тесты: владелец, 502 при отказе доставки, не-2xx
В лимит только на логин, 10 минут: @fastify/rate-limit на POST /api/auth/login, 10 в минуту по ip+username, 429 с Retry-After, в тестах выключен через env; остальных лимитов нет — по решению выше
Г OpenAPI из схем роутов (из прошлого промпта), 10 минут
```

## 11 — Commit 17: application log and audit events (2026-12-08, commit 17)

_Gloss: a `Logger` port in shared/core with a pino child implementation and a NullLogger; one line
per business event with `event: <module>.<what>` and ids only; warn-level security events in the
error handler; `x-request-id` on every response; player context on the request log; quiet polling
routes; pino redaction and a secret masker with tests; DECISIONS and README lines about the log._

```text
коммит 17, feat(api): прикладной лог и аудит-события, бокс 20 минут, после коммита 16 и до опционального яруса. новых зависимостей нет, контракт не меняется, boundaries: application и domain не импортируют pino и fastify — только порт.

1 порт Logger в shared/core: info(event, fields), warn(event, fields), error(event, fields); реализация над pino child в проводке модулей; в тестах NullLogger. правило в CLAUDE.md: каждое бизнес-событие — одна строка с полем event в формате <module>.<что_произошло> и идентификаторами, без тел запросов и без секретов
2 события: reservation.created { reservationId, offerId, playerId, qty }, reservation.refused { offerId, playerId, code }, reservation.released { offerId, released, reason: sweep | retry }, payment.created { paymentId, reservationId, created }, webhook.received { eventId, paymentId, status }, webhook.applied { eventId, paymentId, outcome, duplicate }, webhook.rejected { eventId, paymentId, code }, auth.login { playerId } и auth.login_failed { username } на уровне warn, admin.offer_created { offerId, playerId }
3 события безопасности в обработчике ошибок: для HttpError со статусом 401 и 403 и для кода INVALID_SIGNATURE — warn с { code, method, url, ip, reqId }; остальные 4xx как сейчас, без лога
4 заголовок x-request-id на каждом ответе из request.id (onRequest-хук рядом с X-Server-Time); в тело ошибки не добавлять
5 контекст игрока: после успешного requireSession request.log = request.log.child({ playerId }) — это документированный способ Fastify, eslint-disable с причиной, если линт ругается на присваивание
6 шум опросов: logLevel: 'warn' на GET /api/offers, /api/offers/:id, /api/games, /api/me/reservations, /api/payments/:id, /api/me/purchases — записи и ошибки по-прежнему info и выше; альтернативно disableRequestLogging и собственный onResponse только для не-GET и статусов ≥ 400 — выбери одно и запиши в CLAUDE.md
7 redact в опциях pino: req.headers.cookie, req.headers['x-signature'] (или как называется заголовок подписи в contracts), res.headers['set-cookie']; в loggable() маскировать значения SESSION_SECRET, WEBHOOK_SECRET и пароль из DATABASE_URL, если они встречаются в message или stack; unit-тест на маску
8 тесты: unit на маску секретов; интеграционный — после settle в лог-транспорте (pino destination в массив) есть webhook.applied с outcome order_created и x-request-id в ответе; 401 на вебхуке даёт warn
9 DECISIONS: заменить фразу «pino request logs with a request id are enough» на короткий абзац, что логируется (транспорт, бизнес-события, безопасность), что редактируется и почему нет метрик и трейсинга; README: одна строка «что смотреть в логе api во время демо»
```

## 12 — Publication to GitHub (2026-12-08, received during commit 15, executed after the last commit; logged here because no commit follows the publication)

_Gloss: pre-flight checks (clean tree, ordered history, no secrets or build output tracked, green gate),
`gh auth status`, `gh repo create dropvault-lite --public … --push`, an annotated `submission` tag,
a reviewer-style check from a fresh clone (compose from a clean volume, curl scenario, npm ci and
npm test), README and the five brief files visible through the GitHub API, a final report; nothing
committed afterwards without the user's word. History untouched: no amend, rebase, squash or force push._

```text
финальный шаг, после последнего коммита: публикация на GitHub. историю не трогать: никаких amend, rebase, squash, force push. если что-то нужно поправить после push — новый коммит и обычный push.

1 предполётная проверка в рабочей папке: git status чистый; git log --oneline показывает все коммиты по порядку; git ls-files не содержит .env, *.log, dist, node_modules; grep по репозиторию на SESSION_SECRET= и WEBHOOK_SECRET= находит только .env.example и docker-compose.yml с демо-значениями; полный gate зелёный. любое расхождение — остановись и покажи, не чини молча
2 gh auth status; если не авторизован — остановись и попроси меня выполнить gh auth login, сам ничего не вводи
3 gh repo create dropvault-lite --public --source . --remote origin --description "DropVault Lite — limited in-game offer drops: Fastify + Prisma + Postgres, React + RTK Query. Built with Claude Code" --push. ветка main должна стать default. если имя занято — dropvault-lite-2 и скажи об этом
4 тег на сдаваемое состояние: git tag -a submission -m "hand-in 2026-12-08" на последнем коммите, git push origin submission
5 проверка с чистого клона, как сделает ревьюер: в пустой временной папке git clone <url>, затем docker compose up --build с чистого тома (это новый проект compose, перед этим docker compose down -v в рабочей папке, чтобы порты были свободны); дождаться healthy; curl /api/health, /api/ready, /api/offers; логин alice через curl, бронь, платёж, settle, повторная доставка → duplicate; затем в том же клоне npm ci && npm test (Node 22 или новее, какая есть); после проверки docker compose down -v и удалить временную папку
6 открыть страницу репозитория через gh repo view --web не нужно; проверь через gh api, что README рендерится (repos/<owner>/dropvault-lite/readme отвечает 200), что видно 5 файлов брифа: README.md, DECISIONS.md, AI_LOG.md, CLAUDE.md, docs/PLAN.md, и что репозиторий public
7 итоговый отчёт одним блоком: ссылка на репозиторий, хэш последнего коммита и тег, число коммитов, число тестов и проб, результат проверки с чистого клона по шагам (что прошло, что нет), версия Node, на которой гонялись тесты. ничего не коммитить после этого отчёта без моего слова
```

## 13 — Optional B: the settle transport seam (2026-12-08)

_Gloss: a `WebhookTransport` port for the mock provider adapter, HTTP by default, in-process through
`app.inject` in tests, the webhook URL composed by the composition root; tests for the owner check,
502 on a delivery failure and on a non-2xx answer._

```text
❯ отчёт принят, делай Б: транспортный шов settle, бокс 15 минут
```

## 14 — Commit 19: live-run leftovers and the third audit iteration N1–N6 (2026-12-08, commit 19)

_Gloss: GET-only retries and PARSING_ERROR handling in base-query — promised in the message of
daf0856 (commit 14) but the file never changed; done here, with unit tests — "what daf0856 promised
is done in commit 19"; the SPA clock syncs only from fresh non-cacheable answers (N1); strict `me`
rejection handling with a retry (N3); N4 clean-ups; a session cookie that carries its issue time and
is refused after the TTL by the server clock; one cookie reader for guards and logout; db-availability
probes that cannot be served from the in-process cache; quiet polling routes never raise the log
level above the configured one (clean test output); documents aligned._

```text
коммит 19, fix(web,api): хвосты ручного прогона и третья итерация аудита (N1–N6). обычный коммит и push, историю не трогать. бокс 25 минут.

SPA
1 base-query: ретраи только для GET (строковый args или args.method ?? 'GET'); при status 'PARSING_ERROR' смотреть error.originalStatus — 502/503/504 считаются 5xx: ретрай для GET и код SERVICE_UNAVAILABLE с текстом «The service is temporarily unavailable» в toRequestFailure; unit-тесты на isRetryable и toRequestFailure. сообщение коммита daf0856 это уже заявляло, а код не менялся — в AI_LOG к этому коммиту одна честная строка: «обещанное в daf0856 сделано в коммите 19»
2 N1, регрессия кэширования: syncServerTime вызывается на каждом ответе, а /api/games теперь отдаётся с max-age=60 — ответ из HTTP-кэша браузера приносит старый X-Server-Time и откатывает часы SPA назад; на /admin никто не опрашивает, и часы остаются сдвинутыми. синхронизировать часы только с ответов, у которых Cache-Control содержит no-cache или no-store, и никогда при наличии заголовка Age; unit-тест. класс /api/games не менять
3 N3, session.slice: me.matchRejected срабатывает и на condition-rejection RTK (action.meta.condition === true, payload undefined) и на сетевую ошибку первой загрузки — в обоих случаях { player: null, resolved: true } и deep-link на приватную страницу улетает на /login при живой куке. правка: при meta.condition состояние не трогать; при не-401 отказе resolved остаётся false, RequireAuth показывает ошибку с кнопкой «повторить» вместо редиректа; тест в store.spec на оба случая, а первый тест store.spec, который проверяет пустой кэш и проходит всегда, заменить на реальный: me.fulfilled → sessionExpired → приватные теги инвалидированы, Session нет
4 N4: isFetching убрать из selectFromResult в OfferPage (ререндер каждые 5 с); DropForm: пустая цена не превращается в Number('') = 0 — required и валидация до Number; «Deliver again» disabled при refund_required; AdminPage.pageFrom клампит ≤ 100; liveReservationFor удалить
5 CLAUDE.md §7: строка про сессию и про часы по факту правок 2 и 3

API
6 сессия: значение куки — голый подписанный playerId без времени выдачи, сервер возраст не проверяет; Max-Age действует только на браузер, перехваченное значение работает бессрочно. PLAN §8 обещает «не отзывается до истечения SESSION_TTL_HOURS» — сейчас неправда. в куку класть `${playerId}.${issuedAtMs}` под той же подписью, при резолве отвергать старше SESSION_TTL_HOURS по Clock (401); тест с FakeClock: сдвиг на TTL + 1 минута → 401
7 N5: db-availability.test зондирует /api/games, который теперь кэшируется в процессе — тест может стать ложно-зелёным; зондировать /api/ready и /api/offers
8 N6: logout-контроллер сам разбирает подпись куки — вынести чтение playerId из куки в одну функцию session.ts и использовать её в guard и в logout

Документы
9 CLAUDE.md:129 путь web/app/server-clock.ts → apps/web/src/shared/time/server-clock.ts, остальные пути таблицы сверить с деревом; упомянуть shared/cache, ttl-cache.interface, invariant-violation, cache-policy, logging в §3
10 PLAN: §2 POST /api/admin/offers даёт 404 GAME_NOT_FOUND, admin orders отдаёт page/pageSize, §8 «9 variables» → 11, «pending payment 1 s» → «1 с, через 2 минуты 5 с»; README known limitations: «Secure выключен, потому что compose ходит по http; за https-прокси COOKIE_SECURE=true»; README/DECISIONS упомянуть лимит логина (10 в минуту по ip и username, 429 TOO_MANY_REQUESTS)

11 тесты пишут в stdout строки warn и error (security.rejected из surface.test, database unavailable из db-availability.test) несмотря на LOG_LEVEL=silent в test-env: эти тесты поднимают приложение с другим уровнем или без loggerStream. вывод тестов должен быть чистым — либо silent, либо захват через loggerStream, как в logging.test

не делаем и так и записано в DECISIONS: пагинация покупок (B8), таблица сессий (B1 полностью), правила резерва в домен (A1), опции модулей (A4). транспортный шов settle (Б) уже сделан отдельным коммитом и остаётся

gate, AI_LOG в том же коммите, push, тег submission переставить не нужно — в отчёте указать новый хэш HEAD
```

Note on daf0856 (commit 14): its message claimed GET-only retries and PARSING_ERROR handling in
base-query; the file was not changed by that commit. What daf0856 promised is done in commit 19.

## 15 — Optional Г: OpenAPI from the route schemas (2026-12-08, commit 20)

_Gloss: OpenAPI document generated from the zod route schemas through the provider's
`jsonSchemaTransform`; `/docs` (Swagger UI) and `/docs/json`; the canonical error body added as the
`default` response of every operation by the transform; a test for 200 and all PLAN §2 paths; one
README line; 10-minute box, roll back and do not commit if it does not fit. Then move the
`submission` tag to the final HEAD (the only allowed force; moves the tag, never the branch), final
report with hash, commit count and test count; nothing more committed afterwards._

The message arrived mid-turn and the context was compacted before this entry was written; the
text below is what the compaction summary preserved, ellipses included.

```text
Г делай: OpenAPI из схем роутов, бокс 10 минут … @fastify/swagger уже стоит как peer, jsonSchemaTransform провайдера, /docs и /docs/json, канонический error body как default-ответ через transform, тест на 200 и все пути из PLAN §2, строка в README. не укладывается — откат и не коммитить. А не делаем … после Г: тег submission переставить на финальный HEAD (git tag -f submission && git push -f origin submission — это единственный допустимый force, он двигает только тег, не ветку), финальный отчёт с хэшем, числом коммитов и тестов. больше ничего не коммитить.
```

Done in `shared/http/openapi.ts` (registered in `app.module.ts` before the first route), with
`apps/api/test/openapi.test.ts`. `@fastify/swagger` moved from implicit peer to a declared
dependency at the version already installed. Routes without a schema reach the transform as
`undefined`, whatever the type says; the transform tolerates that.
