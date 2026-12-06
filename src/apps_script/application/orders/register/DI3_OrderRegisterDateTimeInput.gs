/** Application-level parser for legacy order-register effective date/time cells. */
/** Public cross-module facade for parsing a saved register effective-date input. */
function di3SplitRegisterEffectiveInput(value) {
  return di3SplitRegisterEffectiveInput_(value);
}

function di3SplitRegisterEffectiveInput_(value) {
  if (value === "" || value == null) return { date: "", time: "" };
  if (value instanceof Date && !isNaN(value.getTime())) {
    // Use the public timezone adapter contract across module boundaries.
    var parts = di3SplitEffectiveDateTime(value, "Сохранённая дата следующего этапа");
    if (parts.time === "00:00") parts.time = ""; // Legacy date-only input has no trustworthy time.
    return parts;
  }
  throw new Error("Реестр заказов содержит некорректную дату следующего этапа. Исправь её вручную до обновления формы.");
}
