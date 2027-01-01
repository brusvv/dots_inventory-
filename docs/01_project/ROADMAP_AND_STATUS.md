# Актуальный порядок работ RC9 — 01.01.2027

> Этот блок является актуальным навигационным checkpoint и supersedes устаревшие статусы в исторических записях ниже. Исполнительные статусы и release gate ведутся в [RC9_WORK_PLAN_CHECKLIST.md](RC9_WORK_PLAN_CHECKLIST.md). Исторические checkpoints не переписываются задним числом.

## Текущее состояние репозитория

- Repository: `brusvv/dots_inventory-`.
- Документационная интеграционная ветка: `docs/rc9-requirements-reconciliation`.
- Проверенный HEAD после WP-1 merge: `4bb16d34abbbf38808aaa089d66a2fcfc7fb6371`.
- PR #32 — WP-1 Finance Dashboard coverage — **MERGED** в документационную RC9-ветку. PR #31 закрыт без merge как superseded.
- CI на исходном PR #32 HEAD `d487c2570cdc458075e124a5f710506a2d5ac4a1`: Branch Provenance, source-and-regression-tests и release-contract — **PASS**.
- WP-1 теперь интегрирован в ветку и CI; это не означает завершение Dashboard runtime acceptance или пользовательской приёмки.
- `dev` / `main`, production RC8 и рабочая Google Sheet не затрагивались.

## Главный порядок работ

| Порядок | Этап | Содержание | Выходной критерий |
|---:|---|---|---|
| 0 | Baseline & governance | Зафиксировать HEAD, PR chain, статусы, запреты и owner decisions | Единая база и отсутствие устаревших активных утверждений |
| 1 | WP-6 / A-07 | Исправить retention, защитить последнюю пригодную FULL-копию, добавить поведенческие тесты | A-07 закрыт тестами; затем R-7 |
| 2 | M1 architecture audit | Пересчитать фактические production/QA/probe файлы, manifest, AST, функции, динамические вызовы, глобальные обращения, тестовую трассировку | Полная доказательная инвентаризация текущего HEAD |
| 3 | M2 boundary design | Утвердить ответственность, слои, публичные фасады, lock/write ownership и зависимости для смешанных модулей | Reviewable contracts до любых массовых moves |
| 4 | M3 bounded source migration | Переносить/делить по одному доменному срезу; синхронно менять manifest, bootstrap, loaders, runners и docs | Каждый slice проходит focused tests и exact manifest checks |
| 5 | M4 QA/probe organization | Организовать QA-модули и probes, проверить рекурсивную загрузку и отсутствие дублей | Все тесты загружаются ровно один раз; probes вне production bundle |
| 6 | M5 technical acceptance | Manifest, deterministic build, AST, callbacks, globals, initializer order, dependency direction, bootstrap, full regression, CI | Все checks PASS на одном exact candidate SHA |
| 7 | R-0 disposable baseline | Отдельный Apps Script project и disposable workbook; установка, preflight, triggers, read-only checks | Runtime baseline доказан без затрагивания production |
| 8 | Core business runtime | Supply lifecycle → receipt → FIFO → order/shipment → return; SUP-01, F-01/F-02, FIFO history | Инварианты движений, лотов, стоимости и статусов подтверждены |
| 9 | Recovery & concurrency | C-04/C-05/C-06, F-06/F-19, retry/recovery, lock contention | Однократность операций, отсутствие дублей и согласованный recovery |
| 10 | Finance & UX | BUYER/SELLER, discounts, periods, Dashboard, A-12a/b, C-15/C-16, R-6/R-9 | Числовая сверка и пользовательская приёмка |
| 11 | Backup/schema/performance | A-07, BM-01/04/06, SCH-01, R-7; затем R-8 | Restore-as-new, retention и schema/recovery доказаны |
| 12 | Final release gate | N-02 owner decision, UPD-01 audit, all evidence, exact release CI, PR chain and approvals | Только после закрытия всех обязательных gate — отдельное решение о Preview/Stable |

### Параллельность и ограничения

- WP-6/A-07 можно выполнять независимо от M1/M2, но он остаётся P1 release blocker.
- M1 и M2 предшествуют любому широкому перемещению или разделению production-файлов.
- M3 выполняется небольшими проверяемыми slices; нельзя совмещать mechanical moves с изменением FIFO, финансовых, schema или operation semantics.
- M5 обязателен после последнего source/manifest move и до runtime acceptance.
- Runtime acceptance проводится только в disposable Apps Script project/workbook после отдельного разрешения на соответствующие write scenarios.
- N-02 остаётся DEFERRED и не считается PASS; его нельзя запускать без отдельного разрешения владельца.
- D-07 остаётся CLOSED по решению владельца; не открывать повторно без новых доказательств.
- SUPPLY_CORRECTION остаётся вне принятой пользовательской функции RC9.
- Никаких merge в `dev`/`main`, deployment, Preview/Stable, Clean Start, migration, restore или production mutations без отдельного разрешения.

## Модульная архитектура — актуальная постановка

Модульная архитектура **не считается завершённой**. Прежний аудит 05–07.12.2026 зафиксировал значительный source-level decomposition, но неполную layered folder architecture и незавершённое распределение ответственности. Исторические числа 67/68/77 модулей нельзя выдавать за текущий подсчёт на HEAD 4bb16d3.

Обязательные работы:
- M1: свежая инвентаризация каждого production-файла, QA-модуля и runtime probe; сверка с source manifest и фактическим деревом.
- M2: ревью смешанных границ SchemaRegistry, RuntimeServices, Supplies, FIFO/Stock, Orders/Returns, Finance/Money, Operations/Recovery, Schema/Backup и Presentation/Entrypoints.
- M3: физическое распределение по слоям и декомпозиция только там, где есть устойчивый контракт; обновление manifest/load order/bootstrap/runners.
- M4: QA и runtime probes — отдельные деревья, не включать их в production bundle.
- M5: доказать детерминированность bundle, отсутствие дублирующих globals и unresolved callbacks, корректный initializer order, отсутствие необъяснённых dependency cycles и layer violations.

Архитектурная цель — не максимальное количество файлов и не нулевой SCC как самоцель. Цель — ясная ответственность, контролируемые публичные контракты и сохранение поведения.

---

> **31.12.2026. Roadmap хранит историю.** Действующие статусы, блокеры и release gate RC9 находятся только в [RC9_WORK_PLAN_CHECKLIST.md](RC9_WORK_PLAN_CHECKLIST.md). Записи ниже, включая «Текущий checkpoint» и открытый D-07/UPD-04, отражают состояние на свои даты.

# Текущий архитектурный checkpoint — 07.12.2026, source/test HEAD 83c62c0

> Этот checkpoint supersedes предыдущий текущий checkpoint ниже. Исторические записи и прежние показатели сохранены.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `83c62c0ad73a3cec2cae99ecb339ccd8460d70dc`.
- Production manifest: **77 модулей**, стратегия `legacy-explicit`.
- Supply receipt: immutable row verification для StockLedger, StockMovementDetails, StockLots и ProductCostHistory; PackVariants current projection перечитывается и проверяется после записи.
- Supply Correction: подтверждено, что его cost-history механизм уже сравнивает все бизнес-поля с immutable replacement payload, проверяет partial append/read-back и повторные source keys. Добавлена проверка обязательного `cost_history_id` до принятия существующей строки и после записи.
- Supply Correction PackVariants: reconciliation уже перечитывает индекс и проверяет current-флаги для всех затронутых товаров; отдельная проверка timestamp не добавлялась, поскольку его контракт — восстановление актуального current-state.
- All three CI workflow families PASS on this exact source/test HEAD: Quality Gates #2357 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47805316162)), Package Build #3122 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47805316257)), Release Pipeline #3112 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47805316213)).
- AST structural baseline remains the last fresh audited checkpoint `c7e562f3649b99ab03686b2f77a127c09e632a62`; current source/test changes passed Quality Gates on the exact HEAD above.
- Source/AST/CI evidence only. No live Sheets/Drive, Apps Script deployment, schema migration, FIFO rebuild, backup/restore execution or runtime fault injection.
- `dev` and `main` remain untouched.

**Next bounded step:** inspect supply receipt's final supply-status projection and status-history append for exact read-back and duplicate/conflict handling; then update the architecture inventory. Keep runtime acceptance separate.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 7445ec5

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `7445ec51a2d075897f5e935543c4c615d0c40af1`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Supply Full Edit получил публичную presentation facade `di3ApplySupplyStageInputState(sheet, supply, nextStage)`; full-edit mode caller переведён на неё. Она делегирует прежней реализации конфигурации доступности/валидации G5:G7/H5:H7, не меняет lock ownership. Добавлен focused regression test.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2322 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47695547839)), Package Build #3063 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47695547918)), Release Pipeline #3056 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47695547867)).
- Fresh AST: 77 modules, 1,071 unique global names, 968 function declarations, 3,215 function-call edges, 1,952 cross-file edges, 23 cross-module private calls (17 targets, 10 caller files, 18 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16007376149](https://github.com/brusvv/dots_inventory-/actions/runs/47695547839/artifacts/16007376149), candidate [16006787416](https://github.com/brusvv/dots_inventory-/actions/runs/47695547839/artifacts/16006787416), installation ZIP [16006921974](https://github.com/brusvv/dots_inventory-/actions/runs/47695547918/artifacts/16006921974), 5,119,969 bytes.
- Намеренно оставлены private: `di3GetOrCreatePackVariant_()` и `di3ReceiveSupply_()` из-за ScriptLock/receipt operation lifecycle. Не заменять их публичными lock-owning wrappers без redesign.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** remaining 23 private edges are now dominated by setup/migration, lock-owning write/recovery, FIFO replay and supply/order orchestration. `di3EnsureIncrementalFifoReady_()` and `di3RunFifoReplayProjectionHooks_()` are confirmed intentional private lifecycle boundaries. Continue only with a caller-specific contract review; do not reduce the count by exposing internal mutation helpers.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD dc74172

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `dc741720bd3d267449e0b6fcef0545775be579fe`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Последние публичные границы: `di3RefreshDependentCatalogViews()`, `di3SetTargetGrossMargin(value)`, `di3RenderSupplyFinancialPreview(plan)`. Каждая делегирует прежней реализации; caller переведён на public API, добавлены focused regression tests. Предпросмотр остаётся только UI projection; margin setter сохраняет прежнюю валидацию и lock lifecycle.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2321 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47695248577)), Package Build #3061 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47695248567)), Release Pipeline #3054 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47695248588)).
- Fresh AST: 77 modules, 1,070 unique global names, 967 function declarations, 3,214 function-call edges, 1,952 cross-file edges, 24 cross-module private calls (18 targets, 11 caller files, 19 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16006791912](https://github.com/brusvv/dots_inventory-/actions/runs/47695248577/artifacts/16006791912), candidate [16006886592](https://github.com/brusvv/dots_inventory-/actions/runs/47695248577/artifacts/16006886592), installation ZIP [16006283621](https://github.com/brusvv/dots_inventory-/actions/runs/47695248567/artifacts/16006283621), 5,119,455 bytes.
- Намеренно оставлены private: `di3GetOrCreatePackVariant_()` и `di3ReceiveSupply_()` из-за ownership ScriptLock/receipt operation lifecycle. Не заменять их публичными lock-owning wrappers без redesign.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue reviewing the remaining 24 private edges. The next likely UI boundary is supply-stage input-state application; first verify its form-state and lock assumptions before changing it.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD e2eb14f

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `e2eb14f8d6e82f55b88b411f7a6f621dc6f958b3`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Добавлены публичные границы `di3RefreshDependentCatalogViews()` и `di3SetTargetGrossMargin(value)`. Первая вызывается после успешного создания/редактирования товара; вторая — из обработчика изменения маржи на листе «Склад». Обе facade делегируют прежним реализациям без изменения результата, валидации, порядка обновления или lock ownership; добавлены regression tests.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2320 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47694929726)), Package Build #3059 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47694929704)), Release Pipeline #3052 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47694929691)).
- Fresh AST: 77 modules, 1,069 unique global names, 966 function declarations, 3,213 function-call edges, 1,952 cross-file edges, 25 cross-module private calls (19 targets, 11 caller files, 19 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16006557317](https://github.com/brusvv/dots_inventory-/actions/runs/47694929726/artifacts/16006557317), candidate [16006608045](https://github.com/brusvv/dots_inventory-/actions/runs/47694929726/artifacts/16006608045), installation ZIP [16006397727](https://github.com/brusvv/dots_inventory-/actions/runs/47694929704/artifacts/16006397727), 5,118,947 bytes.
- Следующие private helpers `di3GetOrCreatePackVariant_()` и `di3ReceiveSupply_()` намеренно остаются внутренними: их cross-module callers уже владеют ScriptLock и используют internal-вариант; публичные wrappers сами берут lock. Замена вызовов потребовала бы изменения lock/operation ownership, а не простого facade.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue reviewing the remaining 25 private edges. Prioritize UI/domain contracts only when their lock and error semantics are already explicit; retain setup, receipt, pack-variant and FIFO replay internals unless a higher-level coordinator is designed.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 13b5530

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `13b55307bc041f6036b41197f304c87c9ff5a457`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Добавлена публичная facade `di3RefreshDependentCatalogViews()`; обе успешные ветки создания/редактирования товара используют её вместо private helper. Реализация остаётся в WarehouseViews и обновляет существующие dashboard, journal filters, FIFO history options и product-form validations. Порядок, условия и result shape сохранены; добавлен regression test.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2319 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47694571914)), Package Build #3057 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47694571935)), Release Pipeline #3050 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47694571938)).
- Fresh AST: 77 modules, 1,068 unique global names, 965 function declarations, 3,212 function-call edges, 1,952 cross-file edges, 26 cross-module private calls (20 targets, 12 caller files, 20 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16006647259](https://github.com/brusvv/dots_inventory-/actions/runs/47694571914/artifacts/16006647259), candidate [16006507816](https://github.com/brusvv/dots_inventory-/actions/runs/47694571914/artifacts/16006507816), installation ZIP [16006696445](https://github.com/brusvv/dots_inventory-/actions/runs/47694571935/artifacts/16006696445), 5,118,266 bytes.
- Следующая важная классификация: `di3GetOrCreatePackVariant_()` и `di3ReceiveSupply_()` оставлены private намеренно — их cross-module callers уже находятся внутри ScriptLock и используют internal-вариант, чтобы не создавать вложенный lock. Не заменять их публичными lock-owning wrappers без отдельного redesign.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue auditing the remaining 26 private edges by lock ownership and operation lifecycle. Treat setup/migration and receipt/pack-variant internal helpers as intentional private contracts unless a higher-level coordinator is designed.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD e185df3

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `e185df31c0c27545df00945e10d4eef73ae1d0b6`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Четыре публичные facade закрывают пять прежних межмодульных private-call edges: `di3RefreshSupplyFullEditFinancialPreview(sheet)`, `di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary)`, `di3BuildMenus()`, `di3SetProductFormStateBaseline(sheet, productId)`. Они делегируют прежним реализациям; callers мигрированы на public APIs. Добавлены focused regression tests для аргументов и result contracts. Cross-module private calls сократились с 33 до **28**.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2318 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691883412)), Package Build #3054 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691883355)), Release Pipeline #3047 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691883408)).
- Fresh AST: 77 modules, 1,067 unique global names, 964 function declarations, 3,211 function-call edges, 1,952 cross-file edges, 28 cross-module private calls (21 targets, 13 caller files, 21 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16005347570](https://github.com/brusvv/dots_inventory-/actions/runs/47691883412/artifacts/16005347570), candidate [16005144091](https://github.com/brusvv/dots_inventory-/actions/runs/47691883412/artifacts/16005144091), installation ZIP [16005641000](https://github.com/brusvv/dots_inventory-/actions/runs/47691883355/artifacts/16005641000), 5,117,917 bytes.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue classifying private cross-module calls by responsibility, lock ownership and side effects. Keep full FIFO rebuild and broad WarehouseViews out of mechanical file moves; prefer small public boundaries with explicit tests.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 0b4c4bf

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `0b4c4bfe628d44d029416b8d7ffc6b3ffd35cc10`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Три публичные facade закрывают четыре прежние межмодульные private-call edge: `di3RefreshSupplyFullEditFinancialPreview(sheet)`, `di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary)`, `di3BuildMenus()`. Все делегируют прежним реализациям; supply/menu callers мигрированы на public APIs. Добавлены focused regression tests для аргументов и result contracts. Cross-module private calls сократились с 33 до **29**.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2316 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691564835)), Package Build #3050 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691564754)), Release Pipeline #3043 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691564796)).
- Fresh AST: 77 modules, 1,066 unique global names, 963 function declarations, 3,210 function-call edges, 1,952 cross-file edges, 29 cross-module private calls (22 targets, 13 caller files, 22 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16005087315](https://github.com/brusvv/dots_inventory-/actions/runs/47691564835/artifacts/16005087315), candidate [16004987693](https://github.com/brusvv/dots_inventory-/actions/runs/47691564835/artifacts/16004987693), installation ZIP [16004953819](https://github.com/brusvv/dots_inventory-/actions/runs/47691564754/artifacts/16004953819), 5,117,541 bytes.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue classifying private cross-module calls by responsibility, lock ownership and side effects. Keep full FIFO rebuild and broad WarehouseViews out of mechanical file moves; prefer small public boundaries with explicit tests.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 1589d7c

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `1589d7cbf71e6e4398e1cd3a6f16efd7ea638f72`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Убраны три межмодульные private-call зависимости: SupplyFormEvents использует публичную `di3RefreshSupplyFullEditFinancialPreview(sheet)`; SupplyFormLifecycle и SupplyFullEdit используют публичную `di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary)`. Обе facade делегируют прежним реализациям без изменения логики; добавлены regression tests на точные аргументы и result contracts. Cross-module private calls сократились с 33 до **30**.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2313 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691298819)), Package Build #3046 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691298814)), Release Pipeline #3039 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47691298797)).
- Fresh AST: 77 modules, 1,065 unique global names, 962 function declarations, 3,209 function-call edges, 1,952 cross-file edges, 30 cross-module private calls (23 targets, 13 caller files, 23 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16005471847](https://github.com/brusvv/dots_inventory-/actions/runs/47691298819/artifacts/16005471847), candidate [16004629862](https://github.com/brusvv/dots_inventory-/actions/runs/47691298819/artifacts/16004629862), installation ZIP [16005500741](https://github.com/brusvv/dots_inventory-/actions/runs/47691298814/artifacts/16005500741), 5,117,189 bytes.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue classifying private cross-module calls by responsibility, lock ownership and side effects. Keep full FIFO rebuild and broad WarehouseViews out of mechanical file moves; prefer small public boundaries with explicit tests.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD abfe3a2

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `abfe3a2dce06a19f0e53784ce66871f253e125db`.
- Production manifest: **77 модулей**; source-root modules: **39**. Два последних M3 переноса: `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/`; `13_DI3_SupplyFormEvents.gs` → `presentation/supplies/`. Оба source move byte-for-byte, manifest slots сохранены.
- Для SupplyFormEvents закрыта одна межмодульная private-call граница: добавлена публичная `di3RefreshSupplyFullEditFinancialPreview(sheet)` facade, вызывающая прежнюю реализацию; event adapter использует public facade. Добавлен focused regression test на передачу sheet и сохранение return value. Cross-module private calls сократились с 33 до **32**.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2310 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47690974923)), Package Build #3042 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47690974927)), Release Pipeline #3035 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47690974912)).
- Fresh AST: 77 modules, 1,064 unique global names, 961 function declarations, 3,208 function-call edges, 1,952 cross-file edges, 32 cross-module private calls (24 targets, 14 caller files, 24 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 side-effectful top-level initializer records remain a load-order review concern.
- Artifacts: AST [16004693837](https://github.com/brusvv/dots_inventory-/actions/runs/47690974923/artifacts/16004693837), candidate [16004339389](https://github.com/brusvv/dots_inventory-/actions/runs/47690974923/artifacts/16004339389), installation ZIP [16005251368](https://github.com/brusvv/dots_inventory-/actions/runs/47690974927/artifacts/16005251368), 5,116,783 bytes.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** continue classifying private cross-module calls by responsibility, lock ownership and side effects. Keep full FIFO rebuild and broad WarehouseViews out of mechanical file moves; prefer small public boundaries with explicit tests.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 1a0233d

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; exact source/test HEAD: `1a0233dc35fd70e5cbca5e2770c0709be1bffd3f`.
- Production manifest: **77 модулей**; source-root modules: **39**.
- `13_DI3_SupplyFormEvents.gs` перемещён byte-for-byte в `presentation/supplies/DI3_SupplyFormEvents.gs`; публичная точка входа `di3SupplyFormOnEdit(e)`, manifest position и поведение формы сохранены. Обновлены два explicit runners и folder indexes/README.
- All three CI workflow families PASS on exact source/test HEAD: Quality Gates #2307 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47690596170)), Package Build #3036 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47690596129)), Release Pipeline #3029 ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47690596172)). Regression suite and release package validation passed.
- Fresh AST: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 33 cross-module private calls (25 targets, 15 caller files, 25 file pairs), 377 production dependency edges.
- AST blockers: 0 duplicate globals, 0 parse errors, 0 unresolved callbacks (90 inspected), 0 unresolved operation handlers (7), 0 unresolved HtmlService RPCs (2), 0 initializer cycles and 0 production SCCs. 33 top-level side-effectful initializer records remain a load-order review concern.
- Artifacts: AST [16004562006](https://github.com/brusvv/dots_inventory-/actions/runs/47690596170/artifacts/16004562006), candidate [16003704907](https://github.com/brusvv/dots_inventory-/actions/runs/47690596170/artifacts/16003704907), installation ZIP [16003864295](https://github.com/brusvv/dots_inventory-/actions/runs/47690596129/artifacts/16003864295), 5,116,302 bytes.
- Source/AST/CI evidence only; Apps Script runtime acceptance remains separate. No live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` or `main` changes.

**Next bounded step:** audit and remove remaining cross-module private dependencies through explicit public facades where semantics and lock ownership are clear. The supply form's financial-preview dependency is a concrete next candidate; do not mechanically move mixed workflow modules such as full FIFO rebuild or broad WarehouseViews.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 1a0233d

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `1a0233dc35fd70e5cbca5e2770c0709be1bffd3f`.
- Production manifest: **77 модулей**; source-root modules: **39**.
- `13_DI3_SupplyFormEvents.gs` перемещён byte-for-byte в `presentation/supplies/DI3_SupplyFormEvents.gs`; публичная точка входа `di3SupplyFormOnEdit(e)`, порядок manifest и поведение формы сохранены. Обновлены два явных runner path и README структуры.
- Перемещение не меняет логику dirty-form protection, full-edit selector lockout, preview refresh или загрузки выбранной поставки. Существующая межмодульная private preview dependency не менялась и остаётся отдельной задачей архитектурной границы.
- CI/AST проверки на этом exact source/test HEAD ожидаются; runtime acceptance в Apps Script не выполнялась.
- Никаких live Sheets/Drive, deployment, migration, FIFO rebuild/restore, N-02 fault injection, `dev` или `main` изменений не было.

**Следующий шаг:** проверить CI и AST после перемещения; далее разделять оставшиеся private cross-module dependencies через публичные facades только после аудита семантики.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD b8d4617

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Текущая ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `b8d46177ee8575b94f8a1d2961b0cb26df65d385`.
- Production manifest: **77 модулей**; source-root modules: **40**.
- Подтверждены пять M3 переносов с пройденным CI: OrderWorkspaceHooks → `application/orders/projections/`; FifoReplayHooks → `application/fifo/projections/`; CryptoServices → `infrastructure/crypto/`; SchemaDefinitions → `infrastructure/schema/`; TriggerLifecycle → `infrastructure/triggers/`.
- Шестой перенос — `20_DI3_FifoHistoryWorkspace.gs` → `presentation/fifo/DI3_FifoHistoryWorkspace.gs`. GitHub compare распознаёт его как чистый rename без изменений исходника. Сохранены menu entrypoints, имя листа, селекторы, колонки и логика графика. Для этого exact HEAD CI ещё ожидает запуска/завершения: Quality Gates #2306, Package Build #3033, Release Pipeline #3026.
- Последний подтверждённый AST на HEAD `b754104`: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 33 cross-module private calls (25 targets, 15 caller files, 25 file pairs), 377 production file-dependency edges. Два private cross-module edges удалены после перевода двух workspace callers на существующий public trigger installer.
- AST blockers на `b754104`: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles and production SCCs. There are 33 top-level side-effectful initializer records and they remain part of load-order review.
- Все пять подтверждённых переносов прошли три workflow families на своих точных HEAD. Пятый — Quality Gates #2300, Package Build #3022, Release Pipeline #3015. Шестой перенос пока не считается принятым до PASS всех трёх workflow.
- Source/AST/CI evidence only; disposable Apps Script runtime acceptance remains separate. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** завершить CI для FIFO history workspace; затем выбирать следующие root modules только после анализа их UI/stateful/initializer boundaries.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD b754104

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Текущая ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `b754104a497f9272d3bcda14f0a19dc73fead858`.
- Production manifest: **77 модулей**; source-root modules: **41**.
- Подтверждены пять M3 изменений: четыре rename-only moves (OrderWorkspaceHooks → `application/orders/projections/`; FifoReplayHooks → `application/fifo/projections/`; CryptoServices → `infrastructure/crypto/`; SchemaDefinitions → `infrastructure/schema/`) и TriggerLifecycle → `infrastructure/triggers/`.
- Для TriggerLifecycle сохранены allowlist, idempotent installer, public facade и compatibility alias. Два внутренних workspace caller’а переведены с private alias `di3InstallWarehouseViewsTrigger_()` на существующий public `di3InstallUnifiedEditTrigger()`; поведение не менялось.
- Fresh AST after trigger move: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, **33** cross-module private calls (25 targets, 15 caller files, 25 file pairs), 377 production file-dependency edges. Два private cross-module edges устранены через существующий public contract.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles and production SCCs. There are 33 top-level side-effectful initializer records and they remain part of load-order review.
- All three workflow families PASS on exact HEAD: Quality Gates #2300, Package Build #3022, Release Pipeline #3015. Full regression suites, AST audit, production candidate build, release contract and installation packaging completed successfully.
- Artifacts: AST [16003693881](https://github.com/brusvv/dots_inventory-/actions/runs/47688976456/artifacts/16003693881), candidate [16004043666](https://github.com/brusvv/dots_inventory-/actions/runs/47688976456/artifacts/16004043666), installation ZIP [16004476532](https://github.com/brusvv/dots_inventory-/actions/runs/47688976439/artifacts/16004476532), 5,116,003 bytes.
- Source/AST/CI evidence only; disposable Apps Script runtime acceptance remains separate. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** inspect remaining root modules by responsibility and dependency graph. Prefer narrow ownership splits for mixed UI/stateful modules over mechanical file moves.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 5ad0c2d

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Текущая ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `5ad0c2d0f64706c3f63c48baf6214eee11445834`.
- Production manifest: **77 модулей**; source-root modules: **42**.
- Подтверждены четыре rename-only M3 moves: OrderWorkspaceHooks → `application/orders/projections/`; FifoReplayHooks → `application/fifo/projections/`; CryptoServices → `infrastructure/crypto/DI3_Sha256Service.gs`; SchemaDefinitions → `infrastructure/schema/DI3_TableSchemaDefinitions.gs`. Для всех сохранены исходные байты/код и manifest load position; обновлены явные runners и индексы каталогов.
- Schema definitions перенесены byte-for-byte; сохранены все 28 таблиц, колонки и порядок полей, `DI3_CORE_TABLE_NAMES`, `DI3_TABLE_MIN_ROWS`; модуль остаётся непосредственно перед SchemaRegistry в manifest.
- Fresh AST after schema move: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 35 cross-module private calls (26 targets, 16 caller files, 27 file pairs), 377 production file-dependency edges.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles and production SCCs. There are 33 top-level side-effectful initializer records and they remain part of load-order review.
- All three workflow families PASS on exact HEAD: Quality Gates #2287, Package Build #3004, Release Pipeline #3002. Full regression suites, AST audit, production candidate build, release contract and installation packaging completed successfully.
- Artifacts: AST [16004540088](https://github.com/brusvv/dots_inventory-/actions/runs/47688676679/artifacts/16004540088), candidate [16004282118](https://github.com/brusvv/dots_inventory-/actions/runs/47688676679/artifacts/16004282118), installation ZIP [16004112222](https://github.com/brusvv/dots_inventory-/actions/runs/47688676790/artifacts/16004112222), 5,115,682 bytes.
- Source/AST/CI evidence only; disposable Apps Script runtime acceptance remains separate. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** review remaining root modules by responsibility and dependencies. Avoid further moves where UI, stateful workflows, setup sequencing or migration behavior is mixed; consider explicit module-boundary extraction rather than folder-only moves.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 691f424

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Подробный roadmap и исторические записи сохранены далее.

- Текущая ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `691f42493cc35b9a834b5e80994430a715c72cd7`.
- Production manifest: **77 модулей**; source-root modules: **43**.
- Подтверждены три rename-only M3 moves: OrderWorkspaceHooks → `application/orders/projections/`; FifoReplayHooks → `application/fifo/projections/`; CryptoServices → `infrastructure/crypto/DI3_Sha256Service.gs`. Для всех сохранены исходный код и manifest load position; обновлены явные runners и индексы каталогов.
- Crypto adapter сохраняет публичный `di3Sha256JsonHex(value)`, deprecated `di3SupplyFullEditHash_(value)`, JSON.stringify, SHA-256, UTF-8 и lowercase hex. Он зависит от Apps Script Utilities, поэтому размещён в Infrastructure, а не в pure Core.
- Fresh AST after crypto move: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 35 cross-module private calls (26 targets, 16 caller files, 27 file pairs), 377 production file-dependency edges.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles and production SCCs. There are 33 top-level side-effectful initializer records and they remain part of load-order review.
- All three workflow families PASS on exact HEAD: Quality Gates #2277, Package Build #2988, Release Pipeline #2990. Regression suites, AST audit, production candidate build, release contract and installation packaging all completed successfully.
- Artifacts: AST [16004062669](https://github.com/brusvv/dots_inventory-/actions/runs/47688408836/artifacts/16004062669), candidate [16003329395](https://github.com/brusvv/dots_inventory-/actions/runs/47688408836/artifacts/16003329395), installation ZIP [16003928292](https://github.com/brusvv/dots_inventory-/actions/runs/47688408754/artifacts/16003928292), 5,115,249 bytes.
- Source/AST/CI evidence only; disposable Apps Script runtime acceptance remains separate. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** inspect the next remaining source-root modules by responsibility and dependency graph; do not make further mechanical moves where initializer, UI or stateful behavior is mixed.

---

# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 49cf3a9

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже; подробный журнал и прежние roadmap-секции сохранены далее без удаления.

- Текущая ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `49cf3a993c21094cb4eadd7e6d763ecefc380572`.
- Production manifest: **77 модулей**; source-root modules: **44**.
- Подтверждены два rename-only M3 moves: `15_DI3_OrderWorkspaceHooks.gs` → `application/orders/projections/DI3_OrderWorkspaceHooks.gs` и `06_DI3_FifoReplayHooks.gs` → `application/fifo/projections/DI3_FifoReplayHooks.gs`. Для обоих сохранены source bytes, callback registry/dispatch, return contracts и manifest load position.
- Fresh AST after FIFO move: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 35 cross-module private calls (26 targets, 16 caller files, 27 file pairs), 377 production file-dependency edges.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles and production SCCs. There are 33 top-level side-effectful initializer records; they are not zero and remain part of load-order review.
- Both moves passed all three workflow families. OrderWorkspaceHooks exact HEAD `edbe8a7`: Quality Gates #2258, Package Build #2958, Release Pipeline #2966. FIFO hooks exact HEAD `49cf3a9`: Quality Gates #2269, Package Build #2974, Release Pipeline #2978.
- FIFO move artifacts: AST audit [16003136332](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445/artifacts/16003136332), candidate bundle [16001939858](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445/artifacts/16001939858), installation ZIP [16003191537](https://github.com/brusvv/dots_inventory-/actions/runs/47686231334/artifacts/16003191537), 5,115,032 bytes.
- Source/AST/CI evidence only; disposable Apps Script runtime acceptance remains separate. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** consider a narrowly scoped Infrastructure placement for the SHA-256 Utilities adapter; inspect every caller and explicit runner path first, then verify exact-head CI before selecting another move.

---

# Текущий архитектурный checkpoint — 06.12.2026, HEAD edbe8a7

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже. Исторические записи сохранены как журнал, но не должны использоваться как описание текущего HEAD.

- Текущая ветка: `feature/apps-script-modular-architecture`; точный HEAD: `edbe8a7c8d38a41240fb03ea39a798fac67f1f14`.
- Production manifest: **77 модулей**; source-root modules: **45**; новый application path: `application/orders/projections/DI3_OrderWorkspaceHooks.gs`.
- OrderWorkspaceHooks перемещён rename-only из source root. Source bytes, public facade, callback registry, sorted dispatch и manifest position сохранены; обновлены manifest, три explicit runners и folder indexes.
- Fresh AST on exact move HEAD: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 35 cross-module private calls (26 targets, 16 caller files, 27 file pairs), 377 production file-dependency edges.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles и production SCCs.
- All three workflow families PASS on exact HEAD: Quality Gates #2258, Package Build #2958, Release Pipeline #2966. Candidate installation artifact: 5,114,771 bytes. AST artifact: 16002564546.
- Это source/AST/CI evidence only; disposable Apps Script runtime acceptance остаётся отдельной задачей. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** select the next M3 move from the current module inventory and verify its dependency, initializer, manifest and explicit-runner contracts before relocating it.

---

# Текущий архитектурный checkpoint — 06.12.2026, HEAD 8b7f793

> Этот checkpoint supersedes более ранние исторические module-count и AST показатели ниже. Исторические записи сохранены как журнал, но не должны использоваться как описание текущего HEAD.

- Текущая ветка: `feature/apps-script-modular-architecture`; точный HEAD: `8b7f7936e2f493b30bd71a4fc22b97a861118821`.
- Production manifest: **77 модулей**; AST на том же HEAD: 77 файлов, 1,063 уникальных global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file call edges.
- Cross-module private calls: **35** (26 targets, 16 caller files, 27 file pairs); production dependency edges: 377.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCCs.
- Remaining private-call classification: 10 setup/schema/migration; 16 stateful writes/projections/triggers/operation lifecycle; 9 UI/form/workspace. Read-only TextFinder helper is same-module implementation behind public `di3ReadRowsByColumnValuesExact()`, not a cross-module API.
- Exact-key TextFinder behavior tests added in `8b7f793`; all three workflow families PASS on this exact HEAD: Quality Gates #2249, Package Build #2945, Release Pipeline #2956.
- Package installation artifact: 5,114,381 bytes. AST and CI evidence do not replace disposable Apps Script runtime acceptance.
- No production source changed in the TextFinder test commit. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes were performed. N-02 fault injection remains deferred.

**Next step:** continue M3 with a narrowly scoped, pure-module rename-only move; do not expose remaining setup/stateful/UI private helpers as generic public APIs.

---

# Актуальное состояние проекта — 06.12.2026 (M3 TimezoneProvider extraction verified; diagnostics and EventDispatcher splits verified)

- M3: смешанный `00_DI3_DateTimeCore.gs` разделён по ответственности: `di3SplitEffectiveDateTime()` → `infrastructure/time/DI3_ConfiguredDateTimeAdapter.gs`; `di3SplitRegisterEffectiveInput()` → `application/orders/register/DI3_OrderRegisterDateTimeInput.gs`.
- Публичные имена функций, формат результата, пустой ввод, legacy date-only midnight handling и диагностическая ошибка сохранены. Parser теперь вызывает timezone adapter через публичный facade, а не через private underscore implementation.
- Добавлен regression test public-boundary delegation; обновлены три focused runners, source manifest и README для обоих функциональных каталогов.
- Manifest содержит 69 production-модулей; source-root count — 49. Новый parser загружается перед OrderWorkspace, timezone adapter сохраняет прежнюю раннюю позицию DateTimeCore в manifest.
- Структурные проверки пройдены: 69 production .gs файлов совпадают с 69 manifest entries; нет missing/untracked modules; basename уникальны; индекс содержит 69 последовательных строк. Adapter занимает прежний слот DateTimeCore, parser загружается до OrderWorkspace.
- PR #25 успешно влит в `feature/apps-script-modular-architecture` коммитом `a1ebe7ba1daaf581ad2d30f1f45f4d324e823261`; на последнем PR HEAD все проверки прошли: Branch provenance, source/regression tests, Package Build и Release Contract. Catalog/Order UX — 23/23; System Safety UX — 44/44; Supply Correction — 145/145; Historical Supply — 12/12; Warehouse Dashboard — 12/12; Finance Schema — 4/4; остальные включённые suites также PASS.
- GitHub Actions package job собрал candidate installation bundle с 69 production-модулями. Это source/CI evidence, не live Apps Script runtime acceptance.
- `dev`, `main`, production Apps Script, live Sheets/Drive и deployment не затрагивались.

- Следующий responsibility split подготовлен в отдельной ветке: `00_DI3_TimeZoneDiagnostics.gs` разделяется на application-level read-only preflight и presentation toast view; публичный `di3PreflightTimeZoneConfig()` сохраняется, view использует только публичный facade. Manifest будет содержать 70 production-модулей, source-root count — 47; PR #27 CI на source/test HEAD `e3ca0e28923ff5822cea491e0d0a4cbe69c40602` прошёл: Branch provenance PASS; source-and-regression-tests PASS; Package Build PASS; Release Contract PASS. Core Foundation — 173/173; Catalog/Supply domain — 22/22; Supply Receiving — 22/22; Supply Full Edit — 41/41; Historical Batch Import — 11/11; FIFO Replay — 66/66; Order Domain — 28/28; Trigger Lifecycle — 3/3; Supply Workspace — 19/19; Historical Supply — 12/12; Supply Correction — 145/145; Catalog/Order UX — 23/23; System Safety UX — 44/44; Warehouse Dashboard — 12/12; Finance Schema — 4/4.
- Следующий split подготовлен в отдельной ветке: `21_DI3_ReleaseDiagnostics.gs` разделяется на Application read-only report и Presentation toast/grid-log view; публичные `di3RunInstallationDiagnostics()` и `di3LogSheetGridReport()` сохраняются. Manifest будет содержать 71 production-модуль, source-root count — 46; PR #28 CI на source/test HEAD `e50447d98ba544318140120ba5297512cdf0033c` прошёл: Branch provenance PASS; source-and-regression-tests PASS; Package Build PASS; Release Contract PASS. Core Foundation — 174/174; Catalog/Supply domain — 22/22; Supply Receiving — 22/22; Supply Full Edit — 41/41; Historical Batch Import — 11/11; FIFO Replay — 66/66; Order Domain — 28/28; Trigger Lifecycle — 3/3; Supply Workspace — 19/19; Historical Supply — 12/12; Supply Correction — 145/145; Catalog/Order UX — 23/23; System Safety UX — 44/44; Warehouse Dashboard — 12/12; Finance Schema — 4/4.
- `00_DI3_AppConfig.gs` остаётся в корне как стабильный user-configuration/Bootstrap seam: Branch Selector читает из него `DI3_APP_CONFIG.TIME_ZONE`, а Bootstrap сохраняет существующий файл. В новой ветке `feature/timezone-provider-extraction` платформенная реализация `Utilities`/`Session` вынесена в `infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs`; старые AppConfig helpers остаются совместимыми wrapper-функциями, provider использует уникальные имена и добавлен в bootstrapModules. Это позволяет не перезаписывать конфигурацию и не создавать дубли в существующих проектах. PR #29 CI на source/test HEAD `511f360e157615c01d76e3394f6ed83d82818f66` прошёл: Branch provenance PASS; source-and-regression-tests PASS; Package Build PASS; Release Contract PASS. Core Foundation — 176/176; GitHub Bootstrap — 20/20.
- Rename-only move выполнен в PR #26: `26_DI3_EventDispatcher.gs` → `application/events/`; публичная trigger-функция и позиция manifest сохранены.
- PR #26 CI на source/test HEAD `de830c3b8645df361a1fb2531252e0bcfb39b634`: Branch provenance PASS; source-and-regression-tests PASS; Package Build PASS; Release Contract PASS. Core Foundation — 172/172; Catalog/Order UX — 23/23; System Safety UX — 44/44; Supply Correction — 145/145; Historical Supply — 12/12; Warehouse Dashboard — 12/12; Finance Schema — 4/4; остальные включённые suites также PASS.
- `application/events/README.md` описывает стабильный installable trigger handler, маршрутизацию и границу с TriggerLifecycle. Это source/CI evidence, не проверка installable trigger в живом Apps Script.

**Next step:** после PR #29 merge продолжить перенос следующего безопасного модуля; AppConfig остаётся стабильным root/bootstrap contract, а его migration/relocation не требуется для дальнейшего extraction timezone adapters.

---

# Актуальное состояние проекта — 06.12.2026 (M3 FIFO domain move completed)

- M3: `06_DI3_FifoReplayCore.gs` перемещён в `src/apps_script/domain/fifo/replay/`; это rename-only move чистого доменного FIFO replay модуля. Изменения fast-forward перенесены в `feature/apps-script-modular-architecture` коммитом `6c5b9fc`.
- Добавлены обязательные README в `domain/`, `domain/fifo/` и `domain/fifo/replay/`; обновлены source-root README, source manifest, FIFO focused runner и source module index.
- Manifest сохраняет 68 production-модулей и исходную позицию FIFO replay в ordered load sequence; source-root count уменьшается с 51 до 50, в `domain/fifo/replay/` — 1 модуль.
- Структурные проверки пройдены: 68 записей manifest, 68 уникальных basename, FIFO replay сохранён на прежней позиции загрузки, старый путь отсутствует, новый путь существует, focused runner указывает на новый путь. GitHub compare распознал исходник как чистый rename без изменения содержимого.
- Для нового HEAD `6c5b9fc` GitHub Actions пока не вернул push workflow runs или status checks; поэтому профильный runner и CI остаются непроверенными, не считаются PASS и требуют отдельного прогона.
- Изменения подготовлены в staging branch и fast-forward перенесены в feature branch; `dev`, `main`, production Apps Script, live Sheets/Drive и deployment не затрагивались.

**Next step:** получить CI evidence для `6c5b9fc` и запустить `node tools/run_fifo_replay_tests.js`; затем продолжить аудит следующего безопасного кандидата на folder move.

---

# Актуальное состояние проекта — 06.12.2026 (M3 folder migration in progress)

> Последний source/test HEAD: `3baf61ada0a924b7c32f5f48331c7c85d9b6b60c`.

- S6cz: OperationState использует публичный exact-key reader SchemaRegistry `di3ReadRowsByColumnValuesExact()`.
- M3: три rename-only moves завершены: MoneyMathCore → `core/money/`; ProductIdentity → `core/identity/`; SupplyRepository → `infrastructure/repositories/supplies/`.
- Четвёртый slice — responsibility split ProductsRepository: repository API перенесён в `infrastructure/repositories/products/02_DI3_ProductsRepository.gs`; one-time mutating repair `di3RepairDateCoercedProductDiameters()` вынесен без изменения реализации в `application/catalog/maintenance/DI3_ProductDiameterRepair.gs`. Публичное имя функции сохранено.
- Source manifest теперь содержит **68** модулей (`expectedModuleCount=68`). Текущая раскладка: 51 модуль в source root, 11 в GitHub Updater, по одному в Core dates/money/identity, по одному в Infrastructure repositories/products и supplies, один в Application catalog maintenance.
- Добавлены folder READMEs для Core, Infrastructure, Application и соответствующих функциональных подкаталогов; обновлены manifest и два focused runners, которые явно загружали ProductsRepository.
- Последний полностью подтверждённый CI checkpoint до ProductsRepository split — HEAD `6a9faab`: Quality Gates #2124, Package Build #2733 и Release Pipeline #2787 PASS; AST: 67 production modules, 35 private cross-module calls, 0 parse errors/duplicate globals/unresolved callbacks/handlers/RPCs/initializer cycles/production SCCs.
- На точном source/test HEAD `3baf61a` все три workflow завершились успешно: Apps Script Quality Gates #2171, Package Build #2805 и Release Pipeline #2846. ProductsRepository split подтверждён CI; повторный прогон понадобится после следующего изменения исходников или manifest.
- Это source-only refactor: не менялись бизнес-правила, schema, FIFO history, spreadsheet data или production deployment. Новая maintenance-функция по-прежнему mutating и не должна запускаться без отдельного разрешения и disposable workbook.
- `dev` и `main` не менялись. Disposable runtime acceptance открыта. N-02 fault injection deferred.

**Next step:** проверить текущий 68-модульный manifest и split ProductsRepository локальными/CI gates; затем продолжить перенос только чистых модулей и разделение смешанных файлов.

---

# Актуальное состояние проекта — 06.12.2026 (S6cy verified)

> Последний source/test HEAD: `5cd8f1f9b0a86f69b69ead2f716bae39ad5e1824`.

- S6cs–S6ct: выделены три read-only диагностических фасада Settings/TimeZone.
- S6cu: Supply Correction использует публичный lock-guarded `di3AssignLedgerSequencesToLines()`.
- S6cv: выделен публичный read-only candidate FIFO replay planner.
- S6cw: выделены relation-plan и metadata validation APIs.
- S6cx: выделены lock-bound read APIs для Operations rows и F-06 archive snapshots.
- S6cy: два operation-scoped cost/financial projection helpers перенесены из OperationExecutor в StockCore без изменения реализации; оставлены private, поскольку валидны только в промежуточном состоянии операции.
- На точном HEAD `5cd8f1f` прошли Apps Script Quality Gates #2126, Package Build #2738 и Release Pipeline #2792.
- Свежий AST: **36** межмодульных приватных вызовов, **27** целей, **17** файлов-вызывателей, **28** пар; 67 production-модулей, 1,037 уникальных глобальных имён, 934 функции, 1,933 cross-file call edges.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCC.
- Candidate bundle: 67 модулей, **1,450,202 bytes**, SHA-256 `02c60da2c369f775cc05c741ce72d164c0045392aaab013d891942d1bc91737c`.
- Снижение с 47 до **36** private cross-module calls за десять проверенных boundary migrations.
- Подробная классификация и риски: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- Следующий аудит — `di3ReadRowsByColumnValuesViaTextFinder_`: exact matching, fallback, physical row-number contract и C-08 test coverage.
- Physical folder decomposition остаётся незавершённой; 67 production-модулей массово не перемещались.
- Disposable Apps Script runtime acceptance остаётся открытой. Production RC8, live Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication не затрагивались.
- `dev` и `main` не менялись. N-02 fault injection остаётся deferred.

**Next step:** аудит performance-sensitive SchemaRegistry query; не раскрывать stateful migration, receipt, trigger и projection helpers механически.

---

# Актуальное состояние проекта — 06.12.2026 (S6cx verified)

> Последний source/test HEAD: `8f651cda6cd8f4152949524b793ac787e86a8ceb`.

- S6cs–S6ct: выделены три read-only диагностических фасада Settings/TimeZone.
- S6cu: Supply Correction использует публичный lock-guarded `di3AssignLedgerSequencesToLines()`.
- S6cv: выделен публичный read-only candidate FIFO replay planner.
- S6cw: выделены relation-plan и metadata validation APIs; validator возвращает нормализованную копию.
- S6cx: выделены lock-bound read APIs для Operations rows по correction relations и F-06 FIFO archive snapshots. Оба требуют уже захваченный ScriptLock и не открывают общий доступ к таблицам.
- На точном HEAD `8f651cda` прошли Apps Script Quality Gates #2124, Package Build #2733 и Release Pipeline #2787.
- Свежий AST: **38** межмодульных приватных вызовов, **29** целей, **17** файлов-вызывателей, **29** пар; 67 production-модулей, 1,037 уникальных глобальных имён, 934 функции, 1,935 cross-file call edges.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCC.
- Candidate bundle: 67 модулей, **1,450,202 bytes**, SHA-256 `53af207890beb33da167d226e921ed1490a6f2aaa96bc9f1cb9f10fdf48006c9`.
- Снижение с 47 до **38** private cross-module calls за девять проверенных boundary migrations.
- Подробная классификация и риски: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- Следующий аудит — operation-scoped cost readers `di3GetMovementFifoCostWithinOperation_` и `di3GetMovementFinancialResultWithinOperation_`; проверить привязку к active operation snapshot и lock.
- Physical folder decomposition остаётся незавершённой; 67 production-модулей массово не перемещались.
- Disposable Apps Script runtime acceptance остаётся открытой. Production RC8, live Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication не затрагивались.
- `dev` и `main` не менялись. N-02 fault injection остаётся deferred.

**Next step:** аудит operation-scoped cost readers. Не превращать их в generic public APIs без проверки контекста OperationExecutor.

---

# Актуальное состояние проекта — 06.12.2026 (S6cw verified)

> Последний source/test HEAD: `34bcad833aa5b6d7ad52bddb2c8e97115476a142`.

- S6cs–S6ct: выделены три read-only диагностических фасада Settings/TimeZone.
- S6cu: Supply Correction использует публичный lock-guarded `di3AssignLedgerSequencesToLines()`.
- S6cv: выделен публичный read-only candidate FIFO replay planner.
- S6cw: выделены публичные relation-plan и relation-metadata validation APIs. Validator возвращает нормализованную копию, не изменяя входной metadata object.
- На точном HEAD `34bcad8` прошли Apps Script Quality Gates #2118, Package Build #2724 и Release Pipeline #2778.
- Свежий AST: **40** межмодульных приватных вызовов, **31** цель, **17** файлов-вызывателей, **31** пара; 67 production-модулей, 1,035 уникальных глобальных имён, 932 функции, 1,935 cross-file call edges.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCC.
- Candidate bundle: 67 модулей, **1,449,431 bytes**, SHA-256 `63bfc80a456870f36669096c8173f1db0229308b7af8c3c99c257c5fecd744ba`.
- Снижение с 47 до **40** private cross-module calls за семь проверенных boundary migrations.
- Подробная классификация и риски: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- Следующий аудит — read-only operation-scoped readers Supply Correction: `di3ReadSupplyCorrectionOperationRows_` и `di3ReadFifoReplayArchiveSnapshots_`. Их нельзя превращать в общие table readers без проверки snapshot/integrity contracts.
- Physical folder decomposition остаётся незавершённой; 67 production-модулей массово не перемещались.
- Disposable Apps Script runtime acceptance остаётся открытой. Production RC8, live Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication не затрагивались.
- `dev` и `main` не менялись. N-02 fault injection остаётся deferred.

**Next step:** аудит operation-scoped Supply Correction readers, их row identity, archive integrity и snapshot consistency.

---

# Актуальное состояние проекта — 06.12.2026 (S6cv verified)

> Последний source/test HEAD: `ada791f09f2aadffa6b55452ba0a0fd217611436`.

- S6cs–S6ct: выделены три read-only диагностических фасада Settings/TimeZone.
- S6cu: Supply Correction использует публичный lock-guarded `di3AssignLedgerSequencesToLines()`, сохраняя ScriptLock и порядок полей immutable payload.
- S6cv: выделен публичный read-only planner `di3BuildSupplyCorrectionCandidateFifoReplayPlan()`; production caller переведён на snapshot API, добавлены delegation и read-only source-contract tests.
- На точном HEAD `ada791f` прошли Apps Script Quality Gates #2112, Package Build #2715 и Release Pipeline #2769.
- Свежий AST: **42** межмодульных приватных вызова, **33** цели, **18** файлов-вызывателей, **32** пары; 67 production-модулей, 1,033 уникальных глобальных имени, 930 функций, 1,935 cross-file call edges.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCC.
- Candidate bundle: 67 модулей, **1,448,885 bytes**, SHA-256 `52ee3a36be734eb34fee97d436d89e4594a57a7df41673ef69ec0af886994202`.
- Снижение с 47 до **42** private cross-module calls за пять проверенных boundary migrations.
- Подробная классификация и риски: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- Следующий кандидат — `di3BuildSupplyCorrectionRelationPlan_`; перед фасадом проверить мутацию metadata, детерминированность ID factory и fail-closed validation.
- Physical folder decomposition остаётся незавершённой; 67 production-модулей массово не перемещались.
- Disposable Apps Script runtime acceptance остаётся открытой. Production RC8, live Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication не затрагивались.
- `dev` и `main` не менялись. N-02 fault injection остаётся deferred.

**Next step:** аудит relation-plan builder и его metadata/ID contracts. Не раскрывать archive readers, operation-scoped cost readers и mutation helpers механически.

---

# Актуальное состояние проекта — 06.12.2026 (S6cu verified)

> Последний source/test HEAD: `881352632cbea1009bac0531cc236fd01a2fef8f`.

- S6cs–S6ct: выделены три read-only диагностических фасада для Settings preflight, Settings validation и TimeZone preflight.
- S6cu: Supply Correction payload builder переведён с приватного lock-bound allocator на существующий публичный `di3AssignLedgerSequencesToLines()`. ScriptLock и порядок sequence assignment сохранены.
- На точном HEAD `8813526` прошли Apps Script Quality Gates #2109, Package Build #2709 и Release Pipeline #2763.
- Свежий AST: **43** межмодульных приватных вызова, **34** цели, **18** файлов-вызывателей, **33** пары; 67 production-модулей, 1,032 уникальных глобальных имени, 929 функций, 1,935 cross-file call edges.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCC.
- Candidate bundle: 67 модулей, **1,448,500 bytes**, SHA-256 `75671ead581eaca17404e2747b779c3c983b278dc3d9193da94043d2d3d71aca`.
- Снижение с 47 до **43** private cross-module calls за четыре проверенных boundary migrations.
- Подробная классификация и риски: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- Следующий кандидат для аудита — pure candidate FIFO replay planner в Supply Correction. До выделения API нужно проверить immutability входных snapshot, fingerprints и контракты correction operation.
- Physical folder decomposition остаётся незавершённой; 67 production-модулей массово не перемещались.
- Disposable Apps Script runtime acceptance остаётся открытой. Production RC8, live Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication не затрагивались.
- `dev` и `main` не менялись. N-02 fault injection остаётся deferred.

**Next step:** аудит `di3BuildSupplyCorrectionCandidateFifoReplayPlan_` и его snapshot contract; не раскрывать archive readers и operation-scoped cost readers до отдельной проверки.

---

# Актуальное состояние проекта — 06.12.2026 (S6ct verified)

> Последний source/test HEAD: `fcb6003258f0b271ff60cfb3fd6dec60824994de`.

- S6cs добавил публичный read-only Settings preflight facade; S6ct добавил публичные read-only Settings validation и TimeZone preflight facades. Все три caller-перехода сохранили прежние результаты и lifecycle.
- На точном HEAD `fcb6003` прошли Apps Script Quality Gates #2107, Package Build #2703 и Release Pipeline #2757.
- Свежий AST: **44** межмодульных приватных вызова, **35** целей, **18** файлов-вызывателей, **33** пары; 67 production-модулей, 1,032 уникальных глобальных имени, 929 функций, 1,935 cross-file call edges.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles и production SCC.
- Candidate bundle: 67 модулей, **1,448,595 bytes**, SHA-256 `431ef382f7774ca4704f3a42de44427d87b6cd22af38b82a55a89e5abb293a27`.
- Сократили private cross-module calls с 47 до 44 за три проверенных read-only facade migration.
- Подробная классификация и риски: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- Следующий кандидат: заменить lock-bound `di3AllocateLedgerSequenceBlock_` в SupplyCorrectionOperation на уже существующий public `di3AssignLedgerSequencesToLines()`. Перед изменением сохранить ScriptLock boundary и идентичность replacement-line sequence.
- Physical folder decomposition остаётся незавершённой; 67 production-модулей пока не переносились массово.
- Disposable Apps Script runtime acceptance остаётся открытой. Production RC8, live Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication не затрагивались.
- `dev` и `main` не менялись. N-02 fault injection остаётся deferred.

**Next step:** выполнить S6cu — миграцию sequence-assignment call на существующий публичный фасад, добавить проверку контракта и повторить AST/CI. После этого продолжить аудит remaining high-risk call sites, не раскрывая migration и operation-mutating helpers механически.

---

# Актуальное состояние проекта — 06.12.2026 (S6cs verified)

> Последний source/test HEAD: `04d4aba1a9ea0224f3ab7001d31430d0649c88a5`. Последний documentation update before this snapshot: `d45c76577bd8c674d568f167e706f432745cea03`.

- S6cr остаётся последним подтверждённым CI checkpoint: source/test HEAD `4d5eb3195d9f451eccf448285e0dff659a49c2b8`; Quality Gates #2099, Package Build #2688 и Release Pipeline #2742 — PASS.
- S6cs добавил публичный read-only facade `di3PreflightSettingsRepository()`, перевёл `di3DryRunInstallation()` на этот контракт и добавил Core Foundation delegation test.
- Три source/test изменения находятся в `04d4aba1`. На точном HEAD прошли Apps Script Quality Gates #2102, Package Build #2692 и Release Pipeline #2746. Свежий AST подтвердил 46 private cross-module calls (на один меньше), 1,030 global names, 0 parse errors, 0 duplicate globals, 0 unresolved callbacks и 0 production SCC.
- AST baseline непосредственно перед S6cs: 67 production modules, 1,029 unique global names, 1,935 cross-file call edges, 47 cross-module private-call edges / 38 targets / 20 callers / 36 file pairs; 0 parse errors, duplicate globals, unresolved callbacks, initializer cycles и production SCC.
- S6cs подтвердил сокращение с 47 до **46** private cross-module edges (37 targets / 20 callers / 35 file pairs). Классификация исходных 47 edges: 12 setup/migration, 17 stateful writes/projections/triggers, 7 UI/form lifecycle, 11 read-only diagnostics/planning/operation read models. Candidate bundle: 67 modules, 1,448,257 bytes, SHA-256 `11b13cce4aac5ddb0f7c550b02ed92f3123e45706ac7075fbed0fa0a3d2e022d`.
- Подробная классификация и безопасная очередность дальнейшего аудита: [M1 remaining private-call classification](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).
- 67 production modules; physical folder decomposition remains incomplete. No mass file moves have started.
- Disposable Apps Script runtime acceptance remains open. Production RC8, live Google Sheets/Drive, migrations, FIFO rebuild, restore, deployment and release publication were not touched.
- `dev` and `main` were not changed. N-02 fault injection remains deferred.

**Next step:** audit the remaining read-only diagnostics contracts (`di3PreflightTimeZoneConfig_` and `di3ValidateSettingsRepository_`) and decide whether a shared public diagnostics API is preferable. Keep setup/migration and operation-mutating helpers private until their lifecycle contracts are audited.

---

# Актуальное состояние проекта — 06.12.2026 (S6bz–S6cl)

> Последний source/test HEAD: `4007dca71898f30535852f43c410d17b474b03af`.

- S6bz–S6cl: 13 bounded API-boundary migrations за текущую серию продолжения.
- AST: **56** межмодульных приватных вызовов, **47** целей, **22** файла-вызывателя, **40** пар; сокращение от исходных 1,754 — **1,698 (96.81%)**.
- 67 production-модулей; 1,021 уникальное глобальное имя, 918 функций; 0 duplicate globals, parse errors, unresolved callbacks, operation handlers, HTML RPCs, initializer cycles и production SCC.
- Package bundle: 67 модулей; 1,446,341 байт; SHA-256 `84f9042059e92f2bcde06a942584451137d52066eb0cf95a14f0f6f886d1ec4c`.
- Quality Gates #2087, Package Build #2669, Release Pipeline #2723 — PASS на точном source/test HEAD.
- Следующие кандидаты остаются high-risk: schema/money migrations, FIFO readiness/replay, pack-variant creation, trigger installation, supply receipt и operation lifecycle; перед фасадом нужен side-effect/lock/idempotency audit.
- Physical folder decomposition не начата массово; 67 модулей и manifest order не изменялись.
- Apps Script runtime acceptance остаётся открытой. Live workbook, Drive, production Apps Script, migrations, FIFO rebuild и deployment не затрагивались. `dev` и `main` не менялись.

[Подробный журнал S6bz–S6cl и AST](../02_architecture/M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md).

---

# Исторический снимок проекта — 06.12.2026 (S6w)

> Последнее подтверждённое source/test изменение: `8cc16f0c31ffe0de37782d05706f9a8bc45da68e` в `feature/apps-script-modular-architecture`.

- S6w завершён: публичный `di3ListActiveProductsForWarehouse()` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 231 межмодульный приватный call edge, 115 helper targets, 35 caller files, 112 file pairs; накопленное сокращение от исходных 1,754 — 1,523 (86.8%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2011, Package Build #2558 и Release Pipeline #2614 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3PreflightFifoForProductsScoped_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6v)

> Последнее подтверждённое source/test изменение: `61cfc61bb3cf7ef88bb34de1d548f3f6eb71e0ab` в `feature/apps-script-modular-architecture`.

- S6v завершён: публичный `di3EnsureProductPublicCodes()` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 236 межмодульных приватных call edges, 116 helper targets, 35 caller files, 114 file pairs; накопленное сокращение от исходных 1,754 — 1,518 (86.5%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2010, Package Build #2556 и Release Pipeline #2612 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3ListActiveProductsForWarehouse_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6u)

> Последнее подтверждённое source/test изменение: `22dbd8b6d8992f582a2846d94127278f4ce549e3` в `feature/apps-script-modular-architecture`.

- S6u завершён: публичный `di3BuildSupplyFinancialPlan(input)` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 241 межмодульный приватный call edge, 117 helper targets, 35 caller files, 115 file pairs; накопленное сокращение от исходных 1,754 — 1,513 (86.3%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2009, Package Build #2554 и Release Pipeline #2610 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3EnsureProductPublicCodes_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6t)

> Последнее подтверждённое source/test изменение: `fca22841eb2b42afe1de771b9b8b98916aa1a5e6` в `feature/apps-script-modular-architecture`.

- S6t завершён: публичный `di3BuildOptionalPositiveIntegerValidation(cellA1, maxValue)` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 246 межмодульных приватных call edges, 118 helper targets, 35 caller files, 115 file pairs; накопленное сокращение от исходных 1,754 — 1,508 (86.0%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2008, Package Build #2552, Release Pipeline #2608 и branch-selector #254 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3BuildSupplyFinancialPlan_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6s)

> Последнее подтверждённое source/test изменение: `76b872153d88fc67deb60c51c66b137a4eb5bc18` в `feature/apps-script-modular-architecture`.

- S6s завершён: публичный `di3BuildOptionalNonnegativeNumberValidation(maxValue)` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 251 межмодульный приватный call edge, 119 helper targets, 35 caller files, 115 file pairs; накопленное сокращение от исходных 1,754 — 1,503 (85.7%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2007, Package Build #2550, Release Pipeline #2606 и branch-selector #253 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3BuildOptionalPositiveIntegerValidation_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6r)

> Последнее подтверждённое source/test изменение: `0154d1aa2bf35070b8bc35c13ef7e5a241417fdf` в `feature/apps-script-modular-architecture`.

- S6r завершён: публичный `di3BuildFifoReplayPlan(ledgerRows, detailRows, lotRows, cutoff)` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 256 межмодульных приватных call edges, 120 helper targets, 35 caller files, 115 file pairs; накопленное сокращение от исходных 1,754 — 1,498 (85.4%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2006, Package Build #2548 и Release Pipeline #2604 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3BuildOptionalNonnegativeNumberValidation_`; его контракт не изменять до определения владельца и анализа всех вызывающих модулей.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6q)

> Последнее подтверждённое source/test изменение: `49f58458f816b62fa49c5466f43603266ea89ae9` в `feature/apps-script-modular-architecture`.

- S6q завершён: публичный `di3BuildEffectiveDateTime(dateValue, timeValue, label)` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 261 межмодульный приватный call edge, 121 helper targets, 35 caller files, 116 file pairs; накопленное сокращение от исходных 1,754 — 1,493 (85.1%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2005, Package Build #2546 и Release Pipeline #2602 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3BuildFifoReplayPlan_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6p)

> Последнее подтверждённое source/test изменение: `6c43c45405b54cb242820c533390a58ebb353069` в `feature/apps-script-modular-architecture`.

- S6p завершён: публичный `di3AssertSupplyCorrectionFifoProjectionCurrent(effectiveMap)` заменил 5 межмодульных приватных вызовов.
- Текущий AST: 266 межмодульных приватных call edges, 122 helper targets, 35 caller files, 119 file pairs; накопленное сокращение от исходных 1,754 — 1,488 (84.8%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2003, Package Build #2543 и Release Pipeline #2599 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3BuildEffectiveDateTime_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6o)

> Последнее подтверждённое source/test изменение: `ab7516a1daff72d4b5a328ca4f5851a3f4bc24a0` в `feature/apps-script-modular-architecture`.

- S6o завершён: публичный `di3SetOperationStatus(operationRowNumber, status, committedAt, errorText)` заменил 6 межмодульных приватных вызовов.
- Текущий AST: 271 межмодульный приватный call edge, 123 helper targets, 35 caller files, 119 file pairs; накопленное сокращение от исходных 1,754 — 1,483 (84.5%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2002, Package Build #2541 и Release Pipeline #2597 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3AssertSupplyCorrectionFifoProjectionCurrent_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6n)

> Последнее подтверждённое source/test изменение: `f6802b1c3661587ce31887720644e1ca23b36f33` в `feature/apps-script-modular-architecture`.

- S6n завершён: публичный `di3RegisterPreparedOperation(spec)` заменил 6 межмодульных приватных вызовов.
- Текущий AST: 277 межмодульных приватных call edges, 124 helper targets, 35 caller files, 120 file pairs; накопленное сокращение от исходных 1,754 — 1,477 (84.2%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2001, Package Build #2539 и Release Pipeline #2595 — PASS на одном source/test HEAD.
- Следующий кандидат — write-critical `di3SetOperationStatus_`; его контракт не изменять до завершения отдельного аудита.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6m)

> Последнее подтверждённое source/test изменение: `498cdd8351202bd2e5e9074334dc56898f5c94c9` в `feature/apps-script-modular-architecture`.

- S6m завершён: публичный `di3NormalizeDiameter(value, displayValue)` заменил 6 межмодульных приватных вызовов.
- Текущий AST: 283 межмодульных приватных call edges, 125 helper targets, 35 caller files, 125 file pairs; накопленное сокращение от исходных 1,754 — 1,471 (83.9%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #2000, Package Build #2537 и Release Pipeline #2593 — PASS на одном source/test HEAD.
- Следующий кандидат — write-critical `di3RegisterPreparedOperation_`; его контракт не изменять до завершения отдельного аудита.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6l)

> Последнее подтверждённое source/test изменение: `0b8c7c0b2444ea8f47e4dbd7d223caea68cfd148` в `feature/apps-script-modular-architecture`.

- S6l завершён: публичный `di3GetTargetGrossMargin()` заменил 6 межмодульных приватных вызовов.
- Текущий AST: 289 межмодульных приватных call edges, 126 helper targets, 35 caller files, 125 file pairs; накопленное сокращение от исходных 1,754 — 1,465 (83.5%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #1999, Package Build #2535 и Release Pipeline #2591 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3NormalizeDiameter_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6k)

> Последнее подтверждённое source/test изменение: `cfab626da64a0fe84f476690a84745583b94222b` в `feature/apps-script-modular-architecture`.

- S6k завершён: публичный `di3GetPendingStockOperations()` заменил 6 межмодульных приватных вызовов.
- Текущий AST: 295 межмодульных приватных call edges, 127 helper targets, 35 caller files, 127 file pairs; накопленное сокращение от исходных 1,754 — 1,459 (83.2%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #1998, Package Build #2533 и Release Pipeline #2589 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3GetTargetGrossMargin_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S6j)

> Последнее подтверждённое source/test изменение: `5e7b5c05891dda389e5bfcbc0febf36b86520d60` в `feature/apps-script-modular-architecture`.

- S6j завершён: публичный `di3FindSupplyByNumber(supplyNumber)` заменил 6 межмодульных приватных вызовов.
- Текущий AST: 301 межмодульный приватный call edge, 128 helper targets, 35 caller files, 131 file pairs; накопленное сокращение от исходных 1,754 — 1,453 (82.8%).
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, unresolved operation handlers, unresolved HTML RPC calls, top-level initializer cycles и production SCC.
- Quality Gates #1997, Package Build #2531 и Release Pipeline #2587 — PASS на одном source/test HEAD.
- Следующий кандидат на аудит — `di3GetPendingStockOperations_`; до аудита его контракт не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Исторический снимок проекта — 06.12.2026 (S5q)

> Последнее подтверждённое архитектурное изменение: `3ec4fbc4fdf706add5abf23ebfbc253ecb1ead08` в `feature/apps-script-modular-architecture`.

- S5q завершён: публичный `di3BuildManualOperationPayloadHash(payload)` заменил 9 приватных межмодульных вызовов в девяти caller-модулях.
- Текущий AST: 446 приватных межмодульных call edges, 147 helper targets, 37 caller files, 150 file pairs; накопленное сокращение от исходных 1,754 — 1,308 вызовов.
- 67 production-модулей; 0 duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles и production SCC.
- Quality Gates #1973, Package Build #2487 и Release Pipeline #2545 — PASS на одном HEAD.
- Следующий кандидат на аудит — `di3LoadProductsIndex_`; его контракт ещё не изменяется.
- Физическая раскладка модулей по целевым каталогам остаётся незавершённой; массовый перенос не начинался.
- Disposable Apps Script runtime acceptance остаётся открытой. Рабочая таблица, production Apps Script, `dev` и `main` не затрагивались.

---

# Актуальное состояние проекта — 05.12.2026

> Обновлено после объединения PR #21. Ниже зафиксировано текущее состояние модульной ветки и план завершения физической модульной структуры. Более ранние записи сохранены как исторические snapshots.

## Modularization completion — 2026-12-05

- Verified refs at this checkpoint: `dev` = `0baab5d0dfb85b03922daf5af970197bba50c5b3`; `feature/apps-script-modular-architecture` = `e0396ab32969bbbeb3403ff72b19894e29f3307b`; `main` = `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`. The `main` tree hash matches its pre-correction tree; the earlier accidental Roadmap addition was removed, but the correction commits remain in history.
- Initial compare at audit start: feature was **566 ahead / 38 behind** `dev`, with 195 changed paths. After the M1/M2 documentation and runner-tooling work, the latest compare is **684 ahead / 38 behind**, with 205 changed paths and the same merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`. PR #21 was merged into `dev` as `0baab5d0dfb85b03922daf5af970197bba50c5b3`; PR #22 remains integrated into the modular feature branch.
- Current feature tree: **67 production modules**, **19 QA modules**, **13 runtime probe .gs files**. 55 production modules remain in the root of `src/apps_script/`; 11 are under `github_updater/`; one is now under `core/dates/` (`00_DI3_DateCore.gs`). The other proposed layer/domain folders are not yet implemented.
- `tools/build/source-manifest.json` remains the authoritative ordered production inventory (`expectedModuleCount=67`, `orderStrategy=legacy-explicit`). Folder moves must update the manifest, bootstrap list, runners and packaging paths while preserving deterministic concatenation order.
- The current DateCore migration source checkpoint is `355d502a5f212a532acc9651c423d3db61e81dc9`. Fresh Quality Gates, Package Build and Release Pipeline all PASS on this exact commit. The AST artifact reports 67 production files, zero parse errors, duplicate globals, unresolved callbacks or production SCCs; DateCore private cross-module calls were reduced by 72 (1,754 → 1,682).
- **Status:** source decomposition advanced; physical folder migration incomplete; function-level responsibility mapping incomplete; disposable Apps Script runtime acceptance remains open.
- The earlier 18-module QA count is historical. The current 19-module inventory, including `42_DI3_TriggerLifecycleTests.gs`, is reconciled across the source index, QA README, test lifecycle guide, coverage audit and RC9 checklist.
- The target folder layout remains proposed in `APPS_SCRIPT_MODULE_MAP.md`. Do not bulk-move mixed-responsibility files or treat folder placement as proof of architectural separation.
- M1 inventory is documented for all 67 production modules, 19 QA modules and 13 runtime probes, with top-level public-function candidates and provisional target paths. The AST graph is acyclic; all 11 unresolved call names are classified as built-ins/local values; 90 menu/trigger callbacks, seven operation handlers and two HtmlService RPCs are mapped. M1 remains PARTIAL pending full dynamic-dispatch/member-call ownership, public facade vs entrypoint classification, cross-module private-helper matrix and function-to-test traceability. [M1 inventory](../02_architecture/M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md).
- The three non-recursive full-tree test runners now use a shared deterministic recursive loader; duplicate basenames and invalid roots fail closed. New loader tests pass 3/3 and Apps Script Quality Gates #47523132864 is green. Ten explicit-path runners still need path updates as files move.
- The M1 inventory now includes top-level public-function candidates, 88 menu handlers, two installable trigger callbacks, seven operation handlers and two HtmlService RPCs, all resolved to current owner modules. Sampled high-volume dependencies reveal cross-module calls to underscore-suffixed helpers in SchemaRegistry, RuntimeServices, SupplyDomain and the FIFO correction overlay; the complete API ownership matrix remains open.
- M2 boundary design is documented for six seams: SchemaRegistry/repositories, RuntimeServices/Apps Script adapters, SupplyDomain/lifecycle, IncrementalFifo/correction overlay, OperationExecutor/operation state, and presentation/entrypoints. The pre-DateCore baseline reported 1,754 cross-module private-helper call edges (204 helper targets, 47 caller modules, 303 file pairs). After S1a, the current AST reports 1,682 edges (202 targets, 47 caller modules, 286 file pairs). No production source move has started. [M2 boundary decisions](../02_architecture/M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md) · [B1/B2 caller matrix](../02_architecture/M2_B1_B2_CALLER_MATRIX_2026-12-05.md).
- The DateCore API slice is complete: `di3ToDate(value, fieldName)` and `di3ToMillis(value)` are used by all 17 production caller modules; all 72 private cross-module calls were replaced. The private helpers remain as the single implementation and test compatibility seam.
- DateCore has been moved to `src/apps_script/core/dates/00_DI3_DateCore.gs`; its manifest position remains #2 and the seven explicit-path runners have been updated. Raw bundle bytes change only in source-provenance markers; normalized bundle content is byte-identical. RuntimeServices now owns public `di3GetSpreadsheet()`, `di3MakeUuid()`, `di3GetSheetOrThrow()` and `di3WithLock()` facades; all 380 corresponding private cross-module calls were replaced and verified by AST.
- Next execution step: continue function-level ownership review for SchemaRegistry and RuntimeServices, classify the remaining dynamic/member calls, and select the next bounded API/move slice. Do not start bulk folder migration.

Plan and acceptance sequence: [Modularization completion and documentation reconciliation plan](../02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md).

> Эта запись дополняет общую сводку ниже и фиксирует последние результаты GitHub Updater / Backup и Supply Correction. Исторические статусы ниже не переопределяют новые runtime-данные.

## Modular source architecture — 2026-12-04 (historical snapshot)

- Current production source manifest contains **67 application modules**; 18 QA modules remain in `tests/apps_script/`, and 13 runtime probes remain under `runtime/probes/`.
- The updater dependency cycle remains broken: the shared GitHub API Client is a leaf consumed by Branch Selector and Deployment Manager.
- The latest CI-validated source/test HEAD is `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`. Quality Gates #47260235709, Package Build #47260235720 and Release Pipeline #47260235729 all PASS.
- Bounded extractions now separate FIFO replay core/hooks, trigger lifecycle, MoneyMathCore, SchemaDefinitions, DateTimeCore, RuntimeServices, product-save entrypoints, supply repository and form lifecycle/events, operation recovery coordination, FIFO rebuild UI, and order workspace projection hooks.
- Cross-layer dependencies were inverted: FIFO no longer calls OrderWorkflow; OrderWorkflow no longer calls OrderWorkspace; SupplyReceiving no longer calls OrderWorkspace; WarehouseViews no longer calls FifoHistoryWorkspace; SettingsRepository no longer calls OrderDomain for actor identity.
- The current AST audit checks 101 `.gs` files. It reports zero parse errors, zero unresolved callback references, zero top-level initializer SCCs and **zero production dependency SCCs**. Duplicate-global analyzer tests passed.
- The 67-module source/test commit `6dfbaf6` passed Core Foundation (17/17), Catalog and Supply Domain (22/22), Supply Receiving (22/22), Supply Full Edit (41/41), Historical Supply batch staging (11/11), FIFO replay (61/61), Order Domain (28/28), Trigger Lifecycle (3/3), Supply Workspace UX (17/17), Historical Supply (12/12), Supply Correction (137/137), Catalog and Order UX (22/22), System Safety (44/44), Warehouse Dashboard (12/12), Finance Schema (4/4), and all other configured suites.
- Integration preflight after the acyclic source milestone: feature HEAD `ccec4205cccb8dfe3104317e570bc05ac4dfba22`, dev HEAD `12016de2f07441b12ce06df4fc88e1512602e92e`, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`; feature is 535 commits ahead and 9 behind, with 193 changed paths.
- The 9 dev-only commits touch six paths: PR template, branch-provenance workflow, README, branch workflow guide, provenance register and history index. Three are add/add files; all six are changed on both branches and require explicit intent reconciliation.
- Provenance is a PR gate: dev's workflow checks required PR-body fields, while the feature's validator checks the PR body against the head-branch register and trusted PR base. The feature validator allowlists only `feature/github-updater-menu-folder`; the current feature branch has no provenance-register entry and its exact creation-time/base SHA are not recovered. Do not substitute the current merge base or invent a timestamp. No PR should be opened until the origin is recovered or the owner explicitly approves a documented legacy exception and validator change.
- No PR exists for `feature/apps-script-modular-architecture`; open PR #17 is a separate Draft for `feature/supply-correction-dev-port`. No merge, rebase or branch synchronization was performed.
- Disposable Apps Script runtime acceptance, D-09 live acceptance and operational safety gates remain open. No merge to `dev`/`main`, release or deployment was performed; the working spreadsheet and production Apps Script project were not modified.

## Supply Correction — module-boundary reconciliation (2026-12-03, latest documentation checkpoint)

- Live branch before this documentation-only commit: `6e4e46a3ace1035acddec8e0ab6dd334be1074fd` on `feature/apps-script-modular-architecture`.
- The authoritative module split is: application modules 48, 50, 52, 54, 56, 58, 59; test-only modules 49, 51, 53, 55, 57, 60; read-only runtime probe 61 at `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs`.
- Only the seven application modules are included in `source-manifest.json`. Test modules and probe 61 are excluded from the production manifest/bundle. Module 61 is not under `src/apps_script/`.
- The manifest `expectedModuleCount` is 51. Repository inventory at the audited HEAD matched the documented split.
- Documentation-only compare from code/test HEAD `3f366cfdf9aa116fe514689a80d76ea8672484c1` to audited HEAD `6e4e46a3ace1035acddec8e0ab6dd334be1074fd`: eight commits, with no changes in `src/`, `runtime/`, `tools/` or `.github/`.
- Exact code/test HEAD CI: Quality Gates #1337, Release Pipeline #1540 and installation bundle #1455 all PASS; Supply Correction 137/137, FIFO replay 57/57, System Safety 42/42. This is source/CI evidence, not live runtime acceptance.
- Runtime acceptance remains NOT RUN / OPEN. ORDER_RETURN, repeated-correction, C-06 same-PREPARED, SC-04 and N-02 restrictions remain unchanged; N-02 is deferred by user request.
- `main` and `dev` were not changed; no merge, release, publication or deployment was performed.
- Full evidence: [Supply Correction module-boundary documentation reconciliation](../06_history/audits/SUPPLY_CORRECTION_MODULE_BOUNDARY_RECONCILIATION_2026-12-03.md).

## Интеграция updater/menu branch — результат

- `feature/github-updater-menu-folder` объединена в `feature/apps-script-modular-architecture` через [PR #20](https://github.com/brusvv/dots_inventory-/pull/20).
- Merge commit: `39d2f7937504f1b99484bfbae84da96641bb808e`. Ветка-источник опережала целевую на 208 коммитов и не имела уникальных коммитов в целевой ветке; PR mergeable, конфликтов не было.
- `main` и `dev` не изменялись. Исходную feature-ветку пока не удалять.
- CI на merge commit `39d2f7937504f1b99484bfbae84da96641bb808e` прошёл всеми четырьмя workflow: Apps Script quality gates, Release pipeline, package build и GitHub branch selector checks. Документационные обновления после merge не меняли исходники.
- Проверка Apps Script Dry Run подтверждена оператором: проверенных копий 0, кандидатов 0, защищённых файлов 0; Drive не изменялся. Популированный тестовый набор и фактическая YES-очистка остаются отдельной runtime-приёмкой.
- Расширение `docs/07_user_guide/MENU_REFERENCE.md` до подробной инструкции со скриншотами и пошаговыми сценариями остаётся в backlog и не блокировало merge.



- Ветка `feature/github-updater-menu-folder` завершила запланированный объём по GitHub Updater menu/folder, резервному копированию и справочнику меню.
- Сравнение с `feature/apps-script-modular-architecture`: целевая ветка находится на merge-base; updater/menu branch опережает её на 206 коммитов и не отстаёт. Это позволяет рассматривать её как интеграционный кандидат, но перед merge требуется финальный review и CI на актуальном HEAD.
- План: проверить Actions на точном финальном HEAD → просмотреть diff → объединить только в `feature/apps-script-modular-architecture` → проверить CI на новом HEAD целевой ветки.
- `main` и `dev` не являются целями этого merge; Preview/Stable публикация и production update не входят в эту операцию.
- Расширение `docs/07_user_guide/MENU_REFERENCE.md` до подробной инструкции со скриншотами и пошаговыми сценариями отложено в backlog и не блокирует интеграцию.

## GitHub Updater и Backup — обновление 03.12.2026

- Рабочая ветка: `feature/github-updater-menu-folder`; `main` и `dev` не изменялись.
- На disposable Apps Script project выполнена подтверждённая установка commit `82dc251177a1f86c1034e5cc2178b847aeb24991`: `INSTALLED_AND_VERIFIED`, 82 файла, post-write read-back/fingerprint прошли; `projects.updateContent` занял около 7.5 s. Это не является приёмкой всего Dots Inventory runtime.
- Performance measurements собраны для update check, Preview, подтверждённого install, backup и retention. Крупные измеренные этапы: branch manifest/source fetch, Apps Script getContent/updateContent и Drive backup verification/retention. Микрооптимизации без сопоставимого baseline не выполнять.
- Для полных копий Google Sheets добавлена retention policy: сохранять 10 последних VERIFIED full copies именно текущей таблицы; неизвестные, повреждённые и относящиеся к другим таблицам файлы защищаются. Автоматическая очистка запускается после успешного создания новой копии.
- Добавлена отдельная ручная команда очистки: сначала Dry Run показывает кандидатов и защищённые файлы, затем отдельное YES отправляет только старые подтверждённые копии в корзину. Реальная Drive-приёмка этой команды ещё не выполнена.
- Резервные копии исходников Apps Script имеют отдельную retention policy; её нельзя путать с retention полных копий таблицы.
- До завершения тестов не запускать ручную очистку на пользовательской Drive-папке. Сначала обновить disposable Apps Script project и проверить Dry Run, NO, затем на специально подготовленных тестовых backup-файлах — YES.
- CI для последнего коммита с изменением тестов должен быть подтверждён отдельно; CI PASS не заменяет проверку Apps Script/Drive runtime.

## Следующие действия по updater/backup

1. Дождаться CI на последнем commit и исправить возможные регрессии.
2. Установить новую версию на disposable project; проверить наличие команды в меню «Система → Резервное копирование».
3. Проверить Dry Run и NO: Drive не должен измениться.
4. Создать тестовый набор старых VERIFIED-копий/sidecar и защищённых файлов; только после отдельного подтверждения проверить YES, keep_last=10 и отчёт.
5. Закрыть оставшиеся runtime evidence caveats: N11 independent fingerprints/cleanup, RT-05 triggers и non-marker Script Properties; RT-09…RT-12 остаются automated-harness PASS / live runtime OPEN.
6. Вернуться к общему RC9 runtime acceptance: чистая установка/повторный Dry Run, затем F/C и складско-финансовый end-to-end. Не смешивать updater acceptance с бизнес-приёмкой.


## GitHub Updater — актуальная точка 02.12.2026

- Проверяемая ветка: `feature/github-updater-menu-folder`; performance instrumentation source checkpoint: `d4bb92b535a9a16baa5a78dfe0a5f386c36c0274`. Изменения затрагивают только диагностические таймеры и regression tests; алгоритм установки и защитные проверки не ослаблялись. `main` и `dev` не менялись.
- Выполнен source audit текущего updater flow и CI; критического дефекта, требующего остановки ветки, не обнаружено. CI на исходном проверенном source/test HEAD прошёл; последующие изменения в этой ветке фиксировали runtime evidence и документацию.
- Live runtime acceptance выполняется на отдельном disposable Apps Script project, не на production RC8.
- RT-01: PASS с оговоркой — update check вернул `UP_TO_DATE`; независимые before/after fingerprint и sheet aggregates отдельно не представлены.
- RT-02: PASS — Drive source backup `VERIFIED`, 81 файл, повторное чтение и SHA-256 подтверждены.
- RT-03: PASS по подтверждённому оператором NO/cancel; в присланном журнале нет write-stage, но отдельного API write-call counter нет.
- RT-04: PASS WITH EVIDENCE CAVEAT — изменённый и новый `SERVER_JS` установлены, post-write read-back/fingerprint `VERIFIED`; оператор подтвердил выполнение новой probe-функции без ошибки, но не приложил её возвращаемый объект. Независимая сверка побочных состояний не представлена.
- RT-05: PASS — rollback завершился `ROLLED_BACK_AND_VERIFIED`, `write_performed:true`; 81 файл восстановлен и повторно сверен, текущий `appsscript.json` сохранён, RT-04 new-file probe удалена. Перед откатом создан и проверен protective backup (82 файла; SHA-256 записан в runtime smoke report). Оператор подтвердил, что данные таблицы и deployments не затронуты. Независимое сравнение triggers и прочих Script Properties остаётся открытым evidence item.
- RT-06: PASS — project fingerprint drift после Preview обнаружен; установщик остановлен до `projects.updateContent`.
- RT-07: PASS — продвижение branch HEAD после Preview обнаружено; устаревший Preview отклонён до записи.
- RT-08: PASS — контролируемый ScriptLock holder заблокировал второй installer; `LOCK_NOT_ACQUIRED`, `write_performed:false`, API write не выполнялся. Отдельный post-holder availability probe log не представлен; освобождение lock следует из `finally` в source и regression tests, но отдельное runtime подтверждение остаётся evidence caveat.
- RT-09: AUTOMATED HARNESS PASS, live runtime acceptance OPEN — сквозные тесты HTTP 500 и transport timeout проходят через реальный installer + API wrapper с подменённым UrlFetchApp; подтверждены `UPDATE_RESULT_UNCERTAIN`, `write_performed: UNKNOWN`, один запрос без retry, сохранение backup reference и освобождение ScriptLock. OAuth token failure до fetch классифицируется как `UPDATE_FAILED_BEFORE_WRITE` / `write_performed:false`. Все четыре GitHub Actions прошли на `3707ec8`. Живой неоднозначный `projects.updateContent` намеренно не вызывался.
- RT-10: AUTOMATED HARNESS PASS, live runtime acceptance OPEN — post-write read-back unavailable и fingerprint mismatch проверены сквозным installer harness. Подтверждены `write_performed:true`, backup reference, отсутствие retry/automatic rollback и metadata success write, освобождение ScriptLock и предупреждения UI. Все 4 Actions PASS на `67ed9a4`; 101 deployment-manager tests passed. Подробные логи: [runtime smoke test](../04_platform/github_updater/GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md).
- RT-11: AUTOMATED HARNESS PASS, live runtime acceptance OPEN — regression tests реального Preview builder подтверждают сохранение unmanaged `SERVER_JS`, `appsscript.json` и non-server files; сквозной installer harness проверяет передачу полного target set, post-write read-back/fingerprint, lock release и запись metadata только после успешной проверки. Важное ограничение: PREVIEW_READY в end-to-end harness — контролируемая фикстура; сборка target set покрыта отдельными preview-builder tests. Все 4 Actions PASS на `7ca89a1`; 102 deployment-manager tests passed. Логи: [runtime smoke test](../04_platform/github_updater/GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md).
- RT-12: AUTOMATED HARNESS PASS, live runtime acceptance OPEN — rollback повторно открывает выбранный backup после YES; при недоступности или изменении payload SHA-256 операция останавливается до `projects.updateContent`, ScriptLock освобождается. Оба fail-closed сценария подтверждены; 4 Actions PASS на `78df82e`, 103 deployment-manager tests passed. Логи: [runtime smoke test](../04_platform/github_updater/GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md).
- Подробные логи, timing breakdown и ограничения доказательств: [GitHub Updater runtime smoke test](../04_platform/github_updater/GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md).
- RT-01…RT-08 выполнены на disposable Apps Script project с оговорками по независимым доказательствам; RT-09…RT-12 закрыты на уровне automated harness, но live runtime acceptance остаётся OPEN. Исполнительный чек-лист синхронизирован с этим разделением статусов. Следующие шаги: закрыть доступные evidence caveats (особенно RT-05 triggers/Script Properties и N11 fingerprints/cleanup), затем провести отдельный Updater Performance Audit на disposable project. Live RT-09…RT-12 остаются OPEN; опасные неоднозначные write-failure сценарии не нужно имитировать ради замеров. До фиксации сопоставимого baseline не менять код ради микрооптимизаций и не ослаблять проверки целостности, backup, fingerprint/HEAD guards или post-write verification.
- Performance Audit: исправлен дефект `unattributed_ms`, добавлены отдельные тайминги fetchAll batches, Git blob/SHA-256, Apps Script getContent/updateContent, Preview fingerprint, backup re-verification и retention. Source checkpoint `d4bb92b535a9a16baa5a78dfe0a5f386c36c0274`; 105 deployment-manager tests, 15 Git tree preflight tests, Apps Script quality gates, Release Pipeline и package build — PASS (package/release workflows подтверждены на docs commit `88875a8`, source checkpoint не менялся). Live baseline ещё не снят; нужен запуск на disposable bound Apps Script project.
- До завершения P0 и применимых P1 runtime evidence статус остаётся **RUNTIME ACCEPTANCE OPEN**. CI PASS не закрывает runtime gate.

## Git branch model — проверка 30.11.2026

- `dev` — текущая интеграционная ветка; snapshot HEAD на момент аудита: `79bb35067e6bfd839cd2a9c6d84606908c837259`.
- `main` — Stable baseline; отстаёт от `dev` на 135 коммитов. Это не разрешение на массовый merge.
- `feature/github-preview-releases` — устаревший branch pointer, не постоянная Preview-ветка. Preview — канал публикации аннотированного тега.
- Интегрированный Preview-кандидат следует создавать как `release/<version>` от актуального `dev`; Stable tag допускается только на коммите, достижимом из `main`.
- Ветки `feature/order-product-lifecycle-compare-preview` и `feature/supply-correction-fifo-replay` содержат diverged supply-correction реализацию, отсутствующую в `dev`; не переносить целиком, провести отдельный file/behavior audit.
- `main` и `dev` на момент аудита не защищены branch protection. Рекомендации и точные SHA: [Branch topology audit](../06_history/audits/BRANCH_TOPOLOGY_AUDIT_2026-11-30.md).


## GitHub updater — итоговый source-аудит 29.11.2026

- Проверенный source/test snapshot: `d90f88c324b68e96844556868af61d2b9b5b3b37` (исторический аудит 29.11; не считать текущим HEAD `dev`).
- CI на этом exact commit: [Release pipeline checks](https://github.com/brusvv/dots_inventory-/actions/runs/46291346460) — PASS; [installation package](https://github.com/brusvv/dots_inventory-/actions/runs/46291346462) — PASS.
- Это source/Node CI и статический аудит. D-03–D-07 live Apps Script / Drive runtime acceptance остаётся OPEN; CI не закрывает runtime.
- Source audit охватил startup, branch selector/resolution, Git tree preflight, release manifest, update check, preview, confirmed install, backup/retention, rollback, menu wiring и lifecycle probe. Критических дефектов, требующих остановить ветку, не выявлено.

### Подтверждённое поведение

- Startup entry point read-only; проверяет привязку к Spreadsheet и наличие updater функций. Не является bootstrap/первой установкой.
- Branch selector проверяет безопасное имя, получает список веток с пагинацией, сохраняет выбранную ветку и commit; перед Preview/Install разрешает текущий HEAD заново.
- Branch source загружается по immutable commit SHA; Git tree проверяется на truncation, допустимые корневые .gs, обычные blob entries, уникальность имён, размеры и лимиты. Загруженные исходники сверяются с Git blob SHA-1 и SHA-256.
- Preview сохраняет фактический appsscript.json, non-SERVER_JS файлы и локальные unmanaged SERVER_JS; не планирует удалений и не вызывает projects.updateContent.
- Installer повторно сверяет полный fingerprint после Preview, после backup и непосредственно перед записью; для branch channel проверяет HEAD ещё раз.
- Backup перед install повторно открывается из Drive и сверяется по Script ID, payload/file hashes, метаданным, имени и папке.
- NO/cancel не вызывает updateContent. Installer и rollback используют общий ScriptLock; lock contention возвращает LOCK_NOT_ACQUIRED без записи.
- После записи выполняется read-back и полный fingerprint compare. Неопределённый результат API, недоступный read-back и несовпадение файлов получают отдельные статусы; автоматический retry/rollback не выполняется.
- Rollback повторно читает выбранный backup после YES, проверяет его неизменность, сохраняет текущий appsscript.json, создаёт защитный backup текущего состояния и проверяет итоговый набор файлов.
- Установщик не запускает deployment, setup, миграции схемы, FIFO rebuild или операции с данными таблицы.

### GitHub Branch Selector — уточнения аудита

- Выбор ветки — это сохранённый источник обновления, а не отдельный release channel: если он задан, updater использует ветку вместо Stable/Preview до явного сброса выбора.
- Список веток загружается с пагинацией; небезопасные имена отбрасываются, выбранное имя повторно валидируется.
- При выборе сохраняются branch name и commit SHA; при последующей проверке/Preview HEAD разрешается заново, исходники привязываются к immutable commit SHA, а перед записью HEAD проверяется ещё раз.
- Если ветка продвинулась после Preview или изменился сохранённый выбор, запись блокируется. Проверка/Preview обновляет сохранённый `DI3_GITHUB_SELECTED_COMMIT` на текущий HEAD; это изменение Script Properties, хотя содержимое Apps Script и таблицы остаётся read-only.
- Ветка должна содержать согласованный updater-набор и не более 200 допустимых корневых `.gs` файлов; проверяются Git tree, blob SHA-1, размер и SHA-256.
- Наблюдение: при выборе ветки из Preview сохраняются unmanaged локальные `SERVER_JS`, отсутствующие в manifest. Это безопасно для локальных дополнений, но устаревшие модули продукта могут пережить обновление. Нужен явный реестр управляемых файлов и отдельное подтверждение удаления; автоматическое удаление не вводить.

### Риски и улучшения, добавленные в backlog

1. **UPD-01 — Retention integrity gate (P1).** Перед перемещением старого INSTALL_SUCCESS backup в корзину повторно прочитать его содержимое и проверить envelope checksum, Script ID, payload SHA-256 и per-file hashes. При любой ошибке — оставить файл нетронутым, записать его в protected/errors и не удалять. Добавить тесты на подменённый payload, description и повреждённый backup.
2. **UPD-02 — Backup creation concurrency (P2).** Снизить число лишних INSTALL_PENDING / ROLLBACK_PROTECTION backup при параллельных подтверждениях. Не держать ScriptLock во время UI-диалога. Рассмотреть короткую сериализацию/дедупликацию создания backup и повторную проверку актуальности перед подтверждением; запись по-прежнему защищать общим lock и fingerprint guard.
3. **UPD-03 — Uncertain-write recovery runbook (P1).** Документировать read-only диагностику после UPDATE_RESULT_UNCERTAIN / POST_WRITE_VERIFICATION_UNAVAILABLE / POST_WRITE_VERIFICATION_FAILED и rollback-эквивалентов: сравнить фактический fingerprint с baseline и ожидаемым target; определить exact-target / exact-baseline / unknown-or-partial; запретить повторный install до классификации; восстановление из pre-operation backup выполнять только после отдельного YES.
4. **UPD-04 — Runtime acceptance evidence (P0 release gate).** На disposable Apps Script project пройти D-03/D-04/D-05/D-06: source inspection, Drive backup/read-back, Preview, NO, YES/install/read-back, ветка moved между Preview и YES, lock contention, rollback, отказ API и восстановление после неопределённого результата. Сохранить execution IDs, before/after fingerprints, backup IDs и timestamps; не использовать production RC8.
5. **UPD-05 — Runtime retention acceptance (P2).** Проверить реальное поведение retention на тестовой папке: keep_last, равные timestamps, повреждённые/неизвестные metadata, manual и rollback backup protection, ошибки Drive setTrashed. До проверки не менять retention policy и не выполнять ручную очистку.
6. **UPD-06 — Managed source-file lifecycle (P2).** Разделить управляемые продуктовые `SERVER_JS` и пользовательские unmanaged modules. Preview должен показывать устаревшие управляемые файлы, отсутствующие в новом manifest, отдельным списком; удаление — только после явного подтверждения. До появления надёжного реестра ничего автоматически не удалять.
7. **UPD-07 — Branch selection / Preview state (P2).** Разделить постоянный выбранный branch и временный commit конкретного Preview. Не перезаписывать `DI3_GITHUB_SELECTED_COMMIT` в read-only check/Preview; хранить resolved commit в объекте Preview, а перед Install сверять текущий выбор и HEAD. Сброс/смена ветки должны однозначно инвалидировать старый Preview.

### Текущие runtime свидетельства и границы

- N11-A installer lock contention: controlled holder overlap и структурированный LOCK_NOT_ACQUIRED / write_performed:false — подтверждены; независимая before/after fingerprint сверка и финальная очистка ещё не закрыты.
- N11-B rollback lock contention: controlled holder overlap и LOCK_NOT_ACQUIRED / write_performed:false — подтверждены; fingerprint сверка и финальная очистка ещё не закрыты.
- N11-C post-holder lock availability — PASS. Это не заменяет проверку собственных finally путей installer/rollback в runtime; они пока подтверждены regression tests.
- Итог N11: PARTIAL / NOT CLOSED. Не удалять временный helper до завершения fingerprint/cleanup evidence.
- PR #7 и PR #10 закрыты без merge; их исторический draft-флаг не означает, что PR всё ещё открыт. Runtime acceptance остаётся незакрытым P0 gate. Не выполнять merge, tag/release, Preview/Stable publication или production update без отдельного разрешения.

## GitHub / Release Pipeline

- Integration branch: `dev`; Stable branch: `main`. Preview публикуется отдельным annotated prerelease tag с declared source branch.
- `feature/github-preview-releases` — устаревший branch pointer, отстающий от `dev`; не использовать его как актуальный источник разработки или как постоянную Preview-ветку.
- Последний проверенный source/test commit: `05d0fafe634f7bb7086faa2c46df0082468bf085`.
- На source/test commit `05d0fafe` все три проверки прошли:
  - [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086131557) — PASS; GitHub Deployment Manager **57/57**.
  - [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46086131571) — PASS; snapshot auditor **8/8**.
  - [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086131632) — PASS.
- Последний source/test diff включает повторную проверку выбранного rollback backup после YES и fail-closed тест при исчезновении backup до записи.
- R0 probe теперь включает manifest/scopes, полный fingerprint, trigger/deployment inventory, Script Properties key names only, и проверку backup metadata/folder membership. OAuth API redirects отключены; probe tests 8/8.
- Документационный HEAD `e75ecf81` прошёл все три workflow: [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086182306), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46086182316), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086182302) — PASS. Следующий roadmap-only commit `bf25734` также прошёл [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086216437) и [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086216446). Последний проверенный HEAD `4aae90b` прошёл все три workflow: [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086254111), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46086254057), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086254100) — PASS; snapshot auditor 8/8.
- D-03–D-06: source review/regression coverage выполнены; live Apps Script / Drive runtime acceptance не выполнена и остаётся отдельным этапом.
- PR #7 остаётся Draft; merge, tags, Preview/Stable publication и production update не выполнялись.

## Приоритеты и ограничения

1. Завершать безопасный source-side аудит и поддерживать CI/docs в согласованном состоянии.
2. Получить read-only R0 evidence: точные расхождения source snapshot, manifest/scopes, deployments, trigger handlers, Script Properties key names/presence, project fingerprint и backup metadata. Секретные значения Script Properties не извлекать. Вставка/удаление временного probe-файла — отдельная запись исходников и требует отдельного подтверждения.
3. Затем — согласованная runtime-приёмка D-03–D-07 и функциональных направлений только на disposable project/workbook.
4. Supply Workspace, Dashboard, FIFO/returns и Finance остаются source-ready/partially accepted в соответствии с исполняемым чек-листом; runtime evidence не подменять CI.

**N-02 runtime fault-injection явно отложен владельцем. Не запускать, не добавлять в текущую очередь исполнения и не трактовать как текущий блокер до отдельного возобновления.**


## Modularization execution update — DateCore S1a (2026-12-05)

- Verified feature HEAD: `317e6fe6dd30508a62b29fe48e895c5bfbbe009d`.
- DateCore public facades `di3ToDate(value, fieldName)` and `di3ToMillis(value)` are implemented and covered by tests. Their strict/tolerant behavior preserves the legacy contract; private implementations remain in DateCore for compatibility with intentional test monkey-patches.
- All 72 cross-module calls to these private helpers have been replaced across 17 production modules.
- Fresh AST: cross-module private call edges reduced from 1,754 to 1,682; helper targets 204 to 202; file pairs 303 to 286. Duplicate globals, parse errors, unresolved callback references and production SCCs are all zero.
- Apps Script Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD. This is source/CI evidence, not Apps Script runtime acceptance.
- **S1a is complete.** No production file was moved; the manifest and concatenation order remain unchanged.
- Next: S1b is a single-file physical move of DateCore to `src/apps_script/core/dates/`, with a same-change manifest path update, seven explicit-path runner updates, full CI, and byte-identical production bundle verification. No other moves or behavior changes are included.


## RuntimeServices API checkpoint — 2026-12-05

- `di3MakeUuid()`: 36 private cross-module calls replaced.
- `di3GetSpreadsheet()`: 148 private cross-module calls replaced; public facade moved to RuntimeServices.
- AST private-call debt: 1,498 edges / 200 targets / 44 caller modules / 275 file pairs. Zero duplicate globals, parse errors, unresolved callbacks or production SCCs.
- Quality Gates and Package Build pass on runner-fixed HEAD `c3b6ee84d4ef31fe17c6731f2e8db62a0a08d801`; Release Pipeline passed immediately before the runner-only correction.
- Next candidate is `di3GetSheetOrThrow(sheetName)` (86 calls); lock handling remains separate due to reentrancy/flush/release semantics.


## S2c AST update — public sheet accessor (2026-12-05)

**Verified source/test HEAD:** `da570798e819693beae741bc0fe5088107c28e9f`. All three workflows PASS on this exact HEAD.

The public `di3GetSheetOrThrow(sheetName)` facade now belongs to RuntimeServices and delegates to the original `di3GetSheetOrThrow_` implementation. All 86 cross-module calls across 18 production callers were migrated. The missing-sheet error contract is unchanged; Core Foundation tests cover delegation, and existing StockCore/Catalog/Order/Supply Correction test monkey-patches remain on the private helper.

Fresh AST totals: **1,412** cross-module private call edges, **199** helper targets, **44** caller modules and **273** file pairs. There are zero cross-module private calls to `di3ToDate_`, `di3ToMillis_`, `di3MakeUuid_`, `di3GetSpreadsheet_` and `di3GetSheetOrThrow_`. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 146 | 7 | 28 |

RuntimeServices' remaining private calls: `di3WithLock_` (38), `di3CompactSheet_` (28), `di3EnsureSheetCapacity_` (21), `di3SetFrozenRowsSafely_` (20), `di3PrepareNewSheet_` (16), `di3GetActorEmail_` (12), `di3DocumentProperties_` (11).

**Next bounded candidate:** `di3WithLock_(callback)` (38 calls). Treat as a separate higher-risk contract: preserve synchronous nesting/re-entrancy, ScriptLock acquisition, flush-before-release, error precedence and release behavior. Do not combine with sheet-layout helpers.


## S2d AST update — public lock facade (2026-12-05)

**Verified source/test HEAD:** `dbff58706b730ae753b07c5262fe5bffabac3d44`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

The public `di3WithLock(callback)` facade now delegates to the original `di3WithLock_` implementation. All 38 cross-module calls across 21 production callers were migrated. The public wrapper preserves the existing synchronous callback contract. Existing System Safety tests now exercise the public API for nesting, lock contention, flush-before-release, error propagation and lock-depth reset; private-helper monkey-patches remain available in the focused domain tests. The three runtime probes that referenced the private helper were also migrated to the public API.

Fresh AST totals: **1,374** cross-module private call edges, **198** helper targets, **44** caller modules and **262** file pairs. There are zero cross-module private calls to `di3ToDate_`, `di3ToMillis_`, `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_` and `di3WithLock_`. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 108 | 6 | 17 |

RuntimeServices now has only six cross-module private helper targets: `di3CompactSheet_` (28), `di3EnsureSheetCapacity_` (21), `di3SetFrozenRowsSafely_` (20), `di3PrepareNewSheet_` (16), `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11).

**Next bounded candidate:** the four sheet-layout helpers form a coherent group of 85 calls across 12 caller modules. Review their call semantics and static tests before exposing public facades. Keep actor identity and DocumentProperties as separate contracts; do not combine them with sheet-grid operations.


## S2e AST update — sheet-layout services (2026-12-05)

**Verified source/test HEAD:** `36292d674addfd858ba9c0e8f6dedcf1023c477d`. Quality Gates, Package Build and Release Pipeline all PASS.

The four sheet-layout helpers now expose public RuntimeServices facades. All 85 cross-module calls across 12 production callers were migrated; private implementations and their internal calls remain intact. Core Foundation tests cover delegation. Grid Safety runtime probes remain attached to the private implementation so they continue testing the underlying sheet-grid behavior.

Fresh AST: **1,289** private cross-module calls / **194** targets / **44** caller modules / **257** file pairs. Cumulative reduction from the original baseline is **465** calls (1,754 → 1,289). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

RuntimeServices now has 23 remaining cross-module private calls across 12 callers: `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11). SchemaRegistry remains at 403 calls / 22 helpers / 34 callers. Next, evaluate actor identity and DocumentProperties as separate contracts. This checkpoint is source/CI evidence only; no deployment or working spreadsheet changes were made.



## S2f AST update — actor identity service (2026-12-05)

**Verified source/test HEAD:** `df0669bc53515699c0593299f61776389a73e21e`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetActorEmail()` facade now owns cross-module actor-email access. All 12 cross-module calls across nine production callers were migrated. The active-user-only identity behavior and empty-string fallback are unchanged. Existing test monkey-patches of `di3GetActorEmail_` remain effective through the facade; static call-site expectations now check the public API.

Fresh AST: **1,277** private cross-module calls / **193** targets / **44** caller modules / **248** file pairs. Cumulative reduction from baseline: **477** calls (1,754 → 1,277). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

RuntimeServices now has 11 remaining cross-module private calls to `di3DocumentProperties_` only. Next, review that adapter's availability/error contract independently. This remains source/CI work only; no deployment or working spreadsheet changes were made.



## S2g AST update — RuntimeServices boundary closure (2026-12-05)

**Verified source/test HEAD:** `c43acc46397cc1f7c009a79cf448d33b01041f32`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3DocumentProperties()` facade is now used by all 11 cross-module callers across SchemaRegistry, ProductCatalog and OrderWorkspace. The existing private implementation retains the availability guard and error contract; Core Foundation tests cover delegation.

Fresh AST: **1,266** private cross-module calls / **192** targets / **44** caller modules / **245** file pairs. Cumulative reduction from baseline: **488** calls (1,754 → 1,266). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

**RuntimeServices now has zero cross-module private calls** (0 helpers / 0 callers). B2 boundary closure is complete at source/CI level. The next major hotspot is SchemaRegistry: 403 calls / 22 helpers / 34 callers. No deployment or working spreadsheet changes were made.



## S3a AST update — SchemaRegistry table-read service (2026-12-05)

**Verified source/test HEAD:** `2fe4e6d694ea5069278316b02ae562a25702d5e3`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3ReadTableValues(sheetName)` facade now serves cross-module table reads. All 87 calls across 21 production callers were migrated; same-module implementation calls and private test seams remain intact. Three runtime probes were also migrated.

Fresh AST: **1,179** private cross-module calls / **191** targets / **44** caller modules / **244** file pairs. Cumulative reduction from baseline: **575** calls (1,754 → 1,179). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 316 calls / 21 helpers / 33 callers. RuntimeServices remains at zero cross-module private calls. Next candidate: multi-key row reads (`di3ReadRowsByColumnValues_`, 70 calls), with its matching and row-number semantics reviewed separately from writes.



## S3b AST update — multi-key SchemaRegistry reads (2026-12-05)

**Verified source/test HEAD:** `2fdb6af4fe768a9e0a0d28a9226b627fea182424`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3ReadRowsByColumnValues(sheetName, columnIndexZeroBased, values)` facade now serves multi-key table reads. All 70 cross-module calls across 14 production callers were migrated. The private implementation's validation, empty-input behavior, duplicate-key normalization, single-key delegation, contiguous-range reads and physical row-number results remain unchanged. Test monkey-patches remain intact; C08 now checks the public API.

Fresh AST: **1,109** private cross-module calls / **190** targets / **44** caller modules / **243** file pairs. Cumulative reduction from baseline: **645** calls (1,754 → 1,109). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 246 calls / 20 helpers / 32 callers. RuntimeServices remains at zero. Next candidate: single-key row lookup (`di3ReadRowsByColumnValue_`, 41 calls), with its exact-match and row-number contract reviewed separately from writes.



## S3c AST update — single-key SchemaRegistry reads (2026-12-05)

**Verified source/test HEAD:** `96ff626689a7d2e5613299a9067a98b19f43bbe7`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3ReadRowsByColumnValue(sheetName, columnIndexZeroBased, value)` facade now serves single-key reads. All 41 calls across 10 production callers were migrated. The private implementation retains validation, exact string matching, TextFinder/fallback behavior, row-number metadata and contiguous range reads. Same-module multi-key delegation and test monkey-patches remain intact; C08, C04 and Supply Cancel probes now use the public API.

Fresh AST: **1,068** private cross-module calls / **189** targets / **44** caller modules / **243** file pairs. Cumulative reduction from baseline: **686** calls (1,754 → 1,068). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 205 calls / 19 helpers / 32 callers. RuntimeServices remains at zero. Next candidates are append rows (49), app metadata reads (24) and schema ensure (20), each to be handled as a separate contract.



## S3d AST update — SchemaRegistry append-rows service (2026-12-05)

**Verified source/test HEAD:** `0b9d1acd743088b0ae9c775ad5988271fcbe1fb6`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3AppendTableRows(sheetName, rows)` facade now serves cross-module table appends. All 49 calls across 16 production callers were migrated. The private implementation retains empty-input behavior, schema-width validation, capacity preparation, Products public-code text formatting, batched writes and return count. Test monkey-patches and fault-injection probes remain intact; static source assertions were updated to the public API.

Fresh AST: **1,019** private cross-module calls / **188** targets / **44** caller modules / **241** file pairs. Cumulative reduction from baseline: **735** calls (1,754 → 1,019). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 156 calls / 18 helpers / 30 callers. RuntimeServices remains at zero. Next candidates: app metadata read (24 calls) and core schema ensure (20 calls), treated as separate contracts.



## S3e AST update — SchemaRegistry AppMeta APIs (2026-12-05)

**Verified source/test HEAD:** `05a961e40d6026f8f334295b6655a3ffea0f2c62`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetAppMetaValue(key)` and `di3SetAppMetaValue(key, value)` facades now serve cross-module AppMeta access. All 39 calls across eight production callers were migrated. Missing-key `null`, update-or-append behavior, timestamp updates and row-number return semantics remain unchanged. Same-module private calls and test monkey-patches remain intact.

Fresh AST: **980** private cross-module calls / **186** targets / **44** caller modules / **239** file pairs. Cumulative reduction from baseline: **774** calls (1,754 → 980). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 117 calls / 16 helpers / 28 callers. RuntimeServices remains at zero. Next candidate: core foundation schema ensure (20 calls / 13 callers), with its validation and repair contract reviewed before migration.



## S3f AST update — core-schema ensure API (2026-12-05)

**Verified source/test HEAD:** `98749feb72dcbe7f9d0a702bbe23d448c3ec64a0`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3EnsureCoreFoundationSchemas(allowPlannedSchemaMigrations)` facade now serves cross-module core-schema initialization. All 20 calls across 13 production callers were migrated. The explicit migration authorization is passed through unchanged: only `true` enables the planned setup/migration path; omitted/false retains ordinary non-migrating initialization. Schema validation, blank-sheet initialization, additive repair, formatting and compaction remain in the private implementation.

Fresh AST: **960** private cross-module calls / **185** targets / **44** caller modules / **233** file pairs. Cumulative reduction from baseline: **794** calls (1,754 → 960). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 97 calls / 15 helpers / 22 callers. RuntimeServices remains at zero. Remaining SchemaRegistry candidates are low fan-out: first-column lookup (15), contiguous updates (13) and preflight body detection (13).



## S3g AST update — first-column SchemaRegistry lookup (2026-12-05)

**Verified source/test HEAD:** `807d02ef390b65e45e9d0e44356d159fde6c0373`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3FindRowByFirstColumn(sheetName, key)` facade now serves cross-module first-column lookups. All 15 calls across six production callers were migrated. The private implementation retains the existing single-key reader delegation and row-number result. Test monkey-patches remain intact; C04 and SC-01 now use/expect the public API. Corrected the stale comment that mislabeled this helper as UUID generation.

Fresh AST: **945** private cross-module calls / **184** targets / **44** caller modules / **231** file pairs. Cumulative reduction from baseline: **809** calls (1,754 → 945). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 82 calls / 14 helpers / 20 callers. RuntimeServices remains at zero. Remaining highest-fan-out helpers are contiguous row updates and preflight body detection (13 each).



## S3h AST update — contiguous SchemaRegistry row updates (2026-12-05)

**Verified source/test HEAD:** `8131f50390085062d36003e8c8b215455f6a3186`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3ApplyContiguousRowUpdates(sheetName, updates)` facade now serves cross-module row mutations. All 13 calls across eight production callers were migrated. The private implementation retains schema-width validation, sorting, contiguous grouping, per-group batch writes, Products code text formatting and return-count behavior. Core Foundation and static UX tests now cover the public API.

Fresh AST: **932** private cross-module calls / **183** targets / **44** caller modules / **228** file pairs. Cumulative reduction from baseline: **822** calls (1,754 → 932). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 69 calls / 13 helpers / 17 callers. RuntimeServices remains at zero. Next candidates are preflight body detection (13), header normalization (10), token helpers (9) and single-column reads (8 each).



## S3i AST update — preflight body-detection API (2026-12-05)

**Verified source/test HEAD:** `807037349f2cc7f8a70537821bd4da6e93d58257`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3PreflightHasBodyValues(sheet, startColumn, width)` facade now serves cross-module preflight checks. All 13 calls across six production callers were migrated. The private implementation retains width clamping, no-body/zero-width false behavior and raw-value detection for non-empty/non-null cells. Core Foundation tests cover delegation.

Fresh AST: **919** private cross-module calls / **182** targets / **44** caller modules / **228** file pairs. Cumulative reduction from baseline: **835** calls (1,754 → 919). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 56 calls / 12 helpers / 17 callers. RuntimeServices remains at zero. Next candidates are header normalization (10), form-request token helpers (9) and single-row reads (8 each).



## S3j AST update — header normalization API (2026-12-05)

**Verified source/test HEAD:** `c2ece104662aca92a60391b339425999074827ab`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3NormalizeHeader(value)` facade now serves cross-module header normalization. All 10 calls across three production callers were migrated. Nullish-to-empty conversion, trimming and internal whitespace collapse remain unchanged. Core Foundation tests cover delegation.

Fresh AST: **909** private cross-module calls / **181** targets / **44** caller modules / **226** file pairs. Cumulative reduction from baseline: **845** calls (1,754 → 909). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 46 calls / 11 helpers / 15 callers. RuntimeServices remains at zero. Next candidates: form-request token lifecycle helpers and single-row repository reads.



## S3k AST update — form-request token lifecycle APIs (2026-12-05)

**Verified source/test HEAD:** `114710a67ea707060d81e0088c729acab6a1e092`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetFormRequestToken`, `di3RotateFormRequestToken` and `di3AdoptLegacyFormRequestToken` facades now serve the two form-workspace callers. All 15 cross-module calls were migrated. Uppercase key normalization, DocumentProperties storage, UUID generation, existing-token reuse, explicit rotation, legacy-cell adoption/clearing and return behavior remain unchanged. Core Foundation tests cover delegation.

Fresh AST: **894** private cross-module calls / **178** targets / **44** caller modules / **226** file pairs. Cumulative reduction from baseline: **860** calls (1,754 → 894). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry is now at 31 calls / 8 helpers / 15 callers. RuntimeServices remains at zero. Next candidates: money conversion (41 calls) and configured timezone access (31 calls), with the latter aligned to centralized regional-time configuration.



## S3l — AppConfig timezone boundary closure (2026-12-06)

The public `di3GetConfiguredTimeZone()` and `di3GetScriptTimeZone()` accessors now own all cross-module timezone reads. Thirty-one configured-timezone calls across 16 callers and two script-timezone calls across two callers were migrated. Strict IANA validation, actionable configuration errors, best-effort Session lookup and the empty-string fallback remain unchanged. Core Foundation tests cover both facades. AppConfig now has zero cross-module private calls.

## S4a — MoneyMathCore minor-unit conversion (2026-12-06)

**Verified source/test HEAD:** `742defb12dd9b1cedbfd4836a94dbc62acf95501`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3MoneyFromMinorUnits(minorUnits)` facade now serves cross-module conversion from integer minor units to decimal amounts. All 41 calls across eight production callers were migrated. Safe-integer validation, error text and the configured minor-unit scale remain unchanged. The same-module `di3MoneyRound_` call remains private; Core Foundation tests cover delegation.

Fresh AST: **820** private cross-module calls / **175** targets / **40** caller modules / **210** file pairs. Cumulative reduction from baseline: **934** calls (1,754 → 820). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

Owner totals: SchemaRegistry 31 calls / 8 helpers / 15 callers; RuntimeServices 0; AppConfig 0; MoneyMathCore 52 remaining calls. Next candidate: `di3MoneyToMinorUnits_` (27 calls), with its rounding and validation behavior reviewed separately.



## S4b — MoneyMathCore decimal-to-minor-unit conversion (2026-12-06)

**Verified source/test HEAD:** `64c36065e8653cca598d81553f1ee53a75750836`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3MoneyToMinorUnits(value, fieldName, allowNegative)` facade now serves cross-module decimal-to-minor-unit conversion. All 27 calls across ten production callers were migrated. Number coercion, field-specific validation, negative-value policy, half-up rounding, sign-aware negative rounding, precision normalization and safe-integer overflow checks remain unchanged. Core Foundation tests cover argument/result delegation; same-module money rounding and direct private-helper behavior tests remain intact.

Fresh AST: **793** private cross-module calls / **174** targets / **40** caller modules / **207** file pairs. Cumulative reduction from baseline: **961** calls (1,754 → 793). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

Owner totals: SchemaRegistry 31 calls / 8 helpers / 15 callers; RuntimeServices 0; AppConfig 0; MoneyMathCore 25 calls / 6 helpers. Next: review the remaining MoneyMathCore cost and rounding helpers individually before exposing additional API.



## S4c — MoneyMathCore boundary closure (2026-12-06)

**Verified source/test HEAD:** `722fc7e80bcc19820ce531600a78016fdab6154b`. Quality Gates, Package Build and Release Pipeline all PASS.

The remaining MoneyMathCore helpers now have public facades for allocation cost, cumulative FIFO lot-cost allocation, decimal rounding, remaining lot cost and proportional rounding. All 25 cross-module calls were migrated. Private implementations and same-module composition remain intact; Core Foundation tests cover delegation and existing direct private-helper behavior tests remain available.

Fresh AST: **768** private cross-module calls / **168** targets / **39** caller modules / **196** file pairs. Cumulative reduction from baseline: **986** calls (1,754 → 768). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

MoneyMathCore, RuntimeServices and AppConfig now each have zero cross-module private calls. SchemaRegistry has 31 calls / 8 helpers / 15 callers. Next bounded candidate: SupplyRepository's `di3GetSupplyById_` (35 calls across seven callers).



## S5a — SupplyRepository boundary closure (2026-12-06)

**Verified source/test HEAD:** `bea2c738e40c3c15ac185bfbaaa38a1ad9f5664a`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetSupplyById(supplyId)` facade now serves cross-module supply-record lookup. All 35 calls across seven production callers were migrated. Missing IDs still return `null`; records retain schema-header mapping and physical `row_number` metadata. Core Foundation tests cover delegation, Supply Full Edit retains private-helper test seams, and two runtime probes now use the public API.

Fresh AST: **733** private cross-module calls / **167** targets / **39** caller modules / **189** file pairs. Cumulative reduction from baseline: **1,021** calls (1,754 → 733). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig have zero cross-module private calls. SchemaRegistry has 31 calls / 8 helpers / 15 callers. Next: review the paired SupplyDomain status-label and status-normalization contracts.



## S5b — SupplyDomain status APIs (2026-12-06)

**Verified source/test HEAD:** `a20ae4a3e650da964ff818144f733254bd084d5e`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetSupplyStatusLabel(status)` and `di3NormalizeSupplyStatus(status)` facades now serve cross-module supply-status handling. All 49 calls across six production callers were migrated. Display labels remain separate from stable stored status values; internal normalization-to-label composition remains private. Core Foundation tests cover delegation, while existing direct behavior tests and private-helper test seams remain intact.

Fresh AST: **684** private cross-module calls / **165** targets / **39** caller modules / **188** file pairs. Cumulative reduction from baseline: **1,070** calls (1,754 → 684). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SupplyDomain has 91 calls / 21 helpers / 7 callers. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. SchemaRegistry has 31. Next: review the narrow `di3ToCents_` adapter (22 calls across two callers).



## S5c — SupplyDomain currency adapter (2026-12-06)

**Verified source/test HEAD:** `75bf3ba279fde057bd83f900c0e63b1b2c18f27b`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3ToCents(value, fieldName)` facade now serves cross-module SupplyDomain currency conversion. All 22 calls across two callers were migrated. The private adapter retains its default `Сумма` label and non-negative-only policy and continues to delegate arithmetic to MoneyMathCore. Core Foundation tests cover forwarding.

Fresh AST: **662** private cross-module calls / **164** targets / **39** caller modules / **188** file pairs. Cumulative reduction from baseline: **1,092** calls (1,754 → 662). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SupplyDomain has 69 calls / 20 helpers / 7 callers. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero; SchemaRegistry has 31. Next candidates: FIFO fingerprinting (30) and text normalization (27).



## S5d/S5e — FIFO fingerprint and ProductIdentity APIs (2026-12-06)

The public `di3BuildFifoFingerprint(value)` facade now serves 30 cross-module calls across four callers. The dependency-availability guard and canonical payload-hash delegation remain unchanged; focused private-helper test seams remain intact.

The public `di3NormalizeText(value)` facade now serves 27 calls across ten callers. Nullish handling, String coercion, optional NFKC normalization, trimming and whitespace collapse are preserved. Same-module ProductIdentity composition and private-helper monkey-patches remain intact.

**Verified source/test HEAD:** `6af4a5a6bef21e34f786f8f17ce85f39bbccb3ed`. Quality Gates, Package Build and Release Pipeline all PASS.

Fresh AST: **605** private cross-module calls / **162** targets / **38** caller modules / **179** file pairs. Cumulative reduction from baseline: **1,149** calls (1,754 → 605). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

SchemaRegistry has 31 calls, SupplyDomain 69, ProductIdentity 12 and FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. Next candidates: product public-code mapping (16) and period-open assertion (15).



## S5f — StockCore product-code map API (2026-12-06)

**Verified source/test HEAD:** `1200d1010af5dbcf318e75eeeb04da78b8d6da59`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetProductPublicCodeMap()` facade now serves cross-module ProductPublicCodes lookups. All 16 calls across eight callers were migrated. The private implementation retains empty-map behavior when the sheet is absent and the registered-table product_id-to-display_code mapping. Core Foundation tests cover delegation; private-helper test seams remain intact; the Supply Catalog probe now checks the public API.

Fresh AST: **589** private cross-module calls / **161** targets / **38** caller modules / **179** file pairs. Cumulative reduction from baseline: **1,165** calls (1,754 → 589). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

StockCore has 76 calls / 14 helpers / 15 callers. SchemaRegistry has 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. Next: period-open guard (15 calls across five callers).



## S5g — PeriodGuard boundary closure (2026-12-06)

**Verified source/test HEAD:** `c45fd4056978889a97f6fdd5e5837da54e21652c`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3AssertPeriodOpen(effectiveAt, operationLabel)` facade now serves all 15 cross-module calls across five callers. Strict date conversion, no-locked-period allow behavior, rejection at/before the latest locked-period end, operation-specific error text and period metadata remain unchanged. Core Foundation tests cover delegation; the Supply Correction execution test retains its private-helper seam.

Fresh AST: **574** private cross-module calls / **160** targets / **38** caller modules / **174** file pairs. Cumulative reduction from baseline: **1,180** calls (1,754 → 574). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

PeriodGuard, SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig have zero cross-module private calls. StockCore has 76, SupplyDomain 69, SchemaRegistry 31, ProductIdentity 12 and FifoReplayCore 8. Next: product option-label formatting (14 calls / nine callers).



## S5h — StockCore product option-label API (2026-12-06)

**Verified source/test HEAD:** `d66b298beb864cc213430d92f4896518cb650443`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetProductOptionLabelWithMap(product, codeMap)` facade now serves 14 cross-module calls across nine callers. It preserves short-code fallback and the combined `code | product label` string; same-module code/label helper composition and private-helper test seams remain intact. Core Foundation tests cover delegation.

Fresh AST: **560** private cross-module calls / **159** targets / **38** caller modules / **174** file pairs. Cumulative reduction from baseline: **1,194** calls (1,754 → 560). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

StockCore has 62 calls / 13 helpers / 15 callers. SchemaRegistry has 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices, AppConfig and PeriodGuard remain at zero. Next: product listing API (13 calls), preserving active/inactive and sort semantics.



## S5i — StockCore all-products listing API (2026-12-06)

**Verified source/test HEAD:** `6165fc1a236668d6a65f7dbb2a438490c8aa1a64`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3ListAllProductsForWarehouse()` facade now serves 13 cross-module calls across six callers. It preserves inclusion of inactive products and Russian-locale sorting by canonical product label. The separate same-module active-products filter remains unchanged. Core Foundation tests cover delegation; private-helper test seams remain intact; the Supply Catalog runtime probe now uses the public API.

Fresh AST: **547** private cross-module calls / **158** targets / **38** caller modules / **172** file pairs. Cumulative reduction from baseline: **1,207** calls (1,754 → 547). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

StockCore has 49 calls / 12 helpers / 13 callers. SchemaRegistry has 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices, AppConfig and PeriodGuard remain at zero. Next: product-label formatting (10 calls / seven callers).



## S5j — StockCore product-label APIs (2026-12-06)

**Verified source/test HEAD:** `514020a564c1ae6e8e72cba13a050cd21d981f7d`. Quality Gates, Package Build and Release Pipeline all PASS.

The public `di3GetProductLabel(product)` and `di3GetProductOptionLabel(product)` facades now serve all 11 cross-module calls to the private formatters. Ten label calls across seven callers and one option-label call were migrated. Private implementations and same-module composition remain unchanged; Core Foundation tests cover both delegations, and private-helper test seams remain intact.

Fresh AST: **536** private cross-module calls / **156** targets / **38** caller modules / **170** file pairs. Cumulative reduction from baseline: **1,218** calls (1,754 → 536). Zero duplicate globals, parse errors, unresolved callbacks or production SCCs; production module count remains 67.

StockCore has 38 calls / 10 helpers / 11 callers. SchemaRegistry has 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices, AppConfig and PeriodGuard remain at zero. Next: review StockCore schema ensure (9) and pending-operation guard (8).



## S5k–S5m — StockCore, OperationState and Supply Correction API checkpoints (2026-12-06)

**Verified source/test HEAD:** `4edf2c9bf72ff66d5552a5a47285e3ef9bdf9cfc`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

### S5k — StockCore schema and pending-operation services

- [x] Add `di3EnsureStockCoreSchemas()` facade; migrate all 9 cross-module calls across five callers. Preserve its orchestration of core schemas, money minor-unit state, product public codes and incremental FIFO readiness; return the original created-schema result.
- [x] Add `di3AssertNoOtherPendingStockOperations(currentIdempotencyKey)`; migrate all 8 cross-module calls across three callers. Preserve exclusion of the current idempotency key and the existing fail-closed error when another pending operation exists.
- [x] Add Core Foundation delegation tests; retain private implementation seams.

### S5l — OperationState pending-operation guard

- [x] Add `di3AssertNoPendingStockOperations()` facade; migrate all 9 cross-module calls across four callers.
- [x] Preserve fail-closed behavior and the existing actionable recovery error; add a test proving the facade propagates the underlying guard failure.
- [x] Update the Money Migration callers and verify AST has zero cross-module private calls to this helper.

### S5m — Supply Correction FIFO relation and return-lot APIs

- [x] Add `di3ReadSupplyCorrectionEffectiveMovementMap(includeOperationId)` facade and migrate all 13 cross-module calls across three callers. Preserve relation-event loading, operation lookup, return-lot revaluation metadata and fingerprint composition.
- [x] Add `di3ApplySupplyCorrectionReturnLotValuations(lotRows, revaluationRecords)` facade and migrate all 13 cross-module calls across three callers. Preserve copy-on-transform behavior, lot identity/quantity checks, valuation-state validation, immutable snapshot verification and overlay markers.
- [x] Keep same-module composition and private implementation tests intact. Update FIFO replay availability checks and focused test fixtures to stub the public contract rather than a private symbol.
- [x] Verify AST has zero cross-module private calls to all four helpers migrated in S5k–S5m.

Fresh AST totals: **484** cross-module private call edges, **151** helper targets, **38** caller modules and **165** file pairs. Cumulative reduction from the original 1,754 baseline: **1,270** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 56 | 12 | 13 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ReadVerifiedOperationPayload_` (11 calls across six callers, owned by OperationExecutor). Inspect payload-hash verification, operation ownership/identity checks and failure semantics before adding a facade.



## S5n–S5o — OperationExecutor payload verification and SettingsRepository currency API (2026-12-06)

**Verified source/test HEAD:** `43eacd34021ac799d2b8649286eb356ff258884f`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

### S5n — immutable operation payload verification

- [x] Add `di3ReadVerifiedOperationPayload(operationRecord)` as the public OperationExecutor facade.
- [x] Replace all 11 cross-module calls across six production callers; retain same-module private calls inside OperationExecutor.
- [x] Preserve operation-row validation, unique immutable-payload lookup, JSON parsing, payload hash recomputation, quarantine on missing/corrupt/mismatched payload, and return of the verified payload.
- [x] Preserve private implementation test seams. Update the StockCore and Order test fixtures to stub the public contract because their focused runners do not load the complete OperationExecutor module; retain direct private implementation tests in the dedicated Supply Correction execution suite.
- [x] Update the Supply Workspace static source assertion to the public API and verify all three CI workflow families PASS.

### S5o — validated base currency setting

- [x] Add `di3GetBaseCurrency()` as the public SettingsRepository facade.
- [x] Replace all 9 cross-module calls across six production callers and update the optional-availability check in SupplyDomain to inspect the public API.
- [x] Preserve the default currency and the existing fail-closed rejection of unsupported base currencies; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3GetBaseCurrency_` and all three CI workflow families PASS.

Fresh AST totals: **464** cross-module private call edges, **149** helper targets, **38** caller modules and **160** file pairs. Cumulative reduction from the original 1,754 baseline: **1,290** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 45 | 11 | 12 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| MenuAndFilterUtils | 24 | 6 | 8 |
| SupplyReceiving | 24 | 6 | 6 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| SettingsRepository | 13 | 7 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ApplyLightBandingWithDarkText_` (9 calls across six callers, owned by MenuAndFilterUtils). Review range dimensions, formatting side effects and empty-range handling before exposing it. Keep UI formatting APIs separate from domain/data services.



## S5p — MenuAndFilterUtils public row-banding style API (2026-12-06)

**Verified source/test HEAD:** `0420a9081db4cfa0079366266bfb580774b010ba`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ApplyLightBandingWithDarkText(range)` as the public MenuAndFilterUtils facade.
- [x] Replace all 9 cross-module calls across six production callers.
- [x] Preserve the legacy formatting behavior exactly: apply the LIGHT_GREY row-banding theme, set font color to `#202124`, return `{ status: "READY", font_color: "#202124" }`, and throw the existing error for a missing range.
- [x] Keep the private formatter as the implementation/test seam; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3ApplyLightBandingWithDarkText_` and all three CI workflow families PASS.

Fresh AST totals: **455** cross-module private call edges, **148** helper targets, **38** caller modules and **157** file pairs. Cumulative reduction from the original 1,754 baseline: **1,299** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 45 | 11 | 12 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| SupplyReceiving | 24 | 6 | 6 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| MenuAndFilterUtils | 15 | 5 | 5 |
| SettingsRepository | 13 | 7 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3BuildManualOperationPayloadHash_` (9 calls across nine callers, owned by OperationState). Review canonicalization, allowed payload shapes and hash stability before exposing this integrity-critical helper.

## S5q — OperationState payload-hash public API (2026-12-06)

**Verified source/test HEAD:** `3ec4fbc4fdf706add5abf23ebfbc253ecb1ead08`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildManualOperationPayloadHash(payload)` as the public OperationState facade.
- [x] Replace all 9 cross-module calls across nine caller modules.
- [x] Preserve the implementation byte-for-byte: `JSON.stringify` property insertion order, SHA-256, UTF-8 input and lowercase hexadecimal output. No key sorting, canonicalization, payload rewriting or hash-algorithm change was introduced.
- [x] Preserve OperationExecutor's existing exclusion of `recorded_at` for manual stock movement before hashing.
- [x] Keep `di3BuildManualOperationPayloadHash_` as the private implementation and monkey-patch seam; add Core Foundation delegation coverage and update the FIFO fingerprint availability guard to the public API.

Fresh AST totals: **446** cross-module private call edges, **147** helper targets, **37** caller files and **150** file pairs. Cumulative reduction from the original 1,754 baseline: **1,308** calls. AST confirms zero remaining cross-module calls to `di3BuildManualOperationPayloadHash_`; 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1973](https://github.com/brusvv/dots_inventory-/actions/runs/47605848831) — PASS.
- [Package Build #2487](https://github.com/brusvv/dots_inventory-/actions/runs/47605848791) — PASS.
- [Release Pipeline #2545](https://github.com/brusvv/dots_inventory-/actions/runs/47605848826) — PASS.
- AST artifact: `15969097256`; production candidate artifact: `15969137129`; installation ZIP artifact: `15968987311`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.


## S5r — ProductsRepository public product-index API (2026-12-06)

**Verified source/test HEAD:** `6ace56b663d19587fc07d40a9ff5fb810d3b89b0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadProductsIndex()` as the public ProductsRepository facade; retain `di3LoadProductsIndex_()` as the private implementation.
- [x] Replace all 9 cross-module calls across six callers: PackVariants (2), StockCore (2), ProductCatalog (1), OrderDomain (1), OrderWorkspace (2) and WarehouseViews (1). Same-module private calls in ProductsRepository remain private.
- [x] Preserve the returned `{ byIdentity, byId }` maps, record fields, physical `row_number`, required-ID checks, duplicate detection and fresh table read on every invocation. No cache or altered refresh semantics introduced.
- [x] Add Core Foundation delegation coverage with the private loader monkey-patched; keep the private implementation as the test seam.

Fresh AST totals: **437** cross-module private call edges, **146** helper targets, **37** caller files and **147** file pairs. This is 9 fewer edges than S5q and a cumulative reduction of **1,317** from the original 1,754 baseline (**75.0%**). AST confirms zero remaining cross-module calls to `di3LoadProductsIndex_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1974](https://github.com/brusvv/dots_inventory-/actions/runs/47606184039) — PASS.
- [Package Build #2488](https://github.com/brusvv/dots_inventory-/actions/runs/47606184049) — PASS.
- [Release Pipeline #2546](https://github.com/brusvv/dots_inventory-/actions/runs/47606184036) — PASS.
- AST artifact: `15969651306`; production candidate artifact: `15969137800`; installation ZIP artifact: `15969297385`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

**Next candidate for audit:** `di3ExecutePreparedOperation_` (9 cross-module calls; OperationExecutor). Review its operation lifecycle, idempotency, lock ownership and existing test seams before deciding whether a public facade is appropriate.

## S5s — OperationExecutor public operation-execution API (2026-12-06)

**Verified source/test HEAD:** `6895c8f44e6676c112b1de16565012115b5caaca`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ExecutePreparedOperation(operationRecord)` as the public OperationExecutor facade; keep `di3ExecutePreparedOperation_()` as the private implementation and internal recovery/test seam.
- [x] Replace all 9 cross-module calls across six callers: StockCore (1), SupplyReceiving (1), OrderDomain (1), OrderWorkflow (2), SupplyFullEdit (2) and SupplyCorrectionOperation (2). The executor's own recovery loop continues to call its private implementation.
- [x] Preserve the full execution boundary unchanged: acquire ScriptLock, re-read durable operation and idempotency identities under lock, verify uniqueness, validate status, retry eligibility and payload integrity, journal attempts, commit only after handler success, and reconcile uncertain status-write acknowledgements without downgrading durable terminal states.
- [x] Add Core Foundation delegation coverage. Update the Supply Workspace UX source assertion to expect the public facade; retain Supply Correction execution-core tests that deliberately monkey-patch the private executor for internal recovery behavior.

Fresh AST totals: **428** cross-module private call edges, **145** helper targets, **37** caller files and **147** file pairs. This is 9 fewer edges than S5r and a cumulative reduction of **1,326** from the original 1,754 baseline (**75.6%**). AST confirms zero remaining cross-module calls to `di3ExecutePreparedOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1977](https://github.com/brusvv/dots_inventory-/actions/runs/47607752398) — PASS.
- [Package Build #2493](https://github.com/brusvv/dots_inventory-/actions/runs/47607752401) — PASS.
- [Release Pipeline #2551](https://github.com/brusvv/dots_inventory-/actions/runs/47607752391) — PASS.
- AST artifact: `15968859716`; production candidate artifact: `15969752266`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

**Next bounded candidate for audit:** `di3ApplySupplyCorrectionFifoOrderAliases_` (8 cross-module calls; owned by SupplyCorrectionFifoIntegration). Review its alias ordering, FIFO projection/replay invariants and test seams before exposing a public facade.

## S5t — SupplyCorrectionFifoIntegration public FIFO-order alias API (2026-12-06)

**Verified source/test HEAD:** `30f9cb0f2e8f2c4a4b77f559a5f912a2cf769b7b`; focused FIFO runner compatibility fix: `c637c7d5434ef9ec01977e2e7b9cd8b6e2f4455a`.

- [x] Add `di3ApplySupplyCorrectionFifoOrderAliases()` as the public SupplyCorrectionFifoIntegration facade; retain the private implementation.
- [x] Replace all 8 cross-module calls across three callers: StockCore (1), IncrementalFifo (6) and SupplyCorrectionFifoPreview (1). The same-module snapshot builder retains its private call.
- [x] Preserve the alias contract: follow replacement chains to the root movement, detect cycles, require the original root lot, clone rows rather than mutate persisted snapshots, and retain physical row/revaluation metadata.
- [x] Existing Supply Correction FIFO integration, preview and relation suites continue to cover replacement chains, immutable source rows, FIFO tie-break order and candidate projections. Add Core Foundation facade-delegation coverage.
- [x] Keep the focused FIFO runner isolated: it does not load the entire integration module; it provides a minimal public-facade adapter that delegates dynamically to the private helper so the established monkey-patch seam remains testable without pulling unrelated integration functions into the runner.

Fresh AST totals: **420** cross-module private call edges, **144** helper targets, **37** caller files and **147** file pairs. This is 8 fewer private cross-module edges than S5s and a cumulative reduction of **1,334** from the original 1,754 baseline (**76.1%**). AST confirms zero remaining cross-module calls to `di3ApplySupplyCorrectionFifoOrderAliases_`. All 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence:
- [Apps Script Quality Gates #1980](https://github.com/brusvv/dots_inventory-/actions/runs/47607992800) — PASS on runner-fix HEAD `c637c7d`.
- [Package Build #2495](https://github.com/brusvv/dots_inventory-/actions/runs/47607879438) — PASS on production-source HEAD `30f9cb0`; runner-only changes do not alter the production bundle.
- [Release Pipeline #2554](https://github.com/brusvv/dots_inventory-/actions/runs/47608073118) — PASS on documentation checkpoint `74a09a8`. The earlier #2553 failure was the focused runner's missing facade adapter; the runner fix resolved it.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3FindRowByColumnValue_` (8 cross-module calls; owned by SchemaRegistry). Review exact-match semantics, duplicate handling, row metadata and read/write boundaries before exposing a public facade.

## S5u — SchemaRegistry public column-value row lookup API (2026-12-06)

**Verified source/test HEAD:** `bdb96705b6800b787101e9b284afe489aa19203f`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value)` as the public SchemaRegistry facade; retain `di3FindRowByColumnValue_()` as the private implementation/test seam.
- [x] Replace all 8 cross-module calls across seven callers: StockCore (1), WarehouseManager (1), SupplyReceiving (1), OrderDomain (1), OrderWorkflow (1), SupplyFullEdit (1) and SupplyCorrectionOperation (2).
- [x] Preserve exact lookup semantics: zero-based column index, exact key delegated to the existing reader, first matching row returned as `{ row_number, values }`, and `null` on no match. The helper does not enforce uniqueness or reject duplicate matches; this migration intentionally does not change that behavior.
- [x] Keep the underlying `di3ReadRowByColumnValue_()` implementation and all same-module calls unchanged. Add Core Foundation delegation coverage; retain the existing private-helper monkey-patch in Supply Correction execution-core tests.

Fresh AST totals: **412** cross-module private call edges, **143** helper targets, **37** caller files and **145** file pairs. This is 8 fewer private cross-module edges than S5t and a cumulative reduction of **1,342** from the original 1,754 baseline (**76.5%**). AST confirms zero remaining cross-module calls to `di3FindRowByColumnValue_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1981](https://github.com/brusvv/dots_inventory-/actions/runs/47608288771) — PASS.
- [Package Build #2500](https://github.com/brusvv/dots_inventory-/actions/runs/47608288795) — PASS.
- [Release Pipeline #2556](https://github.com/brusvv/dots_inventory-/actions/runs/47608288778) — PASS.
- AST artifact: `15969852452`; production candidate artifact: `15969768029`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadRowByColumnValue_` (8 cross-module calls; owned by SchemaRegistry). Review its first-match semantics, missing-row behavior, row metadata and callers before exposing a public facade.

## S5v — Reuse public SchemaRegistry first-match row lookup (2026-12-06)

**Verified source/test HEAD:** `01590764063f912b4087b218e494cd34a4f8c18a`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Reuse the already-public `di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value)` facade rather than introducing a duplicate public `ReadRow` API.
- [x] Replace all 8 cross-module calls to `di3ReadRowByColumnValue_()` across five caller modules: SupplyRepository (1), StockCore (3), SupplyDomain (1), OrderDomain (2) and OrderWorkflow (1).
- [x] Preserve the exact existing first-match behavior, zero-based column index, exact key comparison, `{ row_number, values }` record and `null` on a miss. The migration does not add duplicate rejection or change the reader's ordering.
- [x] Keep `di3ReadRowByColumnValue_()` and its same-module callers private. Update the Catalog/Supply source-contract assertion to verify the public facade; existing row-reader behavior tests remain unchanged.

Fresh AST totals: **404** cross-module private call edges, **142** helper targets, **36** caller files and **143** file pairs. This is 8 fewer private cross-module edges than S5u and a cumulative reduction of **1,350** from the original 1,754 baseline (**77.0%**). AST confirms zero remaining cross-module calls to `di3ReadRowByColumnValue_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1982](https://github.com/brusvv/dots_inventory-/actions/runs/47608446155) — PASS.
- [Package Build #2502](https://github.com/brusvv/dots_inventory-/actions/runs/47608446254) — PASS.
- [Release Pipeline #2558](https://github.com/brusvv/dots_inventory-/actions/runs/47608446164) — PASS.
- AST artifact: `15970136364`; production candidate artifact: `15970570777`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetOperationInitiatorActor_` (8 cross-module calls; owned by OperationExecutor). Review actor fallback order, operation-row input contract and audit attribution behavior before exposing a public facade.

## S5w — OperationExecutor public operation-initiator identity API (2026-12-06)

**Verified source/test HEAD:** `53c10507e9658a61d4667c038ec752e1b06a56cf`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOperationInitiatorActor(operationId)` as the public OperationExecutor facade; keep `di3GetOperationInitiatorActor_()` as the private implementation and monkey-patch seam.
- [x] Replace all 8 cross-module calls across five callers: StockCore (1), SupplyReceiving (2), OrderDomain (1), OrderWorkflow (3) and SupplyCorrectionExecutionCore (1).
- [x] Preserve audit attribution exactly: a missing operation ID uses the current actor; an operation ID with no matching Operations row returns blank; a persisted blank initiator remains blank; otherwise the immutable initiator in Operations column 11 is returned. Recovery executor identity is never substituted for an operation's original actor.
- [x] Add Core Foundation delegation coverage. Update System Safety UX source-contract assertions to the public API; retain tests that directly exercise and monkey-patch the private resolver.

Fresh AST totals: **396** cross-module private call edges, **141** helper targets, **36** caller files and **142** file pairs. This is 8 fewer private cross-module edges than S5v and a cumulative reduction of **1,358** from the original 1,754 baseline (**77.4%**). AST confirms zero remaining cross-module calls to `di3GetOperationInitiatorActor_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1983](https://github.com/brusvv/dots_inventory-/actions/runs/47608624479) — PASS.
- [Package Build #2504](https://github.com/brusvv/dots_inventory-/actions/runs/47608624380) — PASS.
- [Release Pipeline #2560](https://github.com/brusvv/dots_inventory-/actions/runs/47608624381) — PASS.
- AST artifact: `15970551554`; production candidate artifact: `15970072532`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetOrderById_` (8 cross-module calls; owned by OrderDomain). Review lookup behavior, row identity, missing-order handling and caller expectations before exposing a public facade.

## S5x — OrderDomain public order-by-ID API (2026-12-06)

**Verified source/test HEAD:** `f0f08e3bdf4b33364cd4bde0015bfdcd690f56a3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOrderById(orderId)` as the public OrderDomain facade; keep `di3GetOrderById_()` as the private implementation.
- [x] Replace all 8 cross-module calls in OrderWorkflow with the public API. Same-module OrderDomain helpers and the distinct order-number lookup remain unchanged.
- [x] Preserve the returned order object exactly: schema-header mapping, physical `row_number`, and `null` when the ID is absent. The underlying first-match lookup behavior is unchanged.
- [x] Add Core Foundation delegation coverage; no existing test monkey-patches or source-contract assertions required changes.

Fresh AST totals: **388** cross-module private call edges, **140** helper targets, **36** caller files and **142** file pairs. This is 8 fewer private cross-module edges than S5w and a cumulative reduction of **1,366** from the original 1,754 baseline (**77.9%**). AST confirms zero remaining cross-module calls to `di3GetOrderById_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1984](https://github.com/brusvv/dots_inventory-/actions/runs/47608765848) — PASS.
- [Package Build #2506](https://github.com/brusvv/dots_inventory-/actions/runs/47608765875) — PASS.
- [Release Pipeline #2562](https://github.com/brusvv/dots_inventory-/actions/runs/47608765922) — PASS.
- AST artifact: `15970302290`; production candidate artifact: `15970830961`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetSupplyReceiptOperation_` (8 cross-module calls; owned by SupplyReceiving). Review idempotency-key construction, lookup uniqueness expectations and operation-status handling before exposing a public facade.

## S5y — SupplyReceiving public receipt-operation lookup API (2026-12-06)

**Verified source/test HEAD:** `35913e661d6280184f5d88daf71f2f105b41ceb3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyReceiptOperation(supplyId)` as the public SupplyReceiving facade; retain `di3GetSupplyReceiptOperation_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across four callers: HistoricalSupply (3), SupplyFullEdit (3), SupplyCorrection (1) and SupplyCorrectionOperation (1).
- [x] Preserve the stable `SUPPLY_RECEIVE:` + supply ID idempotency key and the existing first-match lookup in Operations. No status filtering, uniqueness check or duplicate handling was added.
- [x] Keep same-module calls inside SupplyReceiving private. Preserve tests that monkey-patch the private lookup in SupplyFullEdit and Supply Correction execution-core suites; the Historical Supply source assertion continues to verify the private call used internally by the owner module.
- [x] Add Core Foundation delegation coverage and update the cross-module Historical Supply call-site contract to the public API.

Fresh AST totals: **380** cross-module private call edges, **139** helper targets, **36** caller files and **140** file pairs. This is 8 fewer private cross-module edges than S5x and a cumulative reduction of **1,374** from the original 1,754 baseline (**78.3%**). AST confirms zero remaining cross-module calls to `di3GetSupplyReceiptOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1986](https://github.com/brusvv/dots_inventory-/actions/runs/47609014415) — PASS.
- [Package Build #2509](https://github.com/brusvv/dots_inventory-/actions/runs/47609014409) — PASS.
- [Release Pipeline #2565](https://github.com/brusvv/dots_inventory-/actions/runs/47609014440) — PASS.
- AST artifact: `15970202126`; production candidate artifact: `15969878241`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3LoadPackVariantIndex_` (8 cross-module calls; owned by PackVariants). Review its identity maps, duplicate/invalid-row handling, fresh-read behavior and callers before exposing a public facade.

## S5z — PackVariants public lookup-index API (2026-12-06)

**Verified source/test HEAD:** `4b5fd5d3df3c8bee96f6760a6ce5b0c5dee0a868`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadPackVariantIndex()` as the public PackVariants facade; retain `di3LoadPackVariantIndex_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across five callers: ProductCatalog (1), SupplyDomain (1), SupplyReceiving (2), SupplyCorrectionOperation (2) and SupplyCorrectionPackVariantProjection (2). Same-module PackVariants calls remain private.
- [x] Preserve the returned `{ byProductAndUnits, byId }` maps, schema-derived record fields, physical `row_number`, missing-ID rejection, duplicate product/units-pair rejection and duplicate pack-variant-ID rejection. No caching or altered fresh-read behavior.
- [x] Add Core Foundation delegation coverage; retain existing tests in Catalog/Supply and Supply Correction PackVariant suites that monkey-patch the private loader.

Fresh AST totals: **372** cross-module private call edges, **138** helper targets, **35** caller files and **137** file pairs. This is 8 fewer private cross-module edges than S5y and a cumulative reduction of **1,382** from the original 1,754 baseline (**78.8%**). AST confirms zero remaining cross-module calls to `di3LoadPackVariantIndex_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1987](https://github.com/brusvv/dots_inventory-/actions/runs/47609173335) — PASS.
- [Package Build #2511](https://github.com/brusvv/dots_inventory-/actions/runs/47609173377) — PASS.
- [Release Pipeline #2567](https://github.com/brusvv/dots_inventory-/actions/runs/47609173385) — PASS.
- AST artifact: `15970707318`; production candidate artifact: `15970233510`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ParseSupplyCalendarDate_` (8 cross-module calls; owned by SupplyDomain). Review accepted input formats, timezone/date-only handling, invalid-date behavior and callers before exposing a public facade.

## S6a — SupplyDomain public calendar-date parser API (2026-12-06)

**Verified source/test HEAD:** `ee3b06c766095fa1e69e6b84849b45da5c7a4995`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ParseSupplyCalendarDate(value, fieldName)` as the public SupplyDomain facade; keep `di3ParseSupplyCalendarDate_()` as the private implementation and same-module helper.
- [x] Replace all 8 cross-module calls across three callers: SupplyReceiving (1), HistoricalSupply (2) and SupplyFullEdit (5). Same-module planning-date validation remains private.
- [x] Preserve accepted inputs and behavior: blank/null/undefined → `null`; valid Date objects → local calendar date at noon; strings accept `ДД.ММ.ГГГГ`, `ДД/ММ/ГГГГ` and `ГГГГ-ММ-ДД`; invalid calendar dates, malformed strings and numeric/other inputs keep their existing errors.
- [x] Preserve the current local-timezone calendar interpretation and date-only noon normalization; no timezone conversion or date arithmetic was introduced. Add Core Foundation delegation coverage.

Fresh AST totals: **364** cross-module private call edges, **137** helper targets, **35** caller files and **137** file pairs. This is 8 fewer private cross-module edges than S5z and a cumulative reduction of **1,390** from the original 1,754 baseline (**79.2%**). AST confirms zero remaining cross-module calls to `di3ParseSupplyCalendarDate_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1988](https://github.com/brusvv/dots_inventory-/actions/runs/47609361022) — PASS.
- [Package Build #2513](https://github.com/brusvv/dots_inventory-/actions/runs/47609360979) — PASS.
- [Release Pipeline #2569](https://github.com/brusvv/dots_inventory-/actions/runs/47609360946) — PASS.
- AST artifact: `15970656875`; production candidate artifact: `15970202646`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ParseSupplyEffectiveDate_` (8 cross-module calls; owned by SupplyDomain). Review date-time parsing, timezone configuration, accepted clock formats and effective-date validation before exposing a public facade.

## S6b — SupplyReceiving public effective date/time parser API (2026-12-06)

**Verified source/test HEAD:** `c707c9a3659f564c6c5ecf9729ef265637c80387`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ParseSupplyEffectiveDate(value, fallback)` as the public SupplyReceiving facade; retain `di3ParseSupplyEffectiveDate_()` as the private implementation and same-module helper.
- [x] Replace all 8 cross-module calls across three callers: OrderWorkflow (2), HistoricalSupply (3) and SupplyFullEdit (3). Same-module SupplyReceiving calls remain private.
- [x] Preserve fallback behavior: blank/null input clones a valid Date fallback or parses a valid non-null fallback; otherwise it throws the existing missing-date error. Date input is cloned without mutation.
- [x] Preserve accepted parsing behavior: Russian `ДД.ММ.ГГГГ` / `ДД/ММ/ГГГГ` with optional `HH:mm[:ss]`; other strings continue through the existing JavaScript Date parser. Keep validation of calendar day and time bounds, local timezone interpretation and all existing error messages.
- [x] Add Core Foundation delegation coverage. Existing SupplyReceiving tests continue to exercise the private parser directly for valid values, invalid dates/times and missing-date behavior.

Fresh AST totals: **356** cross-module private call edges, **136** helper targets, **35** caller files and **135** file pairs. This is 8 fewer private cross-module edges than S6a and a cumulative reduction of **1,398** from the original 1,754 baseline (**79.7%**). AST confirms zero remaining cross-module calls to `di3ParseSupplyEffectiveDate_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1989](https://github.com/brusvv/dots_inventory-/actions/runs/47609524674) — PASS.
- [Package Build #2515](https://github.com/brusvv/dots_inventory-/actions/runs/47609524704) — PASS.
- [Release Pipeline #2571](https://github.com/brusvv/dots_inventory-/actions/runs/47609524675) — PASS.
- AST artifact: `15969873917`; production candidate artifact: `15970612214`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RecoverPreparedOperations_` (8 cross-module calls; owned by OperationExecutor). Review operation-type filtering, recovery eligibility, retry/lock boundaries and failure isolation before exposing a public facade.

## S6c — OperationExecutor public prepared-operation recovery API (2026-12-06)

**Verified source/test HEAD:** `0ea4ed9e6dfc2c3ba6cf9e62a57d2c2be4434602`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RecoverPreparedOperations(operationTypes)` as the public OperationExecutor facade; retain `di3RecoverPreparedOperations_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across four callers: StockCore (1), SupplyReceiving (1), OrderWorkflow (1) and OperationRecoveryCoordinator (5).
- [x] Preserve the lock boundary and recovery sequence: resolve stale attempts first, read the durable Operations journal, compute duplicate operation/idempotency identities, filter only requested operation types and pending statuses, defer operations with non-stale incomplete attempts, execute eligible records, isolate per-operation failures into the result list, and return the same recovered count and stale-attempt report.
- [x] Preserve nested caller lock behavior and per-operation execution through the private executor. Add Core Foundation delegation coverage; update the System Safety UX source assertion to the public API; retain tests that directly exercise the private recovery implementation.

Fresh AST totals: **348** cross-module private call edges, **135** helper targets, **35** caller files and **135** file pairs. This is 8 fewer private cross-module edges than S6b and a cumulative reduction of **1,406** from the original 1,754 baseline (**80.2%**). AST confirms zero remaining cross-module calls to `di3RecoverPreparedOperations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1990](https://github.com/brusvv/dots_inventory-/actions/runs/47609710553) — PASS.
- [Package Build #2517](https://github.com/brusvv/dots_inventory-/actions/runs/47609710519) — PASS.
- [Release Pipeline #2573](https://github.com/brusvv/dots_inventory-/actions/runs/47609710563) — PASS.
- AST artifact: `15970448723`; production candidate artifact: `15970199615`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionEffectiveFifoSnapshot_` (7 cross-module calls; owned by SupplyCorrectionFifoIntegration). Review its source/effective movement overlays, lot selection, row metadata and replacement-chain behavior before exposing a public facade.

## S6d — SupplyCorrectionFifoIntegration public effective FIFO snapshot API (2026-12-06)

**Verified source/test HEAD:** `7ef5b4779b8e615ac719b4d804323d016f62eb98`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionEffectiveFifoSnapshot(ledgerRows, detailRows, lotRows, effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private snapshot builder.
- [x] Replace all 7 cross-module calls in IncrementalFifo and update the optional-module availability guard to check the public facade.
- [x] Preserve the correction-aware immutable snapshot contract: unique movement identities, source/replacement receipt ownership and timestamp checks, superseded movement filtering, detail filtering, lot-to-ledger validation, physical `_di3RowNumber` retention, FIFO order aliases, return-lot valuation overlays, and fail-closed inbound/lot consistency checks. Persisted source rows remain untouched.
- [x] Add Core Foundation delegation coverage. Keep the focused FIFO runner isolated by adding a minimal facade adapter that dynamically delegates to the private helper; existing tests that monkey-patch the private snapshot builder continue to work without loading the entire integration module. Keep integration tests that call the private helper directly unchanged.

Fresh AST totals: **341** cross-module private call edges, **134** helper targets, **35** caller files and **135** file pairs. This is 7 fewer private cross-module edges than S6c and a cumulative reduction of **1,413** from the original 1,754 baseline (**80.6%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyCorrectionEffectiveFifoSnapshot_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1991](https://github.com/brusvv/dots_inventory-/actions/runs/47609902245) — PASS.
- [Package Build #2519](https://github.com/brusvv/dots_inventory-/actions/runs/47609902181) — PASS.
- [Release Pipeline #2575](https://github.com/brusvv/dots_inventory-/actions/runs/47609902177) — PASS.
- AST artifact: `15970289775`; production candidate artifact: `15970593953`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetSupplyItems_` (7 cross-module calls; owned by SupplyDomain). Review sheet-row projection, item ordering, row metadata and callers before exposing a public facade.

## S6e — SupplyDomain public ordered supply-items API (2026-12-06)

**Verified source/test HEAD:** `d5626bb57c26dfba5e3136bf53c69d04cd3f35bd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyItems(supplyId)` as the public SupplyDomain facade; retain `di3GetSupplyItems_()` as the private implementation and test seam.
- [x] Replace all 7 cross-module calls across four callers: SupplyReceiving (1), SupplyFullEdit (3), SupplyCorrection (1) and SupplyCorrectionOperation (2). Same-module SupplyDomain calls remain private.
- [x] Preserve the table read by `supply_id`, schema-header mapping, physical `row_number`, ascending `line_no` sort, empty-array behavior and fresh-read semantics. No row filtering, caching or mutation was introduced.
- [x] Add Core Foundation delegation coverage; retain SupplyFullEdit tests that monkey-patch the private loader.

Fresh AST totals: **334** cross-module private call edges, **133** helper targets, **35** caller files and **134** file pairs. This is 7 fewer private cross-module edges than S6d and a cumulative reduction of **1,420** from the original 1,754 baseline (**81.0%**). AST confirms zero remaining cross-module calls to `di3GetSupplyItems_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1992](https://github.com/brusvv/dots_inventory-/actions/runs/47610087342) — PASS.
- [Package Build #2521](https://github.com/brusvv/dots_inventory-/actions/runs/47610087346) — PASS.
- [Release Pipeline #2577](https://github.com/brusvv/dots_inventory-/actions/runs/47610087381) — PASS.
- AST artifact: `15971096018`; production candidate artifact: `15970459417`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadSupplyStageDateTime_` (7 cross-module calls; owned by SupplyDomain). Review date/time cell reads, optional-empty behavior, label-specific validation, configured timezone handling and caller side effects before exposing a public facade.

## S6f — SupplyDomain public supply-stage date/time cell reader API (2026-12-06)

**Verified source/test HEAD:** `3acc316b9e1cc4f41836cc45daab1cd9cb866429`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadSupplyStageDateTime(sheet, dateCell, label, optional)` as the public SupplyDomain facade; retain `di3ReadSupplyStageDateTime_()` as the private implementation.
- [x] Replace all 7 cross-module calls across three callers: SupplyReceiving (1), HistoricalSupply (3) and SupplyFullEdit (3).
- [x] Preserve read behavior: default to the supply form sheet when no sheet is supplied; read the date cell value and matching H-row display value; return `null` only when both are blank and `optional === true`; otherwise delegate to the existing effective date/time builder with the same label.
- [x] Keep the helper read-only; no sheet writes, timezone conversion, validation changes or new fallback behavior. Add Core Foundation delegation coverage and update Supply Workspace UX source assertions to the public API while retaining the private helper implementation assertion.

Fresh AST totals: **327** cross-module private call edges, **132** helper targets, **35** caller files and **134** file pairs. This is 7 fewer private cross-module edges than S6e and a cumulative reduction of **1,427** from the original 1,754 baseline (**81.3%**). AST confirms zero remaining cross-module calls to `di3ReadSupplyStageDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1993](https://github.com/brusvv/dots_inventory-/actions/runs/47610284973) — PASS.
- [Package Build #2523](https://github.com/brusvv/dots_inventory-/actions/runs/47610284981) — PASS.
- [Release Pipeline #2579](https://github.com/brusvv/dots_inventory-/actions/runs/47610284966) — PASS.
- AST artifact: `15970976160`; production candidate artifact: `15970638265`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RebuildFifoAllocations_` (7 cross-module calls; owned by IncrementalFifo). Review lock ownership, rebuild scope, cache invalidation, lot remaining quantities, allocation ordering and rollback/error behavior before exposing a public facade.

## S6g — IncrementalFifo public FIFO rebuild API with caller-owned lock contract (2026-12-06)

**Verified source/test HEAD:** `99b097930a6967fbbadf83054e08a44c68db7fea`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RebuildFifoAllocations(reason, affectedProductIds, options)` as the public IncrementalFifo facade; retain `di3RebuildFifoAllocations_()` as the private implementation.
- [x] Replace all 7 cross-module calls across six callers: StockCore (1), SupplyReceiving (1), OrderWorkflow (2), FifoRebuildWorkspace (1), MoneyMigration (1) and SupplyCorrectionOperation (1).
- [x] Preserve the caller-owned ScriptLock contract: the facade deliberately does **not** acquire another lock. All existing call paths already execute under the operation executor's lock or an explicit `di3WithLock` boundary; no locking, retry or re-entrancy behavior changed.
- [x] Preserve incremental/full replay selection, pending operation-backed run checks, correction-map fingerprint invalidation, ledger sequence cursor logic, immutable effective snapshot construction, F-06 archive/replace protocol, recovery of incomplete replay runs, allocation/lot cache updates and result shape.
- [x] Add Core Foundation delegation coverage. Existing source-contract tests that assert no direct rebuild in UI preview/full-edit paths remain unchanged.

Fresh AST totals: **320** cross-module private call edges, **131** helper targets, **35** caller files and **133** file pairs. This is 7 fewer private cross-module edges than S6f and a cumulative reduction of **1,434** from the original 1,754 baseline (**81.8%**). AST confirms zero remaining cross-module calls to `di3RebuildFifoAllocations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1994](https://github.com/brusvv/dots_inventory-/actions/runs/47610578164) — PASS.
- [Package Build #2525](https://github.com/brusvv/dots_inventory-/actions/runs/47610578202) — PASS.
- [Release Pipeline #2581](https://github.com/brusvv/dots_inventory-/actions/runs/47610578309) — PASS.
- AST artifact: `15971136787`; production candidate artifact: `15971470689`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RefreshSupplyDatePanel_` (7 cross-module calls; owned by SupplyDomain). Review sheet write ranges, draft-value preservation, stage-specific editability, historical/full-edit mode interactions and no-sheet behavior before exposing a public facade.

## S6h — SupplyDomain public supply date-panel refresh API (2026-12-06)

**Verified source/test HEAD:** `12759c2925420ace1eb3c75bb343f093d39cf890`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshSupplyDatePanel(supply, options)` as the public SupplyDomain facade; retain `di3RefreshSupplyDatePanel_()` as the private implementation and same-module helper.
- [x] Replace all 7 cross-module calls across three callers: SupplyReceiving (3), SupplyFormLifecycle (1) and HistoricalSupply (3). Same-module SupplyDomain draft-save calls remain private.
- [x] Preserve the complete sheet projection behavior: missing-sheet result, standard/historical/full-edit mode detection, saved-date restoration, pending-input preservation, clearing stale validations before restoring values, G4 system timestamp, G5:G7 date values, H5:H7 time values, stage-specific validation/notes/colors, and the returned mode/next-input metadata.
- [x] Add Core Foundation delegation coverage. Update the SupplyReceiving source assertion to the public API; retain tests that inspect the private helper implementation and same-module call path.

Fresh AST totals: **313** cross-module private call edges, **130** helper targets, **35** caller files and **133** file pairs. This is 7 fewer private cross-module edges than S6g and a cumulative reduction of **1,441** from the original 1,754 baseline (**82.1%**). AST confirms zero remaining cross-module calls to `di3RefreshSupplyDatePanel_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1995](https://github.com/brusvv/dots_inventory-/actions/runs/47610791126) — PASS.
- [Package Build #2527](https://github.com/brusvv/dots_inventory-/actions/runs/47610791156) — PASS.
- [Release Pipeline #2583](https://github.com/brusvv/dots_inventory-/actions/runs/47610791179) — PASS.
- AST artifact: `15971580464`; production candidate artifact: `15970972029`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOperationPayloadHash_` (6 cross-module calls; owned by OperationExecutor). Review its relationship to the generic CryptoServices JSON/SHA-256 helper, payload-shape constraints, hash stability and test monkey-patches before deciding whether to expose or consolidate it.

## S6i — OperationExecutor public operation-type-aware payload hash API (2026-12-06)

**Verified source/test HEAD:** `d65e938ca34d4beba0fb7f6b910a01516e10df6e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildOperationPayloadHash(operationType, payload)` as the public OperationExecutor facade; retain `di3BuildOperationPayloadHash_()` as the private implementation and monkey-patch seam.
- [x] Replace all 6 cross-module calls across four callers: SupplyFullEdit (1), SupplyCorrection (1), SupplyCorrectionFifoIntegration (1) and SupplyCorrectionOperation (3).
- [x] Preserve operation-type-aware hashing: only `MANUAL_STOCK_MOVEMENT` clones the payload and removes `recorded_at`; all other operation types hash the supplied payload unchanged. The resulting fingerprint still delegates to the existing public OperationState manual-payload hash API.
- [x] Add Core Foundation delegation coverage; retain Supply Correction FIFO integration and execution-core tests that monkey-patch the private hash helper.
- [x] Keep the separate generic `di3Sha256JsonHex_()` CryptoServices implementation unchanged. The possible duplicate low-level SHA-256 implementation remains a separate consolidation decision; this facade migration does not claim global hash centralization.

Fresh AST totals: **307** cross-module private call edges, **129** helper targets, **35** caller files and **131** file pairs. This is 6 fewer private cross-module edges than S6h and a cumulative reduction of **1,447** from the original 1,754 baseline (**82.5%**). AST confirms zero remaining cross-module calls to `di3BuildOperationPayloadHash_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1996](https://github.com/brusvv/dots_inventory-/actions/runs/47611067224) — PASS.
- [Package Build #2529](https://github.com/brusvv/dots_inventory-/actions/runs/47611067205) — PASS.
- [Release Pipeline #2585](https://github.com/brusvv/dots_inventory-/actions/runs/47611067194) — PASS.
- AST artifact: `15971086922`; production candidate artifact: `15970654404`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3FindSupplyByNumber_` (6 cross-module calls; owned by SupplyRepository). Review normalization, exact/partial matching, duplicate handling, physical row metadata and callers before exposing a public facade.

## S6j — SupplyDomain public supply-number lookup API (2026-12-06)

**Verified source/test HEAD:** `5e7b5c05891dda389e5bfcbc0febf36b86520d60`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindSupplyByNumber(supplyNumber)` as the public SupplyDomain facade; retain `di3FindSupplyByNumber_()` as the private implementation and same-module helper.
- [x] Replace all 6 cross-module calls across SupplyReceiving (3), SupplyFormLifecycle (1) and SupplyFullEdit (2). Same-module implementation details remain private.
- [x] Preserve exact lookup semantics: pass the supplied key unchanged to the private helper; the helper stringifies it using the existing `String(supplyNumber || "")` rule, performs the existing first-match lookup in `V3_Supplies` by column 1, returns `null` if missing, maps the row through the existing schema, and preserves physical `row_number`. No implicit trim, duplicate detection or new normalization was introduced.
- [x] Add Core Foundation delegation coverage asserting that the exact input value, including surrounding whitespace, reaches the private implementation.

Fresh AST totals: **301** cross-module private call edges, **128** helper targets, **35** caller files and **131** file pairs. This is 6 fewer private cross-module edges than S6i and a cumulative reduction of **1,453** from the original 1,754 baseline (**82.8%**). AST confirms zero remaining cross-module calls to `di3FindSupplyByNumber_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1997](https://github.com/brusvv/dots_inventory-/actions/runs/47615363270) — PASS.
- [Package Build #2531](https://github.com/brusvv/dots_inventory-/actions/runs/47615363318) — PASS.
- [Release Pipeline #2587](https://github.com/brusvv/dots_inventory-/actions/runs/47615363248) — PASS.
- AST artifact: `15972579940`; production candidate artifact: `15973460953`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetPendingStockOperations_` (6 cross-module calls; owned by OperationState). Review status filtering, operation ordering, journal read semantics and callers before exposing a public facade.

## S6k — OperationState public pending-stock-operation projection API (2026-12-06)

**Verified source/test HEAD:** `cfab626da64a0fe84f476690a84745583b94222b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetPendingStockOperations()` as the public OperationState facade; retain `di3GetPendingStockOperations_()` as the private implementation. The same-module fail-closed assertion continues to call the private helper.
- [x] Replace all 6 cross-module calls across StockCore (2), WarehouseViews (2), IncrementalFifo (1) and BackupRestore (1).
- [x] Preserve the existing fixed operation-type allowlist, TextFinder status selection (`PREPARED`, `RETRYABLE`, `QUARANTINED`), sheet-order projection and returned fields. No sorting, status expansion, caching or filtering changes were introduced.
- [x] Add Core Foundation delegation coverage and update the Warehouse Dashboard source-contract assertion to the public API.

Fresh AST totals: **295** cross-module private call edges, **127** helper targets, **35** caller files and **127** file pairs. This is 6 fewer private cross-module edges than S6j and a cumulative reduction of **1,459** from the original 1,754 baseline (**83.2%**). AST confirms zero remaining cross-module calls to `di3GetPendingStockOperations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1998](https://github.com/brusvv/dots_inventory-/actions/runs/47615564772) — PASS.
- [Package Build #2533](https://github.com/brusvv/dots_inventory-/actions/runs/47615564738) — PASS.
- [Release Pipeline #2589](https://github.com/brusvv/dots_inventory-/actions/runs/47615564725) — PASS.
- AST artifact: `15972764519`; production candidate artifact: `15973103144`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetTargetGrossMargin_` (6 cross-module calls; owned by SettingsRepository). Review settings fallback, parsing/validation, effective default and callers before exposing a public facade.

## S6l — SettingsRepository public target gross-margin API (2026-12-06)

**Verified source/test HEAD:** `0b8c7c0b2444ea8f47e4dbd7d223caea68cfd148`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetTargetGrossMargin()` as the public SettingsRepository facade; retain `di3GetTargetGrossMargin_()` as the private implementation.
- [x] Replace all 6 cross-module calls across StockCore (1), ProductCatalog (1) and WarehouseViews (4). Update ProductCatalog's optional-dependency guard to check the public facade; keep the existing 0.30 fallback when the facade is unavailable.
- [x] Preserve settings precedence and validation: a non-empty Settings value is parsed and invalid configured values throw; otherwise the legacy `Склад!B10` fallback is used, with the existing default margin for absent/invalid legacy values. No migration or settings writes were introduced.
- [x] Add Core Foundation delegation coverage. Retain the System Safety UX assertion against the private owner implementation because that test verifies its Settings repository and legacy fallback responsibilities.

Fresh AST totals: **289** cross-module private call edges, **126** helper targets, **35** caller files and **125** file pairs. This is 6 fewer private cross-module edges than S6k and a cumulative reduction of **1,465** from the original 1,754 baseline (**83.5%**). AST confirms zero remaining cross-module calls to `di3GetTargetGrossMargin_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1999](https://github.com/brusvv/dots_inventory-/actions/runs/47615721712) — PASS.
- [Package Build #2535](https://github.com/brusvv/dots_inventory-/actions/runs/47615721734) — PASS.
- [Release Pipeline #2591](https://github.com/brusvv/dots_inventory-/actions/runs/47615721718) — PASS.
- AST artifact: `15973775459`; production candidate artifact: `15973471577`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3NormalizeDiameter_` (6 cross-module calls; owned by ProductCatalog). Review accepted numeric/string formats, decimal separator and text preservation before exposing a public facade.

## S6m — ProductIdentity public diameter normalization API (2026-12-06)

**Verified source/test HEAD:** `498cdd8351202bd2e5e9074334dc56898f5c94c9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeDiameter(value, displayValue)` as the public ProductIdentity facade; retain `di3NormalizeDiameter_()` as the private implementation and same-module helper for identity-key and product-label construction.
- [x] Replace all 6 cross-module calls across ProductsRepository (1), StockCore (1), ProductCatalog (3) and ProductCatalogEntrypoints (1).
- [x] Preserve date-coercion detection, display-value precedence, text normalization, comma-to-dot conversion, optional `мм` suffix removal, numeric rounding to four decimal places and nonnumeric identity-part normalization. The return shape remains `{ value, invalidDate }`; invalid date-like inputs still return an empty value with `invalidDate: true`.
- [x] Add Core Foundation delegation coverage asserting both inputs pass through unchanged. Existing tests that exercise the private normalizer directly remain valid.

Fresh AST totals: **283** cross-module private call edges, **125** helper targets, **35** caller files and **125** file pairs. This is 6 fewer private cross-module edges than S6l and a cumulative reduction of **1,471** from the original 1,754 baseline (**83.9%**). AST confirms zero remaining cross-module calls to `di3NormalizeDiameter_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2000](https://github.com/brusvv/dots_inventory-/actions/runs/47615948167) — PASS.
- [Package Build #2537](https://github.com/brusvv/dots_inventory-/actions/runs/47615948164) — PASS.
- [Release Pipeline #2593](https://github.com/brusvv/dots_inventory-/actions/runs/47615948203) — PASS.
- AST artifact: `15973128745`; production candidate artifact: `15972984530`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RegisterPreparedOperation_` (6 cross-module calls; owned by OperationExecutor). This is a write-critical idempotency boundary: review immutable payload verification, duplicate-key behavior, durable payload-before-PREPARED ordering, read-back confirmation and test monkey-patches before exposing a public facade.

## S6n — OperationExecutor public prepared-operation registration API (2026-12-06)

**Verified source/test HEAD:** `f6802b1c3661587ce31887720644e1ca23b36f33`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RegisterPreparedOperation(spec)` as the public OperationExecutor facade; retain `di3RegisterPreparedOperation_()` as the private implementation and owner-local test seam.
- [x] Replace all 6 cross-module calls across StockCore, SupplyReceiving, OrderDomain, OrderWorkflow, SupplyFullEdit and SupplyCorrectionOperation.
- [x] Preserve the idempotency boundary exactly: required key/type/document fields, object payload requirement, optional hash-payload source, duplicate-key rejection, operation/document identity checks, payload-hash match, immutable-payload read-back, payload-before-PREPARED write order, row read-back verification and existing operation-record return shape.
- [x] Keep direct private-helper tests in Supply Correction execution-core coverage unchanged; add Core Foundation delegation coverage for exact spec identity and return passthrough.

Fresh AST totals: **277** cross-module private call edges, **124** helper targets, **35** caller files and **120** file pairs. This is 6 fewer private cross-module edges than S6m and a cumulative reduction of **1,477** from the original 1,754 baseline (**84.2%**). AST confirms zero remaining cross-module calls to `di3RegisterPreparedOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2001](https://github.com/brusvv/dots_inventory-/actions/runs/47616152095) — PASS.
- [Package Build #2539](https://github.com/brusvv/dots_inventory-/actions/runs/47616152013) — PASS.
- [Release Pipeline #2595](https://github.com/brusvv/dots_inventory-/actions/runs/47616152057) — PASS.
- AST artifact: `15973382644`; production candidate artifact: `15973756306`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3SetOperationStatus_` (6 cross-module calls; owned by OperationState). Review status-envelope fields, read-modify-write semantics, read-back confirmation, error propagation and caller expectations before exposing a public facade.

## S6o — OperationState public verified status-envelope writer API (2026-12-06)

**Verified source/test HEAD:** `ab7516a1daff72d4b5a328ca4f5851a3f4bc24a0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SetOperationStatus(operationRowNumber, status, committedAt, errorText)` as the public OperationState facade; retain `di3SetOperationStatus_()` as the private implementation.
- [x] Replace all 6 cross-module calls in OperationExecutor. Owner-local OperationState code and test harnesses that deliberately capture/monkey-patch the private helper remain unchanged; the facade dynamically delegates to the private implementation so those seams continue to work.
- [x] Preserve row-number validation, the single status-envelope read-modify-write, retention of payload hash/started_at/actor fields, committedAt/error placement, complete read-back comparison (including Date normalization), and existing failure propagation. No status transition policy or lock semantics were changed.
- [x] Add Core Foundation delegation coverage asserting all four arguments and return passthrough.

Fresh AST totals: **271** cross-module private call edges, **123** helper targets, **35** caller files and **119** file pairs. This is 6 fewer private cross-module edges than S6n and a cumulative reduction of **1,483** from the original 1,754 baseline (**84.5%**). AST confirms zero remaining cross-module calls to `di3SetOperationStatus_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2002](https://github.com/brusvv/dots_inventory-/actions/runs/47616325984) — PASS.
- [Package Build #2541](https://github.com/brusvv/dots_inventory-/actions/runs/47616325897) — PASS.
- [Release Pipeline #2597](https://github.com/brusvv/dots_inventory-/actions/runs/47616325918) — PASS.
- AST artifact: `15973233227`; production candidate artifact: `15974080168`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3AssertSupplyCorrectionFifoProjectionCurrent_` (5 cross-module calls; owned by SupplyCorrectionFifoPreview). Review snapshot version/hash comparison, stale-projection failure semantics and callers before exposing a public facade.

## S6p — SupplyCorrectionFifoIntegration public FIFO projection consistency guard (2026-12-06)

**Verified source/test HEAD:** `6c43c45405b54cb242820c533390a58ebb353069`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertSupplyCorrectionFifoProjectionCurrent(effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private guard implementation and direct private-helper tests.
- [x] Replace all 5 cross-module calls in StockCore.
- [x] Preserve backward compatibility for empty relation maps, the existing fingerprint read from AppMeta, exact fingerprint comparison and fail-closed error when correction relations exist but the FIFO projection has not been rebuilt. No projection rebuild or mutation is performed by this guard.
- [x] Add Core Foundation delegation coverage for the exact effective-map object and boolean result.

Fresh AST totals: **266** cross-module private call edges, **122** helper targets, **35** caller files and **119** file pairs. This is 5 fewer private cross-module edges than S6o and a cumulative reduction of **1,488** from the original 1,754 baseline (**84.8%**). AST confirms zero remaining cross-module calls to `di3AssertSupplyCorrectionFifoProjectionCurrent_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2003](https://github.com/brusvv/dots_inventory-/actions/runs/47616485893) — PASS.
- [Package Build #2543](https://github.com/brusvv/dots_inventory-/actions/runs/47616485866) — PASS.
- [Release Pipeline #2599](https://github.com/brusvv/dots_inventory-/actions/runs/47616486133) — PASS.
- AST artifact: `15973911379`; production candidate artifact: `15974005775`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildEffectiveDateTime_` (5 cross-module calls; owned by SchemaRegistry). Review local date/time parsing, timezone assumptions, validation and the distinction between calendar dates and effective timestamps before exposing a public facade.

## S6q — SchemaRegistry public effective date/time builder API (2026-12-06)

**Verified source/test HEAD:** `49f58458f816b62fa49c5466f43603266ea89ae9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD after correcting the Supply Workspace UX source-contract assertion to expect the public facade.

- [x] Add `di3BuildEffectiveDateTime(dateValue, timeValue, label)` as the public SchemaRegistry facade; retain `di3BuildEffectiveDateTime_()` as the private implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), SupplyDomain (1), SupplyReceiving (1) and OrderWorkspace (2).
- [x] Preserve strict Date-object validation, mandatory 24-hour `HH:mm` input, configured timezone formatting/parsing, rejection of nonexistent local times (including DST gaps), exact round-trip validation and zeroed seconds/milliseconds.
- [x] Add Core Foundation delegation coverage. Keep the private-helper behavioral tests in OrderTests unchanged; update source-contract assertions for cross-module callers while retaining owner-local private implementation assertions.
- [x] Correct the UX test assertion that verifies SupplyDomain's dependency: `di3ReadSupplyStageDateTime_()` now calls the public SchemaRegistry facade.

Fresh AST totals: **261** cross-module private call edges, **121** helper targets, **35** caller files and **116** file pairs. This is 5 fewer private cross-module edges than S6p and a cumulative reduction of **1,493** from the original 1,754 baseline (**85.1%**). AST confirms zero remaining cross-module calls to `di3BuildEffectiveDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2005](https://github.com/brusvv/dots_inventory-/actions/runs/47616785398) — PASS.
- [Package Build #2546](https://github.com/brusvv/dots_inventory-/actions/runs/47616785407) — PASS.
- [Release Pipeline #2602](https://github.com/brusvv/dots_inventory-/actions/runs/47616785401) — PASS.
- AST artifact: `15973463627`; production candidate artifact: `15973463624`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.
**Next bounded candidate for audit:** `di3BuildFifoReplayPlan_` (5 cross-module calls; owned by IncrementalFifo). Review event ordering, movement/lot inputs, projection-only behavior, returned plan shape and all callers before exposing a public facade.

## S6r — FifoReplayCore public deterministic FIFO planner API (2026-12-06)

**Verified source/test HEAD:** `0154d1aa2bf35070b8bc35c13ef7e5a241417fdf`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildFifoReplayPlan(ledgerRows, detailRows, lotRows, cutoff)` as the public FifoReplayCore facade; retain `di3BuildFifoReplayPlan_()` as the private implementation and owner-local test seam.
- [x] Replace all 5 cross-module calls across IncrementalFifo (3) and SupplyCorrectionFifoPreview (2).
- [x] Preserve deterministic pure replay semantics: detail/lot identity validation, source-row integrity checks, cutoff filtering, event and lot ordering, correction-inherited FIFO tie-break identities, allocation/cost calculations and the existing replay-plan shape. No persistence or orchestration was added to the pure core.
- [x] Add Core Foundation delegation coverage for all four inputs and result passthrough. Keep direct private-helper behavior tests and test harness monkey-patches unchanged; the public facade delegates dynamically to the private implementation.

Fresh AST totals: **256** cross-module private call edges, **120** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6q and a cumulative reduction of **1,498** from the original 1,754 baseline (**85.4%**). AST confirms zero remaining cross-module calls to `di3BuildFifoReplayPlan_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2006](https://github.com/brusvv/dots_inventory-/actions/runs/47616997236) — PASS.
- [Package Build #2548](https://github.com/brusvv/dots_inventory-/actions/runs/47616997245) — PASS.
- [Release Pipeline #2604](https://github.com/brusvv/dots_inventory-/actions/runs/47616997246) — PASS.
- AST artifact: `15973692083`; production candidate artifact: `15973183622`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOptionalNonnegativeNumberValidation_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6s — MenuAndFilterUtils public optional nonnegative validation API (2026-12-06)

**Verified source/test HEAD:** `76b872153d88fc67deb60c51c66b137a4eb5bc18`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS on this exact HEAD.

- [x] Add `di3BuildOptionalNonnegativeNumberValidation(maxValue)` as the public MenuAndFilterUtils facade; retain the private builder implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), ProductCatalog (1), SupplyDomain (1) and OrderWorkspace (2).
- [x] Preserve the existing default maximum of 1,000,000,000, numeric coercion, rejection of non-finite/negative limits, and the same Google Sheets validation rule (`requireNumberBetween(0, limit)`, invalid values disallowed). No field-specific limits or new normalization were introduced.
- [x] Add Core Foundation delegation coverage asserting the exact maximum argument and return passthrough.

Fresh AST totals: **251** cross-module private call edges, **119** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6r and a cumulative reduction of **1,503** from the original 1,754 baseline (**85.7%**). AST confirms zero remaining cross-module calls to `di3BuildOptionalNonnegativeNumberValidation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2007](https://github.com/brusvv/dots_inventory-/actions/runs/47617206865) — PASS.
- [Package Build #2550](https://github.com/brusvv/dots_inventory-/actions/runs/47617206883) — PASS.
- [Release Pipeline #2606](https://github.com/brusvv/dots_inventory-/actions/runs/47617206860) — PASS.
- [GitHub branch selector #253](https://github.com/brusvv/dots_inventory-/actions/runs/47617206911) — PASS.
- AST artifact: `15973957535`; production candidate artifact: `15973409551`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOptionalPositiveIntegerValidation_` (5 cross-module calls; owned by MenuAndFilterUtils). Review cell-reference normalization, integer bounds, default maximum, formula-separator handling and callers before exposing a public facade.

## S6t — MenuAndFilterUtils public optional positive-integer validation API (2026-12-06)

**Verified source/test HEAD:** `fca22841eb2b42afe1de771b9b8b98916aa1a5e6`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS on this exact HEAD.

- [x] Add `di3BuildOptionalPositiveIntegerValidation(cellA1, maxValue)` as the public MenuAndFilterUtils facade; retain the private builder implementation.
- [x] Replace all 5 cross-module calls across ProductCatalog (1), SupplyDomain (2) and OrderWorkspace (2).
- [x] Preserve cell-reference trim/uppercase normalization and strict A1 validation, default maximum of 100,000,000, positive integer bound validation, locale-aware formula argument separator and the optional-cell formula contract (`OR(cell="", AND(ISNUMBER(cell), cell=INT(cell), cell>=1, cell<=limit))`). Invalid values remain disallowed.
- [x] Add Core Foundation delegation coverage asserting both inputs and return passthrough.

Fresh AST totals: **246** cross-module private call edges, **118** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6s and a cumulative reduction of **1,508** from the original 1,754 baseline (**86.0%**). AST confirms zero remaining cross-module calls to `di3BuildOptionalPositiveIntegerValidation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2008](https://github.com/brusvv/dots_inventory-/actions/runs/47617412327) — PASS.
- [Package Build #2552](https://github.com/brusvv/dots_inventory-/actions/runs/47617412334) — PASS.
- [Release Pipeline #2608](https://github.com/brusvv/dots_inventory-/actions/runs/47617412431) — PASS.
- [GitHub branch selector #254](https://github.com/brusvv/dots_inventory-/actions/runs/47617412404) — PASS.
- AST artifact: `15973464930`; production candidate artifact: `15974077309`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildSupplyFinancialPlan_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6u — SupplyDomain public supply financial-plan API (2026-12-06)

**Verified source/test HEAD:** `22dbd8b6d8992f582a2846d94127278f4ce549e3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyFinancialPlan(input)` as the public SupplyDomain facade; retain `di3BuildSupplyFinancialPlan_()` as the private implementation and same-module helper.
- [x] Replace all 5 cross-module calls across HistoricalSupply (1), SupplyFullEdit (3) and SupplyCorrectionOperation (1).
- [x] Preserve the normalized draft contract: required lines and product/pack identity, integer pack quantities, nonnegative purchase prices, duplicate product/pack rejection, cents-based discount and shipping allocation, seller/partner discount caps, line-level final costs, totals and currency fallback. No pricing, allocation or rounding rules were changed.
- [x] Add Core Foundation delegation coverage asserting the exact input object and return passthrough. Keep direct private-helper behavior tests in SupplyFullEdit tests unchanged.

Fresh AST totals: **241** cross-module private call edges, **117** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6t and a cumulative reduction of **1,513** from the original 1,754 baseline (**86.3%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyFinancialPlan_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2009](https://github.com/brusvv/dots_inventory-/actions/runs/47617700683) — PASS.
- [Package Build #2554](https://github.com/brusvv/dots_inventory-/actions/runs/47617700613) — PASS.
- [Release Pipeline #2610](https://github.com/brusvv/dots_inventory-/actions/runs/47617700406) — PASS.
- AST artifact: `15973789383`; production candidate artifact: `15973938542`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3EnsureProductPublicCodes_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6v — StockCore public product-code ensure API (2026-12-06)

**Verified source/test HEAD:** `61cfc61bb3cf7ef88bb34de1d548f3f6eb71e0ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureProductPublicCodes()` as the public StockCore facade; retain `di3EnsureProductPublicCodes_()` as the private implementation and test seam.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), ProductCatalog (2), SupplyDomain (1) and OrderWorkspace (1).
- [x] Preserve the lock boundary, no-op behavior when required sheets are absent, duplicate product/code validation, existing PRD sequence discovery, deterministic sequential code allocation, append-only behavior and `{ added }` result. No code reassignment or product-row mutation was introduced.
- [x] Add Core Foundation delegation coverage. The read-only product option-index test continues to monkey-patch the private helper; the public facade dynamically delegates to it, preserving the existing test seam and skip behavior.

Fresh AST totals: **236** cross-module private call edges, **116** helper targets, **35** caller files and **114** file pairs. This is 5 fewer private cross-module edges than S6u and a cumulative reduction of **1,518** from the original 1,754 baseline (**86.5%**). AST confirms zero remaining cross-module calls to `di3EnsureProductPublicCodes_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2010](https://github.com/brusvv/dots_inventory-/actions/runs/47617940865) — PASS.
- [Package Build #2556](https://github.com/brusvv/dots_inventory-/actions/runs/47617940883) — PASS.
- [Release Pipeline #2612](https://github.com/brusvv/dots_inventory-/actions/runs/47617940957) — PASS.
- AST artifact: `15974192373`; production candidate artifact: `15974127660`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ListActiveProductsForWarehouse_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6w — StockCore public active warehouse-products API (2026-12-06)

**Verified source/test HEAD:** `8cc16f0c31ffe0de37782d05706f9a8bc45da68e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ListActiveProductsForWarehouse()` as the public StockCore facade; retain `di3ListActiveProductsForWarehouse_()` as the private implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (3), SupplyDomain (1) and OrderWorkspace (1).
- [x] Preserve the existing repository-backed full product list, Russian-locale label sorting, and active filter semantics (`active !== false` and string `"false"` excluded). No caching, reordering or inactive-product handling changes were introduced.
- [x] Add Core Foundation delegation coverage asserting the returned ordered-list reference and call count.

Fresh AST totals: **231** cross-module private call edges, **115** helper targets, **35** caller files and **112** file pairs. This is 5 fewer private cross-module edges than S6v and a cumulative reduction of **1,523** from the original 1,754 baseline (**86.8%**). AST confirms zero remaining cross-module calls to `di3ListActiveProductsForWarehouse_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2011](https://github.com/brusvv/dots_inventory-/actions/runs/47618157871) — PASS.
- [Package Build #2558](https://github.com/brusvv/dots_inventory-/actions/runs/47618157873) — PASS.
- [Release Pipeline #2614](https://github.com/brusvv/dots_inventory-/actions/runs/47618157877) — PASS.
- AST artifact: `15974317555`; production candidate artifact: `15974606011`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3PreflightFifoForProductsScoped_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6x — IncrementalFifo public scoped preflight API (2026-12-06)

**Verified source/test HEAD:** `a1083d7ea0a9ae6a13e9b835280106d7f0fc91de`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3PreflightFifoForProductsScoped(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds)` as the public IncrementalFifo facade; retain the private implementation.
- [x] Replace all 5 cross-module calls across SupplyReceiving (1) and OrderWorkflow (4).
- [x] Preserve the read-only scoped preflight contract: derive the affected product set from explicit IDs and candidate ledger rows; read only those products' histories and active projections; preserve physical row metadata; append candidate rows only to in-memory inputs; include correction-aware overlays when relations exist; and validate tail or full product replay without persisting FIFO state.
- [x] Add Core Foundation delegation coverage asserting all four inputs and result passthrough. No existing test monkey-patches or source-contract assertions required changes.

Fresh AST totals: **226** cross-module private call edges, **114** helper targets, **35** caller files and **112** file pairs. This is 5 fewer private cross-module edges than S6w and a cumulative reduction of **1,528** from the original 1,754 baseline (**87.1%**). AST confirms zero remaining cross-module calls to `di3PreflightFifoForProductsScoped_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2012](https://github.com/brusvv/dots_inventory-/actions/runs/47618393003) — PASS.
- [Package Build #2560](https://github.com/brusvv/dots_inventory-/actions/runs/47618393060) — PASS.
- [Release Pipeline #2616](https://github.com/brusvv/dots_inventory-/actions/runs/47618392982) — PASS.
- AST artifact: `15974128452`; production candidate artifact: `15974765927`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadTableColumnValues_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6y — SchemaRegistry public single-column table reader API (2026-12-06)

**Verified source/test HEAD:** `b50dd74a8832a148fefccc18139dee7fc194daed`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadTableColumnValues(sheetName, columnIndexZeroBased)` as the public SchemaRegistry facade; retain `di3ReadTableColumnValues_()` as the private implementation.
- [x] Replace all 5 cross-module calls across SupplyDomain (1), OrderDomain (1), OrderWorkflow (1) and SupplyCorrectionRelations (2).
- [x] Preserve schema-name validation, integer zero-based column bounds, sheet-not-found behavior, empty result when the table has no data rows, and the original column values in physical sheet order. No row projection, sorting, coercion or caching was added.
- [x] Add Core Foundation delegation coverage asserting the exact table name, zero-based index and return passthrough.

Fresh AST totals: **221** cross-module private call edges, **113** helper targets, **34** caller files and **108** file pairs. This is 5 fewer private cross-module edges than S6x and a cumulative reduction of **1,533** from the original 1,754 baseline (**87.4%**). AST confirms zero remaining cross-module calls to `di3ReadTableColumnValues_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2013](https://github.com/brusvv/dots_inventory-/actions/runs/47618637461) — PASS.
- [Package Build #2562](https://github.com/brusvv/dots_inventory-/actions/runs/47618637408) — PASS.
- [Release Pipeline #2618](https://github.com/brusvv/dots_inventory-/actions/runs/47618637407) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6z — DateTimeCore public effective date/time splitter API (2026-12-06)

**Verified source/test HEAD:** `848124f63dda3014e429d71f41675e1e038c59cd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SplitEffectiveDateTime(value, label)` as the public DateTimeCore facade; retain `di3SplitEffectiveDateTime_()` as the private implementation and same-module helper.
- [x] Replace all 5 cross-module calls across WarehouseManager (3) and SupplyDomain (2). The same-module register-input parser continues to use the private helper.
- [x] Preserve strict date conversion, configured-timezone calendar-date extraction, noon normalization of the date component, and `HH:mm` display-time extraction. The facade introduces no timezone conversion or date mutation of its own.
- [x] Add Core Foundation delegation coverage for the exact value and label. Existing register effective-input tests continue to verify the private helper's availability.

Fresh AST totals: **216** cross-module private call edges, **112** helper targets, **34** caller files and **106** file pairs. This is 5 fewer private cross-module edges than S6y and a cumulative reduction of **1,538** from the original 1,754 baseline (**87.7%**). AST confirms zero remaining cross-module calls to `di3SplitEffectiveDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2014](https://github.com/brusvv/dots_inventory-/actions/runs/47622885275) — PASS.
- [Package Build #2563](https://github.com/brusvv/dots_inventory-/actions/runs/47622885272) — PASS.
- [Release Pipeline #2619](https://github.com/brusvv/dots_inventory-/actions/runs/47622885265) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6aa — OrderWorkspaceHooks public projection dispatcher API (2026-12-06)

**Verified source/test HEAD:** `e885aeeff3ca799afa27816671792c901e8b71dd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshOrderWorkspaceProjections(context)` as the public OrderWorkspaceHooks facade; retain `di3RefreshOrderWorkspaceProjections_()` as the private implementation.
- [x] Replace all 5 cross-module calls in OrderWorkflow.
- [x] Preserve the shared context object, lexicographically sorted hook-key execution order, callback invocation and result shape `{ executed, hook_keys }`. No per-hook error isolation was added; an exception continues to propagate and stop the dispatch as before.
- [x] Add Core Foundation delegation coverage. Update the Catalog/Order UX dispatch test to exercise the public API; retain the hook registry and callback assertions.

Fresh AST totals: **211** cross-module private call edges, **111** helper targets, **34** caller files and **105** file pairs. This is 5 fewer private cross-module edges than S6z and a cumulative reduction of **1,543** from the original 1,754 baseline (**88.0%**). AST confirms zero remaining cross-module calls to `di3RefreshOrderWorkspaceProjections_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2015](https://github.com/brusvv/dots_inventory-/actions/runs/47622999967) — PASS.
- [Package Build #2564](https://github.com/brusvv/dots_inventory-/actions/runs/47622999961) — PASS.
- [Release Pipeline #2620](https://github.com/brusvv/dots_inventory-/actions/runs/47622999930) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6ab — WarehouseViews public post-commit refresh API (2026-12-06)

**Verified source/test HEAD:** `070271be861eea1423ff3edb5277009094f8eb27`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshWarehouseViewsAfterCommit(sourceLabel)` as the public WarehouseViews facade; retain `di3RefreshWarehouseViewsAfterCommit_()` as the private implementation.
- [x] Replace all 5 cross-module calls and optional-availability guards across WarehouseManager (1), SupplyReceiving (2), OrderWorkspace (1) and HistoricalSupply (1).
- [x] Preserve best-effort post-commit semantics: attempt `di3RefreshWarehouseViews()`; on failure, derive the same error message, attempt the existing toast using the supplied source label (or `Склад`), swallow toast failures, and return `{ refreshed: false, error }`. The refresh error does not roll back or reclassify the already-committed operation.
- [x] Add Core Foundation delegation coverage for the exact source label and result passthrough. No test suites monkey-patched or asserted the old private call sites.

Fresh AST totals: **206** cross-module private call edges, **110** helper targets, **34** caller files and **101** file pairs. This is 5 fewer private cross-module edges than S6aa and a cumulative reduction of **1,548** from the original 1,754 baseline (**88.3%**). AST confirms zero remaining cross-module calls to `di3RefreshWarehouseViewsAfterCommit_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2016](https://github.com/brusvv/dots_inventory-/actions/runs/47623142233) — PASS.
- [Package Build #2565](https://github.com/brusvv/dots_inventory-/actions/runs/47623142231) — PASS.
- [Release Pipeline #2621](https://github.com/brusvv/dots_inventory-/actions/runs/47623142225) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3RequireLedgerSequence_` (5 cross-module calls, IncrementalFifo owner) and `di3SupplyFullEditHash_` (5 calls, CryptoServices owner). Review their invariants and test seams before selecting the next migration.

## S6ac — IncrementalFifo public ledger-sequence validator API (2026-12-06)

**Verified source/test HEAD:** `14907078401ea1167d4598b979eb1529a1804d14`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RequireLedgerSequence(value, movementId)` as the public IncrementalFifo facade; retain `di3RequireLedgerSequence_()` as the private implementation.
- [x] Replace all 5 cross-module calls across StockCore (1), SupplyReceiving (1), OrderWorkflow (2) and SupplyCorrectionExecutionCore (1). Same-module IncrementalFifo code remains private.
- [x] Preserve coercion through `Number(value)`, the positive safe-integer requirement, the exact error message (including the existing `String(movementId || "")` fallback), and the numeric return value. No sequence allocation or ledger mutation was added to the validator.
- [x] Add Core Foundation delegation coverage asserting both original arguments and return passthrough. Keep the Supply Correction execution-core test that monkey-patches the private validator unchanged; the facade dynamically delegates to that seam.

Fresh AST totals: **201** cross-module private call edges, **109** helper targets, **34** caller files and **100** file pairs. This is 5 fewer private cross-module edges than S6ab and a cumulative reduction of **1,553** from the original 1,754 baseline (**88.5%**). AST confirms zero remaining cross-module calls to `di3RequireLedgerSequence_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2017](https://github.com/brusvv/dots_inventory-/actions/runs/47623416783) — PASS.
- [Package Build #2567](https://github.com/brusvv/dots_inventory-/actions/runs/47623416857) — PASS.
- [Release Pipeline #2623](https://github.com/brusvv/dots_inventory-/actions/runs/47623416785) — PASS.
- AST artifact: `15976496798`; production candidate artifact: `15976083246`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3SupplyFullEditHash_` (5 cross-module calls; owned by CryptoServices). Review its historical alias semantics, input serialization and existing test monkey-patches before deciding whether the public facade should expose this legacy name or a more generic hash API.

## S6ad — CryptoServices public JSON SHA-256 fingerprint API (2026-12-06)

**Verified source/test HEAD:** `111f1cc02eafb64c4103e34e58bcd329049146ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3Sha256JsonHex(value)` as the public CryptoServices facade; retain `di3Sha256JsonHex_()` as the private implementation.
- [x] Replace all 5 cross-module calls in SupplyCorrection (2) and SupplyCorrectionOperation (3), moving callers off the deprecated `di3SupplyFullEditHash_()` compatibility alias. The deprecated alias remains owner-local and delegates to the same implementation.
- [x] Preserve `JSON.stringify(value)` serialization without key sorting, UTF-8 SHA-256 digesting and lowercase two-digit hexadecimal output. No payload normalization or canonical key ordering was introduced.
- [x] Add Core Foundation delegation coverage asserting payload identity and return passthrough. Existing SupplyFullEdit tests that exercise the private SHA helper remain unchanged.
- [x] Keep OperationState's separate manual-operation payload hashing implementation unchanged. This API migration does not claim that all SHA-256 implementations have been consolidated.

Fresh AST totals: **196** cross-module private call edges, **108** helper targets, **33** caller files and **98** file pairs. This is 5 fewer private cross-module edges than S6ac and a cumulative reduction of **1,558** from the original 1,754 baseline (**88.8%**). AST confirms zero remaining cross-module calls to `di3SupplyFullEditHash_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2018](https://github.com/brusvv/dots_inventory-/actions/runs/47623606402) — PASS.
- [Package Build #2569](https://github.com/brusvv/dots_inventory-/actions/runs/47623606434) — PASS.
- [Release Pipeline #2625](https://github.com/brusvv/dots_inventory-/actions/runs/47623606406) — PASS.
- AST artifact: `15975654723`; production candidate artifact: `15977045050`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3AssertNoBackdatedMovementBeforeReturnedOrder_` (4 cross-module calls). Review the stock-ledger chronological guard, return-order lookup, inclusive/exclusive date boundary and failure behavior before selecting its owning module and public facade name.

## S6ae — StockCore public returned-order chronology guard API (2026-12-06)

**Verified source/test HEAD:** `ae0696a60e35b4e4cf07ba5de38194957745fad9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertNoBackdatedMovementBeforeReturnedOrder(productId, effectiveAt, operationLabel)` as the public StockCore facade; retain the private guard and owner-local calls.
- [x] Replace all 4 cross-module calls across SupplyReceiving (1) and OrderWorkflow (3). StockCore's own manual-stock and receipt-specific wrapper paths continue to use the private helper.
- [x] Preserve the early success result when order sheets are missing/empty; convert the candidate movement time with the existing strict date parser; consider only orders whose status is exactly `Возврат` and which have a dispatch timestamp; reject only when the proposed movement time is strictly earlier than the returned order's dispatch time; reject only when the same product occurs in one of those returned orders. Equal timestamps remain allowed.
- [x] Preserve the existing error wording and affected order-number list. No FIFO replay, order mutation, locking or chronology policy was added to the facade.
- [x] Add Core Foundation delegation coverage asserting all three original arguments and return passthrough. No existing test suite monkey-patched or asserted the old private call sites.

Fresh AST totals: **192** cross-module private call edges, **107** helper targets, **33** caller files and **98** file pairs. This is 4 fewer private cross-module edges than S6ad and a cumulative reduction of **1,562** from the original 1,754 baseline (**89.1%**). AST confirms zero remaining cross-module calls to `di3AssertNoBackdatedMovementBeforeReturnedOrder_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2019](https://github.com/brusvv/dots_inventory-/actions/runs/47623799115) — PASS.
- [Package Build #2571](https://github.com/brusvv/dots_inventory-/actions/runs/47623799125) — PASS.
- [Release Pipeline #2627](https://github.com/brusvv/dots_inventory-/actions/runs/47623799145) — PASS.
- AST artifact: `15976578161`; production candidate artifact: `15976916737`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3AssignLedgerSequencesToLines_` (4 cross-module calls; IncrementalFifo owner). Review its batch-size constraints, allocation locking, sequence assignment mutation and caller retry/idempotency boundaries before exposing a public facade.

## S6af — IncrementalFifo public ledger-sequence assignment API (2026-12-06)

**Verified source/test HEAD:** `2f6081402d5a9b87fd74af88d1ec9329b58c9ab0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssignLedgerSequencesToLines(lines)` as the public IncrementalFifo facade; retain `di3AssignLedgerSequencesToLines_()` as the private implementation.
- [x] Replace all 4 cross-module calls across StockCore (1), SupplyReceiving (1) and OrderWorkflow (2). Same-module IncrementalFifo allocation logic remains private.
- [x] Preserve the caller-owned ScriptLock contract: the facade does not acquire a lock. The private allocator still rejects calls outside the active ScriptLock, rejects empty/non-array line collections, validates the existing ledger sequence index and pending FIFO run state, guards the safe-integer upper bound, mutates each supplied line with its assigned sequence, and returns the assigned sequence array.
- [x] Add Core Foundation delegation coverage asserting the exact lines-array identity and return passthrough. No existing test suite directly referenced or monkey-patched the private assignment helper.

Fresh AST totals: **188** cross-module private call edges, **106** helper targets, **33** caller files and **96** file pairs. This is 4 fewer private cross-module edges than S6ae and a cumulative reduction of **1,566** from the original 1,754 baseline (**89.3%**). AST confirms zero remaining cross-module calls to `di3AssignLedgerSequencesToLines_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2020](https://github.com/brusvv/dots_inventory-/actions/runs/47624009510) — PASS.
- [Package Build #2573](https://github.com/brusvv/dots_inventory-/actions/runs/47624009494) — PASS.
- [Release Pipeline #2629](https://github.com/brusvv/dots_inventory-/actions/runs/47624009593) — PASS.
- AST artifact: `15976668058`; production candidate artifact: `15977041344`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3BuildSupplyCorrectionTargetLotRemainingMap_` and `di3GetOrderItems_` (4 cross-module calls each). Review correction lot valuation/remaining-quantity semantics and order-item row projection/ordering respectively before selecting the next migration.

## S6ag — OrderDomain public order-items repository API (2026-12-06)

**Verified source/test HEAD:** `2776b23d4128ee25402c956291b57a591cc7356b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOrderItems(orderId)` as the public OrderDomain facade; retain `di3GetOrderItems_()` as the private implementation and test seam.
- [x] Replace all 4 cross-module calls in OrderWorkflow.
- [x] Preserve the read from `V3_OrderItems` by the existing zero-based order-ID column, schema-header-to-record mapping, physical `row_number`, ascending numeric `line_no` sort and empty-array behavior. No row filtering, caching or mutation was introduced.
- [x] Add Core Foundation delegation coverage for the exact order ID and return passthrough. Keep OrderTests that monkey-patch the private loader unchanged; the public facade delegates dynamically so those seams remain effective.

Fresh AST totals: **184** cross-module private call edges, **105** helper targets, **33** caller files and **96** file pairs. This is 4 fewer private cross-module edges than S6af and a cumulative reduction of **1,570** from the original 1,754 baseline (**89.5%**). AST confirms zero remaining cross-module calls to `di3GetOrderItems_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2021](https://github.com/brusvv/dots_inventory-/actions/runs/47624178404) — PASS.
- [Package Build #2575](https://github.com/brusvv/dots_inventory-/actions/runs/47624178396) — PASS.
- [Release Pipeline #2631](https://github.com/brusvv/dots_inventory-/actions/runs/47624178447) — PASS.
- AST artifact: `15976702123`; production candidate artifact: `15976497906`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3BuildSupplyCorrectionTargetLotRemainingMap_` and `di3HydrateSupplyFullEditRow_` (4 cross-module calls each). Review correction FIFO lot remaining-quantity derivation and full-edit hydration/projection contracts before selecting the next migration.

## S6ah — SupplyCorrectionFifoIntegration public target-lot remaining-map API (2026-12-06)

**Verified source/test HEAD:** `946233928d34b1a0941fae94a4e3e014447e549e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionTargetLotRemainingMap(candidateRemainingLots, allLotRows, supersededMovementIds)` as the public SupplyCorrectionFifoIntegration facade; retain the private pure implementation.
- [x] Replace all 4 cross-module calls in IncrementalFifo, including the optional-facade availability check in FULL replay recovery.
- [x] Preserve the returned null-prototype lot-ID map; validate candidate lot IDs and nonnegative safe-integer remaining quantities; reject duplicate candidate lot IDs; set missing superseded physical lots to zero; reject any effective physical lot omitted by the candidate replay. No source rows are mutated.
- [x] Add Core Foundation delegation coverage for all three input identities and result passthrough. Keep the FIFO integration behavioral tests that call the private helper directly; update only the source-contract assertion to expect the public cross-module facade.
- [x] Update the focused FIFO runner with a dynamic optional facade adapter. It delegates to a test-provided private helper when present and reports the public facade as unavailable otherwise, preserving the runner's legacy optional-module fallback behavior.

Fresh AST totals: **180** cross-module private call edges, **104** helper targets, **33** caller files and **95** file pairs. This is 4 fewer private cross-module edges than S6ag and a cumulative reduction of **1,574** from the original 1,754 baseline (**89.7%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyCorrectionTargetLotRemainingMap_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2025](https://github.com/brusvv/dots_inventory-/actions/runs/47624632160) — PASS.
- [Package Build #2580](https://github.com/brusvv/dots_inventory-/actions/runs/47624632155) — PASS.
- [Release Pipeline #2634](https://github.com/brusvv/dots_inventory-/actions/runs/47624632164) — PASS.
- AST artifact: `15976643039`; production candidate artifact: `15977280837`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3HydrateSupplyFullEditRow_`, `di3InstallUnifiedEditTrigger_`, `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review their read/write boundaries, trigger lifecycle and form validation contracts before selecting the next migration.

## S6ai — SupplyFullEdit public row hydration API (2026-12-06)

**Verified source/test HEAD:** `08e998acf7a1001f105c49377ef0bd4a433e5c8e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3HydrateSupplyFullEditRow(row, kind)` as the public SupplyFullEdit facade; retain `di3HydrateSupplyFullEditRow_()` as the private implementation and owner-local call path.
- [x] Replace all 4 cross-module calls in SupplyCorrectionOperation.
- [x] Preserve defensive row copying via `slice()`; for `SUPPLY`, convert nonempty date fields at indexes 4, 5, 6, 7, 16, 17 and 18 to Date objects; for item rows, convert indexes 17 and 18. Empty/null values remain empty strings. No input-row mutation or additional date validation was introduced.
- [x] Add Core Foundation delegation coverage asserting the exact row-array identity, kind and return passthrough. No existing test suite directly referenced or monkey-patched the private hydrator.

Fresh AST totals: **176** cross-module private call edges, **103** helper targets, **33** caller files and **94** file pairs. This is 4 fewer private cross-module edges than S6ah and a cumulative reduction of **1,578** from the original 1,754 baseline (**90.0%**). AST confirms zero remaining cross-module calls to `di3HydrateSupplyFullEditRow_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2026](https://github.com/brusvv/dots_inventory-/actions/runs/47624860268) — PASS.
- [Package Build #2582](https://github.com/brusvv/dots_inventory-/actions/runs/47624860295) — PASS.
- [Release Pipeline #2636](https://github.com/brusvv/dots_inventory-/actions/runs/47624860307) — PASS.
- AST artifact: `15976749534`; production candidate artifact: `15977550430`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3InstallUnifiedEditTrigger_`, `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review trigger ownership/cleanup, numeric coercion and supply-form line resolution respectively before selecting the next migration.

## S6aj — TriggerLifecycle public unified edit-trigger installer API (2026-12-06)

**Verified source/test HEAD:** `651e2b2440b75cbf40659e9e412b32942f412265`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3InstallUnifiedEditTrigger()` as the public TriggerLifecycle facade; retain `di3InstallUnifiedEditTrigger_()` as the private implementation and owner-local compatibility alias.
- [x] Replace all 4 cross-module calls across WarehouseManager, ProductCatalog, SupplyDomain and FinanceDashboard.
- [x] Preserve no-op behavior when `ScriptApp` is unavailable; enumerate project triggers; retain one existing `di3UnifiedOnEdit` trigger; delete duplicate unified and legacy managed workspace triggers after enumeration; create the unified spreadsheet `onEdit` trigger only when no keeper exists; and return the same boolean result.
- [x] Add Core Foundation delegation coverage. Keep TriggerLifecycle tests that directly exercise the private installer for missing ScriptApp, stale-trigger cleanup and idempotent installation unchanged.

Fresh AST totals: **172** cross-module private call edges, **102** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6ai and a cumulative reduction of **1,582** from the original 1,754 baseline (**90.2%**). AST confirms zero remaining cross-module calls to `di3InstallUnifiedEditTrigger_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2027](https://github.com/brusvv/dots_inventory-/actions/runs/47625058013) — PASS.
- [Package Build #2584](https://github.com/brusvv/dots_inventory-/actions/runs/47625058020) — PASS.
- [Release Pipeline #2638](https://github.com/brusvv/dots_inventory-/actions/runs/47625058047) — PASS.
- AST artifact: `15976543803`; production candidate artifact: `15976548901`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, trigger installation in a live project or production deployment was performed.

**Next bounded candidates for audit:** `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review percent-input coercion/validation and the supply-form row-to-domain projection contract before selecting the next migration.

## S6ak — OrderDomain public percentage-cell normalizer API (2026-12-06)

**Verified source/test HEAD:** `828bb39e8aec1efb8b71846b70f56397e29247d3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeOrderPercentInput(value, numberFormat, fieldName)` as the public OrderDomain facade; retain `di3NormalizeOrderPercentInput_()` as the private implementation.
- [x] Replace all 4 cross-module calls in OrderWorkspace (commission and discount fields for standard orders and historical sales).
- [x] Preserve blank/null-to-zero handling, numeric coercion, rejection of non-finite/negative values, removal of quoted number-format literals before checking for native percent formatting, fraction passthrough for native percent cells, divide-by-100 for literal-percent cells, and the inclusive 0–100% bound. Keep the existing field-specific error wording.
- [x] Add Core Foundation delegation coverage asserting the exact value, number format and field label. Keep OrderTests that directly verify native-percent and literal-percent conversions through the private helper unchanged.

Fresh AST totals: **168** cross-module private call edges, **101** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6aj and a cumulative reduction of **1,586** from the original 1,754 baseline (**90.4%**). AST confirms zero remaining cross-module calls to `di3NormalizeOrderPercentInput_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2028](https://github.com/brusvv/dots_inventory-/actions/runs/47625239462) — PASS.
- [Package Build #2586](https://github.com/brusvv/dots_inventory-/actions/runs/47625239399) — PASS.
- [Release Pipeline #2640](https://github.com/brusvv/dots_inventory-/actions/runs/47625239404) — PASS.
- AST artifact: `15977113395`; production candidate artifact: `15976839983`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3ResolveSupplyFormLines_` (4 cross-module calls; SupplyDomain owner). Review its source row/field resolution, product/pack-variant identity handling, ordering and invalid-row behavior before exposing a public facade.

## S6al — SupplyDomain public supply-form line resolver API (2026-12-06)

**Verified source/test HEAD:** `e08723b63633188d328e7d2e79fd3336cf11c15d`. The initial source commit `c2d2129` exposed the facade and migrated callers; the first CI run identified three stale source-contract assertions in the full-edit tests. Those assertions were updated to verify the public API, and all CI gates then passed on the verified HEAD below.

- [x] Add `di3ResolveSupplyFormLines(createVariants, readOnlyCatalog, lineSnapshot)` as the public SupplyDomain facade; retain `di3ResolveSupplyFormLines_()` as the private implementation.
- [x] Replace all 4 cross-module calls across HistoricalSupply (1) and SupplyFullEdit (3). Same-module owner calls remain private.
- [x] Preserve the shared form/catalogue snapshot contract. Read-only preview resolves existing variants or preview IDs and does not create pack variants; materialization uses the supplied snapshot and creates missing variants only when explicitly requested. Preserve validation, line ordering and error behavior.
- [x] Add Core Foundation delegation coverage. Update the three full-edit source-contract assertions to follow the new public cross-module contract; keep direct tests of the private implementation intact.

Fresh AST totals: **164** cross-module private call edges, **100** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6ak and a cumulative reduction of **1,590** from the original 1,754 baseline (**90.6%**). AST confirms zero remaining cross-module calls to `di3ResolveSupplyFormLines_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact verified HEAD:
- [Apps Script Quality Gates #2030](https://github.com/brusvv/dots_inventory-/actions/runs/47628137891) — PASS.
- [Package Build #2589](https://github.com/brusvv/dots_inventory-/actions/runs/47628137861) — PASS.
- [Release Pipeline #2643](https://github.com/brusvv/dots_inventory-/actions/runs/47628137867) — PASS.
- AST artifact: `15978985479`; production candidate artifact: `15978870364`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

## S6am — ProductIdentity public product identity-key API (2026-12-06)

**Verified source/test HEAD:** `9ff06bfa120a572868055f651fed1f91a832c4f3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildIdentityKey(brand, model, diameter)` as the public ProductIdentity facade; retain `di3BuildIdentityKey_()` as the private implementation.
- [x] Replace all 3 cross-module calls in StockCore, ProductCatalog and ProductCatalogEntrypoints. Same-module ProductIdentity behavior remains private.
- [x] Preserve normalization and identity semantics: normalized brand/model, normalized diameter, mandatory non-empty brand, blank model as an explicit identity component, and the same JSON tuple serialization. No identity schema or matching behavior changed.
- [x] Add Core Foundation delegation coverage. Existing direct identity tests continue to exercise the private implementation's normalization, empty-model and missing-brand behavior.

Fresh AST totals: **161** cross-module private call edges, **99** helper targets, **33** caller files and **88** file pairs. This is 3 fewer private cross-module edges than S6al and a cumulative reduction of **1,593** from the original 1,754 baseline (**90.8%**). AST confirms zero remaining cross-module calls to `di3BuildIdentityKey_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2031](https://github.com/brusvv/dots_inventory-/actions/runs/47628389491) — PASS.
- [Package Build #2590](https://github.com/brusvv/dots_inventory-/actions/runs/47628389445) — PASS.
- [Release Pipeline #2644](https://github.com/brusvv/dots_inventory-/actions/runs/47628389447) — PASS.
- AST artifact: `15979115654`; production candidate artifact: `15978736840`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionEffectiveMovementMap_` (3 cross-module calls; owned by SupplyCorrectionRelations). It is a state-machine projection over relation events and Operations status, with duplicate-ID/sequence checks, ownership validation, lifecycle-transition guards, active supersession indexes and cycle detection. Before exposing a facade, verify its exact input row forms, include-operation exception and returned fingerprint contract; preserve the direct private-helper tests.

## S6an — SupplyCorrectionRelations public effective movement-map API (2026-12-06)

**Verified source/test HEAD:** `ca992509fc3a3a293f02e40b30caa4d6bcb53434`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionEffectiveMovementMap(relationRows, operationRows, options)` as the public SupplyCorrectionRelations facade; retain the private state-machine projection.
- [x] Replace all 3 cross-module calls: SupplyCorrectionFifoPreview (1) and SupplyCorrectionFifoIntegration (2). Same-module test calls to the private implementation remain intact.
- [x] Preserve accepted row shapes (raw value arrays or repository matches), operation ID uniqueness, relation event ID/sequence uniqueness, event-type validation, immutable relation metadata consistency, operation ownership/status checks, lifecycle-transition guards, include-operation exception for PREPARED/RETRYABLE recovery, supersession one-to-one indexes, replacement-chain cycle detection, sorted output and payload fingerprint.
- [x] Add Core Foundation delegation coverage; leave direct relation-state-machine tests in the FIFO integration suite against the private implementation.

Fresh AST totals: **158** cross-module private call edges, **98** helper targets, **32** caller files and **86** file pairs. This is 3 fewer private cross-module edges than S6am and a cumulative reduction of **1,596** from the original 1,754 baseline (**91.0%**). AST: 67 production modules, zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence:
- [Apps Script Quality Gates #2032](https://github.com/brusvv/dots_inventory-/actions/runs/47628583307) — PASS.
- [Package Build #2592](https://github.com/brusvv/dots_inventory-/actions/runs/47628583304) — PASS.
- [Release Pipeline #2646](https://github.com/brusvv/dots_inventory-/actions/runs/47628583321) — PASS.
- AST artifact: `15977659823`; production candidate artifact: `15977929157`.

## S6ao — OrderDomain public commission-split API (2026-12-06)

**Verified source/test HEAD:** `f9bb2e1835c0aa2d7bdcb5295e16adb08ecf9c40`. All three CI gates PASS.

- [x] Add `di3CalculateOrderCommissionSplit(goodsCents, discountCents, commissionCents, payer)` as the public OrderDomain facade; keep the private arithmetic implementation and same-module financial-plan call.
- [x] Replace all 3 cross-module calls: OrderWorkflow (1), FinanceDashboard (2).
- [x] Preserve integer-kopeck arithmetic and payer normalization. BUYER: buyer pays goods minus discount plus commission, seller receives goods minus discount. SELLER: buyer pays goods minus discount, seller receives goods minus discount minus commission. Unknown/blank payer continues to default to BUYER.
- [x] Add Core Foundation delegation coverage; existing order/finance tests continue to validate the downstream financial outcomes.

Fresh AST totals: **155** cross-module private call edges, **97** helper targets, **31** caller files and **85** file pairs; cumulative reduction **1,599 / 1,754 (91.1%)**. No duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs; all 67 production modules remain present.

CI: [Quality Gates #2033](https://github.com/brusvv/dots_inventory-/actions/runs/47628691735), [Package Build #2593](https://github.com/brusvv/dots_inventory-/actions/runs/47628691384), [Release Pipeline #2647](https://github.com/brusvv/dots_inventory-/actions/runs/47628691383) — all PASS. AST artifact `15978034160`; production candidate `15978089288`.

## S6ap — FifoReplayCore public deterministic event comparator API (2026-12-06)

**Verified source/test HEAD:** `984d68a02b55a9503d85377df11ccf7001b1e248`. All three CI gates PASS.

- [x] Add `di3FifoEventCompare(a, b)` as the public FifoReplayCore facade; keep the private comparator and its same-module replay sort call.
- [x] Replace all 3 cross-module calls in IncrementalFifo.
- [x] Preserve exact ordering: effective timestamp, then recorded timestamp, then `fifo_order_movement_id` falling back to immutable `movement_id`. This preserves correction replacement's inherited FIFO tie-break identity.
- [x] Add Core Foundation delegation coverage; retain direct private-comparator behavior tests in the correction/FIFO integration suite.

Fresh AST totals: **152** cross-module private call edges, **96** helper targets, **31** caller files and **84** file pairs; cumulative reduction **1,602 / 1,754 (91.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2034](https://github.com/brusvv/dots_inventory-/actions/runs/47628826904), [Package Build #2594](https://github.com/brusvv/dots_inventory-/actions/runs/47628826927), [Release Pipeline #2648](https://github.com/brusvv/dots_inventory-/actions/runs/47628826989) — all PASS. AST artifact `15979320174`; production candidate `15978369897`.

## S6aq — OrderDomain public business-date formatter API (2026-12-06)

**Verified source/test HEAD:** `9083958f5b7a8fd948816b681eceb3030d2d8902`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS.

- [x] Add `di3FormatBusinessDate(value)` as the public OrderDomain facade; retain the private formatter and same-module private parsing/hash paths.
- [x] Replace all 3 cross-module calls in OrderWorkflow, OrderWorkspace and SchemaVersioning.
- [x] Preserve configured-timezone formatting, strict `YYYY-MM-DD` string input, Utilities.parseDate/formatDate round-trip validation, invalid-Date rejection and exact existing errors. Date objects are formatted in the configured business timezone; no UTC conversion was introduced.
- [x] Add Core Foundation delegation coverage. Preserve the existing OrderTests monkey-patch of the private formatter; the facade continues to delegate through that seam.

Fresh AST totals: **149** cross-module private call edges, **95** helper targets, **31** caller files and **83** file pairs; cumulative reduction **1,605 / 1,754 (91.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2035](https://github.com/brusvv/dots_inventory-/actions/runs/47628942635), [Package Build #2595](https://github.com/brusvv/dots_inventory-/actions/runs/47628942698), [Release Pipeline #2649](https://github.com/brusvv/dots_inventory-/actions/runs/47628942672), [Branch Selector #255](https://github.com/brusvv/dots_inventory-/actions/runs/47628942678) — all PASS. AST artifact `15979012076`; production candidate `15978877322`.

## S6ar — OrderDomain public delivery-method catalogue API (2026-12-06)

**Verified source/test HEAD:** `1df721c3070e7cc178b4431526ca072887a093a1`. All three CI gates PASS.

- [x] Add `di3GetDeliveryMethodNames()` as the public OrderDomain facade; retain the private reader.
- [x] Replace all 3 cross-module calls in OrderWorkspace (setup summary, order form validation and historical-sale form validation).
- [x] Preserve read behavior: return an empty list when `V3_DeliveryMethods` is absent; otherwise read rows, include only nonblank active methods, sort by configured display order and return normalized names. No caching or data mutation added.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches the private reader.

Fresh AST totals: **146** cross-module private call edges, **94** helper targets, **31** caller files and **83** file pairs; cumulative reduction **1,608 / 1,754 (91.7%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2036](https://github.com/brusvv/dots_inventory-/actions/runs/47629091056), [Package Build #2596](https://github.com/brusvv/dots_inventory-/actions/runs/47629091057), [Release Pipeline #2650](https://github.com/brusvv/dots_inventory-/actions/runs/47629091038) — all PASS. AST artifact `15978522518`; production candidate `15978712124`.

## S6as — SupplyCorrectionFifoIntegration public superseded-lot filter API (2026-12-06)

**Verified source/test HEAD:** `457b12e71a41dd9a9008726e2743c3c3c0215835`. All three CI gates PASS.

- [x] Add `di3FilterSupplyCorrectionSupersededLotRows(lotRows, effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private filter.
- [x] Replace all 3 cross-module calls in StockCore valuation, inventory summary and FIFO valuation-history paths.
- [x] Preserve the read-only filter contract: derive a set from `effectiveMap.superseded_movement_ids`, filter only rows whose source movement ID is superseded, preserve input row order and all remaining row objects. No sorting, mutation or persistence introduced.
- [x] Add Core Foundation delegation coverage; keep direct behavior coverage in the correction FIFO integration tests.

Fresh AST totals: **143** cross-module private call edges, **93** helper targets, **31** caller files and **82** file pairs; cumulative reduction **1,611 / 1,754 (91.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2037](https://github.com/brusvv/dots_inventory-/actions/runs/47629209937), [Package Build #2597](https://github.com/brusvv/dots_inventory-/actions/runs/47629209842), [Release Pipeline #2651](https://github.com/brusvv/dots_inventory-/actions/runs/47629209924) — all PASS. AST artifact `15978443059`; production candidate `15979260733`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched in these stages.

**Next bounded candidate for audit:** `di3FindOrderByNumber_` (3 cross-module calls; owned by OrderDomain). Its current contract maps the first matching `V3_Orders` row by order number to schema-named fields, preserves physical `row_number`, and returns `null` when absent. Preserve the exact string conversion, first-match behavior and caller-specific trimming; inspect tests before adding the public facade.

## S6at — OrderDomain public order-number lookup API (2026-12-06)

**Verified source/test HEAD:** `0ff223ec78cae1f80fc5339d540b9941614b7b12`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindOrderByNumber(orderNumber)` as the public OrderDomain facade; retain `di3FindOrderByNumber_()` as the private implementation.
- [x] Replace all 3 cross-module calls: OrderWorkflow (2) and OrderWorkspace (1).
- [x] Preserve exact repository behavior: query `V3_Orders` column 1 using `String(orderNumber || "")`; return `null` when absent; map the first matching row through `DI3_TABLE_SCHEMAS.V3_Orders`; preserve physical `row_number`. No new trim, case-folding, duplicate check or normalization was added. Existing callers retain their own trim behavior.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **140** cross-module private call edges, **92** helper targets, **31** caller files and **82** file pairs; cumulative reduction **1,614 / 1,754 (92.0%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2038](https://github.com/brusvv/dots_inventory-/actions/runs/47629440395), [Package Build #2599](https://github.com/brusvv/dots_inventory-/actions/runs/47629440376), [Release Pipeline #2653](https://github.com/brusvv/dots_inventory-/actions/runs/47629440361) — all PASS. AST artifact `15978593833`; production candidate `15978958106`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3LoadProductById_` (3 cross-module calls; owned by ProductsRepository). It currently loads the full validated Products index, then returns `byId[String(productId)]` or `null`; preserve fresh-read semantics, duplicate/required-field validation and the returned schema-mapped record with `row_number`.

## S6au — ProductsRepository public product-by-ID lookup API (2026-12-06)

**Verified source/test HEAD:** `52bb2ce7b79de208c87cca0eaee323c9f648e643`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadProductById(productId)` as the public ProductsRepository facade; retain `di3LoadProductById_()` as the private implementation.
- [x] Replace all 3 cross-module calls: PackVariants (1), StockCore (2).
- [x] Preserve lookup behavior: load the full validated Products index, return `byId[String(productId)]` or `null`; retain schema-mapped product fields and physical `row_number`. This remains a fresh read per invocation; no cache or direct-row shortcut was introduced, so required-field and duplicate identity/product-ID validation still run.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **137** cross-module private call edges, **91** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,617 / 1,754 (92.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2039](https://github.com/brusvv/dots_inventory-/actions/runs/47629621082), [Package Build #2601](https://github.com/brusvv/dots_inventory-/actions/runs/47629621024), [Release Pipeline #2655](https://github.com/brusvv/dots_inventory-/actions/runs/47629621031) — all PASS. AST artifact `15978872518`; production candidate `15979276259`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3OrderToCents_` (3 cross-module calls in OrderWorkflow; owned by OrderDomain). It delegates to MoneyCore's minor-unit conversion with the existing default field label and `false` mode; preserve its exact argument forwarding and money-rounding semantics.

## S6av — OrderDomain public order-money minor-unit converter API (2026-12-06)

**Verified source/test HEAD:** `a9ae45e042a204efe244d4e80117d5ca530b0e35`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3OrderToCents(value, fieldName)` as the public OrderDomain facade; retain the private helper and same-module callers.
- [x] Replace all 3 cross-module calls in OrderWorkflow (goods, discount and commission amounts).
- [x] Preserve exact forwarding to `di3MoneyToMinorUnits(value, fieldName || "Сумма", false)`; no new rounding, validation, defaults or conversion behavior was introduced.
- [x] Add Core Foundation delegation coverage for both value and field label.

Fresh AST totals: **134** cross-module private call edges, **90** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,620 / 1,754 (92.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2040](https://github.com/brusvv/dots_inventory-/actions/runs/47629797843), [Package Build #2603](https://github.com/brusvv/dots_inventory-/actions/runs/47629797834), [Release Pipeline #2657](https://github.com/brusvv/dots_inventory-/actions/runs/47629797871) — all PASS. AST artifact `15978789280`; production candidate `15979406873`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SupplyLineIdentityKey_` (3 cross-module calls in SupplyFullEdit; owned by SupplyDomain). It constructs the exact key as `String(product_id || "") + "\\u001f" + String(pack_variant_id || "")`; preserve the separator, fallback and ordering exactly.

## S6aw — SupplyDomain public supply-line identity-key API (2026-12-06)

**Verified source/test HEAD:** `01af0d6e0a618b465fd9c8388cbe154da622c9a6`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SupplyLineIdentityKey(line)` as the public SupplyDomain facade; retain the private implementation.
- [x] Replace all 3 cross-module calls in SupplyFullEdit.
- [x] Preserve exact identity construction: `String(product_id || "") + "\\u001f" + String(pack_variant_id || "")`. Product ID remains first, pack-variant ID second, and the unit-separator delimiter and empty fallbacks are unchanged.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches the private helper.

Fresh AST totals: **131** cross-module private call edges, **89** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,623 / 1,754 (92.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2041](https://github.com/brusvv/dots_inventory-/actions/runs/47629998771), [Package Build #2605](https://github.com/brusvv/dots_inventory-/actions/runs/47629998763), [Release Pipeline #2659](https://github.com/brusvv/dots_inventory-/actions/runs/47629998755) — all PASS. AST artifact `15978959134`; production candidate `15978989082`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SplitRegisterEffectiveInput_` (3 cross-module calls; owned by DateTimeCore). Preserve blank-input output, configured-timezone split behavior, legacy date-only midnight handling and invalid-input error; retain direct private implementation tests while updating source-contract checks to the public facade.

## S6ax — DateTimeCore public register effective-input parser API (2026-12-06)

**Verified source/test HEAD:** `8625b9c1830292597912a312426878a4dd33fcb8`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SplitRegisterEffectiveInput(value)` as the public DateTimeCore facade; retain the private parser and its same-module helper dependency.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1) and OrderWorkspace (2).
- [x] Preserve behavior: blank/null input returns `{date:"", time:""}`; valid Date input is split using configured-timezone effective-date logic; legacy date-only midnight values keep an empty time; invalid non-Date input retains the existing Russian validation error.
- [x] Add Core Foundation delegation coverage. Update the order-register source-contract assertion to the public API; retain direct private-parser behavior tests and private-function existence coverage.

Fresh AST totals: **128** cross-module private call edges, **88** helper targets, **30** caller files and **78** file pairs; cumulative reduction **1,626 / 1,754 (92.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2042](https://github.com/brusvv/dots_inventory-/actions/runs/47630211009), [Package Build #2607](https://github.com/brusvv/dots_inventory-/actions/runs/47630210989), [Release Pipeline #2661](https://github.com/brusvv/dots_inventory-/actions/runs/47630210927) — all PASS. AST artifact `15979521457`; production candidate `15979581104`.

## S6ay — OperationExecutor public read-only recovery-report API (2026-12-06)

**Verified source/test HEAD:** `43611f43e2a5810b1d7132b3f62b92b079db3c8e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOperationRecoveryReport()` as the public OperationExecutor facade; retain the private report builder and same-module menu-display call.
- [x] Replace all 3 cross-module calls: ReleaseDiagnostics (1), OperationRecoveryCoordinator (2).
- [x] Preserve the read-only inventory and categories: recoverable PREPARED/RETRYABLE, quarantined, rejected, unsupported (missing handler), other nonterminal, incomplete attempts and manual reviews, with the same item fields and counts. No status mutation, recovery execution or quarantine action was added.
- [x] Add Core Foundation delegation coverage; update the System Safety UX source assertion to the public API. The recovery coordinator's read-only preview still precedes confirmation and lock acquisition.

Fresh AST totals: **125** cross-module private call edges, **87** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,629 / 1,754 (92.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2043](https://github.com/brusvv/dots_inventory-/actions/runs/47630368764), [Package Build #2608](https://github.com/brusvv/dots_inventory-/actions/runs/47630368871), [Release Pipeline #2662](https://github.com/brusvv/dots_inventory-/actions/runs/47630368757) — all PASS. AST artifact `15978989869`; production candidate `15979815461`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3ValidateSupplyPlanningDates_` (3 cross-module calls; owned by SupplyDomain). Preserve the configured/local calendar-day comparison, future store-order-date rejection, expected-arrival-before-order-date rejection and exact errors; the helper returns `true` for valid input.

## S6az — SupplyDomain public planning-date validator API (2026-12-06)

**Verified source/test HEAD:** `2cb3a3c26cf7a0352819d63de40d1a1768ec54aa`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ValidateSupplyPlanningDates(orderCreatedInStoreDate, expectedReceivedDate)` as the public SupplyDomain facade; retain the private validator.
- [x] Replace all 3 cross-module calls: HistoricalSupply (1), SupplyFullEdit (2).
- [x] Preserve configured/local calendar-day comparison and exact validation rules: store-order date cannot be in the future; expected arrival cannot precede the store-order date; valid input returns `true`. Existing error messages remain unchanged.
- [x] Add Core Foundation delegation coverage.

Fresh AST totals: **122** cross-module private call edges, **86** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,632 / 1,754 (93.0%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2044](https://github.com/brusvv/dots_inventory-/actions/runs/47630562169), [Package Build #2610](https://github.com/brusvv/dots_inventory-/actions/runs/47630562156), [Release Pipeline #2664](https://github.com/brusvv/dots_inventory-/actions/runs/47630562172) — all PASS. AST artifact `15980020276`; production candidate `15979965263`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3HasUnsavedSupplyFormChanges_` (3 cross-module calls; owned by SupplyDomain). It reads the form's saved baseline hash and compares it with the current form-state hash; when no baseline exists, it uses the legacy user-data check. Preserve this fail-safe legacy fallback and read-only behavior; update the Supply Workspace UX source assertion when migrating callers.

## S6ba — SupplyDomain public unsaved-form detector API (2026-12-06)

**Verified source/test HEAD:** `edbc4475136208a7b134daff47610d0470ec9b53`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3HasUnsavedSupplyFormChanges(sheet)` as the public SupplyDomain facade; retain the private detector and same-module calls.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1), SupplyFormEvents (1), HistoricalSupply (1).
- [x] Preserve read-only dirty-state detection: compare the current form-state hash with the stored baseline; if no baseline exists, fail safe through the legacy user-data check. No sheet writes, baseline resets or selector changes are performed by the detector.
- [x] Add Core Foundation delegation coverage. Update the Supply Workspace UX source assertion to the public API; retain tests that verify the caller's discard-confirmation flow.

Fresh AST totals: **119** cross-module private call edges, **85** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,635 / 1,754 (93.2%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2045](https://github.com/brusvv/dots_inventory-/actions/runs/47630774541), [Package Build #2612](https://github.com/brusvv/dots_inventory-/actions/runs/47630774271), [Release Pipeline #2666](https://github.com/brusvv/dots_inventory-/actions/runs/47630774358) — all PASS. AST artifact `15979945320`; production candidate `15979312707`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SetSupplyFormStateBaseline_` (3 cross-module calls; owned by SupplyDomain). It writes the current form-state hash to the baseline cell, clears the pending/previous selector range, and returns the hash. Preserve this exact side-effect boundary and default-sheet behavior; update the two Supply Workspace UX source assertions to the public facade.

## S6bb — SupplyDomain public form-baseline setter API (2026-12-06)

**Verified source/test HEAD:** `05f5035f966dc0946a6c0130ebc9685fb62b4f74`. The first Release Pipeline run caught one incorrect test expectation: the baseline reset inside SupplyDomain itself must remain a private same-module call. The test was corrected to assert that private call while asserting the public facade only at the cross-module SupplyReceiving caller. All CI gates pass on the verified HEAD below.

- [x] Add `di3SetSupplyFormStateBaseline(sheet)` as the public SupplyDomain facade; keep `di3SetSupplyFormStateBaseline_()` for same-module use.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1), HistoricalSupply (2).
- [x] Preserve the exact side-effect boundary: calculate the current form-state hash, write it to the baseline cell, clear the pending-selector/previous-selector range, and return the hash. Default to the configured supply form sheet when no sheet is supplied.
- [x] Add Core Foundation delegation coverage. Update the two Supply Workspace UX source assertions for the cross-module calls; retain the private assertion for the owner module's same-module save path.

Fresh AST totals: **116** cross-module private call edges, **84** helper targets, **30** caller files and **75** file pairs; cumulative reduction **1,638 / 1,754 (93.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2047](https://github.com/brusvv/dots_inventory-/actions/runs/47631125852), [Package Build #2615](https://github.com/brusvv/dots_inventory-/actions/runs/47631125760), [Release Pipeline #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47631125805) — all PASS. AST artifact `15980141035`; production candidate `15980365020`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SetFilterRangePreservingCriteria_` (3 cross-module calls; owned by MenuAndFilterUtils). It recreates a sheet filter only when the target range changes, copies criteria in the overlapping columns, removes the old filter before creating the replacement, restores each criterion independently and returns restore errors rather than aborting the whole restoration. Preserve this order and result shape.

## S6bc — MenuAndFilterUtils public filter-range preservation API (2026-12-06)

**Verified source/test HEAD:** `3e770822ad41b0b13b28b508e84d9a169bb91d07`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS.

- [x] Add `di3SetFilterRangePreservingCriteria(sheet, targetRange)` as the public MenuAndFilterUtils facade; retain the private implementation.
- [x] Replace all 3 cross-module calls: ProductCatalog (1), SupplyReceiving (1), OrderWorkspace (1).
- [x] Preserve filter resize behavior: validate both inputs; snapshot criteria only across the old/new column overlap (copy/build when supported); return unchanged when row/column/dimensions match; otherwise remove the old filter, create the new range filter, restore each criterion independently and report per-column restore errors without aborting the rest.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **113** cross-module private call edges, **83** helper targets, **30** caller files and **72** file pairs; cumulative reduction **1,641 / 1,754 (93.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2048](https://github.com/brusvv/dots_inventory-/actions/runs/47631459725), [Package Build #2617](https://github.com/brusvv/dots_inventory-/actions/runs/47631459651), [Release Pipeline #2671](https://github.com/brusvv/dots_inventory-/actions/runs/47631459659), [Branch Selector #256](https://github.com/brusvv/dots_inventory-/actions/runs/47631459710) — all PASS. AST artifact `15979926359`; production candidate `15980150803`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildOrderFinancialPlan_` (2 cross-module calls in OrderWorkspace; owned by OrderDomain). It is a pure calculation that validates/normalizes order lines, applies cent rounding, computes buyer/seller commission split and discounts, and derives estimated FIFO cost/profit. Preserve all validation, backward-compatibility and integer-minor-unit semantics; keep direct private tests in OrderTests.

## S6bd — OrderDomain public financial-plan API (2026-12-06)

**Verified source/test HEAD:** `9d14a7d7bdbc9b87da7a6af16d8608cc2a2bed4b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildOrderFinancialPlan(input)` as the public OrderDomain facade; keep `di3BuildOrderFinancialPlan_()` as the private implementation and same-module call target.
- [x] Replace both cross-module calls in OrderWorkspace: order preview and historical-sale preview. Keep all direct unit tests in OrderTests on the private implementation.
- [x] Preserve the pure calculation contract: line/product validation and duplicate rejection, integer quantities, cent-rounded unit and line prices, estimated FIFO costs, commission and discount rate validation, legacy `commission_enabled` compatibility, buyer/seller commission payer split, commission on gross goods before discount, integer-minor-unit arithmetic, and returned plan fields. No calculation, rate, rounding or settlement policy changed.
- [x] Add Core Foundation delegation coverage with the exact input object and return object; no existing test monkey-patches or source assertions required changes.

Fresh AST totals: **111** cross-module private call edges, **82** helper targets, **30** caller files and **71** file pairs. This is 2 fewer private cross-module edges than S6bc and a cumulative reduction of **1,643 / 1,754 (93.7%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2049](https://github.com/brusvv/dots_inventory-/actions/runs/47635007572) — PASS.
- [Package Build #2619](https://github.com/brusvv/dots_inventory-/actions/runs/47635007521) — PASS.
- [Release Pipeline #2673](https://github.com/brusvv/dots_inventory-/actions/runs/47635007520) — PASS.
- AST artifact: `15981690700`; production candidate artifact: `15981715693`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3EnsureSupplyStatusHistory_` (3 cross-module calls from HistoricalSupply; owned by SupplyReceiving). Preserve idempotent event detection, append shape, operation-initiator attribution and return value; keep same-module receiving/status transitions on the private implementation.

## S6be — SupplyReceiving public status-history persistence API (2026-12-06)

**Verified source/test HEAD:** `e01b80ea09edc856433837ea80a35bf65d6c4531`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureSupplyStatusHistory(supplyId, oldStatus, newStatus, effectiveAt, operationId, comment)` as the public SupplyReceiving facade; retain `di3EnsureSupplyStatusHistory_()` as the private implementation and same-module call target.
- [x] Replace all 3 cross-module calls in HistoricalSupply (the historical CREATED, SENT and AWAITING events). Same-module status transitions and receipt/cancellation paths remain private.
- [x] Preserve idempotency matching across document type, supply ID, old/new status, operation ID and effective timestamp; preserve append row shape, initiator attribution (operation initiator when operation ID exists, otherwise current actor), comment, and boolean return semantics (false when already present, true when appended).
- [x] Add Core Foundation delegation coverage for all six arguments. Keep System Safety assertions against the private implementation body, which still contains the initiator-attribution logic.

Fresh AST totals: **108** cross-module private call edges, **81** helper targets, **30** caller files and **71** file pairs. This is 3 fewer private cross-module edges than S6bd and a cumulative reduction of **1,646 / 1,754 (93.8%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2050](https://github.com/brusvv/dots_inventory-/actions/runs/47635171711) — PASS.
- [Package Build #2621](https://github.com/brusvv/dots_inventory-/actions/runs/47635171682) — PASS.
- [Release Pipeline #2675](https://github.com/brusvv/dots_inventory-/actions/runs/47635171685) — PASS.
- AST artifact: `15980873460`; production candidate artifact: `15980763728`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3LoadSupplyFormLineSnapshot_` (2 cross-module calls from SupplyFullEdit; owned by SupplyDomain). Preserve operation-local snapshot semantics, one form-range read, read-only catalogue mode and pack-variant index shape; keep same-module resolver calls private and update only the caller-side source assertion.

## S6bf — SupplyDomain public form-line snapshot API (2026-12-06)

**Verified source/test HEAD:** `ad50d5041e94010a1c4a5d491b74d66aa08fa386`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadSupplyFormLineSnapshot(readOnlyCatalog)` as the public SupplyDomain facade; keep `di3LoadSupplyFormLineSnapshot_()` as the private implementation and same-module resolver target.
- [x] Replace both cross-module calls in SupplyFullEdit: the preflight request snapshot and the final save/materialization snapshot. Same-module form-line resolution continues using the private implementation.
- [x] Preserve operation-local behavior: read the configured form line range once, load the product option index with the requested read-only catalogue mode, load the current pack-variant index, and return the same `{ values, products, variants }` shape. No persistence, cross-operation caching or reuse was introduced.
- [x] Add Core Foundation delegation coverage for both `true` and `false` catalogue modes. Update only the caller-side source assertion; keep private implementation/source assertions and the same-module resolver assertion intact.

Fresh AST totals: **106** cross-module private call edges, **80** helper targets, **30** caller files and **71** file pairs. This is 2 fewer private cross-module edges than S6be and a cumulative reduction of **1,648 / 1,754 (93.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2051](https://github.com/brusvv/dots_inventory-/actions/runs/47635363649) — PASS.
- [Package Build #2623](https://github.com/brusvv/dots_inventory-/actions/runs/47635363607) — PASS.
- [Release Pipeline #2677](https://github.com/brusvv/dots_inventory-/actions/runs/47635363620) — PASS.
- AST artifact: `15981279032`; production candidate artifact: `15981980172`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next audit note:** `di3CreateSpreadsheetBackupInternal_` has three cross-module callers, but it is intentionally an internal worker whose callers may already hold the shared mutation lock. Do not expose a facade until the lock contract is audited; a wrapper that silently acquires another lock could change setup, FIFO rebuild and money-migration behavior. Prefer a pure/domain helper for the next bounded facade.

## S6bg — ProductIdentity public identity-part normalization API (2026-12-06)

**Verified source/test HEAD:** `df7e57725905525572736b8dcd24c2f1e03c4363`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeIdentityPart(value)` as the public ProductIdentity facade; retain `di3NormalizeIdentityPart_()` as the private implementation and same-module helper for identity-key and diameter normalization.
- [x] Replace both cross-module calls in ProductsRepository's legacy date-coerced diameter repair path.
- [x] Preserve NFKC normalization via the shared text normalizer, trim, whitespace collapse and lowercase conversion exactly. No transliteration, locale-sensitive casing, punctuation removal or identity-key format change.
- [x] Add Core Foundation delegation coverage for the exact input and return value; retain existing direct tests of the private helper.

Fresh AST totals: **104** cross-module private call edges, **79** helper targets, **29** caller files and **70** file pairs. This is 2 fewer private cross-module edges than S6bf and a cumulative reduction of **1,650 / 1,754 (94.1%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2052](https://github.com/brusvv/dots_inventory-/actions/runs/47635535927) — PASS.
- [Package Build #2625](https://github.com/brusvv/dots_inventory-/actions/runs/47635536012) — PASS.
- [Release Pipeline #2679](https://github.com/brusvv/dots_inventory-/actions/runs/47635535972) — PASS.
- AST artifact: `15980649938`; production candidate artifact: `15980953845`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SupplyItemToRow_` (2 cross-module calls from SupplyFullEdit and SupplyCorrectionOperation; owned by SupplyDomain). Preserve the 19-column row mapping, existing item ID/created_at retention, generated UUID and timestamp for new rows, and current timestamp update. Keep the owner module's same-module call private.

**Explicitly deferred:** `di3GetOrCreatePackVariant_` is an already-lock-held internal worker. Its cross-module callers run inside the shared mutation lock, while the public `di3GetOrCreatePackVariant()` acquires that lock. Do not replace those calls with the locking public entry point or introduce nested-lock behavior without a separate lock-contract redesign.

## S6bh — SupplyDomain public supply-item row mapper API (2026-12-06)

**Verified source/test HEAD:** `3c18924cfaaea2884eab0a980407f6806f9c50ac`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SupplyItemToRow(supplyId, line, lineNo, existing)` as the public SupplyDomain facade; keep `di3SupplyItemToRow_()` as the private implementation and same-module writer target.
- [x] Replace both cross-module calls: SupplyFullEdit and SupplyCorrectionOperation. Same-module SupplyDomain persistence remains private.
- [x] Preserve the 19-column V3_SupplyItems row mapping, supplied line order, existing `supply_item_id` and `created_at` retention, UUID/time generation for new rows, and `updated_at` refresh. No field order, defaults or persistence behavior changed.
- [x] Add Core Foundation delegation coverage for all four arguments and return value. No existing tests monkey-patched or asserted this helper directly.

Fresh AST totals: **102** cross-module private call edges, **78** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bg and a cumulative reduction of **1,652 / 1,754 (94.2%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2053](https://github.com/brusvv/dots_inventory-/actions/runs/47635774658) — PASS.
- [Package Build #2627](https://github.com/brusvv/dots_inventory-/actions/runs/47635774646) — PASS.
- [Release Pipeline #2681](https://github.com/brusvv/dots_inventory-/actions/runs/47635774618) — PASS.
- AST artifact: `15982065589`; production candidate artifact: `15982100504`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionReceiptRows_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrectionExecutionCore). Review row construction, actor attribution, event/ledger sequence fields and source immutability; preserve the pure builder contract and existing direct tests.

## S6bi — SupplyCorrectionExecutionCore public receipt-row builder API (2026-12-06)

**Verified source/test HEAD:** `f1fc83698fab0c9745d64ce6a25628982004d9de`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionReceiptRows(operationId, payload)` as the public SupplyCorrectionExecutionCore facade; retain `di3BuildSupplyCorrectionReceiptRows_()` as the private implementation and same-module target.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: payload construction and immutable-source verification.
- [x] Preserve fail-closed validation of operation ID and non-empty replacement lines; uniqueness of movement/lot/event IDs; required supply-item/product/pack identities; safe positive quantity; finite nonnegative unit cost; safe nonnegative minor-unit total; allowed KNOWN/FREE cost status; valid effective/recorded timestamps; required ledger sequence; and exact 13/11/15-column ledger/detail/lot row shapes.
- [x] Preserve operation-initiator attribution, currency fallback and immutable append-only row construction. Add Core Foundation delegation coverage; retain direct builder tests in SupplyCorrectionExecutionCoreTests.

Fresh AST totals: **100** cross-module private call edges, **77** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bh and a cumulative reduction of **1,654 / 1,754 (94.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2054](https://github.com/brusvv/dots_inventory-/actions/runs/47635935995) — PASS.
- [Package Build #2629](https://github.com/brusvv/dots_inventory-/actions/runs/47635935970) — PASS.
- [Release Pipeline #2683](https://github.com/brusvv/dots_inventory-/actions/runs/47635935987) — PASS.
- AST artifact: `15980754927`; production candidate artifact: `15981752867`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionAllocationAudit_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrection). Review how allocation evidence is derived from immutable source rows, ordering, rounding and reconciliation totals before exposing a public facade.

## S6bj — SupplyCorrection public FIFO allocation-audit API (2026-12-06)

**Verified source/test HEAD:** `f888106309264b7357ff045a754159baf305bf88`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionAllocationAudit(sourceLines, allocationMatches)` as the public SupplyCorrection facade; retain `di3BuildSupplyCorrectionAllocationAudit_()` as the private implementation and same-module target.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: immutable source verification and archived FIFO allocation verification.
- [x] Preserve validation of source-lot remaining/initial quantities; unique allocation IDs; lot/product/CONSUME/cost-status ownership; UNKNOWN-vs-monetary allocation rules; safe nonnegative minor-unit costs; exact consumed + remaining reconciliation; and exact expected allocated-minor cost reconciliation.
- [x] Preserve the existing in-memory enrichment of source-line objects with `consumed_quantity` and `allocation_count`, stable allocation row projection/sorting by allocation ID, and SHA-256 fingerprint. The helper performs no persistent writes; it does mutate the supplied source-line objects as before.
- [x] Add Core Foundation delegation coverage for both evidence inputs. No existing tests monkey-patched or asserted this helper directly.

Fresh AST totals: **98** cross-module private call edges, **76** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bi and a cumulative reduction of **1,656 / 1,754 (94.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2055](https://github.com/brusvv/dots_inventory-/actions/runs/47636180874) — PASS.
- [Package Build #2631](https://github.com/brusvv/dots_inventory-/actions/runs/47636180771) — PASS.
- [Release Pipeline #2685](https://github.com/brusvv/dots_inventory-/actions/runs/47636180796) — PASS.
- AST artifact: `15981499578`; production candidate artifact: `15981977021`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionReturnLotRevaluations_` (2 cross-module calls from SupplyCorrectionFifoPreview; owned by SupplyCorrectionFifoIntegration). Preserve strict one-to-one mapping between returned lots, effective source lots and candidate dispatch allocations; canonical dispatch-before-return ordering; KNOWN/FREE/UNKNOWN minor-unit valuation; immutable source-allocation fingerprints; and sorted result fingerprint. Keep direct tests in SupplyCorrectionFifoIntegrationTests on the private implementation.

## S6bk — SupplyCorrectionFifoIntegration public return-lot revaluation API (2026-12-06)

**Verified source/test HEAD:** `cdcfe903ac2b37bf696dcfa0002d2ad83fd57ea9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionReturnLotRevaluations(returnLines, returnLotRows, candidateAllocations, effectiveLotRows)` as the public SupplyCorrectionFifoIntegration facade; retain the private builder.
- [x] Replace both cross-module calls in SupplyCorrectionFifoPreview: candidate replay planning and verified replay comparison. Keep direct tests in SupplyCorrectionFifoIntegrationTests on the private implementation.
- [x] Preserve strict one-to-one mapping between immutable returned lines, persisted return lots, effective source lots and candidate dispatch allocations; reject missing/duplicate identities, mismatched products/quantities and ambiguous source roots.
- [x] Preserve canonical dispatch-before-return ordering (`effective_at → recorded_at → movement_id`), KNOWN/FREE/UNKNOWN valuation rules, minor-unit-derived unit cost, source-allocation fingerprint, deterministic record sorting and final fingerprint. Inputs remain read-only; the function only constructs revaluation records.
- [x] Add Core Foundation delegation coverage for all four input collections.

Fresh AST totals: **96** cross-module private call edges, **75** helper targets, **28** caller files and **68** file pairs. This is 2 fewer private cross-module edges than S6bj and a cumulative reduction of **1,658 / 1,754 (94.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2056](https://github.com/brusvv/dots_inventory-/actions/runs/47636525272) — PASS.
- [Package Build #2633](https://github.com/brusvv/dots_inventory-/actions/runs/47636525278) — PASS.
- [Release Pipeline #2687](https://github.com/brusvv/dots_inventory-/actions/runs/47636525280) — PASS.
- AST artifact: `15982361586`; production candidate artifact: `15981803530`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3AppendSupplyCorrectionRelationEvents_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrectionRelations). Review append idempotency, relation identity validation, event ordering and partial-write/retry behavior before exposing a public facade.

## S6bl — SupplyCorrectionRelations public relation-event append API (2026-12-06)

**Verified source/test HEAD:** `aaf68c74ed8b205569d9940d430d854496f89f25`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AppendSupplyCorrectionRelationEvents(relations, eventType, operationId, detailsByRelationId)` as the public SupplyCorrectionRelations facade; retain the private writer.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: PREPARED and COMMITTED relation-event stages. Keep direct tests in SupplyCorrectionRelationTests on the private implementation.
- [x] Preserve event-type validation, non-empty operation/relations requirement, unique relation IDs, existing event identity `relation_id|operation_id|event_type`, duplicate sequence detection, relation metadata validation, JSON size limit and exact 17-column event row shape.
- [x] Preserve retry idempotency: an existing event is skipped only if metadata and details JSON match exactly; newly appended rows are read back and verified; partial appends fail closed so retry appends only missing events. Preserve the final sequence-integrity scan and `{ appended, skipped_existing }` result.
- [x] Preserve the lock boundary: the implementation itself calls `di3WithLock`, which safely reuses an execution-local outer lock. The public facade delegates directly and does not add another lock layer.
- [x] Add Core Foundation delegation coverage for all four arguments.

Fresh AST totals: **94** cross-module private call edges, **74** helper targets, **28** caller files and **67** file pairs. This is 2 fewer private cross-module edges than S6bk and a cumulative reduction of **1,660 / 1,754 (94.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2057](https://github.com/brusvv/dots_inventory-/actions/runs/47636755741) — PASS.
- [Package Build #2635](https://github.com/brusvv/dots_inventory-/actions/runs/47636755659) — PASS.
- [Release Pipeline #2689](https://github.com/brusvv/dots_inventory-/actions/runs/47636755671) — PASS.
- AST artifact: `15982430944`; production candidate artifact: `15981937252`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3GetFifoIntegrityDiagnostics_` (2 cross-module calls from ReleaseDiagnostics and MoneyMigration; owned by IncrementalFifo). It is a read-only multi-table consistency report. Preserve all error/warning accumulation, replay-archive diagnostics, money/FIFO reconciliation and the exact `{ ok, errors, warnings, summary }` result. Keep the menu action's same-module private call unchanged.

## S6bm — IncrementalFifo public integrity-diagnostics API (2026-12-06)

**Verified source/test HEAD:** `62eaa4197b47f32778bc92fa516b31f847130b13`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetFifoIntegrityDiagnostics()` as the public IncrementalFifo facade; retain `di3GetFifoIntegrityDiagnostics_()` as the private implementation and same-module menu-action target.
- [x] Replace both cross-module calls: ReleaseDiagnostics and MoneyMigration.
- [x] Preserve read-only behavior and the exact `{ ok, errors, warnings, summary }` result. The report still reads ledger, details, lots, allocations, per-product FIFO state and replay archives; validates movement/lot/allocation links, sequence uniqueness, quantity and minor-unit cost reconciliation, product cursors and remaining stock; combines replay-archive findings; and reports state-version/sequence-cursor warnings.
- [x] Add Core Foundation delegation coverage. Keep the Supply Workspace UX assertion against the private call inside `di3RunFifoIntegrityCheck`, since that call is same-module and must not be migrated.

Fresh AST totals: **92** cross-module private call edges, **73** helper targets, **28** caller files and **65** file pairs. This is 2 fewer private cross-module edges than S6bl and a cumulative reduction of **1,662 / 1,754 (94.8%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2058](https://github.com/brusvv/dots_inventory-/actions/runs/47637107557) — PASS.
- [Package Build #2637](https://github.com/brusvv/dots_inventory-/actions/runs/47637107471) — PASS.
- [Release Pipeline #2691](https://github.com/brusvv/dots_inventory-/actions/runs/47637107504) — PASS.
- AST artifact: `15981718524`; production candidate artifact: `15982665774`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3GetActiveRunAllocations_` (2 cross-module calls from OrderWorkflow and WarehouseViews; owned by StockCore). Preserve the latest-run metadata lookup and the current active `StockAllocations` row snapshot shape; keep same-module use private.

## S6bn–S6by — cross-module API boundary continuation (2026-12-06)

**Source/test HEAD:** `8d32ab67b71586bcc8deb54a864050471f7ea492`. All three CI workflows passed on this exact code/test HEAD; this documentation checkpoint is a docs-only follow-up.

### Regression follow-up: S6ak supply full-edit test failure

The failure on `c2d212902482aeefd311d7e8388cdd679b5a9b02` was confined to two source-contract assertions in `37_DI3_SupplyFullEditTests.gs`. The production call sites had correctly migrated from `di3ResolveSupplyFormLines_()` to the public `di3ResolveSupplyFormLines()`, while the two assertions still searched for the private spelling. Commit `e08723b63633188d328e7d2e79fd3336cf11c15d` updated those expectations; no supply-edit business logic was changed to address this failure. Subsequent Quality Gates, Release Pipeline and Package Build runs passed.

### Completed facade migrations

- **S6bn — BackupRestore:** exposed `di3CreateSpreadsheetBackupInternal(reason)`; migrated Setup, full FIFO rebuild and Money Migration. The caller must already own the shared mutation lock; the facade does not acquire or release it. Preserved verified-copy, flush-before-snapshot/copy and failure-report behavior. Kept the private implementation inspection in System Safety tests and updated the FIFO rebuild ordering assertion to the public entrypoint.
- **S6bo — SupplyReceiving:** exposed `di3ValidateSupplyStatusTransition(currentStatus, nextStatus)`; migrated HistoricalSupply. Preserved status normalization, state-machine checks and error messages; retained direct private-helper tests.
- **S6bp — SchemaVersioning:** exposed `di3GetSchemaVersioningReport()`; migrated ReleaseDiagnostics and InstallationPreflight. Preserved the read-only report shape, clean-baseline logic and the private implementation as the test seam.
- **S6bq — SupplyDomain:** exposed `di3GetCurrentSupplyFormSelector(sheet)`; migrated both SupplyFormEvents call sites. Preserved the current edit-supply ID lookup and blank fallback behavior.
- **S6br — SettingsRepository:** exposed `di3GetDocumentMonthCodes()`; migrated SupplyDomain and OrderDomain. Preserved default-list copying and configured-value normalization.
- **S6bs — StockCore:** exposed `di3NextMovementDisplayCode(existingRows)`; migrated SupplyReceiving and SupplyCorrectionOperation. Preserved supplied-row max calculation, append-only last-row fast path and legacy-column fallback. Existing tests that monkey-patch the private helper remain valid through delegation.
- **S6bt — SchemaRegistry:** exposed `di3ValidateExistingCoreSchemas()`; migrated ReleaseDiagnostics and SchemaVersioning. Preserved read-only validation, legacy-compatible header variants and issue list; retained private monkey-patching in System Safety tests.
- **S6bu — CryptoServices:** migrated SupplyDomain and SupplyFullEdit to the already-existing public `di3Sha256JsonHex(value)` facade. Preserved JSON.stringify + SHA-256 + UTF-8 + lowercase-hex behavior; did not consolidate the separate OperationState hash implementation in this step.
- **S6bv — SupplyDomain:** exposed `di3CompareSupplyOrderChronology(...)`; migrated SupplyReceiving. Preserved newest store-order date first, undated legacy rows last, system-created timestamp tie-break and supply-number final tie-break.
- **S6bw — PackVariants:** exposed `di3BuildPackVariantKey(productId, unitsPerPack)`; migrated SupplyDomain. Preserved product-ID validation, positive-integer validation and the existing unit-separator key format.
- **S6bx — ProductIdentity:** exposed `di3CreateProductLabel(brand, model, diameter)`; migrated StockCore. Preserved text/diameter normalization and display formatting; retained direct private-helper tests.
- **S6by — IncrementalFifo:** exposed `di3BuildFifoAllocationSnapshotFingerprint(allocationRows)` and `di3BuildFifoLotCacheSnapshot(lotRows, remainingByLotId, productId)`; migrated SupplyCorrectionOperation. Preserved stable row ordering, 14-column allocation projection, product filtering, remaining-quantity overlays and lot-ID ordering.

### Verified architecture state

Fresh AST artifact from Quality Gates: `15985181505`.

- Production source modules: **67**
- Top-level symbols: **1,008**; function declarations: **905**
- Function call edges: **3,151**; cross-file call edges: **1,935**
- Cross-module private call edges: **68** (down from the original **1,754** baseline: **1,686 fewer / 96.1% reduction**)
- Private helper targets: **59**; caller files: **25**; file pairs: **50**
- Duplicate globals: **0**; unresolved callbacks: **0**; parse errors: **0**
- Top-level initializer cycles: **0**; production strongly connected components: **0**

### CI evidence on exact source/test HEAD `8d32ab67`

- [Apps Script Quality Gates #2071](https://github.com/brusvv/dots_inventory-/actions/runs/47643422712) — PASS.
- [Package Build #2651](https://github.com/brusvv/dots_inventory-/actions/runs/47643422750) — PASS.
- [Release Pipeline #2705](https://github.com/brusvv/dots_inventory-/actions/runs/47643422693) — PASS.
- AST artifact: `15985181505`; production candidate artifact: `15984778510`.

This is source and CI verification only. No Apps Script runtime, live Google Sheets, Drive backup/restore, migration, production FIFO rebuild or deployment was performed. Neither `dev` nor `main` was changed.

**Next bounded audit candidate:** `di3GetLatestFifoAllocationRun_` (one remaining cross-module call from OrderWorkflow; owned by StockCore). Inspect latest-run selection, ordering and returned metadata shape before deciding whether to expose a facade. The two-call readiness/migration helpers remain higher-risk and are not selected without a separate behavior review.

---

## S6cm — safe OperationExecutor recovery API boundaries (2026-12-06)

**Source/test HEAD:** `b23e39623176c878606b57466fbd8d28f6dce3b6`. All three CI workflow families PASS on this exact source/test HEAD.

### Completed API-boundary migrations

- **OperationExecutor → IncrementalFifo:** added `di3GetOperationAttemptRows(operationId)`, a read-only facade over the attempt journal. FIFO quarantine resolution now reads the durable attempt rows through the public contract; the private helper and its internal call sites remain unchanged. The existing `[]` behavior for a blank operation ID or absent journal sheet and the `{ row_number, values }` row shape are preserved.
- **OperationExecutor → IncrementalFifo:** added `di3HasOperationHandler(operationType)`, a read-only boolean capability check. It reports whether a registered handler exists without returning or exposing executable domain-handler functions. FIFO quarantine resolution now uses this predicate.
- **OperationExecutor → StockCore:** added `di3MarkOperationErrorDisposition(error, disposition)`; StockCore uses it for the existing preflight rejection path. The private implementation retains the allowed dispositions (`REJECTED`, `RETRYABLE`, `QUARANTINED`), error identity behavior and quarantine marker semantics.
- **OperationExecutor → SettingsRepository:** replaced the one-line private `di3SettingsActor_()` alias with the existing public `di3GetActorEmail()` accessor. The alias delegated directly to that accessor; actor resolution semantics are unchanged.

All three new facades delegate to retained private implementations and have Core Foundation delegation tests. The FIFO quarantine regression now stubs the public capability/read facades at its isolated module boundary. No operation execution, status transition, lock, retry, payload, FIFO, journal-write or business-domain logic was changed.

### Operation execution and recovery audit

- `di3ExecutePreparedOperation()` is the public mutation boundary. It acquires the shared ScriptLock, re-reads the durable operation by ID, verifies unique operation and idempotency identities, then dispatches only a pending operation.
- The executor verifies the immutable payload before writing a durable `STARTED` attempt row; the attempt row is verified before the domain handler can write business data.
- A successful handler is followed by the terminal `COMMITTED` transition. Attempt-journal completion is best-effort after commit. Failure handling re-reads durable state and never downgrades a terminal status after a lost write acknowledgement.
- Retry eligibility remains bounded by configured max attempts, stale-attempt timeout and exponential backoff. Ambiguous or integrity failures remain fail-closed; exhausted attempts enter quarantine.
- Manual quarantine release still requires explicit confirmation, a reconciliation reason, no unfinished attempts, and re-verification of the immutable payload. A `MANUAL_REOPEN` audit row is persisted before the operation becomes `RETRYABLE`; it is not automatically executed.
- `di3RecoverAllPendingOperations()` shows the read-only confirmation before taking the lock, then rechecks and recovers operation types sequentially inside one outer lock. Nested `di3WithLock()` calls reuse the execution-local lock-depth counter; they do not acquire a second native ScriptLock.
- FIFO replay resolution appends and verifies `MANUALLY_RESOLVED` and updates the FIFO run before attempting a linked operation requeue outside that FIFO lock. A requeue failure is reported separately and does not undo the already-recorded FIFO resolution.

These are audit findings, not new runtime acceptance evidence. The orchestration, execution, recovery and lock mechanisms were deliberately left unchanged.
### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,025**; function declarations: **922**.
- Function call edges: **3,168**; cross-file call edges: **1,935**; cross-module private call edges: **52**.
- Private helper targets / caller files / file pairs: **43 / 22 / 38**.
- Original private cross-module baseline: **1,754**; reduction: **1,702 / 1,754 (97.04%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2091](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655) — PASS.
- [Package Build #2675](https://github.com/brusvv/dots_inventory-/actions/runs/47648908632) — PASS.
- [Release Pipeline #2729](https://github.com/brusvv/dots_inventory-/actions/runs/47648908736) — PASS.
- AST artifact: [15987790618](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655/artifacts/15987790618); production candidate: [15987920133](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655/artifacts/15987920133).
- Candidate bundle SHA-256: `f41616bfd78799679d7371193a2809c770bc674ef37a31ecc496677414b50fc9`.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

### Current modularization phase status

- **M1 — function ownership/inventory:** ongoing; reconcile the remaining 52 private cross-module edges and document side effects/contracts.
- **M2 — boundary contracts:** ongoing; 97.04% reduction from the original private-call baseline.
- **M3 — physical folder decomposition:** not started as a bulk move; preserve the 67-module manifest and initializer order.
- **M4 — QA/probe organization:** not started.
- **M5 — static verification:** PASS on source/test HEAD `b23e396`.
- **M6/M7 — Apps Script runtime / RC9 acceptance:** not performed; a disposable bound Apps Script project and workbook remain necessary.
- **M8 — dev integration:** not started; `dev` and `main` remain untouched.

**Next bounded audit:** MoneyCore's `di3AssertMoneyMinorUnitsReady_` precondition. Treat it separately from the mutating money-schema readiness/migration path.

---

## S6cn — MoneyCore read-only readiness API (2026-12-06)

**Source/test HEAD:** `0d3964e5b13777f3280c67003098e82d9cc4a619`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- Added `di3AssertMoneyMinorUnitsReady()` as a public MoneyCore facade and migrated the OperationExecutor registration precondition from the private `di3AssertMoneyMinorUnitsReady_()` call.
- Preserved the optional-function guard for compatibility with source sets where the MoneyCore assertion is unavailable.
- The assertion remains read-only: it reads the money/FIFO migration status and schema version, throws the same migration-required error unless both markers are READY/current, and returns `true` when ready.
- Added Core Foundation delegation coverage. The private implementation remains the behavior-test seam.
- Deliberately did **not** expose or change `di3EnsureMoneyMinorUnitsState_()`: that helper can write AppMeta readiness markers and is a separate setup/migration concern.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,026**; function declarations: **923**.
- Function call edges: **3,169**; cross-file call edges: **1,935**; cross-module private call edges: **51**.
- Private helper targets / caller files / file pairs: **42 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,703 / 1,754 (97.09%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2092](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832) — PASS.
- [Package Build #2677](https://github.com/brusvv/dots_inventory-/actions/runs/47649183839) — PASS.
- [Release Pipeline #2731](https://github.com/brusvv/dots_inventory-/actions/runs/47649183790) — PASS.
- AST artifact: [15987044581](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832/artifacts/15987044581); production candidate: [15987487270](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832/artifacts/15987487270).
- Candidate bundle SHA-256: `97b096ddaacb0026d32e08e6dd82fefeb86dee3de9b0343f61f5a9c4125b30a8`.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next bounded audit candidate:** `di3GetFifoEventsForProduct_` in IncrementalFifo, called by StockCore's product FIFO valuation history. It is an in-memory projection over already-loaded ledger/detail/lot snapshots; before exposing it, preserve movement/detail validation, positive/negative direction checks, required inbound lot matching, quantity equality, date conversion and canonical FIFO event ordering.

---

## S6co — validated product FIFO event API (2026-12-06)

**Source/test HEAD:** `57eef97865095e2743742afd1714496fdd30cb44`. All three CI workflow families PASS on this exact source/test HEAD.

- Added `di3BuildFifoEventsForProduct(productId, ledgerRows, detailRows, lotRows)` in IncrementalFifo as a public facade over the retained private event builder.
- Migrated the StockCore product FIFO valuation-history caller to the public facade.
- Changed the event builder's comparator call to the existing public `di3FifoEventCompare()` facade; the private comparator implementation remains encapsulated in FifoReplayCore.
- Added behavior tests for product scoping, effective/recorded timestamp ordering, correction-inherited FIFO tie-break identity, lot attachment and fallback row numbering.
- Added fail-closed regression coverage for missing movement details, non-finite/zero quantities, invalid movement types or direction signs, missing inbound lots and lot/movement quantity mismatch.
- Added Core Foundation delegation coverage for exact argument identity and returned event-array identity.

The helper remains an in-memory projection over caller-supplied snapshots. It does not read or write Sheets, acquire locks, mutate ledger/lot rows, allocate costs or trigger replay. Existing correction aliases and the exact event ordering comparator are preserved.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,027**; function declarations: **924**.
- Function call edges: **3,170**; cross-file call edges: **1,935**; cross-module private call edges: **50**.
- Private helper targets / caller files / file pairs: **41 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,704 / 1,754 (97.15%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2093](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051) — PASS.
- [Package Build #2679](https://github.com/brusvv/dots_inventory-/actions/runs/47652931035) — PASS.
- [Release Pipeline #2733](https://github.com/brusvv/dots_inventory-/actions/runs/47652931054) — PASS.
- AST artifact: [15989181527](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051/artifacts/15989181527); production candidate: [15988669496](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051/artifacts/15988669496).
- Candidate bundle SHA-256: `618e0fa31c31bc5462f68fc41d071e644c3ba395398c9a23d6139cb4eb385dfe`; installation artifact size: **5,097,108 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

## S6cq — product-scoped FIFO preflight API (2026-12-06)

**Source/test HEAD:** `f392f2905a4bf26b4b5771e521b1222c3455deb5`. All three CI workflow families PASS on this exact source/test HEAD.

- Added `di3PreflightFifoForProductScoped(...)` as a public IncrementalFifo facade over the retained private `di3PreflightFifoForProductScoped_(...)` implementation.
- Migrated the manual stock-operation handler in StockCore to the public facade.
- Confirmed the lock boundary: normal manual stock posting enters through `di3PostManualStockMovement()` under `di3WithLock()`; the registered handler is invoked by `di3ExecutePreparedOperation()`, which independently acquires/reuses the ScriptLock and re-resolves the durable operation. Recovery also runs under the lock. The preflight itself does not acquire a lock; its caller must already own ScriptLock.
- The preflight reads product-scoped ledger/lot/detail/allocation/state rows. If correction relations exist, it also builds a full correction-aware snapshot and applies FIFO order aliases and return-lot revaluations to in-memory copies.
- Candidate ledger/detail/lot arrays are copied before row-number metadata is attached or they are added to snapshots. The correction alias path also clones rows before adding alias metadata. No sheet writes, FIFO cursor changes, operation state transitions or allocation writes occur during preflight.
- Added StockCore regression coverage for candidate-copy isolation, physical row hints, the read-only tail-preflight path and its result; added Core Foundation facade-delegation coverage.
- Preserved the existing tail-plan/full-replay decision, correction projection logic, failure behavior and caller-owned lock contract. The private implementation remains the behavior-test seam.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,029**.
- Function call edges: **3,172**; cross-file call edges: **1,935**; cross-module private call edges: **48**.
- Private helper targets / caller files / file pairs: **39 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,706 / 1,754 (97.26%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation registry handlers: **0**; unresolved embedded RPC calls: **0**; parse errors: **0**.
- Unresolved direct call names: **11** (AST candidates requiring manual classification; not treated as unresolved callbacks/handlers).
- Top-level initializer SCCs: **0**; production SCCs: **0**; production file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2097](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548) — PASS.
- [Package Build #2685](https://github.com/brusvv/dots_inventory-/actions/runs/47653997438) — PASS.
- [Release Pipeline #2739](https://github.com/brusvv/dots_inventory-/actions/runs/47653997402) — PASS.
- AST artifact: [15988514982](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548/artifacts/15988514982); production candidate: [15988649709](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548/artifacts/15988649709).
- Candidate bundle SHA-256: `d9c972efdaf36e6ef39b66deabadf55882656fe959af237226bf94d075132f61`; installation artifact size: **5,099,508 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next step:** classify the remaining private cross-module calls by side-effect and lock risk before choosing another facade. In particular, keep setup/migration helpers out of mechanical API exposure until their write behavior and call-time lifecycle are audited.

---

## S6cp — read-only ledger sequence index API (2026-12-06)

**Source/test HEAD:** `4b6ab727add105c718a6c818e0a69c5cb242f308`. Quality Gates, Package Build and Release Pipeline all PASS on this exact source/test HEAD.

- Added `di3GetLedgerSequenceIndex()` as a public IncrementalFifo facade over the retained private `di3ReadLedgerSequenceIndex_()` implementation.
- Migrated the SupplyCorrection runtime prerequisite audit in `58_DI3_SupplyCorrectionOperation.gs` to the public facade.
- Preserved the returned shape: `max_sequence`, physical-row-aware `rows` entries (`row_number`, `movement_id`, `product_id`, `sequence`) and `movement_count`.
- Preserved all fail-closed validation: missing schema column, partially populated rows, missing movement/product IDs, missing/non-positive/non-safe-integer sequence values, and duplicate sequence identities.
- Existing internal FIFO allocation and tail-read paths still use the private helper; their lock and sequencing behavior is unchanged. The SupplyCorrection caller already runs inside the existing `di3WithLock()` boundary; the facade does not acquire a lock itself.
- Added Core Foundation facade-delegation coverage. Existing sequence-index and FIFO-tail regression tests remain attached to the private implementation.

The facade performs read-only Spreadsheet reads and does not write sequence values, advance the FIFO cursor, allocate a sequence block or change operation state.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,027**; function declarations: **924**.
- Function call edges: **3,170**; cross-file call edges: **1,935**; cross-module private call edges: **49**.
- Private helper targets / caller files / file pairs: **40 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,705 / 1,754 (97.21%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2094](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006) — PASS.
- [Package Build #2681](https://github.com/brusvv/dots_inventory-/actions/runs/47653150025) — PASS.
- [Release Pipeline #2735](https://github.com/brusvv/dots_inventory-/actions/runs/47653150022) — PASS.
- AST artifact: [15988779756](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006/artifacts/15988779756); production candidate: [15989416075](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006/artifacts/15989416075).
- Candidate bundle SHA-256: `3e60e05612526f55ba6b9cf68fbce005ca316405273c376a6745d04ae385ef83`; installation artifact size: **5,098,035 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next bounded audit candidate:** `di3PreflightFifoForProductScoped_` in IncrementalFifo, called by StockCore before manual stock operation execution. It performs multi-table reads, applies correction aliases and may run either a tail plan or a full product replay preflight. Audit its caller's lock boundary, the candidate-vs-persisted row contract, correction projection freshness, and the guarantee that all branches remain read-only before considering a facade. `di3BuildFifoTailPlanForProduct_` remains an internal helper, not a cross-module API candidate.


## S6cr — reuse public manual movement command API (2026-12-06)

**Source/test HEAD:** `4d5eb3195d9f451eccf448285e0dff659a49c2b8`. All three CI workflow families PASS on this exact source/test HEAD.

- Migrated `di3SubmitWarehouseManagerForm()` in WarehouseManager from the private cross-module call `di3BuildManualMovementCommand_(command)` to the already-existing public facade `di3BuildManualMovementCommand(command)`.
- No new API or validation logic was introduced. The public facade delegates to the same retained private implementation; normalized command shape, product lookup, validation errors and confirmation-before-posting order remain unchanged.
- Updated the System Safety UX source-contract assertion to check the public API name. Existing Core Foundation delegation coverage for this facade remains in place.
- This removes one cross-module private call without changing stock operation, lock, idempotency or FIFO behavior.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,029**.
- Function call edges: **3,172**; cross-file call edges: **1,935**; cross-module private call edges: **47**.
- Private helper targets / caller files / file pairs: **38 / 20 / 36**.
- Original private cross-module baseline: **1,754**; reduction: **1,707 / 1,754 (97.32%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation registry handlers: **0**; unresolved embedded RPC calls: **0**; parse errors: **0**.
- Unresolved direct call names: **11** (AST candidates requiring manual classification).
- Top-level initializer SCCs: **0**; production SCCs: **0**; production file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2099](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677) — PASS.
- [Package Build #2688](https://github.com/brusvv/dots_inventory-/actions/runs/47654438623) — PASS.
- [Release Pipeline #2742](https://github.com/brusvv/dots_inventory-/actions/runs/47654438624) — PASS.
- AST artifact: [15990155405](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677/artifacts/15990155405); production candidate: [15989277899](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677/artifacts/15989277899).
- Candidate bundle SHA-256: `3c7073aca22188e7488fb9e9cf88222c67cec95380ee9fc7930b2764d0d7b3d5`; installation artifact size: **5,100,403 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next step:** classify the remaining private cross-module calls by side-effect and lock risk before choosing another facade. Keep setup/migration helpers and operation-internal read models out of mechanical API exposure until their write behavior and allowed call-time lifecycle are audited.

---

## M1/M3 checkpoint — 23-edge private-call disposition (2026-12-07)

**Source/test HEAD:** `7445ec51a2d075897f5e935543c4c615d0c40af1`  
**Documentation branch HEAD before this update:** `aabfa4e0a6e812c210a29091ae841a5f289f87ad`

The exact AST classification is now complete for the 23 cross-module private-call edges:

- 12 setup/schema/migration lifecycle edges — intentionally private.
- 11 stateful write/projection/trigger/operation lifecycle edges — intentionally private except for one ownership correction.
- 17 distinct private targets, 10 caller files and 18 caller/owner file pairs.
- No parse errors, duplicate globals, unresolved callbacks/operation handlers/HtmlService RPCs, initializer cycles or production SCCs.
- All three workflow families passed on the exact source/test HEAD: Quality Gates #2322, Package Build #3063 and Release Pipeline #3056.

The detailed call-by-call review is recorded in [M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md](../02_architecture/M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).

### Important follow-up from the Setup/Migration audit

`di3EnsureStockCoreSchemas()` is not purely declarative: its implementation may initialize Money/FIFO state and run an incremental FIFO bootstrap. `di3BuildHistoricalSupplyCommitPreflight_()` currently calls it before validating historical mode and before showing the confirmation dialog, while the locked commit worker calls it again after confirmation. This creates a possible pre-confirmation schema/FIFO side effect. Keep this as an open P1 source-safety task: separate read-only readiness from explicit bootstrap and add a regression test before changing the flow.

### Next bounded implementation

Move warehouse-manager trigger reconciliation out of `WarehouseManager` and into `infrastructure/triggers/DI3_TriggerLifecycle.gs`. Use a narrow public trigger-lifecycle coordinator for Setup and BackupRestore, preserve the current idempotent onOpen behavior, retain compatibility only where required, and add focused TriggerLifecycle tests. Do not expose setup/migration, receipt, pack-variant, FIFO replay or Supply Correction internals merely to reduce the AST private-call count.

Runtime acceptance remains open. No live workbook, Apps Script deployment, Drive backup/restore, migration, FIFO rebuild, `dev` or `main` change was performed. N-02 fault injection remains deferred.


## Supply status persistence hardening — 07.12.2026

**Verified source/test HEAD:** `a6f0276b9275110174471b94cfffaeb1ee4f4ddf`.

- Supply status projection now verifies the persisted status, stage date and `updated_at` immediately after the write.
- Supply status-history persistence rejects duplicate event identities and mismatched comments; a newly appended event is accepted only after read-back confirms exactly one matching event with the expected comment.
- Regression coverage added for projection read-back and history identity/comment checks.
- Quality Gates #2359, Package Build #3126 and Release Pipeline #3116 all PASS on this exact source/test HEAD.

Runtime acceptance remains separate. No live workbook, Apps Script deployment, migration, FIFO rebuild, backup/restore or runtime fault injection was performed. `dev` and `main` were not changed.


## Supply cancellation persistence hardening — 07.12.2026

**Verified source/test HEAD:** `02c490625bbf8c2db6985f31c9fc1e588d92c125`.

- Cancellation now reads back and verifies both `status=CANCELLED` and the exact `updated_at` timestamp after writing the projection.
- Uncertain-write recovery no longer accepts a cancelled status with a mismatched timestamp.
- Regression coverage added for status and timestamp mismatch; cancellation eligibility and stock/FIFO semantics are unchanged.
- Quality Gates, Package Build and Release Pipeline all PASS on this exact source/test HEAD.

Runtime acceptance remains separate. No live workbook, Apps Script deployment, migration, FIFO rebuild, backup/restore or runtime fault injection was performed. `dev` and `main` were not changed.


## DocumentStatusHistory integrity hardening — 07.12.2026

**Verified source/test HEAD:** `79223a8151807fb6bd0a93dabf232af343b99a53`.

- Status-history rows now require a nonblank globally unique `history_id`; matching events with missing or reused IDs fail closed.
- Append uses one generated ID as the durable expected identity. A lost acknowledgement is reconciled by rereading the exact transition and ID index; only the exact persisted event is accepted.
- Missing or ambiguous read-back is not silently retried. The caller receives an explicit failure requiring reconciliation.
- Regression coverage added for missing/reused IDs, uncertain append acknowledgement, missing read-back and duplicate events.
- Quality Gates, Package Build and Release Pipeline all PASS on this exact source/test HEAD.

Runtime acceptance remains separate. No live workbook, Apps Script deployment, migration, FIFO rebuild, backup/restore or runtime fault injection was performed. `dev` and `main` were not changed.


## Supply lifecycle status-history retry identity — 07.12.2026

**Exact source/test HEAD:** `ff628e657bec6a9995a3182c8c46d5e86e782dfd`.

- Intermediate status retries now resolve the unique predecessor from the supply state machine and reuse the original transition identity and comment. A status write followed by a failed history append is repaired as the original `CREATED → SENT` or `SENT → AWAITING` event, not as a synthetic event with an empty old status.
- Cancellation retries now search for the exact cancellation event by supply and persisted cancellation timestamp. When it exists, the original old status and user comment are reused, preventing an extra synthetic history event on repeated cancellation.
- If the cancellation projection exists but its history append did not, the predecessor is recovered from the latest durable status-history event. Ambiguous duplicate cancellation events and cases where the predecessor cannot be established fail closed.
- Regression tests cover predecessor resolution, preservation of the original cancellation event/comment, missing-event recovery, duplicate detection and fail-closed behavior.

CI on exact source/test HEAD `ff628e657bec6a9995a3182c8c46d5e86e782dfd`:
- Quality Gates #2371: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821336669).
- Package Build #3144: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821336682).
- Release Pipeline #3134: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821336583).

Source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Supply Full Edit status-history persistence — 07.12.2026

**Exact source/test HEAD:** `ea130fefad48b05401e40e37f84e07eeda9bbcbb`.

- Supply Full Edit previously appended status-history rows directly after applying the parent and item projections. That bypassed the shared history writer's exact event identity, permanent `history_id` validation, duplicate detection and uncertain-append reconciliation.
- The handler now routes every adjacent transition through `di3EnsureSupplyStatusHistory`, using the operation ID, immutable `edited_at` timestamp and stable correction comment. Actor attribution comes from the immutable Operations initiator, not the recovery executor.
- Invalid `edited_at` in the immutable payload fails closed before history writes.
- Added regression coverage for use of the shared verified history contract; updated the actor-attribution assertion to require the Operations initiator path.

CI on exact source/test HEAD `ea130fefad48b05401e40e37f84e07eeda9bbcbb`:
- Quality Gates #2374: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821845243).
- Package Build #3149: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821845170).
- Release Pipeline #3139: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821845215).

Source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.

  
## Supply Full Edit projection reconciliation — 07.12.2026

**Working branch:** `feature/apps-script-modular-architecture`  
**Audit parent source/test HEAD:** `00d95488052c6b055214a41f4d7251d58a2a22ae`  
**Implemented source/test HEAD:** `124021d9f4044e57f163c0631d2391d10b57b581`

### Completed source work
- Added normalized exact read-back of the complete `V3_Supplies` parent row and the complete `V3_SupplyItems` set before `SUPPLY_DOCUMENT_EDIT` can proceed to status history and return `COMMITTED`.
- Verification rejects missing or duplicate parent rows, missing/duplicate/extra item IDs, foreign ownership and any row-content mismatch.
- The write sequence is now coordinated through an injected-action helper. Each retry still rebuilds the item plan from current persisted rows by immutable IDs; deletion is performed in descending row order and read-back is performed by supply ID, not stale row numbers.
- Added deterministic fault-injection coverage for a write that succeeds but loses its acknowledgement at the parent, item-update, append and deletion stages. Each case retries from the partially persisted state and verifies the exact target projection without duplicate item rows.
- The same complete parent/item projection verification is now applied to ordinary `di3SaveSupplyDraft`. The form history and UI baseline are not advanced until the persisted rows match the target rows.

### CI evidence on exact source/test HEAD
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47836653968).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47836654002).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47836654041).

### Remaining boundary
The fault-injection suite exercises the persistence sequence through deterministic repository-action stubs; it does not simulate the Google Sheets service itself, actual range-level partial writes, or network/runtime ambiguity inside Apps Script. Runtime acceptance on a disposable workbook remains a separate gate. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## New supply creation — ambiguous parent append recovery — 07.12.2026

**Exact source/test HEAD:** `8370c20ef2ecb312f2cedce5ec542e924d29b63b`

- New draft creation still persists its edit identity (`supply_id` and supply number) before the first parent-row append, so a retry can resume the same document.
- Replaced presence-only recovery after a lost parent-append acknowledgement with exact read-back by immutable `supply_id`.
- Recovery now proceeds only when exactly one parent row exists and every persisted column matches the expected parent payload. Duplicate rows, malformed rows and any content mismatch fail closed.
- If read-back proves that no parent row was written, the stale edit context is cleared and the original write error is returned, preserving the user's business inputs.
- If read-back itself is unavailable, the context is preserved and the error explicitly requires reconciliation; the code does not risk creating a second document.
- Added deterministic tests for committed append with lost acknowledgement, definite non-write, duplicate/mismatched rows and unavailable read-back, plus a structural test for identity-before-append ordering.

CI on exact source/test HEAD:
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47842111341).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47842110961).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47842111249).

This is source/test evidence using deterministic repository stubs, not Google Sheets service-level fault injection. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Ordinary supply draft — retry-safe item reconciliation — 07.12.2026

**Exact source/test HEAD:** `8cad90ae49886c1866dae131f03b421ec3583022`

- Extracted item reconciliation into a planner that is rebuilt from the current persisted `V3_SupplyItems` rows on every save attempt.
- Existing `supply_item_id` values are retained by immutable product + pack-variant identity; already-appended rows are recognized on retry and are not appended again.
- Partial update retries reapply the complete desired projection using the current row locations; partial deletion retries recalculate remaining removals from a fresh read and delete in descending row order.
- Added fail-closed checks for empty/duplicate item IDs, duplicate product/pack identities, foreign-supply rows and invalid physical row references.
- Added deterministic tests for partial append, partial update and partial deletion, including retry completion and absence of duplicate/orphan item rows.
- Corrected the ordinary-save projection test to assert the extracted reconciliation planner rather than its previous inline implementation.

CI on exact source/test HEAD:
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47851427111).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47851426946).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47851426927).

The fault-injection tests use deterministic repository-action stubs and verify retry behavior against in-memory persisted state. They do not prove Google Sheets service-level partial-range semantics. Disposable-workbook runtime acceptance remains open. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Ordinary supply draft — initial status-history recovery — 07.12.2026

**Exact source/test HEAD:** `3df6ea57f6c785c3e864a39909e6e1c71bee00fa`

- Replaced the ordinary draft save's presence-only check and direct append to `DocumentStatusHistory` with the shared verified status-history persistence contract.
- Initial `CREATED` history now uses the supply's stable `created_at` as its effective timestamp, so a later retry retains the same event identity.
- Existing initial events are accepted only when exactly one `SUPPLY/CREATED` event exists, it has a unique non-empty `history_id`, and its predecessor and `operation_id` are empty as expected.
- Duplicate initial events, malformed event identities and missing/invalid `created_at` fail closed.
- Added deterministic regression coverage for append acknowledgement loss followed by retry, duplicate events, missing history IDs, malformed transitions and missing `created_at`.
- Exposed the existing history-ID verifier through a cross-module facade rather than duplicating its implementation.

CI on exact source/test HEAD:
- Apps Script Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47864383825).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47864383823).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47864383702).

The regression tests use deterministic stubs; they do not prove Google Sheets service-level write/read consistency. Disposable-workbook runtime acceptance remains open. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Ordinary supply draft — existing parent update recovery — 07.12.2026

**Exact source/test HEAD:** `9131ed96043455b38a86efb6a132a9e7b3ed4e94`

- Existing draft parent updates now go through `di3UpdateSupplyDraftParentWithRecovery_`.
- The helper reads back the complete parent row after every update attempt and compares every persisted column against the expected projection.
- If the update call throws but the exact row is present, the save continues as a recovered write; the later complete parent + item projection check still runs before status history and UI baseline updates.
- If the write definitely did not persist, the row is mismatched/duplicated, or read-back is unavailable after an uncertain write, the operation fails closed and does not advance history or the form baseline.
- Added deterministic tests for lost acknowledgement with successful recovery, no persisted row, unavailable read-back and mismatched row contents.

CI on exact source/test HEAD:
- Apps Script Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47864906519).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47864906257).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47864906352).

The tests use deterministic repository-action stubs and do not simulate Google Sheets service-level partial writes or network consistency. Disposable-workbook runtime acceptance remains open. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Ordinary supply draft — retry-safe UI finalization — 2026-12-07

**Exact source/test HEAD:** `7a79040b58c54162adf83bd1500c956617a255ef`.

- Extracted post-persistence UI finalization into `di3FinalizeSupplyDraftSave_`, with an explicit order: edit-context update → financial preview render → date-panel refresh → form baseline commit.
- The coordinator validates that all four actions are provided and stops immediately on the first failure. Repeating the save re-runs the projections from the persisted supply; initial status history remains idempotent and is verified before UI finalization.
- The baseline callback is last and is not committed when any preceding action fails.
- Added deterministic retry tests injecting one failure at each of the four steps; each retry completes the remaining UI projection sequence and commits the baseline exactly once.

CI on exact source/test HEAD:
- Apps Script Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47872621646).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47872621837).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47872621900).

These are source-level deterministic callback tests, not Google Sheets service-level UI/range-write acceptance. Disposable-workbook runtime acceptance remains open. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.

## RC9 architecture status update — 01.01.2027

**Supersedes earlier M1/M2 status statements in historical sections below.** Integration HEAD at update time: \`25c1aecbbbb42041a2e32c1a9333d440fa97ca0a\`.

### Architecture progress

- M1 final architecture audit is published and merged by PR #48.
- PackVariants contract tests and lock-boundary refactor are merged by PRs #49 and #50.
- FIFO projection hook public contract is merged by PR #51.
- Order Workspace projection hook public contract is merged by PR #52.
- Historical Supply now uses an explicit caller-held receipt facade over the canonical SupplyReceiving pipeline; PR #53 merged at \`f70f90f72cd0a11ca3652d63260ab5ac880ef2f9\`.
- PR #53 final-head CI: Source and Regression Tests PASS; Branch Provenance PASS.

These merges close the targeted boundary packages only. They do not prove all private cross-module calls have been eliminated and do not constitute GAS runtime acceptance.

### Next work order

1. Re-run AST architecture inventory on the exact current integration HEAD: manifest, duplicate globals, parse errors, SCCs, cross-module private calls, dynamic dispatch and mutable globals.
2. Build the production module ownership map: layer/domain, public entrypoints, allowed dependencies, lock and idempotency owner.
3. Reconcile all 20 Apps Script QA files and 14 runner scripts with invoked suite entrypoints and exact CI jobs.
4. Refine analyzer precision for built-ins, lexical locals and dispatch classification without broad allowlists.
5. Publish the M2 final report with remaining debt and evidence.
6. Only then propose M3 module decomposition as a separate scoped plan.

### Verification order

Repository/branch integrity → static AST checks → API/lock/idempotency boundary checks → full QA runner execution → runner/workflow mapping → production bundle budget and package checks → exact-head CI → disposable GAS Runtime Acceptance → disposable-sheet User Acceptance → release gate.

### Runtime and release status

R-0 through R-9 remain NOT RUN. WP-3 concurrency probes remain NOT RUN and require explicit owner authorization. A-07 remains OPEN pending retention fix and R-7 evidence; N-02 remains DEFERRED pending explicit owner decision; UPD-01 remains NOT VERIFIED; BM-05 remains proposed deferred pending owner confirmation. RC9 is not release-ready.

Production RC8 and the working spreadsheet remain out of scope. No deployment, migration, FIFO rebuild, restore or production data mutation is authorized by this roadmap update.


## M2-A repeat AST inventory — completed (01.01.2027)

The repeat AST inventory is documented in docs/02_architecture/RC9_M2A_REPEAT_AST_AUDIT_2027-01-01.md. Source evidence came from Quality Gates artifact apps-script-ast-audit, run 53148792172, for exact source commit 6fa83900f0313af35fa48f5cfe64749465ce18bd.

Key results: 78 production files; 1,096 unique global names; zero duplicate globals and parse errors; 379 file dependency edges; zero production SCCs and initializer cycles; 15 cross-module private call edges targeting 12 helpers; 48 dynamic-dispatch sites; 14 runner scripts and 20 explicit source-file lists.

**M2-A is COMPLETE.** M2-B ownership map is next. M2-C runner/workflow reconciliation, M2-D analyzer precision and M2-E final audit remain pending. The 15 private edges need semantic disposition; they are not automatically defects. This audit does not establish GAS runtime or disposable-sheet acceptance.


## M2-B ownership map — proposal published (01.01.2027)

The initial production ownership map is documented in docs/02_architecture/RC9_MODULE_OWNERSHIP_MAP_2027-01-01.md. All 78 production files have a proposed layer/domain owner; all 15 AST-reported private cross-module call edges have an initial owner/disposition.

**M2-B is PARTIAL**, not closed: ScriptLock/operation ownership, setup/migration API policy, dynamic dispatch ownership and semantic source review remain. No module moves are authorized by this proposal. M2-C runner/workflow reconciliation follows once the ownership review is complete.


### M2-B semantic review update

A read-only source review is recorded in docs/02_architecture/RC9_MODULE_OWNERSHIP_MAP_2027-01-01.md. Setup/schema/money ownership and the StockCore bootstrap composition have been confirmed. Supply Correction's private calls are same-operation collaborators with ordering/idempotency requirements. One concrete boundary defect remains: Order Workspace calls a private Order Workflow FIFO snapshot helper. M2-B remains PARTIAL pending complete lock/idempotency/callback ownership mapping and final disposition of this boundary.


### M2-B lock/migration review update

The read-only source review confirms the execution-local ScriptLock nesting model and major Setup/MoneyMigration ownership boundaries. Setup orchestrates; SchemaRegistry and MoneyCore retain migration implementation ownership; MoneyMigration remains separately confirmed, backup-gated and destructive; Schema Versioning owns its journal; FIFO rebuild requires caller-held ScriptLock. Full mutation call-graph, operation/idempotency and callback mapping remain open. M2-B is still PARTIAL.


### M2-B PackVariants review update

PackVariants already has distinct self-locking single-item and caller-held-lock single/batch contracts. StockCore/ProductCatalog use the single under-lock helper inside locked transactions; SupplyDomain uses the batch helper with operation-local snapshots and one append. Preserve this distinction; no source refactor is justified without focused tests. M1's 48 dispatch findings are 43 own-property checks, 3 array pushes and 2 hook registry dispatches - not 48 function calls.


### PackVariants test status

Existing tests cover core batch behavior, duplicate reuse, snapshot reuse and inactive entities. Lock-precondition rejection, full result ordering, no-write paths, exact snapshot mutation boundaries, single-item helper behavior and append-acknowledgement recovery need focused tests. No source defect has been established. New branch creation is held until PR #54 is merged or closed.


### PackVariants batch atomicity finding

Read-only review identified a possible in-memory consistency defect: the batch resolver mutates caller snapshots before the durable append at the end of the loop. A later validation error can leave phantom variant records in memory despite no append. Status: NEEDS REGRESSION / CALLER TRACE, not a confirmed production incident. Source remediation is held until caller reuse behavior is established.


Caller trace refinement: canonical di3SaveSupplyDraft does not reuse the snapshot after a failed materialization call; the invocation aborts and a later retry creates a fresh snapshot. The batch mutation issue remains a P2 robustness/API-contract gap, not a demonstrated production retry defect.


# Current integrated checkpoint — 2027-01-02

**Integration branch:** `docs/rc9-requirements-reconciliation`  
**Exact HEAD:** `b2f20833013e891ed2548339e606119d1b3c583b`

- PR #58–#65 are merged into the RC9 integration branch.
- M2-A through M2-E are complete and integrated. The combined AST reports zero production SCCs, unresolved direct calls, duplicate globals, parse errors and top-level initializer cycles. Ten narrow cross-module private calls remain as explicitly documented orchestration exceptions.
- UPD-01 is source/test/CI remediated and integrated. Runtime acceptance for the installer/Drive lifecycle remains separate.
- A-07 remains owner-deprioritized and open until R-7 evidence is collected in the disposable GAS/Drive environment.
- M3 is no longer blocked by M2. It may proceed only as bounded, reviewed source-move slices with manifest, bootstrap, load-order, runner and package checks.
- WP-5 behavioral-test audit is the next source-only work package. WP-3 concurrency and WP-4 fault probes remain not run and require separate authorization.
- R-0 through R-9 runtime scenarios remain unaccepted until evidence is collected in the disposable environment. The merged R-7 document is a procedure, not execution evidence.
- N-02 remains deferred pending owner decision; D-07 remains closed.

Post-merge checks on the exact integration HEAD:
- Apps Script Quality Gates: run `53218439932` PASS.
- Installation Package: run `53218439844` PASS.
- Branch Provenance: run `53218439828` PASS.

No deployment, production spreadsheet mutation, live Drive mutation, migration, restore or FIFO rebuild was performed.

---

