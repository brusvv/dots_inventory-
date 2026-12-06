/** Shared operation-state guards and payload fingerprinting. No stock-domain dependency. */
function di3BuildManualOperationPayloadHash_(payload) {
  var canonical = JSON.stringify(payload);
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, canonical, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return (b < 0 ? b + 256 : b).toString(16).padStart(2, "0"); }).join("");
}

/** Public cross-module facade for the existing JSON/SHA-256 payload fingerprint. */
function di3BuildManualOperationPayloadHash(payload) {
  return di3BuildManualOperationPayloadHash_(payload);
}

/** Public cross-module facade for the pending stock-operation journal projection. */
function di3GetPendingStockOperations() {
  return di3GetPendingStockOperations_();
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

/** Public cross-module facade for the fail-closed pending-operation check. */
function di3AssertNoPendingStockOperations() {
  return di3AssertNoPendingStockOperations_();
}

function di3AssertNoPendingStockOperations_() {
  var pending = di3GetPendingStockOperations_();
  if (pending.length) {
    throw new Error("Есть незавершённые складские операции (" + pending.length + "). Сначала запусти восстановление складских операций.");
  }
}


/** Persist an operation status envelope and verify the complete row by read-back. */
/** Public cross-module facade for verified Operations status-envelope writes. */
function di3SetOperationStatus(operationRowNumber, status, committedAt, errorText) {
  return di3SetOperationStatus_(operationRowNumber, status, committedAt, errorText);
}

function di3SetOperationStatus_(operationRowNumber, status, committedAt, errorText) {
  var rowNumber = Number(operationRowNumber);
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error("Некорректный номер строки операции: " + operationRowNumber);
  }
  var sheet = di3GetSheetOrThrow("Operations");
  // Preserve payload hash, started_at and actor with one read instead of four RPCs.
  var current = sheet.getRange(rowNumber, 6, 1, 6).getValues()[0];
  current[0] = String(status || "");
  current[3] = committedAt || "";
  current[4] = errorText || "";
  sheet.getRange(rowNumber, 6, 1, 6).setValues([current]);

  // A successful setValues acknowledgement is not proof that the status was persisted.
  var persisted = sheet.getRange(rowNumber, 6, 1, 6).getValues()[0];
  function normalize(value) {
    return value instanceof Date ? value.toISOString() : value;
  }
  if (!persisted || persisted.length !== current.length ||
      JSON.stringify(persisted.map(normalize)) !== JSON.stringify(current.map(normalize))) {
    throw new Error("Operations: не удалось подтвердить сохранение status envelope для строки " + rowNumber + ".");
  }
}