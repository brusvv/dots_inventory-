# FIFO workstream

Documents for FIFO allocation, allocation archives, replay and stable sequence/cursor behavior:

- `F06_F07_FIFO_HISTORY_AND_STABLE_CURSOR_DESIGN.md`
- `F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md`
- `F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md`

Implementation map: `src/apps_script/24_DI3_IncrementalFifo.gs` (allocation), `07_DI3_StockCore.gs` and `08_DI3_WarehouseManager.gs` (stock/warehouse), `20_DI3_FifoHistoryWorkspace.gs` (history UI). Tests include `src/apps_script/09_DI3_StockCoreTests.gs`; local replay runner is `tools/run_fifo_replay_tests.js`; runtime probes are in `runtime/probes/`.

Test plans are indexed in [05_quality](../../05_quality/README.md). Never edit historical ledger rows or FIFO projections directly.
