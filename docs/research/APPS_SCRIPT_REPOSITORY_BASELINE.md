# Apps Script repository baseline

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`

## 1. Scope inspected

The architecture review considered:
- `dev` as the intended implementation base;
- `feature/order-product-lifecycle-compare-preview` as a reference branch containing the newer Order/Product lifecycle and Supply Correction work;
- Apps Script source under `src/apps_script/`;
- build, validation, packaging, release, and test-runner conventions previously inspected in the repository.

This is a repository snapshot, not a claim that runtime behavior has been accepted on a live or disposable spreadsheet.

## 2. Branch snapshots

At the time of this research, GitHub returned these tree identifiers:

| Branch | Tree SHA | Apps Script `.gs` count |
|---|---|---:|
| `dev` | `8d38bc6716f5d18326adad80b4f3f149d9d0bbb6` | 48 |
| `feature/order-product-lifecycle-compare-preview` | `c147022bafd16c298576b286a6538c32204538fd` | 63 |

The tree SHA identifies the inspected Git tree; it is not a commit SHA. Re-read the branch ref and commit SHA immediately before any implementation branch is created.

### 2.1 Important count discrepancy

The compare-preview branch contains 63 `.gs` files, while its `docs/SOURCE_MODULE_INDEX.md` had been observed to declare 61 Apps Script modules. Treat the live Git tree as the source inventory and treat the index as documentation that needs reconciliation or automatic generation.

The `dev` branch contains 48 `.gs` files. It does not contain Supply Correction source modules 48–61 and does not contain `25_DI3_GridSafetyTests.gs`.

### 2.2 Files observed on dev

```text
00_DI3_AppConfig.gs
00_DI3_GitHubStartup.gs
00_DI3_SchemaRegistry.gs
01_DI3_ProductIdentity.gs
02_DI3_ProductsRepository.gs
03_DI3_PackVariants.gs
04_DI3_Setup.gs
05_DI3_CoreTests.gs
07_DI3_StockCore.gs
08_DI3_WarehouseManager.gs
09_DI3_StockCoreTests.gs
10_DI3_ProductCatalog.gs
11_DI3_SupplyDomain.gs
12_DI3_SupplyReceiving.gs
13_DI3_CatalogAndSupplyTests.gs
14_DI3_SupplyReceivingTests.gs
15_DI3_OrderDomain.gs
16_DI3_OrderWorkflow.gs
17_DI3_OrderWorkspace.gs
18_DI3_OrderTests.gs
19_DI3_WarehouseViews.gs
20_DI3_FifoHistoryWorkspace.gs
21_DI3_ReleaseDiagnostics.gs
22_DI3_MenuAndFilterUtils.gs
23_DI3_PeriodGuard.gs
24_DI3_IncrementalFifo.gs
26_DI3_EventDispatcher.gs
27_DI3_OperationExecutor.gs
28_DI3_InstallationPreflight.gs
29_DI3_SettingsRepository.gs
30_DI3_MoneyCore.gs
31_DI3_FinanceDashboard.gs
32_DI3_BackupRestore.gs
33_DI3_SchemaVersioning.gs
34_DI3_HistoricalSupply.gs
35_DI3_HistoricalSupplyTests.gs
36_DI3_SupplyFullEdit.gs
37_DI3_SupplyFullEditTests.gs
38_DI3_WarehouseDashboardTests.gs
39_DI3_SupplyWorkspaceUxTests.gs
40_DI3_CatalogOrderUxTests.gs
41_DI3_SystemSafetyUxTests.gs
42_DI3_FinanceSchemaTests.gs
43_DI3_GitHubDeploymentManager.gs
44_DI3_GitHubInstallPreview.gs
45_DI3_GitHubConfirmedInstaller.gs
46_DI3_GitHubCodeRollback.gs
47_DI3_GitHubInstallLifecycleProbe.gs
```

## 3. Observed build and release constraints

The inspected tooling establishes several important constraints:

- `tools/build_release_manifest.js` currently discovers only top-level files in `src/apps_script`.
- It explicitly rejects nested directories and symlinks. A nested modular source layout therefore requires a builder redesign; simply moving files into folders will break the current build.
- The current release manifest is `dots-inventory-release/v1`. Its file model represents individual root-level `.gs` files as `SERVER_JS` entries and includes source path, pinned raw URL, byte size, and SHA-256.
- The manifest builder reads timezone from `00_DI3_AppConfig.gs` and schema version from `33_DI3_SchemaVersioning.gs`.
- The current package/release workflow copies `src/apps_script/*.gs` and does not include `appsscript.json` or `.clasp.json`.
- `tools/check_syntax.sh` currently validates `src/apps_script` and `runtime/probes`; the new layout must define separate production, test, and probe validation scopes.
- `tools/audit_apps_script_snapshot.js` currently compares a multi-file Apps Script snapshot with the root source files and backup metadata. It must be redesigned around the generated deployment artifact while preserving the safety guarantees.
- The Apps Script API `projects.updateContent` replaces the project content set. The updater must retrieve and preserve the actual target manifest and any unmanaged project files rather than uploading only the new bundle.
- The release documentation describes immutable commit-pinned source retrieval, SHA-256 verification, backup, preview, explicit confirmation, schema/timezone checks, and code rollback. A modularization must not weaken these properties.

## 4. Test layout observed

The production directory currently contains test-named `.gs` files, including core, stock, catalog/supply, receiving, order, historical supply, full edit, UX, safety, and finance tests.

The repository has Node-based test runners under `tools/`, which load source `.gs` files into a Node `vm` context and call global test entrypoints. These runners must be adapted to load modular production sources and external test sources.

There is no top-level `tests/` directory in the inspected tree snapshot. The feature branch also contains runtime probes under `runtime/probes/`; probes are distinct from normal unit/integration tests and must remain isolated from production deployment.

## 5. CI and packaging implications

The inspected workflows include quality gates, package installation, and release packaging. Their path filters and copy commands are coupled to the flat source layout. The modularization must update:
- changed-path filters;
- syntax checks;
- source discovery and deterministic ordering;
- test runner paths and fixtures;
- snapshot audit input;
- release/package staging;
- generated artifact validation.

Do not copy entire workflow files from a feature branch without reconciling them with current `dev`.

## 6. What remains to be verified in A0

This baseline is not yet a full function-level architecture inventory. A0 must still produce:
- every global function, class, constant, and mutable global;
- function-to-function calls and cross-file symbol references;
- spreadsheet, range, PropertiesService, CacheService, LockService, Drive, UrlFetch, Apps Script API, and other external service access;
- callable Apps Script entrypoints, menu handlers, triggers, and dialog callbacks;
- global initialization and file-order assumptions;
- shared mutable state and hidden coupling;
- an exact baseline test inventory and results.

The module map in the adjacent document must be treated as provisional until that scan is complete.

## 7. Safety statement

This research did not execute setup, schema migration, FIFO rebuild, backup restore, or mutation probes against a production workbook. No Apps Script deployment or spreadsheet data was changed.
