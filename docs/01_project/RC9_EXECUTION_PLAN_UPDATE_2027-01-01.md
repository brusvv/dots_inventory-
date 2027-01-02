# RC9 execution plan update — 2027-01-01

**Repository:** `brusvv/dots_inventory-`  
**Integration base:** `docs/rc9-requirements-reconciliation`  
**Base commit:** `23a2ddbbf887f65049b09aa8f74cc1b145c13bb9`  
**Purpose:** Consolidate the current implementation state, QA coverage evidence and next work order after PR #42.

## 1. Confirmed integration state

- PR #42 merged at `23a2ddbbf887f65049b09aa8f74cc1b145c13bb9`.
- PR #42 includes the Supply Document Projection Contract extraction and PR #43's A-07 pruning-boundary tests.
- PR #43 is closed without merge as superseded by #42.
- The production source manifest is now 78 modules.
- The shared projection contract is registered in the production manifest and both explicit Supply/Safety runners.
- CI on the exact combined PR #42 head passed: source-and-regression-tests and branch provenance.
- This is Node/CI evidence only; it is not GAS Runtime Acceptance or disposable-sheet User Acceptance.

## 2. QA test-file to runner coverage

Repository inventory at the integration base:
- 20 files under `tests/apps_script/*.gs`.
- 14 runner files under `tools/run_*_tests.js`.

The test files are grouped by the runner that invokes their entrypoint:

| Runner | Test suites / files | Loading mode |
|---|---|---|
| `run_core_domain_tests.js` | `05_DI3_CoreTests.gs`, `13_DI3_CatalogAndSupplyTests.gs`, `14_DI3_SupplyReceivingTests.gs`, `37_DI3_SupplyFullEditTests.gs` | Recursive loader over production and QA roots; invokes 4 entrypoints |
| `run_fifo_replay_tests.js` | `09_DI3_StockCoreTests.gs` | Explicit list |
| `run_order_domain_tests.js` | `18_DI3_OrderTests.gs` | Explicit list |
| `run_historical_supply_tests.js` | `35_DI3_HistoricalSupplyTests.gs` | Recursive loader; invokes historical suite |
| `run_warehouse_dashboard_tests.js` | `38_DI3_WarehouseDashboardTests.gs` | Explicit list |
| `run_supply_workspace_ux_tests.js` | `39_DI3_SupplyWorkspaceUxTests.gs` | Explicit list |
| `run_catalog_order_ux_tests.js` | `40_DI3_CatalogOrderUxTests.gs` | Explicit list |
| `run_system_safety_ux_tests.js` | `41_DI3_SystemSafetyUxTests.gs` | Explicit list; includes active C-06 probe |
| `run_finance_schema_tests.js` | `42_DI3_FinanceSchemaTests.gs` | Explicit list |
| `run_trigger_lifecycle_tests.js` | `42_DI3_TriggerLifecycleTests.gs` | Explicit list |
| `run_finance_dashboard_tests.js` | `43_DI3_FinanceDashboardDataTests.gs` | Recursive production loader plus explicit QA file |
| `run_supply_correction_tests.js` | `49`, `51`, `53`, `55`, `57`, `60` Supply Correction QA files | Recursive loader; invokes 6 entrypoints |
| `run_github_deployment_manager_tests.js` | GitHub updater/deployment-manager harness (not one of the 20 QA files) | Dedicated Node VM harness with updater source and fixtures |
| `run_historical_supply_batch_import_tests.js` | `staging/historical-supply-batch-import/DI3_HistoricalSupplyBatchImportTests.gs` | Explicit staging loader; invokes `di3RunHistoricalSupplyBatchImportTests()` |

The remaining two runner scripts are separate test harnesses outside `tests/apps_script/*.gs`: `run_github_deployment_manager_tests.js` executes the GitHub updater/deployment-manager test cases in its own Node VM harness; `run_historical_supply_batch_import_tests.js` loads the two staging batch-import `.gs` files and invokes `di3RunHistoricalSupplyBatchImportTests()`. They must be tracked as separate CI suites, not counted among the 20 QA files. The 20 QA files are mapped to 12 runners; the full repository inventory is 14 runner scripts.

### Coverage interpretation

- QA files without a literal path inside a runner are not necessarily orphaned: aggregate runners load the complete QA directory recursively and invoke entrypoints by name.
- Supply Correction's six suites are all explicitly listed in its runner and loaded from the recursive QA root.
- Finance Dashboard tests are deliberately loaded separately because the runner loads production modules recursively but adds its QA file explicitly.
- Runner coverage is source-level evidence. A test file being loaded does not prove that every test case in it is meaningful or that a real GAS runtime path is covered.

## 3. M1 — Architecture and test-harness audit

| Work item | Status | Evidence / next action |
|---|---|---|
| Production manifest inventory | PASS | 78 manifest entries match 78 production `.gs` files at the integration base |
| Duplicate global and parse audit | PASS | AST: 0 duplicate globals, 0 parse errors |
| Production dependency graph | PASS | AST reports 0 production SCCs; 0 initializer SCCs |
| Direct unresolved-call inventory | PARTIAL | 14 names classified as JS built-ins, object methods or local callback/closure references; improve analyzer resolution before treating as warnings |
| Cross-module private calls | PARTIAL | 22 call sites grouped by PackVariants, Setup/Migrations, FIFO, Orders, Historical Supply and Supply Correction; define public contracts where justified |
| Dynamic dispatch | PARTIAL | 48 sites need registry/handler/opaque-call classification |
| Mutable global state | PARTIAL | 4 binding writes and 2 object mutations require ownership/lifecycle review |
| QA file-to-runner mapping | PARTIAL | 20 QA files mapped to aggregate and explicit runners; verify workflow execution matrix and test case counts |
| Top-level initializer semantics | PARTIAL | 33 conservative findings include Object.freeze/create/keys; refine purity classification |
| Module ownership map | NOT STARTED | Build module-to-layer/domain ownership table |
| M1 final report | NOT STARTED | Complete remaining evidence and close findings |

### Important AST interpretation

The 14 unresolved direct-call names are not 14 missing project functions. The inventory includes built-ins such as `String`, `Number`, `Boolean`, `isNaN`, `encodeURIComponent`; object methods such as `assign`; and local callback/closure names such as `callback`, `handler`, `predicate`, `readHistory`, `verifyHistoryId`, `ensureEvent` and `makeId`.

The analyzer should resolve standard globals and local lexical bindings before emitting unresolved-call findings. Do not solve this by adding a broad allowlist.

## 4. Updated work order

### Phase A — close M1 evidence (next)

1. Complete the 14-runner inventory and map each runner to its CI workflow/job.
2. Confirm all 20 QA files are loaded and their suite entrypoints are invoked; record per-runner expected test counts where available.
3. Classify all 22 cross-module private call sites by ownership and whether the dependency is intentional.
4. Classify 48 dynamic dispatch sites into registry dispatch, callback invocation, method dispatch and unresolved/opaque dispatch.
5. Review the 4 global writes and 2 object mutations, identifying owner, lifecycle and test coverage.
6. Refine AST handling of JS built-ins and lexical local calls; avoid false positives.
7. Produce a module ownership map and M1 final report.

**Exit gate:** every QA file maps to an invoked suite; every CI runner has an explicit job; all architectural findings have an owner and disposition; no unresolved P0/P1 remains hidden behind an allowlist.

### Phase B — M2: targeted module boundary cleanup

Only after M1:
1. PackVariants public domain contract.
2. Setup/migration orchestration contract.
3. Supply Correction execution/operation boundaries.
4. FIFO and Order projection hook ownership.

Do not move modules merely to reduce private-call counts. Preserve behavior and use small slices with tests, AST and exact CI evidence.

### Phase C — remaining release blockers and runtime evidence

| Item | Current state | Next action |
|---|---|---|
| A-07 backup retention | Node pruning-boundary tests added in PR #42 | Review semantics and run safe disposable Drive/GAS acceptance; do not mark fully closed from Node CI alone |
| N-02 | DEFERRED pending explicit owner decision | Keep release gate open until owner disposition |
| UPD-01 | NOT VERIFIED | Targeted read-only updater audit |
| WP-3 / concurrency probes | NOT RUN | Do not start without explicit authorization |
| GAS Runtime Acceptance | NOT RUN | Run only in isolated disposable project/sheet |
| User Acceptance | NOT RUN | Verify complete workflows in disposable sheet |
| Release gate | NOT READY | Reconcile all blockers, exact CI, runtime and owner approvals |

## 5. Guardrails

- Do not touch production RC8 or the user's working Google Sheet.
- No deployment, migration, FIFO rebuild, restore, production data mutation or release action without explicit approval.
- Keep source implementation, Node tests, CI, GAS Runtime Acceptance and disposable-sheet User Acceptance as separate evidence classes.
- Do not mark A-07, N-02, UPD-01 or any deferred item PASS without the required evidence or explicit owner decision.
- Before creating another branch, first merge or close the previous task PR and verify the target branch HEAD.
- PR #30 and #17 are intentionally outside this work sequence per current owner instruction.

## 6. Current overall verdict

**Conditionally ready for continued engineering; not release-ready.**

The Supply projection extraction is integrated and its CI is green. The production dependency graph is acyclic at the file level, but M1 remains open because ownership contracts, dynamic dispatch, mutable state and QA-to-CI execution evidence still need a complete audit. Runtime and user acceptance remain outstanding.


## Superseding execution update — M2 boundary packages completed (01.01.2027)

This section supersedes the earlier M1/M2 status and work-order statements in the historical plan above.

**Current integration HEAD:** \`9f99985487d56279b7e18bfce2e01c5d70703497\`.

### Completed since the earlier plan

| PR | Scope | Status |
|---|---|---|
| #48 | M1 final architecture audit | MERGED |
| #49 | PackVariants lock facade and batch snapshot regression tests | MERGED |
| #50 | PackVariants caller-held ScriptLock contract | MERGED |
| #51 | FIFO projection hook registration/dispatch public contract | MERGED |
| #52 | Order Workspace projection hook registration public contract | MERGED |
| #53 | Historical Supply caller-held receipt contract | MERGED |

PR #53 final-head checks on \`5a23f686227db41f5d60d115dd2da52b1f4a9518\`: source-and-regression-tests PASS and branch provenance PASS. Merge commit: \`f70f90f72cd0a11ca3652d63260ab5ac880ef2f9\`.

### Next implementation sequence

**M2-A — Repeat AST audit on current HEAD**
- Rebuild production manifest and compare it with actual production files.
- Recompute parse errors, duplicate globals, file SCC and initializer SCC.
- Recompute cross-module private call edges and classify remaining edges by domain ownership.
- Recompute dynamic dispatch and mutable global writes/mutations.
- Compare against M1 baseline; report exact deltas, not assumed reductions.

**M2-B — Module ownership map**
- For every production module, record layer/domain owner, public entrypoints, private implementation functions, allowed callers, lock owner and idempotency/operation owner.
- Identify modules still outside the intended layer layout; do not move them yet.

**M2-C — QA and CI reconciliation**
- Confirm 20 QA files are actually loaded and suite entrypoints invoked.
- Map all 14 runner scripts to workflow jobs; the two standalone Node harnesses remain distinct from the 20 Apps Script QA files.
- Record expected/actual test counts and failure evidence per suite.
- Confirm production bundle remains below the 1,500,000-byte project budget.

**M2-D — Analyzer precision**
- Resolve standard JS globals and lexical local calls before reporting unresolved calls.
- Classify dynamic dispatch and registry usage with evidence.
- Avoid broad allowlists that hide missing project references.
- Add analyzer regression fixtures for each fixed false-positive class.

**M2-E — M2 final audit**
- Publish exact-HEAD inventory, ownership map, QA/runner matrix, remaining private edges, analyzer debt and CI evidence.
- M2 closes only when each finding has an owner and disposition.
- M3 decomposition requires a separate scoped plan after this gate.

### Runtime verification remains a separate workstream

R-0 through R-9 are still NOT RUN. Source/Node CI does not establish Apps Script runtime behavior. Runtime work must use a disposable Apps Script project and disposable spreadsheet, with explicit owner authorization. WP-3 concurrency probes remain unauthorized/not run.

Release blockers remain unchanged: A-07 OPEN; N-02 DEFERRED pending owner decision; UPD-01 NOT VERIFIED; BM-05 proposed deferred pending owner confirmation. RC9 remains not release-ready.

### Guardrails

No production RC8 changes, working-sheet mutations, deployment, migration, FIFO rebuild, restore or release action. Before any new implementation branch, verify the prior PR is merged/closed and re-read the target branch HEAD. PR #30 and #17 remain outside this work sequence.


## M2-A result and next execution order (01.01.2027)

M2-A is COMPLETE. Exact evidence and call-edge inventory: docs/02_architecture/RC9_M2A_REPEAT_AST_AUDIT_2027-01-01.md. Audit artifact was produced by Quality Gates run 53148792172 against source commit 6fa83900f0313af35fa48f5cfe64749465ce18bd.

Structural result: 78 production files; 1,096 unique global names; no duplicate globals or parse errors; 379 file dependency edges; zero production SCCs and initializer cycles; 15 cross-module private call edges targeting 12 helpers; 48 dynamic-dispatch sites; 14 runners and 20 explicit source-file lists.

Next order:
1. M2-B — create module ownership map for all production files, with layer/domain, public API, allowed dependency, lock owner and operation/idempotency owner.
2. M2-C — reconcile QA files, suite entrypoints, 14 runner scripts and CI jobs; prove invocation and record test counts.
3. M2-D — refine analyzer built-in/lexical resolution and dynamic-dispatch classification with regression fixtures.
4. M2-E — final M2 review and dispositions for every remaining private edge and analyzer finding.
5. Only after M2-E, propose a bounded M3 module-decomposition scope.

Do not mechanically remove every private suffix. Preserve migration order, ScriptLock ownership, canonical operation/idempotency and recovery semantics. Runtime and release gates remain separate and unchanged.


## M2-B ownership proposal published (01.01.2027)

See docs/02_architecture/RC9_MODULE_OWNERSHIP_MAP_2027-01-01.md. It assigns proposed owners to all 78 production files and initial dispositions to all 15 private cross-module call edges.

M2-B remains PARTIAL until semantic review confirms module responsibilities, public contracts, ScriptLock ownership, operation/idempotency ownership and dynamic-dispatch/callback targets. Do not begin broad file moves. After owner review, proceed to M2-C QA/runner/workflow reconciliation, then M2-D analyzer precision and M2-E final audit.


### M2-B source review findings

The ownership map now includes source-level evidence. Setup owns orchestration while SchemaRegistry and MoneyCore retain migration implementation ownership; MoneyMigration is a separate backup-gated workflow. StockCore composes readiness services. Supply Correction private calls can remain internal to the bounded correction operation if ordering and retry safety remain covered.

A confirmed boundary defect is Order Workspace → private Order Workflow FIFO snapshot helper. Design a public application/projection facade before changing code. Preserve the existing snapshot refresh order and avoid duplicate refreshes. M2-B remains PARTIAL pending exhaustive lock/idempotency ownership and dynamic-dispatch/callback mapping.


### M2-B lock and migration review

The ownership map now records the source-level lock and migration review on integration HEAD 714d76bf667b33789874870b60abd4fdb92dd990. The outermost di3WithLock_ acquires ScriptLock and nested synchronous services reuse execution-local lock depth. FIFO rebuild is a caller-held-lock facade. Setup orchestrates migration sequence; SchemaRegistry/MoneyCore own implementations; MoneyMigration remains a separately confirmed, backup-gated workflow.

Do not change lock boundaries or migration facades until full mutating call graphs and operation/idempotency handlers are mapped. Next audit: callback/dynamic-dispatch mapping and complete mutation boundary inventory; then M2-C runner/workflow reconciliation.


### PackVariants review

The existing single/batch split is intentional and should be preserved: StockCore and ProductCatalog call a caller-held-lock single-item helper; SupplyDomain uses a caller-held-lock batch helper with operation-local snapshots and one append. Next step is focused tests and complete caller/retry audit, not a mechanical facade rewrite. Clarified M1 dynamic-dispatch count: only two hook-registry invocation sites; the other 46 findings are property checks/array pushes.


### PackVariants batch atomicity - priority raised

Before the broader PackVariants coverage work, validate a newly identified risk: a valid early request mutates caller-provided variant indexes before a later invalid request aborts the batch; durable append happens only after the loop. Required next steps: regression test proving snapshots stay unchanged on failed batch, same-snapshot retry test, and complete caller exception/reuse trace. If confirmed, stage local deltas, validate all, append once, then publish snapshot changes. No source fix is applied yet.
