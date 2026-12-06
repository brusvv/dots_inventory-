/** Apps Script timezone adapter for effective date/time presentation. */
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
