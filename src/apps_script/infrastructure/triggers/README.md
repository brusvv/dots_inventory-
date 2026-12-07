# Infrastructure / Triggers

Google Apps Script installable-trigger lifecycle adapter.

## Module

- `DI3_TriggerLifecycle.gs` — owns the managed edit/open trigger allowlists and idempotent lifecycle reconciliation.
- Public cross-module facades: `di3InstallUnifiedEditTrigger()` for edit-trigger-only callers and `di3EnsureManagedTriggers()` for workspace setup and post-restore repair.
- `di3InstallWarehouseViewsTrigger_()` remains as a private compatibility alias for the edit-trigger-only lifecycle.

## Boundaries

- Depends on Apps Script `ScriptApp` and the public RuntimeServices facade `di3GetSpreadsheet()`.
- It only reconciles managed project triggers; it does not own individual workspace event behavior or handler implementations.
- It preserves exactly one `di3UnifiedOnEdit` trigger and exactly one canonical `di3SupplyOnOpen` trigger; duplicate and legacy workspace handlers are removed, unrelated triggers are preserved.
- Do not install/remove triggers during module load. Setup callers own the explicit lifecycle invocation.
- Physical folder placement does not define Apps Script load order; source manifest remains authoritative.

## Tests

- `node tools/run_trigger_lifecycle_tests.js`
- `node tools/run_catalog_order_ux_tests.js`
- `node tools/run_supply_workspace_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
- `node tools/run_warehouse_dashboard_tests.js`
