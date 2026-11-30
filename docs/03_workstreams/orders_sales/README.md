# Orders and sales workstream

Documents for order lifecycle, historical sales, dispatch, returns and valuation:

- `F02_HISTORICAL_SALES_DESIGN.md`
- `ORDER_PRODUCT_LIFECYCLE_AUDIT.md`

Implementation: `src/apps_script/15_DI3_OrderDomain.gs` (domain), `16_DI3_OrderWorkflow.gs` (workflow), `17_DI3_OrderWorkspace.gs` (workspace), `18_DI3_OrderTests.gs` and `40_DI3_CatalogOrderUxTests.gs` (tests). Local runners: `tools/run_order_domain_tests.js` and `tools/run_catalog_order_ux_tests.js`.

Return/FIFO test planning is in [05_quality/test-plans](../../05_quality/test-plans/README.md). Confirm current behavior against source and the RC9 checklist before treating audit findings as current.
