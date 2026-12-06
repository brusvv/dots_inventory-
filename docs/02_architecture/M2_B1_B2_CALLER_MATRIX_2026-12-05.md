# M2 B1/B2 — SchemaRegistry and RuntimeServices caller matrix

**Audit date:** 2026-12-05  
**Branch:** `feature/apps-script-modular-architecture`  
**Source inventory:** 67 modules from `tools/build/source-manifest.json`  
**AST evidence:** Quality Gates #47523132864 (source contents unchanged since source checkpoint `6dfbaf6`)

> This matrix was produced by scanning the exact current source blobs for direct calls to top-level functions declared in `00_DI3_SchemaRegistry.gs` and `00_DI3_RuntimeServices.gs`. Function names are deduplicated per caller module. The matrix identifies static direct-call references; it does not claim exact call-site counts, resolve dynamically computed calls, or replace AST/call-site review. Self-references inside the owning module are excluded.

## 1. SchemaRegistry callers

Current helper declarations in `00_DI3_SchemaRegistry.gs` include table reads/writes, row lookup, schema preflight/upgrades, form request tokens, app metadata and effective date-time construction. Most functions end in `_` and are currently called cross-file, contrary to the module-private naming standard.

| Caller module | SchemaRegistry functions referenced |
|---|---|
| `00_DI3_OperationState.gs` | `di3ReadRowsByColumnValuesViaTextFinder_` |
| `02_DI3_ProductsRepository.gs` | `di3ReadTableValues_` |
| `02_DI3_SupplyRepository.gs` | `di3ReadRowByColumnValue_` |
| `03_DI3_PackVariants.gs` | `di3ReadTableValues_`, `di3AppendTableRows_` |
| `04_DI3_Setup.gs` | `di3UpgradeStockLotsSchema_`, `di3UpgradeSupplyPlanningDatesSchema_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3AppendTableRows_` |
| `07_DI3_StockCore.gs` | `di3FindRowByFirstColumn_`, `di3FindRowByColumnValue_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_` |
| `08_DI3_WarehouseManager.gs` | `di3FindRowByColumnValue_`, `di3GetFormRequestToken_`, `di3RotateFormRequestToken_`, `di3AdoptLegacyFormRequestToken_`, `di3BuildEffectiveDateTime_` |
| `10_DI3_ProductCatalog.gs` | `di3ApplyContiguousRowUpdates_` |
| `11_DI3_SupplyDomain.gs` | `di3EnsureCoreFoundationSchemas_`, `di3ReadRowsByColumnValue_`, `di3ReadRowByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3ReadTableColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_`, `di3BuildEffectiveDateTime_` |
| `12_DI3_SupplyReceiving.gs` | `di3FindRowByColumnValue_`, `di3PreflightHasBodyValues_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_`, `di3BuildEffectiveDateTime_` |
| `15_DI3_OrderDomain.gs` | `di3FindRowByColumnValue_`, `di3PreflightHasBodyValues_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowByColumnValue_`, `di3ReadTableColumnValues_`, `di3AppendTableRows_` |
| `16_DI3_OrderWorkflow.gs` | `di3FindRowByColumnValue_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3ReadTableColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `17_DI3_OrderWorkspace.gs` | `di3GetFormRequestToken_`, `di3RotateFormRequestToken_`, `di3AdoptLegacyFormRequestToken_`, `di3PreflightHasBodyValues_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3BuildEffectiveDateTime_` |
| `19_DI3_WarehouseViews.gs` | `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_` |
| `20_DI3_FifoHistoryWorkspace.gs` | `di3EnsureCoreFoundationSchemas_` |
| `21_DI3_ReleaseDiagnostics.gs` | `di3ValidateExistingCoreSchemas_`, `di3ReadTableValues_`, `di3GetAppMetaValue_` |
| `23_DI3_PeriodGuard.gs` | `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3AppendTableRows_` |
| `24_DI3_IncrementalFifo.gs` | `di3FindRowByFirstColumn_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `24_DI3_FifoRebuildWorkspace.gs` | `di3EnsureCoreFoundationSchemas_` |
| `27_DI3_OperationExecutor.gs` | `di3FindRowByFirstColumn_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_` |
| `28_DI3_InstallationPreflight.gs` | `di3NormalizeHeader_`, `di3PreflightHasBodyValues_` |
| `29_DI3_SettingsRepository.gs` | `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3AppendTableRows_` |
| `30_DI3_MoneyCore.gs` | `di3NormalizeHeader_`, `di3PreflightHasBodyValues_`, `di3ReadTableValues_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_` |
| `30_DI3_MoneyMigration.gs` | `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3SetAppMetaValue_` |
| `31_DI3_FinanceDashboard.gs` | `di3ReadTableValues_`, `di3ReadRowsByColumnValues_` |
| `32_DI3_BackupRestore.gs` | `di3GetAppMetaValue_` |
| `33_DI3_SchemaVersioning.gs` | `di3NormalizeHeader_`, `di3ValidateExistingCoreSchemas_`, `di3PreflightHasBodyValues_`, `di3ReadTableValues_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_`, `di3AppendTableRows_` |
| `36_DI3_SupplyFullEdit.gs` | `di3FindRowByFirstColumn_`, `di3FindRowByColumnValue_`, `di3ReadRowsByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `github_updater/43_DI3_GitHubDeploymentManager.gs` | `di3GetSpreadsheet` (public, non-underscore facade) |
| `github_updater/43_DI3_GitHubSourceBackup.gs` | `di3GetSpreadsheet` (public, non-underscore facade) |
| `48_DI3_SupplyCorrection.gs` | `di3FindRowByFirstColumn_`, `di3ReadRowsByColumnValue_`, `di3ReadRowsByColumnValues_` |
| `50_DI3_SupplyCorrectionRelations.gs` | `di3ReadRowsByColumnValues_`, `di3ReadTableColumnValues_`, `di3AppendTableRows_` |
| `54_DI3_SupplyCorrectionFifoIntegration.gs` | `di3ReadTableValues_`, `di3GetAppMetaValue_`, `di3ReadRowsByColumnValues_` |
| `56_DI3_SupplyCorrectionExecutionCore.gs` | `di3ReadRowsByColumnValues_`, `di3AppendTableRows_` |
| `58_DI3_SupplyCorrectionOperation.gs` | `di3FindRowByFirstColumn_`, `di3FindRowByColumnValue_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `59_DI3_SupplyCorrectionPackVariantProjection.gs` | `di3ReadTableValues_`, `di3ReadRowsByColumnValues_`, `di3ApplyContiguousRowUpdates_` |

## 2. RuntimeServices callers

`00_DI3_RuntimeServices.gs` combines spreadsheet access, sheet preparation/grid helpers, DocumentProperties, ScriptLock and actor/session helpers. The following callers use these functions directly across module boundaries.

| Caller module | RuntimeServices functions referenced |
|---|---|
| `00_DI3_TimeZoneDiagnostics.gs` | `di3GetSpreadsheet_` |
| `00_DI3_SchemaRegistry.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3DocumentProperties_` |
| `00_DI3_OperationState.gs` | `di3GetSheetOrThrow_` |
| `02_DI3_ProductsRepository.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_` |
| `03_DI3_PackVariants.gs` | `di3MakeUuid_`, `di3WithLock_` |
| `04_DI3_Setup.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_` |
| `07_DI3_StockCore.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_` |
| `08_DI3_WarehouseManager.gs` | `di3GetSpreadsheet_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_` |
| `10_DI3_ProductCatalog.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3DocumentProperties_`, `di3WithLock_` |
| `10_DI3_ProductCatalogEntrypoints.gs` | `di3GetSpreadsheet_` |
| `11_DI3_SupplyDomain.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3WithLock_`, `di3GetActorEmail_` |
| `12_DI3_SupplyReceiving.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3WithLock_`, `di3GetActorEmail_` |
| `13_DI3_SupplyFormEvents.gs` | `di3GetSpreadsheet_` |
| `14_DI3_SupplyFormLifecycle.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_` |
| `15_DI3_OrderDomain.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3WithLock_` |
| `16_DI3_OrderWorkflow.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_`, `di3GetActorEmail_` |
| `17_DI3_OrderWorkspace.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3DocumentProperties_` |
| `19_DI3_WarehouseViews.gs` | `di3GetSpreadsheet_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_` |
| `20_DI3_FifoHistoryWorkspace.gs` | `di3GetSpreadsheet_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_` |
| `21_DI3_ReleaseDiagnostics.gs` | `di3GetSpreadsheet_` |
| `22_DI3_MenuAndFilterUtils.gs` | `di3GetSpreadsheet_` |
| `23_DI3_PeriodGuard.gs` | `di3GetSpreadsheet_`, `di3WithLock_`, `di3GetActorEmail_` |
| `24_DI3_IncrementalFifo.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_`, `di3GetActorEmail_` |
| `24_DI3_FifoRebuildWorkspace.gs` | `di3WithLock_` |
| `25_DI3_TriggerLifecycle.gs` | `di3GetSpreadsheet_` |
| `26_DI3_EventDispatcher.gs` | `di3GetSpreadsheet_` |
| `27_DI3_OperationExecutor.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_`, `di3GetActorEmail_` |
| `27_DI3_OperationRecoveryCoordinator.gs` | `di3GetSpreadsheet_`, `di3WithLock_` |
| `28_DI3_InstallationPreflight.gs` | `di3GetSpreadsheet_` |
| `29_DI3_SettingsRepository.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3WithLock_`, `di3GetActorEmail_` |
| `30_DI3_MoneyCore.gs` | `di3GetSpreadsheet_` |
| `30_DI3_MoneyMigration.gs` | `di3GetSpreadsheet_`, `di3WithLock_` |
| `31_DI3_FinanceDashboard.gs` | `di3GetSpreadsheet_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_` |
| `32_DI3_BackupRestore.gs` | `di3GetSpreadsheet_`, `di3WithLock_` |
| `33_DI3_SchemaVersioning.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3CompactSheet_`, `di3GetActorEmail_` |
| `34_DI3_HistoricalSupply.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_` |
| `36_DI3_SupplyFullEdit.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_`, `di3GetActorEmail_` |
| `50_DI3_SupplyCorrectionRelations.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3WithLock_` |
| `54_DI3_SupplyCorrectionFifoIntegration.gs` | `di3GetSpreadsheet_` |
| `56_DI3_SupplyCorrectionExecutionCore.gs` | `di3MakeUuid_` |
| `58_DI3_SupplyCorrectionOperation.gs` | `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3WithLock_` |
 
## 3. Findings

1. SchemaRegistry is not just a schema manager: it currently serves as a shared repository, row-query utility, metadata store, form-token service, migration helper and date-time builder. Its responsibilities should be split before other domains are reorganized.
2. RuntimeServices is a shared platform adapter, but the current file also owns lock re-entrancy and actor identity helpers. Separate platform access, locking and actor context behind narrow contracts.
3. Cross-module use of underscore helpers is widespread. The API boundary should be a documented public facade, not a mechanical suffix removal.
4. GitHub updater modules currently call the public `di3GetSpreadsheet` function in SchemaRegistry. That dependency points from the updater/platform area back into a generic schema module and should be replaced with a platform-owned spreadsheet adapter.
5. Many UI/workspace modules depend directly on RuntimeServices for sheet layout operations. Keep those functions in Infrastructure/Platform adapters; Presentation should call use cases/read models and a narrow UI adapter, not own repository logic.

## 4. M2 B1/B2 exit gate

- [x] Current source blobs for all 67 modules scanned for calls to SchemaRegistry and RuntimeServices declarations.
- [x] Caller module and helper-name matrix recorded above.
- [ ] Verify token-scan results against AST call edges and classify comments/string false positives.
- [ ] Decide public repository facade names and compatibility wrappers.
- [ ] Decide RuntimeServices split into spreadsheet adapter, sheet-layout adapter, lock port and actor context.
- [ ] Add regression rule: new cross-file calls to underscore-suffixed helpers are rejected (existing baseline violations tracked until removed).
- [ ] Approve first extraction slice and its exact runner/manifest update set.

**Status: B1/B2 caller matrix first pass complete; facade design and implementation gates remain open.**


## 5. AST verification and private-helper baseline

The AST analyzer was extended to report cross-module calls to underscore-suffixed production functions. Quality Gates #47525235710 on commit `a53f8178a81733b6ff63d17b3f87209ede8e2ae7` passed; the subsequent schema-v3 verification Quality Gates #47525405140 and Package Build #47525405106 also passed.

- **1,754** production cross-module private-helper call edges.
- **204** distinct private helper targets.
- **47** caller modules out of 67.
- **303** distinct caller → owner file pairs.

The exact AST top edges confirm the token-scan matrix's most important paths: IncrementalFifo → SchemaRegistry (78), SupplyFullEdit → SupplyDomain (53), SupplyCorrectionOperation → SchemaRegistry (45), OrderWorkspace → RuntimeServices (41), ProductCatalog → RuntimeServices (37), and the other high-volume pairs recorded in M1.

Top private-helper target calls across the full production graph are: `di3GetSpreadsheet_` 148, `di3ReadTableValues_` 87, `di3GetSheetOrThrow_` 86, `di3ReadRowsByColumnValues_` 70, `di3AppendTableRows_` 49, `di3MoneyFromMinorUnits_` 41, `di3ReadRowsByColumnValue_` 41, `di3WithLock_` 38, `di3ToMillis_` 37 and `di3MakeUuid_` 36.

This confirms that B1/B2 are the first infrastructure seams, but not the only API debt. Date, money, identity, supply policy and FIFO primitives are also consumed cross-file as private implementation details. M2 should prioritize high fan-out shared primitives before broad domain folder moves.

The AST report now includes `crossModulePrivateCalls` and `crossModulePrivateCallSummary`, with caller function, target helper, file paths and source line. The check is report-only for now; no baseline violation is silently allowlisted or treated as a new CI failure.


## Fresh AST reconciliation and facade migration — 2026-12-05

**Verified source/test HEAD:** `c3b6ee84d4ef31fe17c6731f2e8db62a0a08d801` (Quality Gates PASS).

The current AST artifact now confirms the first three public API migrations:

- DateCore: all 72 cross-module calls to `di3ToDate_`/`di3ToMillis_` were replaced.
- RuntimeServices UUID: all 36 cross-module calls to `di3MakeUuid_` were replaced by `di3MakeUuid()`; the wrapper delegates to the original implementation and Core Foundation tests verify this seam.
- Spreadsheet access: all 148 cross-module calls to `di3GetSpreadsheet_` were replaced by `di3GetSpreadsheet()`. The existing public facade was moved from SchemaRegistry to RuntimeServices, its owner module. The old helper remains the implementation and test monkey-patch seam.

No cross-module private calls remain to those four helpers. Current AST totals: **1,498** cross-module private call edges, **200** private helper targets, **44** caller modules and **275** file pairs, compared with the pre-DateCore baseline of 1,754 / 204 / 47 / 303. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

### Updated B1/B2 exact call-site counts

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 232 | 8 | 30 |

SchemaRegistry's highest fan-out helpers remain `di3ReadTableValues_` (87), `di3ReadRowsByColumnValues_` (70), `di3AppendTableRows_` (49), `di3ReadRowsByColumnValue_` (41), `di3GetAppMetaValue_` (24) and `di3EnsureCoreFoundationSchemas_` (20).

RuntimeServices' remaining private call targets are `di3GetSheetOrThrow_` (86), `di3WithLock_` (38), `di3CompactSheet_` (28), `di3EnsureSheetCapacity_` (21), `di3SetFrozenRowsSafely_` (20), `di3PrepareNewSheet_` (16), `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11). The former `di3MakeUuid_` and `di3GetSpreadsheet_` cross-module call edges are zero.

All three workflow families were validated for the latest source changes: Quality Gates PASS on `c3b6ee84d4ef31fe17c6731f2e8db62a0a08d801`; Package Build PASS on the same HEAD; Release Pipeline PASS on the immediately preceding source HEAD before the runner-only fix. The runner fix added RuntimeServices to the explicit Trigger Lifecycle test runner, resolving the only regression found in the first run.

**Next contract candidate:** `di3GetSheetOrThrow_(sheetName)` has 86 cross-module calls. Before changing it, review all callers and tests; preserve its current missing-sheet error contract and keep the private implementation as the compatibility seam. Do not combine it with the higher-risk lock contract `di3WithLock_`.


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



## S2e AST update — sheet-layout API migration (2026-12-05)

**Verified source/test HEAD:** `36292d674addfd858ba9c0e8f6dedcf1023c477d`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 85 cross-module private calls to the four sheet-layout helpers were replaced across 12 caller modules. Public RuntimeServices facades were added and covered by Core Foundation delegation tests. The private implementations and internal same-module calls remain unchanged; Grid Safety runtime probes intentionally continue to exercise private implementation behavior.

Fresh AST totals: **1,289** calls / **194** targets / **44** caller modules / **257** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 23 | 2 | 12 |

RuntimeServices' remaining private targets: `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11). The sheet-layout helpers have zero cross-module private calls. Next: review actor identity and DocumentProperties separately, preserving their distinct contracts.



## S2f AST update — actor identity API migration (2026-12-05)

**Verified source/test HEAD:** `df0669bc53515699c0593299f61776389a73e21e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 12 cross-module calls to `di3GetActorEmail_` were replaced across nine production callers. The new `di3GetActorEmail()` facade preserves the legacy implementation and active-user identity contract. Existing private-helper test monkey-patches remain intact; static source checks now expect the public accessor at cross-module call sites.

Fresh AST totals: **1,277** calls / **193** targets / **44** caller modules / **248** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 11 | 1 | 11 |

RuntimeServices' only remaining private target is `di3DocumentProperties_` (11). The actor identity helper now has zero cross-module private calls.



## S2g AST update — DocumentProperties and B2 closure (2026-12-05)

**Verified source/test HEAD:** `c43acc46397cc1f7c009a79cf448d33b01041f32`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 11 cross-module calls to `di3DocumentProperties_` were replaced across three production callers. The public `di3DocumentProperties()` facade preserves the private implementation's availability guard and error contract. Core Foundation tests verify delegation.

Fresh AST totals: **1,266** calls / **192** targets / **44** caller modules / **245** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | **0** | **0** | **0** |

**B2 RuntimeServices is closed** for cross-module private helper calls. B1 SchemaRegistry remains the next target at 403 calls / 22 helpers / 34 callers.



## S3a AST update — SchemaRegistry table-read API (2026-12-05)

**Verified source/test HEAD:** `2fe4e6d694ea5069278316b02ae562a25702d5e3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 87 cross-module calls to `di3ReadTableValues_` were replaced across 21 production callers. The public `di3ReadTableValues(sheetName)` facade preserves the private implementation and its registered-schema-width/empty-table behavior. Same-module fallback calls and private test monkey-patches remain intact. Three runtime probes were migrated to the public API.

Fresh AST totals: **1,179** calls / **191** targets / **44** caller modules / **244** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 316 | 21 | 33 |
| RuntimeServices | 0 | 0 | 0 |

Next SchemaRegistry candidate: `di3ReadRowsByColumnValues_` (70 calls). Preserve its exact multi-key match semantics and returned physical row numbers; keep writes as a separate slice.



## S3b AST update — multi-key SchemaRegistry read API (2026-12-05)

**Verified source/test HEAD:** `2fdb6af4fe768a9e0a0d28a9226b627fea182424`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 70 cross-module calls to `di3ReadRowsByColumnValues_` were replaced across 14 production callers. The public `di3ReadRowsByColumnValues(sheetName, columnIndexZeroBased, values)` facade preserves the private implementation's matching and row-number contract. Existing private-helper test monkey-patches remain intact; C08 now checks the public API. Static source assertions in Supply Full Edit and Supply Correction were updated to the public facade.

Fresh AST totals: **1,109** calls / **190** targets / **44** caller modules / **243** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 246 | 20 | 32 |
| RuntimeServices | 0 | 0 | 0 |

Next SchemaRegistry candidate: `di3ReadRowsByColumnValue_` (41 calls). Preserve exact-match semantics and physical row numbers; keep writes as a separate slice.



## S3c AST update — single-key SchemaRegistry read API (2026-12-05)

**Verified source/test HEAD:** `96ff626689a7d2e5613299a9067a98b19f43bbe7`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 41 cross-module calls to `di3ReadRowsByColumnValue_` were replaced across 10 production callers. The public `di3ReadRowsByColumnValue(sheetName, columnIndexZeroBased, value)` facade preserves the private implementation's exact-match, validation, fallback and row-number behavior. Same-module multi-key delegation and private test monkey-patches remain intact. C08, C04 and Supply Cancel runtime probes now use the public facade; the Supply Correction static source assertion was updated.

Fresh AST totals: **1,068** calls / **189** targets / **44** caller modules / **243** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 205 | 19 | 32 |
| RuntimeServices | 0 | 0 | 0 |

Next SchemaRegistry candidates: `di3AppendTableRows_` (49), `di3GetAppMetaValue_` (24) and `di3EnsureCoreFoundationSchemas_` (20). Keep mutation, metadata and schema-bootstrap slices separate.



## S3d AST update — SchemaRegistry append-rows API (2026-12-05)

**Verified source/test HEAD:** `0b9d1acd743088b0ae9c775ad5988271fcbe1fb6`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 49 cross-module calls to `di3AppendTableRows_` were replaced across 16 production callers. The public `di3AppendTableRows(sheetName, rows)` facade preserves the private implementation's validation, capacity preparation, special Products code formatting, batched write and return count. Existing private-helper monkey-patches and fault-injection probes remain intact; static source checks were updated to the public API.

Fresh AST totals: **1,019** calls / **188** targets / **44** caller modules / **241** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 156 | 18 | 30 |
| RuntimeServices | 0 | 0 | 0 |

Next SchemaRegistry candidates: `di3GetAppMetaValue_` (24) and `di3EnsureCoreFoundationSchemas_` (20). Keep metadata access and schema bootstrap separate.



## S3e AST update — SchemaRegistry AppMeta APIs (2026-12-05)

**Verified source/test HEAD:** `05a961e40d6026f8f334295b6655a3ffea0f2c62`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 39 cross-module calls to `di3GetAppMetaValue_` and `di3SetAppMetaValue_` (24 reads + 15 writes) were replaced across eight production callers. The public facades preserve missing-key `null`, update-or-append behavior, timestamps and row-number return semantics. Same-module private calls and test monkey-patches remain intact.

Fresh AST totals: **980** calls / **186** targets / **44** caller modules / **239** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 117 | 16 | 28 |
| RuntimeServices | 0 | 0 | 0 |

Next SchemaRegistry candidate: `di3EnsureCoreFoundationSchemas_` (20 calls / 13 callers). Treat schema validation/bootstrap as its own boundary contract.



## S3f AST update — core-schema ensure API (2026-12-05)

**Verified source/test HEAD:** `98749feb72dcbe7f9d0a702bbe23d448c3ec64a0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 20 cross-module calls to `di3EnsureCoreFoundationSchemas_` were replaced across 13 production callers. The public `di3EnsureCoreFoundationSchemas(allowPlannedSchemaMigrations)` facade preserves the migration authorization contract: only explicit `true` enables the planned setup/migration path. Core Foundation tests cover both explicit and omitted argument forwarding.

Fresh AST totals: **960** calls / **185** targets / **44** caller modules / **233** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 97 | 15 | 22 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: first-column lookup (15), contiguous row updates (13) and preflight body detection (13). Preserve their separate read/mutation contracts.



## S3g AST update — first-column SchemaRegistry lookup (2026-12-05)

**Verified source/test HEAD:** `807d02ef390b65e45e9d0e44356d159fde6c0373`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 15 cross-module calls to `di3FindRowByFirstColumn_` were replaced across six production callers. The public `di3FindRowByFirstColumn(sheetName, key)` facade preserves the private implementation's single-key delegation and row-number result. Private test monkey-patches remain intact; C04 and SC-01 were updated to the public API. The stale UUID-generation comment was corrected.

Fresh AST totals: **945** calls / **184** targets / **44** caller modules / **231** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 82 | 14 | 20 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates include contiguous row updates (13), preflight body detection (13), header normalization (10) and form-request token helpers (9).



## S3h AST update — contiguous SchemaRegistry row updates (2026-12-05)

**Verified source/test HEAD:** `8131f50390085062d36003e8c8b215455f6a3186`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 13 cross-module calls to `di3ApplyContiguousRowUpdates_` were replaced across eight production callers. The public `di3ApplyContiguousRowUpdates(sheetName, updates)` facade preserves the private implementation's validation, sorted contiguous grouping, batch writes, Products code formatting and return count. Core Foundation delegation coverage and static Catalog/Supply Full Edit expectations now use the public API.

Fresh AST totals: **932** calls / **183** targets / **44** caller modules / **228** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 69 | 13 | 17 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: preflight body detection (13), header normalization (10), form-request token helpers (9) and single-column reads (8 each).



## S3i AST update — preflight body-detection API (2026-12-05)

**Verified source/test HEAD:** `807037349f2cc7f8a70537821bd4da6e93d58257`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 13 cross-module calls to `di3PreflightHasBodyValues_` were replaced across six production callers. The public `di3PreflightHasBodyValues(sheet, startColumn, width)` facade preserves available-width clamping, empty-body behavior and raw-value detection. Core Foundation tests cover delegation.

Fresh AST totals: **919** calls / **182** targets / **44** caller modules / **228** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 56 | 12 | 17 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: header normalization (10), form-request token helpers (9), single-row reads (8) and column-value lookup (8).



## S3j AST update — header normalization API (2026-12-05)

**Verified source/test HEAD:** `c2ece104662aca92a60391b339425999074827ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 10 cross-module calls to `di3NormalizeHeader_` were replaced across three production callers. The public `di3NormalizeHeader(value)` facade preserves nullish-to-empty, trim and whitespace-collapse behavior. Core Foundation tests cover delegation.

Fresh AST totals: **909** calls / **181** targets / **44** caller modules / **226** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 46 | 11 | 15 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: form-request token lifecycle helpers and single-row repository reads.



## S3k AST update — form-request token lifecycle APIs (2026-12-05)

**Verified source/test HEAD:** `114710a67ea707060d81e0088c729acab6a1e092`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

All 15 cross-module calls to `di3GetFormRequestToken_`, `di3RotateFormRequestToken_` and `di3AdoptLegacyFormRequestToken_` were replaced across the two form-workspace callers. Public facades preserve DocumentProperties storage, uppercase key normalization, UUID generation, token reuse/rotation and legacy hidden-cell adoption/clearing. Core Foundation tests cover all three wrappers; the internal adoption-to-getter call remains private.

Fresh AST totals: **894** calls / **178** targets / **44** caller modules / **226** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

Updated owner totals:

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: money conversion (41 calls) and configured timezone access (31 calls).



## S3l / S4a AST update — AppConfig closure and MoneyMathCore facade (2026-12-06)

**Verified source/test HEAD:** `742defb12dd9b1cedbfd4836a94dbc62acf95501`. Quality Gates, Package Build and Release Pipeline all PASS.

AppConfig timezone access is now fully public: 31 configured-timezone calls across 16 callers and two script-timezone calls across two callers use `di3GetConfiguredTimeZone()` and `di3GetScriptTimeZone()`. The strict config validation and best-effort Session behavior are preserved. AppConfig has zero cross-module private calls.

MoneyMathCore now exposes `di3MoneyFromMinorUnits(minorUnits)`; all 41 calls across eight callers were migrated. The private converter retains safe-integer validation, error text and decimal scaling. Same-module rounding remains private, and Core Foundation tests cover delegation.

Fresh AST totals: **820** calls / **175** targets / **40** caller modules / **210** file pairs. Zero duplicate globals, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| MoneyMathCore | 52 | — | — |

Next candidate: `di3MoneyToMinorUnits_` (27 calls), keeping numeric coercion, rounding, validation and overflow behavior intact.



## S4b AST update — MoneyMathCore decimal-to-minor-unit API (2026-12-06)

**Verified source/test HEAD:** `64c36065e8653cca598d81553f1ee53a75750836`. Quality Gates, Package Build and Release Pipeline all PASS.

All 27 cross-module calls to `di3MoneyToMinorUnits_` were replaced across ten production callers. The public `di3MoneyToMinorUnits(value, fieldName, allowNegative)` facade preserves Number coercion, field-specific validation, negative-value policy, half-up rounding, sign-aware negative halves, precision normalization and safe-integer overflow behavior. Same-module calls remain private; direct private-helper behavior tests are retained. Core Foundation tests cover argument/result delegation.

Fresh AST totals: **793** calls / **174** targets / **40** caller modules / **207** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| MoneyMathCore | 25 | 6 | — |

Next: inspect remaining MoneyMathCore cost and rounding helpers one contract at a time.



## S4c AST update — MoneyMathCore boundary closure (2026-12-06)

**Verified source/test HEAD:** `722fc7e80bcc19820ce531600a78016fdab6154b`. Quality Gates, Package Build and Release Pipeline all PASS.

The remaining 25 cross-module calls to MoneyMathCore were migrated to public facades covering allocation cost (6), cumulative FIFO allocation (4), decimal rounding (3), remaining lot cost (2) and proportional rounding (1), with the rest of the owner total accounted for by previously migrated converters and lot-total-cost API. Private implementations, same-module composition and direct behavior tests remain intact; Core Foundation tests cover delegation.

Fresh AST totals: **768** calls / **168** targets / **39** caller modules / **196** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| MoneyMathCore | **0** | **0** | **0** |

Next candidate: SupplyRepository `di3GetSupplyById_` (35 calls across seven callers).



## S5a AST update — SupplyRepository public lookup API (2026-12-06)

**Verified source/test HEAD:** `bea2c738e40c3c15ac185bfbaaa38a1ad9f5664a`. Quality Gates, Package Build and Release Pipeline all PASS.

All 35 cross-module calls to `di3GetSupplyById_` were replaced across seven production callers. The public `di3GetSupplyById(supplyId)` facade preserves missing-record `null`, schema-header record mapping and physical `row_number` metadata. Core Foundation tests verify delegation; Supply Full Edit retains private-helper monkey-patches and now asserts the public call at the production source boundary. Two runtime probes were migrated.

Fresh AST totals: **733** calls / **167** targets / **39** caller modules / **189** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SupplyRepository | **0** | **0** | **0** |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| SchemaRegistry | 31 | 8 | 15 |

Next: paired SupplyDomain status-label and normalization APIs (17 + 32 calls).



## S5b AST update — SupplyDomain status APIs (2026-12-06)

**Verified source/test HEAD:** `a20ae4a3e650da964ff818144f733254bd084d5e`. Quality Gates, Package Build and Release Pipeline all PASS.

All 49 cross-module calls to `di3GetSupplyStatusLabel_` (17) and `di3NormalizeSupplyStatus_` (32) were replaced across six production callers. Public facades preserve the distinction between display labels and stable stored status values; same-module normalization-to-label composition remains private. Core Foundation tests cover both wrappers; direct private behavior tests and monkey-patches remain intact.

Fresh AST totals: **684** calls / **165** targets / **39** caller modules / **188** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SupplyDomain | 91 | 21 | 7 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| SchemaRegistry | 31 | 8 | 15 |

Next SupplyDomain candidate: `di3ToCents_` (22 calls across two callers).



## S5c AST update — SupplyDomain currency adapter (2026-12-06)

**Verified source/test HEAD:** `75bf3ba279fde057bd83f900c0e63b1b2c18f27b`. Quality Gates, Package Build and Release Pipeline all PASS.

All 22 cross-module calls to `di3ToCents_` were replaced across two production callers. The public `di3ToCents(value, fieldName)` facade preserves the default field label and non-negative-only policy while delegating the conversion to MoneyMathCore. Core Foundation tests cover delegation.

Fresh AST totals: **662** calls / **164** targets / **39** caller modules / **188** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| SchemaRegistry | 31 | 8 | 15 |

Next candidates: `di3BuildFifoFingerprint_` (30 calls / four callers) and `di3NormalizeText_` (27 / ten callers).



## S5d/S5e AST update — FifoReplayCore and ProductIdentity (2026-12-06)

**Verified source/test HEAD:** `6af4a5a6bef21e34f786f8f17ce85f39bbccb3ed`. Quality Gates, Package Build and Release Pipeline all PASS.

All 30 cross-module calls to `di3BuildFifoFingerprint_` were replaced across four callers. The public facade preserves the guarded canonical payload-hash implementation and private test seam. All 27 cross-module calls to `di3NormalizeText_` were replaced across ten callers. The public facade preserves nullish/String/NFKC/trim/whitespace normalization behavior; same-module composition and private test monkey-patches remain intact. Core Foundation tests cover both facades.

Fresh AST totals: **605** calls / **162** targets / **38** caller modules / **179** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |

Next candidates: product public-code mapping (16) and period-open assertion (15).



## S5f AST update — StockCore product-code map API (2026-12-06)

**Verified source/test HEAD:** `1200d1010af5dbcf318e75eeeb04da78b8d6da59`. Quality Gates, Package Build and Release Pipeline all PASS.

All 16 cross-module calls to `di3GetProductPublicCodeMap_` were replaced across eight production callers. The public facade preserves empty-map behavior when ProductPublicCodes is absent and the product_id-to-display_code mapping when present. Core Foundation tests cover delegation; the Supply Catalog runtime probe now uses the public API; private test monkey-patches remain intact.

Fresh AST totals: **589** calls / **161** targets / **38** caller modules / **179** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| StockCore | 76 | 14 | 15 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |

Next candidate: period-open guard `di3AssertPeriodOpen_` (15 calls / five callers).



## S5g AST update — PeriodGuard public closed-period API (2026-12-06)

**Verified source/test HEAD:** `c45fd4056978889a97f6fdd5e5837da54e21652c`. Quality Gates, Package Build and Release Pipeline all PASS.

All 15 cross-module calls to `di3AssertPeriodOpen_` were replaced across five production callers. The public `di3AssertPeriodOpen(effectiveAt, operationLabel)` facade preserves strict date conversion, no-locked-period allow behavior, rejection at/before the latest locked-period end, operation-specific error text and period metadata. Core Foundation tests cover delegation; the Supply Correction execution test's private-helper monkey-patch remains intact.

Fresh AST totals: **574** calls / **160** targets / **38** caller modules / **174** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| PeriodGuard | **0** | **0** | **0** |
| StockCore | 76 | 14 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| SchemaRegistry | 31 | 8 | 15 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |

Next candidate: `di3GetProductOptionLabelWithMap_` (14 calls / nine callers).



## S5h AST update — StockCore product option-label API (2026-12-06)

**Verified source/test HEAD:** `d66b298beb864cc213430d92f4896518cb650443`. Quality Gates, Package Build and Release Pipeline all PASS.

All 14 cross-module calls to `di3GetProductOptionLabelWithMap_` were replaced across nine production callers. The public facade preserves short-code fallback and the combined code/product-label output; same-module composition remains private. Core Foundation tests cover delegation and existing private-helper monkey-patches remain intact.

Fresh AST totals: **560** calls / **159** targets / **38** caller modules / **174** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| StockCore | 62 | 13 | 15 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| PeriodGuard | 0 | 0 | 0 |

Next candidate: `di3ListAllProductsForWarehouse_` (13 calls).



## S5i AST update — StockCore all-products listing API (2026-12-06)

**Verified source/test HEAD:** `6165fc1a236668d6a65f7dbb2a438490c8aa1a64`. Quality Gates, Package Build and Release Pipeline all PASS.

All 13 cross-module calls to `di3ListAllProductsForWarehouse_` were replaced across six production callers. The public facade preserves inclusion of inactive products and Russian-locale sorting by canonical product label; the same-module active-only filter remains separate. Core Foundation tests cover delegation, private-helper monkey-patches remain intact, and the Supply Catalog runtime probe uses the public API.

Fresh AST totals: **547** calls / **158** targets / **38** caller modules / **172** file pairs. Zero duplicate global names, parse errors, unresolved callbacks and production SCCs.

| Owner module | Cross-module private calls | Helper targets | Caller modules |
|---|---:|---:|---:|
| StockCore | 49 | 12 | 13 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| PeriodGuard | 0 | 0 | 0 |

Next candidate: `di3GetProductLabel_` (10 calls / seven callers).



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
