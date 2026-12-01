# Apps Script source inventory

The base `.gs` modules came from the supplied `40.rar`. The current working tree contains 61 Apps Script modules (39 base modules + UX regression modules 39–41 + Finance schema test module 42 + GitHub release/deployment modules 43–47 + Supply Correction modules 48–61), 7 runtime probes and source patches UX-01–UX-10, commission payer/schema v3, business-date/schema v4, F-01 and static hardening F-03/F-04/F-05/F-09/F-11/F-13/F-15/F-16/F-18. GitHub release modules implement D-03 through D-06 at source level; D-07 runtime acceptance remains NOT RUN. Consult the patch logs and runtime acceptance runbook for exact scopes and limitations. Numeric gap `06` is present in the source naming sequence; no module `06_*.gs` was included in this upload. This repository does not infer whether that gap is intentional.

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
| `09_DI3_StockCoreTests.gs` | Stock core/FIFO tests, including replay event read-back, target-projection verification before COMMITTED and FIFO run-record append verification (49 53 FIFO/StockCore tests in runner) |
| `10_DI3_ProductCatalog.gs` | Product catalogue and product form |
| `11_DI3_SupplyDomain.gs` | Supply domain and supply form |
| `12_DI3_SupplyReceiving.gs` | Supply stage transitions, receipt/cancellation and recovery dispatch; register refresh writes target rows before stale-row cleanup to preserve user-entered next-stage dates/times on retry |
| `13_DI3_CatalogAndSupplyTests.gs` | Catalog/supply tests |
| `14_DI3_SupplyReceivingTests.gs` | Receiving tests |
| `15_DI3_OrderDomain.gs` | Order domain, buyer/seller commission payer split, percent input normalization and additive V3_Orders schema migration |
| `16_DI3_OrderWorkflow.gs` | Order creation, dispatch and returns; return FIFO allocations are resolved by original dispatch movement ID; FIFO cost refresh verifies immutable OrderCostSnapshots plus V3_OrderItems/V3_Orders projections after writes |
| `17_DI3_OrderWorkspace.gs` | Order form / register workspace; B3 selects who pays platform commission |
| `18_DI3_OrderTests.gs` | Order-domain calculation, transition, F-01 return/FIFO and projection read-back regressions (27 cases) |
| `19_DI3_WarehouseViews.gs` | Warehouse dashboard, value chart and stock journal; chart diagnostics, height-aware grid retention, independent view refresh and pending-operation journal warning |
| `20_DI3_FifoHistoryWorkspace.gs` | FIFO history workspace |
| `21_DI3_ReleaseDiagnostics.gs` | Release diagnostics |
| `22_DI3_MenuAndFilterUtils.gs` | Menus, filters and shared UI helpers |
| `23_DI3_PeriodGuard.gs`
| `24_DI3_IncrementalFifo.gs` | Product-scoped incremental FIFO, durable replay/recovery, allocation/lot snapshot and active-projection read-back, committed-event revalidation, operation/non-operation empty-tail resume, product-state and ledger-cursor verification | | Financial period guard; pending `SUPPLY_CORRECTION` operations block period close |
| `24_DI3_IncrementalFifo.gs` | Incremental/full FIFO projections, F-06 archive/recovery; verifies FIFO run-record persistence, replay event persistence, active allocation/lot target fingerprints before COMMITTED, and FifoProductState target rows after upsert |
| `25_DI3_GridSafetyTests.gs` | Grid safety tests |
| `26_DI3_EventDispatcher.gs` | Unified event dispatcher |
| `27_DI3_OperationExecutor.gs` | Operation registry, immutable payload, retry/recovery; verifies payload before PREPARED, unique operation/idempotency/payload identities, complete journal read-back, ambiguity-safe stale recovery and manual quarantine release; 45,000-character fail-closed payload-size guard |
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
| `41_DI3_SystemSafetyUxTests.gs` | UX-07–UX-10 regression tests for confirmations before batch recovery, Money/FIFO migration, period reopening and manual warehouse movement; includes ScriptLock nesting, flush/release and contention regressions plus C-06 marker-state checks (42 cases) |
| `42_DI3_FinanceSchemaTests.gs` | Four local tests for Finance Dashboard schema-name column mapping and the removal of hard-coded source-table indexes |
| `43_DI3_GitHubDeploymentManager.gs` | D-03/D-04 release inspection, immutable manifest/source validation, Apps Script project read and verified Drive source backup; updater v0.2.0 schema/timezone compatibility gate; D-09 pinned branch selection and Git blob SHA-1 verification |
| `44_DI3_GitHubInstallPreview.gs` | D-05 read-only preview of pinned release source files; preserves target manifest, non-server files and unmanaged local modules |
| `45_DI3_GitHubConfirmedInstaller.gs` | D-05 explicitly confirmed complete-project write with verified backup, concurrency recheck and exact post-write verification |
| `46_DI3_GitHubCodeRollback.gs` | D-06 verified Apps Script source rollback from a matching Drive backup while preserving the target manifest |
| `47_DI3_GitHubInstallLifecycleProbe.gs` | D-09 read-only runtime fixture: reports installed probe revision and Script ID for create/update/cancel acceptance |

| `48_DI3_SupplyCorrection.gs` | SC-01 read-only audit of original receipt-to-ledger/detail/lot/FIFO mapping; read-only product index for correction preview |
| `49_DI3_SupplyCorrectionTests.gs` | SC-01 source-audit regression tests |
| `50_DI3_SupplyCorrectionRelations.gs` | SC-02 append-only correction relation journal; verifies every requested event and global sequence uniqueness after append before advancing |
| `51_DI3_SupplyCorrectionRelationTests.gs` | SC-02 relation lifecycle/integrity tests, including partial append detection and retry (16 cases) |
| `52_DI3_SupplyCorrectionFifoPreview.gs` | SC-03 candidate FIFO preview and effective event snapshot |
| `53_DI3_SupplyCorrectionFifoPreviewTests.gs` | SC-03 candidate preview tests |
| `54_DI3_SupplyCorrectionFifoIntegration.gs` | Effective FIFO stream integration for REPLACE / REMOVE / ADD; replacement movements/lots inherit the root receipt's in-memory FIFO tie-break identity without mutating persisted rows |
| `55_DI3_SupplyCorrectionFifoIntegrationTests.gs` | Effective FIFO stream, source-order aliases, correction fingerprint and operation-scoped FULL replay recovery regressions |
| `56_DI3_SupplyCorrectionExecutionCore.gs` | SC-04 staged source rows and correction cost history; verifies every ProductCostHistory source_key and payload row after append |
| `57_DI3_SupplyCorrectionExecutionCoreTests.gs` | SC-04 execution core, return guard, retry-safe register refresh, partial cost-history append recovery, repeated-correction guard, terminal preview-state, PeriodGuard, correction replay identity, duplicate operation/payload identities, ambiguity-safe stale recovery and manual quarantine release read-back regressions (46 cases; 8 return-guard cases) |
| `58_DI3_SupplyCorrectionOperation.gs` | Immutable `SUPPLY_CORRECTION` operation, preview, explicit mutating entry point and fail-closed ORDER_RETURN source-lot preflight; checks the original receipt period on preview and every recovery attempt |
| `59_DI3_SupplyCorrectionPackVariantProjection.gs` | Reconcile current PackVariants flags against latest received supply after correction; read back and verify every affected flag before operation commit |
| `60_DI3_SupplyCorrectionPackVariantTests.gs` | PackVariants correction projection tests, including fail-closed read-back verification (20 cases) |
| `61_DI3_SupplyCorrectionRuntimeProbe.gs` | All-sheet read-only preview runtime probe; does not commit corrections |

Runtime probes: `runtime/probes/DI3_C06_LOCK_CONTENTION_PROBE.gs` performs the isolated two-execution ScriptLock test using only a temporary Script Properties marker; it does not read or write business tables. `runtime/probes/DI3_C06_SAME_PREPARED_OPERATION_PROBE.gs` exercises the real operation registration/executor with a synthetic C06_TEST_NOOP handler; journal writes are confined to Operations, OperationPayloads and OperationAttempts, and the handler only touches Script Properties. The marker classifier ignores release-requested, expired, malformed and mismatched probe markers.\n\nAdditional local tools: `tools/run_supply_domain_tests.js` runs supply lifecycle, full-edit and SC-01–SC-04 source regression suites; `tools/run_finance_schema_tests.js` runs the Finance schema suite; `tools/run_github_deployment_manager_tests.js` runs the D-03–D-06 updater/backup/preview/install/rollback source regression suite. `tools/run_order_domain_tests.js`, `tools/run_supply_workspace_ux_tests.js`, `tools/run_system_safety_ux_tests.js`, `tools/run_catalog_order_ux_tests.js` and `tools/run_warehouse_dashboard_tests.js` are source-only regression runners.
