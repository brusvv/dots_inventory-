#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const loggerEntries = [];
const runtimeState = {
  workbook_schema_version: 4,
  config_time_zone: "Europe/Moscow",
  script_time_zone: "Europe/Moscow",
  spreadsheet_time_zone: "Europe/Moscow"
};
const context = vm.createContext({
  console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isNaN,
  parseInt, parseFloat, Logger: { log: message => loggerEntries.push(String(message)) }, Utilities: {
    DigestAlgorithm: { SHA_256: "SHA-256", SHA_1: "SHA-1" },
    Charset: { UTF_8: "UTF-8" },
    computeDigest: (algorithm, value) => Array.from(crypto.createHash(algorithm === "SHA-1" ? "sha1" : "sha256").update(String(value), "utf8").digest()).map((b) => b > 127 ? b - 256 : b),
    newBlob: (value) => ({ getBytes: () => Array.from(Buffer.from(String(value), "utf8")).map((b) => b > 127 ? b - 256 : b) })
  },
  DI3_APP_CONFIG: { TIME_ZONE: "Europe/Moscow", GITHUB_RELEASE: { REPOSITORY: "brusvv/dots_inventory-" } },
  DI3_SCHEMA_VERSION: 4,
  di3GetSchemaVersion: () => runtimeState.workbook_schema_version,
  di3GetConfiguredTimeZone: () => runtimeState.config_time_zone,
  di3GetScriptTimeZone: () => runtimeState.script_time_zone,
  di3GetSpreadsheet: () => ({ getSpreadsheetTimeZone: () => runtimeState.spreadsheet_time_zone })
});
for (const file of ["43_DI3_GitHubApiClient.gs", "43_DI3_GitHubSourceFingerprint.gs", "43_DI3_GitHubDeploymentManager.gs", "43_DI3_GitHubBranchSelector.gs", "43_DI3_GitHubSourceBackup.gs", "44_DI3_GitHubInstallPreview.gs", "45_DI3_GitHubConfirmedInstaller.gs", "46_DI3_GitHubCodeRollback.gs", "47_DI3_GitHubTokenSettings.gs", "48_DI3_GitHubDiagnostics.gs"]) {
  const source = fs.readFileSync(path.join(root, "src/apps_script/github_updater", file), "utf8");
  vm.runInContext(source, context, { filename: file, timeout: 5000 });
}
const startupSource = fs.readFileSync(path.join(root, "src/apps_script/github_updater", "00_DI3_GitHubStartup.gs"), "utf8");
vm.runInContext(startupSource, context, { filename: "00_DI3_GitHubStartup.gs", timeout: 5000 });
const backupSource = fs.readFileSync(path.join(root, "src/apps_script", "32_DI3_BackupRestore.gs"), "utf8");
vm.runInContext(backupSource, context, { filename: "32_DI3_BackupRestore.gs", timeout: 5000 });
let passed = 0;
function test(name, fn) { fn(); passed++; console.log("PASS " + name); }

function makeSourceBackupRetentionFile(id, createdAt, options = {}) {
  const project = {
    script_id: "script-123",
    content: { files: [
      { name: "Code", type: "SERVER_JS", source: "function app() { return 1; }\\n" },
      { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
    ] }
  };
  const envelope = JSON.parse(JSON.stringify(vm.runInContext(
    "di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", 'sheet-123', " + JSON.stringify(createdAt) + ")",
    context
  )));
  if (options.corruptPayload) envelope.payload.files[0].source += "// tampered";
  if (options.corruptFileHash) {
    envelope.payload.files[0].source += "// file hash mismatch";
    envelope.payload_sha256 = vm.runInContext("di3GetGitHubSha256Hex(" + JSON.stringify(JSON.stringify(envelope.payload)) + ")", context);
  }
  const metadata = {
    status: "VERIFIED",
    purpose: "INSTALL_SUCCESS",
    script_id: "script-123",
    file_count: envelope.payload.file_count,
    payload_sha256: envelope.payload_sha256,
    created_at_utc: createdAt,
    install_verified_at_utc: new Date(Date.parse(createdAt) + 60000).toISOString()
  };
  Object.assign(metadata, options.metadata || {});
  const description = options.description !== undefined
    ? options.description
    : "DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:" + JSON.stringify(metadata);
  return {
    getId: () => id,
    getName: () => "DotsInventory_AppsScript_Source_" + id + ".json",
    getDescription: () => description,
    getBlob: () => {
      if (options.readError) throw new Error("simulated source backup read failure");
      return { getDataAsString: () => JSON.stringify(envelope) };
    },
    setTrashed: value => { if (value) options.trashed.push(id); },
    options
  };
}

function withSourceBackupRetentionHarness(files, keepLast, callback) {
  const originals = {
    config: context.di3GetGitHubDeploymentConfig,
    folder: context.di3GetBackupFolder,
    hadScriptApp: Object.prototype.hasOwnProperty.call(context, "ScriptApp"),
    scriptApp: context.ScriptApp
  };
  const trashed = [];
  files.forEach(file => { file.options.trashed = trashed; });
  let index = 0;
  context.di3GetGitHubDeploymentConfig = () => ({
    source_backup_prefix: "DotsInventory_AppsScript_Source_",
    source_backup_retention: { enabled: true, keep_last: keepLast }
  });
  context.di3GetBackupFolder = () => ({
    getFiles: () => ({
      hasNext: () => index < files.length,
      next: () => files[index++]
    })
  });
  context.ScriptApp = { getScriptId: () => "script-123" };
  try {
    callback(trashed);
  } finally {
    context.di3GetGitHubDeploymentConfig = originals.config;
    context.di3GetBackupFolder = originals.folder;
    if (originals.hadScriptApp) context.ScriptApp = originals.scriptApp;
    else delete context.ScriptApp;
  }
}

test("shared GitHub API client exposes transport, hash, version and safe-path facades", () => {
  for (const name of [
    "di3GetGitHubDeploymentConfig",
    "di3GetGitHubSha256Hex",
    "di3FetchGitHubJson",
    "di3FetchGitHubRawBatch",
    "di3CompareUpdaterVersions",
    "di3ValidateGitHubReleaseManifest",
    "di3NormalizeAppsScriptApiFileName",
    "di3FetchGitHubAsset",
    "di3ValidateGitHubBranchName",
    "di3EncodeGitHubSourcePath",
    "di3IsSafeGitHubSourcePath"
  ]) assert.equal(typeof context[name], "function", name + " must be exported by the shared API client");
});
test("spreadsheet backup retention trashes only verified backups for the current workbook and their recorded sidecars", () => {
  const marker = "DI3_BACKUP_V2:";
  const trashed = [];
  function makeFile(id, name, description, mime) {
    return {
      getId: () => id, getName: () => name, getMimeType: () => mime || "application/vnd.google-apps.spreadsheet",
      getDescription: () => description, isTrashed: () => false, setTrashed: value => { if (value) trashed.push(id); }
    };
  }
  const currentFiles = [];
  for (let i = 0; i < 12; i++) {
    const id = "current-" + i;
    const manifest = {
      format_version: 2, backup_kind: "DI3_SPREADSHEET_FULL_COPY", verification_status: "VERIFIED",
      backup_file_id: id, source_spreadsheet_id: "sheet-current", backup_folder_id: "folder-current",
      created_at_utc: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      manifest_file_id: i === 0 ? "sidecar-oldest" : ""
    };
    currentFiles.push(makeFile(id, "DotsInventoryV3_BACKUP_" + i, marker + JSON.stringify(manifest)));
  }
  const otherManifest = {
    format_version: 2, backup_kind: "DI3_SPREADSHEET_FULL_COPY", verification_status: "VERIFIED",
    backup_file_id: "other-sheet", source_spreadsheet_id: "sheet-other", backup_folder_id: "folder-current",
    created_at_utc: new Date(Date.UTC(2026, 0, 20)).toISOString()
  };
  currentFiles.push(makeFile("other-sheet", "DotsInventoryV3_BACKUP_other", marker + JSON.stringify(otherManifest)));
  currentFiles.push(makeFile("unknown", "DotsInventoryV3_BACKUP_unknown", "legacy/unknown description"));
  const sidecar = {
    getName: () => "DotsInventoryV3_BACKUP_0.manifest.json",
    getMimeType: () => "application/json",
    getParents: () => { let used = false; return { hasNext: () => !used, next: () => { used = true; return { getId: () => "folder-current" }; } }; },
    setTrashed: value => { if (value) trashed.push("sidecar-oldest"); }
  };
  const folder = {
    getId: () => "folder-current",
    getFiles: () => { let index = 0; return { hasNext: () => index < currentFiles.length, next: () => currentFiles[index++] }; }
  };
  context.DI3_APP_CONFIG.BACKUP = {
    FILE_PREFIX: "DotsInventoryV3_BACKUP_",
    RETENTION: { ENABLED: true, KEEP_LAST: 10 }
  };
  const originalFolder = context.di3GetBackupFolder_;
  const originalDrive = context.DriveApp;
  context.di3GetBackupFolder_ = () => folder;
  context.DriveApp = { getFileById: id => {
    assert.equal(id, "sidecar-oldest");
    return sidecar;
  } };
  try {
    const scopeExpression = "{source_spreadsheet_id:'sheet-current',backup_folder_id:'folder-current'}";
    const dryRun = vm.runInContext("di3PruneSpreadsheetBackups_(" + scopeExpression + ", {dry_run:true})", context);
    assert.equal(dryRun.status, "DRY_RUN");
    assert.equal(dryRun.candidate_count, 2);
    assert.equal(dryRun.trashed, 0);
    assert.deepEqual(trashed, []);
    const result = vm.runInContext("di3PruneSpreadsheetBackups_(" + scopeExpression + ")", context);
    assert.equal(result.status, "COMPLETED", JSON.stringify(result.errors));
    assert.equal(result.eligible, 12);
    assert.equal(result.kept, 10);
    assert.equal(result.trashed, 2);
    assert.equal(result.protected, 2);
    assert.deepEqual(trashed.sort(), ["current-0", "current-1", "sidecar-oldest"].sort());
  } finally {
    context.di3GetBackupFolder_ = originalFolder;
    context.DriveApp = originalDrive;
    delete context.DI3_APP_CONFIG.BACKUP;
  }
});

test("calculates installer unattributed time without subtracting the total from itself", () => {
  const timings = { preview: 100, backup_create_and_self_verify: 30, preview_detail: { total: 80 }, total_before_release: 200 };
  assert.equal(vm.runInContext("di3CalculateInstallUnattributedMs_(200, " + JSON.stringify(timings) + ")", context), 70);
  assert.equal(vm.runInContext("di3CalculateInstallUnattributedMs_(100, { preview: 120 })", context), 0);
});
function validManifest() {
  const code = "function alpha() { return 1; }\n";
  const hash = crypto.createHash("sha256").update(code).digest("hex");
  return {
    format: "dots-inventory-release/v1", git_tag: "dots-inventory-v4.0.0", release_channel: "stable", source_branch: "main",
    git_commit: "a".repeat(40), target_schema_version: 4, application_time_zone: "Europe/Moscow", minimum_updater_version: "0.2.0",
    manifest_policy: "PRESERVE_TARGET_PROJECT_MANIFEST", source_policy: "PINNED_COMMIT_RAW_FILES",
    files: [{ name: "01_Module.gs", type: "SERVER_JS", source_path: "src/apps_script/01_Module.gs",
      raw_url: "https://raw.githubusercontent.com/brusvv/dots_inventory-/" + "a".repeat(40) + "/src/apps_script/01_Module.gs",
      size_bytes: Buffer.byteLength(code), sha256: hash }]
  };
}
test("compares strict updater semantic versions", () => {
  assert.equal(vm.runInContext("di3CompareUpdaterVersions_('0.2.0', '0.1.9')", context), 1);
  assert.equal(vm.runInContext("di3CompareUpdaterVersions_('1.0.0', '1.0.0')", context), 0);
  assert.equal(vm.runInContext("di3CompareUpdaterVersions_('0.1.9', '0.2.0')", context), -1);
  assert.throws(() => vm.runInContext("di3CompareUpdaterVersions_('0.2', '0.1.0')", context), /Некорректная версия updater/);
});
test("classifies older, current, newer, legacy and malformed branch updater versions without blocking selection", () => {
  assert.equal(vm.runInContext("di3ClassifyGitHubUpdaterCompatibility_(false, '')", context), "LEGACY_PRESERVED");
  assert.equal(vm.runInContext("di3ClassifyGitHubUpdaterCompatibility_(true, '')", context), "UNKNOWN");
  assert.equal(vm.runInContext("di3ClassifyGitHubUpdaterCompatibility_(true, 'not-a-version')", context), "UNKNOWN");
  assert.equal(vm.runInContext("di3ClassifyGitHubUpdaterCompatibility_(true, '0.2.9')", context), "OLDER");
  assert.equal(vm.runInContext("di3ClassifyGitHubUpdaterCompatibility_(true, '0.3.0')", context), "CURRENT");
  assert.equal(vm.runInContext("di3ClassifyGitHubUpdaterCompatibility_(true, '0.3.1')", context), "NEWER");
});
test("rejects noncanonical Stable tag suffixes", () => {
  const m = validManifest(); m.git_tag = "dots-inventory-v4.0.0-beta.1";
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", " + JSON.stringify(m.git_tag) + ")", context), /стабильный тег|Некорректный GitHub release tag/);
});
test("rejects Preview from unsupported source branches and noncanonical tags", () => {
  const oldChannel = context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL;
  context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL = "preview";
  try {
    const m = validManifest(); m.release_channel = "preview"; m.source_branch = "bugfix/new-feature";
    m.git_tag = "dots-inventory-v4.1.0-preview.1";
    assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", " + JSON.stringify(m.git_tag) + ")", context), /Preview должен иметь тег/);
    m.source_branch = "feature/new-feature"; m.git_tag = "dots-inventory-v4.1.0-beta.1";
    assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", " + JSON.stringify(m.git_tag) + ")", context), /Некорректный GitHub release tag|Preview должен/);
  } finally {
    context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL = oldChannel;
  }
});
test("rejects a release requiring a newer updater", () => {
  const m = validManifest(); m.minimum_updater_version = "0.3.1";
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.0.0')", context), /минимальную версию updater/);
});
test("rejects missing minimum updater version", () => {
  const m = validManifest(); delete m.minimum_updater_version;
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.0.0')", context), /minimum_updater_version/);
});
test("schema and all four timezone sources must match the release before install", () => {
  const manifest = { target_schema_version: 4, application_time_zone: "Europe/Moscow" };
  const baseline = { workbook_schema_version: 4, code_schema_version: 4, config_time_zone: "Europe/Moscow", manifest_time_zone: "Europe/Moscow", script_time_zone: "Europe/Moscow", spreadsheet_time_zone: "Europe/Moscow" };
  const ready = vm.runInContext("di3BuildGitHubInstallCompatibilityReport_(" + JSON.stringify(manifest) + ", " + JSON.stringify(baseline) + ")", context);
  assert.equal(ready.status, "READY");
  for (const [key, value] of [["workbook_schema_version", 3], ["code_schema_version", 3], ["config_time_zone", "Europe/Helsinki"], ["manifest_time_zone", "Europe/Helsinki"], ["script_time_zone", "Europe/Helsinki"], ["spreadsheet_time_zone", "Europe/Helsinki"]]) {
    const report = vm.runInContext("di3BuildGitHubInstallCompatibilityReport_(" + JSON.stringify(manifest) + ", " + JSON.stringify({ ...baseline, [key]: value }) + ")", context);
    assert.equal(report.status, "BLOCKED", key + " must block install"); assert.ok(report.issues.length > 0);
  }
});
test("reads the actual Apps Script manifest and runtime timezone sources", () => {
  const manifest = { target_schema_version: 4, application_time_zone: "Europe/Moscow" };
  const projectFiles = [{ name: "appsscript", type: "JSON", source: JSON.stringify({ timeZone: "Europe/Moscow" }) }];
  const ready = vm.runInContext("di3GetGitHubInstallCompatibilityReport(" + JSON.stringify(manifest) + ", " + JSON.stringify(projectFiles) + ")", context);
  assert.equal(ready.status, "READY");
  assert.deepEqual(JSON.parse(JSON.stringify(ready.time_zones)), {
    app_config: "Europe/Moscow", appsscript_manifest: "Europe/Moscow",
    script_runtime: "Europe/Moscow", spreadsheet: "Europe/Moscow"
  });
});
test("actual integration blocks missing manifest and runtime timezone drift", () => {
  const manifest = { target_schema_version: 4, application_time_zone: "Europe/Moscow" };
  const projectFiles = [{ name: "appsscript", type: "JSON", source: JSON.stringify({ timeZone: "Europe/Moscow" }) }];
  const oldScriptZone = runtimeState.script_time_zone;
  try {
    runtimeState.script_time_zone = "Europe/Helsinki";
    const mismatch = vm.runInContext("di3GetGitHubInstallCompatibilityReport(" + JSON.stringify(manifest) + ", " + JSON.stringify(projectFiles) + ")", context);
    assert.equal(mismatch.status, "BLOCKED");
    assert.ok(mismatch.issues.some((issue) => issue.includes("Session.getScriptTimeZone()")));
    runtimeState.script_time_zone = oldScriptZone;
    const missing = vm.runInContext("di3GetGitHubInstallCompatibilityReport(" + JSON.stringify(manifest) + ", [])", context);
    assert.equal(missing.status, "BLOCKED");
    assert.ok(missing.issues.some((issue) => issue.includes("appsscript.json")));
  } finally {
    runtimeState.script_time_zone = oldScriptZone;
  }
});
test("unknown workbook schema or timezone is fail-closed", () => {
  const manifest = { target_schema_version: 4, application_time_zone: "Europe/Moscow" };
  const data = { workbook_schema_version: null, code_schema_version: 4, config_time_zone: "Europe/Moscow", manifest_time_zone: "", script_time_zone: "Europe/Moscow", spreadsheet_time_zone: "Europe/Moscow" };
  const report = vm.runInContext("di3BuildGitHubInstallCompatibilityReport_(" + JSON.stringify(manifest) + ", " + JSON.stringify(data) + ")", context);
  assert.equal(report.status, "BLOCKED"); assert.ok(report.issues.length >= 2);
});
test("allows only GitHub-owned asset redirect hosts", () => {
  assert.equal(vm.runInContext("di3IsSafeGitHubAssetRedirect_('https://release-assets.githubusercontent.com/file')", context), true);
  assert.equal(vm.runInContext("di3IsSafeGitHubAssetRedirect_('https://objects.githubusercontent.com/file')", context), true);
  assert.equal(vm.runInContext("di3IsSafeGitHubAssetRedirect_('https://evil.example/file')", context), false);
  assert.equal(vm.runInContext("di3IsSafeGitHubAssetRedirect_('http://release-assets.githubusercontent.com/file')", context), false);
});

test("validates every signed asset redirect hop and never follows redirects automatically", () => {
  const calls = [];
  const responses = [
    { code: 302, headers: { Location: "https://release-assets.githubusercontent.com/signed" } },
    { code: 302, headers: { Location: "https://evil.example/steal" } }
  ];
  context.UrlFetchApp = { fetch: (url, options) => {
    calls.push({ url, options });
    const next = responses.shift();
    return { getResponseCode: () => next.code, getContentText: () => "",
      getAllHeaders: () => next.headers };
  } };
  const asset = { id: 123, url: "https://api.github.com/repos/brusvv/dots_inventory-/releases/assets/123" };
  try {
    assert.throws(() => vm.runInContext("di3FetchGitHubAsset_(" + JSON.stringify(asset) + ", 'test.zip')", context),
      /недоверенный адрес/);
    assert.equal(calls.length, 2);
    assert.ok(calls.every(call => call.options.followRedirects === false));
    assert.equal(calls[1].url, "https://release-assets.githubusercontent.com/signed");
  } finally {
    delete context.UrlFetchApp;
  }
});

test("GitHub API requests do not automatically follow redirects", () => {
  let observed;
  context.UrlFetchApp = { fetch: (_url, options) => {
    observed = options;
    return { getResponseCode: () => 302, getContentText: () => "", getAllHeaders: () => ({ Location: "https://evil.example/" }) };
  } };
  try {
    const response = vm.runInContext("di3FetchGitHubResponse_('https://api.github.com/repos/brusvv/dots_inventory-', null, true)", context);
    assert.equal(response.code, 302);
    assert.equal(observed.followRedirects, false);
  } finally {
    delete context.UrlFetchApp;
  }
});
test("accepts valid pinned release manifest", () => {
  const m = validManifest();
  const r = vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.0.0')", context);
  assert.equal(r.status, "VALID");
  assert.equal(r.file_count, 1);
});
test("rejects Preview manifest when Stable channel is selected", () => {
  const m = validManifest(); m.git_tag = "dots-inventory-v4.1.0-preview.1";
  m.release_channel = "preview"; m.source_branch = "feature/work";
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.1.0-preview.1')", context), /не совпадает с выбранным каналом/);
});
test("accepts a feature-branch Preview manifest when Preview channel is selected", () => {
  const m = validManifest(); m.git_tag = "dots-inventory-v4.1.0-preview.1";
  m.release_channel = "preview"; m.source_branch = "feature/work";
  context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL = "preview";
  const result = vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.1.0-preview.1')", context);
  assert.equal(result.status, "VALID");
  context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL = "stable";
});
test("rejects Preview claiming main as its source branch", () => {
  const m = validManifest(); m.git_tag = "dots-inventory-v4.1.0-preview.1";
  m.release_channel = "preview"; m.source_branch = "main";
  context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL = "preview";
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.1.0-preview.1')", context), /Preview должен иметь тег/);
  context.DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL = "stable";
});
test("rejects release tag mismatch", () => {
  const m = validManifest();
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.0.1')", context), /git_tag манифеста/);
});
test("rejects unpinned or foreign source URL", () => {
  const m = validManifest(); m.files[0].raw_url = "https://example.com/evil.gs";
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.0.0')", context), /URL не закреплён/);
});
test("rejects duplicate file names", () => {
  const m = validManifest(); m.files.push({ ...m.files[0] });
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(m) + ", 'dots-inventory-v4.0.0')", context), /Дублирующееся имя/);
});
test("compares API SERVER_JS names with .gs suffix normalization", () => {
  const m = validManifest();
  const files = [{ name: "01_Module", type: "SERVER_JS", source: "function alpha() { return 1; }\n" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }];
  const r = vm.runInContext("di3BuildGitHubSourceDiff_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ")", context);
  assert.equal(r.summary.unchanged, 1);
  assert.equal(r.manifest_preserved, true);
  assert.equal(r.summary.added, 0);
});
test("reports added and changed modules without deleting local extras", () => {
  const m = validManifest();
  m.files.push({ ...m.files[0], name: "02_New.gs", source_path: "src/apps_script/02_New.gs",
    raw_url: m.files[0].raw_url.replace("01_Module.gs", "02_New.gs"), sha256: "b".repeat(64) });
  const files = [{ name: "01_Module", type: "SERVER_JS", source: "function changed() {}\n" },
    { name: "LocalHelper", type: "SERVER_JS", source: "function local() {}\n" }];
  const r = vm.runInContext("di3BuildGitHubSourceDiff_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ")", context);
  assert.equal(r.summary.changed, 1);
  assert.equal(r.summary.added, 1);
  assert.deepEqual(Array.from(r.preserved_unmanaged_server_js), ["LocalHelper.gs"]);
});
test("refuses to back up an incomplete project without appsscript.json", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function x() {}\\n" }
  ] } };
  assert.throws(() => vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", '', '2026-11-26T00:00:00.000Z')", context), /отсутствует appsscript.json/);
});
test("builds and verifies a source backup including appsscript.json", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function x() {}\n" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", 'sheet-123', '2026-11-26T00:00:00.000Z')", context);
  const verified = vm.runInContext("di3VerifyAppsScriptSourceBackupEnvelope(" + JSON.stringify(envelope) + ")", context);
  assert.equal(verified.status, "VERIFIED");
  assert.equal(verified.file_count, 2);
});
test("verifies Drive backup read-back by matching the exact payload digest", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function x() {}\\n" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", 'sheet-123', '2026-12-01T00:00:00.000Z')", context);
  const saved = JSON.parse(JSON.stringify(envelope));
  const verified = vm.runInContext("di3VerifyAppsScriptSourceBackupReadback_(" +
    JSON.stringify(saved) + ", " + JSON.stringify(envelope) + ", 'script-123', 2)", context);
  assert.equal(verified.status, "VERIFIED");
  assert.equal(verified.file_count, 2);
  assert.equal(verified.per_file_hashes_verified, true);
  saved.payload.files[0].source = "function tampered() {}\\n";
  assert.throws(() => vm.runInContext("di3VerifyAppsScriptSourceBackupReadback_(" +
    JSON.stringify(saved) + ", " + JSON.stringify(envelope) + ", 'script-123', 2)", context), /контрольная сумма/);
});
test("detects tampered source backup payload", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function x() {}\n" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", '', '2026-11-26T00:00:00.000Z')", context);
  envelope.payload.files[0].source = "function evil() {}\n";
  assert.throws(() => vm.runInContext("di3VerifyAppsScriptSourceBackupEnvelope(" + JSON.stringify(envelope) + ")", context), /payload.*не совпадает/);
});
test("detects file-level corruption even when payload checksum is recomputed", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function x() {}\n" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", '', '2026-11-26T00:00:00.000Z')", context);
  envelope.payload.files[0].source = "function evil() {}\n";
  envelope.payload_sha256 = crypto.createHash("sha256").update(JSON.stringify(envelope.payload)).digest("hex");
  assert.throws(() => vm.runInContext("di3VerifyAppsScriptSourceBackupEnvelope(" + JSON.stringify(envelope) + ")", context), /SHA-256\/размера файла/);
});

function installManifest(code) {
  const m = validManifest();
  m.files[0].size_bytes = Buffer.byteLength(code);
  m.files[0].sha256 = crypto.createHash("sha256").update(code).digest("hex");
  return m;
}
function installFile(name, type, source) { return { name, type, source }; }
test("builds a complete preview preserving manifest, non-server files and unmanaged modules", () => {
  const oldCode = "function oldVersion() {}\\n", newCode = "function alpha() { return 2; }\\n";
  const m = installManifest(newCode);
  m.files.push({ ...m.files[0], name: "02_New.gs", source_path: "src/apps_script/02_New.gs",
    raw_url: m.files[0].raw_url.replace("01_Module.gs", "02_New.gs") });
  const files = [installFile("01_Module", "SERVER_JS", oldCode), installFile("LocalOnly", "SERVER_JS", "function localOnly() {}\\n"),
    installFile("appsscript", "JSON", '{"timeZone":"Europe/Moscow"}'), installFile("Index", "HTML", '<div>local</div>')];
  const downloaded = [{ name: "01_Module.gs", source: newCode }, { name: "02_New.gs", source: newCode }];
  const preview = vm.runInContext("di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ", " + JSON.stringify(downloaded) + ")", context);
  assert.equal(preview.status, "PREVIEW_READY");
  assert.equal(preview.write_performed, false);
  assert.equal(preview.update_content_called, false);
  assert.equal(preview.summary.added, 1);
  assert.equal(preview.summary.changed, 1);
  assert.equal(preview.summary.preserved_unmanaged, 1);
  assert.equal(preview.summary.preserved_non_server, 2);
  assert.equal(preview.summary.removed, 0);
  assert.equal(preview.target_files.find(f => f.name === "01_Module").source, newCode);
  assert.equal(preview.target_files.find(f => f.name === "02_New").source, newCode);
  assert.equal(preview.target_files.find(f => f.name === "LocalOnly").source, "function localOnly() {}\\n");
  assert.equal(preview.target_files.find(f => f.name === "appsscript").source, '{"timeZone":"Europe/Moscow"}');
});
test("refuses install preview without actual appsscript manifest", () => {
  const code = "function alpha() {}\\n", m = installManifest(code);
  const files = [installFile("Code", "SERVER_JS", "function x() {}\\n")], downloaded = [{ name: "01_Module.gs", source: code }];
  assert.throws(() => vm.runInContext("di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ", " + JSON.stringify(downloaded) + ")", context), /ровно один фактический appsscript.json/);
});
test("verified branch source metadata avoids a second full SHA-256 pass while preserving metadata checks", () => {
  const m = validManifest();
  const source = "function alpha() { return 1; }\n";
  const files = [
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' },
    { name: "01_Module", type: "SERVER_JS", source: "old" }
  ];
  const downloaded = [{ name: "01_Module.gs", source, size_bytes: Buffer.byteLength(source), sha256: m.files[0].sha256 }];
  const originalHash = context.di3Sha256Hex_;
  context.di3Sha256Hex_ = () => { throw new Error("unexpected redundant SHA-256"); };
  try {
    const preview = vm.runInContext("di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " +
      JSON.stringify(files) + ", " + JSON.stringify(downloaded) + ", { sourceIntegrityVerified: true })", context);
    assert.equal(preview.status, "PREVIEW_READY");
    const tamperedMetadata = [{ ...downloaded[0], sha256: "b".repeat(64) }];
    assert.throws(() => vm.runInContext("di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " +
      JSON.stringify(files) + ", " + JSON.stringify(tamperedMetadata) + ", { sourceIntegrityVerified: true })", context), /метаданные ранее проверенного исходника/);
  } finally { context.di3Sha256Hex_ = originalHash; }
});
test("rejects tampered downloaded source during install preview", () => {
  const code = "function alpha() {}\\n", m = installManifest(code);
  const files = [installFile("appsscript", "JSON", '{}')], downloaded = [{ name: "01_Module.gs", source: "function evil() {}\\n" }];
  assert.throws(() => vm.runInContext("di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ", " + JSON.stringify(downloaded) + ")", context), /проверка нового исходника не пройдена/);
});
test("rejects release module name collision with a non-server file", () => {
  const code = "function alpha() {}\\n", m = installManifest(code);
  const files = [installFile("appsscript", "JSON", '{}'), installFile("01_Module", "HTML", '<p>x</p>')], downloaded = [{ name: "01_Module.gs", source: code }];
  assert.throws(() => vm.runInContext("di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ", " + JSON.stringify(downloaded) + ")", context), /имя 01_Module уже занято/);
});


test("refuses redirects while downloading a pinned release source", () => {
  const code = "function alpha() {}\\n";
  const m = installManifest(code);
  context.UrlFetchApp = { fetch: () => ({ getResponseCode: () => 302, getContentText: () => "" }) };
  assert.throws(() => vm.runInContext("di3FetchPinnedGitHubSource_(" + JSON.stringify(m.files[0]) + ")", context), /Перенаправления не принимаются/);
  delete context.UrlFetchApp;
});


test("downloads pinned release sources in bounded parallel batches and verifies every file", () => {
  const sources = ["function a() {}\\n", "function b() {}\\n", "function c() {}\\n"];
  const files = sources.map((source, index) => ({
    name: String(index + 1).padStart(2, "0") + "_Module.gs",
    raw_url: "https://raw.githubusercontent.com/brusvv/dots_inventory-/" + "a".repeat(40) +
      "/src/apps_script/" + String(index + 1).padStart(2, "0") + "_Module.gs",
    size_bytes: Buffer.byteLength(source),
    sha256: crypto.createHash("sha256").update(source).digest("hex")
  }));
  const requestsSeen = [];
  context.UrlFetchApp = {
    fetchAll: requests => {
      requestsSeen.push(requests);
      return requests.map((request, index) => ({
        getResponseCode: () => 200,
        getContentText: () => sources[files.findIndex(file => file.raw_url === request.url)]
      }));
    }
  };
  try {
    const result = vm.runInContext("di3FetchPinnedGitHubSources_(" + JSON.stringify(files) + ", { batchSize: 2 })", context);
    assert.equal(result.files.length, 3);
    assert.equal(result.total_bytes, sources.reduce((sum, source) => sum + Buffer.byteLength(source), 0));
    assert.equal(JSON.stringify(requestsSeen.map(batch => batch.length)), JSON.stringify([2, 1]));
    assert.ok(requestsSeen.flat().every(request => request.followRedirects === false));
    assert.ok(requestsSeen.flat().every(request => request.muteHttpExceptions === true));
    assert.equal(JSON.stringify(result.files.map(file => file.name)), JSON.stringify(files.map(file => file.name)));
  } finally { delete context.UrlFetchApp; }
});
test("rejects a failed HTTP response in a pinned source batch", () => {
  const code = "function a() {}\\n";
  const file = { name: "01_Module.gs", raw_url: "https://raw.githubusercontent.com/brusvv/dots_inventory-/a/01_Module.gs",
    size_bytes: Buffer.byteLength(code), sha256: crypto.createHash("sha256").update(code).digest("hex") };
  context.UrlFetchApp = { fetchAll: () => [{ getResponseCode: () => 302, getContentText: () => "" }] };
  try {
    assert.throws(() => vm.runInContext("di3FetchPinnedGitHubSources_(" + JSON.stringify([file]) + ")", context),
      /HTTP 302.*Перенаправления не принимаются/);
  } finally { delete context.UrlFetchApp; }
});
test("rejects a tampered source in a pinned source batch", () => {
  const expected = "function a() {}\\n", tampered = "function evil() {}\\n";
  const file = { name: "01_Module.gs", raw_url: "https://raw.githubusercontent.com/brusvv/dots_inventory-/a/01_Module.gs",
    size_bytes: Buffer.byteLength(expected), sha256: crypto.createHash("sha256").update(expected).digest("hex") };
  context.UrlFetchApp = { fetchAll: () => [{ getResponseCode: () => 200, getContentText: () => tampered }] };
  try {
    assert.throws(() => vm.runInContext("di3FetchPinnedGitHubSources_(" + JSON.stringify([file]) + ")", context),
      /Проверка SHA-256\/размера исходника не пройдена/);
  } finally { delete context.UrlFetchApp; }
});
test("falls back to sequential fetch when fetchAll is unavailable", () => {
  const code = "function a() {}\\n";
  const file = { name: "01_Module.gs", raw_url: "https://raw.githubusercontent.com/brusvv/dots_inventory-/a/01_Module.gs",
    size_bytes: Buffer.byteLength(code), sha256: crypto.createHash("sha256").update(code).digest("hex") };
  let calls = 0;
  context.UrlFetchApp = { fetch: (_url, options) => {
    calls++;
    assert.equal(options.followRedirects, false);
    return { getResponseCode: () => 200, getContentText: () => code };
  } };
  try {
    const result = vm.runInContext("di3FetchPinnedGitHubSources_(" + JSON.stringify([file]) + ")", context);
    assert.equal(calls, 1);
    assert.equal(result.files.length, 1);
  } finally { delete context.UrlFetchApp; }
});

test("fingerprints complete Apps Script files independent of API order", () => {
  const a = [installFile("Code", "SERVER_JS", "function a() {}\\n"), installFile("appsscript", "JSON", '{"timeZone":"Europe/Moscow"}')];
  const b = [a[1], a[0]];
  const left = vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(a) + ")", context);
  const right = vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(b) + ")", context);
  assert.equal(left, right);
});
test("fingerprint changes when any project source or manifest changes", () => {
  const a = [installFile("Code", "SERVER_JS", "function a() {}\\n"), installFile("appsscript", "JSON", '{}')];
  const b = [installFile("Code", "SERVER_JS", "function b() {}\\n"), installFile("appsscript", "JSON", '{}')];
  assert.notEqual(vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(a) + ")", context),
    vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(b) + ")", context));
});
test("refuses duplicate project files when fingerprinting", () => {
  const files = [installFile("Code", "SERVER_JS", "a"), installFile("Code", "SERVER_JS", "b")];
  assert.throws(() => vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(files) + ")", context), /дублирующееся имя файла/);
});
test("requires the verified source backup to match the exact pre-install project", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function x() {}\\n" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", '', '2026-11-26T00:00:00.000Z')", context);
  const fingerprint = vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(project.content.files) + ")", context);
  const verified = vm.runInContext("di3VerifyInstallBackupMatches_(" + JSON.stringify(envelope) + ", 'script-123', '" + fingerprint + "')", context);
  assert.equal(verified.status, "VERIFIED");
  assert.throws(() => vm.runInContext("di3VerifyInstallBackupMatches_(" + JSON.stringify(envelope) + ", 'other-script', '" + fingerprint + "')", context), /другому Script ID/);
  assert.throws(() => vm.runInContext("di3VerifyInstallBackupMatches_(" + JSON.stringify(envelope) + ", 'script-123', '" + "0".repeat(64) + "')", context), /не совпадает с исходным проектом/);
});
test("post-write verification accepts only an exact complete file set", () => {
  const expected = [installFile("Code", "SERVER_JS", "function x() {}\\n"), installFile("appsscript", "JSON", '{}')];
  assert.equal(vm.runInContext("di3AssertAppsScriptContentMatches(" + JSON.stringify(expected) + ", " + JSON.stringify(expected) + ")", context).status, "VERIFIED");
  const changed = [expected[0], installFile("appsscript", "JSON", '{"timeZone":"UTC"}')];
  assert.throws(() => vm.runInContext("di3AssertAppsScriptContentMatches(" + JSON.stringify(expected) + ", " + JSON.stringify(changed) + ")", context), /отличается от подготовленного/);
});


test("rollback restores the verified snapshot while preserving the current target manifest", () => {
  const backupProject = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function oldCode() {}\\n" },
    { name: "Index", type: "HTML", source: "<p>old</p>" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow","oauthScopes":["old"]}' }
  ] } };
  const currentProject = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function newCode() {}\\n" },
    { name: "Index", type: "HTML", source: "<p>new</p>" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Berlin","oauthScopes":["current"]}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(backupProject) + ", '', '2026-11-26T00:00:00.000Z')", context);
  const preview = vm.runInContext("di3BuildRollbackTargetFiles_(" + JSON.stringify(envelope) + ", " + JSON.stringify(currentProject) + ")", context);
  assert.equal(preview.status, "ROLLBACK_PREVIEW_READY");
  assert.equal(preview.preserved_current_manifest, true);
  assert.equal(preview.target_files.find(f => f.name === "Code").source, "function oldCode() {}\\n");
  assert.equal(preview.target_files.find(f => f.name === "Index").source, "<p>old</p>");
  assert.equal(preview.target_files.find(f => f.name === "appsscript").source, '{"timeZone":"Europe/Berlin","oauthScopes":["current"]}');
});
test("rollback refuses a backup from a different Apps Script project", () => {
  const backupProject = { script_id: "other-script", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function oldCode() {}\\n" },
    { name: "appsscript", type: "JSON", source: '{}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(backupProject) + ", '', '2026-11-26T00:00:00.000Z')", context);
  const currentProject = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function newCode() {}\\n" },
    { name: "appsscript", type: "JSON", source: '{}' }
  ] } };
  assert.throws(() => vm.runInContext("di3BuildRollbackTargetFiles_(" + JSON.stringify(envelope) + ", " + JSON.stringify(currentProject) + ")", context), /другому Script ID/);
});
test("rollback refuses a backup without appsscript manifest", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function oldCode() {}\\n" },
    { name: "appsscript", type: "JSON", source: '{}' }
  ] } };
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", '', '2026-11-26T00:00:00.000Z')", context);
  envelope.payload.files = envelope.payload.files.filter(f => !(f.type === "JSON" && f.name === "appsscript"));
  envelope.payload.file_count = envelope.payload.files.length;
  envelope.payload_sha256 = crypto.createHash("sha256").update(JSON.stringify(envelope.payload)).digest("hex");
  const currentProject = { script_id: "script-123", content: { files: [
    { name: "Code", type: "SERVER_JS", source: "function currentCode() {}\\n" },
    { name: "appsscript", type: "JSON", source: '{}' }
  ] } };
  assert.throws(() => vm.runInContext("di3BuildRollbackTargetFiles_(" + JSON.stringify(envelope) + ", " + JSON.stringify(currentProject) + ")", context), /backup и целевом проекте/);
});


test("Apps Script projects.getContent does not automatically forward OAuth redirects", () => {
  let observed;
  context.ScriptApp = { getScriptId: () => "script-123", getOAuthToken: () => "oauth-secret" };
  context.UrlFetchApp = { fetch: (_url, options) => {
    observed = options;
    return { getResponseCode: () => 302, getContentText: () => "redirect" };
  } };
  try {
    assert.throws(() => vm.runInContext("di3GetAppsScriptProjectContent()", context), /HTTP 302/);
    assert.equal(observed.followRedirects, false);
    assert.equal(observed.headers.Authorization, "Bearer oauth-secret");
  } finally {
    delete context.ScriptApp;
    delete context.UrlFetchApp;
  }
});

test("Apps Script projects.updateContent does not automatically forward OAuth redirects", () => {
  let observed;
  context.ScriptApp = { getOAuthToken: () => "oauth-secret" };
  context.UrlFetchApp = { fetch: (_url, options) => {
    observed = options;
    return { getResponseCode: () => 302, getContentText: () => "redirect" };
  } };
  try {
    assert.throws(() => vm.runInContext(
      "di3UpdateAppsScriptProjectContent('script-123', [{name:'Code',type:'SERVER_JS',source:'x'}])",
      context), /HTTP 302/);
    assert.equal(observed.followRedirects, false);
    assert.equal(observed.headers.Authorization, "Bearer oauth-secret");
  } finally {
    delete context.ScriptApp;
    delete context.UrlFetchApp;
  }
});

test("Apps Script projects.updateContent classifies HTTP 5xx as an explicit write error", () => {
  let observed;
  context.ScriptApp = { getOAuthToken: () => "oauth-secret" };
  context.UrlFetchApp = { fetch: (_url, options) => {
    observed = options;
    return { getResponseCode: () => 500, getContentText: () => '{"error":{"message":"simulated backend failure"}}' };
  } };
  try {
    assert.throws(() => vm.runInContext(
      "di3UpdateAppsScriptProjectContent('script-123', [{name:'Code',type:'SERVER_JS',source:'x'}])",
      context), /HTTP 500.*simulated backend failure/);
    assert.equal(observed.method, "put");
    assert.equal(observed.followRedirects, false);
  } finally {
    delete context.ScriptApp;
    delete context.UrlFetchApp;
  }
});

test("Apps Script projects.updateContent propagates transport failure without retry", () => {
  let fetchCalls = 0;
  context.ScriptApp = { getOAuthToken: () => "oauth-secret" };
  context.UrlFetchApp = { fetch: () => {
    fetchCalls++;
    throw new Error("simulated socket timeout");
  } };
  try {
    assert.throws(() => vm.runInContext(
      "di3UpdateAppsScriptProjectContent('script-123', [{name:'Code',type:'SERVER_JS',source:'x'}])",
      context), /projects.updateContent.*simulated socket timeout/);
    assert.equal(fetchCalls, 1, "the API wrapper must not retry a possibly applied write");
  } finally {
    delete context.ScriptApp;
    delete context.UrlFetchApp;
  }
});


test("fingerprint rejects duplicate project names across file types", () => {
  const files = [installFile("Shared", "SERVER_JS", "a"), installFile("shared", "HTML", "b")];
  assert.throws(() => vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(files) + ")", context),
    /дублирующееся имя файла между типами/);
});

test("source backup rejects duplicate names across file types", () => {
  const project = { script_id: "script-123", content: { files: [
    { name: "Shared", type: "SERVER_JS", source: "a" },
    { name: "shared", type: "HTML", source: "b" },
    { name: "appsscript", type: "JSON", source: "{}" }
  ] } };
  assert.throws(() => vm.runInContext(
    "di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", '', '2026-11-26T00:00:00.000Z')",
    context), /дублирующееся имя файла между типами/);
});

test("source backup retention protects a corrupted newest backup and preserves ten valid snapshots", () => {
  const files = [];
  for (let i = 0; i < 10; i++) {
    const created = new Date(Date.UTC(2026, 0, i + 1)).toISOString();
    files.push(makeSourceBackupRetentionFile("valid-" + i, created, { trashed: [] }));
  }
  files.push(makeSourceBackupRetentionFile("corrupt-newest", "2026-03-01T00:00:00.000Z", {
    corruptPayload: true,
    trashed: []
  }));
  withSourceBackupRetentionHarness(files, 10, trashed => {
    const result = vm.runInContext("di3PruneSuccessfulInstallSourceBackups()", context);
    assert.equal(result.status, "COMPLETED_WITH_ERRORS");
    assert.equal(result.eligible, 10);
    assert.equal(result.kept, 10);
    assert.equal(result.protected, 1);
    assert.equal(result.trashed, 0);
    assert.equal(result.errors.length, 1);
    assert.deepEqual(trashed, []);
  });
});

test("source backup retention protects a per-file hash mismatch even when the payload digest matches", () => {
  const files = [
    makeSourceBackupRetentionFile("valid-old", "2026-01-01T00:00:00.000Z", { trashed: [] }),
    makeSourceBackupRetentionFile("per-file-mismatch", "2026-02-01T00:00:00.000Z", {
      corruptFileHash: true,
      trashed: []
    })
  ];
  withSourceBackupRetentionHarness(files, 1, trashed => {
    const result = vm.runInContext("di3PruneSuccessfulInstallSourceBackups()", context);
    assert.equal(result.status, "COMPLETED_WITH_ERRORS");
    assert.equal(result.eligible, 1);
    assert.equal(result.protected, 1);
    assert.equal(result.trashed, 0);
    assert.deepEqual(trashed, []);
  });
});

test("source backup retention protects metadata whose payload digest does not match the stored envelope", () => {
  const files = [
    makeSourceBackupRetentionFile("valid-old", "2026-01-01T00:00:00.000Z", { trashed: [] }),
    makeSourceBackupRetentionFile("metadata-mismatch", "2026-02-01T00:00:00.000Z", {
      metadata: { payload_sha256: "0".repeat(64) },
      trashed: []
    })
  ];
  withSourceBackupRetentionHarness(files, 1, trashed => {
    const result = vm.runInContext("di3PruneSuccessfulInstallSourceBackups()", context);
    assert.equal(result.status, "COMPLETED_WITH_ERRORS");
    assert.equal(result.eligible, 1);
    assert.equal(result.protected, 1);
    assert.equal(result.trashed, 0);
    assert.deepEqual(trashed, []);
  });
});

test("source backup retention still prunes the oldest backup after both envelopes verify", () => {
  const files = [
    makeSourceBackupRetentionFile("valid-old", "2026-01-01T00:00:00.000Z", { trashed: [] }),
    makeSourceBackupRetentionFile("valid-new", "2026-02-01T00:00:00.000Z", { trashed: [] })
  ];
  withSourceBackupRetentionHarness(files, 1, trashed => {
    const result = vm.runInContext("di3PruneSuccessfulInstallSourceBackups()", context);
    assert.equal(result.status, "COMPLETED");
    assert.equal(result.eligible, 2);
    assert.equal(result.kept, 1);
    assert.equal(result.protected, 0);
    assert.equal(result.trashed, 1);
    assert.deepEqual(trashed, ["valid-old"]);
  });
});

test("source backup retention protects backups whose Drive content cannot be reopened", () => {
  const files = [
    makeSourceBackupRetentionFile("valid", "2026-01-01T00:00:00.000Z", { trashed: [] }),
    makeSourceBackupRetentionFile("unreadable", "2026-02-01T00:00:00.000Z", {
      readError: true,
      trashed: []
    })
  ];
  withSourceBackupRetentionHarness(files, 1, trashed => {
    const result = vm.runInContext("di3PruneSuccessfulInstallSourceBackups()", context);
    assert.equal(result.status, "COMPLETED_WITH_ERRORS");
    assert.equal(result.eligible, 1);
    assert.equal(result.protected, 1);
    assert.equal(result.trashed, 0);
    assert.deepEqual(trashed, []);
  });
});

test("install preview rejects existing cross-type duplicate project names", () => {
  const code = "function alpha() {}\\n", m = installManifest(code);
  const files = [installFile("01_Module", "SERVER_JS", code),
    installFile("01_Module", "HTML", "<p>collision</p>"),
    installFile("appsscript", "JSON", "{}")];
  const downloaded = [{ name: "01_Module.gs", source: code }];
  assert.throws(() => vm.runInContext(
    "di3BuildGitHubInstallPreview_(" + JSON.stringify(m) + ", " + JSON.stringify(files) + ", " + JSON.stringify(downloaded) + ")",
    context), /дублирующееся имя файла проекта между типами/);
});


function configureInstallerHarness(answer, outcome) {
  const files = [
    installFile("Code", "SERVER_JS", "function current() {}\n"),
    installFile("appsscript", "JSON", '{"timeZone":"Europe/Moscow"}'),
    ...(outcome === "unmanaged-preservation" ? [
      installFile("LocalOnly", "SERVER_JS", "function localOnly() { return 'keep'; }\n"),
      installFile("Index", "HTML", '<main>local html</main>')
    ] : [])
  ];
  const project = { script_id: "script-123", content: { files } };
  const fingerprint = vm.runInContext("di3AppsScriptFilesFingerprint_(" + JSON.stringify(files) + ")", context);
  const envelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(project) + ", 'sheet-123', '2026-11-28T00:00:00.000Z')", context);
  const backup = { status: "VERIFIED", file_id: "backup-file-123456", file_name: "DotsInventory_AppsScript_Source_test.json" };
  const verifiedFile = {
    getBlob: () => ({ getDataAsString: () => JSON.stringify(envelope) }),
    getName: () => backup.file_name,
    getDescription: () => "DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:" + JSON.stringify({ status: "VERIFIED", script_id: "script-123", file_count: envelope.payload.file_count, payload_sha256: outcome === "metadata-mismatch" ? "0".repeat(64) : envelope.payload_sha256 }),
    getParents: () => { let consumed = false; return { hasNext: () => !consumed, next: () => { consumed = true; return { getId: () => outcome === "wrong-folder" ? "unexpected-folder" : "backup-folder-123" }; } }; },
    getUrl: () => "https://drive.google.com/file/d/backup-file-123456/view"
  };
  const targetFiles = [
    installFile("Code", "SERVER_JS", "function released() {}\n"),
    ...(outcome === "new-file" ? [installFile("NewModule", "SERVER_JS", "function createdByUpdater() { return true; }\\n")] : []),
    files[1],
    ...(outcome === "unmanaged-preservation" ? files.slice(2).map(file => ({ ...file })) : [])
  ];
  const realUpdateAppsScriptProjectContent = vm.runInContext("di3UpdateAppsScriptProjectContent", context);
  let apiFetchCalls = 0;
  let readCount = 0, updateCalls = 0, metadataWriteCalls = 0, alerts = [];
  let lockAcquireCount = 0, lockReleaseCount = 0, lockWaitMs = null;
  let selectedBackupReadCount = 0, selectedBackupMode = "normal";
  let capturedBackupOptions = null, capturedBackupSnapshot = null;
  context.di3PrepareGitHubInstallPreview = () => ({
    status: "PREVIEW_READY", summary: { removed: 0,
      target_file_count: targetFiles.length, added: outcome === "new-file" ? 1 : 0, changed: 1, unchanged: 1,
      preserved_unmanaged: outcome === "unmanaged-preservation" ? 1 : 0,
      preserved_non_server: outcome === "unmanaged-preservation" ? 2 : 1 },
    project_id: "script-123", source_project_fingerprint: fingerprint, source_project_snapshot: project,
    release_channel: "stable", release_tag: "dots-inventory-v4.0.0", commit: "a".repeat(40),
    diff: { added: outcome === "new-file" ? ["NewModule.gs"] : [], changed: ["Code.gs"] }, target_files: targetFiles,
    target_schema_version: 4, target_time_zone: "Europe/Moscow"
  });
  context.di3GetAppsScriptProjectContent = () => {
    readCount++;
    if (outcome === "concurrent-change" && readCount >= 1) return { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function concurrentEdit() {}\\n"), files[1]] } };
    if (outcome === "readback-unavailable" && readCount >= 2) throw new Error("read-back unavailable");
    if (outcome === "readback-mismatch" && readCount >= 2) {
      return { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function wrong() {}\n"), files[1]] } };
    }
    return project;
  };
  context.di3CreateAppsScriptSourceBackup = (_baseline, options) => { capturedBackupSnapshot = _baseline; capturedBackupOptions = options || null; return backup; };
  context.DriveApp = { getFileById: () => verifiedFile };
  context.di3GetBackupFolder = () => ({ getId: () => "backup-folder-123" });
  context.SpreadsheetApp = { getUi: () => ({
    alert: (...args) => { alerts.push(args); return answer; },
    Button: { YES: "YES", NO: "NO", OK: "OK" },
    ButtonSet: { YES_NO: "YES_NO", OK: "OK" }
  }) };
  context.di3GetGitHubInstallCompatibilityReport = () => ({ status: "READY", issues: [] });
  context.di3UpdateAppsScriptProjectContent = (_scriptId, targetFiles) => {
    updateCalls++;
    if (["api-http-500", "api-transport-timeout", "oauth-token-failure"].includes(outcome)) {
      context.ScriptApp = { getOAuthToken: () => {
        if (outcome === "oauth-token-failure") throw new Error("simulated token failure");
        return "test-oauth-token";
      } };
      context.UrlFetchApp = { fetch: () => {
        apiFetchCalls++;
        if (outcome === "api-transport-timeout") throw new Error("simulated socket timeout");
        return { getResponseCode: () => 500, getContentText: () => '{"error":{"message":"simulated backend failure"}}' };
      } };
      return realUpdateAppsScriptProjectContent(_scriptId, targetFiles);
    }
    if (outcome === "update-uncertain") throw new Error("simulated transport timeout");
    // Model the Apps Script API write so the subsequent getContent read-back
    // observes the exact files submitted to updateContent.
    project.content.files = targetFiles.map(file => ({ ...file }));
    return { updateTime: "2026-11-28T00:00:00Z" };
  };
  context.PropertiesService = { getScriptProperties: () => ({ setProperty: () => {}, setProperties: () => {
    metadataWriteCalls++;
    if (outcome === "metadata-failure") throw new Error("script properties unavailable");
  } }) };
  context.LockService = { getScriptLock: () => ({
    tryLock: (waitMs) => { lockAcquireCount++; lockWaitMs = waitMs; return outcome !== "lock-busy"; },
    releaseLock: () => { lockReleaseCount++; }
  }) };
  return { get readCount() { return readCount; }, get updateCalls() { return updateCalls; },
    get apiFetchCalls() { return apiFetchCalls; }, get metadataWriteCalls() { return metadataWriteCalls; },
    get lockAcquireCount() { return lockAcquireCount; }, get lockReleaseCount() { return lockReleaseCount; }, get lockWaitMs() { return lockWaitMs; }, alerts, backup,
    get capturedBackupOptions() { return capturedBackupOptions; }, get capturedBackupSnapshot() { return capturedBackupSnapshot; }, project };
}

test("installer end-to-end preserves unmanaged local modules and non-server files in the complete write set", () => {
  const h = configureInstallerHarness("YES", "unmanaged-preservation");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "INSTALLED_AND_VERIFIED");
    assert.equal(result.write_performed, true);
    assert.equal(result.verification.file_count, 4);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.readCount, 2);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockReleaseCount, 1);
    const written = h.project.content.files;
    assert.equal(written.length, 4);
    assert.deepEqual(Array.from(written, file => file.name).sort(), ["Code", "Index", "LocalOnly", "appsscript"].sort());
    assert.equal(written.find(file => file.name === "Code").source, "function released() {}\n");
    assert.equal(written.find(file => file.name === "LocalOnly").source, "function localOnly() { return 'keep'; }\n");
    assert.equal(written.find(file => file.name === "LocalOnly").type, "SERVER_JS");
    assert.equal(written.find(file => file.name === "Index").source, "<main>local html</main>");
    assert.equal(written.find(file => file.name === "Index").type, "HTML");
    assert.equal(written.find(file => file.name === "appsscript").source, '{"timeZone":"Europe/Moscow"}');
    assert.equal(h.metadataWriteCalls, 1);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer NO cancellation preserves verified backup and never calls updateContent", () => {
  const h = configureInstallerHarness("NO", "normal");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "CANCELLED");
    assert.equal(result.write_performed, false);
    assert.equal(result.backup.file_id, h.backup.file_id);
    assert.equal(h.updateCalls, 0);
    assert.equal(h.readCount, 0, "NO must not trigger an additional Apps Script API read");
    assert.equal(h.lockAcquireCount, 0);
    assert.equal(h.lockReleaseCount, 0);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer does not write when the script lock is already held", () => {
  const h = configureInstallerHarness("YES", "lock-busy");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "LOCK_NOT_ACQUIRED");
    assert.equal(result.write_performed, false);
    assert.equal(h.updateCalls, 0);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 0);
    assert.equal(h.alerts.length, 2, "confirmation dialog and explicit lock-busy alert must both be shown");
    assert.equal(h.alerts[1][0], "GitHub · установка заблокирована");
    assert.match(h.alerts[1][1], /Запись исходников не производилась/);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer releases script lock after a successful verified install", () => {
  const h = configureInstallerHarness("YES", "normal");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "INSTALLED_AND_VERIFIED");
    assert.deepEqual(JSON.parse(JSON.stringify(h.capturedBackupOptions)), { suppressUi: true, backupPurpose: "INSTALL_PENDING" });
    assert.equal(h.capturedBackupSnapshot, h.project, "backup must reuse the exact snapshot read by Preview");
    assert.equal(result.metadata_persisted, true);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("confirmed installer submits and verifies a newly created SERVER_JS module", () => {
  const h = configureInstallerHarness("YES", "new-file");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "INSTALLED_AND_VERIFIED");
    assert.equal(result.write_performed, true);
    assert.equal(h.updateCalls, 1);
    const created = h.project.content.files.find(file => file.name === "NewModule" && file.type === "SERVER_JS");
    assert.ok(created, "new module must be included in the complete projects.updateContent payload");
    assert.match(created.source, /createdByUpdater/);
    assert.equal(result.verification.file_count, 3);
    assert.equal(result.verification.status, "VERIFIED");
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});


test("verified source install reports Script Properties persistence failure separately", () => {
  const h = configureInstallerHarness("YES", "metadata-failure");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "INSTALLED_AND_VERIFIED");
    assert.equal(result.write_performed, true);
    assert.equal(result.metadata_persisted, false);
    assert.match(result.metadata_warning, /script properties unavailable/);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer end-to-end classifies HTTP 500 as uncertain, preserves backup and releases lock", () => {
  const h = configureInstallerHarness("YES", "api-http-500");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "UPDATE_RESULT_UNCERTAIN");
    assert.equal(result.write_performed, "UNKNOWN");
    assert.equal(result.backup.file_id, h.backup.file_id);
    assert.match(result.backup.url, /backup-file-123456/);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.apiFetchCalls, 1, "API fetch was not reached: " + result.error);
    assert.equal(h.readCount, 1, "only the pre-write guard read is allowed; no post-write read-back");
    assert.equal(h.lockReleaseCount, 1);
    assert.equal(h.alerts.at(-1)[0], "GitHub · результат записи не подтверждён");
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer end-to-end classifies transport timeout as uncertain without retry", () => {
  const h = configureInstallerHarness("YES", "api-transport-timeout");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "UPDATE_RESULT_UNCERTAIN");
    assert.equal(result.write_performed, "UNKNOWN");
    assert.equal(result.backup.file_id, h.backup.file_id);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.apiFetchCalls, 1, "ambiguous transport failure must never be retried");
    assert.equal(h.readCount, 1);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer marks OAuth token failure as definitely not written", () => {
  const h = configureInstallerHarness("YES", "oauth-token-failure");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "UPDATE_FAILED_BEFORE_WRITE");
    assert.equal(result.write_performed, false);
    assert.equal(result.backup.file_id, h.backup.file_id);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.apiFetchCalls, 0, "OAuth failure occurs before UrlFetchApp.fetch");
    assert.equal(h.readCount, 1);
    assert.equal(h.lockReleaseCount, 1);
    assert.equal(h.alerts.at(-1)[0], "GitHub · запись не начиналась");
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer releases script lock when update result is uncertain", () => {
  const h = configureInstallerHarness("YES", "update-uncertain");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "UPDATE_RESULT_UNCERTAIN");
    assert.ok(Number.isFinite(result.timings_ms.projects_update_content));
    assert.equal(h.updateCalls, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer releases script lock when post-write read-back is unavailable", () => {
  const h = configureInstallerHarness("YES", "readback-unavailable");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "POST_WRITE_VERIFICATION_UNAVAILABLE");
    assert.equal(result.write_performed, true);
    assert.equal(result.backup.file_id, h.backup.file_id);
    assert.match(result.backup.url, /backup-file-123456/);
    assert.equal(h.updateCalls, 1, "do not retry or automatically roll back");
    assert.equal(h.readCount, 2, "one pre-write guard read and one failed post-write read");
    assert.equal(h.metadataWriteCalls, 0, "success metadata must not be persisted before verification");
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 1);
    assert.equal(h.alerts.at(-1)[0], "GitHub · не удалось проверить результат");
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer classifies uncertain update result and does not retry", () => {
  const h = configureInstallerHarness("YES", "update-uncertain");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "UPDATE_RESULT_UNCERTAIN");
    assert.equal(result.write_performed, "UNKNOWN");
    assert.equal(h.updateCalls, 1);
    assert.equal(h.readCount, 1);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer distinguishes accepted write with unavailable post-write read-back", () => {
  const h = configureInstallerHarness("YES", "readback-unavailable");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "POST_WRITE_VERIFICATION_UNAVAILABLE");
    assert.equal(result.write_performed, true);
    assert.equal(h.updateCalls, 1);
    assert.equal(h.readCount, 2);
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("installer distinguishes accepted write with mismatched post-write files", () => {
  const h = configureInstallerHarness("YES", "readback-mismatch");
  try {
    const result = vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context);
    assert.equal(result.status, "POST_WRITE_VERIFICATION_FAILED");
    assert.equal(result.write_performed, true);
    assert.equal(result.backup.file_id, h.backup.file_id);
    assert.match(result.backup.url, /backup-file-123456/);
    assert.match(result.error, /отличается от подготовленного/);
    assert.equal(h.updateCalls, 1, "do not retry or automatically roll back");
    assert.equal(h.readCount, 2);
    assert.equal(h.metadataWriteCalls, 0, "success metadata must not be persisted for mismatched content");
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockReleaseCount, 1);
    assert.equal(h.alerts.at(-1)[0], "GitHub · требуется проверка");
  } finally {
    for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

function configureRollbackHarness(answer, outcome) {
  const currentFiles = [installFile("Code", "SERVER_JS", "function current() {}\n"), installFile("appsscript", "JSON", '{"timeZone":"Europe/Moscow"}')];
  const baseline = { script_id: "script-123", content: { files: currentFiles } };
  const oldProject = { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function old() {}\n"), installFile("appsscript", "JSON", '{"timeZone":"UTC"}')] } };
  const selectedEnvelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(oldProject) + ", 'sheet-123', '2026-11-27T00:00:00.000Z')", context);
  const currentEnvelope = vm.runInContext("di3BuildAppsScriptSourceBackupEnvelope_(" + JSON.stringify(baseline) + ", 'sheet-123', '2026-11-28T00:00:00.000Z')", context);
  let readCount = 0, updateCalls = 0, alerts = [], selectedBackupReadCount = 0,
    selectedBackupMode = "normal", lockAcquireCount = 0, lockReleaseCount = 0, lockWaitMs = null;
  context.SpreadsheetApp = { getUi: () => ({
    Button: { OK: "OK", CANCEL: "CANCEL", YES: "YES", NO: "NO" },
    ButtonSet: { OK_CANCEL: "OK_CANCEL", YES_NO: "YES_NO", OK: "OK" },
    prompt: () => ({ getSelectedButton: () => "OK", getResponseText: () => "selected-backup-123456" }),
    alert: (...args) => { alerts.push(args); return answer; }
  }) };
  context.di3GetAppsScriptProjectContent = () => {
    readCount++;
    if (outcome === "concurrent-change" && readCount >= 2) return { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function concurrentEdit() {}\\n"), currentFiles[1]] } };
    if (outcome === "readback-unavailable" && readCount >= 3) throw new Error("rollback read-back unavailable");
    if (outcome === "readback-mismatch" && readCount >= 3) return { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function wrong() {}\n"), currentFiles[1]] } };
    if (outcome === "restore-expected" && readCount >= 3) return { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function old() {}\n"), installFile("appsscript", "JSON", '{"timeZone":"Europe/Moscow"}')] } };
    if (readCount >= 3) return { script_id: "script-123", content: { files: [installFile("Code", "SERVER_JS", "function old() {}\n"), installFile("appsscript", "JSON", '{"timeZone":"Europe/Moscow"}')] } };
    return baseline;
  };
  context.di3ReadVerifiedRollbackBackup_ = () => {
    selectedBackupReadCount++;
    if (selectedBackupMode === "deleted-after-confirmation" && selectedBackupReadCount >= 2) {
      throw new Error("selected source backup not found");
    }
    return { file_id: "selected-backup-123456", file_name: "DI3_SOURCE_BACKUP_old.json",
      created_at_utc: "2026-11-27T00:00:00Z", envelope: selectedEnvelope,
      payload_sha256: selectedBackupMode === "changed-after-confirmation" && selectedBackupReadCount >= 2
        ? "f".repeat(64) : selectedEnvelope.payload_sha256,
      verification:{script_id:"script-123"}, url: "https://drive.google.com/selected" };
  };
  context.di3CreateAppsScriptSourceBackup = () => ({ status: "VERIFIED", file_id: "current-backup-123456", file_name: "DI3_SOURCE_BACKUP_current.json" });
  context.di3ReadAndVerifyInstallBackup = () => ({ file_id: "current-backup-123456", file_name: "DI3_SOURCE_BACKUP_current.json", url: "https://drive.google.com/current" });
  context.di3UpdateAppsScriptProjectContent = () => { updateCalls++; if (outcome === "update-uncertain") throw new Error("simulated rollback transport timeout"); return { updateTime: "2026-11-28T00:00:00Z" }; };
  context.PropertiesService = { getScriptProperties: () => ({ deleteProperty: () => {} }) };
  context.LockService = { getScriptLock: () => ({
    tryLock: (waitMs) => { lockAcquireCount++; lockWaitMs = waitMs; return outcome !== "lock-busy"; },
    releaseLock: () => { lockReleaseCount++; }
  }) };
  return { get readCount() { return readCount; }, get updateCalls() { return updateCalls; },
    get selectedBackupReadCount() { return selectedBackupReadCount; },
    get lockAcquireCount() { return lockAcquireCount; }, get lockReleaseCount() { return lockReleaseCount; }, get lockWaitMs() { return lockWaitMs; },
    set selectedBackupMode(value) { selectedBackupMode = value; }, alerts };
}

test("rollback does not write when the shared script lock is already held", () => {
  const h = configureRollbackHarness("YES", "lock-busy");
  try {
    const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context);
    assert.equal(result.status, "LOCK_NOT_ACQUIRED");
    assert.equal(result.write_performed, false);
    assert.equal(h.updateCalls, 0);
    assert.equal(h.selectedBackupReadCount, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 0);
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("rollback releases the shared script lock after verified restore", () => {
  const h = configureRollbackHarness("YES", "restore-expected");
  try {
    const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context);
    assert.equal(result.status, "ROLLED_BACK_AND_VERIFIED");
    assert.equal(h.updateCalls, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("rollback NO cancellation never calls updateContent", () => {
  const h = configureRollbackHarness("NO", "normal");
  try { const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context); assert.equal(result.status, "CANCELLED"); assert.equal(result.write_performed, false); assert.equal(h.updateCalls, 0); assert.equal(h.readCount, 1); assert.equal(h.lockAcquireCount, 0); assert.equal(h.lockReleaseCount, 0); }
  finally { for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("rollback releases the shared script lock when update result is uncertain", () => {
  const h = configureRollbackHarness("YES", "update-uncertain");
  try {
    const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context);
    assert.equal(result.status, "ROLLBACK_RESULT_UNCERTAIN");
    assert.equal(h.updateCalls, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("rollback releases the shared script lock when post-write read-back is unavailable", () => {
  const h = configureRollbackHarness("YES", "readback-unavailable");
  try {
    const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context);
    assert.equal(result.status, "ROLLBACK_VERIFICATION_UNAVAILABLE");
    assert.equal(h.updateCalls, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000);
    assert.equal(h.lockReleaseCount, 1);
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("rollback classifies uncertain update and does not retry", () => {
  const h = configureRollbackHarness("YES", "update-uncertain");
  try { const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context); assert.equal(result.status, "ROLLBACK_RESULT_UNCERTAIN"); assert.equal(result.write_performed, "UNKNOWN"); assert.equal(h.updateCalls, 1); assert.equal(h.readCount, 2); }
  finally { for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("rollback distinguishes unavailable post-write verification", () => {
  const h = configureRollbackHarness("YES", "readback-unavailable");
  try { const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context); assert.equal(result.status, "ROLLBACK_VERIFICATION_UNAVAILABLE"); assert.equal(result.write_performed, true); assert.equal(h.updateCalls, 1); assert.equal(h.readCount, 3); }
  finally { for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("rollback distinguishes mismatched post-write file set", () => {
  const h = configureRollbackHarness("YES", "readback-mismatch");
  try { const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context); assert.equal(result.status, "ROLLBACK_VERIFICATION_FAILED"); assert.equal(result.write_performed, true); assert.match(result.error, /отличается от подготовленного/); assert.equal(h.updateCalls, 1); assert.equal(h.readCount, 3); }
  finally { for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("installer final fingerprint guard blocks concurrent project edits and releases lock", () => {
  const h = configureInstallerHarness("YES", "concurrent-change");
  try {
    assert.throws(() => vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context), /проект изменился после подтверждения/);
    assert.equal(h.updateCalls, 0); assert.equal(h.readCount, 1);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000); assert.equal(h.lockReleaseCount, 1);
  } finally { for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("rollback final fingerprint guard blocks concurrent project edits and releases lock", () => {
  const h = configureRollbackHarness("YES", "concurrent-change");
  try {
    assert.throws(() => vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context), /проект изменился после создания резервной копии/);
    assert.equal(h.updateCalls, 0); assert.equal(h.readCount, 2);
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockWaitMs, 1000); assert.equal(h.lockReleaseCount, 1);
  } finally { for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("installer rejects Drive backup metadata that differs from verified payload", () => {
  const h = configureInstallerHarness("NO", "metadata-mismatch");
  try { assert.throws(() => vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context), /метаданные Drive source backup не совпадают/i); assert.equal(h.updateCalls, 0); }
  finally { for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "di3GetBackupFolder", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("installer rejects source backup moved outside configured backup folder", () => {
  const h = configureInstallerHarness("NO", "wrong-folder");
  try { assert.throws(() => vm.runInContext("di3InstallLatestGitHubReleaseWithConfirmation()", context), /находится вне папки резервных копий/); assert.equal(h.updateCalls, 0); }
  finally { for (const key of ["di3PrepareGitHubInstallPreview", "di3GetAppsScriptProjectContent", "di3CreateAppsScriptSourceBackup", "DriveApp", "di3GetBackupFolder", "SpreadsheetApp", "di3GetGitHubInstallCompatibilityReport", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key]; }
});

test("rollback reopens the selected backup after YES before updateContent", () => {
  const h = configureRollbackHarness("YES", "restore-expected");
  try {
    const result = vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context);
    assert.equal(result.status, "ROLLED_BACK_AND_VERIFIED");
    assert.equal(h.selectedBackupReadCount, 2);
    assert.equal(h.updateCalls, 1);
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("rollback fails closed if selected backup changes after YES and before updateContent", () => {
  const h = configureRollbackHarness("YES", "normal");
  h.selectedBackupMode = "changed-after-confirmation";
  try {
    assert.throws(() => vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context),
      /резервная копия изменилась после подтверждения/);
    assert.equal(h.selectedBackupReadCount, 2);
    assert.equal(h.updateCalls, 0, "never write from a changed backup");
    assert.equal(h.lockAcquireCount, 1);
    assert.equal(h.lockReleaseCount, 1, "release lock on fail-closed exit");
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});

test("rollback fails closed if selected backup becomes unavailable after YES", () => {
  const h = configureRollbackHarness("YES", "normal");
  h.selectedBackupMode = "deleted-after-confirmation";
  try {
    assert.throws(() => vm.runInContext("di3RollbackAppsScriptCodeWithConfirmation()", context), /selected source backup not found/);
    assert.equal(h.selectedBackupReadCount, 2);
    assert.equal(h.updateCalls, 0);
  } finally {
    for (const key of ["SpreadsheetApp", "di3GetAppsScriptProjectContent", "di3ReadVerifiedRollbackBackup_", "di3CreateAppsScriptSourceBackup", "di3ReadAndVerifyInstallBackup", "di3UpdateAppsScriptProjectContent", "PropertiesService", "LockService", "ScriptApp", "UrlFetchApp"]) delete context[key];
  }
});


test("validates safe GitHub branch names and rejects unsafe refs", () => {
  assert.equal(vm.runInContext("di3ValidateGitHubBranchName_('feature/my-change')", context), "feature/my-change");
  assert.equal(vm.runInContext("di3ValidateGitHubBranchName_('release/v4.1')", context), "release/v4.1");
  assert.equal(vm.runInContext("di3ValidateGitHubBranchName_('main')", context), "main");
  assert.equal(vm.runInContext("di3ValidateGitHubBranchName_('bugfix/branch-selector')", context), "bugfix/branch-selector");
  assert.throws(() => vm.runInContext("di3ValidateGitHubBranchName_('feature/.hidden')", context), /Недопустимое имя GitHub-ветки/);
  assert.throws(() => vm.runInContext("di3ValidateGitHubBranchName_('feature/../main')", context), /Недопустимое имя GitHub-ветки/);
  assert.throws(() => vm.runInContext("di3ValidateGitHubBranchName_('feature//nested')", context), /Недопустимое имя GitHub-ветки/);
  assert.throws(() => vm.runInContext("di3ValidateGitHubBranchName_('feature/branch.lock')", context), /Недопустимое имя GitHub-ветки/);
});

test("builds a branch manifest pinned to one immutable commit and validates it", () => {
  const branch = "feature/branch-test";
  const commit = "b".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });\n',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;\n",
    "src/apps_script/01_Module.gs": "function alpha() { return 1; }\n"
  };
  const tree = Object.entries(sources).map(([path, source]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(source),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex")
  }));
  const manifest = vm.runInContext(
    "di3BuildGitHubBranchManifestFromSources_(" + JSON.stringify(branch) + "," +
      JSON.stringify(commit) + "," + JSON.stringify(tree) + "," + JSON.stringify(sources) + ")",
    context
  );
  assert.equal(manifest.release_channel, "branch");
  assert.equal(manifest.source_branch, branch);
  assert.equal(manifest.git_commit, commit);
  assert.equal(manifest.git_tag, "branch:" + branch + "@" + commit.slice(0, 12));
  assert.equal(manifest.target_schema_version, 4);
  assert.equal(manifest.application_time_zone, "Europe/Moscow");
  assert.ok(manifest.files.every(file => file.raw_url.includes("/" + commit + "/src/apps_script/")));
  const checked = vm.runInContext(
    "di3ValidateGitHubReleaseManifest_(" + JSON.stringify(manifest) + "," + JSON.stringify(manifest.git_tag) + ")",
    context
  );
  assert.equal(checked.status, "VALID");
  assert.equal(checked.file_count, 3);
});

test("branch manifest rejects unsafe branch metadata and a mismatched commit tag", () => {
  const manifest = {
    format: "dots-inventory-release/v1", git_tag: "branch:feature/work@cccccccccccc",
    release_channel: "branch", source_branch: "feature/../work", git_commit: "c".repeat(40),
    target_schema_version: 4, application_time_zone: "Europe/Moscow", minimum_updater_version: "0.2.0",
    manifest_policy: "PRESERVE_TARGET_PROJECT_MANIFEST", source_policy: "PINNED_COMMIT_RAW_FILES",
    files: [{ name: "01_Module.gs", type: "SERVER_JS", source_path: "src/apps_script/01_Module.gs",
      raw_url: "https://raw.githubusercontent.com/brusvv/dots_inventory-/" + "c".repeat(40) + "/src/apps_script/01_Module.gs",
      size_bytes: 1, sha256: "d".repeat(64) }]
  };
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(manifest) + "," + JSON.stringify(manifest.git_tag) + ")", context), /Недопустимое имя GitHub-ветки/);
  manifest.source_branch = "feature/work";
  manifest.git_tag = "branch:feature/work@000000000000";
  assert.throws(() => vm.runInContext("di3ValidateGitHubReleaseManifest_(" + JSON.stringify(manifest) + "," + JSON.stringify(manifest.git_tag) + ")", context), /привязан к точному commit SHA/);
});

test("selected branch fails closed when its immutable commit SHA is missing", () => {
  context.PropertiesService = { getScriptProperties: () => ({
    getProperty: key => key === "DI3_GITHUB_SELECTED_BRANCH" ? "feature/branch-test" : null
  }) };
  try {
    assert.throws(() => vm.runInContext("di3GetSelectedGitHubBranchSelection_()", context),
      /не сохранён полный commit SHA/);
  } finally {
    delete context.PropertiesService;
  }
});

test("update checks and install Preview resolve the current branch HEAD instead of the old selection pin", () => {
  const oldSelectedCommit = "9".repeat(40);
  const currentHead = "a".repeat(40);
  const stored = { DI3_GITHUB_SELECTED_BRANCH: "feature/branch-test", DI3_GITHUB_SELECTED_COMMIT: oldSelectedCommit };
  let resolvedCommit = null;
  context.PropertiesService = { getScriptProperties: () => ({
    getProperty: key => stored[key] || null,
    setProperty: (key, value) => { stored[key] = value; }
  }) };
  context.di3GetGitHubBranchManifest_ = (branch, commit) => {
    resolvedCommit = commit;
    return { status: "READY", manifest: { git_commit: currentHead }, selected: branch };
  };
  try {
    const result = vm.runInContext("di3GetLatestGitHubReleaseManifest_()", context);
    assert.equal(result.status, "READY");
    assert.equal(result.selected, "feature/branch-test");
    assert.equal(resolvedCommit, null, "null pin forces a fresh /branches/{branch} HEAD lookup");
    assert.equal(stored.DI3_GITHUB_SELECTED_COMMIT, currentHead, "successful validation refreshes the stored commit");
  } finally {
    delete context.PropertiesService;
    delete context.di3GetGitHubBranchManifest_;
  }
});

test("final branch guard rejects a moved HEAD and accepts the exact Preview commit", () => {
  const branch = "feature/branch-test";
  const expected = "b".repeat(40);
  const moved = "c".repeat(40);
  let head = moved;
  const originalConfig = context.di3GetGitHubDeploymentConfig;
  context.di3GetGitHubDeploymentConfig = () => ({ repository: "brusvv/dots_inventory-", release_channel: "stable" });
  context.PropertiesService = { getScriptProperties: () => ({
    getProperty: key => key === "DI3_GITHUB_SELECTED_BRANCH" ? branch :
      (key === "DI3_GITHUB_SELECTED_COMMIT" ? expected : null)
  }) };
  context.di3FetchGitHubJson = () => ({ status: "OK", data: { name: branch, commit: { sha: head } } });
  try {
    assert.throws(() => vm.runInContext(
      "di3AssertGitHubBranchHeadUnchanged_(" + JSON.stringify(branch) + "," + JSON.stringify(expected) + ")", context
    ), /обновилась после Preview/);
    head = expected;
    const result = vm.runInContext(
      "di3AssertGitHubBranchHeadUnchanged_(" + JSON.stringify(branch) + "," + JSON.stringify(expected) + ")", context
    );
    assert.equal(result.status, "UNCHANGED");
    assert.equal(result.commit, expected);
  } finally {
    delete context.PropertiesService;
    context.di3GetGitHubDeploymentConfig = originalConfig;
    delete context.di3FetchGitHubJson;
  }
});

test("branch Git tree preflight rejects symlinks and oversized source sets before fetching", () => {
  const valid = {
    path: "src/apps_script/01_Module.gs", type: "blob", mode: "100644",
    size: 10, sha: "a".repeat(40)
  };
  assert.equal(vm.runInContext(
    "di3ValidateGitHubBranchTreeEntries_(" + JSON.stringify([valid, { path: "README.md", type: "blob" }]) + ").length",
    context
  ), 1);
  const symlink = { ...valid, mode: "120000" };
  assert.throws(() => vm.runInContext(
    "di3ValidateGitHubBranchTreeEntries_(" + JSON.stringify([symlink]) + ")",
    context
  ), /разрешены только обычные файлы/);
  const tooMany = Array.from({ length: 201 }, (_, i) => ({
    path: "src/apps_script/" + String(i).padStart(3, "0") + ".gs",
    type: "blob", mode: "100644", size: 1, sha: "b".repeat(40)
  }));
  assert.throws(() => vm.runInContext(
    "di3ValidateGitHubBranchTreeEntries_(" + JSON.stringify(tooMany) + ")",
    context
  ), /от 1 до 200/);
  const tooLarge = [{ ...valid, size: 10000001 }];
  assert.throws(() => vm.runInContext(
    "di3ValidateGitHubBranchTreeEntries_(" + JSON.stringify(tooLarge) + ")",
    context
  ), /превышает 10 MB/);
});

test("branch manifest rejects symlink-mode Apps Script entries", () => {
  const branch = "feature/symlink-source";
  const commit = "d".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;"
  };
  const tree = Object.entries(sources).map(([path, content]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(content),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(content) + String.fromCharCode(0) + content, "utf8").digest("hex")
  }));
  tree[0].mode = "120000";
  assert.throws(() => vm.runInContext(
    "di3BuildGitHubBranchManifestFromSources_(" + JSON.stringify(branch) + "," +
      JSON.stringify(commit) + "," + JSON.stringify(tree) + "," + JSON.stringify(sources) + ")",
    context
  ), /не является обычным файлом Apps Script/);
});

test("rejects branch source content that does not match its Git blob SHA", () => {
  const branch = "feature/blob-integrity";
  const commit = "e".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": "var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: \"Europe/Moscow\" });",
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;"
  };
  const tree = Object.entries(sources).map(([path, source]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(source),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex")
  }));
  tree[0].sha = "f".repeat(40);
  assert.throws(() => vm.runInContext(
    "di3BuildGitHubBranchManifestFromSources_(" + JSON.stringify(branch) + "," +
      JSON.stringify(commit) + "," + JSON.stringify(tree) + "," + JSON.stringify(sources) + ")",
    context
  ), /Git blob SHA-1/);
});

test("branch-selector-capable source cannot replace only part of the updater module set", () => {
  const branch = "feature/partial-updater";
  const commit = "c".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;",
    "src/apps_script/43_DI3_GitHubDeploymentManager.gs":
      'var DI3_GITHUB_UPDATER_VERSION = "0.3.0"; function di3SelectGitHubSourceBranch() {}',
    "src/apps_script/44_DI3_GitHubInstallPreview.gs": "function preview() {}",
    "src/apps_script/45_DI3_GitHubConfirmedInstaller.gs": "function install() {}"
  };
  const tree = Object.entries(sources).map(([path, source]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(source),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex")
  }));
  assert.throws(() => vm.runInContext(
    "di3BuildGitHubBranchManifestFromSources_(" + JSON.stringify(branch) + "," +
      JSON.stringify(commit) + "," + JSON.stringify(tree) + "," + JSON.stringify(sources) + ")",
    context
  ), /полный согласованный набор updater-модулей/);
});

test("loads paginated GitHub branch lists beyond the first 100 entries", () => {
  const requested = [];
  context.di3FetchGitHubJson = url => {
    requested.push(url);
    const pageMatch = String(url).match(/[?&]page=(\d+)/);
    const page = pageMatch ? Number(pageMatch[1]) : 0;
    if (page === 1) return { status: "OK", data: Array.from({ length: 100 }, (_, i) => ({ name: "branch-" + i })) };
    if (page === 2) return { status: "OK", data: [{ name: "feature/paginated" }, { name: "feature/../unsafe" }] };
    throw new Error("Unexpected page " + page);
  };
  try {
    const names = Array.from(vm.runInContext("di3GetGitHubBranchNames_()", context));
    assert.equal(names.length, 101);
    assert.ok(names.includes("feature/paginated"));
    assert.ok(!names.includes("feature/../unsafe"));
    assert.equal(requested.length, 2);
    assert.ok(requested[0].endsWith("?per_page=100&page=1"));
    assert.ok(requested[1].endsWith("?per_page=100&page=2"));
  } finally {
    delete context.di3FetchGitHubJson;
  }
});

test("fails closed when GitHub branch count exceeds the 1,000-entry selector limit", () => {
  let requestedPages = 0;
  context.di3FetchGitHubJson = url => {
    const pageMatch = String(url).match(/[?&]page=(\d+)/);
    const page = pageMatch ? Number(pageMatch[1]) : 0;
    requestedPages++;
    if (page >= 1 && page <= 10) {
      return { status: "OK", data: Array.from({ length: 100 }, (_, i) => ({ name: "branch-" + page + "-" + i })) };
    }
    if (page === 11) return { status: "OK", data: [{ name: "branch-overflow" }] };
    throw new Error("Unexpected page " + page);
  };
  try {
    assert.throws(() => vm.runInContext("di3GetGitHubBranchNames_()", context), /более 1 000 веток/);
    assert.equal(requestedPages, 11);
  } finally {
    delete context.di3FetchGitHubJson;
  }
});

test("branch selector persists older and unknown updater sources with a warning; reset restores channel", () => {
  const stored = {};
  const commit = "6".repeat(40);
  const alerts = [];
  const originalConfig = context.di3GetGitHubDeploymentConfig;
  context.di3GetGitHubDeploymentConfig = () => ({ repository: "brusvv/dots_inventory-", release_channel: "stable" });
  let compatibility = { updater_version: "0.2.9", updater_compatibility: "OLDER" };
  const ui = {
    ButtonSet: { OK_CANCEL: "OK_CANCEL", OK: "OK" },
    Button: { OK: "OK", CANCEL: "CANCEL" },
    prompt: () => ({ getSelectedButton: () => "OK", getResponseText: () => "main" }),
    alert: (...args) => alerts.push(args)
  };
  context.SpreadsheetApp = { getUi: () => ui };
  context.PropertiesService = { getScriptProperties: () => ({
    getProperty: key => stored[key] || null,
    setProperties: values => Object.assign(stored, values),
    deleteProperty: key => { delete stored[key]; }
  }) };
  context.di3FetchGitHubJson = () => ({ status: "OK", data: [{ name: "main" }, { name: "bugfix/test" }] });
  context.di3GetGitHubBranchMetadata_ = branch => ({
    status: "READY", branch, commit, target_schema_version: 4, application_time_zone: "Europe/Moscow",
    metadata_file_count: 3, tree_file_count: 20,
    updater_version: compatibility.updater_version,
    updater_compatibility: compatibility.updater_compatibility
  });
  try {
    const selectedOlder = vm.runInContext("di3SelectGitHubSourceBranch()", context);
    assert.equal(selectedOlder.status, "SELECTED");
    assert.equal(selectedOlder.branch, "main");
    assert.equal(selectedOlder.commit, commit);
    assert.equal(stored.DI3_GITHUB_SELECTED_BRANCH, "main");
    assert.equal(stored.DI3_GITHUB_SELECTED_COMMIT, commit);
    assert.ok(alerts.some(args => String(args[1]).includes("старее установленного")));

    compatibility = { updater_version: "", updater_compatibility: "UNKNOWN" };
    const selectedUnknown = vm.runInContext("di3SelectGitHubSourceBranch()", context);
    assert.equal(selectedUnknown.status, "SELECTED");
    assert.equal(stored.DI3_GITHUB_SELECTED_BRANCH, "main");
    assert.equal(stored.DI3_GITHUB_SELECTED_COMMIT, commit);
    assert.ok(alerts.some(args => String(args[1]).includes("неизвестную версию")));

    const cleared = vm.runInContext("di3ClearGitHubSourceBranchSelection()", context);
    assert.equal(cleared.status, "CLEARED");
    assert.equal(stored.DI3_GITHUB_SELECTED_BRANCH, undefined);
    assert.equal(stored.DI3_GITHUB_SELECTED_COMMIT, undefined);
  } finally {
    delete context.SpreadsheetApp;
    delete context.PropertiesService;
    delete context.di3FetchGitHubJson;
    delete context.di3GetGitHubBranchManifest_;
    delete context.di3GetGitHubBranchMetadata_;
    context.di3GetGitHubDeploymentConfig = originalConfig;
  }
});

test("resolves a branch to one pinned commit and preflights the Git tree before raw downloads", () => {
  const branch = "feature/api-test";
  const commit = "7".repeat(40);
  const treeSha = "8".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });\n',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;\n",
    "src/apps_script/01_Module.gs": "function alpha() { return 1; }\n"
  };
  const entries = Object.entries(sources).map(([path, source]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(source),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex")
  }));
  const apiCalls = [];
  let rawFetchCount = 0;
  context.di3FetchGitHubJson = url => {
    apiCalls.push(url);
    if (url.endsWith("/branches/" + encodeURIComponent(branch))) {
      return { status: "OK", data: { name: branch, commit: { sha: commit } } };
    }
    if (url.endsWith("/git/commits/" + commit)) {
      return { status: "OK", data: { sha: commit, tree: { sha: treeSha } } };
    }
    if (url.endsWith("/git/trees/" + treeSha + "?recursive=1")) {
      return { status: "OK", data: { tree: entries, truncated: false } };
    }
    throw new Error("Unexpected GitHub API URL: " + url);
  };
  context.UrlFetchApp = { fetch: url => {
    rawFetchCount++;
    const name = decodeURIComponent(String(url).split("/").pop());
    const source = sources["src/apps_script/" + name];
    if (source == null) throw new Error("Unexpected raw URL: " + url);
    return { getResponseCode: () => 200, getContentText: () => source };
  } };
  try {
    const result = vm.runInContext("di3GetGitHubBranchManifest_(" + JSON.stringify(branch) + ")", context);
    assert.equal(result.status, "READY");
    assert.equal(result.manifest.git_commit, commit);
    assert.equal(result.manifest.source_branch, branch);
    assert.equal(result.validation.status, "VALID");
    assert.equal(rawFetchCount, 3);
    assert.ok(apiCalls.some(url => url.endsWith("/branches/feature%2Fapi-test")));

    rawFetchCount = 0;
    const originalMode = entries[0].mode;
    entries[0].mode = "120000";
    assert.throws(() => vm.runInContext("di3GetGitHubBranchManifest_(" + JSON.stringify(branch) + ")", context),
      /разрешены только обычные файлы/);
    assert.equal(rawFetchCount, 0);
    entries[0].mode = originalMode;
  } finally {
    delete context.di3FetchGitHubJson;
    delete context.UrlFetchApp;
  }
});

test("a pinned branch snapshot never follows a later moving branch HEAD", () => {
  const branch = "feature/pinned-after-move";
  const pinnedCommit = "b".repeat(40);
  const movedHead = "c".repeat(40);
  const treeSha = "d".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;"
  };
  const entries = Object.entries(sources).map(([path, source]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(source),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex")
  }));
  const apiCalls = [];
  context.di3FetchGitHubJson = url => {
    apiCalls.push(url);
    if (url.endsWith("/git/commits/" + pinnedCommit)) {
      return { status: "OK", data: { sha: pinnedCommit, tree: { sha: treeSha } } };
    }
    if (url.includes("/branches/")) {
      return { status: "OK", data: { name: branch, commit: { sha: movedHead } } };
    }
    if (url.endsWith("/git/trees/" + treeSha + "?recursive=1")) {
      return { status: "OK", data: { tree: entries, truncated: false } };
    }
    throw new Error("Unexpected GitHub API URL: " + url);
  };
  context.UrlFetchApp = { fetch: url => {
    const name = decodeURIComponent(String(url).split("/").pop());
    const source = sources["src/apps_script/" + name];
    if (source == null) throw new Error("Unexpected raw URL: " + url);
    return { getResponseCode: () => 200, getContentText: () => source };
  } };
  try {
    const result = vm.runInContext("di3GetGitHubBranchManifest_(" +
      JSON.stringify(branch) + "," + JSON.stringify(pinnedCommit) + ")", context);
    assert.equal(result.manifest.git_commit, pinnedCommit);
    assert.notEqual(result.manifest.git_commit, movedHead);
    assert.ok(apiCalls.some(url => url.endsWith("/git/commits/" + pinnedCommit)));
    assert.ok(!apiCalls.some(url => url.includes("/branches/")));
  } finally {
    delete context.di3FetchGitHubJson;
    delete context.UrlFetchApp;
  }
});

test("preserves installed updater modules for older branches without branch selector support", () => {
  const branch = "feature/older-business-change";
  const commit = "a".repeat(40);
  const sources = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;",
    "src/apps_script/43_DI3_GitHubDeploymentManager.gs": 'var DI3_GITHUB_UPDATER_VERSION = "0.1.0";',
    "src/apps_script/44_DI3_GitHubInstallPreview.gs": "function oldPreview() {}",
    "src/apps_script/45_DI3_GitHubConfirmedInstaller.gs": "function oldInstall() {}",
    "src/apps_script/46_DI3_GitHubCodeRollback.gs": "function oldRollback() {}"
  };
  const tree = Object.entries(sources).map(([path, source]) => ({
    path, type: "blob", mode: "100644", size: Buffer.byteLength(source),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex")
  }));
  const manifest = vm.runInContext(
    "di3BuildGitHubBranchManifestFromSources_(" + JSON.stringify(branch) + "," +
      JSON.stringify(commit) + "," + JSON.stringify(tree) + "," + JSON.stringify(sources) + ")",
    context
  );
  assert.ok(manifest.files.every(file => !/^4[3-6]_DI3_GitHub/.test(file.name)));
});

test("confirmed updateContent reports token, payload, HTTP and response timing without logging credentials", () => {
  const calls = [];
  context.ScriptApp = { getOAuthToken: () => "test-oauth-secret" };
  context.UrlFetchApp = {
    fetch: (url, options) => {
      calls.push({ url, options });
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ updateTime: "2026-12-02T00:00:00Z" }) };
    }
  };
  const logStart = loggerEntries.length;
  try {
    const result = vm.runInContext(
      "di3UpdateAppsScriptProjectContent('script-123',[{name:'Code',type:'SERVER_JS',source:'function ok() {}'}])",
      context
    );
    assert.equal(result.updateTime, "2026-12-02T00:00:00Z");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.method, "put");
    assert.equal(calls[0].options.followRedirects, false);
    const line = loggerEntries.slice(logStart).find(item => item.startsWith("DI3_APPS_SCRIPT_UPDATE_CONTENT_TIMING "));
    assert.ok(line, "write timing event must be emitted");
    const timing = JSON.parse(line.slice("DI3_APPS_SCRIPT_UPDATE_CONTENT_TIMING ".length));
    for (const key of ["oauth_token_ms", "payload_serialization_ms", "payload_size_measure_ms", "http_request_ms", "response_parse_ms", "total_ms", "payload_bytes"]) {
      assert.ok(Number(timing[key]) >= 0, key + " must be a non-negative timing/size");
    }
    assert.ok(!line.includes("test-oauth-secret"), "OAuth token must never appear in timing logs");
  } finally {
    delete context.ScriptApp;
    delete context.UrlFetchApp;
  }
});

test("parallel raw-source fetches are bounded to batches of 25 and preserve request order", () => {
  const batchSizes = [];
  context.UrlFetchApp = {
    fetchAll: requests => {
      batchSizes.push(requests.length);
      return requests.map(request => ({ url: request.url }));
    }
  };
  try {
    const requests = Array.from({ length: 61 }, (_, i) => ({ url: "https://raw.example/" + i }));
    const responses = Array.from(vm.runInContext(
      "di3FetchGitHubRawBatch_(" + JSON.stringify(requests) + ")", context
    ));
    assert.deepEqual(batchSizes, [25, 25, 11]);
    assert.equal(responses.length, 61);
    assert.equal(responses[0].url, requests[0].url);
    assert.equal(responses[60].url, requests[60].url);
    const timingRecords = loggerEntries.filter(line => line.startsWith("DI3_GITHUB_FETCH_BATCH_TIMING ")).slice(-3)
      .map(line => JSON.parse(line.slice("DI3_GITHUB_FETCH_BATCH_TIMING ".length)));
    assert.deepEqual(timingRecords.map(item => item.request_count), [25, 25, 11]);
    assert.deepEqual(timingRecords.map(item => item.batch_index), [1, 2, 3]);
    assert.ok(timingRecords.every(item => item.fetch_elapsed_ms >= 0 && item.response_count === item.request_count));
  } finally {
    delete context.UrlFetchApp;
  }
});

test("startup entry point is read-only and reports updater readiness", () => {
  const stored = {
    DI3_GITHUB_SELECTED_BRANCH: "feature/startup",
    DI3_GITHUB_SELECTED_COMMIT: "a".repeat(40),
    DI3_INSTALLED_RELEASE_TAG: "branch:feature/installed@bbbbbbbbbbbb",
    DI3_INSTALLED_RELEASE_COMMIT: "b".repeat(40),
    DI3_INSTALLED_RELEASE_BRANCH: "feature/installed"
  };
  const alerts = [];
  context.SpreadsheetApp = {
    getActiveSpreadsheet: () => ({ getId: () => "sheet-123" }),
    getUi: () => ({ alert: (...args) => alerts.push(args), ButtonSet: { OK: "OK" } })
  };
  context.ScriptApp = { getScriptId: () => "script-123" };
  context.PropertiesService = { getScriptProperties: () => ({
    getProperty: key => stored[key] || null,
    setProperty: () => { throw new Error("startup must not write properties"); },
    setProperties: () => { throw new Error("startup must not write properties"); },
    deleteProperty: () => { throw new Error("startup must not delete properties"); }
  }) };
  context.di3SelectGitHubSourceBranch = () => {};
  context.di3PrepareGitHubInstallPreview = () => {};
  context.di3InstallLatestGitHubReleaseWithConfirmation = () => {};
  try {
    const result = vm.runInContext("di3GitHubStartup()", context);
    assert.equal(result.status, "READY");
    assert.equal(result.script_id, "script-123");
    assert.equal(result.spreadsheet_id, "sheet-123");
    assert.equal(result.selected_branch, "feature/startup");
    assert.equal(result.selected_commit, "a".repeat(40));
    assert.equal(result.installed_release_tag, "branch:feature/installed@bbbbbbbbbbbb");
    assert.equal(result.installed_release_commit, "b".repeat(40));
    assert.equal(result.installed_release_branch, "feature/installed");
    assert.equal(result.installed_metadata_status, "AVAILABLE");
    assert.equal(alerts.length, 1);
    assert.match(String(alerts[0][1]), /Последняя установленная версия:/);
    assert.match(String(alerts[0][1]), /feature\/installed/);
    assert.match(String(alerts[0][1]), /bbbbbbbbbbbb/);
  } finally {
    delete context.SpreadsheetApp;
    delete context.ScriptApp;
    delete context.PropertiesService;
    delete context.di3SelectGitHubSourceBranch;
    delete context.di3PrepareGitHubInstallPreview;
    delete context.di3InstallLatestGitHubReleaseWithConfirmation;
  }
});

test("startup fails closed when updater modules are missing", () => {
  context.SpreadsheetApp = {
    getActiveSpreadsheet: () => ({ getId: () => "sheet-123" }),
    getUi: () => ({ alert: () => {}, ButtonSet: { OK: "OK" } })
  };
  context.ScriptApp = { getScriptId: () => "script-123" };
  context.PropertiesService = { getScriptProperties: () => ({ getProperty: () => null }) };
  context.di3SelectGitHubSourceBranch = undefined;
  context.di3PrepareGitHubInstallPreview = undefined;
  context.di3InstallLatestGitHubReleaseWithConfirmation = undefined;
  try {
    const result = vm.runInContext("di3GitHubStartup()", context);
    assert.equal(result.status, "UPDATER_MODULES_MISSING");
  } finally {
    delete context.SpreadsheetApp;
    delete context.ScriptApp;
    delete context.PropertiesService;
  }
});


test("confirmed installer preview suppresses only the redundant intermediate dialog", () => {
  // The earlier startup test removes its stubbed global; reload the real Preview module for this focused test.
  vm.runInContext(fs.readFileSync(path.join(root, "src/apps_script/github_updater", "43_DI3_GitHubSourceFingerprint.gs"), "utf8"), context, { filename: "43_DI3_GitHubSourceFingerprint.gs", timeout: 5000 });
  vm.runInContext(fs.readFileSync(path.join(root, "src/apps_script/github_updater", "44_DI3_GitHubInstallPreview.gs"), "utf8"), context, { filename: "44_DI3_GitHubInstallPreview.gs", timeout: 5000 });
  const originalRelease = context.di3GetLatestGitHubReleaseManifest_;
  const originalProject = context.di3GetAppsScriptProjectContent;
  const originalCompatibility = context.di3GetGitHubInstallCompatibilityReport;
  const originalBuilder = context.di3BuildGitHubInstallPreview_;
  const originalUi = context.SpreadsheetApp;
  const alerts = [];
  const manifest = {
    git_tag: "branch:feature/perf@123456789abc",
    git_commit: "1".repeat(40),
    release_channel: "branch",
    source_branch: "feature/perf",
    target_schema_version: 4,
    application_time_zone: "Europe/Moscow",
    files: [{ name: "01_Module.gs", size_bytes: 1, sha256: "a".repeat(64) }]
  };
  const projectFiles = [
    { name: "01_Module", type: "SERVER_JS", source: "x" },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ];
  context.di3GetLatestGitHubReleaseManifest_ = () => ({
    status: "READY", manifest, source_files: [{ name: "01_Module.gs", source: "x", size_bytes: 1 }],
    release: { tag_name: manifest.git_tag }
  });
  context.di3GetAppsScriptProjectContent = () => ({
    script_id: "script-test", content: { files: projectFiles }
  });
  context.di3GetGitHubInstallCompatibilityReport = () => ({ status: "READY", issues: [] });
  context.di3BuildGitHubInstallPreview_ = () => ({
    status: "PREVIEW_READY", release_tag: manifest.git_tag, commit: manifest.git_commit,
    release_channel: "branch", source_branch: "feature/perf", target_schema_version: 4,
    target_time_zone: "Europe/Moscow", summary: {
      target_file_count: 2, added: 0, changed: 0, unchanged: 1,
      preserved_unmanaged: 0, preserved_non_server: 1
    },
    diff: { added: [], changed: [], unchanged: ["01_Module.gs"] }
  });
  context.SpreadsheetApp = { getUi: () => ({
    alert: (...args) => alerts.push(args), ButtonSet: { OK: "OK" }
  }) };
  try {
    const quiet = vm.runInContext("di3PrepareGitHubInstallPreview({ suppressUi: true })", context);
    assert.equal(quiet.status, "PREVIEW_READY");
    assert.equal(alerts.length, 0, "installer's internal preview must not show a blocking alert");
    const standalone = vm.runInContext("di3PrepareGitHubInstallPreview()", context);
    assert.equal(standalone.status, "PREVIEW_READY");
    assert.equal(alerts.length, 1, "standalone Preview must retain its informational alert");
    const installerSource = fs.readFileSync(path.join(root, "src/apps_script/github_updater", "45_DI3_GitHubConfirmedInstaller.gs"), "utf8");
    assert.match(installerSource, /di3PrepareGitHubInstallPreview\(\{\s*suppressUi:\s*true\s*\}\)/);
  } finally {
    context.di3GetLatestGitHubReleaseManifest_ = originalRelease;
    context.di3GetAppsScriptProjectContent = originalProject;
    context.di3GetGitHubInstallCompatibilityReport = originalCompatibility;
    context.di3BuildGitHubInstallPreview_ = originalBuilder;
    if (originalUi === undefined) delete context.SpreadsheetApp;
    else context.SpreadsheetApp = originalUi;
  }
});


test("fast branch tree diff compares local Git blob SHA-1 without remote source manifests", () => {
  const sources = {
    "01_unchanged.gs": "function unchanged() { return 1; }",
    "02_changed.gs": "function changed() { return 2; }"
  };
  const gitBlob = source => crypto.createHash("sha1")
    .update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex");
  const tree = [
    { path: "src/apps_script/01_unchanged.gs", type: "blob", mode: "100644",
      size: Buffer.byteLength(sources["01_unchanged.gs"]), sha: gitBlob(sources["01_unchanged.gs"]) },
    { path: "src/apps_script/02_changed.gs", type: "blob", mode: "100644",
      size: Buffer.byteLength("function changed() { return 3; }"), sha: gitBlob("function changed() { return 3; }") },
    { path: "src/apps_script/03_added.gs", type: "blob", mode: "100644",
      size: Buffer.byteLength("function added() {}"), sha: gitBlob("function added() {}") }
  ];
  context.di3GitBlobSha1Hex_ = gitBlob;
  context.di3NormalizeAppsScriptApiFileName = file => file.type === "SERVER_JS" && !/\\.gs$/i.test(file.name) ? file.name + ".gs" : file.name;
  context.Utilities = { newBlob: value => ({ getBytes: () => Buffer.from(String(value), "utf8") }) };
  try {
    const projectFiles = [
      { name: "01_unchanged", type: "SERVER_JS", source: sources["01_unchanged.gs"] },
      { name: "02_changed", type: "SERVER_JS", source: sources["02_changed.gs"] },
      { name: "99_local_extra", type: "SERVER_JS", source: "function localExtra() {}" },
      { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
    ];
    const diff = vm.runInContext(
      "di3BuildGitHubBranchTreeDiff(" + JSON.stringify(tree) + "," + JSON.stringify(projectFiles) + ")",
      context
    );
    assert.deepEqual(Array.from(diff.added), ["03_added.gs"]);
    assert.deepEqual(Array.from(diff.changed, item => item.name), ["02_changed.gs"]);
    assert.deepEqual(Array.from(diff.unchanged), ["01_unchanged.gs"]);
    assert.deepEqual(Array.from(diff.preserved_unmanaged_server_js), ["99_local_extra.gs"]);
    assert.equal(diff.manifest_preserved, true);
    assert.equal(diff.summary.release_files, 3);
  } finally {
    delete context.di3GitBlobSha1Hex_;
    delete context.di3NormalizeAppsScriptApiFileName;
    delete context.Utilities;
  }
});

test("manifest builder initializes updater directory before branch-selector detection", () => {
  const selectorPath = path.join(root, "src/apps_script/github_updater/43_DI3_GitHubBranchSelector.gs");
  const source = fs.readFileSync(selectorPath, "utf8");
  const builderStart = source.indexOf("function di3BuildGitHubBranchManifestFromSources_");
  const directoryInit = source.indexOf("var updaterDirectory =", builderStart);
  const capabilityCheck = source.indexOf("var branchSelectorCapable =", builderStart);
  assert.ok(builderStart >= 0 && directoryInit > builderStart && capabilityCheck > directoryInit,
    "updaterDirectory must be initialized before selector capability detection");
});

test("branch selector capability is detected from the dedicated selector module", () => {
  const sources = {
    "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs": "function deploymentManager() {}",
    "src/apps_script/github_updater/43_DI3_GitHubBranchSelector.gs": "function di3SelectGitHubSourceBranch() {}"
  };
  assert.equal(vm.runInContext(
    "di3IsGitHubBranchSelectorCapable_(" + JSON.stringify(sources) +
      ", 'src/apps_script/github_updater/', " +
      JSON.stringify(sources["src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs"]) + ")",
    context
  ), true);
  assert.equal(vm.runInContext(
    "di3IsGitHubBranchSelectorCapable_({}, 'src/apps_script/github_updater/', 'function legacy() {}')",
    context
  ), false);
});

test("legacy branch update check excludes updater files preserved by Preview", () => {
  const names = [
    "01_App.gs",
    "43_DI3_GitHubDeploymentManager.gs",
    "44_DI3_GitHubInstallPreview.gs",
    "45_DI3_GitHubConfirmedInstaller.gs",
    "46_DI3_GitHubCodeRollback.gs",
    "43_DI3_GitHubSourceBackup.gs"
  ];
  const entries = names.map(name => ({ path: "src/apps_script/" + name, type: "blob" }));
  const legacy = vm.runInContext(
    "di3GetGitHubBranchComparableTreeEntries_(" + JSON.stringify(entries) + ", false)", context
  );
  assert.deepEqual(Array.from(legacy, entry => entry.path), ["src/apps_script/01_App.gs"]);
  const current = vm.runInContext(
    "di3GetGitHubBranchComparableTreeEntries_(" + JSON.stringify(entries) + ", true)", context
  );
  assert.equal(current.length, entries.length);
});

test("branch update check uses lightweight metadata/tree path and refreshes selected HEAD", () => {
  const commit = "9".repeat(40);
  const stored = {};
  const original = {
    selection: context.di3GetSelectedGitHubBranchSelection,
    metadata: context.di3GetGitHubBranchMetadata,
    project: context.di3GetAppsScriptProjectContent_,
    config: context.di3GetGitHubDeploymentConfig_,
    props: context.PropertiesService,
    ui: context.SpreadsheetApp,
    full: context.di3GetLatestGitHubReleaseManifest_
  };
  let fullResolverCalled = false;
  const gitBlob = source => crypto.createHash("sha1")
    .update("blob " + Buffer.byteLength(source) + String.fromCharCode(0) + source, "utf8").digest("hex");
  const source = "function unchanged() {}";
  const tree = [{ path: "src/apps_script/01_unchanged.gs", type: "blob", mode: "100644",
    size: Buffer.byteLength(source), sha: gitBlob(source) }];
  context.di3GetSelectedGitHubBranchSelection = () => ({ branch: "feature/fast-check", commit: "8".repeat(40) });
  context.di3GetGitHubBranchMetadata_ = branch => ({
    status: "READY", branch, commit, target_schema_version: 4,
    application_time_zone: "Europe/Moscow", tree_entries: tree
  });
  context.di3GetAppsScriptProjectContent_ = () => ({ script_id: "script-fast", content: { files: [
    { name: "01_unchanged", type: "SERVER_JS", source },
    { name: "appsscript", type: "JSON", source: '{"timeZone":"Europe/Moscow"}' }
  ] } });
  context.di3GetGitHubDeploymentConfig = () => ({ repository: "brusvv/dots_inventory-", release_channel: "stable" });
  context.PropertiesService = { getScriptProperties: () => ({
    getProperty: () => null,
    setProperty: (key, value) => { stored[key] = value; }
  }) };
  context.di3GetLatestGitHubReleaseManifest_ = () => { fullResolverCalled = true; throw new Error("full resolver must not run"); };
  context.SpreadsheetApp = { getUi: () => ({ alert: () => {}, ButtonSet: { OK: "OK" } }) };
  context.di3GetGitHubSourceLabel = () => "GitHub branch";
  context.di3GitBlobSha1Hex_ = gitBlob;
  context.di3NormalizeAppsScriptApiFileName_ = file => file.type === "SERVER_JS" && !/\\.gs$/i.test(file.name) ? file.name + ".gs" : file.name;
  context.Utilities = { newBlob: value => ({ getBytes: () => Buffer.from(String(value), "utf8") }) };
  try {
    const result = vm.runInContext("di3CheckGitHubRelease()", context);
    assert.equal(result.status, "UP_TO_DATE");
    assert.equal(result.manifest.commit, commit);
    assert.equal(result.diff.summary.unchanged, 1);
    assert.equal(stored.DI3_GITHUB_SELECTED_COMMIT, commit);
    assert.equal(fullResolverCalled, false);
    assert.equal(result.write_performed, false);
  } finally {
    context.di3GetSelectedGitHubBranchSelection = original.selection;
    context.di3GetGitHubBranchMetadata = original.metadata;
    context.di3GetAppsScriptProjectContent_ = original.project;
    context.di3GetGitHubDeploymentConfig_ = original.config;
    context.PropertiesService = original.props;
    context.SpreadsheetApp = original.ui;
    context.di3GetLatestGitHubReleaseManifest_ = original.full;
    delete context.di3GetGitHubSourceLabel;
    delete context.di3GitBlobSha1Hex_;
    delete context.di3NormalizeAppsScriptApiFileName_;
    delete context.Utilities;
  }
});

console.log("\n" + passed + " GitHub deployment-manager tests passed.");
