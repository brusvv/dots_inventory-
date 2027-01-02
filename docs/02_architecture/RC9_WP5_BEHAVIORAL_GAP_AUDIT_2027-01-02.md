# RC9 WP-5 — Behavioral Test Gap Audit (first slice)

**Date:** 2027-01-02  
**Repository:** `brusvv/dots_inventory-`  
**Base:** `docs/rc9-requirements-reconciliation` at `4f9c6613a06a032df41452d8fbe6290489474457`  
**Scope:** source/Node VM regression coverage only; no GAS Runtime Acceptance.

## 1. Finding

The existing test suite contains a mixture of:
- true behavioral tests that invoke production functions with deterministic in-memory service doubles;
- pure-domain tests for money, FIFO ordering, dates and request fingerprints;
- structural/source-text assertions that inspect `Function.toString()`, looking for required fragments and relative ordering.

The structural checks remain useful as contract guards, but they do not prove that the branch executes correctly with a given user response or that a mutation is actually suppressed. This is most visible in consequential confirmation UX paths in `41_DI3_SystemSafetyUxTests.gs`, `39_DI3_SupplyWorkspaceUxTests.gs` and `40_DI3_CatalogOrderUxTests.gs`.

Existing behavioral coverage already includes:
- PeriodGuard append/retry recovery: persisted append with lost acknowledgement, different-reason refusal, failure before persistence, malformed REOPENED event;
- PackVariants single/batch behavior with stubbed append calls;
- FIFO event validation, ordering, replay identity and recovery contracts;
- commission and minor-unit rounding calculations including 10.075;
- historical supply date-chain validation;
- clean-baseline preflight/adoption simulations;
- backup retention candidates and integrity gates.

## 2. Implemented behavioral slice

Nine new behavioral tests were added to `di3RunSystemSafetyUxUnitTests`; four existing source-text guards were converted to behavioral tests (money-migration cancellation, inbound/outbound warehouse confirmation output, and invalid order-transition rejection):

| Test | Behavior executed | Invariant asserted |
|---|---|---|
| Recovery NO | Calls `di3RecoverAllPendingOperations` with a stub UI returning NO | Returns `CANCELLED_BY_USER`; no ScriptLock, schema ensure, handler recovery or post-recovery spreadsheet access occurs. |
| Recovery YES | Calls the coordinator with a YES response and deterministic handler doubles | Preview and confirmation precede one lock; schema ensure occurs inside the lock; all registered recovery families are dispatched; order register refresh and final report occur after the handler pass. |
| Period reopen NO | Calls `di3PromptReopenAccountingPeriod` with reason prompt accepted and second confirmation declined | Returns `CANCELLED_BY_USER`; the domain mutation function is never called. |
| Order form NO | Calls `di3NewOrderForm` with dirty state and confirmation declined | Returns `CANCELLED_BY_USER`; no form range is accessed or cleared. |
| Supply form NO | Calls `di3NewSupplyForm` with dirty state and confirmation declined | Returns `CANCELLED_BY_USER`; no clear/set, baseline refresh or date-panel refresh occurs. |
| Order transition NO | Calls `di3TransitionSelectedOrder_` with a selected order and NO response | Returns `CANCELLED_BY_USER`; the domain transition is not invoked, so stock dispatch/return cannot start. |
| Manual warehouse movement NO | Calls `di3SubmitWarehouseManagerForm` with a valid in-memory form and NO response | Returns `CANCELLED_BY_USER`; no stock posting, form clearing, date reset, token rotation, refresh or toast occurs. |
| Supply draft replacement NO | Calls `di3LoadSelectedSupplyDraft` with a dirty form and a pending selector | Returns `CANCELLED_BY_USER`; restores the previous selector and clears pending selector metadata without resolving or loading the target document or replacing form data. |
| Setup preflight BLOCKED | Calls `setupDotsInventoryV3` with a deterministic BLOCKED dry-run result | Throws before timezone, migration, schema, version or settings setup functions are invoked; only lock wrapper and read-only preflight execute. |
| Money migration NO | Calls `di3RunMoneyMinorUnitsMigration` with a stub UI returning NO | Returns `CANCELLED_BY_USER`; no lock, preflight, backup, schema migration or FIFO rebuild is invoked. |

All doubles are restored in `finally` blocks so tests do not leak modified globals into subsequent cases.

The recovery YES test deliberately stubs the individual operation handlers. It verifies coordinator ordering and dispatch routing, not each handler's actual operation semantics. Handler-level retry/idempotency remains covered by their own suites and must not be conflated with this test.

## 3. Remaining structural-only areas

The first slice does not yet convert all of the following source-text assertions:
- money migration confirmation before backup/lock and migration sequence;
- warehouse movement confirmation before posting and form clearing;
- manual backup flush/snapshot/copy/read-back order;
- order transition confirmation before `di3AdvanceOrderStatus`;
- dirty-state replacement flows for explicit supply/order/product load and selector changes;
- historical supply preflight/commit ordering;
- exact menu labels and callback registration.

These should be converted individually, with deterministic UI/sheet/lock doubles. Do not create a large generic fake Apps Script runtime that could obscure service behavior.

## 4. Explicit non-goals / acceptance boundary

- No production Apps Script module or business logic changed.
- No Google Sheets, Drive or Apps Script service was accessed.
- No live ScriptLock contention, fault injection, migration, restore, FIFO rebuild, deployment or business mutation was performed.
- WP-3/C-06 and WP-4/C-04/C-05 remain NOT RUN and require separate authorization.
- This is a partial WP-5 source/Node test improvement, not completion of A-05, Runtime Acceptance or RC9 Release Acceptance.

## 5. Next WP-5 slices

1. Convert migration confirmation and backup/restore UX ordering into behavior-based tests where safe.
2. Convert remaining order/product replacement flows into behavior-based tests where they have distinct state-restoration semantics.
3. Keep true GAS-only lock contention, Drive operations and runtime workflows in their separately authorized acceptance packages.

**WP-5 status: PARTIAL.** The five added tests close one bounded confirmation/recovery gap; the remaining structural assertions are tracked above.
