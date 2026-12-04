# Engineering work log — archived Roadmap details

> Migrated from the detailed historical section of `docs/01_project/ROADMAP_AND_STATUS.md` on 30 November 2026. The entries below retain their original wording and technical detail; only the two relative links to the promoted Supply Correction specifications were adjusted for the new location.

## How to read these records

This archive records completed engineering steps, source implementations, design decisions, audits and CI evidence. **An archived entry is not automatically a fully accepted feature.** Many records explicitly state that Apps Script / Google Sheets / Drive runtime acceptance remains pending. For current status, use [the active Roadmap](../../01_project/ROADMAP_AND_STATUS.md) and [the RC9 execution checklist](../../01_project/RC9_WORK_PLAN_CHECKLIST.md).

Status distinctions:
- **Source/CI complete:** code or design work described in the entry was completed and the stated local/CI evidence passed.
- **Runtime pending / partial:** live Apps Script, Sheets, Drive, concurrency, migration or business-cycle acceptance remains open.
- **Historical snapshot:** test counts, branch heads and status labels are facts from the date of the entry, not current measurements.

Do not use this archive as authorization to run migrations, restore, FIFO replay/rebuild, stock/order/supply operations, runtime fault injection or release actions.

---

## Documentation reconciliation — Supply Correction module boundaries (2026-12-03)

Recorded a repository-level reconciliation after refreshing the live ref of `feature/apps-script-modular-architecture`. The audited pre-update HEAD was `6e4e46a3ace1035acddec8e0ab6dd334be1074fd`; an earlier Roadmap/checklist entry still named `8c89e20da9f39b5aa749e4163e5f9fc073253be6` and was therefore stale.

The corrected module classification is explicit:

- Production application modules in `src/apps_script/`: **48, 50, 52, 54, 56, 58, 59**.
- Test-only modules in `src/apps_script/`: **49, 51, 53, 55, 57, 60**; excluded from the production manifest.
- Read-only runtime probe: `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs`; outside `src/apps_script/` and excluded from the production manifest/bundle.

The repository inventory and `source-manifest.json` were checked at the audited checkpoint. The manifest contains the seven application modules only and has `expectedModuleCount=51`. Comparing code/test HEAD `3f366cfdf9aa116fe514689a80d76ea8672484c1` to audited HEAD `6e4e46a3ace1035acddec8e0ab6dd334be1074fd` showed eight documentation-only commits; no `src/`, `runtime/`, `tools/` or `.github/` changes were present.

CI on the exact code/test HEAD remained green: Apps Script Quality Gates #1337, Release Pipeline #1540 and installation bundle #1455. Recorded suite totals: Supply Correction 137/137, FIFO replay 57/57, System Safety 42/42. These are source/CI results only and do not close live Apps Script runtime acceptance.

The source index, Apps Script module map, port/retirement plan and modular-refactoring lineage were reconciled. Roadmap and RC9 checklist now link to the dated evidence audit. Historical audit snapshots are retained as historical records rather than silently rewritten.

**Safety boundary unchanged:** no runtime mutation or fault injection was run; no production workbook, schema, stock/FIFO data or deployment was touched. Committed affected `ORDER_RETURN` still blocks correction pending runtime acceptance; repeated correction remains blocked pending chain hydration; C-06 same-PREPARED remains an open two-session runtime risk; N-02 remains deferred at the user's request; SC-04 runtime acceptance remains open. No merge to `main`/`dev`, release or deployment was performed.

Detailed record: [SUPPLY_CORRECTION_MODULE_BOUNDARY_RECONCILIATION_2026-12-03.md](../audits/SUPPLY_CORRECTION_MODULE_BOUNDARY_RECONCILIATION_2026-12-03.md).

## Latest local patch — commission payer and Dashboard diagnostics (25.11.2026)

- Fixed percent-rate parsing for both native percentage cells and literal-percent cells. The user's screenshot showed 300 ₽ goods × displayed 10% producing only 0.30 ₽; the old `/100` reader could double-divide a native percent value stored as 0.1.
- Reinterpreted order calculator B3 as **Комиссию оплачивает покупатель**. Checked: fee is added to buyer payment. Unchecked: fee is deducted from seller revenue and profit. The commission base remains gross goods before seller discount.
- Added `commission_payer` to `V3_Orders` and schema v3 migration `RC8_ORDER_COMMISSION_PAYER_V3` (v2→v3). Existing orders are backfilled to `BUYER`.
- Settlement and Finance Dashboard use the stored payer; commission remains separately reported.
- Added 13 Order Domain tests for commission payer/percentage handling, including 300 ₽ / 10% / 105 ₽ FIFO examples for both payer modes.
- Dashboard totals now calculate average known FIFO unit cost. Chart row retention is aligned to chart height. Added read-only chart diagnostics.
- Local validation after the commission/Dashboard patch: syntax 49/49; Order Domain 13/13; Supply UX 9/9; Catalog/Order UX 12/12; System Safety 11/11; Dashboard 7/7.
- User visually accepted UX-01–UX-06 except duplicate-product-identity test, which remains untested.
- No live schema migration, order creation, dispatch, stock mutation or chart runtime test was performed.


## Latest local patch — F-01 order return FIFO lookup (25.11.2026)

- Fixed `di3BuildOrderReturnPayload_()`: the active `StockAllocations` projection can contain valid active rows from several FIFO runs, so return lookup must not filter by the globally latest `FifoAllocationRuns.run_id`.
- Return allocations are now selected by the original order-line `dispatch_movement_id` and `allocation_type=CONSUME`. Per-line allocated-quantity equality remains fail-closed and is checked before registering the return operation.
- FIFO run IDs remain provenance only (`source_fifo_run_ids`; `source_fifo_run_id` is set only when one source run is present). Source lot IDs, pack variants and exact allocated cost are retained for new return lots.
- Added a full return-payload regression fixture: dispatch A's allocations carry `RUN-OLD-A`; an unrelated movement exists in `RUN-LATEST`; the return payload must still build from A's original lots. Added a partial-allocation rejection test.
- Local validation: syntax 49/49; Order Domain 16/16; Supply UX 9/9; Catalog/Order UX 12/12; System Safety UX 11/11; Dashboard 7/7; TypeScript AST 556 functions / 87 top-level vars / no parse errors or duplicate declarations.
- **Runtime acceptance pending:** on a disposable restored copy, dispatch order A, create a later FIFO run through a separate stock operation, then return A and reconcile return lots, costs and stock valuation. No live order or stock movement was used for this patch.


## Source-only hardening after F-01 — 25.11.2026

The following issues have source changes and local regression coverage. They are **code-hardened, not runtime-accepted** until the consolidated Google Sheets acceptance on a restored test copy.

| Audit ID | Source change | Remaining limitation / acceptance |
|---|---|---|
| **F-03** | Historical-supply confirmation dialogs moved outside the global ScriptLock. A short preflight lock builds a state snapshot; after YES, the code reacquires the lock and rechecks supply ID/status, prepared-operation identity/hash, and a fingerprint of the current form before writes. | Real dialog/LockService interleaving still needs two-session runtime acceptance. |
| **F-04** | Operation payload serialization now fails closed above 45,000 characters before `OperationPayloads`/`Operations` writes. | This prevents oversized-cell writes but does not implement chunked payload storage or compact audit retention. |
| **F-05** | Full-supply-edit prepared-operation retries compare the current editable-form fingerprint with the verified immutable payload fingerprint. Legacy prepared operations without a fingerprint fail closed for manual inspection. | Runtime retry/recovery and legacy-operation behavior still require a disposable copy. |
| **F-09** | Warehouse-view refresh isolates failures per view. Stock journal can display already-recorded movements while showing a visible warning when operations are pending. | Repeated full-table reads/performance and reconciliation-safe semantics remain open; never use a journal with pending operations for reconciliation/period close. |
| **F-11** | Supply-number preview uses a read-only peek; sequence reservation remains in the save path. | Confirm preview does not consume a number in a real Apps Script execution. |
| **F-13** | Backup code calls `SpreadsheetApp.flush()` before reading the snapshot and before `makeCopy()`. | Actual Drive consistency, time/quota and lock duration remain unverified. |
| **F-15** | Historical-supply mode and full-edit mode now reject enabling the other mode while one is active. | Verify hidden markers and both UI entry paths at runtime. |
| **F-16** | Finance Dashboard resolves table columns by schema field names from `DI3_TABLE_SCHEMAS`, not numeric indexes. Added four schema-mapping regression tests. | Run against the installed schema v3 workbook and verify finance totals. |
| **F-18** | Minor-unit conversion normalizes floating-point representation and applies symmetric half-up rounding, with safe-integer validation. | Real Sheets locale/currency inputs remain part of Money Core runtime acceptance. |

### Latest local verification

- Syntax: **50/50 `.gs` files PASS** (43 app modules + 7 runtime probes).
- Local Node regression suites: **70/70 PASS** — Order Domain 17/17; Supply UX 15/15; Catalog/Order UX 12/12; System Safety UX 13/13; Warehouse Dashboard 9/9; Finance schema 4/4.
- TypeScript AST: **570 functions / 88 top-level variables**, zero parse errors and duplicate declarations.
- Menu audit: **68 actions / 0 missing handlers**.
- No Google Sheets workbook, live stock, order, receipt, dispatch, return, backup, restore, schema migration or FIFO rebuild was executed.

### Still open or only partially mitigated

- **F-01:** source fix and regression coverage are complete. Return allocations are selected by original dispatch movement ID rather than the globally latest FIFO run. Runtime acceptance remains: dispatch A → perform unrelated stock movement/FIFO run → return A → reconcile returned lots and exact cost.
- **F-02:** v3→v4 source implementation is complete on PR #1: date-only `business_date`, dedicated historical-sale form, guarded historical FIFO dispatch/completion, immutable retry checks, financial preview/confirmation and register display. Shared date/time controls are implemented. Latest source CI is 145/145 (run #225); disposable-workbook migration and business-cycle acceptance remain pending. See `docs/F02_HISTORICAL_SALES_DESIGN.md`.
- **F-03:** source fix complete. Confirmation dialogs are outside the global ScriptLock; a short preflight lock captures a snapshot, then after YES the code reacquires and revalidates state/fingerprint before writes. Real two-session dialog interleaving remains pending.
- **F-04:** 45,000-character payload guard fails closed before operation writes. Chunked payload storage and compact audit retention are not implemented and remain future design work.
- **F-05:** full-supply-edit retries compare the current form fingerprint with the immutable prepared-operation payload; legacy prepared operations without fingerprints fail closed. Runtime retry/recovery remains pending.
- **F-06:** source implementation complete: deterministic allocation IDs, append-only allocation and lot-cache snapshots, PREPARED/COMMITTED/QUARANTINED replay events, per-product replay identity, idempotent recovery, integrity diagnostics and backup hash coverage. Runtime fault injection at every write boundary, archive restore and quarantine-resolution UX remain pending. See `docs/F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md`.
- **F-07:** source implementation complete: 13-column StockLedger with immutable `ledger_sequence`, lock-protected sequence assignment, global/per-product watermarks and stable FIFO replay cursors. It is a clean-baseline target; the old 12-column RC8 ledger is not compatible without a separately approved migration. Runtime acceptance on a disposable empty workbook remains pending. See `docs/F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md`.
- **F-09:** per-view refresh isolation and pending-operation journal warning are implemented. Full-history read cost, scoped refresh and benchmark-based optimization remain open; do not optimize blindly before C-01 runtime measurements.
- **F-10:** append-only `LOCKED` / `REOPENED` period events are implemented; current state is derived from latest event. Close → reopen → re-close and preservation of legacy history need runtime acceptance. Previously overwritten legacy history cannot be recovered.
- **F-13:** backup flush is mandatory; manifest records phase timings; manual backup reports lock wait/hold time and shows toast after lock release. Drive consistency and actual timing baseline remain pending.
- **F-14:** a two-execution ScriptLock probe now detects contention, successful serialization after release and overlap. Real concurrent execution remains pending on a restored disposable copy.
- **F-17:** delivery-method catalogue needs the user's actual options; none are invented.
- **F-18:** minor-unit conversion normalizes floating-point representation and applies symmetric half-up rounding with safe-integer validation. Real Sheets locale/currency acceptance remains pending.
- **F-20:** centralized actor capture and initiator-vs-executor attribution are implemented across order, supply and manual-stock audit paths; runtime recovery identity acceptance remains pending. See `docs/F20_OPERATION_IDENTITY_AUDIT.md`.
- **Dashboard:** the chart is still reported blank in the user's Sheets copy. Run the read-only diagnostics on the restored test copy and inspect N1:O21 plus the actual chart source range.



## F-19 — FIFO replay and recovery regression coverage — 25.11.2026

- Extended the pure Stock Core suite with incremental-vs-full replay equivalence, backdated-event replay selection, partially-applied OUT recovery routing, UNKNOWN/FREE cost semantics and same-timestamp deterministic ordering.
- Added tools/run_fifo_replay_tests.js to execute the Stock Core suite with the Incremental FIFO module loaded in a Node VM.
- Added docs/F19_FIFO_REPLAY_RECOVERY_TESTS.md with coverage, execution command and acceptance boundaries.
- **Tests added, not executed here:** the GitHub repository could not be checked out in this environment, so neither the new runner nor the repository syntax script was run. Run both locally before treating F-19 as source-verified.
- These are pure in-memory tests only. Google Sheets write interruption, OperationExecutor recovery, LockService concurrency and restored-workbook acceptance remain open.
- No Apps Script behavior, workbook data, stock ledger, FIFO projection or cursor was changed.


## F-06 / F-07 FIFO history and stable-cursor design — 25.11.2026

- Audited the current FIFO replacement and cursor paths in 24_DI3_IncrementalFifo.gs.
- Confirmed that StockAllocations is the active projection: product replay and full replay replace rows, while the current rollback helper only restores on caught write errors and cannot make multi-sheet writes atomic against process termination.
- Confirmed that fifo_ledger_cursor is currently a physical data-row count; incremental tail reads use cursor + 2, and FifoProductState stores/compares a physical last ledger row number.
- Documented a separate append-only allocation-history event log with replay-scoped PREPARED/COMMITTED events and deterministic recovery, keeping StockAllocations active-only.
- Documented migration to immutable ledger_sequence watermarks for global and per-product cursors, preserving FIFO business ordering by effective_at → recorded_at → movement_id.
- Added regression, recovery, migration and concurrency acceptance criteria.
- **Design only:** no Apps Script behavior, schema, workbook data, ledger, allocation projection or FIFO cursor was changed. Implementation is deferred until the sequence migration and archive recovery protocol can be tested together on a restored disposable copy.
- Design: docs/F06_F07_FIFO_HISTORY_AND_STABLE_CURSOR_DESIGN.md.


## F-10 source patch — append-only period audit (25.11.2026)

- `di3CloseAccountingPeriod()` and `di3ReopenAccountingPeriod()` now append events to `PeriodLocks`; neither updates an existing event row.
- `di3GetLatestPeriodEvents_()` folds the event log by physical row order. `di3GetLatestLockedPeriod_()` considers only the latest event for each period, so a later `REOPENED` event actually removes that period from the active lock set.
- Re-closing a reopened period appends a new `LOCKED` event. Period status returns one current snapshot per period, including the actor and reason fields.
- The existing 10-column schema is reused; no schema migration or workbook write was performed.
- Added three structural regression checks to `41_DI3_SystemSafetyUxTests.gs`.
- **Not yet verified:** the tests were added through GitHub source editing and have not been executed here. Run syntax + all six local Node suites before relying on the patch. Then use a restored test workbook to verify close → reopen → re-close, one appended row per transition, immutable prior rows and correct PeriodGuard blocking.
- **Legacy limitation:** historical rows that were overwritten by earlier versions cannot be recovered; the append-only guarantee applies from this patch onward.


## F-02 source audit and v4 design — 25.11.2026

- Audited the current order creation/dispatch/completion flow, v3 order schema, OperationExecutor, PeriodGuard and FIFO replay.
- Confirmed the existing FIFO engine orders stock events by `effective_at`, then `recorded_at`, and can trigger product replay for a backdated movement. Its replay rejects insufficient historical stock.
- Identified that the current order-draft validator uses today's available quantity and the dispatch validator requires `dispatched_at >= created_at`; both require a controlled historical-mode path.
- Proposed append-only `business_date` in `V3_Orders` (schema v3→v4), preserving `created_at` as actual record-entry time, with dispatch and completion timestamps remaining separate.
- Proposed retry-safe orchestration using the existing `ORDER_CREATE` and `ORDER_DISPATCH` operations plus the existing completion settlement transition; no second FIFO engine or new operation type unless tests prove the existing lifecycle cannot safely resume.
- **Not implemented:** no source behavior, schema, menu, tests or workbook data changed for F-02. The design is documented in `docs/F02_HISTORICAL_SALES_DESIGN.md`.
- **Decision confirmed 26.11.2026:** exact dispatch date/time is mandatory. Use separate date-picker and time controls (same form row), date `ДД.ММ.ГГГГ`, time `ЧЧ:ММ` in 24-hour format; do not rely on date-cell number formatting to preserve a time value. Completion uses the same pair; business date remains date-only. Missing time must block submission.


## F-20 — operation identity and actor attribution audit — 25.11.2026

- Audited operation registration, immutable payloads, attempt/recovery journal, manual quarantine release, domain actor fields and the unified edit trigger.
- Confirmed the intended distinction already exists in the schema: `Operations.actor` captures the registration actor; `OperationAttempts.actor` captures the actor for each execution attempt.
- Found inconsistent actor acquisition paths (shared helper/fallback, direct `Session.getActiveUser()`, and settings-specific helper). Some domain audit rows acquire actor inside the handler, so recovery can attribute the event to the recovery executor rather than the original initiator.
- Found that `di3GetOperationAttemptStats_` omits the persisted actor field from its returned attempt diagnostics.
- Documented identity limitations: active-user identity may be unavailable; effective-user identity must not be substituted as the initiating person; trigger context currently does not persist actor source or execution context.
- Proposed a normalized actor context with separate initiator, executor and domain-event semantics, plus pure tests and restored-workbook acceptance scenarios.
- **Design only:** no Apps Script behavior, schema, manifest, triggers, workbook data, operation payloads or business records changed. No tests were run for this audit.
- Design: `docs/F20_OPERATION_IDENTITY_AUDIT.md`.


## F-20 — diagnostic actor visibility — 25.11.2026

- `di3GetOperationAttemptStats_` now exposes the persisted `OperationAttempts.actor` on every attempt diagnostic object, including `last_attempt` and `manual_reviews`.
- The active retry-epoch projection now carries the actor through its internal row adapter instead of replacing the actor column with an empty string.
- Added a regression test with three distinct identities: original executor, manual reviewer and recovery executor. It checks that the active retry epoch reports the recovery executor while the manual review retains its own actor.
- No schema, spreadsheet, operation payload, business record, stock event, or runtime behavior was changed.
- **Test execution pending:** the existing `tools/run_system_safety_ux_tests.js` runner loads both the executor and the updated test module, but it was not executed in this environment. Run the runner and full syntax check before deployment.
- Remaining F-20 work: centralize actor-context capture, distinguish initiator from executor, and propagate the persisted initiator into domain audit writes without substituting the trigger/recovery executor.


## F-20 — centralized actor identity capture — 25.11.2026

- Added `di3CaptureActorContext_()` as the single source for active-user identity, with explicit `IDENTIFIED` / `UNAVAILABLE` status and `ACTIVE_USER` / `NONE` source.
- Preserved `di3GetActorEmail_()` as the backwards-compatible string API and routed the duplicated actor reads in supply, order, period, schema migration, operation executor and settings paths through it.
- Removed the direct Session fallback from operation registration/execution. No effective-user fallback is introduced.
- Added regression checks in `di3RunSystemSafetyUxUnitTests()` for identified, empty-email and unavailable Session contexts, as well as the absence of effective-user fallback.
- **Not verified:** test suite and syntax checks have not been run. No deployment or workbook changes were made.
- **Still open:** propagate the persisted initiating actor from `Operations.actor` into domain audit events during recovery; preserve the actual executor in `OperationAttempts.actor`; add identity-status persistence only after schema and runtime semantics are reviewed.


## F-20 — operation initiator attribution — 25.11.2026

- Added `di3GetOperationInitiatorActor_(operationId)`, which resolves the initiator from immutable `Operations.actor`. A blank/missing operation actor remains blank; it is not replaced by the recovery executor.
- Order creation/status history and order dispatch/return movement details now use the original initiator. Supply receipt status history uses the same rule.
- `OperationAttempts.actor` remains the actual executor for each attempt.
- Added regression coverage for initiator A vs recovery executor B, blank/missing actor cases, and the relevant order/supply audit writers.
- **Not verified:** source tests and syntax checks have not been run; restored-workbook recovery acceptance is pending. No workbook or deployment changes.

- Supply receipt `StockMovementDetails.actor` is now populated from the same immutable initiator record; its regression assertion was added.
- Manual warehouse stock movement details now also record the original operation initiator in `StockMovementDetails.actor`; regression coverage was extended.
- Extended `tools/run_system_safety_ux_tests.js` to load the actor helper, settings accessor, and manual-stock source modules referenced by the expanded suite. Runner execution remains pending.


## F-20 — remaining manual and administrative audit paths — 26.11.2026

- Confirmed supply draft history and settings/manual review use the centralized active-user accessor.
- Confirmed full supply-document edits persist `edited_by` in the immutable operation payload and reuse it for status history during recovery.
- Confirmed period close/reopen and schema migration records use the centralized accessor; period events remain append-only.
- Simplified redundant actor lookup wrappers.
- Extended the system-safety runner to load the supply-domain, schema-versioning and full-edit modules; added structural assertions for these paths.
- **Source verification passed:** GitHub Actions PR integration run `45728149345` (run #93) passed syntax checks for all 50 `.gs` files and the System Safety UX suite (31/31); all seven suites passed 129/129. This executes the F-20 actor-attribution and administrative-path structural assertions in the Node harness.
- Runtime acceptance remains open: restored-workbook checks are still required to verify Apps Script Sessions behavior, actual editor/recovery identities, and persisted audit rows in Google Sheets.

## C-01 / F-09 — performance audit plan — 26.11.2026

- Source inspection confirms that the common FIFO path reads only the appended StockLedger tail when its cursor is valid. The remaining scaling risk is repeated tagged lookups per affected product; a backdated event can trigger a full product replay.
- The stock journal currently reads full StockLedger, StockMovementDetails, StockLots, active allocations, products and product codes, then materializes and sorts the complete history.
- Added docs/C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md with a disposable-workbook benchmark matrix for 500 / 1,000 / 2,000 movements, one vs. many affected products, product replay, full rebuild, journal and dashboard refresh.
- This is a source audit and measurement plan only. No performance claim, code optimization, Apps Script execution, or workbook change is made. Batch reads, journal windowing and selective view refresh should be implemented only after runtime measurements identify the bottleneck.
- C-01 remains open until real Apps Script timing and read/write counts are recorded. F-09 remains partially mitigated; per-view error isolation is in place, but full-history read cost and scoped refresh remain open.

## Clean-workbook architecture decision — 26.11.2026

- The owner confirmed that recreating the spreadsheet from zero is acceptable because little business data has been entered.
- Preferred release strategy: implement the final baseline schema before creating the production workbook, rather than carrying avoidable legacy schema/cursor migrations into the new workbook.
- F-06/F-07 design now records the clean-install path: ledger_sequence and append-only FIFO allocation history exist from the first stock movement; legacy backfill is retained only as a compatibility/test case.
- This does not authorize live workbook deletion or recreation. The production workbook should be created only after baseline schema, setup idempotency, backup/restore and end-to-end acceptance pass on a disposable empty workbook.

## F-07 — stable ledger sequence implementation specification — 26.11.2026

- Follow-up F-07 call-site audit checked the other supply/order/history/backup/schema modules: no additional direct StockLedger append path was found. Historical supply uses the existing supply-receipt operation path; full supply-document edit is explicitly document-only. The four writer paths in the F-07 spec remain the complete identified set.

- Verified current schema and cursor implementation: StockLedger has 12 columns without ledger_sequence; FIFO state v3 stores physical last_ledger_row_number; fifo_ledger_cursor is a physical data-row count; tail reading uses cursor + 2.
- Identified four domain writer paths to update: manual warehouse movement (07), supply receipt (12), order dispatch and return (16). These public paths are lock-wrapped; recovery must reuse sequence values persisted in immutable operation payloads.
- Added docs/F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md. The proposed design appends ledger_sequence to the clean baseline, changes global and per-product cursors to sequence watermarks, discovers tail rows by scanning the narrow sequence column (not physical row offsets), and preserves effective_at / recorded_at / movement_id as FIFO business ordering.
- Important schema-versioning finding: current versioning assumes baseline v1 plus sequential migrations through v3. A clean final baseline requires explicit clean-baseline adoption distinct from legacy upgrade paths; merely increasing DI3_SCHEMA_VERSION would break the existing initialization assumptions.
- No application code or workbook changed in this step. F-07 remains open pending implementation, source tests, and runtime acceptance on a disposable empty workbook.


## F-07 — source implementation pass — 26.11.2026

- Implemented the first source pass: 13-column StockLedger baseline with immutable ledger_sequence, FIFO state version 4, renamed product watermark, and sequence-based global cursor metadata.
- Added ScriptLock-only max+1 block allocation from a validated narrow-column scan. Movement ID, product ID and sequence columns are scanned; missing, invalid, non-positive and duplicate populated sequences fail closed. Gaps are accepted.
- Persisted assigned sequence values in immutable payloads for manual stock movement, supply receipt, order dispatch and order return. Each corresponding ledger row builder writes the sequence as the final field and validates it before append.
- Replaced physical-row tail offsets with sequence-based tail discovery and grouped full-row reads for only rows whose sequence exceeds the cursor. Physical row reorder no longer determines whether an event is skipped.
- Product watermarks store max processed sequence; business event watermark remains effective_at / recorded_at / movement_id. FIFO integrity diagnostics now compare sequence watermarks, not row counts.
- Added regression cases for reordered rows, sequence gaps, duplicate/missing values, ScriptLock enforcement and independent business/ingestion ordering. Updated the System Safety runner to load the sequence helper and added a GitHub Actions quality-gates workflow for syntax and all local test suites.
- **Source verification passed:** Latest GitHub Actions run `45721449653` completed successfully. Syntax passed for 50 `.gs` files; all seven local suites passed 118/118 (FIFO 41, Order Domain 17, Supply Workspace UX 15, Catalog/Order UX 12, System Safety UX 20, Warehouse Dashboard 9, Finance Schema 4). Added a fail-closed consistency check so a physical row sort between narrow-index scan and full-row fetch aborts tail processing rather than applying a mismatched event. No Apps Script runtime acceptance was performed.
- **Deployment warning:** the new StockLedger schema is 13 columns and is intentionally incompatible with the existing 12-column workbook. Do not deploy to the current workbook. Production remains blocked on clean-baseline adoption, complete review, executed test suites, backup/restore validation and disposable-workbook runtime acceptance.
- F-07 remains open; this is an implementation pass, not a release sign-off.

## Clean-baseline versioning audit — 26.11.2026

- Added docs/CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md. It defines separate clean-final-baseline adoption and explicit legacy-upgrade paths; it does not assign a final schema version number until F-02 and F-06 contracts are frozen.
- Source inspection found the current installer creates/initializes the schema before calling schema versioning, while the versioning code assumes baseline v1 and migrations v2/v3. A clean final workbook therefore needs its own idempotent adoption record, not a fabricated historical migration chain.
- Source inspection also found di3DryRunInstallation() checks known system sheets/workspaces but does not inventory and block every unknown populated tab. The clean-install preflight must close this gap.
- No source runtime or workbook changes were made. Clean-baseline versioning remains a design task before implementation.

## F-06 — FIFO allocation archive and crash-recovery specification — 26.11.2026


- Audited the active allocation replacement path, FIFO run lifecycle, allocation ID generation, and all four stock-operation call sites.
- Confirmed that the current rollback helper only handles caught write errors; abrupt Apps Script termination between sheet writes can leave a partially replaced projection. A subsequent retry currently creates a new FIFO run ID, so it cannot reliably identify the interrupted replay.
- Confirmed that allocation rows currently receive random UUIDs on every rebuild. F-06 therefore requires deterministic allocation IDs for a stable replay identity and target fingerprint.
- Added `docs/F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md`. It defines separate append-only allocation and lot-cache archives, an append-only replay lifecycle event log, operation-linked replay identity, PREPARED/COMMITTED recovery, fail-closed quarantine, and 20 fault-injection/regression cases.
- F-06 depends on F-07 sequence-based input identity. The spec is for the clean baseline; no production backfill or legacy migration is planned for the recreated workbook.
- No Apps Script source, spreadsheet schema, workbook data, or deployment was changed. Tests and runtime fault injection were not run. F-06 remains open pending implementation and acceptance.

## F-06 — source implementation groundwork — 26.11.2026

- Added clean-baseline schemas for allocation snapshots, lot-cache snapshots and append-only replay events; expanded FIFO run metadata with operation ID, parent replay ID, scope and input fingerprint.
- Linked all four stock-operation handlers to the FIFO run using their immutable operation ID. Added SHA-256 run input fingerprinting and prioritized the new archive tables in backup ordering.
- Updated F-06 identity design after reviewing the live control flow: one stock operation may process multiple products, and only some may require a full product replay. Therefore each replaced product receives its own stable child replay identity; incremental-only products do not create archive events.
- Implemented append-only allocation/lot snapshots, deterministic replay allocation IDs, PREPARED/COMMITTED/QUARANTINED lifecycle events, per-product replay identity, pending run reuse, source restoration, recovery before tail processing, and a gate blocking new stock events while runs are unresolved.
- GitHub Actions run `45710935351` passed syntax checks for 50 `.gs` files and all seven source suites (99/99). Runtime fault-injection and backup/restore acceptance remain open. F-06 remains open.
## N-03 — clean final baseline implementation — 26.11.2026

- Implemented a separate `CLEAN_FINAL_BASELINE_ADOPTION` path in `33_DI3_SchemaVersioning.gs`: a new workbook with the exact final target headers records one 0 → current-version baseline instead of fabricating RC8 baseline-v1 and v1→v2→v3 migration history.
- Kept the explicit RC8/legacy migration path separate. An unversioned workbook without recognized legacy migration identity is blocked rather than auto-adopted.
- Added fail-closed checks for duplicate/mismatched clean-baseline journal records, legacy or partial headers, out-of-schema populated columns, and missing system tables after baseline adoption.
- A `STARTED` baseline may resume only after revalidating the target headers; an adopted baseline remains recognizable after normal business rows have been created.
- Added 12 focused System Safety UX regression cases and updated `docs/CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md`.
- Branch: `feature/clean-final-baseline`; draft PR: https://github.com/brusvv/dots_inventory-/pull/1.
- GitHub Actions code run `45728096949` and PR integration run `45728149345` (run #93, merge commit `a17111e`) passed syntax for 50 `.gs` files and 129/129 Node tests: FIFO 41, Order Domain 17, Supply UX 15, Catalog/Order UX 12, System Safety 31, Warehouse Dashboard 9, Finance 4. The idempotency test verifies recovery after schema_version has been written but before the baseline journal row is completed. This remains source-level validation, not Google Sheets runtime acceptance.
- Added a regression case proving that a fully cleared header row after baseline adoption is BLOCKED; CI rerun for this final guard is pending.
- **Still not runtime-accepted:** actual Google Sheets Dry Run, empty-workbook setup, setup rerun, interruption injection at both journal boundaries, backup/restore-as-new, and end-to-end supply/dispatch/return/finance flows. Existing RC8 remains untouched.


## Verification update — 26.11.2026 (supersedes earlier pending-CI notes)

- Latest PR quality-gates run: GitHub Actions run 45728640689, completed successfully against PR merge commit 903b546 (head a20dfba).
- Apps Script syntax: **50/50 .gs files PASS**.
- Regression suites: **130/130 PASS** — FIFO replay 41/41; Order Domain 17/17; Supply Workspace UX 15/15; Catalog/Order UX 12/12; System Safety UX 32/32; Warehouse Dashboard 9/9; Finance Schema 4/4.
- This run includes the final clean-baseline guard rejecting a fully cleared core-table header after adoption. It also executes the current F-20 identity/initiator regression assertions through the System Safety runner.
- These results are source/Node CI only. They do not establish Google Apps Script runtime behavior, Google Sheets chart rendering, multi-user LockService behavior, backup/restore consistency, or live business-cycle correctness.
- N-03 source-CI gate is now passed. Remaining N-03 acceptance is Google Sheets Dry Run/setup/rerun/interruption recovery on a disposable empty workbook, plus backup/restore-as-new. PR #1 remains Draft and unmerged; main and the existing RC8 workbook remain unchanged.


## Date/time UX scope expanded — 26.11.2026

The confirmed separate date-picker + mandatory `HH:mm` time-input pattern applies consistently to **orders, supplies and manual warehouse movements**, not only F-02 historical sales. New design contract: `docs/OPERATION_DATE_TIME_UX_DESIGN.md`.

- Orders: ordinary lifecycle transitions use separate date/time controls. F-02 historical sales add a manually entered date-only customer-order `business_date` and separately capture actual historical dispatch and completion date/time. Historical dispatch may precede `created_at` only in the explicit historical-sale path; FIFO still uses actual dispatch `effective_at`.
- Supplies: normal next-stage input becomes a date/time pair; historical supply actual events sent/awaiting/received (G5:G7) each use a date/time pair. Store order date and expected arrival date remain date-only.
- Warehouse: manual IN/OUT operation date and time become adjacent required inputs.
- Canonical event timestamps remain single timestamps; `recorded_at`/`created_at` remain system times. No supply/StockLedger schema migration is introduced solely for UI separation.
- Shared parser must combine the pair in the configured spreadsheet timezone, reject missing/invalid time, preserve time across date-picker changes, normalize seconds to `00`, and feed the same canonical timestamp into confirmation, idempotency hash and operation payload.
- This is a design freeze only. Source implementation and regression tests remain pending; PR #1 remains Draft/unmerged and no workbook/runtime changes are authorized by this documentation update.


## F-02 — customer-order date and historical lifecycle clarification — 26.11.2026

- The customer-order `business_date` is distinct from the actual workbook `created_at`. Example: customer order 25 November 23:00, entered 26 November 08:00 → business_date = 25 November; created_at = 26 November 08:00.
- A historical sale still requires its actual dispatch date/time and completion date/time. These are independent lifecycle event timestamps; `business_date` is never used as StockLedger `effective_at`.
- Historical mode must bypass current-stock availability rejection during draft creation and rely on scoped FIFO preflight/replay at the actual dispatch timestamp. It may bypass the ordinary dispatch-not-before-created_at guard only inside the explicit historical-sale workflow; all other FIFO, pending-operation, PeriodGuard and returned-order checks remain.
- Completion chronology is checked against the actual dispatch timestamp. Finance Dashboard continues recognizing sales on `completed_at`; `business_date` does not move recognized revenue/COGS into another financial period.
- The v3→v4 schema appends only `V3_Orders.business_date` (AD); existing 29 columns remain in place. The proposed dispatch precision/window/uncertainty fields remain removed.
- Source audit found implementation blockers: current order draft rejects quantities above today's stock; current `di3DispatchOrder_` rejects dispatch before `created_at`; the ordinary order form has no business-date or historical lifecycle controls; and the order register currently shows only `created_at`. These must be addressed in one coordinated F-02 source patch, with tests for historical vs ordinary behavior and idempotent recovery.
- No source code, schema registry, workbook or runtime data changed in this documentation update. PR #1 remains Draft/unmerged; existing RC8 workbook remains untouched.


## F-02 — source implementation pass — 26.11.2026

- Added the v3→v4 `RC8_ORDER_BUSINESS_DATE_V4` migration. It appends `business_date` in AD, backfills from local `created_at` date, preserves the existing 29-column prefix, validates AD and source timestamps before writing, and is resumable through SchemaMigrations.
- Updated schema compatibility and installation preflight. The setup path allows a validated v3 prefix to reach the journaled migration only after the existing backup + Dry Run flow; clean baseline adoption targets v4 directly.
- Added a separate historical-sale workspace and menu entry. It captures date-only customer business date, actual dispatch date/time and actual completion date/time.
- Implemented the historical lifecycle orchestration over existing `ORDER_CREATE` and `ORDER_DISPATCH`; historical mode bypasses only current-stock draft rejection and the dispatch-not-before-`created_at` guard. FIFO preflight/replay, PeriodGuard, returned-order guard and pending-operation checks remain.
- Request hashing now binds the business date, dispatch/completion timestamps and commercial fields. Existing dispatch operation retries compare the immutable timestamp; changed input fails closed. Completion retries verify timestamps and refresh derived views.
- Order register displays business_date separately. Finance Dashboard continues to recognize revenue/COGS on completed_at.
- Added three F-02 source regression tests: request-hash timestamp/date binding, historical-only backdate permission, and immutable dispatch timestamp mismatch rejection.
- **Runtime not accepted:** no Google Sheets migration, form submission, FIFO replay, PeriodGuard, commission settlement or Finance Dashboard runtime test has been executed. Run these only on a restored disposable workbook after backup and Dry Run. Production RC8 remains untouched; PR #1 remains Draft/unmerged.

- **F-02 source CI verification:** GitHub Actions run `45848797676` (run #173) passed syntax for 50 Apps Script files and 137/137 regression tests (FIFO 41, Order Domain 21, Supply UX 15, Catalog/Order UX 13, System Safety 34, Warehouse Dashboard 9, Finance 4). Later commits after that run changed documentation only. Google Sheets runtime acceptance remains open.

## F-02 — historical dispatch recovery hardening — 26.11.2026

- Recovered the remaining retry gap where ORDER_DISPATCH had already written order status IN_TRANSIT but its operation journal was still PREPARED. The retry now validates the immutable dispatch timestamp and historical-mode marker and resumes the existing operation instead of returning ALREADY_DISPATCHED.
- Historical-sale orchestration re-enters dispatch for NEW and IN_TRANSIT orders; before final success it requires a COMMITTED ORDER_DISPATCH payload matching the exact historical timestamp and mode.
- Completion retry repairs a missing completion status-history row idempotently after checking the immutable completed_at value.
- Added the IN_TRANSIT + PREPARED recovery regression. Added a financial preview and explicit YES/NO confirmation before historical stock mutation; preview and create now use the same parsed form snapshot. Added a Catalog/Order UX regression for this invariant.
- Latest source CI run #163 (45848104778): syntax 50/50; all seven suites **135/135 PASS** (FIFO 41, Order Domain 21, Supply UX 15, Catalog/Order UX 13, System Safety 32, Warehouse Dashboard 9, Finance 4). Later commits changed documentation only.
- Runtime acceptance remains pending on a restored disposable workbook: schema Dry Run/backup/v3→v4 migration, clean-baseline setup/rerun, historical form, FIFO historical sufficient/insufficient cases, PeriodGuard, commission/Finance Dashboard, operation fault injection and backup/restore-as-new. No production RC8 workbook or deployment was changed.


## Cross-workspace date/time input implementation — 26.11.2026

**Source implementation complete; runtime acceptance pending.**

- Added the shared timezone-aware `di3BuildEffectiveDateTime_()` parser and `di3SplitEffectiveDateTime_()` presentation helper. Input time is strict `HH:mm`, mandatory, minute-precision; seconds/milliseconds normalize to zero; nonexistent local times in DST gaps fail closed.
- Order register: date P + time Q; hidden `order_id` moved to R; `business_date` is S. The 13/18-column legacy register layouts migrate by order ID; date-only/ambiguous legacy timestamps do not silently receive midnight.
- Supply register: date M + time N; 13-column legacy register upgrades to 14 columns by `supply_id`.
- Supply form: actual stage dates G5:G7 and times H5:H7 for ordinary lifecycle, historical entry and full edit. Time cells are included in dirty-form fingerprints and unsaved-data checks. Existing combined stage timestamps are split on setup; ambiguous midnight input requires re-entry.
- Manual warehouse IN/OUT: date B4 + time C4; existing combined B4 timestamps are split non-destructively.
- Historical sale: business date B4 remains date-only; dispatch B5/C5 and completion B6/C6 are adjacent date/time pairs.
- Canonical data model is unchanged: each event remains one timestamp in operation payloads and stock/order/supply tables. No timestamp-split columns were added to StockLedger or V3_Supplies.
- Regression coverage includes parser format/seconds/DST-gap behavior, supply and order register pairs/migrations, dirty-form state, historical-sale fields and manual warehouse input.
- **Latest source CI:** run #212 ([45852013073](https://github.com/brusvv/dots_inventory-/actions/runs/45852013073)) passed syntax for 50 `.gs` files and 142/142 tests: FIFO 41, Order Domain 22, Supply Workspace UX 17, Catalog/Order UX 14, System Safety UX 35, Warehouse Dashboard 9, Finance Schema 4.
- **Still pending:** Google Sheets runtime acceptance on a restored disposable workbook, including setup migration/rerun, date/time input behavior, DST timezone behavior, order/supply status transitions, manual movements, FIFO ordering, PeriodGuard, commissions, Finance Dashboard and retry/fault recovery. Production RC8 and deployed Apps Script remain untouched. PR #1 remains Draft/unmerged.


## F-13 — backup flush, phase timing and lock duration — 26.11.2026

**Source hardening implemented; runtime timing baseline pending.**

- Backup now fails closed if `SpreadsheetApp.flush()` is unavailable; it no longer silently skips the flush step.
- The required flush is executed before source snapshot reads and Drive `makeCopy()`.
- Manifest timing now distinguishes backup start from actual copy creation time and records flush, source snapshot, Drive copy, verification, manifest write and total elapsed milliseconds. The returned result reports full elapsed time; manifest labels the pre-final-update interval explicitly to avoid overstating precision.
- The manual backup wrapper measures lock wait and lock-held duration. Toast/UI notification now occurs after `di3WithLock_()` returns, so UI latency does not extend the global mutation lock.
- Added System Safety regressions for flush → snapshot → copy → verify ordering, timing fields, and lock metrics/toast placement.
- **Source CI:** run #221 ([45852754294](https://github.com/brusvv/dots_inventory-/actions/runs/45852754294)) passed syntax for 50 `.gs` files and 144/144 tests: FIFO 41, Order Domain 22, Supply Workspace UX 17, Catalog/Order UX 14, System Safety UX 37, Warehouse Dashboard 9, Finance Schema 4.
- **Runtime acceptance pending:** run a verified backup on a restored disposable workbook, inspect manifest timestamps and phase timings, compare source/copy snapshots, and capture lock wait/hold duration. Setup/schema-migration backups use the same phase instrumentation but are still subject to the outer setup lock. Do not change backup retention or restore behavior as part of this task.


## F-14 — two-execution ScriptLock probe — 26.11.2026

**Probe hardened in source; real concurrency test pending.**

- Updated `runtime/probes/DI3_C06_LOCK_CONTENTION_PROBE.gs` to require a shared `probeId` and explicit `TEST_COPY_ONLY` confirmation.
- Session A acquires the native ScriptLock, writes a temporary marker to ScriptProperties, holds the lock, then marks release and removes the marker. No business tables are read or written.
- Session B enters through the production `di3WithLock_()` helper. Outcomes distinguish `CONTENDED` (20-second lock timeout), `ACQUIRED_AFTER_RELEASE` (serialized successfully), and `OVERLAP_DETECTED` (hard failure).
- Marker cleanup is token-checked and stale markers older than 120 seconds may be cleared on the next probe.
- Added a System Safety regression proving the probe uses ScriptLock + ScriptProperties only and does not reference business tables.
- **Source CI:** run #231 ([45853915962](https://github.com/brusvv/dots_inventory-/actions/runs/45853915962)) passed syntax for 50 `.gs` files and 145/145 tests: FIFO 41, Order Domain 22, Supply Workspace UX 17, Catalog/Order UX 14, System Safety UX 38, Warehouse Dashboard 9, Finance Schema 4.
- **Runtime acceptance:** on a restored disposable copy, start Session A with a 25-second hold, then start Session B within the first few seconds using the same probe ID. Expected B result is `CONTENDED` with `callback_entered=false`. Repeat with a 5–15 second hold; B should return `ACQUIRED_AFTER_RELEASE`. Any `OVERLAP_DETECTED` fails the test. Starting B only after A has completed does not test contention.


## F-06 — retryable recovery failure classification — 26.11.2026

- Source audit found that the recovery catch previously appended QUARANTINED for every exception, including transient Google Sheets write failures after the target projection had already been applied. That made a recoverable PREPARED replay terminal.
- Recovery now distinguishes explicit integrity/input failures (which quarantine) from unexpected execution/service failures (which leave the immutable replay PREPARED and report that it can be retried).
- Added a FIFO regression for a transient failure during product-state update; it asserts no QUARANTINED event is written. Existing changed-input fingerprint regression still asserts quarantine before projection writes.
- **Source CI passed:** GitHub Actions run `45854606470` (run #237): syntax 50/50; 146/146 tests (FIFO 42, Order Domain 22, Supply UX 17, Catalog/Order UX 14, System Safety 38, Warehouse Dashboard 9, Finance 4). Runtime fault injection and disposable-workbook recovery remain required.


## N-03 follow-up hardening — populated managed workspaces — 26.11.2026

- A focused source audit found one remaining clean-adoption edge case: a known application-owned workspace (for example, `Продукты`) could contain user-entered content while the core system tables were absent/empty. Because those workspaces are derived views and setup may rebuild them from the system tables, treating such a workbook as a clean empty install could overwrite data.
- `di3GetCleanBaselineState_()` now blocks first-time clean adoption when any managed workspace contains cells or charts before a `CLEAN_FINAL_BASELINE_ADOPTION` identity exists. A genuinely empty managed tab remains allowed; after a completed baseline, normal workspace content is expected and does not block reruns.
- Added a regression case covering both a populated managed workspace (BLOCKED) and an empty managed workspace (eligible).
- Latest PR quality-gates run: [45864597621](https://github.com/brusvv/dots_inventory-/actions/runs/45864597621), run #240, completed successfully on head `5698e8321f255055f7472a8374e8ca4b846184e5`.
- Apps Script syntax: **50/50 .gs files PASS**. Regression suites: **147/147 PASS** — FIFO 42, Order Domain 22, Supply Workspace UX 17, Catalog/Order UX 14, System Safety UX 39, Warehouse Dashboard 9, Finance Schema 4.
- This is source/Node CI only. Google Sheets Dry Run, clean setup/rerun, interruption recovery, and backup/restore-as-new still require runtime acceptance on a disposable empty workbook. PR #1 remains Draft and unmerged; main and the existing RC8 workbook remain unchanged.


## GitHub release pipeline — D-01 / D-02 — 26.11.2026

**Source implementation complete; first published release intentionally deferred.**

- Added `tools/build_release_manifest.js`: creates deterministic `dots-inventory-release/v1` metadata from a full commit SHA and annotated semver tag.
- Release manifest includes exact Git commit, schema target read from `DI3_SCHEMA_VERSION`, application timezone read from `DI3_APP_CONFIG.TIME_ZONE`, updater minimum version, target-manifest preservation policy and sorted Apps Script source entries.
- Each `.gs` entry is pinned to an immutable `raw.githubusercontent.com` URL and records byte length and SHA-256. The manifest has a detached SHA-256 sidecar; source hashes are recorded separately.
- Only `.gs` modules from `src/apps_script/` are included as Apps Script files. Runtime probes, QA tools and docs are not executable project modules.
- Added tag-triggered `.github/workflows/release.yml`. It requires an annotated `dots-inventory-vMAJOR.MINOR.PATCH` tag whose commit is already reachable from `main`, runs release-manifest tests, builds a source ZIP and publishes GitHub Release assets.
- The release deliberately omits `appsscript.json` and `.clasp.json`. The in-project updater preserves the actual target manifest and does not fabricate a Script ID.
- **CI:** run [45880750420](https://github.com/brusvv/dots_inventory-/actions/runs/45880750420) passed 9/9 manifest tests, Apps Script syntax 50/50 and all seven source regression suites 151/151. The PR quality-gates run [45880757060](https://github.com/brusvv/dots_inventory-/actions/runs/45880757060) also passed.
- PR #2: [D-01/D-02 release pipeline](https://github.com/brusvv/dots_inventory-/pull/2), Draft, based on `feature/clean-final-baseline`. No release tag has been created; publication awaits merge of the baseline into `main` and a deliberate version tag.
- **Status at this historical D-01/D-02 checkpoint:** D-03 through D-07 had not yet been implemented. Subsequent sections below record the later D-03/D-04, D-05 and D-06 implementation. D-07 live Apps Script runtime acceptance remains NOT RUN.
- No live Apps Script project, Google Sheet, RC8 workbook or deployment was modified. Replacing code through `projects.updateContent` remains a future operation and must preserve the target manifest and all explicitly unmanaged files because the API replaces the full project file set.


## GitHub deployment manager — D-03 / D-04 — 26.11.2026

**Source implementation complete; live authorization and Drive acceptance remain pending.**

- Added `43_DI3_GitHubDeploymentManager.gs` and the menu path **Система → GitHub и обновления**.
- D-03 checks the latest stable GitHub Release, verifies the detached manifest SHA-256, validates the manifest contract and immutable source URLs, then compares the published per-file SHA-256/byte sizes with current Apps Script `SERVER_JS` source via `projects.getContent`.
- Comparison reports new, changed and unchanged modules. Additional local `.gs` files and all non-`SERVER_JS` files are identified as preserved; the target `appsscript.json` must be present.
- GitHub release assets are fetched through the repository's API asset endpoint. Redirects are accepted only for GitHub-owned asset hosts; the optional GitHub token is not forwarded to the signed asset URL.
- D-04 reads the complete Apps Script project content, including the required actual `appsscript.json`, writes a JSON source snapshot into the existing Dots Inventory Drive backup folder and verifies the saved file after reading it back. The envelope and each file have SHA-256/byte-length checks.
- Uses least-privilege Apps Script API scope `script.projects.readonly` plus `script.external_request`; private GitHub repository access can use a fine-grained Contents: read token in Script Properties. No token is hard-coded.
- Added 11 deployment-manager unit tests covering manifest validation, safe redirect hosts, file comparison, manifest preservation and backup tamper detection.
- CI run [45882134713](https://github.com/brusvv/dots_inventory-/actions/runs/45882134713) passed: 51/51 Apps Script syntax files; 151/151 existing regression tests; 9/9 release-manifest tests; 11/11 deployment-manager tests.
- PR #3: [D-03/D-04 GitHub release check and source backup](https://github.com/brusvv/dots_inventory-/pull/3), Draft, based on PR #2's feature branch. PR #2 remains Draft; neither PR has been merged.
- **Status at this historical D-03/D-04 checkpoint:** D-05 was then staged as a read-only preview. The later sections below record the confirmed installer and D-06 rollback implementation. D-07 live runtime acceptance remains pending.
- No live Apps Script project, Google Sheet, RC8 workbook, source code, deployment or spreadsheet data was accessed or modified. Actual OAuth consent and Drive backup test must be performed separately in a disposable/test Apps Script project.


## 26.11.2026 — D-05 staged install preview

- Added a read-only GitHub install preview that downloads only full-commit-pinned release sources, disables redirects, and independently verifies byte length and SHA-256 before building the candidate project file set.
- Candidate composition preserves the target project's actual appsscript.json, all non-SERVER_JS files and all local SERVER_JS modules not present in the release. Existing release modules are replaced in place; new modules are appended; no file is deleted.
- The preview fails closed for incomplete project files, duplicate identities, missing manifest, missing/extra downloaded sources, hash/size mismatches and collisions with non-server file names.
- Menu: Система → GitHub и обновления → Предварительно собрать обновление (без установки).
- The candidate file set exists only in memory and is shown as a summary. No Apps Script project content, Drive file, deployment, spreadsheet, schema, FIFO or stock data is written or changed.
- CI [45882939657](https://github.com/brusvv/dots_inventory-/actions/runs/45882939657) passed: 52/52 syntax files, 151/151 existing regressions, 9/9 release-manifest tests, 16/16 deployment-manager tests (176/176 total).
- Added a separately confirmed installer: it requires an exact D-04 Drive backup, a YES/NO dialog, a final concurrency check, and post-write full-file verification. It calls projects.updateContent only after explicit YES. This code has not been run against a live Apps Script project.
- At this historical preview checkpoint, D-06 and D-07 were pending. D-06 was implemented in the subsequent section; D-07 remains NOT RUN. No live install has been performed.


## 26.11.2026 — D-05 confirmed installer implementation

- Added a separate menu command for installing the latest stable GitHub release.
- Before the write, the installer rebuilds the release preview, fingerprints the complete current project, creates a D-04 source backup, reads that Drive file back and verifies all checksums, Script ID and exact pre-install fingerprint.
- The user receives a YES/NO confirmation with the release tag/commit, full file counts, zero-deletion statement and verified backup link. NO cancels without changing project content.
- After YES, a last-moment read prevents overwriting project edits made while the dialog was open.
- Only then does the installer call projects.updateContent with the complete file set. It then reads the project back and compares every file name, type and exact source. Only an exact match is marked INSTALLED_AND_VERIFIED.
- A post-write mismatch is reported with the backup location; automatic rollback is deliberately not attempted. D-06 handles code rollback separately.
- Required additional target manifest scope: https://www.googleapis.com/auth/script.projects. This repository does not alter or synthesize the real appsscript.json.
- No deployment version is created or advanced. No setup, migration, FIFO rebuild or spreadsheet-data operation is invoked. No live installation has been performed.


## 26.11.2026 — D-06 verified code rollback

- Added an explicit menu rollback path that requires a Drive source-backup file ID.
- The selected backup must have the expected filename prefix, VERIFIED metadata, matching payload checksum, matching Script ID and membership in the configured Dots Inventory backup folder.
- The complete backup envelope and per-file checksums are revalidated before rollback preparation.
- The current target appsscript.json is preserved intentionally; rollback restores the other project files from the selected snapshot.
- A verified backup of the current project is created before the YES/NO confirmation. A final fingerprint check prevents overwriting edits made while the dialog is open.
- After explicit YES, the full project file set is restored with projects.updateContent and then read back for exact verification. No automatic rollback/retry is attempted on uncertain outcomes.
- Spreadsheet data, triggers, Script Properties, versioned deployments and deployment pointers are outside the source rollback.
- No live Apps Script project was accessed or modified.


## GitHub Preview release channels (2026-11-26)

Implemented on `feature/github-preview-releases`: Stable tags are restricted to commits reachable from `main`; Preview tags use `-preview.N`, carry an explicit `source-branch:` annotation, and publish as GitHub prereleases. Manifest pins channel, source branch and full commit SHA. Apps Script config selects `stable` (default) or `preview`; manager rejects cross-channel releases. No tag/release was created and no live Apps Script project or spreadsheet was modified. CI passed on PR #7 (run 45888826706): 13/13 manifest tests, 9/9 isolated Git tag-policy scenarios, 54/54 Apps Script syntax checks, 27/27 deployment-manager tests and all existing regression suites at that checkpoint. This is source CI only; no actual GitHub Release/tag was created and D-07 Apps Script/Drive runtime acceptance remains NOT RUN.


## 28.11.2026 — Release updater hardening and CI acceptance

- Updated the project timezone in `DI3_APP_CONFIG.TIME_ZONE` to the approved `Europe/Moscow`. The package workflow now targets `feature/github-preview-releases` and fails if the source config does not declare `Europe/Moscow`.
- Release-manifest generation now validates `DI3_APP_CONFIG.TIME_ZONE` as a real IANA timezone (using Node's timezone database) and rejects invalid identifiers before publishing.
- Fixed all Warehouse Dashboard test references to the current `di3BuildWarehouseValueChartDataV2_` helper.
- Added updater version `0.2.0` and strict numeric `MAJOR.MINOR.PATCH` comparison. The release manifest must declare a valid `minimum_updater_version`; older updaters reject releases requiring a newer updater.
- Tightened release validation to accept only exact Stable `dots-inventory-vX.Y.Z` tags and Preview `dots-inventory-vX.Y.Z-preview.N` tags from `feature/*`, `release/*` or `hotfix/*` branches. The manifest validator now independently enforces the same policy as the publishing workflow.
- Added read-only, fail-closed install compatibility checks: workbook `_AppMeta.schema_version`, installed `DI3_SCHEMA_VERSION` and release `target_schema_version` must match; configured timezone, actual target `appsscript.json.timeZone`, Apps Script runtime timezone, spreadsheet timezone and release timezone must all match.
- The compatibility gate runs during Preview and is repeated immediately before `projects.updateContent`. The updater does not migrate schema, modify timezone settings or rewrite existing dates/timestamps.
- CI workflow now runs the regression suites independently and aggregates failures instead of stopping at the first failing suite.
- Latest PR #7 CI run [46073271492](https://github.com/brusvv/dots_inventory-/actions/runs/46073222307) passed: Apps Script syntax 54/54 modules; release manifest 15/15; Stable/Preview tag policy 9/9; FIFO 46/46; Order Domain 22/22; Supply Workspace UX 17/17; Catalog/Order UX 14/14; System Safety UX 39/39; Warehouse Dashboard 9/9; Finance Schema 4/4; GitHub Deployment Manager 36/36. Deployment-manager coverage now includes direct integration tests for reading the actual Apps Script manifest and blocking missing/mismatched runtime timezone sources.
- The installation package workflow [46073271487](https://github.com/brusvv/dots_inventory-/actions/runs/46073222292) also passed on the PR. It uploaded artifact `DotsInventory-v4-installation` (410,768 bytes; SHA-256 `7082d8fd3427340501da34f7c307c43c76025f359fa87ba0050e5ffbf35faf21`). The artifact is a source package only, not a clasp project or runtime-tested installation.
- The eight source regression suites total 187/187 passing assertions. Manifest/tag-policy tests and syntax checks are additional checks, not included in that 183 total.
- PR #7 remains Draft and unmerged, targeting `feature/github-runtime-acceptance`. No release tag or GitHub Release was created.
- D-07 remains **BLOCKED / NOT RUN** until the release chain is reviewed/merged and an intentionally published release exists. Runtime acceptance must use a disposable restored spreadsheet and separate Apps Script Script ID.
- No production RC8 workbook, live Apps Script project, spreadsheet data, FIFO state, deployment or trigger was modified. No schema migration or stock operation was run.

## 28.11.2026 — Cross-type identity and confirmed-installer regression coverage

- Hardened Apps Script project identity checks so file names must be unique across file types, not merely within each type. The rule now applies when building and validating source-backup envelopes, creating install previews, and fingerprinting the current project.
- Added regression coverage for duplicate names across `SERVER_JS` / `HTML` identities. A duplicate project identity fails closed before a source backup can be accepted or an install preview can be used.
- Added mocked integration-style tests around the confirmed installer:
  - NO cancellation returns `CANCELLED`, retains the verified pre-install source backup and never calls `projects.updateContent`.
  - An update transport failure returns `UPDATE_RESULT_UNCERTAIN`, records write state as unknown and does not retry.
  - An accepted update followed by unavailable read-back returns `POST_WRITE_VERIFICATION_UNAVAILABLE`.
  - An accepted update followed by a different file set returns `POST_WRITE_VERIFICATION_FAILED`.
- Latest source commit: `3c7d67c801c017f462c0154416f1a28301a696ad`.
- GitHub Deployment Manager suite: **47/47 PASS**. Existing suites also passed: FIFO 46, Order Domain 22, Supply Workspace UX 17, Historical Supply 12, Catalog/Order UX 14, System Safety UX 39, Warehouse Dashboard 11, Finance Schema 4.
- CI: [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083590635), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083590632), [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083590656) all passed.
- These are source/Node regression results with mocked Apps Script services. They do not establish live Apps Script API or Drive runtime acceptance. No live project, spreadsheet, deployment, trigger, schema, FIFO or stock data was modified. PR #7 remains Draft/unmerged; no tag or release was published.
- Still pending in the installer/rollback test matrix: rollback cancellation and write-result uncertainty, rollback read-back unavailable/mismatch, Drive backup metadata/folder tampering, and final concurrency-change guard. N-02 runtime fault injection remains deferred by the user.

## 28.11.2026 — Confirmed rollback failure-path regression coverage

- Added mocked integration-style regression tests for the confirmed source rollback workflow:
  - NO at the confirmation dialog returns `CANCELLED` and never calls `projects.updateContent`.
  - An update transport failure returns `ROLLBACK_RESULT_UNCERTAIN`; the write state is unknown and the updater does not retry.
  - An accepted update followed by unavailable read-back returns `ROLLBACK_VERIFICATION_UNAVAILABLE`.
  - An accepted update followed by a different file set returns `ROLLBACK_VERIFICATION_FAILED`.
- Latest code/test commit: `5302163d88e657444c2c7e18377260d68ecb95d3`; GitHub Deployment Manager suite is now **51/51 PASS**.
- CI: [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083678406), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083678413), and [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083678340) passed.
- Test doubles exercise the control flow and status classification; this is not live Drive/Apps Script acceptance. Remaining gaps include rollback Drive metadata/folder tampering, final concurrency-change guard, and live runtime behavior. N-02 remains deferred. No production or live Apps Script project was modified.
## 28.11.2026 — Installer and rollback concurrency guard tests

- Added regression tests that mutate the mocked Apps Script project between the initial fingerprint and the final pre-write read.
- Both confirmed install and confirmed rollback now have explicit test evidence that a changed project is rejected before `projects.updateContent`; update call count remains zero.
- GitHub Deployment Manager suite: **53/53 PASS**. Release pipeline, Apps Script quality gates and package build passed on commit `27d56ec7ebde6776851ed1ccedf1cab3f8544ec2`.
- CI: [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083741968), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083742016), [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083741941).
- This covers the final fingerprint guard under deterministic mocked interleaving; it does not replace a two-session Apps Script runtime test. Drive metadata/folder tampering and live runtime acceptance remain open. N-02 remains deferred.
## 28.11.2026 — Installer Drive backup identity verification

- Tightened `di3ReadAndVerifyInstallBackup_()`: after re-reading and validating the source envelope, installer now also checks the configured filename prefix, Drive description marker, VERIFIED status, Script ID, file count, payload SHA-256 and membership in the configured backup folder.
- This closes the gap where a backup with intact JSON content could be renamed, moved or have its Drive metadata changed after creation and still pass the installer-side recheck.
- Added negative regression cases for metadata/payload mismatch and a backup moved outside the configured folder.
- Latest tested commit: `4f4508ada61e175670c80467e86ed3357663da36`. GitHub Deployment Manager suite: **55/55 PASS**; Apps Script syntax 55/55; all existing regression suites, release manifest and tag-policy checks passed.
- CI: [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083992642), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083992555), [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083992637).
- Evidence is source/Node CI with mocked Drive objects, not live Drive or Apps Script acceptance. No production workbook or live Apps Script project was modified.

## 2026-11-28 — Rollback backup revalidation after confirmation

- Source change: `46_DI3_GitHubCodeRollback.gs` now reopens the selected rollback backup after the user confirms YES and revalidates its current Drive identity, filename, VERIFIED description metadata, Script ID, folder membership, payload checksum and file hashes before `projects.updateContent`.
- The rollback target is rebuilt from the re-read envelope and its fingerprint must match the target prepared before confirmation. If the backup is unavailable or changed, rollback stops before the write.
- Added two runner cases: successful selected-backup re-read after YES, and selected backup becoming unavailable after YES (asserts zero update calls).
- Commits: `0b8f3f30ff6375162748b57796438ab51b7a1c67` (source), `76cfd0140ce39c403a203251a76dac7740eed3dd` (tests).
- Package build for `76cfd01`: PASS [run 46084373385](https://github.com/brusvv/dots_inventory-/actions/runs/46084373385).
- Release Pipeline [run 46084373426](https://github.com/brusvv/dots_inventory-/actions/runs/46084373426) and Apps Script quality gates [run 46084373429](https://github.com/brusvv/dots_inventory-/actions/runs/46084373429) were still IN_PROGRESS at the time of this entry; do not mark CI accepted until both complete successfully.
- Source/Node test only. No Apps Script project, Drive backup, spreadsheet or production workbook was changed. No N-02 runtime fault injection, migration, release publication or PR merge was performed.


## 2026-11-28 — Rollback selected-backup revalidation follow-up

- Added a post-confirmation second read of the selected rollback Drive backup. The second read validates file ID/name, VERIFIED description metadata (including file count and payload hash), Script ID, configured folder membership, envelope checksum and every source file hash. The restored target is rebuilt and its fingerprint must match the previewed target before the current project fingerprint guard and `projects.updateContent`.
- Source commit: `0b8f3f30ff6375162748b57796438ab51b7a1c67`.
- Initial regression-test commit `76cfd0140ce39c403a203251a76dac7740eed3dd` exposed a test-harness scoping error (ReferenceError: selectedBackupReadCount). Do not treat that test run as passed.
- Harness fix commit: `05a84fbc290543fe1684e264c477d1a3c4fbd02a`. Two regression cases cover a successful second read and backup becoming unavailable after YES (zero update calls expected).
- Package build for the initial test commit passed; Release Pipeline failed only in GitHub Deployment Manager runner due to that harness ReferenceError; Apps Script quality gates passed.
- CI for the harness fix was still running at time of this note. Final acceptance requires Release Pipeline, Apps Script quality gates and Package build green for the same final source/test commit.
- This is source/Node work only. No Apps Script runtime, Drive file, spreadsheet, production workbook, N-02 fault-injection, migration or release action was run.


## 2026-11-28 — Selected rollback backup revalidation completed in source/CI

- Rollback reopens the selected Drive backup after the user confirms YES, revalidates its file identity, name, VERIFIED metadata, Script ID, configured folder membership, payload checksum and per-file hashes, rebuilds the rollback target and compares its fingerprint with the pre-confirmation preview before calling `projects.updateContent`.
- Regression tests cover successful revalidation and selected backup becoming unavailable after confirmation (write call must remain zero).
- Source commit: `0b8f3f30ff6375162748b57796438ab51b7a1c67`; test commits: `76cfd0140ce39c403a203251a76dac7740eed3dd`, `05a84fbc290543fe1684e264c477d1a3c4fbd02a`, `d0c969ccbdd358b9db132bbe20799a90744aec30`, `57327687990979594ed69aa7ee88cb7f6b132738`, `f818dc2dc72663f32579f3aee534abc8c2af294e`.
- Final GitHub Actions on the checked source/test commit `57327687990979594ed69aa7ee88cb7f6b132738`: Release Pipeline PASS, Apps Script quality gates PASS, package build PASS. Release Pipeline includes the GitHub Deployment Manager runner and the new rollback revalidation cases.
- CI evidence: [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46084515885), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46084515883), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46084515887).
- Source/Node CI only. No live Drive/Apps Script/Sheets acceptance, production update, schema migration, stock operation, release publication, PR merge or N-02 runtime fault-injection was performed.


## 2026-11-28 — R0 read-only probe hardening

- Extended `runtime/probes/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs` to report the actual manifest timezone/OAuth scopes, all project-file hashes/sizes and full-project fingerprint, trigger handler/event/source metadata, Apps Script deployment IDs/version metadata, Script Properties key names only (never values), and Bootstrap backup payload/file hashes, Drive description metadata and configured-folder membership.
- Added `followRedirects: false` to the OAuth-authenticated Apps Script API requests in the probe (both `projects.getContent` and `projects.deployments.list`). A 3xx response is fail-closed; the bearer token is never automatically forwarded.
- Strengthened the local snapshot auditor so a backup is accepted only when its Drive metadata marker/status and configured folder membership also validate.
- Added a runtime-probe regression test and a backup metadata/folder negative test. Snapshot auditor: 8/8 PASS; Release Pipeline: 57/57 Deployment Manager tests PASS. CI on HEAD `4aae90b` is green for Release Pipeline, Apps Script quality gates and package build.
- Safety clarification: executing the probe function is read-only, but adding/removing the temporary probe file is a project-code write. Do not insert it into Dots beta 4 or any live project without separate explicit approval. No live Apps Script, Drive, Sheets, Script Properties, deployments or triggers were changed.
- N-02 remains deferred and was not run.


## SUPPLY_CORRECTION — selective transplant status (2026-11-30)

The SC-01–SC-04 implementation from PR #11 is being selectively ported into `feature/order-product-lifecycle-compare-preview`; the old branch is not merged and no new branch is created. The transplant keeps the current module `47_DI3_GitHubInstallLifecycleProbe.gs` intact and renumbers the correction modules to 48–61. A source-level ORDER_RETURN guard is now included in module 58 and tested from module 57.

Current source changes in this branch:
- Added correction modules 48–61, including source audit, append-only relation journal, candidate FIFO preview/integration, staged correction operation, PackVariants reconciliation and read-only all-sheet runtime probe.
- Added `SupplyCorrectionEvents` to the schema registry.
- Registered `SUPPLY_CORRECTION` in the shared operation handler and pending-stock-operation classification.
- Added `SUPPLY_CORRECTION` to the confirmed batch recovery command; recovery results now expose a separate `supply_corrections` section. This closes a source-level gap where pending corrections blocked stock reads/operations but were omitted from the normal recovery dispatch.
- Integrated correction-aware effective FIFO snapshots/full replay and filtered superseded source movements from stock valuation/dashboard/history views.
- Added `tools/run_supply_domain_tests.js` and wired it into the Apps Script quality-gates workflow.
- Added the implementation specification and disposable-workbook runtime acceptance runbook under `docs/research/`.
- Added a dedicated read-only product-index helper for correction preview; it does not allocate public product codes.

Status is **SOURCE PORTED / FULL CI PASS / RUNTIME NOT RUN**. The 18 Apps Script modules in the initial transplant passed JavaScript parsing. The focused FIFO/correction integration suite executed in an isolated 8-module harness: **18/18 PASS**; two shared helpers (payload hash and date conversion) were supplied as deterministic test stubs, so this is not the full `tools/run_supply_domain_tests.js` run. The new ORDER_RETURN guard and its test module parse successfully. The execution-core suite passes **26/26** in an isolated 10-module harness, including eight guard regression cases and the runtime read-only wrapper test; deterministic stubs were supplied for shared money/hash/normalization helpers and unrelated operation handlers. The complete GitHub Actions Apps Script quality-gates workflow passed on exact commit `6a440b9b5b7eee501869d0934ebaa59fa9389e21`, including all 14 steps and the full `tools/run_supply_domain_tests.js` runner. Release Pipeline and package build also passed on the same commit. The correction command is not exposed in the user menu. No spreadsheet, Apps Script runtime, Drive backup, schema migration, stock movement, FIFO rebuild or received supply was changed. Do not call `di3CorrectReceivedSupply()` until disposable-workbook preview and separately approved failure/recovery acceptance are complete.

Known limitations: a second correction of the same supply remains blocked pending correction-chain source hydration; SC-04 interruption acceptance at every write boundary remains outstanding; the runtime preview probe has not been run against a restored disposable workbook. The ORDER_RETURN interaction now has a source-level fail-closed guard: correction preview/execution scans hash-verified immutable ORDER_RETURN payloads, validates order-item/dispatch identity and linked ledger/detail rows, and blocks if an affected source lot is already returned or referenced by a nonterminal return operation (including PREPARED/RETRYABLE) before operation registration or writes. REJECTED operations are ignored only when no stock rows exist. This avoids stale return-lot valuation without parsing notes or mutating history. Revaluation of existing return lots remains unsupported, and the guard still requires disposable-workbook runtime acceptance. A return created after correction must separately be verified to use corrected active dispatch allocations. N-02 fault injection remains deferred and is not authorized by this transplant.

Detailed design: [SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md](../../03_workstreams/supplies/SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md). Runtime runbook: [SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md](../../03_workstreams/supplies/SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md).


### Follow-up source audit — FIFO history read model (2026-11-30)

Static review found that the product FIFO valuation history read model filtered superseded ledger movements but still passed superseded receipt lots into its in-memory historical replay and did not check the correction/FIFO projection fingerprint. This could produce a historical valuation inconsistent with the correction-aware current stock views. The read model now verifies `fifo_supply_correction_fingerprint` against the committed correction relation map and filters superseded lots through the shared pure helper `di3FilterSupplyCorrectionSupersededLotRows_`. A regression test covers exclusion and non-mutation of the source lot rows. The 7-module stock/FIFO/correction integration set parses successfully after this fix. The regression suite is wired into `run_supply_domain_tests.js`, but has not yet been executed in CI or Apps Script runtime.

### Follow-up source audit — correction recovery dispatch (2026-11-30)

Static review found that `SUPPLY_CORRECTION` was registered and classified as a pending stock operation, but the confirmed `di3RecoverAllPendingOperations()` command did not dispatch it to `di3RecoverPreparedOperations_`. A correction interrupted after operation registration could therefore block normal stock reads/operations without appearing in the command's recovery results. The command now resumes `SUPPLY_CORRECTION` through the shared immutable-payload executor, returns a dedicated `supply_corrections` result section, and names supply corrections in its confirmation text. A structural regression test covers the dispatch and result field. Syntax parsing passed for both changed Apps Script modules; GitHub Actions regression execution and disposable-workbook recovery acceptance remain pending. No operation was executed.
### Follow-up source audit — FIFO ordering identity and order-return valuation (2026-11-30)

Static review found that a correction replacement preserved the source receipt's `effective_at` and `recorded_at`, but the full FIFO planner broke exact timestamp ties by the new `movement_id` and `lot_id`. A replacement could therefore move before/after a same-time dispatch compared with the original receipt. Added in-memory ordering aliases that resolve replacement movement/lot IDs to the root source receipt IDs; aliases are applied only to copied effective snapshots and do not mutate persisted source rows. The shared event and lot comparators now use those aliases in both full replay and historical FIFO valuation. Regression cases cover movement/lot tie ordering, full replay where a same-time dispatch depends on the source ordering, and a multi-step relation chain. Focused FIFO/correction integration tests: 18/18 PASS in an isolated 8-module harness with deterministic stubs for two shared helpers; six touched modules pass JavaScript parsing. Full repository Node runner, CI and Apps Script runtime remain unverified.

The F-01 interaction is now handled conservatively at source level. `di3BuildOrderReturnRows_` still snapshots dispatch allocation cost into the return lot, so retroactive revaluation is not implemented. Instead, `di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_` blocks correction when a committed ORDER_RETURN payload identifies one of the affected source lots. The guard validates the return movement, linked operation status, payload hash, `V3_OrderItems` order/item/dispatch relationship, `StockMovementDetails.reversal_of_movement_id`, product and quantity; multi-lot return quantities must reconcile to the full order-item quantity. Malformed or incomplete linkage also fails closed. The receipt movement ID is deliberately not compared to the order dispatch movement ID. It deliberately does not parse the free-text lot note. Runtime tests must still confirm that an already-returned affected lot is blocked read-only and that a return created after correction receives the corrected cost.


### Follow-up source audit — ORDER_RETURN correction guard (2026-11-30)

The correction preflight scans immutable `ORDER_RETURN` operation payloads and uses their structured `source_lot_id` to discover returns of affected receipt lots. It verifies the operation identity and payload hash, confirms the `order_item_id`/`order_id`/`product_id`/`dispatch_movement_id` relationship in `V3_OrderItems`, then cross-checks the corresponding `StockLedger` and `StockMovementDetails.reversal_of_movement_id` records. Receipt movement IDs and dispatch movement IDs are kept distinct. Affected returned lots block both preview and execution before operation registration or writes. Missing, duplicate, malformed, non-COMMITTED or mismatched linked records fail closed. The implementation never parses `StockLots.note` and does not attempt retroactive return-lot revaluation.

The guard is covered by eight regression cases in the existing supply-domain runner. Syntax parsing passed for the changed operation/test modules. The execution-core suite passed **26/26** in an isolated 10-module harness. Full CI on commit `6a440b9b5b7eee501869d0934ebaa59fa9389e21`: [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46345218980) PASS (all 14 steps, including complete supply-domain runner); [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46345218963) PASS; [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46345219017) PASS. Disposable-workbook acceptance is still required for both temporal orders: return-before-correction must block without side effects; correction-before-return must use corrected active dispatch allocations.


### Follow-up source audit — order cost snapshot propagation (2026-11-30)

Verified that the correction full replay already refreshes order-level cost projections through the shared FIFO engine; a separate correction-specific refresh call is not required. `di3RebuildFifoAllocations_` invokes `di3RefreshAllOrderFifoSnapshots_` after both full and incremental projection replacement. For full replay, its product scope includes effective ledger products plus correction relation source/replacement products, including REMOVE-only products. The order refresh finds orders touched by those products, loads every line of each impacted order, recalculates dispatch COGS from the new active `StockAllocations`, appends immutable `OrderCostSnapshots` before updating `V3_OrderItems` and `V3_Orders`, and recalculates completed-order profit from seller revenue. This closes the concern that order-level COGS/profit might remain stale after a correction replay. It is a source-level finding; the corresponding end-to-end financial reconciliation still belongs in disposable-workbook runtime acceptance.


### Follow-up source audit — pending ORDER_RETURN state guard (2026-11-30)

A second source review found that blocking only COMMITTED returns was insufficient: a PREPARED or RETRYABLE return can still complete later using the immutable payload's pre-correction unit cost. The guard now blocks affected source lots referenced by any nonterminal ORDER_RETURN operation, even before StockLedger/StockMovementDetails rows exist. A REJECTED return is ignored only if no stock movement rows exist; any persisted rows for a non-COMMITTED operation fail closed. Added regression cases for PREPARED, RETRYABLE, and REJECTED states. Execution-core suite: 26/26 PASS in the isolated 10-module harness.

Exact source/test commit 6a440b9b5b7eee501869d0934ebaa59fa9389e21 passed all three push workflows: [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46345218980), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46345218963), and [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46345219017). Full disposable-workbook runtime acceptance remains open. No production workbook, Apps Script runtime, Drive backup, schema, stock or FIFO data was changed.

### Follow-up source audit — correction-aware FULL FIFO recovery (2026-11-30)

SC-04 review found that F-06 FULL replay recovery did not reconstruct the same input as the original correction replay. The initial run fingerprints an effective snapshot (including operation-scoped PREPARED/RETRYABLE correction relations) together with the correction-map fingerprint; recovery instead fingerprinted raw ledger/detail/lot tables. A crash after the F-06 PREPARED event could therefore be misclassified as an integrity failure and quarantined even when the source data was unchanged.

Fixed `24_DI3_IncrementalFifo.gs`: FULL recovery now resolves the relation map for the replay event's exact operation ID, rebuilds the correction-aware effective snapshot, verifies the same composite input fingerprint, replays effective rows, archives all physical lot rows, zeroes superseded source-lot cache balances, and rebuilds product watermarks for effective plus REMOVE-only affected products. Operation-backed recovery fails closed if correction-aware helpers are unavailable. The raw-table fallback remains limited to the isolated legacy FIFO test harness when no operation ID exists; it cannot be used for a correction operation.

Added two FIFO integration regressions covering the operation-scoped PREPARED relation/fingerprint contract and the recovery path's effective-snapshot/cache-zeroing requirements. Full push workflows on exact source/test commit `ab298ea370fbf6e6c81dd3f7b0188b0bbfb18ed9`: [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46348381772) PASS; [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46348381765) PASS; [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46348381780) PASS. The first CI attempt exposed an isolated FIFO harness compatibility issue; the non-correction-only fallback was constrained to the no-operation-ID test path and all three workflows then passed.

This closes a source-level recovery defect, not SC-04 runtime acceptance. The F-06 PREPARED-to-projection interruption, partial batch writes, operation resume, financial reconciliation and all-sheet read-only preview still require the approved disposable-workbook procedure. No live workbook, Apps Script runtime, Drive backup, schema, stock or FIFO data was changed.

### Follow-up source audit — retry-safe supply register projection (2026-11-30)

A further SC-04 boundary review found that `di3RefreshSupplyRegister()` cleared the visible register rows before writing the rebuilt projection. Its M:N next-stage date/time values are user-entered inputs read from the register itself, not canonical columns in `V3_Supplies`; an interruption after `clearContent()` and before `setValues()` could therefore lose those inputs on retry. The refresh now writes the complete target rows first and clears only stale trailing rows afterward. While a partially completed refresh can temporarily leave duplicate supply IDs in the trailing area, the date/time reader prefers the first occurrence, which is the refreshed target row. This keeps the projection recoverable across interruptions without adding a new persistent store or touching supply business records.

Added a structural regression to the SC-04 execution-core suite. Exact source/test commit `5471c49fc580360c0bc5fb3fffb6f558b6cac02d` passed all three push workflows: [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46348604847) PASS (including full supply-domain runner), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46348604838) PASS, and [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46348604893) PASS. This remains a source-level acceptance; interruption during register rewrite must still be verified on a disposable workbook. No live workbook, Apps Script runtime, Drive backup, schema, stock or FIFO data was changed.

### Follow-up source audit — verified append boundaries (2026-11-30)

The next SC-04 pass tightened two append-only boundaries that previously trusted `setValues()` returning without a separate read-back:

- `di3EnsureSupplyCorrectionCostHistory_()` now rejects duplicate `source_key` values in the immutable replacement payload before reading/writing, verifies every appended or pre-existing ProductCostHistory row against the immutable expected tail, rejects duplicate keys after write, and fails if any requested key is missing. A partial multi-row append is therefore detected before relation events can advance; retry appends only missing keys.
- `di3AppendSupplyCorrectionRelationEvents_()` now re-reads all requested relation IDs after append, verifies exactly one event for each relation/operation/event-type with matching immutable metadata and details, and rechecks global event-sequence uniqueness. A partial PREPARED/COMMITTED append cannot be treated as complete; retry skips verified events and appends only missing events.

Added deterministic partial-write/retry tests for both boundaries. On exact source/test commit `5cadfcdeb5c56d1e3db01452eec74e036e62813d`, full Apps Script quality gates passed (including the complete supply-domain runner: 186 passed, 0 failed across 11 suites; execution-core 29/29, relation journal 16/16, FIFO integration 20/20), Release Pipeline passed, and package build passed: [quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46349940837), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46349940803), [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46349940811).

The first CI run exposed a duplicate-key guard defect in the new test path; it was fixed before the green commit above. These are source-level deterministic tests, not Google Sheets runtime fault injection. Actual partial range writes, relation/cost-history persistence and operation resume remain to be exercised only on an approved disposable restored workbook. No live workbook, Apps Script runtime, Drive backup, schema, stock or FIFO data was changed.

### Follow-up source audit — F-06 replay commit verification (2026-11-30)

A further recovery-boundary audit found that `di3CommitFifoReplayEventsForRun_()` appended a FIFO `COMMITTED` event using the target fingerprints recorded by PREPARED, but did not independently verify that the active `StockAllocations` and `StockLots.remaining_quantity` projections still matched those target fingerprints. It now re-reads the active projection for the replay scope (FULL or the exact PRODUCT/PRODUCT_SET IDs), recomputes allocation and lot-cache fingerprints, and refuses to append COMMITTED if either differs. `di3AppendFifoReplayEvent_()` also re-reads the just-appended event and confirms its event sequence, type and full-row fingerprint before returning.

Added regressions for a missing persisted replay event and for refusing COMMITTED when the active target allocation fingerprint is wrong; updated the existing end-to-end replay fixture to provide the active target snapshot. The exact source/test commit `53423656d8dc9ce8462296d9f98772ceafd66058` passed all three workflows: [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46350250453) PASS (FIFO replay suite 48/48; supply-domain runner 186/186 across 11 suites), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46350250447) PASS, and [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46350250463) PASS. An earlier test attempt correctly failed because an existing replay fixture did not expose its active target rows; the fixture was updated, then the full suite passed.

This closes another source-level gap but does not prove Google Sheets multi-range write atomicity or real interruption recovery. Disposable-workbook tests must still interrupt between allocation replacement, lot-cache updates, product-state writes, replay COMMITTED, FIFO run status, and operation COMMITTED. No live workbook, Apps Script runtime, Drive backup, schema, stock or FIFO data was changed.

### Follow-up source audit — FIFO run record persistence (2026-11-30)

`di3CreateFifoRun_()` previously trusted the append helper's return and proceeded to create replay archives/events without confirming that the `FifoAllocationRuns` row could be read back. For an operation-backed correction, a missing run row combined with later replay events could leave an orphaned replay identity that cannot be resumed against the expected run. The function now reads back the newly created `run_id`, requires exactly one match, and verifies the complete row fingerprint before returning control to the replay pipeline.

Added a deterministic regression where the append call returns without persisting the run row: the first attempt fails closed before replay staging; a subsequent attempt succeeds after persistence is available. Exact source/test commit `045aeb3697855ac493eb4c6f0d45daa355989cce` passed all three workflows: [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46350388555) PASS (FIFO replay 49/49; supply-domain 186/186), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46350388582) PASS, [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46350388628) PASS.

This is source-level verification only. Runtime interruption after FifoAllocationRuns append and before the replay archive must still be covered on a disposable restored workbook. No live workbook or stock/FIFO data was changed.


## Merge-readiness audit — modular architecture feature → dev (2026-12-04)

Recorded an exact-head integration audit for feature/apps-script-modular-architecture → dev so a later session can continue from evidence rather than repeat the comparison from zero. Snapshot refs: feature 9dd2b2d76345d57fdf378cea9208d55544165811, dev 12016de2f07441b12ce06df4fc88e1512602e92e, main 5db36940454b7eb33e120c7d55b3d5c2ee266f2e, merge base 695bd1536adacdeac5aef46a4a447aea8cc4481e. Feature was 422 commits ahead / 9 behind; the comparison contained 157 changed files. The nine dev-only commits touched six paths, including three independently added add/add files and overlapping workflow/history docs.

The audit recorded source/CI evidence, exact workflow run IDs, the Supply Correction module split and outstanding runtime gates. It also confirmed a P0 release-manifest defect: the builder does not apply the configured testFilePattern, while the actual source tree contains 18 matching test modules and the manifest declares 51 production modules. The current small fixture omits test-pattern files. Fix and real-tree regression coverage are the first source task before integration.

The dated report is [MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md](../audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md). This entry is an audit snapshot, not merge approval. No merge, release, deployment, workbook mutation, runtime acceptance, migration, FIFO rebuild or fault injection was performed.


## Release manifest test-file exclusion fix — 2026-12-04

Fixed the P0 source-inventory defect recorded in the modular feature → dev merge-readiness audit. The release-manifest builder now applies the manifest's testFilePattern to source basenames while preserving explicit runtimeProbeFiles exclusions. Invalid regex configuration fails closed; a declared production module matching the exclusion pattern remains an error rather than being silently hidden.

Added release-manifest regression coverage for matching test files, non-matching source names, explicit runtime-probe exclusions, declared production modules matching the test pattern, malformed regex configuration, and the actual checked-in repository source tree. The real-tree test confirms exactly 51 production paths against source-manifest.json; 18 test modules are excluded, and the separately excluded updater lifecycle probe remains out of the bundle. Updated tools/build/README.md from the stale 40/12 inventory to 51 production modules and 18 test modules.

Source commits: 32caaecc42730ee4e52f164d80430aa28db3a7fb (builder); 6918afb130673f5097b3e0653f3f8737f64f1550 (tests). Docs follow-up commits: 221cd9de4e2d1aa6238b3cd513fc127b281b5d6f and b128892c6c2871ba0e181a8a64ddd02f8177cdae.

Exact code/test HEAD 6918afb130673f5097b3e0653f3f8737f64f1550: Release Pipeline run 47234194706 PASS (23 release-manifest tests, including checked-in source-tree validation); Apps Script Quality Gates run 47234194767 PASS; installation bundle run 47234194833 PASS. This closes the identified source-level release-manifest inventory blocker only. Branch reconciliation, dev-side workflow/template/history conflicts and runtime acceptance gates remain open. No merge, deployment, workbook mutation, runtime probe, migration, FIFO rebuild or fault injection was performed.

Detailed evidence: [MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md](../audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md).


### Release manifest real-tree build verification follow-up — 2026-12-04

Strengthened the checked-in source-tree test so it invokes buildManifest() against the actual src/apps_script directory, verifies all 51 output paths in manifest order and validates every SHA-256. Source/test commit: 7b7257251f4bf08f182e0c93da4e98b4dd91fc07. Exact-commit CI: Release Pipeline 47234583061 PASS (23 release-manifest tests); Apps Script Quality Gates 47234583165 PASS; installation bundle 47234583066 PASS. An intermediate attempt had a syntax error caught by CI before tests ran; the corrected commit above is the accepted evidence. The P0 manifest defect is source/CI-fixed; branch merge and runtime acceptance remain open.


### A1.8 disposable candidate runbook refresh — 2026-12-04

Refreshed the runtime acceptance runbook to the accepted 51-module candidate from quality-gates run 47234583165 / source-test HEAD 7b7257251f4bf08f182e0c93da4e98b4dd91fc07. Candidate: DI3_Bundle.gs, 1,407,506 UTF-8 bytes, SHA-256 48a1735e9b18e9822f1b2148ac7b05ce12bd4a3d99d2286175122b100bc06752. This is below the internal 1,500,000-byte candidate budget. The runbook remains RUNTIME ACCEPTANCE NOT PERFORMED; no Apps Script project was updated and no workbook was touched.


## A1.9 — Apps Script QA test source separation — 2026-12-04

Moved 18 Apps Script test modules unchanged from src/apps_script/ to tests/apps_script/. Production source now contains 52 .gs files (51 manifest modules plus the explicitly excluded D-09 installer lifecycle probe); the test tree contains 18 QA modules. The production manifest remains at 51 modules.

Updated three full-tree runners (Core Domain, Historical Supply, Supply Correction), seven explicit suite runners, tools/check_syntax.sh, all three CI workflow path filters, installation ZIP assembly, source/build READMEs and SOURCE_MODULE_INDEX. Added tests/apps_script/README.md. Full-tree runners preserve deterministic basename ordering across the separate application and QA directories.

Exact source/test commit 1bf25e8eee853124a8a1b0b44cf9caa31d79a680 passed all workflows: Release Pipeline 47235455206 (23 release-manifest tests); Apps Script Quality Gates 47235455219 (syntax check 84 .gs files and all source suites); installation bundle 47235455235 (one production bundle and 18 separate QA test files). This is source/CI evidence only.

D-09 installer lifecycle probe remains in src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs under explicit manifest exclusion; relocation to runtime/probes/ is still open. Disposable Apps Script runtime acceptance remains NOT PERFORMED. No workbook, Apps Script project, schema, inventory, backup, deployment or production runtime was changed.

Detailed architecture record: [A1_BUILDER_IMPLEMENTATION.md](../../research/apps-script/a1-builder/A1_BUILDER_IMPLEMENTATION.md). Branch merge audit: [MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md](../audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md).


## A1.10 — D-09 installer lifecycle probe relocation — 2026-12-04

Moved src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs to runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs. The production source tree now has exactly 51 .gs files, all in source-manifest.json; 18 QA tests are in tests/apps_script/ and 13 runtime probes are in runtime/probes/. Set exclusions.runtimeProbeFiles to an empty array. Updated package assembly to copy D-09 once into Runtime_Probes/Installer_Fixtures/ and copy all other top-level probe files/directories without duplicating installer-fixtures.

Relocation commit e4d17eab8f2021d5c661438cb701d43349c30a44: Release Pipeline 47235797042 PASS, Apps Script Quality Gates 47235796959 PASS, Branch Selector 47235796995 PASS. Initial package attempt failed due to an incorrectly escaped find -exec terminator; corrected in 5e36dc7ef04ddaea41b6fe1bfc14d4dd047b3ed2 using cp -t ... {} +. On the correction commit, Apps Script Quality Gates 47235860326 PASS and Installation Bundle 47235860404 PASS; D-09 fixture copy and ZIP finalization confirmed in logs.

No runtime acceptance or Apps Script project update was performed. D-09 live installer lifecycle acceptance and A1.8 disposable Apps Script runtime acceptance remain open. Detailed records: [A1_BUILDER_IMPLEMENTATION.md](../../research/apps-script/a1-builder/A1_BUILDER_IMPLEMENTATION.md) and [merge-readiness audit](../audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md).


## A1.11 — GitHub Updater shared API client extraction — 2026-12-04

Added src/apps_script/github_updater/43_DI3_GitHubApiClient.gs and moved shared GitHub API/configuration, transport, release-manifest validation, version/hash, Apps Script filename normalization and safe branch/source-path helpers from Branch Selector and Deployment Manager. Added the module to source-manifest.json and bootstrapModules; production module count is now 52 and bootstrapModules count is 13. Updated the updater README, source module index, build/bootstrap documentation, and the GitHub deployment-manager runner. Added an assertion for the shared public API facade.

Static cross-reference check after public-facade follow-up commit 88cabd12d37882d0a6c9c3d02db030425b91b232: Branch Selector → API Client only; Deployment Manager → API Client + Branch Selector; API Client → neither. No cross-module private helper calls or duplicate declarations remain among the three modules. This breaks the two-file updater SCC found in the earlier AST artifact. The separate 21-file business-domain SCC remains.

CI has not yet returned a new AST/quality-gates run for this extraction; the current 52-module candidate is not CI-accepted and A1.8's previous 51-module artifact identity is stale for this HEAD. No runtime acceptance, bootstrap, Apps Script project update, workbook mutation, release, merge or deployment was performed.

Detailed evidence: [A1_BUILDER_IMPLEMENTATION.md](../../research/apps-script/a1-builder/A1_BUILDER_IMPLEMENTATION.md), [merge-readiness audit](../audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md).


## Latest modular feature checkpoint — 2026-12-04

Recorded current continuation refs after A1.9–A1.11 source-boundary work. Feature HEAD at checkpoint: 1597d1a58faf3f28147975a6c5074f90b8f4017f; dev: 12016de2f07441b12ce06df4fc88e1512602e92e; merge base 695bd1536adacdeac5aef46a4a447aea8cc4481e; feature ahead 461 / behind 9; 169 changed paths. Source/test checkpoint for A1.11: 88cabd12d37882d0a6c9c3d02db030425b91b232. Current source boundary: 52 production modules, 18 QA test modules, 13 runtime probes, 13 bootstrap modules.

A1.11 extracted shared GitHub API client, statically breaking the updater Branch Selector / Deployment Manager cycle; the 21-file domain SCC remains. No new CI/AST result was obtained for A1.11, and the previous 51-module A1.8 candidate is superseded. Next step: get fresh CI/AST evidence on the current 52-module source, refresh the candidate identity, then continue with domain cycle work or approved disposable-project runtime acceptance. Feature-to-dev conflicts and the nine dev-only commits remain unreconciled. No merge, release, deployment or runtime mutation.

Detailed continuation snapshot: [MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md](../audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md).


### Final ref refresh — 2026-12-04

Refreshed after the documentation corrections: feature HEAD bf1bff30190212db694e09c35b77e42633d713db; dev 12016de2f07441b12ce06df4fc88e1512602e92e; merge base 695bd1536adacdeac5aef46a4a447aea8cc4481e; feature ahead 465 / behind 9; 169 changed paths. Tree check confirms 52 production modules, 18 QA test modules, 13 runtime probes and 13 bootstrap files. A1.11 source/test HEAD remains 88cabd12d37882d0a6c9c3d02db030425b91b232; no fresh CI/AST result is available for it. See section 14 of the modular feature merge-readiness audit for the exact evidence.
