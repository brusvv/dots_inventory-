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
