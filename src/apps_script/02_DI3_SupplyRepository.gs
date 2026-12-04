/** Dots Inventory — supply repository reads shared by supply domain and receiving workflows. */
function di3GetSupplyById_(supplyId) {
  var match = di3ReadRowByColumnValue_("V3_Supplies", 0, supplyId);
  if (!match) return null;
  var record = {};
  DI3_TABLE_SCHEMAS.V3_Supplies.forEach(function (header, index) { record[header] = match.values[index]; });
  record.row_number = match.row_number;
  return record;
}
