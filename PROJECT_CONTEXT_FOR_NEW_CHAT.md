# PROJECT CONTEXT FOR NEW CHAT — Dots Inventory v4 / RC9

> **31.12.2026:** this handoff is a historical snapshot of 2 December (old working branch and statuses). The current branch is `feature/apps-script-modular-architecture`; current statuses and the release gate are only in [the RC9 checklist](docs/01_project/RC9_WORK_PLAN_CHECKLIST.md). D-07 is closed and N-02 deferred by owner decision.

**Updated:** 2 December 2026  
**Repository:** https://github.com/brusvv/dots_inventory-  
**Working branch:** `feature/github-updater-menu-folder`  
**Performance-audit source checkpoint:** `d4bb92b535a9a16baa5a78dfe0a5f386c36c0274` (diagnostic-only instrumentation; subsequent commits may update documentation).  
**Scope:** this handoff describes the feature branch only. Do not infer the current state of `main` or `dev` from it; neither is a target for this work.  
**Primary execution plan:** [`docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`](docs/01_project/RC9_WORK_PLAN_CHECKLIST.md)  
**Current project status / historical decision log:** [`docs/01_project/ROADMAP_AND_STATUS.md`](docs/01_project/ROADMAP_AND_STATUS.md)

> Treat the repository source at the current branch HEAD as authoritative. Before changing anything, inspect the exact source modules and current tests. The roadmap contains historical entries; use its latest dated summary and the executable RC9 checklist for current status. Never promote an old test result or old HEAD to current evidence.

## 1. Project purpose and scope

Dots Inventory is a Google Sheets + Google Apps Script inventory, purchasing, sales, FIFO costing and finance application. The repository currently describes the project as v4 / RC9 work. Do not assume that an earlier RC8 workbook is compatible with the current clean-final source/schema.

Main business flow:

**Product catalogue → purchase supplies → receipt → stock ledger / FIFO lots → customer orders → dispatch / consumption → returns → cost and profit reporting.**

The code includes domain logic, repositories, forms/workspaces, menus, operation execution/recovery, warehouse and finance dashboards, backup/restore, schema versioning, and a GitHub-based updater/release pipeline.

## 2. Repository layout and source-of-truth

- `src/apps_script/` — Apps Script `.gs` source modules. This is the source to inspect for application behavior.
- `runtime/probes/` — temporary diagnostic/runtime probes. Treat each probe according to its safety label in `docs/04_platform/runtime/RUNTIME_PROBES.md`; some are mutating or hold ScriptLock.
- `tools/` — Node test runners, syntax checks, release-contract checks, packaging and audit tooling.
- `docs/01_project/ROADMAP_AND_STATUS.md` — status summary and chronological project history.
- `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md` — executable acceptance checklist. Do not mark an item complete without the stated evidence.
- `docs/04_platform/github_updater/GITHUB_RELEASE_PIPELINE.md` — release channels, manifest and deployment-manager design.
- `docs/04_platform/github_updater/GITHUB_RUNTIME_ACCEPTANCE.md`, `docs/04_platform/github_updater/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md`, `docs/04_platform/runtime/INSTALLATION_AND_RUNTIME_ACCEPTANCE.md` — runtime and updater acceptance requirements.
- `reports/` — provenance, source inventory, static validation and checksums.

There is intentionally no repository `appsscript.json` or `.clasp.json`. Do not fabricate a manifest, Script ID, clasp binding or OAuth scopes. The target Apps Script project's actual manifest must be preserved and inspected in the target project.

### About the old `40.rar`

The archive `40.rar` was the provenance source for an earlier 24–25 November 2026 baseline. Its SHA-256 is recorded in `reports/SOURCE_PROVENANCE.txt`; that hash describes the original archive only, not the current repository tree. The archive is **not present in the current Git branch** and is not the current source of truth. Do not request, re-import, extract or use it as the current project snapshot. Keep provenance records for audit history.

## 3. Current code facts that must not be confused

- Current source declares `DI3_SCHEMA_VERSION = 4` in `src/apps_script/33_DI3_SchemaVersioning.gs`.
- Current `DI3_APP_CONFIG.TIME_ZONE` is `Europe/Moscow`; the configured GitHub release channel defaults to `stable`.
- Historical reports/inventory derived from the RAR state schema v3 and `Europe/Helsinki`. Those are historical provenance facts and are superseded by current checked-in source. Do not copy them into current status as live configuration.
- The source supports a clean-final baseline schema v4 path and a legacy upgrade chain. This is not permission to run setup/migrations. The current RC8 12-column StockLedger is explicitly not compatible with the new clean-final 13-column sequence-based ledger without a separately designed and approved migration.
- Verify actual `appsscript.json`, Apps Script project timezone and spreadsheet timezone against `Europe/Moscow` before any install. Do not silently change dates, timezones or schema.

## 4. Business rules and safety invariants

- Stock and FIFO history are ledger-based. Never directly rewrite historical `StockLedger`, `StockLots`, committed operation payloads, or FIFO projections as a shortcut.
- Operations use idempotency, immutable payload/fingerprint and retry/recovery controls. Inspect exact registered operation types before assuming an action is supported.
- Commission payer is explicit: buyer-paid commission increases buyer payable total and does not reduce seller revenue/profit; seller-paid commission is deducted from seller proceeds/profit. Commission amount is still calculated when rate > 0. The commission base remains gross goods before seller discount unless source has since changed.
- For order returns, F-01 source fix resolves original consumption allocations by dispatch movement identity rather than globally latest FIFO run. Runtime proof still belongs to the checklist.
- Received-supply quantity/cost corrections require the dedicated correction/replay design; do not mutate committed receipt/ledger history directly.
- A status label or menu command is not proof that the underlying domain operation is safe or accepted.

## 5. GitHub updater / release pipeline — source audit 29 Nov 2026

### Current branch checkpoint — 2026-12-02

- Working branch: `feature/github-updater-menu-folder`; see the live branch ref for the latest HEAD before any further work.
- RT-01…RT-08 were executed on a disposable Apps Script project and are recorded as PASS with evidence caveats in `docs/04_platform/github_updater/GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md`.
- RT-09…RT-12 are **AUTOMATED HARNESS PASS / LIVE RUNTIME OPEN**. Do not describe them as live runtime acceptance.
- The RC9 checklist was reconciled to distinguish executed runtime scenarios from automated harness coverage and remaining evidence gaps.
- The Updater Performance Audit has a CI-verified diagnostic instrumentation checkpoint `d4bb92b`: corrected `unattributed_ms`, per-batch fetch timing, source hash timing, split Preview/getContent/updateContent/backup-reverification/retention stages. 105 deployment-manager tests and 15 Git tree preflight tests passed. The live Apps Script / Drive baseline is still **NOT RUN**. Follow `docs/04_platform/github_updater/GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md`; do not optimize code before repeatable measurements or weaken integrity/write-safety guards.
- N11 remains PARTIAL until independent A/B fingerprints and temporary-helper cleanup inventory are retained.
- Keep this work on `feature/github-updater-menu-folder`; do not modify `main`/`dev`, merge, tag, release or publish without separate approval.

## 5.1 Historical source audit details — 29 Nov 2026

The latest roadmap/checklist record a completed static source audit of startup, branch selector, Git tree preflight, release manifest, update check, preview, confirmed installation, backups/retention, rollback, menus and lifecycle probe. The exact audited source/test commit was `d90f88c324b68e96844556868af61d2b9b5b3b37`; Release Pipeline and installation package CI runs [46291346460](https://github.com/brusvv/dots_inventory-/actions/runs/46291346460) and [46291346462](https://github.com/brusvv/dots_inventory-/actions/runs/46291346462) passed. The branch has since advanced; do not call that historical audited commit the current HEAD.

Confirmed by source review/tests:
- Startup check is read-only; it is not first-install bootstrap.
- Branch selector paginates, validates branch names, pins the source to an immutable commit SHA, re-resolves branch HEAD before preview/install, and fails closed if branch moved after preview.
- Git tree/source preflight checks truncation, allowed root-level `.gs` files, blob types, duplicates/case collisions, sizes/count limits, SHA-1 and SHA-256.
- Preview preserves the target's actual `appsscript.json`, non-`SERVER_JS` files and unmanaged local `SERVER_JS`; plans no deletions and does not call `projects.updateContent`.
- Confirmed installer checks full project fingerprint after Preview, after verified backup and immediately before write; it uses a shared ScriptLock.
- NO/cancel avoids `projects.updateContent`. After write, exact read-back is required. Uncertain write/read-back outcomes are explicit states; no automatic retry or rollback.
- Rollback reopens and revalidates the selected backup after YES, preserves the current target manifest, creates a protective backup of current state and verifies the complete result.
- The updater does not run setup, schema migrations, FIFO rebuild, stock/order operations or deployment updates.

**Critical boundary:** D-03–D-07 live Apps Script / Drive runtime acceptance remains open (UPD-04 P0 release gate). CI and mocked Node tests are not runtime acceptance.

### Updater open backlog

- **UPD-01 P1:** retention integrity gate — verify old INSTALL_SUCCESS backup envelope, Script ID, payload hash and per-file hashes before moving to trash; corruption/metadata errors must protect the file.
- **UPD-02 P2:** reduce duplicate pending/rollback-protection backups under concurrent confirmations without holding ScriptLock across UI dialogs.
- **UPD-03 P1:** read-only uncertain-write recovery runbook; classify actual fingerprint as exact target / exact baseline / unknown-partial and never retry before classification.
- **UPD-04 P0:** full D-03–D-07 runtime acceptance on a disposable Apps Script project, with execution IDs, timestamps, before/after fingerprints and backup IDs.
- **UPD-05 P2:** runtime acceptance of retention policy in a disposable Drive folder.
- **UPD-06 P2:** managed-file registry and stale-managed-file preview; no automatic deletion until implemented and explicitly confirmed.
- **UPD-07 P2:** separate persistent selected branch from transient Preview commit; Preview should not overwrite `DI3_GITHUB_SELECTED_COMMIT`; branch change invalidates Preview.

### N11 runtime evidence

N11-A and N11-B controlled lock-contention attempts returned `LOCK_NOT_ACQUIRED` and `write_performed:false`. N11-C confirmed the lock could be acquired/released after the holder. N11 is **PARTIAL / NOT CLOSED**: independent before/after fingerprints for A/B and helper cleanup/inventory evidence remain open. Do not delete the temporary helper until checklist closure.

## 6. R0 / Dots beta 4 — recorded test environment evidence

The current RC9 checklist records the following as already observed:
- Dots beta 4 identified as the test workbook; separate bound Apps Script Script ID recorded by owner.
- Initial Bootstrap reported 47/47 modules installed and verified.
- Initial timezone evidence was `Europe/Moscow`.
- Dry Run reported READY, target schema v4, clean-final baseline and no planned changes.
- Dashboard geometry was confirmed: anchor row 81, 480 px chart height, 25 reserved rows, 106-row grid; rows 100–106 must not be deleted.
- Bootstrap source backup payload/hash/read-back and target IDs were checked, but that backup contains only pre-install manifest + Bootstrap, not all 47 modules or Script Properties.
- Runtime source comparison: 44/47 modules matched Bootstrap commit; 3 module diffs (11, 19, 35) still need exact details and owner review.
- Actual target manifest timezone/scopes, trigger/deployment inventory, current full fingerprint, Script Properties key names/presence, and full backup contents still need verification.

These entries are checklist evidence for that environment, not permission for further writes. Script Properties secret values must never be exported.

## 7. Functional application work — current known open points

Use the exact item status in `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`; do not re-derive completion from source existence alone.

Known points carried forward:
- Supply Workspace: UX-01–06 partially accepted by user; one duplicate-product-identity case was outstanding in the earlier acceptance record. UX-07–10 dialogs and full supply lifecycle/edit/cancel scenarios still require runtime evidence.
- Dashboard: chart geometry has been confirmed in Dots beta 4, but actual chart rendering/data visibility and helper range acceptance remain open. Earlier RC8 observation of a blank chart must not be treated as proof of the current v4 chart state.
- F-01: source fix is implemented, but the return-after-later-unrelated-FIFO-run end-to-end runtime test is still pending.
- Clean-final schema v4 / N-03: runtime acceptance pending; no destructive operation has been approved.
- N-02 runtime fault injection: explicitly deferred by the user. Do not run or place it in the active execution queue unless explicitly resumed.
- Follow the checklist for current state of historical sales F-02, FIFO archive/cursor F-06/F-07, operational safety F-19/F-20, Money/Finance, Backup/Restore and other C/F tasks.

## 8. Required safe workflow

1. Inspect the exact current source module, callers, schema and tests before proposing or applying a patch.
2. Keep production RC8 and its workbook untouched. Use only the exact disposable test project/workbook identified by the owner.
3. Before a write/runtime acceptance, confirm target identity, current backup and read-only diagnostics; capture before fingerprints.
4. Obtain explicit permission for each destructive or business-data write (Clean Start, migration, restore, FIFO rebuild/replay, supply receipt/cancel, order dispatch/return, manual stock movement, batch recovery, period reopen, deployment/release publication).
5. After an approved test, capture execution logs, after fingerprints and backup IDs; reconcile every affected ledger/projection.
6. Keep source/Node CI, static review, Apps Script unit tests, mocked integration tests and live runtime acceptance as separate evidence classes.
7. Do not mark checklist items `[x]` without the exact evidence. Respect `[~]` partial and `[!]` deferred/blocked statuses.
8. Never promise asynchronous work; finish the requested operation in the current session or report the precise blocker.

## 9. Suggested first prompt for a new chat

"Прочитай корневой `PROJECT_CONTEXT_FOR_NEW_CHAT.md`, `README.md`, затем актуальную сводку в `docs/01_project/ROADMAP_AND_STATUS.md` и исполняемый `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`. Проверь текущий HEAD и точные исходники перед выводами. Сначала дай короткий статус по RC9, GitHub Updater (UPD-01–07/N11), Dots beta 4/R0, Supply, Dashboard и N-03. Не выполняй миграции, Clean Start, restore, FIFO rebuild/replay, операции с заказами/поставками/складом, production actions или публикацию релиза без отдельного явного разрешения. N-02 не возобновляй без команды."

---
 
**Reminder:** This file is a living handoff snapshot. When repository state changes, update the date, HEAD, evidence links and open work from the roadmap/checklist rather than appending unverified assumptions.