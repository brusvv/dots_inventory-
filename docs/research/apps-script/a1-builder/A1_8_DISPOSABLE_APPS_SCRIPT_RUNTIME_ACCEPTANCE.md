# A1.8 — Disposable Apps Script runtime acceptance

Date: 2026-12-01  
Last candidate refresh: 2026-12-04  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Status: **RUNBOOK PREPARED — RUNTIME ACCEPTANCE NOT PERFORMED**

> **CURRENT CANDIDATE (CI/AST ACCEPTED; RUNTIME NOT ACCEPTED):** The 51-module artifact is superseded. The current 52-module candidate is tied to source/test HEAD 86c6bf988fae18ae7daaed809d65194751c6f3f4. The live feature branch is now at 9cb4a628f6d36df272fe0bde74f5725d4160c978; a compare confirms the three commits after the source/test HEAD changed documentation only, with no source, test, probe, tooling or workflow changes. Use only the 52-module artifact identified below.

## Purpose

The current 52-module candidate was built by the successful Apps Script Quality Gates run on source/test HEAD 86c6bf988fae18ae7daaed809d65194751c6f3f4. The run performed syntax validation, AST analysis, candidate integrity checks and the configured Node regression suites. The feature branch subsequently advanced to 9cb4a628f6d36df272fe0bde74f5725d4160c978 through three documentation-only commits. This CI/AST evidence does not prove that Google Apps Script accepts the generated project content or that the application initializes and behaves correctly in the Apps Script runtime.

This runbook defines the next isolated test. It is not authorization to update the working Apps Script project or production spreadsheet.

## Required isolation

Before starting, create:

1. A separate disposable copy of the Google spreadsheet, with no production users depending on it.
2. A separate container-bound Apps Script project opened from that copied spreadsheet.
3. A recoverable copy of the disposable spreadsheet before any test that could write data.

Do not use the working spreadsheet, its installed Apps Script project, production backup as a live restore target, or any production deployment. Keep the disposable project clearly named as a test candidate.

## Candidate artifact

Use the **di3-apps-script-candidate** artifact from the exact successful quality-gates run:

- [Apps Script Quality Gates — source/test HEAD 86c6bf9](https://github.com/brusvv/dots_inventory-/actions/runs/47237581492)
- [Candidate bundle artifact](https://github.com/brusvv/dots_inventory-/actions/runs/47237581492/artifacts/15787799688)
- [AST audit artifact](https://github.com/brusvv/dots_inventory-/actions/runs/47237581492/artifacts/15788303959)
- [Release Pipeline checks on current documentation HEAD](https://github.com/brusvv/dots_inventory-/actions/runs/47237703028) — PASS
- [Installation package on current documentation HEAD](https://github.com/brusvv/dots_inventory-/actions/runs/47237703020) — PASS

Expected candidate identity:

- Source/test commit: 86c6bf988fae18ae7daaed809d65194751c6f3f4
- Current feature branch HEAD: 9cb4a628f6d36df272fe0bde74f5725d4160c978 (three later commits are documentation-only)
- Bundle: DI3_Bundle.gs
- **52 production application modules**
- **1,408,406 UTF-8 bytes**
- SHA-256: b8a6108cfc6daf216f634c2876140ca992de0c2b245294b346c038d7dc753db2

The quality-gates run passed. Its AST summary reports 52 production files, 861 unique top-level symbols, 3,006 function-call edges, 1,861 cross-file call edges, zero duplicate globals, zero parse errors, zero unresolved callback references and zero top-level initializer SCCs. It reports **one production SCC containing 21 files**; the representative shortest cycle is 07_DI3_StockCore.gs → 24_DI3_IncrementalFifo.gs → 07_DI3_StockCore.gs. The two-file GitHub Updater cycle is no longer present. The large domain SCC remains an architecture task and must not be hidden by treating the successful build as proof of acyclic layering.

Before importing, verify the downloaded bundle's byte count and SHA-256 against this identity. The artifact is tied to source/test commit 86c6bf9; do not substitute another branch HEAD or reuse the historical 40-/51-module candidate hashes.

## Project setup

1. Open the copied spreadsheet and use **Extensions → Apps Script** to open its bound project.
2. Record the disposable spreadsheet ID and Apps Script project ID in the test log (do not place either identifier in this public repository document).
3. Preserve the copied project's existing `appsscript.json` configuration unless a reviewed requirement proves it must change. Do not invent scopes or runtime settings.
4. Remove or rename only duplicate application code files in this disposable project so the candidate does not collide with existing global declarations. Retain the project manifest and any explicitly required HTML assets.
5. Add `DI3_Bundle.gs` as the application source. Do not import QA test modules, runtime probes or package tooling into the application project.
6. Save the project and record whether the Apps Script editor accepts the file and persists it without a project-size error.

If using the Apps Script API instead of the editor, remember that `projects.updateContent` replaces the project's entire file set. First retrieve the complete disposable project's content and preserve every required file; never send a partial file array.

## Acceptance sequence

### Gate 1 — Platform import and save

- Candidate hash and byte count match the expected identity.
- Apps Script accepts the bundle and saves the project.
- No missing-file, duplicate-file, parser or project-size errors occur.
- Record the actual save result and any editor/API diagnostics.

### Gate 2 — Load and initialization

- Open/reload the disposable spreadsheet.
- Confirm the project initializes without syntax or top-level initialization errors.
- Check Apps Script execution logs for startup errors.
- Confirm the expected custom menu is visible.
- Confirm no unexpected trigger is created merely by opening the spreadsheet.

### Gate 3 — Read-only smoke checks

The current branch source was reviewed for the first safe diagnostic entrypoints. Use this sequence on the disposable spreadsheet only:

1. Run `di3DryRunInstallation()` from the Apps Script editor. This is the underlying read-only function; it returns a structured report and does not create sheets, write cells, change the spreadsheet timezone, install triggers or mutate document properties.
2. If the returned report is structurally complete, run the menu wrapper `di3RunInstallationDryRun()`. It calls the same preflight and displays a toast; it does not apply the reported planned changes.
3. Optionally run `di3ShowTimeZoneConfiguration()`. Its preflight compares configured, script and spreadsheet time zones and reports any planned synchronization; it does not synchronize the spreadsheet timezone.
4. Save the returned reports and Apps Script execution logs. Compare sheet names, dimensions, values and timezone before/after. A non-empty `planned_changes` array is a report only, not permission to apply those changes.

Source review references at the time this runbook was updated:

- `src/apps_script/28_DI3_InstallationPreflight.gs` — `di3DryRunInstallation()` and `di3RunInstallationDryRun()`; source blob `a78f98f6c586e0d8473599fdbf1fef07e8caaf06`.
- `src/apps_script/00_DI3_TimeZoneDiagnostics.gs` — `di3PreflightTimeZoneConfig_()` and `di3ShowTimeZoneConfiguration()`; source blob `2ebf8265acbd55bc1d673a3a6e643faf48f447a4`.
- `src/apps_script/22_DI3_MenuAndFilterUtils.gs` — menu definitions in `di3BuildMenus_()`; source blob `b29f75f2d2cc7e89fc9fb18e9d9ea193e5cce56a`.

**Do not run `setupDotsInventoryV3()` or `di3SetupV3CatalogAndWarehouseWorkspaces()` as a smoke test.** The setup path creates/updates workspaces, may create a backup, synchronizes timezone, runs schema migrations, ensures metadata/settings, initializes FIFO state and changes workbook layout. A successful Dry Run does not authorize setup.

Also do not run menu commands that refresh/rebuild projections or forms during this gate: commands named “Обновить…”, supply/order create/edit/advance/cancel actions, warehouse movement submission, trigger repair, operation recovery, money-unit migration, FIFO integrity repair/rebuild, backup/restore, or GitHub install/rollback. Some may look like harmless UI refreshes but write to sheets or project state.

The broader `di3RunInstallationDiagnostics()` function is documented in its source as read-only, but it traverses additional operational checks (including FIFO integrity, operation recovery reports and installed triggers). It is **not part of this first-pass smoke sequence** until those nested diagnostic helpers are individually reviewed for side effects and runtime cost. Do not substitute `di3LogSheetGridReport()`: it calls the broader diagnostics function.

For the initial UI check, verify that the expected top-level menus are visible after opening/reloading the disposable spreadsheet. Inspect menu labels only; do not click operational commands during this gate. `di3BuildMenus_()` is the menu-construction function, not a setup function to invoke manually.


### Gate 4 — Controlled UI checks

Only after Gates 1–3 pass:

- Open the primary menu and each non-mutating dialog.
- Confirm dialogs load and server-side callbacks resolve.
- Do not submit operations that create/edit/cancel supplies, change inventory, alter orders, run migrations, restore backups or rebuild FIFO.

Any write-path acceptance requires a separately approved test case and a fresh disposable backup.

## Evidence to record

For each gate, record:

- exact source commit and artifact SHA-256;
- disposable project/spreadsheet identifiers in a private test log;
- date/time and Apps Script runtime result;
- pass/fail for each check;
- execution log excerpts and any console/API error;
- before/after evidence for the read-only checks;
- any deviation from the expected project manifest or file set.

A failed gate blocks runtime acceptance. Fixes must be made on the feature branch, then the candidate must be rebuilt and all relevant CI gates rerun before repeating the disposable test.

## Explicitly prohibited during this gate

- No live-project import or update.
- No setup or schema migration.
- No FIFO rebuild or replay.
- No backup restore.
- No Supply Correction or fault injection (including deferred N-02).
- No inventory, supply or order mutations.
- No deployment, release or merge to `dev`/`main`.

## Completion criteria

A1.8 can be marked runtime-accepted only when all four gates pass in the disposable project and the evidence log identifies the exact accepted bundle. A successful CI run or a successful editor save alone is insufficient.

The current ChatGPT GitHub connection can read and modify the repository, but it does not expose an Apps Script project-management/API connector for creating or updating a Google Apps Script project. Therefore this runbook is prepared, but the actual import and runtime checks remain pending until an isolated project is available through an authorized workflow.
