/**
 * Order form state and discard-confirmation presentation helpers.
 * Owns only the calculator form's editable-state fingerprint and confirmation UX.
 * Does not own order creation, persistence, locks, or stock/FIFO mutations.
 */

function di3BuildOrderFormStatePayload_(fields) {
  fields = fields || {};
  return {
    settings: fields.settings || [], // B3:B8
    lines: fields.lines || [] // A12:C31
  };
}

function di3GetOrderFormStateHash_(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_ORDER_FORM_SHEET);
  return di3BuildManualOperationPayloadHash(di3BuildOrderFormStatePayload_({
    settings: sheet.getRange("B3:B8").getValues(),
    lines: sheet.getRange(DI3_ORDER_FORM.firstLine, 1, DI3_ORDER_FORM.lineCount, 3).getValues()
  }));
}

function di3HasOrderFormUserData_(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_ORDER_FORM_SHEET);
  var settings = sheet.getRange("B3:B8").getValues().map(function (row) { return row[0]; });
  var enabled = settings[0] === true || settings[2] === true;
  var rates = Number(settings[1] || 0) !== 0 || Number(settings[3] || 0) !== 0;
  var deliveryOrNotes = settings[4] !== "" && settings[4] != null || settings[5] !== "" && settings[5] != null;
  var lines = sheet.getRange(DI3_ORDER_FORM.firstLine, 1, DI3_ORDER_FORM.lineCount, 3).getValues();
  return enabled || rates || deliveryOrNotes || lines.some(function (row) {
    return row.some(function (value) { return value !== "" && value !== null && typeof value !== "undefined"; });
  });
}

function di3HasUnsavedOrderFormChanges(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_ORDER_FORM_SHEET);
  var baseline = di3DocumentProperties().getProperty("DI3_ORDER_FORM_STATE_BASELINE");
  return baseline ? di3GetOrderFormStateHash_(sheet) !== baseline : di3HasOrderFormUserData_(sheet);
}

function di3SetOrderFormStateBaseline_(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_ORDER_FORM_SHEET);
  var hash = di3GetOrderFormStateHash_(sheet);
  di3DocumentProperties().setProperty("DI3_ORDER_FORM_STATE_BASELINE", hash);
  return hash;
}

function di3ConfirmOrderFormDiscard() {
  var ui = SpreadsheetApp.getUi();
  return ui.alert("Очистить калькулятор заказа?",
    "В форме есть несохранённые изменения. Команда «Новый заказ» очистит параметры заказа и товарные строки. Созданные ранее заказы и складские движения не удаляются. Продолжить?",
    ui.ButtonSet.YES_NO) === ui.Button.YES;
}
