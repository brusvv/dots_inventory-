# Supplies workstream

Documents for supply lifecycle, historical supplies, receipt, correction and full editing:

- `SUPPLY_CORRECTION_IMPLEMENTATION_SPEC.md` — corrective supply operation design.
- `SUPPLY_CORRECTION_RUNTIME_ACCEPTANCE.md` — runtime acceptance scenarios.
- `SUPPLY_MENU_CURRENT.md` — current supply menu structure.

Implementation map: `src/apps_script/11_DI3_SupplyDomain.gs` (domain), `12_DI3_SupplyReceiving.gs` (receipt), `34_DI3_HistoricalSupply.gs` (historical entry), `36_DI3_SupplyFullEdit.gs` (full edit). Related tests are `13`, `14`, `35`, `37`, and `39` modules in `src/apps_script/`; local runners are `tools/run_historical_supply_tests.js` and `tools/run_supply_workspace_ux_tests.js`. Runtime probes are in `runtime/probes/`; inspect safety notes before execution.

Historical batch-import code remains in `legacy/scripts/historical-supply-batch-import/` and is not active implementation.
