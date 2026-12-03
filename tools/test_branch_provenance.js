#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { validate } = require("./validate_branch_provenance");
const { parseArgs, buildEntry, createBranch } = require("./create_branch");

const branch = "feature/example-task";
const sha = "a".repeat(40);
const created = "2026-12-03T02:00:00Z";
const purpose = "RC9: automate branch provenance";
const dependency = "none";
const register = [
  "# Branch provenance register",
  "",
  "### `feature/example-task`",
  "",
  `- Created at (UTC): \`${created}\``,
  "- Base ref: `dev`",
  `- Base commit: \`${sha}\``,
  `- Purpose: ${purpose}`,
  `- Depends on: ${dependency}`,
  "- PR: pending",
  "",
].join("\n");
const body = [
  "## Goal",
  "Automate provenance.",
  "",
  "## Branch provenance",
  "- **Base ref:** `dev`",
  `- **Base commit:** \`${sha}\``,
  `- **Created at (UTC):** \`${created}\``,
  `- **Purpose / task ID:** ${purpose}`,
  `- **Depends on:** ${dependency}`,
  "",
  "## Changes",
  "- Add tooling."
].join("\n");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  process.stdout.write("PASS " + name + "\n");
}

test("accepts matching register and PR provenance", () => {
  assert.equal(validate({ register, body, branch, base: "dev" }).status, "PASS");
});
test("rejects a PR base that differs from the recorded base", () => {
  assert.throws(() => validate({ register, body, branch, base: "main" }), /does not match PR base/);
});
test("rejects a PR SHA that differs from the register", () => {
  assert.throws(() => validate({ register, body: body.replace(sha, "b".repeat(40)), branch, base: "dev" }), /does not match the branch provenance register/);
});
test("rejects a missing provenance entry", () => {
  assert.throws(() => validate({ register, body, branch: "fix/missing", base: "dev" }), /No provenance register entry/);
});
test("allows NOT RECOVERED only for the explicit historical allowlist and recorded base", () => {
  const legacy = [
    "### `feature/github-updater-menu-folder`",
    "",
    "- Created at (UTC): `NOT RECOVERED`",
    "- Base ref: `feature/apps-script-modular-architecture`",
    "- Recovered base-lineage commit: `" + sha + "`",
    "- Purpose: historical branch",
    ""
  ].join("\n");
  assert.equal(validate({ register: legacy, body: "", branch: "feature/github-updater-menu-folder", base: "feature/apps-script-modular-architecture" }).status, "LEGACY_EXCEPTION");
  assert.throws(() => validate({ register: legacy, body: "", branch: "feature/github-updater-menu-folder", base: "dev" }), /Legacy branch PR base/);
});
test("rejects NOT RECOVERED for an unregistered historical branch", () => {
  const legacy = "### `feature/unknown-old-branch`\n\n- Created at (UTC): `NOT RECOVERED`\n- Recovered base-lineage commit: `" + sha + "`";
  assert.throws(() => validate({ register: legacy, body: "", branch: "feature/unknown-old-branch", base: "dev" }), /allowlisted historical branches/);
});
test("parses the branch creation CLI and optional dependency", () => {
  assert.deepEqual(parseArgs(["feature/example-task", "--base", "dev", "--task", "Task", "--depends-on", "feature/parent@" + sha]), {
    branch: "feature/example-task", base: "dev", task: "Task", dependsOn: "feature/parent@" + sha
  });
});
test("generates a complete register entry", () => {
  const entry = buildEntry({ branch, base: "dev", sha, createdAt: created, task: purpose, dependsOn: null });
  assert.match(entry, /Base commit: `[a-f0-9]{40}`/);
  assert.match(entry, /Created at \(UTC\): `2026-12-03T02:00:00Z`/);
  assert.match(entry, /Depends on: none/);
});
test("creates a branch from the fetched SHA and appends the matching register entry", () => {
  const calls = [];
  let written = "";
  const git = args => {
    calls.push(args);
    if (args[0] === "status") return "";
    if (args[0] === "show-ref") throw new Error("not found");
    if (args[0] === "rev-parse" && args[1] === "--verify") return sha;
    if (args[0] === "ls-remote") return "";
    return "";
  };
  const result = createBranch(
    { branch: "feature/generated-task", base: "dev", task: purpose },
    {
      git,
      exists: () => true,
      readFile: () => "# Branch provenance register\n",
      writeFile: (_path, content) => { written = content; },
      now: () => new Date("2026-12-03T02:00:00.000Z"),
      cwd: "/tmp/repo"
    }
  );
  assert.equal(result.base_sha, sha);
  assert.ok(calls.some(args => args[0] === "switch" && args[3] === sha));
  assert.match(written, /feature\/generated-task/);
  assert.ok(written.includes(sha));
  assert.ok(written.includes(created));
});

process.stdout.write("\n" + passed + " branch provenance tests passed.\n");
