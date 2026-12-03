# A0.10 — Source audit reconciliation and next gates

Date: 2026-12-01  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Inspected branch HEAD: `c3809ead0d9da418f968cf3adb4a0f51408cebd6`  
Status: read-only repository reconciliation. No application source, spreadsheet, deployed Apps Script project, inventory data, branch refs, or releases were changed.

## 1. Purpose

This note reconciles the A0.7–A0.9 research, the A1 builder implementation record, and the actual source/build files at the inspected branch HEAD. It records discrepancies and narrows the next safe work. It does not replace earlier A0 documents.

## 2. Current repository topology observed

At inspection time:
- `main`: `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`
- `dev`: `695bd1536adacdeac5aef46a4a447aea8cc4481e`
- `feature/apps-script-modular-architecture`: `c3809ead0d9da418f968cf3adb4a0f51408cebd6`
- `feature/order-product-lifecycle-compare-preview`: `c147022bafd16c298576b286a6538c32204538fd`
- `feature/supply-correction-dev-port`: `d99b6bef3cf25bf4c3e6ccc68741d0bdf60e5a30`
- `feature/supply-correction-dev-port-rebase`: `7e0fc184191820f824cec383d9994450c2118743`
- `feature/supply-correction-fifo-replay`: `96a73ac0b479a7d543f9387283521bf82641ba16`
- `test/d09-runtime-acceptance`: `6159f88cb920b849a358c56fce7958442e63cd5f`

The lifecycle compare-preview work was merged into main in commit `3d26c7a13dc64e480fc9dc54282eed3e67e1e51d`. The current open PR surfaced by GitHub search is PR #17, a Draft port from `feature/supply-correction-dev-port` to `dev`. Its body explicitly says runtime acceptance has not been performed and do-not-merge/deploy applies. No merge or branch deletion was performed during this reconciliation.

The modular-architecture branch compares as 388 commits ahead of main with no reported behind commits. This is a broad branch, not merely a documentation-only research branch. Its diff includes research, builder/tooling, workflow/package changes, and selected application-source edits. Review each scope before any merge or branch promotion; commit counts are not feature counts.

## 3. A0.7–A0.9 status

### A0.7 — layer boundaries
The report correctly labels its map provisional and function-level. The file names are not clean architectural modules: SchemaRegistry, MoneyCore, IncrementalFifo, SupplyDomain, OrderDomain, workspaces, dashboards and OperationExecutor mix responsibilities. The proposed Core → Domain → Application → Infrastructure/Platform/Presentation boundaries are design constraints, not current facts.

### A0.8 — initializer order
The documented scan found 100 top-level variable initializers, five cross-file references, two file-order edges and no initializer SCC:
1. AppConfig before SettingsRepository (`DI3_APP_CONFIG`);
2. SupplyDomain before SupplyFullEdit (`DI3_SUPPLY_STATUS`).

Open work remains: top-level expression statements/class static initialization, builder tests for ordering, and disposable Apps Script runtime validation.

### A0.9 — source roles/package contents
The documented baseline has 48 flat `.gs` files: 35 application candidates, 12 test modules and one D-09 probe. The report says relocation is not implemented. A1 builder's explicit manifest instead lists 39 application candidates, reflecting additional helper modules added during A1. The source manifest is explicit and fail-closed against unclassified files.

## 4. A1 builder: verified design and limits

The inspected builder:
- discovers `.gs` files recursively beneath the source root;
- admits only files in an explicit application manifest;
- verifies the manifest against the discovered application set;
- excludes test-named files and an explicit D-09 probe;
- rejects duplicate top-level names and parse errors;
- verifies declared top-level initializer dependencies and order;
- hashes source files and output; emits a bundle manifest and line-range source map;
- writes a single concatenated `DI3_Bundle.gs`.

The A1 implementation note records a 39-module candidate of 1,110,129 bytes, SHA-256 `6b6f1216c2f2f142db3c8e562bf98181535bf462c314f5cc754193179f5a71d2`, plus Node regression tests and CI/package runs. These are historical CI claims tied to the exact commits/runs cited in A1; they do not prove the inspected later HEAD has fresh green checks.

The current GitHub commit status queried for `c3809ea` returned `pending` with no status entries, and there were no PR-triggered workflow runs returned for that SHA. Therefore this note does not claim exact-HEAD CI PASS.

Most importantly, the bundle has not been loaded into a disposable Apps Script project. The 1.11 MB output, Apps Script editor/API acceptance, menu/triggers and runtime behavior remain unverified.

## 5. Source/report discrepancies found at inspected HEAD

The A1 implementation note appends A1.1–A1.4 and describes cycle-breaking extraction work. The corresponding source must be reconciled before those cycle breaks are considered complete.

### 5.1 AppConfig / SchemaRegistry boundary

Observed source:
- `00_DI3_AppConfig.gs` now contains `di3GetConfiguredTimeZone_()` and no longer contains the old preflight/report functions.
- `00_DI3_TimeZoneDiagnostics.gs` contains `di3PreflightTimeZoneConfig_()` and `di3ShowTimeZoneConfiguration()`, but those functions still call `di3GetSpreadsheet_()`.
- `00_DI3_SchemaRegistry.gs` still declares `di3GetSpreadsheet_()` and calls `di3GetConfiguredTimeZone_()` in effective date/time helpers (observed near lines 873 and 888).

Interpretation: the preflight/UI functions were moved, but the inspected source still shows a SchemaRegistry → AppConfig call and the diagnostics adapter → SchemaRegistry dependency. This does not establish that the exact original two-node cycle remains in precisely the same shape, but it does establish that the spreadsheet accessor has not been extracted into a lower-level platform adapter and the boundary is not yet clean. Re-run the AST graph at exact HEAD and classify the new paths.

### 5.2 DateCore extraction

Observed:
- `00_DI3_DateCore.gs` contains `di3ToDate_()` and `di3ToMillis_()`.
- The A1.2 note says these were extracted from StockCore to reduce SchemaRegistry ↔ StockCore coupling.

The file is present in the current source manifest. Exact-head AST evidence is needed to quantify SCC changes; existence of DateCore alone does not prove a cycle disappeared.

### 5.3 Money migration extraction

Observed:
- `30_DI3_MoneyMigration.gs` contains `di3RunMoneyMinorUnitsMigration()`.
- It still orchestrates UI confirmation, preflight, pending-operation guard, Drive backup, table reads, FIFO rebuild and diagnostics.
- `30_DI3_MoneyCore.gs` no longer declares this migration function.

Interpretation: ownership was moved out of MoneyCore, but the new file is an application/migration coordinator with infrastructure/domain dependencies, not a pure Core module. Keep its explicit application role and do not imply migration orchestration became dependency-free.

### 5.4 FIFO/StockCore helper extraction

Observed:
- `00_DI3_OperationState.gs` declares operation payload hashing and pending operation helpers.
- A1.4 describes moving generic row lookup helpers to SchemaRegistry and FIFO run status persistence to IncrementalFifo.
- Exact-head AST output is still required to prove the FIFO → StockCore edge count/SCC changed as expected.

### 5.5 GitHub Preview / Installer cycle

Observed:
- `44_DI3_GitHubInstallPreview.gs` still calls `di3AppsScriptFilesFingerprint_()`.
- `45_DI3_GitHubConfirmedInstaller.gs` still declares `di3AppsScriptFilesFingerprint_()` and uses it internally.

Interpretation: the proposed deployment utility extraction has not been completed in the inspected source. The Preview/Installer cycle remains a confirmed open seam.

## 6. Next work — A0.10/A1.5

Perform these steps in order, without editing business behavior:

1. Run the current AST analyzer against exact branch HEAD `c3809ea` and save machine-readable output:
   - production-only file graph and SCCs;
   - edge counts before/after A1.1–A1.4, using the same analyzer/version where possible;
   - global symbol declarations/references;
   - initializer edges;
   - source roles (application/test/probe);
   - menu/trigger/HtmlService public entrypoint references.
2. Compare results with A0.6/A0.8 and update statuses only where exact evidence supports it.
3. Fix the Preview/Installer fingerprint cycle in a dedicated, small change:
   - move the pure fingerprint helper to a shared deployment integrity module;
   - update both callers and explicit runner/build manifest;
   - add regression coverage for identical files, order normalization, duplicate names, malformed files and stable hash;
   - verify AST SCC reduction and exact-head CI.
4. Scan top-level expression statements and class static initialization; add deterministic builder tests for the two initializer dependencies.
5. Add builder assertions for output byte size and source-map line/hash round trip. Do not select chunking solely on an assumed platform limit; first test the real artifact in a disposable Apps Script project.
6. Only after these checks, plan the next foundation extraction for spreadsheet access and schema migration coordination.

## 7. Non-goals and safety

This note does not authorize:
- changing live spreadsheet data;
- running installation, Clean Start, schema migrations, FIFO rebuilds or Supply Correction;
- executing runtime probes;
- merging PR #17 or other PRs;
- promoting the modular branch to `dev` or `main`;
- publishing Preview/Stable releases;
- deleting any branch.

N-02 fault injection remains explicitly deferred by the project owner per the current roadmap. Do not schedule or run it absent a new explicit instruction.

The existing `SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md` is intentionally untouched. Any future Supply Correction findings must be recorded in a separate document.
