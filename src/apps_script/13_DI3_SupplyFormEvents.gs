/** Dots Inventory — supply form edit events coordinating supply domain and full-edit UI. */
function di3SupplyFormOnEdit(e) {
  if (!e || !e.range || !e.range.getSheet) return;
  if (e.range.getSheet().getName() !== DI3_SUPPLY_FORM_SHEET) return;
  var sheet = e.range.getSheet();
  var fullEdit = String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT";
  if (fullEdit && di3IsSupplyFullEditFinancialInputRange_(
      e.range.getRow(), e.range.getColumn(), e.range.getNumRows(), e.range.getNumColumns())) {
    return di3RefreshSupplyFullEditFinancialPreview_(sheet);
  }
  if (e.range.getA1Notation() !== DI3_SUPPLY_FORM.selector) return;
  var attemptedNumber = String(e.value == null ? sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "" : e.value).trim();
  var previousNumber = typeof e.oldValue === "undefined" ? di3GetCurrentSupplyFormSelector_(sheet) : String(e.oldValue || "");
  if (!attemptedNumber) {
    sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(previousNumber);
    sheet.getRange(DI3_SUPPLY_FORM.pendingSelector + ":" + DI3_SUPPLY_FORM.previousSelector).clearContent();
    return { status: "IGNORED_EMPTY_SELECTOR" };
  }
  if (fullEdit) {
    sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(di3GetCurrentSupplyFormSelector_(sheet) || previousNumber);
    sheet.getRange(DI3_SUPPLY_FORM.pendingSelector + ":" + DI3_SUPPLY_FORM.previousSelector).clearContent();
    di3GetSpreadsheet_().toast("Сначала сохрани или отмени полное редактирование. Переключение поставки заблокировано.", "Полное редактирование", 8);
    return { status: "BLOCKED_FULL_EDIT" };
  }
  if (di3HasUnsavedSupplyFormChanges_(sheet)) {
    sheet.getRange(DI3_SUPPLY_FORM.pendingSelector).setValue(attemptedNumber);
    sheet.getRange(DI3_SUPPLY_FORM.previousSelector).setValue(previousNumber);
    sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(previousNumber);
    di3GetSpreadsheet_().toast("Есть несохранённые изменения. Они сохранены в форме. Для переключения выбери «Поставки → Выбор и просмотр → Загрузить выбранную поставку…» и подтверди замену.", "Загрузка поставки не выполнена", 10);
    return { status: "CONFIRMATION_REQUIRED", requested_supply_number: attemptedNumber };
  }
  sheet.getRange(DI3_SUPPLY_FORM.pendingSelector + ":" + DI3_SUPPLY_FORM.previousSelector).clearContent();
  return di3LoadSelectedSupplyDraft();
}
