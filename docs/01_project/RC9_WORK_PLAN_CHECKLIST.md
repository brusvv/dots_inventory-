> **Post-merge checkpoint — 02.01.2027. This block supersedes older status snapshots below.**
>
> **Integration branch:** `docs/rc9-requirements-reconciliation`  
> **Integrated HEAD:** `97d889500c3e3fc19905adaa811044c7f242189b`
>
> | Workstream | Current status | Evidence / boundary |
> |---|---|---|
> | M2-A…M2-E | **COMPLETE + INTEGRATED** | PR #61–65 merged. Combined exact-head AST: 0 production SCCs, 0 unresolved direct calls, 0 duplicate globals, 0 parse errors; ten documented private orchestration exceptions. |
> | M2-C | **COMPLETE + INTEGRATED** | 20 QA modules, 14 Node runner scripts and CI workflow mapping. |
> | M2-D | **COMPLETE + INTEGRATED** | 52 dynamic-dispatch findings classified: 43 own-property checks, 3 array-push calls, 2 projection-hook registry calls, 1 operation-handler registry call, 3 injected callbacks. |
> | M3 | **PARTIAL — two bounded slices implemented; second PR candidate pending CI** | PR #67 extracted transition-confirmation presentation; this slice extracts order-form dirty-state and discard confirmation into `DI3_OrderFormState.gs`, updates manifest and two runners, adds six behavior tests, and exposes four narrow public facades to avoid new cross-module private calls. Final PR HEAD `6cb432f033cfc8d53e1d9be55b53ef3ff5a9286c`: Quality Gates #53297801730 and Branch Provenance #53297805077 PASS; AST 80 modules, 0 parse errors/duplicate globals/unresolved calls/SCCs; private-call edges unchanged at 12. Package workflow #53308805345 PASS after adding docs/** base support. PR #68 remains open pending merge. |
> | UPD-01 | **SOURCE FIX + TESTS + CI INTEGRATED** | Updater retention now reopens and validates backup envelope, Script ID, payload SHA-256, file count and per-file hashes before pruning. This is source/Node/CI acceptance, not live Drive runtime acceptance. |
> | A-07 / WP-6 | **OWNER-DEPRIORITIZED; OPEN** | F-01–F-05 and source/CI changes integrated. R-7 disposable GAS/Drive runtime acceptance is NOT RUN. |
> | N-02 | **DEFERRED — owner decision required** | No fault-injection probe without separate authorization. |
> | D-07 | **CLOSED by owner decision** | Do not reopen absent new evidence. |
> | WP-3 / WP-4 | **NOT RUN** | C-06 live concurrency and C-04/C-05 fault probes remain separately authorized runtime work. |
>
> | WP-5 | **PARTIAL — PR #66 integrated** | Nine new Node VM tests plus five converted source-text guards exercise recovery confirmation/lock ordering, period reopen cancellation, order/supply form cancellation, order transition cancellation, manual warehouse movement cancellation, supply draft replacement cancellation, setup preflight BLOCKED no-write behavior and money migration cancellation without side effects. Structural assertions remain for other UX/confirmation paths; continue behavioral expansion in focused slices. |
>
> **Merged PRs:** #58 `fcad597`, #59 `aa8a236`, #60 `2269b13`, #61 `2d2ecfe`, #62 `ca2740a`, #63 `e5c60a4`, #64 `cc28715`, #65 `b2f2083`, #66 `d71c788`, #67 `97d8895`.
>
> **Post-merge exact-HEAD CI at `97d889500c3e3fc19905adaa811044c7f242189b`:**
> - Apps Script Quality Gates run `53294698254`: PASS.
> - Package Dots Inventory v4 installation bundle run `53294698298`: PASS.
> - Branch Provenance run `53294698285`: PASS.
>
> The temporary `fix/m2-integrated-validation-20270102` branch is a historical validation snapshot, not an additional PR. Its tree is older/incomplete relative to this integration branch and contains no unique changes that should be applied over the merged source.
>
> **Runtime boundary:** No GAS Runtime Acceptance, R-7, WP-3/WP-4, restore, production deployment, production spreadsheet mutation or live Drive mutation was performed by this integration.
>
> ---
>
> **Актуальный статус на 02.01.2027 — этот блок имеет приоритет над историческими snapshot-таблицами ниже.**
>
> | Направление | Статус | Evidence / граница |
> |---|---|---|
> | M2-A | COMPLETE | 78 production files; 0 parse errors, duplicate globals и initializer cycles на комбинированном exact head. |
> | M2-B | COMPLETE — PR #65 source + CI PASS | 5 shared private edges закрыты facade-функциями; 10 узких orchestration exceptions задокументированы. |
> | M2-C | COMPLETE — PR #61 source/docs + CI PASS | 20 QA modules, 14 Node runners, recursive loaders и CI workflows reconciled. |
> | M2-D | COMPLETE — PR #62 source/tests + CI PASS | 52 dynamic dispatch findings классифицированы; 0 unresolved direct-call names. |
> | M2-E | COMPLETE — combined exact-head audit PASS | Validation head `586c7676fee3ecea4d371e41bec6b4f0eac91018`; Quality Gates #53214941945 и Release Pipeline #53214941692 PASS; 0 production SCCs. |
> | M3 | PARTIAL — bounded source migration active | PR #67 merged; next order-form state slice is implemented on a dedicated branch and awaits exact-head CI/review. |
> | UPD-01 | SOURCE FIX + 5 TESTS + CI PASS in PR #64; OPEN | Integrity verification перед retention pruning внедрена; требует интеграции и post-merge CI. |
> | A-07 / WP-6 | DEPRIORITIZED by owner; OPEN | F-01–F-05 source/tests/CI PASS; R-7 disposable GAS/Drive runtime NOT RUN. |
> | N-02 | DEFERRED — owner decision | Не запускать без отдельной авторизации. |
> | D-07 | CLOSED by owner decision | Не открывать без новых доказательств. |
>
> PR #61–65 объединяются в эту ветку по согласованному порядку. PR #58–60 не входят в этот merge batch и остаются открытыми отдельно. Runtime acceptance, deployment и production mutation не являются частью интеграции PR #61–65.
>
> **M2 final audit:** `docs/02_architecture/RC9_M2_FINAL_ARCHITECTURE_AUDIT_2027-01-02.md`.
> **UPD-01 audit:** `docs/02_architecture/UPD01_SOURCE_BACKUP_RETENTION_INTEGRITY_AUDIT_2027-01-02.md`.
>
> ---
>
> **Актуальное дополнение от 01.01.2027 — имеет приоритет над более старыми статусами ниже.** Проверенный HEAD документационной RC9-ветки: 4bb16d34abbbf38808aaa089d66a2fcfc7fb6371. PR #32 интегрировал WP-1; старые записи о том, что WP-1 ветка отсутствует и CI не запускался, являются историческими.

## Текущий статус и последовательность исполнения

### Подтверждённые обновления

| Пункт | Актуальный статус | Доказательство / граница |
|---|---|---|
| WP-1 Finance Dashboard tests | **INTEGRATED; CI PASS; runtime NOT RUN** | PR #32 merged; merge commit 4bb16d34abbbf38808aaa089d66a2fcfc7fb6371. CI на PR head d487c2570cdc458075e124a5f710506a2d5ac4a1: Branch Provenance PASS, source-and-regression-tests PASS, release-contract PASS. |
| WP1-CI | **PASS** | QA test count и installation package expectation синхронизированы 19 → 20 в PR #32. |
| WP-2 Requirements reconciliation | **PARTIAL / owner review** | PR #30 и документы перенесены; это не является принятием всех решений владельцем. |
| WP-3 C-06 runbook/probe | **NOT RUN** | Не начинать без отдельной авторизации на runtime write/concurrency tests. |
| M1–M5 Modular architecture | **OPEN / NOT ACCEPTED** | Предыдущий архитектурный аудит — историческая база; нужен свежий аудит на текущем HEAD до source moves. |
| A-07 / WP-6 | **FAIL / P1 release blocker** | Воспроизведён риск удаления единственной FULL-копии; исправление и поведенческие тесты ещё обязательны. |
| N-02 | **DEFERRED — owner decision required** | Не PASS; fault injection не выполнять без отдельного разрешения. |
| D-07 | **CLOSED by owner decision** | Не открывать без новых доказательств. |
| UPD-01 | **NOT VERIFIED** | Нужен ограниченный read-only audit; не смешивать с D-07. |

WP-1 CI PASS подтверждает Node/CI уровень на PR head, но не подтверждает GAS Runtime Acceptance, визуальную проверку Dashboard или User Acceptance в disposable workbook. Production source не менялся в WP-1.

### Обязательный порядок работ

| № | Work package | Приоритет | Входные зависимости | Критерий выхода |
|---:|---|---|---|---|
| 0 | Baseline / governance | P0 | Текущая RC9 docs branch | HEAD, статусы, owner decisions и evidence согласованы |
| 1 | WP-6 — A-07 retention fix | P1 blocker | Текущая backup/retention реализация | Последняя пригодная FULL-копия защищена; regression tests доказывают retention invariants |
| 2 | M1 — fresh module inventory | P1 | Зафиксированный HEAD | Production/QA/probe counts, manifest paths/order, функции, globals, dynamic calls, callbacks и test traceability инвентаризированы |
| 3 | M2 — boundary design | P1 | M1 | Для смешанных модулей утверждены responsibility, layer, public API, lock/write ownership и dependency direction |
| 4 | M3 — bounded source migration | P1 | M2 slice approval | Каждый slice перемещён/разделён с manifest/bootstrap/runner updates; focused tests PASS |
| 5 | M4 — QA/probe organization | P1 | План M3 и recursive loaders | Все QA-модули загружаются ровно один раз; probes исключены из production bundle |
| 6 | M5 — full technical acceptance | P0 | M3/M4 завершены | Manifest audit, deterministic build, AST, callbacks/globals, initializer order, dependency/layer checks, bootstrap, regression suites и CI PASS на exact SHA |
| 7 | R-0 — disposable runtime baseline | P0 | M5 PASS и отдельное разрешение | Отдельный Script ID/workbook, установка, preflight, triggers и read-only baseline без неожиданных мутаций |
| 8 | Core business runtime: R-4/R-5 | P0 | R-0 | Supply → receipt → FIFO → order/shipment → return; SUP-01, F-01/F-02 и FIFO evidence согласованы |
| 9 | Recovery/concurrency: R-1/R-2/R-3 | P0 | R-0; WP-3/WP-4 probes reviewed | C-04/C-05/C-06, F-06/F-19: нет дублей, операции однократны или явно восстанавливаемы |
| 10 | Finance/Dashboard/UX: R-6/R-9 | P0/P1 | Core business runtime; WP-1 CI | BUYER/SELLER, скидки, периоды, комиссия, регистры и Dashboard сверены; визуальная/User Acceptance завершена |
| 11 | Backup/schema/performance: R-7/R-8 | P0/P2 | A-07 fix; R-0; отдельные разрешения | Restore-as-new, retention, schema versioning/recovery и performance evidence PASS |
| 12 | Final release gate | P0 | Все обязательные этапы | N-02 owner disposition, UPD-01 disposition, exact release CI, PR chain, backup/deployment plan и явные Preview/Stable approvals |

### Правила порядка и параллельной работы

1. WP-6/A-07 можно выполнять параллельно с M1/M2, но он остаётся самостоятельным P1 blocker и должен быть закрыт до RC9.
2. Не перемещать production-файлы до свежего M1 и согласования границ M2.
3. M3 выполнять малыми slices. Не объединять mechanical moves с изменениями финансовых формул, FIFO semantics, schema migrations или operation state machine.
4. После последнего изменения source/manifest выполнить M5 на одном exact candidate SHA. Старые CI runs не заменяют проверки нового SHA.
5. Только после M5 переходить к disposable GAS runtime acceptance. Сначала R-0/read-only; каждый write/fault/concurrency сценарий требует отдельного разрешения.
6. R-4/R-5 проверяют бизнес-цепочку; R-1/R-2/R-3 — concurrency/recovery. Их результаты не заменяются unit tests.
7. N-02 не запускать без отдельного разрешения владельца. DEFERRED не означает PASS и не снимает gate без явного решения о принятии риска.
8. Не выполнять Clean Start, production migration, restore, FIFO rebuild, deployment, Preview/Stable или merge в dev/main без отдельного разрешения.
9. D-07 остаётся CLOSED. SUPPLY_CORRECTION остаётся вне принятой пользовательской функции RC9. BM-05 — только PROPOSED DEFERRED до подтверждения владельца.

### Модульная архитектура — критерии приёмки

Модульная архитектура не считается завершённой только из-за существования отдельных .gs файлов или успешной сборки bundle.

- [ ] M1: актуальный inventory каждого production module, QA module и runtime probe на текущем HEAD.
- [ ] M1: сверка manifest ↔ фактическое дерево, без пропусков и лишних production-файлов.
- [ ] M1: ownership функций, публичных entrypoints/callbacks, dynamic dispatch, global-object calls и тестовой трассировки.
- [ ] M2: границы и контракты SchemaRegistry, RuntimeServices, Supplies, FIFO/Stock, Orders/Returns, Finance/Money, Operations/Recovery, Schema/Backup, Presentation/Entrypoints.
- [ ] M2: private helper cross-module calls классифицированы; lock ownership и side effects документированы.
- [ ] M3: физическое распределение по слоям и декомпозиция mixed-responsibility modules выполнены по slices.
- [ ] M3: manifest order, bootstrap closure, test runners, package staging и documentation paths обновлены.
- [ ] M4: QA/probes организованы отдельно; каждый тест загружается ровно один раз; runtime probes не попадают в production bundle.
- [ ] M5: два одинаковых build дают byte-identical bundle/source map.
- [ ] M5: AST — ноль parse errors, duplicate globals и unresolved callbacks; initializer order и dependency/layer violations проверены и dispositioned.
- [ ] M5: все relevant suites и CI workflows PASS на exact candidate SHA.
- [ ] M6: disposable GAS runtime acceptance отдельно завершена; это не следует из M5.

**Важно:** прежние количественные показатели модульного аудита (67/68/77 и старые source-root counts) являются историческими snapshots. Не переносить их в актуальную строку статуса без нового tree/manifest audit.

---
# Dots Inventory v4 — требования, статусы и release gate RC9

Дата сверки: 31.12.2026. Проверенная база исходников: `feature/apps-script-modular-architecture` @ `1d17455d6a8517e9b056d49ea9956cb5d9e85151`.

Это **единственный действующий источник статусов RC9**. [Roadmap](ROADMAP_AND_STATUS.md) хранит историю. Прежний чек-лист сохранён без изменений: [снимок на `1d17455d`](../06_history/RC9_WORK_PLAN_CHECKLIST_SNAPSHOT_2026-12-07.md), там же журнал старых проверок и ссылки на CI.

## 0. Как читать

| Статус | Значение |
|---|---|
| PASS | Реализация и все требуемые доказательства есть |
| PARTIAL | Есть исходники и/или тесты, приёмки нет |
| FAIL | Подтверждённое несоответствие требованию |
| NOT RUN | Проверка не проводилась или функция не реализована |
| NOT VERIFIED | Есть утверждение, достаточных доказательств нет |
| DEFERRED | Отложено за пределы обязательного RC9 |
| CLOSED | Закрыто решением владельца; это не runtime-доказательство |

Исходники, Node-тесты, CI, проверка в GAS и Runtime Acceptance — разные уровни доказательств. Один не заменяет другой. Приоритеты P0–P3 назначены в этой сверке.

## 1. Безопасность

- Рабочая таблица RC8 и реальные данные не изменяются.
- Запись, миграция, Clean Start, restore, FIFO rebuild и fault injection выполняются только в disposable-копии и отдельном Apps Script project, после явного разрешения владельца.
- Изменения в `dev` и `main`, merge, release и публикация требуют отдельного разрешения.

## 2. Бизнес-правила

- **BUYER** — стандартный режим: комиссию оплачивает покупатель. **SELLER** — допустимое добровольное исключение: комиссия уменьшает выручку и прибыль продавца.
- База комиссии — стоимость товаров **до** скидки продавца. Изменение формулы требует отдельного согласования.
- Плательщик хранится в заказе; изменение значений по умолчанию не пересчитывает исторические заказы.
- Прибыль = фактическая выручка продавца − FIFO-себестоимость.

Контрольный пример: товары 300 ₽, комиссия 10%, себестоимость 105 ₽; скидка во второй паре столбцов 30 ₽.

| Показатель | BUYER | SELLER | BUYER, скидка | SELLER, скидка |
|---|---:|---:|---:|---:|
| Комиссия | 30 | 30 | 30 | 30 |
| Платёж покупателя | 330 | 300 | 300 | 270 |
| Выручка продавца | 300 | 270 | 270 | 240 |
| Прибыль | 195 | 165 | 165 | 135 |

Расхождений исходников с этими суммами не найдено. Расхождение в отображении вынесено в A-12a и A-12b.

## 3. Основная цепочка по уровням доказательств

«CI» означает workflows на `1d17455d`: `source-and-regression-tests`, `package`, `release-contract`, `branch-selector` — все `success` (07.12.2026). Тесты WP-1 в CI не запускались.

| Этап | Реализация | Автоматические тесты | CI | Проверка в GAS | Runtime Acceptance | Открыто |
|---|---|---|---|---|---|---|
| Поставка | `11`, `14`, `34`, `36` | core domain, supply UX, historical supply | success на базе | нет записей по lifecycle | NOT RUN | A-05 |
| Приёмка | `12` | core domain | success на базе | нет записей | NOT RUN | C-04/05 |
| FIFO | `07`, `24` | FIFO replay | success на базе | нет записей | NOT RUN | C-01, F-19 |
| Заказ | `15`, `16`, `17` | order domain | success на базе | нет записей | NOT RUN | A-12a |
| Отправка | `16`, `24` | order domain, FIFO replay | success на базе | нет записей | NOT RUN | C-06 |
| Возврат | `16`, `24` | order domain, FIFO replay | success на базе | нет записей | NOT RUN | F-01 |
| Финансы | `15`, `16`, `30`, `23` | order domain, money | success на базе | нет записей | NOT RUN | C-02, C-15 |
| Dashboard | `31` | finance schema; 32 теста WP-1 вне CI | только schema | только геометрия графика Warehouse | NOT RUN | A-12b, C-16 |

Возврат в исходниках возможен из «В пути» через «Возвращается»; у «Завершен» переходов нет.

## 4. Таблица требований

| ID | P | Требование | Критерий закрытия | Зависит от |
|---|---|---|---|---|
| N-03 | P0 | Чистая установка schema v4 и recovery | R-0 и прерывание с resume | — |
| SUP-01 | P0 | Жизненный цикл поставки без дублей и скрытых изменений FIFO | R-4 | N-03 |
| C-01 | P2 | FIFO на 500/1000/2000 движений | R-8 с заранее заданным порогом | N-03 |
| C-02 | P0 | Историческая прибыль, периоды, snapshots | R-6 | N-03 |
| C-04 | P0 | Восстановление после сбоя на границах записи | R-3 | WP-4 |
| C-05 | P0 | Потерянное подтверждение и retry без дублей | R-3 | WP-4 |
| C-06 | P0 | ScriptLock и конкурентные операции (вкл. F-14) | R-1 и R-2 | WP-3 |
| C-07 | P1 | Единый `onEdit` в установленном проекте | R-0 | N-03 |
| C-08 | P2 | TextFinder: точность и границы | Read-only probe, 3–5 повторов | N-03 |
| C-09 | P1 | Следующая FIFO-себестоимость, UNKNOWN/FREE | R-6 | N-03 |
| C-10 | P1 | Money Core V8 | Probe и сверка лотов в копии | N-03 |
| C-11 | P1 | Preflight BLOCKED без мутаций | R-0 | — |
| C-12 | P1 | Настройки, маржа, timezone | R-0, R-6 | N-03 |
| C-13 | P3 | Порядок вкладок | R-9 | N-03 |
| C-14 | P2 | Выбор способа доставки в заказе | R-9 | N-03 |
| C-15 | P0 | Сверка комиссии, регистров и заказа | R-6 | C-02 |
| C-16 | P0 | Finance Dashboard: данные и вид | R-6 | WP-1, C-15 |
| C-17 | P2 | Графики, фильтры, права | R-9; роли согласованы | C-16 |
| F-01 | P0 | Возврат после поздних движений | R-5 | SUP-01 |
| F-02 | P0 | Исторические продажи и хронология | R-5 | SUP-01 |
| F-03 | P1 | Нет lock во время диалога | R-2 | C-06 |
| F-04 | P2 | Лимит payload | Безопасный отказ в GAS | N-03 |
| F-05 | P1 | Устаревший payload не выполняется | R-4 | SUP-01 |
| F-06 | P0 | Архив и замена FIFO-аллокаций | R-3, R-5 | C-04 |
| F-07 | P1 | Курсоры не зависят от номеров строк | R-5 | N-03 |
| F-09 | P2 | Изоляция ошибок view/log | R-9 | N-03 |
| F-10 | P1 | Аудит повторного закрытия периода | R-6 | C-02 |
| F-11 | P2 | Preview номера не расходует его | R-4 | SUP-01 |
| F-13 | P1 | Backup: flush, read-back, lock | R-7 | N-03 |
| F-15 | P1 | Старая поставка и Full Edit взаимоисключающи | R-4, обе стороны | SUP-01 |
| F-16 | P2 | Dashboard без хрупких индексов колонок | R-6 | C-16 |
| F-18 | P1 | Округление на полукопейке, вкл. 10.075 | Node и GAS | C-10 |
| F-19 | P0 | FIFO replay и recovery | R-3 | C-04 |
| F-20 | P2 | Actor и ограничения аудита | R-3 | N-03 |
| UX-A | P2 | UX-01…06, идентичность товара | Оставшийся сценарий пройден | N-03 |
| UX-B | P1 | UX-07…10, «Нет» не меняет данные | R-9 | N-03 |
| W-ALL | P2 | Warehouse Dashboard, W-1…W-10 | R-9 | N-03 |
| BM-01 | P0 | Restore в новую таблицу | R-7 | N-03 |
| BM-02 | P2 | Каталог копий | R-7 | BM-01 |
| BM-04 | P1 | Retention защищает последнюю корректную/FULL копию | Тест и R-7 | A-07 |
| BM-06 | P1 | Приёмка backup и runbook | R-7 | BM-01 |
| SCH-01 | P1 | Версионирование и миграции | R-7: повтор и обрыв | N-03 |
| A-05 | P1 | Критичные тесты проверяют поведение, не текст | Тест падает при поломке | WP-1 |
| A-07 | P1 | Исправить retention | Старая FULL не удаляется | WP-6 |
| A-11 | P2 | Смена timezone проекта после установки | Решение: проверка при работе или регламент | R-0 |
| A-12a | P2 | Нейтральная формулировка комиссии | Текст верен для обоих режимов | — |
| A-12b | P2 | Комиссия за счёт продавца видна отдельно | Показатель согласован и проверен | WP-1 |
| WP1-CI | P0 | Пакетная проверка учитывает новый тест | `package` success на ветке с WP-1 | WP-1 |

## 5. Статусы и доказательства

| ID | Статус | Доказательство | Оставшаяся работа |
|---|---|---|---|
| N-03 | NOT RUN | Записан только ранний Dry Run на beta 4 | R-0, прерывание |
| SUP-01 | PARTIAL | Retry- и read-back-тесты, CI базы | Disposable-приёмка |
| C-01 | NOT RUN | Есть план замеров; нагрузочных тестов не найдено | Генератор, замеры |
| C-02 | PARTIAL | `23_DI3_PeriodGuard` | R-6 |
| C-04 | PARTIAL | Fault-тесты; GAS-probe в `needs_refactor` | Переписать probe, R-3 |
| C-05 | PARTIAL | Lost-ack тесты поставок | R-3 |
| C-06 | NOT RUN | Есть `di3WithLock` и probe; N11 относится только к updater | Runbook, R-1, R-2 |
| C-07 | PARTIAL | Trigger lifecycle 7/7 | R-0 |
| C-08 | PARTIAL | Node; GAS-probe устарела | Probe |
| C-09 | PARTIAL | Исходники StockCore/WarehouseViews | R-6 |
| C-10 | PARTIAL | MoneyMathCore покрыт тестами | GAS-probe |
| C-11 | NOT RUN | Есть `28_DI3_InstallationPreflight` | R-0 |
| C-12 | PARTIAL | Preflight блокирует чужой timezone | R-0, R-6 |
| C-13 | NOT RUN | — | R-9 |
| C-14 | PARTIAL | Справочник способов доставки читается | Сценарий в UI |
| C-15 | PARTIAL | Order domain; WP-1 локально | R-6 |
| C-16 | PARTIAL | WP-1 локально, не в CI | CI WP-1, R-6 |
| C-17 | NOT RUN | Ролевая модель не согласована | R-9 |
| F-01 | PARTIAL | Source fix и тесты | R-5 |
| F-02 | PARTIAL | Форма и тесты | R-5, миграция v3→v4 |
| F-03 | PARTIAL | Тест порядка «диалог → lock» по тексту функции | R-2 |
| F-04 | PARTIAL | Source hardening | GAS |
| F-05 | PARTIAL | Fingerprint, тесты по тексту | R-4 |
| F-06 | PARTIAL | FIFO replay 77/77 локально на базе | R-3 |
| F-07 | PARTIAL | FIFO replay/sequence тесты | R-5 |
| F-09 | PARTIAL | Source hardening | R-9 |
| F-10 | PARTIAL | Source; `UX_PATCH_F10` | R-6 |
| F-11 | PARTIAL | Тест по тексту функции | R-4 |
| F-13 | PARTIAL | Read-back в исходниках backup | R-7 |
| F-15 | PARTIAL | Guard в коде с обеих сторон (`34`, `36`); тест проверяет только сторону Full Edit и по тексту | Поведенческий тест обеих сторон, R-4 |
| F-16 | PARTIAL | Числовых индексов строк в `31` не найдено; `42_DI3_FinanceSchemaTests` | R-6 |
| F-18 | PARTIAL | Тесты MoneyMathCore | GAS |
| F-19 | PARTIAL | FIFO replay 77/77 локально; fault-сценарии в GAS не запускались | R-3 |
| F-20 | PARTIAL | `F20_OPERATION_IDENTITY_AUDIT` | R-3 |
| UX-A | PARTIAL | Пользователь ранее проверил 7 из 8 | 1 сценарий |
| UX-B | NOT RUN | — | R-9 |
| W-ALL | PARTIAL | Подтверждена геометрия графика | W-1…W-10 |
| BM-01 | PARTIAL | `di3RestoreSpreadsheetBackup` | R-7 |
| BM-02 | PARTIAL | Список копий есть; пагинации не найдено | R-7 |
| BM-04 | FAIL | См. A-07 | WP-6 |
| BM-06 | NOT RUN | — | R-7 |
| SCH-01 | PARTIAL | Тесты повторного запуска и resume | R-7 |
| A-05 | PARTIAL | 184 обращения к `.toString()`: SystemSafetyUx 47, SupplyFullEdit 34, SupplyWorkspaceUx 33, CatalogOrderUx 28, FinanceSchema 3 | WP-5 |
| A-07 | FAIL | 31.12 воспроизведено в Node, `keep_last` 10: при старой FULL и 10 новых SAMPLED кандидат на удаление — FULL, FULL-копий не остаётся | WP-6 |
| A-11 | PARTIAL | `di3PreflightTimeZoneConfig` даёт BLOCKED при чужом timezone; при UTC границы периода Dashboard смещаются | Смена после установки не контролируется |
| A-12a | FAIL | `17_DI3_OrderWorkspace`: «Комиссия — доплата покупателя площадке» | Отдельный патч |
| A-12b | FAIL | `31`: один общий показатель комиссии для обоих режимов | Согласовать и добавить показатель |
| WP1-CI | FAIL | `package-installation.yml` требует `QA_TEST_COUNT -eq 19`; в `ea447f55` файлов 20. 31.12 локальный прогон шагов workflow упал на `Assemble installation bundle` | Изменить ожидание в ветке WP-1 |

## 6. Блокирующие задачи до RC9

1. WP1-CI и зелёный CI для WP-1.
2. N-03 и P0-цепочка в Runtime: SUP-01, F-01, F-02, C-02, C-15, C-16.
3. Recovery и конкуренция: C-04, C-05, C-06, F-06, F-19.
4. Backup/restore: BM-01, BM-04 и A-07.
5. Решение владельца по N-02 (раздел 9).
6. Read-only аудит UPD-01 и решение по результату.

A-07 (P1) — блокер RC9: воспроизведено удаление единственной FULL-копии при retention. WP-6 обязателен; закрытие требует исправления, поведенческих тестов и R-7.

## 7. Отложенные и вне gate

| ID | Статус | Причина и остаточный риск |
|---|---|---|
| N-02 | DEFERRED — решение владельца требуется подтвердить | Fault injection FIFO quarantine в GAS не проверен: transient-ошибка должна оставаться PREPARED, нарушение целостности — уходить в quarantine, ручное разрешение не правит регистры. Не считать PASS; до явного решения владельца gate остаётся открытым |
| D-07 | CLOSED | Решение владельца (31.12): updater проверен, CI прошёл. Прежние runtime-записи RT-01…RT-08 имели оговорки, RT-09…RT-12 — только harness |
| UPD-01 | NOT VERIFIED — targeted audit required | P1 из source audit 29.11 (повторная проверка backup перед retention updater). До решения выполнить read-only проверку: может ли retention удалить единственную пригодную копию без повторной проверки целостности. Если риск подтверждён — исправление и тесты блокируют RC9; если опровергнут — зафиксировать evidence и перенести остаточные улучшения за RC9 |
| UPD-02/03/05/06/07 | DEFERRED | Работы updater вне RC9 |
| SUPPLY_CORRECTION | DEFERRED | Нет пользовательского меню и Runtime Acceptance; не считается функцией RC9 |
| C-03 | DEFERRED | Частичные возвраты: бизнес-правила не утверждены |
| F-08 | DEFERRED | Восстановление отменённых поставок |
| HIST-DUP | DEFERRED | Расширенное обнаружение дубликатов исторических поставок |
| EXPORT | DEFERRED | Selective Export/Import |
| BM-03 | DEFERRED | Расписание backup не реализовано |
| BM-05 | PROPOSED DEFERRED — owner confirmation | Рекомендовано перенести периодический изолированный restore-тест за RC9. Это не отменяет обязательный однократный restore-as-new и проверку retention в R-7 |
| F-17 | DEFERRED | Управление способами доставки |
| HIST | NOT RUN | Импорт исторических поставок: отдельный поток, нужны недостающие данные владельца (раздел 8 снимка); количества и цены не додумывать |

## 8. Рабочие пакеты (исторический snapshot на 31.12.2026; актуальные статусы см. в дополнении в начале документа)

| Пакет | Статус на дату snapshot | Критерий завершения | Зависит от |
|---|---|---|---|
| WP-1 Dashboard tests | PARTIAL на 31.12; **сейчас INTEGRATED / CI PASS** | PR #32 merged; CI PASS на PR head; GAS runtime/User Acceptance остаются открыты | — |
| WP-2 Требования | PARTIAL, ждёт review | Владелец принял этот документ | — |
| WP-3 C-06 runbook и probe | NOT RUN | Однозначные окна запуска и PASS для R-1, R-2 | — |
| WP-4 Fault probes C-04/05 | NOT RUN | Probes соответствуют текущим API, review мутаций | WP-3 |
| WP-5 Критические тесты | NOT RUN | Замены `.toString()` падают при поломке | WP-1 |
| WP-6 Backup/retention | NOT RUN | A-07 исправлен; поведенческие тесты защиты последней FULL-копии и R-7 пройдены | — |
| WP-7 Runtime Acceptance | NOT RUN | Evidence по R-0…R-7, R-9 | WP-3, WP-4 |
| WP-8 Performance | NOT RUN | Таблица замеров R-8 | R-0 |
| WP-9 Final gate | NOT RUN | Все пункты раздела 11 отмечены | все |

WP-1 historical note (31.12.2026): локально 32/32 теста; тогда ветка отсутствовала и CI не запускался. Superseded 01.01.2027: WP-1 integrated by PR #32, merge commit 4bb16d34abbbf38808aaa089d66a2fcfc7fb6371; CI PASS on PR head d487c2570cdc458075e124a5f710506a2d5ac4a1. GAS runtime/User Acceptance not run.

## 9. Решения и действия владельца

- **N-02:** требуется явное подтверждение переноса в post-RC9 с принятием остаточного риска. До этого N-02 остаётся открытым пунктом gate и не считается PASS.
- **A-07:** техническая рекомендация — считать блокером RC9. Исправление WP-6 обязательно; это не утверждение, что исправление уже выполнено.
- **BM-05:** рекомендация — перенести за RC9; требуется подтверждение владельца. Обязательный R-7 (однократный restore-as-new и retention) остаётся в RC9.
- **UPD-01:** выполнить ограниченный read-only аудит до решения о переносе. Не считать закрытым и не смешивать с D-07.

## 10. Последовательность Runtime Acceptance

Общие предусловия: разрешение владельца, disposable-копия, записанные SHA, ID копии, роль, timezone, снимок регистров. Evidence: лог, operation ID, строки до и после. Стоп: ID рабочей таблицы, неожиданная мутация, расхождение регистров.

| Шаг | Что проверяется | PASS |
|---|---|---|
| R-0 | Установка, preflight, повторная установка, триггеры | BLOCKED без изменений, нет дублей |
| R-1 | ScriptLock: A держит 30 000 мс, B стартует через 5–8 с; второй прогон — через 15–20 с | CONTENDED, затем ACQUIRED_AFTER_RELEASE, `overlap_detected: false` |
| R-2 | Одновременные приёмка, отправка, отмена против приёмки | Один набор движений и слоёв, остаток не отрицательный |
| R-3 | Обрывы на границах записи, retry, recovery | Доведено один раз или явно восстанавливаемо |
| R-4 | Поставка: полный цикл, режимы, «Нет», правка принятой | Движения только при приёмке |
| R-5 | Отправка, поздняя поставка, возврат, историческая продажа | Слои и стоимость сходятся |
| R-6 | BUYER/SELLER, скидка, периоды, UNKNOWN/FREE, Dashboard | Суммы раздела 2, регистры равны Dashboard |
| R-7 | Backup, restore в новый файл, retention, миграция | FULL и 100%, исходник не изменён |
| R-8 | 500/1000/2000 движений | В пределах порога |
| R-9 | Диалоги, вкладки, графики, права | Отказ ничего не меняет |

## 11. RC9 Release Gate

- [ ] P0-цепочка принята в Runtime: поставка → приёмка → FIFO → заказ → отправка → возврат → финансы.
- [ ] N-03: чистая база и recovery приняты в disposable-копии.
- [ ] N-02 пройден или явно реклассифицирован владельцем с принятием риска; без этого gate не закрывается.
- [ ] A-07 исправлен; защита последней FULL-копии доказана тестами и R-7.
- [ ] UPD-01 read-only аудит завершён; если риск подтверждён — исправление принято до релиза.
- [ ] Сверка финансов и комиссии принята.
- [ ] Dashboard: визуальная и числовая приёмка.
- [ ] Backup/restore и конкуренция приняты.
- [x] D-07 закрыт решением владельца (31.12.2026).
- [ ] CI зелёный на точном релизном commit.
- [ ] PR chain проверен и объединён только с разрешения (#17 открыт как Draft; `dev` расходится с feature).
- [ ] Preview и Stable явно одобрены.
- [ ] План production backup и deployment проверен.

**Вердикт: CONDITIONALLY READY. К релизу не готов.**

## 12. Журнал решений и evidence

| Дата | Запись | Основание |
|---|---|---|
| 31.12.2026 | BUYER стандарт, SELLER исключение; база комиссии до скидки | Решение владельца |
| 31.12.2026 | D-07 закрыт; N-02 отложен | Решение владельца |
| 31.12.2026 | A-07 воспроизведён в Node; WP1-CI обнаружен | Локальный прогон на `1d17455d` и `ea447f55` |
| 01.01.2027 | WP-1 интегрирован PR #32; три CI check family PASS на PR head; merge commit `4bb16d34` | GitHub PR #32 и check-runs для `d487c257` |
| 01.01.2027 | Установлен единый порядок RC9 и архитектурный gate M1–M5 | Обновлены ROADMAP и этот checklist |

Для каждой новой проверки записывать дату, копию, commit, ID теста, вход, ожидаемый и фактический результат, ссылку на evidence, оператора. Секреты и полные ID не публиковать.

## 13. Актуальное дополнение — архитектурный M2 и порядок проверок (01.01.2027)

**Актуальный integration HEAD:** \`f70f90f72cd0a11ca3652d63260ab5ac880ef2f9\`

### 13.1. Закрытые архитектурные пакеты

| Пакет | PR / merge | Результат | Остаточные проверки |
|---|---|---|---|
| M1 final architecture audit | #48 | MERGED | Analyzer precision остаётся отдельным техническим долгом |
| PackVariants contract tests | #49 | MERGED | Node/CI PASS; GAS runtime не проверен |
| PackVariants lock contract | #50 | MERGED | Node/CI PASS; batch snapshots и single append сохранены на уровне тестов |
| FIFO projection hook contract | #51 | MERGED | Node/CI PASS; порядок, context и fail-fast проверены на уровне тестов |
| Order Workspace hook contract | #52 | MERGED | Node/CI PASS; runtime projection sequence не проверен в GAS |
| Historical Supply receipt lock contract | #53 | MERGED | Node/CI PASS; canonical receipt pipeline и idempotency preserved |

PR #53 final head: \`5a23f686227db41f5d60d115dd2da52b1f4a9518\`; Source and Regression Tests PASS; Branch Provenance PASS. Merge commit: \`f70f90f72cd0a11ca3652d63260ab5ac880ef2f9\`.

### 13.2. Архитектурный план после M2

| Порядок | Задача | Статус / критерий |
|---|---|---|
| M2-A | Повторный AST audit после PR #48–#53 | NEXT: пересчитать private cross-module calls, globals, dynamic dispatch, SCC и manifest |
| M2-B | Module ownership map | NEXT: каждый production module имеет layer/domain owner, public entrypoints и допустимые зависимости |
| M2-C | Analyzer precision | PENDING: разрешать built-ins и lexical locals, классифицировать dispatch; не вводить широкие allowlists |
| M2-D | QA-to-runner-to-workflow reconciliation | PENDING: все 20 QA files и 14 runner scripts сопоставлены с реально вызываемыми entrypoints и CI jobs |
| M2-E | Final M2 report | PENDING: findings, dispositions, residual debt и evidence на exact HEAD |
| M3 | Module decomposition | BLOCKED до завершения M2 и отдельного утверждения scope |

M2 boundary PRs #49–#53 не доказывают, что все private cross-module calls устранены. Они закрывают только перечисленные API boundaries. Не начинать массовые перемещения файлов до повторного AST аудита.

### 13.3. Обязательная последовательность инженерных проверок

1. **Repository integrity:** точный branch HEAD, clean compare, PR state, no stale open PR for the same task.
2. **Static checks:** parse errors, duplicate globals, manifest/file count, file dependency SCC, initializer SCC.
3. **Boundary checks:** cross-module private call inventory; public facade existence; lock ownership; operation/idempotency ownership; no caller bypasses canonical service.
4. **Regression suites:** все 20 QA files, каждый suite entrypoint, test counts и failure output; не считать только факт загрузки файла достаточным.
5. **Runner/workflow mapping:** 14 runner scripts mapped to exact CI jobs; отдельно учитывать два Node harnesses вне QA Apps Script files.
6. **Build/package:** production bundle byte budget (1,500,000 bytes), manifest and package installation checks.
7. **Exact-head CI:** Branch Provenance, Apps Script Quality Gates, Package/Release checks where triggered; записывать SHA каждого run.
8. **GAS Runtime Acceptance:** только отдельный disposable Apps Script project и disposable spreadsheet, после явного разрешения владельца.
9. **User Acceptance:** сценарии в disposable sheet; сравнение регистров, FIFO layers, orders, financial dashboard и UI.
10. **Release gate:** только после всех обязательных runtime/user evidence, решений владельца и approval.

### 13.4. Runtime acceptance matrix — актуальные статусы

| Проверка | Статус | Условие запуска / доказательство |
|---|---|---|
| R-0 install/preflight/reinstall/triggers | NOT RUN | Disposable GAS project; no production deployment |
| R-1 ScriptLock contention | NOT RUN | WP-3 explicit authorization required |
| R-2 concurrent receive/ship/cancel | NOT RUN | WP-3 explicit authorization required |
| R-3 fault injection/recovery | NOT RUN | Disposable environment, operation IDs and read-back |
| R-4 supply lifecycle | NOT RUN | Create/edit/send/receive/cancel and movement invariants |
| R-5 FIFO/returns/history | NOT RUN | Layer and cost reconciliation |
| R-6 commission/discount/dashboard | NOT RUN | BUYER default, SELLER explicit exception; totals reconciled |
| R-7 backup/restore/retention | NOT RUN | A-07 fix + restore-as-new and retention evidence |
| R-8 performance | NOT RUN | 500/1000/2000 movement measurements |
| R-9 UI/permissions | NOT RUN | Dialog, tabs, charts, denied-action no-mutation checks |

### 13.5. Release blockers — unchanged

- **A-07:** OPEN until last-FULL protection is fixed and behaviorally tested, plus R-7 evidence.
- **N-02:** DEFERRED; requires explicit owner disposition and risk acceptance; remains release-gate blocker until then.
- **UPD-01:** NOT VERIFIED; targeted read-only audit required.
- **BM-05:** PROPOSED DEFERRED pending owner confirmation; R-7 remains required.
- **GAS Runtime Acceptance / User Acceptance:** NOT RUN.
- **WP-3:** NOT RUN; do not start without explicit authorization.
- **Release:** NOT READY. No merge/deployment approval is implied by architecture PR merges.

### 13.6. Guardrails and branch hygiene

Before opening a new implementation branch, verify the previous task PR is merged or closed and verify the target branch HEAD. PR #53 is merged; no follow-up branch is opened by this checklist update. PR #30 and #17 remain outside this work sequence per owner instruction.


## 14. M2-A repeat AST audit result (01.01.2027)

The repeat AST audit is recorded in docs/02_architecture/RC9_M2A_REPEAT_AST_AUDIT_2027-01-01.md. It was generated from the apps-script-ast-audit artifact in Quality Gates run 53148792172, auditing exact source commit 6fa83900f0313af35fa48f5cfe64749465ce18bd.

- 78 production .gs files; 1,096 unique global names; 0 duplicate globals; 0 parse errors.
- 379 file dependency edges; 0 production SCCs; 0 top-level initializer cycles.
- 15 cross-module private call edges across 12 helper targets, 5 caller files and 12 file pairs.
- 48 dynamic-dispatch sites; 4 global binding writes; 2 global registry member mutations.
- 14 runner scripts and 20 explicit source-file lists; no dynamic directory scans and no runner parse errors.

**Status:** M2-A COMPLETE. This is inventory evidence only; it does not close M2. Next is M2-B ownership map, then M2-C runner/workflow reconciliation, M2-D analyzer precision and M2-E final audit. Remaining private calls require semantic ownership dispositions; do not mechanically rename every underscore function.


## 15. M2-B ownership map (01.01.2027)

The initial 78-file production module ownership map is published at docs/02_architecture/RC9_MODULE_OWNERSHIP_MAP_2027-01-01.md.

- [x] 78 production files assigned a proposed primary layer/domain owner.
- [x] Layer responsibility and allowed dependency direction documented.
- [x] All 15 private cross-module call edges assigned an initial owner/disposition.
- [ ] Semantic review against source behavior and module contracts.
- [ ] Confirm ScriptLock and operation/idempotency owner for each state-changing service.
- [ ] Resolve setup/migration facade policy and Order Workspace → Order Workflow boundary.
- [ ] Map dynamic dispatch targets/callback ownership.
- [ ] Approve final ownership map and residual exceptions.

**M2-B: PARTIAL.** The inventory and proposal are complete; semantic confirmation is not. Do not start broad module moves based solely on proposed ownership.


### M2-B source-level review addendum

Read-only review on integration HEAD d65e1df44d284a1507fc86166f73af00b0c845c6 is recorded in docs/02_architecture/RC9_MODULE_OWNERSHIP_MAP_2027-01-01.md.

Confirmed: Setup is an orchestration owner; SchemaRegistry owns schema migration implementations; MoneyCore owns money readiness/schema primitives; MoneyMigration is a separate backup-gated migration workflow; StockCore composes readiness services; Supply Correction private calls are same-operation collaborators subject to retry/order invariants.

A concrete boundary defect is confirmed: Order Workspace directly calls the private Order Workflow helper di3RefreshAllOrderFifoSnapshots_. Remediation design is required, preserving projection ordering and preventing duplicate refreshes.

M2-B remains PARTIAL. Lock ownership and operation/idempotency/recovery ownership have not been exhaustively traced for every state-changing entrypoint; dynamic dispatch/callback ownership is not yet complete.


### M2-B lock and migration source review

Read-only review on integration HEAD 714d76bf667b33789874870b60abd4fdb92dd990 is recorded in docs/02_architecture/RC9_MODULE_OWNERSHIP_MAP_2027-01-01.md.

Confirmed: the outermost di3WithLock_ acquires ScriptLock, flushes before release, and nested synchronous services reuse an execution-local lock-depth counter. Setup, MoneyMigration, manual stock mutation and recovery use this contract. The FIFO rebuild facade explicitly requires caller-held ScriptLock. This contract must not be assumed across separate executions or asynchronous work.

Confirmed: Setup is an ordered dispatcher; SchemaRegistry owns schema migration implementations; MoneyCore owns money schema/backfill primitives; MoneyMigration is a separate backup-gated and explicitly confirmed workflow; Schema Versioning owns its migration journal; Settings ensure is repository initialization, not schema migration.

M2-B remains PARTIAL. Complete mutating call-graph coverage, operation/idempotency handler mapping, dynamic dispatch and trigger callback ownership remain open. No source code was changed.


### M2-B PackVariants contract review

Read-only review confirms the existing PackVariants split is intentional: public self-locking single-item facade plus caller-held-lock single/batch implementations. StockCore and ProductCatalog call the single-item under-lock helper inside their own locked transactions; SupplyDomain uses the batch helper with operation-local snapshots and one append write. Do not mechanically replace batch calls with repeated single-item calls. No source change is justified yet; focused tests for lock preconditions, snapshot reuse, stable ordering, one batch append and retry behavior remain pending.

Clarification: the M1 count of 48 analyzer findings comprises 43 own-property checks, 3 array pushes and 2 projection-hook registry dispatches. It is not 48 dynamic invocation sites.


### PackVariants regression coverage gap review

Existing tests already cover one-write batch creation, duplicate request ID reuse, public facade delegation, operation snapshot reuse, inactive product/variant rejection and supply-line identity validation. Additional focused coverage is still required for: zero-lock rejection on both under-lock entrypoints; full batch result ordering; no-write paths; exact snapshot mutation boundaries; single-item create/reuse/reject behavior; and append acknowledgement-loss recovery with a stateful fake repository.

Source remains unchanged. Do not open a new branch until PR #54 is merged or closed. PR #54 is currently mergeable with all head checks passing, but its ancestry diverges from integration and must be reviewed before any merge.


### New PackVariants finding - batch snapshot atomicity

A source-level risk was identified in di3GetOrCreatePackVariantsUnderLock: newly generated variants are inserted into the caller-provided in-memory indexes during request iteration, but the durable batch append occurs only after the full loop. If a later request fails validation, the function throws without appending while earlier generated records remain in the supplied snapshot. A retry reusing that snapshot could observe a phantom variant ID.

Status: NEEDS REGRESSION / CALLER TRACE. Not yet classified as a production incident. Before source remediation, add a test for valid-first/invalid-later, assert no append and unchanged snapshots, then retry with the same snapshot. Trace all callers for snapshot reuse after exceptions. Preferred fix if confirmed: stage deltas locally, validate all requests, append once, then publish index mutations.


Caller trace refinement: the canonical caller is di3SaveSupplyDraft. It does not catch and continue after materialization failure; the Apps Script invocation aborts, and a later user retry creates a fresh snapshot. Phantom snapshot state is therefore not demonstrated to survive a canonical production retry. Keep this as a P2 robustness/API-contract test gap, not a confirmed production incident or P1.
