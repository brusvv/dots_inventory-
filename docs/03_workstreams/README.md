# Workstreams

Domain documentation is grouped by business capability. Topic folders contain descriptive documents; this file is their index.

## Supplies — `supplies/`

- [SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md](supplies/SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md) — corrective supply operation design.
- [SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md](supplies/SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md) — runtime acceptance scenarios.
- [SUPPLY_MENU_CURRENT.md](supplies/SUPPLY_MENU_CURRENT.md) — current supply menu structure.

Implementation: `src/apps_script/11_DI3_SupplyDomain.gs`, `12_DI3_SupplyReceiving.gs`, `34_DI3_HistoricalSupply.gs`, `36_DI3_SupplyFullEdit.gs`. Related tests are modules `13`, `14`, `35`, `37`, and `39`; local runners: `tools/run_historical_supply_tests.js` and `tools/run_supply_workspace_ux_tests.js`. Historical batch-import code in `legacy/scripts/historical-supply-batch-import/` is not active implementation.

## FIFO — `fifo/`

- [F06_F07_FIFO_HISTORY_AND_STABLE_CURSOR_DESIGN.md](fifo/F06_F07_FIFO_HISTORY_AND_STABLE_CURSOR_DESIGN.md) — FIFO history and stable cursor design.
- [F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md](fifo/F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md) — allocation archive implementation.
- [F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md](fifo/F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md) — stable ledger sequence.

Implementation: `src/apps_script/24_DI3_IncrementalFifo.gs`, `07_DI3_StockCore.gs`, `08_DI3_WarehouseManager.gs`, `20_DI3_FifoHistoryWorkspace.gs`. Local replay runner: `tools/run_fifo_replay_tests.js`; Apps Script tests include `09_DI3_StockCoreTests.gs`. Never edit historical ledger rows or FIFO projections directly.

## Orders and sales — `orders_sales/`

- [F02_HISTORICAL_SALES_DESIGN.md](orders_sales/F02_HISTORICAL_SALES_DESIGN.md) — historical sales workflow and design.
- [ORDER_PRODUCT_LIFECYCLE_AUDIT.md](orders_sales/ORDER_PRODUCT_LIFECYCLE_AUDIT.md) — order/product lifecycle audit.

Implementation: `src/apps_script/15_DI3_OrderDomain.gs`, `16_DI3_OrderWorkflow.gs`, `17_DI3_OrderWorkspace.gs`; tests: `18_DI3_OrderTests.gs` and `40_DI3_CatalogOrderUxTests.gs`. Local runners: `tools/run_order_domain_tests.js` and `tools/run_catalog_order_ux_tests.js`.

## Finance

Finance-specific rules are implemented in `src/apps_script/30_DI3_MoneyCore.gs` and `31_DI3_FinanceDashboard.gs`; schema tests are in `42_DI3_FinanceSchemaTests.gs`, with local runner `tools/run_finance_schema_tests.js`. There are not yet standalone finance specifications here. Confirm current commission and settlement behavior against source and the project handoff before relying on assumptions.

## UX — `ux/`

- [MENU_STRUCTURE_CURRENT.md](ux/MENU_STRUCTURE_CURRENT.md) — current application menu structure.
- [OPERATION_DATE_TIME_UX_DESIGN.md](ux/OPERATION_DATE_TIME_UX_DESIGN.md) — operation date/time UX design.

Patch-by-patch implementation notes are historical and indexed in [History](../06_history/README.md). Implementation includes `src/apps_script/22_DI3_MenuAndFilterUtils.gs`, `26_DI3_EventDispatcher.gs`, and `27_DI3_OperationExecutor.gs`; workspace modules are mapped in [SOURCE_MODULE_INDEX.md](../02_architecture/SOURCE_MODULE_INDEX.md).

## Shared test locations

Local runners are in `tools/`; runtime probes are in `runtime/probes/`. Scenario plans are indexed in [Quality](../05_quality/README.md). Source/Node tests do not replace live Apps Script / Google Sheets runtime acceptance.
