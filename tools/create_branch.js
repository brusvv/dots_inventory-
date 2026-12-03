#!/usr/bin/env node
"use strict";

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const REGISTER = "docs/06_history/BRANCH_PROVENANCE.md";

function runGit(args, options = {}) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
}

function parseArgs(argv) {
  const positional = [];
  const options = {};
  const optionNames = { "--base": "base", "--task": "task", "--depends-on": "dependsOn" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (optionNames[arg]) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${arg}`);
      options[optionNames[arg]] = value;
    } else if (arg.startsWith("--")) {
      throw new Error(`Unknown option: ${arg}`);
    } else positional.push(arg);
  }
  if (positional.length !== 1) throw new Error("Usage: node tools/create_branch.js <branch-name> --base <branch> --task <description> [--depends-on <branch>@<sha>]");
  if (!options.base || !options.task) throw new Error("Both --base and --task are required.");
  return { branch: positional[0], ...options };
}

function markdownSafe(value) {
  return value.replace(/\r?\n/g, " ").replace(/`/g, "'").trim();
}

function buildEntry({ branch, base, sha, createdAt, task, dependsOn }) {
  return [
    "",
    `### \`${branch}\``,
    "",
    `- Created at (UTC): \`${createdAt}\``,
    `- Base ref: \`${base}\``,
    `- Base commit: \`${sha}\``,
    `- Purpose: ${markdownSafe(task)}`,
    `- Depends on: ${dependsOn ? markdownSafe(dependsOn) : "none"}`,
    "- PR: pending",
    "- Notes: provenance captured automatically at branch creation.",
    ""
  ].join("\n");
}

function createBranch(input, deps = {}) {
  const git = deps.git || runGit;
  const readFile = deps.readFile || fs.readFileSync;
  const writeFile = deps.writeFile || fs.writeFileSync;
  const exists = deps.exists || fs.existsSync;
  const now = deps.now || (() => new Date());
  const root = deps.cwd || process.cwd();

  if (!/^(feature|fix|test|docs|hotfix|release)\/[a-z0-9][a-z0-9-]*$/.test(input.branch)) {
    throw new Error("Branch name must use an allowed prefix and lowercase kebab-case.");
  }
  git(["rev-parse", "--show-toplevel"]);
  if (git(["status", "--porcelain"])) throw new Error("Working tree must be clean before creating a branch.");
  if (!exists(path.join(root, REGISTER))) throw new Error(`Missing provenance register: ${REGISTER}`);
  git(["check-ref-format", "--branch", input.branch]);
  git(["check-ref-format", "--branch", input.base]);
  const localExists = (() => { try { git(["show-ref", "--verify", "--quiet", `refs/heads/${input.branch}`]); return true; } catch (_) { return false; } })();
  if (localExists) throw new Error(`Local branch already exists: ${input.branch}`);

  git(["fetch", "origin", input.base]);
  const sha = git(["rev-parse", "--verify", "FETCH_HEAD"]);
  if (!/^[0-9a-f]{40}$/i.test(sha)) throw new Error("Could not resolve a full base commit SHA.");
  const remoteExists = git(["ls-remote", "--heads", "origin", input.branch]);
  if (remoteExists) throw new Error(`Remote branch already exists: ${input.branch}`);

  const registerPath = path.join(root, REGISTER);
  const current = readFile(registerPath, "utf8");
  if (current.includes(`### \`${input.branch}\``)) throw new Error("Provenance entry already exists; refusing to duplicate it.");
  const createdAt = now().toISOString().replace(/\.\d{3}Z$/, "Z");
  git(["switch", "-c", input.branch, sha]);
  const entry = buildEntry({ ...input, sha, createdAt });
  writeFile(registerPath, current.trimEnd() + "\n" + entry, "utf8");

  return {
    branch: input.branch,
    base: input.base,
    base_sha: sha,
    created_at_utc: createdAt,
    register: REGISTER,
    pr_provenance: [
      "## Branch provenance",
      `- **Base ref:** \`${input.base}\``,
      `- **Base commit:** \`${sha}\``,
      `- **Created at (UTC):** \`${createdAt}\``,
      `- **Purpose / task ID:** ${markdownSafe(input.task)}`,
      `- **Depends on:** ${input.dependsOn ? markdownSafe(input.dependsOn) : "none"}`
    ].join("\n")
  };
}

if (require.main === module) {
  try {
    const input = parseArgs(process.argv.slice(2));
    const result = createBranch(input);
    console.log(JSON.stringify(result, null, 2));
    console.log("\nNext: review the generated register entry, commit it with the task changes, then push the branch.");
    console.log("\nPR description block:\n" + result.pr_provenance);
  } catch (error) {
    console.error(`Branch creation failed: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, buildEntry, createBranch };
