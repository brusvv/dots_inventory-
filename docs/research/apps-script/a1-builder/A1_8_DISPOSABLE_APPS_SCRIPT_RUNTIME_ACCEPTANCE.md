# A1.8 — Disposable Apps Script runtime acceptance

Date: 2026-12-01  
Last candidate refresh: 2026-12-04  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Status: **RUNBOOK PREPARED — RUNTIME ACCEPTANCE NOT PERFORMED**

> **CURRENT SOURCE: 56 MODULES — CI PENDING; RUNTIME ACCEPTANCE NOT PERFORMED.** The previous 55-module checkpoint passed Quality Gates, Package Build and Release Pipeline. The new SchemaDefinitions extraction raises the current source inventory to 56; do not use the 55-module artifact for this source.

## Purpose

The last validated 55-module source/test commit `70f30172f90413cbe975f557584e2281a81bc402` passed Quality Gates, Package Build and Release Pipeline. The current source adds 00_DI3_SchemaDefinitions.gs and contains 56 modules; its candidate must be rebuilt and validated before runtime acceptance. CI/AST evidence does not prove that Google Apps Script accepts the generated project content or that the application initializes and behaves correctly in the Apps Script runtime.

This runbook defines the next isolated test. It is not authorization to update the working Apps Script project or production spreadsheet.

## Required isolation

Before starting, create:

1. A separate disposable copy of the Google spreadsheet, with no production users depending on it.
2. A separate container-bound Apps Script project opened from that copied spreadsheet.
3. A recoverable copy of the disposable spreadsheet before any test that could write data.

Do not use the working spreadsheet, its installed Apps Script project, production backup as a live restore target, or any production deployment. Keep the disposable project clearly named as a test candidate.

## Candidate artifact

**Current status: no validated 56-module candidate yet.** The next Quality Gates run must build and upload a new candidate and AST report. Do not import the previous 55-module candidate into the current source.

Last validated checkpoint (55 modules; superseded by current 56-module source):

- [Apps Script Quality Gates — source/test HEAD 70f3017](https://github.com/brusvv/dots_inventory-/actions/runs/47248453100)
- [55-module candidate artifact](https://github.com/brusvv/dots_inventory-/actions/runs/47248453100/artifacts/15792614448)
- [55-module AST artifact](https://github.com/brusvv/dots_inventory-/actions/runs/47248453100/artifacts/15792739196)
- [Package Build](https://github.com/brusvv/dots_inventory-/actions/runs/47248453057) — PASS
- [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/47248453294) — PASS
- 55 production modules; DI3_Bundle.gs is 1,409,165 UTF-8 bytes (24,559 lines)
- SHA-256 of DI3_Bundle.gs: `de8798f7335b99bd38ed489740866be580df351b3d84fca16e097aedb9911d76`
- AST checkpoint: 861 global declarations; zero duplicate globals, parse errors, unresolved callback references or top-level initializer cycles; one 19-file production dependency SCC remains, with representative cycle StockCore → WarehouseViews → StockCore.

The current source tree contains 56 production modules. Its bundle size and SHA-256 are unknown until a fresh successful build. Do not reuse the 55-module candidate identity. Runtime acceptance remains NOT PERFORMED.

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
