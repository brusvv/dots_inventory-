# A0.4 — Sheet/range alias and operation trace

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected source baseline: `00ba43ff3cecb6715e4c495cf04aa513c457524c`  
Status: limited intra-function alias tracing is implemented and CI-verified; full control-flow/dataflow resolution remains open.

## 1. Purpose

A0.3 counted sheet lookups and `getRange` / read-write methods independently. This follow-up adds a conservative intra-function alias pass to connect common patterns such as:

- `var sheet = ss.getSheetByName("Products")`;
- `var sheet = di3GetSheetOrThrow_("StockLedger")`;
- `var range = sheet.getRange("A1:B2")`;
- `range.getValues()`;
- `sheet.getRange(2, 1, 1, 3).setValues(...)`.

The pass resolves direct local variables and simple aliases within a single function body. It does not execute the code or access a real spreadsheet.

## 2. Verified results

| Metric | Result |
|---|---:|
| Resolved sheet-to-range bindings | 459 |
| Resolved range read/write/format operations | 437 |
| Total `getRange` calls in the source snapshot | 1,005 |
| Schema tables | 27 |

The 437 range operations are classified syntactically as reads or writes/formats. They are not transaction counts or measures of how much data is changed.

## 3. Operations grouped by resolved sheet

| Sheet target | Resolved calls | Reads | Writes/formats |
|---|---:|---:|---:|
| `DI3_SUPPLY_FORM_SHEET` | 127 | 64 | 63 |
| `DI3_FINANCE_DASHBOARD_SHEET` | 46 | 4 | 42 |
| `Историческая продажа` | 34 | 12 | 22 |
| `DI3_STOCK_JOURNAL_SHEET` | 33 | 9 | 24 |
| `DI3_ORDER_FORM_SHEET` | 25 | 7 | 18 |
| `DI3_WAREHOUSE_DASHBOARD_SHEET` | 21 | 3 | 18 |
| `DI3_PRODUCT_FORM_SHEET` | 20 | 3 | 17 |
| `DI3_SUPPLY_REGISTER_SHEET` | 13 | 3 | 10 |
| `DI3_ORDER_REGISTER_SHEET` | 13 | 5 | 8 |
| `DI3_FIFO_HISTORY_SHEET` | 13 | 3 | 10 |
| `DI3_PRODUCTS_UI_SHEET` | 12 | 0 | 12 |
| `DI3_WAREHOUSE_MANAGER_SHEET` | 11 | 3 | 8 |
| `V3_Orders` | 10 | 5 | 5 |
| `V3_Supplies` | 9 | 5 | 4 |
| `StockLots` | 8 | 5 | 3 |
| `FifoAllocationRuns` | 7 | 6 | 1 |
| `DI3_SETTINGS_WORKSPACE_SHEET` | 7 | 1 | 6 |
| `sheetName` | 6 | 4 | 2 |
| `DI3_LEGACY_WAREHOUSE_MANAGER_SHEET` | 5 | 3 | 2 |
| `StockLedger` | 3 | 3 | 0 |
| `_AppMeta` | 2 | 0 | 2 |
| `Operations` | 2 | 1 | 1 |
| `StockMovementDetails` | 2 | 2 | 0 |
| `Settings` | 2 | 0 | 2 |
| `StockAllocations` | 2 | 1 | 1 |
| `SchemaMigrations` | 2 | 1 | 1 |
| `OperationAttempts` | 1 | 0 | 1 |
| `Склад` | 1 | 1 | 0 |

### Interpretation

- `DI3_SUPPLY_FORM_SHEET` has the largest resolved footprint: 127 range operations. It is a high-priority candidate for separating the supply form/presentation adapter from supply use cases.
- `DI3_FINANCE_DASHBOARD_SHEET` has 42 write/format operations out of 46. This is consistent with a rendering-heavy dashboard surface; it should not be mistaken for 42 financial ledger mutations.
- `DI3_PRODUCTS_UI_SHEET`, `DI3_WAREHOUSE_DASHBOARD_SHEET`, and the register/workspace sheets also have substantial write/format footprints. Much of this is likely presentation/layout work.
- The literal sheet target `Историческая продажа` is tracked separately from schema tables. Its presence does not make it a canonical domain table.
- `sheetName` remains a dynamic parameter and cannot yet be tied to a concrete sheet.

## 4. What the tracer resolves

Supported cases:
- local variable initialized by `getSheetByName(literalOrSymbol)`;
- local variable initialized by `di3GetSheetOrThrow_(literalOrSymbol)`;
- simple sheet alias assignment within the same function;
- local range variable initialized by `sheet.getRange(...)`;
- direct chained range calls such as `sheet.getRange("A1").getValues()`;
- range read/write/format methods invoked on a simple range alias.

The full call-level data is retained in the CI artifact, including source file, line, function owner, sheet target, and range arguments.

## 5. Remaining limitations

This is not a full JavaScript dataflow engine:
1. Branch-sensitive alias merging is not implemented. If a variable receives different sheets in different branches, the current result can be incomplete.
2. Aliases captured by nested closures are not propagated from the outer function.
3. Sheet/range objects passed as parameters or returned from helper functions are not resolved interprocedurally.
4. Object properties, arrays, maps, and dynamic property access are not tracked as aliases.
5. The tracer does not infer a table name from arbitrary row data or business identifiers.
6. Range operations that cannot be linked to a local sheet/range alias remain in the full `getRange` inventory but are not assigned to a sheet in this report.

Therefore, the 437 resolved operations are a verified subset, not the complete set of storage operations.

## 6. Refactor implications

- Keep UI workspace sheets and domain tables as separate repository/presentation concerns.
- Start the supply UI extraction with `DI3_SUPPLY_FORM_SHEET`, but preserve its current cell contracts, validation rules, and status/edit modes.
- Treat finance/dashboard write calls as presentation until their exact method and range semantics show otherwise.
- Preserve the direct table access and locking semantics around `StockLedger`, `StockLots`, `StockAllocations`, `Operations`, and `OperationAttempts`.
- Do not bulk-replace `getRange` calls with a generic repository without preserving formatting, validation, notes, frozen panes, and merge behavior.

## 7. A0.5 follow-up checklist

- [x] Add intra-function sheet and range alias tracing.
- [x] Resolve direct `getSheetByName` and `di3GetSheetOrThrow_` aliases.
- [x] Link direct and aliased range read/write/format calls to resolved sheet targets.
- [ ] Add branch-sensitive alias merging and nested-closure capture.
- [ ] Trace sheet/range objects passed through helper parameters and return values.
- [ ] Classify the 437 resolved operations by owning use case, not only function/file.
- [ ] Trace unresolved `sheetName` and other dynamic sheet/table arguments.
- [ ] Validate high-risk read/write sequences and lock boundaries against the existing regression tests.
- [ ] Use the verified storage map to finalize repository ports and A1 module boundaries.

## 8. A0.5 continuation

The 30 dynamic-dispatch-shaped expressions were classified separately in [A0.5 — Dynamic invocation and dispatch classification](./A0_5_DYNAMIC_DISPATCH_CLASSIFICATION.md). No generic dynamic handler resolver is indicated by the current evidence.

## 9. CI and safety

The analyzer tests and complete Apps Script quality gates passed on [GitHub Actions run 46514128929](https://github.com/brusvv/dots_inventory-/actions/runs/46514128929). The `apps-script-ast-audit` artifact contains the complete alias/range trace.

This was a static repository analysis. It did not:
- read or write a Google Sheet;
- run setup or schema migrations;
- rebuild FIFO or mutate StockLedger;
- execute runtime probes;
- change the deployed Apps Script project.
