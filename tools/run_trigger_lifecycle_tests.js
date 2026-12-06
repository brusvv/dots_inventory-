const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const context = vm.createContext({ console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isNaN, parseInt, parseFloat });
for (const file of [
  "src/apps_script/00_DI3_RuntimeServices.gs",
  "src/apps_script/infrastructure/triggers/DI3_TriggerLifecycle.gs",
  "tests/apps_script/42_DI3_TriggerLifecycleTests.gs"
]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file, timeout: 5000 });
}
const result = vm.runInContext("di3RunTriggerLifecycleUnitTests()", context, { timeout: 5000 });
console.log(JSON.stringify(result, null, 2));
if (result.failed) process.exit(1);
