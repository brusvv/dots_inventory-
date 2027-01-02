# M3 Slice 02 — Order Form State Presentation Module

**Date:** 2027-01-02  
**Repository:** `brusvv/dots_inventory-`  
**Branch:** `refactor/m3-next-bounded-slice-20270102`  
**Base:** `docs/rc9-requirements-reconciliation` at `97d889500c3e3fc19905adaa811044c7f242189b`

## Scope

Extract order-form editable-state fingerprinting, dirty-state detection, baseline persistence and discard confirmation from `17_DI3_OrderWorkspace.gs` into:

`src/apps_script/presentation/orders/DI3_OrderFormState.gs`

The module owns presentation-level form state only. It does not own order creation, order persistence, transaction boundaries, ScriptLock, stock or FIFO mutation.

## Functions and API boundary

Moved into the new module:
- `di3BuildOrderFormStatePayload_`
- `di3GetOrderFormStateHash_`
- `di3HasOrderFormUserData`
- `di3SetOrderFormStateBaseline`

The four functions called by OrderWorkspace are exposed as narrow public facades to avoid new cross-module private calls:
- `di3HasOrderFormUserData`
- `di3HasUnsavedOrderFormChanges`
- `di3SetOrderFormStateBaseline`
- `di3ConfirmOrderFormDiscard`

Their decision logic and confirmation copy are preserved; the call sites in `17_DI3_OrderWorkspace.gs` now use the public names. This is a deliberate boundary improvement over a literal private-function move.

## Integration updates

- Source manifest expected production module count: 79 → 80.
- New module is registered before `17_DI3_OrderWorkspace.gs`.
- Updated `tools/run_catalog_order_ux_tests.js` and `tools/run_system_safety_ux_tests.js` to load the new module.
- Added six behavior tests covering:
  1. fingerprint reads only B3:B8 and editable line rows;
  2. user-data detection from settings and item rows;
  3. dirty-state comparison against baseline and no-baseline fallback;
  4. baseline persistence and returned fingerprint;
  5. YES/NO discard confirmation behavior;
  6. declining a new order leaves the form untouched.
- Updated module ownership map, branch provenance and the existing RC9 checklist.

## Private-call boundary

All four cross-module calls from OrderWorkspace use public facade names (no trailing underscore). The two remaining private helpers are internal to the new module. No proposed private-call exception was added.

## Acceptance boundary

- No order domain/business rules changed.
- No FIFO, stock, supply, commission, finance or schema logic changed.
- No lock or transaction ownership changed.
- No live Google Sheets, Drive or Apps Script runtime used.
- No deployment, migration, restore or production mutation performed.

## Validation

Final reviewed PR HEAD `6cb432f033cfc8d53e1d9be55b53ef3ff5a9286c`: Apps Script Quality Gates run `53297801730` PASS; Branch Provenance run `53297805077` PASS. Catalog/Order UX: 30 passed, 0 failed; System Safety UX: 57 passed, 0 failed. AST artifact: 80 production modules, 0 parse errors, 0 duplicate globals, 0 unresolved direct calls, 0 production SCCs. Cross-module private-call edges remain 12, unchanged from the PR #67 baseline (79 modules). Package workflow was not triggered because its pull_request base-branch filter excludes `docs/**`; installation-package validation remains pending.

**M3 status:** PARTIAL. Slice 02 source and Quality Gates/Provenance are PASS; Package workflow and independent review remain pending. PR #68 is open and not merged.
