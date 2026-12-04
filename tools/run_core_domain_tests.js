#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const sourceDir = path.join(root, "src/apps_script");
const testDir = path.join(root, "tests/apps_script");
const files = [
  ...fs.readdirSync(sourceDir).filter((name) => name.endsWith(".gs")).map((name) => path.join(sourceDir, name)),
  ...fs.readdirSync(testDir).filter((name) => name.endsWith(".gs")).map((name) => path.join(testDir, name))
].sort((left, right) => path.basename(left).localeCompare(path.basename(right)));

// Load the same complete source snapshot used by the historical-supply runner.
// These entry points are pure unit tests; no SpreadsheetApp/Drive operation is invoked.
for (const file of files) {
  vm.runInThisContext(fs.readFileSync(file, "utf8"), {
    filename: path.relative(root, file)
  });
}

// These suites exercise domain logic, not Apps Script services. Supply the
// minimal deterministic service surface they need instead of mocking Sheets.
globalThis.Utilities = {
  DigestAlgorithm: { SHA_256: "SHA-256", SHA_1: "SHA-1" },
  Charset: { UTF_8: "UTF-8" },
  getUuid: () => crypto.randomUUID(),
  computeDigest: (algorithm, value) => Array.from(
    crypto.createHash(algorithm === "SHA-1" ? "sha1" : "sha256")
      .update(String(value), "utf8")
      .digest()
  ).map((byte) => byte > 127 ? byte - 256 : byte)
};

// Financial-plan tests assert RUB calculations; reading the workbook Settings
// sheet is outside this pure domain suite and is intentionally isolated.
globalThis.di3GetBaseCurrency_ = () => "RUB";

const suites = [
  ["Core foundation", "di3RunCoreFoundationUnitTests"],
  ["Catalog and supply domain", "di3RunCatalogAndSupplyUnitTests"],
  ["Supply receiving", "di3RunSupplyReceivingUnitTests"],
  ["Supply full edit", "di3RunSupplyFullEditUnitTests"]
];

const results = [];
for (const [label, entryPoint] of suites) {
  if (typeof globalThis[entryPoint] !== "function") {
    results.push({ suite: label, status: "FAIL", error: "Missing entry point: " + entryPoint });
    continue;
  }
  try {
    const result = globalThis[entryPoint]();
    const failed = Number(result && (result.failed ?? result.failures?.length) || 0);
    results.push({
      suite: label,
      status: failed === 0 ? "PASS" : "FAIL",
      passed: Number(result && result.passed || 0),
      failed,
      failures: result && (result.failures || result.errors) || []
    });
  } catch (error) {
    results.push({ suite: label, status: "FAIL", error: String(error && error.stack || error) });
  }
}

const summary = {
  status: results.every((item) => item.status === "PASS") ? "PASS" : "FAIL",
  loaded_modules: files.length,
  suites: results
};
process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
if (summary.status !== "PASS") process.exitCode = 1;
