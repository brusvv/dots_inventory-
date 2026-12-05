"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { listAppsScriptFiles } = require("./gs_file_loader");

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "di3-gs-loader-"));
  return {
    root,
    write(relativePath, content = "function fixture() {}") {
      const target = path.join(root, relativePath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, "utf8");
    },
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    }
  };
}

test("recursively discovers nested source and test files in deterministic basename order", () => {
  const f = fixture();
  try {
    f.write("src/apps_script/domain/zeta.gs");
    f.write("src/apps_script/core/alpha.gs");
    f.write("tests/apps_script/supply/betaTests.gs");
    f.write("tests/apps_script/alphaTests.gs");
    f.write("src/apps_script/README.md");
    const files = listAppsScriptFiles(f.root, ["src/apps_script", "tests/apps_script"]);
    const relative = files.map(file => path.relative(f.root, file).split(path.sep).join("/"));
    assert.deepEqual(relative, [
      "src/apps_script/core/alpha.gs",
      "tests/apps_script/alphaTests.gs",
      "tests/apps_script/supply/betaTests.gs",
      "src/apps_script/domain/zeta.gs"
    ]);
  } finally {
    f.cleanup();
  }
});

test("rejects duplicate basenames across nested roots", () => {
  const f = fixture();
  try {
    f.write("src/apps_script/catalog/Repository.gs");
    f.write("src/apps_script/supplies/Repository.gs");
    assert.throws(
      () => listAppsScriptFiles(f.root, ["src/apps_script"]),
      /Duplicate Apps Script basename: Repository\.gs/
    );
  } finally {
    f.cleanup();
  }
});

test("rejects missing roots and path traversal", () => {
  const f = fixture();
  try {
    assert.throws(() => listAppsScriptFiles(f.root, ["missing"]), /does not exist/);
    assert.throws(() => listAppsScriptFiles(f.root, ["../outside"]), /path traversal/);
  } finally {
    f.cleanup();
  }
});
