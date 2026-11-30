# Retired warehouse dashboard experiments

These are historical chart API experiments from the earlier warehouse-dashboard investigation. They are not part of the production Apps Script source or routine CI.

Retained probes:

- `DI3_WarehouseChartAreaAxisProbe.gs`
- `DI3_WarehouseChartAreaComboProbe.gs`
- `DI3_WarehouseChartAreaDetailProbe.gs`
- `DI3_WarehouseChartOptionsProbe.gs`
- `DI3_WarehouseChartOrderProbe.gs`

The current read-only ordering diagnostic and temporary chart-rendering probe were promoted to `runtime/probes/active/`. These older exploratory variants remain only as historical reference. If chart rendering changes, first compare them with the current dashboard implementation and the active runtime probes; do not copy them into the production project as-is.
