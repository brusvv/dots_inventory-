"use strict";

const fs = require("node:fs");
const path = require("node:path");

/**
 * Recursively lists Apps Script .gs files under repository-relative roots.
 * The returned absolute paths are sorted by basename (preserving the current
 * runner load convention), then by repository-relative path for determinism.
 * Duplicate basenames fail closed because Apps Script/package staging uses a
 * shared global/file namespace and must not rely on directory identity.
 */
function listAppsScriptFiles(repoRoot, roots) {
  if (!Array.isArray(roots) || roots.length === 0) {
    throw new Error("At least one source root is required");
  }

  const absoluteRoot = path.resolve(repoRoot);
  const files = [];

  function walk(directory) {
    const entries = fs.readdirSync(directory, { withFileTypes: true })
      .sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(absolutePath);
      } else if (entry.isFile() && entry.name.endsWith(".gs")) {
        files.push(absolutePath);
      }
    }
  }

  for (const relativeRoot of roots) {
    if (typeof relativeRoot !== "string" || !relativeRoot || path.isAbsolute(relativeRoot)) {
      throw new Error("Source roots must be non-empty repository-relative paths");
    }
    const normalized = relativeRoot.replace(/\\/g, "/");
    if (normalized.split("/").includes("..")) {
      throw new Error("Source root path traversal is not allowed: " + relativeRoot);
    }
    const absolutePath = path.resolve(absoluteRoot, normalized);
    if (!absolutePath.startsWith(absoluteRoot + path.sep)) {
      throw new Error("Source root escapes repository: " + relativeRoot);
    }
    if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isDirectory()) {
      throw new Error("Apps Script source root does not exist: " + relativeRoot);
    }
    walk(absolutePath);
  }

  const basenameOwners = new Map();
  for (const file of files) {
    const basename = path.basename(file);
    const previous = basenameOwners.get(basename);
    if (previous) {
      throw new Error(
        "Duplicate Apps Script basename: " + basename + " (" +
        path.relative(absoluteRoot, previous).split(path.sep).join("/") + " and " +
        path.relative(absoluteRoot, file).split(path.sep).join("/") + ")"
      );
    }
    basenameOwners.set(basename, file);
  }

  return files.sort((left, right) => {
    const byBasename = path.basename(left).localeCompare(path.basename(right));
    if (byBasename !== 0) return byBasename;
    return path.relative(absoluteRoot, left).localeCompare(path.relative(absoluteRoot, right));
  });
}

module.exports = { listAppsScriptFiles };
