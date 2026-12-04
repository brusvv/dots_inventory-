#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { validate } = require("./validate_branch_provenance");
const { parseArgs, parseDependency, buildEntry, createBranch } = require("./create_branch");

const TICK = String.fromCharCode(96);
const branch = "fix/example-task";
const sha = "a".repeat(40);
const created = "2026-12-04T10:38:26Z";
const purpose = "Integration tooling bootstrap";
const owner = "brusvv (repository owner)";
const dependency = "none";

const register = [
  "# Branch provenance register",
  "",
  "### " + TICK + branch + TICK,
  "",
  "- Created at (UTC): " + TICK + created + TICK,
  "- Base ref: " + TICK + "dev" + TICK,
  "- Base commit: " + TICK + sha + TICK,
  "- Purpose: " + purpose,
  "- Responsible owner: " + owner,
  "- Depends on: " + dependency,
  "- PR: pending",
  ""
].join("\n");

const body = [
  "## Goal",
  "Improve branch tooling.",
  "",
  "## Branch provenance",
  "- **Base ref:** " + TICK + "dev" + TICK,
  "- **Base commit:** " + TICK + sha + TICK,
  "- **Created at (UTC):** " + TICK + created + TICK,
  "- **Purpose / task ID:** " + purpose,
  "- **Responsible owner:** " + owner,
  "- **Depends on:** " + dependency,
  "",
  "## Changes",
  "- Harden helper."
].join("\n");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  process.stdout.write("PASS " + name + "\n");
}

function fakeGit(overrides = {}) {
  const calls = [];
  const git = args => {
    calls.push(args);
    if (overrides[args[0]]) return overrides[args[0]](args);
    if (args[0] === "status") return "";
    if (args[0] === "show-ref") throw new Error("not found");
    if (args[0] === "ls-remote") return "";
    if (args[0] === "rev-parse" && args[1] === "--verify") return sha;
    if (args[0] === "branch" && args[1] === "--show-current") return "dev";
    return "";
  };
  return { git, calls };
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

test("rejects missing or mismatched responsible owner", () => {
  assert.throws(() => validate({ register, body: body.replace(owner, "someone else"), branch, base: "dev" }), /Responsible owner does not match/);
  assert.throws(() => validate({ register: register.replace("- Responsible owner: " + owner, ""), body, branch, base: "dev" }), /missing or has invalid Responsible owner/);
});

test("accepts an allowlisted historical entry without recovered creation timestamp", () => {
  const legacy = [
    "### " + TICK + "feature/github-updater-menu-folder" + TICK,
    "- Created at (UTC): " + TICK + "NOT RECOVERED" + TICK,
    "- Base ref: " + TICK + "feature/apps-script-modular-architecture" + TICK,
    "- Recovered base-lineage commit: " + TICK + sha + TICK
  ].join("\n");
  assert.equal(validate({ register: legacy, body: "", branch: "feature/github-updater-menu-folder", base: "feature/apps-script-modular-architecture" }).status, "LEGACY_EXCEPTION");
});

test("rejects NOT RECOVERED for a branch outside the allowlist", () => {
  const legacy = "### " + TICK + "fix/unknown-old-branch" + TICK + "\n- Created at (UTC): " + TICK + "NOT RECOVERED" + TICK;
  assert.throws(() => validate({ register: legacy, body: "", branch: "fix/unknown-old-branch", base: "dev" }), /allowlisted historical branches/);
});

test("parses required owner and optional dependency from CLI", () => {
  assert.deepEqual(parseArgs([
    "fix/example-task", "--base", "dev", "--task", "Task", "--owner", "owner",
    "--depends-on", "feature/parent@" + sha
  ]), {
    branch: "fix/example-task", base: "dev", task: "Task", owner: "owner", dependsOn: "feature/parent@" + sha
  });
});

test("requires explicit owner", () => {
  assert.throws(() => parseArgs(["fix/example-task", "--base", "dev", "--task", "Task"]), /--owner/);
});

test("rejects malformed dependency syntax", () => {
  assert.throws(() => parseDependency("feature/parent@123"), /full-40-character-sha/);
});

test("rejects dependency branch that differs from selected base", () => {
  const { git } = fakeGit();
  assert.throws(() => createBranch({
    branch: "fix/example-task", base: "dev", task: purpose, owner,
    dependsOn: "feature/parent@" + sha
  }, { git, exists: () => true, readFile: () => "# register", cwd: "/tmp/repo" }), /exactly the selected --base/);
});

test("rejects a dependency SHA that differs from the current remote head", () => {
  const remoteSha = "b".repeat(40);
  const { git } = fakeGit({
    "ls-remote": args => args[3] === "feature/parent"
      ? remoteSha + "\trefs/heads/feature/parent"
      : ""
  });
  assert.throws(() => createBranch({
    branch: "fix/new-dependent", base: "feature/parent", task: purpose, owner,
    dependsOn: "feature/parent@" + sha
  }, { git, exists: () => true, readFile: () => "# register", cwd: "/tmp/repo" }), /current remote head/);
});

test("rejects a fetched base SHA that differs from the pinned dependency SHA", () => {
  const { git } = fakeGit({
    "ls-remote": args => args[3] === "feature/parent"
      ? sha + "\trefs/heads/feature/parent"
      : "",
    "rev-parse": args => args[1] === "--verify" ? "c".repeat(40) : ""
  });
  assert.throws(() => createBranch({
    branch: "fix/new-dependent", base: "feature/parent", task: purpose, owner,
    dependsOn: "feature/parent@" + sha
  }, { git, exists: () => true, readFile: () => "# register", cwd: "/tmp/repo" }), /Fetched base SHA/);
});

test("rejects a register dependency that does not match the recorded base", () => {
  const invalidRegister = register.replace("- Depends on: none", "- Depends on: feature/parent at " + "b".repeat(40));
  assert.throws(() => validate({ register: invalidRegister, body, branch, base: "dev" }), /Recorded dependency must match/);
});

test("generates owner and dependency fields in a register entry", () => {
  const entry = buildEntry({ branch, base: "dev", sha, createdAt: created, task: purpose, owner, dependsOn: null });
  assert.match(entry, new RegExp("Base commit: " + TICK + "([a-f0-9]{40})" + TICK));
  assert.match(entry, /Responsible owner: brusvv/);
  assert.match(entry, /Depends on: none/);
});

test("creates a branch from the fetched SHA and reads provenance from that selected base", () => {
  const { git: fakeGitCommand, calls } = fakeGit();
  let onSelectedBase = false;
  const git = args => {
    const result = fakeGitCommand(args);
    if (args[0] === "switch" && args[1] === "-c") onSelectedBase = true;
    return result;
  };
  let written = "";
  let renamed = false;
  const result = createBranch(
    { branch, base: "dev", task: purpose, owner },
    {
      git,
      exists: () => {
        assert.equal(onSelectedBase, true, "register existence must be checked on the selected base");
        return true;
      },
      readFile: () => {
        assert.equal(onSelectedBase, true, "register must be read after switching to the selected base");
        return "# Branch provenance register\n";
      },
      writeFile: (_path, content) => { written = content; },
      renameFile: () => { renamed = true; },
      now: () => new Date("2026-12-04T10:38:26.000Z"),
      cwd: "/tmp/repo"
    }
  );
  assert.equal(result.base_sha, sha);
  assert.ok(calls.some(args => args[0] === "switch" && args[1] === "-c" && args[3] === sha));
  assert.ok(renamed);
  assert.match(written, /fix\/example-task/);
  assert.ok(written.includes(owner));
  assert.ok(written.includes(created));
  assert.match(result.pr_provenance, /Responsible owner/);
});

test("rolls back the local branch when the atomic register write fails", () => {
  const calls = [];
  const git = args => {
    calls.push(args);
    if (args[0] === "status") return "";
    if (args[0] === "show-ref") throw new Error("not found");
    if (args[0] === "ls-remote") return "";
    if (args[0] === "rev-parse" && args[1] === "--verify") return sha;
    if (args[0] === "branch" && args[1] === "--show-current") return "dev";
    return "";
  };
  assert.throws(() => createBranch(
    { branch, base: "dev", task: purpose, owner },
    {
      git,
      exists: () => true,
      readFile: () => "# register",
      writeFile: () => { throw new Error("disk full"); },
      now: () => new Date("2026-12-04T10:38:26.000Z"),
      cwd: "/tmp/repo"
    }
  ), /rolled back/);
  assert.ok(calls.some(args => args[0] === "switch" && args[1] === "dev"));
  assert.ok(calls.some(args => args[0] === "branch" && args[1] === "-D" && args[2] === branch));
});

process.stdout.write("\n" + passed + " branch provenance tests passed.\n");
