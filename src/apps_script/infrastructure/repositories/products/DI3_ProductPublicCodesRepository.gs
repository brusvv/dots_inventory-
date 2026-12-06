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

/** Public repository snapshot for the serialized product-code allocation workflow. */
function di3LoadProductPublicCodeAllocationData() {
  return di3LoadProductPublicCodeAllocationData_();
}

function di3LoadProductPublicCodeAllocationData_() {
  var spreadsheet = di3GetSpreadsheet();
  if (!spreadsheet ||
      !spreadsheet.getSheetByName("ProductPublicCodes") ||
      !spreadsheet.getSheetByName("Products")) {
    return { ready: false, productRows: [], codeRows: [] };
  }
  return {
    ready: true,
    productRows: di3ReadTableValues("Products"),
    codeRows: di3ReadTableValues("ProductPublicCodes")
  };
}

/** Public repository append for rows allocated by the Application workflow. */
function di3AppendProductPublicCodeRows(rows) {
  return di3AppendProductPublicCodeRows_(rows);
}

function di3AppendProductPublicCodeRows_(rows) {
  return di3AppendTableRows("ProductPublicCodes", rows);
}
