# Infrastructure / Schema

Static persistence-schema contracts shared by infrastructure repositories and application workflows.

## Module

- `DI3_TableSchemaDefinitions.gs` — owns `DI3_TABLE_SCHEMAS`, `DI3_CORE_TABLE_NAMES` and `DI3_TABLE_MIN_ROWS` as frozen global definitions.
- The module is deliberately declarative. It does not call SpreadsheetApp or perform schema creation/migration.
- Runtime schema access and migration orchestration remain in the SchemaRegistry and setup/versioning modules.

## Boundaries and load order

- This is Infrastructure metadata, not domain business policy.
- Keep all table names, column order, field spellings and minimum-row settings byte-for-byte stable during a physical move.
- The source manifest keeps this module immediately before SchemaRegistry; dependent modules must not be loaded before these definitions.
- Physical folder placement does not define Apps Script load order.

## Tests

- `node tools/run_fifo_replay_tests.js`
- `node tools/run_finance_schema_tests.js`
- `node tools/run_order_domain_tests.js`
- `node tools/run_system_safety_ux_tests.js`
