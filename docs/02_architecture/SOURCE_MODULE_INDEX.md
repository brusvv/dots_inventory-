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
| `06_DI3_FifoReplayCore.gs` | Shared deterministic FIFO replay plan, event/lot ordering and fingerprint primitives |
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
| `25_DI3_TriggerLifecycle.gs` | Shared managed edit-trigger lifecycle and legacy-trigger cleanup |
| `26_DI3_EventDispatcher.gs` | Unified edit-event routing (trigger lifecycle is in module 25) |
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


## Current modular integration branch — 2026-12-04

This section supersedes the older feature-branch numbering note above when working on feature/apps-script-modular-architecture. Earlier tables remain historical snapshots of dev and feature/supply-correction-fifo-replay.

### Production source

**Physical folder status at 2026-12-05:** 67 production modules are present. 56 remain directly under `src/apps_script/`; the 11 GitHub Updater modules are grouped under `src/apps_script/github_updater/`. No other production subfolders have been created yet. The manifest is the authoritative ordered inventory; the proposed layered folder tree in the architecture research map is not yet implemented.

The production manifest contains **67 application modules** under `src/apps_script/`. The exact ordered inventory is `tools/build/source-manifest.json`. The production source root must not contain QA test modules.

The `06_DI3_FifoReplayCore.gs` module holds deterministic FIFO replay and fingerprint primitives. `06_DI3_FifoReplayHooks.gs` provides a neutral post-replay projection hook registry: the FIFO engine no longer imports OrderWorkflow to refresh order snapshots. OrderWorkflow registers the order-snapshot projection callback.

The `25_DI3_TriggerLifecycle.gs` module owns the shared managed edit-trigger installer and handler registry, including the compatibility alias used by FIFO history. EventDispatcher contains edit-event routing only. The `30_DI3_MoneyMathCore.gs` module contains pure integer-minor-unit arithmetic and FIFO cost helpers; MoneyCore retains workbook readiness and schema integration. `00_DI3_SchemaDefinitions.gs` owns pure table headers and minimum-row metadata; SchemaRegistry retains Spreadsheet access and mutation.

Date/time presentation is isolated in `00_DI3_DateTimeCore.gs`, which owns timezone-aware splitting of stored timestamps and register date/time input. DateCore remains the base date conversion layer; SchemaRegistry no longer owns the presentation helper. `00_DI3_RuntimeServices.gs` owns Apps Script service adapters, safe sheet primitives, reentrant ScriptLock lifecycle and centralized active-user identity capture.

The `10_DI3_ProductCatalogEntrypoints.gs` module owns the public product-save entrypoint and cross-view refresh request. ProductCatalog no longer calls WarehouseViews directly. Target-margin lookup belongs to SettingsRepository, with Dashboard refresh delegated by EventDispatcher; StockCore no longer calls WarehouseViews for margin policy.

Supply boundaries were tightened:
- `02_DI3_SupplyRepository.gs` owns the shared supply-by-ID read; supply stage policy is owned by SupplyDomain.
- `00_DI3_CryptoServices.gs` owns canonical JSON SHA-256 hashing; the old `di3SupplyFullEditHash_` name remains as a compatibility alias.
- `13_DI3_SupplyFormEvents.gs` coordinates supply form edits across Domain and FullEdit; `14_DI3_SupplyFormLifecycle.gs` owns the full-edit exit/cancel projection.
- `27_DI3_OperationRecoveryCoordinator.gs` owns batch recovery orchestration and refreshes the order register after recovered order operations.
- `24_DI3_FifoRebuildWorkspace.gs` owns the confirmed full-FIFO-rebuild UI coordinator; IncrementalFifo remains the replay engine.
SupplyDomain no longer calls SupplyReceiving or SupplyFullEdit; SupplyReceiving no longer calls SupplyFullEdit or OrderWorkspace.

Order UI dependencies are one-way:
- `15_DI3_OrderWorkspaceHooks.gs` provides a neutral projection-hook registry. OrderWorkspace registers its order-register refresh callback; OrderWorkflow requests refresh through the hook and no longer calls OrderWorkspace directly.
- `di3SplitRegisterEffectiveInput_` and `di3SplitEffectiveDateTime_` are shared DateTimeCore functions rather than OrderWorkspace/SchemaRegistry helpers.
- Actor identity capture (`di3CaptureActorContext_` and the backwards-compatible `di3GetActorEmail_`) belongs to RuntimeServices, not OrderDomain.
- FIFO replay projection refresh is routed through the neutral replay hook registry rather than a direct IncrementalFifo → OrderWorkflow call.

The current 67-module source/test commit `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb` passed Quality Gates (47260235709), Package Build (47260235720) and Release Pipeline (47260235729). The candidate contains 67 production modules; its `DI3_Bundle.gs` SHA-256 is `2f0ff1c024260893157a7aa258f6c8b8b15c90aa44371cbdcef039d3eae6835e`. The AST check covered 101 `.gs` files, with zero parse errors, unresolved callback references, top-level initializer SCCs or production dependency SCCs. Duplicate-global analyzer checks also passed.

The GitHub Updater shared API/transport module is `43_DI3_GitHubApiClient.gs`. Branch Selector depends on this leaf module; Deployment Manager depends on the API Client and Branch Selector.


### QA test source

For the test lineage and integration decision, see [Dev test coverage carried into the modular architecture branch](../06_history/audits/DEV_TEST_COVERAGE_RECONCILIATION_2026-12-05.md).

All **19 Apps Script test modules** have been moved to tests/apps_script/:

| Test module | Coverage |
|---|---|
| 05_DI3_CoreTests.gs | Core foundation |
| 09_DI3_StockCoreTests.gs | Stock Core / FIFO |
| 13_DI3_CatalogAndSupplyTests.gs | Catalog and supply domain |
| 14_DI3_SupplyReceivingTests.gs | Supply receiving |
| 18_DI3_OrderTests.gs | Order domain and returns |
| 35_DI3_HistoricalSupplyTests.gs | Historical supply |
| 37_DI3_SupplyFullEditTests.gs | Full supply edit |
| 38_DI3_WarehouseDashboardTests.gs | Warehouse dashboard |
| 39_DI3_SupplyWorkspaceUxTests.gs | Supply Workspace UX |
| 40_DI3_CatalogOrderUxTests.gs | Catalog / Order UX |
| 41_DI3_SystemSafetyUxTests.gs | System safety and operation guards |
| 42_DI3_FinanceSchemaTests.gs | Finance schema mapping |
| 42_DI3_TriggerLifecycleTests.gs | Managed trigger lifecycle |
| 49_DI3_SupplyCorrectionTests.gs | Supply Correction source audit |
| 51_DI3_SupplyCorrectionRelationTests.gs | Supply Correction relation journal |
| 53_DI3_SupplyCorrectionFifoPreviewTests.gs | Candidate FIFO preview |
| 55_DI3_SupplyCorrectionFifoIntegrationTests.gs | Effective FIFO integration |
| 57_DI3_SupplyCorrectionExecutionCoreTests.gs | Correction execution core |
| 60_DI3_SupplyCorrectionPackVariantTests.gs | PackVariants projection |

These files remain Apps Script-compatible test source for the Node VM harnesses. They are not listed in source-manifest.json, not loaded into the production candidate bundle, and not to be copied into a live Apps Script project.

### Remaining runtime-probe boundary

The D-09 GitHub install lifecycle fixture is now stored at runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs. It is outside src/apps_script/ and the production manifest; the installation package places it under Runtime_Probes/Installer_Fixtures/.

The Supply Correction read-only probe remains runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs. Other runtime probes remain under runtime/probes/ and are excluded from the production source manifest/bundle.

### Build and runner contract

- tools/build/source-manifest.json is the sole production module inventory; expectedModuleCount is 67.
- tools/check_syntax.sh checks production source, tests/apps_script/, runtime/probes/ and staging.
- Full-tree Node runners load production source and QA test source as separate directories, then sort by basename to preserve the previous deterministic load order.
- Explicit suite runners reference their test module from tests/apps_script/.
- The installation ZIP stores the 19 test modules under QA_Tools/Apps_Script_Tests/; only the one-file candidate bundle goes under Apps_Script/.

This is a source-tree separation and CI packaging change. It does not constitute live Apps Script runtime acceptance.
