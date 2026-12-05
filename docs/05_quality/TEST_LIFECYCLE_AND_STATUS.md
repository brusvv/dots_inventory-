# Test lifecycle and status

## Purpose

This document separates three questions that must not be collapsed into one label:

1. **Lifecycle:** is this test still maintained and valid for the current source?
2. **Execution result:** what happened the last time it ran?
3. **Acceptance evidence:** what environment and behavior did the run actually verify?

A test can be ACTIVE and still have a last result of FAIL or NOT_RUN. A test can have passed months ago and now be REVIEW_REQUIRED because its assumptions no longer match the current schema or source. “Executed” is not a lifecycle state.

## Canonical lifecycle labels

| Lifecycle | Meaning | May be used as a current gate? |
|---|---|---|
| `ACTIVE` | Maintained, aligned with the current source contract, and intended for routine regression/acceptance. | Yes, within its stated scope. |
| `NEEDS_REFACTOR` | The test has continuing value, but its implementation or assumptions must be updated before it can validate the current source. | No, until refactored and revalidated. |
| `REVIEW_REQUIRED` | Its future value or correct classification is not yet established; inspect before deciding whether to refactor, keep as legacy, retire or discard. | No. |
| `LEGACY` | Intentionally retained to validate a still-supported older release/schema or a compatibility path. | Only for that explicitly named legacy target, never as an RC9 gate. |
| `DEPRECATED` | A named replacement exists; this test should no longer be used for new validation. | No. Keep only for migration/traceability until removed. |
| `RETIRED` | No longer part of supported validation; retained only as historical evidence or archived source. | No. |

Use `NEEDS_REFACTOR` when the test is known to be worth preserving and updating; use `REVIEW_REQUIRED` when its future is not yet decided. `LEGACY` is not a synonym for obsolete: it is reserved for tests that still serve an explicit older-version support or compatibility purpose. Do not use “completed” or “executed” to mean obsolete. In Russian, use “выполнен” for a run, “устарел / выведен из эксплуатации” for lifecycle, and “актуальный” for ACTIVE.

`DISCARD` is a deletion decision, not a storage folder or normal lifecycle. Use it only after checking references, CI/workflow usage, replacement coverage and historical value. Record the reason, then delete the file; do not accumulate a permanent `discard/` junk drawer. `RETIRED` is the right place when historical value remains.

## Execution-result labels

Execution result belongs to an individual run, not to the test's permanent lifecycle.

| Result | Meaning |
|---|---|
| `NOT_RUN` | No run evidence is recorded for the relevant source revision/environment. |
| `PASS` | All assertions passed in the recorded run. |
| `FAIL` | One or more assertions failed. |
| `BLOCKED` | The run could not validly start or continue because a prerequisite was missing. |
| `SKIPPED` | The test was intentionally not executed; record why. |

A PASS must always identify the exact commit/source revision, command or probe, environment, timestamp/run link, and scope. Never carry a PASS forward to a different source revision without rerunning or explicitly documenting why the evidence remains applicable.

## Acceptance-evidence classes

Keep these separate in reports and the RC9 checklist:

- Static syntax/source checks.
- Local Node regression tests and mocked tests.
- Apps Script unit-test functions.
- Live Apps Script / Google Sheets runtime probes.
- Disposable-workbook integration and fault-injection tests.
- Visual/manual acceptance (for example, Dashboard rendering).

A Node test passing does not prove that Apps Script services, installed triggers, Drive backup/restore, concurrent executions or actual spreadsheet rendering work.

## Current modular feature-branch inventory — 2026-12-05

The current `feature/apps-script-modular-architecture` tree has **67 production modules**, **19 QA modules** under `tests/apps_script/`, and **13 runtime probe/fixture files** under `runtime/probes/`. QA files are outside `src/apps_script/`, outside `source-manifest.json` and outside the production candidate bundle.

The 19 QA modules are: 12 test families carried from the dev baseline, six Supply Correction modules, and `42_DI3_TriggerLifecycleTests.gs` added on the modular branch. Their exact module-to-runner associations are in [M1 function-level module inventory](../02_architecture/M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md).

The three full-tree runners now use a shared recursive loader; focused runners retain explicit file lists. Quality Gates #47525405140 verifies the recursive loader and AST schema-v3 private-helper report; the loader fixture tests pass 3/3 and the full configured regression sequence passes. Ten explicit-path runners must be updated as their referenced modules move into nested folders.

## Dev-baseline test suites

The following table records the maintained source-level suites and validation entry points present in the `dev` baseline when this lifecycle document was established. Their lifecycle is ACTIVE; their latest run result must be taken from the RC9 checklist and CI for the exact commit, not inferred from this table. The modular feature branch adds the Trigger Lifecycle and Supply Correction runner entries noted below.

| Area | Entry point | Main coverage |
|---|---|---|
| Syntax | `bash tools/check_syntax.sh` | Apps Script source syntax. |
| Core foundation / catalog / supplies | `node tools/run_core_domain_tests.js` | Previously uninvoked pure suites `05`, `13`, `14` and `37`; now run together from the complete source snapshot. |
| FIFO | `node tools/run_fifo_replay_tests.js` | Stock Core / FIFO replay regression. |
| Orders | `node tools/run_order_domain_tests.js` | Order domain rules. |
| Supplies | `node tools/run_historical_supply_tests.js` | Historical supply unit coverage. |
| Historical supply batch staging | `node tools/run_historical_supply_batch_import_tests.js` | Source-only validation of the 11-document historical import fixture; explicitly remains read-only and fail-closed. |
| Supply workspace | `node tools/run_supply_workspace_ux_tests.js` | Supply form/workspace behavior. |
| Catalog and orders UX | `node tools/run_catalog_order_ux_tests.js` | Product/catalog and order workspace UX. |
| System safety | `node tools/run_system_safety_ux_tests.js` | Operation/recovery and safety UX. |
| Warehouse dashboard | `node tools/run_warehouse_dashboard_tests.js` | Dashboard source-level regression. |
| Finance | `node tools/run_finance_schema_tests.js` | Finance schema and calculation contracts. |
| Trigger lifecycle | `node tools/run_trigger_lifecycle_tests.js` | Managed edit-trigger lifecycle (modular-branch QA module). |
| Supply Correction | `node tools/run_supply_correction_tests.js` | Source audit, relation journal, FIFO preview/integration, execution core and PackVariant projection. |
| GitHub updater | `node tools/run_github_deployment_manager_tests.js` | Release, backup, preview, installer and rollback behavior. |
| Git tree preflight | `node tools/test_github_branch_tree_preflight.js` | Branch tree validation and fail-closed download preflight. |
| Runtime source audit | `node --test tools/tests/audit_apps_script_snapshot.test.js` | Snapshot auditor and read-only runtime source-audit probe contract. |
| Release manifest | `node tools/test_release_manifest.js` | Release manifest validation. |
| Release tag policy | `bash tools/test_release_tag_policy.sh` | Release tag policy. |

### Historical dev source layout (not the modular feature branch)

In the older `dev` baseline, pure and structural Apps Script test modules remained beside application source in `src/apps_script/`: `05_DI3_CoreTests.gs`, `09_DI3_StockCoreTests.gs`, `13_DI3_CatalogAndSupplyTests.gs`, `14_DI3_SupplyReceivingTests.gs`, `18_DI3_OrderTests.gs`, `35_DI3_HistoricalSupplyTests.gs`, `37_DI3_SupplyFullEditTests.gs`, and `38`–`42` test modules. This is not the modular feature-branch layout. In `feature/apps-script-modular-architecture`, the 19 QA modules are stored under `tests/apps_script/`, and the D-09 fixture is under `runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs`.

`25_DI3_GridSafetyTests.gs` was not a pure unit suite: it created and compacted a real Sheets tab, so its runtime behavior is represented by `runtime/probes/active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs`. The older `48_DI3_GitHubInstallNewFileProbe.gs` was a one-off RT-04 new-file installation probe; it is not part of the current production manifest or runtime acceptance inventory. The maintained D-09 lifecycle fixture is a separate read-only installer test asset, not a production module. Whether a function was run locally, in Apps Script, or through a VM runner must be established from the runner/CI evidence.

## Runtime probe inventory

Runtime probes are temporary diagnostic assets, not production modules. Read [RUNTIME_PROBES.md](../04_platform/runtime/RUNTIME_PROBES.md) before use. The current classification is:

| Probe | Lifecycle | Safety / reason |
|---|---|---|
| [`active/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs`](../../runtime/probes/active/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs) | `ACTIVE` | Read-only inspection once installed, but adding/removing the temporary file is a project source write. Use only on an approved disposable target. Paired with the active snapshot auditor tests. |
| [`active/DI3_C06_LOCK_CONTENTION_PROBE.gs`](../../runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs) | `ACTIVE` | Controlled two-execution ScriptLock probe; runtime acceptance remains a separate pending gate. Test copy only. |
| [`active/DI3_C10_MONEY_RANGE_RUNTIME_PROBE.gs`](../../runtime/probes/active/DI3_C10_MONEY_RANGE_RUNTIME_PROBE.gs) | `ACTIVE` | Read-only/in-memory money rounding vectors; verify against current Money Core before each planned acceptance batch. |
| [`active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs`](../../runtime/probes/active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs) | `ACTIVE` | Mutates only a temporary sheet: compacts the test grid, verifies frozen panes, and deletes the sheet in `finally`. Disposable workbook only. |
| [`active/DI3_WarehouseChartRuntimeProbe.gs`](../../runtime/probes/active/DI3_WarehouseChartRuntimeProbe.gs) | `ACTIVE` | Creates a temporary sheet and charts for real Google Sheets chart-rendering inspection; run on a disposable copy and perform explicit cleanup. |
| [`active/DI3_WarehouseDashboardOrderDiagnosticsProbe.gs`](../../runtime/probes/active/DI3_WarehouseDashboardOrderDiagnosticsProbe.gs) | `ACTIVE` | Read-only current-source diagnostic; compares actual helper rows with the current chart-data builder. Use a test copy because output may include product data. |
| [`needs_refactor/DI3_C04_ALL_TYPES_FAULT_INJECTION_PROBE.gs`](../../runtime/probes/needs_refactor/DI3_C04_ALL_TYPES_FAULT_INJECTION_PROBE.gs) | `NEEDS_REFACTOR` | Mutating fault injection. Header and prerequisite messages still identify an RC8 bundle; revalidate operation handlers, write boundaries and recovery expectations against current v4/RC9 before use. |
| [`needs_refactor/DI3_C08_READ_RUNTIME_PROBE.gs`](../../runtime/probes/needs_refactor/DI3_C08_READ_RUNTIME_PROBE.gs) | `NEEDS_REFACTOR` | Read-only TextFinder benchmark, but its contract and comments explicitly refer to RC8 read paths. Revalidate schema keys, fallback thresholds and current repository implementation before comparing results. |
| [`needs_refactor/DI3_SUPPLY_CANCEL_FAULT_INJECTION_PROBE.gs`](../../runtime/probes/needs_refactor/DI3_SUPPLY_CANCEL_FAULT_INJECTION_PROBE.gs) | `NEEDS_REFACTOR` | Permanently cancels two test supplies and injects failures. RC8-specific preconditions and cancellation semantics must be reconciled with current supply lifecycle and RC9 scope. |
| [`needs_refactor/DI3_SUPPLY_CATALOG_RUNTIME_PROBE.gs`](../../runtime/probes/needs_refactor/DI3_SUPPLY_CATALOG_RUNTIME_PROBE.gs) | `NEEDS_REFACTOR` | Its assertions explicitly expect schema version 2 and RC8 migration keys, while current project baseline is v4. It will produce misleading results on the current baseline until rewritten. |
| [`needs_refactor/DI3_SUPPLY_EDIT_CANCEL_RUNTIME_PROBE.gs`](../../runtime/probes/needs_refactor/DI3_SUPPLY_EDIT_CANCEL_RUNTIME_PROBE.gs) | `NEEDS_REFACTOR` | Its header says v3/RC8 and it expects a 13-column register; current `DI3_SUPPLY_REGISTER_HEADERS` contains 14 columns. Refresh before use. |
| [`installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs`](../../runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs) | `ACTIVE` | Read-only D-09 complete-file-set installer fixture; include only in the dedicated updater lifecycle test payload. |
| [`61_DI3_SupplyCorrectionRuntimeProbe.gs`](../../runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs) | `ACTIVE` | Read-only full-workbook before/after snapshot for Supply Correction preview; restored disposable workbook only. |

**Execution rule:** do not run `NEEDS_REFACTOR` or `REVIEW_REQUIRED` probes as current RC9 acceptance tests. Refactor a `NEEDS_REFACTOR` probe against current source, run static/syntax checks, review whether it mutates business data, then reclassify it as ACTIVE. For `REVIEW_REQUIRED`, first decide whether it deserves refactoring, legacy retention, retirement or deletion. For mutating probes, require a disposable restored workbook, a verified backup and separate explicit approval for the exact operation.

## CI coverage note

The `.github/workflows/quality-gates.yml` workflow now includes `dev` in both push and pull-request branch filters. The `release-pipeline-tests.yml` workflow also includes `dev`, so release-contract and updater regressions are checked there. Both workflows include the core foundation/catalog/supply/full-edit runner and the historical-supply staging validator. A workflow run must still be checked for the exact commit; the presence of a trigger is not evidence that a run passed.

## Historical dev source verification — 2026-11-30 baseline

> The run IDs below document the older dev baseline. They are not the latest verification of the modular feature branch. Current modular-branch QA/AST evidence is recorded in the M1 inventory and RC9 checklist.


The current dev tree passed both regression workflows:

- [Apps Script quality gates, run 46356530300](https://github.com/brusvv/dots_inventory-/actions/runs/46356530300) — PASS on source/test commit `f2fed68d59994f353b563927a3dfd92728393df6`.
- [Release pipeline checks, run 46356545529](https://github.com/brusvv/dots_inventory-/actions/runs/46356545529) — PASS on current documentation/test tree `57f6a27f0af487fc57d3a00d042340adc10d8edc`.

Evidence from the release-pipeline run:

- Syntax: 61 `.gs` files across application source, runtime probes and staging.
- Snapshot auditor: 8/8.
- Core foundation/catalog/supply/full-edit: 64 tests (13 + 12 + 17 + 22).
- Historical supply batch staging: 11/11 fail-closed source checks.
- Existing domain/UX suites: FIFO 46, order 26, supply workspace 17, historical supply 12, catalog/order UX 19, system safety 39, warehouse dashboard 11, finance 4.
- GitHub deployment manager: 89 tests; Git tree preflight: 11 fixture tests.
- Release manifest: 15 tests; Project Docs packager: 9 checks; Stable/Preview tag policy: PASS.

All steps passed. This is source/Node/CI evidence only; it does not establish live Apps Script, Sheets, Drive, LockService or visual dashboard acceptance.

## Source of truth for run results

- [RC9 work plan and acceptance checklist](../01_project/RC9_WORK_PLAN_CHECKLIST.md) — current status, exact commits, CI links and pending runtime gates.
- [Roadmap and status](../01_project/ROADMAP_AND_STATUS.md) — priorities and project-level state.
- [Runtime probe instructions](../04_platform/runtime/RUNTIME_PROBES.md) — probe behavior and safety constraints.

Update lifecycle here only when a test is replaced, its assumptions change, or it is formally retired. Record individual run outcomes in the RC9 checklist/evidence log rather than flipping the lifecycle label after every run.
