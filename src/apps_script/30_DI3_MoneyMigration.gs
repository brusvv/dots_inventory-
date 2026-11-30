/** Explicit, user-confirmed migration workflow for the minor-unit FIFO model. */
function di3RunMoneyMinorUnitsMigration() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.alert(
    "Пересчёт денежных значений и FIFO",
    "Будет запущена предварительная проверка, затем создана полная верифицированная резервная копия. После этого миграция обновит денежные поля FIFO и полностью перестроит активные FIFO-распределения. Это изменяет системные данные и может затронуть расчёт себестоимости заказов. StockLedger не переписывается.\n\nПри ошибке автоматический откат не выполняется; для возврата к исходному состоянию потребуется восстановить проверенную копию.\n\nПродолжить?",
    ui.ButtonSet.YES_NO
  );
  if (answer !== ui.Button.YES) return { status: "CANCELLED_BY_USER", migrated: false };
  return di3WithLock_(function () {
    var dryRun = typeof di3DryRunInstallation === "function" ? di3DryRunInstallation() : { status: "READY", issues: [] };
    if (dryRun.status !== "READY") {
      throw new Error("Миграция денежных значений остановлена предварительной проверкой: " + (dryRun.issues || []).join("; "));
    }
    if (di3GetSpreadsheet_().getSheetByName("Operations")) di3AssertNoPendingStockOperations_();
    // Money migration changes FIFO cost fields and rebuilds historical allocations.
    // A verified full workbook copy is mandatory before the first mutation.
    var migrationBackup = di3CreateSpreadsheetBackupInternal_("MONEY_MINOR_UNITS_MIGRATION");
    di3EnsureCoreFoundationSchemas_();
    di3UpgradeStockLotsMoneySchema_(true);
    di3AssertNoPendingStockOperations_();
    di3SetAppMetaValue_("money_fifo_migration_status", "PREPARED");
    try {
      var lotRows = di3ReadTableValues_("StockLots");
      lotRows.forEach(function (row, index) {
        if (!row[0]) return;
        var expected = String(row[10] || "UNKNOWN") === "UNKNOWN" ? null : di3MoneyGetLotTotalCostMinor_(row);
        var stored = row.length > 14 ? row[14] : "";
        if (expected !== null && (stored === "" || stored == null || Number(stored) !== expected)) {
          throw new Error("Партия " + row[0] + ": total_cost_minor не прошёл проверку миграции.");
        }
      });
      var rebuild = di3RebuildFifoAllocations_("MONEY_MINOR_UNITS_MIGRATION", null);
      var diagnostics = di3GetFifoIntegrityDiagnostics_();
      if (diagnostics.errors.length) throw new Error("После пересчёта FIFO найдены ошибки: " + diagnostics.errors.join("; "));
      di3SetAppMetaValue_("money_fifo_schema_version", DI3_MONEY_FIFO_SCHEMA_VERSION);
      di3SetAppMetaValue_("money_fifo_migration_status", "READY");
      return { status: "READY", backup: migrationBackup, rebuild: rebuild, diagnostics: diagnostics.summary };
    } catch (error) {
      try { di3SetAppMetaValue_("money_fifo_migration_status", "MIGRATION_FAILED"); } catch (ignore) {}
      throw error;
    }
  });
}


/** Resolve an allocation's exact integer amount; legacy fallback is used only before migration rebuild. */
