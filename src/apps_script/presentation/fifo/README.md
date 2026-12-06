# Presentation / FIFO history

Spreadsheet-facing workspace for historical FIFO valuation.

## Module

- `DI3_FifoHistoryWorkspace.gs` — creates and refreshes the «История FIFO» sheet, its product selector, 30/90/180-day selector, history table and average-cost chart.
- Stable menu entry points are `di3SetupFifoHistorySheet()`, `di3RefreshFifoHistoryProductOptions()` and `di3RefreshFifoHistorySheet()`. Menu wiring remains in MenuAndFilterUtils.

## Boundaries

- This module owns only the spreadsheet presentation/workspace surface: labels, validation, formatting, chart placement and display refresh.
- Product options and historical valuation data are requested through existing public read facades; no FIFO allocation or valuation policy is implemented here.
- The module calls the public managed trigger installer; it does not own trigger lifecycle.
- Preserve the existing sheet name, menu function names, 30/90/180-day options and displayed column order.
- Physical folder placement does not define Apps Script load order; source manifest remains authoritative.

## Tests

- Full Apps Script Quality Gates.
- Warehouse dashboard and system-safety regression suites.
