# Dev test coverage carried into the modular architecture branch

**Date:** 2026-12-05  
**Repository:** `brusvv/dots_inventory-`  
**Working branch:** `feature/apps-script-modular-architecture`  
**Purpose:** Record the test-coverage lineage and the intended test handling for the eventual integration into `dev`.

> This is a source/CI inventory and integration decision. It is not runtime acceptance and does not authorize a merge to `dev` or `main`.

## Decision

Continue development on `feature/apps-script-modular-architecture` as the single integration candidate. Do not rebuild or reimplement the test suite from scratch in `dev`, and do not use the legacy flat-tree packaging in PR #21 as the integration base.

The modular branch already carries the established dev regression families and the additional Supply Correction regression coverage. The test sources are kept separately from production application modules:

- `src/apps_script/`: production application source; the checked-in manifest declares **67 production modules**.
- `tests/apps_script/`: Apps Script-compatible QA test source; the verified current inventory contains **19 test modules**.
- `runtime/probes/`: runtime acceptance/diagnostic probes; never part of the production bundle.
- `tools/`: Node VM runners, static checks, manifest validation and packaging.

The QA modules are not listed in `tools/build/source-manifest.json` or `bootstrapModules`. The production candidate is built from the manifest, not by copying every `.gs` file in the repository. The installation package places QA modules under `QA_Tools/Apps_Script_Tests/`; only the production bundle is placed under `Apps_Script/`.

## Test lineage

The modular branch retains the 12 established test-module families present in the dev baseline:

| Test module | Coverage |
|---|---|
| `05_DI3_CoreTests.gs` | Core foundation |
| `09_DI3_StockCoreTests.gs` | Stock Core / FIFO |
| `13_DI3_CatalogAndSupplyTests.gs` | Catalog and supply domain |
| `14_DI3_SupplyReceivingTests.gs` | Supply receiving |
| `18_DI3_OrderTests.gs` | Order domain and returns |
| `35_DI3_HistoricalSupplyTests.gs` | Historical supply |
| `37_DI3_SupplyFullEditTests.gs` | Full supply edit |
| `38_DI3_WarehouseDashboardTests.gs` | Warehouse dashboard |
| `39_DI3_SupplyWorkspaceUxTests.gs` | Supply Workspace UX |
| `40_DI3_CatalogOrderUxTests.gs` | Catalog / Order UX |
| `41_DI3_SystemSafetyUxTests.gs` | System safety and operation guards |
| `42_DI3_FinanceSchemaTests.gs` | Finance schema mapping |

The modular branch adds six Supply Correction test modules to the 12 dev baseline modules (18 total), and adds one managed Trigger Lifecycle test module, bringing the current QA inventory to **19**:

| Test module | Coverage |
|---|---|
| `49_DI3_SupplyCorrectionTests.gs` | Supply Correction source audit |
| `51_DI3_SupplyCorrectionRelationTests.gs` | Supply Correction relation journal |
| `53_DI3_SupplyCorrectionFifoPreviewTests.gs` | Candidate FIFO preview |
| `55_DI3_SupplyCorrectionFifoIntegrationTests.gs` | Effective FIFO integration |
| `57_DI3_SupplyCorrectionExecutionCoreTests.gs` | Correction execution core |
| `60_DI3_SupplyCorrectionPackVariantTests.gs` | PackVariants projection |

### Additional modular-branch test module

| Test module | Coverage |
|---|---|
| `42_DI3_TriggerLifecycleTests.gs` | Managed Apps Script edit-trigger lifecycle |

The table records suite lineage and module ownership; it does not claim byte-for-byte identity with the old dev files. Source changes made during modularization must continue to be validated by the current branch's runners.

The old grid-safety test was not retained as an ordinary QA module because it created and compacted a real Sheets tab. Its runtime behavior is represented by the separately classified `runtime/probes/active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs`. Runtime probes require their own disposable-workbook safety review and are not interchangeable with Node regression tests.

## Runner and CI contract

The current modular branch's `.github/workflows/quality-gates.yml`:

- syntax-checks production modules, QA modules, runtime probes and staging sources;
- builds the production-only bundle from `tools/build/source-manifest.json`;
- runs AST dependency analysis and builder regression tests;
- runs the Core/Catalog/Supply/Full Edit, Historical Supply batch, FIFO, Order, Trigger Lifecycle, Supply Workspace, Historical Supply, Supply Correction, Catalog/Order UX, System Safety, Warehouse Dashboard and Finance Schema suites;
- uploads the candidate bundle and AST report as CI artifacts.

The QA test modules are loaded as a separate input by the full-tree runners or referenced explicitly by the focused runners. The installation ZIP must keep them in `QA_Tools/Apps_Script_Tests/`, never in the production `Apps_Script/` folder.

The source/test checkpoint recorded in the active Roadmap and RC9 checklist is `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`. On that exact checkpoint:

- Apps Script Quality Gates: [run 47260235709](https://github.com/brusvv/dots_inventory-/actions/runs/47260235709) — PASS.
- Package Build: [run 47260235720](https://github.com/brusvv/dots_inventory-/actions/runs/47260235720) — PASS.
- Release Pipeline: [run 47260235729](https://github.com/brusvv/dots_inventory-/actions/runs/47260235729) — PASS.
- AST report: 101 `.gs` files checked; zero parse errors, unresolved callback references, top-level initializer SCCs or production dependency SCCs.

These are exact-commit source/CI results, not Apps Script runtime acceptance. Rerun the relevant workflows after any source, test, runner, manifest or workflow change.

## Documentation count reconciliation

The branch documentation previously had a count inconsistency. A fresh tree and manifest-external QA inventory confirms **19** modules: 12 dev baseline modules + six Supply Correction modules + the modular-branch `42_DI3_TriggerLifecycleTests.gs`. The current source index, QA folder README, test lifecycle documentation and RC9 checklist must all use 19. The older 18-module count is retained only as the historical 12+6 lineage before Trigger Lifecycle was added.

## Integration plan for dev

When the modular branch is ready for integration:

1. Keep the modular branch's production/QA/runtime separation.
2. Preserve the dev baseline test families and the six Supply Correction suites; do not copy the old flat `src/apps_script/*.gs` tree over the modular structure.
3. Reconcile test runner changes and CI definitions with the merged modular tree. In particular, preserve `tests/apps_script/**` path coverage and the manifest-driven production build.
4. Reconcile Markdown and branch-provenance files separately, retaining both branches' useful documentation and the stricter modular provenance rules.
5. Review the final feature-to-dev diff and inspect the generated installation ZIP. Assert that QA files appear only in `QA_Tools/Apps_Script_Tests/`, runtime probes appear only in their designated package location, and `Apps_Script/` contains only the production bundle.
6. Run all required CI on the exact integration candidate before opening a Draft PR to `dev`.

Do not merge `dev` or `main`, publish a release, deploy, or run live workbook mutations as part of this documentation/inventory task.

## Acceptance boundary

Passing Node tests, syntax checks, AST analysis, bundle construction and ZIP assertions proves only the corresponding source/CI contracts. It does not prove live Google Apps Script behavior, spreadsheet rendering, Drive backup/restore, installed triggers, ScriptLock concurrency or business workflows.

Disposable Apps Script runtime acceptance remains a separate open gate. Keep all runtime probes and mutating acceptance cases on an approved disposable project/workbook. The owner's N-02 fault-injection deferral remains in force unless explicitly resumed.
