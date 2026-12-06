const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const context = vm.createContext({
  console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error,
  isNaN, parseInt, parseFloat
});
const files = [
  // Shared pure FIFO replay primitives must load before StockCore and IncrementalFifo.
  "src/apps_script/core/dates/00_DI3_DateCore.gs",
  "src/apps_script/infrastructure/schema/DI3_TableSchemaDefinitions.gs",
  "src/apps_script/00_DI3_RuntimeServices.gs",
  "src/apps_script/00_DI3_SchemaRegistry.gs",
  "src/apps_script/00_DI3_OperationState.gs",
  "src/apps_script/core/identity/01_DI3_ProductIdentity.gs",
  "src/apps_script/core/identity/DI3_ProductDisplayCode.gs",
  "src/apps_script/infrastructure/repositories/products/02_DI3_ProductsRepository.gs",
  "src/apps_script/infrastructure/repositories/products/DI3_ProductPublicCodesRepository.gs",
  "src/apps_script/application/catalog/maintenance/DI3_ProductPublicCodeAllocator.gs",
  "src/apps_script/core/money/30_DI3_MoneyMathCore.gs",
  "src/apps_script/30_DI3_MoneyCore.gs",
  "src/apps_script/30_DI3_MoneyMigration.gs",
  "src/apps_script/domain/valuation/DI3_ProductFifoValuation.gs",
  "src/apps_script/domain/fifo/replay/06_DI3_FifoReplayCore.gs",
  "src/apps_script/domain/stock/DI3_ManualMovementPolicy.gs",
  "src/apps_script/07_DI3_StockCore.gs",
  "src/apps_script/application/fifo/projections/DI3_FifoReplayHooks.gs",
  "src/apps_script/24_DI3_IncrementalFifo.gs",
  "tests/apps_script/09_DI3_StockCoreTests.gs"
];
for (const file of files) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  vm.runInContext(source, context, { filename: file, timeout: 5000 });
}
// This focused runner omits the full Supply Correction integration module.
// Provide only its public alias facade, dynamically delegating to the private
// helper so tests can keep their existing private-function monkey-patch seam.
context.di3ApplySupplyCorrectionFifoOrderAliases = function (ledgerRows, lotRows, effectiveMap, sourceLotRows) {
  const implementation = context.di3ApplySupplyCorrectionFifoOrderAliases_;
  if (typeof implementation !== "function") throw new Error("Supply Correction FIFO order-alias implementation is unavailable.");
  return implementation(ledgerRows, lotRows, effectiveMap, sourceLotRows);
};
context.di3BuildSupplyCorrectionEffectiveFifoSnapshot = function (ledgerRows, detailRows, lotRows, effectiveMap) {
  const implementation = context.di3BuildSupplyCorrectionEffectiveFifoSnapshot_;
  if (typeof implementation !== "function") throw new Error("Supply Correction effective FIFO snapshot implementation is unavailable.");
  return implementation(ledgerRows, detailRows, lotRows, effectiveMap);
};
Object.defineProperty(context, "di3BuildSupplyCorrectionTargetLotRemainingMap", {
  configurable: true,
  enumerable: true,
  get() {
    // Preserve the focused runner's optional-module contract: the public facade
    // exists only while a private implementation/test stub is actually loaded.
    if (typeof context.di3BuildSupplyCorrectionTargetLotRemainingMap_ !== "function") return undefined;
    return function (candidateRemainingLots, allLotRows, supersededMovementIds) {
      return context.di3BuildSupplyCorrectionTargetLotRemainingMap_(candidateRemainingLots, allLotRows, supersededMovementIds);
    };
  }
});
const result = vm.runInContext("di3RunStockCoreUnitTests()", context, { timeout: 10000 });
console.log(JSON.stringify(result, null, 2));
if (result.failed) process.exit(1);
