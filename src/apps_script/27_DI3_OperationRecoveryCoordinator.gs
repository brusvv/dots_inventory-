/** Dots Inventory — cross-domain pending-operation recovery orchestration and UI projection. */
function di3RecoverAllPendingOperations() {
  var preview = di3GetOperationRecoveryReport_(); // read-only preflight; the operation set is checked again under lock below.
  var ui = SpreadsheetApp.getUi();
  var answer = ui.alert(
    "Подтверждение восстановления операций",
    di3BuildRecoverPendingOperationsConfirmationText_(preview),
    ui.ButtonSet.YES_NO
  );
  if (answer !== ui.Button.YES) return { status: "CANCELLED_BY_USER", recovered: 0 };
  return di3WithLock_(function () {
    di3EnsureStockCoreSchemas_();
    var manual = di3RecoverPreparedOperations_(["MANUAL_STOCK_MOVEMENT"]);
    var supply = di3RecoverPreparedOperations_(["SUPPLY_RECEIVE"]);
    var supplyCorrections = di3RecoverPreparedOperations_(["SUPPLY_CORRECTION"]);
    var supplyEdits = di3RecoverPreparedOperations_(["SUPPLY_DOCUMENT_EDIT"]);
    var orders = di3RecoverPreparedOperations_(["ORDER_CREATE", "ORDER_DISPATCH", "ORDER_RETURN"]);
    if (orders && Number(orders.recovered || 0) > 0 && typeof di3RefreshOrderRegister === "function") {
      di3RefreshOrderRegister(null, { refreshFifoSnapshots: false });
    }
    // If a pending full-edit operation was completed for the document currently
    // loaded in the form, clear the edit lock and reload the authoritative row.
    // This is a form projection only; the operation handler has already committed.
    var activeForm = di3GetSpreadsheet_().getSheetByName(DI3_SUPPLY_FORM_SHEET);
    if (activeForm && String(activeForm.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT") {
      var activeSupplyId = String(activeForm.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "");
      var recoveredActiveEdit = (supplyEdits.results || []).some(function (result) {
        return String(result.status) === "COMMITTED" && String(result.supply_id || "") === activeSupplyId;
      });
      if (recoveredActiveEdit) di3EndFullSupplyEditMode(true);
    }
    var report = di3GetOperationRecoveryReport_();
    return {
      manual_stock: manual,
      supply_receipts: supply,
      supply_corrections: supplyCorrections,
      supply_document_edits: supplyEdits,
      orders: orders,
      unsupported: report.unsupported,
      quarantined: report.quarantined,
      recovery_report: report
    };
  });
}
