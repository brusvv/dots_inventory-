# D-09 GitHub Branch Selector archive

This index points to the historical D-09 branch-selector acceptance record and distinguishes it from the current updater documentation.

## Historical evidence

- [D09_GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md](D09_GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md) — detailed branch-selector runtime acceptance checklist and collected observations. Its overall result was partial; do not treat the historical evidence as a current release acceptance.
- [D09_N11_RUNTIME_EVIDENCE.md](D09_N11_RUNTIME_EVIDENCE.md) — controlled ScriptLock contention observations from 29 November 2026. The historical Script ID has been redacted; use the current disposable project's Project Settings for any future test.
- [D09_INSTALLER_PERFORMANCE_N11_POINTER.md](D09_INSTALLER_PERFORMANCE_N11_POINTER.md) — historical pointer to the D-09 performance/N11 runbook.

## Current documentation

- [Branch selector acceptance](../../04_platform/github_updater/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md) — current sanitized procedure.
- [N11 runtime test](../../04_platform/github_updater/GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md) — current disposable-project procedure.
- [Installer performance and N11 acceptance](../../04_platform/github_updater/GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md) — current runbook pointer.
- [Updater startup](../../04_platform/github_updater/GITHUB_UPDATER_STARTUP.md) and [source backup retention](../../04_platform/github_updater/GITHUB_SOURCE_BACKUP_RETENTION.md) — current operating guidance.

## Archive policy

The old branch-selector fixture test is maintained at `tools/test_github_branch_tree_preflight.js`. Its duplicate copy formerly stored under the historical branch-selector folder was removed because it was byte-identical to the active test and added no historical evidence. The active source and current regression test remain in their maintained locations.

Historical runbooks may contain old commit references, dates, and incomplete acceptance states. Always use the current docs and exact branch HEAD before performing a runtime test.


## Branch disposition — 2026-11-30

- QA branch `test/d09-runtime-acceptance` remains present at historical HEAD `6159f88cb920b849a358c56fce7958442e63cd5f`.
- PR #10 is closed without merge. The PR body contains stale Draft/open wording.
- The branch-level source audit is recorded in [D09_TEST_ASSET_MIGRATION_AUDIT.md](D09_TEST_ASSET_MIGRATION_AUDIT.md). Its conclusion is that current dev contains the D-09 updater implementation in evolved form; do not merge or copy the old updater modules over current source.
- The branch is a cleanup candidate, not yet deleted. Preserve the recorded SHA and verify no external references before deleting it.
- Runtime acceptance remains PARTIAL / NOT ACCEPTED; see the current runbooks under `docs/04_platform/github_updater/`.
