# A0.9 — Source-role classification and installation-package inclusion

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected tree: current `dev` source tree, 48 `.gs` files under `src/apps_script`  
Status: source roles and package inclusion statically verified; relocation and packaging changes are not yet implemented.

## 1. Verified source-role split

Earlier A0 runs were executed before the D-09 role was classified separately. A0.9 reattributes that one file from the non-test/application bucket to the runtime-probe bucket; it does not change source contents, total file counts, or the observed dependency/SCC results.

The 48 files under `src/apps_script` are not all production application modules:

| Role | Count | Identification |
|---|---:|---|
| Application candidates | 35 | Remaining `.gs` modules after excluding tests and the D-09 probe |
| Apps Script test modules | 12 | File names ending in `Tests.gs` |
| Runtime acceptance probe | 1 | `47_DI3_GitHubInstallLifecycleProbe.gs` |
| **Total** | **48** | |

### 1.1 Test modules

The 12 test modules currently live beside production source:

- `05_DI3_CoreTests.gs`
- `09_DI3_StockCoreTests.gs`
- `13_DI3_CatalogAndSupplyTests.gs`
- `14_DI3_SupplyReceivingTests.gs`
- `18_DI3_OrderTests.gs`
- `35_DI3_HistoricalSupplyTests.gs`
- `37_DI3_SupplyFullEditTests.gs`
- `38_DI3_WarehouseDashboardTests.gs`
- `39_DI3_SupplyWorkspaceUxTests.gs`
- `40_DI3_CatalogOrderUxTests.gs`
- `41_DI3_SystemSafetyUxTests.gs`
- `42_DI3_FinanceSchemaTests.gs`

They are intentionally loaded by Node VM test runners and make global test stubs/overrides. The AST audit attributes 341 global binding writes to test files. Those writes are not application runtime state.

### 1.2 D-09 lifecycle probe

`47_DI3_GitHubInstallLifecycleProbe.gs` is documented in its own header as a read-only D-09 runtime acceptance fixture. It exposes:
- global revision `DI3_GITHUB_INSTALL_LIFECYCLE_PROBE_REVISION`;
- entrypoint `di3RunGitHubInstallLifecycleProbe()`;
- `ScriptApp.getScriptId()` and execution timestamp in its returned diagnostic object.

The probe does not write spreadsheet data, Script Properties, Drive, triggers, deployments, or other project files. It is not a normal business module and should not be treated as part of the production domain/application layer.

The AST analyzer now classifies this file separately as `probe`, not `application`. The updated source split is 35 application candidates / 12 tests / 1 probe. The probe has one mutable `var` binding and one Apps Script service call; it has no direct application/test dependency edge.

## 2. Current installation-package behavior

`.github/workflows/package-installation.yml` currently assembles the source package using:

`cp src/apps_script/*.gs "$ROOT/Apps_Script/"`

That glob includes all 48 root-level files:
- 35 application candidates;
- all 12 Apps Script test modules;
- the D-09 lifecycle probe.

The workflow separately copies:
- `runtime/probes/` into `Runtime_Probes/`;
- `tools/` into `QA_Tools/`;
- documentation into `Project_Docs/`.

Therefore the current ZIP keeps Node QA tools and the `runtime/probes` directory separate, but it does **not** separate the 12 Apps Script test modules or the D-09 probe from the `Apps_Script` source folder.

This package is explicitly a source installation package, not a ready-to-deploy clasp project or the final deterministic production bundle. Nevertheless, its installation instructions tell the user to create/replace `.gs` files from `Apps_Script/`. The current package therefore exposes test/probe code in the folder presented as application source.

## 3. Test-runner compatibility

The source-role split must not break the existing test harness:

- `run_core_domain_tests.js` and `run_historical_supply_tests.js` enumerate the flat `src/apps_script` directory and currently load all 48 files, including test modules and the D-09 probe.
- Other runners use explicit module lists; several lists include their corresponding `*Tests.gs` module.
- `run_system_safety_ux_tests.js` separately loads `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs` into its VM.
- The AST audit found no direct application-to-test or application-to-probe function-call edge. Tests call application modules; probes are loaded by test/runtime workflows.

The two full-tree runners must move to an explicit test loader or generated manifest when source is split. Their current non-recursive root scan will also fail after nested folders are introduced.

## 4. Target source/package layout

Proposed migration target:

```text
src/apps_script/             # 35 application source modules, later nested by layer/domain
tests/apps_script/           # 12 Apps Script test modules
runtime/probes/active/       # C06 and other runtime probes
runtime/probes/fixtures/     # D-09 installer lifecycle fixture, if it must remain a file payload
dist/apps-script/            # generated production-only deployment bundle
dist/qa/                     # generated test harness/manifest, not production payload
```

The D-09 fixture may need to be included in a dedicated installer lifecycle test payload to verify complete-file-set installation. That is different from including it in every normal production bundle. Preserve the D-09 acceptance scenario when relocating it.

## 5. Required A1 packaging changes

1. Replace the root-only `cp src/apps_script/*.gs` step with a builder output/manifest that includes only the 35 production application modules.
2. Place the 12 Apps Script test modules in a separate test source tree and keep them out of `dist/apps-script`.
3. Relocate the D-09 fixture into a dedicated runtime/installer-test fixture path; include it only in the relevant lifecycle test payload.
4. Update the two full-tree Node runners to load the explicit production and test manifests, not every `.gs` file from one directory.
5. Update static test runners and package documentation to use the generated manifests.
6. Keep `tools/check_syntax.sh` recursive so it can validate nested production, test, probe and staging sources without mixing their deployment roles.
7. Add a CI assertion that the production bundle contains no `*Tests.gs`, no runtime probe, and no staging import module.

Do not delete or silently omit test/probe source during migration. Relocate it and preserve the tests that depend on it.

## 6. CI evidence

The updated AST quality gate separates the source roles as 35/12/1 and reports:
- 35 application candidates;
- 12 test modules;
- 1 runtime probe;
- 0 direct application-to-test edges;
- 0 direct application-to-probe edges.

The complete quality-gate run passed: [GitHub Actions run 46517229825](https://github.com/brusvv/dots_inventory-/actions/runs/46517229825). The `apps-script-ast-audit` artifact contains the source-role classification and dependency graph.

## 7. Safety boundary

This is a repository/source-package audit only. No `.gs` module was moved or deleted, no installation ZIP was altered manually, no live Apps Script project was changed, and no spreadsheet/runtime probe was executed.


## A1 implementation follow-up

The source-role split is now reflected in the candidate builder and installation package on `feature/apps-script-modular-architecture`: only the 35 application candidates enter `Apps_Script/`; 12 Apps Script tests are placed under `QA_Tools/Apps_Script_Tests/`; the D-09 fixture is placed under `Runtime_Probes/Installer_Fixtures/`. See [A1_BUILDER_IMPLEMENTATION.md](../a1-builder/A1_BUILDER_IMPLEMENTATION.md). Runtime acceptance of the single-file candidate remains open.


### Feature-branch extension

The A1 feature branch adds `00_DI3_TimeZoneDiagnostics.gs` as a separated application/platform adapter. The branch now has 36 application candidates, while the original `dev` baseline remains 35 application candidates / 12 tests / 1 D-09 probe. The 12 test modules and D-09 probe remain excluded from the production candidate bundle.
