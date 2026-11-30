# Historical supply batch import — staging

## Current state

The source and its tests were moved here from `legacy/` because this is a current v4 staging utility, not code for supporting an older application version.

- `DI3_HistoricalSupplyBatchImport.gs` — source reconciliation, arithmetic and read-only preview.
- `DI3_HistoricalSupplyBatchImportTests.gs` — source-only checks for the known 11-document input.
- Runner: `node tools/run_historical_supply_batch_import_tests.js`.

## Safety boundary

The module is intentionally read-only. It does not write to Supplies, Operations, StockLedger, StockLots or FIFO. Its report keeps `commit_enabled: false`. Do not add a batch commit path until a tested adapter to the standard receipt operation pipeline exists.

## Known blockers retained by the tests

- Supply №4: fractional-kopeck per-pack allocation prevents use of the current adapter.
- Supply №8: seven item lines are not yet known.
- Supply №11: the source subtotal conflicts with the confirmed line sum (3701.00 RUB claimed vs 1322.00 RUB from the lines).

The test also preserves the shared 500 RUB partner discount allocation between supplies №4 and №5 and checks that supply №6 is not incorrectly included.

A passing staging test means the source data is parsed and the known blockers remain fail-closed. It does **not** mean the import is ready or that any historical supply has been written to the workbook.
