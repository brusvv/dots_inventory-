# Dots Inventory v4 — RC9

**Integration branch:** `dev` · **Stable branch:** `main`  
**Handoff:** [PROJECT_CONTEXT_FOR_NEW_CHAT.md](PROJECT_CONTEXT_FOR_NEW_CHAT.md)  
**Current roadmap/status:** [docs/01_project/ROADMAP_AND_STATUS.md](docs/01_project/ROADMAP_AND_STATUS.md)  
**Executable acceptance checklist:** [docs/01_project/RC9_WORK_PLAN_CHECKLIST.md](docs/01_project/RC9_WORK_PLAN_CHECKLIST.md)  
**Menu reference:** [docs/07_user_guide/MENU_REFERENCE.md](docs/07_user_guide/MENU_REFERENCE.md)  
**Backup retention acceptance:** [docs/01_project/BACKUP_RETENTION_RUNTIME_ACCEPTANCE.md](docs/01_project/BACKUP_RETENTION_RUNTIME_ACCEPTANCE.md)

## Branch and release guides

- [Branch workflow](docs/04_platform/GIT_BRANCH_WORKFLOW.md) — create task branches, work safely, open/review/merge PRs and clean up branches.
- [Main admission policy](docs/04_platform/MAIN_BRANCH_ADMISSION_POLICY.md) — what may enter the stable branch and mandatory release gates.
- [Preview release policy](docs/04_platform/PREVIEW_RELEASE_POLICY.md) — what belongs in Preview, how to prepare a release candidate and publish/accept it.
- [Multi-branch comparison playbook](docs/06_history/MULTI_BRANCH_COMPARISON_PLAYBOOK.md) — compare multiple branches, select the current structural baseline and classify unique changes before integration.
- [Old branch audit and migration](docs/06_history/BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md) — inspect historical branches and selectively move useful work into `dev`.
- [Branch topology audit (30 Nov 2026)](docs/06_history/audits/BRANCH_TOPOLOGY_AUDIT_2026-11-30.md) — current branch comparisons, PR lineage and migration recommendations.
- [Documentation index](docs/README.md) — navigation to all project documentation sections.
- [Modularization completion plan](docs/02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md) — current source-tree state, folder migration and acceptance gates.
- [M1 module inventory](docs/02_architecture/M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md) — responsibilities, proposed target folders, dependency findings and test-runner readiness.
- [M2 module boundaries](docs/02_architecture/M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md) — proposed module contracts and safe extraction sequence for the highest-coupling areas.
- [Runtime acceptance](docs/04_platform/runtime/INSTALLATION_AND_RUNTIME_ACCEPTANCE.md) · [Runtime probes](docs/04_platform/runtime/RUNTIME_PROBES.md) — safe test environment and probe classification.
- [GitHub release pipeline](docs/04_platform/github_updater/GITHUB_RELEASE_PIPELINE.md) · [One-time GitHub Bootstrap](docs/04_platform/github_updater/GITHUB_BOOTSTRAP.md) · [Apps Script module standards](docs/04_platform/APPS_SCRIPT_MODULE_STANDARDS.md) · [Updater startup](docs/04_platform/github_updater/GITHUB_UPDATER_STARTUP.md) · [Branch selector acceptance](docs/04_platform/github_updater/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md) · [Updater runtime acceptance](docs/04_platform/github_updater/GITHUB_RUNTIME_ACCEPTANCE.md) · [Source backup retention](docs/04_platform/github_updater/GITHUB_SOURCE_BACKUP_RETENTION.md).
- [N11 lock-contention test](docs/04_platform/github_updater/GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md) · [N11 installer performance test](docs/04_platform/github_updater/GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md) · [Quality and test lifecycle index](docs/05_quality/README.md).
- [Test lifecycle and status](docs/05_quality/TEST_LIFECYCLE_AND_STATUS.md) — lifecycle labels and evidence states.


Dots Inventory is a Google Sheets + Google Apps Script application for product catalogue, purchasing/supplies, stock, FIFO costing, orders, returns and finance. This repository is the source snapshot for current v4 / RC9 work. Inspect `src/apps_script/` before making changes.

## Branch provenance

Every new task branch must record the exact branch/tag and full commit SHA it was created from, plus its UTC creation time and purpose. This provenance is captured at branch creation—not reconstructed later from a moving branch pointer.

- Follow [Branch workflow](docs/04_platform/GIT_BRANCH_WORKFLOW.md), including opening a Draft PR after the first coherent commit is pushed.
- Create branches with `node tools/create_branch.js`; pass an explicit `--owner` and, for dependent work, a SHA-pinned `--depends-on` value.
- Append each new branch to the [Branch provenance register](docs/06_history/BRANCH_PROVENANCE.md).
- Include the generated base ref, full SHA, UTC timestamp, purpose, responsible owner and dependency in the pull request description. A PR has one base branch; use separate PRs for separate targets.

Existing branches are not assigned guessed origin data; unrecoverable history must be labelled explicitly.

## Current source facts

- Schema target in source: **v4** (`DI3_SCHEMA_VERSION = 4`).
- Configured application timezone: **Europe/Moscow** (`DI3_APP_CONFIG.TIME_ZONE`).
- Configured GitHub release channel default: **stable**.
- The actual target `appsscript.json` and project binding `.clasp.json` are intentionally not stored here. Never fabricate them; preserve and inspect the target project's real manifest and Script ID.
- `40.rar` is historical source provenance only; it is **not present in this branch** and is not the current project snapshot. Its checksum and extraction history remain in `reports/SOURCE_PROVENANCE.txt`.

## Repository layout

- `src/apps_script/` — Apps Script source modules and [folder/module guide](src/apps_script/README.md).
- `runtime/probes/` — temporary runtime probes. Read [RUNTIME_PROBES.md](docs/04_platform/runtime/RUNTIME_PROBES.md) before using any probe; some are mutating or hold ScriptLock.
- `staging/` — unfinished current-version utilities that are not part of the production Apps Script source set.
- `retired/` — superseded code and diagnostic experiments retained only for historical reference; never copy into production without revalidation.
- `legacy/` — reserved for compatibility tests/adapters for explicitly supported older versions; currently contains only its policy README.
- `tools/` — local syntax checks, Node regression runners, release validation and packaging.
- `docs/` — roadmap, acceptance plans, architecture and patch history.
- `reports/` — source provenance, inventories, checksums and static-validation evidence.

## GitHub updater and release pipeline

The updater supports read-only startup, branch selection pinned to an immutable commit, Git tree/source integrity preflight, read-only Preview, separately confirmed installation, verified Drive source backup and source rollback.

The source audit dated 2026-11-29 is complete, but D-03–D-07 live Apps Script / Drive runtime acceptance remains **OPEN** (UPD-04, P0 release gate). Source/Node CI does not prove live Apps Script or Drive behavior. Outstanding updater items are UPD-01 through UPD-07; N11 lock-contention acceptance is partial. Details and evidence are in [ROADMAP_AND_STATUS.md](docs/01_project/ROADMAP_AND_STATUS.md) and [RC9_WORK_PLAN_CHECKLIST.md](docs/01_project/RC9_WORK_PLAN_CHECKLIST.md).

Preview is for a disposable restored test project/workbook and separate Script ID. Do not install Preview into production. Installation does not itself run schema migration, setup, FIFO rebuild, stock/order operations or update deployments.

## Quick local checks

Run from repository root:

```bash
bash tools/check_syntax.sh
node tools/run_core_domain_tests.js
node tools/run_fifo_replay_tests.js
node tools/run_order_domain_tests.js
node tools/run_historical_supply_batch_import_tests.js
node tools/run_supply_workspace_ux_tests.js
node tools/run_catalog_order_ux_tests.js
node tools/run_system_safety_ux_tests.js
node tools/run_warehouse_dashboard_tests.js
node tools/run_finance_schema_tests.js
```

These are local source/Node checks. They do not emulate Google Sheets rendering, Apps Script services, installed triggers, Drive, LockService or actual spreadsheet data. For the latest recorded run counts, commit SHA and limitations, use `reports/static_validation.json` and the current CI workflow run—not older figures copied into this README.

## Safe operating rules

1. Work on a restored/disposable test workbook and bound Apps Script project; never use production RC8 as a test environment.
2. Take and verify a fresh backup before any approved source or data write.
3. Do not run Clean Start, schema migrations, restore, FIFO rebuild/replay, business operations, batch recovery or release publication without explicit approval for that exact action.
4. Never directly rewrite historical `StockLedger`, `StockLots`, committed operation payloads or FIFO projections.
5. Preserve the target project's actual `appsscript.json`; verify its timezone and OAuth scopes instead of synthesizing a manifest.
6. Keep source audit, CI, Node tests, Apps Script runtime tests and live acceptance as distinct evidence classes.
7. Follow the checkbox semantics in `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`; do not mark work complete without evidence.
8. N-02 runtime fault injection is deferred by the owner and must not be run unless explicitly resumed.

## Domain notes

- Commission payer is explicit. Buyer-paid commission increases the buyer's payable total without reducing seller revenue/profit. Seller-paid commission is deducted from seller revenue/profit. Inspect current order-domain code before changing the calculation.
- F-01 return FIFO source fix is present; end-to-end runtime acceptance remains pending.
- Current clean-final schema is v4. Existing RC8 12-column StockLedger is not automatically compatible with the v4 clean-final 13-column sequence-based ledger. Do not run v4 setup/migrations against the production RC8 workbook.
- Received-supply cost/quantity corrections must use a designed corrective operation and FIFO replay; do not rewrite committed receipt history.

## First read

Start with [PROJECT_CONTEXT_FOR_NEW_CHAT.md](PROJECT_CONTEXT_FOR_NEW_CHAT.md), then [ROADMAP_AND_STATUS.md](docs/01_project/ROADMAP_AND_STATUS.md) and [RC9_WORK_PLAN_CHECKLIST.md](docs/01_project/RC9_WORK_PLAN_CHECKLIST.md). Always check the current branch HEAD before treating this README's dated snapshot as current.
