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
