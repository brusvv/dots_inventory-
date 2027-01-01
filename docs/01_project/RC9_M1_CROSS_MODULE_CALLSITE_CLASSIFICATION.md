# RC9 M1 — Cross-module callsite and runtime-state classification

**Audit base:** `e6d6e11f23ffb3a20fd5b11faf086f324ae8c013`  
**Evidence:** Apps Script AST audit artifact from Apps Script Quality Gates run `#2449` on the exact base commit.

## 1. Verified CI state

At `e6d6e11f23ffb3a20fd5b11faf086f324ae8c013` the following workflows completed successfully:
- Apps Script quality gates — PASS
- Package Dots Inventory v4 installation bundle — PASS
- Branch provenance — PASS

This confirms static/Node/package CI only. It does not establish GAS runtime or disposable-sheet acceptance.

## 2. Important correction to earlier runner interpretation

The AST runner report has `runnerCount=14`, `dynamicDirectoryScans=0` at the runner-script AST level and `explicitFileLists=20`. That does **not** mean all 14 runners each use literal file arrays.

The shared helper `tools/test_support/gs_file_loader.js` recursively walks explicitly supplied roots. It rejects missing roots, path traversal and duplicate basenames, and returns a deterministic sorted list.

Three runners use this shared recursive loader:
- `run_core_domain_tests.js` — roots `src/apps_script` and `tests/apps_script`; invokes four named suites.
- `run_historical_supply_tests.js` — same roots; invokes the historical supply suite.
- `run_supply_correction_tests.js` — same roots; invokes six named suites.

`run_finance_dashboard_tests.js` recursively loads `src/apps_script` and explicitly appends its QA file `43_DI3_FinanceDashboardDataTests.gs`.

The other runners have explicit source lists or dedicated test harnesses. The GitHub Deployment Manager runner has several fixture lists in addition to its source list. The batch-import runner loads its two staging test files.

Therefore:
- 20 QA files are covered by explicit suite entrypoints and/or recursive QA-root loading.
- The recursive loader's implementation and root arguments are part of the coverage contract.
- The runner source AST alone is insufficient to determine all loaded files; the shared helper must be included in the audit.
- CI workflow source inspection proves invocation wiring, while successful run evidence must still be tied to the exact commit.

## 3. Cross-module private calls — 22 edges / 16 targets

The AST found 22 call edges, 16 target helpers, 9 caller files and 17 file pairs. These are calls to underscore-suffixed functions across file boundaries. They are not automatically defects: Apps Script files share a global namespace, and some callers deliberately execute inside an already-held lock or an explicit setup lifecycle.

| Caller → target | Calls | Classification | Disposition |
|---|---:|---|---|
| Setup → SchemaRegistry stock-lot and supply-date migration helpers | 2 | Explicit setup migration orchestration | Intentional internal migration contract; keep gated by setup preflight/backup |
| Setup → OrderDomain settlement migration | 1 | Explicit setup migration orchestration | Same |
| Setup → Incremental FIFO readiness | 1 | Setup bootstrap | Intentional lifecycle dependency; review ordering in setup acceptance |
| Setup → SettingsRepository ensure | 1 | Setup bootstrap | Intentional |
| Setup → MoneyCore ensure | 1 | Setup bootstrap | Intentional |
| Setup → SchemaVersioning ensure | 1 | Setup bootstrap | Intentional |
| Setup → MoneyCore schema migration helpers | 2 | Explicit setup migration orchestration | Intentional; keep migrations behind setup gate |
| StockCore → PackVariants get-or-create | 1 | Shared domain helper called from stock operation | Contract candidate; caller already owns lock, so public lock-taking facade is not a drop-in replacement |
| ProductCatalog → PackVariants get-or-create | 1 | Shared domain helper called from catalog save | Same |
| SupplyDomain → PackVariants get-or-create-many | 1 | Shared domain helper called during supply resolution | Same |
| StockCore → Incremental FIFO readiness | 1 | Bootstrap dependency | Intentional but should be documented as an application lifecycle dependency |
| StockCore → MoneyCore ensure | 1 | Bootstrap dependency | Intentional |
| OrderWorkspace → OrderWorkflow FIFO snapshot refresh | 1 | Workspace orchestration calling workflow helper | Boundary candidate; determine whether the refresh belongs behind a public projection facade |
| IncrementalFIFO → FIFO projection hook runner | 2 | Cross-module projection hook API | Contract candidate; registration/dispatch semantics should be explicit |
| HistoricalSupply → SupplyReceiving receive | 2 | Reuses canonical receiving workflow | Intentional reuse, but a public application-service facade would communicate the contract better |
| MoneyMigration → MoneyCore migration helper | 1 | Migration module calls money schema implementation | Intentional migration ownership; avoid bypassing setup safety gates |
| SupplyCorrectionOperation → ExecutionCore cost-history helper | 1 | Same Supply Correction bounded context | Intentional internal operation/execution collaboration |
| SupplyCorrectionOperation → PackVariantProjection reconcile helper | 1 | Same Supply Correction bounded context | Intentional internal projection step |

### Priority

**P1 contract candidates (review before changing):**
1. PackVariants shared operations — 3 callers. Existing public lock-taking facades exist for some operations, but the internal variants are used where the caller already owns the lock. Preserve lock ownership and avoid nested-lock behavior changes.
2. FIFO replay projection hook runner — two calls from Incremental FIFO. The hook registry currently exposes only underscore-suffixed register/run functions. Define a documented internal application contract or public facade and test registration order/failure behavior.
3. Order Workspace → OrderWorkflow snapshot refresh — clarify whether the refresh belongs to a public projection contract rather than a private Workflow helper.
4. Historical Supply → SupplyReceiving — document the canonical receiving entrypoint and lock/idempotency expectations.

**P2 documentation/ownership:**
- Setup and migration calls are intentionally centralized. Do not turn each migration helper into an independently callable public API; preserve the explicit setup path and backup/preflight gate.
- Supply Correction's ExecutionCore and PackVariantProjection calls are internal collaborations within one bounded context. Keep internal unless another domain begins depending on them.

No evidence in this audit requires immediate removal of all 22 private calls. The target is to formalize the few cross-domain contracts, not to make every underscore function public.

## 4. Dynamic dispatch — 48 sites

The AST classification resolves the 48 sites into five forms:
- 43 calls to `Object.prototype.hasOwnProperty` — ordinary own-property checks, not dynamic application dispatch.
- 2 calls to `Array.prototype.push` — ordinary array mutation.
- 1 `stateRowsToWrite.push` — ordinary local array mutation.
- 2 computed hook invocations through the FIFO and Order Workspace hook registries.

The only application-level dynamic dispatch requiring a contract review is the two hook-registry invocations. The other 46 findings should be categorized as known language/library patterns by the analyzer rather than reported as unresolved dispatch risks.

The operation registry separately reports 7 handlers and 0 unresolved handlers. HTML RPC analysis reports 2 calls and 0 unresolved calls.

## 5. Mutable global state — 4 binding writes + 2 object mutations

### Lock depth

All four global-binding writes target `DI3_SCRIPT_LOCK_DEPTH_` inside `di3WithLock_` in `00_DI3_RuntimeServices.gs`:
- increment on entry,
- decrement on exit,
- defensive/reset assignment paths.

This is intentional lock-depth state used to manage nested lock ownership. Keep it private to the lock service; add/retain tests for nested calls, exceptions and lock release. Do not split it into another module.

### Projection hook registries

Two object mutations target:
- `DI3_FIFO_REPLAY_PROJECTION_HOOKS_`
- `DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_`

Both registries are initialized with `Object.create(null)` and populated by keyed registration functions. Dispatch sorts keys before invoking callbacks. This is intentional mutable registry state, not an unexplained mutable global.

The Order Workspace module already has a public facade `di3RefreshOrderWorkspaceProjections`; FIFO currently exposes only underscore-suffixed register/run functions. Align documentation and failure semantics. In particular, determine whether a failing hook should abort FIFO replay (current behavior) and preserve deterministic ordering.

## 6. Top-level initialization

AST reports:
- 104 top-level variable initializers,
- 0 top-level executable initializers,
- 33 conservative side-effectful initializer classifications,
- 0 top-level initializer cycles.

The prior inspection showed these 33 classifications are largely known pure construction/inspection calls such as `Object.freeze`, `Object.create` and `Object.keys`. The analyzer should classify these known-safe forms explicitly rather than calling them actual side effects.

## 7. M1 status after this pass

| Item | Status |
|---|---|
| Production inventory and manifest | PASS |
| Parse errors / duplicate globals | PASS |
| File dependency SCC | PASS — 0 production SCCs |
| QA files and runner inventory | PASS at source wiring level; exact run evidence remains commit-specific |
| 22 private call edges | Classified; 4 contract candidates retained |
| 48 dynamic dispatch findings | Classified; 2 hook-registry sites require contract review |
| 4 global binding writes | Classified as lock-depth state |
| 2 global object mutations | Classified as projection hook registries |
| Initializer purity | PARTIAL — analyzer rule refinement recommended |
| Final M1 exit | NOT YET CLOSED |

## 8. Next work order

1. Confirm test evidence for lock nesting/exception paths and hook dispatch failure behavior from existing tests.
2. Inspect PackVariants lock ownership and define the minimal internal application contract.
3. Inspect FIFO/Order projection hook registration sites, call ordering and failure semantics.
4. Inspect OrderWorkspace snapshot refresh and HistoricalSupply receiving reuse.
5. Update analyzer classification for standard JS methods and known pure initializers, with tests.
6. Publish M1 final report and exit decision.
7. Only then begin M2 code changes.

## 9. Guardrails

- No production RC8 or working Google Sheet changes.
- No migration, FIFO rebuild, restore, deployment or production data mutation.
- No WP-3 concurrency probes without explicit authorization.
- Preserve N-02 as DEFERRED and UPD-01 as NOT VERIFIED.
- Do not infer GAS Runtime Acceptance from Node/CI success.
