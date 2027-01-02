const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const context = vm.createContext({
  console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error,
  isNaN, parseInt, parseFloat
});
const files = [
  "src/apps_script/core/dates/00_DI3_DateCore.gs",
  "src/apps_script/infrastructure/schema/DI3_TableSchemaDefinitions.gs",
  "src/apps_script/00_DI3_RuntimeServices.gs",
  "src/apps_script/00_DI3_SchemaRegistry.gs",
  "src/apps_script/00_DI3_OperationState.gs",
  "src/apps_script/infrastructure/repositories/products/02_DI3_ProductsRepository.gs",
  "src/apps_script/core/money/30_DI3_MoneyMathCore.gs",
  "src/apps_script/30_DI3_MoneyCore.gs",
  "src/apps_script/30_DI3_MoneyMigration.gs",
  "src/apps_script/domain/valuation/DI3_ProductFifoValuation.gs",
  "src/apps_script/domain/stock/DI3_ManualMovementPolicy.gs",
  "src/apps_script/07_DI3_StockCore.gs",
  "src/apps_script/application/fifo/projections/DI3_FifoReplayHooks.gs",
  "src/apps_script/24_DI3_IncrementalFifo.gs",
  "src/apps_script/15_DI3_OrderDomain.gs",
  "src/apps_script/application/orders/projections/DI3_OrderWorkspaceHooks.gs",
  "src/apps_script/16_DI3_OrderWorkflow.gs",
  "src/apps_script/presentation/orders/DI3_OrderTransitionConfirmationView.gs",
  "tests/apps_script/18_DI3_OrderTests.gs"
];
for (const file of files) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(source, context, { filename: file, timeout: 5000 });
}
const result = vm.runInContext("di3RunOrderDomainUnitTests()", context, { timeout: 5000 });
console.log(JSON.stringify(result, null, 2));
if (result.failed) process.exit(1);
