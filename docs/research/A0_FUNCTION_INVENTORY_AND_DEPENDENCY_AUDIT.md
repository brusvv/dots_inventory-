# A0 — Function inventory and dependency audit

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch audited: `dev`  
AST source baseline commit: `25abb833297e0302e31b1f469117118b6b794738`  
Inspected tree SHA: `77c42e0b6628ef5b15b0714f4085b5bbf794ee67`  
Status: AST inventory and first-pass direct-call graph completed for all 48 Apps Script files. Supported global-write, operation-registry, HtmlService RPC, and test-runner checks are documented in A0.2; full semantic dependency resolution remains open.

## 1. Executive result

The flat source tree is not a set of small, cohesive modules. Several large files combine multiple layers and multiple use cases:

- `00_DI3_SchemaRegistry.gs` combines schema definitions, table access, app metadata, locking, and date/time helpers.
- `07_DI3_StockCore.gs` combines product-facing stock helpers, FIFO valuation/read models, manual stock commands, operation recovery, and dashboard data.
- `11_DI3_SupplyDomain.gs` combines supply business rules, financial allocation, sheet/form state, validation, numbering, and UI workflows.
- `12_DI3_SupplyReceiving.gs` combines status lifecycle, operation creation/execution, receipt persistence, recovery, cancellation, and register actions.
- `24_DI3_IncrementalFifo.gs` is a large FIFO engine and persistence/recovery coordinator.
- `27_DI3_OperationExecutor.gs` combines operation registry, payload integrity, journaling, retries, recovery, quarantine, and user-facing recovery actions.
- `32_DI3_BackupRestore.gs` combines Drive backup storage, content hashing, backup verification, restore, trigger repair, dialogs, and UI.
- `43_DI3_GitHubDeploymentManager.gs` combines GitHub transport, release/branch selection, manifest validation, source backup, diff, and deployment diagnostics.
- `36_DI3_SupplyFullEdit.gs` combines audit/snapshot, edit-mode state, planning, preview, operation payload, and execution.
- UI/workspace files are also responsible for validation, command construction, workflow state, and direct service access.

The most important architectural risk is not file count. It is the number of cross-layer responsibilities and shared global functions in large files. The refactor should extract by responsibility and preserve stable public entrypoints.

## 2. Inventory method and limitations

The initial regex inventory has now been superseded by a parser-based pass. A TypeScript Compiler API analyzer was added under `tools/research/`, with its own pinned parser dependency and unit tests. CI runs it against every `.gs` file under `src/apps_script`.

Verified AST result on commit `25abb833297e0302e31b1f469117118b6b794738`:
- 48 Apps Script files parsed (35 application candidates, 12 files whose names identify them as tests, and one D-09 runtime probe);
- 758 top-level symbols and 758 unique global names;
- 2,791 direct identifier-call edges, of which 1,743 cross file boundaries;
- 0 duplicate top-level global names;
- 83 recognized menu/trigger/conventional callback references, 0 unresolved;
- 0 parser syntax errors.

The graph is materially stronger than the original regex inventory, but it is not a complete JavaScript semantic call graph:
- direct call resolution covers identifier calls; property/method calls and computed property access are not resolved as function dependencies;
- string handlers are recognized for `addItem`, `newTrigger`, and `setHandlerFunction`, plus conventional `onOpen/onEdit/onInstall/doGet/doPost` names; dialog callbacks and operation-handler registries still need dedicated inspection;
- 11 distinct direct-call names remain unresolved. Most occurrences are standard globals (`String`, `Number`, `isNaN`, `encodeURIComponent`, `Boolean`); the remaining names (`callback`, `assign`, `build`, `fn`, `predicate`, `handler`) are context-dependent and require classification, not automatic treatment as defects;
- the aggregate graph includes test files. Test-to-production edges must be separated from production runtime edges before enforcing architecture layers;
- no global write/reassignment analysis, dynamic dispatch analysis, or dependency-cycle verdict is claimed.

The full machine-readable report is attached to the [successful CI run](https://github.com/brusvv/dots_inventory-/actions/runs/46482330856) as artifact `apps-script-ast-audit`.

## 3. Function declaration inventory

### Configuration, schema, identity, repository, setup

**`00_DI3_AppConfig.gs`**
- `di3GetConfiguredTimeZone_`, `di3GetScriptTimeZone_`, `di3PreflightTimeZoneConfig_`, `di3ShowTimeZoneConfiguration`

**`00_DI3_GitHubStartup.gs`**
- `di3GitHubStartup`

**`00_DI3_SchemaRegistry.gs`**
- `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3NormalizeHeader_`, `di3ValidateExistingCoreSchemas_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3SetFrozenColumnsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3DocumentProperties_`, `di3GetFormRequestToken_`, `di3RotateFormRequestToken_`, `di3AdoptLegacyFormRequestToken_`, `di3UpgradeStockLotsSchema_`, `di3UpgradeSupplyPlanningDatesSchema_`, `di3EnsureCoreFoundationSchemas_`, `di3GetHeaderMap_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowsByColumnValuesViaTextFinder_`, `di3ReadRowByColumnValue_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_`, `di3ReadRowsByColumnValues_`, `di3ReadTableColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_`, `di3WithLock_`, `di3BuildEffectiveDateTime_`, `di3SplitEffectiveDateTime_`. The file also contains local flush/group helpers.

**`01_DI3_ProductIdentity.gs`**
- `di3NormalizeText_`, `di3NormalizeIdentityPart_`, `di3IsDateLikeDiameter_`, `di3NormalizeDiameter_`, `di3BuildIdentityKey_`, `di3CreateProductLabel_`

**`02_DI3_ProductsRepository.gs`**
- `di3MakeUuid_`, `di3LoadProductsIndex_`, `di3LoadProductByIdentity_`, `di3LoadProductById_`, `di3ProductToRow_`, `di3RepairDateCoercedProductDiameters`

**`03_DI3_PackVariants.gs`**
- `di3BuildPackVariantKey_`, `di3LoadPackVariantIndex_`, `di3BuildPackVariantRow_`, `di3GetOrCreatePackVariant`, `di3GetOrCreatePackVariant_`, `di3ValidateSupplyPackLines_`, `di3ValidateSupplyPackLinesAgainstRepository_`

**`04_DI3_Setup.gs`**
- `di3RecordApplicationVersion_`, `di3EnsureSpreadsheetTimeZone_`, `setupDotsInventoryV3`, `di3SetupV3CatalogAndWarehouseWorkspaces`, `di3FinalizeWorkbookLayout_`

**`05_DI3_CoreTests.gs`**
- `di3RunCoreFoundationUnitTests` plus local test helpers.

### Stock, warehouse, catalog, supplies

**`07_DI3_StockCore.gs`**
- `di3EnsureStockCoreSchemas_`, `di3ToDate_`, `di3ToMillis_`, `di3GetProductPublicCodeMap_`, `di3EnsureProductPublicCodes_`, `di3GetShortProductCodeWithMap_`, `di3GetShortProductCode_`, `di3GetProductLabel_`, `di3GetProductOptionLabelWithMap_`, `di3GetProductOptionLabel_`, `di3CreateProduct`, `di3ListAllProductsForWarehouse_`, `di3ListActiveProductsForWarehouse_`, `di3NormalizeCostStatus_`, `di3ValidateInboundCost_`, `di3ValidateStockReason_`, `di3BuildFifoReplayPlan_`, `di3GetLatestFifoAllocationRun_`, `di3UpdateFifoRunStatus_`, `di3GetActiveRunAllocations_`, `di3BuildProductValuation_`, `di3GetPendingStockOperations_`, `di3AssertNoPendingStockOperations_`, `di3GetProductFifoValuation`, `di3GetMovementFifoCost`, `di3GetMovementFinancialResult`, `di3GetInventoryValuationSummary`, `di3CalculatePriceSuggestion_`, `di3AddNextFifoPriceGuidance_`, `di3SuggestProductPricing`, `di3CalculateAverageKnownUnitCost_`, `di3GetWarehouseDashboardData`, `di3GetProductFifoValuationHistory`, `di3FindRowByFirstColumn_`, `di3FindRowByColumnValue_`, `di3SetOperationStatus_`, `di3BuildManualMovementCommand_`, `di3BuildManualOperationPayloadHash_`, `di3NextMovementDisplayCode_`, `di3AssertNoOtherPendingStockOperations_`, `di3AssertNoBackdatedMovementBeforeReturnedOrder_`, `di3AssertNoBackdatedReceiptBeforeReturnedOrder_`, `di3PostManualStockMovement`, `di3BuildManualStockRequestHash_`, `di3ApplyManualStockOperation_`, `di3RecoverPendingStockOperations`, `di3ResumeManualStockOperation_`

**`08_DI3_WarehouseManager.gs`**
- `di3SetWarehouseManagerListValidation_`, `di3GetWarehouseReasonLabels_`, `di3GetWarehouseReasonCode_`, `di3RefreshWarehouseManagerValidations`, `di3WarehouseManagerOnEdit`, `di3InstallWarehouseManagerTrigger_`, `di3WarehouseManagerOnOpen`, `di3ShowWarehouseSummary`, `di3SetupWarehouseManager`, `di3BuildWarehouseManualMovementConfirmationText_`, `di3SubmitWarehouseManagerForm`, `di3CreateProductFromWarehouseManager`, `di3SetupWarehouseManagement`, `di3OpenWarehouseManagement`, `di3SubmitWarehouseManagementForm`, `di3RefreshWarehouseManagementValidations`

**`09_DI3_StockCoreTests.gs`**
- `di3RunStockCoreUnitTests` plus local test helpers.

**`10_DI3_ProductCatalog.gs`**
- `di3ProductUiOption_`, `di3ProductDiameterForUi_`, `di3SetupProductsSheet`, `di3BuildProductRegisterLayout_`, `di3MigrateLegacyProductRegisterLayout_`, `di3SetupProductFormSheet`, `di3BuildProductFormLayout_`, `di3RefreshProductFormValidations`, `di3OpenProductsSheet`, `di3OpenProductForm`, `di3NewProductForm`, `di3RefreshProductsSheet`, `di3BuildProductFormStatePayload_`, `di3GetProductFormStateHash_`, `di3HasProductFormUserData_`, `di3HasUnsavedProductFormChanges_`, `di3SetProductFormStateBaseline_`, `di3ConfirmProductFormDiscard_`, `di3LoadSelectedProductToForm`, `di3GetProductPackVariantsSummary_`, `di3SaveProductForm`, `di3NormalizeProductPackInput_`, `di3SaveNewProductForm`, `di3InstallProductCatalogTrigger_`, `di3ProductCatalogOnEdit`

**`11_DI3_SupplyDomain.gs`**
- `di3GetSupplyStatusLabel_`, `di3NormalizeSupplyStatus_`, `di3RoundMoney_`, `di3ToCents_`, `di3AllocateSupplyAmount_`, `di3AllocateSupplyAmountWithCaps_`, `di3BuildSupplyFinancialPlan_`, `di3GetProductFormOptionIndex_`, `di3ParseSupplyCalendarDate_`, `di3CompareSupplyOrderChronology_`, `di3ValidateSupplyPlanningDates_`, `di3ReadSupplyStageDateTime_`, `di3RefreshSupplyDatePanel_`, `di3ApplySupplyStageInputState_`, `di3EnsureSupplyDatePanelLayout_`, `di3SupplyNumberPrefixForDate_`, `di3GetSupplyNumberCandidate_`, `di3PeekSupplyNumberForDate_`, `di3SupplyNumberForDate_`, `di3FindSupplyByNumber_`, `di3GetSupplyItems_`, `di3SupplyToRow_`, `di3SupplyItemToRow_`, `di3SetSupplySelectorValidation_`, `di3SetSupplyDraftEditContext_`, `di3ClearStaleSupplyDraftEditContext_`, `di3ResolveSupplyDraftEditTarget_`, `di3SupplyLineIdentityKey_`, `di3SaveSupplyDraft`, `di3UpdateSupplyDraft`, `di3GetSupplyFormLoadSummary_`, `di3GetSupplyDraftSummary`, `di3PreviewSupplyForm`, `di3RenderSupplyFinancialPreview_`, `di3ResolveSupplyFormLines_`, `di3RefreshSupplyFormValidations`, `di3DiagnoseSupplyStageInputState`, `di3SetupSupplyForm`, `di3NormalizeSupplyFormStateValue_`, `di3BuildSupplyFormStatePayload_`, `di3GetSupplyFormStateHash_`, `di3SetSupplyFormStateBaseline_`, `di3HasSupplyFormUserData_`, `di3HasUnsavedSupplyFormChanges_`, `di3ConfirmSupplyFormDiscard_`, `di3ShouldConfirmSupplyFormDiscard_`, `di3GetCurrentSupplyFormSelector_`, `di3NewSupplyForm`, `di3PreviewSupplyDraft`, `di3LoadSelectedSupplyDraft`, `di3InstallSupplyFormTrigger_`, `di3SupplyFormOnEdit`, `di3SupplyOnOpen`, `di3SetupCatalogAndSupply`

**`12_DI3_SupplyReceiving.gs`**
- `di3ParseSupplyEffectiveDate_`, `di3GetNextSupplyStageConfig_`, `di3ApplyNextSupplyStageFromForm`, `di3GetSupplyById_`, `di3GetSupplyStatusDateField_`, `di3GetSupplyPreviousDate_`, `di3EnsureSupplyStatusHistory_`, `di3ValidateSupplyStatusTransition_`, `di3SetSupplyStatusCell_`, `di3AdvanceSupplyStatus`, `di3BuildSupplyReceiptPayload_`, `di3BuildSupplyReceiptRows_`, `di3GetSupplyReceiptOperation_`, `di3CreateSupplyReceiptOperation_`, `di3EnsureSupplyCostHistory_`, `di3SetCurrentPackVariantsFromReceipt_`, `di3CompleteSupplyReceipt_`, `di3ApplySupplyReceiptOperation_`, `di3ResumeSupplyReceiptOperation_`, `di3ReceiveSupply_`, `di3ReceiveSupply`, `di3RecoverPendingSupplyReceipts_`, `di3GetSelectedSupplyRegisterRow_`, `di3TransitionSelectedSupply_`, `di3SendSelectedSupply`, `di3MarkSelectedSupplyAwaiting`, `di3ReceiveSelectedSupply`, `di3SetSupplyCancelledCell_`, `di3ValidateSupplyCancellation_`, `di3CancelSupplyByNumber_`, `di3CancelSelectedSupply`, `di3GetSupplyRegisterEffectiveDates_`, `di3SetupSupplyRegisterSheet`, `di3RefreshSupplyRegister`, `di3BuildRecoverPendingOperationsConfirmationText_`, `di3RecoverAllPendingOperations`

**`13_DI3_CatalogAndSupplyTests.gs`**, **`14_DI3_SupplyReceivingTests.gs`**
- `di3RunCatalogAndSupplyUnitTests`; `di3RunSupplyReceivingUnitTests` respectively, plus local test helpers.

### Orders, warehouse views, diagnostics, menus

**`15_DI3_OrderDomain.gs`**
- `di3OrderRoundMoney_`, `di3OrderToCents_`, `di3NormalizeOrderPercentInput_`, `di3CalculateOrderCommissionSplit_`, `di3BuildOrderFinancialPlan_`, `di3UpgradeOrderSettlementSchema_`, `di3GetOrderById_`, `di3FindOrderByNumber_`, `di3GetOrderItems_`, `di3GenerateOrderNumber_`, `di3GetDeliveryMethodNames_`, `di3BuildOrderRequestHash_`, `di3FormatBusinessDate_`, `di3ParseBusinessDate_`, `di3BuildOrderDraftPayload_`, `di3GetOrderCreateOperation_`, `di3ResumeOrderCreateOperation_`, `di3OrderCreateCellEquals_`, `di3AssertOrderCreateImmutableRow_`, `di3ApplyOrderCreateOperation_`, `di3CreateOrder`, `di3CaptureActorContext_`, `di3GetActorEmail_`

**`16_DI3_OrderWorkflow.gs`**
- `di3GetOrderOperationByKey_`, `di3CreateOrderOperation_`, `di3GetNextMovementDisplayCodeSequence_`, `di3BuildOrderDispatchPayload_`, `di3BuildOrderDispatchRows_`, `di3UpdateOrderItemsDispatchLinks_`, `di3WriteOrderStatus_`, `di3EnsureOrderStatusHistory_`, `di3CompleteOrderDispatch_`, `di3ApplyOrderDispatchOperation_`, `di3DispatchOrder_`, `di3GetLotById_`, `di3SelectOrderDispatchConsumeAllocations_`, `di3GetOrderItemReturnAllocations_`, `di3BuildOrderReturnPayload_`, `di3BuildOrderReturnRows_`, `di3CompleteOrderReturn_`, `di3ApplyOrderReturnOperation_`, `di3ReturnOrder_`, `di3CreateHistoricalSale`, `di3ChangeOrderNonStockStatus_`, `di3AdvanceOrderStatus`, `di3ResolveOrderFifoSnapshotStatus_`, `di3RefreshAllOrderFifoSnapshots_`, `di3RecoverPendingOrderOperations_`, `di3GetOrderFinancialSummary`

**`17_DI3_OrderWorkspace.gs`**
- `di3SetupDeliveryMethodsSheet`, `di3GetOrderProductOptionIndex_`, `di3RefreshOrderFormValidations`, `di3SetupOrderForm`, `di3ReadOrderFormCommand_`, `di3BuildOrderPreviewPlan_`, `di3PreviewOrderForm`, `di3BuildOrderFormStatePayload_`, `di3GetOrderFormStateHash_`, `di3HasOrderFormUserData_`, `di3HasUnsavedOrderFormChanges_`, `di3SetOrderFormStateBaseline_`, `di3ConfirmOrderFormDiscard_`, `di3NewOrderForm`, `di3SaveOrderForm`, `di3SplitRegisterEffectiveInput_`, `di3SetupOrderRegister`, `di3RefreshOrderRegister`, `di3SetupOrderWorkspace`, `di3GetSelectedOrderRegisterRow_`, `di3GetOrderTransitionConfirmationText_`, `di3FindOrderRegisterRowById_`, `di3TransitionSelectedOrder_`, `di3DispatchSelectedOrder`, `di3CompleteSelectedOrder`, `di3MarkSelectedOrderReturning`, `di3ReturnSelectedOrder`, `di3CancelSelectedOrder`, `di3SetupHistoricalSaleForm`, `di3RefreshHistoricalSaleFormValidations`, `di3BuildHistoricalDateTime_`, `di3ReadHistoricalSaleFormCommand_`, `di3PreviewHistoricalSaleForm`, `di3SaveHistoricalSaleForm`

**`18_DI3_OrderTests.gs`**
- `di3RunOrderDomainUnitTests` plus local test helpers.

**`19_DI3_WarehouseViews.gs`**
- `di3GetEmbeddedChartRequiredRows_`, `di3BuildWarehouseValueChartDataV2_`, `di3GetTargetGrossMargin_`, `di3StyleSectionTitle_`, `di3SetupWarehouseDashboard`, `di3DiagnoseWarehouseDashboardChart`, `di3LogWarehouseDashboardChartDiagnostics`, `di3RefreshWarehouseDashboard`, `di3SetupStockJournalSheet`, `di3RefreshStockJournalFilters`, `di3BuildStockJournalRows_`, `di3BuildStockJournalPendingWarning_`, `di3RefreshStockJournal`, `di3ClearStockJournalFilters`, `di3InstallWarehouseViewsTrigger_`, `di3WarehouseViewsOnEdit`, `di3RefreshWarehouseViewSafely_`, `di3RefreshWarehouseViews`, `di3OpenWarehouseDashboard`, `di3OpenStockJournal`, `di3RefreshWarehouseViewsAfterCommit_`, `di3OpenFifoHistorySheet`, `di3RefreshDependentCatalogViews_`

**`20_DI3_FifoHistoryWorkspace.gs`**
- `di3SetupFifoHistorySheet`, `di3RefreshFifoHistoryProductOptions`, `di3RefreshFifoHistorySheet`

**`21_DI3_ReleaseDiagnostics.gs`**
- `di3RunInstallationDiagnostics`, `di3LogSheetGridReport` plus local diagnostic helpers.

**`22_DI3_MenuAndFilterUtils.gs`**
- `di3GetFormulaArgumentSeparator_`, `di3BuildPositiveIntegerValidation_`, `di3BuildOptionalPositiveIntegerValidation_`, `di3BuildOptionalNonnegativeNumberValidation_`, `di3ApplyLightBandingWithDarkText_`, `di3SetFilterRangePreservingCriteria_`, `di3BuildMenus_`, `di3OpenSupplyRegister`, `di3OpenOrderRegister`, `di3OpenHistoricalSaleForm` plus local menu helpers.

### Period guard, FIFO, events, operations, settings, finance

**`23_DI3_PeriodGuard.gs`**
- `di3GetPeriodKey_`, `di3GetPeriodBounds_`, `di3GetLockedPeriods_`, `di3GetLatestPeriodEvents_`, `di3GetLatestPeriodEvent_`, `di3GetLatestLockedPeriod_`, `di3AssertPeriodOpen_`, `di3AssertNoPendingOperationsBeforePeriodClose_`, `di3CloseAccountingPeriod`, `di3ReopenAccountingPeriod`, `di3GetPeriodGuardStatus`, `di3ShowPeriodGuardStatus`, `di3PromptCloseAccountingPeriod`, `di3PromptReopenAccountingPeriod`

**`24_DI3_IncrementalFifo.gs`**
- `di3ReadTaggedRowsByColumnValue_`, `di3ReadTaggedRowsByColumnValues_`, `di3ReadLedgerSequenceIndex_`, `di3AllocateLedgerSequenceBlock_`, `di3AssignLedgerSequencesToLines_`, `di3RequireLedgerSequence_`, `di3ReadFifoLedgerTail_`, `di3FifoEventCompare_`, `di3GetFifoEventsForProduct_`, `di3BuildProductFifoReplayPlan_`, `di3BuildFifoAllocationRows_`, `di3UpdateLotRemainingRows_`, `di3DeleteStockAllocationRows_`, `di3SetAllLotRemainingFromReplay_`, `di3SelectReusableFifoRun_`, `di3GetPendingFifoRunForOperation_`, `di3AssertNoConflictingPendingFifoRuns_`, `di3BuildFifoFingerprint_`, `di3BuildFifoReplayInputFingerprint_`, `di3BuildFifoAllocationSnapshotFingerprint_`, `di3BuildFifoLotCacheSnapshot_`, `di3AppendFifoArchiveRowsIdempotently_`, `di3FifoReplayIntegrityError_`, `di3GetLatestFifoReplayEvent_`, `di3AppendFifoReplayEvent_`, `di3ResolveQuarantinedFifoReplay`, `di3PromptResolveQuarantinedFifoReplay`, `di3ReadFifoReplayArchiveSnapshots_`, `di3RestoreFifoReplaySourceSnapshot_`, `di3PrepareFifoReplay_`, `di3GetPendingFifoReplayEventsForRun_`, `di3RecoverPendingFifoReplaysForRun_`, `di3AssertNoPendingFifoRuns_`, `di3CommitFifoReplayEventsForRun_`, `di3CreateFifoRun_`, `di3GetFifoProductState_`, `di3CompareEventToState_`, `di3BuildFifoTailPlanForProduct_`, `di3RestoreLotRemainingSnapshot_`, `di3ReplaceFifoProjectionSafely_`, `di3ApplyIncrementalFifoForProduct_`, `di3PreflightFifoForProducts_`, `di3PreflightFifoForProductsScoped_`, `di3PreflightFifoForProductScoped_`, `di3SetFifoLedgerSequenceCursor_`, `di3BuildFifoProductStateRows_`, `di3BuildIncrementalFifoProductStateRow_`, `di3UpsertFifoProductStateRows_`, `di3RebuildFifoAllocations_`, `di3EnsureIncrementalFifoReady_`, `di3RunFullFifoRebuild`, `di3BuildFifoReplayArchiveDiagnostics_`, `di3GetFifoReplayArchiveDiagnostics_`, `di3GetFifoIntegrityDiagnostics_`, `di3RunFifoIntegrityCheck` plus local sort/flush helpers.

**`26_DI3_EventDispatcher.gs`**
- `di3UnifiedOnEdit`, `di3InstallUnifiedEditTrigger_`

**`27_DI3_OperationExecutor.gs`**
- `di3GetOperationHandlerRegistry_`, `di3BuildOperationPayloadHash_`, `di3SerializeOperationPayloadForStorage_`, `di3BuildOperationRecord_`, `di3QuarantineOperation_`, `di3ReadVerifiedOperationPayload_`, `di3GetOperationInitiatorActor_`, `di3RegisterPreparedOperation_`, `di3GetMovementFifoCostWithinOperation_`, `di3GetMovementFinancialResultWithinOperation_`, `di3GetOperationAttemptRows_`, `di3GetOperationRecoveryPolicy_`, `di3GetOperationAttemptExecutionRows_`, `di3GetOperationRetryDelayMs_`, `di3GetOperationRetryState_`, `di3StartOperationAttempt_`, `di3FinishOperationAttempt_`, `di3GetOperationAttemptStats_`, `di3ResolveStaleOperationAttempts_`, `di3GetOperationErrorClass_`, `di3ResolveOperationFailureStatus_`, `di3FormatOperationError_`, `di3ExecutePreparedOperation_`, `di3MarkOperationErrorDisposition_`, `di3RecoverPreparedOperations_`, `di3RequeueQuarantinedOperation`, `di3PromptRequeueQuarantinedOperation`, `di3FindUnregisteredPendingOperations_`, `di3GetOperationRecoveryReport_`, `di3ShowOperationRecoveryReport`

**`28_DI3_InstallationPreflight.gs`**
- `di3FindUnexpectedPopulatedTabs_`, `di3PreflightUnknownPopulatedTabs_`, `di3PreflightCellText_`, `di3PreflightHeaderRow_`, `di3PreflightHasBodyValues_`, `di3PreflightCoreSchemas_`, `di3PreflightWorkspaceSheets_`, `di3DryRunInstallation`, `di3RunInstallationDryRun` plus local assertion helpers.

**`29_DI3_SettingsRepository.gs`**
- `di3SettingsActor_`, `di3GetSettingsRows_`, `di3GetSettingValue_`, `di3ReadLegacyTargetGrossMargin_`, `di3BuildDefaultSettingsRows_`, `di3EnsureSettingsRepository_`, `di3NormalizeDocumentMonthCodes_`, `di3HasNumberedDocuments_`, `di3NormalizeSettingValue_`, `di3SetSettingValueUnlocked_`, `di3SetSettingValue_`, `di3SetTargetGrossMargin_`, `di3GetBaseCurrency_`, `di3GetDocumentMonthCodes_`, `di3SetDocumentMonthCodes_`, `di3PreflightSettingsRepository_`, `di3ValidateSettingsRepository_`, `di3RefreshSettingsWorkspace`, `di3SetupSettingsWorkspace`, `di3SettingsOnEdit`, `di3OpenSettingsWorkspace`

**`30_DI3_MoneyCore.gs`**
- `di3MoneyToMinorUnits_`, `di3MoneyFromMinorUnits_`, `di3MoneyRound_`, `di3MoneyMulDivRoundHalfUpSafe_`, `di3MoneyRoundRatioToInteger_`, `di3MoneyAllocateLotCostMinor_`, `di3MoneyGetLotTotalCostMinor_`, `di3EnsureMoneyMinorUnitsState_`, `di3AssertMoneyMinorUnitsReady_`, `di3UpgradeStockLotsMoneySchema_`, `di3UpgradeStockAllocationsMoneySchema_`, `di3RunMoneyMinorUnitsMigration`, `di3MoneyGetAllocationCostMinor_`, `di3MoneyGetLotRemainingCostMinor_`

**`31_DI3_FinanceDashboard.gs`**
- `di3FinanceAllocateMinorByWeights_`, `di3FinanceNormalizeDate_`, `di3FinanceIsInRange_`, `di3FinanceGetMonthKey_`, `di3FinanceColumnIndex_`, `di3FinanceColumnMap_`, `di3FinanceCreateBucket_`, `di3FinanceResolveLatestOrderCosts_`, `di3FinanceResolveItemCost_`, `di3GetFinanceDashboardData`, `di3SetupFinanceDashboard`, `di3RefreshFinanceDashboardProductOptions`, `di3RefreshFinanceDashboard`, `di3OpenFinanceDashboard` plus local bucket helper.

### Backup, schema migration, historical supply, full edit, tests, updater

**`32_DI3_BackupRestore.gs`**
- `di3GetBackupConfig_`, `di3GetBackupFolder_`, `di3BackupHashText_`, `di3BackupNormalizeCell_`, `di3GetLegacySheetBackupContentHash_`, `di3GetFullSheetBackupContentHash_`, `di3GetSampledSheetBackupContentHashV2_`, `di3GetSheetBackupHashPlan_`, `di3GetSheetBackupHashInfo_`, `di3GetSheetBackupContentHash_`, `di3GetSpreadsheetBackupSnapshot_`, `di3VerifySpreadsheetBackupSnapshot_`, `di3GetBackupWorkbookMetadata_`, `di3SerializeBackupManifest_`, `di3ParseBackupManifestFromDescription_`, `di3WorkbookHasExistingContent_`, `di3CreateSpreadsheetBackupInternal_`, `di3CreateSpreadsheetBackup`, `di3CreateSpreadsheetBackupFromMenu`, `di3ListSpreadsheetBackups_`, `di3ShowSpreadsheetBackups`, `di3OpenSpreadsheetBackupFolder`, `di3GetVerifiedBackupFile_`, `di3GetCurrentSpreadsheetParentFolder_`, `di3RestoreSpreadsheetBackup`, `di3RestoreBackupFolderBindingFromCurrentFile_`, `di3RepairInstallableTriggersAfterRestore`, `di3GetSpreadsheetBackupsForRestoreDialog`, `di3RestoreSpreadsheetBackupFromDialog`, `di3PromptRestoreSpreadsheetBackup`, `di3BuildRestoreDialogHtml_` plus local dialog callbacks/helpers.

**`33_DI3_SchemaVersioning.gs`**
- `di3ApplyOrderBusinessDateMigration_`, `di3GetSchemaVersion_`, `di3GetSchemaMigrationRows_`, `di3GetCleanBaselineState_`, `di3GetCleanBaselineVersioningReport_`, `di3GetSchemaVersioningReport_`, `di3SetSchemaMigrationStatus_`, `di3CreateSchemaMigrationRecord_`, `di3EnsureSchemaVersioning_`

**`34_DI3_HistoricalSupply.gs`**
- `di3StartHistoricalSupplyEntry`, `di3ValidateHistoricalSupplyDates_`, `di3GetHistoricalSupplyFormSnapshot_`, `di3SetSupplyHistoricalPreReceiptState_`, `di3BuildHistoricalSupplyCommitPreflight_`, `di3BuildHistoricalSupplySnapshotFingerprint_`, `di3FinalizeHistoricalSupplyReceipt_`, `di3CommitHistoricalSupplyEntryLocked_`, `di3CommitHistoricalSupplyEntry`, `di3DiagnoseHistoricalSupplyMode` plus local date helper.

**`35_DI3_HistoricalSupplyTests.gs`**
- `di3RunHistoricalSupplyUnitTests` plus local test helpers.

**`36_DI3_SupplyFullEdit.gs`**
- `di3SupplyFullEditNormalizeValue_`, `di3SupplyFullEditHash_`, `di3BuildSupplyFullEditSnapshot_`, `di3AuditSupplyForFullEdit`, `di3GetSupplyFullEditContext_`, `di3EnableFullSupplyEditMode`, `di3EndFullSupplyEditMode`, `di3CancelFullSupplyEditMode`, `di3ParseSupplyFullEditInput_`, `di3ValidateSupplyFullEditDates_`, `di3BuildSupplyFullEditPlan_`, `di3PreviewFullSupplyEdit`, `di3RecalculateSupplyNumberInFullEdit`, `di3SupplyFullEditDateFingerprint_`, `di3BuildSupplyFullEditRequestFingerprint_`, `di3BuildSupplyFullEditOperationPayload_`, `di3SaveFullSupplyEdit`, `di3HydrateSupplyFullEditRow_`, `di3BuildSupplyFullEditStatusHistoryTransitions_`, `di3ApplySupplyDocumentEditOperation_`, `di3DiagnoseFullSupplyEditMode` plus local date helpers.

**`37_DI3_SupplyFullEditTests.gs`**
- `di3RunSupplyFullEditUnitTests` plus local test helpers.

**`38_DI3_WarehouseDashboardTests.gs`**
- `di3RunWarehouseDashboardUnitTests` plus local test helpers.

**`39_DI3_SupplyWorkspaceUxTests.gs`**
- `di3RunSupplyWorkspaceUxUnitTests` plus local test helpers.

**`40_DI3_CatalogOrderUxTests.gs`**
- `di3RunCatalogOrderUxUnitTests` plus local test helpers.

**`41_DI3_SystemSafetyUxTests.gs`**
- `di3RunSystemSafetyUxUnitTests` plus local test helpers.

**`42_DI3_FinanceSchemaTests.gs`**
- `di3RunFinanceSchemaUnitTests` plus local test helpers.

**`43_DI3_GitHubDeploymentManager.gs`**
- `di3CompareUpdaterVersions_`, `di3BuildGitHubInstallCompatibilityReport_`, `di3GetGitHubInstallCompatibilityReport_`, `di3GetGitHubDeploymentConfig_`, `di3Sha256Hex_`, `di3GetGitHubHeaders_`, `di3FetchGitHubResponse_`, `di3FetchGitHubRawBatch_`, `di3FetchGitHubJson_`, `di3ValidateGitHubReleaseManifest_`, `di3IsSafeGitHubAssetRedirect_`, `di3FetchGitHubAsset_`, `di3ValidateGitHubBranchName_`, `di3GetSelectedGitHubBranchSelection_`, `di3GetSelectedGitHubBranch_`, `di3GetGitHubBranchHeadCommit_`, `di3AssertGitHubBranchHeadUnchanged_`, `di3GetGitHubSourceLabel_`, `di3GitBlobSha1Hex_`, `di3BuildGitHubBranchManifestFromSources_`, `di3ValidateGitHubBranchTreeEntries_`, `di3GetGitHubBranchMetadata_`, `di3GetGitHubBranchManifest_`, `di3GetGitHubBranchNames_`, `di3SelectGitHubSourceBranch`, `di3ClearGitHubSourceBranchSelection`, `di3GetLatestGitHubReleaseManifest_`, `di3GetAppsScriptProjectContent_`, `di3NormalizeAppsScriptApiFileName_`, `di3BuildGitHubSourceDiff_`, `di3BuildGitHubBranchTreeDiff_`, `di3CheckGitHubRelease`, `di3BuildAppsScriptSourceBackupEnvelope_`, `di3VerifyAppsScriptSourceBackupEnvelope_`, `di3CreateAppsScriptSourceBackup`, `di3MarkSourceBackupInstallSucceeded_`, `di3PruneSuccessfulInstallSourceBackups_`, `di3GetSourceBackupInventory_`, `di3ShowSourceBackupManagement`, `di3CreateAppsScriptSourceBackupFromMenu` plus local parsing/asset helpers.

**`44_DI3_GitHubInstallPreview.gs`**
- `di3FetchPinnedGitHubSource_`, `di3BuildGitHubInstallPreview_`, `di3PrepareGitHubInstallPreview`, `di3PrepareGitHubInstallPreviewFromMenu`

**`45_DI3_GitHubConfirmedInstaller.gs`**
- `di3AppsScriptFilesFingerprint_`, `di3VerifyInstallBackupMatches_`, `di3ReadAndVerifyInstallBackup_`, `di3AssertAppsScriptContentMatches_`, `di3UpdateAppsScriptProjectContent_`, `di3InstallLatestGitHubReleaseWithConfirmation`, `di3MarkInstallStage_`, `di3InstallLatestGitHubReleaseFromMenu`

**`46_DI3_GitHubCodeRollback.gs`**
- `di3BuildRollbackTargetFiles_`, `di3ReadVerifiedRollbackBackup_`, `di3AssertRollbackBackupUnchanged_`, `di3RollbackMarkTiming_`, `di3RollbackAppsScriptCodeWithConfirmation`, `di3RollbackAppsScriptCodeFromMenu`

**`47_DI3_GitHubInstallLifecycleProbe.gs`**
- `di3RunGitHubInstallLifecycleProbe`

## 4. Direct platform-service footprint (lexical scan)

The source scan found these service families. This is a per-file footprint indicator, not a fully attributed call graph.

| Service family | Files where references were observed | Architectural implication |
|---|---|---|
| SpreadsheetApp / Sheets API | Schema registry, setup, catalog, supply, orders, stock views, finance, backup, updater and tests | Spreadsheet access is spread across domain and UI files; introduce repositories/adapters and audit direct calls |
| PropertiesService | Schema registry, supply, order domain, operation/recovery, settings, backup, updater | Separate configuration/document/script properties from domain rules |
| LockService | Schema registry, operation executor, confirmed installer, rollback, safety tests | Centralize locking policy and document lock scope/order |
| DriveApp | Backup/restore, updater source backup, confirmed installer, rollback | Separate Drive storage adapter from backup/install use cases |
| UrlFetchApp | GitHub deployment manager, install preview, confirmed installer | Isolate GitHub HTTP transport and retry/error handling |
| ScriptApp | Startup, triggers, backup restore, warehouse/catalog/supply, updater | Inventory trigger and entrypoint registration before extracting platform adapters |
| HtmlService | Backup/restore dialogs | Move dialog rendering to presentation |
| Utilities / Session | Config, identity, stock, supply, orders, operations, FIFO, backup, updater | Review pure helper vs platform dependency; isolate deterministic date/hash functions where possible |
| Charts | Warehouse views | Presentation-only adapter |
| Gmail/Mail/Form/Content services | No lexical matches in this scan | Not evidence that none exist through indirect APIs or aliases |

## 5. Confirmed test and build coupling

The current Node test runners use `node:vm` and load explicit source file lists from `src/apps_script/`. They are not yet directory-discovery test harnesses. Examples inspected:
- `tools/run_fifo_replay_tests.js`
- `tools/run_order_domain_tests.js`
- `tools/run_system_safety_ux_tests.js`
- `tools/run_github_deployment_manager_tests.js`
- `tools/run_catalog_order_ux_tests.js`
- `tools/run_historical_supply_tests.js`
- `tools/run_supply_workspace_ux_tests.js`
- `tools/run_warehouse_dashboard_tests.js`
- `tools/run_finance_schema_tests.js`

The syntax checker currently walks `src/apps_script`, `runtime/probes`, and `staging` for `.gs` files. Quality Gates path filters are coupled to `src/apps_script/**`. Package and release workflows also use the existing source layout. These must change together with the builder; otherwise source checks and packaged code can diverge.

## 6. First-pass dependency graph (responsibility-level)

The following edges are supported by file responsibilities, explicit test runner source lists, shared function naming, and observed service usage. They are not yet an exhaustive per-function call graph.

```text
AppConfig / MoneyCore / ProductIdentity
              |
              v
SchemaRegistry / SettingsRepository / SchemaVersioning
              |
              v
ProductsRepository / PackVariants
              |
              v
ProductCatalog / SupplyDomain / SupplyReceiving
              |
              v
StockCore <----> IncrementalFifo
   |                 |
   |                 v
   +----------> OperationExecutor <---- EventDispatcher
                      |
                      v
              OrderDomain / OrderWorkflow
                      |
                      v
                OrderWorkspace

WarehouseManager / WarehouseViews / FifoHistoryWorkspace
        consume stock, FIFO and catalog read models

FinanceDashboard
        consumes order, cost, stock and money projections

HistoricalSupply / SupplyFullEdit
        orchestrate supply lifecycle and operation execution

BackupRestore / InstallationPreflight / GitHubDeploymentManager
        platform and infrastructure workflows

GitHubInstallPreview -> GitHubConfirmedInstaller -> GitHubCodeRollback
        deployment safety lifecycle
```

Potential high-coupling seams requiring exact call-edge validation:
- SchemaRegistry ↔ domain files through generic table access and schema helpers.
- StockCore ↔ IncrementalFifo ↔ OperationExecutor.
- SupplyReceiving / HistoricalSupply / SupplyFullEdit ↔ OperationExecutor and FIFO.
- OrderDomain / OrderWorkflow ↔ StockCore / IncrementalFifo / OperationExecutor.
- WarehouseViews / FinanceDashboard ↔ multiple domain and repository read paths.
- GitHubDeploymentManager ↔ Preview / Installer / Rollback.
- MenuAndFilterUtils ↔ workspace and dialog entrypoints.

## 7. Entrypoint and trigger candidates

The following declarations are obvious public entrypoints or trigger handlers and need explicit preservation:
- `setupDotsInventoryV3`
- `onOpen` / menu construction path (inspect exact handler wiring in menu source)
- `di3UnifiedOnEdit`, `di3InstallUnifiedEditTrigger_`
- `di3WarehouseManagerOnEdit`, `di3WarehouseManagerOnOpen`
- `di3ProductCatalogOnEdit`, `di3InstallProductCatalogTrigger_`
- `di3SupplyFormOnEdit`, `di3SupplyOnOpen`, `di3InstallSupplyFormTrigger_`
- `di3WarehouseViewsOnEdit`, `di3InstallWarehouseViewsTrigger_`
- `di3SettingsOnEdit`
- Menu/dialog functions across BackupRestore, WarehouseManager, OrderWorkspace, PeriodGuard, GitHub deployment, and recovery modules.

This list is intentionally a candidate register. Confirm installed triggers and all string-based menu callback names against the actual target project before changing file names or function names.

## 8. Architecture findings and refactor implications

### 8.1 Highest priority extraction candidates

1. **Schema/table access:** split schema definitions, generic table repository, app metadata, locking, and date helpers.
2. **FIFO:** separate pure event ordering/replay/allocation from sheet persistence, snapshots, archive, recovery, and UI diagnostics.
3. **Operation executor:** separate payload contract/hash, journal, attempt/retry policy, executor, recovery, quarantine, and report presentation.
4. **StockCore:** split stock commands, product labels, valuation/read models, pending-operation guards, and manual movement orchestration.
5. **SupplyDomain:** separate pure supply status/financial/date/identity rules from form/workspace, sheet projection, numbering, and repository operations.
6. **OrderDomain/Workflow:** split order creation, dispatch, return, historical sale, status lifecycle, and financial calculation.
7. **Backup/restore:** separate backup manifest/hash engine, Drive adapter, restore orchestration, trigger repair, and dialog UI.
8. **GitHub deployment:** split HTTP transport, release/branch discovery, manifest validation, source backup, preview, installation, and rollback.
9. **Presentation:** move menu/workspace/dialog/dashboard rendering away from use cases and domain logic.

### 8.2 AST-verified coupling signals

The first AST pass confirms that the schema registry is the broadest shared dependency surface. The strongest observed cross-file direct-call edges (production files only; test files are excluded from this list) include:

| Caller | Callee | Direct call sites |
|---|---|---:|
| `24_DI3_IncrementalFifo.gs` | `00_DI3_SchemaRegistry.gs` | 75 |
| `17_DI3_OrderWorkspace.gs` | `00_DI3_SchemaRegistry.gs` | 57 |
| `36_DI3_SupplyFullEdit.gs` | `11_DI3_SupplyDomain.gs` | 51 |
| `12_DI3_SupplyReceiving.gs` | `00_DI3_SchemaRegistry.gs` | 46 |
| `10_DI3_ProductCatalog.gs` | `00_DI3_SchemaRegistry.gs` | 42 |
| `11_DI3_SupplyDomain.gs` | `00_DI3_SchemaRegistry.gs` | 39 |
| `12_DI3_SupplyReceiving.gs` | `11_DI3_SupplyDomain.gs` | 38 |
| `07_DI3_StockCore.gs` | `00_DI3_SchemaRegistry.gs` | 37 |
| `19_DI3_WarehouseViews.gs` | `00_DI3_SchemaRegistry.gs` | 37 |
| `16_DI3_OrderWorkflow.gs` | `00_DI3_SchemaRegistry.gs` | 35 |
| `34_DI3_HistoricalSupply.gs` | `11_DI3_SupplyDomain.gs` | 34 |
| `07_DI3_StockCore.gs` | `30_DI3_MoneyCore.gs` | 29 |
| `29_DI3_SettingsRepository.gs` | `00_DI3_SchemaRegistry.gs` | 27 |

The all-source graph also contains expected test dependencies, including `09_DI3_StockCoreTests.gs -> 24_DI3_IncrementalFifo.gs` (54 call sites) and `14_DI3_SupplyReceivingTests.gs -> 12_DI3_SupplyReceiving.gs` (24 call sites). These are not production runtime dependencies.

**Interpretation:** SchemaRegistry is not merely conceptually central; the direct-call graph confirms it is the most reused cross-file module. The next extraction boundary should therefore start by separating its pure schema contracts from spreadsheet access, metadata, locking, and date/time adapters. The 51 direct calls from SupplyFullEdit into SupplyDomain and 38 from SupplyReceiving into SupplyDomain also confirm that the supply rule layer is a high-value shared boundary.

### 8.3 Global naming and collisions

Most application functions use a `di3` prefix and private-style trailing underscore, but many public UI handlers are also global. A global symbol registry is needed before changing names or introducing namespaces.

The AST pass confirms that there are no duplicate top-level global names in the inspected source snapshot. It does not yet inventory global assignments/reassignments or dynamic references; complete that analysis before introducing namespaces or renaming public handlers.

### 8.4 File size as a decomposition signal

Large source files should be reviewed first, but size alone must not determine module boundaries. FIFO and deployment manager may remain substantial even after separation because their domains are intrinsically complex. The target is cohesion and explicit dependencies, not minimum line count.

## 9. Remaining A0 work (not yet complete)

- [x] Build an AST-based top-level symbol index for all 48 files.
- [x] Resolve direct identifier-call edges across files.
- [x] Detect duplicate top-level global names (none found in this pass).
- [x] Resolve the supported menu/trigger string-handler forms (83 references; none unresolved).
- [x] Run the complete current quality-gate suite; baseline CI run: [`46482330856`](https://github.com/brusvv/dots_inventory-/actions/runs/46482330856).
- [ ] Inventory top-level mutable globals and all writes/reassignments.
- [ ] Resolve member calls, computed property access, dynamic dispatch, dialogs, and operation-handler registries.
- [ ] Map all SpreadsheetApp range reads/writes by table/sheet and operation.
- [ ] Enumerate actual installed trigger registrations in the target Apps Script project.
- [ ] Separate test-runner dependencies from production runtime dependencies and compare each runner's explicit source list with the graph.
- [ ] Identify dependency cycles and forbidden layer calls mechanically.
- [ ] Compare this `dev` inventory with the selected feature branch before A9; do not assume the compare-preview file/function list is already present on dev.

## 10. A0.2–A0.3 continuation

The follow-up analysis of mutable global state, dynamic dispatch, operation-handler registries, inline HtmlService RPCs, and all test-runner source-loading behavior is recorded in [A0.2](./A0_2_GLOBAL_STATE_AND_TEST_RUNNER_AUDIT.md). The static table, range, and Apps Script service inventory is recorded in [A0.3](./A0_3_SPREADSHEET_ACCESS_AND_STORAGE_AUDIT.md); limited sheet/range alias tracing is recorded in [A0.4](./A0_4_SHEET_RANGE_ALIAS_AUDIT.md), and dynamic-dispatch classification is recorded in [A0.5](./A0_5_DYNAMIC_DISPATCH_CLASSIFICATION.md), and production/test dependency separation plus SCC analysis is recorded in [A0.6](./A0_6_PRODUCTION_DEPENDENCY_CYCLES.md). The original function inventory is retained as the direct-call baseline.

## 11. Supply Correction research boundary

The existing `SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md` is intentionally not modified by this audit. Any future clarification or updated comparison must be recorded in a separate research document and cross-linked from the research index only after review.

## 12. Safety boundary

This audit was read-only. It did not:
- edit production Apps Script source;
- run setup or schema migrations;
- run FIFO rebuild or mutate stock;
- change a spreadsheet or Apps Script deployment;
- merge, delete, or rename branches;
- modify the existing Supply Correction port/retirement plan.
