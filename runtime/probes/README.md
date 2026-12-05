# Runtime probes

Runtime probes are temporary diagnostic programs for a bound Apps Script test project. They are not production modules and are not part of the normal Node/CI test suites.

## Current folders

| Folder | Meaning | Rule |
|---|---|---|
| [active/](active/) | Probes reviewed against the current v4/RC9 source contract. | May be used for their stated scope only, with the safety preconditions in the probe and [runtime instructions](../../docs/04_platform/runtime/RUNTIME_PROBES.md). |
| [needs_refactor/](needs_refactor/) | Useful probes whose assumptions or implementation are not yet valid for the current v4/RC9 baseline. | Do not run as current acceptance tests. Refactor, validate, then move to `active/`. |

### Active inventory

- `DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs` — source/backup snapshot inspection.
- `DI3_C06_LOCK_CONTENTION_PROBE.gs` — controlled two-execution ScriptLock test.
- `DI3_C10_MONEY_RANGE_RUNTIME_PROBE.gs` — in-memory money rounding vectors.
- `DI3_GRID_SAFETY_RUNTIME_PROBE.gs` — temporary-sheet grid compaction and frozen-pane integration check (**mutating test copy only**).
- `DI3_WarehouseChartRuntimeProbe.gs` — temporary-sheet chart rendering check (**mutating test copy only**).
- `DI3_WarehouseDashboardOrderDiagnosticsProbe.gs` — read-only comparison of current dashboard source rows and runtime chart builder (test copy only; may log business values).

### Additional acceptance fixtures and probes

- `installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs` — ACTIVE, read-only D-09 complete-file-set installer fixture. It reports its installed revision and Script ID; include it only in the dedicated installer lifecycle fixture payload, not the normal production bundle.
- `61_DI3_SupplyCorrectionRuntimeProbe.gs` — ACTIVE, read-only Supply Correction preview side-effect probe. It snapshots all sheets before/after preview and must be run only on a restored disposable workbook; logs/fingerprints may expose workbook metadata and data.

These two files are included in the 13-file runtime-probe inventory but are not part of the six general `active/` probes or five `needs_refactor/` probes above.
 
### Needs-refactor inventory

- `DI3_C04_ALL_TYPES_FAULT_INJECTION_PROBE.gs` — RC8 fault-injection assumptions.
- `DI3_C08_READ_RUNTIME_PROBE.gs` — RC8 TextFinder/read-path assumptions.
- `DI3_SUPPLY_CANCEL_FAULT_INJECTION_PROBE.gs` — RC8 cancellation/fault-injection assumptions.
- `DI3_SUPPLY_CATALOG_RUNTIME_PROBE.gs` — schema v2 / RC8 migration assumptions.
- `DI3_SUPPLY_EDIT_CANCEL_RUNTIME_PROBE.gs` — v3/RC8 register layout assumptions.

## Other lifecycle outcomes

Do not create folders pre-emptively. Add them only when an actual asset qualifies:

- **legacy** — tests intentionally retained to support a still-supported older release, schema or compatibility path. Document the exact target version.
- **retired** — no longer used for supported validation, but worth preserving as historical evidence.
- **staging** — useful unfinished work with a planned route to promotion; it is not part of production source.
- **discard** — not a storage folder. After checking references, CI/workflow usage, replacement coverage and historical value, record the reason and delete the file.
- **review required** — a temporary triage state when it is not yet clear whether an asset should be refactored, kept as legacy, retired or discarded.

A file does not become legacy merely because it is old. A successful historical run does not make an outdated probe safe for the current baseline.

## Current handling rules

1. Keep runtime probes separate from maintained source-level tests in `src/apps_script/` and `tools/`.
2. Before running a probe, read its header and [runtime safety instructions](../../docs/04_platform/runtime/RUNTIME_PROBES.md).
3. Never run mutating/fault-injection probes against a production workbook. Require a restored disposable copy, a verified backup and explicit approval for the exact test.
4. Save full output and record the source revision, environment, date and scope.
5. When a probe is refactored, update its lifecycle entry in [TEST_LIFECYCLE_AND_STATUS.md](../../docs/05_quality/TEST_LIFECYCLE_AND_STATUS.md), then move it to `active/` only after review.
