/** Dots Inventory — supply form edit lifecycle and safe post-operation projection. */
function di3EndFullSupplyEditMode(reload) {
  var sheet = di3GetSheetOrThrow_(DI3_SUPPLY_FORM_SHEET);
  var supplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var number = String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "").trim();
  sheet.getRange("N4:N7").clearContent();
  sheet.getRange("M9").clearContent();
  if (reload !== false && supplyId) {
    var current = di3GetSupplyById_(supplyId);
    if (current) {
      var previousNumber = String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "").trim();
      sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(current.supply_number);
      sheet.getRange(DI3_SUPPLY_FORM.number).setValue(current.supply_number);
      // A number change can happen after a successful full edit. Refresh only
      // the selector rule in that case; all other form validations are intact.
      if (previousNumber !== String(current.supply_number)) {
        di3SetSupplySelectorValidation_(sheet, current.supply_number);
      }
      return di3LoadSelectedSupplyDraft({
        skipUnsavedConfirmation: true,
        skipValidationRefresh: true
      });
    }
  }
  var supply = number ? di3FindSupplyByNumber_(number) : null;
  di3RefreshSupplyDatePanel_(supply || null);
  return { status: "ENDED" };
}

function di3CancelFullSupplyEditMode() {
  var result = di3EndFullSupplyEditMode(true);
  di3GetSpreadsheet_().toast("Изменения не сохранены; загружены данные из базы", "Поставки", 5);
  return result;
}
