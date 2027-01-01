# M1 — Supply SCC function-level dependency map

**Audit date:** 2027-01-01  
**Repository:** `brusvv/dots_inventory-`  
**Source ref:** `docs/rc9-requirements-reconciliation`  
**Exact source HEAD:** `5c470ecca4600e32d05c792066c03ff92a794286`  
**Scope:** Four production files in the static Supply strongly connected component  
**Method:** Read-only source inspection; function declarations and direct cross-file function-call references extracted from the four files.

## 1. Executive finding

The four files do not form a simple two-way dependency. The source shows six directed file-level edges and multiple distinct responsibility clusters:

- `11_DI3_SupplyDomain.gs` → `36_DI3_SupplyFullEdit.gs`: one call, from draft-save projection verification to a full-edit-owned assertion helper.
- `12_DI3_SupplyReceiving.gs` → `11_DI3_SupplyDomain.gs`: broad dependency on status/domain helpers, draft save, form state and register refresh.
- `14_DI3_SupplyFormLifecycle.gs` → `11_DI3_SupplyDomain.gs`: form lifecycle delegates selector, draft loading and date-panel work to SupplyDomain.
- `36_DI3_SupplyFullEdit.gs` → `11_DI3_SupplyDomain.gs`: broad dependency on supply repositories, financial planning, status/date rules and form-line helpers.
- `36_DI3_SupplyFullEdit.gs` → `12_DI3_SupplyReceiving.gs`: receipt-operation lookup, effective-date parsing, status-history persistence and register refresh.
- `36_DI3_SupplyFullEdit.gs` → `14_DI3_SupplyFormLifecycle.gs`: exits full-edit mode after successful commit/resume.

The most actionable cycle-breaking candidate is the one-edge back-reference from SupplyDomain to SupplyFullEdit. However, the helper is currently part of the save-draft correctness boundary, so it must not simply be removed or bypassed.

## 2. File-level dependency matrix

| Caller | Target | Direct references | Caller functions | Interpretation |
|---|---|---:|---|---|
| SupplyDomain (11) | SupplyFullEdit (36) | 1 | `di3SaveSupplyDraft` | Exact persisted-projection read-back assertion |
| SupplyReceiving (12) | SupplyDomain (11) | 40 | `di3ApplyNextSupplyStageFromForm`, `di3GetSupplyStatusDateField_`, `di3GetSupplyPreviousDate_`, `di3ValidateSupplyStatusTransition_`, `di3GetPreviousSupplyStatus_`, `di3AdvanceSupplyStatus`, `di3CreateSupplyReceiptOperation_`, `di3CompleteSupplyReceipt_`, `di3ReceiveSupply_`, `di3ReceiveSupply`, `di3TransitionSelectedSupply_`, `di3ValidateSupplyCancellation_`, `di3CancelSupplyByNumber_`, `di3RefreshSupplyRegister` | Receiving/status workflow consumes domain rules and supply repository/form services |
| SupplyFormLifecycle (14) | SupplyDomain (11) | 4 | `di3EndFullSupplyEditMode` | Lifecycle cleanup/reload delegates to domain form operations |
| SupplyFullEdit (36) | SupplyDomain (11) | 51 | `di3BuildSupplyFullEditSnapshot_`, `di3EnableFullSupplyEditMode`, `di3ParseSupplyFullEditInput_`, `di3ValidateSupplyFullEditDates_`, `di3BuildSupplyFullEditPlan_`, `di3RefreshSupplyFullEditFinancialPreview_`, `di3PreviewFullSupplyEdit`, `di3RecalculateSupplyNumberInFullEdit`, `di3BuildSupplyFullEditRequestFingerprint_`, `di3SaveFullSupplyEdit`, `di3BuildSupplyFullEditStatusHistoryTransitions_`, `di3ApplySupplyDocumentEditOperation_`, `di3DiagnoseFullSupplyEditMode` | Full edit is an application workflow built on the domain/form facade |
| SupplyFullEdit (36) | SupplyReceiving (12) | 8 | `di3BuildSupplyFullEditSnapshot_`, `di3EnableFullSupplyEditMode`, `di3ValidateSupplyFullEditDates_`, `di3ApplySupplyDocumentEditOperation_` | Full edit checks receipt state and reuses receipt date/history/register contracts |
| SupplyFullEdit (36) | SupplyFormLifecycle (14) | 2 | `di3SaveFullSupplyEdit` | Full-edit orchestration requests lifecycle teardown/reload after commit |

Counts are direct source call references in this four-file scan, not runtime frequencies. The SupplyReceiving → SupplyDomain count is 40, not the earlier coarse AST call-site estimate of 38; this source scan is the more recent direct-reference count at the stated source HEAD. Any mismatch with generated artifact aggregation should be reconciled before using counts as a release metric.

## 3. Function-level clusters and contracts

### 3.1 SupplyDomain → SupplyFullEdit: one reverse edge

At `11_DI3_SupplyDomain.gs:1188-1190`, `di3SaveSupplyDraft` reads persisted parent and item rows and calls `di3AssertSupplyFullEditProjection_` before it publishes a successful save or refreshes the form baseline.

The assertion checks:
- exactly one parent row and exact parent-row equality;
- item identity uniqueness and supply ownership;
- absence of extra, duplicate, foreign or missing item rows;
- exact row equality against the expected projection.

**Architectural issue:** a generic draft-save path depends on a helper owned by the full-edit implementation. This is the only direct Domain → FullEdit edge in this scan and therefore the narrowest candidate for cycle removal.

**Recommended design direction:** move the pure projection assertion and its normalization dependency into a neutral Supply document-projection contract module (or a small shared domain invariant module) consumed by both Domain and FullEdit. Keep the write orchestration and storage adapter in their existing owners. Do not move the full-edit executor into Domain. Before extraction, verify all dependencies of `di3SupplyFullEditNormalizeValue_` and tests that call the assertion directly.

### 3.2 SupplyReceiving → SupplyDomain: domain and form-service consumption

The receiving file calls public SupplyDomain facades for:
- status normalization and user-facing labels;
- next-stage configuration and stage date reading;
- supply lookup by number and supply-item retrieval;
- draft save when applying the first transition;
- date panel refresh and form baseline update;
- unsaved-form guard and new-form reset;
- supply chronology comparison for register ordering.

This direction is conceptually reasonable only if SupplyDomain is decomposed into explicit domain rules, repository access and form/application services. The current file name hides that it is not a pure domain module: it also owns UI/form operations and orchestration. Do not solve this by moving all of SupplyDomain into a shared “common” module.

### 3.3 SupplyFormLifecycle → SupplyDomain: teardown and reload

`di3EndFullSupplyEditMode` clears full-edit controls, restores the selector, conditionally updates selector validation, reloads the selected draft and refreshes the date panel. It currently calls:
- `di3SetSupplySelectorValidation`
- `di3LoadSelectedSupplyDraft`
- `di3FindSupplyByNumber`
- `di3RefreshSupplyDatePanel`

This function is a UI/application lifecycle coordinator, not a pure domain service. It should depend on narrower form/repository interfaces rather than the entire SupplyDomain source file. Do not move it into the domain layer.

### 3.4 SupplyFullEdit → SupplyDomain: planning and document services

The full-edit workflow consumes several coherent groups:
- status rules: `di3NormalizeSupplyStatus`, `di3GetSupplyStatusLabel`;
- date rules: `di3ParseSupplyCalendarDate`, `di3ValidateSupplyPlanningDates`, `di3ReadSupplyStageDateTime`;
- supply repository: `di3GetSupplyItems`, `di3FindSupplyByNumber`;
- form input/line resolution: `di3ResolveSupplyFormLines`, `di3LoadSupplyFormLineSnapshot`, `di3SetSupplySelectorValidation`;
- financial planning and money conversion: `di3BuildSupplyFinancialPlan`, `di3ToCents`;
- row projection: `di3SupplyItemToRow`;
- presentation: `di3RenderSupplyFinancialPreview`.

This is evidence that SupplyDomain currently mixes pure rules, repository access, form interaction and presentation. M2 should split by responsibility and contract, not by moving the entire file into a folder named Domain.

### 3.5 SupplyFullEdit → SupplyReceiving: receipt and lifecycle history

The full-edit code uses:
- `di3GetSupplyReceiptOperation` to validate receipt state and payload;
- `di3ParseSupplyEffectiveDate` for stage timestamps;
- `di3EnsureSupplyStatusHistory` for durable status-history reconciliation;
- `di3RefreshSupplyRegister` after commit.

These are not all the same responsibility. Receipt-operation lookup belongs behind a read repository/query contract; date parsing is a pure shared date policy candidate; status-history append/reconciliation is a durable lifecycle service; register refresh is a projection/application service. Do not extract them as one undifferentiated “Receiving API”.

### 3.6 SupplyFullEdit → SupplyFormLifecycle: post-commit UI lifecycle

`di3SaveFullSupplyEdit` calls `di3EndFullSupplyEditMode(true)` on both successful resume and fresh commit paths. This is a legitimate application-to-UI lifecycle interaction, but it couples a business workflow to direct UI teardown/reload. A future narrow `SupplyFormLifecycle.completeEdit` contract can preserve the behavior while keeping UI concerns outside domain and operation execution.

## 4. Responsibility map (current ownership, not target approval)

| Concern | Current primary owner | Candidate target responsibility |
|---|---|---|
| Status normalization/labels/transition config | SupplyDomain (11), with transition validation in Receiving (12) | SupplyDomain policy |
| Supply and item read/write helpers | SupplyDomain (11) | Supply repository |
| Draft save/update and projection verification | SupplyDomain (11) | Supply application service + projection contract |
| Receipt operation and stock/FIFO receipt flow | SupplyReceiving (12) | Supply receiving application service |
| Status history persistence/reconciliation | SupplyReceiving (12) | Supply lifecycle history service |
| Supply register refresh/sort | SupplyReceiving (12), domain chronology helper in (11) | Register query/projection service |
| Form teardown/reload | SupplyFormLifecycle (14) | Supply form lifecycle/presentation |
| Full-edit input, planning, operation payload and executor | SupplyFullEdit (36) | Supply document-edit application service |
| Pure row/projection assertion currently in FullEdit | SupplyFullEdit (36) | Shared Supply projection contract |

This is a current-ownership map and a proposed responsibility vocabulary, not a final M2 target tree.

## 5. Safe cycle-breaking sequence

1. Inspect `di3AssertSupplyFullEditProjection_` and its normalizer dependencies. Confirm purity and all callers/tests.
2. Extract only the pure assertion contract into a neutral module with no dependency on UI, Sheets, operation execution or FullEdit orchestration.
3. Update Domain and FullEdit imports/load lists (Apps Script concatenation order, manifest/package lists and every Node runner explicit source list).
4. Run all relevant Node regression runners and package/quality gates. Add focused tests for missing/duplicate/foreign/extra/mismatched parent and item rows.
5. Regenerate AST graph and prove the Domain → FullEdit edge is removed and the Supply SCC is actually split or reduced as expected.
6. Only then design further cuts for the remaining edges. Do not bundle receiving/history/FIFO behavior changes into the first extraction.

No source change is included in this report.

## 6. Open risks and unresolved evidence

- The source scan identifies direct cross-file references but does not establish runtime call order, Apps Script file concatenation guarantees or indirect dynamic dispatch.
- The four files contain many local and external calls not included in this cross-file matrix; complete ownership classification needs the repository-wide module inventory.
- The source-level call count differs from the earlier AST artifact's file-pair count for SupplyReceiving → SupplyDomain (40 here versus 38 in the artifact summary). Reconcile analyzer edge aggregation and/or artifact version before treating counts as authoritative.
- The pure assertion helper may have hidden dependencies through its normalizer. Inspect before extraction.
- Apps Script source file order is not a safe dependency-injection mechanism; preserve global symbol availability and all test runner load orders.

## 7. M1 status

- [x] Function declarations inventoried: 86 / 52 / 2 / 26 across the four files.
- [x] Six directed file-level edges mapped to caller functions and target functions.
- [x] The single Domain → FullEdit back-edge identified at function and line level.
- [x] Current responsibility clusters described.
- [ ] Verify helper purity and normalizer dependencies.
- [ ] Reconcile AST artifact and source-scan edge counts.
- [ ] Review all operation/lock/recovery call paths before proposing any receiving boundary.
- [ ] Approve the target M2 module contract and test/load-list impact.

**M1 remains PARTIAL.** No source files, Apps Script deployment or spreadsheet data were changed.
