# Supply Correction — port plan and branch retirement audit

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Status: planning note only; no source code, FIFO data, Apps Script project, or production spreadsheet changed.

## 1. Decision

Use `feature/order-product-lifecycle-compare-preview` as the reference implementation for the new Supply Correction feature branch. Do not merge either historical branch wholesale.

The key differentiator is the ORDER_RETURN lot-cost revaluation path. The selected implementation has a documented two-pass candidate replay:

- Pass A recalculates the original dispatch allocation against the corrected receipt history.
- It proves an unambiguous one-to-one mapping from the returned lot to the corrected dispatch allocation.
- Pass B overlays the derived returned-lot valuation on cloned lot rows and replays FIFO again.
- If provenance is ambiguous, quantities do not reconcile, event order is unclear, or the allocation changes between passes, correction must fail closed.

The original ORDER_RETURN operation, payload, ledger movement, detail row and source lot fields remain immutable. The effective valuation is carried by the correction payload/read model. This is a stronger design than the older `fifo-replay` implementation, which does not contain a comparable completed ORDER_RETURN revaluation design.

Important limitation: this does **not** mean every planned capability is complete. Runtime acceptance is still a separate gate. Repeated corrections of one supply must remain explicitly blocked until current-effective-row hydration and correction-chain behavior are implemented and tested.

## 2. GitHub state observed during this audit

Refs and PR metadata were read from GitHub on 2026-11-30.

| Item | Observed state |
|---|---|
| `dev` | HEAD `407eb91b6881767ae10be2a9de9df9bfed69a425` |
| `feature/supply-correction-fifo-replay` | HEAD `96a73ac0b479a7d543f9387283521bf82641ba16` |
| `feature/order-product-lifecycle-compare-preview` | HEAD `b128b6c074b3f878e6a8a468035c2de21b307edb` |
| PR #11 | Closed, unmerged; base `feature/github-preview-releases`; head `feature/supply-correction-fifo-replay` |
| PR #15 | Merged into `main`; head `feature/order-product-lifecycle-compare-preview` |

The branch comparisons show both feature branches diverged from the old common base `de241ca842922ea1b9225285af7fbd5a6e79e3ff`. They are not sequential versions of one another.

The compare endpoint reports large ahead/behind counts because these branches carry substantial divergent history. Those counts must not be interpreted as a count of unique useful feature commits.

Against `dev`, the old branch reports 337 commits ahead / 227 behind; compare-preview reports 273 ahead / 149 behind. Against `main`, fifo-replay reports 337 ahead / 80 behind; compare-preview reports 274 ahead / 2 behind. PR #11 lists 71 changed files, 10,675 additions and 204 deletions. These are strong reasons not to use a blind merge or cherry-pick of the whole PR.

## 3. What must be classified before deleting fifo-replay

The previous implementation comparison was sufficient to choose the newer design, but it was not a complete branch-retirement audit. Before deletion, classify the old branch's remaining differences into:

1. **Supply Correction implementation** — compare the old SC modules with the selected implementation, including source mapping, relation journal, FIFO replay, F-06 archive, operation phases, recovery and pack-variant projection.
2. **Shared domain changes** — Schema Registry, StockCore, Incremental FIFO, SupplyReceiving, SupplyFullEdit, OperationExecutor and their tests. Determine whether each change is already present in the target base, superseded, or still useful.
3. **Tests and runners** — compare scenario coverage, negative cases, idempotency/recovery tests, and Quality Gates integration. Preserve any unique valid regression before retiring the branch.
4. **Documentation and runtime probes** — retain useful audit reports, implementation notes and acceptance procedures in the current docs structure; do not keep obsolete duplicates merely because they are in the old branch.
5. **Unrelated stacked work** — updater, branch selector, browser bootstrap, legacy snapshots and unrelated order/catalog/supply UX work must be evaluated separately. Do not attribute all of it to Supply Correction.

No deletion decision should be based only on PR #11 being closed or on the fact that the newer branch was selected.

## 4. Port plan: new feature branch from current dev

Create `feature/supply-correction-dev-port` from the then-current `dev` only when ready to start implementation. Re-read the base SHA immediately before branch creation.

### Phase A — preserve and inventory

- Record exact HEAD SHAs of both source branches and the target `dev`.
- Save the branch comparison and file inventory in this audit record.
- Review PR #11 and PR #15 metadata, comments, review threads and changed-file lists.
- Build a file-by-file matrix: `port`, `already present`, `superseded`, `documentation only`, or `unrelated`.
- Do not change or delete either source branch during this phase.

### Phase B — port in dependency order

1. **Schema and contracts** — add/verify `SupplyCorrectionEvents` in Schema Registry and setup/preflight contracts; preserve exact v4 schema compatibility.
2. **Source receipt audit** — verify committed `SUPPLY_RECEIVE`, immutable payload hash, supply/item fingerprints and exact movement/detail/lot mapping.
3. **Append-only relations** — port `REPLACE`, `REMOVE`, `ADD` semantics and lifecycle validation. Reject duplicate supersession, cycles and ambiguous mappings.
4. **Effective FIFO input** — exclude superseded receipt movements; include replacement movements at the original receipt's effective and recorded ordering timestamps; preserve deterministic tie-breaking and ledger sequence semantics.
5. **Candidate replay and F-06** — replay affected products, validate stock/cost/allocation invariants, archive the old allocation projection and lot cache, and make retries idempotent.
6. **ORDER_RETURN revaluation** — port the two-pass design and its correction-chain root aliases. Keep strict one-to-one provenance; fail closed for ambiguous or split returns.
7. **OperationExecutor and recovery** — persist immutable payload before execution, stage PREPARED/COMMITTED state, verify read-back fingerprints, and quarantine unknown partial states rather than guessing.
8. **Document and cost projections** — reconcile supply rows, item rows, ProductCostHistory, pack variants, order snapshots and read-only valuation paths.
9. **Tests and CI** — keep Supply Correction tests in dedicated modules; add the suite to the single shared Quality Gates runner without duplicating all regression suites in release-pipeline tests.
10. **Runtime acceptance** — use a disposable restored spreadsheet and separate Apps Script project. Test read-only preview first, then controlled mutations, failure injection and recovery. Never use the working RC8 or production workbook.

### Phase C — required regression scenarios

- REPLACE, REMOVE, ADD and product identity change.
- Same effective timestamp ordering and stable ledger sequence.
- Correction before dispatch; dispatch before correction.
- Return before correction, including recalculation of the returned lot's effective cost.
- Return after correction, using the corrected active dispatch allocation.
- Multi-lot orders and strict one-to-one return provenance.
- Missing, duplicate, conflicting and cross-supply source mappings.
- Insufficient stock / negative stock prevention.
- PREPARED, COMMITTED, QUARANTINED and interrupted writes at every persistence boundary.
- F-06 archive verification and retry after lost confirmation.
- Historical valuation and dashboard/read-model consistency.
- Repeated correction attempt: must remain blocked until explicitly implemented and accepted.

## 5. Branch retirement gate

Keep `feature/supply-correction-fifo-replay` until all of the following are true:

- Every old-branch file and relevant commit has a disposition in the file-by-file matrix.
- Any unique useful test or documentation has been preserved in the new branch or current docs.
- The selected implementation has been ported and reviewed against current `dev`, not copied over it wholesale.
- Quality Gates and package/release checks pass on the new feature branch.
- Runtime acceptance is complete for the supported correction scenarios, or the branch is retained as historical source until that gate is complete.
- PR #11 and external references are documented; no active workflow, automation or open PR depends on the old ref.
- The old branch HEAD SHA is recorded in this document or a permanent audit record.

Only then archive/retire the old ref and delete the branch. Deletion is not required for implementation progress and should not be used as a cleanup shortcut.

## 6. Current conclusion

**Do not delete `feature/supply-correction-fifo-replay` yet.** The newer implementation is the selected source, but the old branch still needs a complete file/commit/reference classification. The next safe action is the inventory and comparison phase, followed by a new feature branch from current `dev`; no runtime correction is authorized by this plan.
