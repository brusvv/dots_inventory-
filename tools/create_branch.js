#!/usr/bin/env node
"use strict";

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const REGISTER = "docs/06_history/BRANCH_PROVENANCE.md";
const BRANCH_PATTERN = /^(feature|fix|test|docs|hotfix|release)\/[a-z0-9][a-z0-9-]*$/;
const BASE_PATTERN = /^(dev|main|(?:feature|fix|test|docs|hotfix|release)\/[a-z0-9][a-z0-9-]*)$/;
const SHA_PATTERN = /^[0-9a-f]{40}$/i;
const TICK = String.fromCharCode(96);

function runGit(args, options = {}) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
}

function parseArgs(argv) {
  const positional = [];
  const options = {};
  const optionNames = { "--base": "base", "--task": "task", "--owner": "owner", "--depends-on": "dependsOn" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (optionNames[arg]) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error("Missing value for " + arg);
      options[optionNames[arg]] = value;
    } else if (arg.startsWith("--")) {
      throw new Error("Unknown option: " + arg);
    } else positional.push(arg);
  }
  if (positional.length !== 1) {
    throw new Error("Usage: node tools/create_branch.js <branch-name> --base <branch> --task <description> --owner <responsible-owner> [--depends-on <branch>@<full-sha>]");
  }
  if (!options.base || !options.task || !options.owner) throw new Error("Both --base, --task and --owner are required.");
  return { branch: positional[0], ...options };
}

function markdownSafe(value) {
  return String(value).replace(/\r?\n/g, " ").split(TICK).join("'").trim();
}

function parseDependency(value) {
  if (!value) return null;
  const match = value.match(/^((?:feature|fix|test|docs|hotfix|release)\/[a-z0-9][a-z0-9-]*)@([0-9a-f]{40})$/i);
  if (!match) throw new Error("--depends-on must use <branch>@<full-40-character-sha>.");
  return { branch: match[1], sha: match[2].toLowerCase() };
}

function buildEntry({ branch, base, sha, createdAt, task, owner, dependsOn }) {
  return [
    "",
    "### " + TICK + branch + TICK,
    "",
    "- Created at (UTC): " + TICK + createdAt + TICK,
    "- Base ref: " + TICK + base + TICK,
    "- Base commit: " + TICK + sha + TICK,
    "- Purpose: " + markdownSafe(task),
    "- Responsible owner: " + markdownSafe(owner),
    "- Depends on: " + (dependsOn ? markdownSafe(dependsOn) : "none"),
    "- PR: pending",
    "- Notes: provenance captured at branch creation; this record is a consistency/audit trail, not cryptographic proof of the GitHub creation event.",
    ""
  ].join("\n");
}

function remoteHead(git, branch) {
  const output = git(["ls-remote", "--heads", "origin", branch]);
  if (!output) return null;
  const line = output.split(/\r?\n/).find(Boolean);
  const match = line && line.match(/^([0-9a-f]{40})\s+refs\/heads\/(.+)$/i);
  if (!match || match[2] !== branch) throw new Error("Could not resolve remote branch head for " + branch + ".");
  return match[1].toLowerCase();
}

function createBranch(input, deps = {}) {
  const git = deps.git || runGit;
  const readFile = deps.readFile || fs.readFileSync;
  const writeFile = deps.writeFile || fs.writeFileSync;
  const renameFile = deps.renameFile || fs.renameSync;
  const unlinkFile = deps.unlinkFile || fs.unlinkSync;
  const exists = deps.exists || fs.existsSync;
  const now = deps.now || (() => new Date());
  const root = deps.cwd || process.cwd();

  if (!BRANCH_PATTERN.test(input.branch)) throw new Error("Branch name must use an allowed prefix and lowercase kebab-case.");
  if (!BASE_PATTERN.test(input.base)) throw new Error("Base must be dev, main, or an existing branch using an allowed repository branch prefix.");
  if (!input.task || !String(input.task).trim()) throw new Error("Task description must not be empty.");
  if (!input.owner || !String(input.owner).trim()) throw new Error("Responsible owner must not be empty.");

  const dependency = parseDependency(input.dependsOn);
  if (dependency && dependency.branch !== input.base) throw new Error("--depends-on branch must be exactly the selected --base branch.");

  git(["rev-parse", "--show-toplevel"]);
  if (git(["status", "--porcelain"])) throw new Error("Working tree must be clean before creating a branch.");
  const registerPath = path.join(root, REGISTER);
  git(["check-ref-format", "--branch", input.branch]);
  git(["check-ref-format", "--branch", input.base]);

  const localExists = (() => {
    try { git(["show-ref", "--verify", "--quiet", "refs/heads/" + input.branch]); return true; }
    catch (_) { return false; }
  })();
  if (localExists) throw new Error("Local branch already exists: " + input.branch);
  if (remoteHead(git, input.branch)) throw new Error("Remote branch already exists: " + input.branch);

  git(["fetch", "origin", input.base]);
  const sha = git(["rev-parse", "--verify", "FETCH_HEAD"]).toLowerCase();
  if (!SHA_PATTERN.test(sha)) throw new Error("Could not resolve a full base commit SHA.");

  if (dependency) {
    const currentDependencyHead = remoteHead(git, dependency.branch);
    if (!currentDependencyHead) throw new Error("Dependency branch does not exist on origin: " + dependency.branch);
    if (currentDependencyHead !== dependency.sha) throw new Error("Dependency SHA does not match the current remote head of " + dependency.branch + ".");
    if (sha !== dependency.sha) throw new Error("Fetched base SHA does not match the pinned dependency SHA.");
  }

  const originalBranch = git(["branch", "--show-current"]);
  if (!originalBranch) throw new Error("Could not determine the current branch for safe rollback.");
  const createdAt = now().toISOString().replace(/\.\d{3}Z$/, "Z");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(createdAt) || Number.isNaN(Date.parse(createdAt))) {
    throw new Error("Clock did not return a canonical UTC timestamp.");
  }

  const dependencyRecord = dependency ? dependency.branch + " at " + dependency.sha : null;
  const entry = buildEntry({ ...input, sha, createdAt, dependsOn: dependencyRecord });
  const tempPath = path.join(path.dirname(registerPath), "." + path.basename(registerPath) + "." + process.pid + ".tmp");
  let switched = false;
  let tempWritten = false;

  try {
    git(["switch", "-c", input.branch, sha]);
    switched = true;
    if (!exists(registerPath)) throw new Error("Missing provenance register on selected base: " + REGISTER);
    const current = readFile(registerPath, "utf8");
    if (current.includes("### " + TICK + input.branch + TICK)) {
      throw new Error("Provenance entry already exists on selected base; refusing to duplicate it.");
    }
    const nextContent = current.trimEnd() + "\n" + entry;
    tempWritten = true;
    writeFile(tempPath, nextContent, "utf8");
    renameFile(tempPath, registerPath);
    tempWritten = false;
  } catch (error) {
    if (tempWritten) { try { unlinkFile(tempPath); } catch (_) {} }
    if (switched) {
      const rollbackErrors = [];
      try { git(["switch", originalBranch]); } catch (rollbackError) { rollbackErrors.push("could not switch back: " + rollbackError.message); }
      if (!rollbackErrors.length) {
        try { git(["branch", "-D", input.branch]); } catch (rollbackError) { rollbackErrors.push("could not delete the new local branch: " + rollbackError.message); }
      }
      if (rollbackErrors.length) throw new Error("Register write failed (" + error.message + "); rollback incomplete: " + rollbackErrors.join("; "));
    }
    throw new Error("Could not atomically write branch provenance; branch creation was rolled back: " + error.message);
  }

  return {
    branch: input.branch,
    base: input.base,
    base_sha: sha,
    created_at_utc: createdAt,
    responsible_owner: markdownSafe(input.owner),
    depends_on: dependencyRecord || "none",
    register: REGISTER,
    pr_provenance: [
      "## Branch provenance",
      "- **Base ref:** " + TICK + input.base + TICK,
      "- **Base commit:** " + TICK + sha + TICK,
      "- **Created at (UTC):** " + TICK + createdAt + TICK,
      "- **Purpose / task ID:** " + markdownSafe(input.task),
      "- **Responsible owner:** " + markdownSafe(input.owner),
      "- **Depends on:** " + (dependencyRecord || "none")
    ].join("\n")
  };
}

if (require.main === module) {
  try {
    const result = createBranch(parseArgs(process.argv.slice(2)));
    console.log(JSON.stringify(result, null, 2));
    console.log("\nNext: review and commit the generated register entry with the task changes, then push the branch.");
    console.log("\nPR description block:\n" + result.pr_provenance);
  } catch (error) {
    console.error("Branch creation failed: " + error.message);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, parseDependency, buildEntry, createBranch, remoteHead };
