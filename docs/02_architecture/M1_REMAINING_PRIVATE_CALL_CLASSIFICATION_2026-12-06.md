# Current follow-up — 07.12.2026, source/test HEAD 5d7fe71

> This checkpoint supersedes the earlier 23-edge snapshot below for current source state. The original classification remains as historical evidence.

## Verified changes since the 23-edge snapshot

- **Historical supply preflight is read-only:** removed the redundant `di3EnsureStockCoreSchemas()` call from `di3BuildHistoricalSupplyCommitPreflight_()`. The confirmed, locked commit worker still ensures stock schemas before writes.
- **Historical supply form snapshot is read-only:** `di3GetHistoricalSupplyFormSnapshot_()` now calls `di3ResolveSupplyFormLines(false, true)`, so snapshot construction does not materialize pack variants or ensure product public codes.
- **Trigger lifecycle ownership is centralized:** `di3TriggerLifecycle.gs` now owns managed `onEdit` and `onOpen` reconciliation. The public `di3EnsureManagedTriggers()` coordinator keeps exactly one `di3UnifiedOnEdit` and one canonical `di3SupplyOnOpen`, removes legacy/duplicate managed handlers, preserves unrelated triggers, and returns `false` when `ScriptApp` is unavailable.
- `di3SetupWarehouseManager()` and `di3RepairInstallableTriggersAfterRestore()` now call the lifecycle coordinator. The old private cross-module edge from BackupRestore to `di3InstallWarehouseManagerTrigger_()` is gone; no compatibility alias was needed.
- Trigger regression tests cover duplicate/legacy cleanup, creation of missing triggers, preservation of a valid trigger pair, unrelated triggers, and missing `ScriptApp`.

## Fresh AST and CI evidence

- Branch: `feature/apps-script-modular-architecture`.
- Exact source/test HEAD: `586bfeabe80232f7a7cda2e05f707ff499c3194b`.
- Production manifest: **77 modules**; **1,073** unique global names; **969** function declarations; **3,215** function-call edges; **1,951** cross-file call edges; **377** production dependency edges.
- Cross-module private calls: **22 edges**, **16 targets**, **9 caller files**, **17 file pairs** (down from 23 edges).
- AST blockers: **0** parse errors, duplicate globals, unresolved callbacks (90 inspected), unresolved operation handlers (7), unresolved HtmlService RPCs (2), top-level initializer cycles, and production SCCs.
- Side-effectful top-level initializers: **33** (unchanged after avoiding an extra top-level `Object.freeze` initializer for the new open-handler list).
- Quality Gates #2335: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47790877651); AST artifact [16045459551](https://github.com/brusvv/dots_inventory-/actions/runs/47790877651/artifacts/16045459551).
- Package Build #3080: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47790877850); installation artifact [16046398904](https://github.com/brusvv/dots_inventory-/actions/runs/47790877850/artifacts/16046398904), **5,121,074 bytes**.
- Release Pipeline #3073: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47790877623).

## Supply Workspace read/write boundary — 07.12.2026

**Source/test HEAD:** `c529a91905e21f6885b12e7981632ec2cf442a24`.

- The ordinary draft-save path previously loaded its product index with `di3LoadSupplyFormLineSnapshot_(false)`. That path called `di3EnsureProductPublicCodes()`, which can append missing durable `ProductPublicCodes` rows through the serialized allocator, before the supply rows and financial plan had been validated.
- The save path now loads the current product/code map read-only (`true`), resolves and validates every form line, and builds the financial plan before invoking the existing public-code allocator. Pack-variant materialization remains after validation and after the deferred code-allocation repair.
- This preserves the allocator's repair behavior while preventing an invalid draft from allocating durable product display IDs before its form/financial validation has passed. The operation-local product snapshot remains usable for materialization because pack-variant resolution consumes product IDs and the variant index, not the public-code map.
- Added a Supply Workspace regression test that checks the ordering: read-only snapshot → line resolution → financial validation → public-code allocation → pack-variant materialization.
- The historical-supply snapshot and form preview continue to use read-only catalogue resolution. Preview writes only the calculated preview cells in the user-facing form; it does not create pack variants or supply business records.
- `di3SaveSupplyDraft()` still calls `di3EnsureCoreFoundationSchemas()` before reading the form/catalogue. That helper can create missing base tables and normalize owned-sheet structure. This is retained as an explicit save-path schema prerequisite; it is not represented as a read-only operation and was not changed in this slice.

CI on exact source/test HEAD `c529a91905e21f6885b12e7981632ec2cf442a24`:
- Quality Gates #2340: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47801533739).
- Package Build #3091: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47801533859).
- Release Pipeline #3081: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47801533767).

No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore execution or N-02 fault injection was performed.

## Supply Workspace load and validation refresh — 07.12.2026

**Exact source/test HEAD:** `5d7fe71e7fe976b66080c6cd5a4f2eed139319b4`.

- `di3LoadSelectedSupplyDraft()` now reads the target supply and all its lines, builds a read-only product display index (`di3GetProductFormOptionIndex_(true)`) and prepares the complete output rows before changing the current form. A catalogue read/format failure therefore occurs before form replacement.
- Loading an existing supply no longer allocates missing durable `ProductPublicCodes`. Existing products without a stored public code use the deterministic fallback display code; the same read-only index is passed to the selector-validation refresh.
- `di3RefreshSupplyFormValidations()` now defaults to a read-only product index. Refreshing UI validation, including the historical-entry form setup and the validation-repair command, no longer doubles as product-code maintenance. Explicit product creation, stock-core setup and a validated draft save retain the existing code-allocation paths.
- Regression tests cover read-only load ordering, the no-allocation contract for validation refresh, and the previous save-validation/materialization ordering.
- Existing catalogue/supply test expectation was updated to assert the new read-only default. The first run exposed this stale structural assertion; it was corrected, then all three CI families passed on the exact final source/test HEAD.

CI on exact source/test HEAD `5d7fe71e7fe976b66080c6cd5a4f2eed139319b4`:
- Quality Gates #2342: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802287252).
- Package Build #3098: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802287671).
- Release Pipeline #3088: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802287224).

## Full Supply Edit read/write boundary — 07.12.2026

**Exact source/test HEAD:** `977cea80cb361d4a49ca6474f1d618d53642dadd`.

- `di3BuildSupplyFullEditPlan_()` now resolves catalogue lines with `readOnlyCatalog=true` for both validation and pack-variant materialization. Variant creation remains an explicit post-validation action when the plan is being committed; catalogue public-code allocation is not part of this flow.
- `di3SaveFullSupplyEdit()` uses a read-only form/catalogue snapshot for both the initial save and immutable-operation retry fingerprint comparison.
- `di3PreviewFullSupplyEdit()` calls the plan builder without a supplied snapshot; the plan builder now creates its default snapshot through the read-only resolver. Preview no longer allocates durable public product codes.
- This closes a separate hidden-write path that was not covered by the earlier standard draft-save and historical-supply preview fixes.
- Regression tests now assert read-only catalogue resolution in the plan builder, save path and retry path, while preserving the shared operation-local snapshot and post-validation variant materialization contract.

CI on exact source/test HEAD `977cea80cb361d4a49ca6474f1d618d53642dadd`:
- Quality Gates #2346: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802614996).
- Package Build #3100: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802615204).
- Release Pipeline #3090: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802615027).

## Full Supply Edit deferred pack-variant materialization — 07.12.2026

**Exact source/test HEAD:** `2e9dc77ae0fa872a4737a9a010ddcd9055a9914a`.

- The full-edit plan builder previously created missing pack variants immediately after the financial plan, before validating the correction reason and checking a proposed supply-number collision.
- Pack-variant materialization is now deferred until after form/date validation, duplicate-line checks, financial planning, received-supply stock-impact policy, mandatory correction reason, and proposed-number collision checks all pass.
- Existing item identity reconciliation and row projection are built after the final pack IDs are available. The operation payload and handler contracts remain unchanged.
- Added a regression test asserting that the materialization call follows the reason and number-collision guards and precedes item-row construction.
- This closes the last identified preflight side effect in the full-edit plan builder; only the required catalogue mutation remains, after request validation has succeeded.

CI on exact source/test HEAD `2e9dc77ae0fa872a4737a9a010ddcd9055a9914a`:
- Quality Gates #2349: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802864453).
- Package Build #3106: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802864855).
- Release Pipeline #3096: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47802864293).

## Standard draft save deferred catalogue writes — 07.12.2026

**Exact source/test HEAD:** `6ee2a86e3463c6e84b45958f8098c1b5ec984266`.

- `di3SaveSupplyDraft()` previously materialized missing product display codes and pack variants immediately after form/financial validation, but before allocating/checking the supply number.
- Both catalogue writes now occur after the supply number has been selected and its collision check has passed. The flow is: read-only catalogue snapshot → line and financial validation → supply-number allocation/collision validation → public-code repair → pack-variant materialization → document persistence.
- This avoids leaving catalogue rows behind when the requested supply number is invalid or collides with an existing document. The sequence allocator itself remains an explicit post-validation reservation; sequence gaps after later infrastructure failures remain possible and are preferable to creating catalogue entities before the request has passed its full validation.
- Regression test asserts the order of line/financial validation, supply-number allocation and collision check, public-code allocation, and pack-variant materialization.

CI on exact source/test HEAD `6ee2a86e3463c6e84b45958f8098c1b5ec984266`:
- Quality Gates #2351: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47803046596).
- Package Build #3110: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47803046511).
- Release Pipeline #3100: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47803046699).

## Top-level initializer review — completed and guarded

All 33 AST-flagged production initializers were inspected at source level. Their call expressions are limited to:
- `Object.freeze(...)`: immutable static configuration, status maps, schema definitions, headers and policy lists.
- `Object.create(null)`: two intentionally mutable in-memory registries for FIFO replay and Order Workspace projection hooks.
- `Object.keys(...)`: derives the core table-name list from the static schema object.

No initializer calls `SpreadsheetApp`, `DriveApp`, `ScriptApp`, Properties services, migration/bootstrap functions, or arbitrary application functions. No initializer performs an external read/write. The two cross-file initializer references remain explicitly ordered in `tools/build/source-manifest.json`; AST reports zero initializer cycles.

The analyzer now records each initializer's `initializerCalls` and a production regression test loads the exact manifest modules and rejects unreviewed top-level calls. Its allowlist is intentionally narrow: `Object.freeze`, `Object.create`, and `Object.keys`. This turns the manual finding into a future CI guard.

The 33 records are therefore **reviewed safe static initialization**, not unresolved side-effect debt.

## Regression guard and CI evidence — 07.12.2026

- Source/test HEAD: `c7e562f3649b99ab03686b2f77a127c09e632a62`.
- Quality Gates #2338: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47793882924).
- Package Build #3087: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47793882898).
- The first version of the new guard intentionally failed because it did not yet allow the pure `Object.keys(DI3_TABLE_SCHEMAS)` derivation. The allowlist was corrected; the final exact-HEAD Quality Gates and Package Build both pass.
- Release Pipeline was not triggered by this tooling-only change (its path filters do not include `tools/research/**`); no production Apps Script module or release contract was modified.

## Top-level initializer review — interpretation of the 33 AST flags

The AST analyzer's `hasInitializerSideEffects()` is intentionally conservative: it marks **any** `CallExpression` or `NewExpression` in a top-level initializer as side-effectful. Consequently, calls such as `Object.freeze(...)` are counted even when they only wrap static configuration/data. The count of 33 is therefore a syntactic review queue, not proof that 33 initializers perform external writes or mutate spreadsheet/Drive state.

The fresh AST identifies only two cross-module top-level initializer dependency groups:

| Consumer initializer | Referenced symbol | Dependency |
|---|---|---|
| `DI3_SETTINGS_DEFAULT_TIME_ZONE` in SettingsRepository | `DI3_APP_CONFIG` | `29_DI3_SettingsRepository.gs` → `00_DI3_AppConfig.gs` |
| `DI3_SUPPLY_FULL_EDIT_ALLOWED_STATUSES` in SupplyFullEdit (4 references) | `DI3_SUPPLY_STATUS` | `36_DI3_SupplyFullEdit.gs` → `11_DI3_SupplyDomain.gs` |

Both ordering constraints are already declared in `tools/build/source-manifest.json` under `initializerDependencies`. The AST reports **0 initializer cycles**. No additional cross-file initializer dependency was found in this snapshot.

**Disposition:** retain the 33 records as a review queue, but do not mechanically move or rewrite static constants based only on the analyzer flag. Review actual initializer expressions for external service access, mutation, dynamic lookup, and dependencies; prioritize any non-static calls if found.

## Current disposition

The remaining 22 private edges are still intentional setup/schema/migration, pack-variant, order snapshot, FIFO replay, historical receipt and Supply Correction lifecycle calls. Do not expose them just to reduce the AST count. The next work should remain caller-specific and contract-driven.

Source/AST/CI evidence only. Apps Script runtime acceptance remains separate. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore execution, or N-02 fault injection was performed. `dev` and `main` were not changed.

---

# M1 — Classification of remaining cross-module private calls

**Baseline:** source/test HEAD `4d5eb3195d9f451eccf448285e0dff659a49c2b8`  
**AST artifact:** Quality Gates #2099, artifact `15990155405`  
**Working branch:** `feature/apps-script-modular-architecture`  
**Follow-up source/test HEAD:** `04d4aba1a9ea0224f3ab7001d31430d0649c88a5`

## Purpose

This audit classifies the 47 direct cross-module calls to underscore-suffixed functions reported by the TypeScript-compiler-based AST artifact at the baseline above. It is a call-boundary review, not a blanket plan to rename private functions.

Baseline AST totals:

- 67 production modules and 1,029 unique global names.
- 47 cross-module private-call edges, 38 distinct targets, 20 caller modules and 36 caller/owner file pairs.
- 0 parse errors, duplicate globals, unresolved callbacks, operation handlers, embedded RPCs, initializer cycles or production SCCs.

## Classification

| Risk class | Edges | Default disposition |
|---|---:|---|
| Setup, schema and migration lifecycle | 12 | Keep private; invoke only through explicit setup/migration coordinators |
| Stateful writes, projections and trigger lifecycle | 16 | Keep private until operation, lock, idempotency and retry contracts are audited |
| UI, form and menu lifecycle | 7 | Prefer moving ownership to presentation/application boundary or expose a narrow UI contract |
| Read-only diagnostics, planning and operation read models | 12 | Potential facade candidates, but preserve snapshot, lock and call-time contracts |
| **Total** | **47** | |

### 1. Setup, schema and migration lifecycle — 12

| Caller | Private target | Owner |
|---|---|---|
| Setup | `di3UpgradeStockLotsSchema_` | SchemaRegistry |
| Setup | `di3UpgradeSupplyPlanningDatesSchema_` | SchemaRegistry |
| Setup | `di3UpgradeOrderSettlementSchema_` | OrderDomain |
| Setup; StockCore | `di3EnsureIncrementalFifoReady_` (2 calls) | IncrementalFifo |
| Setup | `di3EnsureSettingsRepository_` | SettingsRepository |
| Setup; StockCore | `di3EnsureMoneyMinorUnitsState_` (2 calls) | MoneyCore |
| Setup | `di3UpgradeStockAllocationsMoneySchema_` | MoneyCore |
| Setup; MoneyMigration | `di3UpgradeStockLotsMoneySchema_` (2 calls) | MoneyCore |
| Setup | `di3EnsureSchemaVersioning_` | SchemaVersioning |

**Decision:** these functions are not ordinary domain APIs. Their effects depend on explicit setup/migration authorization and ordering. Do not expose them just to reduce the AST count. If a cross-module contract is needed, expose a coordinator that enforces the lifecycle and approval flag.

### 2. Stateful writes, projections and trigger lifecycle — 16

| Caller | Private target | Owner |
|---|---|---|
| StockCore; ProductCatalog | `di3GetOrCreatePackVariant_` (2 calls) | PackVariants |
| SupplyDomain | `di3GetOrCreatePackVariants_` | PackVariants |
| ProductCatalogEntrypoints | `di3RefreshDependentCatalogViews_` (2 calls) | WarehouseViews |
| OrderWorkspace | `di3RefreshAllOrderFifoSnapshots_` | OrderWorkflow |
| WarehouseViews; FifoHistoryWorkspace | `di3InstallWarehouseViewsTrigger_` (2 calls) | TriggerLifecycle |
| WarehouseViews | `di3SetTargetGrossMargin_` | SettingsRepository |
| IncrementalFifo | `di3RunFifoReplayProjectionHooks_` (2 calls) | FifoReplayHooks |
| BackupRestore | `di3InstallWarehouseManagerTrigger_` | WarehouseManager |
| HistoricalSupply | `di3ReceiveSupply_` (2 calls) | SupplyReceiving |
| SupplyCorrectionOperation | `di3EnsureSupplyCorrectionCostHistory_` | SupplyCorrectionExecutionCore |
| SupplyCorrectionOperation | `di3ReconcileCurrentPackVariantsForProducts_` | SupplyCorrectionPackVariantProjection |

**Decision:** do not turn these into generic public helpers. Before any change, inspect the full caller lifecycle, existing outer lock, nested-lock behavior, idempotency key, partial-write recovery and whether the action is allowed during setup, restore, replay or a committed operation. Prefer higher-level command/coordinator APIs where the caller should not control individual writes.

### 3. UI, form and menu lifecycle — 7

| Caller | Private target | Owner |
|---|---|---|
| ProductCatalogEntrypoints | `di3SetProductFormStateBaseline_` | ProductCatalog |
| SupplyDomain | `di3BuildMenus_` | MenuAndFilterUtils |
| SupplyFormEvents | `di3RefreshSupplyFullEditFinancialPreview_` | SupplyFullEdit |
| SupplyFormLifecycle | `di3SetSupplySelectorValidation_` | SupplyDomain |
| SupplyFullEdit | `di3ApplySupplyStageInputState_` | SupplyDomain |
| SupplyFullEdit | `di3RenderSupplyFinancialPreview_` | SupplyDomain |
| SupplyFullEdit | `di3SetSupplySelectorValidation_` | SupplyDomain |

**Decision:** these are presentation/workspace contracts rather than domain APIs. Determine whether ownership should move to a dedicated form/presentation module. If retained, expose narrow operations with explicit sheet/range assumptions; do not make all form internals public.

### 4. Read-only diagnostics, planning and operation read models — 12

| Caller | Private target | Owner |
|---|---|---|
| OperationState | `di3ReadRowsByColumnValuesViaTextFinder_` | SchemaRegistry |
| SupplyCorrectionOperation | `di3AllocateLedgerSequenceBlock_` | IncrementalFifo |
| StockCore | `di3GetMovementFifoCostWithinOperation_` | OperationExecutor |
| StockCore | `di3GetMovementFinancialResultWithinOperation_` | OperationExecutor |
| ReleaseDiagnostics | `di3ValidateSettingsRepository_` | SettingsRepository |
| InstallationPreflight | `di3PreflightTimeZoneConfig_` | TimeZoneDiagnostics |
| InstallationPreflight | `di3PreflightSettingsRepository_` | SettingsRepository |
| SupplyCorrectionExecutionCore | `di3ValidateSupplyCorrectionRelationMetadata_` | SupplyCorrectionRelations |
| SupplyCorrectionOperation | `di3ReadFifoReplayArchiveSnapshots_` | IncrementalFifo |
| SupplyCorrectionOperation | `di3BuildSupplyCorrectionCandidateFifoReplayPlan_` | SupplyCorrectionFifoPreview |
| SupplyCorrectionOperation | `di3ReadSupplyCorrectionOperationRows_` | SupplyCorrectionFifoIntegration |
| SupplyCorrectionOperation | `di3BuildSupplyCorrectionRelationPlan_` | SupplyCorrectionExecutionCore |

**Decision:** this is the best pool for further bounded audits, not automatic API promotion. Distinguish pure calculations from Spreadsheet reads and operation-scoped snapshots. A read-only helper may still require a caller-owned lock or a fresh, internally consistent snapshot.



### Lock-bound sequence assignment clarification

The AST baseline includes one call from `di3BuildSupplyCorrectionOperationPayload_` to `di3AllocateLedgerSequenceBlock_`. Although the name says “allocate”, the inspected implementation is **read-only with respect to the workbook**: it verifies that the caller already owns `ScriptLock`, rejects pending FIFO runs, reads the current sequence index, and calculates the next contiguous values. It does not persist a cursor or write ledger rows.

An existing public facade already expresses the intended cross-module contract: `di3AssignLedgerSequencesToLines(lines)`. It calls the same lock-guarded allocator and assigns the resulting sequence values to the supplied in-memory line objects. The payload builder is called from the lock-wrapped Preview and execution entrypoints. This is therefore a good bounded migration candidate, provided the line array is newly constructed and the outer lock remains held through payload registration/execution.

## First implementation selected: Settings Repository preflight

`di3PreflightSettingsRepository_` was selected because its implementation:

- reads the Settings sheet and converts rows into an in-memory key map;
- validates duplicate keys, metadata, configured values and month-code shape;
- returns only `{ issues, warnings }`;
- does not write cells, create settings, mutate properties, install triggers or acquire a lock;
- treats missing Settings rows as defaults to be seeded later by the explicit setup path.

The public facade `di3PreflightSettingsRepository()` was added in SettingsRepository, and InstallationPreflight now calls that facade. The private implementation remains the behavior seam. A Core Foundation delegation test was added.

Commits:
- `553218d` — public facade;
- `76193f8` — caller uses public contract;
- `04d4aba` — delegation test.

**Verification status — PASS on source/test HEAD `04d4aba1a9ea0224f3ab7001d31430d0649c88a5`:**

- Fresh AST confirms **46** cross-module private-call edges, **37** targets, **20** caller files and **35** file pairs: exactly one edge fewer than the 47-edge baseline.
- Production modules: **67**; unique global names: **1,030**; function declarations: **927**; cross-file call edges: **1,935**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2102](https://github.com/brusvv/dots_inventory-/actions/runs/47655146077) — PASS; AST artifact [15990231758](https://github.com/brusvv/dots_inventory-/actions/runs/47655146077/artifacts/15990231758).
- [Package Build #2692](https://github.com/brusvv/dots_inventory-/actions/runs/47655146036) — PASS.
- [Release Pipeline #2746](https://github.com/brusvv/dots_inventory-/actions/runs/47655146076) — PASS.
- Candidate bundle: 67 modules, **1,448,257 bytes**; SHA-256 `11b13cce4aac5ddb0f7c550b02ed92f3123e45706ac7075fbed0fa0a3d2e022d`; artifact [15989539581](https://github.com/brusvv/dots_inventory-/actions/runs/47655146077/artifacts/15989539581).

The AST artifact and candidate package are both downloaded and inspected.

## Recommended next order

1. Confirm this Settings preflight facade with a fresh AST and all three CI workflows.
2. Audit `di3PreflightTimeZoneConfig_` and `di3ValidateSettingsRepository_` as read-only diagnostic contracts; check whether one higher-level Settings/Installation diagnostics API is preferable to multiple small facades.
3. Audit `di3ReadRowsByColumnValuesViaTextFinder_` against existing public SchemaRegistry read APIs and its performance contract.
4. Review the Supply Correction pure-planning/validation seam: relation metadata validation, relation planning and candidate FIFO replay planning.
5. Review operation-scoped cost read models separately; do not expose them without documenting their snapshot and lock assumptions.
6. Keep setup/migrations, sequence allocation, receipt execution, replay hooks, trigger installation, pack-variant creation and projection writes out of mechanical facade work.

## Safety boundary

No runtime Apps Script, Google Sheets, Drive, production workbook, migration, FIFO rebuild, restore, deployment, release publication, `dev` or `main` change was performed. N-02 fault injection remains deferred. This audit does not authorize runtime mutations or integration.


---

## S6ct — Settings and timezone diagnostic facades (2026-12-06)

**Source/test HEAD:** `fcb6003258f0b271ff60cfb3fd6dec60824994de`. All three CI workflow families PASS on this exact HEAD.

- Added `di3ValidateSettingsRepository()` as the public read-only validation report; `ReleaseDiagnostics` now calls the facade. The internal `di3EnsureSettingsRepository_` continues to use the private implementation within its owning module.
- Added `di3PreflightTimeZoneConfig()` as the public read-only timezone preflight; `InstallationPreflight` now calls the facade. The same-module `di3ShowTimeZoneConfiguration()` retains its private call.
- Added Core Foundation delegation tests for both complete report objects.
- Both implementations only read current settings/configuration and construct diagnostic reports. They do not seed settings, change time zones, write cells, mutate properties or install triggers. No lock is added; the original call-time behavior is preserved.
- Fresh AST confirms **44** cross-module private-call edges, **35** targets, **18** caller files and **33** file pairs: two fewer than S6cs.
- Production modules: **67**; unique global names: **1,032**; function declarations: **929**; cross-file call edges: **1,935**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2107](https://github.com/brusvv/dots_inventory-/actions/runs/47655555458) — PASS; AST artifact [15989879355](https://github.com/brusvv/dots_inventory-/actions/runs/47655555458/artifacts/15989879355).
- [Package Build #2703](https://github.com/brusvv/dots_inventory-/actions/runs/47655555516) — PASS.
- [Release Pipeline #2757](https://github.com/brusvv/dots_inventory-/actions/runs/47655555550) — PASS.
- Candidate bundle: 67 modules, **1,448,595 bytes**, SHA-256 `431ef382f7774ca4704f3a42de44427d87b6cd22af38b82a55a89e5abb293a27`; artifact [15990246892](https://github.com/brusvv/dots_inventory-/actions/runs/47655555458/artifacts/15990246892).

### Next bounded candidate: lock-bound ledger sequence assignment

The remaining `di3AllocateLedgerSequenceBlock_` call is not a persistent write. The helper requires an existing `ScriptLock`, rejects pending FIFO runs, reads the sequence index and calculates the next values in memory. An existing public facade, `di3AssignLedgerSequencesToLines(lines)`, expresses the intended cross-module contract and has delegation coverage.

The caller `di3BuildSupplyCorrectionOperationPayload_` is reached only from `di3PreviewSupplyCorrection()` and `di3CorrectReceivedSupply()`, both of which hold `ScriptLock` for the full call. The replacement-line array is newly constructed inside the payload builder. A bounded migration can therefore build those new line objects first and then call `di3AssignLedgerSequencesToLines(replacementLines)`, preserving sequence order and the caller-owned lock requirement.

Before changing it, verify that the exact replacement object shape and assignment order remain unchanged, and add a source-contract assertion that the payload builder uses the public facade rather than the private allocator.


---

## S6cu — Supply Correction lock-bound sequence assignment (2026-12-06)

**Source/test HEAD:** `881352632cbea1009bac0531cc236fd01a2fef8f`. All three CI workflow families PASS on this exact HEAD.

- Replaced the cross-module private call `di3AllocateLedgerSequenceBlock_` in `di3BuildSupplyCorrectionOperationPayload_` with the existing public `di3AssignLedgerSequencesToLines(replacementLines)` contract.
- The replacement-line objects are constructed first with `ledger_sequence: null`, then assigned in-place. This preserves the original property insertion order in the immutable payload (the sequence field remains before `effective_at` and `recorded_at`) and preserves line order.
- The public facade retains the underlying allocator's strict caller-owned ScriptLock check and pending-FIFO-run guard. Both call paths into the payload builder — `di3PreviewSupplyCorrection()` and `di3CorrectReceivedSupply()` — hold ScriptLock for the full operation.
- Added an SC-04 source-contract test proving assignment happens after replacement-line construction and before relation planning, the private allocator is no longer called from the payload builder, and both entrypoints retain the lock boundary.
- Fresh AST confirms **43** cross-module private-call edges, **34** targets, **18** caller files and **33** file pairs: one fewer than S6ct.
- Production modules: **67**; unique global names: **1,032**; function declarations: **929**; cross-file call edges: **1,935**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2109](https://github.com/brusvv/dots_inventory-/actions/runs/47655913769) — PASS; AST artifact [15989559783](https://github.com/brusvv/dots_inventory-/actions/runs/47655913769/artifacts/15989559783).
- [Package Build #2709](https://github.com/brusvv/dots_inventory-/actions/runs/47655913745) — PASS.
- [Release Pipeline #2763](https://github.com/brusvv/dots_inventory-/actions/runs/47655913746) — PASS.
- Candidate bundle: 67 modules, **1,448,500 bytes**, SHA-256 `75671ead581eaca17404e2747b779c3c983b278dc3d9193da94043d2d3d71aca`; artifact [15990183471](https://github.com/brusvv/dots_inventory-/actions/runs/47655913769/artifacts/15990183471).

No persistent ledger sequence cursor is written by the allocator; it reads the current index and computes values under the caller-owned lock. The public facade is therefore the correct boundary, not a new stateful API.

### Next audit focus

The remaining read-only/planning calls are not automatically safe to expose. The most promising next candidate is `di3BuildSupplyCorrectionCandidateFifoReplayPlan_`: it operates on caller-supplied snapshots and explicitly performs no Spreadsheet writes, but it is a correction-critical planner. Audit input immutability, deterministic fingerprints, relation/operation snapshot requirements and the existing integration-test coverage before deciding whether to expose it. Keep remaining archive readers and operation-scoped cost readers private until their snapshot contracts are explicit; the F-06 archive snapshot reader was later exposed in S6cx with an explicit ScriptLock contract.


---

## S6cv — Supply Correction candidate FIFO planner API (2026-12-06)

**Source/test HEAD:** `ada791f09f2aadffa6b55452ba0a0fd217611436`. All three CI workflow families PASS on this exact HEAD.

- Added public `di3BuildSupplyCorrectionCandidateFifoReplayPlan()` over the existing private implementation.
- Migrated the only production caller in `SupplyCorrectionOperation` to the public contract.
- The planner accepts caller-supplied ledger/detail/lot/relation/operation snapshots and options. It does not read or write Spreadsheet state. It constructs local indexes, derives effective relations, clones FIFO ordering aliases and uses pure replay/revaluation planners.
- Added tests for exact argument/result delegation and a source contract preventing direct workbook reads/writes from the planner. Existing candidate replay integration coverage also checks that original ledger and lot snapshots remain unchanged, including the two-pass ORDER_RETURN revaluation scenario.
- Fresh AST confirms **42** cross-module private-call edges, **33** targets, **18** caller files and **32** file pairs: one fewer than S6cu.
- Production modules: **67**; unique global names: **1,033**; function declarations: **930**; cross-file call edges: **1,935**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2112](https://github.com/brusvv/dots_inventory-/actions/runs/47656130399) — PASS; AST artifact [15990337464](https://github.com/brusvv/dots_inventory-/actions/runs/47656130399/artifacts/15990337464).
- [Package Build #2715](https://github.com/brusvv/dots_inventory-/actions/runs/47656130376) — PASS.
- [Release Pipeline #2769](https://github.com/brusvv/dots_inventory-/actions/runs/47656130365) — PASS.
- Candidate bundle: 67 modules, **1,448,885 bytes**, SHA-256 `52ee3a36be734eb34fee97d436d89e4594a57a7df41673ef69ec0af886994202`; artifact [15990900426](https://github.com/brusvv/dots_inventory-/actions/runs/47656130399/artifacts/15990900426).

The facade does not acquire a lock: it is a snapshot planner. The production caller remains inside the lock-wrapped correction payload builder, which receives a consistent snapshot. The caller-owned snapshot contract is part of the API and must be preserved.

### Next audit focus

The remaining `di3BuildSupplyCorrectionRelationPlan_` call is a candidate planning boundary with an injected deterministic ID factory. Audit whether it mutates input metadata, whether the ID factory is the only nondeterministic dependency, and whether relation metadata validation remains fail-closed. Do not expose it until its pure-plan and normalization contracts are explicit.


---

## S6cw — Supply Correction relation plan and metadata validation APIs (2026-12-06)

**Source/test HEAD:** `34bcad833aa5b6d7ad52bddb2c8e97115476a142`. All three CI workflow families PASS on this exact HEAD.

- Added `di3BuildSupplyCorrectionRelationPlan()` as the public relation-plan facade and migrated the SupplyCorrectionOperation caller.
- Added `di3ValidateSupplyCorrectionRelationMetadata()` as a public validator that returns a normalized **copy**. The private implementation normalizes `effective_at` in place, so the public facade uses a shallow copy to avoid mutating caller-owned metadata.
- SupplyCorrectionExecutionCore now pushes the normalized object returned by the public validator. Same-module validation in SupplyCorrectionRelations remains private.
- Added tests for exact relation-plan argument delegation, validator normalization without input mutation, and the planner's use of the public validator.
- Fresh AST confirms **40** cross-module private-call edges, **31** targets, **17** caller files and **31** file pairs: two fewer than S6cv.
- Production modules: **67**; unique global names: **1,035**; function declarations: **932**; cross-file call edges: **1,935**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2118](https://github.com/brusvv/dots_inventory-/actions/runs/47656442100) — PASS; AST artifact [15991160307](https://github.com/brusvv/dots_inventory-/actions/runs/47656442100/artifacts/15991160307).
- [Package Build #2724](https://github.com/brusvv/dots_inventory-/actions/runs/47656442065) — PASS.
- [Release Pipeline #2778](https://github.com/brusvv/dots_inventory-/actions/runs/47656442161) — PASS.
- Candidate bundle: 67 modules, **1,449,431 bytes**, SHA-256 `63bfc80a456870f36669096c8173f1db0229308b7af8c3c99c257c5fecd744ba`; artifact [15990387787](https://github.com/brusvv/dots_inventory-/actions/runs/47656442100/artifacts/15990387787).

The relation plan remains a pure calculation over supplied line snapshots and an injected ID factory. It does not write workbook state or mutate source/replacement lines. The public validator's copy contract makes metadata normalization explicit and safe for external callers.

### Next audit focus (superseded by S6cx)

The two operation-scoped readers named above were subsequently exposed in S6cx as narrow lock-bound facades. Their public contracts preserve the same snapshot inputs and archive integrity checks; they are not generic table readers.


---

## S6cx — lock-bound Supply Correction snapshot readers (2026-12-06)

**Source/test HEAD:** `8f651cda6cd8f4152949524b793ac787e86a8ceb`. All three CI workflow families PASS on this exact HEAD.

- Added `di3ReadSupplyCorrectionOperationRows(relationRows)` as a narrow read-only Operations snapshot facade. It requires caller-owned ScriptLock and returns only operation rows referenced by the supplied relation-event snapshot. The existing same-module private helper remains in use by the effective movement map.
- Added `di3ReadFifoReplayArchiveSnapshots(replayId)` as a narrow F-06 archive snapshot facade. It requires caller-owned ScriptLock and retains duplicate archive-row checks, deterministic sorting and the existing archive row projections. The FIFO engine continues to use its private helper internally.
- Migrated the two SupplyCorrectionOperation cross-module callers to the public facades.
- Added tests for lock rejection without ScriptLock, exact delegation and caller migration.
- An initial S6cx test run exposed that Core Foundation tests do not provide a `throws` helper. Replaced that assertion with the suite's existing try/catch + `truthy` contract. The final source/test HEAD below passes all suites.
- Fresh AST confirms **38** cross-module private-call edges, **29** targets, **17** caller files and **29** file pairs: two fewer than S6cw.
- Production modules: **67**; unique global names: **1,037**; function declarations: **934**; cross-file call edges: **1,935**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2124](https://github.com/brusvv/dots_inventory-/actions/runs/47656808126) — PASS; AST artifact [15990896912](https://github.com/brusvv/dots_inventory-/actions/runs/47656808126/artifacts/15990896912).
- [Package Build #2733](https://github.com/brusvv/dots_inventory-/actions/runs/47656808121) — PASS.
- [Release Pipeline #2787](https://github.com/brusvv/dots_inventory-/actions/runs/47656808113) — PASS.
- Candidate bundle: 67 modules, **1,450,202 bytes**, SHA-256 `53af207890beb33da167d226e921ed1490a6f2aaa96bc9f1cb9f10fdf48006c9`; artifact [15991185525](https://github.com/brusvv/dots_inventory-/actions/runs/47656808126/artifacts/15991185525).

Both public facades deliberately do not acquire a lock; they fail closed unless the current synchronous execution already owns ScriptLock. The lock must remain held while the caller reads the related operation/relation or F-06 archive snapshot.

### Next audit focus

The next operation-scoped candidates are `di3GetMovementFifoCostWithinOperation_` and `di3GetMovementFinancialResultWithinOperation_`. Audit their dependence on the executor's in-memory operation snapshot, lock scope, and return-value stability before exposing them. They must not be split into generic readers if their correctness depends on the active operation context.


---

## S6cy — move operation-scoped stock cost projections to StockCore (2026-12-06)

**Source/test HEAD:** `5cd8f1f9b0a86f69b69ead2f716bae39ad5e1824`. All three CI workflow families PASS on this exact HEAD.

- Moved `di3GetMovementFifoCostWithinOperation_` and `di3GetMovementFinancialResultWithinOperation_` unchanged from `27_DI3_OperationExecutor.gs` to `07_DI3_StockCore.gs`.
- Kept both functions private. They are StockCore business projections, called only by the manual stock movement executor. They are valid only after the operation's FIFO run is committed but before the enclosing Operations row is finally marked COMMITTED.
- The ordinary public FIFO cost readers intentionally reject pending operations. Exposing these special intermediate-state readers as general public APIs would weaken that safety boundary. Moving them to their owning domain module is the correct fix.
- Their implementation continues to use public SchemaRegistry and MoneyCore read/calculation helpers; no OperationExecutor-private helper is needed.
- Fresh AST confirms **36** cross-module private-call edges, **27** targets, **17** caller files and **28** file pairs: two fewer than S6cx. Cross-file call edges also decreased from 1,935 to **1,933**.
- Production modules: **67**; unique global names: **1,037**; function declarations: **934**.
- Parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, top-level initializer cycles and production SCCs: **0**.
- [Apps Script Quality Gates #2126](https://github.com/brusvv/dots_inventory-/actions/runs/47657056521) — PASS; AST artifact [15990707200](https://github.com/brusvv/dots_inventory-/actions/runs/47657056521/artifacts/15990707200).
- [Package Build #2738](https://github.com/brusvv/dots_inventory-/actions/runs/47657056529) — PASS.
- [Release Pipeline #2792](https://github.com/brusvv/dots_inventory-/actions/runs/47657056523) — PASS.
- Candidate bundle: 67 modules, **1,450,202 bytes**, SHA-256 `02c60da2c369f775cc05c741ce72d164c0045392aaab013d891942d1bc91737c`; artifact [15991181331](https://github.com/brusvv/dots_inventory-/actions/runs/47657056521/artifacts/15991181331).

No behavior or return shape changed; the functions were relocated unchanged. The two helpers remain private because their correctness depends on the executor's intermediate commit window.

### Next audit focus

The remaining `di3ReadRowsByColumnValuesViaTextFinder_` edge is a read-only, performance-sensitive SchemaRegistry query used by OperationState. Audit its exact matching, fallback behavior, physical row-number contract and existing C-08/TextFinder coverage before deciding whether it merits a public specialized query facade.


---

## S6cz — exact-key SchemaRegistry query and fresh 77-module AST (2026-12-06)

**Source/test HEAD:** `8b7f7936e2f493b30bd71a4fc22b97a861118821`. This is also the exact current HEAD of `feature/apps-script-modular-architecture`.

The exact-key TextFinder review is complete:

- `OperationState` calls the public `di3ReadRowsByColumnValuesExact()` facade.
- `di3ReadRowsByColumnValuesViaTextFinder_` is an implementation helper called from that facade inside SchemaRegistry; it is not a cross-module API.
- No new facade or production-code change was needed.
- Three Core Foundation behavioral tests were added for escaped small-key regex searches, the >25-key literal-search path, and fallback when TextFinder is unavailable. The tests also assert sorted/deduplicated physical row numbers, contiguous block reads and raw-cell revalidation.
- The tests-only commit is [`8b7f793`](https://github.com/brusvv/dots_inventory-/commit/8b7f7936e2f493b30bd71a4fc22b97a861118821).

### Fresh AST evidence on exact HEAD

The Quality Gates AST artifact `16001579438` reports:

| Metric | Result |
|---|---:|
| Production modules | 77 |
| Top-level symbols / unique global names | 1,063 |
| Function declarations | 960 |
| Function call edges | 3,207 |
| Cross-file call edges | 1,952 |
| Cross-module private-call edges | 35 |
| Private targets / caller files / file pairs | 26 / 16 / 27 |
| Production file-dependency edges | 377 |
| Dynamic dispatch sites / global-object member-call sites | 32 / 79 |
| Mutable global bindings / actual global-binding writes | 103 / 4 |
| Global-object member mutations | 2 |
| Spreadsheet schema tables | 28 |
| Schema-table helper calls | 469 |
| Sheet lookups / getRange calls | 121 / 1,016 |
| Sheet read/write/format method calls | 1,496 |
| Apps Script service calls | 226 |

Zero findings: parse errors, duplicate globals, unresolved callbacks (90 references inspected), unresolved operation handlers (7), unresolved HtmlService RPCs (2), top-level initializer cycles and production dependency SCCs. The analyzer found 103 mutable global bindings; this is a declaration inventory, not 103 observed writes. It separately reports four global-binding writes and two global-object member mutations.

### Current classification of the 35 remaining private cross-module calls

Manual classification of the exact artifact gives:

| Risk class | Edges | Default disposition |
|---|---:|---|
| Setup, schema and migration lifecycle | 10 | Keep private; preserve explicit setup/migration sequencing |
| Stateful writes, projections, triggers and operation lifecycle | 16 | Keep private until lock, idempotency, retry and recovery contracts are audited |
| UI, form and workspace lifecycle | 9 | Prefer ownership transfer or narrow presentation contracts; do not expose form internals wholesale |
| **Total** | **35** | |

The previous 12-edge read-only/planning bucket is no longer present in this current call graph. Its candidates were handled by the intervening bounded work, including public diagnostic/snapshot facades and the operation-scoped projection move. In particular, the TextFinder implementation is no longer a cross-module edge.

### CI evidence

All three workflow families completed successfully on this exact source/test HEAD:

- [Apps Script Quality Gates #2249](https://github.com/brusvv/dots_inventory-/actions/runs/47685107567) — PASS. All 26 job steps completed, including AST build, package candidate build and all regression suites.
- [Package Build #2945](https://github.com/brusvv/dots_inventory-/actions/runs/47685107667) — PASS; installation artifact [`16002790834`](https://github.com/brusvv/dots_inventory-/actions/runs/47685107667/artifacts/16002790834), 5,114,381 bytes.
- [Release Pipeline #2956](https://github.com/brusvv/dots_inventory-/actions/runs/47685107594) — PASS.
- AST artifact: [`16001579438`](https://github.com/brusvv/dots_inventory-/actions/runs/47685107567/artifacts/16001579438).

This is source/AST/CI evidence only. It does not establish Apps Script runtime behavior, Google Sheets rendering, Drive behavior, LockService concurrency or production acceptance.

### Next decision

Do not create another generic read-only facade merely to reduce the private-call count: the remaining 35 edges are setup/migration, stateful lifecycle/projection or UI/workspace calls. Continue M3 with a rename-only move of a demonstrably pure module, preserving manifest order and every explicit runner path; for mixed modules, require a separate responsibility split and call-site audit first.


---

## M3 follow-up — OrderWorkspaceHooks folder move verified (2026-12-06)

**Exact source/test HEAD:** `edbe8a7c8d38a41240fb03ea39a798fac67f1f14`.

- Moved `15_DI3_OrderWorkspaceHooks.gs` to `application/orders/projections/DI3_OrderWorkspaceHooks.gs` as a rename-only change.
- Preserved source bytes, public `di3RefreshOrderWorkspaceProjections(context)`, private implementation, callback registry, sorted dispatch and manifest load position before OrderWorkflow.
- Updated the source manifest, three explicit runners and folder/module indexes. GitHub compare recognizes the source as a pure rename (0 source additions/deletions).
- Fresh AST after the move is unchanged: 77 modules; 1,063 unique global names; 960 functions; 3,207 call edges; 1,952 cross-file edges; 35 cross-module private edges; 377 production file-dependency edges; zero parse/duplicate/callback/handler/RPC/initializer-cycle/production-SCC findings.
- [Quality Gates #2258](https://github.com/brusvv/dots_inventory-/actions/runs/47686019796), [Package Build #2958](https://github.com/brusvv/dots_inventory-/actions/runs/47686019756) and [Release Pipeline #2966](https://github.com/brusvv/dots_inventory-/actions/runs/47686019778) all PASS on this exact HEAD. AST artifact: [`16002564546`](https://github.com/brusvv/dots_inventory-/actions/runs/47686019796/artifacts/16002564546).
- Production module count remains 77; source-root count is now 45. No business behavior, data, runtime or deployment was changed.

This move completes one bounded M3 folder slice. Next move should be selected from the current module inventory and reviewed for initializer/load-order and explicit-runner impact before any further relocation.


---

## M3 follow-up — FIFO projection hooks folder move awaiting CI (2026-12-06)

**Source/test HEAD:** `49cf3a993c21094cb4eadd7e6d763ecefc380572`.

- Moved `06_DI3_FifoReplayHooks.gs` to `application/fifo/projections/DI3_FifoReplayHooks.gs` as a rename-only change.
- Preserved source implementation, registry, sorted dispatch, result shape and manifest position before IncrementalFifo.
- Updated source manifest and four explicit runners: FIFO replay, order domain, supply workspace UX and system safety UX.
- Production count remains 77; source-root count is 44.
- GitHub compare recognizes the source as a pure rename (zero source additions/deletions).
- Quality Gates #2269, Package Build #2974 and Release Pipeline #2978 were queued for this exact HEAD at the time of this note. Verification remains **awaiting CI**; do not treat the move as accepted until all three complete successfully.


---

## M3 follow-up — FIFO projection hooks move verified (2026-12-06)

**Exact source/test HEAD:** `49cf3a993c21094cb4eadd7e6d763ecefc380572`.

- GitHub compare recognizes `06_DI3_FifoReplayHooks.gs` → `application/fifo/projections/DI3_FifoReplayHooks.gs` as a pure rename (zero source additions/deletions).
- Manifest position remains before IncrementalFifo; the four explicit runners and application indexes were updated.
- Fresh AST after move: 77 modules; 1,063 global symbols; 960 functions; 3,207 call edges; 1,952 cross-file edges; 35 private cross-module edges; 377 production dependency edges. Zero parse errors, duplicate globals, unresolved callbacks/operation handlers/HtmlService RPCs, initializer cycles and production SCCs.
- [Quality Gates #2269](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445), [Package Build #2974](https://github.com/brusvv/dots_inventory-/actions/runs/47686231334), [Release Pipeline #2978](https://github.com/brusvv/dots_inventory-/actions/runs/47686231336) all PASS on exact HEAD.
- AST artifact [16003136332](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445/artifacts/16003136332); candidate bundle [16001939858](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445/artifacts/16001939858); installation ZIP [16003191537](https://github.com/brusvv/dots_inventory-/actions/runs/47686231334/artifacts/16003191537), 5,115,032 bytes.

This is source/AST/CI evidence, not Apps Script runtime acceptance.


---

## M3 follow-up — SHA-256 Utilities adapter move verified (2026-12-06)

**Exact source/test HEAD:** `691f42493cc35b9a834b5e80994430a715c72cd7`.

- GitHub compare recognizes `00_DI3_CryptoServices.gs` → `infrastructure/crypto/DI3_Sha256Service.gs` as a pure rename (zero source additions/deletions).
- Preserved public `di3Sha256JsonHex(value)`, deprecated compatibility alias `di3SupplyFullEditHash_(value)`, JSON.stringify serialization, SHA-256, UTF-8 and lowercase hexadecimal output.
- AST confirms 77 modules; 1,063 global symbols; 960 functions; 3,207 call edges; 1,952 cross-file edges; 35 private cross-module edges; 377 production dependency edges. Zero parse errors, duplicate globals, unresolved callbacks/operation handlers/HtmlService RPCs, initializer cycles and production SCCs.
- [Quality Gates #2277](https://github.com/brusvv/dots_inventory-/actions/runs/47688408836), [Package Build #2988](https://github.com/brusvv/dots_inventory-/actions/runs/47688408754), [Release Pipeline #2990](https://github.com/brusvv/dots_inventory-/actions/runs/47688408803) all PASS on exact HEAD.
- AST artifact [16004062669](https://github.com/brusvv/dots_inventory-/actions/runs/47688408836/artifacts/16004062669); candidate bundle [16003329395](https://github.com/brusvv/dots_inventory-/actions/runs/47688408836/artifacts/16003329395); installation ZIP [16003928292](https://github.com/brusvv/dots_inventory-/actions/runs/47688408754/artifacts/16003928292), 5,115,249 bytes.

This is source/AST/CI evidence, not Apps Script runtime acceptance.


---

## M3 follow-up — static schema definitions move verified (2026-12-06)

**Exact source/test HEAD:** `5ad0c2d0f64706c3f63c48baf6214eee11445834`.

- GitHub compare recognizes `00_DI3_SchemaDefinitions.gs` → `infrastructure/schema/DI3_TableSchemaDefinitions.gs` as a pure rename (zero source additions/deletions).
- Preserved all 28 frozen schema tables, every column name/order, `DI3_CORE_TABLE_NAMES`, `DI3_TABLE_MIN_ROWS` and manifest position immediately before SchemaRegistry.
- Updated four explicit runners: FIFO replay, finance schema, order domain and system safety.
- Fresh AST remains: 77 modules; 1,063 global symbols; 960 functions; 3,207 call edges; 1,952 cross-file edges; 35 private cross-module edges; 377 production dependency edges. Zero parse errors, duplicate globals, unresolved callbacks/operation handlers/HtmlService RPCs, initializer cycles and production SCCs.
- [Quality Gates #2287](https://github.com/brusvv/dots_inventory-/actions/runs/47688676679), [Package Build #3004](https://github.com/brusvv/dots_inventory-/actions/runs/47688676790), [Release Pipeline #3002](https://github.com/brusvv/dots_inventory-/actions/runs/47688676647) all PASS on exact HEAD.
- AST artifact [16004540088](https://github.com/brusvv/dots_inventory-/actions/runs/47688676679/artifacts/16004540088); candidate bundle [16004282118](https://github.com/brusvv/dots_inventory-/actions/runs/47688676679/artifacts/16004282118); installation ZIP [16004112222](https://github.com/brusvv/dots_inventory-/actions/runs/47688676790/artifacts/16004112222), 5,115,682 bytes.

This is source/AST/CI evidence, not Apps Script runtime acceptance.


---

## M3 follow-up — managed trigger lifecycle moved and private callers corrected (2026-12-06)

**Exact source/test HEAD:** `b754104a497f9272d3bcda14f0a19dc73fead858`.

- `25_DI3_TriggerLifecycle.gs` moved to `infrastructure/triggers/DI3_TriggerLifecycle.gs`; GitHub compare recognizes the source as a pure rename (zero source additions/deletions).
- Preserved managed handler allowlist, idempotent installer, public `di3InstallUnifiedEditTrigger()` facade and deprecated private compatibility alias.
- `WarehouseViews` and `FifoHistoryWorkspace` now call the existing public facade rather than `di3InstallWarehouseViewsTrigger_()`. No new facade was introduced; two cross-module private call edges were removed.
- Updated five explicit runners, source manifest and Infrastructure indexes.
- Fresh AST: 77 modules; 1,063 global symbols; 960 functions; 3,207 call edges; 1,952 cross-file edges; **33** private cross-module edges (25 targets, 15 caller files, 25 file pairs); 377 production dependency edges. Zero parse errors, duplicate globals, unresolved callbacks/operation handlers/HtmlService RPCs, initializer cycles and production SCCs.
- [Quality Gates #2300](https://github.com/brusvv/dots_inventory-/actions/runs/47688976456), [Package Build #3022](https://github.com/brusvv/dots_inventory-/actions/runs/47688976439), [Release Pipeline #3015](https://github.com/brusvv/dots_inventory-/actions/runs/47688976465) all PASS on exact HEAD.
- AST artifact [16003693881](https://github.com/brusvv/dots_inventory-/actions/runs/47688976456/artifacts/16003693881); candidate bundle [16004043666](https://github.com/brusvv/dots_inventory-/actions/runs/47688976456/artifacts/16004043666); installation ZIP [16004476532](https://github.com/brusvv/dots_inventory-/actions/runs/47688976439/artifacts/16004476532), 5,116,003 bytes.

This is source/AST/CI evidence, not Apps Script runtime acceptance.


## M3 — supply preview boundary cleanup (2026-12-06)

**Exact source/test HEAD:** `abfe3a2dce06a19f0e53784ce66871f253e125db` — Quality Gates #2310, Package Build #3042 and Release Pipeline #3035 all PASS.

- Removed the Presentation caller's dependency on private `di3RefreshSupplyFullEditFinancialPreview_()` by adding public `di3RefreshSupplyFullEditFinancialPreview(sheet)` as a delegating facade in SupplyFullEdit and migrating `di3SupplyFormOnEdit(e)` to it.
- The facade owns no new logic, lock, persistence or sheet writes; the existing private preview implementation remains unchanged. The caller still supplies the active form sheet.
- Added a delegation regression test (same sheet object, unchanged result) and updated the Supply Full Edit source-contract assertion to require the public facade.
- AST private cross-module call count decreased from 33 to 32; unique private targets 25 → 24, caller files 15 → 14, file pairs 25 → 24. No unresolved callbacks, operation handlers, HtmlService RPCs, parse errors, duplicate globals, initializer cycles or production SCCs.
- This is source/AST/CI evidence, not Apps Script runtime acceptance. No live workbook, lock, Drive backup, deployment or FIFO operation was exercised.


## M3 — supply presentation and selector facade cleanup (2026-12-06)

**Exact source/test HEAD:** `1589d7cbf71e6e4398e1cd3a6f16efd7ea638f72` — Quality Gates #2313, Package Build #3046 and Release Pipeline #3039 all PASS.

- `di3RefreshSupplyFullEditFinancialPreview_()`: Presentation caller migrated to public `di3RefreshSupplyFullEditFinancialPreview(sheet)`; the existing implementation remains private and unchanged.
- `di3SetSupplySelectorValidation_()`: added public `di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary)`; cross-module callers in SupplyFormLifecycle and SupplyFullEdit now use it. Same-module SupplyDomain calls remain private.
- Added delegation regression tests for exact sheet/argument forwarding and unchanged return values. Updated the Supply Full Edit source-contract test to require public APIs.
- AST private cross-module calls decreased 32 → 30; unique private targets 24 → 23, caller files 14 → 13, file pairs 24 → 23. No unresolved callbacks, operation handlers, HtmlService RPCs, parse errors, duplicate globals, initializer cycles or production SCCs.
- This is source/AST/CI evidence, not Apps Script runtime acceptance. No live workbook, lock, Drive backup, deployment or FIFO operation was exercised.


## M3 — public menu-builder facade (2026-12-06)

**Exact source/test HEAD:** `0b4c4bfe628d44d029416b8d7ffc6b3ffd35cc10` — Quality Gates #2316, Package Build #3050 and Release Pipeline #3043 all PASS.

- Removed the cross-module private call from `di3SupplyOnOpen()` to `di3BuildMenus_()` by adding public `di3BuildMenus()` and migrating the onOpen caller.
- The facade delegates to the unchanged menu builder; no menu items, ordering, labels, callback strings or UI behavior were changed. It acquires no lock and performs no persistence/FIFO work.
- Added a focused delegation regression test.
- AST private cross-module calls decreased 30 → 29; unique private targets 23 → 22; caller files remain 13; file pairs 23 → 22. No unresolved callbacks, operation handlers, HtmlService RPCs, parse errors, duplicate globals, initializer cycles or production SCCs.
- This is source/AST/CI evidence, not Apps Script runtime acceptance.


## M3 — product form baseline facade (2026-12-06)

**Exact source/test HEAD:** `e185df31c0c27545df00945e10d4eef73ae1d0b6` — Quality Gates #2318, Package Build #3054 and Release Pipeline #3047 all PASS.

- Removed the cross-module private call from ProductCatalogEntrypoints to `di3SetProductFormStateBaseline_()` by adding public `di3SetProductFormStateBaseline(sheet, productId)` in ProductCatalog and migrating the save entrypoint.
- The facade delegates to the unchanged helper. It preserves the same document-property baseline, selected option, selected product ID, pending/previous selector cleanup and result shape; no new lock or persistence boundary was introduced.
- Added a focused delegation regression test.
- AST private cross-module calls decreased 29 → 28; unique private targets 22 → 21; caller files remain 13; file pairs 22 → 21. No unresolved callbacks, operation handlers, HtmlService RPCs, parse errors, duplicate globals, initializer cycles or production SCCs.
- This is source/AST/CI evidence, not Apps Script runtime acceptance.


## M3 current call-graph checkpoint — 2026-12-06

**Exact source/test HEAD:** `13b55307bc041f6036b41197f304c87c9ff5a457` — Quality Gates #2319, Package Build #3057 and Release Pipeline #3050 all PASS.

- Fresh AST: 77 production modules, 1,068 unique global names, 965 function declarations, 3,212 call edges, 1,952 cross-file call edges, **26** cross-module private-call edges, 20 distinct private targets, 12 caller files and 20 file pairs. Zero parse errors, duplicate globals, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs; 33 side-effectful top-level initializer records remain a load-order review concern.
- Removed two cross-module private edges to `di3RefreshDependentCatalogViews_()` by adding public `di3RefreshDependentCatalogViews()` and migrating the two successful-save call sites. The facade delegates to the unchanged WarehouseViews implementation; it refreshes existing dashboard/journal/FIFO/product-form views and preserves the result object. Regression tests cover facade delegation and create/update orchestration.
- `di3GetOrCreatePackVariant_()` remains private intentionally. Both cross-module callers (`di3CreateProduct()` and `di3SaveProductForm()`) already execute under `di3WithLock()`; the public `di3GetOrCreatePackVariant()` wrapper acquires its own lock. Switching those callers to the public wrapper risks nested locking and changes lock ownership.
- `di3ReceiveSupply_()` remains private intentionally. The public status transition path owns `di3WithLock()`, and historical receipt execution calls the internal helper from `di3CommitHistoricalSupplyEntryLocked_()`, itself invoked under the mutation lock. Receipt execution also coordinates immutable operation payloads, idempotency, ledger/lot writes, FIFO rebuild and recovery. Do not expose it as a generic public method.
- This classification is based on the exact source call sites and lock wrappers; it does not assert live Apps Script lock behavior. No runtime, spreadsheet or receipt operation was executed.


## M3 current call-graph checkpoint — target margin setting boundary (2026-12-06)

**Exact source/test HEAD:** `e2eb14f8d6e82f55b88b411f7a6f621dc6f958b3` — Quality Gates #2320, Package Build #3059 and Release Pipeline #3052 all PASS.

- Fresh AST: 77 production modules, 1,069 unique global names, 966 function declarations, 3,213 call edges, 1,952 cross-file call edges, **25** cross-module private-call edges, 19 distinct private targets, 11 caller files and 19 file pairs. Zero parse errors, duplicate globals, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs; 33 side-effectful top-level initializer records remain a load-order review concern.
- Added public `di3SetTargetGrossMargin(value)` as a delegating facade over `di3SetTargetGrossMargin_()`; `di3WarehouseViewsOnEdit(e)` now uses the public contract. The original implementation retains range validation, Settings write, workspace/dashboard synchronization and lock behavior. A regression test verifies exact value forwarding and unchanged result.
- The facade itself acquires no lock. Existing `di3SetTargetGrossMargin_()` continues to use `di3WithLock()`; its nested `di3SetSettingValue_()` call is supported by RuntimeServices' `DI3_SCRIPT_LOCK_DEPTH_` re-entrant synchronous lock wrapper. No lock semantics were changed.
- Earlier UI refresh boundary `di3RefreshDependentCatalogViews()` is also verified on the previous source/test HEAD; both successful product-save branches use it, and its result/refresh sequence are unchanged.
- Keep `di3GetOrCreatePackVariant_()` private: both cross-module callers (`di3CreateProduct()`, `di3SaveProductForm()`) already own the ScriptLock; public `di3GetOrCreatePackVariant()` acquires it. Internal helper comment explicitly specifies callers that already own the lock.
- Keep `di3ReceiveSupply_()` private: standard transition and historical receipt paths call it from lock-owning workflows; it participates in immutable operation payloads, idempotency, ledger/lot writes, FIFO rebuild and recovery. Do not expose it as a generic facade.
- This is source/AST/CI evidence only; no live margin edit, lock contention, supply receipt or FIFO operation was exercised.


## M3 current call-graph checkpoint — supply financial preview renderer (2026-12-06)

**Exact source/test HEAD:** `dc741720bd3d267449e0b6fcef0545775be579fe` — Quality Gates #2321, Package Build #3061 and Release Pipeline #3054 all PASS.

- Fresh AST: 77 production modules, 1,070 unique global names, 967 function declarations, 3,214 call edges, 1,952 cross-file call edges, **24** cross-module private-call edges, 18 distinct private targets, 11 caller files and 19 file pairs. Zero parse errors, duplicate globals, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs; 33 side-effectful top-level initializer records remain a load-order review concern.
- Added public `di3RenderSupplyFinancialPreview(plan)` as a delegating facade over `di3RenderSupplyFinancialPreview_()`; SupplyFullEdit now calls the public contract. The implementation remains in SupplyDomain and writes only the derived preview cells in the supply form. It does not write business tables or operation state, and the facade does not acquire a lock.
- Added a focused Supply Full Edit UX test for plan identity and unchanged result delegation. All three CI workflow families pass on the exact source/test HEAD.
- Keep the receipt and pack-variant helpers private for their previously documented lock/operation ownership reasons.
- This is source/AST/CI evidence only; no live form render or Apps Script runtime operation was exercised.


## M3 current call-graph checkpoint — supply-stage input-state contract (2026-12-06)

**Exact source/test HEAD:** `7445ec51a2d075897f5e935543c4c615d0c40af1` — Quality Gates #2322, Package Build #3063 and Release Pipeline #3056 all PASS.

- Fresh AST: 77 production modules, 1,071 unique global names, 968 function declarations, 3,215 call edges, 1,952 cross-file call edges, **23** cross-module private-call edges, 17 distinct private targets, 10 caller files and 18 file pairs. Zero parse errors, duplicate globals, unresolved callbacks/handlers/RPCs, initializer cycles or production SCCs; 33 side-effectful top-level initializer records remain a load-order review concern.
- Added public `di3ApplySupplyStageInputState(sheet, supply, nextStage)` as a delegating facade over `di3ApplySupplyStageInputState_()`; SupplyFullEdit now calls the public contract. It controls only G5:G7/H5:H7 validations, notes and styling. The full-edit caller retains its existing outer ScriptLock; facade adds no lock.
- Added a focused Supply Full Edit regression test for exact argument identity and unchanged result.
- The remaining private edges are predominantly setup/migration lifecycle, lock-owning write/recovery, FIFO replay dispatch and operation-specific supply/order workflows. Keep `di3GetOrCreatePackVariant_()` and `di3ReceiveSupply_()` private for their previously documented lock/operation ownership contracts.
- This is source/AST/CI evidence only; no live form state or Apps Script lock was exercised.


## M3 — intentional FIFO bootstrap and replay-hook boundaries (2026-12-06)

**Source/test HEAD reviewed:** `7445ec51a2d075897f5e935543c4c615d0c40af1`.

- `di3EnsureIncrementalFifoReady_()` remains private. It is not a read-only readiness probe: when the FIFO state version/cursor is absent or inconsistent, it checks pending stock operations, may run `di3RebuildFifoAllocations_("FIFO_INCREMENTAL_BOOTSTRAP", null)`, and writes `fifo_state_version`, the ledger-sequence cursor and product-state projections. It is called from the explicit setup path and StockCore schema/bootstrap path. Exposing it as a generic API would obscure the authorization and sequencing requirements for a mutating FIFO bootstrap.
- `di3RunFifoReplayProjectionHooks_()` remains private. The FIFO engine invokes it only after allocation/lot/product-state projections have been written and before the replay run is marked COMMITTED. It dispatches registered hooks in sorted-key order. Calling it outside this replay commit window could publish derived views for an incomplete or uncommitted replay.
- These are intentional lifecycle boundaries, not candidates for cosmetic public facades. If they ever need to be invoked elsewhere, introduce an explicit setup/replay coordinator that owns the state checks and commit ordering.
- No FIFO bootstrap, rebuild, replay or projection hook was executed during this audit.


---

## M1 — exact disposition of the 23 remaining private cross-module calls (2026-12-07)

**Source/test HEAD reviewed:** `7445ec51a2d075897f5e935543c4c615d0c40af1`  
**AST evidence:** Quality Gates #2322, artifact [16007376149](https://github.com/brusvv/dots_inventory-/actions/runs/47695547839/artifacts/16007376149)  
**Working branch:** `feature/apps-script-modular-architecture`

The exact AST contains **23 cross-module private-call edges**: 12 setup/schema/migration lifecycle edges and 11 stateful write/projection/trigger/operation lifecycle edges. There are 17 distinct private targets, 10 caller files and 18 caller/owner file pairs.

| Risk class | Edges | Decision |
|---|---:|---|
| Setup, schema and migration lifecycle | 12 | Keep private; call only from explicit setup/migration or stock-bootstrap coordinators |
| Stateful writes, projections, triggers and operation lifecycle | 11 | Keep private unless ownership is moved to the correct lifecycle module or a higher-level coordinator is designed |
| **Total** | **23** | No blanket facade conversion |

### 1. Setup, schema and migration lifecycle — 12 edges

The 12 edges are:

- `Setup → OrderDomain`: `di3UpgradeOrderSettlementSchema_`.
- `Setup → SchemaRegistry`: `di3UpgradeStockLotsSchema_`, `di3UpgradeSupplyPlanningDatesSchema_`.
- `Setup → MoneyCore`: `di3UpgradeStockLotsMoneySchema_`, `di3UpgradeStockAllocationsMoneySchema_`, `di3EnsureMoneyMinorUnitsState_`.
- `Setup → SettingsRepository`: `di3EnsureSettingsRepository_`.
- `Setup → SchemaVersioning`: `di3EnsureSchemaVersioning_`.
- `Setup → IncrementalFifo`: `di3EnsureIncrementalFifoReady_`.
- `StockCore → MoneyCore`: `di3EnsureMoneyMinorUnitsState_`.
- `StockCore → IncrementalFifo`: `di3EnsureIncrementalFifoReady_`.
- `MoneyMigration → MoneyCore`: `di3UpgradeStockLotsMoneySchema_` with forced backfill.

**Disposition: keep all of these private.**

The explicit setup path acquires `ScriptLock`, runs `di3DryRunInstallation()` before workbook mutations, creates a backup before planned changes to a non-empty workbook, then applies timezone/schema/workspace changes and performs the FIFO readiness/bootstrap step. `di3RunCoreSchemaMigrations_(true)` is an explicit, ordered coordinator; its migration helpers are not general-purpose domain APIs.

The money migration is a separate user-confirmed workflow. It runs its preflight under lock, verifies there are no pending stock operations, creates a backup, marks the migration PREPARED, validates minor-unit values and performs the required full FIFO rebuild. The forced `di3UpgradeStockLotsMoneySchema_(true)` call belongs to this workflow and must not be exposed as an ordinary helper.

Two similarly named helpers have materially different effects:

- `di3EnsureMoneyMinorUnitsState_()` is a readiness-marker operation, not the full money migration. It reads ledger/lot/allocation state and may write `money_fifo_schema_version` or `money_fifo_migration_status` in `_AppMeta`.
- `di3EnsureIncrementalFifoReady_()` is not a read-only readiness probe. If the FIFO version/cursor is absent or inconsistent, it can run `di3RebuildFifoAllocations_("FIFO_INCREMENTAL_BOOTSTRAP", null)`, then write the FIFO state version, ledger-sequence cursor and product-state projections.

Neither helper should receive a generic public facade. If another caller needs readiness information, introduce a read-only assertion separately from an explicitly authorized bootstrap coordinator.

**Additional lifecycle concern found during caller review:** `di3EnsureStockCoreSchemas_()` calls both helpers and is itself reached from ordinary product, stock and supply workflows. In particular, `di3BuildHistoricalSupplyCommitPreflight_()` currently calls public `di3EnsureStockCoreSchemas()` before it checks the historical-mode flag and before the user sees the confirmation dialog. That path can create missing core sheets, write money/FIFO readiness markers and potentially trigger a full FIFO bootstrap before confirmation. The locked commit worker calls `di3EnsureStockCoreSchemas()` again after confirmation, so the preflight call is redundant from the observed call sequence.

This is not one of the 23 AST private-call edges, but it is a real lifecycle boundary that needs a separate fix: use a read-only readiness check during preflight and keep mutating schema/FIFO ensure work in the post-confirmation locked worker. Add a regression test proving that a cancelled or invalid historical-supply command cannot trigger schema creation or FIFO bootstrap. **No code was changed as part of this audit.**

### 2. Stateful writes, projections, triggers and operation lifecycle — 11 edges

| Caller → owner | Private target | Calls | Disposition |
|---|---|---:|---|
| StockCore → PackVariants | `di3GetOrCreatePackVariant_` | 1 | Keep private; caller already owns the outer lock |
| ProductCatalog → PackVariants | `di3GetOrCreatePackVariant_` | 1 | Keep private; caller already owns the outer lock |
| SupplyDomain → PackVariants | `di3GetOrCreatePackVariants_` | 1 | Keep private; materialization occurs inside locked draft save |
| OrderWorkspace → OrderWorkflow | `di3RefreshAllOrderFifoSnapshots_` | 1 | Keep private; writes immutable cost snapshots and mutable order projections |
| IncrementalFifo → FifoReplayHooks | `di3RunFifoReplayProjectionHooks_` | 2 | Keep private; dispatch is inside the FIFO replay commit window |
| BackupRestore → WarehouseManager | `di3InstallWarehouseManagerTrigger_` | 1 | Move ownership to Infrastructure/TriggerLifecycle |
| HistoricalSupply → SupplyReceiving | `di3ReceiveSupply_` | 2 | Keep private; receipt execution is lock- and operation-bound |
| SupplyCorrectionOperation → SupplyCorrectionExecutionCore | `di3EnsureSupplyCorrectionCostHistory_` | 1 | Keep private; idempotent post-replay write/read-back |
| SupplyCorrectionOperation → SupplyCorrectionPackVariantProjection | `di3ReconcileCurrentPackVariantsForProducts_` | 1 | Keep private; post-replay projection write/read-back |

Caller and lifecycle checks:

- The single-pack helper writes `PackVariants`. Its cross-module product-create and product-edit callers already own `di3WithLock()`; the public `di3GetOrCreatePackVariant()` wrapper acquires its own lock, so replacing the private call with that wrapper would change lock ownership and risk nested locking.
- The batch helper is reached from `di3SaveSupplyDraft()`, which owns the lock. The preview path calls the resolver with `createVariants=false`, so preview does not materialize pack variants.
- `di3RefreshAllOrderFifoSnapshots_()` writes immutable `OrderCostSnapshots` and mutable `V3_OrderItems`/`V3_Orders` projections. The audited refresh paths run under setup/recovery/order-workflow locks; `di3SaveOrderForm()` explicitly disables the FIFO snapshot refresh on its post-create UI refresh.
- FIFO replay hooks execute after allocation/lot/product-state projection writes and before the replay run is marked COMMITTED. Dispatching them outside this window could publish derived views for an incomplete replay.
- Historical receipt calls are inside `di3CommitHistoricalSupplyEntryLocked_()`, reached through `di3WithLock()`. `di3ReceiveSupply_()` owns the stable receipt idempotency key, immutable payload resume path, stock ledger/lot writes, FIFO replay and recovery. Do not expose it as a generic method.
- Supply Correction runs through `di3ExecutePreparedOperation_()`, which acquires `ScriptLock`, re-resolves the durable operation and invokes the registered handler. Within `di3ApplySupplyCorrectionOperation_()`, cost history is appended using stable source keys and verified by read-back after FIFO replay; current pack-variant flags are then recomputed and verified before the handler returns. The executor marks the operation COMMITTED only after the handler completes. These helpers are part of the correction transaction/retry protocol, not independent APIs.

### 3. Next bounded source change

The only straightforward ownership correction in this group is `di3InstallWarehouseManagerTrigger_()`: it is trigger lifecycle logic currently owned by WarehouseManager, while BackupRestore calls it across layers. Move the implementation into `infrastructure/triggers/DI3_TriggerLifecycle.gs`, expose a narrow public lifecycle coordinator (for example `di3EnsureWarehouseManagerTriggers()`), migrate the two callers and retain a deprecated compatibility alias only if required. Add tests for duplicate legacy onOpen removal, exactly one `di3SupplyOnOpen` trigger, creation when missing and the no-`ScriptApp` path.

Do not create generic public facades for the remaining setup/migration, FIFO replay, pack-variant, receipt or Supply Correction internals. Their private boundaries encode real lifecycle and lock contracts.

### Verification and limits

On exact source/test HEAD `7445ec51a2d075897f5e935543c4c615d0c40af1`:

- 77 production modules; 1,071 unique global names; 968 function declarations.
- 23 cross-module private-call edges; 17 targets; 10 caller files; 18 file pairs.
- 0 parse errors, duplicate globals, unresolved callbacks, unresolved operation handlers, unresolved HtmlService RPCs, initializer cycles or production SCCs.
- 33 side-effectful top-level initializer records remain a separate load-order review concern.
- Quality Gates #2322, Package Build #3063 and Release Pipeline #3056 all PASS.

This remains source/AST/CI evidence only. No Apps Script runtime, live workbook, Drive operation, migration, FIFO bootstrap/rebuild, restore, deployment, `dev` or `main` change was performed. N-02 fault injection remains deferred.


## Supply receipt partial-retry integrity — 07.12.2026

**Exact source/test HEAD:** `cb8e51145881527a81c8031cb41af49d35fedc7a`.

- Reviewed the historical-supply commit path and the standard `SUPPLY_RECEIVE` operation lifecycle. The historical flow continues to persist the supply document and stage history, then enters the same immutable-payload receipt operation under the caller-owned ScriptLock. A `PREPARED`/`RETRYABLE` operation resumes from its hash-verified payload and original receipt timestamp; it does not reconstruct the receipt from the current form.
- Found a gap in `di3CompleteSupplyReceipt_()`: partial-retry detection treated the presence of a matching ledger event key, movement ID or lot movement ID as proof that the component was correct. It did not compare the persisted row contents to the immutable payload.
- Added `di3IndexVerifiedSupplyReceiptRows_()`. Before appending missing components, it now rejects unexpected identities, duplicate identities and any existing row whose full contents differ from the expected receipt row. Date values are normalized to ISO strings for comparison.
- After appending missing ledger/detail/lot rows, the read-back now requires every expected row and verifies its complete contents again. Missing components remain recoverable; conflicting or altered components fail closed instead of being silently accepted.
- Added regression coverage for empty partial state, exact matches, missing read-back rows, changed quantities, duplicate identities and unexpected event keys.
- This change does not alter receipt payload construction, ledger sequence allocation, operation registration, FIFO preflight/rebuild, cost-history semantics or the supply status state machine.

CI on exact source/test HEAD `cb8e51145881527a81c8031cb41af49d35fedc7a`:
- Quality Gates #2353: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47804004351).
- Package Build #3114: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47804004284).
- Release Pipeline #3104: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47804004358).

Source/AST/CI evidence only. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or N-02 fault injection was performed.


## Supply cost-history and current pack-variant projection integrity — 07.12.2026

**Exact source/test HEAD:** `6c58c97ac73abb57c4df35b52185a7e72ccb5806`.

- `di3EnsureSupplyCostHistory_()` previously treated the presence of a `source_key` as proof that a receipt cost-history row had been persisted correctly. It now constructs the expected receipt rows from the immutable operation payload, validates all existing matching rows against every business field (product, variant, pack/unit cost, currency, source type/key, effective/recorded timestamps and note), and rejects duplicate or unexpected keys and missing row IDs.
- The generated `cost_history_id` is intentionally excluded from retry equality because it is allocated at append time and is not part of the immutable receipt payload. Existing persisted IDs are retained. Missing rows are appended; a second read-back requires every expected source key and validates all business fields again.
- `di3SetCurrentPackVariantsFromReceipt_()` now verifies the target variant belongs to the expected product, writes only changed rows, reloads the PackVariants index and confirms exactly one current variant per affected product. For rows changed in this attempt, the persisted `updated_at` must also equal the receipt effective timestamp. A silently dropped/partial write therefore fails closed and remains retryable.
- Added pure regression tests for changed cost values, duplicate/missing source keys, missing cost-history IDs, incorrect current flags, missing target variants and incorrect projection timestamps.
- No changes to the immutable receipt payload, FIFO algorithm, cost formulas, or lock ownership.

CI on exact source/test HEAD `6c58c97ac73abb57c4df35b52185a7e72ccb5806`:
- Quality Gates #2355: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805038026).
- Package Build #3118: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805038253).
- Release Pipeline #3108: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805038020).

Source/AST/CI evidence only. No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime fault injection was performed.


## Supply Correction cost-history row identity — 07.12.2026

**Exact source/test HEAD:** `83c62c0ad73a3cec2cae99ecb339ccd8460d70dc`.

- Reviewed `di3EnsureSupplyCorrectionCostHistory_()` separately from the ordinary receipt path. The correction path already compares all persisted business fields to its immutable replacement payload, rejects duplicate source keys, verifies all expected rows after append, and supports partial-append retry by writing only missing source keys. No duplicate receipt-specific implementation was introduced.
- One remaining integrity gap: both the pre-append and post-append checks accepted a matching source key and matching business fields even when `cost_history_id` was blank. The function now rejects rows without a durable row identity before treating them as already persisted, and also rejects missing IDs in the read-back.
- Added a regression test proving a matching source key with a blank `cost_history_id` fails before any append.
- The Supply Correction pack-variant reconciliation already reloads PackVariants after writes and verifies every affected current flag against the latest received supply. Its contract intentionally concerns current-state correctness; no extra timestamp constraint was added there.

CI on exact source/test HEAD `83c62c0ad73a3cec2cae99ecb339ccd8460d70dc`:
- Quality Gates #2357: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805316162).
- Package Build #3122: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805316257).
- Release Pipeline #3112: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805316213).

No live workbook, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime fault injection was performed.


## Supply status projection and status-history read-back — 07.12.2026

**Exact source/test HEAD:** `a6f0276b9275110174471b94cfffaeb1ee4f4ddf`.

- `di3SetSupplyStatusCell_()` now reads the status, stage date and `updated_at` cells back after writing them and verifies all three against the intended projection. A dropped or altered write therefore fails closed instead of being treated as a successful status transition.
- `di3EnsureSupplyStatusHistory_()` now checks all matching event identities: duplicate matching events are rejected; an existing event must have the expected comment; after append, the history is read back and must contain exactly one matching event with the expected comment.
- `di3SupplyStatusHistoryEventMatches_()` supports optional comment comparison without changing callers that intentionally match only the event identity.
- Added regression tests for event identity/comment matching and for status/date/`updated_at` read-back validation.

CI on exact source/test HEAD `a6f0276b9275110174471b94cfffaeb1ee4f4ddf`:
- Quality Gates #2359: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805552096).
- Package Build #3126: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805552028).
- Release Pipeline #3116: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47805552116).

Source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Supply cancellation projection read-back — 07.12.2026

**Exact source/test HEAD:** `02c490625bbf8c2db6985f31c9fc1e588d92c125`.

- The cancellation path previously wrote `status=CANCELLED` and `updated_at` together but did not verify both values after the write. Its uncertain-acknowledgement recovery accepted a persisted `CANCELLED` status even if `updated_at` did not match the cancellation timestamp.
- Added `di3VerifySupplyCancelledProjection_()` and immediate read-back verification after the contiguous status/`updated_at` write.
- Uncertain-acknowledgement recovery now accepts the persisted cancellation only when both the status and exact `updated_at` timestamp match the attempted write. It no longer silently substitutes a different persisted timestamp.
- Added regression coverage for incorrect cancellation status and timestamp. The test fixture uses the canonical `DI3_SUPPLY_STATUS.CANCELLED` stored value.
- This does not change cancellation eligibility, the prohibition on cancelling received supplies, stock movement/FIFO behavior, or cancellation-history semantics.

CI on exact source/test HEAD `02c490625bbf8c2db6985f31c9fc1e588d92c125`:
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47808942259).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47808942185).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47808942334).

Source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## DocumentStatusHistory permanent identity and uncertain-append recovery — 07.12.2026

**Exact source/test HEAD:** `79223a8151807fb6bd0a93dabf232af343b99a53`.

- Supply status-history idempotency remains scoped to the exact transition identity (document type/id, old/new status, effective timestamp and operation ID); a later transition to the same status remains a separate event.
- Existing matching events are no longer accepted unless `history_id` is nonblank and globally unique in `DocumentStatusHistory`. A duplicate ID reused by another row is rejected.
- New event IDs are generated once before append, checked for collision, and retained as the expected durable row identity.
- After append, the implementation rereads the transition and the ID index, requiring exactly one event, the same generated `history_id`, a unique ID and the expected comment.
- If append reports an error, the implementation reconciles by read-back. It accepts the operation only when the exact attempted event ID and payload are present; if read-back is unavailable, the result is explicitly classified as unknown and the code instructs manual reconciliation before retry. If no event was persisted, the original append error is propagated.
- Added regression tests for missing IDs, reused IDs, successful recovery after lost append acknowledgement, absent read-back and duplicate events.

CI on exact source/test HEAD `79223a8151807fb6bd0a93dabf232af343b99a53`:
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47819635407).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47819635334).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47819635432).

Source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Supply lifecycle retry identity and cancellation-history reconciliation — 07.12.2026

**Exact source/test HEAD:** `ff628e657bec6a9995a3182c8c46d5e86e782dfd`.

### Findings and changes

1. **Intermediate status projection could outlive its history append.** `di3AdvanceSupplyStatus` writes the status/date projection before appending `DocumentStatusHistory`. Its already-in-status retry path previously wrote a recovery event with an empty `old_status` and a different comment. It now resolves the unique predecessor from `DI3_SUPPLY_STATUS_TRANSITIONS` and retries the original transition identity/comment.
2. **Repeated cancellation could append a synthetic event.** When a cancellation had already been persisted, the retry path previously used an empty old status and a generic recovery comment. That did not match the original cancellation event, so it could append an additional history row. The new `di3GetSupplyCancellationHistoryContext_` reuses the exact persisted cancellation event (including original old status and comment) when present.
3. **Cancellation history append interrupted after projection.** If the cancellation event is absent, the helper recovers the prior state from the latest durable non-cancelled status-history event. It rejects duplicate cancellation events and fails closed if no reliable predecessor can be established. Existing matching events still pass the permanent `history_id` uniqueness check.

### Regression coverage

- Unique predecessor resolution for SENT and AWAITING.
- Intermediate retry uses the original old/new status and comment.
- Existing cancellation history retains its original comment and predecessor.
- Missing cancellation event recovers the predecessor from the last durable status event.
- Duplicate cancellation events and unavailable predecessor fail closed.

CI on exact source/test HEAD `ff628e657bec6a9995a3182c8c46d5e86e782dfd`:
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821336669).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821336682).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821336583).

This is source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.


## Supply Full Edit status-history writer consolidation — 07.12.2026

**Exact source/test HEAD:** `ea130fefad48b05401e40e37f84e07eeda9bbcbb`.

- The full-edit operation handler previously implemented a separate status-history append path: it searched by operation ID, skipped transitions already present, and directly appended missing rows. This did not enforce the shared writer's exact timestamp/comment identity, permanent `history_id` uniqueness, duplicate-event rejection or uncertain-append reconciliation.
- Replaced that path with one `di3EnsureSupplyStatusHistory` call per adjacent transition from `di3BuildSupplyFullEditStatusHistoryTransitions_`. Each event uses the immutable operation ID, the payload's `edited_at`, and the same correction comment.
- The shared writer resolves actor identity from the immutable Operations initiator, so a recovery executor is not attributed as the editor.
- A malformed `edited_at` is rejected before status-history persistence.
- Regression tests assert that the handler delegates to the shared verified writer and no longer directly appends/queries history by operation ID. The system-safety actor assertion now reflects the centralized Operations-initiator contract.

CI on exact source/test HEAD `ea130fefad48b05401e40e37f84e07eeda9bbcbb`:
- Quality Gates: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821845243).
- Package Build: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821845170).
- Release Pipeline: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/47821845215).

Source/test/CI evidence only. No live spreadsheet, Apps Script deployment, schema migration, FIFO rebuild, backup/restore or runtime acceptance was performed. `dev` and `main` remain unchanged.
