# UPD-01 — GitHub Updater Source Backup Retention Integrity Audit

**Audit date:** 2027-01-02  
**Repository:** `brusvv/dots_inventory-`  
**Exact PR head:** `7c14e0a2dbde6c98bf297cc13cf5ed7286175ec2`  
**Finding:** CONFIRMED in the original implementation  
**Remediation:** Source + regression tests + CI PASS in PR #64  
**Runtime:** No live Drive or Apps Script operation performed.

## 1. Original behavior and risk

The original `di3PruneSuccessfulInstallSourceBackups()` implementation selected candidates by:
- backup filename prefix;
- Drive description marker;
- metadata `status: VERIFIED`;
- `purpose: INSTALL_SUCCESS`;
- matching Script ID;
- parseable install/creation timestamp.

It did not reopen the stored Drive blob and did not call `di3VerifyAppsScriptSourceBackupEnvelope` before adding the file to the eligible set.

Therefore a backup whose content had become corrupted after its description was marked VERIFIED could still count as an eligible successful-install snapshot. If it was the newest candidate, it could displace an older usable backup from the keep-last window, and the older usable backup could be trashed.

## 2. Implemented fail-closed gate

Before a candidate enters the eligible set, retention now:
1. checks the filename prefix and VERIFIED / INSTALL_SUCCESS / Script ID metadata;
2. reopens the Drive blob and parses the JSON envelope;
3. calls `di3VerifyAppsScriptSourceBackupEnvelope`, validating envelope format, payload SHA-256, file count, every file's SHA-256 and byte size;
4. compares payload Script ID to the current Script ID and Drive metadata;
5. compares metadata payload SHA-256, file count and created-at value to the verified payload;
6. validates the install verification timestamp;
7. protects the file and records an error on unreadable content, malformed JSON, integrity mismatch or metadata mismatch.

Only integrity-verified candidates are sorted and considered for pruning. Corrupt or unreadable files do not consume a keep-last slot and cannot displace usable backups.

## 3. Regression coverage

Five new updater VM tests:
- corrupted newest backup is protected and does not displace ten usable backups;
- per-file hash mismatch is protected even when the payload digest is recalculated;
- metadata payload-digest mismatch is protected;
- valid backups still prune the oldest candidate;
- unreadable Drive content is protected.

The first test models the key failure mode: ten usable backups plus one newer corrupted backup with stale VERIFIED metadata. Expected result is ten eligible usable backups, one protected error, zero trashed files.

## 4. CI evidence

Exact head: `7c14e0a2dbde6c98bf297cc13cf5ed7286175ec2`.

| Workflow | Run ID | Result |
|---|---:|---|
| Apps Script Quality Gates | `53212816138` | **PASS** |
| Branch Provenance | `53212816068` | **PASS** |
| GitHub Branch Selector Checks | `53212816139` | **PASS** |

The Branch Selector job explicitly ran:
- `node tools/run_github_deployment_manager_tests.js` — **115 tests passed**, including all five new retention tests;
- `node tools/test_github_branch_tree_preflight.js` — **15 tests passed**.

The Branch Selector workflow was expanded to run on `fix/**` task branches and to watch `src/apps_script/github_updater/**`, so updater changes and their VM harness are checked on the active task branches rather than only on `dev` / `main`.

## 5. Disposition

**UPD-01: SOURCE REMEDIATION + NODE TESTS + CI PASS — INTEGRATED via PR #64.**

The finding was confirmed and the fix is now integrated. Exact target HEAD `b2f20833013e891ed2548339e606119d1b3c583b` passed Apps Script Quality Gates run `53218439932`, Package run `53218439844` and Branch Provenance run `53218439828`. This closes the source-level UPD-01 finding. It does not replace Runtime Acceptance for installer/rollback/Drive workflows; no live Drive file was touched.

This audit does not replace Runtime Acceptance for the installer, rollback or backup/restore workflows. No live Drive files were opened, modified or trashed; no Apps Script project or spreadsheet was changed.
