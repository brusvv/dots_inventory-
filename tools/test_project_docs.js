#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { buildProjectDocs, DOCUMENTS } = require("./build_project_docs");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dots-project-docs-"));
try {
  const docsDir = path.join(temp, "docs");
  const outputDir = path.join(temp, "out");
  fs.mkdirSync(docsDir, { recursive: true });

  for (const item of DOCUMENTS) {
    const sourcePath = path.join(docsDir, item.source);
    fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
    fs.writeFileSync(sourcePath, "# " + item.source + "\nTest fixture.\n", "utf8");
  }
  fs.writeFileSync(path.join(docsDir, "ROADMAP_AND_STATUS.md"), "must not be bundled", "utf8");
  fs.mkdirSync(path.join(docsDir, "private"), { recursive: true });
  fs.writeFileSync(path.join(docsDir, "private", "runtime-snapshot.json"), "must not be bundled", "utf8");

  const previousBranch = process.env.SOURCE_BRANCH;
  const previousCommit = process.env.SOURCE_COMMIT;
  process.env.SOURCE_BRANCH = "feature/test";
  process.env.SOURCE_COMMIT = "0123456789abcdef";
  const result = buildProjectDocs({ docsDir, outputDir });
  if (previousBranch === undefined) delete process.env.SOURCE_BRANCH;
  else process.env.SOURCE_BRANCH = previousBranch;
  if (previousCommit === undefined) delete process.env.SOURCE_COMMIT;
  else process.env.SOURCE_COMMIT = previousCommit;

  assert.equal(result.documents, 18);
  assert.equal(result.files.length, 18);
  assert.equal(fs.existsSync(path.join(outputDir, "INDEX_RU.md")), true);
  assert.equal(fs.existsSync(path.join(outputDir, "SHA256SUMS.txt")), true);
  assert.equal(fs.existsSync(path.join(outputDir, "ROADMAP_AND_STATUS.md")), false);
  assert.equal(fs.existsSync(path.join(outputDir, "runtime-snapshot.json")), false);

  const checksumLines = fs.readFileSync(path.join(outputDir, "SHA256SUMS.txt"), "utf8").trim().split("\n");
  assert.equal(checksumLines.length, 19);
  for (const line of checksumLines) {
    const match = line.match(/^([a-f0-9]{64})  (.+)$/);
    assert.ok(match, "invalid checksum line: " + line);
    const bytes = fs.readFileSync(path.join(outputDir, match[2]));
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), match[1]);
  }

  const index = fs.readFileSync(path.join(outputDir, "INDEX_RU.md"), "utf8");
  assert.match(index, /не является частью Apps Script payload/i);
  assert.match(index, /runtime-приёмку/i);
  assert.match(index, /Что намеренно не включено/i);
  assert.match(index, /feature\/test/);
  assert.match(index, /0123456789abcdef/);
  assert.match(index, /Build timestamp \(UTC\)/);
  console.log("Project Docs packager: 9 checks passed; 18 documents + provenance + index checksummed.");
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
