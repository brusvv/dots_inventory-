# Installer performance and N11 runtime acceptance

This document is the current navigation pointer for D-09 installer performance and ScriptLock acceptance. The detailed, maintained procedures are in the current `dev` documentation tree:

- [D-09 branch-selector acceptance](GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md)
- [N11 ScriptLock runtime procedure](GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md)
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

## Evidence boundary

GitHub Actions, Node regression tests and static source review are not proof of live Apps Script UI, Script Properties, Drive backup, LockService or Apps Script API behavior. All runtime work must use a restored disposable workbook and a separate Apps Script Script ID. Never use production RC8, production Apps Script or production business data for these tests.

Do not claim an end-to-end installer performance improvement from source-level optimization alone. Capture a fresh runtime timing on the current installed source before reporting measured improvement.
