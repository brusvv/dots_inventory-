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

## 7. File-by-file retirement audit — 2026-11-30

The complete PR #11 changed-file list was retrieved from GitHub (71 paths). The files fall into these groups:

| Group | Count | Disposition |
|---|---:|---|
| Supply Correction source and tests (47–60) | 14 | Superseded by corresponding 48–61 modules in compare-preview; port the newer version, not the old files |
| Shared inventory/supply/order modules and tests | 18 | Mixed: several useful supply improvements are unique to fifo-replay; reconcile individually |
| Documentation | 7 | Keep the SC spec/runtime runbook from the updated branch; separately decide whether the supply audit reports are still current |
| Legacy materials | 25 | Unrelated to SC; archive or explicitly mark obsolete before deleting the branch |
| Runtime probe | 1 | Supply edit/cancel probe; compare against current runtime probe before deciding |
| Workflow files and .gitignore | 4 | Do not copy wholesale; current main workflows have moved on |
| Test runners | 2 | Preserve relevant suites; run_supply_domain_tests.js is not present on main |
| **Total** | **71** | |

### 7.1 Supply Correction implementation comparison

The old branch modules map to the selected branch as follows:

| Old fifo-replay | Selected compare-preview | Finding |
|---|---|---|
| 47_DI3_SupplyCorrection.gs | 48_DI3_SupplyCorrection.gs | Selected version retains the old logic and adds read-only product-form option handling |
| 48_DI3_SupplyCorrectionTests.gs | 49_DI3_SupplyCorrectionTests.gs | Exact same blob |
| 49_DI3_SupplyCorrectionRelations.gs | 50_DI3_SupplyCorrectionRelations.gs | Selected version is additive |
| 50_DI3_SupplyCorrectionRelationTests.gs | 51_DI3_SupplyCorrectionRelationTests.gs | 15 → 16 tests; adds partial relation-append recovery |
| 51_DI3_SupplyCorrectionFifoPreview.gs | 52_DI3_SupplyCorrectionFifoPreview.gs | Selected version adds root aliases and two-pass return valuation |
| 52_DI3_SupplyCorrectionFifoPreviewTests.gs | 53_DI3_SupplyCorrectionFifoPreviewTests.gs | Exact same blob |
| 53_DI3_SupplyCorrectionFifoIntegration.gs | 54_DI3_SupplyCorrectionFifoIntegration.gs | Selected version adds return-lot revaluation, effective-cost overlays and correction-chain root aliases |
| 54_DI3_SupplyCorrectionFifoIntegrationTests.gs | 55_DI3_SupplyCorrectionFifoIntegrationTests.gs | 12 → 31 tests; no old-only test names |
| 55_DI3_SupplyCorrectionExecutionCore.gs | 56_DI3_SupplyCorrectionExecutionCore.gs | Selected version is additive |
| 56_DI3_SupplyCorrectionExecutionCoreTests.gs | 57_DI3_SupplyCorrectionExecutionCoreTests.gs | 18 → 43 tests; no old-only test names |
| 57_DI3_SupplyCorrectionOperation.gs | 58_DI3_SupplyCorrectionOperation.gs | Selected version adds returned-lot discovery/guards and persists revaluation proof in the correction payload |
| 58_DI3_SupplyCorrectionPackVariantProjection.gs | 59_DI3_SupplyCorrectionPackVariantProjection.gs | Selected version is additive |
| 59_DI3_SupplyCorrectionPackVariantTests.gs | 60_DI3_SupplyCorrectionPackVariantTests.gs | 19 → 20 tests; no old-only test names |
| 60_DI3_SupplyCorrectionRuntimeProbe.gs | 61_DI3_SupplyCorrectionRuntimeProbe.gs | Exact same blob |

No old-only test names were found in the four expanded SC test suites. The selected branch adds 46 tests across relation, FIFO integration, execution core and pack-variant coverage (1 + 19 + 25 + 1). The three exact-match test modules also remain present under the shifted module numbers.

The selected branch's return-cost implementation is documented as SOURCE IMPLEMENTED — RUNTIME GATED. It performs Pass A/Pass B replay, requires provable one-to-one return provenance, preserves immutable return/source rows, and fails closed on ambiguity. Its production guard still blocks committed affected returns until exact-head full CI and disposable-workbook runtime acceptance pass. Repeated correction of one supply remains blocked.

The selected branch's documentation is more current than the old branch's: SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md has a newer revision, and SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md includes the return-specific gates and additional F-06 read-back requirements. Use the selected-branch documents as the port reference.

### 7.2 Critical target-base finding

At the time of this audit, the following Supply Correction modules were not found on either main or dev: the selected branch's modules 48, 50, 52, 54, 56, 58, 59 and 61. The dedicated tools/run_supply_domain_tests.js runner is also absent from main.

PR #15 is merged into main, but its changed-file list contains 11 product/order lifecycle files and does not include the Supply Correction modules. Therefore PR #15's merge must not be treated as having merged the Supply Correction engine. The selected implementation remains feature-branch source that still needs a deliberate port to current dev.

PR #11 is closed unmerged, with base feature/github-preview-releases at de241ca842922ea1b9225285af7fbd5a6e79e3ff and head feature/supply-correction-fifo-replay at 96a73ac0b479a7d543f9387283521bf82641ba16. It lists 71 changed files, 10,675 additions and 204 deletions. Its base branch feature/github-preview-releases still exists; PR #7 is also closed unmerged. Deleting the fifo-replay ref would not by itself delete that base branch, but it would remove the easiest named reference to the 71-file continuation.

### 7.3 Unique shared supply improvements to preserve or consciously reject

These changes are present in fifo-replay but absent from both the selected compare-preview branch and current main. They are not part of the newer SC implementation and must receive separate decisions:

- 03_DI3_PackVariants.gs: di3GetOrCreatePackVariants_() batches variant resolution and appends all missing variants in one write. Its tests cover ID reuse and rejection of inactive products/variants.
- 11_DI3_SupplyDomain.gs: read-only product option indexing; retention of inactive products by ID for historical supply labels; a reusable operation-local supply form/catalog/variant snapshot; fewer repeated summary, catalogue and validation reads.
- 12_DI3_SupplyReceiving.gs: exact transition-event matching for status-history idempotency; receipt-boundary validation of unique item IDs and product/pack pairs with integer pack counts; avoidance of duplicate form/date-panel refreshes.
- 13_DI3_CatalogAndSupplyTests.gs and 14_DI3_SupplyReceivingTests.gs: additional coverage for the above optimizations and guards.
- 36_DI3_SupplyFullEdit.gs: optional lightweight read-only snapshots, selective stock-audit reads, batched item identity resolution/projection, and form snapshot reuse.
- 37_DI3_SupplyFullEditTests.gs: 17 additional tests for lightweight snapshots, financial preview, batched item projection, ownership/duplicate guards and shared snapshot reuse.
- tools/run_supply_domain_tests.js: consolidated runner for 11 suites, including SC, full supply edit and workspace UX. It must be reconciled with the current runner/workflow layout rather than copied blindly.

These are meaningful port candidates, not automatically approved changes. In particular, the current main versions of shared supply files differ from fifo-replay and contain their own later fixes. Port each behavior and its tests into the current implementation; do not replace whole modules with the older branch versions.

The other shared changes (00, 07, 10, 17, 19, 24, 27, 34, 35, 39, 40 and workflow files) also differ from main. For FIFO and StockCore, use the selected compare-preview versions as the SC integration reference. For catalog/order/workspace behavior, use current main/dev as the baseline and transplant only a demonstrated missing invariant or regression.

### 7.4 Unrelated legacy and audit material

The 25 legacy/ files include:
- GitHub branch-selector acceptance/runtime/performance notes and a tree-preflight test;
- browser-only bootstrap implementation, README and tests;
- old PR-01 order/catalog snapshots and warehouse dashboard diagnostics;
- historical-supply batch import script and test;
- warehouse chart/dashboard probes.

They are not dependencies of the selected SC engine. Do not move these into the active Apps Script source tree. Before retiring fifo-replay, decide whether the bootstrap/branch-selector artifacts and historical import are still wanted as archival references; otherwise record them as intentionally obsolete. The old branch also contains SUPPLY_SCRIPTS_AUDIT_AND_OPTIMIZATION_PLAN.md, SUPPLY_SCRIPTS_AUDIT_REPORT.md and SUPPLY_SUBSYSTEM_AUDIT_AND_OPTIMIZATION_PLAN.md; review their findings against current source before deciding whether to preserve them as dated historical reports.

### 7.5 Updated retirement decision

Do not delete feature/supply-correction-fifo-replay yet. The SC implementation itself is superseded by compare-preview, and the selected SC tests contain all old test names plus additional coverage. However, the old branch still contains unique supply-domain, receiving, full-edit and test-runner work that is absent from both compare-preview and main, as well as unrelated legacy/audit artifacts that have not been individually accepted or marked obsolete.

The safe next sequence is:

1. Create a new feature branch from the then-current dev.
2. Port the selected compare-preview SC implementation in dependency order, including the return revaluation design.
3. Separately port or explicitly reject the unique shared supply improvements listed above.
4. Reconcile the old branch's audit reports and legacy files; preserve useful material in the active docs/archive or record an explicit obsolete disposition.
5. Run exact-head source CI, then separately complete disposable-workbook runtime acceptance.
6. Check open PRs, workflow branch filters and external refs; record the old SHA in the permanent audit note.
7. Only then delete the old branch, if no remaining reference needs it.

No branch was deleted, no PR was merged, no source/runtime code was changed, and no spreadsheet or stock data was touched during this audit.


## 8. Port progress — feature/supply-correction-dev-port

Port branch created on 2026-11-30 from exact dev base `407eb91b6881767ae10be2a9de9df9bfed69a425`. The source branches remain unchanged.

### Ported from compare-preview

- SC modules 48–61, including source audit, relations, FIFO preview/integration, execution core, operation handler, pack-variant projection, tests and read-only runtime probe.
- Current SC implementation spec, runtime acceptance runbook and ORDER_RETURN lot-cost revaluation design.
- Schema Registry 00, StockCore 07, SupplyReceiving 12, Incremental FIFO 24 and OperationExecutor 27, using the selected compare-preview versions.
- StockCore regression suite 09 and system-safety regression suite 41, including correction-aware FIFO and recovery assertions.
- Added `tools/run_supply_domain_tests.js` and wired it into the Apps Script Quality Gates workflow.

### Ported from fifo-replay after file-level comparison

- PackVariants 03: batch resolver `di3GetOrCreatePackVariants_()`.
- SupplyDomain 11: operation-local supply form/catalogue snapshot, read-only preview path, batched lookup/summary reads and validation reuse.
- SupplyReceiving 12: exact status-history event matching and receipt identity validation.
- Catalog/Supply tests 13 and SupplyReceiving tests 14: unique regression cases for those changes.
- SupplyFullEdit 36 and tests 37: lightweight read-only audit snapshots, form snapshot reuse, financial preview and batched item projection with ownership/duplicate guards.

### Not yet accepted

- Exact-head CI has not yet been run on this port branch.
- The complete current-dev regression suite still needs to be run and any conflicts fixed.
- Runtime acceptance on a disposable restored workbook has not been performed.
- Repeated correction of one supply remains blocked; committed affected ORDER_RETURN remains gated until runtime acceptance.
- The unique supply changes were transplanted as source files after comparing function/test differences, but still require full regression and review against the target workbook schema before merge.

No deployment, Apps Script execution, spreadsheet mutation, PR merge or source-branch deletion has been performed.


## 9. CI results — source commit 73081f59298e9314e650b95d30953405c88e82e2

The first CI attempt exposed two integration mismatches and was not accepted:
- the supply workspace UX assertion still expected a row-number-based clear, while the implementation correctly re-finds the register row by immutable supply_id;
- the new SC execution-core test exposed that the supply-register projection was still clearing old rows before writing the replacement rows, and the current PeriodGuard did not yet include SUPPLY_CORRECTION in the period-close blocking type list.

Both were fixed without weakening the tests:
- updated the UX assertion to require immutable-ID lookup and prohibit stale selected.row_number use;
- changed register refresh to write the target projection first, clear stale trailing rows afterwards, and preserve the first occurrence of each supply_id when recovering dates from an interrupted refresh;
- added SUPPLY_CORRECTION to PeriodGuard's blocking operation types.

The exact source commit `73081f59298e9314e650b95d30953405c88e82e2` then passed all three GitHub Actions workflows:

| Workflow | Run | Result |
|---|---:|---|
| Apps Script Quality Gates | 945 / `46371596047` | PASS |
| Release Pipeline checks | 1072 / `46371596067` | PASS |
| Package Dots Inventory v4 installation bundle | 842 / `46371596018` | PASS |

Quality Gates evidence:
- Apps Script syntax: 75 modules passed.
- Snapshot auditor: 8/8.
- Core foundation: 13/13.
- Catalog and supply domain: 21/21.
- Supply receiving: 22/22.
- Supply full edit: 39/39.
- Historical supply batch staging: 11/11.
- FIFO replay and sequence: 57/57.
- Order domain: 26/26.
- Supply Workspace UX: 17/17.
- Supply domain and correction runner: 243/243.
- Historical supply: 12/12.
- Catalog and order UX: 19/19.
- System safety and operation: 40/40.
- Warehouse dashboard: 11/11.
- Finance schema: 4/4.

Some suites are deliberately exercised by more than one aggregate runner; the per-suite PASS results above are the authoritative report. The CI is source-level evidence only. It does not constitute Apps Script runtime acceptance or authorize any mutation in a live workbook.

PR #17 remains a draft against dev. Do not merge until a separate code review and disposable-workbook runtime acceptance are complete.


## 10. Fresh reconciliation against current dev — 2026-12-01

This section supersedes earlier statements in §§8–9 where they describe the current branch position or say that exact-head CI has not yet been run. Historical snapshots remain unchanged.

### 10.1 Ref and PR snapshot

| Ref / item | Exact observed state |
|---|---|
| `dev` HEAD | `12016de2f07441b12ce06df4fc88e1512602e92e` |
| `feature/supply-correction-dev-port` HEAD | `d99b6bef3cf25bf4c3e6ccc68741d0bdf60e5a30` |
| Recorded creation base in this audit | `407eb91b6881767ae10be2a9de9df9bfed69a425` |
| PR #17 | Open, Draft, base `dev`, head `feature/supply-correction-dev-port`; mergeable=true |
| PR #17 diff | 39 files, 10,073 additions, 293 deletions; 55 commits |
| Current compare (dev → feature) | diverged; feature ahead 55 / behind 168; compare merge-base `bb89cf595e08be0744533e9c1a8d883d325f0370` |
| Current compare (recorded creation base → dev) | dev ahead 170 / behind 0 |
| Current compare (recorded creation base → feature) | feature ahead 57 / behind 0 |

The 168-behind count is commit-history divergence, not 168 missing application modules. The reverse file comparison from the shared comparison point lists primarily branch-governance, architecture/research and provenance documentation on dev; the PR's 39-file side is the Supply Correction/shared-supply implementation and its tests/workflow. Do not interpret ahead/behind counts as a file-level port checklist.

There is a history nuance to preserve: the port plan records creation from dev at `407eb91...`; PR #17 metadata records base SHA `bb89cf5...` at PR creation, and the current compare endpoint reports that same SHA as the merge base. Keep both facts in the audit record; do not rewrite the original branch provenance or guess that one SHA is a typo. The repository's provenance register currently contains only its policy/template, not a per-branch entry for this branch. Recover/append the entry from the recorded audit evidence before branch retirement.

### 10.2 What is actually in the current PR

The 39 changed paths divide into:

- **Supply Correction implementation:** modules 48–61 (14 files), including source audit, append-only relations, effective FIFO stream, replay/integration, execution/recovery, pack-variant projection, tests and read-only runtime probe.
- **Shared integration modules:** 00, 03, 07, 11, 12, 16, 23, 24, 27 and 36.
- **Regression coverage:** 09, 13, 14, 18, 37, 39 and 41.
- **Build/CI:** Quality Gates plus `run_supply_correction_tests.js` and `run_supply_domain_tests.js`.
- **Documentation:** implementation spec, runtime acceptance, ORDER_RETURN revaluation design and this port/retirement record.
- **Separate diagnostic artifact:** `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs`; this is not a Supply Correction dependency and needs an explicit keep/move/drop decision before PR scope is finalized.

The current dev Quality Gates already contain the architecture AST audit and its tests; the PR adds the dedicated Supply Correction test runner. Preserve the current dev workflow and transplant only the runner integration. Do not replace the whole workflow file with the older branch copy.

### 10.3 Current-source comparisons and important deltas

- `07_DI3_StockCore.gs` is byte-identical between this port branch and `feature/order-product-lifecycle-compare-preview` (blob `01be98...`). The correction-aware event/lot ordering, projection filters, return valuation overlay and Operation status read-back are therefore the selected source implementation.
- `27_DI3_OperationExecutor.gs` is also byte-identical to compare-preview (blob `48b7f95...`). It contains the operation payload/attempt/recovery hardening previously ported; it has not been independently proven by the failed same-PREPARED runtime scenario described below.
- `24_DI3_IncrementalFifo.gs` in this port branch contains the correction-aware watermark tie guard that is absent from the current compare-preview file: when the persisted watermark points to a replacement lot and an incoming event has the same effective/recorded timestamps, the tail planner returns `PRODUCT_REPLAY_REQUIRED / CORRECTION_TIE_BREAK_WATERMARK`. The corresponding regression is present in module 55. Keep this port-branch fix; do not replace module 24 with the compare-preview copy.
- The current PR review history records the original watermark concern and its follow-up fix at compare-preview HEAD `736a6d...`; the port branch additionally retains the guard in its own module 24/55 pair. Review and test the exact port HEAD, not only the source branch's earlier CI result.
- The feature port's `27_DI3_OperationExecutor.gs` is identical to compare-preview, while the separate `DI3_C06_SAME_PREPARED_OPERATION_PROBE.gs` and its failed runtime evidence are not present in this PR. In the source branch, two sequential calls against one PREPARED operation produced two completed attempts (INITIAL and RECOVERY) and two handler calls; role B did not return ALREADY_COMMITTED. No business data was touched. This is a known unresolved runtime acceptance risk for the shared executor and must be carried into this PR's release gate. The passing ScriptLock contention probe is not a substitute for same-PREPARED idempotency acceptance.

### 10.4 CI evidence status

The PR description reports source commit `ca85bfdddcdb2a22230c131df7b6a43ad64dbd5f` with Quality Gates #961, Release Pipeline #1095 and Package Build #866 passing. It separately reports documentation commit `d616ad2865c4df8a4bee2fdf3b1d9d32dd802ef2` and explicitly says no new workflow run was reported for that docs-only commit.

The current branch HEAD is now `d99b6bef3cf25bf4c3e6ccc68741d0bdf60e5a30`, later than those recorded evidence SHAs. Therefore **exact-current-HEAD CI is NOT VERIFIED by the evidence inspected in this comparison**. Before merge, run all required workflows on the exact current head (or after the dev-update integration commit) and record those run URLs/SHA. CI remains source-level evidence only.

The runtime acceptance document remains `NOT RUN`. No correction has been accepted in a disposable workbook, no live supply has been changed, and repeated correction remains blocked. The affected committed ORDER_RETURN path remains runtime-gated.

### 10.5 Recommended single-branch integration path

**Target of truth: `dev`.** The feature branch remains a temporary port/review branch only. Do not merge the 55-commit branch as-is while it is 168 commits behind, and do not cherry-pick or copy the whole branch history into dev.

Recommended sequence:

1. Preserve the current refs and PR #17 exactly as they are; do not delete, force-push, rebase or merge anything during this analysis stage.
2. Update the existing port branch with the current `dev` (prefer a normal merge of dev into the task branch over rewriting its 55-commit history). Resolve only genuine overlapping documentation/workflow conflicts, keeping dev's newer branch-governance/AST infrastructure and the feature branch's Supply Correction behavior. If the merge reveals broad source conflicts or unrelated content, stop and create a clean integration branch from the current dev instead of forcing a wholesale resolution.
3. Re-run the full file-level compare after the dev update. The final PR must contain only the intended Supply Correction/shared-supply changes plus their tests, runner, and required documentation. Explicitly decide the C-06 probe artifact; do not silently mix it into the feature scope.
4. Review the shared high-risk modules against the merged dev baseline, especially 00 (schema/setup), 07/24 (FIFO and watermark), 12/16 (receiving/order), 23 (PeriodGuard), 27 (operation executor/recovery), 36 (full supply edit), and workflow/package inclusion. Keep dev's later unrelated fixes; reconcile behavior rather than replacing whole files.
5. Add the unresolved C-06 same-PREPARED runtime failure to the PR checklist and do not mark concurrency accepted. Keep repeated supply correction and affected ORDER_RETURN guarded.
6. Run syntax, all domain/regression suites, Quality Gates, Release Pipeline and Package Build on the exact final PR head. Review the resulting diff and PR checks independently.
7. Complete the disposable-workbook acceptance runbook on that exact source commit, including read-only preview, correction scenarios, interruption/recovery, FIFO/financial/order reconciliation and the relevant same-PREPARED executor test. Mutating correction tests require separate explicit approval and a fresh verified disposable restore.
8. Only after source review and required runtime gates pass, merge PR #17 into dev. Verify the merge commit and post-merge CI on dev. Then update the roadmap and retire the temporary port branch only after the old fifo-replay branch's separate unique-change audit is complete.

**Current recommendation: PARTIALLY READY FOR DEV INTEGRATION, NOT READY TO MERGE.** The functional port is substantially present and the branch contains the important FIFO watermark tie fix, but the branch must first absorb current dev governance/docs safely, pass exact-head CI, and clear the explicit runtime gates. The intended end state is one integration line in `dev`; do not promote this feature branch to a second long-lived integration branch.


## 11. Re-audit against live refs — 2026-12-03

This section supersedes stale branch snapshots above where they conflict with the current GitHub refs. It is an audit update only; no source branch was merged, rebased, force-pushed, or deleted.

### 11.1 Exact current refs observed

- `dev`: `12016de2f07441b12ce06df4fc88e1512602e92e`.
- `feature/supply-correction-dev-port`: `de871279c3ed51060ffd0544c624f3b66c431235`.
- `main`: `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`.
- PR #17 remains OPEN / DRAFT, base `dev`, head `feature/supply-correction-dev-port`.
- PR #17 reports 62 commits, 43 files, +10,422 / -293, and remains non-mergeable at time of inspection.
- Compare `dev...feature/supply-correction-dev-port`: 62 commits ahead, 168 commits behind, merge base `bb89cf595e08be0744533e9c1a8d883d325f0370`. Treat the feature head as a selective source branch, not a merge-ready branch.

### 11.2 Exact-head CI evidence

PR #17 description records source/test head `ca85bfdddcdb2a22230c131df7b6a43ad64dbd5f` with:
- Quality Gates run 961: PASS.
- Release Pipeline run 1095: PASS.
- Package Build run 866: PASS.

The current branch tip is a later documentation-only commit `de871279c3ed51060ffd0544c624f3b66c431235`, parent `527faa987d38edd3a8741165721a0427b5744624`. The branch's source/test head and latest documentation head are distinct. No current status check was reported for `de871279`; do not call the entire current tip exact-head CI-verified until applicable workflows are observed on it.

The workflows are present at the port head. The quality-gates workflow includes `tools/run_supply_correction_tests.js` and runs it alongside existing domain suites. The dedicated supply-domain runner loads all `.gs` files in sorted order and invokes 11 suites (catalog/supply, receiving, historical supply, full edit, SC source audit, relation, FIFO preview, FIFO integration, execution core, pack variants, supply workspace UX). The dedicated correction runner invokes six correction suites. This is source-level harness wiring, not Apps Script runtime evidence.

### 11.3 Shared-module exact SHA comparison

The following current `dev` and port files are different blobs; their whole-file replacement is unsafe:

| Module | dev blob | port blob | Finding |
|---|---|---|---|
| `00_DI3_SchemaRegistry.gs` | `991013d5cb4b9c94ed02498d49972f487e01956c` | `869f4e9a046980117e5e8837af64f9a04cd255fb` | Schema changes must be reconciled against current dev. |
| `07_DI3_StockCore.gs` | `e886b53600a97b60dd320dc1253227555e69e481` | `01be98c19cea31287bd2a5227dcc6e0bcb15d643` | Correction-aware stock/read-model behavior must be selectively applied. |
| `12_DI3_SupplyReceiving.gs` | `6aab543d9056898c1daf6358cd98372eff4f6c2e` | `7bb9e67079319db74a44003d2a01e07ed026533c` | Receipt identity/status protections need behavior-level reconciliation. |
| `16_DI3_OrderWorkflow.gs` | `676bf68a786ef6b09f510c8bce216989eb094a06` | `8d37aca43c8a7b9f07e5c5163f28eda88cd11d0b` | Preserve current order lifecycle and correction-return integration. |
| `24_DI3_IncrementalFifo.gs` | `ba986c3fc16ffdcea0c5f6427e3ba8ca5de2615b` | `27af5ef1a1e6419f67270a538ee3fdf1e3c03a4b` | Port contains correction-aware replay and `CORRECTION_TIE_BREAK_WATERMARK`; current dev blob lacks this marker. |
| `27_DI3_OperationExecutor.gs` | `b3165d3069b8a0f9dab9fe04384161f2e0406877` | `48b7f95f612276de79136053d21ecf6cbcf0f004` | Port adds correction handler registration and attempt/read-back/recovery logic; exact behavioral diff must be reviewed. |
| `36_DI3_SupplyFullEdit.gs` | `c0ba0cc6370c9c00feeb689961493bf842209655` | `fc2f4cac4577012a1ce38260a6b6b3d35397de8f` | Port contains financial preview and batched item-projection protections; reconcile with current dev. |

The file list is not exhaustive: the PR also adds modules 48–61, tests, probe artifacts, research documents and a quality-gates workflow change. Use PR #17's changed-file list as the authoritative feature-change inventory, but perform all code integration against the current dev blobs above.

### 11.4 Operation executor and C-06

- Current dev's operation registry does not register `SUPPLY_CORRECTION`; the port's `27_DI3_OperationExecutor.gs` does.
- The port executor re-reads the exact operation and unique idempotency key under ScriptLock, returns `ALREADY_COMMITTED` for terminal COMMITTED state, verifies immutable payload, writes/read-backs an attempt record before handler invocation, and commits only after handler success.
- The historical same-PREPARED runtime evidence has no exact tested source SHA. The current port executor blob is `48b7f95f612276de79136053d21ecf6cbcf0f004`; it matches the executor version singled out in the port audit. Treat C-06 as unresolved risk, not as a proven current-head defect.
- The ordinary order-domain test runner includes regression coverage for F-01's `dispatch A → unrelated later FIFO run → return A` behavior, but the inspected runner does not invoke a same-PREPARED executor test. The dedicated supply-domain runner likewise does not replace the two-session runtime probe.
- Required: run the existing `runtime/probes/active/DI3_C06_SAME_PREPARED_OPERATION_PROBE.gs` only on a fresh restored disposable workbook, with the exact source SHA recorded. Expected: one handler call/attempt; role B returns `ALREADY_COMMITTED`; operation remains COMMITTED. No production use.

### 11.5 Correction and return gates confirmed in source

- `58_DI3_SupplyCorrectionOperation.gs` includes the candidate two-pass return-lot revaluation data in the immutable correction payload.
- The production preflight still blocks a correction affecting a committed ORDER_RETURN until exact-head CI and disposable-workbook runtime acceptance are accepted. Do not remove that guard as part of source porting.
- Repeated correction of the same supply remains blocked when prior correction relations exist because current-effective-row/correction-chain hydration is not complete.
- The read-only runtime runbook remains NOT RUN. Mutating SC-04 and failure-injection acceptance require a separate explicit approval and a fresh verified disposable restore.
- N-02 FIFO quarantine fault-injection remains deferred by the owner and must not be reintroduced into the current execution queue.

### 11.6 Roadmap freshness correction

The port branch's `docs/01_project/ROADMAP_AND_STATUS.md` and `RC9_WORK_PLAN_CHECKLIST.md` carry historical timestamps/branch snapshots and are not an authoritative current status snapshot for `dev`. The live `dev` roadmap also contains stale 2026-11-30 topology data and says the correction implementation is absent, which is now historically true for its own tree but does not describe the open PR #17 source candidate. Do not overwrite either roadmap wholesale. After the integration path is chosen, update the main roadmap on the correct integration branch with:
- current exact ref SHAs and comparison;
- PR #17 source-vs-runtime gate separation;
- C-06 status;
- ORDER_RETURN and repeated-correction restrictions;
- the explicit N-02 deferral;
- evidence links for exact source commits/workflow runs.

### 11.7 Revised recommendation

**Status remains: PARTIALLY READY FOR DEV INTEGRATION; NOT READY TO MERGE.**

Recommended next engineering sequence:

1. Keep PR #17 and all source refs unchanged.
2. Build a clean integration branch from current `dev` for Supply Correction; do not make a normal 168-commit-behind feature branch merge the final dev history.
3. Transplant the intended behavior in controlled units: schema and operation registration; correction relations and source modules 48–61; effective FIFO snapshot/overlay and watermark guard; supply receiving/domain/full-edit protections; tests and runner/manifest/workflow integration.
4. For each shared module, reconcile function-level behavior and preserve later dev changes. Do not replace whole files.
5. Add source-level idempotency regression for the executor if it can be deterministic without emulating the Apps Script lock incorrectly; retain the genuine same-PREPARED two-session test as runtime-only evidence.
6. Run syntax, all domain runners, quality gates, Release Pipeline and package build on the exact new integration HEAD.
7. Keep committed affected ORDER_RETURN and repeated correction blocked until their specified runtime and source-chain gates are satisfied.
8. Only after exact-head CI and source review, conduct the separately approved disposable-workbook runtime sequence. N-02 remains excluded unless explicitly resumed.
9. Merge into `dev` only after these gates. Do not merge to `main`, publish Preview/Stable, deploy or touch production as part of this port.

No repository code, refs, PR state, Apps Script project, workbook, schema, stock data or FIFO data was modified in this audit update.


## 12. Final branch-retirement reconciliation — 2027-01-01

This section records the follow-up audit of the remaining historical branch material. It supersedes the earlier open archival questions in §§7.4–7.5, but does not supersede the source/runtime acceptance gates for the active port.

### 12.1 Exact refs observed

| Ref | Exact HEAD observed |
|---|---|
| `dev` after documentation archive | `837c9d22ebfa1848945155647874d0706db0d589` |
| `feature/supply-correction-dev-port` | `dc75ff12a5c3235f524116211be69291b116b92d` |
| `feature/supply-correction-fifo-replay` | `96a73ac0b479a7d543f9387283521bf82641ba16` |
| `feature/order-product-lifecycle-compare-preview` | `2ec273046d34da99820e8c33be69d2931708b52b` |
| `test/d09-runtime-acceptance` | `6159f88cb920b849a358c56fce7958442e63cd5f` |

### 12.2 Legacy material — all 25 files dispositioned

The 25 files under the old branch's `legacy/` tree are no longer unique to that branch. Their current-`dev` dispositions are:

- Branch Selector/D-09 material: moved into `docs/04_platform/github_updater/` and `tools/test_github_branch_tree_preflight.js`. The source-backup retention and updater-startup documents plus the tree-preflight test are exact-blob copies. The acceptance, N11 and performance documents were updated for the current `feature/github-preview-releases` implementation and current test procedure. The old archive README is superseded by the current platform documentation and audit history.
- D-08 browser-only bootstrap: all four files are preserved as exact-blob copies under `retired/github-browser-bootstrap/`. They are historical only and are not an active installation path.
- PR #1 order/catalog notes: all four files are preserved as exact-blob copies under `retired/notes/pr-01-useful-changes/`.
- Historical supply batch import: source and test are preserved as exact-blob copies under `staging/historical-supply-batch-import/`. The staging README describes the read-only/fail-closed boundary; this is not wired into the active menu.
- Warehouse dashboard diagnostics: five chart probes are preserved under `retired/tests/warehouse-dashboard/`; the two runtime diagnostics are preserved under `runtime/probes/active/`. All seven source files are exact-blob copies.

The current `dev` `legacy/README.md` defines the new archive taxonomy. No old legacy script was copied into the active Apps Script deployment source.

### 12.3 Supply audit reports archived

The three previously unclassified supply audit documents were copied verbatim from the FIFO branch into `dev/docs/06_history/audits/supply/`:

- `SUPPLY_SCRIPTS_AUDIT_AND_OPTIMIZATION_PLAN.md`
- `SUPPLY_SCRIPTS_AUDIT_REPORT.md`
- `SUPPLY_SUBSYSTEM_AUDIT_AND_OPTIMIZATION_PLAN.md`

The archive index records the source branch HEAD `96a73ac0b479a7d543f9387283521bf82641ba16` and explicitly labels the reports as historical static audits. The documents retain their original baseline SHAs and CI references; none of those historical results should be treated as current runtime acceptance. The archive was committed to `dev` in documentation-only commits, ending at `837c9d22ebfa1848945155647874d0706db0d589`.

### 12.4 D-09 runtime evidence

The D-09/N11 procedures are preserved in the current platform documentation under `docs/04_platform/github_updater/`; the historical acceptance summary is under `docs/06_history/audits/D09_GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md`. The old `test/d09-runtime-acceptance` branch is not the only copy of this evidence.

Keep the evidence distinctions intact:
- source/unit/CI checks: PASS for the documented historical commits;
- the lifecycle probe cancellation: a limited runtime PASS for that probe scenario;
- full installer cancellation, complete branch-movement acceptance and N11 Apps Script runtime contention: NOT RUN.
  
Deleting the D-09 branch must not be described as completing D-09 runtime acceptance.

### 12.5 PR and workflow references

- PR #11, whose head is `feature/supply-correction-fifo-replay`, is closed unmerged.
- PR #17 remains OPEN / DRAFT, base `dev`, head `feature/supply-correction-dev-port`.
- No open PR currently has `feature/supply-correction-fifo-replay`, `test/d09-runtime-acceptance` or `feature/order-product-lifecycle-compare-preview` as its head branch.
- The current `dev` Quality Gates, Package Installation and Release Pipeline workflow files do not contain branch filters for those three historical refs.
- The default-branch workflow files still contain historical branch-filter entries for `feature/order-product-lifecycle-compare-preview`. These stale filters do not block branch deletion, but can be removed in a separate default-branch workflow cleanup if desired.

### 12.6 Retirement recommendation

From the perspective of preserving repository source and documentation, the following historical refs can now be deleted by the owner:

1. `test/d09-runtime-acceptance` — its procedures and evidence are retained in current `dev` documentation.
2. `feature/order-product-lifecycle-compare-preview` — PR #15 and the synchronization PR #16 are merged; the selected Supply Correction implementation and its tests were ported into the active port line.
3. `feature/supply-correction-fifo-replay` — the old correction engine is superseded; its unique shared supply changes are preserved in `feature/supply-correction-dev-port`; its 25 legacy files have current-`dev` dispositions; and its three audit reports are archived in `dev`.

This is a branch-provenance/retention conclusion only. It does **not** make PR #17 merge-ready or satisfy its exact-head CI/runtime gates. Keep `feature/supply-correction-dev-port` and keep `feature/github-preview-releases` (the latter is an intentional Preview-release test branch).

No branch was deleted, no PR was merged, and no Apps Script project, workbook, schema, stock, supply or FIFO data was changed in this reconciliation.
