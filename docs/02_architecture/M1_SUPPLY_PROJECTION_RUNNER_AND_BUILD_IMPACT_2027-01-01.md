# M1 — Projection Contract source/build/runner impact inventory

**Date:** 2027-01-01  
**Repository:** `brusvv/dots_inventory-`  
**Base HEAD:** `2d018f196f9c2b1814e37fd3893e31396c9ca869`  
**Scope:** Read-only preflight for the proposed pure Supply Document Projection Contract extraction.

## 1. Executive result

The new module affects more than the production source manifest. The exact source/runner inspection identified:

- one production source manifest with an explicit 77-module count and ordered module list;
- two focused Node runners with explicit Supply source lists that must be updated;
- three broad Node runners using the recursive source loader, which will pick up the new source automatically but still need regression execution;
- a package workflow that derives production module count from the source manifest (no separate hard-coded production count);
- a separate QA Apps Script test count of 20, which is unrelated to production module count and must not be incremented for a production module.

The first extraction slice must update the manifest and the two explicit runners. The broad recursive runners do not require hard-coded file-list edits, but their behavior depends on the recursive loader's deterministic basename ordering.

## 2. Production bundle inventory

File: `tools/build/source-manifest.json`

Current state:
- `expectedModuleCount = 77`
- `modules.length = 77`
- `orderStrategy = legacy-explicit`
- the manifest is the authoritative production bundle source list;
- the builder rejects any production `.gs` file omitted from the manifest and rejects a count mismatch.

Required change for one new production module:
1. Add the new module exactly once to `modules`.
2. Increment `expectedModuleCount` from 77 to 78.
3. Place it before both SupplyDomain and SupplyFullEdit entries for clear dependency ownership.
4. Keep role `application`.
5. Do not add a new `initializerDependencies` record unless the module introduces a real top-level initializer dependency. The proposed module should contain function declarations only and no top-level executable initialization.

The builder in `tools/build/build_apps_script.js` validates the module list against all application `.gs` files, validates declared initializer dependencies against AST evidence, and emits deterministic bundle/source-map metadata.

## 3. Explicit runner lists that must change

### 3.1 `tools/run_supply_workspace_ux_tests.js`

This runner declares an explicit `files` array. It loads:
- `11_DI3_SupplyDomain.gs`
- `14_DI3_SupplyFormLifecycle.gs`
- `36_DI3_SupplyFullEdit.gs`
- related receiving, repository and presentation modules.

Add the new projection contract module before the first Supply consumer in this array. The suite entry point is `di3RunSupplyWorkspaceUxUnitTests()`.

### 3.2 `tools/run_system_safety_ux_tests.js`

This runner also declares an explicit `files` array and loads:
- `11_DI3_SupplyDomain.gs`
- `14_DI3_SupplyFormLifecycle.gs`
- `12_DI3_SupplyReceiving.gs`
- `36_DI3_SupplyFullEdit.gs`.

Add the new projection contract module before the Supply consumers. The suite entry point is `di3RunSystemSafetyUxUnitTests()`.

These are the two confirmed focused runners requiring source-list edits. Do not rely on the quality-gates workflow alone to discover omissions; both arrays must explicitly contain the module.

## 4. Recursive runners that load the new module automatically

The following runners call `listAppsScriptFiles(root, ["src/apps_script", ...])` and therefore discover the new source file without a literal path edit:

| Runner | Loader scope | Test entry point / purpose |
|---|---|---|
| `tools/run_core_domain_tests.js` | `src/apps_script` + tests | Core, catalog/supply, receiving and full-edit suites |
| `tools/run_historical_supply_tests.js` | `src/apps_script` + tests | Historical Supply |
| `tools/run_supply_correction_tests.js` | `src/apps_script` + tests | Supply Correction |
| `tools/run_finance_dashboard_tests.js` | `src/apps_script`, then dashboard tests | Finance Dashboard |

The shared loader `tools/test_support/gs_file_loader.js` sorts by basename and then repository-relative path, and rejects duplicate basenames. A new module filename should therefore be unique. A basename with a numeric prefix (for example `09_DI3_SupplyDocumentProjectionContract.gs`) would load before the current `11_DI3_SupplyDomain.gs` in recursive runners; the explicit manifest and focused runner arrays should use the same ordering. Final naming must be confirmed against the complete source tree before implementation.

## 5. Workflows and package assembly

### Apps Script quality gates

`.github/workflows/quality-gates.yml`:
- runs syntax validation;
- runs AST analysis and the production bundle builder;
- runs core domain, supply workspace UX, historical supply, Supply Correction and other regression runners;
- uploads the AST report and candidate bundle.

The new source path is covered by the existing `src/apps_script/**` path filter.

### Release pipeline tests

`.github/workflows/release-pipeline-tests.yml`:
- runs the core domain suite;
- runs Supply Workspace UX and other release regression suites;
- validates all Apps Script modules and release contracts.

The new source path is included by the existing `src/apps_script/**` path filter.

### Installation package

`.github/workflows/package-installation.yml`:
- builds the production bundle using `tools/build/source-manifest.json`;
- derives and verifies the production module count from the source manifest and generated bundle manifest;
- packages the bundle as one production `.gs` file.

No hard-coded production module count was found outside the source manifest/builder contract. The workflow's separate QA test count is `20`; do not change it for a production source module. The package README text also describes 20 QA modules, which remains unchanged.

## 6. Proposed module and load-list placement

Proposed location from the approved design document:
`src/apps_script/domain/supplies/DI3_SupplyDocumentProjectionContract.gs`

Before implementation, check basename uniqueness. Because the recursive loader sorts by basename, consider a unique numeric-prefix basename that sorts before SupplyDomain, while retaining the directory boundary. The final choice must be reflected consistently in:
- `tools/build/source-manifest.json`;
- `tools/run_supply_workspace_ux_tests.js`;
- `tools/run_system_safety_ux_tests.js`;
- tests and documentation;
- any source inventory or architecture registry that stores literal source paths.

The module should contain only pure function declarations:
- `di3NormalizeSupplyProjectionValue(value)`;
- `di3AssertSupplyDocumentProjection(...)`.

It should not introduce top-level `var`/object initialization, service access, Sheet reads/writes, lock handling, operation execution, UI behavior or registration side effects.

## 7. Required verification after the source slice

1. Confirm production source count is exactly 78 and manifest count is 78.
2. Run `node tools/build/build_apps_script.js` and verify deterministic bundle/source-map metadata.
3. Run `node tools/run_core_domain_tests.js`.
4. Run `node tools/run_supply_workspace_ux_tests.js`.
5. Run `node tools/run_system_safety_ux_tests.js`.
6. Run `node tools/run_historical_supply_tests.js` and `node tools/run_supply_correction_tests.js` as broad-source regression coverage.
7. Run all quality gates and release pipeline checks on the exact candidate commit.
8. Regenerate AST and confirm the Domain → FullEdit direct edge is removed.
9. Confirm no duplicate globals, parse errors or undeclared initializer dependencies.
10. Keep GAS Runtime Acceptance and disposable-sheet User Acceptance separate; neither is implied by Node/CI success.

## 8. Scope and status

This is a read-only preflight inventory. No production source, tests, manifest, build output, Apps Script deployment or spreadsheet data was changed.

**M1 status: PARTIAL.** The source/build/runner impact is now identified, but the extraction itself and its behavioral verification remain NOT STARTED. The inventory does not grant authorization to change production source.
