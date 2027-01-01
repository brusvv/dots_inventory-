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

console.log(JSON.stringify({
  passed: true,
  cases: 4,
  regression_retained: ids(regression.retained),
  regression_candidates: ids(regression.candidates)
}, null, 2));
