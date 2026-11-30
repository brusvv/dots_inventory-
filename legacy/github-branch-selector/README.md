# Archived GitHub Branch Selector development material

This directory preserves the Branch Selector-specific acceptance/runbook material and its dedicated Git tree preflight fixture test from the historical `feature/github-branch-selector` development line.

## Contents

- `GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md` — disposable Apps Script project acceptance procedure and collected observations.
- `GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md` — ScriptLock contention test instructions and recorded evidence.
- `GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md` — pointers to the historical performance/N11 acceptance work.
- `GITHUB_SOURCE_BACKUP_RETENTION.md` — source backup purpose and retention policy.
- `GITHUB_UPDATER_STARTUP.md` — startup/read-only preflight documentation.
- `test_github_branch_tree_preflight.js` — pure Node fixture tests for Git tree integrity checks.

## Relationship to active code

The maintained implementation was integrated into `feature/github-preview-releases`. This archive is historical reference only; do not copy its files back over active code without a fresh comparison.

The two main active test suites remain maintained in the Preview branch:
- `tools/run_github_deployment_manager_tests.js`
- `tools/test_github_branch_tree_preflight.js`

The large deployment-manager test runner is intentionally not duplicated here: it remains an active regression suite and is already present in the current code branch. The branch selector test fixture is copied here to preserve its original historical location/content, while remaining active in `tools/`.

## Safety

- Runtime acceptance documents describe a disposable Apps Script project only. Verify target IDs and installed commits from current project settings; do not treat embedded historical identifiers or commit references as current.
- CI and Node fixtures do not establish Apps Script runtime acceptance.
- This directory is not part of any Apps Script payload or installation ZIP.
