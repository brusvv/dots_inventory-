#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const apiClientSource = fs.readFileSync(path.join(root, "src/apps_script/github_updater/43_DI3_GitHubApiClient.gs"), "utf8");
const source = fs.readFileSync(path.join(root, "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs"), "utf8");
const branchSelectorSource = fs.readFileSync(path.join(root, "src/apps_script/github_updater/43_DI3_GitHubBranchSelector.gs"), "utf8");
const context = vm.createContext({
  console, Date, JSON, Math, Number, String, Object, Array, RegExp, Error, isNaN,
  parseInt, parseFloat,
  DI3_APP_CONFIG: { TIME_ZONE: "Europe/Moscow", GITHUB_RELEASE: { REPOSITORY: "brusvv/dots_inventory-" } },
  Utilities: {
    DigestAlgorithm: { SHA_256: "SHA-256", SHA_1: "SHA-1" },
    Charset: { UTF_8: "UTF-8" },
    computeDigest: (algorithm, value) => Array.from(
      crypto.createHash(algorithm === "SHA-1" ? "sha1" : "sha256").update(String(value), "utf8").digest()
    ).map((b) => b > 127 ? b - 256 : b),
    newBlob: (value) => ({ getBytes: () => Array.from(Buffer.from(String(value), "utf8")).map((b) => b > 127 ? b - 256 : b) })
  }
});
vm.runInContext(apiClientSource, context, { filename: "43_DI3_GitHubApiClient.gs", timeout: 5000 });
vm.runInContext(source, context, { filename: "43_DI3_GitHubDeploymentManager.gs", timeout: 5000 });
vm.runInContext(branchSelectorSource, context, { filename: "43_DI3_GitHubBranchSelector.gs", timeout: 5000 });

const branch = "test/n04-tree-fixtures";
const commit = "a".repeat(40);
const treeSha = "b".repeat(40);
const baseSources = {
  "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });\n',
  "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;\n",
  "src/apps_script/01_Module.gs": "function alpha() { return 1; }\n"
};
function entry(filePath, body, mode = "100644") {
  return {
    path: filePath, type: "blob", mode, size: Buffer.byteLength(body),
    sha: crypto.createHash("sha1").update("blob " + Buffer.byteLength(body) + String.fromCharCode(0) + body, "utf8").digest("hex")
  };
}
function validTree() {
  return Object.entries(baseSources).map(([filePath, body]) => entry(filePath, body));
}
function runManifest(tree, truncated = false, rawResponseCode = 200) {
  let rawFetchCount = 0;
  const rawRequests = [];
  context.di3FetchGitHubJson_ = (url) => {
    if (url.endsWith("/git/commits/" + commit)) {
      return { status: "OK", data: { sha: commit, tree: { sha: treeSha } } };
    }
    if (url.endsWith("/git/trees/" + treeSha + "?recursive=1")) {
      return { status: "OK", data: { tree, truncated } };
    }
    throw new Error("Unexpected GitHub API URL: " + url);
  };
  context.UrlFetchApp = {
    fetch: (url, options) => {
      rawFetchCount++;
      rawRequests.push({ url: String(url), options: options || {} });
      const name = decodeURIComponent(String(url).split("/").pop());
      const body = baseSources["src/apps_script/" + name];
      if (body == null) throw new Error("Unexpected raw source request: " + url);
      return { getResponseCode: () => rawResponseCode, getContentText: () => body };
    },
    fetchAll: (requests) => requests.map((request) => {
      rawFetchCount++;
      rawRequests.push({ url: String(request.url), options: request });
      const name = decodeURIComponent(String(request.url).split("/").pop());
      const body = baseSources["src/apps_script/" + name];
      if (body == null) throw new Error("Unexpected raw source request: " + request.url);
      return { getResponseCode: () => rawResponseCode, getContentText: () => body };
    })
  };
  try {
    const result = vm.runInContext(
      "di3GetGitHubBranchManifest_(" + JSON.stringify(branch) + "," + JSON.stringify(commit) + ")",
      context
    );
    return { result, rawFetchCount, rawRequests };
  } catch (error) {
    return { error, rawFetchCount, rawRequests };
  } finally {
    delete context.di3FetchGitHubJson_;
    delete context.UrlFetchApp;
  }
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  process.stdout.write("PASS " + name + "\n");
}

test("truncated recursive Git tree blocks before any raw source download", () => {
  const run = runManifest(validTree(), true);
  assert.match(run.error && run.error.message, /Git tree.*неполон/);
  assert.equal(run.rawFetchCount, 0);
});

test("case-insensitive duplicate Apps Script names block before any raw source download", () => {
  const tree = validTree();
  tree.push(entry("src/apps_script/01_module.gs", "function other() {}\n"));
  const run = runManifest(tree);
  assert.match(run.error && run.error.message, /Повторяющееся имя Apps Script файла/);
  assert.equal(run.rawFetchCount, 0);
});

test("symlink-mode Apps Script entry blocks before any raw source download", () => {
  const tree = validTree();
  tree[0] = { ...tree[0], mode: "120000" };
  const run = runManifest(tree);
  assert.match(run.error && run.error.message, /разрешены только обычные файлы/);
  assert.equal(run.rawFetchCount, 0);
});

test("more than 200 Apps Script files block before any raw source download", () => {
  const tree = Array.from({ length: 201 }, (_, i) =>
    entry("src/apps_script/" + String(i).padStart(3, "0") + ".gs", "function f" + i + "() {}\n")
  );
  const run = runManifest(tree);
  assert.match(run.error && run.error.message, /от 1 до 200/);
  assert.equal(run.rawFetchCount, 0);
});

test("valid complete Git tree proceeds to download exactly its three source files", () => {
  const run = runManifest(validTree(), false);
  assert.equal(run.error, undefined);
  assert.equal(run.result.status, "READY");
  assert.equal(run.result.manifest.git_commit, commit);
  assert.equal(run.rawFetchCount, 3);
});


test("downloaded source with a byte-size mismatch is rejected", () => {
  const tree = validTree();
  tree[0] = { ...tree[0], size: tree[0].size + 1 };
  const run = runManifest(tree);
  assert.match(run.error && run.error.message, /Размер исходника не совпадает с Git tree/);
  assert.equal(run.rawFetchCount, 3);
});

test("downloaded source with a Git blob SHA-1 mismatch is rejected", () => {
  const tree = validTree();
  tree[0] = { ...tree[0], sha: "f".repeat(40) };
  const run = runManifest(tree);
  assert.match(run.error && run.error.message, /Git blob SHA-1 исходника не совпадает/);
  assert.equal(run.rawFetchCount, 3);
});

test("branch manifest records SHA-256 calculated from the verified downloaded source", () => {
  const run = runManifest(validTree(), false);
  assert.equal(run.error, undefined);
  const file = run.result.manifest.files.find((item) => item.name === "00_DI3_AppConfig.gs");
  const expected = crypto.createHash("sha256")
    .update(baseSources["src/apps_script/00_DI3_AppConfig.gs"], "utf8").digest("hex");
  assert.equal(file.sha256, expected);
});


test("raw source requests never receive GitHub credentials and disable redirects", () => {
  const run = runManifest(validTree(), false);
  assert.equal(run.error, undefined);
  assert.equal(run.rawRequests.length, 3);
  for (const request of run.rawRequests) {
    assert.match(request.url, /^https:\/\/raw\.githubusercontent\.com\//);
    assert.equal(request.options.followRedirects, false);
    assert.deepEqual(Object.keys(request.options.headers || {}).sort(), ["Accept"]);
    assert.equal(request.options.headers.Authorization, undefined);
  }
});

test("raw source HTTP redirects fail closed without following the target", () => {
  const run = runManifest(validTree(), false, 302);
  assert.match(run.error && run.error.message, /HTTP 302/);
  assert.equal(run.rawFetchCount, 3);
  assert.ok(run.rawRequests.every((request) => request.options.followRedirects === false));
});

test("branch source without canonical timezone or schema declarations is rejected", () => {
  const originalConfig = baseSources["src/apps_script/00_DI3_AppConfig.gs"];
  const originalSchema = baseSources["src/apps_script/33_DI3_SchemaVersioning.gs"];
  try {
    baseSources["src/apps_script/00_DI3_AppConfig.gs"] = "var DI3_APP_CONFIG = {};\\n";
    let run = runManifest(validTree(), false);
    assert.match(run.error && run.error.message, /DI3_APP_CONFIG.TIME_ZONE и DI3_SCHEMA_VERSION/);
    baseSources["src/apps_script/00_DI3_AppConfig.gs"] = originalConfig;
    baseSources["src/apps_script/33_DI3_SchemaVersioning.gs"] = "var DI3_SCHEMA_VERSION = null;\\n";
    run = runManifest(validTree(), false);
    assert.match(run.error && run.error.message, /DI3_APP_CONFIG.TIME_ZONE и DI3_SCHEMA_VERSION/);
  } finally {
    baseSources["src/apps_script/00_DI3_AppConfig.gs"] = originalConfig;
    baseSources["src/apps_script/33_DI3_SchemaVersioning.gs"] = originalSchema;
  }
});

test("nested Apps Script source folders are accepted and duplicate basenames across folders are rejected", () => {
  const tree = validTree();
  tree.push(entry("src/apps_script/github_updater/00_DI3_GitHubStartup.gs", "function startup() {}\n"));
  const accepted = vm.runInContext("di3ValidateGitHubBranchTreeEntries_(" + JSON.stringify(tree) + ")", context);
  assert.equal(accepted.length, tree.length);
  const duplicate = tree.concat([entry("src/apps_script/another/00_DI3_GitHubStartup.gs", "function duplicate() {}\n")]);
  assert.throws(() => vm.runInContext("di3ValidateGitHubBranchTreeEntries_(" + JSON.stringify(duplicate) + ")", context),
    /Повторяющееся имя Apps Script файла/);
});

test("nested updater manifest flattens Apps Script names but retains pinned repository paths", () => {
  const nested = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });\n',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;\n",
    "src/apps_script/github_updater/00_DI3_GitHubStartup.gs": "function di3GitHubStartup() {}\n",
    "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs":
      "function di3SelectGitHubSourceBranch() {}\n",
    "src/apps_script/github_updater/43_DI3_GitHubApiClient.gs": "var DI3_GITHUB_UPDATER_VERSION = \"0.3.0\";\n",
    "src/apps_script/github_updater/43_DI3_GitHubSourceFingerprint.gs": "function di3AppsScriptFilesFingerprint_() {}\n",
    "src/apps_script/github_updater/44_DI3_GitHubInstallPreview.gs": "function di3PrepareGitHubInstallPreview() {}\n",
    "src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs": "function di3InstallLatestGitHubReleaseWithConfirmation() {}\n",
    "src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs": "function di3RollbackAppsScriptCodeWithConfirmation() {}\n"
  };
  const entries = Object.entries(nested).map(([filePath, body]) => entry(filePath, body));
  const manifest = vm.runInContext(
    "di3BuildGitHubBranchManifestFromSources_(" + JSON.stringify(branch) + "," +
      JSON.stringify(commit) + "," + JSON.stringify(entries) + "," + JSON.stringify(nested) + ")",
    context
  );
  const managerFile = manifest.files.find(file => file.name === "43_DI3_GitHubDeploymentManager.gs");
  assert.ok(managerFile);
  assert.equal(managerFile.source_path, "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs");
  assert.equal(managerFile.raw_url,
    "https://raw.githubusercontent.com/brusvv/dots_inventory-/" + commit +
    "/src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs");
  assert.equal(manifest.minimum_updater_version, "0.3.0");
  assert.ok(manifest.files.some(file => file.source_path === "src/apps_script/github_updater/43_DI3_GitHubApiClient.gs"));
  const validation = vm.runInContext(
    "di3ValidateGitHubReleaseManifest_(" + JSON.stringify(manifest) + "," + JSON.stringify(manifest.git_tag) + ")",
    context
  );
  assert.equal(validation.status, "VALID");
});

test("branch selection metadata accepts an older updater and marks it for preview-time blocking", () => {
  const nested = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });\n',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;\n",
    "src/apps_script/github_updater/00_DI3_GitHubStartup.gs": "function di3GitHubStartup() {}\n",
    "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs":
      "function di3SelectGitHubSourceBranch() {}\n",
    "src/apps_script/github_updater/43_DI3_GitHubApiClient.gs": "var DI3_GITHUB_UPDATER_VERSION = \"0.2.0\";\n",
    "src/apps_script/github_updater/43_DI3_GitHubSourceFingerprint.gs": "function fingerprint() {}\n",
    "src/apps_script/github_updater/44_DI3_GitHubInstallPreview.gs": "function preview() {}\n",
    "src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs": "function install() {}\n",
    "src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs": "function rollback() {}\n"
  };
  const tree = Object.entries(nested).map(([filePath, body]) => entry(filePath, body));
  const originalJson = context.di3FetchGitHubJson_;
  const originalRaw = context.di3FetchGitHubRawBatch_;
  const olderCommit = "e".repeat(40);
  const olderTreeSha = "f".repeat(40);
  context.di3FetchGitHubJson_ = url => {
    if (url.endsWith("/branches/" + encodeURIComponent(branch))) {
      return { status: "OK", data: { name: branch, commit: { sha: olderCommit } } };
    }
    if (url.endsWith("/git/commits/" + olderCommit)) {
      return { status: "OK", data: { sha: olderCommit, tree: { sha: olderTreeSha } } };
    }
    if (url.endsWith("/git/trees/" + olderTreeSha + "?recursive=1")) {
      return { status: "OK", data: { tree, truncated: false } };
    }
    throw new Error("Unexpected URL " + url);
  };
  context.di3FetchGitHubRawBatch_ = requests => requests.map(request => {
    const relative = request.url.split("/src/apps_script/")[1].split("/").map(decodeURIComponent).join("/");
    const body = nested["src/apps_script/" + relative];
    return { getResponseCode: () => body == null ? 404 : 200, getContentText: () => body || "" };
  });
  try {
    const result = vm.runInContext("di3GetGitHubBranchMetadata_(" + JSON.stringify(branch) + ")", context);
    assert.equal(result.status, "READY");
    assert.equal(result.commit, olderCommit);
    assert.equal(result.updater_version, "0.2.0");
    assert.equal(result.updater_compatibility, "OLDER");
  } finally {
    context.di3FetchGitHubJson_ = originalJson;
    context.di3FetchGitHubRawBatch_ = originalRaw;
  }
});

test("branch metadata locates the updater manager and complete module set inside github_updater", () => {
  const nested = {
    "src/apps_script/00_DI3_AppConfig.gs": 'var DI3_APP_CONFIG = Object.freeze({ TIME_ZONE: "Europe/Moscow" });\n',
    "src/apps_script/33_DI3_SchemaVersioning.gs": "var DI3_SCHEMA_VERSION = 4;\n",
    "src/apps_script/github_updater/00_DI3_GitHubStartup.gs": "function di3GitHubStartup() {}\n",
    "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs":
      "function di3SelectGitHubSourceBranch() {}\n",
    "src/apps_script/github_updater/43_DI3_GitHubApiClient.gs": "var DI3_GITHUB_UPDATER_VERSION = \"0.3.0\";\n",
    "src/apps_script/github_updater/43_DI3_GitHubSourceFingerprint.gs": "function fingerprint() {}\n",
    "src/apps_script/github_updater/44_DI3_GitHubInstallPreview.gs": "function preview() {}\n",
    "src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs": "function install() {}\n",
    "src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs": "function rollback() {}\n"
  };
  const tree = Object.entries(nested).map(([filePath, body]) => entry(filePath, body));
  const originalJson = context.di3FetchGitHubJson_;
  const originalRaw = context.di3FetchGitHubRawBatch_;
  const nestedCommit = "c".repeat(40);
  const nestedTreeSha = "d".repeat(40);
  context.di3FetchGitHubJson_ = url => {
    if (url.endsWith("/branches/" + encodeURIComponent(branch))) {
      return { status: "OK", data: { name: branch, commit: { sha: nestedCommit } } };
    }
    if (url.endsWith("/git/commits/" + nestedCommit)) {
      return { status: "OK", data: { sha: nestedCommit, tree: { sha: nestedTreeSha } } };
    }
    if (url.endsWith("/git/trees/" + nestedTreeSha + "?recursive=1")) {
      return { status: "OK", data: { tree, truncated: false } };
    }
    throw new Error("Unexpected URL " + url);
  };
  context.di3FetchGitHubRawBatch_ = requests => requests.map(request => {
    const relative = request.url.split("/src/apps_script/")[1].split("/").map(decodeURIComponent).join("/");
    const body = nested["src/apps_script/" + relative];
    return { getResponseCode: () => body == null ? 404 : 200, getContentText: () => body || "" };
  });
  try {
    const result = vm.runInContext("di3GetGitHubBranchMetadata_(" + JSON.stringify(branch) + ")", context);
    assert.equal(result.status, "READY");
    assert.equal(result.commit, nestedCommit);
    assert.equal(result.tree_file_count, tree.length);
  } finally {
    context.di3FetchGitHubJson_ = originalJson;
    context.di3FetchGitHubRawBatch_ = originalRaw;
  }
});

process.stdout.write("\n" + passed + " Git tree preflight fixture tests passed.\n");
