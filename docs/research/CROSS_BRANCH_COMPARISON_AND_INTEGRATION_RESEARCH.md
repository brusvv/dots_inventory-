# Cross-branch comparison and integration research

**Date:** 2026-11-30  
**Repository:** `brusvv/dots_inventory-`  
**Target baseline:** `dev`  
**Purpose:** preserve the findings needed to integrate divergent inventory, supply, FIFO, order and safety work without blindly merging a historical branch.

> This is a research and planning record. It does not authorize a wholesale merge, branch deletion, production spreadsheet mutation, or Apps Script runtime operation.

## 1. Executive conclusion

The branch `feature/order-product-lifecycle-compare-preview` must **not** be labelled globally worse than `feature/supply-correction-dev-port`. The two branches contain different valuable work. Ahead/behind counts describe graph divergence, not code quality or feature value.

The best integration approach remains **module- and invariant-level selective porting onto current `dev`**:

- Keep `dev` as the structural and integration baseline.
- Preserve the supply-domain, receiving, full-edit and FIFO safety improvements found in `feature/supply-correction-dev-port`.
- Preserve the OperationExecutor locking/read-back hardening, order projection verification, and F-14/C-06 safety work found in `feature/order-product-lifecycle-compare-preview`.
- Reconcile overlapping Supply Correction implementation and tests with the existing Supply Correction port/retirement research record. Do not copy entire modules over current `dev` without examining the current implementation.
- Keep all source branches intact until the disposition matrix, exact-head CI and runtime acceptance gates are complete.

## 2. Scope and evidence standard

This record consolidates the latest cross-branch source inspection performed on 2026-11-30 and the earlier Supply Correction retirement audit already stored in this folder.

Evidence categories used here:

1. **Source-confirmed difference** — helper/guard/behavior was inspected in the branch file.
2. **Identical snapshot** — the compared files have the same blob SHA in the two feature branches.
3. **CI evidence reported by branch roadmap** — a roadmap records completed GitHub Actions results for a specified commit. This is not a new CI run performed by this audit.
4. **Runtime pending** — source/Node tests cannot establish behavior in a real Apps Script/Google Sheets environment.
5. **Needs revalidation** — branch refs and files can move; re-fetch exact SHAs before implementation.

No Apps Script project or live spreadsheet was accessed or changed as part of this source comparison. No runtime test was executed.

## 3. Branch graph facts and interpretation

The 2026-11-30 comparison snapshot previously recorded the following approximate relationship to `dev`:

| Branch | Commits ahead | Commits behind | Interpretation |
|---|---:|---:|---|
| `feature/supply-correction-dev-port` | 46 | 7 | Closer integration candidate; not automatically better in every module |
| `feature/order-product-lifecycle-compare-preview` | 316 | 158 | Much more divergent history; contains unique hardened behavior worth preserving |
| `feature/supply-correction-fifo-replay` | 337 | 236 | Historical source with unique supply work; already covered by separate retirement audit |
| `feature/supply-correction-dev-port-rebase` | 33 | 7 | Related port/rebase candidate; inspect exact current ref before use |

Earlier comparison output showed a newer common ancestor for the port branch than for compare-preview. Large divergence increases merge/review complexity, but does not prove that the branch's implementation is inferior.

**Important:** these are a dated snapshot, not immutable guarantees about the present branch heads. Re-fetch the current branch refs and run fresh comparisons immediately before creating an integration branch.

## 4. File-level findings: port branch vs compare-preview

### 4.1 Shared files confirmed identical

| File | Result | Meaning |
|---|---|---|
| `07_DI3_StockCore.gs` | Same blob SHA: `01be98c19cea31287bd2a5227dcc6e0bcb15d643` | No need to choose between these two snapshots for this file |
| `09_DI3_StockCoreTests.gs` | Same blob SHA: `37e7a3db57626f591f13c5c28ab9b152ff81bf92` | Same test snapshot in both feature branches |

This identity was established between the two feature branches only. It must not be interpreted as proof that either file is identical to current `dev`.

### 4.2 Stronger supply safety and form/receiving work in `feature/supply-correction-dev-port`

| File | Source-confirmed difference | Integration value |
|---|---|---|
| `11_DI3_SupplyDomain.gs` | Has `di3LoadSupplyFormLineSnapshot_()`; compare-preview snapshot lacks it | Reuses a consistent operation-local form/catalog snapshot and avoids repeated reads |
| `12_DI3_SupplyReceiving.gs` | Has `di3ValidateSupplyReceiptLineIdentities_()`; compare-preview snapshot lacks it | Validates receipt-line identity before warehouse movements are written; related idempotency/history guards also require reconciliation |
| `14_DI3_SupplyReceivingTests.gs` | Port snapshot is materially broader (190 lines vs 132 in compare-preview snapshot) | Preserve unique negative/regression coverage; compare assertions by behavior, not line count |
| `36_DI3_SupplyFullEdit.gs` | Port snapshot is broader (906 vs 749 lines) and includes additional snapshot/fingerprint/protection/recovery behavior | Candidate for selective transplant of proven full-edit safety and batched reads |
| `37_DI3_SupplyFullEditTests.gs` | Port snapshot is materially broader (390 vs 142 lines) | Preserve the unique regression coverage after checking for duplicates/current behavior |
| `24_DI3_IncrementalFifo.gs` | Port has `CORRECTION_TIE_BREAK_WATERMARK`; when a correction changes movement identity at the same effective/recorded watermark it returns `PRODUCT_REPLAY_REQUIRED` | Avoids unsafe incremental continuation when FIFO ordering is ambiguous |
| `58_DI3_SupplyCorrectionOperation.gs` | Port guards retry after partial StockLedger append: the unprocessed tail must match immutable correction payload and movement/product/sequence identity; foreign, duplicate or ambiguous movements are rejected | Prevents a retry from silently adopting unrelated or inconsistent ledger tail rows |

These are meaningful advantages in the port branch. They are not a reason to replace whole files without considering later fixes already present in `dev`.

### 4.3 Stronger operation journal and order projection verification in compare-preview

| File | Source-confirmed difference | Integration value |
|---|---|---|
| `27_DI3_OperationExecutor.gs` | compare-preview adds `di3ExecutePreparedOperationLocked_()` and `di3RecoverPreparedOperationsLocked_()`; the executor acquires ScriptLock, discards stale caller snapshots, rereads persisted operation by ID under lock, and checks uniqueness of operation ID/idempotency key and key ownership | Stronger serialization and durable-state validation at the operation boundary |
| `16_DI3_OrderWorkflow.gs` | Reads back `OrderCostSnapshots`, `V3_OrderItems` and `V3_Orders` projections after writes | Detects missing, duplicate, altered or incomplete financial projection rows rather than trusting a successful write call |
| `18_DI3_OrderTests.gs` | Adds negative tests for missing, duplicate and altered projection rows | Regression protection for projection read-back guarantees |
| `41_DI3_SystemSafetyUxTests.gs` | compare-preview snapshot is broader (911 vs 826 lines) and includes F-14 nested-lock coverage and C-06 marker-race regression | Preserve safety/locking invariants and test evidence |
| `57_DI3_SupplyCorrectionExecutionCoreTests.gs` | compare-preview snapshot is broader (1,215 vs 1,134 lines) | Reconcile additional SC execution scenarios with port-side tests; do not discard either suite by line count |

The OperationExecutor change is additive hardening, not evidence that the whole compare-preview branch should replace the port branch. The read-back checks in OrderWorkflow are similarly valuable and independent of the supply-specific improvements above.

### 4.4 C-06 marker race: exact caveat

The compare-preview C-06 helper `di3TmpC06IsMarkerActive_()` validates probe ID, token, timestamp, expiration and `release_requested_at_ms`. The intent is to prevent a race where Session A releases ScriptLock while its marker still exists, then Session B acquires the lock and incorrectly treats that stale marker as active.

The pure helper regression tests were reported as **5/5 PASS**.

Do not infer that the full runtime race has been accepted:
- the two-session ScriptLock runtime probe was not run;
- the full Apps Script quality gates on the exact latest C-06 patch were not confirmed in the earlier review;
- runtime acceptance remains pending until explicitly recorded against an exact commit and disposable spreadsheet/project.

## 5. CI and runtime evidence

The compare-preview roadmap recorded all three GitHub Actions workflows passing for the executor hardening commits `ebbaac7` and `42b210`. For `42b210`, the reported gate counts were:

| Suite | Reported result |
|---|---:|
| Syntax | 71/71 |
| FIFO / StockCore | 57/57 |
| Order domain | 27/27 |
| Supply Workspace UX | 17/17 |
| Supply domain / correction | 215/215 |
| SC-04 execution core subset | 46/46 |
| Historical supply | 12/12 |
| Catalog / order UX | 19/19 |
| System Safety UX | 40/40 |
| Warehouse dashboard | 11/11 |
| Finance schema | 4/4 |
| Snapshot auditor | 8/8 |

The later C-06 marker fix and regression were recorded under commits `056d79e` and `37b6bf0` on 2026-11-30. The pure helper tests reported 5/5 PASS. This record does not claim that all full quality gates passed on the exact latest C-06 HEAD.

**Runtime gates still pending** include:
- actual Apps Script execution of the two-session ScriptLock race;
- SC-01–SC-04 runtime acceptance and failure injection;
- F-06 recovery behavior;
- stock, FIFO, order allocation and financial invariants in a disposable restored workbook;
- any behavior that depends on Apps Script locking, Sheets persistence, triggers or UI execution context.

A passing Node/source test suite is not equivalent to runtime acceptance.

## 6. Integration disposition matrix

Use this matrix as the starting point for the implementation review. Revalidate each item against current `dev` before editing.

| Area | Preferred source/reference | Disposition | Required action |
|---|---|---|---|
| Repository structure, current APIs and release workflow | `dev` | Keep baseline | Do not replace the target structure with a divergent branch tree |
| StockCore source/tests | Either feature snapshot (identical between them) | Verify against dev | Compare exact current dev SHA; keep current dev if equivalent |
| Supply form/catalog snapshot | `supply-correction-dev-port` | Port selectively | Bring helper and its tests; confirm snapshot invalidation and ownership |
| Receipt line identity validation | `supply-correction-dev-port` | Port selectively | Preserve uniqueness/product/pack/count checks before stock mutation |
| Supply receiving idempotency/history | `supply-correction-dev-port` | Reconcile | Compare event matching and duplicate refresh behavior with current dev |
| Supply full edit | `supply-correction-dev-port` | Port selected invariants | Review source snapshot, fingerprints, ownership, protection and recovery one by one |
| FIFO correction tie-break watermark | `supply-correction-dev-port` | Port selectively | Keep deterministic replay fallback for ambiguous equal-watermark ordering |
| Partial StockLedger append retry guard | `supply-correction-dev-port` | Port selectively | Preserve strict immutable-tail matching and fail-closed behavior |
| OperationExecutor lock + persisted reread | `compare-preview` | Port selectively | Preserve lock boundary, fresh read, unique operation and idempotency checks |
| Order financial projection read-back | `compare-preview` | Port selectively | Port three-table read-back and negative tests; verify write/read schemas against dev |
| F-14 nested-lock tests | `compare-preview` | Port/reconcile | Preserve the invariant and run against current lock helpers |
| C-06 marker race fix | `compare-preview` | Port, runtime-gated | Port helper/tests; do not mark accepted until two-session runtime probe passes |
| Supply Correction engine and ORDER_RETURN revaluation | compare-preview selected implementation | Follow dedicated SC research | Use the separate Supply Correction port plan; no wholesale copy |
| SC execution tests | Both feature branches | Reconcile union | Identify unique cases and consolidate into one authoritative suite |
| Old `fifo-replay` audit/legacy materials | historical branch + existing research note | Classify individually | Preserve useful records or mark obsolete before branch retirement |

## 7. Recommended merge / integration sequence

### Phase 0 — freeze evidence

1. Re-fetch all relevant branch HEADs and record full SHAs:
   - `dev`
   - `feature/supply-correction-dev-port`
   - `feature/order-product-lifecycle-compare-preview`
   - `feature/supply-correction-fifo-replay`
   - `feature/supply-correction-dev-port-rebase`
2. Re-run pairwise compare against current `dev`; save merge bases, ahead/behind counts and changed-file lists.
3. Preserve the current source refs. Do not rename, force-push, merge or delete them during inventory.

### Phase 1 — per-file and per-invariant inventory

For each changed file, record:
- exact source branch + source SHA;
- exact current-dev SHA;
- behavior/invariant introduced;
- test(s) that prove it;
- dependency order;
- disposition: `PORT`, `ALREADY_PRESENT`, `SUPERSEDED`, `REJECT_WITH_REASON`, `DOC_ONLY`, or `UNRELATED`;
- whether CI and runtime evidence exist.

A file is not "already present" merely because the same feature name exists. Compare behavior and failure modes.

### Phase 2 — create an integration branch from current dev

Create a fresh branch only after Phase 0. Use the exact recorded current `dev` SHA as its base. Do not use the historical branch with the shortest ahead/behind count as a substitute for a clean baseline.

Suggested branch name: `integration/research-backed-branch-reconciliation`.

### Phase 3 — port in dependency order

1. shared schema/contracts and StockCore dependencies;
2. supply catalog/form snapshot and receipt identity guards;
3. receiving history/idempotency and full-edit invariants;
4. FIFO tie-break/replay safeguards and partial-append recovery;
5. OperationExecutor serialization and durable operation reread;
6. Order projection read-back and negative tests;
7. F-14/C-06 lock safety changes;
8. Supply Correction implementation and ORDER_RETURN revaluation per the separate SC plan;
9. consolidated runners, CI workflows and documentation.

Make small, reviewable commits by invariant or tightly coupled module group. Keep original tests and add port-specific regression cases. Avoid copying a whole test file if it would erase unique cases from the other branch.

### Phase 4 — test gates

For each port commit:
- syntax/lint;
- focused unit tests for the changed invariant;
- shared Quality Gates;
- package/release checks where relevant;
- exact-head status recorded with commit SHA and workflow run links.

After all ports:
- full regression suite;
- duplicate/overlap test inventory;
- verify all expected suites are in the canonical runner exactly once;
- inspect workflow branch filters and release packaging.

### Phase 5 — disposable runtime acceptance

Use a separate Apps Script project and a disposable restored spreadsheet. Never use the active/production workbook for failure injection.

Test at minimum:
- competing operations and stale snapshots;
- duplicate operation IDs/idempotency keys;
- two-session ScriptLock marker release/acquire race;
- order projection missing/duplicate/altered writes;
- supply receipt identity and partial append retry;
- equal-watermark FIFO correction requiring full product replay;
- full edit rollback/recovery;
- SC-01–SC-04, F-06 and ORDER_RETURN revaluation;
- stock quantity, lot allocation, cost and financial projection invariants after each scenario.

Record runtime evidence separately from CI evidence.

### Phase 6 — branch retirement

Only after all unique source and test behavior is either integrated or explicitly rejected:
- verify no open PR, workflow filter, release process, external reference or documentation depends on the branch;
- record final branch HEAD SHA and disposition;
- retain source refs until the integration branch has passed exact-head CI and runtime acceptance;
- delete/archive branches only as a separate, deliberate cleanup action.

## 8. Risks and non-goals

- **History size is not a quality score.** Do not use commit count or LOC as a proxy for correctness.
- **No whole-branch merge is recommended.** Large divergence and overlapping module histories make blind merge high-risk.
- **No whole-file overwrite by default.** Current `dev` may contain later fixes absent from both comparison snapshots.
- **Tests can also conflict.** The desired result is a union of meaningful regression cases, not a concatenation that duplicates suites or masks contradictory assumptions.
- **CI does not prove Apps Script runtime safety.** Locking, Sheets writes, retries and failure recovery require runtime checks.
- **Do not remove historical refs early.** The old branch is evidence until its unique contributions have a disposition.

## 9. Audit limitations

This record preserves the findings and test evidence available on 2026-11-30. It is not a fresh execution of every test. In particular:
- branch heads and file SHAs must be re-read before implementation;
- the 5/5 C-06 pure helper result is not a two-session runtime result;
- the full quality gates were not confirmed on the exact latest C-06 patch in this audit;
- no runtime acceptance, failure injection, production workbook test or branch deletion was performed.

## 10. Related research

- [Supply Correction — port plan and branch retirement audit](./SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md)
- [Repository research directory](./)

