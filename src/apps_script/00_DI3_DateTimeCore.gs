/** Dots Inventory — timezone-aware date/time presentation helpers. */
/** Public cross-module facade for configured-timezone effective date/time splitting. */
function di3SplitEffectiveDateTime(value, label) {
  return di3SplitEffectiveDateTime_(value, label);
}

function di3SplitEffectiveDateTime_(value, label) {
  var date = di3ToDate(value, label || "Дата события");
  var timezone = di3GetConfiguredTimeZone();
  var dateText = Utilities.formatDate(date, timezone, "yyyy-MM-dd");
  return {
    date: Utilities.parseDate(dateText + " 12:00", timezone, "yyyy-MM-dd HH:mm"),
    time: Utilities.formatDate(date, timezone, "HH:mm")
  };
}

/** Public cross-module facade for parsing a saved register effective-date input. */
function di3SplitRegisterEffectiveInput(value) {
  return di3SplitRegisterEffectiveInput_(value);
}

function di3SplitRegisterEffectiveInput_(value) {
  if (value === "" || value == null) return { date: "", time: "" };
  if (value instanceof Date && !isNaN(value.getTime())) {
    var parts = di3SplitEffectiveDateTime_(value, "Сохранённая дата следующего этапа");
    if (parts.time === "00:00") parts.time = ""; // Legacy date-only input has no trustworthy time.
    return parts;
  }
  throw new Error("Реестр заказов содержит некорректную дату следующего этапа. Исправь её вручную до обновления формы.");
}
