#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const properties = new Map();
const uiState = { promptText: "", promptButton: "OK", alertButton: "YES", alerts: [] };
const ui = {
  Button: { OK: "OK", CANCEL: "CANCEL", YES: "YES", NO: "NO" },
  ButtonSet: { OK: "OK", YES_NO: "YES_NO" },
  prompt: () => ({ getSelectedButton: () => uiState.promptButton, getResponseText: () => uiState.promptText }),
  alert: (...args) => { uiState.alerts.push(args); return uiState.alertButton; }
};
const context = vm.createContext({
  console, JSON, String, Number, Boolean, RegExp, Error, Object, Array,
  SpreadsheetApp: { getUi: () => ui },
  PropertiesService: { getScriptProperties: () => ({
    getProperty: key => properties.get(key) || null,
    setProperty: (key, value) => { properties.set(key, value); },
    deleteProperty: key => { properties.delete(key); }
  }) },
  di3GetGitHubDeploymentConfig_: () => ({ repository: "brusvv/dots_inventory-", token_property: "DI3_GITHUB_READ_TOKEN" }),
  di3FetchGitHubJson_: () => ({ status: "OK", data: { full_name: "brusvv/dots_inventory-", private: false } }),
  di3GetAppsScriptProjectContent_: () => ({ script_id: "script-123", content: { files: [{name:"appsscript",type:"JSON"}] } })
});
for (const [file, name] of [
  ["src/apps_script/github_updater/47_DI3_GitHubTokenSettings.gs", "47_DI3_GitHubTokenSettings.gs"],
  ["src/apps_script/github_updater/48_DI3_GitHubDiagnostics.gs", "48_DI3_GitHubDiagnostics.gs"]
]) vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: name });
const menuSource = fs.readFileSync(path.join(root, "src/apps_script/22_DI3_MenuAndFilterUtils.gs"), "utf8");
let passed = 0;
function test(name, fn) { fn(); passed++; process.stdout.write("PASS " + name + "\n"); }

test("saves token only to configured Script Properties key", () => {
  uiState.promptText = "ghp_abcdefghijklmnopqrstuvwxyz123456";
  const result = context.di3SetGitHubTokenFromMenu();
  assert.equal(result.status, "SAVED");
  assert.equal(properties.get("DI3_GITHUB_READ_TOKEN"), uiState.promptText);
  assert.ok(!JSON.stringify(uiState.alerts).includes(uiState.promptText));
});
test("rejects malformed token without persisting it", () => {
  properties.clear(); uiState.promptText = "short";
  const result = context.di3SetGitHubTokenFromMenu();
  assert.equal(result.status, "INVALID_TOKEN");
  assert.equal(properties.has("DI3_GITHUB_READ_TOKEN"), false);
});
test("status exposes only configured/not-configured state, never token value", () => {
  uiState.promptText = "ghp_abcdefghijklmnopqrstuvwxyz123456";
  context.di3SetGitHubTokenFromMenu();
  const result = context.di3ShowGitHubTokenStatusFromMenu();
  assert.equal(result.status, "CONFIGURED");
  assert.equal(JSON.stringify(result).includes(uiState.promptText), false);
});
test("checks repository access using configured GitHub helper", () => {
  const result = context.di3CheckGitHubTokenAccessFromMenu();
  assert.equal(result.status, "READY");
  assert.equal(result.repository, "brusvv/dots_inventory-");
});
test("deletes token only after explicit confirmation", () => {
  uiState.alertButton = "NO";
  const cancelled = context.di3DeleteGitHubTokenFromMenu();
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal(properties.has("DI3_GITHUB_READ_TOKEN"), true);
  uiState.alertButton = "YES";
  const deleted = context.di3DeleteGitHubTokenFromMenu();
  assert.equal(deleted.status, "DELETED");
  assert.equal(properties.has("DI3_GITHUB_READ_TOKEN"), false);
});
test("Dev menu owns GitHub and updater commands; System menu does not", () => {
  const systemStart = menuSource.indexOf('addMenu("Система"');
  const devStart = menuSource.indexOf('addMenu("Dev"');
  const returnStart = menuSource.indexOf('return { status: "READY", menus: menus };');
  assert.ok(devStart > systemStart);
  const systemBlock = menuSource.slice(systemStart, devStart);
  const devBlock = menuSource.slice(devStart, returnStart);
  assert.equal(systemBlock.includes("GitHub и обновления"), false);
  assert.ok(devBlock.includes("di3SetGitHubTokenFromMenu"));
  assert.ok(devBlock.includes("di3InstallLatestGitHubReleaseFromMenu"));
  assert.ok(devBlock.includes("di3CheckAppsScriptApiAccessFromMenu"));
});
test("Apps Script API diagnostic is read-only and returns useful failure state", () => {
  const ok = context.di3CheckAppsScriptApiAccessFromMenu();
  assert.equal(ok.status, "READY");
  assert.equal(ok.read_only, true);
  context.di3GetAppsScriptProjectContent_ = () => { throw new Error("Apps Script API projects.getContent вернул HTTP 403"); };
  const failed = context.di3CheckAppsScriptApiAccessFromMenu();
  assert.equal(failed.status, "ERROR");
  assert.match(failed.error, /HTTP 403/);
});
process.stdout.write("\n" + passed + " GitHub token/menu tests passed.\n");
