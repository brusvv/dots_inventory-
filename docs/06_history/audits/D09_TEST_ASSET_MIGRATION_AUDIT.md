# D-09 test asset migration audit

**Compared:** `test/d09-runtime-acceptance` → `dev`  
**Scope:** executable test assets, Apps Script test/probe modules, Node runners and GitHub Actions workflows  
**Result:** no executable test asset from the comparison set was lost.

## File comparison

The comparison found 41 relevant executable test assets on D-09:

| Result | Count | Interpretation |
|---|---:|---|
| Same path and same blob | 21 | Preserved unchanged. |
| Same path, changed blob | 11 | Evolved on dev; inspect the current file, do not overwrite with D-09. |
| Path changed | 9 | All preserved at a new location; eight are byte-identical moves and the Grid Safety runtime check was renamed/moved with a small header clarification. |
| Missing executable assets | 0 | No executable test asset in this comparison set was dropped. |

The 11 changed same-path files comprise five workflow files, two Apps Script test modules and four Node test/tool files. Their current dev versions are authoritative for this branch.

## Probe disposition

The eight D-09 runtime probes were moved into lifecycle folders without changing their source contents:

- `runtime/probes/active/` — source audit, C06 lock contention and C10 money range.
- `runtime/probes/needs_refactor/` — C04 fault injection, C08 read benchmark, supply cancellation fault injection, supply catalog and supply edit/cancel.

The Grid Safety test was a real Google Sheets integration check, not a pure Apps Script unit test. It was moved out of `src/apps_script/` to `runtime/probes/active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs`, so it is no longer part of the production Apps Script source set.

Two warehouse diagnostics from the old legacy area were promoted to active runtime probes because they still match the current dashboard source; five exploratory chart variants were retained under `retired/tests/warehouse-dashboard/`.

## Additional cleanup and classification

- The unfinished historical supply batch import was moved from `legacy/` to `staging/historical-supply-batch-import/`. It remains read-only and its commit path is blocked while source ambiguities remain unresolved.
- Old browser-only bootstrap files and superseded PR source snapshots were moved to `retired/`.
- D-09 branch-selector acceptance records were moved to `docs/06_history/audits/`; the old Script ID in the N11 record was redacted.
- Exact duplicate copies of the active branch-tree preflight test, updater startup guide and source-backup retention guide were removed from the old legacy area. Their maintained copies remain in `tools/` and `docs/04_platform/github_updater/`.
- `legacy/` is now reserved for actual support of an explicitly named older release/schema. It currently contains only its policy README.

## Test coverage recovered

Four pure Apps Script test entry points existed but had no dedicated Node/CI runner: modules 05, 13, 14 and 37. They are now executed by `tools/run_core_domain_tests.js`. The historical supply batch staging checks have their own runner, `tools/run_historical_supply_batch_import_tests.js`.

The C06 lock probe path in `tools/run_system_safety_ux_tests.js` and the source-audit probe path in `tools/tests/audit_apps_script_snapshot.test.js` were updated after the probe moves.

## CI evidence

- [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46356530300) — PASS.
- [Release pipeline checks](https://github.com/brusvv/dots_inventory-/actions/runs/46356545529) — PASS, including the recovered suites, staging validation, release manifest, Project Docs package, updater tests and Git tree preflight.

These are source/Node/CI results. They do not replace live Apps Script, Google Sheets, Drive or visual acceptance.


## Branch-level audit — 2026-11-30

**Compared:** `test/d09-runtime-acceptance` ↔ `dev`  
**D-09 branch HEAD:** `6159f88cb920b849a358c56fce7958442e63cd5f`  
**dev comparison HEAD:** `0fe1c8ea955697cd89a20d50820f1c48ccea9b79`  
**Merge base:** `de241ca842922ea1b9225285af7fbd5a6e79e3ff`

### Commit topology and PR

- D-09 has **102 branch-only commits** relative to the compared dev HEAD.
- dev has **195 commits not contained in D-09**.
- The branches are diverged; this is not a fast-forward candidate.
- PR [#10 — D-09: select a pinned GitHub source branch in the updater](https://github.com/brusvv/dots_inventory-/pull/10) is returned by GitHub search as **closed and unmerged**. Its body still contains historical wording saying Draft/open; do not use that stale body wording as the live PR state.
- No submitted PR reviews or inline review threads were returned by the review endpoints. The PR has historical discussion comments.
- The branch `test/d09-runtime-acceptance` still exists.

### D-09 implementation disposition

The D-09 comparison tree contains 16 changed paths relative to the merge base. All functional source/test areas are represented in the current dev tree, at the same path or in the reorganized documentation layout.

| D-09 area | Current dev disposition |
|---|---|
| `22_DI3_MenuAndFilterUtils.gs` | Branch select/reset menu actions are present. |
| `43_DI3_GitHubDeploymentManager.gs` | All D-09 function names are present. Current dev version is larger and adds live HEAD resolution/guard, lightweight tree diff, source-backup retention and backup inventory functions. |
| `44_DI3_GitHubInstallPreview.gs` | D-09 preview behavior is present; current dev adds verified-source metadata handling and optional UI suppression. |
| `45_DI3_GitHubConfirmedInstaller.gs` | D-09 installer behavior is present; current dev adds final branch HEAD guard, backup lifecycle/retention handling, atomic metadata persistence and richer timing diagnostics. |
| `46_DI3_GitHubCodeRollback.gs` | D-09 rollback functions are present in the evolved dev module. |
| `47_DI3_GitHubInstallLifecycleProbe.gs` | Byte-identical blob on both refs at comparison time. |
| Deployment Manager Node tests | Current dev test runner is expanded; D-09 test cases are not a reason to overwrite it. |
| Git tree preflight tests | Current dev runner is expanded with raw-source credential isolation and redirect rejection checks. |
| Branch-selector workflow | Current dev contains the workflow, but its push/PR branch filters still target `feature/github-preview-releases`, not `dev`. Confirm intended CI branch policy before changing those filters. |
| D-09 acceptance, N11 and release docs | Preserved under `docs/04_platform/github_updater/`; historical copies/indexes are under `docs/06_history/audits/`. |
| Roadmap and source module index | Reorganized under `docs/01_project/` and `docs/02_architecture/`. |

Function-name comparison found **no D-09-only function** in updater modules 43–46. Current dev has additional helper functions in module 43. This is source-tree evidence, not live Apps Script acceptance.

### Runtime acceptance status

The current dev N11 runbook records:

- N11-A: controlled installer lock contention refusal and `write_performed:false` — PASS for the controlled refusal/no-write result; independent before/after project fingerprint is still pending.
- N11-B: controlled rollback lock contention refusal and `write_performed:false` — PASS for the controlled refusal/no-write result; independent before/after project fingerprint is still pending.
- N11-C: post-holder ScriptLock availability probe — PASS.
- Overall N11 remains **PARTIAL / NOT CLOSED** pending the independent before/after fingerprints and final temporary-helper cleanup inventory.

The broader D-09 runtime acceptance remains **PARTIAL / NOT ACCEPTED**. Unit/CI results do not close the live Apps Script scenarios for branch movement/reset, old/incomplete updater compatibility, full Preview/verified backup, NO/YES installer flow and exact post-write read-back. Use the current runbooks in `docs/04_platform/github_updater/`, not old branch-relative copies.

### Recommendation

- **Do not merge D-09 into dev.** The current dev source already contains the branch-selector implementation and has evolved beyond the D-09 snapshot.
- **Do not cherry-pick D-09 updater modules or replace current tests.** No missing updater function was identified.
- Keep the D-09 branch as a historical pointer until the owner confirms the remaining runtime evidence and no longer needs the original branch snapshot. The branch can then be deleted as a closed, superseded QA branch after preserving this exact HEAD SHA and confirming no external automation/reference depends on it.
- Do not describe the overall D-09 runtime acceptance as complete merely because its source implementation is present in dev.
