# A0.7 — Provisional layer boundaries and cycle-breaking plan

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Evidence baseline: A0.0–A0.6 AST/source audit and the proposed [module map](../architecture/APPS_SCRIPT_MODULE_MAP.md)  
Status: provisional function-level responsibility assessment; no module extraction or production-source change has started.

## 1. Purpose

The current file graph is too interconnected to assign a valid topological order to the whole application. This document maps observed responsibilities to the target layers and identifies the first cycle-breaking seams.

The classification is deliberately provisional. A current file can contain pure domain rules, persistence, orchestration, UI, and Apps Script service calls at once. The eventual layer assignment belongs to extracted functions/modules, not to the existing file name.

## 2. Target layer rules

| Target layer | Owns | Must not directly own |
|---|---|---|
| Core | Pure configuration contracts, money, identity, date/time value rules | Spreadsheet, Drive, PropertiesService, UI, GitHub, triggers |
| Domain | Product/pack, supply, stock, FIFO, order/return and finance invariants | Sheets/Drive persistence, UI, Apps Script services |
| Application | Use cases, operation lifecycle, setup/migration coordination, recovery, commands/events | Direct range manipulation or UI rendering |
| Infrastructure | Repositories, schema contracts/storage, settings, locks, backup persistence, Google Sheets adapters | Domain policy or presentation |
| Presentation | Menus, workspaces, forms, dialogs, dashboards and view rendering | Direct business mutations bypassing application use cases |
| Platform | Apps Script, GitHub, deployment and external API adapters | Domain policy |
| Entrypoints | Stable public functions, trigger/menu adapters | Business logic and persistence implementation |

These are target rules from the existing module-map proposal, not a claim that the current code already follows them.

## 3. Provisional function/module responsibility map

### 3.1 Good candidates for pure Core/Domain extraction

| Current file | Candidate responsibility | Evidence / caution |
|---|---|---|
| `01_DI3_ProductIdentity.gs` | Pure identity normalization and product-label rules | Appears self-contained in the inspected source; validate all call sites before moving |
| `30_DI3_MoneyCore.gs` | Integer money conversion, rounding, ratio allocation and lot-cost primitives | Only the early pure functions belong in Core; the same file also contains schema migration and spreadsheet orchestration |
| `11_DI3_SupplyDomain.gs` | Pure supply financial allocation, status/date rules | File also performs sheet reads/writes and uses stock/catalog services; split by function |
| `15_DI3_OrderDomain.gs` | Pure order financial planning, commission split and canonical request construction | File also contains schema migration and repository access |
| `24_DI3_IncrementalFifo.gs` | Deterministic event ordering, replay plan and allocation calculations | File also owns ledger reads/writes, locks, snapshots, archive, recovery and orchestration |

### 3.2 Infrastructure candidates

| Current file | Candidate responsibility | Main decomposition required |
|---|---|---|
| `00_DI3_SchemaRegistry.gs` | Schema contracts, table repository, metadata, locking and spreadsheet access | Split schema constants, Sheets adapter, metadata, lock adapter, date/time rules and migration orchestration |
| `02_DI3_ProductsRepository.gs` | Product persistence/index access | Keep storage behind repository contract |
| `29_DI3_SettingsRepository.gs` | Settings persistence | Separate pure settings policy from storage |
| `32_DI3_BackupRestore.gs` | Backup storage/verification adapter | Separate Drive adapter, backup manifest/hash engine, restore use case and dialogs |
| `33_DI3_SchemaVersioning.gs` | Schema version contracts and migration state | Keep migration runner in application/setup coordination |
| `00_DI3_GitHubStartup.gs` | Apps Script project/platform bootstrap | Keep thin and isolated from business modules |

### 3.3 Application candidates

| Current file | Candidate responsibility | Main decomposition required |
|---|---|---|
| `12_DI3_SupplyReceiving.gs` | Supply receipt use case and lifecycle | Replace direct schema/sheet helpers with repository ports; move form UI out |
| `16_DI3_OrderWorkflow.gs` | Order dispatch, completion, return and status use cases | Preserve operation/FIFO boundaries; isolate persistence |
| `26_DI3_EventDispatcher.gs` | Event dispatch orchestration | Keep event contracts independent of presentation |
| `27_DI3_OperationExecutor.gs` | Generic durable operation lifecycle | Separate journal/payload repositories, handler registry, retry/recovery and domain-specific calculations |
| `28_DI3_InstallationPreflight.gs` | Setup/installation use cases and checks | Separate platform probes and schema/migration coordinator |
| `23_DI3_PeriodGuard.gs` | Period-lock use cases/policy | Separate persistence from pure period rules |
| `34_DI3_HistoricalSupply.gs` | Historical supply import use cases | Separate staging/import adapter, supply rules and presentation |
| `36_DI3_SupplyFullEdit.gs` | Full supply edit command/use case | Split audit/snapshot, planning, preview, operation payload, persistence and UI |

### 3.4 Presentation candidates

| Current file | Candidate responsibility | Main decomposition required |
|---|---|---|
| `08_DI3_WarehouseManager.gs` | Warehouse workspace and user commands | Keep stock mutations behind application commands |
| `10_DI3_ProductCatalog.gs` | Catalog forms/registers/validation presentation | Split UI from catalog use cases and product repository |
| `17_DI3_OrderWorkspace.gs` | Order form, register and preview UI | Remove direct storage/business calls; use application commands/read models |
| `19_DI3_WarehouseViews.gs` | Warehouse dashboard/views | Use stock/FIFO read models |
| `20_DI3_FifoHistoryWorkspace.gs` | FIFO history UI | Consume a FIFO history read model |
| `22_DI3_MenuAndFilterUtils.gs` | Menus and presentation helpers | Separate menu/entrypoint wiring from reusable pure utilities |
| `31_DI3_FinanceDashboard.gs` | Finance dashboard | Keep financial calculations in domain/read model, not rendering |
| Inline HTML in `32_DI3_BackupRestore.gs` | Backup/restore dialog | Keep two server RPC names stable while moving HTML and RPC adapter to presentation/entrypoints |

### 3.5 Platform/deployment candidates

| Current file | Candidate responsibility | Main decomposition required |
|---|---|---|
| `21_DI3_ReleaseDiagnostics.gs` | Release/platform diagnostics | Keep external API calls in platform adapters |
| `43_DI3_GitHubDeploymentManager.gs` | GitHub transport, branch/release discovery and manifest handling | Split transport from application deployment workflow |
| `44_DI3_GitHubInstallPreview.gs` | Install preview use case and preview UI | Depend on shared fingerprint utility, not installer implementation |
| `45_DI3_GitHubConfirmedInstaller.gs` | Confirmed install orchestration | Depend on preview contract/use case and platform adapter |
| `46_DI3_GitHubCodeRollback.gs` | Code rollback orchestration/platform adapter | Preserve distinction between code rollback and data recovery |
| `47_DI3_GitHubInstallLifecycleProbe.gs` | Runtime probe | Move out of production source |

## 4. Confirmed layer-boundary problems

### 4.1 Core configuration depends on spreadsheet infrastructure

The direct cycle is:
- `00_DI3_AppConfig.gs` calls `di3GetSpreadsheet_()` for timezone preflight/reporting;
- `00_DI3_SchemaRegistry.gs` calls `di3GetConfiguredTimeZone_()` for effective date/time helpers.

The target split should be:
- pure timezone/configuration policy in Core;
- spreadsheet-context access in a platform/Google Sheets adapter;
- timezone preflight and toast/report UI in a platform/presentation adapter;
- SchemaRegistry may depend on the pure configuration contract, but Core must not depend on SchemaRegistry or SpreadsheetApp.

### 4.2 SchemaRegistry owns cross-domain migration orchestration

`di3EnsureCoreFoundationSchemas_()` in SchemaRegistry invokes migration functions defined in other modules, including order-settlement and stock-lot/allocation money migrations.

This is an infrastructure-to-domain/application implementation dependency. Move the orchestration to an application setup/migration coordinator. The schema/repository layer should expose primitives and contracts; it should not know every domain migration function.

### 4.3 MoneyCore is not currently a pure Core module

`30_DI3_MoneyCore.gs` contains pure integer-money primitives, but also:
- reads/writes `_AppMeta`;
- reads `StockLedger`, `StockLots`, and `StockAllocations`;
- accesses `SpreadsheetApp`;
- performs schema upgrades;
- acquires locks;
- creates backups;
- invokes FIFO rebuild.

Only the pure conversion/rounding/allocation/cost functions should move to `core/money`. Readiness checks, migrations, backup and FIFO orchestration belong in application/infrastructure modules.

### 4.4 Domain and presentation files call infrastructure directly

Examples confirmed in the inspected source:
- SupplyDomain reads form sheets and uses SchemaRegistry helpers.
- OrderDomain contains a schema migration and reads order tables.
- OrderWorkspace calls spreadsheet and document-property helpers directly.
- ProductCatalog and WarehouseManager combine UI setup with direct spreadsheet and stock calls.
- IncrementalFifo combines deterministic replay with sheet persistence and lock/recovery behavior.

These are not reasons to label the whole file as one forbidden layer. They are evidence that function-level decomposition is mandatory before enforcing the target dependency rules.

### 4.5 GitHub Preview/Installer cycle

Preview calls `di3AppsScriptFilesFingerprint_()` declared in ConfirmedInstaller, while ConfirmedInstaller calls the preview use case. Move the pure fingerprint helper to a shared deployment integrity utility. Preserve the existing preview → confirmation → backup → install → read-back/rollback lifecycle.

## 5. Recommended first extraction sequence

1. **Foundation seam:** split pure config/timezone policy from Apps Script timezone/spreadsheet preflight; move `di3GetSpreadsheet_()` to the spreadsheet platform adapter.
2. **Schema/migration seam:** move cross-domain migration invocation out of SchemaRegistry into a migration coordinator.
3. **Money seam:** extract pure MoneyCore primitives; move migration/readiness/backup/FIFO operations into their correct application/infrastructure modules.
4. **Deployment seam:** move `di3AppsScriptFilesFingerprint_()` to a shared deployment utility and break the Preview/Installer cycle.
5. **Storage ports:** define repository/lock ports before extracting supply, stock/FIFO, and order workflows.
6. **Presentation ports:** move direct sheet operations out of workspaces/forms/dashboards only after application commands and read models exist.

Do not attempt to dissolve the entire 27-file SCC in one change. Re-run the graph after each small extraction and require the expected SCC reduction.

## 6. A0.8 / A1 readiness

A1 can begin with a builder skeleton and source discovery. The top-level initializer order constraints are documented in [A0.8](A0_8_TOP_LEVEL_INITIALIZER_ORDER_AUDIT.md). Deterministic topological ordering of the full function graph and strict layer enforcement must remain non-blocking until the first runtime dependency cycles are broken. During transition:
- use an explicit legacy-compatible module order as a temporary compatibility manifest;
- fail on duplicate globals, missing source files, test/probe inclusion, and nondeterministic output;
- report SCCs and candidate layer violations as warnings;
- enable hard cycle/layer gates only after the relevant SCCs have been reduced and the function/module boundaries are real.

This avoids falsely claiming that the current flat file set is already a clean module graph.

## 7. Safety boundary

This is a provisional architecture assessment based on source and static dependency evidence. It does not authorize:
- changing production behavior;
- running migrations or FIFO rebuilds;
- changing spreadsheet data;
- deploying code;
- merging or deleting branches.

No production source files were changed in this layer assessment.
