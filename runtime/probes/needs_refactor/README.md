# Runtime probes requiring refactor

These probes retain useful scenarios but are not valid current RC9 acceptance gates. Do not install or execute them against the current workbook until their source/schema assumptions and safety boundaries are reconciled with v4.

| Probe | Required work |
|---|---|
| `DI3_C04_ALL_TYPES_FAULT_INJECTION_PROBE.gs` | Reconcile RC8 fault injection with current operation handlers, write boundaries and recovery expectations. Mutating. |
| `DI3_C08_READ_RUNTIME_PROBE.gs` | Revalidate RC8 TextFinder/read-path keys, thresholds and benchmark contract. |
| `DI3_SUPPLY_CANCEL_FAULT_INJECTION_PROBE.gs` | Reconcile old cancellation assumptions and fault points with current supply lifecycle. Mutating. |
| `DI3_SUPPLY_CATALOG_RUNTIME_PROBE.gs` | Rewrite schema v2 / RC8 migration assumptions for current schema v4. |
| `DI3_SUPPLY_EDIT_CANCEL_RUNTIME_PROBE.gs` | Refresh v3/RC8 register expectations to current 14-column layout and edit/cancel contract. |

After refactoring: run syntax checks, review every mutation, use a restored disposable workbook for mutating probes, save full evidence, and only then move the probe to [active](../active/). See [test lifecycle policy](../../../docs/05_quality/TEST_LIFECYCLE_AND_STATUS.md).
