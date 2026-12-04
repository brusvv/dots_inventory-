# A1 — Deterministic Apps Script candidate builder (initial implementation)

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Base `dev` commit: `695bd1536adacdeac5aef46a4a447aea8cc4481e`  
Status: builder skeleton implemented; candidate build and package workflow pass CI; disposable Apps Script runtime acceptance remains open.

## 1. Implemented files

- `tools/package.json` — shared pinned TypeScript 5.8.3 dependency for research and build tools.
- `tools/build/source-manifest.json` — explicit legacy source manifest with 39 application modules and two top-level initializer dependencies.
- `tools/build/build_apps_script.js` — deterministic bundle builder.
- `tools/build/build_apps_script.test.js` — builder regression tests.
- `tools/build/README.md` — local usage and transition constraints.
- `.github/workflows/quality-gates.yml` — tests and builds the candidate artifact.
- `.github/workflows/package-installation.yml` — packages the production candidate separately from Apps Script tests and the D-09 probe.
- `.gitignore` — ignores generated `dist/` output.
- Removed the now-redundant `tools/research/package.json`; tooling dependencies are shared from `tools/package.json`.

No production `.gs` file was moved or edited in this stage.

## 2. Source manifest

The manifest currently contains exactly 39 application candidates. It explicitly excludes:
- 12 Apps Script test modules (file names ending in `Tests.gs`);
- `47_DI3_GitHubInstallLifecycleProbe.gs` (D-09 runtime fixture);
- `runtime/probes/`;
- `staging/`.

The initial 35-file source set has been extended with the extracted `00_DI3_TimeZoneDiagnostics.gs` adapter, bringing the current candidate set to 39 application modules. The source set is checked against the repository tree. If a new `.gs` file appears in `src/apps_script` and is not classified in the manifest/exclusions, the build fails rather than silently omitting it.

The manifest uses `legacy-explicit` order. The function dependency graph still contains two production SCCs, so this first builder does not attempt to topologically sort functions/files. It does validate the two acyclic top-level initializer constraints:

1. `00_DI3_AppConfig.gs` before `29_DI3_SettingsRepository.gs`;
2. `11_DI3_SupplyDomain.gs` before `36_DI3_SupplyFullEdit.gs`.

## 3. Builder validation

Before emitting the bundle, the builder:
- checks the manifest format, expected module count, roles, duplicate paths and source-root containment;
- verifies that the manifest exactly matches the current production source set;
- parses all included modules using the TypeScript Compiler API;
- rejects syntax errors and duplicate top-level global names;
- compares actual top-level initializer dependencies with the explicit manifest;
- rejects top-level initializer cycles and incorrect module order;
- hashes each normalized source module and the final bundle with SHA-256;
- writes a source map with bundle line ranges.

The builder intentionally does not enforce function-call SCCs or strict layer rules yet. Those remain warnings/design constraints until the first cycle-breaking extractions are implemented.

## 4. CI verification

### Quality gates

[GitHub Actions run 46518834075](https://github.com/brusvv/dots_inventory-/actions/runs/46518662222) passed:
- Apps Script syntax checks;
- AST analyzer tests and full source graph;
- seven bundle-builder regression tests;
- candidate bundle generation and artifact upload;
- all existing snapshot, catalog, supply, FIFO, order, warehouse, finance, and system-safety Node regression suites.

### Candidate bundle

The CI candidate contains 39 application modules:

| Property | Value |
|---|---:|
| Bundle file | `DI3_Bundle.gs` |
| Size | 1,110,129 bytes |
| SHA-256 | `6b6f1216c2f2f142db3c8e562bf98181535bf462c314f5cc754193179f5a71d2` |
| Initializer dependencies | 2 |

The candidate, bundle manifest and source map are uploaded as the `di3-apps-script-candidate` artifact in the quality-gates run.

### Installation package

[GitHub Actions run 46518834351](https://github.com/brusvv/dots_inventory-/actions/runs/46518662332) passed and produced the `DotsInventory-v4-installation` ZIP artifact.

The package now separates:
- `Apps_Script/` — production-only candidate bundle and its manifest/source map;
- `QA_Tools/Apps_Script_Tests/` — 12 Apps Script test modules;
- `Runtime_Probes/Installer_Fixtures/` — D-09 lifecycle fixture;
- `Runtime_Probes/` — other runtime probes;
- `QA_Tools/` — Node tooling and runners.

The package workflow now asserts that `Apps_Script/` contains exactly one `.gs` candidate, `QA_Tools/Apps_Script_Tests/` contains 12 test modules, and the D-09 fixture is outside the production folder. These assertions passed in the package run.

## 5. Important limitation

The 1.11 MB single-file candidate has **not** been loaded into a disposable Apps Script project. CI proves deterministic generation, source-set isolation, AST validity and repository regression compatibility; it does not prove that the Apps Script editor/API accepts this file size or that the merged runtime behaves identically.

Do not deploy this candidate to a live project or working spreadsheet. The package instructions explicitly require a disposable project and runtime acceptance first. If the single-file candidate proves impractical, the builder should add deterministic multi-chunk output at source-module boundaries without including tests or probes.

## 6. Next A1 tasks

1. Finish package role-separation assertions and verify the resulting ZIP contents.
2. Validate `DI3_Bundle.gs` upload, parse, menu/trigger behavior and read-only dry run in a disposable Apps Script project.
3. Break the AppConfig/SchemaRegistry foundation cycle and move schema migration orchestration out of SchemaRegistry.
4. Extract pure MoneyCore primitives from migration/storage orchestration.
5. Break the GitHub Preview/ConfirmedInstaller cycle by moving fingerprinting to a shared utility.
6. Move test modules and runtime probes into their dedicated nested source trees; update the two full-tree test runners to use explicit manifests.
7. Add deterministic build checks for source maps, output stability, bundle/chunk size and test/probe exclusion.
8. Only after runtime evidence, decide whether the deployment artifact remains one file or uses multiple deterministic chunks.

## 7. Safety boundary

This implementation changed tooling, CI and package assembly on the feature branch only. It did not:
- edit production Apps Script module contents;
- change a Google Sheet or deployed Apps Script project;
- run setup, schema migration or FIFO rebuild;
- modify inventory data;
- merge the feature branch into `dev`.


## A1.1 — Break the AppConfig/SchemaRegistry foundation cycle

The first production-source extraction has moved `di3PreflightTimeZoneConfig_()` and `di3ShowTimeZoneConfiguration()` from `00_DI3_AppConfig.gs` into `00_DI3_TimeZoneDiagnostics.gs`. `AppConfig` no longer calls `di3GetSpreadsheet_()` from SchemaRegistry. The system-safety runner now loads the diagnostics adapter explicitly. The source manifest includes 39 application modules. The updated AST/CI result will determine whether the 27-file SCC shrinks as expected; no live Apps Script project or spreadsheet has been changed.


## A1.2 — Extract pure DateCore and break the SchemaRegistry/StockCore edge

`di3ToDate_()` and `di3ToMillis_()` were moved from `07_DI3_StockCore.gs` into `00_DI3_DateCore.gs`. These helpers depend only on JavaScript `Date` and are now shared by StockCore and SchemaRegistry without making SchemaRegistry depend on the stock domain. Explicit Node runners that load SchemaRegistry/StockCore now load DateCore first; the core suite includes conversion tests. The production source manifest now contains 37 modules. CI will verify whether this removes the SchemaRegistry ↔ StockCore cycle.


## A1.3 — Move explicit money/FIFO migration orchestration out of MoneyCore

`di3RunMoneyMinorUnitsMigration()` was moved from `30_DI3_MoneyCore.gs` into `30_DI3_MoneyMigration.gs`. The user-confirmed migration workflow still performs its preflight, pending-operation guard, verified backup, schema preparation, FIFO rebuild and integrity diagnostics; only its ownership changed. The Node runners that load MoneyCore now load MoneyMigration separately. This removes the MoneyCore → StockCore edge from the pure money module; CI will confirm the resulting SCC graph and regression behavior.


## A1.4 — Remove FIFO-to-StockCore reverse dependencies

The following helpers were moved out of `07_DI3_StockCore.gs`:
- `di3FindRowByFirstColumn_()` and `di3FindRowByColumnValue_()` → `00_DI3_SchemaRegistry.gs` (generic sheet-row lookup);
- `di3BuildManualOperationPayloadHash_()`, `di3GetPendingStockOperations_()` and `di3AssertNoPendingStockOperations_()` → `00_DI3_OperationState.gs` (shared operation state and payload fingerprinting);
- `di3UpdateFifoRunStatus_()` → `24_DI3_IncrementalFifo.gs` (FIFO-specific persistence).

The explicit Node runners now load the shared OperationState module. This removes the direct FIFO → StockCore helper dependency; CI will confirm the resulting dependency graph and regression behavior.


## A1.5 — Shared GitHub source fingerprint utility

Date: 2026-12-01  
Implementation branch: `feature/apps-script-modular-architecture`

### Change

Extracted the existing pure `di3AppsScriptFilesFingerprint_(files)` implementation from `45_DI3_GitHubConfirmedInstaller.gs` into:

- `src/apps_script/43_DI3_GitHubSourceFingerprint.gs`

The implementation body, validation messages, normalization, case-insensitive duplicate-name guard, deterministic sort key, and SHA-256 delegation are preserved. No fingerprint contract or business behavior was intentionally changed.

Updated:
- `45_DI3_GitHubConfirmedInstaller.gs` — removed the local helper declaration; callers now resolve the shared global function.
- `tools/build/source-manifest.json` — added the shared utility as an application module immediately before Preview and Installer; expected module count is now 40.
- Existing Preview, Confirmed Installer, and Rollback callers retain their function name and need no call-site rewrite.

### Boundary outcome

The Preview → ConfirmedInstaller dependency caused by the shared fingerprint helper is removed at the source ownership level. Both Preview and ConfirmedInstaller now depend on the shared utility. Other dependencies between Preview, Installer, and Rollback must still be measured by the exact-head AST graph; this extraction alone does not claim the entire release subsystem is acyclic.

### Verification status

- Source and manifest writes were committed separately to this feature branch.
- The new helper file was committed.
- Exact-head AST, syntax, unit/regression suites, and production bundle build must complete in GitHub Actions before marking A1.5 CI-accepted.
- Live Apps Script runtime acceptance remains separate and has not been performed.
- No Apps Script project, Google Sheet, Drive backup, deployment, release, or inventory data was changed.


### A1.5 follow-up — regression harness integration

The first Release Pipeline run after the extraction exposed a test-harness loading assumption:
- `tools/run_github_deployment_manager_tests.js` loaded the deployment, Preview, Installer and Rollback modules explicitly, but did not load the newly extracted shared fingerprint module.
- The production source and package builder had already accepted the new manifest/module, but the VM regression harness failed with `ReferenceError: di3AppsScriptFilesFingerprint_ is not defined`.

Corrected the harness to load `43_DI3_GitHubSourceFingerprint.gs` before the deployment modules, including the isolated Preview test context. This is a test-loader correction; it does not change application behavior.

Commit: `6ec409f9eb55a945e9d417ab6b4539c55d6bcd28`.

The Release Pipeline and Apps Script quality gates must be rechecked on this exact source/test commit. A1.5 remains CI-pending until those exact runs finish green.


### A1.5 CI evidence update

Exact source/test commit: `6ec409f9eb55a945e9d417ab6b4539c55d6bcd28`.

- [Release pipeline checks](https://github.com/brusvv/dots_inventory-/actions/runs/46523272844) — PASS. This includes the GitHub Deployment Manager regression runner that initially failed before the test-loader correction.
- [Package installation bundle](https://github.com/brusvv/dots_inventory-/actions/runs/46523273097) — PASS.
- [GitHub branch selector checks](https://github.com/brusvv/dots_inventory-/actions/runs/46523272828) — PASS.
- [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46523272825) — still running at the time of this note; do not mark as passed until it completes.

The release pipeline's initial failure was specifically the VM test harness not loading the newly extracted utility, not a fingerprint mismatch or production bundle build error. After loading the shared module, the same Release Pipeline suite passed.

The later documentation-only commit `bb9323d18869a61199660da0a524bc8a5e50973d` records this evidence. No source changed after `6ec409f`.


### A1.5 final CI result

The remaining [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46523272825) completed successfully.

A1.5 source/test acceptance is therefore green on `6ec409f9eb55a945e9d417ab6b4539c55d6bcd28`:
- Apps Script quality gates — PASS.
- Release pipeline checks — PASS.
- Package installation bundle — PASS.
- GitHub branch selector checks — PASS.

The later documentation-only commits do not alter the accepted source/test diff. This is source/CI acceptance only, not live Apps Script runtime acceptance.


## A1.6 — Expand the executable top-level initializer audit

Date: 2026-12-01  
Accepted source/test commit: `dec8ac2086dd47ff420ad0e83b258faa457c0ebb`.

The AST analyzer now includes top-level expression statements, static class property initializers, and class static blocks, including class expressions nested in top-level variable initializers and expression statements. It records source location, initializer kind, cross-file references, and a conservative syntactic side-effect flag. Deferred function/method bodies and instance-field initializers remain outside the immediate-load inventory. The analyzer does not reorder files or transform source.

The new regression coverage passed (15 AST tests), and the exact-head [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46526748667) and [installation bundle workflow](https://github.com/brusvv/dots_inventory-/actions/runs/46526749270) both passed. The quality-gates workflow uploaded the exact-head AST report artifact. Do not reuse the old A0.8 variable-initializer-only counts as if they covered these newly included constructs; consult that artifact for exact updated counts.

No production `.gs` files, live Apps Script project, Google Sheet, inventory data, or Supply Correction plan were changed. Runtime acceptance remains open.


## A1.7 — Bundle integrity, source-map round-trip and size budget

Date: 2026-12-01  
Accepted builder/test/manifest commit: `c156a7937c431c8b9bb1ecd376565879937b6ef3`.

### Implementation

The candidate builder now performs a post-write verification pass over all three generated outputs:

- Bundle SHA-256, UTF-8 byte count and emitted line count must match `bundle-manifest.json`.
- The source map and bundle manifest must agree on module count, order, path, source SHA-256 and UTF-8 byte count.
- Source-map line ranges must be valid, ordered and non-overlapping, with matching BEGIN/END source markers.
- Reconstructing each source module from its mapped bundle lines must reproduce its exact normalized UTF-8 byte count and SHA-256.
- Source-map order is checked against the explicit source manifest, not just against the generated bundle manifest.

The builder fails closed if any check fails. The output-size guard is configured in `tools/build/source-manifest.json` as `limits.maxBundleBytes = 1500000`.

### Size-budget interpretation

The 1,500,000-byte value is an internal Dots Inventory engineering budget for the candidate bundle. It is not represented as a Google Apps Script platform quota. The reviewed official [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas), [script project guide](https://developers.google.com/apps-script/guides/projects), and [Apps Script project API overview](https://developers.google.com/apps-script/api/how-tos/manage-projects) do not specify a universal source-code byte cap for an Apps Script project. Actual acceptance must therefore be established separately in a disposable project.

### Regression coverage and CI evidence

The builder test suite now has 10 passing tests, including:

- repeated-build byte-for-byte equality for the bundle, bundle manifest and source map;
- SHA-256/byte-count/line-count validation;
- source-map line/hash round-trip validation;
- configured byte-budget rejection;
- detection of a bundle modified after generation.

On exact builder/test/manifest commit `c156a7937c431c8b9bb1ecd376565879937b6ef3`:

- [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46528006309) — PASS, including all existing application regression suites.
- [Package Dots Inventory v4 installation bundle](https://github.com/brusvv/dots_inventory-/actions/runs/46528006183) — PASS.

The candidate artifact reports:

| Property | Value |
|---|---:|
| Application modules | 40 |
| Bundle bytes | 1,111,738 |
| Internal byte budget | 1,500,000 |
| Budget used | 74.1% |
| Remaining budget | 388,262 |
| Bundle SHA-256 | `68a27d4ea73ff3921bd6eaca40b18a12eb36eb044a4f63db11de0d91bc9aa381` |

An earlier A1.7 CI attempt failed because the verifier's emitted-line-count calculation did not match the builder's existing trailing-line convention. The metadata calculation was corrected and the exact accepted commit above passed all 10 builder tests and the full quality-gates workflow. The failure and correction are retained here rather than omitted.

### Safety and next gate

No production `.gs` source, Google Sheet, deployed Apps Script project, inventory data or Drive backup was changed. No migration, FIFO rebuild, Supply Correction, deployment or release was run. The existing Supply Correction retirement plan remains unchanged.

A1.7 is CI-accepted. A1.8 remains open: import the candidate into a disposable Apps Script project and verify platform acceptance, parse/load behavior, menu/trigger discovery and read-only smoke behavior. Do not treat successful bundle generation as runtime acceptance.


## A1.7 — Cross-branch lineage and supply implementation audit

The append-only lineage and source audit for `feature/supply-correction-dev-port` is recorded in [MODULAR_REFACTORING_LINEAGE_AND_SUPPLY_BRANCH_AUDIT.md](../../../06_history/MODULAR_REFACTORING_LINEAGE_AND_SUPPLY_BRANCH_AUDIT.md). It maps extracted functions to their original flat-file owners, records extraction commit evidence, and inventories newer function bodies on the supply branch. This is an audit snapshot, not approval for wholesale file replacement; selective ports require dependency and regression review.


## A1.9 — Separate Apps Script QA modules from production source

Date: 2026-12-04  
Source/test commit: `1bf25e8eee853124a8a1b0b44cf9caa31d79a680`.

### Change

Moved all 18 Apps Script-compatible QA test modules from `src/apps_script/` to `tests/apps_script/` without changing their contents. The production source root now contains 52 `.gs` files: 51 manifest-declared application modules and the separately excluded D-09 GitHub install lifecycle probe. The QA tree contains the 18 test modules; the production manifest remains at `expectedModuleCount=51`.

Updated the full-tree Core, Historical Supply and Supply Correction runners to load application and QA sources from separate directories while preserving deterministic basename ordering. Updated the explicit FIFO, Order, Supply Workspace, Catalog/Order, System Safety, Warehouse Dashboard and Finance Schema runners to load their test modules from `tests/apps_script/`. The syntax checker now validates the QA tree, all three CI workflows include the new test path, and the installation package copies tests from the dedicated QA directory.

Added `tests/apps_script/README.md` with the source boundary and runner contract. Updated `src/apps_script/README.md`, `tools/build/README.md` and `docs/02_architecture/SOURCE_MODULE_INDEX.md`.

### Exact-head CI evidence

All workflows passed on exact source/test commit `1bf25e8eee853124a8a1b0b44cf9caa31d79a680`:
- [Release pipeline checks](https://github.com/brusvv/dots_inventory-/actions/runs/47235455206) — PASS; release manifest 23/23; syntax and all release regression suites passed.
- [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/47235455219) — PASS; syntax check covered 84 `.gs` files; all source regression runners passed.
- [Installation bundle](https://github.com/brusvv/dots_inventory-/actions/runs/47235455235) — PASS; exactly one production `.gs` candidate and 18 QA test modules in the separate package directory.

### Boundary and remaining work

The source manifest remains unchanged at 51 production modules. Test files are not included in the production bundle and must not be uploaded into a live Apps Script project. The D-09 installer lifecycle probe still resides at `src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs` and is excluded explicitly; moving it into `runtime/probes/` is a separate follow-up because its installer-fixture packaging and acceptance references must be reconciled.

This is source/CI acceptance only. Disposable Apps Script runtime acceptance remains NOT PERFORMED. No Google Sheet, Apps Script project, schema, inventory data, backup, deployment or production runtime was changed.


## A1.10 — Relocate the D-09 installer lifecycle probe out of production source

Date: 2026-12-04. The read-only D-09 GitHub install lifecycle fixture was moved from src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs to runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs. The production source root now contains only the 51 manifest-declared application modules. tools/build/source-manifest.json keeps the runtimeProbeFiles policy field but its list is empty. The installation package copies the fixture into Runtime_Probes/Installer_Fixtures/ and avoids duplicating the installer-fixtures directory in the general runtime-probe copy. The dedicated package assertion still checks the final fixture path. Runtime probe source remains outside the production bundle and must not be uploaded to a normal Apps Script project.


A1.10 exact-head verification:
- Source relocation and manifest update commit: `e4d17eab8f2021d5c661438cb701d43349c30a44`. Release Pipeline run 47235797042, Apps Script Quality Gates run 47235796959 and GitHub Branch Selector run 47235796995 passed. The first package attempt failed in the new top-level probe-copy command because the shell `find -exec` terminator was escaped incorrectly.
- Package command correction commit: `5e36dc7ef04ddaea41b6fe1bfc14d4dd047b3ed2`. Apps Script Quality Gates run 47235860326 and Installation Bundle run 47235860404 passed. The package log confirms the dedicated D-09 copy and artifact finalization.
- Final source tree at the relocation commit: 51 production .gs files, 18 QA test modules, 13 runtime probes; source-manifest runtimeProbeFiles is empty. The D-09 fixture is outside production source and copied once to Runtime_Probes/Installer_Fixtures/.

This is source/CI acceptance only. D-09 live installer lifecycle acceptance and all A1.8 disposable Apps Script runtime acceptance steps remain open.


## A1.11 — Break the GitHub Updater Branch Selector / Deployment Manager cycle

Date: 2026-12-04. Source change commit: `b5a444d013e8bfe6a96f24e65cdde9be7974d886`; public-facade follow-up: `88cabd12d37882d0a6c9c3d02db030425b91b232`.

### Extraction

Created `src/apps_script/github_updater/43_DI3_GitHubApiClient.gs` and moved the shared GitHub API/configuration, HTTP transport, release-manifest validation, version comparison, SHA-256, Apps Script filename normalization, and safe branch/source-path functions out of Branch Selector and Deployment Manager. The new module also owns the shared constants for release format, GitHub API version and updater version.

Branch Selector now depends on the API Client and no longer calls Deployment Manager. Deployment Manager depends on the API Client and Branch Selector. The API Client has no dependency on either module. Cross-module calls were changed to public facades; no underscore-suffixed private helper calls remain across these three modules. Added the API Client to the production manifest and bootstrap inventory; the production module count is now **52**, and bootstrapModules contains **13** files (11 updater modules + two base dependencies). Added a runner assertion for the shared API Client facade and updated updater/build/bootstrap documentation.

### Static boundary verification

A fresh source read of the three modules and a cross-file function-reference scan after commit 88cabd12 showed:
- Branch Selector → API Client: public facades only;
- Branch Selector → Deployment Manager: none;
- Deployment Manager → API Client: public facades only;
- Deployment Manager → Branch Selector: public facades only;
- API Client → Branch Selector / Deployment Manager: none;
- duplicate function declarations across the three modules: none.

This breaks the previously reported two-file Branch Selector ↔ Deployment Manager cycle at the inspected source boundary. The large 21-file domain SCC reported by the prior AST artifact remains a separate, unresolved architecture task. A new full AST/CI run has not yet been obtained for this extraction; do not mark the cycle break CI-accepted until quality gates run on the exact current source HEAD.

The A1.8 candidate runbook still identifies the previous 51-module artifact. Refresh its candidate hash/size only after a new successful quality-gates artifact is available. No Apps Script runtime acceptance, bootstrap, project update, workbook mutation, release or deployment was performed.
