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
