# Apps Script source inventory

This index describes the `dev` source tree. At the current dev baseline it contains **48 Apps Script modules** and **11 runtime probes**. The grid-safety integration check is kept outside the production source set under `runtime/probes/active/`; the GitHub install lifecycle fixture remains in source intentionally because it is part of complete-file-set updater acceptance.

A separate branch, `feature/supply-correction-fifo-replay`, contains an additional Supply Correction implementation line with its own module numbering (47–60). Those modules are **not present in dev** and are listed in a separate section below. Do not combine the two module inventories or copy modules across branches without reconciling the overlapping module numbers and exact source dependencies.

The base `.gs` modules originated from the supplied `40.rar`; current source facts must always be checked against the exact branch HEAD. This repository does not infer whether a numeric gap in module names is intentional.

| Module | Role inferred from module name/content |
|---|---|
| `00_DI3_AppConfig.gs` | Central application configuration / timezone |
| `00_DI3_SchemaRegistry.gs` | System table schemas and schema repository helpers; `V3_Orders` now includes `commission_payer` |
| `01_DI3_ProductIdentity.gs` | Product identity normalization |
| `02_DI3_ProductsRepository.gs` | Product repository |
| `03_DI3_PackVariants.gs` | Pack variants |
| `04_DI3_Setup.gs` | Setup orchestration |
| `05_DI3_CoreTests.gs` | Core foundation tests |
| `07_DI3_StockCore.gs` | Stock core, FIFO valuation and stock operations; full replay uses correction-aware source-order aliases for same-timestamp movement/lot ordering; warehouse totals include average known FIFO unit cost |
| `08_DI3_WarehouseManager.gs` | Warehouse management workspace; explicit YES/NO before manual IN/OUT posting |
| `09_DI3_StockCoreTests.gs` | Stock core/FIFO tests, including replay event read-back, target-projection verification before COMMITTED and FIFO run-record append verification (49 FIFO replay tests in runner) |
| `10_DI3_ProductCatalog.gs` | Product catalogue and product form |
| `11_DI3_SupplyDomain.gs` | Supply domain and supply form |
| `12_DI3_SupplyReceiving.gs` | Supply stage transitions, receipt/cancellation and recovery dispatch; register refresh writes target rows before stale-row cleanup to preserve user-entered next-stage dates/times on retry |
| `13_DI3_CatalogAndSupplyTests.gs` | Catalog/supply tests |
| `14_DI3_SupplyReceivingTests.gs` | Receiving tests |
| `15_DI3_OrderDomain.gs` | Order domain, buyer/seller commission payer split, percent input normalization and additive V3_Orders schema migration |
| `16_DI3_OrderWorkflow.gs` | Order creation, dispatch and returns; return FIFO allocations are resolved by original dispatch movement ID rather than latest global FIFO run; settlement applies commission payer to seller revenue and buyer payment |
| `17_DI3_OrderWorkspace.gs` | Order form / register workspace; B3 selects who pays platform commission |
| `18_DI3_OrderTests.gs` | Order-domain calculation, transition and F-01 return/FIFO regression tests |
| `19_DI3_WarehouseViews.gs` | Warehouse dashboard, value chart and stock journal; chart diagnostics, height-aware grid retention, independent view refresh and pending-operation journal warning |
| `20_DI3_FifoHistoryWorkspace.gs` | FIFO history workspace |
| `21_DI3_ReleaseDiagnostics.gs` | Release diagnostics |
| `22_DI3_MenuAndFilterUtils.gs` | Menus, filters and shared UI helpers |
| `23_DI3_PeriodGuard.gs` | Financial period guard |
| `24_DI3_IncrementalFifo.gs` | Incremental/full FIFO projections, F-06 archive/recovery; verifies FIFO run-record persistence, replay event persistence and active allocation/lot target fingerprints before COMMITTED |
| `26_DI3_EventDispatcher.gs` | Unified event dispatcher |
| `27_DI3_OperationExecutor.gs` | Operation registry, immutable payload, retry/recovery; 45,000-character fail-closed payload-size guard |
| `28_DI3_InstallationPreflight.gs` | Installation preflight, including V3_Orders v2→v3 migration validation |
| `29_DI3_SettingsRepository.gs` | Settings repository |
| `30_DI3_MoneyCore.gs` | Integer money calculations and rounding |
| `31_DI3_FinanceDashboard.gs` | Finance dashboard; commission payer changes buyer-paid and seller-revenue metrics; table columns are resolved by schema field names |
| `32_DI3_BackupRestore.gs` | Backup and restore; flushes pending spreadsheet writes before backup snapshot/copy |
| `33_DI3_SchemaVersioning.gs` | Schema versioning and migrations through schema v4; v3 adds `commission_payer`, v4 adds `business_date` from `created_at` using the configured timezone |
| `34_DI3_HistoricalSupply.gs` | Historical supply entry and receipt; confirmation dialogs run outside global lock, then state/form fingerprint is revalidated under lock before writes |
| `35_DI3_HistoricalSupplyTests.gs` | Historical supply tests |
| `36_DI3_SupplyFullEdit.gs` | Full supply edit Phase A/B |
| `37_DI3_SupplyFullEditTests.gs` | Full supply edit tests |
| `38_DI3_WarehouseDashboardTests.gs` | Warehouse dashboard chart and average-known-cost tests |
| `39_DI3_SupplyWorkspaceUxTests.gs` | UX-01–UX-03 regression tests for Supply Workspace and FIFO menu safety |
| `40_DI3_CatalogOrderUxTests.gs` | UX-04–UX-06 regression tests for Catalog, Order and navigation |
| `41_DI3_SystemSafetyUxTests.gs` | UX-07–UX-10 regression tests for confirmations before batch recovery, Money/FIFO migration, period reopening and manual warehouse movement; extended for payload guard and backup flush checks |
| `42_DI3_FinanceSchemaTests.gs` | Four local tests for Finance Dashboard schema-name column mapping and the removal of hard-coded source-table indexes |
| `43_DI3_GitHubDeploymentManager.gs` | D-03/D-04 release inspection, immutable manifest/source validation, Apps Script project read and verified Drive source backup; updater v0.2.0 schema/timezone compatibility gate; D-09 pinned branch selection and Git blob SHA-1 verification |
| `44_DI3_GitHubInstallPreview.gs` | D-05 read-only preview of pinned release source files; preserves target manifest, non-server files and unmanaged local modules |
| `45_DI3_GitHubConfirmedInstaller.gs` | D-05 explicitly confirmed complete-project write with verified backup, concurrency recheck and exact post-write verification |
| `46_DI3_GitHubCodeRollback.gs` | D-06 verified Apps Script source rollback from a matching Drive backup while preserving the target manifest |
| `47_DI3_GitHubInstallLifecycleProbe.gs` | D-09 read-only runtime fixture: reports installed probe revision and Script ID for create/update/cancel acceptance |


## Historical Supply Correction feature branch — separate source line

The following numbered files were observed on `feature/supply-correction-fifo-replay` (historical tree snapshot). They are not in the `dev` source set and use module numbers that overlap with the GitHub updater fixture in `dev`. The final row is a runtime probe artifact, not an application module; in the later compare-preview/integrated line it was moved to `runtime/probes/` under module number 61.

| Module on feature branch | Role recorded in the earlier inventory |
|---|---|
| `47_DI3_SupplyCorrection.gs` | SC-01 read-only audit of original receipt-to-ledger/detail/lot/FIFO mapping; read-only product index for correction preview. |
| `48_DI3_SupplyCorrectionTests.gs` | SC-01 source-audit regression tests. |
| `49_DI3_SupplyCorrectionRelations.gs` | SC-02 append-only correction relation journal; verifies every requested event and global sequence uniqueness after append before advancing. |
| `50_DI3_SupplyCorrectionRelationTests.gs` | SC-02 relation lifecycle/integrity tests, including partial append detection and retry. |
| `51_DI3_SupplyCorrectionFifoPreview.gs` | SC-03 candidate FIFO preview and effective event snapshot. |
| `52_DI3_SupplyCorrectionFifoPreviewTests.gs` | SC-03 candidate preview tests. |
| `53_DI3_SupplyCorrectionFifoIntegration.gs` | Effective FIFO stream integration for REPLACE / REMOVE / ADD. |
| `54_DI3_SupplyCorrectionFifoIntegrationTests.gs` | Effective FIFO stream, source-order aliases, correction fingerprint and operation-scoped FULL replay recovery regressions. |
| `55_DI3_SupplyCorrectionExecutionCore.gs` | SC-04 staged source rows and correction cost history. |
| `56_DI3_SupplyCorrectionExecutionCoreTests.gs` | SC-04 execution core, return guard, retry-safe register refresh and partial cost-history append recovery tests. |
| `57_DI3_SupplyCorrectionOperation.gs` | Immutable `SUPPLY_CORRECTION` operation, preview, explicit mutating entry point and fail-closed ORDER_RETURN source-lot preflight. |
| `58_DI3_SupplyCorrectionPackVariantProjection.gs` | Reconcile current PackVariants flags against latest received supply after correction. |
| `59_DI3_SupplyCorrectionPackVariantTests.gs` | PackVariants correction projection tests. |
| `60_DI3_SupplyCorrectionRuntimeProbe.gs` | Historical read-only preview probe; not an application module. Later stored separately as `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs`, outside the production source set. |

Additional local tools: `tools/run_core_domain_tests.js` runs the previously uninvoked pure suites in modules 05, 13, 14 and 37; `tools/run_fifo_replay_tests.js` runs Stock Core/FIFO tests; `tools/run_order_domain_tests.js` runs order-domain tests; `tools/run_historical_supply_tests.js` runs historical supply unit tests; `tools/run_historical_supply_batch_import_tests.js` validates the read-only staging fixture; `tools/run_supply_workspace_ux_tests.js`, `tools/run_catalog_order_ux_tests.js`, `tools/run_system_safety_ux_tests.js`, `tools/run_warehouse_dashboard_tests.js` and `tools/run_finance_schema_tests.js` run their corresponding source-level suites. Updater and release tests are maintained in their dedicated runners.


## Current modular integration branch — 2026-12-03

This section supersedes the older feature-branch numbering note above when working on `feature/apps-script-modular-architecture`. The older tables remain historical snapshots of `dev` and `feature/supply-correction-fifo-replay`; they are not the current production manifest.

At code/test commit `3f366cfdf9aa116fe514689a80d76ea8672484c1` (current documentation HEAD `8c89e20da9f39b5aa749e4163e5f9fc073253be6`), Supply Correction files are separated as follows:

| Number range / file | Role | Production bundle |
|---|---|---|
| `src/apps_script/48–60` | Supply Correction implementation and its dedicated test modules | Only application modules listed in `tools/build/source-manifest.json`; test modules are excluded |
| `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs` | Read-only disposable-workbook preview probe | **Excluded** |

The seven Supply Correction application modules in the manifest are `48_DI3_SupplyCorrection.gs`, `50_DI3_SupplyCorrectionRelations.gs`, `52_DI3_SupplyCorrectionFifoPreview.gs`, `54_DI3_SupplyCorrectionFifoIntegration.gs`, `56_DI3_SupplyCorrectionExecutionCore.gs`, `58_DI3_SupplyCorrectionOperation.gs` and `59_DI3_SupplyCorrectionPackVariantProjection.gs`. The six test modules `49`, `51`, `53`, `55`, `57` and `60` are test-only and excluded from the production manifest. The probe numbered `61` is not an Apps Script application module: its path is under `runtime/probes/`, and it must remain outside the production source manifest and bundle.
