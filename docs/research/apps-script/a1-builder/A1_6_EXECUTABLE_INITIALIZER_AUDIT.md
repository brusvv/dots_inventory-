# A1.6 — Executable top-level initializer audit

Date: 2026-12-01  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Accepted source/test commit: `dec8ac2086dd47ff420ad0e83b258faa457c0ebb`

## Purpose

A0.8 recorded cross-file dependencies found in top-level variable initializers. That audit did not cover every construct that can execute while a script file or class is evaluated. A1.6 expands the AST inventory so later module-order and extraction decisions are based on a broader execution surface.

## Analyzer changes

Updated `tools/research/analyze_apps_script_ast.js` to record:

- top-level variable initializers (existing behavior, retained);
- top-level expression statements;
- static property initializers in top-level class declarations;
- static blocks in top-level class declarations;
- static property initializers and static blocks in class expressions nested in top-level variable initializers or expression statements.

Each initializer record contains:

- `kind` — variable, expression statement, class static field, or class static block;
- `variable` — symbol or stable descriptive label;
- `file` and `line`;
- `nodeType`;
- `sideEffectful` — conservative syntactic flag for calls, construction, assignments, updates, and delete operations.

Cross-file global references are collected for these initializer roots and retain their reference kind, source/target file, line, and source role. Existing `topLevelVariableInitializers` remains a variable-only total; new totals distinguish executable initializers and side-effectful initializer records.

## Execution-boundary rules

The analyzer intentionally does not treat the following as immediate top-level execution:

- function declarations, function expressions, arrow-function bodies and method bodies;
- instance-field initializers;
- class methods and other deferred function bodies.

Static field initializers and static blocks are reported separately. A class expression's containing variable initializer is not double-counted as side-effectful merely because its static members are also listed individually; deferred instance-field work is not treated as load-time work.

This is a syntactic audit, not a full JavaScript interpreter. The side-effect flag is a conservative signal, not proof that a call mutates external state. No file reordering or source transformation is performed.

## Regression coverage

Added tests for:

- top-level expression-statement calls and cross-file symbol references;
- static class fields and static blocks, including a class expression;
- exclusion of an instance-field initializer from the top-level initializer inventory;
- deterministic report output;
- malformed/unsupported syntax producing parser diagnostics.

The AST analyzer test suite completed with 15 tests passing. The exact accepted commit also passed the full Apps Script quality-gates workflow, including syntax checks, AST report generation, candidate bundle build, snapshot auditor, core/domain, supply, FIFO, order, warehouse, finance, and system-safety regression suites.

- [Apps Script quality gates — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46526748667)
- [Installation bundle — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46526749270)

The workflow uploaded the exact-head AST audit report as the `apps-script-ast-audit` artifact. The report should be consulted before claiming a new exact count of top-level initializer references or cycles; this note deliberately does not infer those counts from the unit fixtures.

## Scope and safety

- No production `.gs` source file was changed in A1.6.
- No Google Sheet, deployed Apps Script project, inventory data, or Drive backup was accessed or changed.
- No migration, FIFO rebuild, Supply Correction, deployment, or release was run.
- `docs/research/SUPPLY_CORRECTION_PORT_AND_BRANCH_RETIREMENT_PLAN.md` remains unchanged (blob SHA: `913b5751c66867dc83a2efe3f316810155fc3fbd`).

## Next gate

A1.7 should validate deterministic bundle reproducibility, source-map line/hash round-tripping, and explicit output-size limits. Disposable Apps Script runtime acceptance remains a separate gate; CI bundle generation is not runtime acceptance.
