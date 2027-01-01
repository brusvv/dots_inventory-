# Supply projection contract — extraction design and test matrix

**Date:** 2027-01-01  
**Source base:** `5c470ecca4600e32d05c792066c03ff92a794286`  
**Status:** Design only; no source changes authorized or included.

## 1. Decision

The assertion used by both ordinary draft save and full document edit is a shared persisted-document integrity invariant. It should not be owned by the full-edit workflow.

Extract a narrow, side-effect-free contract into a neutral module, tentatively:

`src/apps_script/domain/supplies/DI3_SupplyDocumentProjectionContract.gs`

The module should own only:
1. normalization of values used for persisted-row equality;
2. exact parent-row verification;
3. exact item-row set verification.

It must not own Sheet reads/writes, lock acquisition, operation registration/execution, status-history writes, UI refresh or retry policy.

Do not move `di3PersistAndVerifySupplyFullEditProjection_` into this module. It is an orchestration helper that sequences injected writes and read-back and currently belongs with the full-edit operation executor (or later an application service).

## 2. Normalizer dependency

Current `di3SupplyFullEditNormalizeValue_` is not used only by the assertion:
- full-edit snapshot serialization (supply and item fields);
- audit-after payload serialization;
- assertion row comparison.

Therefore, do not move the function unchanged under a narrowly named assertion-only API, and do not duplicate its behavior.

Recommended replacement: `di3NormalizeSupplyProjectionValue(value)` in the neutral contract module. Update all current call sites in `36_DI3_SupplyFullEdit.gs` to use the shared function, including snapshot and audit serialization. This preserves one canonical normalization rule.

Current semantics to preserve exactly:
- valid Date → ISO string;
- invalid Date → empty string;
- null/undefined → empty string;
- finite number → same number;
- non-finite number → string representation;
- boolean → same boolean;
- all other values → String(value).

Potential semantic question: `Date.toISOString()` throws only for invalid dates, but invalid dates are already explicitly handled. Tests should pin UTC ISO serialization, empty/null equivalence, booleans, finite and non-finite numbers, and string coercion. Do not silently change locale or timezone behavior.

## 3. Proposed API

```javascript
function di3NormalizeSupplyProjectionValue(value) { ... }

function di3AssertSupplyDocumentProjection(
  supplyId,
  expectedParentRow,
  actualParentMatches,
  expectedItemRows,
  actualItemMatches
) { ... }
```

Return contract remains:
`{ status: "VERIFIED", supply_id: id, item_rows: expectedCount }`

Preserve current error/fail-closed behavior and diagnostic distinctions unless a test demonstrates an actual defect and an explicit behavior change is approved.

## 4. Caller migration

### SupplyDomain / ordinary draft save
Replace the call at `11_DI3_SupplyDomain.gs:1189` with the shared assertion. Keep the assertion exactly before initial status-history persistence and before form baseline/UI success publication.

### SupplyFullEdit
Replace:
- the assertion definition;
- the normalizer definition and all its call sites;
- the call inside `di3PersistAndVerifySupplyFullEditProjection_`.

Keep `di3PersistAndVerifySupplyFullEditProjection_` and the ordered write sequence in the full-edit application/operation layer.

## 5. Required regression tests

### Pure normalizer tests
- Date UTC ISO output;
- invalid Date becomes empty string;
- null and undefined become empty string;
- finite number unchanged;
- NaN, +Infinity and -Infinity converted to strings;
- boolean unchanged;
- string and non-string coercion preserved.

### Parent projection tests
- exactly one matching parent succeeds;
- no parent fails;
- duplicate parent matches fail;
- foreign parent identity fails;
- content mismatch fails;
- malformed expected input fails closed.

### Item projection tests
- exact item set succeeds;
- missing item fails;
- duplicate expected identity fails;
- empty expected identity fails;
- foreign supply ID fails;
- duplicate actual identity fails;
- extra actual item fails;
- missing actual item fails;
- row content mismatch fails;
- empty expected and actual item arrays succeed when parent is exact.

### Integration ordering tests
- ordinary draft save verifies parent and items before status history and UI baseline;
- full-edit persistence verifies after ordered writes;
- operation handler writes status history and returns COMMITTED only after exact read-back;
- fault-injection retry cases remain unchanged.

Existing coverage in `13_DI3_CatalogAndSupplyTests.gs` and `37_DI3_SupplyFullEditTests.gs` already exercises much of this matrix. Extend rather than duplicate tests. Add focused tests for normalizer edge values and foreign/malformed identity cases if absent.

## 6. Apps Script and runner/load-list impact

Before implementation, inventory every explicit source-file list that loads either `11_DI3_SupplyDomain.gs` or `36_DI3_SupplyFullEdit.gs`, including:
- all `tools/run_*.js` scripts;
- test runner scripts and Apps Script test suites;
- package assembly/manifest source lists;
- build, validation and CI workflows;
- any staging or fixture-specific load lists.

Add the new shared module before its consumers in every ordered Node VM runner. Do not assume filesystem order or Apps Script editor display order provides a guaranteed module initialization contract. Re-run the AST audit and verify that no duplicate global function names are introduced.

## 7. Acceptance criteria for the future source slice

1. New shared module contains only pure normalization and projection assertion functions.
2. No dependency from the shared module to SupplyDomain, SupplyReceiving, SupplyFullEdit, Sheets, UI or operation services.
3. All old call sites resolve to the shared contract; old private helper definitions are removed only after reference scan.
4. Existing test behavior and error semantics are preserved.
5. Every runner/package load list includes the new module in a valid order.
6. All relevant runners and full CI pass on exact commit.
7. AST confirms the direct `SupplyDomain → SupplyFullEdit` edge is removed.
8. No claim that the whole four-file SCC is resolved until the regenerated graph proves it.
9. No GAS Runtime Acceptance or disposable-sheet User Acceptance is implied by Node/CI success.

## 8. Scope guard

This design does not authorize module movement, deployment, production spreadsheet access, migration, FIFO rebuild, restore, or other data mutation. The first source slice should be limited to this pure shared contract and its callers/tests/load lists.
