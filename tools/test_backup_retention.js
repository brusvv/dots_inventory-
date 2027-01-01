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


function makeRetentionFile(id, level, createdAt, overrides, initiallyTrashed) {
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
  let trashed = initiallyTrashed === true;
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

// A trashed newer FULL must not displace the newest live FULL protection point.
const liveWindow = Array.from({ length: 10 }, (_, index) =>
  makeRetentionFile("live-sampled-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 3, 0, 20 - index)).toISOString()));
const trashedNewerFull = makeRetentionFile(
  "trashed-newer-full", "FULL", "2026-12-15T00:00:00.000Z", {}, true);
const liveOlderFull = makeRetentionFile(
  "live-older-full", "FULL", "2026-12-01T00:00:00.000Z");
const trashedFullInventory = liveWindow.concat([trashedNewerFull, liveOlderFull]);
const trashedFullResult = withPruneEnvironment(trashedFullInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }));
assert.equal(trashedFullResult.status, "COMPLETED");
assert.equal(trashedFullResult.eligible, 11, "trashed backups must be excluded from retention eligibility");
assert.equal(trashedFullResult.trashed_skipped, 1, "trashed backup must be explicitly counted as skipped");
assert.equal(trashedFullResult.kept, 11);
assert.equal(trashedFullResult.trashed, 0, "the only live FULL backup must not be trashed");
assert.equal(trashedFullResult.protected_full_backup_id, "live-older-full",
  "the newest live FULL, not a trashed FULL, must be the protection point");
assert.equal(trashedNewerFull.file.isTrashed(), true, "pre-existing trashed FULL remains trashed");
assert.equal(liveOlderFull.file.isTrashed(), false, "live FULL must survive retention");

// Missing trash-state inspection must fail closed before any backup can be deleted.
const uninspectable = makeRetentionFile(
  "uninspectable", "SAMPLED", "2026-11-15T00:00:00.000Z");
delete uninspectable.file.isTrashed;
const validForFailClosed = makeRetentionFile(
  "valid-for-fail-closed", "SAMPLED", "2027-01-03T00:00:00.000Z");
assert.throws(() => withPruneEnvironment([validForFailClosed, uninspectable], () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  })), /File.isTrashed недоступен/);
assert.equal(validForFailClosed.file.isTrashed(), false,
  "retention must not delete any file when trash state cannot be inspected");

// A changed candidate set after confirmation must abort without any trash writes.
const staleInventory = Array.from({ length: 11 }, (_, index) =>
  makeRetentionFile("stale-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 4, 0, 30 - index)).toISOString()));
const stalePreview = withPruneEnvironment(staleInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }, { dry_run: true }));
assert.equal(stalePreview.status, "DRY_RUN");
assert.equal(stalePreview.candidate_count, 1);
staleInventory.push(makeRetentionFile(
  "stale-newer-arrival", "SAMPLED", "2027-01-05T00:00:00.000Z"));
const staleResult = withPruneEnvironment(staleInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }, { expected_preview: stalePreview }));
assert.equal(staleResult.status, "STALE_PREVIEW");
assert.equal(staleResult.write_performed, false);
assert.equal(staleResult.trashed, 0);
assert.ok(staleInventory.every((item) => !item.file.isTrashed()),
  "a stale confirmation must not trash any backup");

// An unchanged preview authorizes only the exact candidate set it displayed.
const confirmedInventory = Array.from({ length: 11 }, (_, index) =>
  makeRetentionFile("confirmed-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 6, 0, 30 - index)).toISOString()));
const confirmedPreview = withPruneEnvironment(confirmedInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }, { dry_run: true }));
const confirmedResult = withPruneEnvironment(confirmedInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }, { expected_preview: confirmedPreview }));
assert.equal(confirmedResult.status, "COMPLETED");
assert.equal(confirmedResult.trashed, 1);
assert.equal(
  confirmedInventory.filter((item) => item.file.isTrashed()).map((item) => item.file.getId()).join("|"),
  confirmedPreview.candidates.map((item) => item.file_id).join("|"),
  "execution must trash exactly the candidate IDs shown in the confirmed preview"
);

const menuSource = context.di3PruneSpreadsheetBackupsFromMenu.toString();
assert.ok(menuSource.includes("di3WithLock_"),
  "confirmed retention execution must run inside ScriptLock");
assert.ok(menuSource.includes("expected_preview"),
  "menu must pass the displayed preview as an execution precondition");

// Sidecar deletion requires the manifest-linked ID plus exact name, MIME type and folder.
function makeSidecar(id, name, mimeType, parentIds) {
  let trashed = false;
  return {
    getId: () => id,
    getName: () => name,
    getMimeType: () => mimeType,
    getParents: () => {
      let index = 0;
      return {
        hasNext: () => index < parentIds.length,
        next: () => ({ getId: () => parentIds[index++] })
      };
    },
    setTrashed: (value) => { if (value === true) trashed = true; },
    isTrashed: () => trashed
  };
}
function runSidecarPrune(sidecar, lookupError) {
  const backups = [
    makeRetentionFile("sidecar-new", "SAMPLED", "2027-01-07T00:00:00.000Z"),
    makeRetentionFile("sidecar-old", "SAMPLED", "2027-01-01T00:00:00.000Z",
      { manifest_file_id: "sidecar-1" })
  ];
  const originalDriveApp = context.DriveApp;
  context.DriveApp = {
    getFileById: (id) => {
      if (id !== "sidecar-1") throw new Error("unexpected sidecar id");
      if (lookupError) throw new Error("sidecar lookup failed");
      return sidecar;
    }
  };
  try {
    const result = withPruneEnvironment(backups, () =>
      context.di3PruneSpreadsheetBackups_({
        source_spreadsheet_id: "source-1",
        backup_folder_id: "folder-1"
      }), 1);
    return { result, backup: backups[1] };
  } finally {
    if (originalDriveApp === undefined) delete context.DriveApp;
    else context.DriveApp = originalDriveApp;
  }
}
const validSidecar = makeSidecar(
  "sidecar-1", "DI3_BACKUP_sidecar-old.manifest.json", "application/json", ["folder-1"]);
const validSidecarRun = runSidecarPrune(validSidecar, false);
assert.equal(validSidecarRun.result.status, "COMPLETED");
assert.equal(validSidecarRun.backup.file.isTrashed(), true);
assert.equal(validSidecar.isTrashed(), true, "only a manifest-linked sidecar in the backup folder is trashed");

const wrongNameSidecar = makeSidecar(
  "sidecar-1", "unrelated.manifest.json", "application/json", ["folder-1"]);
const wrongNameRun = runSidecarPrune(wrongNameSidecar, false);
assert.equal(wrongNameRun.result.status, "COMPLETED_WITH_WARNINGS");
assert.equal(wrongNameRun.backup.file.isTrashed(), true);
assert.equal(wrongNameSidecar.isTrashed(), false, "sidecar with a mismatched name must remain untouched");

const wrongMimeSidecar = makeSidecar(
  "sidecar-1", "DI3_BACKUP_sidecar-old.manifest.json", "text/plain", ["folder-1"]);
const wrongMimeRun = runSidecarPrune(wrongMimeSidecar, false);
assert.equal(wrongMimeRun.result.status, "COMPLETED_WITH_WARNINGS");
assert.equal(wrongMimeSidecar.isTrashed(), false, "sidecar with a mismatched MIME type must remain untouched");

const foreignFolderSidecar = makeSidecar(
  "sidecar-1", "DI3_BACKUP_sidecar-old.manifest.json", "application/json", ["other-folder"]);
const foreignFolderRun = runSidecarPrune(foreignFolderSidecar, false);
assert.equal(foreignFolderRun.result.status, "COMPLETED_WITH_WARNINGS");
assert.equal(foreignFolderSidecar.isTrashed(), false, "sidecar outside the configured backup folder must remain untouched");

const missingSidecarRun = runSidecarPrune(null, true);
assert.equal(missingSidecarRun.result.status, "COMPLETED_WITH_WARNINGS");
assert.match(missingSidecarRun.result.errors.join(" "), /sidecar lookup failed/);

// With multiple FULL backups, protect the newest FULL and allow older FULL copies to age out.
const multipleFullInventory = Array.from({ length: 10 }, (_, index) =>
  makeRetentionFile("multi-sampled-" + index, "SAMPLED",
    new Date(Date.UTC(2027, 0, 8, 0, 30 - index)).toISOString()));
const newestFull = makeRetentionFile(
  "multi-full-newest", "FULL", "2026-12-20T00:00:00.000Z");
const olderFull = makeRetentionFile(
  "multi-full-older", "FULL", "2026-12-10T00:00:00.000Z");
multipleFullInventory.push(newestFull, olderFull);
const multipleFullResult = withPruneEnvironment(multipleFullInventory, () =>
  context.di3PruneSpreadsheetBackups_({
    source_spreadsheet_id: "source-1",
    backup_folder_id: "folder-1"
  }));
assert.equal(multipleFullResult.status, "COMPLETED");
assert.equal(multipleFullResult.protected_full_backup_id, "multi-full-newest");
assert.equal(newestFull.file.isTrashed(), false, "newest FULL must be preserved");
assert.equal(olderFull.file.isTrashed(), true, "older FULL outside keep_last may be pruned");
assert.equal(multipleFullResult.trashed, 1);

// Exercise the real menu confirmation control flow with isolated UI and lock stubs.
function runMenuConfirmation(answer) {
  const original = {
    spreadsheetApp: context.SpreadsheetApp,
    getSpreadsheet: context.di3GetSpreadsheet,
    getFolder: context.di3GetBackupFolder_,
    prune: context.di3PruneSpreadsheetBackups_,
    withLock: context.di3WithLock_
  };
  const calls = { alerts: 0, lock: false, writes: 0, expectedPreview: null };
  const preview = {
    status: "DRY_RUN",
    enabled: true,
    dry_run: true,
    keep_last: 1,
    scanned: 2,
    eligible: 2,
    trashed_skipped: 0,
    kept: 1,
    protected_full_backup_id: null,
    candidate_count: 1,
    candidates: [{ file_id: "menu-old", file_name: "DI3_BACKUP_menu-old", created_at_utc: "2026-01-01T00:00:00.000Z" }],
    trashed: 0,
    protected: 0,
    errors: []
  };
  const ui = {
    ButtonSet: { OK: "OK", YES_NO: "YES_NO" },
    Button: { YES: "YES", NO: "NO", CLOSE: "CLOSE" },
    alert: () => {
      calls.alerts++;
      return answer;
    }
  };
  try {
    context.SpreadsheetApp = { getUi: () => ui };
    context.di3GetSpreadsheet = () => ({ getId: () => "source-1" });
    context.di3GetBackupFolder_ = () => ({ getId: () => "folder-1" });
    context.di3PruneSpreadsheetBackups_ = (scope, options) => {
      if (options && options.dry_run === true) return preview;
      calls.writes++;
      calls.expectedPreview = options && options.expected_preview;
      return { status: "COMPLETED", kept: 1, trashed: 1, protected: 0, errors: [] };
    };
    context.di3WithLock_ = (callback) => {
      calls.lock = true;
      return callback();
    };
    const result = context.di3PruneSpreadsheetBackupsFromMenu();
    return { result, calls, preview };
  } finally {
    context.SpreadsheetApp = original.spreadsheetApp;
    context.di3GetSpreadsheet = original.getSpreadsheet;
    context.di3GetBackupFolder_ = original.getFolder;
    context.di3PruneSpreadsheetBackups_ = original.prune;
    context.di3WithLock_ = original.withLock;
  }
}
const noConfirmation = runMenuConfirmation("NO");
assert.equal(noConfirmation.result.status, "CANCELLED");
assert.equal(noConfirmation.result.write_performed, false);
assert.equal(noConfirmation.calls.writes, 0);
assert.equal(noConfirmation.calls.lock, false, "NO must not enter the mutation lock");

const dismissedConfirmation = runMenuConfirmation("CLOSE");
assert.equal(dismissedConfirmation.result.status, "CANCELLED");
assert.equal(dismissedConfirmation.calls.writes, 0);
assert.equal(dismissedConfirmation.calls.lock, false, "dismissal must not enter the mutation lock");

const yesConfirmation = runMenuConfirmation("YES");
assert.equal(yesConfirmation.result.status, "COMPLETED");
assert.equal(yesConfirmation.calls.writes, 1);
assert.equal(yesConfirmation.calls.lock, true, "YES must execute under ScriptLock");
assert.equal(yesConfirmation.calls.expectedPreview, yesConfirmation.preview,
  "YES must bind execution to the exact preview shown to the user");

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
  cases: 20,
  regression_retained: ids(regression.retained),
  regression_candidates: ids(regression.candidates)
}, null, 2));
