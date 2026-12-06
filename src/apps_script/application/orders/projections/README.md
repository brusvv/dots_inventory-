# Order workspace projections

Application-level registry and dispatcher for post-operation order-workspace projection hooks.

## Module

- `DI3_OrderWorkspaceHooks.gs` — owns the callback registry, validates registration keys/callbacks, and dispatches registered hooks in deterministic key order.

## Contract and safety

- OrderWorkflow calls the public `di3RefreshOrderWorkspaceProjections(context)` facade.
- The module has no direct SpreadsheetApp, DriveApp, LockService or UI dependency; hooks are registered as callbacks and execute in the caller's synchronous operation context.
- Preserve deterministic sorted-key dispatch and the existing result shape `{ executed, hook_keys }`.
- Do not move callback implementations here merely because they are registered here; each hook remains owned by its feature.
- Keep the module's explicit manifest position before OrderWorkflow. Physical folder placement does not define Apps Script load order.

## Tests

- `node tools/run_order_domain_tests.js`
- `node tools/run_catalog_order_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
