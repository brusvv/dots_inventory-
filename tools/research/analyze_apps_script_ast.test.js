"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { analyzeSources } = require("./analyze_apps_script_ast");

test("resolves cross-file direct calls and callback strings", () => {
  const report = analyzeSources([
    { path: "a.gs", content: 'function alpha() { beta(); SpreadsheetApp.getActive(); } function onOpen() {}' },
    { path: "b.gs", content: 'function beta() {} function installMenu() { ui.addItem("Run", "alpha"); ScriptApp.newTrigger("beta"); }' }
  ]);
  assert.equal(report.format, "dots-inventory-apps-script-ast-audit/v3");
  assert.equal(report.totals.files, 2);
  assert.equal(report.totals.uniqueGlobalNames, 4);
  assert.ok(report.callEdges.some(edge => edge.to === "beta" && edge.crossFile));
  assert.ok(report.callbackReferences.some(ref => ref.type === "menu-handler" && ref.name === "alpha" && ref.resolved));
  assert.ok(report.callbackReferences.some(ref => ref.type === "trigger-handler" && ref.name === "beta" && ref.resolved));
  assert.equal(report.totals.parseErrors, 0);
});

test("resolves standard built-in global calls without reporting missing project functions", () => {
  const report = analyzeSources([
    {
      path: "builtins.gs",
      content: [
        "function useBuiltins() {",
        "  String(1); Number('1'); Boolean(0); Error('x');",
        "  isNaN(1); encodeURIComponent('x');",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(report.unresolvedDirectCalls, []);
});

test("does not treat a locally shadowed standard global as a built-in", () => {
  const report = analyzeSources([
    {
      path: "shadowed-builtin.gs",
      content: [
        "function shadowBuiltin() {",
        "  const String = 1;",
        "  String();",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(report.unresolvedDirectCalls.map(item => item.name), ["String"]);
});

test("resolves locally bound callbacks and function-valued locals but keeps unknown calls unresolved", () => {
  const report = analyzeSources([
    {
      path: "local-callables.gs",
      content: [
        "function invoke(callback, predicate) {",
        "  const build = () => {};",
        "  const makeId = function () {};",
        "  const ensureEvent = () => {};",
        "  callback(); predicate(); build(); makeId(); ensureEvent();",
        "  function nested(handler, operations, registry, operationType) {",
        "    const readHistory = operations.readHistory || function () {};",
        "    const verifyHistoryId = operations.verifyHistoryId || ensureEvent;",
        "    const dynamicHandler = registry[operationType];",
        "    handler(); readHistory(); verifyHistoryId(); dynamicHandler();",
        "  }",
        "  nested(callback, {}, {}, 'CREATE');",
        "  const notCallable = 1;",
        "  notCallable(); missingLocal();",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(
    report.unresolvedDirectCalls.map(item => item.name).sort(),
    ["missingLocal", "notCallable"]
  );
});

test("does not resolve a block-local callable outside its lexical block", () => {
  const report = analyzeSources([
    {
      path: "block-scope.gs",
      content: [
        "function invoke() {",
        "  if (true) {",
        "    const onlyInside = () => {};",
        "    onlyInside();",
        "  }",
        "  onlyInside();",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(report.unresolvedDirectCalls.map(item => item.name), ["onlyInside"]);
});

test("reports cross-module calls to underscore-private functions but excludes same-file and public calls", () => {
  const report = analyzeSources([
    { path: "storage.gs", content: "function readRows_() {} function publicRead() {} function localCaller() { readRows_(); }" },
    { path: "caller.gs", content: "function caller() { readRows_(); publicRead(); }" },
    { path: "other.gs", content: "function unrelated() {}" }
  ]);
  assert.equal(report.totals.crossModulePrivateCallEdges, 1);
  assert.equal(report.crossModulePrivateCalls.length, 1);
  assert.equal(report.crossModulePrivateCalls[0].fromFile, "caller.gs");
  assert.equal(report.crossModulePrivateCalls[0].toFile, "storage.gs");
  assert.equal(report.crossModulePrivateCalls[0].to, "readRows_");
  assert.equal(report.crossModulePrivateCallSummary.uniqueTargetFunctions, 1);
  assert.equal(report.crossModulePrivateCallSummary.uniqueCallerFiles, 1);
  assert.equal(report.crossModulePrivateCallSummary.uniqueFilePairs, 1);
  assert.deepEqual(report.crossModulePrivateCallSummary.topTargets, [{ name: "readRows_", calls: 1 }]);
  assert.deepEqual(report.crossModulePrivateCallSummary.topFilePairs, [{ pair: "caller.gs -> storage.gs", calls: 1 }]);
});

test("detects duplicate globals but excludes nested declarations from global symbol table", () => {
  const report = analyzeSources([
    { path: "a.gs", content: 'function shared() { function localOnly() { shared(); } localOnly(); }' },
    { path: "b.gs", content: 'function shared() {}' }
  ]);
  assert.equal(report.totals.duplicateGlobalNames, 1);
  assert.equal(report.duplicateGlobals[0].name, "shared");
  assert.equal(report.duplicateGlobals[0].declarations.length, 2);
  assert.ok(!report.duplicateGlobals.some(item => item.name === "localOnly"));
});

test("reports syntax errors instead of silently accepting malformed source", () => {
  const report = analyzeSources([{ path: "broken.gs", content: "function broken( {" }]);
  assert.equal(report.totals.parseErrors, 1);
});

test("tracks global binding writes, object member mutations and dynamic dispatch", () => {
  const report = analyzeSources([
    { path: "state.gs", content: 'var sharedState = {}; const stableConfig = {}; function updateState() { sharedState = {}; sharedState.count++; stableConfig.mode = "safe"; sharedState["run"](); sharedState.handler.apply(null, []); }' }
  ]);
  assert.ok(report.globalWrites.some(write => write.name === "sharedState" && write.writeKind === "global-binding-write"));
  assert.ok(report.globalWrites.some(write => write.name === "sharedState" && write.writeKind === "global-object-member-mutation"));
  assert.ok(report.globalWrites.some(write => write.name === "stableConfig" && write.writeKind === "global-object-member-mutation"));
  assert.ok(report.dynamicDispatch.some(item => item.kind === "computed-call"));
  assert.ok(report.dynamicDispatch.some(item => item.kind === "function-apply"));
  assert.equal(report.totals.globalBindingWrites, 1);
});

test("classifies known own-property, array-push and projection-hook dispatch patterns", () => {
  const report = analyzeSources([
    {
      path: "dispatch.gs",
      content: [
        "var DI3_FIFO_REPLAY_PROJECTION_HOOKS_ = {};",
        "var DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_ = {};",
        "function dispatch(values, key) {",
        "  Object.prototype.hasOwnProperty.call(values, key);",
        "  values.push.apply(values, []);",
        "  DI3_FIFO_REPLAY_PROJECTION_HOOKS_[key]();",
        "  DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_[key]();",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(
    report.dynamicDispatch.map(item => item.classification).sort(),
    ["array-push", "own-property-check", "projection-hook-registry", "projection-hook-registry"]
  );
});

test("does not resolve a locally shadowed project global as a global call", () => {
  const report = analyzeSources([
    {
      path: "shadowed-project-global.gs",
      content: [
        "function di3SharedTarget() {}",
        "function invokeNonCallableShadow() {",
        "  const di3SharedTarget = 1;",
        "  di3SharedTarget();",
        "}",
        "function invokeCallableShadow() {",
        "  const di3SharedTarget = () => {};",
        "  di3SharedTarget();",
        "}",
        "function invokeOutsideBlockShadow() {",
        "  if (true) { const di3SharedTarget = 1; }",
        "  di3SharedTarget();",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(report.unresolvedDirectCalls.map(item => item.name), ["di3SharedTarget"]);
});

test("classifies operation handler registry and dependency-injected callback invocations", () => {
  const report = analyzeSources([
    {
      path: "operation-and-callbacks.gs",
      content: [
        "var DI3_OPERATION_HANDLER_REGISTRY_ = {};",
        "function di3GetOperationHandlerRegistry_() { return DI3_OPERATION_HANDLER_REGISTRY_; }",
        "function di3ExecutePreparedOperationLocked_(operationType) {",
        "  var registry = di3GetOperationHandlerRegistry_();",
        "  var handler = registry[operationType];",
        "  handler();",
        "}",
        "function di3VerifySupplyStatusHistoryRecordId() {}",
        "function di3EnsureSupplyStatusHistory() {}",
        "function di3EnsureInitialSupplyDraftStatusHistory_(operations) {",
        "  var readHistory = operations.readHistory || function () { return []; };",
        "  var verifyHistoryId = operations.verifyHistoryId || di3VerifySupplyStatusHistoryRecordId;",
        "  var ensureEvent = operations.ensureEvent || di3EnsureSupplyStatusHistory;",
        "  readHistory(); verifyHistoryId(); ensureEvent();",
        "}"
      ].join("\n")
    }
  ]);
  assert.deepEqual(report.unresolvedDirectCalls, []);
  assert.deepEqual(
    report.dynamicDispatch
      .filter(item => item.kind === "local-callable-alias")
      .map(item => item.classification)
      .sort(),
    [
      "dependency-injected-callback",
      "dependency-injected-callback",
      "dependency-injected-callback",
      "operation-handler-registry"
    ]
  );
});

test("records explicit and wildcard Apps Script test runner loading", () => {
  const report = analyzeSources(
    [{ path: "a.gs", content: "function a() {}" }],
    [
      { path: "tools/run_explicit.js", content: 'const files = ["src/apps_script/a.gs", "src/apps_script/b.gs"]; for (const file of files) fs.readFileSync(file, "utf8");' },
      { path: "tools/run_dynamic.js", content: 'const sourceDir = path.join(root, "src/apps_script"); const files = fs.readdirSync(sourceDir).filter(name => name.endsWith(".gs"));' },
      { path: "tools/run_join.js", content: 'const files = [path.join(root, "src/apps_script/a.gs"), path.join(root, "src/apps_script/b.gs")];' }
    ]
  );
  assert.equal(report.runnerAnalysis.runnerCount, 3);
  assert.ok(report.runnerAnalysis.runners.some(r => r.explicitLists.some(list => list.files.includes("src/apps_script/a.gs"))));
  assert.ok(report.runnerAnalysis.runners.some(r => r.dynamicScans.some(scan => scan.pattern === "*.gs")));
  assert.ok(report.runnerAnalysis.runners.some(r => r.explicitLists.some(list => list.files.includes("src/apps_script/a.gs") && list.files.includes("src/apps_script/b.gs"))));
});

test("resolves operation handler registries and embedded google.script.run RPCs", () => {
  const report = analyzeSources([
    {
      path: "handlers.gs",
      content: [
        "function applyCreate() {}",
        "function di3GetOperationHandlerRegistry_() { return { ORDER_CREATE: applyCreate, SUPPLY_RECEIVE: missingSupplyHandler }; }",
        "function di3OpenDialog_() { return String.raw\`<script>google.script.run.withSuccessHandler(function(){ }).applyCreate(); google.script.run.withFailureHandler(function(){ }).unknownRpc(); document.getElementById('x').addEventListener('click', function(){ });</script>\`; }"
      ].join("\n")
    }
  ]);
  assert.equal(report.operationHandlers.length, 2);
  assert.ok(report.operationHandlers.some(item => item.operationType === "ORDER_CREATE" && item.resolved));
  assert.ok(report.operationHandlers.some(item => item.operationType === "SUPPLY_RECEIVE" && !item.resolved));
  assert.ok(report.htmlRpcCalls.some(item => item.method === "applyCreate" && item.resolved));
  assert.ok(report.htmlRpcCalls.some(item => item.method === "unknownRpc" && !item.resolved));
  assert.ok(!report.htmlRpcCalls.some(item => item.method === "addEventListener"));
});

test("does not mistake locally shadowed names for global writes", () => {
  const report = analyzeSources([
    { path: "scope.gs", content: 'var state = 0; function localShadow() { var state; state = 1; } function outerLocal() { let state; function nested() { state = 2; } nested(); } function realGlobalWrite() { state = 3; }' }
  ]);
  assert.equal(report.globalWrites.filter(write => write.name === "state").length, 1);
  assert.ok(report.globalWrites[0].owner.startsWith("realGlobalWrite@"));
});

test("maps schema tables, table helper calls, ranges and Apps Script services", () => {
  const report = analyzeSources([
    {
      path: "storage.gs",
      content: [
        'var DI3_TABLE_SCHEMAS = Object.freeze({ Products: [], StockLedger: [] });',
        'function readProducts() { di3ReadTableValues_("Products"); var ss = SpreadsheetApp.getActiveSpreadsheet(); var sheet = ss.getSheetByName("Products"); return sheet.getRange("A1:B2").getValues(); }',
        'function appendLedger() { di3AppendTableRows_("StockLedger", []); var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("StockLedger"); sheet.getRange(2, 1, 1, 3).setValues([[1, 2, 3]]); }'
      ].join("\n")
    }
  ]);
  assert.deepEqual(report.spreadsheetAccess.schemaTables, ["Products", "StockLedger"]);
  assert.ok(report.spreadsheetAccess.tableUsage.some(item => item.table === "Products" && item.readsOrLookups === 1));
  assert.ok(report.spreadsheetAccess.tableUsage.some(item => item.table === "StockLedger" && item.writesOrUpdates === 1));
  assert.equal(report.spreadsheetAccess.sheetLookupCalls.length, 2);
  assert.equal(report.spreadsheetAccess.rangeCalls.length, 2);
  assert.ok(report.spreadsheetAccess.sheetMethodCalls.some(item => item.method === "getValues" && item.operation === "read"));
  assert.ok(report.spreadsheetAccess.sheetMethodCalls.some(item => item.method === "setValues" && item.operation === "write-or-format"));
  assert.ok(report.spreadsheetAccess.serviceUsage.some(item => item.service === "SpreadsheetApp"));
});

test("links local sheet aliases to range reads and writes", () => {
  const report = analyzeSources([
    {
      path: "range_aliases.gs",
      content: [
        'function readProducts() { var ss = SpreadsheetApp.getActiveSpreadsheet(); var sheet = ss.getSheetByName("Products"); var range = sheet.getRange("A1:B2"); return range.getValues(); }',
        'function updateLedger() { var sheet = di3GetSheetOrThrow_("StockLedger"); sheet.getRange(2, 1, 1, 3).setValues([[1, 2, 3]]); }',
        'function readDirect() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Products").getRange("C1").getValue(); }'
      ].join("\n")
    }
  ]);
  assert.equal(report.spreadsheetAccess.sheetRangeBindings.length, 3);
  assert.equal(report.spreadsheetAccess.rangeOperationCalls.length, 3);
  const products = report.spreadsheetAccess.rangeOperationsBySheet.find(item => item.sheetTarget === "Products");
  const ledger = report.spreadsheetAccess.rangeOperationsBySheet.find(item => item.sheetTarget === "StockLedger");
  assert.deepEqual(products, { sheetTarget: "Products", reads: 2, writesOrFormats: 0, calls: 2 });
  assert.deepEqual(ledger, { sheetTarget: "StockLedger", reads: 0, writesOrFormats: 1, calls: 1 });
});

test("separates production and test dependency edges and detects production strongly connected components", () => {
  const report = analyzeSources([
    { path: "a.gs", content: "function alpha() { beta(); }" },
    { path: "b.gs", content: "function beta() { alpha(); }" },
    { path: "cTests.gs", content: "function testCycle() { alpha(); }" }
  ]);
  assert.equal(report.dependencyGraph.applicationFiles.length, 2);
  assert.equal(report.dependencyGraph.testFiles.length, 1);
  assert.equal(report.dependencyGraph.applicationFileEdges.length, 2);
  assert.equal(report.dependencyGraph.testToApplicationEdges.length, 1);
  assert.equal(report.dependencyGraph.applicationToTestEdges.length, 0);
  assert.equal(report.dependencyGraph.productionStronglyConnectedComponents.length, 1);
  assert.deepEqual(report.dependencyGraph.productionStronglyConnectedComponents[0], ["a.gs", "b.gs"]);
  assert.deepEqual(report.dependencyGraph.representativeProductionCycles[0].path, ["a.gs", "b.gs", "a.gs"]);
});

test("tracks cross-file top-level initializer dependencies but skips deferred function bodies", () => {
  const report = analyzeSources([
    { path: "a.gs", content: 'var copied = sharedValue; var built = buildShared(); var deferred = function () { hiddenCall(); };' },
    { path: "b.gs", content: 'var sharedValue = 1; function buildShared() { return 2; } function hiddenCall() {}' }
  ]);
  assert.equal(report.topLevelInitialization.initializers.length, 4);
  assert.equal(report.topLevelInitialization.references.length, 2);
  assert.ok(report.topLevelInitialization.references.some(item => item.symbol === "sharedValue" && item.kind === "symbol-reference"));
  assert.ok(report.topLevelInitialization.references.some(item => item.symbol === "buildShared" && item.kind === "direct-call"));
  assert.ok(!report.topLevelInitialization.references.some(item => item.symbol === "hiddenCall"));
  assert.equal(report.topLevelInitialization.fileEdges.length, 1);
});

test("detects cycles among cross-file top-level initializer references", () => {
  const report = analyzeSources([
    { path: "a.gs", content: "var first = second;" },
    { path: "b.gs", content: "var second = first;" }
  ]);
  assert.equal(report.topLevelInitialization.stronglyConnectedComponents.length, 1);
  assert.deepEqual(report.topLevelInitialization.stronglyConnectedComponents[0], ["a.gs", "b.gs"]);
});

test("classifies the GitHub install lifecycle fixture as a probe, not production source", () => {
  const report = analyzeSources([
    { path: "src/apps_script/00_DI3_AppConfig.gs", content: "var DI3_APP_CONFIG = {}; function appEntry() {}" },
    { path: "src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs", content: 'var DI3_GITHUB_INSTALL_LIFECYCLE_PROBE_REVISION = "D09"; function di3RunGitHubInstallLifecycleProbe() { return ScriptApp.getScriptId(); }' },
    { path: "src/apps_script/05_DI3_CoreTests.gs", content: "function runTests() { appEntry(); }" }
  ]);
  assert.equal(report.totals.applicationSourceFiles, 1);
  assert.equal(report.totals.testSourceFiles, 1);
  assert.equal(report.totals.probeSourceFiles, 1);
  assert.ok(report.dependencyGraph.probeFiles.some(file => file.endsWith("47_DI3_GitHubInstallLifecycleProbe.gs")));
  assert.equal(report.totals.probeMutableGlobalBindings, 1);
  assert.equal(report.totals.probeServiceCalls, 1);
  assert.equal(report.dependencyGraph.applicationToProbeEdges.length, 0);
});

test("audits top-level expression statements, class static fields and static blocks", () => {
  const report = analyzeSources([
    {
      path: "a.gs",
      content: [
        "runAtLoad(sharedValue);",
        "const Holder = class Holder {",
        "  static config = buildConfig(sharedValue);",
        "  static { initializeStatic(sharedValue); }",
        "  value = deferredInstanceValue();",
        "};"
      ].join("\n")
    },
    { path: "b.gs", content: "var sharedValue = 1; function buildConfig() {} function initializeStatic() {} function deferredInstanceValue() {}" }
  ]);
  const items = report.topLevelInitialization.initializers;
  assert.ok(items.some(item => item.kind === "expression-statement" && item.sideEffectful));
  assert.ok(items.some(item => item.kind === "class-static-field" && item.variable === "Holder.config" && item.sideEffectful));
  assert.ok(items.some(item => item.kind === "class-static-block" && item.sideEffectful));
  assert.ok(!items.some(item => item.kind === "class-instance-field"));
  assert.ok(report.topLevelInitialization.references.some(item => item.symbol === "sharedValue" && item.initializerKind === "expression-statement"));
  assert.ok(report.topLevelInitialization.references.some(item => item.symbol === "buildConfig" && item.initializerKind === "class-static-field"));
  assert.ok(report.topLevelInitialization.references.some(item => item.symbol === "initializeStatic" && item.initializerKind === "class-static-block"));
  assert.equal(report.totals.topLevelVariableInitializers, 2);
  assert.equal(report.totals.topLevelExecutableInitializers, 3);
  assert.equal(report.totals.topLevelSideEffectfulInitializers, 3);
});

test("initializer audit output is deterministic and reports parse errors for unsupported syntax", () => {
  const inputs = [
    { path: "a.gs", content: "performSetup(); class A { static value = externalValue; }" },
    { path: "b.gs", content: "var externalValue = 1;" }
  ];
  const first = analyzeSources(inputs);
  const second = analyzeSources(inputs);
  assert.deepEqual(first.topLevelInitialization, second.topLevelInitialization);
  const malformed = analyzeSources([{ path: "broken.gs", content: "class Broken { static = ; }" }]);
  assert.equal(malformed.totals.parseErrors, 1);
});


test("production top-level initializers use only reviewed static wrappers", () => {
  const root = path.resolve(__dirname, "../..");
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "tools/build/source-manifest.json"), "utf8"));
  const sources = manifest.modules
    .filter(module => module.role === "application")
    .map(module => ({
      path: module.path,
      content: fs.readFileSync(path.join(root, module.path), "utf8")
    }));
  const report = analyzeSources(sources);
  const initializers = report.topLevelInitialization.initializers;
  const calls = initializers.flatMap(item => item.initializerCalls.map(call => ({
    variable: item.variable,
    file: item.file,
    line: item.line,
    ...call
  })));
  const allowed = new Set(["Object.freeze", "Object.create", "Object.keys"]);
  const unexpected = calls.filter(call => call.kind !== "call" || !allowed.has(call.expression));

  assert.ok(initializers.length > 0, "production initializer inventory should not be empty");
  assert.ok(calls.length > 0, "production initializer calls should be inventoried");
  assert.deepEqual(unexpected, [], "top-level initializers must not invoke runtime services or arbitrary functions");
  assert.ok(initializers.filter(item => item.sideEffectful).every(item => item.initializerCalls.length > 0),
    "every conservative side-effect flag should be explainable by an inventoried call");
  assert.equal(report.totals.topLevelSideEffectfulInitializers, 0,
    "reviewed Object static wrappers must not be reported as side-effectful production initializers");
});

