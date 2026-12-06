# Infrastructure / Triggers

Google Apps Script installable-trigger lifecycle adapter.

## Module

- `DI3_TriggerLifecycle.gs` — owns the managed edit-trigger handler allowlist and idempotent installer for the single unified `onEdit` trigger.
- Public cross-module facade: `di3InstallUnifiedEditTrigger()`.
- `di3InstallWarehouseViewsTrigger_()` remains as a private compatibility alias; internal workspace callers use the public facade.

## Boundaries

- Depends on Apps Script `ScriptApp` and the public RuntimeServices facade `di3GetSpreadsheet()`.
- It only reconciles managed project triggers; it does not own individual workspace event behavior or handler implementations.
- It preserves the rule: retain one `di3UnifiedOnEdit` trigger, remove legacy per-workspace managed triggers, and create the unified trigger only when absent.
- Do not install/remove triggers during module load. Setup callers own the explicit lifecycle invocation.
- Physical folder placement does not define Apps Script load order; source manifest remains authoritative.

## Tests

- `node tools/run_trigger_lifecycle_tests.js`
- `node tools/run_catalog_order_ux_tests.js`
- `node tools/run_supply_workspace_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
- `node tools/run_warehouse_dashboard_tests.js`
