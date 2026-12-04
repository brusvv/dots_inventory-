/** Pure date conversion helpers shared by domain and infrastructure modules. */
function di3ToDate_(value, fieldName) {
  var date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (isNaN(date.getTime())) throw new Error((fieldName || "Дата") + ": некорректная дата и время.");
  return date;
}

function di3ToMillis_(value) {
  if (value instanceof Date) return value.getTime();
  var date = new Date(value);
  return isNaN(date.getTime()) ? 0 : date.getTime();
}

/** Split a saved register effective date into date/time fields. */
function di3SplitRegisterEffectiveInput_(value) {
  if (value === "" || value == null) return { date: "", time: "" };
  if (value instanceof Date && !isNaN(value.getTime())) {
    var parts = di3SplitEffectiveDateTime_(value, "Сохранённая дата следующего этапа");
    if (parts.time === "00:00") parts.time = ""; // Legacy date-only input has no trustworthy time.
    return parts;
  }
  throw new Error("Реестр заказов содержит некорректную дату следующего этапа. Исправь её вручную до обновления формы.");
}
