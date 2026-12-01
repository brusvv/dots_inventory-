# Installer performance and N11 runtime acceptance

This document records source-level updater performance changes and points to the runtime acceptance procedures present in this feature branch:

- [D-09 branch-selector acceptance](GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md)
- [Runtime acceptance runbook](GITHUB_RUNTIME_ACCEPTANCE.md)
- [GitHub release pipeline and updater contract](GITHUB_RELEASE_PIPELINE.md)
- [Source backup retention](GITHUB_SOURCE_BACKUP_RETENTION.md)

## Source and branch status

- The branch-selector implementation is present in the current `dev` source tree and has evolved beyond the historical D-09 snapshot.
- The QA branch `test/d09-runtime-acceptance` is retained as a historical pointer at HEAD `6159f88cb920b849a358c56fce7958442e63cd5f`.
- PR #10 is **closed without merge** as of 2026-11-30. Its body contains stale historical wording that it remains Draft/open; the live PR search returned it as closed and unmerged.
- Do not merge the old QA branch or copy its updater modules over current `dev`.

## Runtime acceptance status

- N11-A: controlled installer lock-contention refusal / no-write result — PASS; independent before/after project fingerprint is pending.
- N11-B: controlled rollback lock-contention refusal / no-write result — PASS; independent before/after project fingerprint is pending.
- N11-C: post-holder ScriptLock availability — PASS.
- Overall N11: **PARTIAL / NOT CLOSED** until independent fingerprints and temporary-helper cleanup inventory are recorded.
- Overall D-09 runtime acceptance: **PARTIAL / NOT ACCEPTED** until the remaining branch movement/reset, old/incomplete updater, Preview/backup, NO/YES and exact post-write read-back scenarios are accepted in a disposable Apps Script project.

## Source-level optimization recorded on 2026-12-01

The updater was reviewed on `feature/github-updater-menu-folder`.

- Stable/Preview release sources are now downloaded in bounded `UrlFetchApp.fetchAll()` batches (20 by default, hard maximum 25), with per-file HTTP status, byte-size and SHA-256 verification. Redirects remain disabled. A sequential fallback is retained when `fetchAll` is unavailable.
- The confirmed installer now reuses the exact Apps Script project snapshot already read by Preview for compatibility and diff. It no longer performs a second `projects.getContent` call solely to rebuild the baseline before backup.
- The final project read after explicit YES remains in place and is the concurrency guard immediately before `projects.updateContent`. Post-write read-back remains mandatory.
- The source backup is built from the Preview snapshot. If the project changes while the confirmation dialog is open, the final guard detects the changed fingerprint and prevents the write.

Expected source-level effect: one fewer `projects.getContent` call per confirmed installation (four reads across Preview + installer reduced to three: Preview, final pre-write guard, post-write verification). This is a call-count analysis, not a measured runtime result.

The Deployment Manager was also split: the source-backup workflow and branch-selection/tree workflow now have dedicated modules. Cross-module calls use documented public APIs; a static scan on this branch found no calls from one updater module into another module's suffixed private helpers.

## Runtime measurement still required

On a disposable Apps Script project, capture `DI3_INSTALL_TIMING` before and after the updated source. Record at least Preview resolution/download/build, backup create/read-back, confirmation wait, final project read, branch HEAD guard, `projects.updateContent`, post-write read-back and total elapsed time. Do not compare the human confirmation wait as backend processing time. Runtime acceptance remains NOT RUN until this evidence is collected.

## Evidence boundary

GitHub Actions, Node regression tests and static source review are not proof of live Apps Script UI, Script Properties, Drive backup, LockService or Apps Script API behavior. All runtime work must use a restored disposable workbook and a separate Apps Script Script ID. Never use production RC8, production Apps Script or production business data for these tests.

Do not claim an end-to-end installer performance improvement from source-level optimization alone. Capture a fresh runtime timing on the current installed source before reporting measured improvement.
