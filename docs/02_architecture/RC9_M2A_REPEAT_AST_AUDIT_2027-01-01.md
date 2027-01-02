# RC9 M2-A — Repeat AST Architecture Inventory

**Audit source:** GitHub Actions artifact apps-script-ast-audit from Apps Script Quality Gates run 53148792172  
**Exact source commit audited:** 6fa83900f0313af35fa48f5cfe64749465ce18bd  
**Artifact ID:** 18405476398  
**Scope:** read-only production source AST and runner analysis. This is not GAS runtime evidence.

## 1. Executive result

The repeat AST inventory completed successfully with zero parse errors, zero duplicate global names, zero production file-dependency SCCs and zero top-level initializer cycles.

The targeted M2 boundary work has reduced the AST-reported cross-module private call edges to **15**, targeting **12 private helper functions** across **5 caller files** and **12 file pairs**. This is a measurable inventory, not a claim that all remaining calls are defects. The remaining edges are concentrated in setup/migration orchestration, one Order Workspace → Order Workflow call, one Money Migration → Money Core call, and two Supply Correction internal collaborations.

The audit is **M2-A evidence complete, M2 overall remains open**. Ownership dispositions, analyzer precision, and exact runner-to-workflow reconciliation are still required.

## 2. Structural metrics

| Metric | Result |
|---|---:|
| Production .gs files | 78 |
| Top-level symbols / unique global names | 1,096 / 1,096 |
| Function declarations | 992 |
| Function-call edges | 3,269 |
| Cross-file call edges | 1,971 |
| File dependency edges | 379 |
| Duplicate global names | 0 |
| Parse errors | 0 |
| Production strongly connected components | 0 |
| Top-level initializer cycles | 0 |
| Dynamic-dispatch sites | 48 |
| Global binding writes | 4 |
| Global object member mutations | 2 |
| Top-level initializers conservatively classified as side-effectful | 33 |

The 33 initializer findings are conservative call-bearing classifications, not evidence of 33 external side effects. The 48 dispatch sites are not 48 defects; they include property/method dispatch, callback-style indirection and hook registries.

## 3. Remaining cross-module private calls

15 call edges target 12 private helpers:

| Caller → target module | Private target | Calls | Initial disposition |
|---|---|---:|---|
| Setup → SchemaRegistry | di3UpgradeStockLotsSchema_ | 1 | Migration orchestration; review as explicit migration API |
| Setup → SchemaRegistry | di3UpgradeSupplyPlanningDatesSchema_ | 1 | Migration orchestration; review as explicit migration API |
| Setup → OrderDomain | di3UpgradeOrderSettlementSchema_ | 1 | Migration orchestration; review ownership |
| Setup → IncrementalFifo | di3EnsureIncrementalFifoReady_ | 1 | Setup orchestration; public readiness facade candidate |
| Setup → SettingsRepository | di3EnsureSettingsRepository_ | 1 | Setup orchestration; public ensure facade candidate |
| Setup → MoneyCore | di3EnsureMoneyMinorUnitsState_ | 1 | Setup orchestration; public ensure facade candidate |
| Setup → MoneyCore | di3UpgradeStockAllocationsMoneySchema_ | 1 | Migration orchestration; explicit migration API candidate |
| Setup → MoneyCore | di3UpgradeStockLotsMoneySchema_ | 1 | Migration orchestration; explicit migration API candidate |
| Setup → SchemaVersioning | di3EnsureSchemaVersioning_ | 1 | Setup orchestration; public ensure facade candidate |
| StockCore → IncrementalFifo | di3EnsureIncrementalFifoReady_ | 1 | Stock bootstrap dependency; coordinate with Setup edge |
| StockCore → MoneyCore | di3EnsureMoneyMinorUnitsState_ | 1 | Stock bootstrap dependency; coordinate with Setup edge |
| OrderWorkspace → OrderWorkflow | di3RefreshAllOrderFifoSnapshots_ | 1 | Order projection boundary; review public facade |
| MoneyMigration → MoneyCore | di3UpgradeStockLotsMoneySchema_ | 1 | Migration composition; review API and call order |
| SupplyCorrectionOperation → SupplyCorrectionExecutionCore | di3EnsureSupplyCorrectionCostHistory_ | 1 | Same-domain internal collaboration; may remain private if ownership is explicit |
| SupplyCorrectionOperation → SupplyCorrectionPackVariantProjection | di3ReconcileCurrentPackVariantsForProducts_ | 1 | Same-domain internal collaboration; may remain private if ownership is explicit |

Do not mechanically remove every underscore. First classify whether the call crosses a true domain/application boundary or is an intentional same-domain implementation collaboration. Any facade change must preserve migration order, lock ownership, operation idempotency and recovery semantics.

## 4. Global state and initializer findings

- Four binding writes target DI3_SCRIPT_LOCK_DEPTH_, all inside di3WithLock_ in RuntimeServices.
- Two global object member mutations are the FIFO and Order Workspace projection hook registries. Both are intentional registries and dispatch in sorted key order.
- 104 top-level variable initializers exist; zero are top-level executable initializers.
- 33 initializers are conservatively flagged because of calls such as object construction/inspection. They require analyzer classification, not blanket refactoring.

## 5. Dynamic dispatch and unresolved direct-call findings

There are 48 dynamic-dispatch sites. The previous M1 classification indicates most are ordinary JavaScript own-property checks or array operations, with two projection hook registry calls. The remaining sites must be classified by concrete runtime target: menu handler, operation registry, callback, trigger lifecycle, projection registry or opaque dispatch.

The analyzer reports 15 unresolved direct-call names: String, Number, isNaN, assign, Boolean, encodeURIComponent, build, callback, Error, readHistory, verifyHistoryId, ensureEvent, predicate, handler, and makeId. These include standard built-ins, method names and lexical local callbacks; they must not be treated as 15 missing project functions. Improve lexical/builtin resolution with fixtures rather than adding a broad allowlist.

## 6. QA runner inventory

- 14 runner scripts were found.
- 20 explicit source-file lists were found by the analyzer.
- 0 dynamic directory scans.
- 0 runner parse errors.

Runner inventory:
- tools/run_catalog_order_ux_tests.js
- tools/run_core_domain_tests.js
- tools/run_fifo_replay_tests.js
- tools/run_finance_dashboard_tests.js
- tools/run_finance_schema_tests.js
- tools/run_github_deployment_manager_tests.js
- tools/run_historical_supply_batch_import_tests.js
- tools/run_historical_supply_tests.js
- tools/run_order_domain_tests.js
- tools/run_supply_correction_tests.js
- tools/run_supply_workspace_ux_tests.js
- tools/run_system_safety_ux_tests.js
- tools/run_trigger_lifecycle_tests.js
- tools/run_warehouse_dashboard_tests.js

The 20 explicit lists are not equivalent to 20 QA files, nor do they alone prove that all QA files and entrypoints are invoked. The next M2-C task must reconcile the full QA inventory, runner loading behavior, entrypoint invocation and CI workflow jobs.

## 7. M2-A disposition and next tasks

**M2-A: COMPLETE — AST inventory captured on exact integration HEAD.**

Next:
1. M2-B — create module ownership map for all 78 production files, identifying layer/domain, public entrypoints, private implementation, allowed dependencies, lock owner and operation/idempotency owner.
2. M2-C — reconcile QA files, runner entrypoints, runner scripts and CI jobs; record actual test counts and evidence.
3. M2-D — improve analyzer precision for built-ins, lexical locals and dynamic dispatch with regression fixtures.
4. M2-E — publish final M2 findings/dispositions and decide whether any safe M3 decomposition is justified.

No source module was moved or changed by this audit. No GAS runtime, production workbook, deployment, migration, FIFO rebuild, restore or production data mutation was performed.
