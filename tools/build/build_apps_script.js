#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { analyzeSources } = require("../research/analyze_apps_script_ast");

function sha256(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}


function verifyBundleArtifacts(outDir, manifest) {
  const bundlePath = path.join(outDir, manifest.output.bundleFileName);
  const manifestPath = path.join(outDir, manifest.output.manifestFileName);
  const sourceMapPath = path.join(outDir, manifest.output.sourceMapFileName);
  const bundleContent = fs.readFileSync(bundlePath, "utf8");
  const bundleManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const sourceMap = JSON.parse(fs.readFileSync(sourceMapPath, "utf8"));
  const actualBytes = Buffer.byteLength(bundleContent, "utf8");
  const actualHash = sha256(bundleContent);
  const bundleLines = bundleContent.split("\n");
  const actualLineCount = bundleLines.length - 1;

  if (actualBytes !== bundleManifest.bundle.bytes || actualHash !== bundleManifest.bundle.sha256) {
    throw new Error("Bundle integrity mismatch: SHA-256 or byte count differs from bundle manifest");
  }
  if (actualLineCount !== bundleManifest.bundle.lines) {
    throw new Error("Bundle integrity mismatch: line count differs from bundle manifest");
  }
  if (bundleManifest.moduleCount !== sourceMap.modules.length ||
      bundleManifest.moduleCount !== bundleManifest.modules.length) {
    throw new Error("Bundle integrity mismatch: module counts differ across metadata");
  }
  if (sourceMap.bundleFileName !== manifest.output.bundleFileName) {
    throw new Error("Source map references an unexpected bundle file");
  }
  if (!Array.isArray(manifest.modules) || sourceMap.modules.length !== manifest.modules.length) {
    throw new Error("Source map does not cover the declared source manifest module set");
  }

  let previousEndLine = 0;
  for (let index = 0; index < sourceMap.modules.length; index++) {
    const mapped = sourceMap.modules[index];
    const declared = bundleManifest.modules[index];
    if (!manifest.modules[index] || mapped.path !== manifest.modules[index].path) {
      throw new Error("Source map order differs from source manifest at index " + index);
    }
    if (!declared || mapped.path !== declared.path ||
        mapped.sha256 !== declared.sha256 || mapped.bytes !== declared.bytes) {
      throw new Error("Source map module metadata mismatch at index " + index);
    }
    if (!Number.isInteger(mapped.startLine) || !Number.isInteger(mapped.endLine) ||
        mapped.startLine < 2 || mapped.endLine < mapped.startLine ||
        mapped.endLine > actualLineCount || mapped.startLine <= previousEndLine) {
      throw new Error("Invalid or overlapping source map line range for " + mapped.path);
    }
    const beginMarker = bundleLines[mapped.startLine - 2];
    const endMarker = bundleLines[mapped.endLine];
    if (!beginMarker || !beginMarker.includes("BEGIN SOURCE: " + mapped.path + " | SHA256: " + mapped.sha256) ||
        !endMarker || !endMarker.includes("END SOURCE: " + mapped.path)) {
      throw new Error("Source map boundary marker mismatch for " + mapped.path);
    }
    const sourceContent = bundleLines.slice(mapped.startLine - 1, mapped.endLine).join("\n");
    if (Buffer.byteLength(sourceContent, "utf8") !== mapped.bytes || sha256(sourceContent) !== mapped.sha256) {
      throw new Error("Source map source round-trip mismatch for " + mapped.path);
    }
    previousEndLine = mapped.endLine + 1;
  }
  return { bundleBytes: actualBytes, bundleSha256: actualHash, bundleLines: actualLineCount, moduleCount: sourceMap.modules.length };
}

function walkGs(dir, repoRoot) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walkGs(absolute, repoRoot));
    else if (entry.isFile() && entry.name.endsWith(".gs")) result.push(path.relative(repoRoot, absolute).split(path.sep).join("/"));
  }
  return result;
}

function safeResolve(repoRoot, relativePath) {
  if (typeof relativePath !== "string" || !relativePath || path.isAbsolute(relativePath)) {
    throw new Error("Source paths must be non-empty repository-relative paths: " + relativePath);
  }
  const normalized = relativePath.replace(/\\/g, "/");
  if (normalized.split("/").includes("..")) throw new Error("Path traversal is not allowed: " + relativePath);
  const absolute = path.resolve(repoRoot, normalized);
  const prefix = path.resolve(repoRoot) + path.sep;
  if (!absolute.startsWith(prefix)) throw new Error("Path escapes repository root: " + relativePath);
  return absolute;
}

function readManifest(repoRoot, manifestPath) {
  const absolute = safeResolve(repoRoot, manifestPath);
  if (!fs.existsSync(absolute)) throw new Error("Source manifest not found: " + manifestPath);
  const manifest = JSON.parse(fs.readFileSync(absolute, "utf8"));
  if (manifest.format !== "dots-inventory-apps-script-source-manifest/v1") {
    throw new Error("Unsupported source manifest format: " + manifest.format);
  }
  if (!Array.isArray(manifest.modules) || manifest.modules.length === 0) {
    throw new Error("Manifest must contain a non-empty modules array");
  }
  if (!manifest.sourceRoot || !manifest.output || !manifest.exclusions) {
    throw new Error("Manifest is missing sourceRoot, output or exclusions");
  }
  return manifest;
}

function buildBundle(options = {}) {
  const repoRoot = path.resolve(options.repoRoot || process.cwd());
  const manifestPath = options.manifestPath || "tools/build/source-manifest.json";
  const outDir = path.resolve(repoRoot, options.outDir || "dist/apps-script");
  const manifest = readManifest(repoRoot, manifestPath);
  const sourceRoot = path.resolve(safeResolve(repoRoot, manifest.sourceRoot));
  const sourceRootPrefix = sourceRoot + path.sep;

  if (outDir === sourceRoot || outDir.startsWith(sourceRootPrefix)) {
    throw new Error("Build output must not be written inside the production source root");
  }

  const allSourceFiles = walkGs(sourceRoot, repoRoot);
  const testPattern = new RegExp(manifest.exclusions.testFilePattern);
  const probeFiles = new Set(manifest.exclusions.runtimeProbeFiles || []);
  const expectedApplicationFiles = allSourceFiles
    .filter(file => !testPattern.test(path.basename(file)) && !probeFiles.has(file))
    .sort();
  const modulePaths = manifest.modules.map(module => module.path);

  if (new Set(modulePaths).size !== modulePaths.length) throw new Error("Manifest contains duplicate module paths");
  if (modulePaths.length !== manifest.expectedModuleCount) {
    throw new Error("Expected " + manifest.expectedModuleCount + " modules, manifest contains " + modulePaths.length);
  }

  for (const module of manifest.modules) {
    if (module.role !== "application") throw new Error("Only application modules may enter the production bundle: " + module.path);
    if (!module.path.startsWith(manifest.sourceRoot.replace(/\\/g, "/") + "/")) {
      throw new Error("Module is outside sourceRoot: " + module.path);
    }
    if (testPattern.test(path.basename(module.path))) throw new Error("Test module cannot enter production bundle: " + module.path);
    if (probeFiles.has(module.path)) throw new Error("Runtime probe cannot enter production bundle: " + module.path);
    const absolute = safeResolve(repoRoot, module.path);
    if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) throw new Error("Missing source module: " + module.path);
  }

  const expectedSet = new Set(expectedApplicationFiles);
  const actualSet = new Set(modulePaths);
  const missing = expectedApplicationFiles.filter(file => !actualSet.has(file));
  const unexpected = modulePaths.filter(file => !expectedSet.has(file));
  if (missing.length || unexpected.length) {
    throw new Error([
      "Manifest does not match the application source set.",
      missing.length ? "Missing: " + missing.join(", ") : "",
      unexpected.length ? "Unexpected: " + unexpected.join(", ") : ""
    ].filter(Boolean).join("\n"));
  }

  const modules = manifest.modules.map(module => {
    const content = fs.readFileSync(safeResolve(repoRoot, module.path), "utf8").replace(/\r\n/g, "\n");
    return {
      path: module.path,
      content,
      bytes: Buffer.byteLength(content, "utf8"),
      sha256: sha256(content)
    };
  });

  const ast = analyzeSources(modules.map(module => ({ path: module.path, content: module.content })));
  if (ast.totals.parseErrors) throw new Error("AST parser reported " + ast.totals.parseErrors + " syntax errors");
  if (ast.totals.duplicateGlobalNames) {
    throw new Error("Duplicate top-level global names: " + ast.duplicateGlobals.map(item => item.name).join(", "));
  }
  if (ast.topLevelInitialization.stronglyConnectedComponents.length) {
    throw new Error("Top-level initializer dependency cycle detected");
  }

  const actualDependencies = new Set(ast.topLevelInitialization.references.map(item => item.toFile + "->" + item.fromFile));
  const declaredDependencies = new Set((manifest.initializerDependencies || []).map(item => item.before + "->" + item.after));
  const undeclared = [...actualDependencies].filter(edge => !declaredDependencies.has(edge));
  const stale = [...declaredDependencies].filter(edge => !actualDependencies.has(edge));
  if (undeclared.length || stale.length) {
    throw new Error([
      "Manifest initializer dependencies do not match AST evidence.",
      undeclared.length ? "Undeclared: " + undeclared.join(", ") : "",
      stale.length ? "No longer observed: " + stale.join(", ") : ""
    ].filter(Boolean).join("\n"));
  }

  const positions = new Map(modulePaths.map((file, index) => [file, index]));
  for (const dependency of manifest.initializerDependencies || []) {
    if (!positions.has(dependency.before) || !positions.has(dependency.after)) {
      throw new Error("Initializer dependency references a module absent from manifest: " + JSON.stringify(dependency));
    }
    if (positions.get(dependency.before) >= positions.get(dependency.after)) {
      throw new Error("Initializer order violation: " + dependency.before + " must precede " + dependency.after);
    }
    if (dependency.symbol && !ast.topLevelInitialization.references.some(item =>
      item.fromFile === dependency.after && item.toFile === dependency.before && item.symbol === dependency.symbol
    )) {
      throw new Error("Initializer dependency symbol not found: " + dependency.symbol);
    }
  }

  const header = [
    "// GENERATED FILE — DO NOT EDIT.",
    "// Dots Inventory Apps Script bundle.",
    "// Source manifest: " + manifestPath,
    "// Order strategy: " + manifest.orderStrategy,
    "// Application modules: " + modules.length
  ];
  const lines = [...header, ""];
  const sourceMap = [];
  for (const module of modules) {
    lines.push("// ===== BEGIN SOURCE: " + module.path + " | SHA256: " + module.sha256 + " =====");
    const startLine = lines.length + 1;
    const sourceLines = module.content.split("\n");
    lines.push(...sourceLines);
    const endLine = lines.length;
    lines.push("// ===== END SOURCE: " + module.path + " =====", "");
    sourceMap.push({
      path: module.path,
      sha256: module.sha256,
      bytes: module.bytes,
      startLine,
      endLine
    });
  }
  const bundleContent = lines.join("\n") + "\n";
  const bundleBytes = Buffer.byteLength(bundleContent, "utf8");
  const bundleHash = sha256(bundleContent);

  const maxBundleBytes = manifest.limits && manifest.limits.maxBundleBytes;
  if (!Number.isSafeInteger(maxBundleBytes) || maxBundleBytes <= 0) {
    throw new Error("Manifest limits.maxBundleBytes must be a positive safe integer");
  }
  if (bundleBytes > maxBundleBytes) {
    throw new Error("Bundle exceeds configured project budget: " + bundleBytes + " bytes > " + maxBundleBytes + " bytes");
  }
  const bundleManifest = {
    format: "dots-inventory-appsscript-bundle/v1",
    sourceManifest: manifestPath,
    orderStrategy: manifest.orderStrategy,
    moduleCount: modules.length,
    initializerDependencies: manifest.initializerDependencies || [],
    modules: modules.map(module => ({ path: module.path, sha256: module.sha256, bytes: module.bytes })),
    bundle: {
      fileName: manifest.output.bundleFileName,
      sha256: bundleHash,
      bytes: bundleBytes,
      lines: bundleContent.split("\n").length - 1
    }
  };
  const sourceMapDocument = {
    format: "dots-inventory-appsscript-source-map/v1",
    bundleFileName: manifest.output.bundleFileName,
    modules: sourceMap
  };

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, manifest.output.bundleFileName), bundleContent, "utf8");
  fs.writeFileSync(path.join(outDir, manifest.output.manifestFileName), JSON.stringify(bundleManifest, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(outDir, manifest.output.sourceMapFileName), JSON.stringify(sourceMapDocument, null, 2) + "\n", "utf8");

  const verified = verifyBundleArtifacts(outDir, manifest);

  return {
    outDir,
    bundleFileName: manifest.output.bundleFileName,
    moduleCount: modules.length,
    bundleBytes,
    bundleSha256: bundleHash,
    initializerDependencies: manifest.initializerDependencies || [],
    sourceMap,
    integrity: verified
  };
}

function parseArgs(argv) {
  const args = { manifestPath: "tools/build/source-manifest.json", outDir: "dist/apps-script" };
  for (let i=0;i<argv.length;i++) {
    if (argv[i] === "--manifest") args.manifestPath = argv[++i];
    else if (argv[i] === "--out-dir") args.outDir = argv[++i];
    else if (argv[i] === "--help") args.help = true;
    else throw new Error("Unknown argument: " + argv[i]);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write("Usage: node tools/build/build_apps_script.js [--manifest tools/build/source-manifest.json] [--out-dir dist/apps-script]\n");
    return;
  }
  const result = buildBundle(args);
  process.stdout.write([
    "Apps Script candidate bundle built",
    "Modules: " + result.moduleCount,
    "Output: " + path.join(result.outDir, result.bundleFileName),
    "Bytes: " + result.bundleBytes,
    "SHA-256: " + result.bundleSha256,
    "Initializer dependencies: " + result.initializerDependencies.length
  ].join("\n") + "\n");
}

if (require.main === module) {
  try { main(); } catch (error) {
    process.stderr.write(String(error.stack || error) + "\n");
    process.exitCode = 1;
  }
}

module.exports = { buildBundle, readManifest, safeResolve, verifyBundleArtifacts };
