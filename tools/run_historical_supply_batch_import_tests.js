#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const stagingDir = path.join(root, "staging/historical-supply-batch-import");
const files = [
  "DI3_HistoricalSupplyBatchImport.gs",
  "DI3_HistoricalSupplyBatchImportTests.gs"
];
for (const name of files) {
  const file = path.join(stagingDir, name);
  vm.runInThisContext(fs.readFileSync(file, "utf8"), { filename: path.relative(root, file) });
}

if (typeof di3RunHistoricalSupplyBatchImportTests !== "function") {
  throw new Error("Historical supply batch import test entry point was not loaded.");
}
const result = di3RunHistoricalSupplyBatchImportTests();
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
if (!result || Number(result.failed || 0) !== 0) process.exitCode = 1;
