# Supply correction — disposable-workbook runtime acceptance

Status: **NOT RUN**. This document is an execution runbook, not evidence of runtime acceptance.

Scope: SC-01 through SC-04 on a restored, disposable Apps Script + Google Sheets copy. It does not authorize a correction in the working workbook or production.

## 1. Safety gate and test environment

1. Create a new disposable copy from a verified backup. Do not use the original workbook.
2. Confirm the spreadsheet ID is different from the working/production spreadsheet ID. Record the disposable ID in the test record only.
3. Restore the exact integration source at code/test commit `3f366cfdf9aa116fe514689a80d76ea8672484c1` from `feature/apps-script-modular-architecture`. Do not combine source files from different commits.
4. Confirm production Supply Correction modules `48–60`, the schema registry, operation executor and FIFO modules are present. Copy `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs` separately as a test-only probe; it is excluded from the production source manifest. Run source syntax/quality workflows for the exact code/test commit.
5. Record the workbook timezone, v4 schema headers, `fifo_state_version`, `fifo_ledger_sequence_cursor`, current maximum `ledger_sequence`, and current pending-operation/FIFO-run state.
6. Verify there are no pending stock operations or unfinished FIFO runs. If there are, stop and resolve them using the existing recovery procedure before starting this test.
7. Take a fresh backup of the disposable copy and verify its read-back. Preserve the pre-test backup and do not overwrite it during the test series.

**Stop conditions:** wrong spreadsheet ID, unverified backup, schema mismatch, missing v4 prerequisites, cursor behind the ledger, pending operation, non-committed FIFO run, or any source mismatch. Do not try to repair the test workbook implicitly as part of this acceptance.

## 2. SC-01 source audit

Run the read-only audit for a received supply with a known committed `SUPPLY_RECEIVE` operation:

```javascript
di3AuditSupplyCorrectionSource(SUPPLY_ID)
```

Expected:
- `status === "READY"`;
- source receipt operation and payload hash agree;
- every receipt line maps to exactly one source item, StockLedger movement, StockMovementDetails row and StockLots row;
- active allocations plus remaining lot cache reconcile to each source lot's initial quantity;
- repeated/missing/extra/mismatched records return BLOCKED;
- workbook values, formulas and metadata remain unchanged.

Run negative cases only on disposable fixtures/copies: missing source movement, duplicate movement, mismatched product/variant/quantity, altered timestamp, missing detail/lot, and allocation/cache mismatch. Each must fail closed without repair or writes.

## 3. SC-02/SC-03 relation and FIFO acceptance

Use isolated disposable fixtures; do not edit the real receipt rows.

| Scenario | Expected result |
|---|---|
| REPLACE one source line | Original movement becomes ineffective; replacement inbound movement is effective at the original receipt time |
| REMOVE a source line | Source movement is excluded; insufficient remaining stock blocks replay |
| ADD a line | Replacement movement is included without a source movement |
| REMOVE + ADD across products | Both source and replacement products are in replay scope |
| Correction relation chain fixture | Only the final replacement remains effective; cycles/duplicate mappings fail closed |
| PREPARED relation | Visible only to the exact pending operation ID |
| COMMITTED relation + uncommitted operation | Hidden from ordinary replay; visible only to the exact recovery operation where allowed |
| Invalid movement kind/product/supply/timestamp | Replay blocks before publishing the projection |

Check that original StockLedger, StockMovementDetails, StockLots identity/source fields and original receipt payload remain unchanged. The mutable `StockLots.remaining_quantity` cache may change only through the F-06 archive/replay protocol; the old cache value must first be present in the archive.

## 4. SC-04 read-only preview probe

Run on the disposable workbook only:

```javascript
di3RunSupplyCorrectionPreviewRuntimeProbe(SUPPLY_ID, CORRECTION_SPEC)
```

The probe snapshots all workbook sheets, including hidden/auxiliary sheets, and compares values, formulas, notes, number formats, backgrounds, font colors/weights, data validations, frozen panes, visibility, sheet IDs and grid dimensions.

Interpretation:
- `status: "PASS"`, `preview.status: "READY"`, `workbook_unchanged: true`: read-only preview completed and the covered workbook state did not change.
- `PREVIEW_BLOCKED_NO_SIDE_EFFECT`: preview was rejected without a detected write. This is **not** a successful preview; investigate the reason.
- `SIDE_EFFECT_DETECTED` or `workbook_unchanged: false`: stop immediately, preserve the workbook for investigation, and do not call the mutating API.

A PASS does not prove that a correction commit/recovery works. It only accepts the read-only preview path.

### Preview assertions

Review the returned values independently:
- source fingerprint matches the SC-01 audit;
- goods, discounts, shipping and final total match the approved correction specification;
- line quantities equal `units_per_pack × packs`;
- replacement movements preserve the original `effective_at` and `recorded_at`;
- affected product scope contains every original and replacement product, including removed products;
- candidate FIFO has no unexplained negative stock and all allocations/remaining lots reconcile;
- fractional unit costs retain full precision in the candidate replay;
- no operation, relation, ledger, detail, lot, allocation, archive, cost-history, product, variant or AppMeta row was added or changed.

## 5. SC-04 failure/recovery acceptance

**This section requires a separate explicit approval before running any mutating correction, even on the disposable copy.** Use a fresh restore from the verified disposable backup for each failure point. Do not attempt multiple fault cases on a partially failed workbook unless its state has first been fully reconciled.

The operation's intended write order is:

1. immutable operation registration and payload;
2. PREPARED relation journal events (appended immediately after registration, before the executor starts);
3. replacement StockLedger, StockMovementDetails and StockLots rows;
4. supply document/item projection;
5. F-06 archive and full FIFO replay/projection;
6. ProductCostHistory append;
7. COMMITTED relation events;
8. `fifo_supply_correction_fingerprint` AppMeta update;
9. current PackVariants reconciliation;
10. supply register/form validation refresh;
11. final Operations commit by the shared executor.

For each boundary, inject an interruption immediately after that boundary has completed but before the next one starts. Use a test-only fault-injection build or a controlled disposable test harness; do not add a generally callable failpoint to production code.

After each interruption:
- confirm the operation remains PREPARED/RETRYABLE, not falsely COMMITTED;
- run the normal pending-operation recovery path;
- confirm recovery resumes the same operation and does not create duplicate movement, detail, lot, relation, cost-history or archive records;
- confirm source receipt payload/hash and immutable source rows are unchanged;
- confirm effective relation fingerprint, FIFO run, F-06 archive, allocation projection, lot cache and cost-history rows agree;
- confirm the Operations row becomes COMMITTED only after all target projections are verified;
- rerun source audit/read-only preview and relevant FIFO/order read models.

Also test interruption during each multi-row append/batch stage, not only between high-level stages. If the runtime cannot safely reproduce a partial batch write, record that case as NOT TESTED rather than assuming it is covered.

### F-06 FULL replay recovery — correction-aware input contract

The initial FULL replay and its recovery must use the same effective FIFO input, not raw source tables:

- Resolve the correction relation map with the exact `operation_id` stored in the PREPARED replay event. This makes that operation's PREPARED/RETRYABLE relation visible to its own recovery only.
- Rebuild the effective snapshot from StockLedger, StockMovementDetails and StockLots. Superseded source movements/lots must be excluded from replay, replacement movements/lots retained, and original source lot rows retained separately for F-06 archival.
- Recompute the replay input fingerprint using the same envelope as the original FULL run: effective replay-input fingerprint plus the correction relation-map fingerprint. It must equal the PREPARED event's immutable input fingerprint.
- Rebuild allocations from the effective snapshot. The target lot-cache map must set superseded source lots to zero while retaining candidate balances for effective lots; archive and state-watermark updates must cover all physical lot rows and all affected products, including REMOVE-only products.
- If the relation map, operation-scoped snapshot or fingerprint differs, fail closed and quarantine as an integrity error. Never fall back to raw tables for an operation-backed correction replay.

A source regression now covers an operation-scoped PREPARED REPLACE relation, effective movement/detail/lot selection, the composite fingerprint contract, affected product scope and superseded-lot cache zeroing. This is source/CI evidence only; the interruption point after F-06 PREPARED and before projection replacement remains a required disposable-workbook test. A further behavioral regression now exercises pending correction-aware PRODUCT replay through `di3RecoverPendingFifoReplaysForRun_`: it verifies operation-scoped relation loading, root FIFO order aliases, return-lot valuation overlay on physical projection and product-state rows, and immutability of the persisted StockLots cost fields. FIFO/StockCore passes 52/52. On source/test commit `19fd3673cfe79f08ea8c85676dae0140d0edaae0`, Apps Script quality gates passed (including the 197/197 supply-domain/correction runner), Release pipeline checks passed, and the installation package build passed: [quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46362802716), [release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46362802737), [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46362802724). These results validate source and deterministic test harnesses only; they do not replace F-06 interruption/recovery acceptance on a disposable workbook.

The final supply-register refresh (stage 10) is also retry-safe at source level: it writes the rebuilt target rows before clearing stale trailing rows, and its date/time reader prefers the first row for a supply ID while stale duplicates may remain. This preserves the user-entered next-stage date/time values if a refresh is interrupted between target write and trailing-row cleanup. The structural regression is included in the supply-domain quality gate; a disposable-workbook interruption test is still required.

The append-only stages now also perform mandatory post-write read-back:

- Replacement ProductCostHistory rows: each payload source_key must be unique; after append every expected key must exist exactly once and columns product_id through note must match the immutable payload. Missing rows or altered contents stop the operation before relation COMMITTED. Retry appends only missing source keys.
- SupplyCorrectionEvents: after PREPARED/COMMITTED append, every requested relation_id + operation_id + event_type must exist exactly once with matching metadata and details_json; the complete event_sequence column is revalidated for positive unique integers. Partial writes stop the stage; retry preserves verified events and appends only missing events.

Deterministic source tests emulate a batch append persisting only its first row, assert that the first attempt fails closed, and verify that retry completes the missing row without duplicating the first. This does not emulate Google Sheets service behavior or replace the disposable-workbook failure-injection cases.

F-06 replay commit has an additional hard gate: before `COMMITTED`, the code must re-read active StockAllocations and StockLots for the exact replay scope (FULL or PRODUCT/PRODUCT_SET), rebuild both target fingerprints, and match the PREPARED event. A mismatch must leave the replay PREPARED/failed and must not append COMMITTED. After appending any FifoReplayEvents event, the event row itself is re-read and checked for exact sequence, event type and full-row fingerprint.

The deterministic FIFO test suite covers an event append that returns without persisting the row and a target allocation fingerprint mismatch that must block COMMITTED. It also covers a FifoAllocationRuns append that returns without persisting the run row; the replay pipeline must stop before archive/event staging until the run row is verified. The full FIFO replay runner passes 49/49. This remains source-level evidence; on a disposable workbook, inject interruption between allocation replacement and lot-cache update, after lot-cache update but before product-state write, after target projections but before replay COMMITTED, and after replay COMMITTED but before FIFO run status. For every point, verify actual allocation/lot fingerprints, event lifecycle and retry outcome.

## 6. Financial and stock acceptance cases

At minimum, cover:
- correction before any sale;
- correction after full consumption of an original lot;
- partial consumption across multiple lots;
- REMOVE of a product that has other received lots and historical sales;
- replacement with a different pack variant, including a 40-unit pack;
- discount/shipping allocation and fractional per-unit cost;
- return linked to an affected dispatch, in both orders: (a) correction before return, which must use the corrected active dispatch allocations; (b) return before correction, which must be blocked by the read-only preflight when its immutable `ORDER_RETURN` payload references an affected source lot. Test both COMMITTED returns and nonterminal PREPARED/RETRYABLE returns with no movement rows; both must block. A REJECTED return may pass only when no StockLedger/StockMovementDetails rows exist. The preflight must cross-check `V3_OrderItems` (`order_item_id`, order, product, dispatch movement and full returned quantity) and `StockMovementDetails.reversal_of_movement_id`; a multi-lot return must block if even one returned lot is affected. The two-pass revaluation and effective-cost overlays are now source-implemented; however, the production preflight still blocks every committed affected return until exact-head full CI and disposable-workbook runtime acceptance pass. See [ORDER_RETURN lot-cost revaluation design](./ORDER_RETURN_LOT_COST_REVALUATION_DESIGN.md) for the implementation contract and current gate.
- closed financial period/PeriodGuard;
- duplicate request with identical correction ID and identical payload;
- same correction ID with changed payload (must reject);
- concurrent correction attempt (must serialize/block);
- missing/duplicate relation, source movement, replacement movement, detail or lot (must fail closed).

Verify affected orders at order level: all lines in each affected order must retain consistent COGS/profit totals after replay, not only the line directly consuming the corrected lot.

## 7. Supply #17 acceptance data (do not execute yet)

The intended correction values to use for the preview, once the exact supply ID and catalog product/pack-variant IDs have been independently confirmed:

- Icarus Lab Pure: 3 packs × 20 units, 229 ₽ per pack; goods total 687 ₽.
- X-Raypad Obsidian Air 6.5: 12 packs × 40 units, 184.50 ₽ per pack; goods total 2,214 ₽.
- Goods total: 2,901 ₽.
- Seller discount: 0 ₽.
- Partner discount: 1,000 ₽.
- Shipping: 454 ₽.
- Final total: 2,355 ₽.
- Total received quantity: 540 units.

Expected proportional cost allocation:
- Icarus Lab Pure: discount 236.81 ₽, shipping 107.51 ₽, final line cost 557.70 ₽, unit cost 9.295 ₽.
- X-Raypad Obsidian Air 6.5: discount 763.19 ₽, shipping 346.49 ₽, final line cost 1,797.30 ₽, unit cost 3.744375 ₽.

Do not round unit cost to two decimals before FIFO storage/replay. Confirm the actual catalog `product_id` and `pack_variant_id` for both lines; do not create catalog records implicitly during correction.

The supply ID, product IDs and pack-variant IDs must be looked up from the disposable workbook. The values above do not authorize calling `di3CorrectReceivedSupply()`.

## 8. Evidence record and release gate

For every test, record:
- exact source commit and CI run URLs;
- disposable workbook identifier (private test record);
- backup identifier/hash and read-back result;
- test case, inputs and expected outcome;
- returned status, fingerprints and relevant operation/FIFO run IDs;
- before/after source immutability checks;
- recovery result and duplicate-count checks;
- PASS / FAIL / NOT TESTED with a short explanation.

SC-04 is accepted only when the read-only probe passes, all required failure/recovery cases pass, all financial/stock/order assertions pass, and the exact source/test commit has green quality-gates, release-pipeline and package workflows; subsequent documentation-only commits must also pass their applicable workflows.

**No live supply correction, PR merge, deployment or release is authorized by this runbook.** Supply #17 remains unchanged until runtime acceptance is complete and the user separately approves the exact mutating request.


## 9. Port-branch baseline and current source evidence

The active integration target is `feature/supply-correction-dev-port` → `dev` (PR #17). The runtime copy must use the exact tested commit from this port branch; do not restore the earlier `feature/order-product-lifecycle-compare-preview` source branch, because the port includes additional shared supply changes and updated module numbering.

At the time of this runbook update, the source baseline is `736a6d62cd828f2815b667bd9b275bf89a7901c5`. Its exact-head GitHub Actions results are:
- Apps Script Quality Gates: run 952 — PASS.
- Release Pipeline checks: run 1083 — PASS.
- Package Dots Inventory v4 installation bundle: run 854 — PASS.

This source evidence does not constitute runtime acceptance. Because this runbook change creates a new commit, rerun the applicable workflows on the resulting exact branch HEAD before treating it as the release candidate. PR #17 remains Draft until independent source review and disposable-workbook runtime acceptance are complete.


### Subsequent recovery hardening — 2026-11-30

A source review found that retrying the public `di3CorrectReceivedSupply()` command after replacement StockLedger rows had been appended, but before FIFO advanced its cursor, was blocked by the ordinary no-tail prerequisite. The retry path now permits a lagging cursor only for an existing PREPARED/RETRYABLE correction whose complete unprocessed tail is a subset of the exact immutable replacement payload; movement ID, product ID and ledger sequence must match. This covers partial multi-row append recovery while foreign tail events remain blocked. Regression coverage includes the normal blocked path, exact tail, partial append subset, foreign event and sequence mismatch.

Source commit: `ca85bfdddcdb2a22230c131df7b6a43ad64dbd5f`.
- Apps Script Quality Gates (run 961): **PASS**.
- Release Pipeline checks (run 1095): **PASS**.
- Package Dots Inventory v4 installation bundle (run 866): **PASS**.

These are exact-head source/CI results only. They do not replace the disposable-workbook interruption and recovery tests in Sections 5–8.


## 10. Current integration baseline — 2026-12-03

- Integration branch: `feature/apps-script-modular-architecture`.
- Code/test commit to restore for this acceptance: `3f366cfdf9aa116fe514689a80d76ea8672484c1`.
- Current branch HEAD: `53062e63ad7719f53d040614f072360f4855a3fb`; the four commits after the code/test commit are documentation-only.
- Exact code/test CI: [Quality Gates #1337](https://github.com/brusvv/dots_inventory-/actions/runs/47022850897), [Release Pipeline #1540](https://github.com/brusvv/dots_inventory-/actions/runs/47022850755), [Package #1455](https://github.com/brusvv/dots_inventory-/actions/runs/47022850729) — PASS.
- Supply Correction suites: **137/137 PASS**. This is source/CI evidence, not Apps Script/Sheets runtime acceptance.
- Production modules: `src/apps_script/48–60`. Test-only preview probe: `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs`.

The runbook remains **NOT RUN**. Do not execute the mutating correction API or failure-injection tests without a separate explicit approval and a fresh verified disposable restore.
