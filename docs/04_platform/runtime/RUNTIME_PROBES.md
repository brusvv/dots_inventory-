# Runtime probes — safety classification

> This file describes probe behavior and safety. Lifecycle and folder policy are tracked in [TEST_LIFECYCLE_AND_STATUS.md](../../05_quality/TEST_LIFECYCLE_AND_STATUS.md) and the [runtime probes index](../../../runtime/probes/README.md). Probes in `needs_refactor/` must not be executed as RC9 acceptance tests until refreshed and re-reviewed.

| Probe path | Lifecycle | Safety | Purpose / warning |
|---|---|---|---|
| [active/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs](../../../runtime/probes/active/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs) | ACTIVE | Read-only after installation | Audits Apps Script project source and bootstrap backup. Adding/removing the temporary probe file is still a project source write; use only on an approved test project. |
| [active/DI3_C06_LOCK_CONTENTION_PROBE.gs](../../../runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs) | ACTIVE | Controlled lock test | Two independent executions test ScriptLock contention. Uses a temporary ScriptProperties marker; does not touch business tables, but temporarily blocks mutations. Test copy only. |
| [active/DI3_C10_MONEY_RANGE_RUNTIME_PROBE.gs](../../../runtime/probes/active/DI3_C10_MONEY_RANGE_RUNTIME_PROBE.gs) | ACTIVE | Read-only / in-memory | Checks numeric rounding vectors; no sheet data changes. Verify against current Money Core before each planned acceptance batch. |
| [active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs](../../../runtime/probes/active/DI3_GRID_SAFETY_RUNTIME_PROBE.gs) | ACTIVE | **MUTATING — TEST COPY ONLY** | Creates a temporary sheet, compacts its grid, tests frozen panes and deletes the sheet in `finally`. Do not run against production; confirm the temporary sheet name is unused. |
| [active/DI3_WarehouseChartRuntimeProbe.gs](../../../runtime/probes/active/DI3_WarehouseChartRuntimeProbe.gs) | ACTIVE | **MUTATING — TEST COPY ONLY** | Creates a dedicated temporary sheet with visible/hidden chart source ranges and two charts. Save the log and run its explicit cleanup function after visual inspection. |
| [active/DI3_WarehouseDashboardOrderDiagnosticsProbe.gs](../../../runtime/probes/active/DI3_WarehouseDashboardOrderDiagnosticsProbe.gs) | ACTIVE | Read-only — TEST COPY ONLY | Reads the current warehouse dashboard helper range, rebuilds the chart data through current functions and logs ordering comparisons. It can expose product names/values in logs; use a disposable copy. |
| [needs_refactor/DI3_C04_ALL_TYPES_FAULT_INJECTION_PROBE.gs](../../../runtime/probes/needs_refactor/DI3_C04_ALL_TYPES_FAULT_INJECTION_PROBE.gs) | NEEDS_REFACTOR | **MUTATING** | Performs real test operations and injects post-write faults. Header and preconditions still refer to an RC8 bundle; refresh handlers, write boundaries and recovery expectations first. |
| [needs_refactor/DI3_C08_READ_RUNTIME_PROBE.gs](../../../runtime/probes/needs_refactor/DI3_C08_READ_RUNTIME_PROBE.gs) | NEEDS_REFACTOR | Read-only | TextFinder/read-path benchmark. Contract and comments refer to RC8 paths; revalidate schema keys, fallback thresholds and current implementation before use. |
| [needs_refactor/DI3_SUPPLY_CANCEL_FAULT_INJECTION_PROBE.gs](../../../runtime/probes/needs_refactor/DI3_SUPPLY_CANCEL_FAULT_INJECTION_PROBE.gs) | NEEDS_REFACTOR | **MUTATING** | Permanently cancels two specified unreceived test supplies and injects failures. Reconcile old preconditions and cancellation semantics with current RC9 before use. |
| [needs_refactor/DI3_SUPPLY_CATALOG_RUNTIME_PROBE.gs](../../../runtime/probes/needs_refactor/DI3_SUPPLY_CATALOG_RUNTIME_PROBE.gs) | NEEDS_REFACTOR | Read-only | Checks supply/catalog integrity and selector behavior, but expects schema v2 / RC8 migration keys. Rewrite for v4 before use. |
| [needs_refactor/DI3_SUPPLY_EDIT_CANCEL_RUNTIME_PROBE.gs](../../../runtime/probes/needs_refactor/DI3_SUPPLY_EDIT_CANCEL_RUNTIME_PROBE.gs) | NEEDS_REFACTOR | Read-only | Checks form mode, register, edit/cancel invariants, but expects a 13-column register while current headers contain 14 columns. Refresh before use. |
| [installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs](../../../runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs) | ACTIVE | Read-only installer fixture | D-09 complete-file-set first-install/update/NO-cancel fixture; include only in dedicated installer lifecycle acceptance payload. |
| [61_DI3_SupplyCorrectionRuntimeProbe.gs](../../../runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs) | ACTIVE | Read-only — RESTORED TEST COPY ONLY | Captures a full workbook snapshot before/after Supply Correction preview and verifies no side effects. Do not use on production data. |

Only add a probe to a test Apps Script project when running that exact test. Remove temporary probe files after saving the evidence. Save the complete JSON, not a truncated screenshot. The active Grid Safety and Warehouse Chart Runtime probes mutate only temporary test sheets; require a disposable workbook and verify cleanup. The Warehouse Dashboard Order Diagnostics probe is read-only but may log business data.


## F-14 two-session procedure

Run only on a restored disposable workbook and bound Apps Script project.

1. Start Session A (probe file: `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs`):
   di3TmpC06HoldScriptLock(25000, "C06-TEST-001", "TEST_COPY_ONLY")
2. While Session A is sleeping, start Session B in another independent Apps Script execution:
   di3TmpC06ProbeContendedLock("C06-TEST-001", "TEST_COPY_ONLY")
3. Expected with 25 seconds: Session B returns CONTENDED, callback_entered=false, business_data_touched=false.
4. Repeat with a 5–15 second hold. Session B should wait, then return ACQUIRED_AFTER_RELEASE; active_marker_present=false.
5. Any OVERLAP_DETECTED is a hard failure. Starting Session B only after A has completed does not test contention.
6. The probe marker is stored in ScriptProperties and token-checked on cleanup. A stale marker older than 120 seconds can be removed by the next hold attempt. It does not read or write business tables.

Do not run this probe against the production workbook. Save both complete execution results with timestamps and the same probe ID.


## N-02 FIFO replay quarantine resolution

The menu action `Система → Операции и FIFO → Разрешить FIFO quarantine после ручной сверки…` is an owner-attested journal resolution, not a repair or rebuild.

- Run only after manually reconciling StockLedger, StockMovementDetails, StockLots, StockAllocations, FifoProductState, the global ledger sequence cursor and affected OrderCostSnapshots.
- The command verifies the immutable source archive fingerprints, requires the exact confirmation token internally and a detailed reason (at least 30 characters), then appends `MANUALLY_RESOLVED` and marks the failed FIFO run accordingly.
- It does not write business projections or execute a stock operation. If the linked Operation is QUARANTINED, it is requeued into a new bounded retry epoch; use the normal operation-recovery action separately to execute it.
- The integrity report retains the original QUARANTINED event and records the MANUALLY_RESOLVED terminal event. Never manually edit FifoReplayEvents or FifoAllocationRuns to bypass quarantine.
- Validate on a disposable restored copy with an injected integrity mismatch, archive verification, owner resolution, linked operation requeue, and subsequent FIFO rebuild/replay. No live workbook.
