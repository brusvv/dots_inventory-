# A0.3 — Spreadsheet access and storage-boundary audit

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected source baseline: `006eac08287a3ca7a69c24bf9400d57b10e518d2`  
Status: static storage-access inventory and limited intra-function alias tracing completed; full control-flow/dataflow mapping remains open.

## 1. Scope

**Source-role correction:** the A0.3 scan originally counted the D-09 probe among non-test source files. A0.9 reclassifies it separately. The total service-call count remains 211; one `ScriptApp` call is attributed to the probe rather than an application module. Sheet/range counts are unchanged because the probe contains no sheet/range access.

This pass extends the AST analyzer to identify:
- table names declared in `DI3_TABLE_SCHEMAS`;
- recognized sheet/table helper calls with literal or symbolic first arguments;
- `getSheetByName` calls and their literal/symbolic targets;
- `getRange` calls, including A1-string and numeric-coordinate forms;
- common sheet read, write, and formatting methods;
- direct calls through Apps Script service globals.

The scan covers all 48 `.gs` files in `src/apps_script`: 35 application candidates, 12 test modules, and one D-09 runtime probe. The report separates all three source roles; the probe has no sheet/range calls. No spreadsheet was opened or queried.

## 2. Verified inventory

### 2.1 Storage and range access

| Metric | Total | Application source | Test source | Runtime probe |
|---|---:|---:|---:|
| Recognized table-helper call sites | 365 | 359 | 6 | 0 |
| `getSheetByName` calls | 118 | 118 | 0 | 0 |
| `getRange` calls | 1,005 | 1,005 | 0 | 0 |
| Common sheet read/write/format method calls | 1,482 | 1,482 | 0 | 0 |
| Apps Script service calls | 211 | 210 | 0 | 1 |

Among the 1,005 `getRange` calls:
- 590 use a literal A1-style range string;
- 242 use numeric coordinates;
- the remaining 173 use another/dynamic argument form or do not fit those two simple categories.

Among the 1,482 recognized sheet methods:
- 508 are read methods;
- 974 are write-or-format methods.

The write-or-format category includes formatting/layout operations such as number formats, notes, validations, backgrounds, merged cells, and frozen rows/columns. It must not be interpreted as 974 business-data writes.

### 2.2 Schema table set

The schema registry declares 27 tables:

`Products`, `PackVariants`, `ProductCostHistory`, `StockLedger`, `Operations`, `OperationAttempts`, `DocumentStatusHistory`, `_AppMeta`, `SchemaMigrations`, `Settings`, `StockMovementDetails`, `StockLots`, `StockAllocations`, `FifoAllocationRuns`, `FifoAllocationArchive`, `FifoLotCacheArchive`, `FifoReplayEvents`, `FifoProductState`, `OperationPayloads`, `ProductPublicCodes`, `V3_Supplies`, `V3_SupplyItems`, `V3_Orders`, `V3_OrderItems`, `V3_DeliveryMethods`, `PeriodLocks`, `OrderCostSnapshots`.

### 2.3 Most frequently referenced schema tables

The following values are counts of recognized helper call sites with a literal schema-table name as the first argument. They are not row counts, data volumes, or a complete count of every direct Sheet API access.

| Table | Helper call sites | Read/lookup helpers | Write/update helpers |
|---|---:|---:|---:|
| `StockLots` | 28 | 24 | 4 |
| `StockLedger` | 28 | 24 | 4 |
| `StockMovementDetails` | 26 | 22 | 4 |
| `Operations` | 24 | 23 | 1 |
| `StockAllocations` | 21 | 17 | 4 |
| `V3_Supplies` | 14 | 11 | 3 |
| `V3_Orders` | 13 | 11 | 2 |
| `FifoAllocationRuns` | 12 | 11 | 1 |
| `V3_OrderItems` | 12 | 9 | 3 |
| `V3_SupplyItems` | 10 | 6 | 4 |
| `DocumentStatusHistory` | 10 | 5 | 5 |
| `_AppMeta` | 8 | 6 | 2 |
| `FifoProductState` | 8 | 7 | 1 |
| `Products` | 7 | 5 | 2 |
| `OperationAttempts` | 7 | 5 | 2 |
| `FifoReplayEvents` | 6 | 5 | 1 |

The remaining schema-table usage is available in the machine-readable CI artifact. Calls with a dynamic table-name variable are retained in the raw call inventory but cannot be assigned to a specific schema table by this pass.

### 2.4 Sheet lookup targets

The most frequent application-source `getSheetByName` arguments include:
- `DI3_PRODUCT_FORM_SHEET` — 10;
- `DI3_SUPPLY_FORM_SHEET` — 8;
- `DI3_WAREHOUSE_DASHBOARD_SHEET` — 6;
- `DI3_STOCK_JOURNAL_SHEET` — 6;
- `DI3_SETTINGS_WORKSPACE_SHEET` — 6;
- `DI3_WAREHOUSE_MANAGER_SHEET` — 5;
- `DI3_SUPPLY_REGISTER_SHEET` — 5;
- `DI3_ORDER_REGISTER_SHEET` — 5;
- `DI3_FIFO_HISTORY_SHEET` — 5;
- `V3_Orders` — 4;
- `DI3_PRODUCTS_UI_SHEET` — 4;
- `DI3_FINANCE_DASHBOARD_SHEET` — 4.

The scanner also sees dynamic arguments named `name` (13 calls) and `sheetName` (3 calls). Their runtime values must be traced at the call sites before assigning them to concrete sheets.

## 3. Apps Script service footprint

The 211 direct service-global calls are distributed as follows. The `ScriptApp` total includes 16 application calls and one call from the D-09 probe:

| Service global | Call sites |
|---|---:|
| `SpreadsheetApp` | 86 |
| `Utilities` | 64 |
| `PropertiesService` | 21 |
| `ScriptApp` | 17 |
| `DriveApp` | 11 |
| `UrlFetchApp` | 7 |
| `LockService` | 3 |
| `Session` | 1 |
| `HtmlService` | 1 |

No direct `Sheets` Advanced Service call was identified in this pass. This does not exclude indirect access through an injected object, wrapper, or dynamically resolved service reference.

**Architecture implication:** the platform adapter boundary is not only a SpreadsheetApp wrapper. Properties, triggers, Drive, HTTP, locking, timezone/session context, and HtmlService are also direct platform dependencies. These should be isolated behind infrastructure/platform adapters while preserving business use-case contracts.

## 4. Important limitations

1. **Alias analysis is limited.** A0.4 adds conservative intra-function tracing for simple `getSheetByName` / `di3GetSheetOrThrow_` aliases and direct/range-variable operations. It does not yet produce a complete `sheet -> range -> operation -> table` graph.
2. **Dynamic sheet/table names remain unresolved.** `name`, `sheetName`, constants, and variables passed through helper layers require simple dataflow or manual tracing.
3. **Helper counts are call-site counts.** A wrapper may call another wrapper, and one operation may invoke several helpers. Counts are not transaction counts and must not be summed as unique user operations.
4. **Read/write method classification is syntactic.** A method name such as `setValue` is categorized as write-or-format without evaluating its receiver or business effect. The method count includes presentation formatting.
5. **No runtime instrumentation was used.** The inventory does not say which branches or functions execute in a real Apps Script session, how many rows are read/written, or which ranges are hot.

## 5. Refactor implications

- Keep the 27-table schema contract separate from the spreadsheet repository implementation.
- Use the high-frequency stock/FIFO tables as the first repository-contract validation set: `StockLots`, `StockLedger`, `StockMovementDetails`, `StockAllocations`, and `FifoAllocationRuns`.
- Treat `Operations`, `OperationAttempts`, and `DocumentStatusHistory` as durable operation/journal storage, not generic incidental sheets.
- Keep UI/workspace sheets such as product forms, supply forms, dashboards, and registers separate from domain-table repositories.
- Extract SpreadsheetApp, PropertiesService, ScriptApp, DriveApp, UrlFetchApp, LockService, Session, and HtmlService adapters as distinct platform ports.
- Do not replace every `getRange` call mechanically. First identify the sheet receiver, business purpose, read/write semantics, and required atomicity.

## 6. A0.4 follow-up checklist

- [x] Inventory schema table names.
- [x] Count recognized table-helper calls and literal table targets.
- [x] Inventory `getSheetByName` and `getRange` calls.
- [x] Inventory common sheet read/write/format methods.
- [x] Inventory direct Apps Script service-global calls.
- [x] Add conservative intra-function alias tracing to link common sheet variables to range calls; see [A0.4](./A0_4_SHEET_RANGE_ALIAS_AUDIT.md).
- [ ] Trace dynamic sheet/table arguments through helper wrappers.
- [ ] Produce a per-function read/write map for each core table and workspace sheet.
- [ ] Identify multi-range write sequences and lock/transaction boundaries.
- [ ] Add regression checks that preserve critical FIFO, operation-journal, supply, and order storage behavior.

## 7. A0.4 continuation

The limited sheet/range alias trace and per-sheet operation counts are recorded in [A0.4 — Sheet/range alias and operation trace](./A0_4_SHEET_RANGE_ALIAS_AUDIT.md). Full branch-sensitive and interprocedural dataflow remains open.

## 8. CI and safety

The AST analyzer and its tests are part of the Apps Script quality gates. The complete run for this source baseline passed: [GitHub Actions run 46513646910](https://github.com/brusvv/dots_inventory-/actions/runs/46513646910). The `apps-script-ast-audit` artifact contains all table-helper calls, sheet lookups, ranges, sheet methods, service calls, and their source locations.

This was a static repository audit. It did not:
- read or write a Google Sheet;
- run setup or schema migrations;
- rebuild FIFO or mutate StockLedger;
- execute runtime probes;
- change the deployed Apps Script project.

CI tests do not replace runtime acceptance on a disposable spreadsheet copy.
