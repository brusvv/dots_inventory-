# A0 — Source and architecture audits

The A0 series records the static baseline and progressively deeper source analysis. These reports are historical snapshots; use the inspected branch and SHA inside each report when interpreting its findings.

## Reading order

1. [Function inventory and dependency audit](A0_FUNCTION_INVENTORY_AND_DEPENDENCY_AUDIT.md) — first-pass function, service and dependency inventory.
2. [Dependency graph and coupling register](A0_DEPENDENCY_GRAPH_AND_COUPLING_REGISTER.md) — responsibility graph, coupling hotspots and graph limitations.
3. [A0.2 global state and test-runner audit](A0_2_GLOBAL_STATE_AND_TEST_RUNNER_AUDIT.md) — mutable globals, dynamic dispatch, handlers, HtmlService RPCs and runner loading.
4. [A0.3 spreadsheet access and storage audit](A0_3_SPREADSHEET_ACCESS_AND_STORAGE_AUDIT.md) — schemas, table helpers, range operations and Apps Script services.
5. [A0.4 sheet/range alias audit](A0_4_SHEET_RANGE_ALIAS_AUDIT.md) — local alias tracing and per-sheet operations.
6. [A0.5 dynamic-dispatch classification](A0_5_DYNAMIC_DISPATCH_CLASSIFICATION.md) — .call/.apply sites and explicit handler registries.
7. [A0.6 production dependency cycles](A0_6_PRODUCTION_DEPENDENCY_CYCLES.md) — production/test edge separation and strongly connected components.
8. [A0.7 layer-boundary and cycle-break plan](A0_7_LAYER_BOUNDARY_AND_CYCLE_BREAK_PLAN.md) — provisional layer assignments and safe extraction seams.
9. [A0.8 top-level initializer order](A0_8_TOP_LEVEL_INITIALIZER_ORDER_AUDIT.md) — cross-file initializer dependencies and bundle-order constraints.
10. [A0.9 source-role and package-inclusion audit](A0_9_SOURCE_ROLE_AND_PACKAGE_INCLUSION_AUDIT.md) — application, test and probe classification.
11. [A0.10 source-audit reconciliation and next gates](A0_10_SOURCE_AUDIT_RECONCILIATION_AND_NEXT_GATES.md) — exact-HEAD discrepancies and follow-up gates.
