# RC9 M2-B — Production Module Ownership Map

**Audit baseline:** AST artifact from Quality Gates run 53148792172  
**Audited source commit:** 6fa83900f0313af35fa48f5cfe64749465ce18bd  
**Inventory:** 78 production Apps Script files  
**Status:** Initial ownership proposal for review; not a declaration that all current dependency directions are ideal.

## 1. Ownership rules

1. Each file has one primary domain/layer owner. Cross-domain collaboration must use a documented public application/service contract.
2. A non-underscore top-level function is only an AST naming heuristic. It is not automatically a supported public API. The owning domain must explicitly approve its contract.
3. Underscore functions are private implementation by convention. A cross-file call to one is a finding to classify, not automatically a defect.
4. ScriptLock ownership belongs to the application service that owns the state-changing operation. A caller-held facade must explicitly require an existing lock; a self-locking facade owns acquisition and release. Do not nest or bypass these contracts.
5. Operation IDs, idempotency keys, prepared payloads, recovery and terminal states belong to the canonical operation/application service, not UI or projection modules.
6. Repositories own persistence translation and row mapping. Domain modules own business rules and pure calculations. Presentation modules own UI rendering and user interaction. Infrastructure owns platform adapters.
7. Setup/migration orchestration may coordinate migration APIs, but individual schema migrations remain owned by their schema/domain owner. Preserve ordering and compatibility.
8. GitHub updater is a separate application subsystem with explicit install preview, confirmation, backup, rollback and token boundaries.

## 2. Layer and domain map

| Layer | Responsibility | Allowed dependency direction |
|---|---|---|
| Core | Pure primitives: dates, identity, money math | No dependency on application, presentation or repositories |
| Domain | Business invariants and calculations: stock, FIFO, valuation | May depend on core; no UI |
| Infrastructure | Sheets/repositories, schema definitions, time, crypto, triggers | Implements platform/persistence adapters; avoid application orchestration |
| Application | Use cases, orchestration, event dispatch, projections, diagnostics | May compose domain and infrastructure through explicit contracts |
| Presentation | Menus, forms, dashboards, views and user interaction | Calls application services; must not own business transaction state |
| Legacy flat application | Existing top-level modules not yet moved into the intended folders | Temporary compatibility area; classify by domain below and avoid expanding |
| GitHub updater | Source update/install/rollback subsystem | Internal dependencies within updater; external backup contract only through approved facade |

## 3. File-by-file ownership inventory

The public-entrypoint column lists representative non-underscore top-level functions from the AST. It is an inventory aid, not a fully approved API catalogue. “Private count” includes top-level functions whose names end in underscore.

| File | Primary owner / domain | Responsibility | Representative public entrypoints | Lock / transaction owner |
|---|---|---|---|---|
| 00_DI3_AppConfig.gs | Infrastructure / configuration | Read configured timezone and app settings | di3GetConfiguredTimeZone, di3GetScriptTimeZone | None |
| 00_DI3_OperationState.gs | Application / operation state | Pending operation state and status helpers | di3GetPendingStockOperations, di3AssertNoPendingStockOperations, di3SetOperationStatus | Operation application services; this file is state access, not lock owner |
| 00_DI3_RuntimeServices.gs | Infrastructure / runtime | Spreadsheet, sheet, range, lock and runtime primitives | di3MakeUuid, di3GetSpreadsheet, di3GetSheetOrThrow, di3WithLock | Owns ScriptLock primitive; not business transaction policy |
| 00_DI3_SchemaRegistry.gs | Infrastructure / schema | Shared schema/header and form-token helpers | di3ValidateExistingCoreSchemas, di3GetFormRequestToken, di3RotateFormRequestToken | No business lock ownership; migrations called by setup/domain services |
| 03_DI3_PackVariants.gs | Domain / product identity and pack variants | Canonical pack-variant identity and persistence workflow | di3BuildPackVariantKey, di3LoadPackVariantIndex, di3GetOrCreatePackVariant, di3GetOrCreatePackVariantsUnderLock | PackVariant write service; caller-held and self-locking facade contracts |
| 04_DI3_Setup.gs | Application / installation setup | Setup and ordered core schema migrations | setupDotsInventoryV3, di3SetupV3CatalogAndWarehouseWorkspaces | Setup orchestration only; delegates locks and migration ownership |
| 07_DI3_StockCore.gs | Domain / stock | Stock schemas, product codes, stock operations and stock-facing APIs | di3EnsureStockCoreSchemas, di3EnsureProductPublicCodes, di3GetProductLabel | Canonical stock/operation services own mutation locks |
| 08_DI3_WarehouseManager.gs | Presentation / warehouse manager | Warehouse manager form, menu and edit handlers | di3SetupWarehouseManager, di3SubmitWarehouseManagerForm, di3WarehouseManagerOnEdit | Delegates all mutations to stock/supply application services |
| 09_DI3_SupplyDocumentProjectionContract.gs | Application / supply projection contract | Normalize and validate supply document projection payloads | di3NormalizeSupplyProjectionValue, di3AssertSupplyDocumentProjection | None; contract/validation only |
| 10_DI3_ProductCatalog.gs | Presentation / product catalog | Product sheets, forms and catalog UI | di3SetupProductsSheet, di3OpenProductsSheet, di3NewProductForm | Delegates product writes |
| 10_DI3_ProductCatalogEntrypoints.gs | Presentation / product catalog | Public form submit entrypoint | di3SaveNewProductForm | Delegates product application service |
| 11_DI3_SupplyDomain.gs | Domain / supply | Supply lifecycle rules, status normalization and financial plan | di3GetSupplyStatusLabel, di3NormalizeSupplyStatus, di3BuildSupplyFinancialPlan | No lock ownership; pure rules/snapshots |
| 12_DI3_SupplyReceiving.gs | Application / supply receiving | Canonical supply receipt, status transition, history and idempotent application | di3AdvanceSupplyStatus, di3ReceiveSupply, di3ReceiveSupplyUnderLock | Canonical SUPPLY_RECEIVE application service owns operation/idempotency and lock contract |
| 14_DI3_SupplyFormLifecycle.gs | Presentation / supply form lifecycle | Full-edit UI mode lifecycle | di3EndFullSupplyEditMode, di3CancelFullSupplyEditMode | No transaction ownership |
| 15_DI3_OrderDomain.gs | Domain / orders and finance | Order persistence, idempotent order status-history persistence, calculations, commission and financial plans | di3CalculateOrderCommissionSplit, di3BuildOrderFinancialPlan, di3GetOrderById, di3EnsureOrderStatusHistory | Caller-owned ScriptLock; history persistence is idempotent and verified; no nested lock acquisition |
| 16_DI3_OrderWorkflow.gs | Application / order workflow | Order status transitions, dispatch/return workflows and recovery; delegates status-history persistence to OrderDomain | di3CreateHistoricalSale, di3AdvanceOrderStatus, di3GetOrderFinancialSummary | Canonical order mutation service owns lock and operation semantics; calls the OrderDomain history facade |
| 17_DI3_OrderWorkspace.gs | Presentation / order workspace | Order form and workspace UI; delegates order-form dirty-state/discard confirmation and status-transition confirmation to dedicated presentation modules | di3SetupOrderForm, di3PreviewOrderForm, di3SaveOrderForm | Delegates order workflow |
| presentation/orders/DI3_OrderTransitionConfirmationView.gs | Presentation / order confirmation | Renders status-specific user confirmation text and explains stock/FIFO effects before a transition | di3GetOrderTransitionConfirmationText_ (private presentation helper) | No mutation or lock ownership; called by OrderWorkspace |
| presentation/orders/DI3_OrderFormState.gs | Presentation / order form state | Builds editable-state fingerprint, detects unsaved order-form changes and renders discard confirmation | di3HasOrderFormUserData, di3HasUnsavedOrderFormChanges, di3SetOrderFormStateBaseline, di3ConfirmOrderFormDiscard | Public facades own the cross-module contract; private helpers stay within this module; no order mutation, lock or FIFO ownership |
| 19_DI3_WarehouseViews.gs | Presentation / warehouse views | Warehouse dashboard, stock journal and filters | di3SetupWarehouseDashboard, di3RefreshWarehouseDashboard, di3SetupStockJournalSheet | Read/projection only; no business transaction ownership |
| 22_DI3_MenuAndFilterUtils.gs | Presentation / shared UI utilities | Menus, validation and sheet filter presentation helpers | di3BuildMenus, di3SetFilterRangePreservingCriteria | None |
| 23_DI3_PeriodGuard.gs | Application / accounting period control | Open/close/reopen period policy and UI entrypoints | di3AssertPeriodOpen, di3CloseAccountingPeriod, di3ReopenAccountingPeriod | Period state service owns period mutation lock; verify in implementation |
| 24_DI3_FifoRebuildWorkspace.gs | Presentation / FIFO maintenance | User-facing full FIFO rebuild workflow | di3RunFullFifoRebuild | Delegates canonical rebuild/operation service; destructive action requires explicit acceptance |
| 24_DI3_IncrementalFifo.gs | Domain / FIFO incremental projection | Ledger sequence, FIFO event and snapshot construction | di3BuildFifoEventsForProduct, di3BuildFifoAllocationSnapshotFingerprint | No lock ownership; canonical stock operation owns mutation |
| 27_DI3_OperationExecutor.gs | Application / operation execution | Prepared operations, payload hashes, handlers and attempts | di3RegisterPreparedOperation, di3GetOperationAttemptRows, di3HasOperationHandler | Canonical operation execution and idempotency owner |
| 27_DI3_OperationRecoveryCoordinator.gs | Application / operation recovery | Recover pending operations | di3RecoverAllPendingOperations | Recovery coordinator; must preserve operation-level locking/idempotency |
| 28_DI3_InstallationPreflight.gs | Application / installation preflight | Read-only installation checks and dry-run | di3DryRunInstallation, di3RunInstallationDryRun | No mutation lock; preflight only |
| 29_DI3_SettingsRepository.gs | Infrastructure / settings persistence | Read/write settings repository and validation | di3GetTargetGrossMargin, di3SetTargetGrossMargin, di3GetBaseCurrency | Settings write facade; lock policy requires confirmation |
| 30_DI3_MoneyCore.gs | Domain / money | Money minor-unit state and money readiness | di3AssertMoneyMinorUnitsReady | No transaction lock; monetary operation services own writes |
| 30_DI3_MoneyMigration.gs | Application / money migration | Ordered money schema/state migration | di3RunMoneyMinorUnitsMigration | Migration orchestration; migration owner remains MoneyCore/schema owner |
| 31_DI3_FinanceDashboard.gs | Presentation / finance dashboard | Finance dashboard data projection and UI | di3GetFinanceDashboardData, di3SetupFinanceDashboard, di3RefreshFinanceDashboard | Read/projection only |
| 32_DI3_BackupRestore.gs | Application / backup and restore | Spreadsheet backup, pruning and restore workflows | di3CreateSpreadsheetBackup, di3CreateSpreadsheetBackupFromMenu, di3ShowSpreadsheetBackups | Backup/restore service owns its own safeguards; no RC9 runtime acceptance yet |
| 33_DI3_SchemaVersioning.gs | Infrastructure / schema versioning | Schema version report and version access | di3GetSchemaVersioningReport, di3GetSchemaVersion | Schema versioning owner; setup invokes explicit facade |
| 34_DI3_HistoricalSupply.gs | Application / historical supply | Import/create historical supply and receipt orchestration | di3StartHistoricalSupplyEntry, di3CommitHistoricalSupplyEntry | Uses canonical SupplyReceiving receipt service; no duplicate receipt transaction |
| 36_DI3_SupplyFullEdit.gs | Application / supply full edit | Full supply edit preview, validation and commit orchestration | di3EnableFullSupplyEditMode, di3PreviewFullSupplyEdit, di3RecalculateSupplyNumberInFullEdit | Canonical supply edit operation owns lock/operation semantics |
| 48_DI3_SupplyCorrection.gs | Application / supply correction | Correction preview and source audit | di3AuditSupplyCorrectionSource, di3BuildSupplyCorrectionAllocationAudit | Correction operation service owns lock/idempotency |
| 50_DI3_SupplyCorrectionRelations.gs | Domain / supply correction relations | Correction relation metadata and movement events | di3ValidateSupplyCorrectionRelationMetadata, di3AppendSupplyCorrectionRelationEvents | Called under canonical correction operation; not standalone lock owner |
| 52_DI3_SupplyCorrectionFifoPreview.gs | Domain / supply correction FIFO | Candidate FIFO replay planning | di3BuildSupplyCorrectionCandidateFifoReplayPlan | Pure planning; no lock |
| 54_DI3_SupplyCorrectionFifoIntegration.gs | Application / supply correction FIFO integration | Effective FIFO snapshot and projection assertions | di3BuildSupplyCorrectionEffectiveFifoSnapshot, di3AssertSupplyCorrectionFifoProjectionCurrent | Called under correction operation boundary |
| 56_DI3_SupplyCorrectionExecutionCore.gs | Application / supply correction execution | Build correction relation and receipt plans | di3BuildSupplyCorrectionRelationPlan, di3BuildSupplyCorrectionReceiptRows | Execution core under canonical correction operation |
| 58_DI3_SupplyCorrectionOperation.gs | Application / supply correction operation | Preview and execute received-supply correction | di3PreviewSupplyCorrection, di3CorrectReceivedSupply | Canonical SUPPLY_CORRECTION operation/lock/idempotency owner |
| 59_DI3_SupplyCorrectionPackVariantProjection.gs | Application / supply correction projection | Reconcile pack variant projections for corrected products | No non-underscore function in AST inventory | Invoked within correction operation; no independent lock |
| application/catalog/maintenance/DI3_ProductDiameterRepair.gs | Application / catalog maintenance | Repair date-coerced product diameters | di3RepairDateCoercedProductDiameters | Maintenance workflow owns its explicit write guard; verify before execution |
| application/catalog/maintenance/DI3_ProductPublicCodeAllocator.gs | Application / catalog maintenance | Product public-code allocation workflow | di3EnsureProductPublicCodesWorkflow | Delegates repository and product-code service |
| application/diagnostics/DI3_InstallationDiagnosticsReport.gs | Application / diagnostics | Build installation diagnostics report | di3BuildInstallationDiagnosticsReport | Read-only |
| application/diagnostics/DI3_TimeZonePreflight.gs | Application / diagnostics | Timezone configuration preflight | di3PreflightTimeZoneConfig | Read-only |
| application/events/26_DI3_EventDispatcher.gs | Application / events | Unified edit event dispatch | di3UnifiedOnEdit | Dispatch only; handlers own mutation contracts |
| application/fifo/projections/DI3_FifoReplayHooks.gs | Application / FIFO projections | FIFO projection hook registration and ordered dispatch | di3RegisterFifoReplayProjectionHook, di3RunFifoReplayProjectionHooks | No lock; called in caller operation context |
| application/orders/projections/DI3_OrderWorkspaceHooks.gs | Application / order projections | Order workspace projection hook registration and refresh | di3RegisterOrderWorkspaceProjectionHook, di3RefreshOrderWorkspaceProjections | No lock; called in caller operation context |
| application/orders/register/DI3_OrderRegisterDateTimeInput.gs | Application / order register | Normalize/split order register effective datetime input | di3SplitRegisterEffectiveInput | No lock; input normalization |
| core/dates/00_DI3_DateCore.gs | Core / dates | Date parsing and epoch conversion | di3ToDate, di3ToMillis | None |
| core/identity/01_DI3_ProductIdentity.gs | Core / product identity | Canonical product identity normalization and key | di3NormalizeText, di3BuildIdentityKey, di3CreateProductLabel | None |
| core/identity/DI3_ProductDisplayCode.gs | Core / product display code | Format public product display code | di3FormatProductDisplayCode | None |
| core/money/30_DI3_MoneyMathCore.gs | Core / money math | Minor-unit conversion, rounding and allocation | di3MoneyToMinorUnits, di3MoneyAllocateLotCostMinor | None |
| domain/fifo/replay/06_DI3_FifoReplayCore.gs | Domain / FIFO replay | Pure FIFO replay plan and fingerprint | di3BuildFifoReplayPlan, di3BuildFifoFingerprint | None; canonical operation applies plan |
| domain/stock/DI3_ManualMovementPolicy.gs | Domain / manual stock movement | Manual inbound cost and reason policy | di3ValidateManualInboundCost, di3BuildManualMovementCommandPolicy | None |
| domain/valuation/DI3_ProductFifoValuation.gs | Domain / FIFO valuation | Product FIFO valuation | di3BuildProductValuation | None; read/calculation |
| github_updater/00_DI3_GitHubStartup.gs | Application / GitHub updater | Updater startup and initialization | di3GitHubStartup | Updater orchestration; explicit confirmation boundary |
| github_updater/43_DI3_GitHubApiClient.gs | Infrastructure / GitHub API | HTTP/API client, manifest and version helpers | di3FetchGitHubRawBatch, di3FetchGitHubJson, di3ValidateGitHubReleaseManifest | None; network adapter |
| github_updater/43_DI3_GitHubBranchSelector.gs | Application / GitHub updater | Source branch selection and head pinning | di3SelectGitHubSourceBranch, di3GetSelectedGitHubBranch, di3AssertGitHubBranchHeadUnchanged | None; selection only |
| github_updater/43_DI3_GitHubDeploymentManager.gs | Application / GitHub updater | Release discovery and Apps Script content inspection | di3CheckGitHubRelease, di3GetLatestGitHubReleaseManifest, di3GetAppsScriptProjectContent | No deployment by itself; install confirmation remains separate |
| github_updater/43_DI3_GitHubSourceBackup.gs | Application / GitHub updater | Source backup envelope, verification and retention | di3CreateAppsScriptSourceBackup, di3VerifyAppsScriptSourceBackupEnvelope, di3PruneSuccessfulInstallSourceBackups | Backup subsystem owns backup integrity; install coordinator sequences it |
| github_updater/43_DI3_GitHubSourceFingerprint.gs | Infrastructure / GitHub updater | Source fingerprint/hash | di3AppsScriptFilesFingerprint | None |
| github_updater/44_DI3_GitHubInstallPreview.gs | Application / GitHub updater | Read-only installation preview | di3PrepareGitHubInstallPreview, di3PrepareGitHubInstallPreviewFromMenu | No mutation; preview only |
| github_updater/45_DI3_GitHubConfirmedInstaller.gs | Application / GitHub updater | Explicitly confirmed source installation | di3InstallLatestGitHubReleaseWithConfirmation, di3InstallLatestGitHubReleaseFromMenu | Confirmed installer owns install sequencing; backup/rollback coordination |
| github_updater/46_DI3_GitHubCodeRollback.gs | Application / GitHub updater | Confirmed code rollback | di3RollbackAppsScriptCodeWithConfirmation, di3RollbackAppsScriptCodeFromMenu | Rollback coordinator owns safeguards and confirmation |
| github_updater/47_DI3_GitHubTokenSettings.gs | Application / GitHub updater | Token settings and access checks | di3SetGitHubTokenFromMenu, di3CheckGitHubTokenAccessFromMenu | Secret settings boundary; never log token |
| github_updater/48_DI3_GitHubDiagnostics.gs | Application / GitHub updater diagnostics | Apps Script API access diagnostics | di3CheckAppsScriptApiAccessFromMenu | Read-only |
| infrastructure/crypto/DI3_Sha256Service.gs | Infrastructure / crypto | SHA-256 adapter | di3Sha256JsonHex | None |
| infrastructure/repositories/products/02_DI3_ProductsRepository.gs | Infrastructure / product repository | Product row/index persistence | di3LoadProductsIndex, di3LoadProductById, di3ProductToRow | Repository only; caller owns transaction |
| infrastructure/repositories/products/DI3_ProductPublicCodesRepository.gs | Infrastructure / product-code repository | Public-code allocation data persistence | di3LoadProductPublicCodeMap, di3AppendProductPublicCodeRows | Caller/application service owns allocation lock |
| infrastructure/repositories/supplies/02_DI3_SupplyRepository.gs | Infrastructure / supply repository | Supply persistence lookup | di3GetSupplyById | Repository only |
| infrastructure/schema/DI3_TableSchemaDefinitions.gs | Infrastructure / schema definitions | Canonical table schema metadata | No non-underscore function in AST inventory | None |
| infrastructure/time/DI3_ConfiguredDateTimeAdapter.gs | Infrastructure / time adapter | Split effective datetime using configured timezone | di3SplitEffectiveDateTime | None |
| infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs | Infrastructure / timezone provider | Resolve configured/script timezone | di3ResolveConfiguredTimeZone, di3ResolveScriptTimeZone | None |
| infrastructure/triggers/DI3_TriggerLifecycle.gs | Infrastructure / trigger lifecycle | Install and reconcile managed triggers | di3InstallUnifiedEditTrigger, di3EnsureManagedTriggers | Trigger lifecycle owns trigger mutation, not business data transactions |
| presentation/diagnostics/DI3_InstallationDiagnosticsView.gs | Presentation / diagnostics | Diagnostics UI and sheet-grid report | di3RunInstallationDiagnostics, di3LogSheetGridReport | Read-only |
| presentation/diagnostics/DI3_TimeZoneDiagnosticView.gs | Presentation / timezone diagnostics | Timezone diagnostic UI | di3ShowTimeZoneConfiguration | Read-only |
| presentation/fifo/DI3_FifoHistoryWorkspace.gs | Presentation / FIFO history | FIFO history sheet and filters | di3SetupFifoHistorySheet, di3RefreshFifoHistorySheet | Read/projection only |
| presentation/supplies/DI3_SupplyFormEvents.gs | Presentation / supply form | Supply form edit event handling | di3SupplyFormOnEdit | Delegates to supply application services |

## 4. Cross-module private call dispositions

The AST audit reports 15 edges targeting 12 private helpers. Initial owner/disposition:

| Caller → callee | Owner | Disposition | Required follow-up |
|---|---|---|---|
| Setup → SchemaRegistry: stock-lot and supply-planning migrations | SchemaRegistry / Setup coordinator | Cross-module migration contract; do not expose raw internals blindly | M2-E define named migration facade and ordering |
| Setup → OrderDomain: order settlement migration | OrderDomain migration owner / Setup coordinator | Cross-domain migration contract | Confirm migration belongs to OrderDomain or schema owner |
| Setup → IncrementalFifo and SettingsRepository ensure helpers | FIFO / Settings owners | Bootstrap readiness contract | M2-E decide public ensure facade vs explicit setup adapter |
| Setup → MoneyCore: readiness and two schema migrations | MoneyCore / Setup coordinator | Money migration boundary | Keep ordered, idempotent migration semantics |
| Setup → SchemaVersioning ensure helper | SchemaVersioning | Versioning initialization contract | Define public setup facade |
| StockCore → IncrementalFifo and MoneyCore readiness helpers | FIFO / Money owners | Stock bootstrap dependency | Decide if StockCore should call stable readiness facades |
| OrderWorkspace → OrderWorkflow FIFO snapshot refresh | OrderWorkflow | Application boundary leak from presentation | Prefer public projection/application facade; verify no lock/side-effect duplication |
| MoneyMigration → MoneyCore stock-lot migration | MoneyCore / MoneyMigration coordinator | Migration composition | Confirm ordering and single migration owner |
| SupplyCorrectionOperation → ExecutionCore cost history and PackVariant projection | Supply Correction domain/application owner | Same bounded correction operation | Private calls may remain if both modules are explicitly same-domain internals and tests protect order |

No blanket API promotion is approved by this map. All 15 edges need a final disposition in M2-E. Lock ownership must be verified against implementation and tests before a refactor.

## 5. M2-B gaps and confidence

- The 78-file inventory and AST symbol lists are evidence-backed.
- Primary domain/layer assignments are proposed from file location, naming and observed responsibilities; they are not yet all independently confirmed from source behavior.
- Public entrypoints are representative AST names, not an exhaustive reviewed API specification.
- Lock/transaction owner is stated only at service/subsystem level where the current architecture supports it. Entries marked “verify” remain unresolved.
- Dynamic dispatch (48 sites), operation registry targets and trigger callbacks require explicit owner mapping in M2-C/M2-E.
- GitHub updater is mapped as a separate subsystem; its destructive install/rollback flows remain outside the current runtime acceptance scope.

## 6. M2-B exit criteria

- [x] All 78 production files assigned a proposed primary owner.
- [x] Layers and allowed dependency direction documented.
- [x] 15 private cross-module call edges assigned an initial owner/disposition.
- [ ] Review proposed ownership against actual source behavior and module contracts.
- [ ] Confirm ScriptLock owner and operation/idempotency owner for each state-changing service.
- [ ] Resolve setup/migration facade policy and Order Workspace → Order Workflow boundary.
- [ ] Reconcile dynamic dispatch targets and callback ownership.
- [ ] Publish approved ownership map and residual exceptions.

**M2-B status: PARTIAL — inventory and proposal complete; semantic owner confirmation remains.**

## 7. Safety

This is a documentation-only ownership proposal based on read-only AST evidence and source naming/path conventions. No production source modules were moved or changed. No deployment, migration, restore, FIFO rebuild, production spreadsheet mutation or GAS runtime test was performed.


## 8. Source-level semantic review — confirmed and unresolved (01.01.2027)

Reviewed against integration HEAD \`d65e1df44d284a1507fc86166f73af00b0c845c6\`. This is a read-only source review.

### Confirmed ownership / behavior

1. **Setup owns orchestration, not individual migration semantics.** \`di3RunCoreSchemaMigrations_\` runs only when \`allowPlannedSchemaMigrations === true\`. The setup path creates a verified backup before the schema/workspace migration sequence, then runs ordered schema migrations, ensures foundation schemas, schema versioning, money readiness, settings and FIFO readiness. Do not move migration implementation into Setup.
2. **SchemaRegistry owns the stock-lot and supply-planning schema migrations.** These helpers inspect existing headers/body values and perform additive compatibility changes. They are schema operations, not general Setup utilities.
3. **MoneyCore owns money-state readiness and money schema primitives.** \`di3EnsureMoneyMinorUnitsState_\` reads version/status and validates migration readiness; money schema helpers add minor-unit columns with collision/body-value guards.
4. **MoneyMigration is a separate high-impact application workflow.** It checks pending operations, creates a mandatory workbook backup, calls the money schema helper with forceBackfill, marks migration PREPARED and proceeds with historical allocation backfill. The shared helper must not be changed in a way that alters this order or its recovery behavior.
5. **StockCore's ensure path is a composition boundary.** It ensures foundation schemas, money state, public product codes and incremental FIFO readiness. These are bootstrap dependencies, not evidence that StockCore owns money or FIFO schema implementation.
6. **Order Workspace → Order Workflow private call is a real presentation/application boundary leak.** The workspace refresh currently invokes \`di3RefreshAllOrderFifoSnapshots_\` directly. Order Workflow already registers that operation as a stable FIFO replay projection hook. Prefer routing workspace refresh through an application/projection facade or a narrowly scoped public service, but preserve refresh ordering and avoid duplicate snapshot refreshes.
7. **Supply Correction's two private calls are same-operation collaborators.** The correction operation calls cost-history reconciliation only after durable FIFO allocation commit and then reconciles current PackVariants before refreshing supply views. These calls may remain private if the operation module is documented as the sole orchestrator and the helpers remain internal to the correction subsystem. Preserve stable source keys and retry-safe behavior.

### M2-B disposition table

| Finding | Source-level conclusion | M2-B status |
|---|---|---|
| Setup → schema migrations | Setup orchestrator; schema owners remain SchemaRegistry / domain migration owner | Confirmed ownership; public facade policy pending |
| Setup → MoneyCore helpers | MoneyCore owns implementation; Setup owns sequencing | Confirmed ownership; migration facade policy pending |
| Setup → Settings / FIFO readiness | Settings and FIFO own their own ensure behavior; Setup composes | Confirmed ownership; expose stable readiness contracts or document approved orchestration exception |
| StockCore → Money/FIFO readiness | Bootstrap composition, not implementation ownership | Confirmed semantic dependency; API boundary remains private |
| OrderWorkspace → OrderWorkflow FIFO snapshots | Presentation reaches into application private helper | Confirmed boundary defect; remediation design required |
| MoneyMigration → MoneyCore schema helper | Shared migration primitive called from a distinct migration workflow | Confirmed ownership; preserve forceBackfill and backup ordering |
| SupplyCorrectionOperation → correction helpers | Same bounded correction operation and retry-safe commit sequence | Acceptable private collaboration candidate; document exception and tests |

### Remaining proof gaps

- Lock acquisition/ownership for every state-changing entrypoint has not yet been exhaustively traced through all callers. Do not infer lock ownership solely from the function name or file.
- Operation ID/idempotency/recovery ownership is confirmed for the main Supply Correction operation only at the high-level orchestration boundary; complete handler/registry mapping remains for M2-C/M2-E.
- Dynamic dispatch and trigger callback ownership remain to be mapped.
- All public entrypoints still require an explicit contract inventory; non-underscore naming alone is not sufficient.

**M2-B remains PARTIAL.** The source-level review confirms several domain ownership assignments and identifies one clear presentation-to-application boundary defect. No code change is included in this review.


## 9. M2-B lock and migration source review (01.01.2027)

Reviewed on integration HEAD \`714d76bf667b33789874870b60abd4fdb92dd990\`.

### 9.1. ScriptLock lifecycle

\`di3WithLock_\` in \`00_DI3_RuntimeServices.gs\` maintains execution-local \`DI3_SCRIPT_LOCK_DEPTH_\`. The outermost call acquires ScriptLock with a 20-second \`tryLock\`, flushes SpreadsheetApp before release, and nested synchronous calls reuse the already-held lock rather than reacquiring the non-reentrant service lock.

Confirmed examples:
- Setup \`setupDotsInventoryV3\` owns the outer lock; its schema/setup collaborators run inside the same critical section.
- Money migration \`di3RunMoneyMinorUnitsMigration\` owns the outer lock; \`di3RebuildFifoAllocations\` is explicitly a caller-held-lock facade and does not acquire another lock.
- Stock mutation \`di3PostManualStockMovement\` owns the outer lock; it registers and resumes the prepared operation within that critical section.
- Operation executor \`di3ExecutePreparedOperation\` owns a lock boundary and reloads operation/idempotency identities under lock.
- Recovery coordinator owns an outer lock and invokes type-scoped recovery/executor services that reuse the execution-local lock depth.

This nesting mechanism is synchronous and execution-local. It must not be assumed to propagate across asynchronous callbacks, triggers, separate Apps Script executions or deferred work. Any new facade must state whether it requires a caller-held lock or acquires its own.

### 9.2. Migration ownership and safety

- \`di3RunCoreSchemaMigrations_\` in Setup is an ordered dispatcher, not the implementation owner of each migration.
- StockLots predecessor and Supply Planning date schema changes live in SchemaRegistry. Their code validates expected header prefixes and refuses to overwrite conflicting headers or body data.
- Money schema additions/backfill live in MoneyCore. The \`forceBackfill\` path is called by the separately confirmed MoneyMigration workflow; do not make it an ordinary Setup side effect.
- MoneyMigration acquires the lock, runs preflight, creates a mandatory workbook backup, ensures foundation schemas, upgrades the money schema with forced backfill, checks pending operations, marks PREPARED, verifies historical lot values, runs FIFO rebuild and diagnostics, then marks READY. On failure it marks MIGRATION_FAILED and rethrows. Preserve this sequence.
- Schema Versioning has its own migration journal and backup-aware ensure path; its journal status transitions must not be conflated with Setup's orchestration result.
- SettingsRepository's ensure function seeds only missing defaults, rejects duplicate keys, synchronizes the configured timezone mirror and validates the repository. It is not a schema migration.
- Incremental FIFO readiness may trigger a rebuild when its version/cursor is absent or invalid; it first blocks when pending stock operations exist. Setup calls it while holding the outer lock.

### 9.3. Confirmed and unresolved boundary decisions

| Boundary | Finding | Disposition |
|---|---|---|
| Setup → SchemaRegistry private migrations | Ordered orchestration crosses module-private functions | Keep migration implementation in owning modules; M2-E decide whether to expose one explicit schema-migration facade or document a narrow orchestrator exception |
| Setup → MoneyCore private helpers | Setup coordinates money readiness; MoneyCore owns implementation | Expose a stable read/ensure facade only if caller contract is clear; do not expose forced backfill as routine setup |
| Setup → SchemaVersioning private ensure | Setup passes verified backup context to versioning journal | Consider a named public initialization facade; preserve backup context and journal behavior |
| Setup → SettingsRepository private ensure | Idempotent repository seeding/validation, not schema migration | Public setup facade is reasonable; no lock change required |
| Setup → IncrementalFIFO private ensure | Bootstrap may rebuild projection; requires caller-held lock and no pending operations | Public facade must explicitly require caller-held lock; no nested lock acquisition |
| MoneyMigration → MoneyCore private schema helper | Shared low-level schema/backfill primitive | Keep private if only canonical migration workflow calls it; document as approved internal dependency |
| StockCore → FIFO/Money readiness | Bootstrap/readiness composition | Stable facade or explicit internal dependency; do not transfer domain ownership to StockCore |
| RecoveryCoordinator → OperationExecutor | Nested lock-aware recovery service calls | Existing lock-depth contract is intentional; preserve it and add direct regression coverage if refactored |

### 9.4. M2-B status

Confirmed the core ScriptLock nesting model and the major Setup/MoneyMigration ownership boundaries. This does not yet prove every mutating entrypoint's complete call graph or every handler's operation/idempotency contract. Dynamic dispatch, trigger callback mapping and complete lock coverage remain open.

**M2-B remains PARTIAL.** No source code was changed by this audit.


## 10. M2-B PackVariants contract review (01.01.2027)

Reviewed on integration base \`714d76bf667b33789874870b60abd4fdb92dd990\`.

### 10.1. Existing API surface

\`03_DI3_PackVariants.gs\` currently exposes:
- \`di3BuildPackVariantKey\`: public identity-key facade.
- \`di3LoadPackVariantIndex\`: public read/index facade.
- \`di3GetOrCreatePackVariant\`: self-locking single-item facade; acquires/reuses ScriptLock and delegates to the under-lock implementation.
- \`di3GetOrCreatePackVariantUnderLock\`: caller-held-lock single-item implementation; fails closed unless \`DI3_SCRIPT_LOCK_DEPTH_ >= 1\`.
- \`di3GetOrCreatePackVariantsUnderLock\`: caller-held-lock batch implementation; uses caller-provided product and variant snapshots when supplied, updates the in-memory variant indexes as it plans, and appends all new rows in one batch write.

### 10.2. Cross-module call sites

- StockCore \`di3CreateProduct\` already owns ScriptLock and calls the single-item under-lock helper after appending the new product.
- ProductCatalog \`di3SaveProductForm\` already owns ScriptLock and calls the single-item under-lock helper before applying product row updates. This ordering intentionally validates/creates the optional variant before mutating product fields.
- SupplyDomain \`di3ResolveSupplyFormLines_\` calls the batch under-lock helper when \`createVariants\` is true. Its supply draft save path owns the outer lock and passes operation-local product and variant snapshots.
- The public self-locking single-item facade is available, but these three canonical write paths intentionally use caller-held-lock methods. Replacing them mechanically with repeated self-locking calls would risk losing batch snapshot reuse and one-write append behavior.

### 10.3. Contract decision

Do not change PackVariants source solely to remove underscore-suffixed cross-module calls. The current split expresses two distinct contracts:
1. standalone single-item mutation: self-locking facade;
2. composition inside an existing business transaction: caller-held-lock single or batch methods.

M2 implementation, if pursued, should be documentation/test focused first:
- test that the public single-item facade acquires/reuses ScriptLock and delegates once;
- test that under-lock methods reject calls without an active lock;
- test batch snapshot reuse, duplicate requests within one batch, one append for all new variants, stable result ordering and no mutation of caller snapshots beyond the documented in-memory index update;
- verify source labels and retry behavior remain unchanged.

No production source change is justified by the current audit evidence. Keep the existing single and batch semantics until these tests and the complete caller inventory are reviewed.

### 10.4. Dynamic-dispatch classification clarification

The M1 report's count of 48 analyzer findings is not 48 dynamic function dispatches. It is explicitly classified as 43 own-property checks, 3 array pushes and 2 projection-hook registry dispatches. The actual executable registry dispatches are the two hook registries. The 46 non-hook findings must not be used as evidence of 46 dynamic invocation sites.


## 11. PackVariants regression coverage gap review (01.01.2027)

Reviewed \`tests/apps_script/13_DI3_CatalogAndSupplyTests.gs\` on integration HEAD \`22f2ec6fd34cce9a003126a912c282f1784c617d\`.

### Existing coverage confirmed
- Batch resolver appends newly created variants in one write.
- Duplicate requests within the same batch reuse the first generated ID.
- Public single-item facade enters the lock boundary and delegates exact arguments.
- Batch resolver uses supplied product and variant snapshots without repository reloads.
- Inactive products and inactive existing variants are rejected.
- Multiple variants for the same product are accepted in supply financial planning.
- Supply-line duplicate product/variant identity is rejected.

### Missing or weakly asserted coverage
1. Both under-lock mutation entrypoints should be explicitly tested to reject calls when \`DI3_SCRIPT_LOCK_DEPTH_\` is zero. Current test runner sets lock depth to 1 for the whole suite, so this precondition is not directly covered.
2. Batch result ordering should be asserted for every input position, including interleaved duplicate and pre-existing variant requests.
3. No-write behavior should be asserted for an all-existing batch and for validation failure before append.
4. Existing snapshot reuse test proves no reload and one append, but should also assert that a caller-provided snapshot is not replaced and that its documented index additions are the only mutations.
5. The single-item under-lock helper should be tested for existing active variant reuse, inactive variant rejection and exactly-one append on create.
6. Retry behavior after an append acknowledgement loss is not directly demonstrated for PackVariants itself. Because the helper's retry contract depends on read-back from persisted repository state, use a fake repository that models both committed and uncommitted append outcomes rather than assuming a failed append means no write.
7. The public self-locking facade test stubs \`di3WithLock_\` but does not prove nested lock reuse; that guarantee belongs to RuntimeServices/System Safety tests and should be linked rather than duplicated.

### Next test-only package
Add focused PackVariants tests in the existing catalog/supply test module or a dedicated runner-mapped module. Keep source unchanged unless a test demonstrates a real defect. Do not introduce a new branch until PR #54 is merged or closed, per branch hygiene. PR #54 is currently mergeable and all its head checks pass, but its source history is diverged from the integration branch; do not merge it mechanically without reviewing the resulting merge ancestry.


## 12. PackVariants batch atomicity finding (01.01.2027)

A deeper source trace found a concrete in-memory consistency risk in \`di3GetOrCreatePackVariantsUnderLock\`:

- The function processes requests sequentially.
- For each missing variant, it immediately inserts a generated record into the caller-provided \`variants.byProductAndUnits\` and \`variants.byId\` indexes.
- The durable \`di3AppendTableRows("PackVariants", rowsToAppend)\` occurs only after the entire request loop.
- If a later request fails validation (unknown/inactive product, invalid units or inactive existing variant), the function throws before append, but earlier generated records remain in the caller-provided in-memory snapshot.

Therefore the caller snapshot can claim that a variant exists even though no durable PackVariants row was written. If a caller catches the error and reuses that snapshot in the same execution, a subsequent call can return a phantom \`pack_variant_id\`. The current catalog/supply unit suite sets \`DI3_SCRIPT_LOCK_DEPTH_ = 1\` for the whole suite and does not test this failure mode.

### Required disposition

Treat as a source-level P1/P2 candidate pending caller-path and retry-semantics review; do not silently classify as a confirmed production incident. Before changing source:
1. Add a regression test with a valid new first request and an invalid later request.
2. Assert append was not called and both caller indexes remain unchanged.
3. Reuse the same snapshot in a second valid call and prove no phantom variant is returned.
4. Test that a successful batch still mutates the supplied snapshot as documented and performs one append.
5. Trace every caller to determine whether snapshots are discarded on exceptions or can be reused.

Preferred remediation, if confirmed by caller trace: stage new records in local copies/deltas, validate the entire batch first, append once, and only then publish new records into caller-provided indexes. Preserve generated IDs, result ordering, single-write batching and retry behavior. Do not mutate snapshots before durable append succeeds.

No production source change is included in this audit.


### 12.1. Canonical caller trace and severity refinement

The canonical production caller is \`di3SaveSupplyDraft\` in \`11_DI3_SupplyDomain.gs\`. It:
1. creates one operation-local line snapshot;
2. resolves read-only lines and validates the financial plan;
3. calls the materializing resolver with the same snapshot;
4. does not catch the materialization error and continue using that snapshot. An exception aborts the current Apps Script invocation; a subsequent user retry creates a new snapshot.

Therefore the phantom in-memory record is **not currently demonstrated to survive a canonical production retry**. The risk remains relevant to the helper's public/internal contract and any future caller that catches and reuses the supplied snapshot, but should not be labeled a confirmed production incident or P1 without further evidence.

Current disposition: **P2 robustness / API-contract test gap**, with canonical caller path presently fail-stop. Keep regression coverage for atomic snapshot mutation, but do not prioritize a production source change ahead of stronger evidence.

## 11. M2-B semantic ownership disposition — current source review (2027-01-02)

This section supersedes the older PARTIAL dispositions in sections 8–9 where they conflict. The source review is based on the exact production call inventory from the combined M2 validation branch and the M2-B boundary changes proposed in PR #65.

### 11.1. Cross-module private call disposition

The pre-PR #65 exact-head inventory contained 15 cross-module private call edges. PR #65 removes five by routing shared readiness and utility calls through public facades:
- Setup → IncrementalFifo and StockCore → IncrementalFifo now call `di3EnsureIncrementalFifoReady`.
- Setup → MoneyCore and StockCore → MoneyCore now call `di3EnsureMoneyMinorUnitsState`.
- PeriodGuard now calls the existing public `di3NormalizeText` facade.

The remaining ten are accepted narrow orchestration exceptions:

| Owner/caller | Private implementation | Disposition and contract |
|---|---|---|
| Setup → SchemaRegistry | `di3UpgradeStockLotsSchema_` | Accepted: ordered Setup schema-migration orchestration; SchemaRegistry retains implementation ownership. |
| Setup → SchemaRegistry | `di3UpgradeSupplyPlanningDatesSchema_` | Accepted: same migration-orchestrator exception; additive header/body validation remains in SchemaRegistry. |
| Setup → OrderDomain | `di3UpgradeOrderSettlementSchema_` | Accepted: Setup sequences the domain-owned migration; OrderDomain retains schema semantics. |
| Setup → MoneyCore | `di3UpgradeStockAllocationsMoneySchema_` | Accepted: Setup migration orchestration; MoneyCore owns conversion and validation. |
| Setup → MoneyCore | `di3UpgradeStockLotsMoneySchema_` | Accepted: Setup migration orchestration; forced historical backfill remains exclusive to the explicit MoneyMigration workflow. |
| Setup → SchemaVersioning | `di3EnsureSchemaVersioning_` | Accepted: Setup passes verified backup context to the versioning journal; no independent lock acquisition. |
| Setup → SettingsRepository | `di3EnsureSettingsRepository_` | Accepted: idempotent default seeding and repository validation inside Setup's outer lock. |
| MoneyMigration → MoneyCore | `di3UpgradeStockLotsMoneySchema_` | Accepted: explicit user-confirmed, backup-gated migration; MoneyMigration owns the outer lock and sequencing. |
| SupplyCorrectionOperation → ExecutionCore | `di3EnsureSupplyCorrectionCostHistory_` | Accepted: same-operation collaborator called only after durable FIFO commit; stable source keys preserve retry safety. |
| SupplyCorrectionOperation → PackVariantProjection | `di3ReconcileCurrentPackVariantsForProducts_` | Accepted: same-operation post-commit projection reconciliation before supply views refresh. |

No remaining exception transfers implementation ownership to the caller. The owning module retains the implementation; the caller is a designated orchestrator for the bounded workflow. Any new caller must reopen this disposition rather than treating these private helpers as general APIs.

### 11.2. Lock and idempotency ownership

| Workflow | Lock owner | Idempotency / recovery owner | Verified source contract |
|---|---|---|---|
| Setup and core schema migration | `setupDotsInventoryV3` owns the outer `di3WithLock` | Each schema owner owns its migration checks; Setup owns ordering and verified-backup gate | Migration/readiness helpers do not acquire nested locks. |
| StockCore product, movement and recovery entrypoints | Each public mutating StockCore entrypoint owns `di3WithLock` | OperationExecutor owns operation identity/retry for manual movement; StockCore owns product identity and movement semantics | Readiness chain runs inside caller-held lock. New FIFO/Money facades do not acquire locks. |
| PeriodGuard reopen | `di3ReopenAccountingPeriod` owns `di3WithLock` | PeriodGuard owns immutable event identity and same-reason idempotency | Existing REOPENED event is verified before append; public text normalization is pure. |
| MoneyMigration | `di3RunMoneyMinorUnitsMigration` owns `di3WithLock` | MoneyMigration owns PREPARED/READY/MIGRATION_FAILED lifecycle; MoneyCore owns schema conversion | User confirmation, preflight, pending-operation check, verified backup, forced backfill, FIFO rebuild and diagnostics remain ordered. |
| SupplyCorrection | OperationExecutor owns lock, immutable payload verification, attempt journal and retry/recovery | SupplyCorrection owns the bounded business transaction; ExecutionCore/PackVariantProjection are collaborators | Cost history is appended only after committed FIFO replay; stable source keys and relation fingerprint are rechecked on recovery. |

### 11.3. Dynamic dispatch and callback ownership

Exact combined M2-D analysis classifies 52 syntactic dynamic-dispatch findings:
- 43 own-property checks — structural existence checks, not runtime handler dispatch;
- 3 array-push method calls — collection operations, not runtime handler dispatch;
- 2 projection-hook registry calls — FIFO replay and Order Workspace projection hooks;
- 1 operation-handler registry call — `di3ExecutePreparedOperationLocked_` selects the operation handler after validating operation type, idempotency, retry eligibility and immutable payload, and after writing the attempt journal;
- 3 dependency-injected callbacks — `readHistory`, `verifyHistoryId` and `ensureEvent` in the supply status-history helper. These are narrow injected seams with production defaults, not an unrestricted plugin registry.

Menu/trigger callback reconciliation:
- 88 menu handler references resolve to 88 declared handlers across 32 source modules; 0 unresolved.
- 2 trigger handler references resolve: `di3SupplyOnOpen` in SupplyDomain and `di3UnifiedOnEdit` in EventDispatcher; 0 unresolved.
- The prior OrderWorkspace → OrderWorkflow private refresh call and RecoveryCoordinator → OperationExecutor private call are absent from the current exact-head private-call inventory; the public projection/executor facades are used.

### 11.4. M2-B disposition

**M2-B semantic ownership review: COMPLETE and INTEGRATED.** PR #65 merged into target HEAD `b2f20833013e891ed2548339e606119d1b3c583b`. Post-merge Apps Script Quality Gates run `53218439932`, Package run `53218439844` and Branch Provenance run `53218439828` all PASS. Combined M2 audit confirms 10 accepted private edges, zero unresolved calls and zero production SCCs.

## Order status-history ownership correction (2027-01-02)

The idempotent status-history persistence contract (`di3EnsureOrderStatusHistory` and its private implementation/identity helpers) is owned by `15_DI3_OrderDomain.gs`. The module already owns order creation persistence and the order status-history event identity contract.

`16_DI3_OrderWorkflow.gs` owns status-transition orchestration and recovery, but calls the public OrderDomain history facade. It must not own a second copy of the persistence helper or create a reverse dependency from OrderDomain back into OrderWorkflow.

The caller retains ScriptLock ownership. The history helper does not acquire a nested lock. Existing append acknowledgement recovery, exact event identity, unique `history_id` checks, operation payload verification and retry semantics must remain unchanged.
