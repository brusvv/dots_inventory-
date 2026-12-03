# Apps Script Modular Architecture Research

Date: 2026-11-30  
Repository: [brusvv/dots_inventory-](https://github.com/brusvv/dots_inventory-)  
Research baseline: `dev` and `feature/order-product-lifecycle-compare-preview`  
Status: architecture research and planning only. No production source, Google Sheet, deployed Apps Script project, release tag, or inventory data was changed.

## Current implementation

- [A1 builder implementation](./A1_BUILDER_IMPLEMENTATION.md) — feature branch candidate builder, explicit production manifest, CI artifact and separated package contents.
- [Modular refactoring lineage and supply-branch source audit](../06_history/MODULAR_REFACTORING_LINEAGE_AND_SUPPLY_BRANCH_AUDIT.md) — original monolithic file names, extracted function mappings, and selective update candidates from the supply branch.
- [A1.6 executable initializer audit](./A1_6_EXECUTABLE_INITIALIZER_AUDIT.md) — expanded AST coverage for top-level expressions and class static initialization, with CI evidence.\n- [A1.7 bundle integrity audit](./A1_7_BUNDLE_INTEGRITY_AUDIT.md) — reproducible outputs, source-map round trips, SHA-256 verification and internal size budget.
- [A1.8 disposable runtime acceptance runbook](./A1_8_DISPOSABLE_APPS_SCRIPT_RUNTIME_ACCEPTANCE.md) — prepared manual acceptance procedure; execution is still pending a separate disposable spreadsheet-bound Apps Script project.
- [A0.10 source audit reconciliation](./A0_10_SOURCE_AUDIT_RECONCILIATION_AND_NEXT_GATES.md) — exact-HEAD source/report discrepancies and next safe gates.

## Purpose

This folder records the repository analysis and the proposed deep modularization of the Google Apps Script application. It is the durable reference for the next implementation phase.

## Documents

0. [A0.10 source audit reconciliation](./A0_10_SOURCE_AUDIT_RECONCILIATION_AND_NEXT_GATES.md) — exact-HEAD reconciliation of A0/A1 findings and current implementation evidence.

1. [A0.9 source-role and package-inclusion audit](./A0_9_SOURCE_ROLE_AND_PACKAGE_INCLUSION_AUDIT.md) — 39 application candidates at A0.9 baseline, 12 test modules, one D-09 probe, and current ZIP inclusion behavior.
2. [A0.8 top-level initializer order audit](./A0_8_TOP_LEVEL_INITIALIZER_ORDER_AUDIT.md) — two explicit cross-file initializer dependencies and no initializer cycles.
3. [A0.7 layer boundary and cycle-break plan](./A0_7_LAYER_BOUNDARY_AND_CYCLE_BREAK_PLAN.md) — provisional file responsibilities, observed layer violations, and safe extraction order.
4. [A0.6 production dependency cycles](./A0_6_PRODUCTION_DEPENDENCY_CYCLES.md) — application/test edge separation, 27-file SCC, and concrete cycle-breaking seams.
5. [A0.5 dynamic-dispatch classification](./A0_5_DYNAMIC_DISPATCH_CLASSIFICATION.md) — classification of all 30 `.call/.apply` sites and verification of explicit handler registries.
6. [A0.4 sheet/range alias audit](./A0_4_SHEET_RANGE_ALIAS_AUDIT.md) — local sheet aliases, resolved range operations, and per-sheet operation counts.
7. [A0.3 spreadsheet access and storage audit](./A0_3_SPREADSHEET_ACCESS_AND_STORAGE_AUDIT.md) — 27 schema tables, table-helper calls, range operations, and Apps Script service footprint.
8. [A0.2 global state and test-runner audit](./A0_2_GLOBAL_STATE_AND_TEST_RUNNER_AUDIT.md) — mutable globals, dynamic dispatch, operation handlers, HtmlService RPCs, and runner loading behavior.
9. [A0 function inventory and dependency audit](./A0_FUNCTION_INVENTORY_AND_DEPENDENCY_AUDIT.md) — function declarations, service footprint, entrypoint candidates, and first-pass findings.
10. [A0 dependency graph and coupling register](./A0_DEPENDENCY_GRAPH_AND_COUPLING_REGISTER.md) — responsibility-level graph, coupling hotspots, and graph completion checklist.
11. [Repository baseline and source inventory](./APPS_SCRIPT_REPOSITORY_BASELINE.md) — branch scope, source counts, observed build/test constraints, and facts to verify.
12. [Module map and dependency architecture](./APPS_SCRIPT_MODULE_MAP.md) — proposed target structure, file-to-domain mapping, layer boundaries, and migration cautions.
13. [Architecture invariants](./APPS_SCRIPT_ARCHITECTURE_INVARIANTS.md) — business and technical rules that a refactor must preserve.
14. [Modularization roadmap](./APPS_SCRIPT_MODULARIZATION_ROADMAP.md) — staged A0–A10 plan and acceptance gates.
15. [Apps Script build specification](./APPS_SCRIPT_BUILD_SPEC.md) — source layout, deterministic bundle, test isolation, and validation strategy.
16. [Release Manifest v2 specification](./RELEASE_MANIFEST_V2_SPEC.md) — deployment contract and updater migration requirements.

Existing related research:
- [Supply Correction port and branch retirement plan](./SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md) — preserved as-is; do not edit in place.
- [Cross-branch comparison and integration research](./CROSS_BRANCH_COMPARISON_AND_INTEGRATION_RESEARCH.md) — separate branch comparison record.

## Reading rules

The documents distinguish:
- **Observed** — directly established from the inspected repository tree or source/build documentation.
- **Decision** — direction explicitly selected for this architecture effort.
- **Proposal** — recommended design that must still be validated during implementation.
- **Open** — needs more source-level or runtime evidence.

A file-level mapping is a starting hypothesis, not approval to move a whole file unchanged. Several current files mix domain logic, application orchestration, presentation, persistence, tests, or runtime probes and require function-level decomposition.

## Current high-level direction

- Keep modular source files in nested directories.
- Keep production code separate from tests and runtime probes.
- Build a deterministic Apps Script deployment artifact; the initial preference is a single bundle if it fits practical platform limits and does not create initialization-order hazards.
- Preserve stable public Apps Script entrypoints through thin adapters/facades.
- Introduce dependency and architecture checks before moving business logic.
- Version the release contract explicitly; do not silently interpret a v1 manifest as v2.
- Perform refactoring in a new feature branch from the exact current `dev` HEAD when implementation begins. Do not merge the compare-preview branch wholesale.

## Scope boundary

This research does not authorize:
- changing the live spreadsheet or deployed Apps Script project;
- running setup or schema migrations;
- rebuilding FIFO or mutating StockLedger;
- deleting branches or merging pull requests;
- changing release tags or updater behavior in production.

Those actions require their own explicit implementation and acceptance steps.
