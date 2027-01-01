# RC9 M2-C — QA / Runner / CI Reconciliation

**Audit date:** 2027-01-02  
**Repository:** `brusvv/dots_inventory-`  
**Audit base:** `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308` (`docs/rc9-requirements-reconciliation`)  
**CI evidence head:** `2ec3492908f4cd73f53bcf97405cc76bb65642a9` (PR #59)  
**Scope:** source-level mapping of Apps Script QA modules, Node runners, recursive loaders, workflow invocation and exact-head CI evidence. No live GAS runtime was exercised.

## 1. Verdict

**M2-C: COMPLETE for source wiring and CI reconciliation.**

The repository contains:
- 20 Apps Script-compatible QA modules under `tests/apps_script/`;
- 14 Node runner scripts under `tools/run_*_tests.js`;
- 3 recursive full-tree runners using the shared deterministic loader;
- 1 additional recursive production loader with one explicit QA module;
- dedicated explicit-list runners and a standalone updater VM harness;
- CI workflow coverage for all 14 runners.

The QA README incorrectly stated 19 modules. This was a documentation defect; the count is corrected to 20 in this change.

This completion does not mean every business requirement is accepted, every test case is sufficient, or GAS Runtime Acceptance is complete.

## 2. QA module inventory and suite ownership

| QA module | Owning runner | Entry point / loading mode |
|---|---|---|
| `05_DI3_CoreTests.gs` | `run_core_domain_tests.js` | `di3RunCoreFoundationUnitTests`; recursive QA loader |
| `13_DI3_CatalogAndSupplyTests.gs` | `run_core_domain_tests.js` | `di3RunCatalogAndSupplyUnitTests`; recursive QA loader |
| `14_DI3_SupplyReceivingTests.gs` | `run_core_domain_tests.js` | `di3RunSupplyReceivingUnitTests`; recursive QA loader |
| `37_DI3_SupplyFullEditTests.gs` | `run_core_domain_tests.js` | `di3RunSupplyFullEditUnitTests`; recursive QA loader |
| `09_DI3_StockCoreTests.gs` | `run_fifo_replay_tests.js` | `di3RunStockCoreUnitTests`; explicit list |
| `18_DI3_OrderTests.gs` | `run_order_domain_tests.js` | `di3RunOrderDomainUnitTests`; explicit list |
| `35_DI3_HistoricalSupplyTests.gs` | `run_historical_supply_tests.js` | `di3RunHistoricalSupplyUnitTests`; recursive QA loader |
| `38_DI3_WarehouseDashboardTests.gs` | `run_warehouse_dashboard_tests.js` | `di3RunWarehouseDashboardUnitTests`; explicit list |
| `39_DI3_SupplyWorkspaceUxTests.gs` | `run_supply_workspace_ux_tests.js` | `di3RunSupplyWorkspaceUxUnitTests`; explicit list |
| `40_DI3_CatalogOrderUxTests.gs` | `run_catalog_order_ux_tests.js` | `di3RunCatalogOrderUxUnitTests`; explicit list |
| `41_DI3_SystemSafetyUxTests.gs` | `run_system_safety_ux_tests.js` | `di3RunSystemSafetyUxUnitTests`; explicit list |
| `42_DI3_FinanceSchemaTests.gs` | `run_finance_schema_tests.js` | `di3RunFinanceSchemaUnitTests`; explicit list |
| `42_DI3_TriggerLifecycleTests.gs` | `run_trigger_lifecycle_tests.js` | `di3RunTriggerLifecycleUnitTests`; explicit list |
| `43_DI3_FinanceDashboardDataTests.gs` | `run_finance_dashboard_tests.js` | `di3RunFinanceDashboardDataTests`; recursive production loader + explicit QA file |
| `49_DI3_SupplyCorrectionTests.gs` | `run_supply_correction_tests.js` | `di3RunSupplyCorrectionUnitTests`; recursive QA loader |
| `51_DI3_SupplyCorrectionRelationTests.gs` | `run_supply_correction_tests.js` | `di3RunSupplyCorrectionRelationUnitTests`; recursive QA loader |
| `53_DI3_SupplyCorrectionFifoPreviewTests.gs` | `run_supply_correction_tests.js` | `di3RunSupplyCorrectionFifoPreviewTests`; recursive QA loader |
| `55_DI3_SupplyCorrectionFifoIntegrationTests.gs` | `run_supply_correction_tests.js` | `di3RunSupplyCorrectionFifoIntegrationTests`; recursive QA loader |
| `57_DI3_SupplyCorrectionExecutionCoreTests.gs` | `run_supply_correction_tests.js` | `di3RunSupplyCorrectionExecutionCoreTests`; recursive QA loader |
| `60_DI3_SupplyCorrectionPackVariantTests.gs` | `run_supply_correction_tests.js` | `di3RunSupplyCorrectionPackVariantTests`; recursive QA loader |

The two QA modules with numeric prefix `42` have distinct full filenames and are both loaded by their respective runners. The shared recursive loader rejects duplicate basenames; the current full QA filenames are unique.

## 3. Runner-to-workflow mapping

| Node runner | Workflow invocation | CI responsibility |
|---|---|---|
| `run_core_domain_tests.js` | Quality Gates; Release Pipeline Checks | Core, catalog/supply, receipt and full-edit domain suites |
| `run_historical_supply_batch_import_tests.js` | Quality Gates; Release Pipeline Checks | Staging batch-import harness |
| `run_fifo_replay_tests.js` | Quality Gates; Release Pipeline Checks | FIFO replay and sequence tests |
| `run_order_domain_tests.js` | Quality Gates; Release Pipeline Checks | Order domain |
| `run_trigger_lifecycle_tests.js` | Quality Gates | Trigger lifecycle |
| `run_supply_workspace_ux_tests.js` | Quality Gates; Release Pipeline Checks | Supply workspace UX |
| `run_historical_supply_tests.js` | Quality Gates; Release Pipeline Checks | Historical supply |
| `run_supply_correction_tests.js` | Quality Gates | Six Supply Correction QA entrypoints |
| `run_catalog_order_ux_tests.js` | Quality Gates; Release Pipeline Checks | Catalog/order UX |
| `run_system_safety_ux_tests.js` | Quality Gates; Release Pipeline Checks | System safety and operation tests |
| `run_warehouse_dashboard_tests.js` | Quality Gates; Release Pipeline Checks | Warehouse dashboard |
| `run_finance_schema_tests.js` | Quality Gates; Release Pipeline Checks | Finance schema |
| `run_finance_dashboard_tests.js` | Quality Gates | Finance Dashboard data-driven tests |
| `run_github_deployment_manager_tests.js` | Release Pipeline Checks; GitHub Branch Selector Checks | Dedicated GitHub updater VM harness |

The quality-gates workflow invokes 13 of the 14 runner scripts. The remaining updater runner is invoked by the release-pipeline workflow and by the path-filtered branch-selector workflow. This is intentional workflow separation, not a missing CI invocation.

Additional release-pipeline commands `test_github_branch_tree_preflight.js` and `test_github_token_settings.js` are standalone harnesses, not members of the 14 `run_*_tests.js` inventory. The release-pipeline workflow also invokes several domain runners already invoked by Quality Gates; those are repeated checks, not additional unique QA modules.

## 4. Recursive loading and packaging boundary

The shared loader `tools/test_support/gs_file_loader.js` is used by:
- `run_core_domain_tests.js`: recursively loads `src/apps_script` and `tests/apps_script`, then invokes four domain suites;
- `run_historical_supply_tests.js`: recursively loads the same roots, then invokes the historical-supply suite;
- `run_supply_correction_tests.js`: recursively loads the same roots, then invokes six Supply Correction suites.

`run_finance_dashboard_tests.js` recursively loads production source only and explicitly appends `43_DI3_FinanceDashboardDataTests.gs`.

The other Apps Script QA runners use explicit source lists. `run_github_deployment_manager_tests.js` is a dedicated Node VM harness for updater modules and fixtures; it is not one of the 20 QA modules. `run_historical_supply_batch_import_tests.js` loads its two staging files and is likewise outside the QA-module count.

The production bundle is built from `tools/build/source-manifest.json`; QA modules and runtime probes are not production manifest entries. The QA package copy under `QA_Tools/Apps_Script_Tests/` is for the installation package and is not an instruction to upload tests into a live project.

## 5. C-06 probe boundary

`run_system_safety_ux_tests.js` loads `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs` as source in its isolated Node VM. The relevant tests exercise the pure marker-classification helper and inspect the probe function source text. They do not execute the two-session ScriptLock contention scenario against Apps Script services.

Therefore:
- source-level probe checks are covered by Node CI;
- WP-3 / C-06 live concurrency probe remains **NOT RUN**;
- no runtime write/concurrency probe is authorized by this audit.

## 6. Exact CI evidence

Evidence is tied to PR #59 head `2ec3492908f4cd73f53bcf97405cc76bb65642a9`.

| Workflow | Run ID | Result | Verified steps |
|---|---:|---|---|
| Apps Script Quality Gates | `53204673891` | **PASS** | All 28 job steps completed successfully, including all 13 quality-gate runner commands and backup retention |
| Release Pipeline Checks | `53204663345` | **PASS** | Release contract job passed; source regression aggregate, updater harness and release policy checks completed |
| Branch Provenance | `53204673912` | **PASS** | Exact branch provenance validation |

Quality Gates test outputs:
- Core foundation/catalog/supply/full-edit: 325 passed, 0 failed.
- Historical supply batch staging: 11 passed, 0 failed.
- FIFO replay: 77 passed, 0 failed.
- Order domain: 43 passed, 0 failed.
- Trigger lifecycle: 7 passed, 0 failed.
- Supply Workspace UX: 25 passed, 0 failed.
- Historical Supply: 14 passed, 0 failed.
- Supply Correction: 146 passed, 0 failed.
- Catalog/Order UX: 25 passed, 0 failed.
- System Safety UX: 48 passed, 0 failed.
- Warehouse Dashboard: 13 passed, 0 failed.
- Finance Schema: 4 passed, 0 failed.
- Finance Dashboard: 32 passed, 0 failed.
- Backup retention: 18 scenarios passed.

The total is 788 successful cases/scenarios across the Quality Gates job. Release Pipeline Checks separately reports 110 GitHub Deployment Manager tests, 15 Git tree preflight fixture tests, and 7 GitHub token/menu tests passed. Repeated domain suites in that workflow are not counted again in the unique total.

## 7. Findings and disposition

| Finding | Disposition |
|---|---|
| QA README says 19 while tree contains 20 QA modules | Corrected to 20 |
| 14 runner scripts vs 13 invocations in Quality Gates | No gap: updater runner is invoked by Release Pipeline and Branch Selector workflows |
| Recursive runners not visible from explicit-file-list AST metric | Covered by shared-loader audit and explicit root analysis |
| C-06 probe source loaded in System Safety runner | Node tests do not perform live contention; WP-3 remains NOT RUN |
| QA files installed under QA_Tools package directory | Package-only test resources; do not upload into live Apps Script project |

## 8. M2 exit impact

- **M2-C: COMPLETE** — source wiring, 20 QA modules, 14 runner scripts, recursive loader behavior and workflow invocation have been reconciled.
- **M2-D: OPEN** — analyzer precision work remains.
- **M2-E: OPEN** — final M2 review and disposition remain.
- **M3: BLOCKED** until M2-E is complete and any source-move slice is explicitly bounded.
- Runtime acceptance, WP-3 concurrency and disposable-sheet user acceptance remain separate workstreams and are not changed by this source/CI audit.

No Apps Script production module was changed. No live Apps Script project, spreadsheet, Drive folder, backup, restore, migration, FIFO rebuild, deployment or production data was touched.
