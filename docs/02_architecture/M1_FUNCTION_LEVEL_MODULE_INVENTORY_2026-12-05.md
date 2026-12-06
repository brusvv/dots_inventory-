# M1 — Function-level module inventory and target-path map

**Audit date:** 2026-12-05  
**Repository:** `brusvv/dots_inventory-`  
**Branch:** `feature/apps-script-modular-architecture`  
**Inspected source HEAD:** `3922cdafbb36f3e531c4410525988dfe16d28b8b` (PR #29 squash merge; CI: Quality Gates, Package Build, Release Pipeline and Branch Selector all PASS)  
**Manifest:** `tools/build/source-manifest.json` at blob `47ef24aae8858a6475b8f1a00fb876c04c087650`

> This is a source-informed M1 inventory and a provisional target-path proposal. It does not authorize file moves or behavior changes. Existing files can contain several responsibilities; target paths describe where functions should ultimately live after extraction, not where the current file can safely be moved as a whole.

## 1. M1 result

### Current physical-tree delta — 2026-12-06 (refreshed after PR #29)
The current physical tree now includes `src/apps_script/core/identity/DI3_ProductDisplayCode.gs` as a pure formatter for fallback product display codes. The exact registered code from `ProductPublicCodes` retains priority; the formatter does not read Sheets or acquire locks. Its consumer remains the legacy StockCore facade, so public calls and product-code persistence semantics are unchanged. Manifest count is now 77.


The M1 inventory below remains a function-level audit of its recorded source snapshot. Subsequent M3 folder work has changed the current tree: FIFO replay is now at `domain/fifo/replay/`; the former mixed DateTimeCore is split into `infrastructure/time/DI3_ConfiguredDateTimeAdapter.gs` and `application/orders/register/DI3_OrderRegisterDateTimeInput.gs`. The current feature-branch manifest has 77 production modules: 46 source-root modules, 11 GitHub Updater modules, and one module in Core dates and money; two in Core identity; one in Domain FIFO replay; one in the Infrastructure supplies repository and two in the Infrastructure products repository; two in Infrastructure time; two in Application catalog maintenance, one in order-register input, one in events, two in Application diagnostics, and two in Presentation diagnostics. AppConfig remains in the source root as a stable user-configuration/Bootstrap compatibility seam; its public timezone accessors delegate to the Infrastructure provider, while the platform implementation is outside the preserved config file. The former TimeZoneDiagnostics module is split by responsibility into `application/diagnostics/DI3_TimeZonePreflight.gs` and `presentation/diagnostics/DI3_TimeZoneDiagnosticView.gs`; the public preflight API is retained and the view calls it through that public facade. The former ReleaseDiagnostics module is split into `application/diagnostics/DI3_InstallationDiagnosticsReport.gs` (read-only report) and `presentation/diagnostics/DI3_InstallationDiagnosticsView.gs` (toast and sheet-grid logging); public menu entrypoints remain in Presentation. These are path/responsibility updates; historical M1 call-graph counts and baseline evidence below are not recomputed by this note.

Historical note: the 2026-12-05 M1 baseline contained 68 production modules. The PR #29 merge checkpoint contained 72 modules. The feature-branch manifest at PR #29 merge HEAD `3922cdaf` contained **72 modules** (`expectedModuleCount=72`, `orderStrategy=legacy-explicit`). All entries still use the generic manifest role `application`; that field is not a useful layer/domain classification.

Physical layout:
- 46 production modules are directly under `src/apps_script/`.
- 11 production modules are under `src/apps_script/github_updater/`.
- 1 production module is under `src/apps_script/core/dates/` (`00_DI3_DateCore.gs`).
- 1 production module is under `src/apps_script/core/money/` (`30_DI3_MoneyMathCore.gs`).
- 2 production modules are under `src/apps_script/core/identity/` (`01_DI3_ProductIdentity.gs`, `DI3_ProductDisplayCode.gs`).
- 1 production module is under `src/apps_script/infrastructure/repositories/supplies/` (`02_DI3_SupplyRepository.gs`).
- 2 production modules are under `src/apps_script/infrastructure/repositories/products/` (`02_DI3_ProductsRepository.gs`, `DI3_ProductPublicCodesRepository.gs`).
- 2 production modules are under `src/apps_script/application/catalog/maintenance/` (`DI3_ProductDiameterRepair.gs`, `DI3_ProductPublicCodeAllocator.gs`).
- 19 QA modules are under `tests/apps_script/`.
- 13 `.gs` runtime probes/fixtures are under `runtime/probes/`.

The current folder tree implements initial Core, Domain, Infrastructure, Application and Presentation slices, but not the complete layered/domain layout. Production modules are grouped under `github_updater/`; Core dates/money/identity; Domain FIFO replay; Infrastructure repositories and time; Application catalog maintenance, order-register parsing, events and diagnostics; and Presentation diagnostics. Most functional subfolders in the target tree remain proposed.

### Evidence and confidence

This inventory used:
- the exact feature-branch source tree at the recorded M1 baseline and its 68-path source manifest;
- source blobs for all 68 production modules at the recorded M1 baseline;
- declared function names and code structure in those modules;
- the current QA module filenames and runtime-probe paths;
- the existing A0 function inventory, dependency/coupling register, A0.7 boundary analysis, A0.8 initializer-order audit, A0.9 package-role audit and A0.10 reconciliation.

Confidence labels:
- **High:** responsibility is explicit in the current module's functions and/or a dedicated README/test suite.
- **Medium:** main responsibility is clear, but ownership of helper functions or layer placement needs call-site confirmation.
- **Provisional:** file is mixed or dependencies are incompletely resolved; split proposal must be validated against the exact current-HEAD call graph.

The older A0 AST reports were produced against earlier source snapshots, mostly `dev`. They are useful evidence of known coupling, but are not presented here as an exact-current-HEAD call graph. A fresh parser-based dependency/call graph is a required M1 exit check before any move.

## 2. Proposed folder conventions

The top-level layer and domain taxonomy follows the current agreed target in [APPS_SCRIPT_MODULE_MAP.md](../research/apps-script/architecture/APPS_SCRIPT_MODULE_MAP.md). This inventory proposes finer subfolders only where the function boundaries justify them.

```text
src/apps_script/
  core/
    config/
    identity/
    money/
    dates/
  domain/
    catalog/
    supplies/
    stock/
    fifo/
    orders/
    returns/
    finance/
    supply-correction/
  application/
    operations/
    commands/
    events/
    recovery/
    catalog/
    supplies/
    stock/
    fifo/
    orders/
    returns/
  infrastructure/
    repositories/
    schema/
    locking/
    backup/
    settings/
    google-sheets/
  presentation/
    catalog/
    supplies/
    orders/
    warehouse/
    finance/
    fifo/
    dialogs/
    menus/
    shared/
  platform/
    apps-script/
    github/
    deployment/
  entrypoints/

contracts/
  schemas/
  operations/
  events/
```

The more granular candidates in the module table (for example crypto primitives, FIFO ledger/archive adapters, migration coordinators, operation journal, read models and domain-specific projections) are provisional subfolders under these approved layer roots. They are not a second competing top-level architecture. Exact granularity must be agreed per bounded slice; create only folders with real modules.

These are organizational folders, not runtime namespaces. Apps Script still loads a shared global symbol space; the release builder concatenates files in explicit manifest order. Basename uniqueness, public facade names and initializer dependencies remain mandatory.


## 3. Production module inventory (historical M1 baseline: 67)

The "target path(s)" column is function-level. When multiple paths are shown, the source file must be split; do not move it intact into one of them.

| # | Current module | Responsibility found in source | Target path(s) and disposition | Evidence / tests |
|---:|---|---|---|---|
| 1 | `00_DI3_AppConfig.gs` | Global app configuration and timezone configuration access. The config/timezone seam still interacts with spreadsheet context through diagnostics/schema helpers. | `core/config/` for pure config contract; `platform/apps-script/timezone/` for environment reads/preflight. **Split.** | A0.7/A0.10 identify the AppConfig–SchemaRegistry boundary. |
| 2 | `00_DI3_DateCore.gs` | `di3ToDate_`, `di3ToMillis_`: date coercion/value primitives. | `core/dates/`. Likely rename-only move after caller audit. | Shared by stock/FIFO and business-date flows. |
| 3 | `00_DI3_DateTimeCore.gs` | Effective date/time input splitting and normalization helpers. | `core/dates/`; keep supply-specific validation in supplies domain. | Small focused module; confirm no Sheets/Apps Script service access. |
| 4 | `github_updater/00_DI3_GitHubStartup.gs` | Read-only updater startup check and stable startup entrypoint. | Keep under `platform/apps-script/startup/` or existing `github_updater/`; likely rename/move only after updater README and bootstrap inventory are updated. | Updater README documents this as read-only, not first-time bootstrap. |
| 5 | `00_DI3_RuntimeServices.gs` | UUID, spreadsheet/sheet access, grid capacity, sheet preparation, DocumentProperties, locks, actor/session context. | Split into `platform/apps-script/spreadsheet/`, `infrastructure/locking/`, `platform/apps-script/identity/`; keep small shared facade only where justified. | Strong mixed infrastructure/platform responsibility. |
| 6 | `00_DI3_CryptoServices.gs` | SHA-256 JSON hashing and Supply Full Edit hash helper. | `core/crypto/` for generic hash; supply-edit-specific canonicalization/fingerprint belongs in `application/supplies/full-edit/`. **Review split.** | Two functions with different abstraction levels; check hash callers. |
| 7 | `00_DI3_SchemaDefinitions.gs` | Schema/header/table definitions. | `infrastructure/schema/contracts/`. | Dedicated schema definitions; tests through schema/finance and setup suites. |
| 8 | `00_DI3_SchemaRegistry.gs` | Sheet/table access, header maps, metadata, form request tokens, schema upgrades, date-time construction, locking and spreadsheet access. | Split across `infrastructure/schema/`, `infrastructure/google-sheets/`, `infrastructure/locking/`, `infrastructure/metadata/`; migration orchestration to `application/migrations/`; pure date rules to `core/dates/`. **Major split.** | A0 function inventory and coupling register identify this as the broadest dependency surface. |
| 9 | `00_DI3_TimeZoneDiagnostics.gs` | Timezone preflight and user-facing configuration diagnostic. | `platform/apps-script/timezone/` for environment probe; `presentation/diagnostics/` for display/entrypoint. | Current functions call spreadsheet accessor; avoid moving intact to Core. |
| 10 | `00_DI3_OperationState.gs` | Pending stock operation lookup/assertions, operation status writes and shared JSON/SHA-256 payload fingerprint; public `di3BuildManualOperationPayloadHash(payload)` delegates to the retained private implementation. | `application/operations/contracts/` for state rules; `infrastructure/operations/` for journal reads/writes; generic hashing remains a separate service concern. **Split by ownership.** | Operation Safety / System Safety regression coverage; S5q facade delegation. |
| 11 | `core/identity/01_DI3_ProductIdentity.gs` | Text/identity normalization, diameter handling, identity key and product label. | Implemented pure Core Identity module. | Catalog/supply tests; dedicated folder README. |
| 12 | `infrastructure/repositories/products/02_DI3_ProductsRepository.gs` | Product index, lookup by identity/ID and row mapping. | Implemented repository path after separating maintenance action. | FIFO replay and Order Domain focused runners. |
| 13 | `application/catalog/maintenance/DI3_ProductDiameterRepair.gs` | One-time mutating repair of date-coerced product diameters. | Extracted from mixed ProductsRepository module; public entrypoint retained. | Dedicated maintenance README documents lock, write effects and approval boundary. |
| 14 | `infrastructure/repositories/supplies/02_DI3_SupplyRepository.gs` | Read-only supply lookup facade (`di3GetSupplyById`). | Implemented path move; source unchanged, explicit manifest and two focused runners updated. | Dedicated folder README documents lookup contract and row-number semantics. |
| 15 | `03_DI3_PackVariants.gs` | Pack variant identity/key, lookup/index, creation, row mapping and supply pack-line validation. | `domain/catalog/pack-variants/` for key/invariants/validation; `infrastructure/repositories/pack-variants/` for index and persistence. **Split.** | Catalog/Supply and Supply Correction PackVariant suites. |
| 16 | `04_DI3_Setup.gs` | Application version, spreadsheet timezone, schema migrations, setup orchestration and workbook layout. | `application/setup/`; platform timezone adapter in `platform/apps-script/timezone/`; UI setup entrypoints in `entrypoints/setup/`. **Split.** | Setup and installation acceptance; do not invoke during static refactor. |
| 17 | `06_DI3_FifoReplayCore.gs` | Deterministic event/lot ordering, replay plan and fingerprint primitives. | `domain/fifo/replay/`. | Pure core candidate; Stock Core/FIFO tests. |
| 18 | `06_DI3_FifoReplayHooks.gs` | Registration and execution of FIFO projection hooks. | `application/fifo/projections/` or `domain/fifo/contracts/` after reviewing hook consumers. | Narrow module; hook registry should not import UI or Sheets adapters. |
| 19 | `07_DI3_StockCore.gs` | Product stock helpers, public codes/labels, stock validation, FIFO valuation/read models, pricing guidance, manual movement command, operation recovery and warehouse dashboard data. | Split into `domain/stock/`, `domain/valuation/`, `application/stock/commands/`, `application/stock/recovery/`, `infrastructure/repositories/stock/`, `presentation/warehouse/read-models/`. **Major split.** | A0.7 and A0 function inventory identify mixed domain, persistence, workflow and read-model responsibilities. |
| 20 | `08_DI3_WarehouseManager.gs` | Warehouse forms, validation, edit/open triggers, confirmation text and manual stock command entrypoints. | `presentation/warehouse/manager/` plus thin `entrypoints/warehouse/`; command construction/execution belongs in `application/stock/commands/`. **Split.** | Warehouse/dashboard and System Safety UX tests. |
| 21 | `10_DI3_ProductCatalog.gs` | Product register/form layout, validation, state fingerprint, unsaved-change confirmation, save/load and edit trigger. | `presentation/catalog/`; catalog use cases to `application/catalog/`; product persistence to repository. **Major split.** | Catalog/Order UX and Catalog/Supply tests; A0.7 identifies UI/storage mixing. |
| 22 | `10_DI3_ProductCatalogEntrypoints.gs` | Thin public save-new-product form entrypoint. | `entrypoints/catalog/`. | Keep public name stable; inspect caller/menu wiring. |
| 23 | `11_DI3_SupplyDomain.gs` | Supply statuses, financial allocation, date/number rules, supply rows/items, repository access, draft CRUD, form state, preview, validation and form setup. | Split into `domain/supplies/`, `application/supplies/drafts/`, `infrastructure/repositories/supplies/`, `presentation/supplies/forms/`. **Largest mixed module; split by function.** | A0.7/A0 function inventory; Catalog/Supply, Supply Workspace UX, Historical Supply and Full Edit suites. |
| 24 | `12_DI3_SupplyReceiving.gs` | Supply lifecycle transitions, receipt payload/operation, cost history, pack variant updates, recovery, cancellation and register actions. | Split into `application/supplies/receiving/`, `application/supplies/lifecycle/`, `application/supplies/cancellation/`, `presentation/supplies/register/`, repository adapters. **Major split.** | Supply Receiving, Supply Workspace UX, System Safety; A0.7 identifies direct persistence/orchestration/UI combination. |
| 25 | `13_DI3_SupplyFormEvents.gs` | Supply form edit event adapter. | `presentation/supplies/events/` or `entrypoints/supplies/`. | Thin event adapter; ensure trigger dispatcher references remain stable. |
| 26 | `14_DI3_SupplyFormLifecycle.gs` | Enter/exit/cancel full-supply-edit UI mode. | `presentation/supplies/edit-session/`. | Thin presentation lifecycle; Supply Full Edit tests. |
| 27 | `15_DI3_OrderDomain.gs` | Order money/commission rules, financial plan, order reads, numbering, request hash, create operation and schema migration. | Split into `domain/orders/`, `domain/finance/commission/`, `infrastructure/repositories/orders/`, `application/orders/create/`, `application/migrations/orders/`. **Split.** | Order tests and Finance Schema tests; A0.7 explicitly notes migration and repository code in domain file. |
| 28 | `15_DI3_OrderWorkspaceHooks.gs` | Registration and refresh of order workspace projection hooks. | `presentation/orders/projections/`. | Narrow hook module; check hook order/side effects. |
| 29 | `16_DI3_OrderWorkflow.gs` | Dispatch, FIFO allocations, return allocation/restoration, historical sale, status transitions, projection refresh and pending operation recovery. | Split into `application/orders/dispatch/`, `application/returns/`, `application/orders/status/`, `application/orders/recovery/`, repository adapters and FIFO ports. **Major split.** | Order tests; preserve original dispatch provenance and return/FIFO invariants. |
| 30 | `17_DI3_OrderWorkspace.gs` | Order form/register, previews, form state, historical sale UI, status command UI and selection. | `presentation/orders/` and `presentation/returns/`; thin public menu/trigger adapters to `entrypoints/orders/`. | Order and Catalog/Order UX tests; A0.7 flags direct storage/business calls. |
| 31 | `19_DI3_WarehouseViews.gs` | Warehouse dashboard, chart, stock journal, filters, refresh coordination and FIFO history navigation. | `presentation/warehouse/dashboard/`, `presentation/warehouse/stock-journal/`; shared view refresh orchestration to application read-model coordinator only if needed. **Split views from refresh services.** | Warehouse Dashboard tests and disposable chart probe. |
| 32 | `20_DI3_FifoHistoryWorkspace.gs` | FIFO history sheet setup and product filters/rendering. | `presentation/fifo/history/`. | FIFO history UI; should consume read-only projection/read model. |
| 33 | `21_DI3_ReleaseDiagnostics.gs` | Installation/release diagnostics and sheet grid report. | `platform/apps-script/diagnostics/` plus `presentation/diagnostics/` for user output. **Review split.** | Release Diagnostics tests/probes; diagnostic entrypoints must remain read-only. |
| 34 | `22_DI3_MenuAndFilterUtils.gs` | Menu construction, navigation entrypoints, formula separator and validation/filter UI helpers. | `presentation/menus/`, `presentation/shared/validation/`, `entrypoints/menus/`. **Split.** | Supply Workspace/Catalog Order UX; bootstrap depends on this file, so preserve bootstrap closure. |
| 35 | `23_DI3_PeriodGuard.gs` | Period bounds/lock state, pending-operation checks, close/reopen commands and prompts. | `domain/finance/periods/`, `application/finance/period-close/`, `infrastructure/repositories/periods/`, `presentation/finance/period-dialogs/`. **Split.** | System Safety UX tests; do not merge policy, persistence and prompts. |
| 36 | `24_DI3_IncrementalFifo.gs` | Ledger sequence, FIFO event read/write, archive, fingerprints, replay planning, snapshots, projection updates, recovery, integrity diagnostics and run state. | Split into `domain/fifo/replay/`, `infrastructure/fifo/ledger/`, `infrastructure/fifo/archive/`, `application/fifo/replay/`, `application/fifo/recovery/`, `presentation/fifo/diagnostics/`. **Major split; high risk.** | Stock/FIFO, Supply Correction FIFO integration, System Safety; A0 graph showed this as a high-coupling module. |
| 37 | `24_DI3_FifoRebuildWorkspace.gs` | Thin full FIFO rebuild entrypoint. | `entrypoints/fifo/` plus command UI in `presentation/fifo/rebuild/`. | System Safety UX; rebuild must remain explicit/confirmed and not run during refactor. |
| 38 | `25_DI3_TriggerLifecycle.gs` | Install/remove/maintain managed edit triggers. | `platform/apps-script/triggers/`. | TriggerLifecycle tests; preserve trigger identity and handler strings. |
| 39 | `26_DI3_EventDispatcher.gs` | Unified onEdit event dispatcher. | `application/events/`; route to specialized sheet handlers while preserving the installable trigger entrypoint. | Trigger lifecycle and UX suites; callback string references need static check. |
| 40 | `27_DI3_OperationExecutor.gs` | Handler registry, immutable payload, journal, attempts, retries, error classes, execution, quarantine and recovery report UI. | Split into `application/operations/executor/`, `application/operations/recovery/`, `infrastructure/operations/journal/`, `infrastructure/operations/payload-store/`, `presentation/operations/recovery/`. **Major split.** | System Safety UX and domain operation tests; generic executor must not own stock/FIFO business policy. |
| 41 | `27_DI3_OperationRecoveryCoordinator.gs` | Cross-domain recovery coordinator. | `application/recovery/`. | System Safety tests; keep as orchestration facade. |
| 42 | `28_DI3_InstallationPreflight.gs` | Read-only installation checks for populated tabs, schemas and workspace sheets. | `application/setup/preflight/` for policy; `platform/apps-script/diagnostics/` for environment probes. | Installation preflight tests and runtime probes; keep fail-closed/read-only behavior. |
| 43 | `29_DI3_SettingsRepository.gs` | Settings persistence, defaults/normalization, validation and settings workspace UI. | Split into `infrastructure/settings/`, `domain/settings/` (only if policy is non-trivial), `presentation/settings/`. | System Safety and settings tests; top-level initializer depends on AppConfig. |
| 44 | `core/money/30_DI3_MoneyMathCore.gs` | Integer minor-unit conversion, safe rounding, ratio allocation and lot-cost primitives. | Implemented pure Core Money module. | Finance Schema and FIFO/Stock tests; preserve exact integer arithmetic. |
| 45 | `30_DI3_MoneyCore.gs` | Money minor-unit state/readiness and stock-lot/allocation schema upgrade. | `infrastructure/schema/money/` plus `application/migrations/money/`. | Money/Finance tests; do not classify as pure Core. |
| 46 | `30_DI3_MoneyMigration.gs` | Explicit money migration coordinator, including preflight/backup/rebuild orchestration. | `application/migrations/money/`; persistence and backup behind infrastructure ports. | System Safety and finance tests; runtime migration remains separately gated. |
| 47 | `31_DI3_FinanceDashboard.gs` | Finance aggregation, cost resolution, bucket calculations, dashboard setup/options/refresh. | Split calculation/read model into `domain/finance/read-models/` or `application/finance/queries/`; rendering into `presentation/finance/dashboard/`. | Finance Schema and dashboard acceptance; commission payer semantics must remain unchanged. |
| 48 | `32_DI3_BackupRestore.gs` | Drive backup config/storage, hashes, snapshots, verification, retention, restore, trigger repair, menu entrypoints and HTML dialogs/RPC. | Split into `infrastructure/backup/drive/`, `application/backup/create/`, `application/backup/restore/`, `presentation/backup/dialogs/`, `entrypoints/backup/`. **Major split.** | System Safety and backup runtime probes; A0.7 explicitly flags this mixed file. |
| 49 | `33_DI3_SchemaVersioning.gs` | Schema version read/write, migration journal and migration status/reporting. | `infrastructure/schema/versioning/` for storage; `application/migrations/` for migration orchestration and reports. **Review split.** | Finance Schema, Setup and System Safety tests. |
| 50 | `34_DI3_HistoricalSupply.gs` | Historical supply preflight, snapshot/fingerprint, staged receipt commit and diagnostic mode. | `application/supplies/historical-import/`; UI/staging adapter to `presentation/supplies/historical-import/`; persistence behind supply repository. | Historical Supply tests and staging validator; preserve date/lock/fingerprint checks. |
| 51 | `36_DI3_SupplyFullEdit.gs` | Full-edit audit, mode state, parsing, validation, planning, preview, fingerprints, operation payload, commit and projection updates. | Split into `application/supplies/full-edit/`, `domain/supplies/edit-policy/`, `presentation/supplies/full-edit/`, repositories. **Major split.** | Supply Full Edit and Supply Workspace UX; A0.7 identifies several distinct responsibilities. |
| 52 | `github_updater/43_DI3_GitHubApiClient.gs` | GitHub transport, release manifest validation, SHA-256, version compare and safe source-path/branch helpers. | `platform/github/api/`; retain one shared transport leaf. | Updater README; GitHub Deployment Manager tests. |
| 53 | `github_updater/43_DI3_GitHubDeploymentManager.gs` | Release discovery, compatibility report, Apps Script project content read and release inspection. | `application/deployment/release-inspection/` plus `platform/apps-script/project-content/`; split transport from use case. | Updater tests; do not make this module depend on Preview/Installer. |
| 54 | `github_updater/43_DI3_GitHubBranchSelector.gs` | Branch selection, commit pinning, tree validation, branch manifest and diff. | `application/deployment/source-selection/` plus `platform/github/git-tree/`. | Updater tests; preserve immutable SHA pinning and fail-closed tree validation. |
| 55 | `github_updater/43_DI3_GitHubSourceBackup.gs` | Source backup envelope, Drive persistence/read-back verification, retention and management UI. | `infrastructure/backup/apps-script-source/`, `application/deployment/backup/`, `presentation/deployment/backup/`. **Review split.** | Updater tests and disposable Apps Script/Drive acceptance. |
| 56 | `github_updater/43_DI3_GitHubSourceFingerprint.gs` | Source-file fingerprint and hash comparison. | `core/crypto/` or `platform/apps-script/project-integrity/`; one shared integrity utility. | Updater README notes this is a shared facade; resolve Preview/Installer cycle here. |
| 57 | `github_updater/44_DI3_GitHubInstallPreview.gs` | Pinned source fetch, install preview and diff. | `application/deployment/preview/`; any dialog/presentation adapter separately. | Updater tests; Preview must not depend on Installer implementation. |
| 58 | `github_updater/45_DI3_GitHubConfirmedInstaller.gs` | Explicit install confirmation, final guards, backup check, Apps Script API write and read-back verification. | `application/deployment/install/` plus `platform/apps-script/project-content-write/`. **Split.** | Updater tests and disposable Apps Script acceptance; preserve no-retry/uncertain-write safeguards. |
| 59 | `github_updater/46_DI3_GitHubCodeRollback.gs` | Verified source-code rollback from backup. | `application/deployment/rollback/` plus platform project-content adapter. | Updater tests; keep code rollback distinct from spreadsheet data restore. |
| 60 | `github_updater/47_DI3_GitHubTokenSettings.gs` | GitHub token read/write/status/delete menu commands. | `platform/github/credentials/` plus `presentation/deployment/settings/`. | Updater tests; token values must never enter logs/source/docs. |
| 61 | `github_updater/48_DI3_GitHubDiagnostics.gs` | Apps Script API access diagnostic. | `platform/apps-script/diagnostics/` and thin presentation entrypoint. | Updater tests; read-only diagnostic. |
| 62 | `48_DI3_SupplyCorrection.gs` | Read-only source audit, receipt/ledger/lot/FIFO relation mapping and allocation audit. | `domain/supply-correction/audit/`; repository reads through ports. | Supply Correction core tests; keep audit read-only. |
| 63 | `50_DI3_SupplyCorrectionRelations.gs` | Correction relation metadata, validation, effective movement map and append-only relation events. | `domain/supply-correction/relations/` for invariants; `infrastructure/supply-correction/relation-journal/` for persistence. **Split.** | Supply Correction Relation tests; preserve append-only/event-sequence guarantees. |
| 64 | `52_DI3_SupplyCorrectionFifoPreview.gs` | Candidate FIFO replay plan and inbound movement validation. | `domain/supply-correction/fifo-preview/` or `domain/fifo/correction-overlay/`. | Supply Correction FIFO Preview tests; pure candidate planning should remain read-only. |
| 65 | `54_DI3_SupplyCorrectionFifoIntegration.gs` | Effective FIFO snapshot, source-order aliases, effective movement map, return-lot revaluation and projection checks. | `domain/fifo/correction-overlay/` plus `application/supply-correction/fifo-integration/`; persistence adapters separate. **Split.** | Supply Correction FIFO Integration tests; protect original FIFO provenance and snapshot integrity. |
| 66 | `56_DI3_SupplyCorrectionExecutionCore.gs` | Relation plan, receipt rows and supply correction cost-history staging. | `application/supply-correction/execution/` plus `infrastructure/repositories/supply-correction/`. **Review split.** | Supply Correction Execution Core tests; preserve retry-safe staged writes. |
| 67 | `58_DI3_SupplyCorrectionOperation.gs` | Immutable correction operation, prerequisites, period/return guards, source snapshots, preview and explicit mutating correction entrypoint. | `application/supply-correction/operation/` plus domain guards/repository adapters. **Major split.** | Supply Correction execution tests; preserve immutable source and fail-closed ORDER_RETURN/FIFO checks. |
| 68 | `59_DI3_SupplyCorrectionPackVariantProjection.gs` | Reconcile current pack-variant flags from latest received supply. | `application/supply-correction/projections/` or `application/catalog/pack-variant-projections/`. | Supply Correction PackVariant tests. |

## 4. QA and runtime assets — separate inventories

### 4.1 QA modules (19)

| QA module | Runner / entrypoint | Main production area(s) covered |
|---|---|---|
| `05_DI3_CoreTests.gs` | `run_core_domain_tests.js` / `di3RunCoreFoundationUnitTests` | Core configuration/date/money/identity foundations |
| `09_DI3_StockCoreTests.gs` | `run_fifo_replay_tests.js` / `di3RunStockCoreUnitTests` | StockCore, FIFO replay and valuation |
| `13_DI3_CatalogAndSupplyTests.gs` | `run_core_domain_tests.js` / `di3RunCatalogAndSupplyUnitTests` | Product repository, identity, pack variants, catalog and supply domain |
| `14_DI3_SupplyReceivingTests.gs` | `run_core_domain_tests.js` / `di3RunSupplyReceivingUnitTests` | Supply receiving/lifecycle/cancellation |
| `18_DI3_OrderTests.gs` | `run_order_domain_tests.js` / `di3RunOrderDomainUnitTests` | Order domain, workflow, commission and returns |
| `35_DI3_HistoricalSupplyTests.gs` | `run_historical_supply_tests.js` / `di3RunHistoricalSupplyUnitTests` | Historical supply entry |
| `37_DI3_SupplyFullEditTests.gs` | `run_core_domain_tests.js` / `di3RunSupplyFullEditUnitTests` | Supply full edit |
| `38_DI3_WarehouseDashboardTests.gs` | `run_warehouse_dashboard_tests.js` / `di3RunWarehouseDashboardUnitTests` | Warehouse dashboard/read model |
| `39_DI3_SupplyWorkspaceUxTests.gs` | `run_supply_workspace_ux_tests.js` / `di3RunSupplyWorkspaceUxUnitTests` | Supply workspace, form lifecycle and FIFO menu safety |
| `40_DI3_CatalogOrderUxTests.gs` | `run_catalog_order_ux_tests.js` / `di3RunCatalogOrderUxUnitTests` | Catalog/order UI and navigation |
| `41_DI3_SystemSafetyUxTests.gs` | `run_system_safety_ux_tests.js` / `di3RunSystemSafetyUxUnitTests` | Operations, recovery, backup, migrations and safety confirmations |
| `42_DI3_FinanceSchemaTests.gs` | `run_finance_schema_tests.js` / `di3RunFinanceSchemaUnitTests` | Finance schema and dashboard column mapping |
| `42_DI3_TriggerLifecycleTests.gs` | `run_trigger_lifecycle_tests.js` / `di3RunTriggerLifecycleUnitTests` | Managed trigger lifecycle |
| `49_DI3_SupplyCorrectionTests.gs` | `run_supply_correction_tests.js` | Supply Correction source audit |
| `51_DI3_SupplyCorrectionRelationTests.gs` | `run_supply_correction_tests.js` | Correction relation journal |
| `53_DI3_SupplyCorrectionFifoPreviewTests.gs` | `run_supply_correction_tests.js` | Candidate FIFO preview |
| `55_DI3_SupplyCorrectionFifoIntegrationTests.gs` | `run_supply_correction_tests.js` | Effective FIFO overlay/integration |
| `57_DI3_SupplyCorrectionExecutionCoreTests.gs` | `run_supply_correction_tests.js` | Correction execution core/staged persistence |
| `60_DI3_SupplyCorrectionPackVariantTests.gs` | `run_supply_correction_tests.js` | PackVariant projection reconciliation |

The QA files are currently flat. Candidate future folders should follow the test concern (core, catalog-supply, stock-fifo, orders-returns, UX, safety-recovery, finance-schema, trigger-lifecycle, supply-correction). Do not move them until every Node runner has deterministic recursive or explicit-manifest discovery and proves each test loads exactly once.

### 4.2 Runtime probes (13)

The current tree contains:
- `active/`: source audit, C-06 lock contention, C-10 money range, grid safety, warehouse chart, warehouse dashboard/order diagnostics;
- `needs_refactor/`: C-04 fault injection, C-08 read benchmark, supply cancellation fault injection, supply catalog, supply edit/cancel;
- `installer-fixtures/`: GitHub install lifecycle fixture;
- root: Supply Correction runtime probe.

Keep all 13 outside `source-manifest.json`. Do not run NEEDS_REFACTOR probes as current RC9 acceptance. C-04/N-02 fault-injection remains subject to the existing deferral/approval rule; this inventory does not authorize execution.

## 5. Cross-cutting dependency findings and known seams

These are established by the existing A0 source/coupling research, but must be refreshed on the exact current HEAD before a move:

1. **SchemaRegistry is a broad hub.** Earlier AST evidence shows high direct-call counts from IncrementalFifo, OrderWorkspace, SupplyReceiving, ProductCatalog, SupplyDomain, StockCore, WarehouseViews, OrderWorkflow and SettingsRepository. First extract stable Sheets/repository primitives and migration orchestration.
2. **AppConfig / SchemaRegistry / TimeZoneDiagnostics seam is not fully clean.** A0.10 observed that moving timezone diagnostics did not remove the spreadsheet accessor from SchemaRegistry. Extract the Apps Script spreadsheet adapter and keep pure timezone policy in Core.
3. **SupplyDomain and SupplyFullEdit are tightly coupled.** Earlier A0 graph recorded 51 direct call sites from Full Edit into SupplyDomain. Move shared supply policy into a narrow domain contract, not by moving either large file wholesale.
4. **IncrementalFifo / StockCore / OperationExecutor share concerns.** Keep deterministic FIFO rules separate from ledger persistence, operation journal, locking and recovery.
5. **OrderWorkflow / StockCore / FIFO form a cross-domain workflow.** Return allocation must retain original dispatch movement provenance; do not create a new circular dependency.
6. **GitHub Preview / Confirmed Installer had a two-file cycle.** The fingerprint helper belongs in a shared integrity module; Preview must not import Installer.
7. **Two top-level initializer dependencies are documented in A0.8 and the manifest:** AppConfig before SettingsRepository (`DI3_APP_CONFIG`); SupplyDomain before SupplyFullEdit (`DI3_SUPPLY_STATUS`). Preserve explicit order until a current-HEAD re-audit proves the dependencies changed.
8. **Global symbol space is shared.** The underscore suffix is a convention, not privacy. Cross-module helper calls should be replaced by documented public facades/contracts during extraction.

## 6. M1 open questions — resolve before approving exact destinations

- Re-run the parser/AST audit against `249504388530111fdc97d4fea822765185a89b31`, excluding tests/probes from the production graph. The previous A0 graph and A0.7 recommendations predate the current 67-module source.
- Produce a current direct-call graph, property/method-call and dynamic-dispatch review, menu/trigger callback inventory, operation-handler registry inventory and HtmlService RPC inventory.
- Enumerate every global binding and write, top-level initializer and side effect. Confirm the two known initializer dependencies against current source.
- For every function, classify: public cross-module API, menu/trigger entrypoint, internal helper, test hook or dynamic callback. Resolve helpers ending in `_` that are called from other files.
- Map every function to exact QA suite(s), Node runner(s), runtime probe(s) and acceptance status. A filename-based association is only a starting point.
- Inspect the complete current GitHub updater source/README for its exact bootstrap dependency closure before any updater folder split.
- Inspect all package/build/test scripts for root-only globbing and basename flattening before moving a file.
- Keep the supply lookup adapter separate until a broader supply repository contract is designed; do not merge it into SupplyDomain.
- Confirm whether `00_DI3_CryptoServices.gs` contains generic crypto and domain-specific fingerprint policy that should be separated.

## 7. Recommended first migration slices (after M1 approval)

Do not begin with the largest domain files. Establish safe low-risk boundaries first:

1. **Foundation adapters:** DateCore/DateTimeCore, pure ProductIdentity, generic Crypto helper, Apps Script spreadsheet/lock adapters. Preserve the existing AppConfig/SchemaRegistry initializer and runtime constraints.
2. **Schema boundary:** SchemaDefinitions and SchemaRegistry split into contracts, Sheets repository, metadata/locking adapters and application migration coordinator. This unlocks other domains but needs a complete caller map.
3. **Money boundary:** MoneyMathCore remains pure; split MoneyCore readiness/schema operations from MoneyMigration orchestration.
4. **Catalog boundary:** ProductIdentity, ProductsRepository, PackVariants and thin ProductCatalog entrypoints; separate form UI from repository/domain rules.
5. **Supply boundary:** after schema/catalog contracts, split SupplyDomain → draft workflow → receiving/cancellation → historical import/full edit → form presentation.
6. **Stock/FIFO boundary:** only after repository/operation ports are stable; split deterministic replay, ledger/archive persistence, replay coordinator and read models.
7. **Orders/returns/finance:** preserve commission and FIFO-return invariants; isolate calculations/read models, application workflows and UI.
8. **Operations/backup/updater:** generic journal/executor, recovery, backup/restore and GitHub deployment adapters; preserve explicit safety/confirmation gates.

The exact order may be adjusted after the current-head graph and public API map are complete.

## 8. M1 exit gate

M1 is complete only when all items below are checked:

- [x] All 68 production manifest paths exist in the inspected tree.
- [x] All 67 modules have a first-pass responsibility and provisional target path.
- [x] All 19 QA module filenames and 13 runtime probe paths are inventoried separately.
- [x] Mixed-responsibility modules are explicitly marked for split, not assigned a misleading single layer.
- [ ] Exact-current-HEAD parser/AST graph and production-only dependency matrix are generated.
- [ ] Every function/global/entrypoint/callback/RPC/operation-handler has an owner and classification.
- [ ] Public cross-module API and underscore-helper violations are enumerated.
- [ ] Every function is mapped to actual test runner/suite and relevant runtime acceptance evidence.
- [ ] Nested path support, recursive discovery, basename collision checks and package behavior are verified in build/test tools.
- [ ] Target path map is reviewed and accepted before the first source move.

**M1 status: PARTIAL.** The file/function declaration inventory and provisional target mapping are complete enough to guide the next static audit, but dependency/API/test traceability on the exact current HEAD remains open.

## 9. Safety

No production module was moved, renamed, split or edited during this M1 inventory. The source manifest, bootstrap module list, Apps Script project and spreadsheets were not changed. No setup, schema migration, backup restore, FIFO rebuild, stock/supply/order mutation, deployment or runtime probe was executed. N-02 remains deferred.


## 10. Exact-source AST and test-runner compatibility audit

### 10.1 AST evidence applicable to the current 67-module source

The latest complete Apps Script AST/quality-gate run on the current source snapshot is Quality Gates run **47260235709**, head `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`. A compare from that source/test checkpoint to the inspected M1 HEAD `249504388530111fdc97d4fea822765185a89b31` shows no changes under `src/apps_script/`, `tests/apps_script/` or `runtime/probes/`; the AST analyzer and build tools also did not change in that interval. Thus the AST result applies to the exact current production source contents, although the workflow itself was not rerun on the later documentation-only HEAD.

Quality Gates run #47260235709, job #144797603885, reports:

| Metric | Result |
|---|---:|
| Production source files analyzed | 67 |
| Top-level symbols / unique global names | 868 / 868 |
| Function call edges | 3,011 |
| Cross-file call edges | 1,936 |
| Production file dependency edges | 359 |
| Duplicate global names | 0 |
| Parse errors | 0 |
| Callback references / unresolved | 90 / 0 |
| Operation registry entries / unresolved handlers | 7 / 0 |
| Embedded `google.script.run` calls / unresolved RPCs | 2 / 0 |
| Top-level variable initializers | 103 |
| Cross-file initializer references / file edges | 5 / 2 |
| Top-level initializer SCCs | 0 |
| Production SCCs (size greater than one) | 0 |
| Member calls on global objects | 79 |
| Dynamic dispatch sites | 32 |
| Unresolved direct call names | 11 |
| Global binding writes / object-member mutations | 4 / 2 |
| Test runners inspected | 13 |

The two initializer edges remain:
- `00_DI3_AppConfig.gs` before `29_DI3_SettingsRepository.gs` (`DI3_APP_CONFIG`);
- `11_DI3_SupplyDomain.gs` before `36_DI3_SupplyFullEdit.gs` (`DI3_SUPPLY_STATUS`, four initializer references).

The 11 unresolved direct-call names are `String`, `Number`, `isNaN`, `assign`, `Boolean`, `encodeURIComponent`, `build`, `callback`, `predicate`, `handler` and `makeId`. The report itself flags these for manual classification; they must not be treated as 11 confirmed missing production functions. The common built-ins are expected; the remaining context-dependent names need inspection.

Top dependency edges in the current source snapshot:

| Caller | Callee | Direct call sites |
|---|---|---:|
| `24_DI3_IncrementalFifo.gs` | `00_DI3_SchemaRegistry.gs` | 78 |
| `36_DI3_SupplyFullEdit.gs` | `11_DI3_SupplyDomain.gs` | 53 |
| `58_DI3_SupplyCorrectionOperation.gs` | `00_DI3_SchemaRegistry.gs` | 45 |
| `17_DI3_OrderWorkspace.gs` | `00_DI3_RuntimeServices.gs` | 41 |
| `10_DI3_ProductCatalog.gs` | `00_DI3_RuntimeServices.gs` | 37 |
| `12_DI3_SupplyReceiving.gs` | `11_DI3_SupplyDomain.gs` | 35 |
| `github_updater/43_DI3_GitHubBranchSelector.gs` | `github_updater/43_DI3_GitHubApiClient.gs` | 35 |
| `34_DI3_HistoricalSupply.gs` | `11_DI3_SupplyDomain.gs` | 34 |
| `16_DI3_OrderWorkflow.gs` | `00_DI3_SchemaRegistry.gs` | 32 |
| `24_DI3_IncrementalFifo.gs` | `54_DI3_SupplyCorrectionFifoIntegration.gs` | 32 |

The current production graph has **zero file-level SCCs**, which is an important improvement over the older A0 graph. This does not mean the architecture is layered: 359 directed production file-dependency edges and the large cross-file call counts above still show substantial coupling. Zero SCC is a cycle result, not a low-coupling or single-responsibility result.

### 10.2 Test-runner path risks before folder moves

The AST audit inspected 13 runners and found 20 literal `.gs` path entries plus six dynamic `.gs` directory scans.

Three runners dynamically scan both `src/apps_script/` and `tests/apps_script/` using **non-recursive** `fs.readdirSync(directory)`:
- `tools/run_core_domain_tests.js`;
- `tools/run_historical_supply_tests.js`;
- `tools/run_supply_correction_tests.js`.

They currently work because all production and QA modules are flat in those directories. Once modules are nested, they will silently stop loading nested files unless changed to a deterministic recursive walk or explicit generated manifest. This is a **hard precondition** for source/QA folder migration.

The other ten inspected runners use explicit `.gs` path arrays and must be updated whenever a referenced file moves:
- `run_catalog_order_ux_tests.js`;
- `run_fifo_replay_tests.js`;
- `run_finance_schema_tests.js`;
- `run_github_deployment_manager_tests.js`;
- `run_historical_supply_batch_import_tests.js`;
- `run_order_domain_tests.js`;
- `run_supply_workspace_ux_tests.js`;
- `run_system_safety_ux_tests.js`;
- `run_trigger_lifecycle_tests.js`;
- `run_warehouse_dashboard_tests.js`.

`tools/check_syntax.sh` already uses recursive `find` across production, QA, runtime-probe and staging roots. `tools/build/build_apps_script.js` already recursively discovers production `.gs` files and compares the discovered set with the explicit manifest. The builder's fixture tests prove deterministic output, missing/unlisted source detection, duplicate-global rejection, initializer order/cycle checks and artifact integrity. Do not rewrite these working recursive mechanisms unnecessarily.

### 10.3 CI and test evidence

All three workflows passed on exact source/test checkpoint `6dfbaf6`:
- Apps Script Quality Gates #47260235709;
- Package Build #47260235720;
- Release Pipeline #47260235729.

The quality-gate job completed syntax checks for 101 `.gs` files, AST analyzer tests, the 67-module AST scan, 10 builder tests, a 67-module production bundle build (1,416,871 bytes; SHA-256 `2f0ff1c024260893157a7aa258f6c8b8b15c90aa44371cbdcef039d3eae6835e`) and all configured regression suites.

This is source/Node/CI evidence only. It does not establish Apps Script editor/API import, live triggers, Drive backup/restore, actual Google Sheets UI or disposable-workbook runtime acceptance.

## 11. Revised M1 exit status

The exact-source AST dependency graph and current test-runner loading strategies have now been inspected. The remaining M1 work is narrower and explicit:

- [x] Verify all 68 production manifest paths exist and inspect source declarations.
- [x] Map first-pass responsibility/layer/target path for all 67 modules.
- [x] Inventory 19 QA modules and 13 runtime probes separately.
- [x] Obtain AST evidence applicable to the exact current production source contents: 0 parse errors, 0 duplicate globals, 0 production SCCs.
- [x] Inventory 13 test runners and identify recursive vs explicit path loading.
- [x] Manually classify all 11 unresolved direct-call names as built-ins or local function values; identify the four global binding writes and two global-object mutations.
- [ ] Complete site-by-site ownership classification of 32 dynamic dispatch sites and 79 global-object member calls.
- [x] Resolve and map all 90 callback references (88 menu items + two installable trigger handlers), seven operation handlers and two HtmlService RPCs to their owner modules.
- [ ] Decide which public candidates are stable cross-module facades versus UI/trigger entrypoints or accidentally public helpers.
- [ ] Produce the production-only function-to-function/module-to-module API ownership matrix and identify cross-file calls to underscore helpers.
- [ ] Map each function to the actual runner/suite and acceptance evidence, not only by test filename.
- [x] Fix the three non-recursive full-tree runners; add tests proving nested discovery, deterministic order, duplicate-basename rejection and invalid-root rejection.
- [ ] Review and approve exact target paths and migration slices before the first source move.

**M1 status remains PARTIAL.** The structural AST gate is green and the dependency graph is acyclic, but function ownership, dynamic dispatch/API boundaries and runner migration preconditions still need to be closed.


## 12. Confirmed cross-module private-helper usage (sampled top dependency edges)

The module standards state that a function ending in `_` is a module-local helper and must not be called by neighboring modules. The current code uses this convention inconsistently. A source-level inspection of the highest-volume dependency pairs found the following examples:

| Caller | Callee | Cross-module helpers with trailing underscore observed |
|---|---|---|
| `24_DI3_IncrementalFifo.gs` | `00_DI3_SchemaRegistry.gs` | `di3FindRowByFirstColumn_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `flushGroup_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `36_DI3_SupplyFullEdit.gs` | `11_DI3_SupplyDomain.gs` | `di3GetSupplyStatusLabel_`, `di3NormalizeSupplyStatus_`, `di3ToCents_`, `di3BuildSupplyFinancialPlan_`, `di3LoadSupplyFormLineSnapshot_`, `di3ParseSupplyCalendarDate_`, `di3ValidateSupplyPlanningDates_`, `di3ReadSupplyStageDateTime_`, `di3ApplySupplyStageInputState_`, `di3PeekSupplyNumberForDate_`, `di3FindSupplyByNumber_`, `di3GetSupplyItems_`, `di3SupplyItemToRow_`, `di3SetSupplySelectorValidation_`, `di3SupplyLineIdentityKey_`, `di3RenderSupplyFinancialPreview_`, `di3ResolveSupplyFormLines_` |
| `58_DI3_SupplyCorrectionOperation.gs` | `00_DI3_SchemaRegistry.gs` | `di3FindRowByFirstColumn_`, `di3FindRowByColumnValue_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3GetAppMetaValue_`, `di3SetAppMetaValue_`, `di3ReadRowsByColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `17_DI3_OrderWorkspace.gs` | `00_DI3_RuntimeServices.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3DocumentProperties_` |
| `10_DI3_ProductCatalog.gs` | `00_DI3_RuntimeServices.gs` | `di3GetSpreadsheet_`, `di3GetSheetOrThrow_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_`, `di3DocumentProperties_`, `di3WithLock_` |
| `12_DI3_SupplyReceiving.gs` | `11_DI3_SupplyDomain.gs` | `di3GetSupplyStatusLabel_`, `di3NormalizeSupplyStatus_`, `di3GetNextSupplyStageConfig_`, `di3ParseSupplyCalendarDate_`, `di3CompareSupplyOrderChronology_`, `di3ReadSupplyStageDateTime_`, `di3RefreshSupplyDatePanel_`, `di3FindSupplyByNumber_`, `di3GetSupplyItems_`, `di3SetSupplyFormStateBaseline_`, `di3HasUnsavedSupplyFormChanges_` |
| `34_DI3_HistoricalSupply.gs` | `11_DI3_SupplyDomain.gs` | `di3GetSupplyStatusLabel_`, `di3NormalizeSupplyStatus_`, `di3BuildSupplyFinancialPlan_`, `di3ParseSupplyCalendarDate_`, `di3ValidateSupplyPlanningDates_`, `di3ReadSupplyStageDateTime_`, `di3RefreshSupplyDatePanel_`, `di3ResolveSupplyFormLines_`, `di3SetSupplyFormStateBaseline_`, `di3HasUnsavedSupplyFormChanges_` |
| `16_DI3_OrderWorkflow.gs` | `00_DI3_SchemaRegistry.gs` | `di3FindRowByColumnValue_`, `di3EnsureCoreFoundationSchemas_`, `di3ReadTableValues_`, `di3ReadRowsByColumnValue_`, `di3ReadRowByColumnValue_`, `di3ReadRowsByColumnValues_`, `di3ReadTableColumnValues_`, `di3AppendTableRows_`, `di3ApplyContiguousRowUpdates_` |
| `24_DI3_IncrementalFifo.gs` | `54_DI3_SupplyCorrectionFifoIntegration.gs` | `di3ApplySupplyCorrectionFifoOrderAliases_`, `di3BuildSupplyCorrectionEffectiveFifoSnapshot_`, `di3ReadSupplyCorrectionEffectiveMovementMap_`, `di3BuildSupplyCorrectionTargetLotRemainingMap_`, `di3ApplySupplyCorrectionReturnLotValuations_` |
| `19_DI3_WarehouseViews.gs` | `00_DI3_RuntimeServices.gs` | `di3GetSpreadsheet_`, `di3EnsureSheetCapacity_`, `di3SetFrozenRowsSafely_`, `di3CompactSheet_`, `di3PrepareNewSheet_` |

This is a targeted sample of the highest-volume edges, not a complete enumeration of all cross-module private-helper calls. It proves that public API ownership is not yet consistently enforced.

### Required remediation rule

Do not solve this by mechanically removing trailing underscores from every called helper. For each helper:
1. decide whether it is genuinely a stable cross-module contract, a misplaced function, or an internal implementation detail that should be hidden behind a new facade;
2. move shared policy to its true owner (for example, schema table access, supply lifecycle/date rules, or FIFO correction overlay contracts);
3. expose a small documented public facade only where cross-module use is intentional;
4. replace callers and update the owner-folder README/API table;
5. add a static test that rejects cross-file calls to underscore helpers, with an explicit and narrow exception only if there is a documented reason.

The first two seams to prioritize are **SchemaRegistry/RuntimeServices** (many callers use private storage/platform helpers) and **SupplyDomain** (receiving, historical supply and full edit call its private helpers). The FIFO correction overlay is a separate high-risk domain seam and should be addressed after the FIFO contract is defined.


## 13. Nested test-runner loader precondition — implemented

The three non-recursive full-tree runners were updated to use a shared recursive loader:

- `tools/test_support/gs_file_loader.js` — recursively discovers `.gs` files under explicit repository-relative roots; preserves basename ordering with deterministic relative-path tie-break; fails closed on duplicate basenames, missing roots and path traversal.
- `tools/run_core_domain_tests.js` — now loads nested production and QA modules through the shared loader.
- `tools/run_historical_supply_tests.js` — same.
- `tools/run_supply_correction_tests.js` — same.
- `tools/test_support/gs_file_loader.test.js` — three tests cover recursive nested discovery/order, duplicate basenames and invalid roots.
- `.github/workflows/quality-gates.yml` — runs the new loader test.

Exact CI: Apps Script Quality Gates run **47523132864** on commit `d23f99828be0dc358b7fcac08843ef237c02af71` — **PASS**. The new loader suite reports 3/3 PASS; all subsequent AST, bundle-builder and existing regression steps also completed successfully. This is tooling/Node CI evidence; no Apps Script production module or business behavior changed.

The explicit-path runners remain intentionally explicit and must be updated as each source/test module moves. The shared loader is now ready for future nested source/QA directories, but no directories/files have been moved yet.


## 14. Manual classification of AST unresolved direct-call names

The 11 names reported as unresolved direct calls were inspected at their source call sites. They do **not** indicate missing production globals:

| Name | Classification | Source evidence |
|---|---|---|
| `String` | ECMAScript built-in | Used for value coercion throughout the source. |
| `Number` | ECMAScript built-in | Used for numeric coercion. |
| `isNaN` | ECMAScript built-in | Used for numeric validation. |
| `Boolean` | ECMAScript built-in | Used for boolean coercion. |
| `encodeURIComponent` | ECMAScript built-in | Used for URL encoding in updater code. |
| `assign` | Local function expression | `36_DI3_SupplyFullEdit.gs`, local row-field assignment helper in `di3BuildSupplyFullEditPlan_`. |
| `build` | Local callback parameter | `22_DI3_MenuAndFilterUtils.gs`, menu builder callback passed to `addMenu`/`subMenu`. |
| `callback` | Local callback parameter | `00_DI3_RuntimeServices.gs` lock wrapper and `19_DI3_WarehouseViews.gs` safe refresh callback. |
| `predicate` | Local predicate parameter | `24_DI3_IncrementalFifo.gs`, `di3DeleteStockAllocationRows_`. |
| `handler` | Local registry result | `27_DI3_OperationExecutor.gs`, handler selected from the operation-type registry and invoked after validation. |
| `makeId` | Injected function parameter | `56_DI3_SupplyCorrectionExecutionCore.gs`, deterministic ID factory passed into relation-plan construction. |

**Manual result:** all 11 unresolved names are explained by built-ins or local function values/parameters. No missing global production function was identified in this unresolved-name set. The AST analyzer could be improved to understand local function expressions, callback parameters and injected factories, but do not silence these findings with a broad allowlist.

## 15. Dynamic dispatch and mutable global-state classification

The AST reports 32 dynamic dispatch sites. Source inspection confirms that the architecture uses intentional dynamic invocation patterns that need explicit ownership contracts:

- FIFO projection hook registry: `DI3_FIFO_REPLAY_PROJECTION_HOOKS_[key](context)`.
- Order workspace projection hook registry: `DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_[key](context)`.
- Operation handler registry: `registry[operationType]`, validated as a function before invocation.
- Callback/predicate/factory parameters: `callback()`, `predicate(row)`, `build(menu)`, `handler(operationRecord, payload)`, `makeId()`.
- Built-in `.apply()` calls used to append arrays without changing element order.

These patterns are not automatically defects, but each registry must have a closed registration surface, stable keys, deterministic invocation order, error semantics and a test proving that unknown/missing handlers fail closed. The two projection hook registries currently sort keys before invocation; the operation registry validates the selected handler. A complete 32-site inventory and owner map remains an open M1 task.

Mutable global-state evidence:
- 103 top-level mutable global bindings were detected.
- Four global binding writes target `DI3_SCRIPT_LOCK_DEPTH_` (the lock re-entrancy depth counter).
- Two global object-member mutations are the FIFO and Order Workspace projection-hook registries.
- No mutable globals originate from QA or runtime probes in the production-only AST scan.

These writes appear intentional, but the lock counter and hook registries should be explicitly documented as the only permitted shared mutable state classes. Add a static regression check for any new global binding write or registry mutation.

The 79 member calls on global objects require a service-access inventory (Apps Script APIs vs built-ins vs project-owned globals) before strict layer rules can be enforced. The current AST confirms the count, not the architectural legitimacy of every call.


## 16. Top-level public-function candidates (declarations without trailing underscore)

The following list was extracted from the exact current 68 source blobs by selecting top-level `function name(...)` declarations whose names do not end in `_`. Under the current naming standard, these are **public global candidates**. This is not yet a final approved API contract: each item still needs classification as a stable cross-module facade, a menu/trigger entrypoint, an HtmlService RPC, an updater interface or an accidentally public helper.

| Module | Top-level public candidates |
|---|---|
| `00_DI3_AppConfig.gs` | `di3GetConfiguredTimeZone`, `di3GetScriptTimeZone` |
| `github_updater/00_DI3_GitHubStartup.gs` | `di3GitHubStartup` |
| `00_DI3_SchemaRegistry.gs` | `di3GetSpreadsheet` |
| `00_DI3_TimeZoneDiagnostics.gs` | `di3ShowTimeZoneConfiguration` |
| `application/catalog/maintenance/DI3_ProductDiameterRepair.gs` | `di3RepairDateCoercedProductDiameters` |
| `03_DI3_PackVariants.gs` | `di3GetOrCreatePackVariant` |
| `04_DI3_Setup.gs` | `setupDotsInventoryV3`, `di3SetupV3CatalogAndWarehouseWorkspaces` |
| `07_DI3_StockCore.gs` | `di3CreateProduct`, `di3GetProductFifoValuation`, `di3GetMovementFifoCost`, `di3GetMovementFinancialResult`, `di3GetInventoryValuationSummary`, `di3SuggestProductPricing`, `di3GetWarehouseDashboardData`, `di3GetProductFifoValuationHistory`, `di3PostManualStockMovement`, `di3RecoverPendingStockOperations` |
| `08_DI3_WarehouseManager.gs` | `di3RefreshWarehouseManagerValidations`, `di3WarehouseManagerOnEdit`, `di3WarehouseManagerOnOpen`, `di3ShowWarehouseSummary`, `di3SetupWarehouseManager`, `di3SubmitWarehouseManagerForm`, `di3CreateProductFromWarehouseManager`, `di3SetupWarehouseManagement`, `di3OpenWarehouseManagement`, `di3SubmitWarehouseManagementForm`, `di3RefreshWarehouseManagementValidations` |
| `10_DI3_ProductCatalog.gs` | `di3SetupProductsSheet`, `di3SetupProductFormSheet`, `di3RefreshProductFormValidations`, `di3OpenProductsSheet`, `di3OpenProductForm`, `di3NewProductForm`, `di3RefreshProductsSheet`, `di3LoadSelectedProductToForm`, `di3SaveProductForm`, `di3ProductCatalogOnEdit` |
| `10_DI3_ProductCatalogEntrypoints.gs` | `di3SaveNewProductForm` |
| `11_DI3_SupplyDomain.gs` | `di3SaveSupplyDraft`, `di3UpdateSupplyDraft`, `di3GetSupplyDraftSummary`, `di3PreviewSupplyForm`, `di3RefreshSupplyFormValidations`, `di3DiagnoseSupplyStageInputState`, `di3SetupSupplyForm`, `di3NewSupplyForm`, `di3PreviewSupplyDraft`, `di3LoadSelectedSupplyDraft`, `di3SupplyOnOpen`, `di3SetupCatalogAndSupply` |
| `12_DI3_SupplyReceiving.gs` | `di3ApplyNextSupplyStageFromForm`, `di3AdvanceSupplyStatus`, `di3ReceiveSupply`, `di3SendSelectedSupply`, `di3MarkSelectedSupplyAwaiting`, `di3ReceiveSelectedSupply`, `di3CancelSelectedSupply`, `di3SetupSupplyRegisterSheet`, `di3RefreshSupplyRegister` |
| `13_DI3_SupplyFormEvents.gs` | `di3SupplyFormOnEdit` |
| `14_DI3_SupplyFormLifecycle.gs` | `di3EndFullSupplyEditMode`, `di3CancelFullSupplyEditMode` |
| `15_DI3_OrderDomain.gs` | `di3CreateOrder` |
| `16_DI3_OrderWorkflow.gs` | `di3CreateHistoricalSale`, `di3AdvanceOrderStatus`, `di3GetOrderFinancialSummary` |
| `17_DI3_OrderWorkspace.gs` | `di3SetupDeliveryMethodsSheet`, `di3RefreshOrderFormValidations`, `di3SetupOrderForm`, `di3PreviewOrderForm`, `di3NewOrderForm`, `di3SaveOrderForm`, `di3SetupOrderRegister`, `di3RefreshOrderRegister`, `di3SetupOrderWorkspace`, `di3DispatchSelectedOrder`, `di3CompleteSelectedOrder`, `di3MarkSelectedOrderReturning`, `di3ReturnSelectedOrder`, `di3CancelSelectedOrder`, `di3SetupHistoricalSaleForm`, `di3RefreshHistoricalSaleFormValidations`, `di3PreviewHistoricalSaleForm`, `di3SaveHistoricalSaleForm` |
| `19_DI3_WarehouseViews.gs` | `di3SetupWarehouseDashboard`, `di3DiagnoseWarehouseDashboardChart`, `di3LogWarehouseDashboardChartDiagnostics`, `di3RefreshWarehouseDashboard`, `di3SetupStockJournalSheet`, `di3RefreshStockJournalFilters`, `di3RefreshStockJournal`, `di3ClearStockJournalFilters`, `di3WarehouseViewsOnEdit`, `di3RefreshWarehouseViews`, `di3OpenWarehouseDashboard`, `di3OpenStockJournal`, `di3OpenFifoHistorySheet` |
| `20_DI3_FifoHistoryWorkspace.gs` | `di3SetupFifoHistorySheet`, `di3RefreshFifoHistoryProductOptions`, `di3RefreshFifoHistorySheet` |
| `21_DI3_ReleaseDiagnostics.gs` | `di3RunInstallationDiagnostics`, `di3LogSheetGridReport` |
| `22_DI3_MenuAndFilterUtils.gs` | `di3OpenSupplyRegister`, `di3OpenOrderRegister`, `di3OpenHistoricalSaleForm` |
| `23_DI3_PeriodGuard.gs` | `di3CloseAccountingPeriod`, `di3ReopenAccountingPeriod`, `di3GetPeriodGuardStatus`, `di3ShowPeriodGuardStatus`, `di3PromptCloseAccountingPeriod`, `di3PromptReopenAccountingPeriod` |
| `24_DI3_IncrementalFifo.gs` | `di3ResolveQuarantinedFifoReplay`, `di3PromptResolveQuarantinedFifoReplay`, `di3RunFifoIntegrityCheck` |
| `24_DI3_FifoRebuildWorkspace.gs` | `di3RunFullFifoRebuild` |
| `application/events/26_DI3_EventDispatcher.gs` | `di3UnifiedOnEdit` |
| `27_DI3_OperationExecutor.gs` | `di3RequeueQuarantinedOperation`, `di3PromptRequeueQuarantinedOperation`, `di3ShowOperationRecoveryReport` |
| `27_DI3_OperationRecoveryCoordinator.gs` | `di3RecoverAllPendingOperations` |
| `28_DI3_InstallationPreflight.gs` | `di3DryRunInstallation`, `di3RunInstallationDryRun` |
| `29_DI3_SettingsRepository.gs` | `di3RefreshSettingsWorkspace`, `di3SetupSettingsWorkspace`, `di3SettingsOnEdit`, `di3OpenSettingsWorkspace` |
| `30_DI3_MoneyMigration.gs` | `di3RunMoneyMinorUnitsMigration` |
| `31_DI3_FinanceDashboard.gs` | `di3GetFinanceDashboardData`, `di3SetupFinanceDashboard`, `di3RefreshFinanceDashboardProductOptions`, `di3RefreshFinanceDashboard`, `di3OpenFinanceDashboard` |
| `32_DI3_BackupRestore.gs` | `di3CreateSpreadsheetBackup`, `di3CreateSpreadsheetBackupFromMenu`, `di3PruneSpreadsheetBackupsFromMenu`, `di3ShowSpreadsheetBackups`, `di3OpenSpreadsheetBackupFolder`, `di3RestoreSpreadsheetBackup`, `di3RepairInstallableTriggersAfterRestore`, `di3GetSpreadsheetBackupsForRestoreDialog`, `di3RestoreSpreadsheetBackupFromDialog`, `di3PromptRestoreSpreadsheetBackup`, `di3GetBackupFolder` |
| `33_DI3_SchemaVersioning.gs` | `di3GetSchemaVersion` |
| `34_DI3_HistoricalSupply.gs` | `di3StartHistoricalSupplyEntry`, `di3CommitHistoricalSupplyEntry`, `di3DiagnoseHistoricalSupplyMode` |
| `36_DI3_SupplyFullEdit.gs` | `di3AuditSupplyForFullEdit`, `di3EnableFullSupplyEditMode`, `di3PreviewFullSupplyEdit`, `di3RecalculateSupplyNumberInFullEdit`, `di3SaveFullSupplyEdit`, `di3DiagnoseFullSupplyEditMode` |
| `github_updater/43_DI3_GitHubApiClient.gs` | `di3NormalizeAppsScriptApiFileName`, `di3FetchGitHubRawBatch`, `di3FetchGitHubJson`, `di3GetGitHubSha256Hex`, `di3ValidateGitHubReleaseManifest`, `di3CompareUpdaterVersions`, `di3GetGitHubDeploymentConfig`, `di3IsSafeGitHubSourcePath`, `di3EncodeGitHubSourcePath`, `di3ValidateGitHubBranchName`, `di3FetchGitHubAsset` |
| `github_updater/43_DI3_GitHubDeploymentManager.gs` | `di3CheckGitHubRelease`, `di3GetGitHubInstallCompatibilityReport`, `di3GetLatestGitHubReleaseManifest`, `di3GetAppsScriptProjectContent` |
| `github_updater/43_DI3_GitHubBranchSelector.gs` | `di3SelectGitHubSourceBranch`, `di3ClearGitHubSourceBranchSelection`, `di3GetSelectedGitHubBranchSelection`, `di3GetSelectedGitHubBranch`, `di3AssertGitHubBranchHeadUnchanged`, `di3GetGitHubSourceLabel`, `di3GetGitHubBranchMetadata`, `di3GetGitHubBranchManifest`, `di3BuildGitHubBranchTreeDiff` |
| `github_updater/43_DI3_GitHubSourceBackup.gs` | `di3VerifyAppsScriptSourceBackupEnvelope`, `di3CreateAppsScriptSourceBackup`, `di3MarkSourceBackupInstallSucceeded`, `di3PruneSuccessfulInstallSourceBackups`, `di3ShowSourceBackupManagement`, `di3CreateAppsScriptSourceBackupFromMenu` |
| `github_updater/43_DI3_GitHubSourceFingerprint.gs` | `di3AppsScriptFilesFingerprint` |
| `github_updater/44_DI3_GitHubInstallPreview.gs` | `di3PrepareGitHubInstallPreview`, `di3PrepareGitHubInstallPreviewFromMenu` |
| `github_updater/45_DI3_GitHubConfirmedInstaller.gs` | `di3ReadAndVerifyInstallBackup`, `di3AssertAppsScriptContentMatches`, `di3UpdateAppsScriptProjectContent`, `di3InstallLatestGitHubReleaseWithConfirmation`, `di3InstallLatestGitHubReleaseFromMenu` |
| `github_updater/46_DI3_GitHubCodeRollback.gs` | `di3RollbackAppsScriptCodeWithConfirmation`, `di3RollbackAppsScriptCodeFromMenu` |
| `github_updater/47_DI3_GitHubTokenSettings.gs` | `di3SetGitHubTokenFromMenu`, `di3ShowGitHubTokenStatusFromMenu`, `di3CheckGitHubTokenAccessFromMenu`, `di3DeleteGitHubTokenFromMenu` |
| `github_updater/48_DI3_GitHubDiagnostics.gs` | `di3CheckAppsScriptApiAccessFromMenu` |
| `48_DI3_SupplyCorrection.gs` | `di3AuditSupplyCorrectionSource` |
| `58_DI3_SupplyCorrectionOperation.gs` | `di3PreviewSupplyCorrection`, `di3CorrectReceivedSupply` |

Modules without a top-level public declaration in this extraction (their current top-level functions are all underscore-suffixed or their contents are constants) are: `00_DI3_DateCore.gs`, `00_DI3_DateTimeCore.gs`, `00_DI3_RuntimeServices.gs`, `00_DI3_CryptoServices.gs`, `00_DI3_SchemaDefinitions.gs`, `00_DI3_OperationState.gs`, `01_DI3_ProductIdentity.gs`, `06_DI3_FifoReplayCore.gs`, `06_DI3_FifoReplayHooks.gs`, `15_DI3_OrderWorkspaceHooks.gs`, `25_DI3_TriggerLifecycle.gs`, `30_DI3_MoneyMathCore.gs`, `30_DI3_MoneyCore.gs`, `50_DI3_SupplyCorrectionRelations.gs`, `52_DI3_SupplyCorrectionFifoPreview.gs`, `54_DI3_SupplyCorrectionFifoIntegration.gs`, `56_DI3_SupplyCorrectionExecutionCore.gs` and `59_DI3_SupplyCorrectionPackVariantProjection.gs`.

The 90 AST callback references resolve to global symbols, but this candidate list still needs a three-way classification:
1. stable module API used by another module;
2. external entrypoint (menu, trigger, public Apps Script/editor invocation, HTML RPC);
3. accidentally public helper that should become underscore-private or move behind a smaller facade.

Do not bulk-rename public candidates to underscore or rename entrypoints. First map callers and menu/trigger/RPC strings, then freeze a compatibility table for each bounded migration slice.


## 17. Callback, trigger, operation-handler and HtmlService RPC ownership

The AST report's **90 callback references** are resolved. Source inspection identifies 88 menu-item handlers in `22_DI3_MenuAndFilterUtils.gs` and two installable-trigger handler strings:

- Menu handlers: **88** `addItem(label, handlerName)` string references. All 88 names are present as top-level public function candidates in the current source inventory.
- Installable onEdit trigger: `ScriptApp.newTrigger("di3UnifiedOnEdit")` in `25_DI3_TriggerLifecycle.gs`.
- Installable onOpen trigger: `ScriptApp.newTrigger("di3SupplyOnOpen")` in `08_DI3_WarehouseManager.gs`.
- Managed edit-handler compatibility list: `di3UnifiedOnEdit`, `di3WarehouseManagerOnEdit`, `di3ProductCatalogOnEdit`, `di3SupplyFormOnEdit`, `di3WarehouseViewsOnEdit`. The unified dispatcher routes to the four specialized workspace handlers by sheet name.

All seven operation registry handlers resolve:

| Operation type | Handler | Current owner module |
|---|---|---|
| `MANUAL_STOCK_MOVEMENT` | `di3ApplyManualStockOperation_` | `07_DI3_StockCore.gs` |
| `SUPPLY_RECEIVE` | `di3ApplySupplyReceiptOperation_` | `12_DI3_SupplyReceiving.gs` |
| `SUPPLY_CORRECTION` | `di3ApplySupplyCorrectionOperation_` | `58_DI3_SupplyCorrectionOperation.gs` |
| `SUPPLY_DOCUMENT_EDIT` | `di3ApplySupplyDocumentEditOperation_` | `36_DI3_SupplyFullEdit.gs` |
| `ORDER_DISPATCH` | `di3ApplyOrderDispatchOperation_` | `16_DI3_OrderWorkflow.gs` |
| `ORDER_RETURN` | `di3ApplyOrderReturnOperation_` | `16_DI3_OrderWorkflow.gs` |
| `ORDER_CREATE` | `di3ApplyOrderCreateOperation_` | `15_DI3_OrderDomain.gs` |

Both embedded HtmlService RPC calls are in `32_DI3_BackupRestore.gs` and resolve to functions in the same module:
- `di3GetSpreadsheetBackupsForRestoreDialog()` — read/prepare the verified backup list for the restore dialog.
- `di3RestoreSpreadsheetBackupFromDialog(fileId)` — perform the explicit confirmed restore into a new spreadsheet.

This closes reference resolution and owner-module mapping for the callback/trigger/operation/RPC surfaces. It does **not** yet decide whether every one of the 88 menu functions should remain a public facade or whether some UI commands should be thin entrypoints delegating to application use cases. That ownership/design review remains open.


## 18. AST-verified cross-module private-helper debt

The analyzer now reports direct calls to underscore-suffixed functions across production module boundaries. Quality Gates run **#47525235710**, commit `a53f8178a81733b6ff63d17b3f87209ede8e2ae7`, passed after this analyzer enhancement.

| Metric | Current result |
|---|---:|
| Cross-module private-helper call edges | **1,754** |
| Distinct private helper functions called cross-module | **204** |
| Caller modules | **47 / 67** |
| Distinct caller → owner file pairs | **303** |

This confirms the private-helper issue is not a few isolated exceptions: 47 production modules call implementation functions owned by other files. The acyclic dependency graph therefore still has substantial API-boundary debt.

Top private helper targets:

| Private helper | Cross-module direct calls |
|---|---:|
| `di3GetSpreadsheet_` | 148 |
| `di3ReadTableValues_` | 87 |
| `di3GetSheetOrThrow_` | 86 |
| `di3ReadRowsByColumnValues_` | 70 |
| `di3AppendTableRows_` | 49 |
| `di3MoneyFromMinorUnits_` | 41 |
| `di3ReadRowsByColumnValue_` | 41 |
| `di3WithLock_` | 38 |
| `di3ToMillis_` | 37 |
| `di3MakeUuid_` | 36 |
| `di3GetSupplyById_` | 35 |
| `di3ToDate_` | 35 |
| `di3NormalizeSupplyStatus_` | 32 |
| `di3GetConfiguredTimeZone_` | 31 |
| `di3BuildFifoFingerprint_` | 30 |
| `di3CompactSheet_` | 28 |
| `di3MoneyToMinorUnits_` | 27 |
| `di3NormalizeText_` | 27 |
| `di3GetAppMetaValue_` | 24 |
| `di3ToCents_` | 22 |

Top caller → owner file pairs:

| Caller → owner | Calls |
|---|---:|
| IncrementalFifo → SchemaRegistry | 78 |
| SupplyFullEdit → SupplyDomain | 53 |
| SupplyCorrectionOperation → SchemaRegistry | 45 |
| OrderWorkspace → RuntimeServices | 41 |
| ProductCatalog → RuntimeServices | 37 |
| SupplyReceiving → SupplyDomain | 33 |
| OrderWorkflow → SchemaRegistry | 32 |
| IncrementalFifo → SupplyCorrectionFifoIntegration | 32 |
| WarehouseViews → RuntimeServices | 31 |
| SupplyReceiving → RuntimeServices | 30 |
| HistoricalSupply → SupplyDomain | 29 |
| StockCore → SchemaRegistry | 27 |
| SchemaRegistry → RuntimeServices | 26 |
| IncrementalFifo → FifoReplayCore | 26 |
| OperationExecutor → SchemaRegistry | 26 |
| SupplyDomain → RuntimeServices | 24 |
| SettingsRepository → RuntimeServices | 24 |
| StockCore → MoneyMathCore | 23 |
| IncrementalFifo → RuntimeServices | 22 |
| SupplyReceiving → SchemaRegistry | 20 |

The analyzer report stores every direct call edge, caller function, target function, source path and line. The first 30 sites are printed in the CI log; the complete `crossModulePrivateCalls` array is included in the uploaded AST JSON artifact.

### Interpretation and remediation

- Infrastructure is not the only issue: pure DateCore/MoneyMathCore/ProductIdentity/FifoReplayCore helpers and SupplyDomain policy functions are also called across module boundaries while marked private.
- Do not simply remove underscores from all 204 functions. Some should become explicit stable APIs; some should move into a shared owner module; some callers should be rewritten to consume a higher-level application/domain contract.
- Establish a warning-only baseline now. After each bounded slice, the count must decrease and no new cross-module private calls may be introduced. Once the count reaches zero, promote the check to a failing quality gate.
- Prioritize by call count and fan-out: RuntimeServices/SchemaRegistry, MoneyMathCore/DateCore, SupplyDomain, SupplyRepository and FIFO correction overlay.

M1 remains PARTIAL. The analyzer now gives an exact measurable baseline, but the 1,754 call sites still need owner-by-owner classification and migration.


### Latest AST schema-v3 verification

The AST analyzer's report schema was versioned to `v3` to include the complete cross-module private-helper edge list and hotspot summaries. Quality Gates run **#47525405140** on commit `5f37b0817c00bcb5655c51426625f9f27aebea67` and Package Build run **#47525405106** both passed. The v3 report reproduces the same baseline: **1,754** private-helper edges, 204 target functions, 47 caller modules and 303 file pairs; production SCC count remains zero. The full `crossModulePrivateCalls` array is now present in the uploaded AST JSON artifact.


## DateCore API migration checkpoint — 2026-12-05

**Verified source HEAD:** `317e6fe6dd30508a62b29fe48e895c5bfbbe009d`  
**Scope:** S1a public DateCore facade and cross-module caller migration.

The public API is now implemented and adopted by all 17 production caller modules:

- `di3ToDate(value, fieldName)` is the strict conversion facade; invalid values throw using the existing field-specific validation message.
- `di3ToMillis(value)` is the tolerant conversion facade; invalid values retain the established `0` sentinel.
- The original `di3ToDate_` and `di3ToMillis_` implementations remain in DateCore as the single implementation and compatibility seam.
- Existing test monkey-patches of the private helpers in `18_DI3_OrderTests.gs` remain intact.

All 72 cross-module private calls to these two helpers have been replaced. The current AST artifact for this HEAD reports:

| Metric | Before S1a | After S1a |
|---|---:|---:|
| Cross-module private call edges | 1,754 | 1,682 |
| Private helper targets | 204 | 202 |
| Caller modules | 47 | 47 |
| File pairs | 303 | 286 |
| Duplicate global names | 0 | 0 |
| Parse errors | 0 | 0 |
| Production dependency SCCs | 0 | 0 |

No production files were moved and the source manifest/order were not changed. Quality Gates, Package Build and Release Pipeline all passed on the exact source HEAD. This closes S1a at source/CI level; Apps Script runtime acceptance remains separate.

**S1b result:** DateCore now resides at `src/apps_script/core/dates/00_DI3_DateCore.gs`. The manifest path remains at order position 2; all seven explicit-path runners were updated. The source blob SHA is unchanged. The production bundle differs only in the two source-provenance marker lines that record the new path; after removing those path marker lines, the complete bundle content is byte-identical to the pre-move bundle. Quality Gates, Package Build and Release Pipeline pass on the move commit. No further physical move is authorized by this checkpoint.



## RuntimeServices sheet-layout API migration checkpoint — 2026-12-05

**Verified source/test HEAD:** `36292d674addfd858ba9c0e8f6dedcf1023c477d`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

The four sheet-layout helpers now have public RuntimeServices facades: `di3CompactSheet(sheet, minimumRows, minimumColumns)`, `di3EnsureSheetCapacity(sheet, requiredRows, requiredColumns)`, `di3SetFrozenRowsSafely(sheet, requestedRows)` and `di3PrepareNewSheet(sheet, minimumRows, minimumColumns)`. All 85 cross-module calls across 12 production callers were migrated. Private implementations remain unchanged; their internal calls remain private, and Grid Safety runtime probes continue to exercise the low-level implementations directly. Core Foundation tests verify facade delegation and argument/result preservation.

Fresh AST totals: **1,289** cross-module private call edges, **194** helper targets, **44** caller modules and **257** file pairs. This is a cumulative reduction of **465** edges from the original 1,754 baseline. Duplicate global names, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules are still present.

RuntimeServices now owns only **23** cross-module private calls to two remaining helpers: `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11), across 12 caller modules. SchemaRegistry remains at 403 edges / 22 helpers / 34 callers. The four migrated sheet-layout helpers have zero cross-module private calls.

The next bounded RuntimeServices candidates are actor identity and DocumentProperties. Treat them as separate contracts; do not combine them into a single generic adapter migration.



## RuntimeServices actor identity API checkpoint — 2026-12-05

**Verified source/test HEAD:** `df0669bc53515699c0593299f61776389a73e21e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added the public `di3GetActorEmail()` facade over the unchanged `di3GetActorEmail_()` implementation and migrated all 12 cross-module calls across nine production callers. The accessor still returns the active user's email string and retains the existing empty-string behavior when identity is unavailable. Test monkey-patches of the private implementation in StockCore/System Safety tests remain valid; static source expectations now assert the public accessor at cross-module call sites.

Fresh AST totals: **1,277** cross-module private call edges, **193** helper targets, **44** caller modules and **248** file pairs. Cumulative reduction from the original 1,754 baseline: **477** calls. Zero duplicate global names, parse errors, unresolved callback references and production SCCs; all 67 production modules remain present.

RuntimeServices now has only **11** cross-module private calls to one remaining helper: `di3DocumentProperties_`. The actor identity helper has zero cross-module private calls. Next, evaluate DocumentProperties as a separate platform adapter contract.



## RuntimeServices boundary closure — DocumentProperties API (2026-12-05)

**Verified source/test HEAD:** `c43acc46397cc1f7c009a79cf448d33b01041f32`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added public `di3DocumentProperties()` over the unchanged `di3DocumentProperties_()` implementation and migrated all 11 cross-module calls across three production callers (SchemaRegistry, ProductCatalog and OrderWorkspace). The availability guard and actionable error text remain in the private implementation; Core Foundation tests verify wrapper delegation.

Fresh AST totals: **1,266** cross-module private call edges, **192** helper targets, **44** caller modules and **245** file pairs. Cumulative reduction from the original 1,754 baseline: **488** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

**RuntimeServices now has zero cross-module private calls.** Its cross-module platform boundary is closed for the currently inventoried helper set. SchemaRegistry remains at 403 edges / 22 helpers / 34 callers and is the next major ownership hotspot.



## SchemaRegistry S3a — public table-read API (2026-12-05)

**Verified source/test HEAD:** `2fe4e6d694ea5069278316b02ae562a25702d5e3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3ReadTableValues(sheetName)` as the public SchemaRegistry facade over `di3ReadTableValues_(sheetName)`. All 87 cross-module calls across 21 production callers now use the public API. The private implementation remains unchanged, and same-module composition inside SchemaRegistry remains private. Existing test monkey-patches of `di3ReadTableValues_` remain effective through the wrapper. Three runtime probes were also switched to the public API.

Fresh AST totals: **1,179** cross-module private call edges, **191** helper targets, **44** caller modules and **244** file pairs. Cumulative reduction from the original 1,754 baseline: **575** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **316** cross-module private calls / **21** helper targets / **33** caller modules. RuntimeServices remains closed at zero cross-module private calls. Next SchemaRegistry candidates should be reviewed independently by read/query versus write/mutation contract; the next highest fan-out is `di3ReadRowsByColumnValues_` (70 calls).



## SchemaRegistry S3b — public multi-key row-read API (2026-12-05)

**Verified source/test HEAD:** `2fdb6af4fe768a9e0a0d28a9226b627fea182424`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3ReadRowsByColumnValues(sheetName, columnIndexZeroBased, values)` as the public SchemaRegistry facade over `di3ReadRowsByColumnValues_`. All 70 cross-module calls across 14 production callers now use the public API. The private implementation retains its input validation, empty/duplicate key handling, single-key delegation, grouped contiguous reads and physical row-number results. Same-module calls remain private; existing monkey-patches in focused tests remain effective. The C08 read probe now requires the public facade.

Fresh AST totals: **1,109** cross-module private call edges, **190** helper targets, **44** caller modules and **243** file pairs. Cumulative reduction from the original 1,754 baseline: **645** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **246** cross-module private calls / **20** helper targets / **32** caller modules. RuntimeServices remains closed at zero. The next read candidate is the single-key lookup `di3ReadRowsByColumnValue_` (41 calls); keep it separate from append/update mutations.



## SchemaRegistry S3c — public single-key row-read API (2026-12-05)

**Verified source/test HEAD:** `96ff626689a7d2e5613299a9067a98b19f43bbe7`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3ReadRowsByColumnValue(sheetName, columnIndexZeroBased, value)` as the public SchemaRegistry facade over `di3ReadRowsByColumnValue_`. All 41 cross-module calls across 10 production callers now use the public API. The private implementation retains schema/index validation, empty-value handling, exact string matching, TextFinder options, fallback reading, row-number filtering and contiguous full-row reads. Same-module delegation from the multi-key reader remains private; existing test monkey-patches remain effective. Three runtime probes now use the public single-key API.

Fresh AST totals: **1,068** cross-module private call edges, **189** helper targets, **44** caller modules and **243** file pairs. Cumulative reduction from the original 1,754 baseline: **686** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **205** cross-module private calls / **19** helper targets / **32** caller modules. RuntimeServices remains closed at zero. Next SchemaRegistry candidates include append rows (49 calls), app metadata read (24) and core schema ensure (20); treat write and schema-bootstrap behavior as separate contracts.



## SchemaRegistry S3d — public append-rows API (2026-12-05)

**Verified source/test HEAD:** `0b9d1acd743088b0ae9c775ad5988271fcbe1fb6`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3AppendTableRows(sheetName, rows)` as the public SchemaRegistry facade over `di3AppendTableRows_`. All 49 cross-module calls across 16 production callers now use the public API. The private implementation retains empty-input return (0), schema-width validation, sheet-capacity preparation, Products public-code text formatting, batched setValues write and rows.length return. Existing private-helper monkey-patches and fault-injection probes remain effective through the wrapper. Static source checks in Supply Full Edit and System Safety now assert the public API or explicitly cover both names where appropriate.

Fresh AST totals: **1,019** cross-module private call edges, **188** helper targets, **44** caller modules and **241** file pairs. Cumulative reduction from the original 1,754 baseline: **735** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **156** cross-module private calls / **18** helper targets / **30** caller modules. RuntimeServices remains closed at zero. Next candidates include `di3GetAppMetaValue_` (24 calls) and `di3EnsureCoreFoundationSchemas_` (20 calls); metadata access and schema bootstrap remain distinct contracts.



## SchemaRegistry S3e — public AppMeta read/write APIs (2026-12-05)

**Verified source/test HEAD:** `05a961e40d6026f8f334295b6655a3ffea0f2c62`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3GetAppMetaValue(key)` and `di3SetAppMetaValue(key, value)` as public facades over the existing private AppMeta helpers. All 39 cross-module calls (24 reads + 15 writes) across eight production callers now use the public APIs. The getter retains `null` for missing keys; the setter retains update-or-append behavior, timestamp updates and its physical row-number return. Same-module calls to the private single-key reader and append writer remain private. Existing private-helper test monkey-patches remain effective.

Fresh AST totals: **980** cross-module private call edges, **186** helper targets, **44** caller modules and **239** file pairs. Cumulative reduction from the original 1,754 baseline: **774** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **117** cross-module private calls / **16** helper targets / **28** caller modules. RuntimeServices remains closed at zero. Next highest SchemaRegistry target is `di3EnsureCoreFoundationSchemas_` (20 calls across 13 callers).



## SchemaRegistry S3f — public core-schema ensure API (2026-12-05)

**Verified source/test HEAD:** `98749feb72dcbe7f9d0a702bbe23d448c3ec64a0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3EnsureCoreFoundationSchemas(allowPlannedSchemaMigrations)` as the public facade over `di3EnsureCoreFoundationSchemas_`. All 20 cross-module calls across 13 production callers now use the public API. The optional migration authorization is passed through unchanged: only explicit `true` enables the validated setup/migration path; omitted/false values preserve ordinary initialization without silently migrating an existing workbook. The private implementation retains schema validation, blank-sheet initialization, additive repair, formatting and compaction behavior. Core Foundation tests verify both `true` and omitted argument delegation.

Fresh AST totals: **960** cross-module private call edges, **185** helper targets, **44** caller modules and **233** file pairs. Cumulative reduction from the original 1,754 baseline: **794** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **97** cross-module private calls / **15** helper targets / **22** caller modules. RuntimeServices remains closed at zero. Remaining SchemaRegistry helpers are lower-fan-out repository utilities; next candidates include first-column lookup (15), contiguous row updates (13) and preflight body detection (13), which should remain separate read/write contracts.



## SchemaRegistry S3g — public first-column lookup API (2026-12-05)

**Verified source/test HEAD:** `807d02ef390b65e45e9d0e44356d159fde6c0373`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3FindRowByFirstColumn(sheetName, key)` as the public facade over `di3FindRowByFirstColumn_`. All 15 cross-module calls across six production callers now use the public API. The private implementation continues to delegate to the single-key repository reader and preserves the existing row object/physical row-number result. Existing private-helper test monkey-patches remain effective. The C04 runtime probe and Supply Correction's SC-01 static source expectation now use the public facade. Corrected the stale implementation comment that incorrectly described this lookup as UUID generation.

Fresh AST totals: **945** cross-module private call edges, **184** helper targets, **44** caller modules and **231** file pairs. Cumulative reduction from the original 1,754 baseline: **809** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **82** cross-module private calls / **14** helper targets / **20** caller modules. RuntimeServices remains closed at zero. Next candidates include contiguous row updates (13 calls), preflight body detection (13), header normalization (10) and form-request token helpers (9).



## SchemaRegistry S3h — public contiguous row-update API (2026-12-05)

**Verified source/test HEAD:** `8131f50390085062d36003e8c8b215455f6a3186`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3ApplyContiguousRowUpdates(sheetName, updates)` as the public facade over `di3ApplyContiguousRowUpdates_`. All 13 cross-module calls across eight production callers now use the public API. The private implementation retains empty-input return (0), schema-width validation, ascending row sort, contiguous grouping, one setValues call per group, Products public-code text formatting and sorted update-count return. Same-module implementation details remain private. Core Foundation delegation tests and Catalog/Supply Full Edit static checks now target the public facade.

Fresh AST totals: **932** cross-module private call edges, **183** helper targets, **44** caller modules and **228** file pairs. Cumulative reduction from the original 1,754 baseline: **822** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **69** cross-module private calls / **13** helper targets / **17** caller modules. RuntimeServices remains closed at zero. Next candidates include preflight body detection (13), header normalization (10), form-request token helpers (9) and single-column read helpers (8 each).



## SchemaRegistry S3i — public preflight body-detection API (2026-12-05)

**Verified source/test HEAD:** `807037349f2cc7f8a70537821bd4da6e93d58257`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3PreflightHasBodyValues(sheet, startColumn, width)` as the public facade over `di3PreflightHasBodyValues_`. All 13 cross-module calls across six production callers now use the public API. The private implementation retains the exact read contract: clamp requested width to available columns, return false when there are no body rows/available columns, read raw body values, and return true only when at least one cell is neither empty string nor null. Core Foundation tests verify sheet/column/width forwarding and result preservation.

Fresh AST totals: **919** cross-module private call edges, **182** helper targets, **44** caller modules and **228** file pairs. Cumulative reduction from the original 1,754 baseline: **835** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **56** cross-module private calls / **12** helper targets / **17** caller modules. RuntimeServices remains closed at zero. Next candidates include header normalization (10), form-request token helpers (9), single-row reads (8) and column-value lookup (8).



## SchemaRegistry S3j — public header normalization API (2026-12-05)

**Verified source/test HEAD:** `c2ece104662aca92a60391b339425999074827ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3NormalizeHeader(value)` as the public facade over `di3NormalizeHeader_`. All 10 cross-module calls across three production callers now use the public API. The private implementation retains its exact behavior: nullish input becomes an empty string, then leading/trailing whitespace is trimmed and internal whitespace runs collapse to one space. Core Foundation tests verify delegation and result preservation.

Fresh AST totals: **909** cross-module private call edges, **181** helper targets, **44** caller modules and **226** file pairs. Cumulative reduction from the original 1,754 baseline: **845** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **46** cross-module private calls / **11** helper targets / **15** caller modules. RuntimeServices remains closed at zero. Next candidates include form-request token lifecycle helpers (9 + 4 + 2 calls) and single-row repository reads (8 calls each).



## SchemaRegistry S3k — public form-request token lifecycle APIs (2026-12-05)

**Verified source/test HEAD:** `114710a67ea707060d81e0088c729acab6a1e092`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added public facades `di3GetFormRequestToken(formKey)`, `di3RotateFormRequestToken(formKey)` and `di3AdoptLegacyFormRequestToken(formKey, sheet, legacyCellA1)`. All 15 cross-module calls (9 get, 4 rotate, 2 adopt) across the two form-workspace callers now use the public APIs. The private implementations retain uppercase key normalization, DocumentProperties storage, UUID generation, existing-token reuse, explicit rotation, legacy hidden-cell adoption/clearing and return-token behavior. The adopt implementation's internal call to the private getter remains private. Core Foundation tests verify all three wrappers' argument/result forwarding.

Fresh AST totals: **894** cross-module private call edges, **178** helper targets, **44** caller modules and **226** file pairs. Cumulative reduction from the original 1,754 baseline: **860** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SchemaRegistry now owns **31** cross-module private calls / **8** helper targets / **15** caller modules. RuntimeServices remains closed at zero. Next high-fan-out candidates include money conversion (41 calls) and configured timezone access (31 calls); timezone accessor work is particularly relevant to the centralized regional-time configuration.



## S3l — configured and script timezone public APIs (2026-12-06)

**Verified source/test HEAD:** `4dddbe6e9c70320c385cc3fe507b57924cd4dde4`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

The AppConfig module now exposes `di3GetConfiguredTimeZone()` and `di3GetScriptTimeZone()` as the cross-module timezone accessors. All 31 calls to `di3GetConfiguredTimeZone_` across 16 production callers were migrated, followed by the two remaining calls to `di3GetScriptTimeZone_` across two callers. The configured accessor preserves strict IANA validation and the actionable missing/invalid configuration errors; the script accessor preserves best-effort Session lookup and its empty-string fallback. Core Foundation tests cover delegation for both APIs.

AST after the configured-timezone slice: 863 cross-module private call edges / 177 targets / 41 callers / 212 pairs. After completing script-timezone callers and the subsequent money conversion slice, the latest verified AST is recorded below.

## S4a — MoneyMathCore minor-unit-to-decimal API (2026-12-06)

**Verified source/test HEAD:** `742defb12dd9b1cedbfd4836a94dbc62acf95501`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3MoneyFromMinorUnits(minorUnits)` as the public MoneyMathCore facade over `di3MoneyFromMinorUnits_`. All 41 cross-module calls across eight production callers now use the public API. The private implementation retains safe-integer validation, the existing Russian validation error and division by the configured minor-unit scale. The same-module call from `di3MoneyRound_` remains private; existing direct private-helper tests remain available. Core Foundation tests verify argument/result delegation.

Fresh AST totals: **820** cross-module private call edges, **175** helper targets, **40** caller modules and **210** file pairs. Cumulative reduction from the original 1,754 baseline: **934** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

Owner totals: SchemaRegistry **31 / 8 / 15** (calls / helpers / callers); RuntimeServices **0 / 0 / 0**; AppConfig **0 / 0 / 0**; MoneyMathCore **52** remaining cross-module private calls. The next MoneyMathCore candidate is `di3MoneyToMinorUnits_` (27 calls); keep its rounding/validation contract separate from conversion back to decimal.



## S4b — MoneyMathCore decimal-to-minor-unit API (2026-12-06)

**Verified source/test HEAD:** `64c36065e8653cca598d81553f1ee53a75750836`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3MoneyToMinorUnits(value, fieldName, allowNegative)` as the public MoneyMathCore facade over `di3MoneyToMinorUnits_`. All 27 cross-module calls across ten production callers now use the public API. The private implementation retains Number coercion, field-specific validation, negative-value policy, decimal half-up rounding (including sign-aware negative halves), precision-noise normalization and safe-integer overflow rejection. Same-module money rounding remains private; direct private-helper behavior tests remain intact. Core Foundation tests verify all three arguments and the result.

Fresh AST totals: **793** cross-module private call edges, **174** helper targets, **40** caller modules and **207** file pairs. Cumulative reduction from the original 1,754 baseline: **961** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

Owner totals: SchemaRegistry **31 / 8 / 15**; RuntimeServices **0 / 0 / 0**; AppConfig **0 / 0 / 0**; MoneyMathCore **25** remaining cross-module private calls. The remaining MoneyMathCore targets are cost/rounding helpers; inspect their domain contracts individually rather than creating a broad facade surface.



## S4c — MoneyMathCore FIFO cost and rounding API closure (2026-12-06)

**Verified source/test HEAD:** `722fc7e80bcc19820ce531600a78016fdab6154b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added public facades `di3MoneyGetAllocationCostMinor(allocationRow)`, `di3MoneyAllocateLotCostMinor(totalMinor, initialQuantity, consumedBefore, takeQuantity)`, `di3MoneyRound(value)`, `di3MoneyGetLotRemainingCostMinor(lotRow, remainingQuantity)` and `di3MoneyRoundRatioToInteger(totalMinor, numerator, denominator)`. Together with S4a/S4b and the FIFO lot-total-cost facade, all 25 remaining cross-module calls owned by MoneyMathCore are now routed through public APIs. The private implementations and same-module composition remain unchanged. Core Foundation tests cover argument/result delegation; existing direct private-helper behavior tests remain intact.

Fresh AST totals: **768** cross-module private call edges, **168** helper targets, **39** caller modules and **196** file pairs. Cumulative reduction from the original 1,754 baseline: **986** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

MoneyMathCore now has **zero cross-module private calls**. RuntimeServices and AppConfig also remain at zero. SchemaRegistry remains at 31 calls / 8 helpers / 15 callers. The next largest repository-owned candidate is `di3GetSupplyById_` (35 calls), which belongs to SupplyRepository and should be assessed as a narrow record lookup API.



## S5a — SupplyRepository public supply lookup API (2026-12-06)

**Verified source/test HEAD:** `bea2c738e40c3c15ac185bfbaaa38a1ad9f5664a`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3GetSupplyById(supplyId)` as the public SupplyRepository facade over `di3GetSupplyById_`. All 35 cross-module calls across seven production callers now use the public API. The private implementation retains the registered-table lookup, `null` result for a missing ID, schema-header-to-record mapping and physical `row_number` metadata. Core Foundation tests verify ID/result delegation; focused Supply Full Edit tests retain private-helper monkey-patching and now assert the public call at the production source boundary. Two runtime probes were migrated.

Fresh AST totals: **733** cross-module private call edges, **167** helper targets, **39** caller modules and **189** file pairs. Cumulative reduction from the original 1,754 baseline: **1,021** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SupplyRepository now has zero cross-module private calls. MoneyMathCore, RuntimeServices and AppConfig remain at zero. SchemaRegistry remains at 31 calls / 8 helpers / 15 callers. The next bounded supply-domain slice is the status-label/normalization pair: `di3GetSupplyStatusLabel_` (17) and `di3NormalizeSupplyStatus_` (32).



## S5b — SupplyDomain public status APIs (2026-12-06)

**Verified source/test HEAD:** `a20ae4a3e650da964ff818144f733254bd084d5e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3GetSupplyStatusLabel(status)` and `di3NormalizeSupplyStatus(status)` as public SupplyDomain facades. All 49 cross-module calls were migrated across six production callers: 17 status-label calls and 32 status-normalization calls. The private implementations preserve the distinction between user-facing labels (e.g. «Оформлена», «Отправлена», «Получена») and stable stored values (`Создан`, `Отправлен`, `Доставлен`, etc.); the internal normalization-to-label call remains private. Core Foundation tests verify both wrappers; existing direct private behavior tests and test monkey-patches remain intact.

Fresh AST totals: **684** cross-module private call edges, **165** helper targets, **39** caller modules and **188** file pairs. Cumulative reduction from the original 1,754 baseline: **1,070** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SupplyDomain now owns **91** cross-module private calls / **21** helper targets / **7** caller modules. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. SchemaRegistry remains at 31 calls / 8 helpers / 15 callers. Next SupplyDomain candidate: `di3ToCents_` (22 calls across two callers), a narrow non-negative currency conversion adapter.



## S5c — SupplyDomain public currency adapter (2026-12-06)

**Verified source/test HEAD:** `75bf3ba279fde057bd83f900c0e63b1b2c18f27b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3ToCents(value, fieldName)` as the public SupplyDomain facade over `di3ToCents_`. All 22 cross-module calls across two production callers now use the public API. The private adapter retains its default field label (`Сумма`) and non-negative-only policy while delegating conversion to MoneyMathCore. Core Foundation tests verify argument/result forwarding.

Fresh AST totals: **662** cross-module private call edges, **164** helper targets, **39** caller modules and **188** file pairs. Cumulative reduction from the original 1,754 baseline: **1,092** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

SupplyDomain now owns **69** cross-module private calls / **20** helper targets / **7** caller modules. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. SchemaRegistry remains at 31 calls / 8 helpers / 15 callers. Next highest-fan-out candidates are `di3BuildFifoFingerprint_` (30 calls across four callers) and `di3NormalizeText_` (27 calls across ten callers).



## S5d — FifoReplayCore public fingerprint API (2026-12-06)

**Verified source/test HEAD:** `1b6f6b5a9661e6d59aa9b4caebe661f6ca9a29e2`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3BuildFifoFingerprint(value)` as the public FifoReplayCore facade over `di3BuildFifoFingerprint_`. All 30 cross-module calls across four production callers now use the public API. The private implementation retains its availability guard and delegates to the canonical manual-operation payload hash; the test monkey-patch seam remains unchanged. Core Foundation tests verify argument/result forwarding, and existing direct private-helper tests remain intact.

## S5e — ProductIdentity public text normalization API (2026-12-06)

**Verified source/test HEAD:** `6af4a5a6bef21e34f786f8f17ce85f39bbccb3ed`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3NormalizeText(value)` as the public ProductIdentity facade over `di3NormalizeText_`. All 27 cross-module calls across ten production callers now use the public API. The private implementation retains nullish-to-empty conversion, String coercion, NFKC Unicode normalization when supported, trimming and whitespace-run collapse. Same-module ProductIdentity composition and private-helper test monkey-patches remain intact. Core Foundation tests verify delegation.

Fresh AST totals: **605** cross-module private call edges, **162** helper targets, **38** caller modules and **179** file pairs. Cumulative reduction from the original 1,754 baseline: **1,149** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

Owner totals: SchemaRegistry **31 / 8 / 15**; SupplyDomain **69 / 20 / 7**; ProductIdentity **12 / 4 / 4**; FifoReplayCore **8 / 2 / 2**. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. Next highest targets include product public-code mapping (16) and period-open assertion (15).



## S5f — StockCore public product-code map API (2026-12-06)

**Verified source/test HEAD:** `1200d1010af5dbcf318e75eeeb04da78b8d6da59`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3GetProductPublicCodeMap()` as the public StockCore facade over `di3GetProductPublicCodeMap_`. All 16 cross-module calls across eight production callers now use the public API. The private implementation retains its empty-map result when the sheet is absent, reads the registered ProductPublicCodes table and builds the product_id-to-display_code mapping. Existing private-helper test monkey-patches remain effective; Core Foundation tests cover delegation, and the Supply Catalog runtime probe now checks the public API.

Fresh AST totals: **589** cross-module private call edges, **161** helper targets, **38** caller modules and **179** file pairs. Cumulative reduction from the original 1,754 baseline: **1,165** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

StockCore now owns **76** cross-module private calls / **14** helper targets / **15** caller modules. SchemaRegistry remains at 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. Next candidate: period-open guard `di3AssertPeriodOpen_` (15 calls across five callers); preserve its fail-closed date and closed-period semantics.



## S5g — PeriodGuard public closed-period API (2026-12-06)

**Verified source/test HEAD:** `c45fd4056978889a97f6fdd5e5837da54e21652c`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3AssertPeriodOpen(effectiveAt, operationLabel)` as the public PeriodGuard facade over `di3AssertPeriodOpen_`. All 15 cross-module calls across five production callers now use the public API. The private implementation retains strict date conversion, the no-locked-period allow result, the closed-through comparison (including rejection at the locked period end), the operation-specific error message and the returned period/locked-through metadata. Same-module PeriodGuard composition remains private. Core Foundation tests verify argument/result forwarding; the Supply Correction execution test's private-helper monkey-patch remains intact.

Fresh AST totals: **574** cross-module private call edges, **160** helper targets, **38** caller modules and **174** file pairs. Cumulative reduction from the original 1,754 baseline: **1,180** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

PeriodGuard now has zero cross-module private calls. StockCore owns 76 calls / 14 helpers / 15 callers; SupplyDomain 69 / 20 / 7; SchemaRegistry 31 / 8 / 15; ProductIdentity 12 / 4 / 4; FifoReplayCore 8 / 2 / 2. SupplyRepository, MoneyMathCore, RuntimeServices and AppConfig remain at zero. Next candidate: product option-label formatting `di3GetProductOptionLabelWithMap_` (14 calls across nine callers).



## S5h — StockCore public product option-label API (2026-12-06)

**Verified source/test HEAD:** `d66b298beb864cc213430d92f4896518cb650443`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3GetProductOptionLabelWithMap(product, codeMap)` as the public StockCore facade over `di3GetProductOptionLabelWithMap_`. All 14 cross-module calls across nine production callers now use the public API. The private implementation retains the output contract: short product code, separator, and canonical product label; its same-module calls to code/label helpers remain private. Existing private-helper test monkey-patches remain effective, and Core Foundation tests cover product/map/result delegation.

Fresh AST totals: **560** cross-module private call edges, **159** helper targets, **38** caller modules and **174** file pairs. Cumulative reduction from the original 1,754 baseline: **1,194** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

StockCore now owns **62** cross-module private calls / **13** helper targets / **15** caller modules. SchemaRegistry remains at 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices, AppConfig and PeriodGuard remain at zero. Next StockCore candidate: `di3ListAllProductsForWarehouse_` (13 calls).



## S5i — StockCore public all-products listing API (2026-12-06)

**Verified source/test HEAD:** `6165fc1a236668d6a65f7dbb2a438490c8aa1a64`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3ListAllProductsForWarehouse()` as the public StockCore facade over `di3ListAllProductsForWarehouse_`. All 13 cross-module calls across six production callers now use the public API. The private implementation continues to include inactive products and sort by canonical product label using the Russian locale; the separate same-module active-products filter remains unchanged. Existing private-helper test monkey-patches remain effective, Core Foundation tests cover delegation, and the Supply Catalog runtime probe now checks and uses the public facade.

Fresh AST totals: **547** cross-module private call edges, **158** helper targets, **38** caller modules and **172** file pairs. Cumulative reduction from the original 1,754 baseline: **1,207** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

StockCore now owns **49** cross-module private calls / **12** helper targets / **13** caller modules. SchemaRegistry remains at 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices, AppConfig and PeriodGuard remain at zero. Next StockCore candidate: `di3GetProductLabel_` (10 calls across seven callers).



## S5j — StockCore public product-label APIs (2026-12-06)

**Verified source/test HEAD:** `514020a564c1ae6e8e72cba13a050cd21d981f7d`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

Added `di3GetProductLabel(product)` and `di3GetProductOptionLabel(product)` as public StockCore facades over the corresponding private formatters. All 11 cross-module calls were migrated: ten product-label calls across seven callers and one self-contained product-option-label call. The private implementations and their same-module composition remain unchanged. Existing private-helper test monkey-patches remain effective; Core Foundation tests verify both facade delegations.

Fresh AST totals: **536** cross-module private call edges, **156** helper targets, **38** caller modules and **170** file pairs. Cumulative reduction from the original 1,754 baseline: **1,218** calls. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero; all 67 production modules remain present.

StockCore now owns **38** cross-module private calls / **10** helper targets / **11** caller modules. SchemaRegistry remains at 31; SupplyDomain 69; ProductIdentity 12; FifoReplayCore 8. SupplyRepository, MoneyMathCore, RuntimeServices, AppConfig and PeriodGuard remain at zero. Next StockCore candidates: `di3EnsureStockCoreSchemas_` (9 calls) and `di3AssertNoOtherPendingStockOperations_` (8 calls); inspect side effects and safety semantics before exposing either.


## S5k–S5m — StockCore, OperationState and Supply Correction API checkpoints (2026-12-06)

**Verified source/test HEAD:** `4edf2c9bf72ff66d5552a5a47285e3ef9bdf9cfc`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

### S5k — StockCore schema and pending-operation services

- [x] Add `di3EnsureStockCoreSchemas()` facade; migrate all 9 cross-module calls across five callers. Preserve its orchestration of core schemas, money minor-unit state, product public codes and incremental FIFO readiness; return the original created-schema result.
- [x] Add `di3AssertNoOtherPendingStockOperations(currentIdempotencyKey)`; migrate all 8 cross-module calls across three callers. Preserve exclusion of the current idempotency key and the existing fail-closed error when another pending operation exists.
- [x] Add Core Foundation delegation tests; retain private implementation seams.

### S5l — OperationState pending-operation guard

- [x] Add `di3AssertNoPendingStockOperations()` facade; migrate all 9 cross-module calls across four callers.
- [x] Preserve fail-closed behavior and the existing actionable recovery error; add a test proving the facade propagates the underlying guard failure.
- [x] Update the Money Migration callers and verify AST has zero cross-module private calls to this helper.

### S5m — Supply Correction FIFO relation and return-lot APIs

- [x] Add `di3ReadSupplyCorrectionEffectiveMovementMap(includeOperationId)` facade and migrate all 13 cross-module calls across three callers. Preserve relation-event loading, operation lookup, return-lot revaluation metadata and fingerprint composition.
- [x] Add `di3ApplySupplyCorrectionReturnLotValuations(lotRows, revaluationRecords)` facade and migrate all 13 cross-module calls across three callers. Preserve copy-on-transform behavior, lot identity/quantity checks, valuation-state validation, immutable snapshot verification and overlay markers.
- [x] Keep same-module composition and private implementation tests intact. Update FIFO replay availability checks and focused test fixtures to stub the public contract rather than a private symbol.
- [x] Verify AST has zero cross-module private calls to all four helpers migrated in S5k–S5m.

Fresh AST totals: **484** cross-module private call edges, **151** helper targets, **38** caller modules and **165** file pairs. Cumulative reduction from the original 1,754 baseline: **1,270** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 56 | 12 | 13 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ReadVerifiedOperationPayload_` (11 calls across six callers, owned by OperationExecutor). Inspect payload-hash verification, operation ownership/identity checks and failure semantics before adding a facade.



## S5n–S5o — OperationExecutor payload verification and SettingsRepository currency API (2026-12-06)

**Verified source/test HEAD:** `43eacd34021ac799d2b8649286eb356ff258884f`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

### S5n — immutable operation payload verification

- [x] Add `di3ReadVerifiedOperationPayload(operationRecord)` as the public OperationExecutor facade.
- [x] Replace all 11 cross-module calls across six production callers; retain same-module private calls inside OperationExecutor.
- [x] Preserve operation-row validation, unique immutable-payload lookup, JSON parsing, payload hash recomputation, quarantine on missing/corrupt/mismatched payload, and return of the verified payload.
- [x] Preserve private implementation test seams. Update the StockCore and Order test fixtures to stub the public contract because their focused runners do not load the complete OperationExecutor module; retain direct private implementation tests in the dedicated Supply Correction execution suite.
- [x] Update the Supply Workspace static source assertion to the public API and verify all three CI workflow families PASS.

### S5o — validated base currency setting

- [x] Add `di3GetBaseCurrency()` as the public SettingsRepository facade.
- [x] Replace all 9 cross-module calls across six production callers and update the optional-availability check in SupplyDomain to inspect the public API.
- [x] Preserve the default currency and the existing fail-closed rejection of unsupported base currencies; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3GetBaseCurrency_` and all three CI workflow families PASS.

Fresh AST totals: **464** cross-module private call edges, **149** helper targets, **38** caller modules and **160** file pairs. Cumulative reduction from the original 1,754 baseline: **1,290** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 45 | 11 | 12 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| MenuAndFilterUtils | 24 | 6 | 8 |
| SupplyReceiving | 24 | 6 | 6 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| SettingsRepository | 13 | 7 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ApplyLightBandingWithDarkText_` (9 calls across six callers, owned by MenuAndFilterUtils). Review range dimensions, formatting side effects and empty-range handling before exposing it. Keep UI formatting APIs separate from domain/data services.



## S5p — MenuAndFilterUtils public row-banding style API (2026-12-06)

**Verified source/test HEAD:** `0420a9081db4cfa0079366266bfb580774b010ba`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ApplyLightBandingWithDarkText(range)` as the public MenuAndFilterUtils facade.
- [x] Replace all 9 cross-module calls across six production callers.
- [x] Preserve the legacy formatting behavior exactly: apply the LIGHT_GREY row-banding theme, set font color to `#202124`, return `{ status: "READY", font_color: "#202124" }`, and throw the existing error for a missing range.
- [x] Keep the private formatter as the implementation/test seam; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3ApplyLightBandingWithDarkText_` and all three CI workflow families PASS.

Fresh AST totals: **455** cross-module private call edges, **148** helper targets, **38** caller modules and **157** file pairs. Cumulative reduction from the original 1,754 baseline: **1,299** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 45 | 11 | 12 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| SupplyReceiving | 24 | 6 | 6 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| MenuAndFilterUtils | 15 | 5 | 5 |
| SettingsRepository | 13 | 7 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3BuildManualOperationPayloadHash_` (9 calls across nine callers, owned by OperationState). Review canonicalization, allowed payload shapes and hash stability before exposing this integrity-critical helper.


## S5q — OperationState payload-hash public API (2026-12-06)

**Verified source/test HEAD:** `3ec4fbc4fdf706add5abf23ebfbc253ecb1ead08`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildManualOperationPayloadHash(payload)` as the public OperationState facade.
- [x] Replace all 9 cross-module calls across nine caller modules: FifoReplayCore, StockCore, ProductCatalog, OrderDomain, OrderWorkspace, OperationExecutor, HistoricalSupply, SupplyCorrectionRelations and SupplyCorrectionFifoPreview.
- [x] Preserve the implementation byte-for-byte: `JSON.stringify` property insertion order, SHA-256, UTF-8 input and lowercase hexadecimal output. No key sorting, canonicalization, payload rewriting or hash-algorithm change was introduced.
- [x] Preserve OperationExecutor's existing exclusion of `recorded_at` for manual stock movement before hashing.
- [x] Keep `di3BuildManualOperationPayloadHash_` as the private implementation and monkey-patch seam; the existing Order tests continue to replace it.
- [x] Add Core Foundation delegation coverage.
- [x] Update the FIFO fingerprint availability guard to inspect the public facade and identify OperationState as its owner.

Fresh AST totals: **446** cross-module private call edges, **147** helper targets, **37** caller files and **150** file pairs. Cumulative reduction from the original 1,754 baseline: **1,308** calls. AST confirms zero remaining cross-module calls to `di3BuildManualOperationPayloadHash_`; 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1973](https://github.com/brusvv/dots_inventory-/actions/runs/47605848831) — PASS.
- [Package Build #2487](https://github.com/brusvv/dots_inventory-/actions/runs/47605848791) — PASS.
- [Release Pipeline #2545](https://github.com/brusvv/dots_inventory-/actions/runs/47605848826) — PASS.
- AST artifact: `15969097256`; production candidate artifact: `15969137129`; installation ZIP artifact: `15968987311`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

## S5r — ProductsRepository public product-index API (2026-12-06)

**Verified source/test HEAD:** `6ace56b663d19587fc07d40a9ff5fb810d3b89b0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadProductsIndex()` as the public ProductsRepository facade; retain `di3LoadProductsIndex_()` as the private implementation.
- [x] Replace all 9 cross-module calls across six callers: PackVariants (2), StockCore (2), ProductCatalog (1), OrderDomain (1), OrderWorkspace (2) and WarehouseViews (1). Same-module private calls in ProductsRepository remain private.
- [x] Preserve the returned `{ byIdentity, byId }` maps, record fields, physical `row_number`, required-ID checks, duplicate detection and fresh table read on every invocation. No cache or altered refresh semantics introduced.
- [x] Add Core Foundation delegation coverage with the private loader monkey-patched; keep the private implementation as the test seam.

Fresh AST totals: **437** cross-module private call edges, **146** helper targets, **37** caller files and **147** file pairs. This is 9 fewer edges than S5q and a cumulative reduction of **1,317** from the original 1,754 baseline (**75.0%**). AST confirms zero remaining cross-module calls to `di3LoadProductsIndex_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1974](https://github.com/brusvv/dots_inventory-/actions/runs/47606184039) — PASS.
- [Package Build #2488](https://github.com/brusvv/dots_inventory-/actions/runs/47606184049) — PASS.
- [Release Pipeline #2546](https://github.com/brusvv/dots_inventory-/actions/runs/47606184036) — PASS.
- AST artifact: `15969651306`; production candidate artifact: `15969137800`; installation ZIP artifact: `15969297385`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

**Next candidate for audit:** `di3ExecutePreparedOperation_` (9 cross-module calls; OperationExecutor). Review its operation lifecycle, idempotency, lock ownership and existing test seams before deciding whether a public facade is appropriate.

## S5s — OperationExecutor public operation-execution API (2026-12-06)

**Verified source/test HEAD:** `6895c8f44e6676c112b1de16565012115b5caaca`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ExecutePreparedOperation(operationRecord)` as the public OperationExecutor facade; keep `di3ExecutePreparedOperation_()` as the private implementation and internal recovery/test seam.
- [x] Replace all 9 cross-module calls across six callers: StockCore (1), SupplyReceiving (1), OrderDomain (1), OrderWorkflow (2), SupplyFullEdit (2) and SupplyCorrectionOperation (2). The executor's own recovery loop continues to call its private implementation.
- [x] Preserve the full execution boundary unchanged: acquire ScriptLock, re-read durable operation and idempotency identities under lock, verify uniqueness, validate status, retry eligibility and payload integrity, journal attempts, commit only after handler success, and reconcile uncertain status-write acknowledgements without downgrading durable terminal states.
- [x] Add Core Foundation delegation coverage. Update the Supply Workspace UX source assertion to expect the public facade; retain Supply Correction execution-core tests that deliberately monkey-patch the private executor for internal recovery behavior.

Fresh AST totals: **428** cross-module private call edges, **145** helper targets, **37** caller files and **147** file pairs. This is 9 fewer edges than S5r and a cumulative reduction of **1,326** from the original 1,754 baseline (**75.6%**). AST confirms zero remaining cross-module calls to `di3ExecutePreparedOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1977](https://github.com/brusvv/dots_inventory-/actions/runs/47607752398) — PASS.
- [Package Build #2493](https://github.com/brusvv/dots_inventory-/actions/runs/47607752401) — PASS.
- [Release Pipeline #2551](https://github.com/brusvv/dots_inventory-/actions/runs/47607752391) — PASS.
- AST artifact: `15968859716`; production candidate artifact: `15969752266`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

**Next bounded candidate for audit:** `di3ApplySupplyCorrectionFifoOrderAliases_` (8 cross-module calls; owned by SupplyCorrectionFifoIntegration). Review its alias ordering, FIFO projection/replay invariants and test seams before exposing a public facade.

## S5t — SupplyCorrectionFifoIntegration public FIFO-order alias API (2026-12-06)

**Verified source/test HEAD:** `30f9cb0f2e8f2c4a4b77f559a5f912a2cf769b7b`; focused FIFO runner compatibility fix: `c637c7d5434ef9ec01977e2e7b9cd8b6e2f4455a`.

- [x] Add `di3ApplySupplyCorrectionFifoOrderAliases()` as the public SupplyCorrectionFifoIntegration facade; retain the private implementation.
- [x] Replace all 8 cross-module calls across three callers: StockCore (1), IncrementalFifo (6) and SupplyCorrectionFifoPreview (1). The same-module snapshot builder retains its private call.
- [x] Preserve the alias contract: follow replacement chains to the root movement, detect cycles, require the original root lot, clone rows rather than mutate persisted snapshots, and retain physical row/revaluation metadata.
- [x] Existing Supply Correction FIFO integration, preview and relation suites continue to cover replacement chains, immutable source rows, FIFO tie-break order and candidate projections. Add Core Foundation facade-delegation coverage.
- [x] Keep the focused FIFO runner isolated: it does not load the entire integration module; it provides a minimal public-facade adapter that delegates dynamically to the private helper so the established monkey-patch seam remains testable without pulling unrelated integration functions into the runner.

Fresh AST totals: **420** cross-module private call edges, **144** helper targets, **37** caller files and **147** file pairs. This is 8 fewer private cross-module edges than S5s and a cumulative reduction of **1,334** from the original 1,754 baseline (**76.1%**). AST confirms zero remaining cross-module calls to `di3ApplySupplyCorrectionFifoOrderAliases_`. All 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence:
- [Apps Script Quality Gates #1980](https://github.com/brusvv/dots_inventory-/actions/runs/47607992800) — PASS on runner-fix HEAD `c637c7d`.
- [Package Build #2495](https://github.com/brusvv/dots_inventory-/actions/runs/47607879438) — PASS on production-source HEAD `30f9cb0`; runner-only changes do not alter the production bundle.
- [Release Pipeline #2554](https://github.com/brusvv/dots_inventory-/actions/runs/47608073118) — PASS on documentation checkpoint `74a09a8`. The earlier #2553 failure was the focused runner's missing facade adapter; the runner fix resolved it.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3FindRowByColumnValue_` (8 cross-module calls; owned by SchemaRegistry). Review exact-match semantics, duplicate handling, row metadata and read/write boundaries before exposing a public facade.

## S5u — SchemaRegistry public column-value row lookup API (2026-12-06)

**Verified source/test HEAD:** `bdb96705b6800b787101e9b284afe489aa19203f`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value)` as the public SchemaRegistry facade; retain `di3FindRowByColumnValue_()` as the private implementation/test seam.
- [x] Replace all 8 cross-module calls across seven callers: StockCore (1), WarehouseManager (1), SupplyReceiving (1), OrderDomain (1), OrderWorkflow (1), SupplyFullEdit (1) and SupplyCorrectionOperation (2).
- [x] Preserve exact lookup semantics: zero-based column index, exact key delegated to the existing reader, first matching row returned as `{ row_number, values }`, and `null` on no match. The helper does not enforce uniqueness or reject duplicate matches; this migration intentionally does not change that behavior.
- [x] Keep the underlying `di3ReadRowByColumnValue_()` implementation and all same-module calls unchanged. Add Core Foundation delegation coverage; retain the existing private-helper monkey-patch in Supply Correction execution-core tests.

Fresh AST totals: **412** cross-module private call edges, **143** helper targets, **37** caller files and **145** file pairs. This is 8 fewer private cross-module edges than S5t and a cumulative reduction of **1,342** from the original 1,754 baseline (**76.5%**). AST confirms zero remaining cross-module calls to `di3FindRowByColumnValue_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1981](https://github.com/brusvv/dots_inventory-/actions/runs/47608288771) — PASS.
- [Package Build #2500](https://github.com/brusvv/dots_inventory-/actions/runs/47608288795) — PASS.
- [Release Pipeline #2556](https://github.com/brusvv/dots_inventory-/actions/runs/47608288778) — PASS.
- AST artifact: `15969852452`; production candidate artifact: `15969768029`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadRowByColumnValue_` (8 cross-module calls; owned by SchemaRegistry). Review its first-match semantics, missing-row behavior, row metadata and callers before exposing a public facade.

## S5v — Reuse public SchemaRegistry first-match row lookup (2026-12-06)

**Verified source/test HEAD:** `01590764063f912b4087b218e494cd34a4f8c18a`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Reuse the already-public `di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value)` facade rather than introducing a duplicate public `ReadRow` API.
- [x] Replace all 8 cross-module calls to `di3ReadRowByColumnValue_()` across five caller modules: SupplyRepository (1), StockCore (3), SupplyDomain (1), OrderDomain (2) and OrderWorkflow (1).
- [x] Preserve the exact existing first-match behavior, zero-based column index, exact key comparison, `{ row_number, values }` record and `null` on a miss. The migration does not add duplicate rejection or change the reader's ordering.
- [x] Keep `di3ReadRowByColumnValue_()` and its same-module callers private. Update the Catalog/Supply source-contract assertion to verify the public facade; existing row-reader behavior tests remain unchanged.

Fresh AST totals: **404** cross-module private call edges, **142** helper targets, **36** caller files and **143** file pairs. This is 8 fewer private cross-module edges than S5u and a cumulative reduction of **1,350** from the original 1,754 baseline (**77.0%**). AST confirms zero remaining cross-module calls to `di3ReadRowByColumnValue_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1982](https://github.com/brusvv/dots_inventory-/actions/runs/47608446155) — PASS.
- [Package Build #2502](https://github.com/brusvv/dots_inventory-/actions/runs/47608446254) — PASS.
- [Release Pipeline #2558](https://github.com/brusvv/dots_inventory-/actions/runs/47608446164) — PASS.
- AST artifact: `15970136364`; production candidate artifact: `15970570777`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetOperationInitiatorActor_` (8 cross-module calls; owned by OperationExecutor). Review actor fallback order, operation-row input contract and audit attribution behavior before exposing a public facade.

## S5w — OperationExecutor public operation-initiator identity API (2026-12-06)

**Verified source/test HEAD:** `53c10507e9658a61d4667c038ec752e1b06a56cf`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOperationInitiatorActor(operationId)` as the public OperationExecutor facade; keep `di3GetOperationInitiatorActor_()` as the private implementation and monkey-patch seam.
- [x] Replace all 8 cross-module calls across five callers: StockCore (1), SupplyReceiving (2), OrderDomain (1), OrderWorkflow (3) and SupplyCorrectionExecutionCore (1).
- [x] Preserve audit attribution exactly: a missing operation ID uses the current actor; an operation ID with no matching Operations row returns blank; a persisted blank initiator remains blank; otherwise the immutable initiator in Operations column 11 is returned. Recovery executor identity is never substituted for an operation's original actor.
- [x] Add Core Foundation delegation coverage. Update System Safety UX source-contract assertions to the public API; retain tests that directly exercise and monkey-patch the private resolver.

Fresh AST totals: **396** cross-module private call edges, **141** helper targets, **36** caller files and **142** file pairs. This is 8 fewer private cross-module edges than S5v and a cumulative reduction of **1,358** from the original 1,754 baseline (**77.4%**). AST confirms zero remaining cross-module calls to `di3GetOperationInitiatorActor_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1983](https://github.com/brusvv/dots_inventory-/actions/runs/47608624479) — PASS.
- [Package Build #2504](https://github.com/brusvv/dots_inventory-/actions/runs/47608624380) — PASS.
- [Release Pipeline #2560](https://github.com/brusvv/dots_inventory-/actions/runs/47608624381) — PASS.
- AST artifact: `15970551554`; production candidate artifact: `15970072532`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetOrderById_` (8 cross-module calls; owned by OrderDomain). Review lookup behavior, row identity, missing-order handling and caller expectations before exposing a public facade.

## S5x — OrderDomain public order-by-ID API (2026-12-06)

**Verified source/test HEAD:** `f0f08e3bdf4b33364cd4bde0015bfdcd690f56a3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOrderById(orderId)` as the public OrderDomain facade; keep `di3GetOrderById_()` as the private implementation.
- [x] Replace all 8 cross-module calls in OrderWorkflow with the public API. Same-module OrderDomain helpers and the distinct order-number lookup remain unchanged.
- [x] Preserve the returned order object exactly: schema-header mapping, physical `row_number`, and `null` when the ID is absent. The underlying first-match lookup behavior is unchanged.
- [x] Add Core Foundation delegation coverage; no existing test monkey-patches or source-contract assertions required changes.

Fresh AST totals: **388** cross-module private call edges, **140** helper targets, **36** caller files and **142** file pairs. This is 8 fewer private cross-module edges than S5w and a cumulative reduction of **1,366** from the original 1,754 baseline (**77.9%**). AST confirms zero remaining cross-module calls to `di3GetOrderById_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1984](https://github.com/brusvv/dots_inventory-/actions/runs/47608765848) — PASS.
- [Package Build #2506](https://github.com/brusvv/dots_inventory-/actions/runs/47608765875) — PASS.
- [Release Pipeline #2562](https://github.com/brusvv/dots_inventory-/actions/runs/47608765922) — PASS.
- AST artifact: `15970302290`; production candidate artifact: `15970830961`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetSupplyReceiptOperation_` (8 cross-module calls; owned by SupplyReceiving). Review idempotency-key construction, lookup uniqueness expectations and operation-status handling before exposing a public facade.

## S5y — SupplyReceiving public receipt-operation lookup API (2026-12-06)

**Verified source/test HEAD:** `35913e661d6280184f5d88daf71f2f105b41ceb3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyReceiptOperation(supplyId)` as the public SupplyReceiving facade; retain `di3GetSupplyReceiptOperation_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across four callers: HistoricalSupply (3), SupplyFullEdit (3), SupplyCorrection (1) and SupplyCorrectionOperation (1).
- [x] Preserve the stable `SUPPLY_RECEIVE:` + supply ID idempotency key and the existing first-match lookup in Operations. No status filtering, uniqueness check or duplicate handling was added.
- [x] Keep same-module calls inside SupplyReceiving private. Preserve tests that monkey-patch the private lookup in SupplyFullEdit and Supply Correction execution-core suites; the Historical Supply source assertion continues to verify the private call used internally by the owner module.
- [x] Add Core Foundation delegation coverage and update the cross-module Historical Supply call-site contract to the public API.

Fresh AST totals: **380** cross-module private call edges, **139** helper targets, **36** caller files and **140** file pairs. This is 8 fewer private cross-module edges than S5x and a cumulative reduction of **1,374** from the original 1,754 baseline (**78.3%**). AST confirms zero remaining cross-module calls to `di3GetSupplyReceiptOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1986](https://github.com/brusvv/dots_inventory-/actions/runs/47609014415) — PASS.
- [Package Build #2509](https://github.com/brusvv/dots_inventory-/actions/runs/47609014409) — PASS.
- [Release Pipeline #2565](https://github.com/brusvv/dots_inventory-/actions/runs/47609014440) — PASS.
- AST artifact: `15970202126`; production candidate artifact: `15969878241`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3LoadPackVariantIndex_` (8 cross-module calls; owned by PackVariants). Review its identity maps, duplicate/invalid-row handling, fresh-read behavior and callers before exposing a public facade.

## S5z — PackVariants public lookup-index API (2026-12-06)

**Verified source/test HEAD:** `4b5fd5d3df3c8bee96f6760a6ce5b0c5dee0a868`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadPackVariantIndex()` as the public PackVariants facade; retain `di3LoadPackVariantIndex_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across five callers: ProductCatalog (1), SupplyDomain (1), SupplyReceiving (2), SupplyCorrectionOperation (2) and SupplyCorrectionPackVariantProjection (2). Same-module PackVariants calls remain private.
- [x] Preserve the returned `{ byProductAndUnits, byId }` maps, schema-derived record fields, physical `row_number`, missing-ID rejection, duplicate product/units-pair rejection and duplicate pack-variant-ID rejection. No caching or altered fresh-read behavior.
- [x] Add Core Foundation delegation coverage; retain existing tests in Catalog/Supply and Supply Correction PackVariant suites that monkey-patch the private loader.

Fresh AST totals: **372** cross-module private call edges, **138** helper targets, **35** caller files and **137** file pairs. This is 8 fewer private cross-module edges than S5y and a cumulative reduction of **1,382** from the original 1,754 baseline (**78.8%**). AST confirms zero remaining cross-module calls to `di3LoadPackVariantIndex_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1987](https://github.com/brusvv/dots_inventory-/actions/runs/47609173335) — PASS.
- [Package Build #2511](https://github.com/brusvv/dots_inventory-/actions/runs/47609173377) — PASS.
- [Release Pipeline #2567](https://github.com/brusvv/dots_inventory-/actions/runs/47609173385) — PASS.
- AST artifact: `15970707318`; production candidate artifact: `15970233510`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ParseSupplyCalendarDate_` (8 cross-module calls; owned by SupplyDomain). Review accepted input formats, timezone/date-only handling, invalid-date behavior and callers before exposing a public facade.

## S6a — SupplyDomain public calendar-date parser API (2026-12-06)

**Verified source/test HEAD:** `ee3b06c766095fa1e69e6b84849b45da5c7a4995`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ParseSupplyCalendarDate(value, fieldName)` as the public SupplyDomain facade; keep `di3ParseSupplyCalendarDate_()` as the private implementation and same-module helper.
- [x] Replace all 8 cross-module calls across three callers: SupplyReceiving (1), HistoricalSupply (2) and SupplyFullEdit (5). Same-module planning-date validation remains private.
- [x] Preserve accepted inputs and behavior: blank/null/undefined → `null`; valid Date objects → local calendar date at noon; strings accept `ДД.ММ.ГГГГ`, `ДД/ММ/ГГГГ` and `ГГГГ-ММ-ДД`; invalid calendar dates, malformed strings and numeric/other inputs keep their existing errors.
- [x] Preserve the current local-timezone calendar interpretation and date-only noon normalization; no timezone conversion or date arithmetic was introduced. Add Core Foundation delegation coverage.

Fresh AST totals: **364** cross-module private call edges, **137** helper targets, **35** caller files and **137** file pairs. This is 8 fewer private cross-module edges than S5z and a cumulative reduction of **1,390** from the original 1,754 baseline (**79.2%**). AST confirms zero remaining cross-module calls to `di3ParseSupplyCalendarDate_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1988](https://github.com/brusvv/dots_inventory-/actions/runs/47609361022) — PASS.
- [Package Build #2513](https://github.com/brusvv/dots_inventory-/actions/runs/47609360979) — PASS.
- [Release Pipeline #2569](https://github.com/brusvv/dots_inventory-/actions/runs/47609360946) — PASS.
- AST artifact: `15970656875`; production candidate artifact: `15970202646`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ParseSupplyEffectiveDate_` (8 cross-module calls; owned by SupplyDomain). Review date-time parsing, timezone configuration, accepted clock formats and effective-date validation before exposing a public facade.

## S6b — SupplyReceiving public effective date/time parser API (2026-12-06)

**Verified source/test HEAD:** `c707c9a3659f564c6c5ecf9729ef265637c80387`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ParseSupplyEffectiveDate(value, fallback)` as the public SupplyReceiving facade; retain `di3ParseSupplyEffectiveDate_()` as the private implementation and same-module helper.
- [x] Replace all 8 cross-module calls across three callers: OrderWorkflow (2), HistoricalSupply (3) and SupplyFullEdit (3). Same-module SupplyReceiving calls remain private.
- [x] Preserve fallback behavior: blank/null input clones a valid Date fallback or parses a valid non-null fallback; otherwise it throws the existing missing-date error. Date input is cloned without mutation.
- [x] Preserve accepted parsing behavior: Russian `ДД.ММ.ГГГГ` / `ДД/ММ/ГГГГ` with optional `HH:mm[:ss]`; other strings continue through the existing JavaScript Date parser. Keep validation of calendar day and time bounds, local timezone interpretation and all existing error messages.
- [x] Add Core Foundation delegation coverage. Existing SupplyReceiving tests continue to exercise the private parser directly for valid values, invalid dates/times and missing-date behavior.

Fresh AST totals: **356** cross-module private call edges, **136** helper targets, **35** caller files and **135** file pairs. This is 8 fewer private cross-module edges than S6a and a cumulative reduction of **1,398** from the original 1,754 baseline (**79.7%**). AST confirms zero remaining cross-module calls to `di3ParseSupplyEffectiveDate_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1989](https://github.com/brusvv/dots_inventory-/actions/runs/47609524674) — PASS.
- [Package Build #2515](https://github.com/brusvv/dots_inventory-/actions/runs/47609524704) — PASS.
- [Release Pipeline #2571](https://github.com/brusvv/dots_inventory-/actions/runs/47609524675) — PASS.
- AST artifact: `15969873917`; production candidate artifact: `15970612214`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RecoverPreparedOperations_` (8 cross-module calls; owned by OperationExecutor). Review operation-type filtering, recovery eligibility, retry/lock boundaries and failure isolation before exposing a public facade.

## S6c — OperationExecutor public prepared-operation recovery API (2026-12-06)

**Verified source/test HEAD:** `0ea4ed9e6dfc2c3ba6cf9e62a57d2c2be4434602`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RecoverPreparedOperations(operationTypes)` as the public OperationExecutor facade; retain `di3RecoverPreparedOperations_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across four callers: StockCore (1), SupplyReceiving (1), OrderWorkflow (1) and OperationRecoveryCoordinator (5).
- [x] Preserve the lock boundary and recovery sequence: resolve stale attempts first, read the durable Operations journal, compute duplicate operation/idempotency identities, filter only requested operation types and pending statuses, defer operations with non-stale incomplete attempts, execute eligible records, isolate per-operation failures into the result list, and return the same recovered count and stale-attempt report.
- [x] Preserve nested caller lock behavior and per-operation execution through the private executor. Add Core Foundation delegation coverage; update the System Safety UX source assertion to the public API; retain tests that directly exercise the private recovery implementation.

Fresh AST totals: **348** cross-module private call edges, **135** helper targets, **35** caller files and **135** file pairs. This is 8 fewer private cross-module edges than S6b and a cumulative reduction of **1,406** from the original 1,754 baseline (**80.2%**). AST confirms zero remaining cross-module calls to `di3RecoverPreparedOperations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1990](https://github.com/brusvv/dots_inventory-/actions/runs/47609710553) — PASS.
- [Package Build #2517](https://github.com/brusvv/dots_inventory-/actions/runs/47609710519) — PASS.
- [Release Pipeline #2573](https://github.com/brusvv/dots_inventory-/actions/runs/47609710563) — PASS.
- AST artifact: `15970448723`; production candidate artifact: `15970199615`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionEffectiveFifoSnapshot_` (7 cross-module calls; owned by SupplyCorrectionFifoIntegration). Review its source/effective movement overlays, lot selection, row metadata and replacement-chain behavior before exposing a public facade.

## S6d — SupplyCorrectionFifoIntegration public effective FIFO snapshot API (2026-12-06)

**Verified source/test HEAD:** `7ef5b4779b8e615ac719b4d804323d016f62eb98`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionEffectiveFifoSnapshot(ledgerRows, detailRows, lotRows, effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private snapshot builder.
- [x] Replace all 7 cross-module calls in IncrementalFifo and update the optional-module availability guard to check the public facade.
- [x] Preserve the correction-aware immutable snapshot contract: unique movement identities, source/replacement receipt ownership and timestamp checks, superseded movement filtering, detail filtering, lot-to-ledger validation, physical `_di3RowNumber` retention, FIFO order aliases, return-lot valuation overlays, and fail-closed inbound/lot consistency checks. Persisted source rows remain untouched.
- [x] Add Core Foundation delegation coverage. Keep the focused FIFO runner isolated by adding a minimal facade adapter that dynamically delegates to the private helper; existing tests that monkey-patch the private snapshot builder continue to work without loading the entire integration module. Keep integration tests that call the private helper directly unchanged.

Fresh AST totals: **341** cross-module private call edges, **134** helper targets, **35** caller files and **135** file pairs. This is 7 fewer private cross-module edges than S6c and a cumulative reduction of **1,413** from the original 1,754 baseline (**80.6%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyCorrectionEffectiveFifoSnapshot_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1991](https://github.com/brusvv/dots_inventory-/actions/runs/47609902245) — PASS.
- [Package Build #2519](https://github.com/brusvv/dots_inventory-/actions/runs/47609902181) — PASS.
- [Release Pipeline #2575](https://github.com/brusvv/dots_inventory-/actions/runs/47609902177) — PASS.
- AST artifact: `15970289775`; production candidate artifact: `15970593953`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetSupplyItems_` (7 cross-module calls; owned by SupplyDomain). Review sheet-row projection, item ordering, row metadata and callers before exposing a public facade.

## S6e — SupplyDomain public ordered supply-items API (2026-12-06)

**Verified source/test HEAD:** `d5626bb57c26dfba5e3136bf53c69d04cd3f35bd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyItems(supplyId)` as the public SupplyDomain facade; retain `di3GetSupplyItems_()` as the private implementation and test seam.
- [x] Replace all 7 cross-module calls across four callers: SupplyReceiving (1), SupplyFullEdit (3), SupplyCorrection (1) and SupplyCorrectionOperation (2). Same-module SupplyDomain calls remain private.
- [x] Preserve the table read by `supply_id`, schema-header mapping, physical `row_number`, ascending `line_no` sort, empty-array behavior and fresh-read semantics. No row filtering, caching or mutation was introduced.
- [x] Add Core Foundation delegation coverage; retain SupplyFullEdit tests that monkey-patch the private loader.

Fresh AST totals: **334** cross-module private call edges, **133** helper targets, **35** caller files and **134** file pairs. This is 7 fewer private cross-module edges than S6d and a cumulative reduction of **1,420** from the original 1,754 baseline (**81.0%**). AST confirms zero remaining cross-module calls to `di3GetSupplyItems_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1992](https://github.com/brusvv/dots_inventory-/actions/runs/47610087342) — PASS.
- [Package Build #2521](https://github.com/brusvv/dots_inventory-/actions/runs/47610087346) — PASS.
- [Release Pipeline #2577](https://github.com/brusvv/dots_inventory-/actions/runs/47610087381) — PASS.
- AST artifact: `15971096018`; production candidate artifact: `15970459417`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadSupplyStageDateTime_` (7 cross-module calls; owned by SupplyDomain). Review date/time cell reads, optional-empty behavior, label-specific validation, configured timezone handling and caller side effects before exposing a public facade.

## S6f — SupplyDomain public supply-stage date/time cell reader API (2026-12-06)

**Verified source/test HEAD:** `3acc316b9e1cc4f41836cc45daab1cd9cb866429`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadSupplyStageDateTime(sheet, dateCell, label, optional)` as the public SupplyDomain facade; retain `di3ReadSupplyStageDateTime_()` as the private implementation.
- [x] Replace all 7 cross-module calls across three callers: SupplyReceiving (1), HistoricalSupply (3) and SupplyFullEdit (3).
- [x] Preserve read behavior: default to the supply form sheet when no sheet is supplied; read the date cell value and matching H-row display value; return `null` only when both are blank and `optional === true`; otherwise delegate to the existing effective date/time builder with the same label.
- [x] Keep the helper read-only; no sheet writes, timezone conversion, validation changes or new fallback behavior. Add Core Foundation delegation coverage and update Supply Workspace UX source assertions to the public API while retaining the private helper implementation assertion.

Fresh AST totals: **327** cross-module private call edges, **132** helper targets, **35** caller files and **134** file pairs. This is 7 fewer private cross-module edges than S6e and a cumulative reduction of **1,427** from the original 1,754 baseline (**81.3%**). AST confirms zero remaining cross-module calls to `di3ReadSupplyStageDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1993](https://github.com/brusvv/dots_inventory-/actions/runs/47610284973) — PASS.
- [Package Build #2523](https://github.com/brusvv/dots_inventory-/actions/runs/47610284981) — PASS.
- [Release Pipeline #2579](https://github.com/brusvv/dots_inventory-/actions/runs/47610284966) — PASS.
- AST artifact: `15970976160`; production candidate artifact: `15970638265`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RebuildFifoAllocations_` (7 cross-module calls; owned by IncrementalFifo). Review lock ownership, rebuild scope, cache invalidation, lot remaining quantities, allocation ordering and rollback/error behavior before exposing a public facade.

## S6g — IncrementalFifo public FIFO rebuild API with caller-owned lock contract (2026-12-06)

**Verified source/test HEAD:** `99b097930a6967fbbadf83054e08a44c68db7fea`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RebuildFifoAllocations(reason, affectedProductIds, options)` as the public IncrementalFifo facade; retain `di3RebuildFifoAllocations_()` as the private implementation.
- [x] Replace all 7 cross-module calls across six callers: StockCore (1), SupplyReceiving (1), OrderWorkflow (2), FifoRebuildWorkspace (1), MoneyMigration (1) and SupplyCorrectionOperation (1).
- [x] Preserve the caller-owned ScriptLock contract: the facade deliberately does **not** acquire another lock. All existing call paths already execute under the operation executor's lock or an explicit `di3WithLock` boundary; no locking, retry or re-entrancy behavior changed.
- [x] Preserve incremental/full replay selection, pending operation-backed run checks, correction-map fingerprint invalidation, ledger sequence cursor logic, immutable effective snapshot construction, F-06 archive/replace protocol, recovery of incomplete replay runs, allocation/lot cache updates and result shape.
- [x] Add Core Foundation delegation coverage. Existing source-contract tests that assert no direct rebuild in UI preview/full-edit paths remain unchanged.

Fresh AST totals: **320** cross-module private call edges, **131** helper targets, **35** caller files and **133** file pairs. This is 7 fewer private cross-module edges than S6f and a cumulative reduction of **1,434** from the original 1,754 baseline (**81.8%**). AST confirms zero remaining cross-module calls to `di3RebuildFifoAllocations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1994](https://github.com/brusvv/dots_inventory-/actions/runs/47610578164) — PASS.
- [Package Build #2525](https://github.com/brusvv/dots_inventory-/actions/runs/47610578202) — PASS.
- [Release Pipeline #2581](https://github.com/brusvv/dots_inventory-/actions/runs/47610578309) — PASS.
- AST artifact: `15971136787`; production candidate artifact: `15971470689`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RefreshSupplyDatePanel_` (7 cross-module calls; owned by SupplyDomain). Review sheet write ranges, draft-value preservation, stage-specific editability, historical/full-edit mode interactions and no-sheet behavior before exposing a public facade.

## S6h — SupplyDomain public supply date-panel refresh API (2026-12-06)

**Verified source/test HEAD:** `12759c2925420ace1eb3c75bb343f093d39cf890`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshSupplyDatePanel(supply, options)` as the public SupplyDomain facade; retain `di3RefreshSupplyDatePanel_()` as the private implementation and same-module helper.
- [x] Replace all 7 cross-module calls across three callers: SupplyReceiving (3), SupplyFormLifecycle (1) and HistoricalSupply (3). Same-module SupplyDomain draft-save calls remain private.
- [x] Preserve the complete sheet projection behavior: missing-sheet result, standard/historical/full-edit mode detection, saved-date restoration, pending-input preservation, clearing stale validations before restoring values, G4 system timestamp, G5:G7 date values, H5:H7 time values, stage-specific validation/notes/colors, and the returned mode/next-input metadata.
- [x] Add Core Foundation delegation coverage. Update the SupplyReceiving source assertion to the public API; retain tests that inspect the private helper implementation and same-module call path.

Fresh AST totals: **313** cross-module private call edges, **130** helper targets, **35** caller files and **133** file pairs. This is 7 fewer private cross-module edges than S6g and a cumulative reduction of **1,441** from the original 1,754 baseline (**82.1%**). AST confirms zero remaining cross-module calls to `di3RefreshSupplyDatePanel_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1995](https://github.com/brusvv/dots_inventory-/actions/runs/47610791126) — PASS.
- [Package Build #2527](https://github.com/brusvv/dots_inventory-/actions/runs/47610791156) — PASS.
- [Release Pipeline #2583](https://github.com/brusvv/dots_inventory-/actions/runs/47610791179) — PASS.
- AST artifact: `15971580464`; production candidate artifact: `15970972029`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOperationPayloadHash_` (6 cross-module calls; owned by OperationExecutor). Review its relationship to the generic CryptoServices JSON/SHA-256 helper, payload-shape constraints, hash stability and test monkey-patches before deciding whether to expose or consolidate it.

## S6i — OperationExecutor public operation-type-aware payload hash API (2026-12-06)

**Verified source/test HEAD:** `d65e938ca34d4beba0fb7f6b910a01516e10df6e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildOperationPayloadHash(operationType, payload)` as the public OperationExecutor facade; retain `di3BuildOperationPayloadHash_()` as the private implementation and monkey-patch seam.
- [x] Replace all 6 cross-module calls across four callers: SupplyFullEdit (1), SupplyCorrection (1), SupplyCorrectionFifoIntegration (1) and SupplyCorrectionOperation (3).
- [x] Preserve operation-type-aware hashing: only `MANUAL_STOCK_MOVEMENT` clones the payload and removes `recorded_at`; all other operation types hash the supplied payload unchanged. The resulting fingerprint still delegates to the existing public OperationState manual-payload hash API.
- [x] Add Core Foundation delegation coverage; retain Supply Correction FIFO integration and execution-core tests that monkey-patch the private hash helper.
- [x] Keep the separate generic `di3Sha256JsonHex_()` CryptoServices implementation unchanged. The possible duplicate low-level SHA-256 implementation remains a separate consolidation decision; this facade migration does not claim global hash centralization.

Fresh AST totals: **307** cross-module private call edges, **129** helper targets, **35** caller files and **131** file pairs. This is 6 fewer private cross-module edges than S6h and a cumulative reduction of **1,447** from the original 1,754 baseline (**82.5%**). AST confirms zero remaining cross-module calls to `di3BuildOperationPayloadHash_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1996](https://github.com/brusvv/dots_inventory-/actions/runs/47611067224) — PASS.
- [Package Build #2529](https://github.com/brusvv/dots_inventory-/actions/runs/47611067205) — PASS.
- [Release Pipeline #2585](https://github.com/brusvv/dots_inventory-/actions/runs/47611067194) — PASS.
- AST artifact: `15971086922`; production candidate artifact: `15970654404`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3FindSupplyByNumber_` (6 cross-module calls; owned by SupplyRepository). Review normalization, exact/partial matching, duplicate handling, physical row metadata and callers before exposing a public facade.

## S6j — SupplyDomain public supply-number lookup API (2026-12-06)

**Verified source/test HEAD:** `5e7b5c05891dda389e5bfcbc0febf36b86520d60`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindSupplyByNumber(supplyNumber)` as the public SupplyDomain facade; retain `di3FindSupplyByNumber_()` as the private implementation and same-module helper.
- [x] Replace all 6 cross-module calls across SupplyReceiving (3), SupplyFormLifecycle (1) and SupplyFullEdit (2). Same-module implementation details remain private.
- [x] Preserve exact lookup semantics: pass the supplied key unchanged to the private helper; the helper stringifies it using the existing `String(supplyNumber || "")` rule, performs the existing first-match lookup in `V3_Supplies` by column 1, returns `null` if missing, maps the row through the existing schema, and preserves physical `row_number`. No implicit trim, duplicate detection or new normalization was introduced.
- [x] Add Core Foundation delegation coverage asserting that the exact input value, including surrounding whitespace, reaches the private implementation.

Fresh AST totals: **301** cross-module private call edges, **128** helper targets, **35** caller files and **131** file pairs. This is 6 fewer private cross-module edges than S6i and a cumulative reduction of **1,453** from the original 1,754 baseline (**82.8%**). AST confirms zero remaining cross-module calls to `di3FindSupplyByNumber_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1997](https://github.com/brusvv/dots_inventory-/actions/runs/47615363270) — PASS.
- [Package Build #2531](https://github.com/brusvv/dots_inventory-/actions/runs/47615363318) — PASS.
- [Release Pipeline #2587](https://github.com/brusvv/dots_inventory-/actions/runs/47615363248) — PASS.
- AST artifact: `15972579940`; production candidate artifact: `15973460953`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetPendingStockOperations_` (6 cross-module calls; owned by OperationState). Review status filtering, operation ordering, journal read semantics and callers before exposing a public facade.

## S6k — OperationState public pending-stock-operation projection API (2026-12-06)

**Verified source/test HEAD:** `cfab626da64a0fe84f476690a84745583b94222b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetPendingStockOperations()` as the public OperationState facade; retain `di3GetPendingStockOperations_()` as the private implementation. The same-module fail-closed assertion continues to call the private helper.
- [x] Replace all 6 cross-module calls across StockCore (2), WarehouseViews (2), IncrementalFifo (1) and BackupRestore (1).
- [x] Preserve the existing fixed operation-type allowlist, TextFinder status selection (`PREPARED`, `RETRYABLE`, `QUARANTINED`), sheet-order projection and returned fields. No sorting, status expansion, caching or filtering changes were introduced.
- [x] Add Core Foundation delegation coverage and update the Warehouse Dashboard source-contract assertion to the public API.

Fresh AST totals: **295** cross-module private call edges, **127** helper targets, **35** caller files and **127** file pairs. This is 6 fewer private cross-module edges than S6j and a cumulative reduction of **1,459** from the original 1,754 baseline (**83.2%**). AST confirms zero remaining cross-module calls to `di3GetPendingStockOperations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1998](https://github.com/brusvv/dots_inventory-/actions/runs/47615564772) — PASS.
- [Package Build #2533](https://github.com/brusvv/dots_inventory-/actions/runs/47615564738) — PASS.
- [Release Pipeline #2589](https://github.com/brusvv/dots_inventory-/actions/runs/47615564725) — PASS.
- AST artifact: `15972764519`; production candidate artifact: `15973103144`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetTargetGrossMargin_` (6 cross-module calls; owned by SettingsRepository). Review settings fallback, parsing/validation, effective default and callers before exposing a public facade.

## S6l — SettingsRepository public target gross-margin API (2026-12-06)

**Verified source/test HEAD:** `0b8c7c0b2444ea8f47e4dbd7d223caea68cfd148`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetTargetGrossMargin()` as the public SettingsRepository facade; retain `di3GetTargetGrossMargin_()` as the private implementation.
- [x] Replace all 6 cross-module calls across StockCore (1), ProductCatalog (1) and WarehouseViews (4). Update ProductCatalog's optional-dependency guard to check the public facade; keep the existing 0.30 fallback when the facade is unavailable.
- [x] Preserve settings precedence and validation: a non-empty Settings value is parsed and invalid configured values throw; otherwise the legacy `Склад!B10` fallback is used, with the existing default margin for absent/invalid legacy values. No migration or settings writes were introduced.
- [x] Add Core Foundation delegation coverage. Retain the System Safety UX assertion against the private owner implementation because that test verifies its Settings repository and legacy fallback responsibilities.

Fresh AST totals: **289** cross-module private call edges, **126** helper targets, **35** caller files and **125** file pairs. This is 6 fewer private cross-module edges than S6k and a cumulative reduction of **1,465** from the original 1,754 baseline (**83.5%**). AST confirms zero remaining cross-module calls to `di3GetTargetGrossMargin_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1999](https://github.com/brusvv/dots_inventory-/actions/runs/47615721712) — PASS.
- [Package Build #2535](https://github.com/brusvv/dots_inventory-/actions/runs/47615721734) — PASS.
- [Release Pipeline #2591](https://github.com/brusvv/dots_inventory-/actions/runs/47615721718) — PASS.
- AST artifact: `15973775459`; production candidate artifact: `15973471577`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3NormalizeDiameter_` (6 cross-module calls; owned by ProductCatalog). Review accepted numeric/string formats, decimal separator and text preservation before exposing a public facade.

## S6m — ProductIdentity public diameter normalization API (2026-12-06)

**Verified source/test HEAD:** `498cdd8351202bd2e5e9074334dc56898f5c94c9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeDiameter(value, displayValue)` as the public ProductIdentity facade; retain `di3NormalizeDiameter_()` as the private implementation and same-module helper for identity-key and product-label construction.
- [x] Replace all 6 cross-module calls across ProductsRepository (1), StockCore (1), ProductCatalog (3) and ProductCatalogEntrypoints (1).
- [x] Preserve date-coercion detection, display-value precedence, text normalization, comma-to-dot conversion, optional `мм` suffix removal, numeric rounding to four decimal places and nonnumeric identity-part normalization. The return shape remains `{ value, invalidDate }`; invalid date-like inputs still return an empty value with `invalidDate: true`.
- [x] Add Core Foundation delegation coverage asserting both inputs pass through unchanged. Existing tests that exercise the private normalizer directly remain valid.

Fresh AST totals: **283** cross-module private call edges, **125** helper targets, **35** caller files and **125** file pairs. This is 6 fewer private cross-module edges than S6l and a cumulative reduction of **1,471** from the original 1,754 baseline (**83.9%**). AST confirms zero remaining cross-module calls to `di3NormalizeDiameter_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2000](https://github.com/brusvv/dots_inventory-/actions/runs/47615948167) — PASS.
- [Package Build #2537](https://github.com/brusvv/dots_inventory-/actions/runs/47615948164) — PASS.
- [Release Pipeline #2593](https://github.com/brusvv/dots_inventory-/actions/runs/47615948203) — PASS.
- AST artifact: `15973128745`; production candidate artifact: `15972984530`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RegisterPreparedOperation_` (6 cross-module calls; owned by OperationExecutor). This is a write-critical idempotency boundary: review immutable payload verification, duplicate-key behavior, durable payload-before-PREPARED ordering, read-back confirmation and test monkey-patches before exposing a public facade.

## S6n — OperationExecutor public prepared-operation registration API (2026-12-06)

**Verified source/test HEAD:** `f6802b1c3661587ce31887720644e1ca23b36f33`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RegisterPreparedOperation(spec)` as the public OperationExecutor facade; retain `di3RegisterPreparedOperation_()` as the private implementation and owner-local test seam.
- [x] Replace all 6 cross-module calls across StockCore, SupplyReceiving, OrderDomain, OrderWorkflow, SupplyFullEdit and SupplyCorrectionOperation.
- [x] Preserve the idempotency boundary exactly: required key/type/document fields, object payload requirement, optional hash-payload source, duplicate-key rejection, operation/document identity checks, payload-hash match, immutable-payload read-back, payload-before-PREPARED write order, row read-back verification and existing operation-record return shape.
- [x] Keep direct private-helper tests in Supply Correction execution-core coverage unchanged; add Core Foundation delegation coverage for exact spec identity and return passthrough.

Fresh AST totals: **277** cross-module private call edges, **124** helper targets, **35** caller files and **120** file pairs. This is 6 fewer private cross-module edges than S6m and a cumulative reduction of **1,477** from the original 1,754 baseline (**84.2%**). AST confirms zero remaining cross-module calls to `di3RegisterPreparedOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2001](https://github.com/brusvv/dots_inventory-/actions/runs/47616152095) — PASS.
- [Package Build #2539](https://github.com/brusvv/dots_inventory-/actions/runs/47616152013) — PASS.
- [Release Pipeline #2595](https://github.com/brusvv/dots_inventory-/actions/runs/47616152057) — PASS.
- AST artifact: `15973382644`; production candidate artifact: `15973756306`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3SetOperationStatus_` (6 cross-module calls; owned by OperationState). Review status-envelope fields, read-modify-write semantics, read-back confirmation, error propagation and caller expectations before exposing a public facade.

## S6o — OperationState public verified status-envelope writer API (2026-12-06)

**Verified source/test HEAD:** `ab7516a1daff72d4b5a328ca4f5851a3f4bc24a0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SetOperationStatus(operationRowNumber, status, committedAt, errorText)` as the public OperationState facade; retain `di3SetOperationStatus_()` as the private implementation.
- [x] Replace all 6 cross-module calls in OperationExecutor. Owner-local OperationState code and test harnesses that deliberately capture/monkey-patch the private helper remain unchanged; the facade dynamically delegates to the private implementation so those seams continue to work.
- [x] Preserve row-number validation, the single status-envelope read-modify-write, retention of payload hash/started_at/actor fields, committedAt/error placement, complete read-back comparison (including Date normalization), and existing failure propagation. No status transition policy or lock semantics were changed.
- [x] Add Core Foundation delegation coverage asserting all four arguments and return passthrough.

Fresh AST totals: **271** cross-module private call edges, **123** helper targets, **35** caller files and **119** file pairs. This is 6 fewer private cross-module edges than S6n and a cumulative reduction of **1,483** from the original 1,754 baseline (**84.5%**). AST confirms zero remaining cross-module calls to `di3SetOperationStatus_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2002](https://github.com/brusvv/dots_inventory-/actions/runs/47616325984) — PASS.
- [Package Build #2541](https://github.com/brusvv/dots_inventory-/actions/runs/47616325897) — PASS.
- [Release Pipeline #2597](https://github.com/brusvv/dots_inventory-/actions/runs/47616325918) — PASS.
- AST artifact: `15973233227`; production candidate artifact: `15974080168`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3AssertSupplyCorrectionFifoProjectionCurrent_` (5 cross-module calls; owned by SupplyCorrectionFifoPreview). Review snapshot version/hash comparison, stale-projection failure semantics and callers before exposing a public facade.

## S6p — SupplyCorrectionFifoIntegration public FIFO projection consistency guard (2026-12-06)

**Verified source/test HEAD:** `6c43c45405b54cb242820c533390a58ebb353069`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertSupplyCorrectionFifoProjectionCurrent(effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private guard implementation and direct private-helper tests.
- [x] Replace all 5 cross-module calls in StockCore.
- [x] Preserve backward compatibility for empty relation maps, the existing fingerprint read from AppMeta, exact fingerprint comparison and fail-closed error when correction relations exist but the FIFO projection has not been rebuilt. No projection rebuild or mutation is performed by this guard.
- [x] Add Core Foundation delegation coverage for the exact effective-map object and boolean result.

Fresh AST totals: **266** cross-module private call edges, **122** helper targets, **35** caller files and **119** file pairs. This is 5 fewer private cross-module edges than S6o and a cumulative reduction of **1,488** from the original 1,754 baseline (**84.8%**). AST confirms zero remaining cross-module calls to `di3AssertSupplyCorrectionFifoProjectionCurrent_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2003](https://github.com/brusvv/dots_inventory-/actions/runs/47616485893) — PASS.
- [Package Build #2543](https://github.com/brusvv/dots_inventory-/actions/runs/47616485866) — PASS.
- [Release Pipeline #2599](https://github.com/brusvv/dots_inventory-/actions/runs/47616486133) — PASS.
- AST artifact: `15973911379`; production candidate artifact: `15974005775`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildEffectiveDateTime_` (5 cross-module calls; owned by SchemaRegistry). Review local date/time parsing, timezone assumptions, validation and the distinction between calendar dates and effective timestamps before exposing a public facade.

## S6q — SchemaRegistry public effective date/time builder API (2026-12-06)

**Verified source/test HEAD:** `49f58458f816b62fa49c5466f43603266ea89ae9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD after correcting the Supply Workspace UX source-contract assertion to expect the public facade.

- [x] Add `di3BuildEffectiveDateTime(dateValue, timeValue, label)` as the public SchemaRegistry facade; retain `di3BuildEffectiveDateTime_()` as the private implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), SupplyDomain (1), SupplyReceiving (1) and OrderWorkspace (2).
- [x] Preserve strict Date-object validation, mandatory 24-hour `HH:mm` input, configured timezone formatting/parsing, rejection of nonexistent local times (including DST gaps), exact round-trip validation and zeroed seconds/milliseconds.
- [x] Add Core Foundation delegation coverage. Keep the private-helper behavioral tests in OrderTests unchanged; update source-contract assertions for cross-module callers while retaining owner-local private implementation assertions.
- [x] Correct the UX test assertion that verifies SupplyDomain's dependency: `di3ReadSupplyStageDateTime_()` now calls the public SchemaRegistry facade.

Fresh AST totals: **261** cross-module private call edges, **121** helper targets, **35** caller files and **116** file pairs. This is 5 fewer private cross-module edges than S6p and a cumulative reduction of **1,493** from the original 1,754 baseline (**85.1%**). AST confirms zero remaining cross-module calls to `di3BuildEffectiveDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2005](https://github.com/brusvv/dots_inventory-/actions/runs/47616785398) — PASS.
- [Package Build #2546](https://github.com/brusvv/dots_inventory-/actions/runs/47616785407) — PASS.
- [Release Pipeline #2602](https://github.com/brusvv/dots_inventory-/actions/runs/47616785401) — PASS.
- AST artifact: `15973463627`; production candidate artifact: `15973463624`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildFifoReplayPlan_` (5 cross-module calls; owned by IncrementalFifo). Review event ordering, movement/lot inputs, projection-only behavior, returned plan shape and all callers before exposing a public facade.

## S6r — FifoReplayCore public deterministic FIFO planner API (2026-12-06)

**Verified source/test HEAD:** `0154d1aa2bf35070b8bc35c13ef7e5a241417fdf`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildFifoReplayPlan(ledgerRows, detailRows, lotRows, cutoff)` as the public FifoReplayCore facade; retain `di3BuildFifoReplayPlan_()` as the private implementation and owner-local test seam.
- [x] Replace all 5 cross-module calls across IncrementalFifo (3) and SupplyCorrectionFifoPreview (2).
- [x] Preserve deterministic pure replay semantics: detail/lot identity validation, source-row integrity checks, cutoff filtering, event and lot ordering, correction-inherited FIFO tie-break identities, allocation/cost calculations and the existing replay-plan shape. No persistence or orchestration was added to the pure core.
- [x] Add Core Foundation delegation coverage for all four inputs and result passthrough. Keep direct private-helper behavior tests and test harness monkey-patches unchanged; the public facade delegates dynamically to the private implementation.

Fresh AST totals: **256** cross-module private call edges, **120** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6q and a cumulative reduction of **1,498** from the original 1,754 baseline (**85.4%**). AST confirms zero remaining cross-module calls to `di3BuildFifoReplayPlan_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2006](https://github.com/brusvv/dots_inventory-/actions/runs/47616997236) — PASS.
- [Package Build #2548](https://github.com/brusvv/dots_inventory-/actions/runs/47616997245) — PASS.
- [Release Pipeline #2604](https://github.com/brusvv/dots_inventory-/actions/runs/47616997246) — PASS.
- AST artifact: `15973692083`; production candidate artifact: `15973183622`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOptionalNonnegativeNumberValidation_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6s — MenuAndFilterUtils public optional nonnegative validation API (2026-12-06)

**Verified source/test HEAD:** `76b872153d88fc67deb60c51c66b137a4eb5bc18`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS on this exact HEAD.

- [x] Add `di3BuildOptionalNonnegativeNumberValidation(maxValue)` as the public MenuAndFilterUtils facade; retain the private builder implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), ProductCatalog (1), SupplyDomain (1) and OrderWorkspace (2).
- [x] Preserve the existing default maximum of 1,000,000,000, numeric coercion, rejection of non-finite/negative limits, and the same Google Sheets validation rule (`requireNumberBetween(0, limit)`, invalid values disallowed). No field-specific limits or new normalization were introduced.
- [x] Add Core Foundation delegation coverage asserting the exact maximum argument and return passthrough.

Fresh AST totals: **251** cross-module private call edges, **119** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6r and a cumulative reduction of **1,503** from the original 1,754 baseline (**85.7%**). AST confirms zero remaining cross-module calls to `di3BuildOptionalNonnegativeNumberValidation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2007](https://github.com/brusvv/dots_inventory-/actions/runs/47617206865) — PASS.
- [Package Build #2550](https://github.com/brusvv/dots_inventory-/actions/runs/47617206883) — PASS.
- [Release Pipeline #2606](https://github.com/brusvv/dots_inventory-/actions/runs/47617206860) — PASS.
- [GitHub branch selector #253](https://github.com/brusvv/dots_inventory-/actions/runs/47617206911) — PASS.
- AST artifact: `15973957535`; production candidate artifact: `15973409551`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOptionalPositiveIntegerValidation_` (5 cross-module calls; owned by MenuAndFilterUtils). Review cell-reference normalization, integer bounds, default maximum, formula-separator handling and callers before exposing a public facade.

## S6t — MenuAndFilterUtils public optional positive-integer validation API (2026-12-06)

**Verified source/test HEAD:** `fca22841eb2b42afe1de771b9b8b98916aa1a5e6`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS on this exact HEAD.

- [x] Add `di3BuildOptionalPositiveIntegerValidation(cellA1, maxValue)` as the public MenuAndFilterUtils facade; retain the private builder implementation.
- [x] Replace all 5 cross-module calls across ProductCatalog (1), SupplyDomain (2) and OrderWorkspace (2).
- [x] Preserve cell-reference trim/uppercase normalization and strict A1 validation, default maximum of 100,000,000, positive integer bound validation, locale-aware formula argument separator and the optional-cell formula contract (`OR(cell="", AND(ISNUMBER(cell), cell=INT(cell), cell>=1, cell<=limit))`). Invalid values remain disallowed.
- [x] Add Core Foundation delegation coverage asserting both inputs and return passthrough.

Fresh AST totals: **246** cross-module private call edges, **118** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6s and a cumulative reduction of **1,508** from the original 1,754 baseline (**86.0%**). AST confirms zero remaining cross-module calls to `di3BuildOptionalPositiveIntegerValidation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2008](https://github.com/brusvv/dots_inventory-/actions/runs/47617412327) — PASS.
- [Package Build #2552](https://github.com/brusvv/dots_inventory-/actions/runs/47617412334) — PASS.
- [Release Pipeline #2608](https://github.com/brusvv/dots_inventory-/actions/runs/47617412431) — PASS.
- [GitHub branch selector #254](https://github.com/brusvv/dots_inventory-/actions/runs/47617412404) — PASS.
- AST artifact: `15973464930`; production candidate artifact: `15974077309`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildSupplyFinancialPlan_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6u — SupplyDomain public supply financial-plan API (2026-12-06)

**Verified source/test HEAD:** `22dbd8b6d8992f582a2846d94127278f4ce549e3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyFinancialPlan(input)` as the public SupplyDomain facade; retain `di3BuildSupplyFinancialPlan_()` as the private implementation and same-module helper.
- [x] Replace all 5 cross-module calls across HistoricalSupply (1), SupplyFullEdit (3) and SupplyCorrectionOperation (1).
- [x] Preserve the normalized draft contract: required lines and product/pack identity, integer pack quantities, nonnegative purchase prices, duplicate product/pack rejection, cents-based discount and shipping allocation, seller/partner discount caps, line-level final costs, totals and currency fallback. No pricing, allocation or rounding rules were changed.
- [x] Add Core Foundation delegation coverage asserting the exact input object and return passthrough. Keep direct private-helper behavior tests in SupplyFullEdit tests unchanged.

Fresh AST totals: **241** cross-module private call edges, **117** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6t and a cumulative reduction of **1,513** from the original 1,754 baseline (**86.3%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyFinancialPlan_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2009](https://github.com/brusvv/dots_inventory-/actions/runs/47617700683) — PASS.
- [Package Build #2554](https://github.com/brusvv/dots_inventory-/actions/runs/47617700613) — PASS.
- [Release Pipeline #2610](https://github.com/brusvv/dots_inventory-/actions/runs/47617700406) — PASS.
- AST artifact: `15973789383`; production candidate artifact: `15973938542`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3EnsureProductPublicCodes_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6v — StockCore public product-code ensure API (2026-12-06)

**Verified source/test HEAD:** `61cfc61bb3cf7ef88bb34de1d548f3f6eb71e0ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureProductPublicCodes()` as the public StockCore facade; retain `di3EnsureProductPublicCodes_()` as the private implementation and test seam.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), ProductCatalog (2), SupplyDomain (1) and OrderWorkspace (1).
- [x] Preserve the lock boundary, no-op behavior when required sheets are absent, duplicate product/code validation, existing PRD sequence discovery, deterministic sequential code allocation, append-only behavior and `{ added }` result. No code reassignment or product-row mutation was introduced.
- [x] Add Core Foundation delegation coverage. The read-only product option-index test continues to monkey-patch the private helper; the public facade dynamically delegates to it, preserving the existing test seam and skip behavior.

Fresh AST totals: **236** cross-module private call edges, **116** helper targets, **35** caller files and **114** file pairs. This is 5 fewer private cross-module edges than S6u and a cumulative reduction of **1,518** from the original 1,754 baseline (**86.5%**). AST confirms zero remaining cross-module calls to `di3EnsureProductPublicCodes_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2010](https://github.com/brusvv/dots_inventory-/actions/runs/47617940865) — PASS.
- [Package Build #2556](https://github.com/brusvv/dots_inventory-/actions/runs/47617940883) — PASS.
- [Release Pipeline #2612](https://github.com/brusvv/dots_inventory-/actions/runs/47617940957) — PASS.
- AST artifact: `15974192373`; production candidate artifact: `15974127660`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ListActiveProductsForWarehouse_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6w — StockCore public active warehouse-products API (2026-12-06)

**Verified source/test HEAD:** `8cc16f0c31ffe0de37782d05706f9a8bc45da68e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ListActiveProductsForWarehouse()` as the public StockCore facade; retain `di3ListActiveProductsForWarehouse_()` as the private implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (3), SupplyDomain (1) and OrderWorkspace (1).
- [x] Preserve the existing repository-backed full product list, Russian-locale label sorting, and active filter semantics (`active !== false` and string `"false"` excluded). No caching, reordering or inactive-product handling changes were introduced.
- [x] Add Core Foundation delegation coverage asserting the returned ordered-list reference and call count.

Fresh AST totals: **231** cross-module private call edges, **115** helper targets, **35** caller files and **112** file pairs. This is 5 fewer private cross-module edges than S6v and a cumulative reduction of **1,523** from the original 1,754 baseline (**86.8%**). AST confirms zero remaining cross-module calls to `di3ListActiveProductsForWarehouse_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2011](https://github.com/brusvv/dots_inventory-/actions/runs/47618157871) — PASS.
- [Package Build #2558](https://github.com/brusvv/dots_inventory-/actions/runs/47618157873) — PASS.
- [Release Pipeline #2614](https://github.com/brusvv/dots_inventory-/actions/runs/47618157877) — PASS.
- AST artifact: `15974317555`; production candidate artifact: `15974606011`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3PreflightFifoForProductsScoped_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6x — IncrementalFifo public scoped preflight API (2026-12-06)

**Verified source/test HEAD:** `a1083d7ea0a9ae6a13e9b835280106d7f0fc91de`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3PreflightFifoForProductsScoped(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds)` as the public IncrementalFifo facade; retain the private implementation.
- [x] Replace all 5 cross-module calls across SupplyReceiving (1) and OrderWorkflow (4).
- [x] Preserve the read-only scoped preflight contract: derive the affected product set from explicit IDs and candidate ledger rows; read only those products' histories and active projections; preserve physical row metadata; append candidate rows only to in-memory inputs; include correction-aware overlays when relations exist; and validate tail or full product replay without persisting FIFO state.
- [x] Add Core Foundation delegation coverage asserting all four inputs and result passthrough. No existing test monkey-patches or source-contract assertions required changes.

Fresh AST totals: **226** cross-module private call edges, **114** helper targets, **35** caller files and **112** file pairs. This is 5 fewer private cross-module edges than S6w and a cumulative reduction of **1,528** from the original 1,754 baseline (**87.1%**). AST confirms zero remaining cross-module calls to `di3PreflightFifoForProductsScoped_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2012](https://github.com/brusvv/dots_inventory-/actions/runs/47618393003) — PASS.
- [Package Build #2560](https://github.com/brusvv/dots_inventory-/actions/runs/47618393060) — PASS.
- [Release Pipeline #2616](https://github.com/brusvv/dots_inventory-/actions/runs/47618392982) — PASS.
- AST artifact: `15974128452`; production candidate artifact: `15974765927`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadTableColumnValues_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6y — SchemaRegistry public single-column table reader API (2026-12-06)

**Verified source/test HEAD:** `b50dd74a8832a148fefccc18139dee7fc194daed`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadTableColumnValues(sheetName, columnIndexZeroBased)` as the public SchemaRegistry facade; retain `di3ReadTableColumnValues_()` as the private implementation.
- [x] Replace all 5 cross-module calls across SupplyDomain (1), OrderDomain (1), OrderWorkflow (1) and SupplyCorrectionRelations (2).
- [x] Preserve schema-name validation, integer zero-based column bounds, sheet-not-found behavior, empty result when the table has no data rows, and the original column values in physical sheet order. No row projection, sorting, coercion or caching was added.
- [x] Add Core Foundation delegation coverage asserting the exact table name, zero-based index and return passthrough.

Fresh AST totals: **221** cross-module private call edges, **113** helper targets, **34** caller files and **108** file pairs. This is 5 fewer private cross-module edges than S6x and a cumulative reduction of **1,533** from the original 1,754 baseline (**87.4%**). AST confirms zero remaining cross-module calls to `di3ReadTableColumnValues_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2013](https://github.com/brusvv/dots_inventory-/actions/runs/47618637461) — PASS.
- [Package Build #2562](https://github.com/brusvv/dots_inventory-/actions/runs/47618637408) — PASS.
- [Release Pipeline #2618](https://github.com/brusvv/dots_inventory-/actions/runs/47618637407) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6z — DateTimeCore public effective date/time splitter API (2026-12-06)

**Verified source/test HEAD:** `848124f63dda3014e429d71f41675e1e038c59cd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SplitEffectiveDateTime(value, label)` as the public DateTimeCore facade; retain `di3SplitEffectiveDateTime_()` as the private implementation and same-module helper.
- [x] Replace all 5 cross-module calls across WarehouseManager (3) and SupplyDomain (2). The same-module register-input parser continues to use the private helper.
- [x] Preserve strict date conversion, configured-timezone calendar-date extraction, noon normalization of the date component, and `HH:mm` display-time extraction. The facade introduces no timezone conversion or date mutation of its own.
- [x] Add Core Foundation delegation coverage for the exact value and label. Existing register effective-input tests continue to verify the private helper's availability.

Fresh AST totals: **216** cross-module private call edges, **112** helper targets, **34** caller files and **106** file pairs. This is 5 fewer private cross-module edges than S6y and a cumulative reduction of **1,538** from the original 1,754 baseline (**87.7%**). AST confirms zero remaining cross-module calls to `di3SplitEffectiveDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2014](https://github.com/brusvv/dots_inventory-/actions/runs/47622885275) — PASS.
- [Package Build #2563](https://github.com/brusvv/dots_inventory-/actions/runs/47622885272) — PASS.
- [Release Pipeline #2619](https://github.com/brusvv/dots_inventory-/actions/runs/47622885265) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6aa — OrderWorkspaceHooks public projection dispatcher API (2026-12-06)

**Verified source/test HEAD:** `e885aeeff3ca799afa27816671792c901e8b71dd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshOrderWorkspaceProjections(context)` as the public OrderWorkspaceHooks facade; retain `di3RefreshOrderWorkspaceProjections_()` as the private implementation.
- [x] Replace all 5 cross-module calls in OrderWorkflow.
- [x] Preserve the shared context object, lexicographically sorted hook-key execution order, callback invocation and result shape `{ executed, hook_keys }`. No per-hook error isolation was added; an exception continues to propagate and stop the dispatch as before.
- [x] Add Core Foundation delegation coverage. Update the Catalog/Order UX dispatch test to exercise the public API; retain the hook registry and callback assertions.

Fresh AST totals: **211** cross-module private call edges, **111** helper targets, **34** caller files and **105** file pairs. This is 5 fewer private cross-module edges than S6z and a cumulative reduction of **1,543** from the original 1,754 baseline (**88.0%**). AST confirms zero remaining cross-module calls to `di3RefreshOrderWorkspaceProjections_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2015](https://github.com/brusvv/dots_inventory-/actions/runs/47622999967) — PASS.
- [Package Build #2564](https://github.com/brusvv/dots_inventory-/actions/runs/47622999961) — PASS.
- [Release Pipeline #2620](https://github.com/brusvv/dots_inventory-/actions/runs/47622999930) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6ab — WarehouseViews public post-commit refresh API (2026-12-06)

**Verified source/test HEAD:** `070271be861eea1423ff3edb5277009094f8eb27`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshWarehouseViewsAfterCommit(sourceLabel)` as the public WarehouseViews facade; retain `di3RefreshWarehouseViewsAfterCommit_()` as the private implementation.
- [x] Replace all 5 cross-module calls and optional-availability guards across WarehouseManager (1), SupplyReceiving (2), OrderWorkspace (1) and HistoricalSupply (1).
- [x] Preserve best-effort post-commit semantics: attempt `di3RefreshWarehouseViews()`; on failure, derive the same error message, attempt the existing toast using the supplied source label (or `Склад`), swallow toast failures, and return `{ refreshed: false, error }`. The refresh error does not roll back or reclassify the already-committed operation.
- [x] Add Core Foundation delegation coverage for the exact source label and result passthrough. No test suites monkey-patched or asserted the old private call sites.

Fresh AST totals: **206** cross-module private call edges, **110** helper targets, **34** caller files and **101** file pairs. This is 5 fewer private cross-module edges than S6aa and a cumulative reduction of **1,548** from the original 1,754 baseline (**88.3%**). AST confirms zero remaining cross-module calls to `di3RefreshWarehouseViewsAfterCommit_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2016](https://github.com/brusvv/dots_inventory-/actions/runs/47623142233) — PASS.
- [Package Build #2565](https://github.com/brusvv/dots_inventory-/actions/runs/47623142231) — PASS.
- [Release Pipeline #2621](https://github.com/brusvv/dots_inventory-/actions/runs/47623142225) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3RequireLedgerSequence_` (5 cross-module calls, IncrementalFifo owner) and `di3SupplyFullEditHash_` (5 calls, CryptoServices owner). Review their invariants and test seams before selecting the next migration.

## S6ac — IncrementalFifo public ledger-sequence validator API (2026-12-06)

**Verified source/test HEAD:** `14907078401ea1167d4598b979eb1529a1804d14`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RequireLedgerSequence(value, movementId)` as the public IncrementalFifo facade; retain `di3RequireLedgerSequence_()` as the private implementation.
- [x] Replace all 5 cross-module calls across StockCore (1), SupplyReceiving (1), OrderWorkflow (2) and SupplyCorrectionExecutionCore (1). Same-module IncrementalFifo code remains private.
- [x] Preserve coercion through `Number(value)`, the positive safe-integer requirement, the exact error message (including the existing `String(movementId || "")` fallback), and the numeric return value. No sequence allocation or ledger mutation was added to the validator.
- [x] Add Core Foundation delegation coverage asserting both original arguments and return passthrough. Keep the Supply Correction execution-core test that monkey-patches the private validator unchanged; the facade dynamically delegates to that seam.

Fresh AST totals: **201** cross-module private call edges, **109** helper targets, **34** caller files and **100** file pairs. This is 5 fewer private cross-module edges than S6ab and a cumulative reduction of **1,553** from the original 1,754 baseline (**88.5%**). AST confirms zero remaining cross-module calls to `di3RequireLedgerSequence_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2017](https://github.com/brusvv/dots_inventory-/actions/runs/47623416783) — PASS.
- [Package Build #2567](https://github.com/brusvv/dots_inventory-/actions/runs/47623416857) — PASS.
- [Release Pipeline #2623](https://github.com/brusvv/dots_inventory-/actions/runs/47623416785) — PASS.
- AST artifact: `15976496798`; production candidate artifact: `15976083246`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3SupplyFullEditHash_` (5 cross-module calls; owned by CryptoServices). Review its historical alias semantics, input serialization and existing test monkey-patches before deciding whether the public facade should expose this legacy name or a more generic hash API.

## S6ad — CryptoServices public JSON SHA-256 fingerprint API (2026-12-06)

**Verified source/test HEAD:** `111f1cc02eafb64c4103e34e58bcd329049146ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3Sha256JsonHex(value)` as the public CryptoServices facade; retain `di3Sha256JsonHex_()` as the private implementation.
- [x] Replace all 5 cross-module calls in SupplyCorrection (2) and SupplyCorrectionOperation (3), moving callers off the deprecated `di3SupplyFullEditHash_()` compatibility alias. The deprecated alias remains owner-local and delegates to the same implementation.
- [x] Preserve `JSON.stringify(value)` serialization without key sorting, UTF-8 SHA-256 digesting and lowercase two-digit hexadecimal output. No payload normalization or canonical key ordering was introduced.
- [x] Add Core Foundation delegation coverage asserting payload identity and return passthrough. Existing SupplyFullEdit tests that exercise the private SHA helper remain unchanged.
- [x] Keep OperationState's separate manual-operation payload hashing implementation unchanged. This API migration does not claim that all SHA-256 implementations have been consolidated.

Fresh AST totals: **196** cross-module private call edges, **108** helper targets, **33** caller files and **98** file pairs. This is 5 fewer private cross-module edges than S6ac and a cumulative reduction of **1,558** from the original 1,754 baseline (**88.8%**). AST confirms zero remaining cross-module calls to `di3SupplyFullEditHash_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2018](https://github.com/brusvv/dots_inventory-/actions/runs/47623606402) — PASS.
- [Package Build #2569](https://github.com/brusvv/dots_inventory-/actions/runs/47623606434) — PASS.
- [Release Pipeline #2625](https://github.com/brusvv/dots_inventory-/actions/runs/47623606406) — PASS.
- AST artifact: `15975654723`; production candidate artifact: `15977045050`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3AssertNoBackdatedMovementBeforeReturnedOrder_` (4 cross-module calls). Review the stock-ledger chronological guard, return-order lookup, inclusive/exclusive date boundary and failure behavior before selecting its owning module and public facade name.

## S6ae — StockCore public returned-order chronology guard API (2026-12-06)

**Verified source/test HEAD:** `ae0696a60e35b4e4cf07ba5de38194957745fad9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertNoBackdatedMovementBeforeReturnedOrder(productId, effectiveAt, operationLabel)` as the public StockCore facade; retain the private guard and owner-local calls.
- [x] Replace all 4 cross-module calls across SupplyReceiving (1) and OrderWorkflow (3). StockCore's own manual-stock and receipt-specific wrapper paths continue to use the private helper.
- [x] Preserve the early success result when order sheets are missing/empty; convert the candidate movement time with the existing strict date parser; consider only orders whose status is exactly `Возврат` and which have a dispatch timestamp; reject only when the proposed movement time is strictly earlier than the returned order's dispatch time; reject only when the same product occurs in one of those returned orders. Equal timestamps remain allowed.
- [x] Preserve the existing error wording and affected order-number list. No FIFO replay, order mutation, locking or chronology policy was added to the facade.
- [x] Add Core Foundation delegation coverage asserting all three original arguments and return passthrough. No existing test suite monkey-patched or asserted the old private call sites.

Fresh AST totals: **192** cross-module private call edges, **107** helper targets, **33** caller files and **98** file pairs. This is 4 fewer private cross-module edges than S6ad and a cumulative reduction of **1,562** from the original 1,754 baseline (**89.1%**). AST confirms zero remaining cross-module calls to `di3AssertNoBackdatedMovementBeforeReturnedOrder_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2019](https://github.com/brusvv/dots_inventory-/actions/runs/47623799115) — PASS.
- [Package Build #2571](https://github.com/brusvv/dots_inventory-/actions/runs/47623799125) — PASS.
- [Release Pipeline #2627](https://github.com/brusvv/dots_inventory-/actions/runs/47623799145) — PASS.
- AST artifact: `15976578161`; production candidate artifact: `15976916737`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3AssignLedgerSequencesToLines_` (4 cross-module calls; IncrementalFifo owner). Review its batch-size constraints, allocation locking, sequence assignment mutation and caller retry/idempotency boundaries before exposing a public facade.

## S6af — IncrementalFifo public ledger-sequence assignment API (2026-12-06)

**Verified source/test HEAD:** `2f6081402d5a9b87fd74af88d1ec9329b58c9ab0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssignLedgerSequencesToLines(lines)` as the public IncrementalFifo facade; retain `di3AssignLedgerSequencesToLines_()` as the private implementation.
- [x] Replace all 4 cross-module calls across StockCore (1), SupplyReceiving (1) and OrderWorkflow (2). Same-module IncrementalFifo allocation logic remains private.
- [x] Preserve the caller-owned ScriptLock contract: the facade does not acquire a lock. The private allocator still rejects calls outside the active ScriptLock, rejects empty/non-array line collections, validates the existing ledger sequence index and pending FIFO run state, guards the safe-integer upper bound, mutates each supplied line with its assigned sequence, and returns the assigned sequence array.
- [x] Add Core Foundation delegation coverage asserting the exact lines-array identity and return passthrough. No existing test suite directly referenced or monkey-patched the private assignment helper.

Fresh AST totals: **188** cross-module private call edges, **106** helper targets, **33** caller files and **96** file pairs. This is 4 fewer private cross-module edges than S6ae and a cumulative reduction of **1,566** from the original 1,754 baseline (**89.3%**). AST confirms zero remaining cross-module calls to `di3AssignLedgerSequencesToLines_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2020](https://github.com/brusvv/dots_inventory-/actions/runs/47624009510) — PASS.
- [Package Build #2573](https://github.com/brusvv/dots_inventory-/actions/runs/47624009494) — PASS.
- [Release Pipeline #2629](https://github.com/brusvv/dots_inventory-/actions/runs/47624009593) — PASS.
- AST artifact: `15976668058`; production candidate artifact: `15977041344`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3BuildSupplyCorrectionTargetLotRemainingMap_` and `di3GetOrderItems_` (4 cross-module calls each). Review correction lot valuation/remaining-quantity semantics and order-item row projection/ordering respectively before selecting the next migration.

## S6ag — OrderDomain public order-items repository API (2026-12-06)

**Verified source/test HEAD:** `2776b23d4128ee25402c956291b57a591cc7356b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOrderItems(orderId)` as the public OrderDomain facade; retain `di3GetOrderItems_()` as the private implementation and test seam.
- [x] Replace all 4 cross-module calls in OrderWorkflow.
- [x] Preserve the read from `V3_OrderItems` by the existing zero-based order-ID column, schema-header-to-record mapping, physical `row_number`, ascending numeric `line_no` sort and empty-array behavior. No row filtering, caching or mutation was introduced.
- [x] Add Core Foundation delegation coverage for the exact order ID and return passthrough. Keep OrderTests that monkey-patch the private loader unchanged; the public facade delegates dynamically so those seams remain effective.

Fresh AST totals: **184** cross-module private call edges, **105** helper targets, **33** caller files and **96** file pairs. This is 4 fewer private cross-module edges than S6af and a cumulative reduction of **1,570** from the original 1,754 baseline (**89.5%**). AST confirms zero remaining cross-module calls to `di3GetOrderItems_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2021](https://github.com/brusvv/dots_inventory-/actions/runs/47624178404) — PASS.
- [Package Build #2575](https://github.com/brusvv/dots_inventory-/actions/runs/47624178396) — PASS.
- [Release Pipeline #2631](https://github.com/brusvv/dots_inventory-/actions/runs/47624178447) — PASS.
- AST artifact: `15976702123`; production candidate artifact: `15976497906`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3BuildSupplyCorrectionTargetLotRemainingMap_` and `di3HydrateSupplyFullEditRow_` (4 cross-module calls each). Review correction FIFO lot remaining-quantity derivation and full-edit hydration/projection contracts before selecting the next migration.

## S6ah — SupplyCorrectionFifoIntegration public target-lot remaining-map API (2026-12-06)

**Verified source/test HEAD:** `946233928d34b1a0941fae94a4e3e014447e549e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionTargetLotRemainingMap(candidateRemainingLots, allLotRows, supersededMovementIds)` as the public SupplyCorrectionFifoIntegration facade; retain the private pure implementation.
- [x] Replace all 4 cross-module calls in IncrementalFifo, including the optional-facade availability check in FULL replay recovery.
- [x] Preserve the returned null-prototype lot-ID map; validate candidate lot IDs and nonnegative safe-integer remaining quantities; reject duplicate candidate lot IDs; set missing superseded physical lots to zero; reject any effective physical lot omitted by the candidate replay. No source rows are mutated.
- [x] Add Core Foundation delegation coverage for all three input identities and result passthrough. Keep the FIFO integration behavioral tests that call the private helper directly; update only the source-contract assertion to expect the public cross-module facade.
- [x] Update the focused FIFO runner with a dynamic optional facade adapter. It delegates to a test-provided private helper when present and reports the public facade as unavailable otherwise, preserving the runner's legacy optional-module fallback behavior.

Fresh AST totals: **180** cross-module private call edges, **104** helper targets, **33** caller files and **95** file pairs. This is 4 fewer private cross-module edges than S6ag and a cumulative reduction of **1,574** from the original 1,754 baseline (**89.7%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyCorrectionTargetLotRemainingMap_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2025](https://github.com/brusvv/dots_inventory-/actions/runs/47624632160) — PASS.
- [Package Build #2580](https://github.com/brusvv/dots_inventory-/actions/runs/47624632155) — PASS.
- [Release Pipeline #2634](https://github.com/brusvv/dots_inventory-/actions/runs/47624632164) — PASS.
- AST artifact: `15976643039`; production candidate artifact: `15977280837`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3HydrateSupplyFullEditRow_`, `di3InstallUnifiedEditTrigger_`, `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review their read/write boundaries, trigger lifecycle and form validation contracts before selecting the next migration.

## S6ai — SupplyFullEdit public row hydration API (2026-12-06)

**Verified source/test HEAD:** `08e998acf7a1001f105c49377ef0bd4a433e5c8e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3HydrateSupplyFullEditRow(row, kind)` as the public SupplyFullEdit facade; retain `di3HydrateSupplyFullEditRow_()` as the private implementation and owner-local call path.
- [x] Replace all 4 cross-module calls in SupplyCorrectionOperation.
- [x] Preserve defensive row copying via `slice()`; for `SUPPLY`, convert nonempty date fields at indexes 4, 5, 6, 7, 16, 17 and 18 to Date objects; for item rows, convert indexes 17 and 18. Empty/null values remain empty strings. No input-row mutation or additional date validation was introduced.
- [x] Add Core Foundation delegation coverage asserting the exact row-array identity, kind and return passthrough. No existing test suite directly referenced or monkey-patched the private hydrator.

Fresh AST totals: **176** cross-module private call edges, **103** helper targets, **33** caller files and **94** file pairs. This is 4 fewer private cross-module edges than S6ah and a cumulative reduction of **1,578** from the original 1,754 baseline (**90.0%**). AST confirms zero remaining cross-module calls to `di3HydrateSupplyFullEditRow_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2026](https://github.com/brusvv/dots_inventory-/actions/runs/47624860268) — PASS.
- [Package Build #2582](https://github.com/brusvv/dots_inventory-/actions/runs/47624860295) — PASS.
- [Release Pipeline #2636](https://github.com/brusvv/dots_inventory-/actions/runs/47624860307) — PASS.
- AST artifact: `15976749534`; production candidate artifact: `15977550430`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3InstallUnifiedEditTrigger_`, `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review trigger ownership/cleanup, numeric coercion and supply-form line resolution respectively before selecting the next migration.

## S6aj — TriggerLifecycle public unified edit-trigger installer API (2026-12-06)

**Verified source/test HEAD:** `651e2b2440b75cbf40659e9e412b32942f412265`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3InstallUnifiedEditTrigger()` as the public TriggerLifecycle facade; retain `di3InstallUnifiedEditTrigger_()` as the private implementation and owner-local compatibility alias.
- [x] Replace all 4 cross-module calls across WarehouseManager, ProductCatalog, SupplyDomain and FinanceDashboard.
- [x] Preserve no-op behavior when `ScriptApp` is unavailable; enumerate project triggers; retain one existing `di3UnifiedOnEdit` trigger; delete duplicate unified and legacy managed workspace triggers after enumeration; create the unified spreadsheet `onEdit` trigger only when no keeper exists; and return the same boolean result.
- [x] Add Core Foundation delegation coverage. Keep TriggerLifecycle tests that directly exercise the private installer for missing ScriptApp, stale-trigger cleanup and idempotent installation unchanged.

Fresh AST totals: **172** cross-module private call edges, **102** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6ai and a cumulative reduction of **1,582** from the original 1,754 baseline (**90.2%**). AST confirms zero remaining cross-module calls to `di3InstallUnifiedEditTrigger_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2027](https://github.com/brusvv/dots_inventory-/actions/runs/47625058013) — PASS.
- [Package Build #2584](https://github.com/brusvv/dots_inventory-/actions/runs/47625058020) — PASS.
- [Release Pipeline #2638](https://github.com/brusvv/dots_inventory-/actions/runs/47625058047) — PASS.
- AST artifact: `15976543803`; production candidate artifact: `15976548901`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, trigger installation in a live project or production deployment was performed.

**Next bounded candidates for audit:** `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review percent-input coercion/validation and the supply-form row-to-domain projection contract before selecting the next migration.

## S6ak — OrderDomain public percentage-cell normalizer API (2026-12-06)

**Verified source/test HEAD:** `828bb39e8aec1efb8b71846b70f56397e29247d3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeOrderPercentInput(value, numberFormat, fieldName)` as the public OrderDomain facade; retain `di3NormalizeOrderPercentInput_()` as the private implementation.
- [x] Replace all 4 cross-module calls in OrderWorkspace (commission and discount fields for standard orders and historical sales).
- [x] Preserve blank/null-to-zero handling, numeric coercion, rejection of non-finite/negative values, removal of quoted number-format literals before checking for native percent formatting, fraction passthrough for native percent cells, divide-by-100 for literal-percent cells, and the inclusive 0–100% bound. Keep the existing field-specific error wording.
- [x] Add Core Foundation delegation coverage asserting the exact value, number format and field label. Keep OrderTests that directly verify native-percent and literal-percent conversions through the private helper unchanged.

Fresh AST totals: **168** cross-module private call edges, **101** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6aj and a cumulative reduction of **1,586** from the original 1,754 baseline (**90.4%**). AST confirms zero remaining cross-module calls to `di3NormalizeOrderPercentInput_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2028](https://github.com/brusvv/dots_inventory-/actions/runs/47625239462) — PASS.
- [Package Build #2586](https://github.com/brusvv/dots_inventory-/actions/runs/47625239399) — PASS.
- [Release Pipeline #2640](https://github.com/brusvv/dots_inventory-/actions/runs/47625239404) — PASS.
- AST artifact: `15977113395`; production candidate artifact: `15976839983`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3ResolveSupplyFormLines_` (4 cross-module calls; SupplyDomain owner). Review its source row/field resolution, product/pack-variant identity handling, ordering and invalid-row behavior before exposing a public facade.

## S6al — SupplyDomain public supply-form line resolver API (2026-12-06)

**Verified source/test HEAD:** `e08723b63633188d328e7d2e79fd3336cf11c15d`. The initial source commit `c2d2129` exposed the facade and migrated callers; the first CI run identified three stale source-contract assertions in the full-edit tests. Those assertions were updated to verify the public API, and all CI gates then passed on the verified HEAD below.

- [x] Add `di3ResolveSupplyFormLines(createVariants, readOnlyCatalog, lineSnapshot)` as the public SupplyDomain facade; retain `di3ResolveSupplyFormLines_()` as the private implementation.
- [x] Replace all 4 cross-module calls across HistoricalSupply (1) and SupplyFullEdit (3). Same-module owner calls remain private.
- [x] Preserve the shared form/catalogue snapshot contract. Read-only preview resolves existing variants or preview IDs and does not create pack variants; materialization uses the supplied snapshot and creates missing variants only when explicitly requested. Preserve validation, line ordering and error behavior.
- [x] Add Core Foundation delegation coverage. Update the three full-edit source-contract assertions to follow the new public cross-module contract; keep direct tests of the private implementation intact.

Fresh AST totals: **164** cross-module private call edges, **100** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6ak and a cumulative reduction of **1,590** from the original 1,754 baseline (**90.6%**). AST confirms zero remaining cross-module calls to `di3ResolveSupplyFormLines_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact verified HEAD:
- [Apps Script Quality Gates #2030](https://github.com/brusvv/dots_inventory-/actions/runs/47628137891) — PASS.
- [Package Build #2589](https://github.com/brusvv/dots_inventory-/actions/runs/47628137861) — PASS.
- [Release Pipeline #2643](https://github.com/brusvv/dots_inventory-/actions/runs/47628137867) — PASS.
- AST artifact: `15978985479`; production candidate artifact: `15978870364`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

## S6am — ProductIdentity public product identity-key API (2026-12-06)

**Verified source/test HEAD:** `9ff06bfa120a572868055f651fed1f91a832c4f3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildIdentityKey(brand, model, diameter)` as the public ProductIdentity facade; retain `di3BuildIdentityKey_()` as the private implementation.
- [x] Replace all 3 cross-module calls in StockCore, ProductCatalog and ProductCatalogEntrypoints. Same-module ProductIdentity behavior remains private.
- [x] Preserve normalization and identity semantics: normalized brand/model, normalized diameter, mandatory non-empty brand, blank model as an explicit identity component, and the same JSON tuple serialization. No identity schema or matching behavior changed.
- [x] Add Core Foundation delegation coverage. Existing direct identity tests continue to exercise the private implementation's normalization, empty-model and missing-brand behavior.

Fresh AST totals: **161** cross-module private call edges, **99** helper targets, **33** caller files and **88** file pairs. This is 3 fewer private cross-module edges than S6al and a cumulative reduction of **1,593** from the original 1,754 baseline (**90.8%**). AST confirms zero remaining cross-module calls to `di3BuildIdentityKey_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2031](https://github.com/brusvv/dots_inventory-/actions/runs/47628389491) — PASS.
- [Package Build #2590](https://github.com/brusvv/dots_inventory-/actions/runs/47628389445) — PASS.
- [Release Pipeline #2644](https://github.com/brusvv/dots_inventory-/actions/runs/47628389447) — PASS.
- AST artifact: `15979115654`; production candidate artifact: `15978736840`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionEffectiveMovementMap_` (3 cross-module calls; owned by SupplyCorrectionRelations). It is a state-machine projection over relation events and Operations status, with duplicate-ID/sequence checks, ownership validation, lifecycle-transition guards, active supersession indexes and cycle detection. Before exposing a facade, verify its exact input row forms, include-operation exception and returned fingerprint contract; preserve the direct private-helper tests.

## S6an — SupplyCorrectionRelations public effective movement-map API (2026-12-06)

**Verified source/test HEAD:** `ca992509fc3a3a293f02e40b30caa4d6bcb53434`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionEffectiveMovementMap(relationRows, operationRows, options)` as the public SupplyCorrectionRelations facade; retain the private state-machine projection.
- [x] Replace all 3 cross-module calls: SupplyCorrectionFifoPreview (1) and SupplyCorrectionFifoIntegration (2). Same-module test calls to the private implementation remain intact.
- [x] Preserve accepted row shapes (raw value arrays or repository matches), operation ID uniqueness, relation event ID/sequence uniqueness, event-type validation, immutable relation metadata consistency, operation ownership/status checks, lifecycle-transition guards, include-operation exception for PREPARED/RETRYABLE recovery, supersession one-to-one indexes, replacement-chain cycle detection, sorted output and payload fingerprint.
- [x] Add Core Foundation delegation coverage; leave direct relation-state-machine tests in the FIFO integration suite against the private implementation.

Fresh AST totals: **158** cross-module private call edges, **98** helper targets, **32** caller files and **86** file pairs. This is 3 fewer private cross-module edges than S6am and a cumulative reduction of **1,596** from the original 1,754 baseline (**91.0%**). AST: 67 production modules, zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence:
- [Apps Script Quality Gates #2032](https://github.com/brusvv/dots_inventory-/actions/runs/47628583307) — PASS.
- [Package Build #2592](https://github.com/brusvv/dots_inventory-/actions/runs/47628583304) — PASS.
- [Release Pipeline #2646](https://github.com/brusvv/dots_inventory-/actions/runs/47628583321) — PASS.
- AST artifact: `15977659823`; production candidate artifact: `15977929157`.

## S6ao — OrderDomain public commission-split API (2026-12-06)

**Verified source/test HEAD:** `f9bb2e1835c0aa2d7bdcb5295e16adb08ecf9c40`. All three CI gates PASS.

- [x] Add `di3CalculateOrderCommissionSplit(goodsCents, discountCents, commissionCents, payer)` as the public OrderDomain facade; keep the private arithmetic implementation and same-module financial-plan call.
- [x] Replace all 3 cross-module calls: OrderWorkflow (1), FinanceDashboard (2).
- [x] Preserve integer-kopeck arithmetic and payer normalization. BUYER: buyer pays goods minus discount plus commission, seller receives goods minus discount. SELLER: buyer pays goods minus discount, seller receives goods minus discount minus commission. Unknown/blank payer continues to default to BUYER.
- [x] Add Core Foundation delegation coverage; existing order/finance tests continue to validate the downstream financial outcomes.

Fresh AST totals: **155** cross-module private call edges, **97** helper targets, **31** caller files and **85** file pairs; cumulative reduction **1,599 / 1,754 (91.1%)**. No duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs; all 67 production modules remain present.

CI: [Quality Gates #2033](https://github.com/brusvv/dots_inventory-/actions/runs/47628691735), [Package Build #2593](https://github.com/brusvv/dots_inventory-/actions/runs/47628691384), [Release Pipeline #2647](https://github.com/brusvv/dots_inventory-/actions/runs/47628691383) — all PASS. AST artifact `15978034160`; production candidate `15978089288`.

## S6ap — FifoReplayCore public deterministic event comparator API (2026-12-06)

**Verified source/test HEAD:** `984d68a02b55a9503d85377df11ccf7001b1e248`. All three CI gates PASS.

- [x] Add `di3FifoEventCompare(a, b)` as the public FifoReplayCore facade; keep the private comparator and its same-module replay sort call.
- [x] Replace all 3 cross-module calls in IncrementalFifo.
- [x] Preserve exact ordering: effective timestamp, then recorded timestamp, then `fifo_order_movement_id` falling back to immutable `movement_id`. This preserves correction replacement's inherited FIFO tie-break identity.
- [x] Add Core Foundation delegation coverage; retain direct private-comparator behavior tests in the correction/FIFO integration suite.

Fresh AST totals: **152** cross-module private call edges, **96** helper targets, **31** caller files and **84** file pairs; cumulative reduction **1,602 / 1,754 (91.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2034](https://github.com/brusvv/dots_inventory-/actions/runs/47628826904), [Package Build #2594](https://github.com/brusvv/dots_inventory-/actions/runs/47628826927), [Release Pipeline #2648](https://github.com/brusvv/dots_inventory-/actions/runs/47628826989) — all PASS. AST artifact `15979320174`; production candidate `15978369897`.

## S6aq — OrderDomain public business-date formatter API (2026-12-06)

**Verified source/test HEAD:** `9083958f5b7a8fd948816b681eceb3030d2d8902`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS.

- [x] Add `di3FormatBusinessDate(value)` as the public OrderDomain facade; retain the private formatter and same-module private parsing/hash paths.
- [x] Replace all 3 cross-module calls in OrderWorkflow, OrderWorkspace and SchemaVersioning.
- [x] Preserve configured-timezone formatting, strict `YYYY-MM-DD` string input, Utilities.parseDate/formatDate round-trip validation, invalid-Date rejection and exact existing errors. Date objects are formatted in the configured business timezone; no UTC conversion was introduced.
- [x] Add Core Foundation delegation coverage. Preserve the existing OrderTests monkey-patch of the private formatter; the facade continues to delegate through that seam.

Fresh AST totals: **149** cross-module private call edges, **95** helper targets, **31** caller files and **83** file pairs; cumulative reduction **1,605 / 1,754 (91.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2035](https://github.com/brusvv/dots_inventory-/actions/runs/47628942635), [Package Build #2595](https://github.com/brusvv/dots_inventory-/actions/runs/47628942698), [Release Pipeline #2649](https://github.com/brusvv/dots_inventory-/actions/runs/47628942672), [Branch Selector #255](https://github.com/brusvv/dots_inventory-/actions/runs/47628942678) — all PASS. AST artifact `15979012076`; production candidate `15978877322`.

## S6ar — OrderDomain public delivery-method catalogue API (2026-12-06)

**Verified source/test HEAD:** `1df721c3070e7cc178b4431526ca072887a093a1`. All three CI gates PASS.

- [x] Add `di3GetDeliveryMethodNames()` as the public OrderDomain facade; retain the private reader.
- [x] Replace all 3 cross-module calls in OrderWorkspace (setup summary, order form validation and historical-sale form validation).
- [x] Preserve read behavior: return an empty list when `V3_DeliveryMethods` is absent; otherwise read rows, include only nonblank active methods, sort by configured display order and return normalized names. No caching or data mutation added.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches the private reader.

Fresh AST totals: **146** cross-module private call edges, **94** helper targets, **31** caller files and **83** file pairs; cumulative reduction **1,608 / 1,754 (91.7%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2036](https://github.com/brusvv/dots_inventory-/actions/runs/47629091056), [Package Build #2596](https://github.com/brusvv/dots_inventory-/actions/runs/47629091057), [Release Pipeline #2650](https://github.com/brusvv/dots_inventory-/actions/runs/47629091038) — all PASS. AST artifact `15978522518`; production candidate `15978712124`.

## S6as — SupplyCorrectionFifoIntegration public superseded-lot filter API (2026-12-06)

**Verified source/test HEAD:** `457b12e71a41dd9a9008726e2743c3c3c0215835`. All three CI gates PASS.

- [x] Add `di3FilterSupplyCorrectionSupersededLotRows(lotRows, effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private filter.
- [x] Replace all 3 cross-module calls in StockCore valuation, inventory summary and FIFO valuation-history paths.
- [x] Preserve the read-only filter contract: derive a set from `effectiveMap.superseded_movement_ids`, filter only rows whose source movement ID is superseded, preserve input row order and all remaining row objects. No sorting, mutation or persistence introduced.
- [x] Add Core Foundation delegation coverage; keep direct behavior coverage in the correction FIFO integration tests.

Fresh AST totals: **143** cross-module private call edges, **93** helper targets, **31** caller files and **82** file pairs; cumulative reduction **1,611 / 1,754 (91.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2037](https://github.com/brusvv/dots_inventory-/actions/runs/47629209937), [Package Build #2597](https://github.com/brusvv/dots_inventory-/actions/runs/47629209842), [Release Pipeline #2651](https://github.com/brusvv/dots_inventory-/actions/runs/47629209924) — all PASS. AST artifact `15978443059`; production candidate `15979260733`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched in these stages.

**Next bounded candidate for audit:** `di3FindOrderByNumber_` (3 cross-module calls; owned by OrderDomain). Its current contract maps the first matching `V3_Orders` row by order number to schema-named fields, preserves physical `row_number`, and returns `null` when absent. Preserve the exact string conversion, first-match behavior and caller-specific trimming; inspect tests before adding the public facade.

## S6at — OrderDomain public order-number lookup API (2026-12-06)

**Verified source/test HEAD:** `0ff223ec78cae1f80fc5339d540b9941614b7b12`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindOrderByNumber(orderNumber)` as the public OrderDomain facade; retain `di3FindOrderByNumber_()` as the private implementation.
- [x] Replace all 3 cross-module calls: OrderWorkflow (2) and OrderWorkspace (1).
- [x] Preserve exact repository behavior: query `V3_Orders` column 1 using `String(orderNumber || "")`; return `null` when absent; map the first matching row through `DI3_TABLE_SCHEMAS.V3_Orders`; preserve physical `row_number`. No new trim, case-folding, duplicate check or normalization was added. Existing callers retain their own trim behavior.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **140** cross-module private call edges, **92** helper targets, **31** caller files and **82** file pairs; cumulative reduction **1,614 / 1,754 (92.0%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2038](https://github.com/brusvv/dots_inventory-/actions/runs/47629440395), [Package Build #2599](https://github.com/brusvv/dots_inventory-/actions/runs/47629440376), [Release Pipeline #2653](https://github.com/brusvv/dots_inventory-/actions/runs/47629440361) — all PASS. AST artifact `15978593833`; production candidate `15978958106`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3LoadProductById_` (3 cross-module calls; owned by ProductsRepository). It currently loads the full validated Products index, then returns `byId[String(productId)]` or `null`; preserve fresh-read semantics, duplicate/required-field validation and the returned schema-mapped record with `row_number`.

## S6au — ProductsRepository public product-by-ID lookup API (2026-12-06)

**Verified source/test HEAD:** `52bb2ce7b79de208c87cca0eaee323c9f648e643`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadProductById(productId)` as the public ProductsRepository facade; retain `di3LoadProductById_()` as the private implementation.
- [x] Replace all 3 cross-module calls: PackVariants (1), StockCore (2).
- [x] Preserve lookup behavior: load the full validated Products index, return `byId[String(productId)]` or `null`; retain schema-mapped product fields and physical `row_number`. This remains a fresh read per invocation; no cache or direct-row shortcut was introduced, so required-field and duplicate identity/product-ID validation still run.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **137** cross-module private call edges, **91** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,617 / 1,754 (92.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2039](https://github.com/brusvv/dots_inventory-/actions/runs/47629621082), [Package Build #2601](https://github.com/brusvv/dots_inventory-/actions/runs/47629621024), [Release Pipeline #2655](https://github.com/brusvv/dots_inventory-/actions/runs/47629621031) — all PASS. AST artifact `15978872518`; production candidate `15979276259`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3OrderToCents_` (3 cross-module calls in OrderWorkflow; owned by OrderDomain). It delegates to MoneyCore's minor-unit conversion with the existing default field label and `false` mode; preserve its exact argument forwarding and money-rounding semantics.

## S6av — OrderDomain public order-money minor-unit converter API (2026-12-06)

**Verified source/test HEAD:** `a9ae45e042a204efe244d4e80117d5ca530b0e35`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3OrderToCents(value, fieldName)` as the public OrderDomain facade; retain the private helper and same-module callers.
- [x] Replace all 3 cross-module calls in OrderWorkflow (goods, discount and commission amounts).
- [x] Preserve exact forwarding to `di3MoneyToMinorUnits(value, fieldName || "Сумма", false)`; no new rounding, validation, defaults or conversion behavior was introduced.
- [x] Add Core Foundation delegation coverage for both value and field label.

Fresh AST totals: **134** cross-module private call edges, **90** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,620 / 1,754 (92.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2040](https://github.com/brusvv/dots_inventory-/actions/runs/47629797843), [Package Build #2603](https://github.com/brusvv/dots_inventory-/actions/runs/47629797834), [Release Pipeline #2657](https://github.com/brusvv/dots_inventory-/actions/runs/47629797871) — all PASS. AST artifact `15978789280`; production candidate `15979406873`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SupplyLineIdentityKey_` (3 cross-module calls in SupplyFullEdit; owned by SupplyDomain). It constructs the exact key as `String(product_id || "") + "\\u001f" + String(pack_variant_id || "")`; preserve the separator, fallback and ordering exactly.

## S6aw — SupplyDomain public supply-line identity-key API (2026-12-06)

**Verified source/test HEAD:** `01af0d6e0a618b465fd9c8388cbe154da622c9a6`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SupplyLineIdentityKey(line)` as the public SupplyDomain facade; retain the private implementation.
- [x] Replace all 3 cross-module calls in SupplyFullEdit.
- [x] Preserve exact identity construction: `String(product_id || "") + "\\u001f" + String(pack_variant_id || "")`. Product ID remains first, pack-variant ID second, and the unit-separator delimiter and empty fallbacks are unchanged.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches the private helper.

Fresh AST totals: **131** cross-module private call edges, **89** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,623 / 1,754 (92.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2041](https://github.com/brusvv/dots_inventory-/actions/runs/47629998771), [Package Build #2605](https://github.com/brusvv/dots_inventory-/actions/runs/47629998763), [Release Pipeline #2659](https://github.com/brusvv/dots_inventory-/actions/runs/47629998755) — all PASS. AST artifact `15978959134`; production candidate `15978989082`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SplitRegisterEffectiveInput_` (3 cross-module calls; owned by DateTimeCore). Preserve blank-input output, configured-timezone split behavior, legacy date-only midnight handling and invalid-input error; retain direct private implementation tests while updating source-contract checks to the public facade.

## S6ax — DateTimeCore public register effective-input parser API (2026-12-06)

**Verified source/test HEAD:** `8625b9c1830292597912a312426878a4dd33fcb8`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SplitRegisterEffectiveInput(value)` as the public DateTimeCore facade; retain the private parser and its same-module helper dependency.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1) and OrderWorkspace (2).
- [x] Preserve behavior: blank/null input returns `{date:"", time:""}`; valid Date input is split using configured-timezone effective-date logic; legacy date-only midnight values keep an empty time; invalid non-Date input retains the existing Russian validation error.
- [x] Add Core Foundation delegation coverage. Update the order-register source-contract assertion to the public API; retain direct private-parser behavior tests and private-function existence coverage.

Fresh AST totals: **128** cross-module private call edges, **88** helper targets, **30** caller files and **78** file pairs; cumulative reduction **1,626 / 1,754 (92.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2042](https://github.com/brusvv/dots_inventory-/actions/runs/47630211009), [Package Build #2607](https://github.com/brusvv/dots_inventory-/actions/runs/47630210989), [Release Pipeline #2661](https://github.com/brusvv/dots_inventory-/actions/runs/47630210927) — all PASS. AST artifact `15979521457`; production candidate `15979581104`.

## S6ay — OperationExecutor public read-only recovery-report API (2026-12-06)

**Verified source/test HEAD:** `43611f43e2a5810b1d7132b3f62b92b079db3c8e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOperationRecoveryReport()` as the public OperationExecutor facade; retain the private report builder and same-module menu-display call.
- [x] Replace all 3 cross-module calls: ReleaseDiagnostics (1), OperationRecoveryCoordinator (2).
- [x] Preserve the read-only inventory and categories: recoverable PREPARED/RETRYABLE, quarantined, rejected, unsupported (missing handler), other nonterminal, incomplete attempts and manual reviews, with the same item fields and counts. No status mutation, recovery execution or quarantine action was added.
- [x] Add Core Foundation delegation coverage; update the System Safety UX source assertion to the public API. The recovery coordinator's read-only preview still precedes confirmation and lock acquisition.

Fresh AST totals: **125** cross-module private call edges, **87** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,629 / 1,754 (92.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2043](https://github.com/brusvv/dots_inventory-/actions/runs/47630368764), [Package Build #2608](https://github.com/brusvv/dots_inventory-/actions/runs/47630368871), [Release Pipeline #2662](https://github.com/brusvv/dots_inventory-/actions/runs/47630368757) — all PASS. AST artifact `15978989869`; production candidate `15979815461`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3ValidateSupplyPlanningDates_` (3 cross-module calls; owned by SupplyDomain). Preserve the configured/local calendar-day comparison, future store-order-date rejection, expected-arrival-before-order-date rejection and exact errors; the helper returns `true` for valid input.

## S6az — SupplyDomain public planning-date validator API (2026-12-06)

**Verified source/test HEAD:** `2cb3a3c26cf7a0352819d63de40d1a1768ec54aa`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ValidateSupplyPlanningDates(orderCreatedInStoreDate, expectedReceivedDate)` as the public SupplyDomain facade; retain the private validator.
- [x] Replace all 3 cross-module calls: HistoricalSupply (1), SupplyFullEdit (2).
- [x] Preserve configured/local calendar-day comparison and exact validation rules: store-order date cannot be in the future; expected arrival cannot precede the store-order date; valid input returns `true`. Existing error messages remain unchanged.
- [x] Add Core Foundation delegation coverage.

Fresh AST totals: **122** cross-module private call edges, **86** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,632 / 1,754 (93.0%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2044](https://github.com/brusvv/dots_inventory-/actions/runs/47630562169), [Package Build #2610](https://github.com/brusvv/dots_inventory-/actions/runs/47630562156), [Release Pipeline #2664](https://github.com/brusvv/dots_inventory-/actions/runs/47630562172) — all PASS. AST artifact `15980020276`; production candidate `15979965263`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3HasUnsavedSupplyFormChanges_` (3 cross-module calls; owned by SupplyDomain). It reads the form's saved baseline hash and compares it with the current form-state hash; when no baseline exists, it uses the legacy user-data check. Preserve this fail-safe legacy fallback and read-only behavior; update the Supply Workspace UX source assertion when migrating callers.

## S6ba — SupplyDomain public unsaved-form detector API (2026-12-06)

**Verified source/test HEAD:** `edbc4475136208a7b134daff47610d0470ec9b53`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3HasUnsavedSupplyFormChanges(sheet)` as the public SupplyDomain facade; retain the private detector and same-module calls.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1), SupplyFormEvents (1), HistoricalSupply (1).
- [x] Preserve read-only dirty-state detection: compare the current form-state hash with the stored baseline; if no baseline exists, fail safe through the legacy user-data check. No sheet writes, baseline resets or selector changes are performed by the detector.
- [x] Add Core Foundation delegation coverage. Update the Supply Workspace UX source assertion to the public API; retain tests that verify the caller's discard-confirmation flow.

Fresh AST totals: **119** cross-module private call edges, **85** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,635 / 1,754 (93.2%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2045](https://github.com/brusvv/dots_inventory-/actions/runs/47630774541), [Package Build #2612](https://github.com/brusvv/dots_inventory-/actions/runs/47630774271), [Release Pipeline #2666](https://github.com/brusvv/dots_inventory-/actions/runs/47630774358) — all PASS. AST artifact `15979945320`; production candidate `15979312707`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SetSupplyFormStateBaseline_` (3 cross-module calls; owned by SupplyDomain). It writes the current form-state hash to the baseline cell, clears the pending/previous selector range, and returns the hash. Preserve this exact side-effect boundary and default-sheet behavior; update the two Supply Workspace UX source assertions to the public facade.

## S6bb — SupplyDomain public form-baseline setter API (2026-12-06)

**Verified source/test HEAD:** `05f5035f966dc0946a6c0130ebc9685fb62b4f74`. The first Release Pipeline run caught one incorrect test expectation: the baseline reset inside SupplyDomain itself must remain a private same-module call. The test was corrected to assert that private call while asserting the public facade only at the cross-module SupplyReceiving caller. All CI gates pass on the verified HEAD below.

- [x] Add `di3SetSupplyFormStateBaseline(sheet)` as the public SupplyDomain facade; keep `di3SetSupplyFormStateBaseline_()` for same-module use.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1), HistoricalSupply (2).
- [x] Preserve the exact side-effect boundary: calculate the current form-state hash, write it to the baseline cell, clear the pending-selector/previous-selector range, and return the hash. Default to the configured supply form sheet when no sheet is supplied.
- [x] Add Core Foundation delegation coverage. Update the two Supply Workspace UX source assertions for the cross-module calls; retain the private assertion for the owner module's same-module save path.

Fresh AST totals: **116** cross-module private call edges, **84** helper targets, **30** caller files and **75** file pairs; cumulative reduction **1,638 / 1,754 (93.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2047](https://github.com/brusvv/dots_inventory-/actions/runs/47631125852), [Package Build #2615](https://github.com/brusvv/dots_inventory-/actions/runs/47631125760), [Release Pipeline #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47631125805) — all PASS. AST artifact `15980141035`; production candidate `15980365020`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SetFilterRangePreservingCriteria_` (3 cross-module calls; owned by MenuAndFilterUtils). It recreates a sheet filter only when the target range changes, copies criteria in the overlapping columns, removes the old filter before creating the replacement, restores each criterion independently and returns restore errors rather than aborting the whole restoration. Preserve this order and result shape.

## S6bc — MenuAndFilterUtils public filter-range preservation API (2026-12-06)

**Verified source/test HEAD:** `3e770822ad41b0b13b28b508e84d9a169bb91d07`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS.

- [x] Add `di3SetFilterRangePreservingCriteria(sheet, targetRange)` as the public MenuAndFilterUtils facade; retain the private implementation.
- [x] Replace all 3 cross-module calls: ProductCatalog (1), SupplyReceiving (1), OrderWorkspace (1).
- [x] Preserve filter resize behavior: validate both inputs; snapshot criteria only across the old/new column overlap (copy/build when supported); return unchanged when row/column/dimensions match; otherwise remove the old filter, create the new range filter, restore each criterion independently and report per-column restore errors without aborting the rest.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **113** cross-module private call edges, **83** helper targets, **30** caller files and **72** file pairs; cumulative reduction **1,641 / 1,754 (93.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2048](https://github.com/brusvv/dots_inventory-/actions/runs/47631459725), [Package Build #2617](https://github.com/brusvv/dots_inventory-/actions/runs/47631459651), [Release Pipeline #2671](https://github.com/brusvv/dots_inventory-/actions/runs/47631459659), [Branch Selector #256](https://github.com/brusvv/dots_inventory-/actions/runs/47631459710) — all PASS. AST artifact `15979926359`; production candidate `15980150803`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildOrderFinancialPlan_` (2 cross-module calls in OrderWorkspace; owned by OrderDomain). It is a pure calculation that validates/normalizes order lines, applies cent rounding, computes buyer/seller commission split and discounts, and derives estimated FIFO cost/profit. Preserve all validation, backward-compatibility and integer-minor-unit semantics; keep direct private tests in OrderTests.

## S6bd — OrderDomain public financial-plan API (2026-12-06)

**Verified source/test HEAD:** `9d14a7d7bdbc9b87da7a6af16d8608cc2a2bed4b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildOrderFinancialPlan(input)` as the public OrderDomain facade; keep `di3BuildOrderFinancialPlan_()` as the private implementation and same-module call target.
- [x] Replace both cross-module calls in OrderWorkspace: order preview and historical-sale preview. Keep all direct unit tests in OrderTests on the private implementation.
- [x] Preserve the pure calculation contract: line/product validation and duplicate rejection, integer quantities, cent-rounded unit and line prices, estimated FIFO costs, commission and discount rate validation, legacy `commission_enabled` compatibility, buyer/seller commission payer split, commission on gross goods before discount, integer-minor-unit arithmetic, and returned plan fields. No calculation, rate, rounding or settlement policy changed.
- [x] Add Core Foundation delegation coverage with the exact input object and return object; no existing test monkey-patches or source assertions required changes.

Fresh AST totals: **111** cross-module private call edges, **82** helper targets, **30** caller files and **71** file pairs. This is 2 fewer private cross-module edges than S6bc and a cumulative reduction of **1,643 / 1,754 (93.7%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2049](https://github.com/brusvv/dots_inventory-/actions/runs/47635007572) — PASS.
- [Package Build #2619](https://github.com/brusvv/dots_inventory-/actions/runs/47635007521) — PASS.
- [Release Pipeline #2673](https://github.com/brusvv/dots_inventory-/actions/runs/47635007520) — PASS.
- AST artifact: `15981690700`; production candidate artifact: `15981715693`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3EnsureSupplyStatusHistory_` (3 cross-module calls from HistoricalSupply; owned by SupplyReceiving). Preserve idempotent event detection, append shape, operation-initiator attribution and return value; keep same-module receiving/status transitions on the private implementation.

## S6be — SupplyReceiving public status-history persistence API (2026-12-06)

**Verified source/test HEAD:** `e01b80ea09edc856433837ea80a35bf65d6c4531`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureSupplyStatusHistory(supplyId, oldStatus, newStatus, effectiveAt, operationId, comment)` as the public SupplyReceiving facade; retain `di3EnsureSupplyStatusHistory_()` as the private implementation and same-module call target.
- [x] Replace all 3 cross-module calls in HistoricalSupply (the historical CREATED, SENT and AWAITING events). Same-module status transitions and receipt/cancellation paths remain private.
- [x] Preserve idempotency matching across document type, supply ID, old/new status, operation ID and effective timestamp; preserve append row shape, initiator attribution (operation initiator when operation ID exists, otherwise current actor), comment, and boolean return semantics (false when already present, true when appended).
- [x] Add Core Foundation delegation coverage for all six arguments. Keep System Safety assertions against the private implementation body, which still contains the initiator-attribution logic.

Fresh AST totals: **108** cross-module private call edges, **81** helper targets, **30** caller files and **71** file pairs. This is 3 fewer private cross-module edges than S6bd and a cumulative reduction of **1,646 / 1,754 (93.8%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2050](https://github.com/brusvv/dots_inventory-/actions/runs/47635171711) — PASS.
- [Package Build #2621](https://github.com/brusvv/dots_inventory-/actions/runs/47635171682) — PASS.
- [Release Pipeline #2675](https://github.com/brusvv/dots_inventory-/actions/runs/47635171685) — PASS.
- AST artifact: `15980873460`; production candidate artifact: `15980763728`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3LoadSupplyFormLineSnapshot_` (2 cross-module calls from SupplyFullEdit; owned by SupplyDomain). Preserve operation-local snapshot semantics, one form-range read, read-only catalogue mode and pack-variant index shape; keep same-module resolver calls private and update only the caller-side source assertion.

## S6bf — SupplyDomain public form-line snapshot API (2026-12-06)

**Verified source/test HEAD:** `ad50d5041e94010a1c4a5d491b74d66aa08fa386`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadSupplyFormLineSnapshot(readOnlyCatalog)` as the public SupplyDomain facade; keep `di3LoadSupplyFormLineSnapshot_()` as the private implementation and same-module resolver target.
- [x] Replace both cross-module calls in SupplyFullEdit: the preflight request snapshot and the final save/materialization snapshot. Same-module form-line resolution continues using the private implementation.
- [x] Preserve operation-local behavior: read the configured form line range once, load the product option index with the requested read-only catalogue mode, load the current pack-variant index, and return the same `{ values, products, variants }` shape. No persistence, cross-operation caching or reuse was introduced.
- [x] Add Core Foundation delegation coverage for both `true` and `false` catalogue modes. Update only the caller-side source assertion; keep private implementation/source assertions and the same-module resolver assertion intact.

Fresh AST totals: **106** cross-module private call edges, **80** helper targets, **30** caller files and **71** file pairs. This is 2 fewer private cross-module edges than S6be and a cumulative reduction of **1,648 / 1,754 (93.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2051](https://github.com/brusvv/dots_inventory-/actions/runs/47635363649) — PASS.
- [Package Build #2623](https://github.com/brusvv/dots_inventory-/actions/runs/47635363607) — PASS.
- [Release Pipeline #2677](https://github.com/brusvv/dots_inventory-/actions/runs/47635363620) — PASS.
- AST artifact: `15981279032`; production candidate artifact: `15981980172`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next audit note:** `di3CreateSpreadsheetBackupInternal_` has three cross-module callers, but it is intentionally an internal worker whose callers may already hold the shared mutation lock. Do not expose a facade until the lock contract is audited; a wrapper that silently acquires another lock could change setup, FIFO rebuild and money-migration behavior. Prefer a pure/domain helper for the next bounded facade.

## S6bg — ProductIdentity public identity-part normalization API (2026-12-06)

**Verified source/test HEAD:** `df7e57725905525572736b8dcd24c2f1e03c4363`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeIdentityPart(value)` as the public ProductIdentity facade; retain `di3NormalizeIdentityPart_()` as the private implementation and same-module helper for identity-key and diameter normalization.
- [x] Replace both cross-module calls in ProductsRepository's legacy date-coerced diameter repair path.
- [x] Preserve NFKC normalization via the shared text normalizer, trim, whitespace collapse and lowercase conversion exactly. No transliteration, locale-sensitive casing, punctuation removal or identity-key format change.
- [x] Add Core Foundation delegation coverage for the exact input and return value; retain existing direct tests of the private helper.

Fresh AST totals: **104** cross-module private call edges, **79** helper targets, **29** caller files and **70** file pairs. This is 2 fewer private cross-module edges than S6bf and a cumulative reduction of **1,650 / 1,754 (94.1%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2052](https://github.com/brusvv/dots_inventory-/actions/runs/47635535927) — PASS.
- [Package Build #2625](https://github.com/brusvv/dots_inventory-/actions/runs/47635536012) — PASS.
- [Release Pipeline #2679](https://github.com/brusvv/dots_inventory-/actions/runs/47635535972) — PASS.
- AST artifact: `15980649938`; production candidate artifact: `15980953845`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SupplyItemToRow_` (2 cross-module calls from SupplyFullEdit and SupplyCorrectionOperation; owned by SupplyDomain). Preserve the 19-column row mapping, existing item ID/created_at retention, generated UUID and timestamp for new rows, and current timestamp update. Keep the owner module's same-module call private.

**Explicitly deferred:** `di3GetOrCreatePackVariant_` is an already-lock-held internal worker. Its cross-module callers run inside the shared mutation lock, while the public `di3GetOrCreatePackVariant()` acquires that lock. Do not replace those calls with the locking public entry point or introduce nested-lock behavior without a separate lock-contract redesign.

## S6bh — SupplyDomain public supply-item row mapper API (2026-12-06)

**Verified source/test HEAD:** `3c18924cfaaea2884eab0a980407f6806f9c50ac`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SupplyItemToRow(supplyId, line, lineNo, existing)` as the public SupplyDomain facade; keep `di3SupplyItemToRow_()` as the private implementation and same-module writer target.
- [x] Replace both cross-module calls: SupplyFullEdit and SupplyCorrectionOperation. Same-module SupplyDomain persistence remains private.
- [x] Preserve the 19-column V3_SupplyItems row mapping, supplied line order, existing `supply_item_id` and `created_at` retention, UUID/time generation for new rows, and `updated_at` refresh. No field order, defaults or persistence behavior changed.
- [x] Add Core Foundation delegation coverage for all four arguments and return value. No existing tests monkey-patched or asserted this helper directly.

Fresh AST totals: **102** cross-module private call edges, **78** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bg and a cumulative reduction of **1,652 / 1,754 (94.2%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2053](https://github.com/brusvv/dots_inventory-/actions/runs/47635774658) — PASS.
- [Package Build #2627](https://github.com/brusvv/dots_inventory-/actions/runs/47635774646) — PASS.
- [Release Pipeline #2681](https://github.com/brusvv/dots_inventory-/actions/runs/47635774618) — PASS.
- AST artifact: `15982065589`; production candidate artifact: `15982100504`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionReceiptRows_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrectionExecutionCore). Review row construction, actor attribution, event/ledger sequence fields and source immutability; preserve the pure builder contract and existing direct tests.

## S6bi — SupplyCorrectionExecutionCore public receipt-row builder API (2026-12-06)

**Verified source/test HEAD:** `f1fc83698fab0c9745d64ce6a25628982004d9de`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionReceiptRows(operationId, payload)` as the public SupplyCorrectionExecutionCore facade; retain `di3BuildSupplyCorrectionReceiptRows_()` as the private implementation and same-module target.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: payload construction and immutable-source verification.
- [x] Preserve fail-closed validation of operation ID and non-empty replacement lines; uniqueness of movement/lot/event IDs; required supply-item/product/pack identities; safe positive quantity; finite nonnegative unit cost; safe nonnegative minor-unit total; allowed KNOWN/FREE cost status; valid effective/recorded timestamps; required ledger sequence; and exact 13/11/15-column ledger/detail/lot row shapes.
- [x] Preserve operation-initiator attribution, currency fallback and immutable append-only row construction. Add Core Foundation delegation coverage; retain direct builder tests in SupplyCorrectionExecutionCoreTests.

Fresh AST totals: **100** cross-module private call edges, **77** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bh and a cumulative reduction of **1,654 / 1,754 (94.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2054](https://github.com/brusvv/dots_inventory-/actions/runs/47635935995) — PASS.
- [Package Build #2629](https://github.com/brusvv/dots_inventory-/actions/runs/47635935970) — PASS.
- [Release Pipeline #2683](https://github.com/brusvv/dots_inventory-/actions/runs/47635935987) — PASS.
- AST artifact: `15980754927`; production candidate artifact: `15981752867`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionAllocationAudit_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrection). Review how allocation evidence is derived from immutable source rows, ordering, rounding and reconciliation totals before exposing a public facade.

## S6bj — SupplyCorrection public FIFO allocation-audit API (2026-12-06)

**Verified source/test HEAD:** `f888106309264b7357ff045a754159baf305bf88`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionAllocationAudit(sourceLines, allocationMatches)` as the public SupplyCorrection facade; retain `di3BuildSupplyCorrectionAllocationAudit_()` as the private implementation and same-module target.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: immutable source verification and archived FIFO allocation verification.
- [x] Preserve validation of source-lot remaining/initial quantities; unique allocation IDs; lot/product/CONSUME/cost-status ownership; UNKNOWN-vs-monetary allocation rules; safe nonnegative minor-unit costs; exact consumed + remaining reconciliation; and exact expected allocated-minor cost reconciliation.
- [x] Preserve the existing in-memory enrichment of source-line objects with `consumed_quantity` and `allocation_count`, stable allocation row projection/sorting by allocation ID, and SHA-256 fingerprint. The helper performs no persistent writes; it does mutate the supplied source-line objects as before.
- [x] Add Core Foundation delegation coverage for both evidence inputs. No existing tests monkey-patched or asserted this helper directly.

Fresh AST totals: **98** cross-module private call edges, **76** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bi and a cumulative reduction of **1,656 / 1,754 (94.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2055](https://github.com/brusvv/dots_inventory-/actions/runs/47636180874) — PASS.
- [Package Build #2631](https://github.com/brusvv/dots_inventory-/actions/runs/47636180771) — PASS.
- [Release Pipeline #2685](https://github.com/brusvv/dots_inventory-/actions/runs/47636180796) — PASS.
- AST artifact: `15981499578`; production candidate artifact: `15981977021`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionReturnLotRevaluations_` (2 cross-module calls from SupplyCorrectionFifoPreview; owned by SupplyCorrectionFifoIntegration). Preserve strict one-to-one mapping between returned lots, effective source lots and candidate dispatch allocations; canonical dispatch-before-return ordering; KNOWN/FREE/UNKNOWN minor-unit valuation; immutable source-allocation fingerprints; and sorted result fingerprint. Keep direct tests in SupplyCorrectionFifoIntegrationTests on the private implementation.

## S6bk — SupplyCorrectionFifoIntegration public return-lot revaluation API (2026-12-06)

**Verified source/test HEAD:** `cdcfe903ac2b37bf696dcfa0002d2ad83fd57ea9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionReturnLotRevaluations(returnLines, returnLotRows, candidateAllocations, effectiveLotRows)` as the public SupplyCorrectionFifoIntegration facade; retain the private builder.
- [x] Replace both cross-module calls in SupplyCorrectionFifoPreview: candidate replay planning and verified replay comparison. Keep direct tests in SupplyCorrectionFifoIntegrationTests on the private implementation.
- [x] Preserve strict one-to-one mapping between immutable returned lines, persisted return lots, effective source lots and candidate dispatch allocations; reject missing/duplicate identities, mismatched products/quantities and ambiguous source roots.
- [x] Preserve canonical dispatch-before-return ordering (`effective_at → recorded_at → movement_id`), KNOWN/FREE/UNKNOWN valuation rules, minor-unit-derived unit cost, source-allocation fingerprint, deterministic record sorting and final fingerprint. Inputs remain read-only; the function only constructs revaluation records.
- [x] Add Core Foundation delegation coverage for all four input collections.

Fresh AST totals: **96** cross-module private call edges, **75** helper targets, **28** caller files and **68** file pairs. This is 2 fewer private cross-module edges than S6bj and a cumulative reduction of **1,658 / 1,754 (94.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2056](https://github.com/brusvv/dots_inventory-/actions/runs/47636525272) — PASS.
- [Package Build #2633](https://github.com/brusvv/dots_inventory-/actions/runs/47636525278) — PASS.
- [Release Pipeline #2687](https://github.com/brusvv/dots_inventory-/actions/runs/47636525280) — PASS.
- AST artifact: `15982361586`; production candidate artifact: `15981803530`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3AppendSupplyCorrectionRelationEvents_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrectionRelations). Review append idempotency, relation identity validation, event ordering and partial-write/retry behavior before exposing a public facade.

## S6bl — SupplyCorrectionRelations public relation-event append API (2026-12-06)

**Verified source/test HEAD:** `aaf68c74ed8b205569d9940d430d854496f89f25`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AppendSupplyCorrectionRelationEvents(relations, eventType, operationId, detailsByRelationId)` as the public SupplyCorrectionRelations facade; retain the private writer.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: PREPARED and COMMITTED relation-event stages. Keep direct tests in SupplyCorrectionRelationTests on the private implementation.
- [x] Preserve event-type validation, non-empty operation/relations requirement, unique relation IDs, existing event identity `relation_id|operation_id|event_type`, duplicate sequence detection, relation metadata validation, JSON size limit and exact 17-column event row shape.
- [x] Preserve retry idempotency: an existing event is skipped only if metadata and details JSON match exactly; newly appended rows are read back and verified; partial appends fail closed so retry appends only missing events. Preserve the final sequence-integrity scan and `{ appended, skipped_existing }` result.
- [x] Preserve the lock boundary: the implementation itself calls `di3WithLock`, which safely reuses an execution-local outer lock. The public facade delegates directly and does not add another lock layer.
- [x] Add Core Foundation delegation coverage for all four arguments.

Fresh AST totals: **94** cross-module private call edges, **74** helper targets, **28** caller files and **67** file pairs. This is 2 fewer private cross-module edges than S6bk and a cumulative reduction of **1,660 / 1,754 (94.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2057](https://github.com/brusvv/dots_inventory-/actions/runs/47636755741) — PASS.
- [Package Build #2635](https://github.com/brusvv/dots_inventory-/actions/runs/47636755659) — PASS.
- [Release Pipeline #2689](https://github.com/brusvv/dots_inventory-/actions/runs/47636755671) — PASS.
- AST artifact: `15982430944`; production candidate artifact: `15981937252`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3GetFifoIntegrityDiagnostics_` (2 cross-module calls from ReleaseDiagnostics and MoneyMigration; owned by IncrementalFifo). It is a read-only multi-table consistency report. Preserve all error/warning accumulation, replay-archive diagnostics, money/FIFO reconciliation and the exact `{ ok, errors, warnings, summary }` result. Keep the menu action's same-module private call unchanged.

## S6bm — IncrementalFifo public integrity-diagnostics API (2026-12-06)

**Verified source/test HEAD:** `62eaa4197b47f32778bc92fa516b31f847130b13`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetFifoIntegrityDiagnostics()` as the public IncrementalFifo facade; retain `di3GetFifoIntegrityDiagnostics_()` as the private implementation and same-module menu-action target.
- [x] Replace both cross-module calls: ReleaseDiagnostics and MoneyMigration.
- [x] Preserve read-only behavior and the exact `{ ok, errors, warnings, summary }` result. The report still reads ledger, details, lots, allocations, per-product FIFO state and replay archives; validates movement/lot/allocation links, sequence uniqueness, quantity and minor-unit cost reconciliation, product cursors and remaining stock; combines replay-archive findings; and reports state-version/sequence-cursor warnings.
- [x] Add Core Foundation delegation coverage. Keep the Supply Workspace UX assertion against the private call inside `di3RunFifoIntegrityCheck`, since that call is same-module and must not be migrated.

Fresh AST totals: **92** cross-module private call edges, **73** helper targets, **28** caller files and **65** file pairs. This is 2 fewer private cross-module edges than S6bl and a cumulative reduction of **1,662 / 1,754 (94.8%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2058](https://github.com/brusvv/dots_inventory-/actions/runs/47637107557) — PASS.
- [Package Build #2637](https://github.com/brusvv/dots_inventory-/actions/runs/47637107471) — PASS.
- [Release Pipeline #2691](https://github.com/brusvv/dots_inventory-/actions/runs/47637107504) — PASS.
- AST artifact: `15981718524`; production candidate artifact: `15982665774`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3GetActiveRunAllocations_` (2 cross-module calls from OrderWorkflow and WarehouseViews; owned by StockCore). Preserve the latest-run metadata lookup and the current active `StockAllocations` row snapshot shape; keep same-module use private.

## S6bn–S6by — cross-module API boundary continuation (2026-12-06)

**Source/test HEAD:** `8d32ab67b71586bcc8deb54a864050471f7ea492`. All three CI workflows passed on this exact code/test HEAD; this documentation checkpoint is a docs-only follow-up.

### Regression follow-up: S6ak supply full-edit test failure

The failure on `c2d212902482aeefd311d7e8388cdd679b5a9b02` was confined to two source-contract assertions in `37_DI3_SupplyFullEditTests.gs`. The production call sites had correctly migrated from `di3ResolveSupplyFormLines_()` to the public `di3ResolveSupplyFormLines()`, while the two assertions still searched for the private spelling. Commit `e08723b63633188d328e7d2e79fd3336cf11c15d` updated those expectations; no supply-edit business logic was changed to address this failure. Subsequent Quality Gates, Release Pipeline and Package Build runs passed.

### Completed facade migrations

- **S6bn — BackupRestore:** exposed `di3CreateSpreadsheetBackupInternal(reason)`; migrated Setup, full FIFO rebuild and Money Migration. The caller must already own the shared mutation lock; the facade does not acquire or release it. Preserved verified-copy, flush-before-snapshot/copy and failure-report behavior. Kept the private implementation inspection in System Safety tests and updated the FIFO rebuild ordering assertion to the public entrypoint.
- **S6bo — SupplyReceiving:** exposed `di3ValidateSupplyStatusTransition(currentStatus, nextStatus)`; migrated HistoricalSupply. Preserved status normalization, state-machine checks and error messages; retained direct private-helper tests.
- **S6bp — SchemaVersioning:** exposed `di3GetSchemaVersioningReport()`; migrated ReleaseDiagnostics and InstallationPreflight. Preserved the read-only report shape, clean-baseline logic and the private implementation as the test seam.
- **S6bq — SupplyDomain:** exposed `di3GetCurrentSupplyFormSelector(sheet)`; migrated both SupplyFormEvents call sites. Preserved the current edit-supply ID lookup and blank fallback behavior.
- **S6br — SettingsRepository:** exposed `di3GetDocumentMonthCodes()`; migrated SupplyDomain and OrderDomain. Preserved default-list copying and configured-value normalization.
- **S6bs — StockCore:** exposed `di3NextMovementDisplayCode(existingRows)`; migrated SupplyReceiving and SupplyCorrectionOperation. Preserved supplied-row max calculation, append-only last-row fast path and legacy-column fallback. Existing tests that monkey-patch the private helper remain valid through delegation.
- **S6bt — SchemaRegistry:** exposed `di3ValidateExistingCoreSchemas()`; migrated ReleaseDiagnostics and SchemaVersioning. Preserved read-only validation, legacy-compatible header variants and issue list; retained private monkey-patching in System Safety tests.
- **S6bu — CryptoServices:** migrated SupplyDomain and SupplyFullEdit to the already-existing public `di3Sha256JsonHex(value)` facade. Preserved JSON.stringify + SHA-256 + UTF-8 + lowercase-hex behavior; did not consolidate the separate OperationState hash implementation in this step.
- **S6bv — SupplyDomain:** exposed `di3CompareSupplyOrderChronology(...)`; migrated SupplyReceiving. Preserved newest store-order date first, undated legacy rows last, system-created timestamp tie-break and supply-number final tie-break.
- **S6bw — PackVariants:** exposed `di3BuildPackVariantKey(productId, unitsPerPack)`; migrated SupplyDomain. Preserved product-ID validation, positive-integer validation and the existing unit-separator key format.
- **S6bx — ProductIdentity:** exposed `di3CreateProductLabel(brand, model, diameter)`; migrated StockCore. Preserved text/diameter normalization and display formatting; retained direct private-helper tests.
- **S6by — IncrementalFifo:** exposed `di3BuildFifoAllocationSnapshotFingerprint(allocationRows)` and `di3BuildFifoLotCacheSnapshot(lotRows, remainingByLotId, productId)`; migrated SupplyCorrectionOperation. Preserved stable row ordering, 14-column allocation projection, product filtering, remaining-quantity overlays and lot-ID ordering.

### Verified architecture state

Fresh AST artifact from Quality Gates: `15985181505`.

- Production source modules: **67**
- Top-level symbols: **1,008**; function declarations: **905**
- Function call edges: **3,151**; cross-file call edges: **1,935**
- Cross-module private call edges: **68** (down from the original **1,754** baseline: **1,686 fewer / 96.1% reduction**)
- Private helper targets: **59**; caller files: **25**; file pairs: **50**
- Duplicate globals: **0**; unresolved callbacks: **0**; parse errors: **0**
- Top-level initializer cycles: **0**; production strongly connected components: **0**

### CI evidence on exact source/test HEAD `8d32ab67`

- [Apps Script Quality Gates #2071](https://github.com/brusvv/dots_inventory-/actions/runs/47643422712) — PASS.
- [Package Build #2651](https://github.com/brusvv/dots_inventory-/actions/runs/47643422750) — PASS.
- [Release Pipeline #2705](https://github.com/brusvv/dots_inventory-/actions/runs/47643422693) — PASS.
- AST artifact: `15985181505`; production candidate artifact: `15984778510`.

This is source and CI verification only. No Apps Script runtime, live Google Sheets, Drive backup/restore, migration, production FIFO rebuild or deployment was performed. Neither `dev` nor `main` was changed.

**Next bounded audit candidate:** `di3GetLatestFifoAllocationRun_` (one remaining cross-module call from OrderWorkflow; owned by StockCore). Inspect latest-run selection, ordering and returned metadata shape before deciding whether to expose a facade. The two-call readiness/migration helpers remain higher-risk and are not selected without a separate behavior review.

---

## S6bz–S6ci — continuation of cross-module API boundary cleanup (2026-12-06)

**Current source/test checkpoint:** `e01b1ee16bb2878dd03e07574feef1cbcbc047c1`. A stale test-only source-contract assertion was then corrected in `eed293bb7fe2693581475f951f4c0189b4f258f5`; the production source is unchanged by that test correction. All three CI workflows PASS on the exact branch HEAD `eed293b`.

### Completed bounded migrations

| Stage | Owner | Public facade | Migrated caller(s) | Preserved contract |
|---|---|---|---|---|
| S6bz | StockCore | `di3GetLatestFifoAllocationRun()` | OrderWorkflow | Latest COMMITTED run by numeric run_sequence; unchanged metadata object; private implementation retained as test seam |
| S6ca | OrderDomain | `di3OrderRoundMoney(value)` | OrderWorkflow | Existing MoneyMath rounding; no arithmetic or settlement change |
| S6cb | StockCore | `di3BuildManualMovementCommand(command)` | WarehouseManager | Read-only normalization/validation before confirmation; post path still rebuilds and validates under lock |
| S6cc | ProductsRepository | `di3ProductToRow(product, productId, timestamp, stored)` | ProductCatalog | Existing 15-column projection, persisted identity/created_at/active and timestamp behavior |
| S6cd | StockCore | `di3GetShortProductCode(productId)` | ProductCatalogEntrypoints | Existing code-map lookup and fallback formatting |
| S6ce | SupplyDomain | `di3GetNextSupplyStageConfig(currentStatus)` | SupplyReceiving | Existing G5/G6/G7 lifecycle mapping and terminal null behavior |
| S6cf | MenuAndFilterUtils | `di3BuildPositiveIntegerValidation(cellA1, maxValue)` | WarehouseManager | Existing validation formula and builder behavior; application remains with caller |
| S6cg | SupplyCorrection | `di3GetProductFormOptionIndexReadOnly()` | SupplyCorrectionOperation | Active dropdown list, full byId index including inactive products, read-only code lookup |
| S6ch | ProductsRepository | `di3LoadProductByIdentity(identityKey)` | ProductCatalogEntrypoints | Fresh validated index lookup by canonical identity_key; null when absent |
| S6ci | SupplyDomain | `di3PeekSupplyNumberForDate(date)` | SupplyFullEdit | Non-consuming number preview; Script Properties writer remains separate in locked save path |

Every migration retains the underscore-suffixed private implementation and adds Core Foundation delegation coverage. No business calculation, schema, persistence boundary, FIFO algorithm, operation writer or manifest ordering was changed.

### S6ci regression follow-up

The initial Quality Gates/Release Pipeline run on `e01b1ee` exposed one stale source-contract assertion in `39_DI3_SupplyWorkspaceUxTests.gs`: it expected the old private call spelling in SupplyFullEdit after the production caller had moved to the public facade. The test was updated in `eed293b` to assert the public call. Separate assertions still verify that the preview implementation does not call `setProperty` and that the reservation writer does. Package Build passed on the initial source commit; all three workflows passed on the corrected branch HEAD.

### Latest verified AST and CI

**Latest verified AST checkpoint (2026-12-06):** source/test HEAD `e01b1ee16bb2878dd03e07574feef1cbcbc047c1`; branch HEAD after test-only assertion fix `eed293bb7fe2693581475f951f4c0189b4f258f5`.

- Production modules: **67**; top-level symbols / unique globals: **1,018**; functions: **915**.
- Function call edges: **3,161**; cross-file call edges: **1,935**; cross-module private call edges: **59**.
- Private helper targets / caller files / file pairs: **50 / 23 / 42**.
- Original private cross-module baseline: **1,754**; reduction: **1,695 / 1,754 (96.64%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **359**.
- Bundle: 67 modules, **1,445,664 bytes**, SHA-256 `58b3c5059773403d452950be07be29c6a488c4b273bf189e9a1989b30aafab1e`.

This is source/AST/CI evidence only; it is not Google Apps Script runtime acceptance.

- [Apps Script Quality Gates #2085](https://github.com/brusvv/dots_inventory-/actions/runs/47644954393) — PASS.
- [Package Build #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47644954509) — PASS.
- [Release Pipeline #2723](https://github.com/brusvv/dots_inventory-/actions/runs/47644954398) — PASS.
- AST artifact: [15985901485](https://github.com/brusvv/dots_inventory-/actions/runs/47644954393/artifacts/15985901485); production candidate artifact: [15985408547](https://github.com/brusvv/dots_inventory-/actions/runs/47644954393/artifacts/15985408547).


### Next work

The remaining 59 cross-module private call edges are not an instruction to expose every helper mechanically. The largest remaining clusters include stateful/schema/FIFO/operation helpers (for example FIFO readiness, money/schema migration, pack-variant creation, trigger installation, supply receipt and replay hooks). These require a separate side-effect/lock/idempotency audit before any API migration. Continue with the M1/M2 boundary review and choose the next candidate only from a freshly inspected call-site set.

No Apps Script runtime, live Google Sheets, Drive backup/restore, migration, production FIFO rebuild or deployment was performed. `dev` and `main` were not changed.

---

## S6cj–S6cl — continuation of low-risk API boundary cleanup (2026-12-06)

**Source/test checkpoint:** `4007dca71898f30535852f43c410d17b474b03af`. All three CI workflow families PASS on this exact commit.

| Stage | Owner | Public facade | Migrated caller(s) | Preserved contract |
|---|---|---|---|---|
| S6cj | SupplyFullEdit | `di3IsSupplyFullEditFinancialInputRange(row, column, numRows, numColumns)` | SupplyFormEvents | Pure range-intersection predicate; line inputs A:D and discount/shipping cells B5:B7 only; multi-cell paste intersections preserved |
| S6ck | SupplyReceiving | `di3BuildRecoverPendingOperationsConfirmationText(report)` | OperationRecoveryCoordinator | Pure confirmation-text projection; eligible PREPARED/RETRYABLE counts, handler availability, waiting/unsupported/quarantined summaries and sorted operation types unchanged |
| S6cl | BackupRestore | `di3WorkbookHasExistingContent()` | Setup | Read-only check of lastRow/lastColumn across sheets; setup still creates a verified backup before applying planned changes to a non-empty workbook |

All three retain private implementations and have explicit facade delegation coverage. Behavior-specific tests that inspect the implementation body remain attached to the private helper; they were not weakened to inspect only the wrapper.

### Regression-test follow-up

- S6cj initially exposed one stale source assertion in the full-edit test suite, which was updated to look for the public predicate while retaining the existing private implementation behavior tests.
- S6ck initially exposed two tests that inspect the formatter's implementation body. Those assertions correctly remain against the private implementation; only a separate Core Foundation test checks public facade delegation.
- Final source/test checkpoint `4007dca` passes all three workflow families.

### Latest verified AST and CI

**Latest verified AST checkpoint:** production/test source at `4007dca71898f30535852f43c410d17b474b03af`; CI run on the exact commit.

- Production modules: **67**; top-level symbols / unique globals: **1,021**; functions: **918**.
- Function call edges: **3,164**; cross-file call edges: **1,935**; cross-module private call edges: **56**.
- Private helper targets / caller files / file pairs: **47 / 22 / 40**.
- Original private cross-module baseline: **1,754**; reduction: **1,698 / 1,754 (96.81%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **359**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2087](https://github.com/brusvv/dots_inventory-/actions/runs/47647980004) — PASS.
- [Package Build #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47647980020) — PASS.
- [Release Pipeline #2723](https://github.com/brusvv/dots_inventory-/actions/runs/47647980024) — PASS.
- AST artifact: [15986198979](https://github.com/brusvv/dots_inventory-/actions/runs/47647980004/artifacts/15986198979); production candidate: [15986712312](https://github.com/brusvv/dots_inventory-/actions/runs/47647980004/artifacts/15986712312).


### Next work

The remaining 56 edges still include stateful schema/money migrations, FIFO readiness/replay, pack-variant creation, trigger installation, supply receipt and operation execution/recovery. Do not expose these mechanically. Audit each function's side effects, lock ownership, idempotency, and retry semantics before changing its cross-module contract.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

---

## S6cm — safe OperationExecutor recovery API boundaries (2026-12-06)

**Source/test HEAD:** `b23e39623176c878606b57466fbd8d28f6dce3b6`. All three CI workflow families PASS on this exact source/test HEAD.

### Completed API-boundary migrations

- **OperationExecutor → IncrementalFifo:** added `di3GetOperationAttemptRows(operationId)`, a read-only facade over the attempt journal. FIFO quarantine resolution now reads the durable attempt rows through the public contract; the private helper and its internal call sites remain unchanged. The existing `[]` behavior for a blank operation ID or absent journal sheet and the `{ row_number, values }` row shape are preserved.
- **OperationExecutor → IncrementalFifo:** added `di3HasOperationHandler(operationType)`, a read-only boolean capability check. It reports whether a registered handler exists without returning or exposing executable domain-handler functions. FIFO quarantine resolution now uses this predicate.
- **OperationExecutor → StockCore:** added `di3MarkOperationErrorDisposition(error, disposition)`; StockCore uses it for the existing preflight rejection path. The private implementation retains the allowed dispositions (`REJECTED`, `RETRYABLE`, `QUARANTINED`), error identity behavior and quarantine marker semantics.
- **OperationExecutor → SettingsRepository:** replaced the one-line private `di3SettingsActor_()` alias with the existing public `di3GetActorEmail()` accessor. The alias delegated directly to that accessor; actor resolution semantics are unchanged.

All three new facades delegate to retained private implementations and have Core Foundation delegation tests. The FIFO quarantine regression now stubs the public capability/read facades at its isolated module boundary. No operation execution, status transition, lock, retry, payload, FIFO, journal-write or business-domain logic was changed.

### Operation execution and recovery audit

- `di3ExecutePreparedOperation()` is the public mutation boundary. It acquires the shared ScriptLock, re-reads the durable operation by ID, verifies unique operation and idempotency identities, then dispatches only a pending operation.
- The executor verifies the immutable payload before writing a durable `STARTED` attempt row; the attempt row is verified before the domain handler can write business data.
- A successful handler is followed by the terminal `COMMITTED` transition. Attempt-journal completion is best-effort after commit. Failure handling re-reads durable state and never downgrades a terminal status after a lost write acknowledgement.
- Retry eligibility remains bounded by configured max attempts, stale-attempt timeout and exponential backoff. Ambiguous or integrity failures remain fail-closed; exhausted attempts enter quarantine.
- Manual quarantine release still requires explicit confirmation, a reconciliation reason, no unfinished attempts, and re-verification of the immutable payload. A `MANUAL_REOPEN` audit row is persisted before the operation becomes `RETRYABLE`; it is not automatically executed.
- `di3RecoverAllPendingOperations()` shows the read-only confirmation before taking the lock, then rechecks and recovers operation types sequentially inside one outer lock. Nested `di3WithLock()` calls reuse the execution-local lock-depth counter; they do not acquire a second native ScriptLock.
- FIFO replay resolution appends and verifies `MANUALLY_RESOLVED` and updates the FIFO run before attempting a linked operation requeue outside that FIFO lock. A requeue failure is reported separately and does not undo the already-recorded FIFO resolution.

These are audit findings, not new runtime acceptance evidence. The orchestration, execution, recovery and lock mechanisms were deliberately left unchanged.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,025**; function declarations: **922**.
- Function call edges: **3,168**; cross-file call edges: **1,935**; cross-module private call edges: **52**.
- Private helper targets / caller files / file pairs: **43 / 22 / 38**.
- Original private cross-module baseline: **1,754**; reduction: **1,702 / 1,754 (97.04%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2091](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655) — PASS.
- [Package Build #2675](https://github.com/brusvv/dots_inventory-/actions/runs/47648908632) — PASS.
- [Release Pipeline #2729](https://github.com/brusvv/dots_inventory-/actions/runs/47648908736) — PASS.
- AST artifact: [15987790618](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655/artifacts/15987790618); production candidate: [15987920133](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655/artifacts/15987920133).
- Candidate bundle SHA-256: `f41616bfd78799679d7371193a2809c770bc674ef37a31ecc496677414b50fc9`.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

### Next bounded audit candidate

The remaining cross-module private edges include stateful readiness/migration and FIFO/operation helpers. The next candidate is `di3AssertMoneyMinorUnitsReady_` in MoneyCore: inspect its readiness marker contract, registration precondition, migration gate and test seams before exposing any facade. Do not migrate `di3EnsureMoneyMinorUnitsState_` or other mutating migration helpers as part of that step.

---

## S6cn — MoneyCore read-only readiness API (2026-12-06)

**Source/test HEAD:** `0d3964e5b13777f3280c67003098e82d9cc4a619`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- Added `di3AssertMoneyMinorUnitsReady()` as a public MoneyCore facade and migrated the OperationExecutor registration precondition from the private `di3AssertMoneyMinorUnitsReady_()` call.
- Preserved the optional-function guard for compatibility with source sets where the MoneyCore assertion is unavailable.
- The assertion remains read-only: it reads the money/FIFO migration status and schema version, throws the same migration-required error unless both markers are READY/current, and returns `true` when ready.
- Added Core Foundation delegation coverage. The private implementation remains the behavior-test seam.
- Deliberately did **not** expose or change `di3EnsureMoneyMinorUnitsState_()`: that helper can write AppMeta readiness markers and is a separate setup/migration concern.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,026**; function declarations: **923**.
- Function call edges: **3,169**; cross-file call edges: **1,935**; cross-module private call edges: **51**.
- Private helper targets / caller files / file pairs: **42 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,703 / 1,754 (97.09%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2092](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832) — PASS.
- [Package Build #2677](https://github.com/brusvv/dots_inventory-/actions/runs/47649183839) — PASS.
- [Release Pipeline #2731](https://github.com/brusvv/dots_inventory-/actions/runs/47649183790) — PASS.
- AST artifact: [15987044581](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832/artifacts/15987044581); production candidate: [15987487270](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832/artifacts/15987487270).
- Candidate bundle SHA-256: `97b096ddaacb0026d32e08e6dd82fefeb86dee3de9b0343f61f5a9c4125b30a8`.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next bounded audit candidate:** `di3GetFifoEventsForProduct_` in IncrementalFifo, called by StockCore's product FIFO valuation history. It is an in-memory projection over already-loaded ledger/detail/lot snapshots; before exposing it, preserve movement/detail validation, positive/negative direction checks, required inbound lot matching, quantity equality, date conversion and canonical FIFO event ordering.

---

## S6co — validated product FIFO event API (2026-12-06)

**Source/test HEAD:** `57eef97865095e2743742afd1714496fdd30cb44`. All three CI workflow families PASS on this exact source/test HEAD.

- Added `di3BuildFifoEventsForProduct(productId, ledgerRows, detailRows, lotRows)` in IncrementalFifo as a public facade over the retained private event builder.
- Migrated the StockCore product FIFO valuation-history caller to the public facade.
- Changed the event builder's comparator call to the existing public `di3FifoEventCompare()` facade; the private comparator implementation remains encapsulated in FifoReplayCore.
- Added behavior tests for product scoping, effective/recorded timestamp ordering, correction-inherited FIFO tie-break identity, lot attachment and fallback row numbering.
- Added fail-closed regression coverage for missing movement details, non-finite/zero quantities, invalid movement types or direction signs, missing inbound lots and lot/movement quantity mismatch.
- Added Core Foundation delegation coverage for exact argument identity and returned event-array identity.

The helper remains an in-memory projection over caller-supplied snapshots. It does not read or write Sheets, acquire locks, mutate ledger/lot rows, allocate costs or trigger replay. Existing correction aliases and the exact event ordering comparator are preserved.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,027**; function declarations: **924**.
- Function call edges: **3,170**; cross-file call edges: **1,935**; cross-module private call edges: **50**.
- Private helper targets / caller files / file pairs: **41 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,704 / 1,754 (97.15%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2093](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051) — PASS.
- [Package Build #2679](https://github.com/brusvv/dots_inventory-/actions/runs/47652931035) — PASS.
- [Release Pipeline #2733](https://github.com/brusvv/dots_inventory-/actions/runs/47652931054) — PASS.
- AST artifact: [15989181527](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051/artifacts/15989181527); production candidate: [15988669496](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051/artifacts/15988669496).
- Candidate bundle SHA-256: `618e0fa31c31bc5462f68fc41d071e644c3ba395398c9a23d6139cb4eb385dfe`; installation artifact size: **5,097,108 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

## S6cq — product-scoped FIFO preflight API (2026-12-06)

**Source/test HEAD:** `f392f2905a4bf26b4b5771e521b1222c3455deb5`. All three CI workflow families PASS on this exact source/test HEAD.

- Added `di3PreflightFifoForProductScoped(...)` as a public IncrementalFifo facade over the retained private `di3PreflightFifoForProductScoped_(...)` implementation.
- Migrated the manual stock-operation handler in StockCore to the public facade.
- Confirmed the lock boundary: normal manual stock posting enters through `di3PostManualStockMovement()` under `di3WithLock()`; the registered handler is invoked by `di3ExecutePreparedOperation()`, which independently acquires/reuses the ScriptLock and re-resolves the durable operation. Recovery also runs under the lock. The preflight itself does not acquire a lock; its caller must already own ScriptLock.
- The preflight reads product-scoped ledger/lot/detail/allocation/state rows. If correction relations exist, it also builds a full correction-aware snapshot and applies FIFO order aliases and return-lot revaluations to in-memory copies.
- Candidate ledger/detail/lot arrays are copied before row-number metadata is attached or they are added to snapshots. The correction alias path also clones rows before adding alias metadata. No sheet writes, FIFO cursor changes, operation state transitions or allocation writes occur during preflight.
- Added StockCore regression coverage for candidate-copy isolation, physical row hints, the read-only tail-preflight path and its result; added Core Foundation facade-delegation coverage.
- Preserved the existing tail-plan/full-replay decision, correction projection logic, failure behavior and caller-owned lock contract. The private implementation remains the behavior-test seam.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,029**.
- Function call edges: **3,172**; cross-file call edges: **1,935**; cross-module private call edges: **48**.
- Private helper targets / caller files / file pairs: **39 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,706 / 1,754 (97.26%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation registry handlers: **0**; unresolved embedded RPC calls: **0**; parse errors: **0**.
- Unresolved direct call names: **11** (AST candidates requiring manual classification; not treated as unresolved callbacks/handlers).
- Top-level initializer SCCs: **0**; production SCCs: **0**; production file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2097](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548) — PASS.
- [Package Build #2685](https://github.com/brusvv/dots_inventory-/actions/runs/47653997438) — PASS.
- [Release Pipeline #2739](https://github.com/brusvv/dots_inventory-/actions/runs/47653997402) — PASS.
- AST artifact: [15988514982](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548/artifacts/15988514982); production candidate: [15988649709](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548/artifacts/15988649709).
- Candidate bundle SHA-256: `d9c972efdaf36e6ef39b66deabadf55882656fe959af237226bf94d075132f61`; installation artifact size: **5,099,508 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next step:** classify the remaining private cross-module calls by side-effect and lock risk before choosing another facade. In particular, keep setup/migration helpers out of mechanical API exposure until their write behavior and call-time lifecycle are audited.

---

## S6cp — read-only ledger sequence index API (2026-12-06)

**Source/test HEAD:** `4b6ab727add105c718a6c818e0a69c5cb242f308`. Quality Gates, Package Build and Release Pipeline all PASS on this exact source/test HEAD.

- Added `di3GetLedgerSequenceIndex()` as a public IncrementalFifo facade over the retained private `di3ReadLedgerSequenceIndex_()` implementation.
- Migrated the SupplyCorrection runtime prerequisite audit in `58_DI3_SupplyCorrectionOperation.gs` to the public facade.
- Preserved the returned shape: `max_sequence`, physical-row-aware `rows` entries (`row_number`, `movement_id`, `product_id`, `sequence`) and `movement_count`.
- Preserved all fail-closed validation: missing schema column, partially populated rows, missing movement/product IDs, missing/non-positive/non-safe-integer sequence values, and duplicate sequence identities.
- Existing internal FIFO allocation and tail-read paths still use the private helper; their lock and sequencing behavior is unchanged. The SupplyCorrection caller already runs inside the existing `di3WithLock()` boundary; the facade does not acquire a lock itself.
- Added Core Foundation facade-delegation coverage. Existing sequence-index and FIFO-tail regression tests remain attached to the private implementation.

The facade performs read-only Spreadsheet reads and does not write sequence values, advance the FIFO cursor, allocate a sequence block or change operation state.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,027**; function declarations: **924**.
- Function call edges: **3,170**; cross-file call edges: **1,935**; cross-module private call edges: **49**.
- Private helper targets / caller files / file pairs: **40 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,705 / 1,754 (97.21%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2094](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006) — PASS.
- [Package Build #2681](https://github.com/brusvv/dots_inventory-/actions/runs/47653150025) — PASS.
- [Release Pipeline #2735](https://github.com/brusvv/dots_inventory-/actions/runs/47653150022) — PASS.
- AST artifact: [15988779756](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006/artifacts/15988779756); production candidate: [15989416075](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006/artifacts/15989416075).
- Candidate bundle SHA-256: `3e60e05612526f55ba6b9cf68fbce005ca316405273c376a6745d04ae385ef83`; installation artifact size: **5,098,035 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next bounded audit candidate:** `di3PreflightFifoForProductScoped_` in IncrementalFifo, called by StockCore before manual stock operation execution. It performs multi-table reads, applies correction aliases and may run either a tail plan or a full product replay preflight. Audit its caller's lock boundary, the candidate-vs-persisted row contract, correction projection freshness, and the guarantee that all branches remain read-only before considering a facade. `di3BuildFifoTailPlanForProduct_` remains an internal helper, not a cross-module API candidate.


## S6cr — reuse public manual movement command API (2026-12-06)

**Source/test HEAD:** `4d5eb3195d9f451eccf448285e0dff659a49c2b8`. All three CI workflow families PASS on this exact source/test HEAD.

- Migrated `di3SubmitWarehouseManagerForm()` in WarehouseManager from the private cross-module call `di3BuildManualMovementCommand_(command)` to the already-existing public facade `di3BuildManualMovementCommand(command)`.
- No new API or validation logic was introduced. The public facade delegates to the same retained private implementation; normalized command shape, product lookup, validation errors and confirmation-before-posting order remain unchanged.
- Updated the System Safety UX source-contract assertion to check the public API name. Existing Core Foundation delegation coverage for this facade remains in place.
- This removes one cross-module private call without changing stock operation, lock, idempotency or FIFO behavior.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,029**.
- Function call edges: **3,172**; cross-file call edges: **1,935**; cross-module private call edges: **47**.
- Private helper targets / caller files / file pairs: **38 / 20 / 36**.
- Original private cross-module baseline: **1,754**; reduction: **1,707 / 1,754 (97.32%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation registry handlers: **0**; unresolved embedded RPC calls: **0**; parse errors: **0**.
- Unresolved direct call names: **11** (AST candidates requiring manual classification).
- Top-level initializer SCCs: **0**; production SCCs: **0**; production file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2099](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677) — PASS.
- [Package Build #2688](https://github.com/brusvv/dots_inventory-/actions/runs/47654438623) — PASS.
- [Release Pipeline #2742](https://github.com/brusvv/dots_inventory-/actions/runs/47654438624) — PASS.
- AST artifact: [15990155405](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677/artifacts/15990155405); production candidate: [15989277899](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677/artifacts/15989277899).
- Candidate bundle SHA-256: `3c7073aca22188e7488fb9e9cf88222c67cec95380ee9fc7930b2764d0d7b3d5`; installation artifact size: **5,100,403 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next step:** classify the remaining private cross-module calls by side-effect and lock risk before choosing another facade. Keep setup/migration helpers and operation-internal read models out of mechanical API exposure until their write behavior and allowed call-time lifecycle are audited.

---

## S6cs — read-only Settings Repository preflight API (2026-12-06)

**Source/test HEAD:** `04d4aba1a9ea0224f3ab7001d31430d0649c88a5`. This is a source/test change after the S6cr CI checkpoint; no new workflow result is currently available for this HEAD.

- Added `di3PreflightSettingsRepository()` as the public SettingsRepository facade over the retained private `di3PreflightSettingsRepository_()` implementation.
- Migrated `di3DryRunInstallation()` in InstallationPreflight to the public facade while preserving the optional-function fallback and the exact `{ issues, warnings }` result contract.
- Added Core Foundation delegation coverage for result identity and exactly one delegation call.
- Static source review confirms the implementation only reads the Settings sheet, validates duplicate keys/metadata/configured values/month codes, and returns issue/warning arrays. It does not write cells, seed defaults, mutate properties, install triggers or acquire a lock. Missing settings remain a warning for the explicit setup path to seed later.
- The facade intentionally adds no lock: it preserves the existing read-only preflight call semantics. Setup's mutating path already owns its outer lock; standalone Dry Run remains read-only.

### Verification status

<badge color="success">AST + all 3 CI workflows PASS</badge>

- Verified on exact source/test HEAD `04d4aba1a9ea0224f3ab7001d31430d0649c88a5`.
- Fresh AST: 67 production modules, 1,030 unique global names, 927 function declarations, 1,935 cross-file call edges, **46** cross-module private-call edges, 37 targets, 20 caller files and 35 file pairs.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2102](https://github.com/brusvv/dots_inventory-/actions/runs/47655146077) — PASS; AST artifact [15990231758](https://github.com/brusvv/dots_inventory-/actions/runs/47655146077/artifacts/15990231758).
- [Package Build #2692](https://github.com/brusvv/dots_inventory-/actions/runs/47655146036) — PASS.
- [Release Pipeline #2746](https://github.com/brusvv/dots_inventory-/actions/runs/47655146076) — PASS.
- Candidate bundle: 67 modules, **1,448,257 bytes**, SHA-256 `11b13cce4aac5ddb0f7c550b02ed92f3123e45706ac7075fbed0fa0a3d2e022d`; artifact [15989539581](https://github.com/brusvv/dots_inventory-/actions/runs/47655146077/artifacts/15989539581).
- S6cs reduced the baseline from 47 to 46 private cross-module call edges, exactly one edge as intended.
- Full risk classification of the 47 baseline edges is recorded in [M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md](M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).

No production source modules were moved. No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, restore, deployment, `dev` or `main` change was performed. N-02 remains deferred.

**Next step:** confirm S6cs with fresh AST and CI, then continue with the read-only diagnostics candidates. Do not expose setup/migration helpers or operation-mutating helpers mechanically.


---

## S6ct — Settings validation and timezone preflight APIs (2026-12-06)

**Source/test HEAD:** `fcb6003258f0b271ff60cfb3fd6dec60824994de`. All three CI workflow families PASS on this exact HEAD.

- Added `di3ValidateSettingsRepository()` and migrated the external read-only ReleaseDiagnostics caller. The owning SettingsRepository module retains its same-module private validation call for setup.
- Added `di3PreflightTimeZoneConfig()` and migrated InstallationPreflight. The same-module timezone menu action retains its private call.
- Added Core Foundation delegation tests for both report contracts.
- Both facades preserve the existing return shapes and read-only behavior; no lock or mutation was introduced.
- AST: **44** cross-module private-call edges, **35** targets, **18** caller files, **33** file pairs; 1,032 unique global names, 929 function declarations; zero parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles or production SCCs.
- [Apps Script Quality Gates #2107](https://github.com/brusvv/dots_inventory-/actions/runs/47655555458) — PASS; AST artifact [15989879355](https://github.com/brusvv/dots_inventory-/actions/runs/47655555458/artifacts/15989879355).
- [Package Build #2703](https://github.com/brusvv/dots_inventory-/actions/runs/47655555516) — PASS.
- [Release Pipeline #2757](https://github.com/brusvv/dots_inventory-/actions/runs/47655555550) — PASS.
- Candidate bundle: 67 modules, **1,448,595 bytes**, SHA-256 `431ef382f7774ca4704f3a42de44427d87b6cd22af38b82a55a89e5abb293a27`.

No production modules were moved. Runtime acceptance, live workbook, Drive, migrations, FIFO rebuild, restore, deployment, `dev` and `main` remain untouched. N-02 remains deferred.

**Next bounded candidate:** `di3AllocateLedgerSequenceBlock_` from SupplyCorrectionOperation. It is read-only but requires caller-owned ScriptLock; an existing public facade `di3AssignLedgerSequencesToLines(lines)` can express the intended contract. Audit confirms the payload builder is called only from the lock-wrapped Preview and correction entrypoints. Preserve in-memory line identity, sequence order and the full outer lock boundary during migration.


---

## S6cu — Supply Correction sequence-assignment boundary (2026-12-06)

**Source/test HEAD:** `881352632cbea1009bac0531cc236fd01a2fef8f`. All three CI workflow families PASS on this exact HEAD.

- Migrated `di3BuildSupplyCorrectionOperationPayload_` from private `di3AllocateLedgerSequenceBlock_` to the existing public `di3AssignLedgerSequencesToLines(replacementLines)` facade.
- The replacement-line array is built first; `ledger_sequence` is initialized to `null` in its original object-property position and then assigned in-place. This preserves immutable payload property order and line order.
- Both public entrypoints that call the payload builder — Preview and correction execution — hold ScriptLock. The public facade retains the private allocator's caller-owned lock guard and pending-FIFO-run rejection.
- Added an SC-04 source-contract test for facade use, assignment order, property order and both lock-wrapped call paths.
- AST: **43** cross-module private-call edges, **34** targets, **18** caller files, **33** file pairs; 1,032 unique global names, 929 function declarations; zero parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles or production SCCs.
- [Apps Script Quality Gates #2109](https://github.com/brusvv/dots_inventory-/actions/runs/47655913769) — PASS; AST artifact [15989559783](https://github.com/brusvv/dots_inventory-/actions/runs/47655913769/artifacts/15989559783).
- [Package Build #2709](https://github.com/brusvv/dots_inventory-/actions/runs/47655913745) — PASS.
- [Release Pipeline #2763](https://github.com/brusvv/dots_inventory-/actions/runs/47655913746) — PASS.
- Candidate bundle: 67 modules, **1,448,500 bytes**, SHA-256 `75671ead581eaca17404e2747b779c3c983b278dc3d9193da94043d2d3d71aca`.

No persistent ledger sequence cursor is written by the allocator; it reads the sequence index and computes values under the caller-owned lock. No production modules were moved, and no Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, restore, deployment, `dev` or `main` change was performed. N-02 remains deferred.

**Next audit candidate:** `di3BuildSupplyCorrectionCandidateFifoReplayPlan_` — inspect snapshot immutability, deterministic fingerprints and correction-operation preconditions before exposing a public facade.


---

## S6cv — Supply Correction candidate FIFO planner API (2026-12-06)

**Source/test HEAD:** `ada791f09f2aadffa6b55452ba0a0fd217611436`. All three CI workflow families PASS on this exact HEAD.

- Added public `di3BuildSupplyCorrectionCandidateFifoReplayPlan()` over the retained private planner.
- Migrated the only production caller in `SupplyCorrectionOperation` to the public facade.
- The planner accepts consistent caller-supplied ledger/detail/lot/relation/operation snapshots and options; it does not read or write Spreadsheet state. It builds local indexes, derives effective relations, clones FIFO order aliases and calls replay/revaluation planning helpers.
- Added exact-argument/result delegation coverage and a source-contract test for the snapshot-only, read-only boundary. Existing integration tests cover root FIFO aliases, two-pass ORDER_RETURN revaluation and preservation of original ledger/lot rows.
- AST: **42** cross-module private-call edges, **33** targets, **18** caller files, **32** file pairs; 1,033 unique global names, 930 function declarations; zero parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles or production SCCs.
- [Apps Script Quality Gates #2112](https://github.com/brusvv/dots_inventory-/actions/runs/47656130399) — PASS; AST artifact [15990337464](https://github.com/brusvv/dots_inventory-/actions/runs/47656130399/artifacts/15990337464).
- [Package Build #2715](https://github.com/brusvv/dots_inventory-/actions/runs/47656130376) — PASS.
- [Release Pipeline #2769](https://github.com/brusvv/dots_inventory-/actions/runs/47656130365) — PASS.
- Candidate bundle: 67 modules, **1,448,885 bytes**, SHA-256 `52ee3a36be734eb34fee97d436d89e4594a57a7df41673ef69ec0af886994202`.

The facade does not acquire a lock; it is a pure planner over a caller-supplied consistent snapshot. The production caller remains inside the lock-wrapped correction payload builder. No production modules were moved and no runtime/live workbook/Drive/migration/FIFO rebuild/restore/deployment/`dev`/`main` change was performed. N-02 remains deferred.

**Next audit candidate:** `di3BuildSupplyCorrectionRelationPlan_`; inspect metadata normalization, input mutation and injected ID-factory determinism before exposing it.


---

## S6cw — Supply Correction relation plan and metadata validation APIs (2026-12-06)

**Source/test HEAD:** `34bcad833aa5b6d7ad52bddb2c8e97115476a142`. All three CI workflow families PASS on this exact HEAD.

- Added public `di3BuildSupplyCorrectionRelationPlan()`; migrated the only production caller in SupplyCorrectionOperation.
- Added public `di3ValidateSupplyCorrectionRelationMetadata()`. It validates a shallow copy and returns the normalized copy, preserving caller input; the existing private validator retains its in-place normalization for same-module use.
- SupplyCorrectionExecutionCore now consumes the normalized metadata object returned by the public validator.
- Added tests for exact relation-plan argument delegation, input immutability during metadata normalization and public-validator use by the planner.
- AST: **40** cross-module private-call edges, **31** targets, **17** caller files, **31** file pairs; 1,035 unique global names, 932 function declarations; zero parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles or production SCCs.
- [Apps Script Quality Gates #2118](https://github.com/brusvv/dots_inventory-/actions/runs/47656442100) — PASS; AST artifact [15991160307](https://github.com/brusvv/dots_inventory-/actions/runs/47656442100/artifacts/15991160307).
- [Package Build #2724](https://github.com/brusvv/dots_inventory-/actions/runs/47656442065) — PASS.
- [Release Pipeline #2778](https://github.com/brusvv/dots_inventory-/actions/runs/47656442161) — PASS.
- Candidate bundle: 67 modules, **1,449,431 bytes**, SHA-256 `63bfc80a456870f36669096c8173f1db0229308b7af8c3c99c257c5fecd744ba`.

The relation plan remains a pure calculation over supplied snapshots and an injected ID factory. No production modules were moved; no runtime/live workbook/Drive/migration/FIFO rebuild/restore/deployment/`dev`/`main` change was performed. N-02 remains deferred.

**Next audit candidates:** `di3ReadSupplyCorrectionOperationRows_` and `di3ReadFifoReplayArchiveSnapshots_`. Review row identity, sorting, schema/version and archive integrity contracts before exposing them.


---

## S6cx — lock-bound Supply Correction snapshot readers (2026-12-06)

**Source/test HEAD:** `8f651cda6cd8f4152949524b793ac787e86a8ceb`. All three CI workflow families PASS on this exact HEAD.

- Added `di3ReadSupplyCorrectionOperationRows(relationRows)` as a read-only Operations snapshot facade. It requires caller-owned ScriptLock and returns only operations referenced by the supplied correction-relation snapshot.
- Added `di3ReadFifoReplayArchiveSnapshots(replayId)` as a read-only F-06 archive snapshot facade. It requires caller-owned ScriptLock and retains duplicate-ID validation, deterministic sorting and archive row projections.
- Migrated the two SupplyCorrectionOperation cross-module callers. Same-module private readers remain private.
- Added lock rejection, delegation and source-contract tests. A first test attempt used a nonexistent `throws` helper in Core Foundation; corrected it to use the suite's existing try/catch and `truthy` helper. Final CI is green.
- AST: **38** cross-module private-call edges, **29** targets, **17** caller files, **29** file pairs; 1,037 unique global names, 934 function declarations; zero parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles or production SCCs.
- [Apps Script Quality Gates #2124](https://github.com/brusvv/dots_inventory-/actions/runs/47656808126) — PASS; AST artifact [15990896912](https://github.com/brusvv/dots_inventory-/actions/runs/47656808126/artifacts/15990896912).
- [Package Build #2733](https://github.com/brusvv/dots_inventory-/actions/runs/47656808121) — PASS.
- [Release Pipeline #2787](https://github.com/brusvv/dots_inventory-/actions/runs/47656808113) — PASS.
- Candidate bundle: 67 modules, **1,450,202 bytes**, SHA-256 `53af207890beb33da167d226e921ed1490a6f2aaa96bc9f1cb9f10fdf48006c9`.

Both facades deliberately do not acquire a lock; they fail closed unless the current synchronous execution already owns ScriptLock. No production modules were moved; no runtime/live workbook/Drive/migration/FIFO rebuild/restore/deployment/`dev`/`main` change was performed. N-02 remains deferred.

**Next audit candidates:** `di3GetMovementFifoCostWithinOperation_` and `di3GetMovementFinancialResultWithinOperation_`; determine whether they are stable read-only APIs or internal projections of the active OperationExecutor snapshot.


---

## S6cy — StockCore owns operation-scoped movement cost projections (2026-12-06)

**Source/test HEAD:** `5cd8f1f9b0a86f69b69ead2f716bae39ad5e1824`. All three CI workflow families PASS on this exact HEAD.

- Moved `di3GetMovementFifoCostWithinOperation_` and `di3GetMovementFinancialResultWithinOperation_` unchanged from OperationExecutor to StockCore.
- Kept both functions private. They are used only by the manual stock movement handler after FIFO replay is committed and before the enclosing operation is marked COMMITTED. Public FIFO cost readers intentionally reject pending operations; exposing these intermediate-state helpers would weaken that safety rule.
- The moved implementations use only public SchemaRegistry/MoneyCore helpers and no OperationExecutor-private functions.
- AST: **36** cross-module private-call edges, **27** targets, **17** caller files, **28** file pairs; 1,037 unique global names, 934 function declarations, 1,933 cross-file call edges; zero parse errors, duplicate globals, unresolved callbacks, operation handlers, HtmlService RPCs, initializer cycles or production SCCs.
- [Apps Script Quality Gates #2126](https://github.com/brusvv/dots_inventory-/actions/runs/47657056521) — PASS; AST artifact [15990707200](https://github.com/brusvv/dots_inventory-/actions/runs/47657056521/artifacts/15990707200).
- [Package Build #2738](https://github.com/brusvv/dots_inventory-/actions/runs/47657056529) — PASS.
- [Release Pipeline #2792](https://github.com/brusvv/dots_inventory-/actions/runs/47657056523) — PASS.
- Candidate bundle: 67 modules, **1,450,202 bytes**, SHA-256 `02c60da2c369f775cc05c741ce72d164c0045392aaab013d891942d1bc91737c`.

No behavior or return shape changed; this was an ownership move only. No production module files were moved between directories, and no runtime/live workbook/Drive/migration/FIFO rebuild/restore/deployment/`dev`/`main` change was performed. N-02 remains deferred.

**Next audit candidate (superseded by current code):** `di3ReadRowsByColumnValuesViaTextFinder_` was reviewed at source level. Its behavior and safety implications are summarized in the 2026-12-06 continuation note; do not mechanically expose this helper as a public API.


## M3 physical migration log — 2026-12-06

**Rename-only slice:** `30_DI3_MoneyMathCore.gs` moved from the source root to `core/money/30_DI3_MoneyMathCore.gs`.

- Ownership is high-confidence Core: the module contains deterministic integer minor-unit conversion, rounding, safe mul/div and FIFO cost-allocation primitives; no SpreadsheetApp/Drive/UI access.
- Source text was copied unchanged; the original path was removed.
- The explicit production manifest path was updated in place, preserving the module's manifest position and total count (67).
- Five focused runners were updated: FIFO replay, order domain, supply workspace UX, system safety UX and warehouse dashboard. The three full-tree runners discover nested files recursively.
- Added `core/README.md`, `core/dates/README.md` and `core/money/README.md`; updated `src/apps_script/README.md`.
- The build recursively discovers nested production .gs files and checks exact manifest coverage. Apps Script deployment remains a flat file set, so directories are source-repository organization only.
- This is a path-only migration; it does not claim that broader Core, Domain or Presentation responsibility boundaries are complete. Runtime acceptance remains open.


**Second rename-only slice:** `01_DI3_ProductIdentity.gs` moved to `core/identity/01_DI3_ProductIdentity.gs`. Source code and manifest position were preserved. The FIFO replay focused runner was updated; AST runner inventory confirmed this is the only explicit runner path reference. Added `core/identity/README.md` and indexed it in `core/README.md`. The module is pure Unicode/text/product-identity normalization with no Apps Script service calls.


## M3 current-source AST checkpoint — 2026-12-06

On source/test HEAD `bd7fc4106dffadc8ea2d1e3424b98587d5bd016f`, Quality Gates #2124, Package Build #2733 and Release Pipeline #2787 passed. AST reports 67 production files, 1,038 unique globals, 935 function declarations, 1,933 cross-file call edges, 35 cross-module private-call edges, 26 private targets, 16 caller files and 27 file pairs. Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, initializer cycles and production SCCs: 0. Candidate bundle: 67 modules, 1,450,507 bytes, SHA-256 `2ca439e7caea6a1b71dbc1cb6198d9e38e84872864a3fc3ab55ead69661a14f2`.


**Third rename-only slice:** `02_DI3_SupplyRepository.gs` moved to `infrastructure/repositories/supplies/`. The 569-byte read-only adapter was copied unchanged; the source manifest and the Supply Workspace UX/System Safety focused runners were updated. Folder READMEs were added at Infrastructure, Repositories and Supplies levels. The exact-head AST still reports 35 private cross-module calls and zero parse errors, duplicate globals, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs.


## M3 mixed-module split — ProductsRepository

`02_DI3_ProductsRepository.gs` contained two different responsibilities. Its four repository facade pairs (`di3LoadProductsIndex`, lookup by identity/ID, and `di3ProductToRow`) now live in `infrastructure/repositories/products/02_DI3_ProductsRepository.gs`. The one-time write-capable `di3RepairDateCoercedProductDiameters()` was extracted unchanged to `application/catalog/maintenance/DI3_ProductDiameterRepair.gs`; its public function name is preserved. The explicit manifest count is now 68 and the FIFO replay/order runners load the new repository path. The maintenance README warns that the repair requires a separately approved disposable-workbook scenario. CI for this exact split HEAD is still pending/unavailable; do not treat it as verified until gates complete.


---

## Current M1/M3 continuation — 2026-12-06 (PR #29 merged)

**Current branch HEAD at ProductPublicCodes read extraction:** `b1b8d98951912f19fb9315b41fe816761b242cd5`  
**Production manifest at PR #29 merge checkpoint:** 72 modules; `expectedModuleCount=72`; 46 source-root modules; 19 QA modules; 13 runtime probes. **Current feature HEAD `8072262`:** 73 modules after ProductDisplayCode extraction. **Current feature HEAD `b1b8d98`:** 74 modules after ProductPublicCodes read extraction.

- PR #29 (`refactor(time): extract configured timezone provider`) was squash-merged into `feature/apps-script-modular-architecture`.
- `00_DI3_AppConfig.gs` remains in the source root as the stable user-configuration / Bootstrap compatibility seam. The public timezone accessors remain there as compatibility wrappers.
- Apps Script-specific `Utilities` and `Session` implementations live in `infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs`; that provider is included in the 72-module manifest and the 14-module Bootstrap set.
- CI on exact PR HEAD `952e1e3`: Branch provenance PASS, Apps Script Quality Gates PASS, Package Build PASS; Core Foundation 176/176 and GitHub Bootstrap 20/20. On squash merge HEAD `3922cda`, four merge-triggered workflows all passed: Apps Script Quality Gates, Package Build, Release Pipeline and GitHub Branch Selector.
- Codex P1 finding on intermediate commit `f04fe31` concerned a missing temporary Bootstrap fixture file. It was stale by current HEAD; current `tools/test_github_bootstrap.js` includes the required `00_DI3_GitHubBootstrap` fixture and the merge Quality Gates passed.
- Runtime acceptance remains open: no live Apps Script Utilities/Session check or Bootstrap installation was performed.

### TextFinder multi-key reader — audit conclusion

The specialized helper `di3ReadRowsByColumnValuesViaTextFinder_` remains private and is called through the existing public `di3ReadRowsByColumnValuesExact()` facade. Its contract is not a generic single-call lookup:

- Empty/non-array key input returns an empty result.
- Duplicate and empty keys are normalized into a unique exact-key set.
- Up to 25 keys use one anchored escaped regex TextFinder query; larger key sets use separate exact non-regex TextFinder searches.
- Search results are deduplicated and sorted by physical row number.
- Matching rows are fetched in contiguous full-row blocks and revalidated against raw cell values before returning `{row_number, values}`.
- If TextFinder is unavailable, the helper falls back to the existing multi-key table read path.
- `StockCore` uses this read path to locate pending stock operations (`PREPARED`, `RETRYABLE`, `QUARANTINED`). Changing it can affect recovery/lock safety. No new public facade or module move was justified by this audit.

C-08 runtime probe remains read-only and should later be executed with representative sample sizes (5 and 30 keys) on the disposable Apps Script test copy. N-02 fault injection remains deferred.

### Current branch comparison (refreshed after PR #29)

At this checkpoint, GitHub compare reports feature vs `dev`: **1,798 commits ahead, 38 behind**, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`, 245 changed paths. These counts are informational; do not interpret changed paths as conflicts or merge readiness. No synchronization with `dev` or `main` was performed.


---

## M3 — Pure ProductDisplayCode extraction (2026-12-06)

- Added `core/identity/DI3_ProductDisplayCode.gs` with public `di3FormatProductDisplayCode(productId)` and private same-module implementation.
- Migrated the fallback path in `di3GetShortProductCodeWithMap_` to the new public pure formatter. Explicit persisted codes in `ProductPublicCodes` continue to win before the fallback is invoked.
- Preserved the existing StockCore public display-code facade, ProductPublicCodes map read, lock-bound sequence generation, product creation timing, and all persisted rows. No table schema, code allocation, lock scope or return shape changed.
- Added Core Foundation tests for facade delegation, sanitization, uppercasing, eight-character truncation, and empty/null fallback.
- Updated the exact production manifest path/count, Core Identity README, source module index and FIFO focused runner load order. Current manifest count at that M3 slice: **73**.
- This is a source decomposition only. It does not move or expose the lock-bound code allocation or table persistence workflow. Runtime acceptance remains open.


---

## M3 — ProductPublicCodes read repository extraction (2026-12-06)

- Added `infrastructure/repositories/products/DI3_ProductPublicCodesRepository.gs` with public `di3LoadProductPublicCodeMap()`.
- Moved only the read-only sheet lookup/map construction out of StockCore. The existing public `di3GetProductPublicCodeMap()` and private compatibility helper remain in StockCore; the private helper delegates to the repository.
- Preserved behavior: absent spreadsheet/sheet returns an empty map; only rows with both product_id and display_code are included; keys and codes are stringified; no sheet creation, writes, code allocation, locking, or schema changes.
- Added focused regression tests for complete-row mapping and absent-sheet behavior. Updated FIFO focused runner load order, manifest, repository README, source index and architecture map.
- Current production manifest count: **74**; product repository folder now contains two modules.
- The lock-bound `di3EnsureProductPublicCodes_()` allocator remains in StockCore and is deliberately not extracted. It still validates duplicate product IDs/codes and allocates sequential `PRD-####` values inside the existing nested-safe ScriptLock.
- Runtime acceptance remains open.


---

## M3 — ProductPublicCodes allocation workflow extraction (2026-12-06)

- Added `application/catalog/maintenance/DI3_ProductPublicCodeAllocator.gs` with `di3EnsureProductPublicCodesWorkflow()`.
- Moved sequence allocation, duplicate validation and transaction orchestration out of StockCore. The StockCore public `di3EnsureProductPublicCodes()` facade and private compatibility helper remain in place and delegate to the workflow.
- Extended `DI3_ProductPublicCodesRepository.gs` with an allocation snapshot reader and append operation. The repository does not acquire locks, allocate sequences, or validate business-level uniqueness.
- Preserved the existing nested-safe `di3WithLock()` boundary around the complete read/validate/allocate/append transaction, Products storage order, existing `PRD-####` sequence continuation, duplicate errors, row shape and `{ added }` result.
- Added focused regression tests for lock ownership, sequence continuation, duplicate rejection before append, and missing-sheet behavior. Updated the manifest and FIFO focused runner.
- Current production manifest count: **75**. No schema, persisted rows, product creation timing, live workbook, Apps Script deployment, `dev` or `main` changes were made.
- Runtime acceptance remains open.


---

## M3 — Product FIFO valuation domain extraction (2026-12-06)

- Added `domain/valuation/DI3_ProductFifoValuation.gs` with public `di3BuildProductValuation(productId, lotRows, allocationRows)` and private `di3BuildProductValuationDomain_()`.
- Moved the deterministic in-memory valuation calculation out of StockCore. It derives consumed quantity from active CONSUME allocations, validates cached remaining quantity, orders lots by effective date/recorded date/lot ID, and computes known/unknown inventory value, next FIFO unit cost, averages and coverage status.
- The module has no Sheet, Drive, lock, trigger or UI access. Date and money operations use public Core facades. StockCore retains `di3BuildProductValuation_()` as a compatibility/test seam; production call sites now use the public Domain API.
- Added a facade regression test and updated the manifest plus FIFO and Order focused runners. Folder README and architecture inventories now include Domain Valuation.
- Current production manifest count: **76**. No schema, persisted rows, FIFO allocation state, live workbook, Apps Script deployment, `dev` or `main` changes were made.
- Runtime acceptance remains open.


---

## M3 — Manual stock movement domain policy extraction (2026-12-06)

- Added `domain/stock/DI3_ManualMovementPolicy.gs` to own the reason catalogue, cost-status normalization, inbound-cost validation and canonical IN/OUT command policy.
- The policy receives a product snapshot from the caller and has no Sheet, repository, Operation journal, ScriptLock, FIFO rebuild or UI access.
- StockCore retains the product lookup adapter and existing private compatibility helpers; these delegate to the new public Domain API. Existing command validation order, user-facing errors, normalized payload shape, request token, source_module and five-minute future-date allowance are preserved.
- Posting and execution were deliberately not moved: `di3PostManualStockMovement()` still owns the locked idempotent registration boundary, and `di3ApplyManualStockOperation_()` remains registered with the shared OperationExecutor. Immutable payload verification, attempt journaling, fault recovery, FIFO rebuild and terminal COMMITTED transition remain unchanged.
- Added deterministic tests for inbound normalization, offline-sale normalization, inactive products, future dates, OTHER note requirement and FREE_GOODS cost requirement. Updated manifest and focused FIFO/Order runners.
- Current production manifest count: **77**. No schema, persisted rows, operation executor, live workbook, Apps Script deployment, `dev` or `main` changes were made.
- Runtime acceptance remains open.


## M3 physical-tree update — order projection hooks (2026-12-06)

`15_DI3_OrderWorkspaceHooks.gs` has been moved without implementation changes to `src/apps_script/application/orders/projections/DI3_OrderWorkspaceHooks.gs`. The move preserves the ordered manifest slot and public `di3RefreshOrderWorkspaceProjections()` contract. This is a path/responsibility organization update; the historical M1 call-graph counts in this document remain historical. See the current AST checkpoint in [M1 remaining private-call classification](M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).


## M3 physical-tree update — FIFO projection hooks (2026-12-06)

`06_DI3_FifoReplayHooks.gs` has been moved without implementation changes to `src/apps_script/application/fifo/projections/DI3_FifoReplayHooks.gs`. The move preserves the ordered manifest slot and the private dispatcher contract used by IncrementalFifo. This is a path/responsibility organization update; the historical M1 call-graph counts in this document remain historical. See the current AST checkpoint in [M1 remaining private-call classification](M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md).


## M3 physical-tree update — SHA-256 service adapter (2026-12-06)

`00_DI3_CryptoServices.gs` has been moved without implementation changes to `src/apps_script/infrastructure/crypto/DI3_Sha256Service.gs`. The move preserves the public `di3Sha256JsonHex(value)` facade, deprecated compatibility alias and manifest position. Two explicit runners were updated. The adapter depends on Apps Script Utilities and therefore belongs to Infrastructure rather than pure Core. Historical M1 call-graph counts in this document remain historical; see [M1 remaining private-call classification](M1_REMAINING_PRIVATE_CALL_CLASSIFICATION_2026-12-06.md) for current AST evidence.


## M3 physical-tree update — static schema definitions (2026-12-06)

`00_DI3_SchemaDefinitions.gs` has been moved byte-for-byte to `src/apps_script/infrastructure/schema/DI3_TableSchemaDefinitions.gs`. The move preserves frozen table definitions, all column orders and field names, `DI3_CORE_TABLE_NAMES`, `DI3_TABLE_MIN_ROWS` and manifest position immediately before SchemaRegistry. Four explicit runners were updated. This module is declarative Infrastructure metadata; runtime schema access and migration orchestration remain in their existing owners.


## M3 physical-tree update — managed trigger lifecycle (2026-12-06)

`25_DI3_TriggerLifecycle.gs` has been moved without implementation changes to `src/apps_script/infrastructure/triggers/DI3_TriggerLifecycle.gs`. The move preserves the managed handler allowlist, idempotent installer and compatibility alias. `WarehouseViews` and `FifoHistoryWorkspace` now call the existing public `di3InstallUnifiedEditTrigger()` facade instead of the private alias; this removes two cross-module private calls without changing trigger lifecycle behavior. Five explicit runners were updated.


## M3 physical-tree update — FIFO history workspace (2026-12-06)

`20_DI3_FifoHistoryWorkspace.gs` has been moved byte-for-byte to `src/apps_script/presentation/fifo/DI3_FifoHistoryWorkspace.gs`. The move preserves the sheet name, public menu entrypoints, product/period selectors, displayed columns, historical valuation query and chart rendering. No explicit runner contained the old path; the source manifest and Presentation indexes were updated. The module remains a spreadsheet-facing view adapter and does not implement FIFO allocation policy.


## M3 physical-tree update — supply form event adapter (2026-12-06)

The former root module `13_DI3_SupplyFormEvents.gs` has moved byte-for-byte to `presentation/supplies/DI3_SupplyFormEvents.gs`. It remains the spreadsheet edit-event adapter for the supply form: full-edit preview refresh, selector restoration, unsaved-change protection, user notifications and selected-draft loading. The source manifest slot is unchanged; both explicit supply/system-safety runners were updated. The existing cross-module call to `di3RefreshSupplyFullEditFinancialPreview_()` remains one of the 33 private-call edges and is a documented follow-up boundary candidate. All three CI workflow families PASS on exact source/test HEAD `1a0233dc35fd70e5cbca5e2770c0709be1bffd3f`; AST confirms no parse errors, duplicate globals, unresolved callbacks/handlers/RPCs or production SCCs. Runtime acceptance remains open.


## M3 — SupplyFormEvents relocation and preview facade (2026-12-06)

- `13_DI3_SupplyFormEvents.gs` moved byte-for-byte to `presentation/supplies/DI3_SupplyFormEvents.gs`; production count remains 77 and source-root count is now 39. The ordered manifest slot and public edit trigger name are preserved; the two explicit supply/system-safety runners load the new path.
- The event adapter's former cross-module call to `di3RefreshSupplyFullEditFinancialPreview_()` now uses public `di3RefreshSupplyFullEditFinancialPreview(sheet)`, added as a delegating facade in SupplyFullEdit. The private implementation remains the behavior/test seam.
- A focused Supply Workspace UX test verifies that the public facade passes the exact sheet reference and returns the implementation result unchanged. The Supply Full Edit structural test now asserts that the event handler uses the public facade.
- Exact source/test HEAD `abfe3a2dce06a19f0e53784ce66871f253e125db`: all three CI workflow families PASS. Fresh AST reports 32 cross-module private calls, down from 33; 77 modules, 1,064 unique globals, 961 function declarations, no duplicate globals, parse errors, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs. Runtime acceptance remains open.


## M3 — supply presentation and selector boundaries (2026-12-06)

- `13_DI3_SupplyFormEvents.gs` moved byte-for-byte to `presentation/supplies/DI3_SupplyFormEvents.gs`; production count remains 77 and source-root count is now 39. The ordered manifest slot and public edit trigger name are preserved; the two explicit supply/system-safety runners load the new path.
- Public `di3RefreshSupplyFullEditFinancialPreview(sheet)` facade now serves the Presentation event adapter; its private implementation is unchanged. Public `di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary)` now serves cross-module callers in SupplyFormLifecycle and SupplyFullEdit; internal SupplyDomain callers continue to use the private helper.
- Focused tests verify both facade delegation contracts, and the Supply Full Edit structural assertion checks the public boundary. Exact source/test HEAD `1589d7cbf71e6e4398e1cd3a6f16efd7ea638f72`: all three CI workflow families PASS. Fresh AST reports 30 cross-module private calls (down from 33); 77 modules, 1,065 unique globals, 962 function declarations, no duplicate globals, parse errors, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs. Runtime acceptance remains open.


## M3 — public menu-builder boundary (2026-12-06)

- Added public `di3BuildMenus()` as a delegating facade over `di3BuildMenus_()`; migrated `di3SupplyOnOpen()` to the public facade. The underlying menu composition and callback strings are unchanged.
- Added a Supply Workspace UX regression test for facade delegation and return-value identity. The focused Supply Workspace runner passes.
- Exact source/test HEAD `0b4c4bfe628d44d029416b8d7ffc6b3ffd35cc10`: all three CI workflow families PASS. Fresh AST reports 29 cross-module private calls (down from 30); 77 modules, 1,066 unique globals, 963 function declarations, no duplicate globals, parse errors, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs. Runtime acceptance remains open.


## M3 — product form baseline public boundary (2026-12-06)

- Added public `di3SetProductFormStateBaseline(sheet, productId)` as a delegating facade over the unchanged private baseline implementation. `di3SaveNewProductForm()` now uses the public facade; internal ProductCatalog callers remain on the private helper.
- Added a Catalog/Order UX regression test for exact sheet and product-ID forwarding and unchanged return value. The Catalog/Order runner passes.
- Exact source/test HEAD `e185df31c0c27545df00945e10d4eef73ae1d0b6`: all three CI workflow families PASS. Fresh AST reports 28 cross-module private calls (down from 29); 77 modules, 1,067 unique globals, 964 function declarations, no duplicate globals, parse errors, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs. Runtime acceptance remains open.


## M3 current call-boundary notes — 2026-12-06

- `di3RefreshDependentCatalogViews_()` is now accessed cross-module through public `di3RefreshDependentCatalogViews()`. The facade preserves the existing view-refresh implementation and is covered by Catalog/Order UX regression tests. Exact source/test HEAD `13b55307bc041f6036b41197f304c87c9ff5a457`: all three CI workflow families PASS; fresh AST reports 26 remaining cross-module private-call edges.
- Keep `di3GetOrCreatePackVariant_()` private: Product creation and product-form editing both own an outer `di3WithLock()`; the public `di3GetOrCreatePackVariant()` is itself lock-owning. The internal helper is explicitly intended for callers already holding the lock.
- Keep `di3ReceiveSupply_()` private: the standard transition path owns the lock, while historical receipt calls it from the locked commit helper. It participates in operation idempotency, immutable receipt payload execution, stock ledger/lot writes, FIFO rebuild and recovery. A public wrapper would need a deliberately designed coordinator, not a simple facade.


## M3 current call-boundary notes — target gross-margin setter (2026-12-06)

- Added public `di3SetTargetGrossMargin(value)` as a delegating facade; the WarehouseViews edit handler no longer calls private `di3SetTargetGrossMargin_()` across modules. The existing setter retains validation, settings persistence, workspace/dashboard synchronization and its current lock behavior. A focused Warehouse Dashboard regression test verifies argument and result delegation.
- Exact source/test HEAD `e2eb14f8d6e82f55b88b411f7a6f621dc6f958b3`: Quality Gates #2320, Package Build #3059 and Release Pipeline #3052 all PASS; fresh AST reports 25 cross-module private-call edges.
- RuntimeServices implements nested lock depth through `DI3_SCRIPT_LOCK_DEPTH_`; the existing nested setter call to `di3SetSettingValue_()` reuses the already-owned ScriptLock synchronously. The new facade does not acquire a second lock.


## M3 current call-boundary notes — supply preview renderer (2026-12-06)

- Added public `di3RenderSupplyFinancialPreview(plan)`; the SupplyFullEdit caller now uses it instead of cross-module private `di3RenderSupplyFinancialPreview_()`. The existing renderer remains unchanged and only writes derived preview cells in the supply form. A focused regression test checks plan identity and result delegation.
- Exact source/test HEAD `dc741720bd3d267449e0b6fcef0545775be579fe`: Quality Gates #2321, Package Build #3061 and Release Pipeline #3054 all PASS; fresh AST reports 24 cross-module private-call edges.


## M3 current call-boundary notes — supply-stage input-state helper (2026-12-06)

- Added public `di3ApplySupplyStageInputState(sheet, supply, nextStage)`; the SupplyFullEdit full-edit-mode caller now uses it instead of cross-module private `di3ApplySupplyStageInputState_()`. The existing helper remains unchanged and owns only form validation/notes/styling. The caller retains its existing outer `di3WithLock()`; the facade does not acquire another lock.
- A focused Supply Full Edit regression test verifies exact argument identity and unchanged result. Exact source/test HEAD `7445ec51a2d075897f5e935543c4c615d0c40af1`: all three CI workflow families PASS; fresh AST reports 23 cross-module private-call edges.


## M3 current call-boundary notes — FIFO lifecycle internals (2026-12-06)

- Keep `di3EnsureIncrementalFifoReady_()` private: it can run a mutating FIFO bootstrap after checking pending operations and then update FIFO version/cursor/product-state projections. It is an explicit setup/StockCore lifecycle operation, not a generic readiness query.
- Keep `di3RunFifoReplayProjectionHooks_()` private: IncrementalFifo calls it after projection writes and before the replay run is committed; hook dispatch must remain inside that transaction lifecycle window.
- These decisions are source-call-sequence classifications only; no FIFO bootstrap/rebuild or hook execution was performed.
