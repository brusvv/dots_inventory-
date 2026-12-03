# GitHub Updater folder/menu reorganization — implementation report

- Status: implemented in source branch; not merged.
- Source branch: `feature/github-updater-menu-folder`
- Intended PR target: `feature/apps-script-modular-architecture`
- Parent/base relationship: this task continues the modular Apps Script architecture branch. The current common ancestor reported by GitHub is `3d5399a668d391b8da846137beefcb02f81239cd`. The exact branch-creation event and timestamp were not recovered; see [BRANCH_PROVENANCE.md](../BRANCH_PROVENANCE.md).
- Last reported implementation baseline: 9 commits and 42 production modules at the time of the implementation summary. Subsequent provenance/workflow documentation commits are tracked separately in Git history.

## Scope delivered

### 1. GitHub Updater source folder

The updater modules were grouped under `src/apps_script/github_updater/`:

- `00_DI3_GitHubStartup.gs`
- `43_DI3_GitHubDeploymentManager.gs`
- `43_DI3_GitHubSourceFingerprint.gs`
- `44_DI3_GitHubInstallPreview.gs`
- `45_DI3_GitHubConfirmedInstaller.gs`
- `46_DI3_GitHubCodeRollback.gs`
- `47_DI3_GitHubTokenSettings.gs`
- `48_DI3_GitHubDiagnostics.gs`

The build manifest and builder were updated to support nested source files while emitting valid flattened Apps Script filenames. Branch Selector supports the new nested layout and retains compatibility with the earlier flat layout. Duplicate/case-colliding output names from different directories are rejected.

### 2. Menu organization

The ordinary user menu remains under **Система**. Developer operations were grouped under **Dev**:

- **GitHub:** token, status, access test, token removal and branch selection.
- **Обновление скриптов:** updater state, release check, preview, install, rollback and source backups.
- **Диагностика:** Apps Script API access check.

Initial spreadsheet setup remains independent of GitHub Updater.

### 3. Token management

- Add/replace, status, repository access test and remove-with-confirmation actions.
- Stored in Script Properties under `DI3_GITHUB_READ_TOKEN`.
- Saved value is not displayed and is not written to sheets, Logger, source backups or diagnostic output.
- Public repository access does not require a token; a private repository needs a narrowly scoped read-only Contents token.
- Script Properties are shared by the Apps Script project, not isolated per collaborator. The token can be visible on screen during standard prompt entry.

### 4. Apps Script API diagnostics and logging

- Added a separate, read-only Apps Script API diagnostic; it does not depend on the GitHub PAT and does not modify project source.
- Removed technical timing JSON from the ordinary successful-install dialog; measurements remain available in Logger for developers.
- Updater compatibility version changed from `0.2.0` to `0.3.0`.

## Validation evidence and limits

The implementation summary reported all CI checks for its then-current last commit as passing:

| Check | Reported result |
|---|---:|
| Production modules in bundle | 42 |
| Apps Script syntax files | 68 |
| GitHub Deployment Manager tests | 89 |
| Git Tree Preflight tests | 14 |
| GitHub Token / Dev Menu tests | 7 |
| Release Pipeline | Passed |
| Branch Selector | Passed |
| Apps Script Quality Gates | Passed |

This is the result recorded in the implementation handoff, not a claim that CI was rerun after subsequent documentation-only commits. CI does not prove live Apps Script runtime acceptance.

### Not completed / not verified

- No merge into `feature/apps-script-modular-architecture` has been performed.
- No changes were installed into the active Google Sheet or Apps Script project.
- Live Apps Script API access was not verified. The API must be enabled in the associated Google Cloud project and the required OAuth scopes authorized.
- Token entry visibility in the standard prompt and project-wide Script Properties scope remain operational considerations.
- The PR should be opened from `feature/github-updater-menu-folder` into `feature/apps-script-modular-architecture`, after reviewing the exact diff against that target and checking CI on the latest head.

## Next integration sequence

1. Recompare the task branch against `feature/apps-script-modular-architecture` and inspect every changed path.
2. Run/confirm CI on the exact current task-branch HEAD.
3. Open a PR with base `feature/apps-script-modular-architecture` and head `feature/github-updater-menu-folder`.
4. Review and merge that PR into the modular architecture branch.
5. Later integrate the parent architecture branch into `dev` through its own audited PR.
6. Perform live Apps Script API and disposable-project acceptance before treating runtime behavior as accepted.

