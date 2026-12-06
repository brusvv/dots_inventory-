/**
 * Read-only repository for durable product display-code registrations.
 *
 * Does not create the sheet, allocate codes, mutate rows or acquire locks.
 */
function di3LoadProductPublicCodeMap() {
  return di3LoadProductPublicCodeMap_();
}

function di3LoadProductPublicCodeMap_() {
  var map = {};
  var spreadsheet = di3GetSpreadsheet();
  if (!spreadsheet || !spreadsheet.getSheetByName("ProductPublicCodes")) return map;
  di3ReadTableValues("ProductPublicCodes").forEach(function (row) {
    if (row[0] && row[1]) map[String(row[0])] = String(row[1]);
  });
  return map;
}
