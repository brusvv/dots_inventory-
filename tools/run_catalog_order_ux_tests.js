const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.resolve(__dirname, "..");
const context = vm.createContext({ console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isNaN, parseInt, parseFloat });
const files = [
  "src/apps_script/core/dates/00_DI3_DateCore.gs",
  "src/apps_script/infrastructure/time/DI3_ConfiguredDateTimeAdapter.gs",
  "src/apps_script/00_DI3_OperationState.gs",
  "src/apps_script/infrastructure/triggers/DI3_TriggerLifecycle.gs",
  "src/apps_script/10_DI3_ProductCatalog.gs",
  "src/apps_script/10_DI3_ProductCatalogEntrypoints.gs",
  "src/apps_script/19_DI3_WarehouseViews.gs",
  "src/apps_script/00_DI3_RuntimeServices.gs",
  "src/apps_script/15_DI3_OrderDomain.gs",
  "src/apps_script/application/orders/projections/DI3_OrderWorkspaceHooks.gs",
  "src/apps_script/application/orders/register/DI3_OrderRegisterDateTimeInput.gs",
  "src/apps_script/presentation/orders/DI3_OrderTransitionConfirmationView.gs",
  "src/apps_script/presentation/orders/DI3_OrderFormState.gs",
  "src/apps_script/17_DI3_OrderWorkspace.gs",
  "src/apps_script/22_DI3_MenuAndFilterUtils.gs",
  "tests/apps_script/40_DI3_CatalogOrderUxTests.gs"
];
for (const file of files) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(source, context, { filename: file, timeout: 5000 });
}
const result = vm.runInContext("di3RunCatalogOrderUxUnitTests()", context, { timeout: 5000 });
console.log(JSON.stringify(result, null, 2));
if (result.failed) process.exit(1);
