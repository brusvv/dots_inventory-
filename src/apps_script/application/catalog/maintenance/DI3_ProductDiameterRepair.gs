/**
 * One-time repair for diameter strings that Sheets previously auto-parsed as dates.
 * A repair is made only when the saved identity_key independently confirms the
 * same day.month value (e.g. Date 06.05.2026 and identity diameter "6.5").
 * Ambiguous/mismatched dates are reported and left untouched.
 */
function di3RepairDateCoercedProductDiameters() {
  return di3WithLock(function () {
    var ss = di3GetSpreadsheet();
    var sheet = di3GetSheetOrThrow("Products");
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { status: "NO_PRODUCTS", scanned: 0, repaired: 0, unresolved: [] };

    var rows = di3ReadTableValues("Products");
    var repairs = [];
    var unresolved = [];
    rows.forEach(function (row, index) {
      var diameter = row[4];
      if (!(diameter instanceof Date) || isNaN(diameter.getTime())) return;
      var rowNumber = index + 2;
      var identityParts = null;
      try { identityParts = JSON.parse(String(row[1] || "")); } catch (ignore) { identityParts = null; }
      var brandMatches = identityParts && identityParts.length === 3 &&
        String(identityParts[0]) === di3NormalizeIdentityPart(row[2]);
      var modelMatches = identityParts && identityParts.length === 3 &&
        String(identityParts[1]) === di3NormalizeIdentityPart(row[3]);
      var identityDiameter = identityParts && identityParts.length === 3
        ? di3NormalizeDiameter(identityParts[2], identityParts[2]) : { value: "", invalidDate: true };
      var dateDayMonth = Utilities.formatDate(diameter, ss.getSpreadsheetTimeZone(), "d.M");
      if (brandMatches && modelMatches && !identityDiameter.invalidDate && identityDiameter.value &&
          identityDiameter.value === dateDayMonth) {
        repairs.push({ row_number: rowNumber, diameter: identityDiameter.value });
      } else {
        unresolved.push({ row: rowNumber, stored_date: Utilities.formatDate(diameter, ss.getSpreadsheetTimeZone(), "dd.MM.yyyy"),
          identity_diameter: identityParts && identityParts.length === 3 ? String(identityParts[2] || "") : "" });
      }
    });

    // Format the storage column before restoring text values, preventing repeat coercion.
    sheet.getRange(2, 5, Math.max(1, lastRow - 1), 1).setNumberFormat("@");
    repairs.forEach(function (item) {
      sheet.getRange(item.row_number, 5).setValue(item.diameter);
    });
    return {
      status: unresolved.length ? (repairs.length ? "PARTIAL_REPAIR" : "REVIEW_REQUIRED") : (repairs.length ? "REPAIRED" : "NO_ISSUES"),
      scanned: rows.length,
      repaired: repairs.length,
      repaired_rows: repairs,
      unresolved: unresolved,
      note: "Исправлены только даты, у которых день и месяц точно совпали с диаметром в identity_key. Остальные значения оставлены без изменений."
    };
  });
}
