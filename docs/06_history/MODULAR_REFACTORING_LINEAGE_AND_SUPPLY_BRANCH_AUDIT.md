# Modular refactoring lineage and supply-branch source audit

Date: 2026-12-03  
Repository: `brusvv/dots_inventory-`  
Audit branch: `feature/apps-script-modular-architecture`  
Compared branch: `feature/supply-correction-dev-port`  
Modular HEAD at audit start: `ce671902241fe59d64e524f08ff27d6306b67baa`  
Supply HEAD at audit start: `de871279c3ed51060ffd0544c624f3b66c431235`  
Common ancestor: `bb89cf595e08be0744533e9c1a8d883d325f0370`  
Status: source-level comparison completed for the files listed below; selective port and regression validation remain open. No source files were overwritten as part of this audit record.

## 1. Audit rules

- The supply branch is treated as a source of candidate later fixes, not as a branch to merge wholesale.
- Compare function bodies and dependencies, not only file timestamps, line counts, or commit counts.
- For files that were split, compare each extracted function against its original monolithic owner in the supply branch.
- Do not copy a newer function until all referenced functions, constants, schema assumptions, tests, and operation contracts are checked.
- Keep the original module boundaries in the modular branch. Port behavior into the current owner module; do not reintroduce old monolithic files.
- Preserve both branch refs. No merge, branch deletion, production update, or live Apps Script operation is authorized by this audit.

## 2. Branch topology

Both branches share `bb89cf595e08be0744533e9c1a8d883d325f0370`. Current comparison reports:
- modular branch: 514 commits ahead of supply branch and 62 behind;
- supply branch: 62 commits ahead of modular branch and 514 behind.

This does not prove that the modular branch was created from the current supply branch. It proves that the two lines share the same recorded base and have since diverged.

## 3. Refactoring lineage — original file names and extracted functions

The following mappings are confirmed by the A1 implementation record and extraction commits.

| Refactoring stage | Original file in the flat source tree | Extracted module | Functions moved | Evidence |
|---|---|---|---|---|
| A1.1 | `00_DI3_AppConfig.gs` | `00_DI3_TimeZoneDiagnostics.gs` | `di3PreflightTimeZoneConfig_()`, `di3ShowTimeZoneConfiguration()` | [commit b1da79e](https://github.com/brusvv/dots_inventory-/commit/b1da79eb01ca4760394490a13f79b23a0459d50b) |
| A1.2 | `07_DI3_StockCore.gs` | `00_DI3_DateCore.gs` | `di3ToDate_()`, `di3ToMillis_()` | [commit 554215f](https://github.com/brusvv/dots_inventory-/commit/554215f5370996b09ab8f8b1efbc68aca524200e) |
| A1.3 | `30_DI3_MoneyCore.gs` | `30_DI3_MoneyMigration.gs` | `di3RunMoneyMinorUnitsMigration()` | [commit e179a8a](https://github.com/brusvv/dots_inventory-/commit/e179a8ad0a1347174ae71593e72c5aa153987a1d) |
| A1.4a | `07_DI3_StockCore.gs` | `00_DI3_SchemaRegistry.gs` | `di3FindRowByFirstColumn_()`, `di3FindRowByColumnValue_()` | [commit deae91a](https://github.com/brusvv/dots_inventory-/commit/deae91a81d422714eb73ac4bd60538769b3d32d3) |
| A1.4b | `07_DI3_StockCore.gs` | `00_DI3_OperationState.gs` | `di3BuildManualOperationPayloadHash_()`, `di3GetPendingStockOperations_()`, `di3AssertNoPendingStockOperations_()` | [commit 5ce0f60](https://github.com/brusvv/dots_inventory-/commit/5ce0f604e7f1689feca24cc558ea2f66613875d0) |
| A1.4c | `07_DI3_StockCore.gs` | `24_DI3_IncrementalFifo.gs` | `di3UpdateFifoRunStatus_()` | [commit 2917466](https://github.com/brusvv/dots_inventory-/commit/2917466006372dd112af14e928ca5e7165d125c1) |

The extraction rationale and implementation notes are preserved in [A1_BUILDER_IMPLEMENTATION.md](../research/apps-script/a1-builder/A1_BUILDER_IMPLEMENTATION.md), sections A1.1–A1.4.

## 4. Extracted-function comparison against the supply branch

| Extracted module | Legacy source in supply branch | Result |
|---|---|---|
| `00_DI3_TimeZoneDiagnostics.gs` | `00_DI3_AppConfig.gs` | Both extracted function bodies match the legacy source exactly. |
| `00_DI3_DateCore.gs` | `07_DI3_StockCore.gs` | Both extracted function bodies match the legacy source exactly. |
| `30_DI3_MoneyMigration.gs` | `30_DI3_MoneyCore.gs` | Migration function body matches exactly. |
| `00_DI3_OperationState.gs` | `07_DI3_StockCore.gs` | Hash and pending-operation assertion match; pending-operation mapper has a small body difference requiring review. |
| `00_DI3_SchemaRegistry.gs` | `07_DI3_StockCore.gs` | The two generic row-lookup helpers remain in StockCore on the supply branch; compare against the extracted wrappers, not the same-named SchemaRegistry file. |
| `24_DI3_IncrementalFifo.gs` | `07_DI3_StockCore.gs` | FIFO run-status persistence remains in StockCore on supply branch; the extracted implementation differs and needs a targeted review before any update. |

No automatic replacement of extracted modules is justified by file age alone.

## 5. Candidate changes in non-split application modules

Function inventory was compared by name and normalized function-body text. A function listed as changed has different bodies between the current modular branch and supply branch. The list identifies review targets; it is not an approval to overwrite the complete file.

| File | New functions present on supply branch | Existing functions with different bodies |
|---|---|---|
| `03_DI3_PackVariants.gs` | `di3GetOrCreatePackVariants_()` | None detected |
| `11_DI3_SupplyDomain.gs` | `di3LoadSupplyFormLineSnapshot_()`, `di3BuildSupplyLoadedLineRows_()` | `di3GetProductFormOptionIndex_()`, `di3SetSupplySelectorValidation_()`, `di3SetSupplyDraftEditContext_()`, `di3SaveSupplyDraft()`, `di3GetSupplyFormLoadSummary_()`, `di3GetSupplyDraftSummary()`, `di3PreviewSupplyForm()`, `di3ResolveSupplyFormLines_()`, `di3RefreshSupplyFormValidations()`, `di3NewSupplyForm()`, `di3LoadSelectedSupplyDraft()`, `di3SupplyFormOnEdit()` |
| `12_DI3_SupplyReceiving.gs` | `di3SupplyStatusHistoryEventMatches_()`, `di3ValidateSupplyReceiptLineIdentities_()` | `di3ApplyNextSupplyStageFromForm()`, `di3EnsureSupplyStatusHistory_()`, `di3AdvanceSupplyStatus()`, `di3BuildSupplyReceiptPayload_()`, `di3EnsureSupplyCostHistory_()`, `di3SetCurrentPackVariantsFromReceipt_()`, `di3CompleteSupplyReceipt_()`, `di3GetSelectedSupplyRegisterRow_()`, `di3TransitionSelectedSupply_()`, `di3CancelSupplyByNumber_()`, `di3GetSupplyRegisterEffectiveDates_()`, `di3RefreshSupplyRegister()`, `di3BuildRecoverPendingOperationsConfirmationText_()`, `di3RecoverAllPendingOperations()` |
| `16_DI3_OrderWorkflow.gs` | `di3NormalizeOrderProjectionRow_()`, `di3AssertOrderProjectionRowsPersisted_()` | `di3RefreshAllOrderFifoSnapshots_()` |
| `23_DI3_PeriodGuard.gs` | `di3GetPeriodCloseBlockingOperationTypes_()` | `di3AssertNoPendingOperationsBeforePeriodClose_()` |
| `27_DI3_OperationExecutor.gs` | `di3NormalizeOperationJournalValue_()`, `di3AssertOperationJournalValues_()`, `di3ExecutePreparedOperationLocked_()`, `di3RecoverPreparedOperationsLocked_()` | `di3GetOperationHandlerRegistry_()`, `di3ReadVerifiedOperationPayload_()`, `di3RegisterPreparedOperation_()`, `di3StartOperationAttempt_()`, `di3FinishOperationAttempt_()`, `di3ResolveStaleOperationAttempts_()`, `di3ExecutePreparedOperation_()`, `di3RecoverPreparedOperations_()`, `di3RequeueQuarantinedOperation()` |
| `36_DI3_SupplyFullEdit.gs` | `di3IsSupplyFullEditFinancialInputRange_()`, `intersects()`, `di3RefreshSupplyFullEditFinancialPreview_()`, `di3BuildSupplyFullEditItemProjectionPlan_()` | `di3BuildSupplyFullEditSnapshot_()`, `di3EnableFullSupplyEditMode()`, `di3EndFullSupplyEditMode()`, `di3BuildSupplyFullEditPlan_()`, `di3SaveFullSupplyEdit()`, `di3ApplySupplyDocumentEditOperation_()` |

### Shared-core files with special handling

| File | Finding | Required action |
|---|---|---|
| `00_DI3_SchemaRegistry.gs` | Supply branch has a newer/different `di3EnsureCoreFoundationSchemas_()`; modular branch has extracted row lookup helpers and a public `di3GetSpreadsheet()` facade absent on supply branch. | Port schema logic selectively while preserving extracted helpers and facade. |
| `07_DI3_StockCore.gs` | Supply branch has six changed shared functions, but also contains helpers deliberately extracted into DateCore, OperationState, SchemaRegistry and IncrementalFifo. | Port only reviewed stock-domain function bodies; do not restore extracted helpers into StockCore. |
| `24_DI3_IncrementalFifo.gs` | Supply branch has 17 changed shared function bodies and four new functions; one old helper moved out. It contains correction-aware replay/recovery and projection read-back verification. | Highest-priority targeted port. Trace Supply Correction dependencies and tests before importing. |
| `30_DI3_MoneyCore.gs` / `30_DI3_MoneyMigration.gs` | The migration workflow body matches across branches; MoneyCore is otherwise split in the modular branch. | Preserve split; compare remaining money primitives/schema helpers separately. |

## 6. Initial priority and safety classification

1. **P0 — FIFO/replay integrity:** `24_DI3_IncrementalFifo.gs`; correction-aware replay input, replay recovery, projection read-back and event ordering. Requires Supply Correction dependencies and regression tests.
2. **P1 — supply identity and receipt safety:** `11_DI3_SupplyDomain.gs`, `12_DI3_SupplyReceiving.gs`, `03_DI3_PackVariants.gs`; loaded-line snapshots, stable row identity, receipt-line validation, pack-variant projection.
3. **P1 — operation journal/concurrency:** `27_DI3_OperationExecutor.gs`; locked execution/recovery and journal read-back validation.
4. **P1 — full supply edit:** `36_DI3_SupplyFullEdit.gs`; financial preview, item projection plan and snapshot changes.
5. **P2 — order/period guards:** `16_DI3_OrderWorkflow.gs`, `23_DI3_PeriodGuard.gs`.
6. **P2 — stock and schema:** `07_DI3_StockCore.gs`, `00_DI3_SchemaRegistry.gs`; preserve module extraction boundaries.
7. **P3 — associated regression tests:** `09_DI3_StockCoreTests.gs`, `13_DI3_CatalogAndSupplyTests.gs`, `14_DI3_SupplyReceivingTests.gs`, `18_DI3_OrderTests.gs`, `37_DI3_SupplyFullEditTests.gs`, `41_DI3_SystemSafetyUxTests.gs`, and the FIFO replay harness.

## 7. Historical next audit/port gates (superseded by sections 14–15)

- [ ] Inspect complete diffs for every changed shared function, not only the function inventory.
- [ ] Trace new FIFO functions to Supply Correction modules, constants, operation handlers, schemas and test fixtures.
- [x] Historical question resolved in sections 14–15: Supply Correction application/test files are 48–60; read-only probe 61 is separate under `runtime/probes/` and is not an application module.
- [ ] Inspect tests added on supply branch and adapt them to the modular test loaders.
- [ ] Port non-split changes function-by-function, retaining extracted module boundaries.
- [ ] Port split-module behavior only after comparing each legacy function with its extracted owner.
- [ ] Update source manifest and relevant test loaders if modules are added.
- [ ] Run targeted tests, full CI, and bundle/package checks on the exact final commit.
- [ ] Keep disposable Apps Script runtime acceptance separate from Node/CI acceptance.

## 8. Evidence limitations

- The branch compare endpoint supplies per-file status and line counts; function-level inventory was generated by parsing function declarations and extracting brace-delimited bodies. This detects body differences but does not prove semantic equivalence or resolve dynamic dispatch/property calls.
- Tests and runtime probes are separate from production source. Their passing state must be verified at the exact target commit after each port.
- The supply branch is a candidate reference. A newer function can rely on newer schemas, operation contracts or modules absent from the modular branch.
- No live Google Sheets/Apps Script/Drive runtime acceptance is claimed by this report.


## 9. Selective split-module synchronization — 2026-12-03

Two low-risk, self-contained updates were ported from the newer supply-branch implementations while preserving the modular file ownership:

1. `00_DI3_OperationState.gs` — `di3GetPendingStockOperations_()` now includes `SUPPLY_CORRECTION` in the stock-operation types guarded against pending/retryable/quarantined operations. The function remains in OperationState; it was not copied back into StockCore.
   - Supply reference: `feature/supply-correction-dev-port`, `src/apps_script/07_DI3_StockCore.gs`, blob `01be98c19cea31287bd2a5227dcc6e0bcb15d643`.
   - Modular commit: [a383864](https://github.com/brusvv/dots_inventory-/commit/a38386438bb0ca3037b980502608127b850d6662).

2. `24_DI3_IncrementalFifo.gs` — `di3UpdateFifoRunStatus_()` now reads the persisted row back and verifies status, committed timestamp, allocation count and error text. A mismatch throws an integrity-marked error. This preserves the extracted FIFO owner and adds the durable read-back gate from the supply branch.
   - Supply reference: `feature/supply-correction-dev-port`, `src/apps_script/07_DI3_StockCore.gs`, same source blob as above.
   - Modular commit: [f516b57](https://github.com/brusvv/dots_inventory-/commit/f516b570644781b94192295cbf79f87dae1fdaee).

The following extracted functions were confirmed identical between the modular module and their original owner in the supply branch:
- DateCore: `di3ToDate_()`, `di3ToMillis_()`;
- TimeZoneDiagnostics: `di3PreflightTimeZoneConfig_()`, `di3ShowTimeZoneConfiguration()`;
- MoneyMigration: `di3RunMoneyMinorUnitsMigration()`;
- OperationState: `di3BuildManualOperationPayloadHash_()`, `di3AssertNoPendingStockOperations_()`.

The pending-operation mapper difference was the missing `SUPPLY_CORRECTION` operation type and is now ported. The FIFO run-status function difference was the missing read-back verification and is now ported.

## 10. Exact-head CI after the selective split-module updates

Target HEAD: `f516b570644781b94192295cbf79f87dae1fdaee`.

- Apps Script quality gates: PASS — [run 47018647769](https://github.com/brusvv/dots_inventory-/actions/runs/47018647769).
- Release pipeline checks: PASS — [run 47018647705](https://github.com/brusvv/dots_inventory-/actions/runs/47018647705).
- Package installation bundle: PASS — [run 47018647773](https://github.com/brusvv/dots_inventory-/actions/runs/47018647773).

These checks establish source syntax, Node regression and package/build acceptance only. They do not establish Apps Script/Sheets/Drive runtime acceptance.

## 11. Remaining newer split-module candidates — not yet ported

The supply branch's `24_DI3_IncrementalFifo.gs` also contains:
- `di3FifoLotCompare_()`;
- `di3BuildFifoFullReplayRecoveryInput_()`;
- `di3BuildCorrectionAwareProductFifoReplayInputFingerprint_()`;
- `di3AssertFifoProjectionReadBack_()`;
- 17 changed existing FIFO function bodies.

These are not safe standalone copies. They depend on the Supply Correction relation map, effective movement/detail/lot projections, correction-aware fingerprints, return-lot valuation overlays and the newer Supply Correction modules. Port them together with their dependencies and tests; do not transplant only the four declarations.

The supply branch's `00_DI3_SchemaRegistry.gs` also has a different `di3EnsureCoreFoundationSchemas_()`, but it calls migration functions from the older centralized schema path. The modular branch deliberately moved existing-workbook migration dispatch into setup. Preserve the modular migration boundary and reconcile the required schema guards rather than replacing this function wholesale.

The next source-port phase remains open for non-split shared modules and their tests, especially SupplyDomain, SupplyReceiving, OperationExecutor, SupplyFullEdit, PackVariants, OrderWorkflow and PeriodGuard.


## 12. Operation executor and supply workspace synchronization — 2026-12-03

Selective synchronization continued without merging the source branch.

### OperationExecutor

Ported the complete newer `27_DI3_OperationExecutor.gs` implementation from the supply branch while deliberately omitting its `SUPPLY_CORRECTION` handler registry entry. The handler implementation is not yet present in the modular branch; registering an undefined handler would break construction of the operation registry for all operation types.

Preserved in the modular owner file:
- ScriptLock acquisition at the public execute/recovery boundary;
- re-reading the operation by immutable ID under lock rather than trusting a stale caller snapshot;
- exact-one checks for operation ID and idempotency key;
- duplicate-key rejection during registration;
- immutable payload read-back and hash verification before publishing PREPARED;
- journal envelope read-back checks;
- bounded retry/recovery and quarantine behavior;
- verified manual quarantine-review journal writes;
- duplicate operation/attempt identity checks during recovery.

Source branch blob: `48b7f95f612276de79136053d21ecf6cbcf0f004`.  
Modular commit: [7e008a6](https://github.com/brusvv/dots_inventory-/commit/7e008a65307c6d50655808c06eef000209050db0).

### Supply Workspace and full edit

Ported the newer implementations, preserving their modular file boundaries:
- `11_DI3_SupplyDomain.gs` — immutable form/catalogue line snapshots and consistent resolution between validation and materialization;
- `12_DI3_SupplyReceiving.gs` — receipt-line identity validation, status-history matching and safe register refresh by immutable supply ID;
- `36_DI3_SupplyFullEdit.gs` — financial preview and batched item projection planning, while received stock-sensitive edits remain fail-closed pending the Supply Correction operation;
- `03_DI3_PackVariants.gs` — batch pack-variant resolver required by the newer supply form flow.

Also synchronized the focused pure test files `14_DI3_SupplyReceivingTests.gs` and `37_DI3_SupplyFullEditTests.gs`.

Source blobs:
- SupplyDomain: `63185050fd3c5429bee606d0f76729c457d23b2f`
- SupplyReceiving: `7bb9e67079319db74a44003d2a01e07ed026533c`
- SupplyFullEdit: `fc2f4cac4577012a1ce38260a6b6b3d35397de8f`
- PackVariants: `ec5935a2d00fbef1c137a11832a4758f6760128b`
- SupplyReceiving tests: `6d6c36ffb7b8e114eaf32855b9aeb1cfe634bdb7`
- SupplyFullEdit tests: `eb13d40eb34b65dc0664777c65bbac982fae957c`

Modular commits:
- [ff6e873](https://github.com/brusvv/dots_inventory-/commit/ff6e87353fde63991106f623ca295dd17d93d201) — SupplyDomain
- [d4c41e7](https://github.com/brusvv/dots_inventory-/commit/d4c41e7983ecf745850ad64a91654e41ee9e98e8) — SupplyReceiving
- [37db4d2](https://github.com/brusvv/dots_inventory-/commit/37db4d22d9be4330f80a2405c5616b25af504933) — SupplyFullEdit
- [bb61baf](https://github.com/brusvv/dots_inventory-/commit/bb61bafbd259762908663593312c6a29ecef7a79) — SupplyReceiving tests
- [15e0396](https://github.com/brusvv/dots_inventory-/commit/15e03965791b28015a21a104bbef8aace7900085) — SupplyFullEdit tests
- [fd84d20](https://github.com/brusvv/dots_inventory-/commit/fd84d208b92fbf52d393613c52f07d2e1969bc88) — PackVariants batch resolver
- [a3ccace](https://github.com/brusvv/dots_inventory-/commit/a3ccace75578ab1a6313a3c8fb113ff70960ff5a) — updated Supply Workspace UX assertion to verify the current safe behavior: clear next-stage cells by re-finding the row through immutable `supply_id`, not by trusting a possibly stale row number.

### CI observations

The first source-sync run exposed one stale structural assertion in `39_DI3_SupplyWorkspaceUxTests.gs`: it expected the old selected row number to be cleared after a register refresh. The implementation correctly re-finds the row by immutable supply ID, so the test was updated to assert that safer behavior.

- The earlier failure was isolated to this outdated assertion; package build succeeded.
- The corrected exact-head workflows for `a3ccace75578ab1a6313a3c8fb113ff70960ff5a` were queued/running at the time of this log update. Their final results must be checked before declaring this batch CI-green.
- No Apps Script runtime acceptance has been performed.

## 13. Historical remaining synchronization work (superseded by sections 14–15)

- [x] Historical gate resolved by section 15: the Supply Correction application/test files 48–60 were integrated; read-only probe 61 remains separate under `runtime/probes/`. Runtime acceptance and the production fail-closed guards remain open as recorded in the current workstream runbook.
- [ ] Complete the correction-aware FIFO port in `24_DI3_IncrementalFifo.gs` together with its relations, replay inputs, valuation overlays, operation handlers and tests.
- [ ] Compare and selectively port remaining shared changes in `07_DI3_StockCore.gs`, `00_DI3_SchemaRegistry.gs`, `16_DI3_OrderWorkflow.gs`, `23_DI3_PeriodGuard.gs`, and associated test suites.
- [ ] Check the corrected exact-head CI result before proceeding to further source synchronization.


## 14. Period-close guard synchronization — 2026-12-03

Ported the newer `23_DI3_PeriodGuard.gs` implementation from the supply branch. It extracts the operation-type list into `di3GetPeriodCloseBlockingOperationTypes_()` and includes `SUPPLY_CORRECTION` among operations that block period close while PREPARED, RETRYABLE or QUARANTINED. This is safe before the correction handler is installed because the guard compares persisted operation type strings and does not resolve a handler symbol.

Source blob: `3cb953dccbc7595a90241f3ec03a453794215f8e`.  
Modular commit: [061d16f](https://github.com/brusvv/dots_inventory-/commit/061d16fe9253596dd01c9fb1e4a86bc842d9c13a).

CI for this exact commit is pending and must be checked before declaring this step accepted.


## 15. Supply Correction and correction-aware FIFO port — 2026-12-03

The dependency-complete Supply Correction source set was copied from `feature/supply-correction-dev-port` into the modular branch, retaining the module split:

Production modules added to `tools/build/source-manifest.json`:
- `48_DI3_SupplyCorrection.gs`
- `50_DI3_SupplyCorrectionRelations.gs`
- `52_DI3_SupplyCorrectionFifoPreview.gs`
- `54_DI3_SupplyCorrectionFifoIntegration.gs`
- `56_DI3_SupplyCorrectionExecutionCore.gs`
- `58_DI3_SupplyCorrectionOperation.gs`
- `59_DI3_SupplyCorrectionPackVariantProjection.gs`

Test-only modules added but not included in the production manifest:
- `49_DI3_SupplyCorrectionTests.gs`
- `51_DI3_SupplyCorrectionRelationTests.gs`
- `53_DI3_SupplyCorrectionFifoPreviewTests.gs`
- `55_DI3_SupplyCorrectionFifoIntegrationTests.gs`
- `57_DI3_SupplyCorrectionExecutionCoreTests.gs`
- `60_DI3_SupplyCorrectionPackVariantTests.gs`

Runtime probe `61_DI3_SupplyCorrectionRuntimeProbe.gs` is stored at `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs`; it is a separate read-only test artifact, not an application source module, and is excluded from the production source manifest and bundle.

The production manifest contains 51 application modules in total. Of the Supply Correction files, only modules 48, 50, 52, 54, 56, 58 and 59 are production application modules; test modules 49, 51, 53, 55, 57 and 60, and read-only runtime probe 61, remain outside the bundle.

Also synchronized:
- `27_DI3_OperationExecutor.gs` — registered `SUPPLY_CORRECTION: di3ApplySupplyCorrectionOperation_` now that its handler is present.
- `24_DI3_IncrementalFifo.gs` — complete correction-aware FIFO implementation, including source-order identity for replacement movements/lots, correction-aware replay fingerprints, full replay recovery inputs, projection read-back validation and safe projection replacement.
- `tools/run_supply_correction_tests.js` — deterministic Node VM runner for six correction suites.
- `.github/workflows/quality-gates.yml` — invokes the correction test runner.

Source blob references:
- runtime modules: 48 `fd554c3f54857bcc7ae5971acde1d7f4207cc865`; 50 `9442c712596221275051b4b28f04b1e74a8bfa81`; 52 `35d6734c544423c51e33c164c658c06b731e2dce`; 54 `187209b7d167234732fb55094eb889748dff9c9a`; 56 `043d1e7082e8c32c7290f35f7c4246da5c1c2cc8`; 58 `1199df748021bafc79ceda16acc37d598501abfe`; 59 `b7234be8acbb014dce67e3f626d4e587d4d3cf75`.
- FIFO source blob: `27af5ef1a1e6419f67270a538ee3fdf1e3c03a4b`.
- OperationExecutor source blob: `48b7f95f612276de79136053d21ecf6cbcf0f004`.

CI note: an initial package attempt failed because the package workflow's timezone assertion did not find `APP_TIME_ZONE=Europe/Moscow` in its expected source location. This is separate from the correction module port and must be investigated; do not treat the package as accepted until a corrected exact-head package run succeeds. The quality-gates workflow was still running when this entry was written. No Google Sheets/Apps Script runtime acceptance has been performed.


## 16. Re-audit and CI failure correction — 2026-12-03

The earlier section 15 described the correction-aware FIFO port as complete, but the exact-head CI run on `ca3e086f7f0df8c51b5f59c0a8f1e512b68c1ee8` exposed an integration gap in the legacy full-replay planner.

### Confirmed failure

Apps Script Quality Gates run [47020294310](https://github.com/brusvv/dots_inventory-/actions/runs/47020294310) failed only when executing the Supply Correction FIFO integration suite. Two tests exposed that `di3BuildFifoReplayPlan_()` in `07_DI3_StockCore.gs` discarded the correction-order aliases attached to effective replacement ledger/lot rows:

- same-time replacement receipt was sorted by its new physical movement ID instead of the immutable source receipt ID, so a same-time dispatch was replayed before stock existed;
- candidate preview's two-pass ORDER_RETURN revaluation hit the same full-replay ordering defect.

The modular implementation had correction-aware comparators in `24_DI3_IncrementalFifo.gs`, and the effective snapshot/preview attached aliases, but the full replay planner still used its legacy inline movement/lot sorting and did not propagate the alias metadata. This is a source integration defect, not a reason to weaken the tests.

### Source correction

Updated only `di3BuildFifoReplayPlan_()` in `07_DI3_StockCore.gs`, using the corresponding reviewed implementation from `feature/supply-correction-dev-port` while preserving the modular ownership split:

- movement events carry `_di3FifoOrderMovementId` as `fifo_order_movement_id`;
- FIFO lots carry `_di3FifoOrderLotId` as `fifo_order_lot_id`;
- event sorting delegates to `di3FifoEventCompare_()`;
- lot sorting delegates to `di3FifoLotCompare_()`.

The comparator functions remain owned by `24_DI3_IncrementalFifo.gs`; no extracted helper was copied back into StockCore.

Commit: [3c3b2ff](https://github.com/brusvv/dots_inventory-/commit/3c3b2ffe81587ac1319ff1c8f8b43af80ea170d2).

### Installation package correction

The candidate builder and manifest already reported 51 production modules, but `.github/workflows/package-installation.yml` still asserted the pre-correction counts (39 application modules and 12 Apps Script test modules). The source set now contains 51 production modules and 18 Apps Script test modules; the package step's human-readable inventory and test-count assertion were updated accordingly.

Commit: [c5ef149](https://github.com/brusvv/dots_inventory-/commit/c5ef14947de22292ed2ec6a892398f99bcb22325).

### Validation status

- On the pre-fix HEAD, all preceding quality-gate stages passed, including syntax, AST analysis, production bundle generation, core, supply, FIFO replay, order-domain and supply-workspace suites. The Supply Correction FIFO integration suite had two failures described above.
- The package workflow successfully built the 51-module candidate but failed at the stale `QA_TEST_COUNT == 12` assertion.
- Release Pipeline checks passed on the pre-fix HEAD.
- The two fixes are committed to `feature/apps-script-modular-architecture`; exact-head CI has not yet been observed for `c5ef14947de22292ed2ec6a892398f99bcb22325`. Do not mark the fixes CI-accepted until new exact-head runs pass.

### Branch destination correction

The previous recommendation to create an integration branch from `dev` is superseded. The current task and its dependent changes belong on `feature/apps-script-modular-architecture`; dependent PRs should target that branch. `dev` remains the repository default for independent work, but it is not the appropriate base for this already-developed modular workstream. PR #17 remains an open Draft historical port to `dev` and must not be merged as a substitute for selective integration.


## 17. Stock valuation guards and order projection read-back — 2026-12-03

After the FIFO replay correction in section 16, the remaining shared-module deltas were reviewed at function level.

### StockCore valuation reads

Ported five correction-aware read paths from the supply branch into their existing modular owner, `07_DI3_StockCore.gs`:

- `di3GetProductFifoValuation()`;
- `di3GetMovementFifoCost()`;
- `di3GetInventoryValuationSummary()`;
- `di3GetWarehouseDashboardData()`;
- `di3GetProductFifoValuationHistory()`.

The read paths now load the effective Supply Correction relation map, verify that the persisted FIFO projection matches the committed correction fingerprint, exclude superseded receipt lots, and apply committed ORDER_RETURN lot-cost overlays where the relevant valuation is lot-based. This prevents a read-only dashboard or valuation endpoint from silently presenting physical pre-correction lots as current valuation.

The modular helper ownership remains intact: relation/effective movement logic stays in the Supply Correction modules; FIFO projection guards and replay remain in IncrementalFIFO; StockCore consumes those APIs.

Commit: [59cb522](https://github.com/brusvv/dots_inventory-/commit/59cb5223e061ebacd18085aa993ddfd4ccdb3a2f).

### Order FIFO snapshot persistence

Ported the newer `di3RefreshAllOrderFifoSnapshots_()` implementation and its two local helpers into `16_DI3_OrderWorkflow.gs`:

- `di3NormalizeOrderProjectionRow_()`;
- `di3AssertOrderProjectionRowsPersisted_()`.

After appending immutable `OrderCostSnapshots`, updating `V3_OrderItems`, and updating `V3_Orders`, the workflow now reads back and verifies the exact expected rows. A partial write or altered/missing projection is surfaced instead of being treated as a successful refresh.

Commit: [e685f5b](https://github.com/brusvv/dots_inventory-/commit/e685f5b641e5c6040be1458e486616e6e0eb0f17).

### Regression coverage

Synchronized the source-branch test additions:

- `18_DI3_OrderTests.gs`: verifies rejection of missing, duplicate and altered order FIFO projection rows.
- `41_DI3_SystemSafetyUxTests.gs`: adds recovery coverage for `SUPPLY_CORRECTION` and F-14 ScriptLock release/nesting/flush behavior.

Commits:
- [3d67dfc](https://github.com/brusvv/dots_inventory-/commit/3d67dfcc4c831035b1cfff882c302013dc807c32)
- [ce9991a](https://github.com/brusvv/dots_inventory-/commit/ce9991a924733c13f615de0186c5ef1600526762)

The current source tree contains 51 production manifest modules and 18 Apps Script test modules. The installation workflow's expected counts were updated in section 16.

### Deliberately not ported

`di3EnsureCoreFoundationSchemas_()` in the supply branch still dispatches existing-workbook schema migrations from SchemaRegistry. The modular branch intentionally keeps migration dispatch in the explicit setup path after Dry Run and verified backup. That boundary was preserved; no wholesale schema-registry replacement was made.

### Current validation status

Current code/test HEAD: `ce9991a924733c13f615de0186c5ef1600526762`.

The earlier failed Quality Gates run is explained by the full-replay alias omission documented in section 16; the stock/order changes above were made after that run. No exact-head CI result is available yet for the current HEAD. Syntax, regression suites, production bundle, and installation package must all be re-run against the current commit before calling this synchronization batch CI-accepted. Live Apps Script/Sheets runtime acceptance remains separate and open.


## 18. Remaining supply test parity — 2026-12-03

A further file-level comparison found that the production implementation of the batch pack-variant resolver was already functionally identical between the two branches. The modular file differs only in declaration ordering/formatting; no production rewrite was necessary.

Two test-only deltas were still missing and have now been ported:

- `13_DI3_CatalogAndSupplyTests.gs`: nine regression tests for batch pack-variant reuse/append behavior, read-only catalogue lookup, supply preview/summary multi-key lookups, validation reuse and immutable line snapshots.
  - Commit: [b36f458](https://github.com/brusvv/dots_inventory-/commit/b36f4584c7689925f691eb480ec3495a29a58a1f).
- `39_DI3_SupplyWorkspaceUxTests.gs`: the register-transition assertion now verifies that the target row is re-found by immutable `supply_id` and does not rely on a stale selected row number.
  - Commit: [97ddf40](https://github.com/brusvv/dots_inventory-/commit/97ddf407fe6a30aba59147fad01fdead1b9475a6).

The dedicated `tools/run_supply_domain_tests.js` present on the supply branch was not copied. The modular quality-gates workflow already invokes the equivalent suites through its separate core/supply-receiving/historical-supply/full-edit, Supply Correction and Supply Workspace runners. Keeping the existing explicit runners avoids adding a second overlapping VM harness.

The source-branch C-06 same-PREPARED runtime probe remains in `runtime/probes/active/` on the source branch and is not promoted into the production manifest. Its runtime acceptance remains open and must use the disposable workbook/project procedure; no mutating probe was run in this work.

The current exact-head CI still needs to be run after these test-only updates. No test result is inferred from source parity alone.


## 19. C-06 lock marker lifecycle and exact-head CI acceptance — 2026-12-03

The next exact-head run exposed that the modular branch's C-06 lock-contention runtime probe was older than the tests ported from the supply branch. The newer test correctly treats a marker with `release_requested_at_ms` as inactive: the marker can remain briefly while cleanup runs after ScriptLock is released, so marker existence alone must not be interpreted as an active critical section.

Ported the matching `di3TmpC06IsMarkerActive_()` helper and updated the runtime-only probe implementation in `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs`. The probe remains outside `tools/build/source-manifest.json` and the production bundle.

Commit: [3f366cf](https://github.com/brusvv/dots_inventory-/commit/3f366cfdf9aa116fe514689a80d76ea8672484c1).

### Exact-head validation

All three workflows completed successfully on code/test HEAD `3f366cfdf9aa116fe514689a80d76ea8672484c1`:

- [Apps Script Quality Gates #1337](https://github.com/brusvv/dots_inventory-/actions/runs/47022850897) — PASS.
  - JavaScript syntax check: 84 `.gs` files.
  - Core foundation: 15 passed.
  - Catalog/supply: 21 passed.
  - Supply receiving: 22 passed.
  - Supply full edit: 39 passed.
  - Historical supply batch staging: 11 passed.
  - FIFO replay: 57 passed.
  - Order domain: 27 passed.
  - Supply Workspace UX: 17 passed.
  - Historical supply: 12 passed.
  - Supply Correction: 137 passed, including FIFO integration (32) and execution core (47).
  - Catalog/order UX: 19 passed.
  - System Safety UX: 42 passed, including F-14 marker lifecycle and ScriptLock tests.
  - Warehouse dashboard: 11 passed.
  - Finance schema: 4 passed.
  - Snapshot auditor, branch provenance and other quality checks also passed.
- [Release Pipeline #1540](https://github.com/brusvv/dots_inventory-/actions/runs/47022850755) — PASS.
- [Installation Bundle #1455](https://github.com/brusvv/dots_inventory-/actions/runs/47022850729) — PASS.

### Acceptance boundary

This establishes CI acceptance for the code and tests at `3f366cf`; it does not establish live Apps Script/Sheets runtime acceptance. C-06 same-PREPARED concurrency still requires its separately authorized disposable-project run. SC-04 runtime acceptance remains NOT RUN. N-02 FIFO quarantine fault injection remains deferred. No live workbook was changed, no release was deployed, and PR #17 remains an open Draft targeting `dev`.
