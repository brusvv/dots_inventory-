/** Dots Inventory — confirmed FIFO rebuild UI coordinator and order projection refresh. */
function di3RunFullFifoRebuild() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.alert("Полная перестройка FIFO",
    "Это не проверка. Будет создана резервная копия, затем полностью перестроены FIFO-распределения и связанные складские проекции на основании StockLedger. Операция изменяет системные данные и может занять время. Продолжить?",
    ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return { status: "CANCELLED_BY_USER", rebuilt: false };
  return di3WithLock_(function () {
    di3EnsureCoreFoundationSchemas_();
    di3AssertNoPendingStockOperations_();
    var backup = di3CreateSpreadsheetBackupInternal_("MANUAL_FULL_FIFO_REBUILD");
    var rebuild = di3RebuildFifoAllocations_("MANUAL_FULL_FIFO_REBUILD", null);
    return { status: "REBUILT", backup: backup, rebuild: rebuild };
  });
}
