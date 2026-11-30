# A0 — Dependency graph and coupling register

Date: 2026-11-30  
Branch: `dev`  
AST source baseline commit: `25abb833297e0302e31b1f469117118b6b794738`

## 1. Purpose and confidence

This document records the first-pass dependency graph from the A0 source review. It separates:
- **Confirmed structural evidence:** source modules, test runners, service access, and known orchestration responsibilities.
- **Strong inference:** likely module dependencies based on named functions and workflow composition.
- **Unverified / partial:** property/member-call targets beyond supported registry/RPC patterns, computed dispatch semantics, dynamic callback construction, actual installed trigger state, and full layer/cycle validation. Supported global writes, operation registry entries, inline HtmlService RPCs, and runner loading are documented in A0.2.

This is not yet a mechanically complete call graph. Do not use it as an automatic move/rename manifest.

## 2. Context graph

```mermaid
flowchart TD
  CFG[AppConfig / MoneyCore / ProductIdentity]
  SCH[SchemaRegistry / SchemaVersioning / Settings]
  REP[ProductsRepository / PackVariants]
  CAT[ProductCatalog]
  SUP[SupplyDomain / SupplyReceiving]
  HIST[HistoricalSupply / SupplyFullEdit]
  STOCK[StockCore]
  FIFO[IncrementalFifo]
  OPS[OperationExecutor]
  EVT[EventDispatcher]
  ORD[OrderDomain / OrderWorkflow]
  OUI[OrderWorkspace]
  WH[WarehouseManager / WarehouseViews / FifoHistory]
  FIN[FinanceDashboard]
  BACK[BackupRestore]
  PREF[InstallationPreflight]
  GH[GitHubDeploymentManager]
  PRE[GitHubInstallPreview]
  INS[GitHubConfirmedInstaller]
  RB[GitHubCodeRollback]
  MENU[MenuAndFilterUtils]
  CFG --> SCH
  SCH --> REP
  REP --> CAT
  REP --> SUP
  CAT --> SUP
  SUP --> STOCK
  SUP --> OPS
  HIST --> SUP
  HIST --> OPS
  STOCK <--> FIFO
  STOCK --> OPS
  FIFO --> OPS
  EVT --> WH
  OPS --> ORD
  STOCK --> ORD
  FIFO --> ORD
  ORD --> OUI
  STOCK --> WH
  FIFO --> WH
  CAT --> WH
  ORD --> FIN
  FIFO --> FIN
  BACK --> PREF
  GH --> PRE
  PRE --> INS
  INS --> RB
  MENU --> CAT
  MENU --> SUP
  MENU --> OUI
  MENU --> WH
  MENU --> FIN
  MENU --> BACK
  MENU --> GH
```

Arrows express responsibility-level collaboration, not necessarily direct function calls. For example, the diagram's `BACK --> PREF` is a conceptual operational relationship and must be validated before it is treated as a code dependency.

## 2.1 AST verification snapshot

CI parsed all 48 Apps Script files using the TypeScript Compiler API:
- 758 top-level symbols; no duplicate global names;
- 2,791 direct identifier-call edges, 1,743 cross-file;
- 83 supported menu/trigger/conventional callback references; 0 unresolved;
- 0 parse errors.

The AST graph confirms the broad coupling around `00_DI3_SchemaRegistry.gs`, especially from IncrementalFifo, OrderWorkspace, SupplyReceiving, ProductCatalog, SupplyDomain, StockCore, WarehouseViews, OrderWorkflow, and SettingsRepository. SupplyFullEdit also has a strong direct dependency on SupplyDomain.

The graph is not yet a full semantic dependency graph. It does not resolve all property/method calls, computed names, dynamic invocation, every dialog/operation-handler registry, or global writes. Provisional layer boundaries and cycle-breaking seams are recorded in [A0.7](./A0_7_LAYER_BOUNDARY_AND_CYCLE_BREAK_PLAN.md). Its aggregate counts include test files; test-only edges must be separated before architecture enforcement. The full JSON graph is available as the `apps-script-ast-audit` artifact in [CI run 46482330856](https://github.com/brusvv/dots_inventory-/actions/runs/46482330856).

## 3. File clusters and expected edges

| Source cluster | Likely collaborators | Why this seam matters |
|---|---|---|
| `00_DI3_AppConfig.gs` | Setup, SchemaRegistry, release diagnostics | Timezone/configuration is cross-cutting; isolate pure policy from Apps Script environment reads |
| `00_DI3_SchemaRegistry.gs` | Nearly all repositories and domain workflows | Generic sheet/table access, schema definitions, metadata, lock and date helpers create a broad dependency surface |
| `01_DI3_ProductIdentity.gs` | ProductsRepository, PackVariants, ProductCatalog, SupplyDomain | Identity normalization should be pure and stable |
| `02_DI3_ProductsRepository.gs` | ProductCatalog, StockCore, SupplyDomain, OrderWorkspace | Persistence/index access should be hidden behind repository contracts |
| `03_DI3_PackVariants.gs` | Catalog, SupplyReceiving, historical supply, full edit | Pack identity and validation are domain policy; storage is a separate concern |
| `07_DI3_StockCore.gs` | IncrementalFifo, WarehouseManager, OrderWorkflow, FinanceDashboard | Current file mixes stock commands, valuation, FIFO read paths, and recovery |
| `11_DI3_SupplyDomain.gs` | SupplyReceiving, HistoricalSupply, SupplyFullEdit, Catalog | Current file combines rules, form state, sheet projections, and UI |
| `12_DI3_SupplyReceiving.gs` | OperationExecutor, StockCore, IncrementalFifo, PackVariants | Receipt operation and stock/FIFO mutation require durable orchestration boundaries |
| `15_DI3_OrderDomain.gs` | OrderWorkflow, MoneyCore, OperationExecutor, repositories | Order creation and financial planning should be separated from persistence and workflow execution |
| `16_DI3_OrderWorkflow.gs` | StockCore, IncrementalFifo, OperationExecutor, OrderDomain | Dispatch and return orchestration are stock-affecting use cases |
| `24_DI3_IncrementalFifo.gs` | StockCore, OperationExecutor, SchemaRegistry, MoneyCore | FIFO algorithm, persistence, snapshots, archives, locks, and recovery currently share a large module |
| `27_DI3_OperationExecutor.gs` | SupplyReceiving, StockCore, OrderWorkflow, HistoricalSupply, SupplyFullEdit, FIFO | Generic durable operation lifecycle is a core application service |
| `29_DI3_SettingsRepository.gs` | Config, finance, numbering, workspaces | Separate settings persistence from consumers |
| `30_DI3_MoneyCore.gs` | Stock, FIFO, order, supply, finance | Pure integer-money functions should be independently testable |
| `31_DI3_FinanceDashboard.gs` | Order, FIFO/cost, MoneyCore, Settings | Dashboard presentation and financial read model should not own domain calculations |
| `32_DI3_BackupRestore.gs` | Drive, Spreadsheet, ScriptApp, HtmlService | Split backup engine, storage adapter, restore orchestration, and UI |
| `43_DI3_GitHubDeploymentManager.gs` | Preview, Installer, Rollback, Apps Script API | Separate GitHub transport, manifest, branch selection, backup, and deployment orchestration |

## 4. High-risk coupling hotspots

### H1 — SchemaRegistry as a service locator

It contains table schema definitions and generic sheet operations, but also document properties, lock behavior, form request tokens, and effective date/time helpers. A large number of modules likely call it.

**Risk:** a direct extraction can create cycles if repositories depend on schema helpers while schema helpers depend on domain functions.

**Required action:** split contracts/constants, spreadsheet adapter, metadata repository, lock adapter, and pure date/time utilities. Define the lowest-level dependency direction first.

### H2 — StockCore and IncrementalFifo

StockCore includes FIFO-related reads, valuation, operation guards, manual movement orchestration, and recovery. IncrementalFifo owns event ordering, ledger sequence assignment, replay plans, allocation writes, snapshots, archive, and recovery.

**Risk:** duplicate ownership of FIFO state or circular calls between stock and FIFO modules.

**Required action:** make FIFO domain/replay pure over canonical event input; keep stock ledger persistence and replay orchestration in application/infrastructure. Define a narrow FIFO port used by stock/order/supply use cases.

### H3 — OperationExecutor as a shared transaction coordinator

Supply receiving, stock movement, order dispatch/return, historical supply, and full supply edit all have operation lifecycle responsibilities.

**Risk:** operation-specific code bypasses the common executor, or the executor takes domain dependencies that create cycles.

**Required action:** define generic operation contracts and handler ports; keep operation-specific business rules in their owning domains/use cases.

### H4 — Supply subsystem overlap

SupplyDomain, SupplyReceiving, HistoricalSupply, and SupplyFullEdit all handle some combination of supply identity, state, date, snapshot, validation, and persistence.

**Risk:** duplicated rules, divergent edit/receipt behavior, and inconsistent operation history.

**Required action:** centralize supply domain invariants and supply repository contracts; retain separate use cases for draft, receiving, historical import, and full edit.

### H5 — Order lifecycle split

OrderDomain creates and persists orders, while OrderWorkflow handles dispatch, returns, historical sales, status, and recovery. OrderWorkspace also contains register transitions and form command parsing.

**Risk:** UI can invoke lifecycle transitions directly and bypass use-case guards; financial logic can be duplicated.

**Required action:** define application commands for create/dispatch/complete/return/cancel and keep UI as input/output adapters.

### H6 — Backup and deployment

BackupRestore and GitHub deployment modules both handle snapshots, hashing, storage, and project/workbook safety, but at different levels.

**Risk:** confusing spreadsheet data backup with Apps Script source backup or treating code rollback as data rollback.

**Required action:** separate workbook backup port from source-project backup port; share only pure hashing/manifest primitives where contracts truly match.

## 5. Evidence from test harnesses

The Node test runners load explicit source file lists into `node:vm` contexts. This proves test suites currently rely on selected source combinations and load order, not a fully modular runtime loader.

Examples:
- FIFO replay runner loads its required source files from `src/apps_script`.
- Order domain runner loads a curated source set.
- System safety runner explicitly loads config, schema, stock, FIFO, operation, and backup-related modules.
- Warehouse and finance suites load a subset of production modules.
- GitHub deployment manager tests load the large deployment manager and exercise project-content replacement behavior in a mocked runtime.

These file lists should become executable dependency specifications or be replaced with a generated dependency-aware test harness.

## 6. Dependency rules to enforce

1. Core has no dependencies outside core.
2. Domain depends on core and domain contracts only.
3. Application depends on core, domain, and declared ports.
4. Infrastructure implements ports and may depend on platform APIs; domain must not call infrastructure directly.
5. Presentation depends on application use cases and read models.
6. Platform adapters implement external APIs and must not own business rules.
7. Entrypoints are thin and stable; they route to presentation/application.
8. Tests and runtime probes are excluded from production dependency discovery and deployment.

## 7. A0.1 graph completion checklist

- [x] Parse top-level declarations using an AST parser configured for Apps Script-compatible syntax.
- [x] Resolve direct identifier-call expressions across all files.
- [x] Detect duplicate top-level global declarations (none found); global assignments/reassignments remain open.
- [x] Resolve supported menu and trigger callback strings (83 recognized references, none unresolved); dialog and operation-handler registries remain open.
- [ ] Inspect dynamic invocation, member calls, and computed property access.
- [ ] Record all direct SpreadsheetApp/Sheets API reads and writes by table and use case.
- [x] Generate a machine-readable graph in CI and retain it as an artifact.
- [ ] Fail CI on dependency cycles or forbidden layer edges (not implemented yet).
- [ ] Validate the graph against test runner file lists and runtime entrypoint behavior.

## 8. A0.2 continuation

The AST pass was extended to global writes, dynamic dispatch, operation-handler registry values, embedded HtmlService RPCs, and the 11 test runners. Detailed evidence and the nested-source blockers are recorded in [A0.2](./A0_2_GLOBAL_STATE_AND_TEST_RUNNER_AUDIT.md); spreadsheet/table access and service dependencies are recorded in [A0.3](./A0_3_SPREADSHEET_ACCESS_AND_STORAGE_AUDIT.md), with limited sheet/range alias tracing in [A0.4](./A0_4_SHEET_RANGE_ALIAS_AUDIT.md) and dynamic-dispatch classification in [A0.5](./A0_5_DYNAMIC_DISPATCH_CLASSIFICATION.md), and production SCCs in [A0.6](./A0_6_PRODUCTION_DEPENDENCY_CYCLES.md).

## 9. Relationship to Supply Correction research

The existing `SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md` is not changed by this graph. The Supply Correction source modules are not present in the inspected `dev` tree, so their edges must be added only during the separate selective-port analysis. Any new conclusion about that plan belongs in a separate research document.
