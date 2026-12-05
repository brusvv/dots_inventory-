# Quality, tests and acceptance

This section indexes test strategy, executable test entry points, acceptance plans, audits and performance evidence.

## Current modular-branch test inventory

- [Test lifecycle and status](TEST_LIFECYCLE_AND_STATUS.md) — lifecycle labels, execution-result vocabulary and runtime-probe classification.
- [Dev test coverage carried into the modular branch](../06_history/audits/DEV_TEST_COVERAGE_RECONCILIATION_2026-12-05.md) — records the 12 baseline test families retained from `dev`, six additional Supply Correction test modules, the 19-module QA inventory (including Trigger Lifecycle), CI runner contract and integration rules.
- QA Apps Script modules live in `tests/apps_script/`, separate from production source in `src/apps_script/`.
- Runtime probes live in `runtime/probes/` and are not ordinary regression tests; consult [Runtime probes](../04_platform/runtime/RUNTIME_PROBES.md) before using them.

## Test plans — `test-plans/`

- [F19_FIFO_REPLAY_RECOVERY_TESTS.md](test-plans/F19_FIFO_REPLAY_RECOVERY_TESTS.md) — FIFO replay/recovery regression scenarios.

## Audits — `audits/`

- [INSTALLED_APPS_SCRIPT_AUDIT.md](audits/INSTALLED_APPS_SCRIPT_AUDIT.md) — audit of installed Apps Script source.
- [C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md](audits/C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md) — performance audit and benchmark plan.

## Local Node runners — `tools/`

The modular Quality Gates workflow runs syntax and AST checks, bundle-builder tests, snapshot-auditor tests, and the domain/UX runners below. Run the exact commands from the repository root:

```bash
bash tools/check_syntax.sh
node tools/run_core_domain_tests.js
node tools/run_historical_supply_batch_import_tests.js
node tools/run_fifo_replay_tests.js
node tools/run_order_domain_tests.js
node tools/run_trigger_lifecycle_tests.js
node tools/run_supply_workspace_ux_tests.js
node tools/run_historical_supply_tests.js
node tools/run_supply_correction_tests.js
node tools/run_catalog_order_ux_tests.js
node tools/run_system_safety_ux_tests.js
node tools/run_warehouse_dashboard_tests.js
node tools/run_finance_schema_tests.js
```

Additional updater/release validation entry points include `run_github_deployment_manager_tests.js`, `test_github_branch_tree_preflight.js`, `test_release_manifest.js`, `test_release_tag_policy.sh` and `test_project_docs.js`.

## Evidence classes

Keep static source review, local Node tests, Apps Script unit-test functions, mocked integration, CI, disposable-workbook acceptance and live runtime acceptance separate. A passing Node/CI run does not establish Apps Script services, installed triggers, Drive backup/restore, ScriptLock concurrency or actual spreadsheet rendering.

Use [RC9 work plan and acceptance checklist](../01_project/RC9_WORK_PLAN_CHECKLIST.md) for current status and exact-head evidence.