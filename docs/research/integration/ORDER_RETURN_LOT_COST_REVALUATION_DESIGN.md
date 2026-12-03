# ORDER_RETURN lot-cost revaluation — source design

Status: **SOURCE IMPLEMENTED — RUNTIME GATED**  
Branch: `feature/apps-script-modular-architecture`  
Baseline reviewed: `7eb2d3b17cbfb8a206c4059ffeb9d965685ce17a`  
Date: 2026-11-30

## 1. Decision

A received-supply correction must not be allowed to leave an already-created `ORDER_RETURN` lot valued at the cost captured before the correction.

The chosen direction is to treat the cost of a returned lot as a **derived FIFO valuation**, linked to the immutable return line and the recalculated allocation of its original dispatch. Do not rewrite the original return operation, its payload, StockLedger, StockMovementDetails, or the source fields of StockLots.

The original `ORDER_RETURN` payload remains the historical snapshot recorded when the return was accepted. A later correction records a new effective valuation in its own immutable `SUPPLY_CORRECTION` payload. The FIFO/read-model layer applies that valuation to an in-memory copy of the return lot.

This avoids:
- editing the original receipt/return event;
- adding compensating warehouse movements;
- changing the return date or recorded date;
- changing the unique movement/lot IDs;
- silently keeping stale return cost after dispatch COGS has been replayed.

## 2. Current source behavior and defect

In `16_DI3_OrderWorkflow.gs`:

1. `di3BuildOrderReturnPayload_()` reads the active `CONSUME` rows for each order item's `dispatch_movement_id`.
2. It writes one return payload line per dispatch allocation, including `original_dispatch_movement_id`, `source_lot_id`, quantity, cost status and cost in minor units.
3. `di3BuildOrderReturnRows_()` persists that captured cost into the new `ORDER_RETURN` StockLots row (`unit_cost`, `cost_status`, `total_cost_minor`).
4. `di3ApplyOrderReturnOperation_()` invokes the ordinary FIFO replay.

In `07_DI3_StockCore.gs`, the full replay reads the persisted StockLots cost columns as the cost of every inbound lot. It does not derive an ORDER_RETURN lot's cost from the latest replayed allocation of its original dispatch.

In `58_DI3_SupplyCorrectionOperation.gs`, the current preflight therefore blocks correction when a committed or resumable return refers to a source lot being corrected. This is the correct fail-closed behavior until the revaluation path exists.

## 3. Revaluation contract

For every committed return line in the replay scope, build a deterministic mapping:

`return_lot_id → (original_dispatch_movement_id, source_lot_root_id, quantity)`

The candidate dispatch allocation is resolved by:

- the exact `original_dispatch_movement_id`;
- `allocation_type = CONSUME`;
- the exact product;
- the effective lot whose in-memory FIFO ordering alias resolves to the same root lot as `source_lot_id`.

The replacement lot may have a new persisted `lot_id` and `movement_id`. The lookup must use the correction-chain root alias established by `di3ApplySupplyCorrectionFifoOrderAliases_()`, not string parsing, display text or `StockLots.note`. The returned lot's `unit_cost` must be recomputed as `total_cost_minor / 100 / quantity`, matching the existing ORDER_RETURN payload builder; do not copy the source lot's nominal unit cost when cent-level allocation makes the exact average differ. Preserve the original dispatch allocation's own unit cost inside `source_allocation_fingerprint`.

A return line is revaluable only when the mapping is unambiguous:
- exactly one effective lot maps to the source root;
- exactly one dispatch allocation maps to that effective lot;
- allocation quantity equals the immutable return-line quantity;
- product identity and return movement/lot linkage reconcile;
- the original dispatch event sorts strictly before the return event under the canonical FIFO event comparator.

If any condition is not met (REMOVE without a replacement identity, changed allocation split, quantity mismatch, missing/duplicate rows, ambiguous correction chain, or event-order ambiguity), correction must fail closed. Do not assign an average or guess which replacement stock the physical returned item represents.

This deliberately supports only one-to-one provenance that can be proven from existing immutable records. More complex remapping can be designed later as a separate capability.

## 4. Replay algorithm — two passes

A single pass cannot both discover the corrected dispatch allocation and use its cost on the later return event. Use two deterministic passes:

### Pass A — corrected dispatch allocation

1. Build the effective stock stream from immutable ledger/details/lots and the exact correction relation map.
2. Exclude superseded receipt movements and retain replacement movements with inherited root FIFO ordering aliases.
3. Run the ordinary FIFO planner.
4. Resolve each return line in scope against this pass's dispatch allocations using the contract in section 3.
5. Produce a sorted `return_lot_revaluations[]` list with return lot/movement IDs, dispatch movement ID, source root lot ID, quantity, new cost status, unit cost, total cost in minor units, and a source-allocation fingerprint.

### Pass B — replay with derived return-lot costs

1. Clone the effective StockLots rows; do not mutate rows returned from Sheets.
2. Apply each validated revaluation to the corresponding clone only:
   - StockLots index 10 (sheet column 11) / cost status;
   - StockLots index 9 (sheet column 10) / unit cost;
   - StockLots index 14 (sheet column 15) / total cost in minor units.
3. Run FIFO again using the overlaid clone.
4. Assert that every dispatch allocation produced by Pass B is identical to Pass A. A difference means the assumption that the return event follows dispatch is false; abort.
5. Use Pass B for the target allocation projection, lot remaining quantities, order snapshots and downstream COGS.
6. Include the sorted revaluation list/fingerprint in the replay input fingerprint.

The cost override must not alter the quantity/order of any earlier dispatch event. It only changes the valuation of the returned inbound lot and the cost of subsequent sales that consume it.

## 5. Persistence, F-06 and recovery

Persist `return_lot_revaluations[]` in the immutable `SUPPLY_CORRECTION` operation payload before the operation is registered. The payload is the deterministic recovery input; a retry must not recompute a different target from partially replaced active allocations.

The operation-scoped effective FIFO snapshot must apply:
- committed revaluation payloads for ordinary replay/read models;
- the exact pending correction's revaluation payload only when `include_operation_id` matches that correction.

The revaluation fingerprint must participate in:
- candidate FIFO input fingerprint;
- FifoReplayEvents PREPARED/COMMITTED identity;
- committed correction replay selection during recovery.

F-06 remains responsible for archiving the pre-replay active StockAllocations projection and StockLots remaining-quantity cache before replacement. The existing immutable ORDER_RETURN payload retains the original return-time cost; the immutable correction payload retains the new effective return-lot cost and its source dispatch-allocation fingerprint. Together these preserve the before/after valuation evidence without rewriting either source event.

On recovery, rebuild the same two-pass candidate from the immutable correction payload and exact operation-scoped relation map. Verify F-06 source archives and target allocation/lot-cache fingerprints before treating replay as committed. Do not start a second unrelated replay to repair a partially committed revaluation.

## 6. Integration points

Source integration now routes the same derived valuation through the following paths:

1. `52_DI3_SupplyCorrectionFifoPreview.gs`: calculate the two-pass candidate and return the revaluation list/fingerprint.
2. `58_DI3_SupplyCorrectionOperation.gs`: validate nonterminal return operations and persisted committed return lots, collect affected committed return lines, pass them into candidate proof, and store the final revaluation list/fingerprint in the immutable correction payload. The final wrapper guard still blocks committed affected returns until exact-head CI and disposable-workbook runtime acceptance are accepted; after that gate, candidate proof becomes the allow/deny decision.
3. `50_DI3_SupplyCorrectionRelations.gs` / `54_DI3_SupplyCorrectionFifoIntegration.gs`: resolve correction payload revaluation overlays for the exact committed/pending correction and apply them to cloned effective lot rows.
4. `24_DI3_IncrementalFifo.gs`: full replay, F-06 recovery and incremental product replay must receive the same effective return-lot overlay.
5. `07_DI3_StockCore.gs`: product valuation, warehouse dashboard, inventory summary and historical FIFO valuation must use the same overlay. A read model must not report the raw stale StockLots cost while FIFO replay uses a revalued cost.
6. `16_DI3_OrderWorkflow.gs`: a return created after correction must continue to capture the corrected active dispatch allocation, as it does now. The immutable return payload remains an event-time snapshot.
7. All preview/recovery/read paths must fail closed if an expected overlay is missing, duplicated, has a wrong hash, or does not match the dispatch/return linkage.

Do not remove the production fail-closed guard or add a user-facing menu command until the exact source head passes full CI and disposable-workbook runtime acceptance.

## 7. Required source regressions

- Return before correction: same product/variant/quantity REPLACE; dispatch allocation amount is unchanged; return lot effective cost changes to the corrected dispatch allocation.
- Correction before return: newly created return payload uses the already-corrected active dispatch allocation.
- Multi-lot order return: each return line maps to exactly one dispatch allocation; all lines reconcile to the order item quantity.
- Multiple replacement generations: source lot IDs resolve to the original root through the full correction chain.
- FREE and UNKNOWN cost statuses preserve their semantics.
- Missing, duplicate or inconsistent OperationPayloads/Operations/StockLedger/StockMovementDetails/StockLots/V3_OrderItems fail closed.
- PREPARED/RETRYABLE return operations block correction; REJECTED with no persisted stock rows may be ignored; a non-COMMITTED return with any persisted movement row blocks.
- REMOVE, cross-product REMOVE+ADD, ambiguous same-product relation, missing root alias, changed dispatch allocation split and quantity mismatch block rather than guess.
- Dispatch and return with equal effective timestamps are ordered by the canonical `effective_at → recorded_at → root movement identity` comparator; if dispatch does not precede return, block.
- Pass A and Pass B dispatch allocation fingerprints are identical.
- A later sale consuming the revalued return lot receives the corrected cost.
- Correction input and source return payload/ledger/detail/lot source rows remain unchanged.
- Replay input fingerprint changes when the return valuation changes.
- F-06 recovery after each write boundary reproduces the same target without duplicate allocations, source rows or archives.
- Payload size limit is enforced before operation registration.

## 8. Runtime acceptance changes

The source implementation is present in this branch, but the production guard remains deliberately fail-closed:

- return before correction: still BLOCKED by `di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_` until runtime acceptance;
- correction before return: supported by the existing dispatch-allocation capture path, but still requires disposable-workbook verification;
- revaluation of already-created return lots: implemented in candidate/replay/read-model source paths, but not yet enabled for mutation.

After exact-head CI and separate runtime approval, the guard may be changed to allow only proven one-to-one mappings:
- return before correction + one-to-one replacement mapping: PASS only if the returned lot effective cost equals the corrected dispatch allocation and downstream FIFO/valuation/COGS reconcile;
- ambiguous or non-one-to-one mapping: BLOCKED with no workbook side effects.

Runtime tests must inspect both the immutable event-time cost and the effective revalued cost, then confirm the next sale consumes the revalued layer. Run every mutating/failure-injection case only on a restored disposable workbook with a verified backup and separate approval.

**No working workbook, production data or Apps Script runtime was used for this implementation. No supply correction, FIFO rebuild, deployment or merge is authorized by this document.**

## 9. Source implementation update — 2026-11-30

Implemented on `feature/order-product-lifecycle-compare-preview`:

- `52_DI3_SupplyCorrectionFifoPreview.gs`: candidate preview now applies root FIFO ordering aliases and performs Pass A / Pass B return-lot valuation proof. It rejects ambiguous lot mapping, changed allocation quantity, invalid chronology and differing Pass A/Pass B dispatch allocation fingerprints.
- `54_DI3_SupplyCorrectionFifoIntegration.gs`: builds immutable revaluation records, applies valuation only to cloned lot rows, preserves row-number/FIFO aliases, reads and verifies committed or exact-operation pending revaluation payloads, and applies the overlay to effective FIFO snapshots. The overlay also verifies the persisted lot still matches its immutable ORDER_RETURN event-time cost; an idempotent second application is accepted only when a source-allocation fingerprint marker is present.
- `58_DI3_SupplyCorrectionOperation.gs`: discovers and validates persisted ORDER_RETURN lots and includes candidate revaluation records/fingerprint in the immutable correction payload. The final production guard still blocks committed affected returns until runtime acceptance.
- `24_DI3_IncrementalFifo.gs`: FULL replay, FULL and PRODUCT recovery, ordinary incremental tail, PRODUCT replay, and all three FIFO preflight entry points use correction-aware effective costs and root FIFO lot ordering. Recovery fingerprints include the correction-aware product input.
- `07_DI3_StockCore.gs`: product valuation, inventory valuation summary, warehouse dashboard and historical FIFO valuation apply the same effective return-lot cost overlay.
- `09_DI3_StockCoreTests.gs` and `55_DI3_SupplyCorrectionFifoIntegrationTests.gs`: regressions cover incremental consumption of a revalued return lot, candidate two-pass replay, immutable source rows, replacement root mapping, FREE/UNKNOWN semantics, exact pending-operation payload scope, chronology and fail-closed ambiguous mappings.

Focused isolated source harness results on this branch:
- StockCore/FIFO: **51/51 PASS**.
- Supply-correction FIFO preview: **7/7 PASS**.
- Supply-correction FIFO integration: **31/31 PASS**.
- Supply-correction execution core: **29/29 PASS**.

These were executed by compiling the fetched source modules in an isolated V8 harness with deterministic `Utilities` stubs. They are not the full repository Node runner, GitHub Actions, Google Apps Script runtime or disposable-workbook acceptance. Exact-head full CI and all runtime acceptance remain open.


## Current integration gate — 2026-12-03

The design is integrated in `feature/apps-script-modular-architecture`. The two-pass ORDER_RETURN revaluation remains source-implemented and regression-tested, but the production guard in `58_DI3_SupplyCorrectionOperation.gs` still blocks correction when a committed return references an affected source lot. Do not remove that guard until the disposable-workbook runtime acceptance and financial/order reconciliation pass. Current source/test CI is green on `3f366cfdf9aa116fe514689a80d76ea8672484c1`; the working branch HEAD `53062e63ad7719f53d040614f072360f4855a3fb` differs only by documentation commits.
