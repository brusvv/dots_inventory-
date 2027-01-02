# M1 — private-call and dispatch classification

**Audit date:** 2027-01-01  
**Repository:** `brusvv/dots_inventory-`  
**Branch:** `docs/m1-private-edge-review-20270101`  
**Base / source integration HEAD:** `5c470ecca4600e32d05c792066c03ff92a794286`  
**AST evidence:** Quality Gates run `53111021997`, artifact `18389559821`, SHA-256 `a5b5f0d1d575e67415a01d6a2c6f3bc164a01df3a03567f69fff1e2b7108aea3`  
**Audited production source:** exact source tree at PR #35 head `e092ac2634076162d4d064ef8987889dc7b9fe3f`. PR #37 added documentation only; the source tree is unchanged at integration HEAD `5c470ecca4600e32d05c792066c03ff92a794286`.

## 1. Result and limits

The artifact's 23 cross-module private-call edges were extracted and classified by caller/owner and operation intent. The 48 sites in the analyzer's `dynamicDispatch` bucket were also inspected by kind.

This is a static/source-contract classification. It is not proof of runtime lock ownership, all indirect call targets, or safe module extraction. M1 remains **PARTIAL**.

## 2. Classification of all 23 private-call edges

| # | Caller → owner | Private target | Class | Disposition |
|---:|---|---|---|---|
| 1 | Setup → SchemaRegistry | `di3UpgradeStockLotsSchema_` | Explicit schema migration | Keep private; only the guarded setup migration coordinator may invoke it |
| 2 | Setup → SchemaRegistry | `di3UpgradeSupplyPlanningDatesSchema_` | Explicit schema migration | Same |
| 3 | Setup → OrderDomain | `di3UpgradeOrderSettlementSchema_` | Explicit schema migration | Same |
| 4 | Setup → IncrementalFifo | `di3EnsureIncrementalFifoReady_` | Setup/bootstrap | Keep private; replace with a lifecycle coordinator only if setup ownership is redesigned |
| 5 | Setup → SettingsRepository | `di3EnsureSettingsRepository_` | Setup/bootstrap | Keep private; explicit setup-only initialization |
| 6 | Setup → MoneyCore | `di3EnsureMoneyMinorUnitsState_` | Setup/bootstrap | Keep private; preserve money state preconditions and ordering |
| 7 | Setup → MoneyCore | `di3UpgradeStockAllocationsMoneySchema_` | Explicit schema migration | Keep private; guarded migration only |
| 8 | Setup → MoneyCore | `di3UpgradeStockLotsMoneySchema_` | Explicit schema migration | Keep private; guarded migration only |
| 9 | Setup → SchemaVersioning | `di3EnsureSchemaVersioning_` | Setup/bootstrap | Keep private; backup/setup context is part of the contract |
| 10 | StockCore → PackVariants | `di3GetOrCreatePackVariant_` | Stateful catalogue write | Candidate for a public PackVariants application contract; must preserve validation, lock and create-if-missing semantics |
| 11 | StockCore → IncrementalFifo | `di3EnsureIncrementalFifoReady_` | Bootstrap | Keep private until a dedicated FIFO readiness coordinator owns bootstrap policy |
| 12 | StockCore → MoneyCore | `di3EnsureMoneyMinorUnitsState_` | Bootstrap | Keep private until a dedicated stock/money readiness coordinator owns ordering |
| 13 | ProductCatalog → PackVariants | `di3GetOrCreatePackVariant_` | Stateful catalogue write | Same contract as #10; do not expose low-level helper without checking all callers |
| 14 | SupplyDomain → PackVariants | `di3GetOrCreatePackVariants_` | Batch catalogue write | Candidate for a batch application contract; preserve operation-local snapshot and deferred materialization after validation |
| 15 | SupplyDomain → SupplyFullEdit | `di3AssertSupplyFullEditProjection_` | Cross-workspace projection assertion | Break supply SCC; move shared projection invariant/assertion to a neutral contract module or make FullEdit own a public assertion contract after dependency review |
| 16 | OrderWorkspace → OrderWorkflow | `di3RefreshAllOrderFifoSnapshots_` | Stateful projection refresh | Candidate for a public order projection coordinator; preserve refresh timing and recursion/trigger behavior |
| 17 | IncrementalFifo → FifoReplayHooks | `di3RunFifoReplayProjectionHooks_` | Dynamic projection hook execution | Preserve registry contract; prefer a narrow public hook runner with explicit payload and failure policy |
| 18 | IncrementalFifo → FifoReplayHooks | `di3RunFifoReplayProjectionHooks_` | Dynamic projection hook execution | Same edge, second call site; preserve both incremental and full-replay invocation semantics |
| 19 | MoneyMigration → MoneyCore | `di3UpgradeStockLotsMoneySchema_` | Explicit money migration | Keep private; caller is migration flow with verified backup and pending-operation guards |
| 20 | HistoricalSupply → SupplyReceiving | `di3ReceiveSupply_` | Stateful receipt operation / recovery resume | High risk: do not expose low-level worker. Introduce a shared application receipt command only if it preserves immutable operation payload, preflight, lock and idempotent resume |
| 21 | HistoricalSupply → SupplyReceiving | `di3ReceiveSupply_` | Stateful receipt operation / normal commit | Same contract as #20; two call sites are distinct resume/commit paths |
| 22 | SupplyCorrectionOperation → SupplyCorrectionExecutionCore | `di3EnsureSupplyCorrectionCostHistory_` | Post-FIFO committed projection write | Keep behind the correction execution coordinator; preserve ordering after durable FIFO allocation and stable source-key retry safety |
| 23 | SupplyCorrectionOperation → SupplyCorrectionPackVariantProjection | `di3ReconcileCurrentPackVariantsForProducts_` | Post-commit catalogue projection write | Keep behind correction commit orchestration; preserve effective-map verification and post-commit ordering |

### 2.1 Risk grouping

| Group | Edges | Risk | Recommended handling |
|---|---:|---|---|
| Setup, schema and migration | 9 | High / lifecycle-gated | Keep private; no generic public facade |
| Bootstrap readiness | 3 | High / stateful preconditions | Keep private until a single readiness coordinator is designed |
| Pack-variant materialization | 3 | Medium-high / catalogue writes | Design one narrow batch/single-item contract; preserve validation and snapshot semantics |
| Supply projection assertion | 1 | High / dependency cycle | Extract neutral shared invariant or invert ownership before moving files |
| Order projection refresh | 1 | Medium-high / projection write | Public coordinator candidate after call-site and trigger audit |
| FIFO replay hooks | 2 | High / replay side effects | Explicit registry contract; keep failure and ordering semantics |
| Historical receipt worker | 2 | Critical / business write | Do not expose worker; unify at application command boundary only after recovery/locking review |
| Supply correction post-commit projections | 2 | Critical / committed operation | Keep under correction orchestration; no direct UI/API exposure |

No edge is marked safe for mechanical promotion. The purpose is to define ownership and review sequence, not reduce a metric.

## 3. Supply dependency cycle — detailed edge evidence

The four-file strongly connected component contains these file-level dependencies:

| From | To | Direct call sites |
|---|---|---:|
| `36_DI3_SupplyFullEdit.gs` | `11_DI3_SupplyDomain.gs` | 53 |
| `12_DI3_SupplyReceiving.gs` | `11_DI3_SupplyDomain.gs` | 38 |
| `36_DI3_SupplyFullEdit.gs` | `12_DI3_SupplyReceiving.gs` | 8 |
| `14_DI3_SupplyFormLifecycle.gs` | `11_DI3_SupplyDomain.gs` | 4 |
| `36_DI3_SupplyFullEdit.gs` | `14_DI3_SupplyFormLifecycle.gs` | 2 |
| `11_DI3_SupplyDomain.gs` | `36_DI3_SupplyFullEdit.gs` | 1 |

The private edge in the last row is `di3AssertSupplyFullEditProjection_`, called from SupplyDomain. This is a concrete back-edge; however, removing only that one call does not prove the SCC is broken because the remaining graph still has multiple paths through SupplyDomain and Receiving.

**M2 design requirement:** first map each of the 98+ direct call sites across the SCC to policy, application orchestration, repository, form lifecycle or projection responsibilities. Then define a neutral contract for shared supply invariants and a one-directional application orchestration boundary. Do not move these four files independently.

## 4. Dynamic-dispatch classification

The analyzer reports 48 sites, but this count is not 48 unresolved application dispatches:

| Analyzer kind / target | Sites | Interpretation |
|---|---:|---|
| `Object.prototype.hasOwnProperty` | 43 | Ordinary own-property guards on objects/maps; not dynamic dispatch |
| Computed call on `DI3_FIFO_REPLAY_PROJECTION_HOOKS_` | 1 | Actual computed registry dispatch; inspect registry key source and registration contract |
| Computed call on `DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_` | 1 | Actual computed registry dispatch; inspect registry key source and registration contract |
| `stateRowsToWrite.push` via apply | 1 | Array append with argument list; not application dispatch |
| `Array.prototype.push` via apply | 2 | Array append operations; not application dispatch |
| **Total** | **48** | **Only 2 are computed registry dispatch sites** |

The two computed registries are intentionally mutable global hook registries. Their registration sites, hook keys, payload shape, call order, exception handling and module-load dependencies require a focused audit. The 43 own-property guards do not need public API promotion or special dispatch architecture.

## 5. Concrete next M1 work

1. **Supply SCC:** map the six file dependency edges above to actual function-level call clusters, identify the single back-edge and determine a neutral supply policy/projection contract. No moves yet.
2. **PackVariants:** inspect all three callers and the owning module's public facade inventory. Decide whether one public single-item + batch contract is justified, with tests for snapshot reuse and post-validation writes.
3. **Historical receipt:** trace both call sites through operation preparation, immutable payload verification, lock ownership, worker execution and finalization. Treat as critical; no worker-level public API.
4. **FIFO hook registries:** map all registration keys and callers; prove deterministic ordering and failure semantics for incremental and full replay.
5. **Order projection:** trace refresh callers, recursion guards and trigger interactions before selecting an application facade.
6. **Setup/migration/bootstrap:** document the explicit authorization and order contract; retain private helpers.
7. Update the current M2 boundary proposal only after the above call-site evidence is reviewed.

## 6. M1 status

- [x] 23/23 cross-module private-call edges classified.
- [x] 48/48 analyzer dynamic-dispatch records classified by syntactic kind.
- [x] Confirmed only two actual computed registry dispatch sites in this artifact.
- [x] Supply SCC dependency edges quantified.
- [ ] Function-level semantic review of every SCC call cluster.
- [ ] Registration/call-order audit of both hook registries.
- [ ] Lock/idempotency/recovery review of historical receipt and correction commit paths.
- [ ] Runner-to-module coverage map and final module ownership/move matrix.

**M1 remains PARTIAL.** No production module was moved or changed.

## 7. Safety

Read-only artifact and source inspection plus documentation preparation only. No Apps Script runtime, Google Sheet, Drive, backup deletion, restore, schema migration, FIFO rebuild, deployment, or production mutation was performed.
