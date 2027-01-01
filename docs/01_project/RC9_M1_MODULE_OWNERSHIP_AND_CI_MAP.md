# RC9 M1 — Module ownership and CI runner map

**Integration base:** `f362467de527c017757dc09beec4f9409d84fdfe`  
**Manifest:** `tools/build/source-manifest.json`  
**Manifest expected count:** 78  
**Production modules:** 78

## 1. Ownership map (path-derived, provisional)

This is a first-pass ownership map derived from the production manifest paths. It is not a claim that every file already has a formally declared owner or stable public API. Legacy/root modules remain a separate group until each is assigned to a domain and responsibility.

### Core — 0 modules



### Domain — 0 modules



### Application — 0 modules



### Infrastructure — 0 modules



### Presentation — 0 modules



### GitHub updater — 0 modules



### Legacy/root modules — 78 modules

- `src/apps_script/00_DI3_AppConfig.gs`
- `src/apps_script/infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs`
- `src/apps_script/core/dates/00_DI3_DateCore.gs`
- `src/apps_script/infrastructure/time/DI3_ConfiguredDateTimeAdapter.gs`
- `src/apps_script/github_updater/00_DI3_GitHubStartup.gs`
- `src/apps_script/00_DI3_RuntimeServices.gs`
- `src/apps_script/infrastructure/crypto/DI3_Sha256Service.gs`
- `src/apps_script/infrastructure/schema/DI3_TableSchemaDefinitions.gs`
- `src/apps_script/00_DI3_SchemaRegistry.gs`
- `src/apps_script/application/diagnostics/DI3_TimeZonePreflight.gs`
- `src/apps_script/presentation/diagnostics/DI3_TimeZoneDiagnosticView.gs`
- `src/apps_script/00_DI3_OperationState.gs`
- `src/apps_script/core/identity/01_DI3_ProductIdentity.gs`
- `src/apps_script/core/identity/DI3_ProductDisplayCode.gs`
- `src/apps_script/infrastructure/repositories/products/02_DI3_ProductsRepository.gs`
- `src/apps_script/application/catalog/maintenance/DI3_ProductDiameterRepair.gs`
- `src/apps_script/infrastructure/repositories/supplies/02_DI3_SupplyRepository.gs`
- `src/apps_script/03_DI3_PackVariants.gs`
- `src/apps_script/04_DI3_Setup.gs`
- `src/apps_script/domain/fifo/replay/06_DI3_FifoReplayCore.gs`
- `src/apps_script/application/fifo/projections/DI3_FifoReplayHooks.gs`
- `src/apps_script/infrastructure/repositories/products/DI3_ProductPublicCodesRepository.gs`
- `src/apps_script/application/catalog/maintenance/DI3_ProductPublicCodeAllocator.gs`
- `src/apps_script/domain/valuation/DI3_ProductFifoValuation.gs`
- `src/apps_script/domain/stock/DI3_ManualMovementPolicy.gs`
- `src/apps_script/07_DI3_StockCore.gs`
- `src/apps_script/08_DI3_WarehouseManager.gs`
- `src/apps_script/10_DI3_ProductCatalog.gs`
- `src/apps_script/10_DI3_ProductCatalogEntrypoints.gs`
- `src/apps_script/09_DI3_SupplyDocumentProjectionContract.gs`
- `src/apps_script/11_DI3_SupplyDomain.gs`
- `src/apps_script/12_DI3_SupplyReceiving.gs`
- `src/apps_script/presentation/supplies/DI3_SupplyFormEvents.gs`
- `src/apps_script/14_DI3_SupplyFormLifecycle.gs`
- `src/apps_script/15_DI3_OrderDomain.gs`
- `src/apps_script/application/orders/projections/DI3_OrderWorkspaceHooks.gs`
- `src/apps_script/16_DI3_OrderWorkflow.gs`
- `src/apps_script/application/orders/register/DI3_OrderRegisterDateTimeInput.gs`
- `src/apps_script/17_DI3_OrderWorkspace.gs`
- `src/apps_script/19_DI3_WarehouseViews.gs`
- `src/apps_script/presentation/fifo/DI3_FifoHistoryWorkspace.gs`
- `src/apps_script/application/diagnostics/DI3_InstallationDiagnosticsReport.gs`
- `src/apps_script/presentation/diagnostics/DI3_InstallationDiagnosticsView.gs`
- `src/apps_script/22_DI3_MenuAndFilterUtils.gs`
- `src/apps_script/23_DI3_PeriodGuard.gs`
- `src/apps_script/24_DI3_IncrementalFifo.gs`
- `src/apps_script/24_DI3_FifoRebuildWorkspace.gs`
- `src/apps_script/infrastructure/triggers/DI3_TriggerLifecycle.gs`
- `src/apps_script/application/events/26_DI3_EventDispatcher.gs`
- `src/apps_script/27_DI3_OperationExecutor.gs`
- `src/apps_script/27_DI3_OperationRecoveryCoordinator.gs`
- `src/apps_script/28_DI3_InstallationPreflight.gs`
- `src/apps_script/29_DI3_SettingsRepository.gs`
- `src/apps_script/core/money/30_DI3_MoneyMathCore.gs`
- `src/apps_script/30_DI3_MoneyCore.gs`
- `src/apps_script/30_DI3_MoneyMigration.gs`
- `src/apps_script/31_DI3_FinanceDashboard.gs`
- `src/apps_script/32_DI3_BackupRestore.gs`
- `src/apps_script/33_DI3_SchemaVersioning.gs`
- `src/apps_script/34_DI3_HistoricalSupply.gs`
- `src/apps_script/36_DI3_SupplyFullEdit.gs`
- `src/apps_script/github_updater/43_DI3_GitHubApiClient.gs`
- `src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs`
- `src/apps_script/github_updater/43_DI3_GitHubBranchSelector.gs`
- `src/apps_script/github_updater/43_DI3_GitHubSourceBackup.gs`
- `src/apps_script/github_updater/43_DI3_GitHubSourceFingerprint.gs`
- `src/apps_script/github_updater/44_DI3_GitHubInstallPreview.gs`
- `src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs`
- `src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs`
- `src/apps_script/github_updater/47_DI3_GitHubTokenSettings.gs`
- `src/apps_script/github_updater/48_DI3_GitHubDiagnostics.gs`
- `src/apps_script/48_DI3_SupplyCorrection.gs`
- `src/apps_script/50_DI3_SupplyCorrectionRelations.gs`
- `src/apps_script/52_DI3_SupplyCorrectionFifoPreview.gs`
- `src/apps_script/54_DI3_SupplyCorrectionFifoIntegration.gs`
- `src/apps_script/56_DI3_SupplyCorrectionExecutionCore.gs`
- `src/apps_script/58_DI3_SupplyCorrectionOperation.gs`
- `src/apps_script/59_DI3_SupplyCorrectionPackVariantProjection.gs`

## 2. CI runner map

### Main Apps Script Quality Gates

Workflow: `.github/workflows/quality-gates.yml`

The following runners are invoked directly in the `source-and-regression-tests` job:

| Runner | CI step |
|---|---|
| `run_core_domain_tests.js` | Core foundation, catalog, supply and full-edit tests |
| `run_historical_supply_batch_import_tests.js` | Historical supply batch staging validation |
| `run_fifo_replay_tests.js` | FIFO replay and sequence tests |
| `run_order_domain_tests.js` | Order domain tests |
| `run_trigger_lifecycle_tests.js` | Trigger lifecycle tests |
| `run_supply_workspace_ux_tests.js` | Supply workspace UX tests |
| `run_historical_supply_tests.js` | Historical supply unit tests |
| `run_supply_correction_tests.js` | Supply Correction tests |
| `run_catalog_order_ux_tests.js` | Catalog and order UX tests |
| `run_system_safety_ux_tests.js` | System safety and operation tests |
| `run_warehouse_dashboard_tests.js` | Warehouse dashboard tests |
| `run_finance_schema_tests.js` | Finance schema tests |
| `run_finance_dashboard_tests.js` | Finance Dashboard data-driven tests |

The same workflow also runs `tools/test_backup_retention.js`, which is a Node-level backup-retention test rather than a `run_*_tests.js` runner.

### GitHub updater runner

`run_github_deployment_manager_tests.js` is not invoked by `quality-gates.yml`. It is invoked by:
- `.github/workflows/branch-selector-checks.yml`
- `.github/workflows/release-pipeline-tests.yml`
- `.github/workflows/release.yml`

### Total runner inventory

- 13 runner scripts invoked in `quality-gates.yml`
- 1 GitHub updater runner invoked in three other workflows
- Total: 14 `tools/run_*_tests.js` scripts

No runner is currently classified as unreferenced by CI based on workflow source inspection.

## 3. QA file mapping

The 20 files under `tests/apps_script/*.gs` are loaded and exercised by the following runners:

| Runner | QA files / entrypoints |
|---|---|
| `run_core_domain_tests.js` | `05_DI3_CoreTests.gs`, `13_DI3_CatalogAndSupplyTests.gs`, `14_DI3_SupplyReceivingTests.gs`, `37_DI3_SupplyFullEditTests.gs` |
| `run_fifo_replay_tests.js` | `09_DI3_StockCoreTests.gs` |
| `run_order_domain_tests.js` | `18_DI3_OrderTests.gs` |
| `run_historical_supply_tests.js` | `35_DI3_HistoricalSupplyTests.gs` |
| `run_warehouse_dashboard_tests.js` | `38_DI3_WarehouseDashboardTests.gs` |
| `run_supply_workspace_ux_tests.js` | `39_DI3_SupplyWorkspaceUxTests.gs` |
| `run_catalog_order_ux_tests.js` | `40_DI3_CatalogOrderUxTests.gs` |
| `run_system_safety_ux_tests.js` | `41_DI3_SystemSafetyUxTests.gs` |
| `run_finance_schema_tests.js` | `42_DI3_FinanceSchemaTests.gs` |
| `run_trigger_lifecycle_tests.js` | `42_DI3_TriggerLifecycleTests.gs` |
| `run_finance_dashboard_tests.js` | `43_DI3_FinanceDashboardDataTests.gs` |
| `run_supply_correction_tests.js` | `49`, `51`, `53`, `55`, `57`, `60` Supply Correction QA files |

The two additional runners load a dedicated test harness outside the 20-file inventory:
- GitHub Deployment Manager tests in `tools/run_github_deployment_manager_tests.js`
- Historical Supply Batch Import tests in `staging/historical-supply-batch-import/`

## 4. M1 findings and remaining evidence

### Confirmed
- 78 production manifest entries.
- Manifest count matches the declared expected count.
- 20 Apps Script QA files.
- 14 runner scripts.
- All 14 runner scripts have a workflow invocation.
- 0 AST duplicate globals and 0 parse errors in the prior audited source snapshot.
- 0 production file-level strongly connected components in that AST report.

### Still open
1. The path-derived ownership map must be reviewed and refined into explicit domain/module ownership.
2. The 22 cross-module private calls need a call-site disposition: intentional internal collaboration, contract leak, or candidate for API extraction.
3. The 48 dynamic dispatch sites need classification by registry, callback, method dispatch, or opaque dispatch.
4. Four global binding writes and two object mutations need owner/lifecycle/test mapping.
5. The AST analyzer's unresolved-call and initializer-purity rules need refinement to avoid false positives.
6. CI runner invocation is confirmed from workflow source, but this document does not claim all 14 workflow runs passed at one shared commit. Per-run evidence must be recorded against exact commit SHAs.

## 5. Next work order

1. Review and finalize ownership of legacy/root modules.
2. Classify the 22 cross-module private calls and propose only justified contract changes.
3. Classify dynamic dispatch and mutable global state.
4. Improve analyzer resolution rules and add focused tests.
5. Publish the M1 final report and exit decision.
6. Only then start M2 targeted boundary cleanup.

## 6. Guardrails

- No production RC8 or working Google Sheet changes.
- No deployment, migration, restore, FIFO rebuild or production data mutation.
- No WP-3 concurrency probes without explicit authorization.
- Node tests and CI do not replace GAS Runtime Acceptance or disposable-sheet User Acceptance.
- Preserve N-02 as DEFERRED and UPD-01 as NOT VERIFIED until owner decision/evidence.
- Close or merge existing task PRs before opening a new branch.
