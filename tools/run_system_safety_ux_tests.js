const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.resolve(__dirname, "..");
const context = vm.createContext({ console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isNaN, parseInt, parseFloat });
const files = [
  "src/apps_script/core/dates/00_DI3_DateCore.gs",
  "src/apps_script/infrastructure/time/DI3_ConfiguredDateTimeAdapter.gs",
  "src/apps_script/infrastructure/crypto/DI3_Sha256Service.gs",
  "src/apps_script/00_DI3_AppConfig.gs",
  "src/apps_script/infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs",
  "src/apps_script/infrastructure/schema/DI3_TableSchemaDefinitions.gs",
  "src/apps_script/00_DI3_RuntimeServices.gs",
  "src/apps_script/core/identity/01_DI3_ProductIdentity.gs",
  "src/apps_script/00_DI3_SchemaRegistry.gs",
  "src/apps_script/00_DI3_OperationState.gs",
  "src/apps_script/application/diagnostics/DI3_TimeZonePreflight.gs",
  "src/apps_script/presentation/diagnostics/DI3_TimeZoneDiagnosticView.gs",
  "src/apps_script/07_DI3_StockCore.gs",
  "src/apps_script/24_DI3_IncrementalFifo.gs",
  "src/apps_script/08_DI3_WarehouseManager.gs",
  "src/apps_script/infrastructure/triggers/DI3_TriggerLifecycle.gs",
  "src/apps_script/infrastructure/repositories/supplies/02_DI3_SupplyRepository.gs",
  "src/apps_script/09_DI3_SupplyDocumentProjectionContract.gs",
  "src/apps_script/11_DI3_SupplyDomain.gs",
  "src/apps_script/14_DI3_SupplyFormLifecycle.gs",
  "src/apps_script/12_DI3_SupplyReceiving.gs",
  "src/apps_script/15_DI3_OrderDomain.gs",
  "src/apps_script/application/fifo/projections/DI3_FifoReplayHooks.gs",
  "src/apps_script/application/orders/projections/DI3_OrderWorkspaceHooks.gs",
  "src/apps_script/16_DI3_OrderWorkflow.gs",
  "src/apps_script/application/orders/register/DI3_OrderRegisterDateTimeInput.gs",
  "src/apps_script/presentation/orders/DI3_OrderTransitionConfirmationView.gs",
  "src/apps_script/presentation/orders/DI3_OrderFormState.gs",
  "src/apps_script/17_DI3_OrderWorkspace.gs",
  "src/apps_script/22_DI3_MenuAndFilterUtils.gs",
  "src/apps_script/23_DI3_PeriodGuard.gs",
  "src/apps_script/27_DI3_OperationExecutor.gs",
  "src/apps_script/27_DI3_OperationRecoveryCoordinator.gs",
  "src/apps_script/28_DI3_InstallationPreflight.gs",
  "src/apps_script/04_DI3_Setup.gs",
  "src/apps_script/33_DI3_SchemaVersioning.gs",
  "src/apps_script/36_DI3_SupplyFullEdit.gs",
  "src/apps_script/presentation/supplies/DI3_SupplyFormEvents.gs",
  "src/apps_script/29_DI3_SettingsRepository.gs",
  "src/apps_script/19_DI3_WarehouseViews.gs",
  "src/apps_script/application/events/26_DI3_EventDispatcher.gs",
  "src/apps_script/core/money/30_DI3_MoneyMathCore.gs",
  "src/apps_script/30_DI3_MoneyCore.gs",
  "src/apps_script/30_DI3_MoneyMigration.gs",
  "src/apps_script/32_DI3_BackupRestore.gs",
  "runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs",
  "tests/apps_script/41_DI3_SystemSafetyUxTests.gs"
];
for (const file of files) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(source, context, { filename: file, timeout: 5000 });
}
const result = vm.runInContext("di3RunSystemSafetyUxUnitTests()", context, { timeout: 5000 });
console.log(JSON.stringify(result, null, 2));
if (result.failed) process.exit(1);
