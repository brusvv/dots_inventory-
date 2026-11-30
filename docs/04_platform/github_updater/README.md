# GitHub Updater

Documents for startup checks, branch selection, immutable commit pinning, tree preflight, preview, confirmed installation, source backup and rollback:

- `GITHUB_UPDATER_STARTUP.md`
- `GITHUB_RELEASE_PIPELINE.md`
- `GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md`
- `GITHUB_RUNTIME_ACCEPTANCE.md`
- `GITHUB_SOURCE_BACKUP_RETENTION.md`
- `GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md`
- `GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md`

Implementation: `src/apps_script/43_DI3_GitHubDeploymentManager.gs`, `44_DI3_GitHubInstallPreview.gs`, `45_DI3_GitHubConfirmedInstaller.gs`, `46_DI3_GitHubCodeRollback.gs`, `00_DI3_GitHubStartup.gs`, `47_DI3_GitHubInstallLifecycleProbe.gs`. Local tests: `tools/run_github_deployment_manager_tests.js` and `tools/test_github_branch_tree_preflight.js`.

Live acceptance may use disposable Apps Script/Drive resources. Follow the current RC9 checklist; never use production for destructive tests.
