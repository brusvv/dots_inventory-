# GitHub Updater — code audit and button-path review

Дата: 2026-12-01
Ветка: `feature/github-updater-menu-folder`

## Scope

Reviewed the Dev menu entries, updater entry points, GitHub API and branch resolution, Preview, confirmed install, source backup, retention, rollback, token settings, and Apps Script API diagnostics. The audit is source-level plus Node/CI regression tests. It does not claim live Google Apps Script runtime acceptance.

## Menu-to-code map

| Menu command | Public entry point | Main path | Side effects |
|---|---|---|---|
| Проверить состояние updater | `di3GitHubStartup` | startup/readiness checks | Read-only |
| Проверить обновления | `di3CheckGitHubRelease` | branch metadata/tree diff, or Stable/Preview manifest + project diff | GitHub read + `projects.getContent`; no project write |
| Предварительный просмотр обновления | `di3PrepareGitHubInstallPreviewFromMenu` | release/branch resolution → compatibility → project snapshot → source verification → diff | GitHub read + `projects.getContent`; no project write |
| Установить обновления | `di3InstallLatestGitHubReleaseFromMenu` | Preview → verified backup → YES/NO → ScriptLock → final guards → `projects.updateContent` → read-back | Drive backup and, only after YES and guards, Apps Script project write |
| Откатить скрипты из резервной копии | `di3RollbackAppsScriptCodeFromMenu` | select/read/verify backup → protection backup → YES/NO → ScriptLock → final guards → updateContent → read-back | Drive backup and confirmed project write |
| Создать резервную копию исходников | `di3CreateAppsScriptSourceBackupFromMenu` | projects.getContent → backup envelope → Drive save → read-back/checksum | Creates a Drive source backup |
| Управление резервными копиями исходников | `di3ShowSourceBackupManagement` | scan backup folder and classify metadata | Read-only Drive scan |
| Выбрать ветку для обновления | `di3SelectGitHubSourceBranch` | list branches (up to 10 pages) → branch HEAD/tree/metadata preflight → persist branch + commit | GitHub read + Script Properties |
| Сбросить выбор ветки | `di3ClearGitHubSourceBranchSelection` | clear branch/commit selection and restore configured channel | Script Properties |
| Добавить / изменить токен | `di3SetGitHubTokenFromMenu` | prompt → token validation → Script Properties | Writes token to Script Properties |
| Статус токена | `di3ShowGitHubTokenStatusFromMenu` | read configured/not-configured state | Read-only |
| Проверить доступ к GitHub | `di3CheckGitHubTokenAccessFromMenu` | authenticated repository request | GitHub read |
| Удалить токен | `di3DeleteGitHubTokenFromMenu` | explicit confirmation → delete Script Property | Deletes token after confirmation |
| Проверить доступ к Apps Script API | `di3CheckAppsScriptApiAccessFromMenu` | read project content and report access state | `projects.getContent`; no write |

## Findings and changes

### Performance

1. Stable/Preview source files were fetched sequentially in the Preview path. They now use bounded `UrlFetchApp.fetchAll()` batches (20 default, max 25). Each response is checked for HTTP 200, exact byte size and SHA-256; redirects are not followed. A sequential fallback remains for environments without fetchAll.
2. The confirmed installer previously read the project in Preview and immediately read it again to reconstruct the baseline. Preview now retains the exact project snapshot. The installer uses that snapshot for the verified backup and still performs a fresh project read after YES, immediately before updateContent. This removes one redundant `projects.getContent` call from the confirmed-install path.
3. The final pre-write fingerprint/Script ID check, compatibility check, selected-branch HEAD check and post-write full read-back remain mandatory.
4. Branch update check remains on the lightweight path: GitHub branch metadata/tree + local Git blob SHA-1 comparison; it does not download the full branch source set merely to answer whether an update is available.
5. Backup inventory still scans the Drive backup folder. Its cost grows with the number of files in that folder; this is separate from the install path and should be measured if the folder becomes large.

### Architecture / function policy

The former 1,350-line Deployment Manager mixed GitHub transport, branch selection/tree preflight, release comparison, project reads and source backup/retention. It has been reduced to roughly 590 lines. Responsibilities were extracted into:

- `43_DI3_GitHubBranchSelector.gs`
- `43_DI3_GitHubSourceBackup.gs`

The updater now has explicit public facades for cross-module calls. The internal static scan found:
- no duplicate function declarations across updater modules;
- no calls from one updater module into another updater module's suffixed private helpers;
- no remaining calls from updater modules to suffixed private helpers owned by other application modules.

Shared read-only accessors were exposed in their owning modules (spreadsheet, timezone, schema version, backup folder) rather than calling their private implementations across module boundaries.

## Release packaging and Bootstrap

The source manifest now contains 44 production modules (expected count: 44). The two extracted modules are included in both `modules[]` and `bootstrapModules[]`. Basenames are unique. This is required so a Bootstrap update can install the same complete updater module set as a normal release.

## Runtime acceptance still open

The following cannot be proven by CI:
- real Apps Script UI behavior for every menu/dialog;
- actual GitHub fetchAll timing and Apps Script quotas;
- Drive save/read-back performance at the real backup folder size;
- LockService contention and lock release in a real project;
- real `projects.getContent` / `projects.updateContent` timings;
- exact end-to-end install and rollback on a disposable Script ID.

Use the current [runtime acceptance runbook](GITHUB_RUNTIME_ACCEPTANCE.md) and [performance procedure](GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md). Do not test these paths in production. Record `DI3_INSTALL_TIMING` before/after; do not treat source-level call-count reduction as measured elapsed-time improvement.

## Follow-up from live installation timing (2026-12-01)

Observed successful install: 28.037 s total; `total_before_release` 25.906 s. The measured stages included Preview 6.615 s, backup create/self-verify 4.912 s, backup reopen/verify 1.626 s, confirmation wait 2.303 s, final project read 0.842 s, compatibility 0.224 s, branch HEAD 0.536 s, updateContent 3.771 s, post-write read 0.707 s and fingerprint 0.194 s. The visible stage sum did not reconcile with total_before_release; metadata persistence, retention and success-dialog time were not separately measured.

### Backup read-back optimization

- Backup construction still computes per-file SHA-256 and byte size before serialization.
- The immediate Drive read-back now verifies the complete serialized payload digest against the exact in-memory envelope and validates Script ID, file count and appsscript.json presence. This avoids recalculating all per-file SHA-256 values immediately after save.
- The full per-file SHA-256/size verification remains in `di3ReadAndVerifyInstallBackup()` after the user confirmation, before project write. This second read is intentional: it detects backup changes during the confirmation wait and validates Drive metadata, filename and parent folder.
- Added regression coverage for successful read-back digest verification and tampered persisted payload rejection.

### More precise timing

- Added `DI3_SOURCE_BACKUP_TIMING` with envelope build, serialization/preflight, Drive create, Drive read-back/digest verification, and Drive metadata/Script Properties stages.
- Added install timing stages for metadata persistence, backup retention and success dialog.
- Added `unattributed_ms` so the final stage sum can be reconciled against `total_before_release` without counting nested Preview detail twice.

CI for commit `e93925975d26987af5347956ae34f2eb32fd3dff`: Apps Script quality gates PASS, release pipeline PASS, installation package PASS. Real Apps Script runtime timing after this change is still pending.
