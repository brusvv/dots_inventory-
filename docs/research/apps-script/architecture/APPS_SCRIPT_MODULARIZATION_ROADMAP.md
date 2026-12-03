# Apps Script modularization roadmap

Date: 2026-11-30  
Status: proposed implementation plan; no refactor has started.

## Guiding sequence

First map and measure the current system, then establish a build that reproduces the current behavior, then move tests and modules incrementally. Do not combine architectural extraction with business-rule changes or schema migrations.

## A0 — Architecture baseline

**Goal:** establish exact source and runtime dependencies before moving code.

Tasks:
- Re-read current `dev` HEAD and record commit SHA, tree SHA, and branch topology.
- Inventory every source, test, probe, tool, workflow, and documentation file.
- Parse all global functions, variables, classes, constants, and assignments.
- Build call graph, cross-file references, dependency graph, and cycle list.
- Identify Apps Script entrypoints, menu functions, triggers, callbacks, and externally invoked functions.
- Inventory Google Sheets and Apps Script service access (SpreadsheetApp, PropertiesService, CacheService, LockService, DriveApp, UrlFetchApp, ScriptApp, Apps Script API, etc.).
- Identify mutable global state, file initialization dependencies, and hidden ordering assumptions.
- Run the existing test suites and record exact baseline output.

**Exit gate:** source/function map, dependency graph, entrypoint register, service-access matrix, cycle list, and reproducible baseline test report exist. The current A0 evidence is documented in [A0.0–A0.7 research](./README.md); the production graph still contains two SCCs, so cycle-breaking must precede strict topological/layer enforcement.

## A1 — Build infrastructure

**Goal:** support nested source modules without changing business logic.

Tasks:
- Introduce Node.js 24 package scripts and locked tooling only where needed.
- Implement source discovery across nested production directories.
- Define deterministic dependency/order metadata rather than relying on alphabetical filename order. Until the production SCCs are reduced, use an explicit legacy-compatible load order, honor the two top-level initializer dependencies from [A0.8](../a0-audits/A0_8_TOP_LEVEL_INITIALIZER_ORDER_AUDIT.md), and keep function-cycle/layer findings non-blocking.
- Build the initial Apps Script artifact.
- Emit module provenance, hashes, and source-to-output mapping.
- Add duplicate global symbol, unresolved dependency, cycle, forbidden layer dependency, and unexpected-file checks.
- Verify artifact reproducibility across clean builds.

**Exit gate:** current production behavior can be represented by the new build pipeline and all existing release safety checks remain intact.

## A2 — Test and probe migration

**Goal:** remove tests and runtime probes from deployable production source.

Tasks:
- Move all test-named `.gs` files into `tests/`.
- Rework Node `vm` harnesses to load modular source and test modules independently.
- Preserve every existing assertion and named regression scenario.
- Separate unit, integration, regression, recovery, concurrency, and runtime acceptance.
- Move lifecycle probes out of production source.
- Update CI, packaging, snapshot audit, and changed-path filters.

**Exit gate:** production bundle contains no test harnesses or runtime probes; all pre-existing automated scenarios still execute and pass.

## A3 — Core and infrastructure

**Goal:** isolate pure primitives and storage/platform access.

Tasks:
- Extract money, identity, date/time, and configuration contracts.
- Define repository and platform ports.
- Move schema, settings, locking, backup, Google Sheets adapters into infrastructure.
- Keep public function facades stable.
- Test integer money, identity resolution, time boundaries, repository behavior, and backup metadata.

**Exit gate:** core/domain modules can be tested without loading the complete spreadsheet UI or calling live services.

## A4 — Catalog and supplies

**Goal:** separate product identity/variants and supply lifecycle from forms and persistence.

Tasks:
- Extract product and pack-variant domain rules.
- Separate supply validation, lifecycle, receiving, historical import, and full edit use cases.
- Introduce catalog/supply repositories and read models.
- Preserve inactive historical identity resolution.
- Keep forms, menus, and dialogs in presentation.

**Exit gate:** catalog and supply regression suites pass with unchanged public workflows.

## A5 — Stock and FIFO

**Goal:** make stock ledger and FIFO calculation boundaries explicit.

Tasks:
- Separate append-only ledger repository from stock domain policy.
- Extract deterministic FIFO event ordering, replay, allocation, and valuation.
- Isolate incremental rebuild orchestration and cache/snapshot persistence.
- Define locking and pending-replay contracts.
- Preserve correction overlay support without duplicating FIFO behavior.

**Exit gate:** deterministic replay fixtures, stock invariants, allocation reconciliation, and recovery tests pass.

## A6 — Orders, returns, and finance

**Goal:** split order lifecycle, dispatch/return semantics, and financial calculation/read models.

Tasks:
- Extract order identity/state transitions.
- Keep dispatch deduction and order completion settlement distinct.
- Extract return allocation restoration and provenance validation.
- Extract finance calculations from dashboard/workspace.
- Preserve integer-money and commission semantics.

**Exit gate:** order lifecycle, returns, profitability, and dashboard reconciliation suites pass.

## A7 — Operations and recovery

**Goal:** make durable multi-step operations explicit and testable.

Tasks:
- Separate operation registry, immutable payload store, journal, executor, idempotency, locks, read-back, recovery, and quarantine.
- Define state transitions and error classification.
- Add failure injection at every persistence boundary.
- Verify retry behavior after lost acknowledgement and partial writes.

**Exit gate:** no duplicate mutations under retry; unknown partial states fail closed; recovery can prove final persisted state.

## A8 — Presentation and platform

**Goal:** separate user interaction and Apps Script/GitHub integration.

Tasks:
- Extract menu definitions, workspaces, dialogs, and dashboard presenters.
- Preserve existing UI entrypoints through thin adapters.
- Separate GitHub API transport from install/preview/rollback use cases.
- Validate trigger and callback compatibility.
- Ensure no UI dependencies leak into domain/application logic.

**Exit gate:** user workflows remain stable and UI/platform adapters are independently validated.

## A9 — Supply Correction selective port

**Goal:** port the selected implementation from compare-preview deliberately, not as a wholesale branch merge.

Tasks:
- Reconcile current `dev` with feature modules and source contracts.
- Port source audit and immutable relation journal.
- Port effective FIFO event overlay and candidate replay.
- Port two-pass return revaluation with strict one-to-one provenance.
- Port operation execution/recovery and read models.
- Bring dedicated tests and test runners into the new test structure.
- Preserve explicit guards for unsupported repeated correction scenarios.

**Exit gate:** source CI passes and the selected correction cases pass on a disposable spreadsheet; production rollout remains separately gated.

The existing [Supply Correction port and branch retirement plan](../../integration/SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md) remains the detailed source of truth for branch-specific decisions and must be reconciled with current HEAD before porting.

## A10 — Release and runtime acceptance

**Goal:** validate the new deployment artifact and updater contract end to end.

Tasks:
- Validate manifest v2 and minimum updater gate.
- Build package from immutable commit and verify hashes.
- Test Preview using a disposable workbook and separate Script ID.
- Verify preservation of target `appsscript.json` and unmanaged files.
- Test backup, install, confirmation, read-back, code rollback, and failure recovery.
- Confirm schema/timezone compatibility without running unwanted migrations.
- Complete explicit user acceptance before any production rollout.

**Exit gate:** signed-off evidence for build reproducibility, updater compatibility, preview/install/rollback, data safety, and runtime behavior.

## Cross-stage controls

- Keep architectural extraction separate from business-rule changes.
- Avoid schema migrations during module moves.
- Keep the selected baseline tests green at every stage.
- Require small, reviewable commits and update the module map as responsibilities move.
- No branch deletion until its unique source, tests, documentation, and external references are classified.
- No production deployment until A10 is accepted.
