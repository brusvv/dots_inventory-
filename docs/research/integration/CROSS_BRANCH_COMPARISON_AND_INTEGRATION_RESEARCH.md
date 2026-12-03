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

- [Supply Correction — port plan and branch retirement audit](SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md)
- [Repository research directory](./)



---

## Revalidation addendum — current branch heads and exact-source inventory (30 November 2026)

This addendum supersedes earlier branch-count snapshots in this report. It was prepared after the research document itself was committed to `dev`; therefore the target `dev` HEAD below includes that documentation commit.

### A. Frozen refs for this revalidation

| Branch | Exact HEAD SHA | Commit subject |
|---|---|---|
| `dev` | `b68804bae0472803ab3c808b699f3637835aca23` | docs(research): record cross-branch comparison and integration plan |
| `feature/supply-correction-dev-port` | `d616ad2865c4df8a4bee2fdf3b1d9d32dd802ef2` | Document correction retry tail recovery hardening |
| `feature/order-product-lifecycle-compare-preview` | `c147022bafd16c298576b286a6538c32204538fd` | docs: index hardened C06 ScriptLock probe |
| `feature/supply-correction-fifo-replay` | `96a73ac0b479a7d543f9387283521bf82641ba16` | Index archived Branch Selector development material |
| `feature/supply-correction-dev-port-rebase` | `7e0fc184191820f824cec383d9994450c2118743` | rebase port: add run_supply_domain_tests.js |

These are immutable SHAs for this addendum. Re-fetch before any future write because branch refs can move.

### B. Refreshed topology

All counts below use GitHub compare with `base=dev`, `head=<branch>`:

| Branch | Branch-only (ahead) | dev-only (behind) | Merge base |
|---|---:|---:|---|
| `feature/supply-correction-dev-port` | 46 | 15 | `bb89cf595e08be0744533e9c1a8d883d325f0370` |
| `feature/order-product-lifecycle-compare-preview` | 316 | 166 | `3d26c7a13dc64e480fc9dc54282eed3e67e1e51d` |
| `feature/supply-correction-fifo-replay` | 337 | 244 | `de241ca842922ea1b9225285af7fbd5a6e79e3ff` |
| `feature/supply-correction-dev-port-rebase` | 33 | 15 | `bb89cf595e08be0744533e9c1a8d883d325f0370` |

Pairwise comparison `base=feature/supply-correction-dev-port`, `head=feature/supply-correction-dev-port-rebase` reports the rebase branch as an ancestor of the port branch: **0 commits unique to rebase, 13 commits present only in port**, with the merge base equal to rebase HEAD `7e0fc184...`. No changed files were returned by that pairwise comparison. Thus rebase is not an independent candidate containing unique work; port is its strict continuation in the observed graph.

Pairwise comparison `base=feature/supply-correction-dev-port`, `head=feature/order-product-lifecycle-compare-preview` reports 316 commits on compare-preview not in port and 197 commits on port not in compare-preview, with common ancestor `3d26c7a13dc64e480fc9dc54282eed3e67e1e51d`. This confirms two separate divergent development lines, not sequential versions.

### C. Rechecked source blobs against current dev

The following SHA values were fetched directly from each named branch. They are stronger evidence than line counts or earlier notes.

| File | dev | port | compare-preview | Finding |
|---|---|---|---|---|
| `07_DI3_StockCore.gs` | `e886b536...` | `01be98c1...` | `01be98c1...` | Both feature branches share one modified StockCore snapshot; it is **not** identical to dev and needs a behavior-level review |
| `09_DI3_StockCoreTests.gs` | `62805676...` | `37e7a3db...` | `37e7a3db...` | Both feature branches share an expanded test snapshot; it is **not** identical to dev |
| `11_DI3_SupplyDomain.gs` | `6d8b0811...` | `63185050...` | `6d8b0811...` | The port-only line snapshot helper is absent from both dev and compare-preview |
| `12_DI3_SupplyReceiving.gs` | `6aab543d...` | `7bb9e670...` | `8d5aaa28...` | All three differ; port uniquely contains the inspected receipt-line identity validator |
| `24_DI3_IncrementalFifo.gs` | `ba986c3f...` | `27af5ef1...` | `bd70e8d6...` | Port uniquely adds the correction tie-break watermark fallback |
| `27_DI3_OperationExecutor.gs` | `b3165d30...` | `697ababa...` | `48b7f95f...` | Both feature branches add journal read-back/identity hardening; compare-preview adds the outer execution/recovery lock boundary |
| `36_DI3_SupplyFullEdit.gs` | `c0ba0cc6...` | `fc2f4cac...` | same as dev in the earlier inspected snapshot | Port adds lightweight audit snapshots, snapshot reuse and batched form-line handling |
| `37_DI3_SupplyFullEditTests.gs` | `d11680c0...` | `eb13d40e...` | not a port-specific source of truth | Port adds extensive tests for those behaviors |
| `16_DI3_OrderWorkflow.gs` | `676bf68a...` | unchanged in the inspected port snapshot | `8d37aca4...` | Compare-preview adds persisted projection read-back |
| `18_DI3_OrderTests.gs` | `01650f99...` | unchanged in the inspected port snapshot | `b5bd8e98...` | Compare-preview adds negative projection read-back tests |
| `41_DI3_SystemSafetyUxTests.gs` | `cb12713b...` | `cb12713b...` in the inspected snapshot | `47252df7...` | Dev already has baseline F-14/two-session lock tests; compare-preview adds C-06 marker-race regression cases |

Full SHAs for the inspected blobs are available from GitHub by fetching the corresponding path at the exact branch ref; abbreviated values above are for readability. Do not use abbreviated values as write preconditions.

### D. Corrected functional findings

#### D1. Changes already in dev — do not port them again

- `11_DI3_SupplyDomain.gs` in compare-preview is byte-identical to current dev. The form-line snapshot helper is a port-only addition.
- Current dev already has multiple `PRODUCT_REPLAY_REQUIRED` fallback reasons in Incremental FIFO (missing cache/state, backdated event, partially applied movement). The port's unique addition is the same-watermark correction identity case, `CORRECTION_TIE_BREAK_WATERMARK`; do not replace the entire FIFO module.
- Current dev already has F-14 tests for two-session ScriptLock contention and nested lock behavior. The compare-preview addition is narrower: an explicit marker-active predicate that treats `release_requested_at_ms` as inactive, with deterministic cases for fresh, release-requested, expired, wrong-ID and malformed markers.
- Current dev already has an operation executor with attempt journal, retry/recovery and durable status reread after uncertain writes. The feature branches add further journal write/read-back and duplicate identity defenses; compare-preview adds the public mutation lock boundary and persisted operation reread while holding that lock. The integration review must preserve the dev implementation's existing recovery semantics while adding the missing invariants.
- The previous report's statement that F-14 itself should be ported from compare-preview was too broad. Only the incremental C-06 marker-race behavior and its evidence are candidates.

#### D2. Supply-domain and receiving candidates from port

- `di3LoadSupplyFormLineSnapshot_()` in port creates a reusable catalog/form-line snapshot. It is called by form resolution and full-edit planning to avoid repeated reads and to keep validation/materialization based on one consistent snapshot.
- `di3ValidateSupplyReceiptLineIdentities_()` in port checks receipt line identity before stock mutation. This is a distinct correctness guard, not merely a performance optimization.
- Port's `36_DI3_SupplyFullEdit.gs` extends the read-only snapshot API with options to omit broad stock-audit reads while still verifying receipt payload when required. It also reuses the line snapshot, batches item identity resolution/projection and adds selective financial preview behavior. Its tests explicitly check that lightweight editor paths avoid unrelated stock audit reads while the public audit remains complete.
- These should be ported as discrete behaviors with their tests. Current dev full-edit source is not equivalent to port even though the same main flow exists.

#### D3. FIFO tie-break candidate from port

Port adds a `CORRECTION_TIE_BREAK_WATERMARK` condition that forces `PRODUCT_REPLAY_REQUIRED` when a correction changes movement identity at an equal effective/recorded watermark. The current dev and compare-preview snapshots lack this exact condition. This should be reviewed with the complete event ordering and ledger-sequence contract, then ported with a focused regression test.

#### D4. OperationExecutor candidates shared by both feature branches; extra lock boundary in compare-preview

Both port and compare-preview contain:
- `di3NormalizeOperationJournalValue_()` and `di3AssertOperationJournalValues_()` to verify persisted journal values;
- read-back checks for operation payload, operation row and attempt journal writes;
- stronger duplicate idempotency-key / operation identity checks during registration and stale-attempt reconciliation.

Compare-preview additionally contains:
- `di3ExecutePreparedOperationLocked_()`;
- `di3RecoverPreparedOperationsLocked_()`;
- a public `di3ExecutePreparedOperation_()` wrapper that acquires `di3WithLock_()`, rereads the durable operation by ID inside the lock, requires one matching operation and verifies that the idempotency key maps uniquely back to that operation;
- corresponding lock-wrapped recovery and duplicate/missing identity guards.

Current dev's `27_DI3_OperationExecutor.gs` does not contain the journal read-back helpers or this outer lock/reread boundary. Port is therefore not a complete substitute for compare-preview on this module; the intended result is a functional union adapted to dev.

#### D5. Order projection read-back from compare-preview

Compare-preview's `16_DI3_OrderWorkflow.gs` verifies persisted rows after writes to:
- `OrderCostSnapshots`;
- `V3_OrderItems`;
- `V3_Orders`.

The verifier rejects missing, duplicate/empty, or altered projection rows. `18_DI3_OrderTests.gs` includes corresponding negative tests. The inspected current dev and port snapshots do not contain this verifier. Port this behavior and its tests without replacing the complete order workflow.

#### D6. F-14/C-06 correction

Current dev's `41_DI3_SystemSafetyUxTests.gs` already contains F-14 coverage for the two-session ScriptLock probe. Compare-preview adds five deterministic tests around `di3TmpC06IsMarkerActive_()`, and its `runtime/probes/DI3_C06_LOCK_CONTENTION_PROBE.gs` calls that predicate when checking a marker. The probe file is absent at that path in dev.

The C-06 change is a genuine incremental improvement, but it does not mean the underlying F-14 probe concept is missing from dev. Port only the missing marker-race fix, probe update and regression tests.

#### D7. Shared StockCore changes

The port and compare-preview branches have byte-identical `07_DI3_StockCore.gs` and `09_DI3_StockCoreTests.gs` snapshots, and both differ from dev. Treat this as a **shared feature-branch candidate**. It was not yet decomposed function-by-function in this revalidation, so disposition remains INVESTIGATE until the exact StockCore behavior and its dependency/test impact are recorded.

### E. Test runner and CI workflow findings

- `tools/run_supply_domain_tests.js` is byte-identical in port and compare-preview (blob SHA `5e1df72b98bcd23bd5e0252c2aa21b59fc0e36ba`) and absent from current dev.
- The runner loads all `.gs` modules and runs 11 suites: catalog/supply, receiving, historical supply, full edit, SC source audit, SC relations, FIFO preview, FIFO integration, execution core, pack variants and supply workspace UX.
- Current dev's `.github/workflows/quality-gates.yml` has the current broad branch filters (`dev`, `main`, feature/fix/release/hotfix/test patterns) and PR targets `dev`/ `main`, but does not invoke `run_supply_domain_tests.js`.
- Compare-preview's quality-gates workflow invokes that runner, but its push and PR branch filters are tied to the older branch model (`main`, compare-preview and an old feature target). Do **not** replace dev's workflow with that file.
- Integration action: add the supply-domain runner step to the current dev workflow after checking suite overlap and ensuring each test suite runs exactly once. Preserve current dev branch filters and all existing gate steps.

### F. Exact-HEAD CI evidence rechecked

| Branch / commit | Exact-head workflow evidence | Result |
|---|---|---|
| dev `b68804ba...` | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46473365133), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46473365134) | Both PASS; no Quality Gates run for this docs-only HEAD |
| port `d616ad28...` | [Quality Gates](https://github.com/brusvv/dots_inventory-/actions/runs/46375860748), [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46375860609), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46375860623) | All three PASS |
| compare-preview `c147022b...` | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46375021270), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46375021446) | Both PASS; docs-only HEAD did not trigger Quality Gates |
| compare-preview C-06 regression source commit `37b6bf0f...` | [Quality Gates](https://github.com/brusvv/dots_inventory-/actions/runs/46374890995), [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46374890755), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46374890814) | All three PASS on the exact source/test commit |
| compare-preview C-06 fix commit `056d79e3...` | [Quality Gates](https://github.com/brusvv/dots_inventory-/actions/runs/46374884368), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46374884352) | Both PASS; no Release Pipeline run returned for this SHA |
| port-rebase `7e0fc184...` | [Quality Gates](https://github.com/brusvv/dots_inventory-/actions/runs/46371354612), [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46371354611), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46371354666) | Quality Gates and Release Pipeline FAILED; Package PASS. This is an older ancestor of port, whose later exact HEAD passes all three |
| fifo-replay `96a73ac0...` | No workflow runs returned for this exact SHA | No exact-head CI evidence |

CI is source/build evidence only. No live Apps Script runtime acceptance is implied by these results.

### G. Updated integration disposition

| Item | Disposition | Next action |
|---|---|---|
| Current dev structure and CI branch filters | KEEP | Use as target baseline |
| Port-only supply line snapshot helper | PORT | Port helper + call sites + tests |
| Port-only receipt identity validation | PORT | Port guard + negative tests |
| Port full-edit lightweight snapshots/batched item projection | PORT | Reconcile function-by-function and preserve current dev guards |
| Port FIFO correction tie-break watermark | PORT / INVESTIGATE | Verify ordering contract; add regression then port |
| Shared feature-branch StockCore + tests | INVESTIGATE | Decompose actual behavioral changes against dev |
| Operation journal read-back and duplicate identity checks | MERGE | Take common feature behavior from port/preview; preserve dev retry/recovery behavior |
| Compare-preview executor lock + durable reread boundary | PORT | Add to reconciled OperationExecutor implementation |
| Compare-preview order projection read-back + tests | PORT | Add to current OrderWorkflow |
| Compare-preview C-06 marker race predicate/probe/tests | PORT / RUNTIME-GATED | Port source regression; runtime probe remains required |
| Shared SC engine and ORDER_RETURN revaluation | FOLLOW SC PLAN | Use the separate Supply Correction port/retirement record |
| Shared supply-domain test runner | PORT | Add to dev workflow without changing current trigger filters |
| Compare-preview root-level roadmap/checklist/module-index files | DOC REVIEW | Reconcile content into current nested docs; do not overwrite current docs wholesale |
| Port-rebase branch | NO UNIQUE WORK | It is an ancestor of port; retain only until refs/PRs/automation are checked |
| fifo-replay branch | RETAIN | Existing retirement audit still has unresolved unique files and branch-reference checks |

### H. Updated safe next step

The source inventory is now sufficiently precise to begin a **review-only function-level diff pass**, but not yet to create or populate an integration branch. Remaining review items before the first source port:

1. Decompose the shared StockCore diff (07/09) against dev.
2. Review exact changed hunks in SupplyReceiving and OperationExecutor, including call sites and schema assumptions.
3. Reconcile test suite overlap and workflow invocation.
4. Review the current docs structure and decide where each branch-only document belongs.
5. Produce a final file/function disposition matrix with all items classified; then create a fresh integration branch from the latest dev SHA.

No source branch was modified, no branch was deleted, no PR was merged, and no Apps Script runtime probe or spreadsheet mutation was performed during this revalidation.


**Documentation-only follow-up after the frozen comparison:** the report and its navigation links were committed to `dev` in subsequent documentation commits; the latest observed `dev` HEAD is `adf2ba8403a00e8e658471c33cb9824e26d4cefb`. These follow-up commits update research indexes only and do not alter the production source snapshot used for the topology and source-blob comparisons above. The ahead/behind figures in section B intentionally remain tied to the frozen comparison baseline `b68804bae0472803ab3c808b699f3637835aca23`, not recalculated against this later docs-only HEAD.


---

## StockCore and supply UX follow-up — shared feature-branch behavior

A further function/test inventory was completed after the preceding addendum. This resolves the earlier INVESTIGATE status for the shared StockCore snapshot into a concrete set of port candidates, while retaining a dependency gate.

### 1. Shared StockCore source delta (07/09)

The feature branches `feature/supply-correction-dev-port` and `feature/order-product-lifecycle-compare-preview` have identical blobs for:
- `07_DI3_StockCore.gs`: `01be98c19cea31287bd2a5227dcc6e0bcb15d643`;
- `09_DI3_StockCoreTests.gs`: `37e7a3db57626f591f13c5c28ab9b152ff81bf92`.

Current dev has different blobs:
- `07_DI3_StockCore.gs`: `e886b53600a97b60dd320dc1253227555e69e481`;
- `09_DI3_StockCoreTests.gs`: `62805676cb29c83b39f553ee5b87b25ca395198a`.

The feature-branch change is not merely an extra test helper. The inspected diff adds the following behavior to StockCore:

1. **Correction-aware ordering identity.** FIFO replay events and lots carry root ordering identities (`fifo_order_movement_id`, `fifo_order_lot_id`) and use shared event/lot comparators rather than sorting only by replacement IDs. This preserves original source ordering for replacement receipt movements/lots when timestamps tie.
2. **Correction-aware valuation reads.** Product valuation, movement FIFO cost, inventory valuation summary, warehouse dashboard and FIFO valuation history consult the effective Supply Correction map, assert that the FIFO projection is current, filter superseded lots/movements and overlay revalued ORDER_RETURN lots.
3. **Correction-aware pending-operation guard.** `SUPPLY_CORRECTION` is added to the stock operation types whose pending/retryable/quarantined states block valuation reads.
4. **Operation status durability.** `di3SetOperationStatus_` reads back the complete status envelope after writing and fails closed if the persisted row differs. A successful `setValues()` acknowledgement alone is not treated as durable commit evidence.
5. **FIFO run status durability.** `di3UpdateFifoRunStatus_` reads back the run status envelope and raises an integrity error if the transition was not persisted as expected.
6. **Root-identity propagation through FIFO history.** Historical FIFO reconstruction carries the original lot ordering key and uses the shared comparator.

The 11 test cases present in the feature-branch `09_DI3_StockCoreTests.gs` but absent from current dev are:

- non-operation FIFO run can resume after cursor advance when the new tail is empty;
- FifoProductState upsert verifies read-back and retries a missing update;
- FIFO replay projection read-back rejects acknowledged but missing allocation and lot writes;
- pending PRODUCT replay restores correction-aware FIFO ordering and return-lot valuation;
- FIFO ledger cursor write is read-back verified before replay can advance;
- FIFO run status transition is read-back verified before run is treated as committed;
- FIFO replay event append is read-back verified before the stage advances;
- FIFO replay refuses COMMITTED event until active allocation and lot fingerprints match;
- FIFO run creation fails closed when the appended run record is not persisted;
- incremental FIFO tail sorts replacement lots by original root identity;
- incremental tail consumes a revalued ORDER_RETURN lot at corrected cost.

**Disposition:** PORT the shared StockCore behavior and its 11 regression cases as a coherent dependency group, not as an isolated replacement of file 07. The correction-aware valuation paths depend on the Supply Correction effective-map/revaluation/order-alias helpers in modules 48–61. Therefore the production port must either bring those helpers in the same dependency block or retain explicit fail-closed guards until the SC implementation is integrated. Do not deploy a partially wired StockCore that references unavailable correction helpers.

### 2. Additional port-only supply and catalog work

The follow-up function/test-name inventory established these additions in port relative to dev and compare-preview:

| File | Port-only helpers/tests | Behavior |
|---|---|---|
| `03_DI3_PackVariants.gs` | `di3GetOrCreatePackVariants_()` | Batch-resolves several pack variants using one product read, one variant-index read and at most one append; validates active product/variant identities |
| `12_DI3_SupplyReceiving.gs` | `di3SupplyStatusHistoryEventMatches_()`; `di3ValidateSupplyReceiptLineIdentities_()` | Status-history idempotency is scoped to the exact transition event; receipt boundary rejects missing/duplicate item IDs, missing product/variant IDs, invalid pack quantities and duplicate product/variant pairs |
| `13_DI3_CatalogAndSupplyTests.gs` | 9 additional test cases | Covers batch pack-variant resolution, inactive IDs, read-only product option indexing, batched status summaries, reused validation indexes and form-line snapshot reuse |
| `14_DI3_SupplyReceivingTests.gs` | 5 additional test cases | Covers exact transition idempotency, receipt identity validation, unchanged validation reuse and duplicate UI refresh prevention |

The test names in `13` are:
- batch pack variant resolver appends missing variants in one write and reuses IDs;
- batch pack variant resolver rejects inactive products and variants;
- read-only product option index does not allocate public product codes;
- ordinary supply financial preview resolves catalogue in read-only mode;
- supply selector summary uses one multi-key status lookup and de-duplicates IDs;
- draft supply summary uses one multi-key status lookup and keeps canonical labels;
- supply validation refresh reuses the supplied product index and one supply summary;
- draft save does not rebuild unchanged product and numeric validations;
- supply form line snapshot is reused across validation and pack materialization.

The five additional `14` tests are:
- status history idempotency is scoped to the exact transition event;
- receipt boundary revalidates unique product/pack pairs and integer pack counts;
- supply status and receipt paths do not rebuild unchanged product/money validations;
- register transition clears the refreshed row by supply_id and avoids a second full refresh;
- form stage action does not refresh the date panel a second time after a successful transition.

These are not all pure performance tweaks. The receipt-line and transition-history checks protect persisted identity and idempotency. The batched pack resolver and form snapshot are efficiency/consistency improvements with their own active/inactive identity constraints.

### 3. Refined integration ordering

The previous phase list should be read with this dependency refinement:

1. Port the common StockCore read-back and FIFO identity logic together with the Supply Correction helpers it calls, or keep those call sites explicitly gated until the helpers are present.
2. Port pack-variant batch resolution and catalog/form indexes.
3. Port the supply form-line snapshot and full-edit batching/read-only snapshot behavior.
4. Port receiving exact-transition idempotency and receipt-line identity validation.
5. Port correction tie-break watermark fallback and partial-append retry guards, with tests.
6. Reconcile OperationExecutor journal read-back and lock boundary.
7. Port order projection read-back and C-06 marker-race regression.
8. Add the consolidated supply-domain runner to the current dev quality-gates workflow without replacing its branch filters or existing suites.

This sequence preserves the key fact that the StockCore files are shared by both feature branches, while the pack/supply/full-edit guards are largely port-specific and the order/executor-lock/C-06 work is compare-preview-specific or additive.


---

## Existing integration PR discovery — PR #17

The repository already has an integration candidate. This changes the earlier suggested next step: **do not create a second integration branch yet**.

### PR #17 current state

- PR: [#17 — Port Supply Correction and supply hardening to dev](https://github.com/brusvv/dots_inventory-/pull/17)
- State: **OPEN / DRAFT**, not merged.
- Base: `dev`; base SHA when PR was opened: `bb89cf595e08be0744533e9c1a8d883d325f0370`.
- Head: `feature/supply-correction-dev-port`; exact head SHA: `d616ad2865c4df8a4bee2fdf3b1d9d32dd802ef2`.
- Diff: 46 commits, 35 files, 9,640 additions and 291 deletions.
- Exact-head CI: Quality Gates, Release Pipeline and Package all PASS (links in section F).
- The current dev is 15 commits ahead of the PR's historical base. Comparing `bb89cf...` to the frozen dev snapshot `b68804...` shows that those 15 commits are documentation-only: root README, branch workflow/playbooks, history indexes, and Apps Script architecture research docs. No application source or workflow file changed in that 15-commit interval.

The PR description says it ports SC modules 48–61, ORDER_RETURN two-pass revaluation, correction-aware schema/StockCore/FIFO/OperationExecutor integration and the consolidated supply-domain runner from compare-preview; it preserves batch pack variants, supply snapshots, receipt identity/history guards, full-edit improvements and tests from fifo-replay; and it adds the FIFO tie-break watermark and partial-ledger-append retry hardening.

### Review history and source-level fix

PR #17 has two owner-authored COMMENTED review entries recording a real FIFO ordering issue and its fix:

1. The first review identified that the full replay comparator used root movement identity, while the incremental tail watermark still compared the physical replacement movement ID. With equal effective/recorded timestamps, the incremental path could disagree with full replay.
2. The follow-up records the fix: when a correction replacement is the current watermark and an incoming tail event has the same effective and recorded timestamps, the planner returns `PRODUCT_REPLAY_REQUIRED` with `CORRECTION_TIE_BREAK_WATERMARK`. A focused regression was added.

The follow-up review recorded all three workflows passing on the fix commit `736a6d62cd828f2815b667bd9b275bf89a7901c5`. The current PR head is later and independently has all three workflows passing. This closes the recorded source-level review issue; it does not close runtime acceptance.

### PR #17 coverage gap relative to compare-preview

The current PR #17 changed-file list includes the port branch's 35 files. It does **not** include the compare-preview-only order projection read-back additions in `16_DI3_OrderWorkflow.gs` / `18_DI3_OrderTests.gs`, nor the compare-preview OperationExecutor outer lock/durable reread additions, nor the updated C-06 marker-race runtime probe and its extra tests. These remain candidates from this research and should not be assumed included merely because PR #17's description says it ported OperationExecutor integration.

### Updated recommendation

- Keep PR #17 **Draft**. Do not merge it yet.
- Treat `feature/supply-correction-dev-port` / PR #17 as the existing integration candidate, not as a reason to create a duplicate migration branch.
- Before any merge decision, reconcile the remaining compare-preview improvements: OperationExecutor lock boundary, order projection read-back, and C-06 marker-race probe/tests. Determine whether to add them to the PR #17 branch or deliver a separate focused PR into dev.
- Refresh the PR base/head and workflow status immediately before implementation. The 15 commits between the PR's original base and the frozen dev snapshot are docs-only, but later dev commits may change that.
- Complete disposable Apps Script/workbook runtime acceptance before closing the Draft gate or merging mutation-capable Supply Correction code.

No PR metadata, branch ref or source file was modified during this PR discovery.


---

## Probe-path and shared receiving/period-guard correction

A final path-aware check corrected two details in the earlier C-06 and SupplyReceiving summaries.

### 1. C-06 probe is already in dev, under the active probe lifecycle folder

The current dev probe is:

`runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs`

Blob SHA: `f2dd1d5a0f95406afa24d1898fc47e52f51fddfc`.

It already writes `release_requested_at_ms` in Session A's `finally` block, but Session B currently decides marker activity using only the marker's age. Therefore a release-requested marker can still be misclassified as active during the short interval between writing the release request and removing the marker.

The compare-preview change adds `di3TmpC06IsMarkerActive_()` and uses it from Session B. However, compare-preview stores that probe at the older root path `runtime/probes/DI3_C06_LOCK_CONTENTION_PROBE.gs`. The current repository lifecycle uses `runtime/probes/active/`.

**Correct port:** transplant the helper and call site into the existing dev file at `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs`. Do not add a second root-level probe or move the active probe back to the old layout. Preserve the active probe's current documentation and safety contract.

### 2. F-14 test coverage: distinguish the three layers

- Current dev already has a structural test for the two-session ScriptLock probe and its no-business-data-touch boundary.
- Current dev does **not** contain the compare-preview test named `F-14 ScriptLock helper serializes nested work, flushes before release and releases after errors`. That deterministic test is an additional regression candidate; the underlying `di3WithLock_()` implementation is already part of the current code path.
- Compare-preview also adds five deterministic tests for `di3TmpC06IsMarkerActive_()`; these belong with the active-probe path correction above.

The earlier phrase suggesting that nested-lock behavior was already tested in dev was too broad. Only the two-session probe structural test was confirmed in dev.

### 3. SupplyReceiving and PeriodGuard shared additions already carried by PR #17

The current port branch `12_DI3_SupplyReceiving.gs` includes both port-specific guards and retry-safe register refresh behavior:

- `di3SupplyStatusHistoryEventMatches_()` and `di3ValidateSupplyReceiptLineIdentities_()` are port-only additions.
- The retry-safe register refresh logic is present in port and compare-preview: preserve the first row for a duplicate `supply_id` while a retry may see old and new rows, write the complete target projection before clearing stale trailing rows, then clear the stale tail. This behavior is absent from the inspected dev snapshot.
- Both feature branches also include `SUPPLY_CORRECTION` in batch recovery and expose the correction recovery result.
- Both feature branches add `SUPPLY_CORRECTION` to PeriodGuard's blocking operation types via `di3GetPeriodCloseBlockingOperationTypes_()`; current dev lacks this helper/type.

Thus PR #17 already carries these shared changes. They should not be re-ported from compare-preview. Keep them in the PR #17 integration review and preserve the port-only identity/history checks alongside them.

### 4. Corrected C-06 and F-14 disposition

| Item | Current dev | Feature addition | Disposition |
|---|---|---|---|
| Two-session probe concept and structural test | Present | Existing base | KEEP |
| Active C-06 probe | Present under `runtime/probes/active/`, but has age-only marker test | Compare-preview adds release-request-aware predicate | PORT into existing active path |
| Deterministic marker predicate cases | Absent | 5 tests in compare-preview | PORT |
| Nested lock/flush/error-release regression | Not found in dev | 1 test in compare-preview | PORT test; preserve current lock implementation unless source diff shows otherwise |
| Batch recovery of `SUPPLY_CORRECTION` | Absent | Shared in port and compare-preview | Already included in PR #17 |


---

## Quality Gates runner overlap audit — PR #17 follow-up

The current port-branch workflow keeps the correct current dev branch filters and adds a call to `node tools/run_supply_domain_tests.js`. The workflow itself is structurally based on dev and should be preserved. However, the new runner duplicates several suites already invoked by the existing workflow.

### Confirmed duplicate suite calls

`run_supply_domain_tests.js` currently invokes 11 suites:

- `di3RunCatalogAndSupplyUnitTests`
- `di3RunSupplyReceivingUnitTests`
- `di3RunHistoricalSupplyUnitTests`
- `di3RunSupplyFullEditUnitTests`
- six Supply Correction suites (source audit, relations, FIFO preview, FIFO integration, execution core, pack variants)
- `di3RunSupplyWorkspaceUxUnitTests`

The current dev workflow already invokes:
- `run_core_domain_tests.js`, which runs Catalog and Supply, Supply Receiving and Supply Full Edit (as well as Core Foundation);
- `run_historical_supply_tests.js`, which runs Historical Supply;
- `run_supply_workspace_ux_tests.js`, which runs Supply Workspace UX.

Therefore **five of the eleven suites are executed twice** by the current PR #17 Quality Gates workflow. The overlap is exact, not inferred from filenames.

### Recommended correction before merge

Do not remove the existing dev runners wholesale: they also cover non-duplicated suites such as Core Foundation. Instead:

1. Create a dedicated `tools/run_supply_correction_tests.js` that loads the Apps Script sources and invokes only the six unique Supply Correction suites.
2. Keep the existing core, historical-supply and workspace-UX workflow steps unchanged.
3. Replace the `run_supply_domain_tests.js` workflow step with the SC-only runner.
4. Keep `run_supply_domain_tests.js` only if a broader local convenience runner is still wanted; document that it overlaps existing individual runners and is not the CI entry point.
5. Verify the canonical Quality Gates runner list has each test suite exactly once, then rerun all three workflows on the exact PR head.

This is a non-blocking test duplication rather than a failing CI result, but it should be corrected before PR #17 is promoted from Draft.


---

## PR #17 vs compare-preview — final function-level reconciliation (30 November 2026)

This section supersedes any broad wording that treated the entire OperationExecutor or F-14 area as absent from PR #17. The comparison below is based on the exact frozen heads:
- PR #17 head `d616ad2865c4df8a4bee2fdf3b1d9d32dd802ef2`;
- compare-preview head `c147022bafd16c298576b286a6538c32204538fd`;
- dev source baseline `b68804bae0472803ab3c808b699f3637835aca23`.

PR #17 remains OPEN / DRAFT on `dev`; its head was unchanged at the time of this check.

### 1. Path-level diff reconciliation

Comparing compare-preview against the frozen dev baseline returns 34 changed paths. PR #17 changes 35 paths. Most of the application source paths overlap, but identical paths do not imply identical implementations.

**Compare-preview paths not listed in PR #17's changed-file set:**

| Path | Type | Decision |
|---|---|---|
| `README.md` | Documentation | Do not blindly port; reconcile only if it contains user-facing setup instructions absent from current PR README |
| `docs/RC9_WORK_PLAN_CHECKLIST.md` | Planning | Review against current dev checklist; avoid replacing newer project plan |
| `docs/ROADMAP_AND_STATUS.md` | Planning/status | Do not overwrite the PR's current port/retirement record |
| `docs/SOURCE_MODULE_INDEX.md` | Index | Compare module numbering and regenerate/reconcile after final source set |
| `runtime/probes/DI3_C06_LOCK_CONTENTION_PROBE.gs` | Runtime probe | Adapt the C-06 marker predicate into dev's active probe path; do not add this old root path |
| `src/apps_script/16_DI3_OrderWorkflow.gs` | Source | Port order projection read-back helper and three call sites |
| `src/apps_script/18_DI3_OrderTests.gs` | Tests | Port missing/duplicate/altered projection regression |

PR #17 contains eight paths not changed relative to dev by compare-preview, including the port-only catalog/supply/full-edit modules and the current branch-retirement plan. These are valid port additions and must remain.

The three substantial Supply Correction design/runbook documents from compare-preview are **already included in PR #17**:
- `docs/research/integration/SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md`;
- `docs/research/integration/SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md`;
- `docs/research/integration/ORDER_RETURN_LOT_COST_REVALUATION_DESIGN.md`.

The PR's runtime acceptance runbook has already been updated to reference modules `48–61` and includes subsequent recovery-hardening evidence. Keep that version. The implementation spec and ORDER_RETURN design still identify `feature/order-product-lifecycle-compare-preview` as their branch metadata; update this provenance to the integrated PR branch/current source commit before final promotion, without changing their technical decisions. The runbook's status remains NOT RUN and its safety gate remains authoritative.

### 2. OperationExecutor: what PR #17 already has vs what compare-preview adds

The exact `27_DI3_OperationExecutor.gs` comparison shows that PR #17 already carries the common journal hardening:
- Date-normalized complete journal-row comparisons;
- immutable OperationPayloads read-back and payload-hash verification before publishing PREPARED;
- unique OperationPayloads lookup;
- Operations registration read-back;
- duplicate idempotency-key rejection during registration;
- OperationAttempts start/finish read-back;
- durable audit-row verification before manual quarantine release.

Do not re-port these shared changes.

Compare-preview adds a distinct second layer that is not present in the PR #17 version:

1. **Public execution lock boundary.** `di3ExecutePreparedOperation_()` acquires `di3WithLock_()`, rereads the operation by immutable ID while locked, requires exactly one row, verifies the idempotency key resolves uniquely to that same operation, discards the caller's stale row snapshot, then delegates to `di3ExecutePreparedOperationLocked_()`.
2. **Recovery lock boundary.** `di3RecoverPreparedOperations_()` acquires the same lock and delegates to `di3RecoverPreparedOperationsLocked_()`. The current dev `di3WithLock_()` already supports nested calls through `DI3_SCRIPT_LOCK_DEPTH_`; do not replace that helper.
3. **Stale-attempt identity reconciliation.** The compare-preview version groups Operations by both `operation_id` and `idempotency_key`, groups incomplete attempts by operation, and blocks ambiguous operation IDs, duplicate idempotency keys, duplicate attempt IDs, multiple incomplete attempts, and malformed attempt envelopes rather than selecting the first matching row.
4. **Recovery guard even without a stale attempt.** Before running a pending operation, the locked recovery path counts operation IDs and idempotency keys across Operations and blocks missing or duplicate identities.
5. **Manual quarantine-release guard.** It requires exactly one operation row, unique nonempty attempt IDs, a noncolliding review ID, and a persisted/read-back-verified review row before changing operation status.

**Regression coverage:** compare-preview's `57_DI3_SupplyCorrectionExecutionCoreTests.gs` contains four additional tests absent from the PR #17 snapshot:
- stale recovery refuses duplicate operation IDs, duplicate idempotency keys, multiple incomplete attempts and duplicate attempt IDs;
- executor locks and reloads the unique durable row instead of trusting a stale caller snapshot;
- executor blocks duplicate operation IDs and idempotency keys before invoking a handler;
- operation recovery blocks duplicate IDs and duplicate idempotency keys even without incomplete attempts.

These are valuable additions to PR #17. Port them together with the corresponding executor changes. Keep the existing port-only tests and reconcile fixtures so all failure modes remain covered.

### 3. Lock helper: implementation already exists in dev

Current dev's `00_DI3_SchemaRegistry.gs` already defines `di3WithLock_()` with:
- ScriptLock acquisition and a 20-second timeout;
- nested-call reuse through `DI3_SCRIPT_LOCK_DEPTH_`;
- SpreadsheetApp.flush() before releasing the outer lock;
- lock-depth reset and release in the error path;
- propagation of callback, flush and release errors.

Compare-preview does not introduce this implementation. It adds a deterministic regression in `41_DI3_SystemSafetyUxTests.gs` that verifies nested calls reuse one lock, flush occurs before release, callback exceptions still flush/release, and failed acquisition never invokes the callback. Current dev has the two-session probe structural test but not this nested-lock regression. Port the test, not a second copy of the helper.

### 4. Order projection read-back: exact insertion points

Compare-preview adds `di3NormalizeOrderProjectionRow_()` and `di3AssertOrderProjectionRowsPersisted_()` to `16_DI3_OrderWorkflow.gs`. The assertion:
- requires nonempty unique expected keys;
- rereads rows by the key column;
- rejects duplicate/empty actual rows;
- compares the complete persisted row with the expected row after Date normalization;
- fails closed when any expected row is missing or altered.

It is invoked immediately after:
1. appending immutable `OrderCostSnapshots`;
2. updating `V3_OrderItems` FIFO cost projections;
3. updating `V3_Orders` financial projections.

The one additional `18_DI3_OrderTests.gs` test exercises valid read-back and missing, duplicate and altered rows. Current dev and PR #17 do not have this helper/call-site set. Port both files' focused changes; do not replace the rest of the order workflow.

### 5. C-06 and F-14: precise source/test delta

Current dev already has the production `di3WithLock_()` implementation and the active two-session probe at `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs`. It also has a structural test for the two-session probe.

Compare-preview adds:
- `di3TmpC06IsMarkerActive_()`, which treats a marker with `release_requested_at_ms` as inactive and validates probe ID, token, timestamp and expiry;
- five deterministic marker-predicate cases;
- a call to that helper in the contender session;
- one deterministic nested-lock/flush/error-release test.

Port the helper/call/tests into the current active probe/test locations. Do not copy the compare-preview root-level probe path. The current dev helper itself should remain unchanged unless the focused test exposes a defect.

### 6. Quality Gates runner: exact suite list

PR #17's `tools/run_supply_domain_tests.js` invokes 11 suites. Five duplicate existing workflow calls:
- Catalog and Supply;
- Supply Receiving;
- Supply Full Edit;
- Historical Supply;
- Supply Workspace UX.

The six unique Supply Correction suites are:
- `di3RunSupplyCorrectionUnitTests`;
- `di3RunSupplyCorrectionRelationUnitTests`;
- `di3RunSupplyCorrectionFifoPreviewTests`;
- `di3RunSupplyCorrectionFifoIntegrationTests`;
- `di3RunSupplyCorrectionExecutionCoreTests`;
- `di3RunSupplyCorrectionPackVariantTests`.

Create a dedicated SC-only runner using the same complete-source loading and deterministic Utilities setup as the existing runner. In the PR workflow, replace only the broad runner invocation with the SC-only runner; keep all existing dev runners and branch filters. The broad runner can remain available for local all-in-one use, but should not be the CI step while it duplicates suites.

### 7. Updated exact integration checklist

| Area | Already in PR #17 | Still needed from compare-preview | Acceptance |
|---|---|---|---|
| Supply Correction modules 48–61 and two-pass ORDER_RETURN revaluation | Yes | None at module level | Source CI + disposable-workbook runtime gate |
| StockCore 07/09 and root FIFO ordering aliases | Yes | Review only for regression; no duplicate port | Preserve all existing tests |
| Supply/receiving/full-edit/catalog hardening | Yes | None; compare-preview does not supersede port-specific work | Keep port-specific guards/tests |
| PeriodGuard SUPPLY_CORRECTION blocking | Yes | None | Existing SC tests |
| OperationExecutor common journal read-back | Yes | None | Preserve current port tests |
| OperationExecutor unique durable reread + lock wrappers | No | Port code and four SC executor/recovery tests | SC test runner + full CI |
| OperationExecutor stale identity and manual requeue hardening | Partial | Port missing duplicate idempotency-key and some strict recovery/requeue guards | SC test runner + failure fixtures |
| Order projection read-back | No | Port helper, three call sites and order regression | Order suite + full CI |
| C-06 release-request marker handling | No | Adapt helper to active probe path + five predicate tests | System Safety suite + two-session runtime probe |
| Nested lock/flush/error regression | No | Port one deterministic test; keep dev helper | System Safety suite |
| Supply-domain test runner | Broad runner exists | Add SC-only CI runner | Every suite invoked exactly once |
| Research/spec/runtime docs | Already present | Update stale branch provenance in spec/design | Documentation review; runtime runbook remains NOT RUN |

### 8. Scope boundary and status

This is a source review and patch plan only. No PR #17 source file, branch ref, PR metadata or workflow was modified in this pass. No CI workflow was triggered and no Apps Script runtime test or spreadsheet mutation was performed.

PR #17 must remain Draft until the function-level additions above are integrated, exact-head CI is green, and the disposable-workbook acceptance runbook has been completed. The runtime runbook explicitly does not authorize a live correction or merge by itself.


---

## Integration implementation status — PR #17 hardening port (30 November 2026)

The selected compare-preview improvements have now been applied to the existing PR #17 branch `feature/supply-correction-dev-port`. This was a selective function-level port; neither `dev` source nor the original compare-preview branch was modified.

### 1. Applied commits

| Commit | Change |
|---|---|
| `7d8d57fa146df3c9a635d22a9f9bad73ecacf237` | Order FIFO projection read-back helper, three persistence checkpoints and regression test |
| `887cd36a232f7337b717d91da566497929638c43` | OperationExecutor lock boundary, durable operation reread, duplicate identity guards and locked recovery |
| `0ec9e3e2857247d3d8a9b558adf18c62426e048c` | Three executor/recovery regression tests; extended stale recovery test with duplicate idempotency case; preserved port-only runtime prerequisite test |
| `aa2b66bd196147848046bc998779ec6acc7b130e` | C-06 release-request-aware marker predicate adapted into `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs` |
| `2354324850b7a9df62b8ffc857c308b4a2942a7a` | C-06 marker and nested ScriptLock/flush/error-release regression tests |
| `fd77d6edbb40644188f174ae2f4719a5a43a9c1f` | Added SC-only test runner with six unique Supply Correction suites |
| `556fd67129818f5e1b8db66d0446589e7388e3da` | Quality Gates now invokes SC-only runner; existing core, historical and workspace runners and branch filters retained |
| `00b99280ec77bd498e84fcfb74903070ebc9d5bf` | Updated implementation-spec branch provenance |
| `d99b6bef3cf25bf4c3e6ccc68741d0bdf60e5a30` | Updated ORDER_RETURN design branch provenance; current PR head |

The executor source was taken from the compare-preview implementation because its function inventory is a strict superset of the port version; the port-specific Supply Correction test was preserved rather than replacing the entire test file. The C-06 code was adapted to the active probe path rather than adding the old root-level probe.

### 2. Exact-head CI result

PR #17 is still OPEN / DRAFT on `dev`. Current PR head: `d99b6bef3cf25bf4c3e6ccc68741d0bdf60e5a30`. Changed files: 39; commits: 55.

All three GitHub Actions workflows completed successfully on that exact HEAD:

- [Apps Script Quality Gates — run 46482705646](https://github.com/brusvv/dots_inventory-/actions/runs/46482705646) — PASS.
- [Release Pipeline checks — run 46482705661](https://github.com/brusvv/dots_inventory-/actions/runs/46482705661) — PASS.
- [Package Dots Inventory v4 — run 46482705985](https://github.com/brusvv/dots_inventory-/actions/runs/46482705985) — PASS.

Quality Gates job `source-and-regression-tests` completed all steps successfully. Selected exact output:
- Apps Script syntax: **75 .gs files PASS**.
- Order domain: **27/27 PASS**.
- Supply Correction-only runner: **137/137 PASS**:
  - source audit 15;
  - relations 16;
  - FIFO preview 7;
  - FIFO integration 32;
  - execution core 47;
  - pack variants 20.
- System Safety UX: **42/42 PASS**.
- Historical supply: 12/12; catalog/order UX: 19/19; warehouse dashboard: 11/11; finance schema: 4/4.
- The existing core, FIFO, snapshot auditor, historical batch and Supply Workspace suites also passed in the same job.

The new SC-only runner is now the CI entry point, so the five previously duplicated suite calls have been removed from the aggregate workflow. `run_supply_domain_tests.js` remains available as a local all-in-one runner.

### 3. Remaining release gates

Source CI is now green for the exact PR head, but this is not runtime acceptance.

Still required on a restored disposable workbook and separate Apps Script project:
1. Run the C-06 two-session lock contention probe and record both session outputs.
2. Run the SC-01–SC-04 runtime acceptance sequence, beginning with read-only preview.
3. Inject failures at the documented SC-04 and F-06 persistence boundaries; verify recovery, FIFO/lot/allocation fingerprints, financial projections and audit journals.
4. Test supported ORDER_RETURN correction/revaluation cases. The production guard that blocks affected committed returns remains in place until the runtime gate passes.
5. Keep repeated correction of the same supply blocked until correction-chain hydration and its acceptance are implemented.

No live workbook was accessed or mutated. No supply correction was executed. PR #17 remains Draft and has not been merged.
