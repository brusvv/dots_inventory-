# Platform

Platform documentation is grouped by responsibility. Detailed documents live in the topic folders and are linked below.

## Git and release policies

- [GIT_BRANCH_WORKFLOW.md](GIT_BRANCH_WORKFLOW.md) — creating task branches, using the automated provenance helper, working safely, opening/reviewing/merging PRs and cleaning up branches after merge.
- [Branch provenance register](../06_history/BRANCH_PROVENANCE.md) — immutable branch origin records and the controlled legacy exception policy.\n- [Multi-branch comparison playbook](../06_history/MULTI_BRANCH_COMPARISON_PLAYBOOK.md) and [branch audit/migration playbook](../06_history/BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md) — compare divergent branches and recover changes selectively.
- [MAIN_BRANCH_ADMISSION_POLICY.md](MAIN_BRANCH_ADMISSION_POLICY.md) — admission criteria and release gates for `main`.
- [PREVIEW_RELEASE_POLICY.md](PREVIEW_RELEASE_POLICY.md) — Preview contents, candidate branches, annotated tags and runtime acceptance.

## GitHub Updater — `github_updater/`

- [GITHUB_UPDATER_STARTUP.md](github_updater/GITHUB_UPDATER_STARTUP.md) — startup checks and initialization.
- [GITHUB_RELEASE_PIPELINE.md](github_updater/GITHUB_RELEASE_PIPELINE.md) — release pipeline design.
- [GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md](github_updater/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md) — branch selector acceptance.
- [GITHUB_RUNTIME_ACCEPTANCE.md](github_updater/GITHUB_RUNTIME_ACCEPTANCE.md) — runtime acceptance runbook.
- [GITHUB_SOURCE_BACKUP_RETENTION.md](github_updater/GITHUB_SOURCE_BACKUP_RETENTION.md) — source backup and retention.
- [GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md](github_updater/GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md) — N11 branch selector runtime test.
- [GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md](github_updater/GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md) — N11 installer performance test.

Implementation modules are listed in [the source manifest](../../tools/build/source-manifest.json). Current D-09 runtime fixture: `src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs` (read-only fixture for new-file creation, revision update and NO/cancel preservation); it is deliberately excluded from the production payload. Local tests: `tools/run_github_deployment_manager_tests.js` and `tools/test_github_branch_tree_preflight.js`.

## CI/CD — `ci_cd/`

Workflow definitions remain in `.github/workflows/`:

| Workflow | Responsibility |
|---|---|
| `quality-gates.yml` | Repository quality gates and static checks. |
| `package-installation.yml` | Installation package validation. |
| `release-pipeline-tests.yml` | Release pipeline regression checks. |
| `release.yml` | Release publication workflow. |
| `branch-selector-checks.yml` | Branch-selector checks. |
| `branch-provenance.yml` | Validates PR provenance against the trusted target-branch validator and the PR-head register. |

Local tooling includes `tools/check_syntax.sh`, `tools/test_project_docs.js`, `tools/build_release_manifest.js`, `tools/test_release_manifest.js`, `tools/validate_release_tag.sh` and `tools/test_release_tag_policy.sh`.

## Runtime and installation — `runtime/`

- [INSTALLATION_AND_RUNTIME_ACCEPTANCE.md](runtime/INSTALLATION_AND_RUNTIME_ACCEPTANCE.md) — installation and runtime acceptance.
- [RUNTIME_PROBES.md](runtime/RUNTIME_PROBES.md) — diagnostic probes and safety notes.
- [Test lifecycle and status](../05_quality/TEST_LIFECYCLE_AND_STATUS.md) — identifies which probes are current versus requiring refresh.

Executable probes live in `runtime/probes/`; application modules and Apps Script tests in `src/apps_script/`; Node harnesses in `tools/`. Probes may mutate data or acquire ScriptLock: inspect their safety classification before execution.

## Acceptance boundary

Passing CI, static checks or mocked tests is not proof of live Apps Script / Drive runtime acceptance. Current acceptance status and release gates are maintained in [RC9_WORK_PLAN_CHECKLIST.md](../01_project/RC9_WORK_PLAN_CHECKLIST.md).
