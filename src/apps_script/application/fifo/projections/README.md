# FIFO projection hooks

Application-level registry and dispatcher for post-replay projection callbacks.

## Module

- `DI3_FifoReplayHooks.gs` — validates hook registration and executes registered callbacks in deterministic key order.

## Contract and safety

- IncrementalFifo invokes `di3RunFifoReplayProjectionHooks_(context)` after FIFO projections are written and before the replay run is committed.
- Hooks execute synchronously in the replay caller's operation context. Their callback implementations remain owned by their respective features.
- Preserve sorted-key dispatch and the result shape `{ executed, hook_keys }`.
- This module owns only the registry/dispatcher; it does not read or write Sheets and does not acquire locks.
- Keep the module's explicit manifest position before IncrementalFifo. Physical folder placement does not define Apps Script load order.

## Tests

- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`
- `node tools/run_supply_workspace_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
