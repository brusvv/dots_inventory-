#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const REGISTER = "docs/06_history/BRANCH_PROVENANCE.md";
const LEGACY_ALLOWLIST = new Set(["feature/github-updater-menu-folder"]);
const TICK = String.fromCharCode(96);

function entryForBranch(register, branch) {
  const marker = "### " + TICK + branch + TICK;
  const start = register.indexOf(marker);
  if (start < 0) return null;
  const tail = register.slice(start + marker.length);
  const next = tail.search(/^### /m);
  return (next < 0 ? tail : tail.slice(0, next)).trim();
}

function field(block, pattern, label) {
  const match = block.match(pattern);
  if (!match) throw new Error("Register entry is missing or has invalid " + label + ".");
  return match[1].trim();
}

function validate({ register, body, branch, base }) {
  const block = entryForBranch(register, branch);
  if (!block) throw new Error("No provenance register entry found for " + branch + ".");

  const createdLine = block.match(/^- Created at \(UTC\): \u0060([^\u0060]+)\u0060$/m);
  if (createdLine && createdLine[1] === "NOT RECOVERED") {
    if (!LEGACY_ALLOWLIST.has(branch)) throw new Error("NOT RECOVERED is permitted only for explicitly allowlisted historical branches.");
    const legacyBase = field(block, /^- Base ref: \u0060([^\u0060]+)\u0060$/m, "legacy Base ref");
    if (legacyBase !== base) throw new Error("Legacy branch PR base does not match its recorded base ref.");
    if (!/^- Recovered base-lineage commit: \u0060[0-9a-f]{40}\u0060/mi.test(block) &&
        !/^- Base commit: \u0060NOT RECOVERED\u0060$/m.test(block)) {
      throw new Error("Legacy exception requires an explicit NOT RECOVERED provenance record.");
    }
    return { status: "LEGACY_EXCEPTION", branch, message: "Historical provenance is explicitly unrecovered; strict creation-time validation is waived." };
  }

  const recordedBase = field(block, /^- Base ref: \u0060([^\u0060]+)\u0060$/m, "Base ref");
  const recordedSha = field(block, /^- Base commit: \u0060([0-9a-f]{40})\u0060$/mi, "Base commit");
  const recordedAt = field(block, /^- Created at \(UTC\): \u0060(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)\u0060$/m, "Created at (UTC)");
  const recordedPurpose = field(block, /^- Purpose: (.+\S)$/m, "Purpose");
  const recordedOwner = field(block, /^- Responsible owner: (.+\S)$/m, "Responsible owner");
  const recordedDependency = field(block, /^- Depends on: (.+\S)$/m, "Depends on");

  if (Number.isNaN(Date.parse(recordedAt)) || new Date(recordedAt).toISOString().replace(/\.\d{3}Z$/, "Z") !== recordedAt) {
    throw new Error("Register creation timestamp is not a valid canonical UTC timestamp.");
  }
  if (recordedBase !== base) throw new Error("Recorded base ref (" + recordedBase + ") does not match PR base (" + base + ").");
  if (recordedDependency !== "none") {
    const dep = recordedDependency.match(/^((?:feature|fix|test|docs|hotfix|release)\/[a-z0-9][a-z0-9-]*) at ([0-9a-f]{40})$/i);
    if (!dep || dep[1] !== recordedBase || dep[2].toLowerCase() !== recordedSha.toLowerCase()) {
      throw new Error("Recorded dependency must match the PR base branch and exact base SHA.");
    }
  }

  const heading = "## Branch provenance";
  const headingAt = body.indexOf(heading);
  if (headingAt < 0) throw new Error("PR description must contain a '## Branch provenance' section.");
  const contentStart = headingAt + heading.length;
  const nextHeading = body.indexOf("\n## ", contentStart);
  const prBlock = body.slice(contentStart, nextHeading < 0 ? body.length : nextHeading);

  const prBase = field(prBlock, /^- \*\*Base ref:\*\* \u0060([^\u0060]+)\u0060$/m, "PR Base ref");
  const prSha = field(prBlock, /^- \*\*Base commit:\*\* \u0060([0-9a-f]{40})\u0060$/mi, "PR Base commit");
  const prAt = field(prBlock, /^- \*\*Created at \(UTC\):\*\* \u0060(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)\u0060$/m, "PR Created at");
  const prPurpose = field(prBlock, /^- \*\*Purpose \/ task ID:\*\* (.+\S)$/m, "PR Purpose / task ID");
  const prOwner = field(prBlock, /^- \*\*Responsible owner:\*\* (.+\S)$/m, "PR Responsible owner");
  const prDependency = field(prBlock, /^- \*\*Depends on:\*\* (.+\S)$/m, "PR Depends on");

  const pairs = [
    ["Base ref", prBase, recordedBase],
    ["Base commit", prSha, recordedSha],
    ["Created at (UTC)", prAt, recordedAt],
    ["Purpose / task ID", prPurpose, recordedPurpose],
    ["Responsible owner", prOwner, recordedOwner],
    ["Depends on", prDependency, recordedDependency]
  ];
  for (const [label, actual, expected] of pairs) {
    if (actual !== expected) throw new Error("PR " + label + " does not match the branch provenance register.");
  }
  return { status: "PASS", branch, base: recordedBase, base_sha: recordedSha, created_at_utc: recordedAt, responsible_owner: recordedOwner };
}

if (require.main === module) {
  try {
    const registerPath = process.env.PROVENANCE_REGISTER_PATH || path.resolve(process.env.GITHUB_WORKSPACE || process.cwd(), REGISTER);
    const register = fs.readFileSync(registerPath, "utf8");
    const result = validate({
      register,
      body: process.env.PR_BODY || "",
      branch: process.env.PR_HEAD || "",
      base: process.env.PR_BASE || ""
    });
    console.log("Branch provenance " + result.status + ": " + result.branch);
    if (result.message) console.log(result.message);
  } catch (error) {
    console.error("Branch provenance validation failed: " + error.message);
    process.exitCode = 1;
  }
}

module.exports = { entryForBranch, validate };
