# History and superseded records

This section preserves dated implementation notes, historical context snapshots, audits and engineering decisions for traceability. Historical records are not automatically current requirements.

## Modular refactoring lineage

- [MODULAR_REFACTORING_LINEAGE_AND_SUPPLY_BRANCH_AUDIT.md](MODULAR_REFACTORING_LINEAGE_AND_SUPPLY_BRANCH_AUDIT.md) — original flat-file ownership of extracted functions, extraction commit evidence, and function-level comparison with the supply-correction branch.

## Branch comparison, audit and migration

- [MULTI_BRANCH_COMPARISON_PLAYBOOK.md](MULTI_BRANCH_COMPARISON_PLAYBOOK.md) — compare two or more branches, select a structural baseline, map files/modules, compare behavior and evidence, and decide which unique changes should survive.
- [BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md](BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md) — follow-up procedure for auditing an old branch against `dev`, selectively migrating useful work, validating a migration PR and deciding whether a branch is safe to delete.
- [Cross-branch comparison and integration research](../research/integration/CROSS_BRANCH_COMPARISON_AND_INTEGRATION_RESEARCH.md) — current module-level findings and exact-head evidence supplementing the playbooks.

## Branch provenance and workflow controls

- [BRANCH_PROVENANCE.md](BRANCH_PROVENANCE.md) — append-only register of the exact base ref and full commit SHA, UTC creation time, purpose, responsible owner, dependency and intended PR target for every new task/release branch. Do not reconstruct origin from a moving ref after branch creation.
- [Git branch workflow](../04_platform/GIT_BRANCH_WORKFLOW.md) — SHA-pinned branch creation, provenance recording, dependent feature-branch PR targets, review, merge and cleanup procedure.
- [Pull request template](../../.github/pull_request_template.md) — requires provenance fields and directs contributors to append the branch origin to the register.
- [Branch provenance GitHub Actions check](../../.github/workflows/branch-provenance.yml) — runs the validator from the trusted PR base and compares the PR target and provenance fields against the PR-head register. Bootstrap PRs may use a constrained consistency fallback until the stricter validator is present in the target branch; this is not cryptographic proof.

## Historical implementation reports

- [GitHub Updater folder/menu reorganization](solved/GITHUB_UPDATER_FOLDER_MENU_IMPLEMENTATION.md) — scope delivered on `feature/github-updater-menu-folder`, intended PR target `feature/apps-script-modular-architecture`, CI evidence and outstanding live Apps Script acceptance.

## Historical audits — `audits/`

- [DEV_TEST_COVERAGE_RECONCILIATION_2026-12-05.md](audits/DEV_TEST_COVERAGE_RECONCILIATION_2026-12-05.md) — records which dev regression families are retained in the modular branch, the six added Supply Correction suites, QA/production/runtime separation and the test integration plan.

- [MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md](audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md) — exact-head branch comparison, integration conflicts, CI evidence, confirmed release-manifest blocker, runtime gates and continuation procedure.

- [BRANCH_TOPOLOGY_AUDIT_2026-11-30.md](audits/BRANCH_TOPOLOGY_AUDIT_2026-11-30.md) — branch comparison snapshot, PR lineage, CI trigger corrections and safe cleanup/migration recommendations.

- [F20_OPERATION_IDENTITY_AUDIT.md](audits/F20_OPERATION_IDENTITY_AUDIT.md) — operation identity and safety audit.
- [D09_BRANCH_SELECTOR_ARCHIVE_INDEX.md](audits/D09_BRANCH_SELECTOR_ARCHIVE_INDEX.md) — index for the historical D-09 branch-selector acceptance evidence.
- [D09_GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md](audits/D09_GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md) — detailed D-09 branch-selector acceptance checklist and collected observations.
- [D09_N11_RUNTIME_EVIDENCE.md](audits/D09_N11_RUNTIME_EVIDENCE.md) — historical controlled ScriptLock contention evidence; the old Script ID is redacted.
- [D09_INSTALLER_PERFORMANCE_N11_POINTER.md](audits/D09_INSTALLER_PERFORMANCE_N11_POINTER.md) — historical D-09 performance/N11 runbook pointer.
- [D09_TEST_ASSET_MIGRATION_AUDIT.md](audits/D09_TEST_ASSET_MIGRATION_AUDIT.md) — comparison of D-09 test assets with dev and their final lifecycle placement.

## Context snapshots — `context_snapshots/`

- [PROJECT_CONTEXT_FOR_NEW_CHAT_RC8.md](context_snapshots/PROJECT_CONTEXT_FOR_NEW_CHAT_RC8.md) — v3 / RC8 handoff snapshot dated 24–25 November 2026. It is not the current source of truth.

## Solved engineering work — `solved/`

- [ENGINEERING_WORK_LOG.md](solved/ENGINEERING_WORK_LOG.md) — detailed historical Roadmap entries, including implementation rationale, code behavior, regression coverage, CI evidence, known limitations and runtime acceptance boundaries.

“Moved to solved” means the recorded engineering task or phase reached its documented completion point. It does **not** automatically mean the complete product scenario was accepted in Apps Script / Sheets / Drive. Current status is governed by the [active Roadmap](../01_project/ROADMAP_AND_STATUS.md) and [RC9 checklist](../01_project/RC9_WORK_PLAN_CHECKLIST.md).

## UX patch history — `ux-patches/`

- [UX_PATCH_COMMISSION_PAYER_AND_DASHBOARD.md](ux-patches/UX_PATCH_COMMISSION_PAYER_AND_DASHBOARD.md)
- [UX_PATCH_F01_RETURN_FIFO.md](ux-patches/UX_PATCH_F01_RETURN_FIFO.md)
- [UX_PATCH_F10_APPEND_ONLY_PERIOD_AUDIT.md](ux-patches/UX_PATCH_F10_APPEND_ONLY_PERIOD_AUDIT.md)
- [UX_PATCH_STATIC_HARDENING.md](ux-patches/UX_PATCH_STATIC_HARDENING.md)
- [UX_PATCH_UX01_UX03.md](ux-patches/UX_PATCH_UX01_UX03.md)
- [UX_PATCH_UX04_UX06.md](ux-patches/UX_PATCH_UX04_UX06.md)
- [UX_PATCH_UX07_UX09.md](ux-patches/UX_PATCH_UX07_UX09.md)
- [UX_PATCH_UX10.md](ux-patches/UX_PATCH_UX10.md)

## Source and current-status locations

- Active application implementation: `src/apps_script/`.
- Local test runners and validation tools: `tools/`.
- Temporary Apps Script runtime probes: `runtime/probes/`.
- GitHub Actions definitions: `.github/workflows/`.
- Current test and runtime acceptance status: [RC9 checklist](../01_project/RC9_WORK_PLAN_CHECKLIST.md).

Use historical documents to understand why a decision was made, not as a substitute for checking current source and acceptance evidence.
