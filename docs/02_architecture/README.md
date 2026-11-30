# Architecture and data model

Structural documentation, module inventory and schema design:

- [SOURCE_MODULE_INDEX.md](SOURCE_MODULE_INDEX.md) — Apps Script module map and responsibilities.
- [CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md](CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md) — clean baseline and schema-versioning design.

Implementation lives in `src/apps_script/`. Schema registry is implemented in `src/apps_script/00_DI3_SchemaRegistry.gs`; schema versioning is implemented in `src/apps_script/33_DI3_SchemaVersioning.gs`. Domain behavior is documented in [03_workstreams](../03_workstreams/README.md), test evidence in [05_quality](../05_quality/README.md), and historical audits in [06_history](../06_history/README.md).
