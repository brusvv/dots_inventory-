"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildBundle, verifyBundleArtifacts } = require("./build_apps_script");

function makeFixture(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dots-inventory-build-"));
  const sourceRoot = path.join(root, "src", "apps_script");
  fs.mkdirSync(sourceRoot, { recursive: true });
  const files = options.files || {
    "a.gs": "var APP_A = 1;\nfunction readA() { return APP_A; }\n",
    "b.gs": "var APP_B = APP_A;\nfunction useA() { return readA(); }\n",
    "aTests.gs": "function testOnly() {}\n",
    "47_DI3_GitHubInstallLifecycleProbe.gs": "var probeOnly = 1;\n"
  };
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(sourceRoot, name), content, "utf8");

  const a = "src/apps_script/a.gs";
  const b = "src/apps_script/b.gs";
  const manifest = options.manifest || {
    format: "dots-inventory-apps-script-source-manifest/v1",
    sourceRoot: "src/apps_script",
    output: {
      bundleFileName: "DI3_Bundle.gs",
      manifestFileName: "bundle-manifest.json",
      sourceMapFileName: "source-map.json"
    },
    orderStrategy: "legacy-explicit",
    limits: { maxBundleBytes: 1500000 },
    expectedModuleCount: 2,
    modules: [
      { path: a, role: "application" },
      { path: b, role: "application" }
    ],
    initializerDependencies: [{ before: a, after: b, symbol: "APP_A" }],
    exclusions: {
      testFilePattern: "(?:Tests|Test)\\.gs$",
      runtimeProbeFiles: ["src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs"],
      runtimeProbeRoots: ["runtime/probes"],
      stagingRoots: ["staging"]
    }
  };
  const manifestPath = path.join(root, "tools", "build", "source-manifest.json");
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  return { root, manifestPath: "tools/build/source-manifest.json", cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test("builds a deterministic production-only bundle with explicit initializer order", () => {
  const fixture = makeFixture();
  try {
    const first = buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/first" });
    const second = buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/second" });
    const firstBundle = fs.readFileSync(path.join(fixture.root, "dist/first/DI3_Bundle.gs"), "utf8");
    const secondBundle = fs.readFileSync(path.join(fixture.root, "dist/second/DI3_Bundle.gs"), "utf8");
    const firstManifest = fs.readFileSync(path.join(fixture.root, "dist/first/bundle-manifest.json"), "utf8");
    const secondManifest = fs.readFileSync(path.join(fixture.root, "dist/second/bundle-manifest.json"), "utf8");
    const firstSourceMap = fs.readFileSync(path.join(fixture.root, "dist/first/source-map.json"), "utf8");
    const secondSourceMap = fs.readFileSync(path.join(fixture.root, "dist/second/source-map.json"), "utf8");
    assert.equal(firstBundle, secondBundle);
    assert.equal(firstManifest, secondManifest);
    assert.equal(firstSourceMap, secondSourceMap);
    assert.ok(firstBundle.includes("function readA()"));
    assert.ok(firstBundle.includes("function useA()"));
    assert.ok(!firstBundle.includes("testOnly"));
    assert.ok(!firstBundle.includes("probeOnly"));
    assert.equal(first.moduleCount, 2);
    assert.equal(first.bundleSha256, second.bundleSha256);
    const manifest = JSON.parse(fs.readFileSync(path.join(fixture.root, "dist/first/bundle-manifest.json"), "utf8"));
    assert.equal(manifest.moduleCount, 2);
    assert.equal(manifest.modules[0].path, "src/apps_script/a.gs");
    assert.equal(manifest.initializerDependencies.length, 1);
  } finally {
    fixture.cleanup();
  }
});

test("rejects a missing application module from the manifest", () => {
  const fixture = makeFixture({ files: {
    "a.gs": "var APP_A = 1;",
    "b.gs": "var APP_B = APP_A;",
    "c.gs": "function omittedApplicationModule() {}"
  } });
  try {
    assert.throws(
      () => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/out" }),
      /does not match the application source set/
    );
  } finally {
    fixture.cleanup();
  }
});

test("rejects test and probe modules in the production manifest", () => {
  const fixture = makeFixture();
  try {
    const manifestPath = path.join(fixture.root, fixture.manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    manifest.modules.push({ path: "src/apps_script/aTests.gs", role: "application" });
    manifest.expectedModuleCount = 3;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest), "utf8");
    assert.throws(() => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/out" }), /Test module cannot enter production bundle/);
  } finally {
    fixture.cleanup();
  }
});

test("rejects duplicate global names", () => {
  const fixture = makeFixture({ files: {
    "a.gs": "function duplicateGlobal() {}",
    "b.gs": "function duplicateGlobal() {}"
  } });
  try {
    assert.throws(() => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/out" }), /Duplicate top-level global names/);
  } finally {
    fixture.cleanup();
  }
});

test("rejects initializer dependencies declared in the wrong order", () => {
  const fixture = makeFixture();
  try {
    const manifestPath = path.join(fixture.root, fixture.manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    manifest.modules.reverse();
    fs.writeFileSync(manifestPath, JSON.stringify(manifest), "utf8");
    assert.throws(() => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/out" }), /Initializer order violation/);
  } finally {
    fixture.cleanup();
  }
});

test("rejects top-level initializer cycles", () => {
  const fixture = makeFixture({ files: {
    "a.gs": "var APP_A = APP_B;",
    "b.gs": "var APP_B = APP_A;"
  } });
  try {
    const manifestPath = path.join(fixture.root, fixture.manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    manifest.initializerDependencies = [
      { before: "src/apps_script/a.gs", after: "src/apps_script/b.gs", symbol: "APP_A" },
      { before: "src/apps_script/b.gs", after: "src/apps_script/a.gs", symbol: "APP_B" }
    ];
    fs.writeFileSync(manifestPath, JSON.stringify(manifest), "utf8");
    assert.throws(() => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/out" }), /Top-level initializer dependency cycle detected/);
  } finally {
    fixture.cleanup();
  }
});

test("rejects path traversal in manifest paths", () => {
  const fixture = makeFixture();
  try {
    const manifestPath = path.join(fixture.root, fixture.manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    manifest.modules[0].path = "../outside.gs";
    fs.writeFileSync(manifestPath, JSON.stringify(manifest), "utf8");
    assert.throws(() => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/out" }), /outside sourceRoot|Path traversal/);
  } finally {
    fixture.cleanup();
  }
});

test("verifies bundle SHA-256, byte count and source-map line/hash round trips", () => {
  const fixture = makeFixture();
  try {
    const result = buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/verified" });
    const fixtureManifest = JSON.parse(fs.readFileSync(path.join(fixture.root, fixture.manifestPath), "utf8"));
    const verified = verifyBundleArtifacts(path.join(fixture.root, "dist/verified"), fixtureManifest);
    assert.equal(verified.bundleSha256, result.bundleSha256);
    assert.equal(verified.bundleBytes, result.bundleBytes);
    assert.equal(verified.moduleCount, 2);
    const map = JSON.parse(fs.readFileSync(path.join(fixture.root, "dist/verified/source-map.json"), "utf8"));
    assert.equal(map.modules[0].startLine, 8);
    assert.ok(map.modules[0].endLine >= map.modules[0].startLine);
  } finally {
    fixture.cleanup();
  }
});

test("rejects bundle output above the configured project byte budget", () => {
  const fixture = makeFixture();
  try {
    const manifestPath = path.join(fixture.root, fixture.manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    manifest.limits.maxBundleBytes = 10;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest), "utf8");
    assert.throws(
      () => buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/too-large" }),
      /Bundle exceeds configured project budget/
    );
  } finally {
    fixture.cleanup();
  }
});

test("detects post-build bundle tampering during artifact verification", () => {
  const fixture = makeFixture();
  try {
    const outDir = path.join(fixture.root, "dist/tamper");
    buildBundle({ repoRoot: fixture.root, manifestPath: fixture.manifestPath, outDir: "dist/tamper" });
    const bundlePath = path.join(outDir, "DI3_Bundle.gs");
    fs.appendFileSync(bundlePath, "// tampered\\n", "utf8");
    assert.throws(
      () => verifyBundleArtifacts(outDir, JSON.parse(fs.readFileSync(path.join(fixture.root, fixture.manifestPath), "utf8"))),
      /Bundle integrity mismatch/
    );
  } finally {
    fixture.cleanup();
  }
});
