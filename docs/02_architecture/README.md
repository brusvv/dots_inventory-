# Architecture and data model

Structural documentation, module inventory and schema design:

- [SOURCE_MODULE_INDEX.md](SOURCE_MODULE_INDEX.md) — verified source inventory and responsibilities.
- [M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md](M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md) — 68-module responsibility map, provisional target paths, mixed-boundary splits and M1 open gates.
- [M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md](M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md) — proposed contracts and extraction boundaries for SchemaRegistry, RuntimeServices, SupplyDomain, FIFO, operations and presentation.
- [M2_B1_B2_CALLER_MATRIX_2026-12-05.md](M2_B1_B2_CALLER_MATRIX_2026-12-05.md) — source-scanned caller/helper matrix for SchemaRegistry and RuntimeServices.
- [MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md](MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md) — current folder-migration status, documentation reconciliation and executable completion gates.
- [CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md](CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md) — clean baseline and schema-versioning design.

Implementation lives in `src/apps_script/`. Schema registry is implemented in `src/apps_script/00_DI3_SchemaRegistry.gs`; schema versioning is implemented in `src/apps_script/33_DI3_SchemaVersioning.gs`. Domain behavior is documented in [03_workstreams](../03_workstreams/README.md), test evidence in [05_quality](../05_quality/README.md), and historical audits in [06_history](../06_history/README.md).
