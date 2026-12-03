/** Shared operation-state guards and payload fingerprinting. No stock-domain dependency. */
function di3BuildManualOperationPayloadHash_(payload) {
  var canonical = JSON.stringify(payload);
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, canonical, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return (b < 0 ? b + 256 : b).toString(16).padStart(2, "0"); }).join("");
}

function di3GetPendingStockOperations_() {
  var stockOperationTypes = ["MANUAL_STOCK_MOVEMENT", "SUPPLY_RECEIVE", "SUPPLY_CORRECTION", "ORDER_DISPATCH", "ORDER_RETURN", "STOCK_ADJUSTMENT"];
  var rows = di3ReadRowsByColumnValuesViaTextFinder_("Operations", 5, ["PREPARED", "RETRYABLE", "QUARANTINED"]);
  return rows.filter(function (match) {
    var row = match.values;
    return stockOperationTypes.indexOf(String(row[2])) !== -1;
  }).map(function (match) {
    var row = match.values;
    return { operation_id: String(row[0]), idempotency_key: String(row[1]), operation_type: String(row[2]),
      document_type: String(row[3]), document_id: String(row[4]), status: String(row[5]), error: String(row[9] || "") };
  });
}

function di3AssertNoPendingStockOperations_() {
  var pending = di3GetPendingStockOperations_();
  if (pending.length) {
    throw new Error("Есть незавершённые складские операции (" + pending.length + "). Сначала запусти восстановление складских операций.");
  }
}
