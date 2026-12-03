# Supply Correction module-boundary documentation reconciliation — 2026-12-03

## Purpose

Record the final documentation reconciliation that removes ambiguity between production application modules, test-only modules and the read-only runtime probe. This is a repository/source/documentation audit only.

## Repository checkpoint

- Repository: `brusvv/dots_inventory-`
- Working branch: `feature/apps-script-modular-architecture`
- Audited live HEAD before this documentation commit: `6e4e46a3ace1035acddec8e0ab6dd334be1074fd`
- Previous documented checkpoint `8c89e20da9f39b5aa749e4163e5f9fc073253be6` was stale; the live branch had advanced to `6e4e46a3ace1035acddec8e0ab6dd334be1074fd`.
- No source, tests, runtime probes, workflow files, release refs or deployment targets were changed by this documentation update.

## Authoritative module classification

| Module number | File location / role | Production manifest |
|---|---|---|
| 48, 50, 52, 54, 56, 58, 59 | Supply Correction application code in `src/apps_script/` | Included |
| 49, 51, 53, 55, 57, 60 | Supply Correction test modules in `src/apps_script/` | Excluded |
| 61 | `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs` — read-only runtime probe | Excluded |

The range 48–60 therefore contains both application and test files; it must not be described as a continuous production-module range. Module 61 is not a production source module and is not located under `src/apps_script/`.

## Repository evidence recorded at the audited checkpoint

- `src/apps_script/` contains the 13 Supply Correction files numbered 48–60, split into the seven application modules and six test-only modules listed above.
- `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs` exists separately.
- `source-manifest.json` includes the seven application modules only; test modules and runtime probe are excluded from the production bundle.
- The manifest's `expectedModuleCount` is 51.
- Comparing code/test checkpoint `3f366cfdf9aa116fe514689a80d76ea8672484c1` with audited HEAD `6e4e46a3ace1035acddec8e0ab6dd334be1074fd` showed eight documentation-only commits. No changes were present in `src/`, `runtime/`, `tools/` or `.github/`.

## CI and test evidence — source/test checkpoint, not runtime acceptance

Exact code/test HEAD: `3f366cfdf9aa116fe514689a80d76ea8672484c1`.

- Apps Script Quality Gates #1337 — PASS: https://github.com/brusvv/dots_inventory-/actions/runs/47022850897
- Release Pipeline #1540 — PASS: https://github.com/brusvv/dots_inventory-/actions/runs/47022850755
- Installation bundle #1455 — PASS: https://github.com/brusvv/dots_inventory-/actions/runs/47022850729
- Supply Correction tests: 137/137 PASS.
- FIFO replay tests: 57/57 PASS.
- System Safety tests: 42/42 PASS.

These results establish source/automated-test evidence only. They do not establish Google Sheets / Apps Script runtime acceptance.

## Safety and outstanding acceptance gates

- Supply Correction runtime acceptance remains NOT RUN / OPEN.
- Do not invoke `di3CorrectReceivedSupply()` or fault injection without separate explicit approval, a disposable restored workbook and a verified backup.
- A committed `ORDER_RETURN` affecting source lots continues to block correction until runtime acceptance.
- A second correction of the same supply remains blocked until correction-chain hydration is implemented and accepted.
- C-06 same-PREPARED executor concurrency remains an open two-session runtime risk.
- N-02 FIFO quarantine fault injection remains deferred at the user's request.
- SC-04 runtime acceptance remains open.
- No merge to `main` or `dev`, release, publication or deployment is authorized by this documentation record.

## Documentation updated

- `docs/02_architecture/SOURCE_MODULE_INDEX.md`
- `docs/research/apps-script/architecture/APPS_SCRIPT_MODULE_MAP.md`
- `docs/research/integration/SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md`
- `docs/06_history/MODULAR_REFACTORING_LINEAGE_AND_SUPPLY_BRANCH_AUDIT.md`
- `docs/01_project/ROADMAP_AND_STATUS.md`
- `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`

The first four files contain the module-boundary corrections; the Roadmap and checklist now point to this dated evidence record. Earlier audit entries remain historical snapshots and must not be treated as current branch-head measurements.

## Result

Documentation reconciliation is complete. Production source and runtime behavior were not changed. The next work remains the separately gated disposable-workbook acceptance; this record does not close any runtime gate.
