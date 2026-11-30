"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeSources } = require("./analyze_apps_script_ast");

test("resolves cross-file direct calls and callback strings", () => {
  const report = analyzeSources([
    { path: "a.gs", content: 'function alpha() { beta(); SpreadsheetApp.getActive(); } function onOpen() {}' },
    { path: "b.gs", content: 'function beta() {} function installMenu() { ui.addItem("Run", "alpha"); ScriptApp.newTrigger("beta"); }' }
  ]);
  assert.equal(report.totals.files, 2);
  assert.equal(report.totals.uniqueGlobalNames, 4);
  assert.ok(report.callEdges.some(edge => edge.to === "beta" && edge.crossFile));
  assert.ok(report.callbackReferences.some(ref => ref.type === "menu-handler" && ref.name === "alpha" && ref.resolved));
  assert.ok(report.callbackReferences.some(ref => ref.type === "trigger-handler" && ref.name === "beta" && ref.resolved));
  assert.equal(report.totals.parseErrors, 0);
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
