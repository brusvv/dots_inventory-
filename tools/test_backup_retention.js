"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "src/apps_script/32_DI3_BackupRestore.gs"), "utf8");
const context = vm.createContext({});
vm.runInContext(source, context, { filename: "32_DI3_BackupRestore.gs", timeout: 5000 });

function backup(id, level, createdAt) {
  return {
    file: { getId: () => id },
    manifest: { verification_level: level },
    created_at_utc: createdAt
  };
}
function select(items, keepLast = 10) {
  return context.di3SelectBackupRetentionSet_(items, keepLast);
}
function ids(items) {
  return Array.from(items, (item) => item.file.getId());
}

const newestSampled = Array.from({ length: 10 }, (_, index) =>
  backup("sampled-" + index, "SAMPLED", new Date(Date.UTC(2027, 0, 1, 0, 10 - index)).toISOString()));
const oldestFull = backup("last-full", "FULL", "2026-12-01T00:00:00.000Z");
const regression = select(newestSampled.concat(oldestFull));
assert.equal(regression.retained.length, 11, "must retain newest 10 plus the newest FULL backup");
assert.ok(ids(regression.retained).includes("last-full"), "last FULL backup must be protected");
assert.equal(regression.candidates.length, 0, "no backup should be deleted in the 10 SAMPLED + 1 FULL regression case");
assert.equal(regression.protected_full_backup.file.getId(), "last-full");

const fullInsideWindow = select([backup("full-new", "FULL", "2027-01-01T00:20:00.000Z")]
  .concat(newestSampled));
assert.equal(fullInsideWindow.retained.length, 10, "do not retain an extra FULL backup when one is already in the window");
assert.equal(fullInsideWindow.candidates.length, 1);

const noFull = select(newestSampled.concat(backup("sampled-old", "SAMPLED", "2026-12-01T00:00:00.000Z")));
assert.equal(noFull.retained.length, 10, "preserve ordinary keep_last behavior when no FULL backup exists");
assert.deepEqual(ids(noFull.candidates), ["sampled-old"]);

const mixedManifest = backup("mixed", undefined, "2026-11-01T00:00:00.000Z");
mixedManifest.manifest.verification = { verification_level: "FULL" };
const fallback = select(newestSampled.concat(mixedManifest));
assert.ok(ids(fallback.retained).includes("mixed"), "support nested verification_level in compatible manifests");


function makeRetentionFile(id, level, createdAt, overrides) {
  const manifest = Object.assign({
    format_version: 2,
    backup_kind: "DI3_SPREADSHEET_FULL_COPY",
    verification_status: "VERIFIED",
    backup_file_id: id,
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1",
    created_at_utc: createdAt,
    verification_level: level
  }, overrides || {});
  let trashed = false;
  return {
    file: {
      getId: () => id,
      getName: () => "DI3_BACKUP_" + id,
      getMimeType: () => "application/vnd.google-apps.spreadsheet",
      getDescription: () => JSON.stringify(manifest),
      setTrashed: (value) => { if (value !== true) throw new Error("expected trash=true"); trashed = true; },
      isTrashed: () => trashed
    },
    manifest
  };
}

function withPruneEnvironment(items, callback, keepLast = 10) {
  const originalConfig = context.di3GetBackupConfig_;
  const originalFolder = context.di3GetBackupFolder_;
  const originalParser = context.di3ParseBackupManifestFromDescription_;
  const folder = {
    getId: () => "folder-1",
    getFiles: () => {
      let index = 0;
      return { hasNext: () => index < items.length, next: () => items[index++].file };
    }
  };
  try {
    context.di3GetBackupConfig_ = () => ({
      file_prefix: "DI3_BACKUP_",
      retention: { enabled: true, keep_last: keepLast }
    });
    context.di3GetBackupFolder_ = () => folder;
    context.di3ParseBackupManifestFromDescription_ = (description) => JSON.parse(description);
    return callback();
  } finally {
    context.di3GetBackupConfig_ = originalConfig;
    context.di3GetBackupFolder_ = originalFolder;
    context.di3ParseBackupManifestFromDescription_ = originalParser;
  }
}

const endToEndSampled = Array.from({ length: 10 }, (_, index) =>
  makeRetentionFile("sampled-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 1, 0, 10 - index)).toISOString()));
const endToEndFull = makeRetentionFile("last-full", "FULL", "2026-12-01T00:00:00.000Z");
const endToEnd = endToEndSampled.concat(endToEndFull);
const pruneResult = withPruneEnvironment(endToEnd, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }));
assert.equal(pruneResult.status, "COMPLETED");
assert.equal(pruneResult.eligible, 11);
assert.equal(pruneResult.kept, 11);
assert.equal(pruneResult.trashed, 0, "pruning must not trash the only FULL backup or any member of the keep_last window");
assert.equal(pruneResult.protected_full_backup_id, "last-full");
assert.equal(endToEndFull.file.isTrashed(), false, "the only FULL backup must remain outside the newest sampled window");

const protectedFiles = [
  makeRetentionFile("valid-sampled", "SAMPLED", "2027-01-01T00:00:00.000Z"),
  makeRetentionFile("manual", "FULL", "2026-12-31T00:00:00.000Z", { backup_kind: "MANUAL" }),
  makeRetentionFile("wrong-source", "FULL", "2026-12-30T00:00:00.000Z", { source_spreadsheet_id: "other-source" }),
  makeRetentionFile("pending", "FULL", "2026-12-29T00:00:00.000Z", { verification_status: "PENDING" })
];
const protectedResult = withPruneEnvironment(protectedFiles, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }), 1);
assert.equal(protectedResult.eligible, 1);
assert.equal(protectedResult.protected, 3);
assert.equal(protectedResult.trashed, 0);
assert.ok(protectedFiles.slice(1).every((item) => !item.file.isTrashed()),
  "manual, foreign and pending backups must remain untouched");


const excessSampled = Array.from({ length: 11 }, (_, index) =>
  makeRetentionFile("excess-sampled-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 1, 0, 20 - index)).toISOString()));
const protectedOldFull = makeRetentionFile("protected-old-full", "FULL", "2026-11-01T00:00:00.000Z");
const excessInventory = excessSampled.concat(protectedOldFull);
const excessResult = withPruneEnvironment(excessInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }));
assert.equal(excessResult.status, "COMPLETED");
assert.equal(excessResult.eligible, 12);
assert.equal(excessResult.kept, 11, "keep newest 10 sampled backups plus the older FULL backup");
assert.equal(excessResult.trashed, 1, "only the sampled backup outside both retention protections may be trashed");
assert.equal(protectedOldFull.file.isTrashed(), false, "the only FULL backup must survive pruning");
assert.equal(excessSampled[10].file.isTrashed(), true, "the oldest sampled backup outside the window must be pruned");
assert.ok(excessSampled.slice(0, 10).every((item) => !item.file.isTrashed()),
  "all members of the newest keep_last window must remain");

const dryRunInventory = Array.from({ length: 11 }, (_, index) =>
  makeRetentionFile("dry-sampled-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 2, 0, 20 - index)).toISOString()));
const dryRunFull = makeRetentionFile("dry-old-full", "FULL", "2026-10-01T00:00:00.000Z");
const dryRunItems = dryRunInventory.concat(dryRunFull);
const dryRunResult = withPruneEnvironment(dryRunItems, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }, { dry_run: true }));
assert.equal(dryRunResult.status, "DRY_RUN");
assert.equal(dryRunResult.kept, 11);
assert.equal(dryRunResult.candidate_count, 1);
assert.deepEqual(Array.from(dryRunResult.candidates, (item) => item.file_id), ["dry-sampled-10"]);
assert.equal(dryRunResult.protected_full_backup_id, "dry-old-full");
assert.ok(dryRunItems.every((item) => !item.file.isTrashed()), "dry run must not trash any backup");

console.log(JSON.stringify({
  passed: true,
  cases: 8,
  regression_retained: ids(regression.retained),
  regression_candidates: ids(regression.candidates)
}, null, 2));
