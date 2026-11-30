# Quality, tests and acceptance

This section indexes test strategy, executable test entry points, acceptance plans, audits and performance evidence. Test code itself is not stored here.

## Test lifecycle and status

- [TEST_LIFECYCLE_AND_STATUS.md](TEST_LIFECYCLE_AND_STATUS.md) — canonical lifecycle labels, execution-result vocabulary and initial classification of current test suites/runtime probes. Check this before running a temporary probe or treating a test as current.

## Test plans — `test-plans/`

- [F19_FIFO_REPLAY_RECOVERY_TESTS.md](test-plans/F19_FIFO_REPLAY_RECOVERY_TESTS.md) — FIFO replay/recovery regression scenarios.

Executable tests remain in `src/apps_script/`, `tools/` or `runtime/probes/`. The `run_core_domain_tests.js` runner covers the previously uninvoked pure suites in modules 05, 13, 14 and 37; `run_historical_supply_batch_import_tests.js` validates the separate read-only staging fixture. Add future plans here only when there is a concrete scenario and link each plan to its actual runner or runtime probe.

## Audits — `audits/`

- [INSTALLED_APPS_SCRIPT_AUDIT.md](audits/INSTALLED_APPS_SCRIPT_AUDIT.md) — audit of installed Apps Script source.
- [C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md](audits/C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md) — performance audit and benchmark plan.

## Local Node runners (`tools/`)

`run_core_domain_tests.js`, `run_fifo_replay_tests.js`, `run_order_domain_tests.js`, `run_historical_supply_tests.js`, `run_historical_supply_batch_import_tests.js`, `run_supply_workspace_ux_tests.js`, `run_catalog_order_ux_tests.js`, `run_system_safety_ux_tests.js`, `run_warehouse_dashboard_tests.js`, `run_finance_schema_tests.js`, `run_github_deployment_manager_tests.js`, `test_github_branch_tree_preflight.js`, `test_release_manifest.js`, `test_release_tag_policy.sh`, `test_project_docs.js`, `check_syntax.sh`.

## Apps Script test modules (`src/apps_script/`)

Test functions are kept beside source modules: `05_DI3_CoreTests.gs`, `09_DI3_StockCoreTests.gs`, `13_DI3_CatalogAndSupplyTests.gs`, `14_DI3_SupplyReceivingTests.gs`, `18_DI3_OrderTests.gs`, `25_DI3_GridSafetyTests.gs`, `35_DI3_HistoricalSupplyTests.gs`, `37_DI3_SupplyFullEditTests.gs`, and the `38`–`42` test modules.

Runtime probes are in `runtime/probes/`; see [Platform](../04_platform/README.md). GitHub Actions are in `.github/workflows/`.

## Evidence classes

Keep evidence classes separate: static source review, local Node tests, Apps Script unit tests, mocked integration, CI and live runtime acceptance are not interchangeable. Do not mark scenarios accepted without evidence in [RC9_WORK_PLAN_CHECKLIST.md](../01_project/RC9_WORK_PLAN_CHECKLIST.md).
