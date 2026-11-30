# Active runtime probes

These probes have been reviewed against the current v4/RC9 source baseline. “Active” means their assumptions are current; it does not mean they are safe on production data or already accepted at runtime.

| Probe | Safety |
|---|---|
| `DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs` | Read-only after installation; adding/removing the temporary file changes project source. Test project only. |
| `DI3_C06_LOCK_CONTENTION_PROBE.gs` | Controlled two-execution lock test; may temporarily block mutations. Test copy only. |
| `DI3_C10_MONEY_RANGE_RUNTIME_PROBE.gs` | Read-only/in-memory vectors. |
| `DI3_GRID_SAFETY_RUNTIME_PROBE.gs` | Creates and deletes a temporary sheet; disposable workbook only. |
| `DI3_WarehouseChartRuntimeProbe.gs` | Creates a temporary chart sheet; disposable workbook and explicit cleanup required. |
| `DI3_WarehouseDashboardOrderDiagnosticsProbe.gs` | Read-only, but logs dashboard/product values; use a test copy. |

Read [runtime safety instructions](../../../docs/04_platform/runtime/RUNTIME_PROBES.md) before execution. Record the exact source commit, target environment and full result. A successful Node/CI run is not live Apps Script acceptance.
