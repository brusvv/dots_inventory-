# Quality, tests and acceptance

This folder indexes test strategy, executable test entry points, acceptance plans, audits and performance evidence. Test code itself is not stored here.

## Local Node runners (`tools/`)

`run_fifo_replay_tests.js`, `run_order_domain_tests.js`, `run_historical_supply_tests.js`, `run_supply_workspace_ux_tests.js`, `run_catalog_order_ux_tests.js`, `run_system_safety_ux_tests.js`, `run_warehouse_dashboard_tests.js`, `run_finance_schema_tests.js`, `run_github_deployment_manager_tests.js`, `test_github_branch_tree_preflight.js`, `test_release_manifest.js`, `test_release_tag_policy.sh`, `test_project_docs.js`, `check_syntax.sh`.

## Apps Script test modules (`src/apps_script/`)

Test functions are kept beside source modules: `05_DI3_CoreTests.gs`, `09_DI3_StockCoreTests.gs`, `13_DI3_CatalogAndSupplyTests.gs`, `14_DI3_SupplyReceivingTests.gs`, `18_DI3_OrderTests.gs`, `25_DI3_GridSafetyTests.gs`, `35_DI3_HistoricalSupplyTests.gs`, `37_DI3_SupplyFullEditTests.gs`, and the `38`–`42` test modules.

Runtime probes are in `runtime/probes/`; read [runtime documentation](../04_platform/runtime/README.md) before using them. GitHub Actions are in `.github/workflows/`; see [CI/CD](../04_platform/ci_cd/README.md).

- [Test plans](test-plans/README.md) — scenario-specific plans.
- [Audits](audits/README.md) — source audit and performance/reliability analysis.

Keep evidence classes separate: static source review, local Node tests, Apps Script unit tests, mocked integration, CI and live runtime acceptance are not interchangeable.
