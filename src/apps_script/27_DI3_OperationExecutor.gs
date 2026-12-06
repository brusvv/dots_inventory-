/**
 * Dots Inventory v3 — shared operation lifecycle executor.
 *
 * The executor owns operation registration, immutable-payload verification,
 * terminal status publication and recovery dispatch. Domain handlers remain
 * responsible for business-specific ledger/details/lots and document changes.
 */
var DI3_OPERATION_PENDING_STATUSES = Object.freeze(["PREPARED", "RETRYABLE"]);

function di3GetOperationHandlerRegistry_() {
  return {
    MANUAL_STOCK_MOVEMENT: di3ApplyManualStockOperation_,
    SUPPLY_RECEIVE: di3ApplySupplyReceiptOperation_,
    SUPPLY_CORRECTION: di3ApplySupplyCorrectionOperation_,
    SUPPLY_DOCUMENT_EDIT: di3ApplySupplyDocumentEditOperation_,
    ORDER_DISPATCH: di3ApplyOrderDispatchOperation_,
    ORDER_RETURN: di3ApplyOrderReturnOperation_,
    ORDER_CREATE: di3ApplyOrderCreateOperation_
  };
}

/** Public read-only capability check; never exposes executable domain handlers. */
function di3HasOperationHandler(operationType) {
  return di3HasOperationHandler_(operationType);
}

function di3HasOperationHandler_(operationType) {
  var registry = di3GetOperationHandlerRegistry_();
  return typeof registry[String(operationType || "")] === "function";
}

/**
 * The manual-stock hash intentionally excludes recorded_at. That timestamp is
 * generated once during registration and persisted in the recovery envelope;
 * resubmitting the same user command must still match the original token.
 */
/** Public cross-module facade for operation-type-aware payload fingerprints. */
function di3BuildOperationPayloadHash(operationType, payload) {
  return di3BuildOperationPayloadHash_(operationType, payload);
}

function di3BuildOperationPayloadHash_(operationType, payload) {
  var source = payload;
  if (String(operationType) === "MANUAL_STOCK_MOVEMENT" && payload && typeof payload === "object") {
    source = Object.assign({}, payload);
    delete source.recorded_at;
  }
  return di3BuildManualOperationPayloadHash(source);
}

var DI3_OPERATION_PAYLOAD_MAX_CHARS = 45000;

/** Serialize an immutable operation payload while respecting the Sheets cell limit. */
function di3SerializeOperationPayloadForStorage_(payload) {
  var serialized;
  try {
    serialized = JSON.stringify(payload);
  } catch (error) {
    throw new Error("Payload операции не удалось сериализовать: " + (error && error.message ? error.message : String(error)));
  }
  if (typeof serialized !== "string") throw new Error("Payload операции не удалось сериализовать в JSON.");
  var maxChars = Number(DI3_OPERATION_PAYLOAD_MAX_CHARS) || 45000;
  if (serialized.length > maxChars) {
    throw new Error("Payload операции слишком велик для безопасной записи в OperationPayloads: " + serialized.length + " символов при лимите " + maxChars + ". Операция не зарегистрирована; сократи состав аудита или используй отдельное хранение снимка.");
  }
  return serialized;
}

function di3BuildOperationRecord_(rowNumber, values) {
  return { row_number: Number(rowNumber), values: values.slice() };
}

function di3NormalizeOperationJournalValue_(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function di3AssertOperationJournalValues_(actual, expected, label) {
  if (!actual || actual.length !== expected.length) {
    throw new Error(label + ": persisted row width does not match the expected journal envelope.");
  }
  var normalizedActual = actual.map(di3NormalizeOperationJournalValue_);
  var normalizedExpected = expected.map(di3NormalizeOperationJournalValue_);
  if (JSON.stringify(normalizedActual) !== JSON.stringify(normalizedExpected)) {
    throw new Error(label + ": persisted journal envelope does not match the expected values.");
  }
}

function di3QuarantineOperation_(operationRecord, reason) {
  var message = String(reason || "Операция помещена в карантин.");
  var currentStatus = operationRecord && operationRecord.values ? String(operationRecord.values[5] || "") : "";
  // Never rewrite a terminal operation's state. A committed record with damaged
  // audit payload is an integrity error, not an uncommitted operation.
  if (["COMMITTED", "REJECTED"].indexOf(currentStatus) === -1) {
    try {
      di3SetOperationStatus(operationRecord.row_number, "QUARANTINED", "", message);
    } catch (statusError) {
      message += " Не удалось обновить статус: " + (statusError.message || String(statusError));
    }
  }
  var error = new Error(message);
  error.di3OperationQuarantined = true;
  throw error;
}

/** Public cross-module facade for reading and verifying an immutable operation payload. */
function di3ReadVerifiedOperationPayload(operationRecord) {
  return di3ReadVerifiedOperationPayload_(operationRecord);
}

function di3ReadVerifiedOperationPayload_(operationRecord) {
  if (!operationRecord || !operationRecord.values || operationRecord.values.length < 7) {
    throw new Error("Некорректная запись Operations.");
  }
  var operationId = String(operationRecord.values[0] || "");
  var operationType = String(operationRecord.values[2] || "");
  var expectedHash = String(operationRecord.values[6] || "");
  if (!operationId || !operationType || !expectedHash) {
    di3QuarantineOperation_(operationRecord, "В Operations отсутствует operation_id, operation_type или payload_hash.");
  }
  var payloadRecords = di3ReadRowsByColumnValues("OperationPayloads", 0, [operationId]);
  if (!payloadRecords || payloadRecords.length !== 1) {
    di3QuarantineOperation_(operationRecord, "Не удалось однозначно найти immutable payload операции " + operationId + " (найдено строк: " + (payloadRecords ? payloadRecords.length : 0) + ").");
  }
  var payloadRecord = payloadRecords[0];
  var payloadValues = payloadRecord.values || payloadRecord;
  if (String(payloadValues[0] || "") !== operationId || payloadValues.length < 2) {
    di3QuarantineOperation_(operationRecord, "Нарушена структура immutable payload операции " + operationId + ".");
  }
  var payload;
  try {
    payload = JSON.parse(String(payloadValues[1] || ""));
  } catch (parseError) {
    di3QuarantineOperation_(operationRecord, "Не удалось разобрать payload операции " + operationId + ": " + (parseError.message || String(parseError)));
  }
  var actualHash;
  try {
    actualHash = di3BuildOperationPayloadHash_(operationType, payload);
  } catch (hashError) {
    di3QuarantineOperation_(operationRecord, "Не удалось проверить payload операции " + operationId + ": " + (hashError.message || String(hashError)));
  }
  if (actualHash !== expectedHash) {
    di3QuarantineOperation_(operationRecord, "Контрольная сумма payload не совпадает с Operations.payload_hash. Изменённый payload не будет исполнен.");
  }
  return payload;
}

/**
 * Resolve the original initiator from the immutable Operations row.
 * A missing operation actor remains blank; recovery executor identity must not
 * be substituted for the initiator. Non-operation/manual events use the
 * currently available active-user identity.
 */
/** Public cross-module facade for the immutable operation initiator identity. */
function di3GetOperationInitiatorActor(operationId) {
  return di3GetOperationInitiatorActor_(operationId);
}

function di3GetOperationInitiatorActor_(operationId) {
  var id = String(operationId || "").trim();
  if (!id) return di3GetActorEmail();
  var operation = di3FindRowByFirstColumn("Operations", id);
  if (!operation || !operation.values) return "";
  return String(operation.values[10] || "").trim();
}

/**
 * Registers the immutable payload before the PREPARED row. Returns the existing
 * operation for a repeated idempotency key after verifying identity and hash.
 */
/** Public cross-module facade for durable idempotent operation registration. */
function di3RegisterPreparedOperation(spec) {
  return di3RegisterPreparedOperation_(spec);
}

function di3RegisterPreparedOperation_(spec) {
  spec = spec || {};
  var idempotencyKey = String(spec.idempotency_key || "");
  var operationType = String(spec.operation_type || "");
  var documentType = String(spec.document_type || "");
  var documentId = String(spec.document_id || "");
  if (!idempotencyKey || !operationType || !documentType || !documentId) {
    throw new Error("Для регистрации операции обязательны idempotency_key, operation_type, document_type и document_id.");
  }
  if (!spec.payload || typeof spec.payload !== "object") {
    throw new Error("Для регистрации операции требуется объект payload.");
  }
  var hashSource = spec.hash_payload || spec.payload;
  var requestedHash = di3BuildOperationPayloadHash_(operationType, hashSource);
  var existingRows = di3ReadRowsByColumnValues("Operations", 1, [idempotencyKey]);
  if (existingRows && existingRows.length > 1) {
    throw new Error("Ключ идемпотентности встречается в нескольких строках Operations; регистрация и повторное исполнение заблокированы: " + idempotencyKey);
  }
  var existing = existingRows && existingRows.length ? existingRows[0] : null;
  if (existing) {
    if (String(existing.values[2]) !== operationType ||
        String(existing.values[3]) !== documentType ||
        String(existing.values[4]) !== documentId) {
      throw new Error("Ключ идемпотентности уже связан с другой операцией или документом: " + idempotencyKey);
    }
    if (String(existing.values[6]) !== requestedHash) {
      throw new Error("Ключ идемпотентности уже использован с другим payload: " + idempotencyKey);
    }
    di3ReadVerifiedOperationPayload_(existing);
    return existing;
  }

  // Serialize and validate size before creating either durable row. OperationPayloads
  // is currently one JSON string per cell (Google Sheets limit: 50,000 chars).
  var payloadJson = di3SerializeOperationPayloadForStorage_(spec.payload);
  if (typeof di3AssertMoneyMinorUnitsReady_ === "function") di3AssertMoneyMinorUnitsReady_();
  var operationId = di3MakeUuid();
  var startedAt = new Date();
  var actor = "";
  try { actor = di3GetActorEmail(); } catch (ignoreActor) {}

  // Persist payload first. An orphan payload is harmless; PREPARED without a
  // payload would be an unrecoverable stock/document operation. Verify the
  // immutable payload before publishing the PREPARED operation row.
  di3AppendTableRows("OperationPayloads", [[operationId, payloadJson, startedAt]]);
  var persistedPayloads = di3ReadRowsByColumnValues("OperationPayloads", 0, [operationId]);
  if (!persistedPayloads || persistedPayloads.length !== 1) {
    throw new Error("Не удалось однозначно подтвердить запись immutable payload операции " + operationId + ".");
  }
  var persistedPayload = persistedPayloads[0].values || persistedPayloads[0];
  di3AssertOperationJournalValues_(persistedPayload, [operationId, payloadJson, startedAt],
    "OperationPayloads " + operationId);
  var verifiedPayload;
  try {
    verifiedPayload = JSON.parse(String(persistedPayload[1] || ""));
  } catch (payloadParseError) {
    throw new Error("Сохранённый immutable payload операции " + operationId + " не является корректным JSON.");
  }
  if (di3BuildOperationPayloadHash_(operationType, verifiedPayload) !== requestedHash) {
    throw new Error("Хэш сохранённого immutable payload операции " + operationId + " не совпадает с регистрационным payload_hash.");
  }

  var operationValues = [
    operationId, idempotencyKey, operationType, documentType, documentId,
    "PREPARED", requestedHash, startedAt, "", "", actor
  ];
  di3AppendTableRows("Operations", [operationValues]);
  var createdRows = di3ReadRowsByColumnValues("Operations", 0, [operationId]);
  if (!createdRows || createdRows.length !== 1) {
    throw new Error("Не удалось однозначно подтвердить создание записи Operations для " + operationId + ".");
  }
  var createdValues = createdRows[0].values || createdRows[0];
  di3AssertOperationJournalValues_(createdValues, operationValues, "Operations " + operationId);
  return di3BuildOperationRecord_(createdRows[0].row_number, createdValues);
}


/** Read-only FIFO cost projection for the currently executing operation.
 * Public read helpers intentionally reject pending operations; this internal
 * variant is safe after the operation's FIFO run has been committed but before
 * the enclosing Operations row is finally marked COMMITTED.
 */
function di3GetMovementFifoCostWithinOperation_(movementId) {
  // StockAllocations is the active projection; query only the movement being committed.
  var rows = di3ReadRowsByColumnValue("StockAllocations", 2, movementId).map(function (match) { return match.values; }).filter(function (row) {
    return String(row[5]) === "CONSUME";
  });
  var quantity = 0, knownQuantity = 0, unknownQuantity = 0, knownCostMinor = 0;
  rows.forEach(function (row) {
    var q = Number(row[6]) || 0;
    quantity += q;
    if (String(row[8]) === "UNKNOWN") unknownQuantity += q;
    else {
      knownQuantity += q;
      knownCostMinor += Number(di3MoneyGetAllocationCostMinor(row) || 0);
    }
  });
  var knownCost = di3MoneyFromMinorUnits(knownCostMinor);
  return {
    movement_id: String(movementId), quantity: quantity,
    known_quantity: knownQuantity, unknown_quantity: unknownQuantity,
    known_cost_minor: knownCostMinor, known_cost: knownCost,
    total_cost_minor: unknownQuantity === 0 ? knownCostMinor : null,
    total_cost: unknownQuantity === 0 ? knownCost : null,
    cost_status: unknownQuantity === 0 ? "COMPLETE" : (knownQuantity ? "PARTIAL" : "UNKNOWN")
  };
}

function di3GetMovementFinancialResultWithinOperation_(movementId) {
  var detail = di3FindRowByFirstColumn("StockMovementDetails", movementId);
  if (!detail) throw new Error("Не найдено описание складского движения " + movementId + ".");
  var row = detail.values;
  var movementType = String(row[2]);
  var revenue = row[5] === "" || row[5] == null ? null : di3MoneyFromMinorUnits(di3MoneyToMinorUnits(row[5], "Выручка", false));
  var revenueMinor = revenue == null ? null : di3MoneyToMinorUnits(revenue, "Выручка", false);
  var fifo = movementType === "OUT" ? di3GetMovementFifoCostWithinOperation_(movementId) : null;
  var grossProfitMinor = revenueMinor != null && fifo && fifo.total_cost_minor != null
    ? revenueMinor - fifo.total_cost_minor : null;
  return {
    movement_id: String(movementId), display_code: String(row[1] || ""),
    movement_type: movementType, reason_code: String(row[3] || ""), revenue: revenue, revenue_minor: revenueMinor,
    fifo_cost: fifo, gross_profit_minor: grossProfitMinor,
    gross_profit: grossProfitMinor == null ? null : di3MoneyFromMinorUnits(grossProfitMinor),
    gross_profit_status: revenue == null ? "NO_REVENUE" : (fifo && fifo.total_cost != null ? "COMPLETE" : "INCOMPLETE_FIFO_COST")
  };
}

/** Public read-only facade for the durable operation-attempt journal rows. */
function di3GetOperationAttemptRows(operationId) {
  return di3GetOperationAttemptRows_(operationId);
}

/** Execute one already-registered operation using only its persisted payload. */
function di3GetOperationAttemptRows_(operationId) {
  if (!operationId || !di3GetSpreadsheet().getSheetByName("OperationAttempts")) return [];
  return di3ReadRowsByColumnValue("OperationAttempts", 1, String(operationId));
}

function di3GetOperationRecoveryPolicy_() {
  var config = DI3_APP_CONFIG && DI3_APP_CONFIG.OPERATION_RECOVERY || {};
  var policy = {
    max_attempts: Number(config.MAX_ATTEMPTS) || 5,
    retry_base_delay_ms: Number(config.RETRY_BASE_DELAY_MS) || 30000,
    retry_max_delay_ms: Number(config.RETRY_MAX_DELAY_MS) || 1800000,
    stale_attempt_ms: Number(config.STALE_ATTEMPT_MS) || 900000
  };
  if (policy.max_attempts < 1 || !Number.isInteger(policy.max_attempts)) throw new Error("DI3_APP_CONFIG.OPERATION_RECOVERY.MAX_ATTEMPTS должен быть положительным целым числом.");
  if (policy.retry_base_delay_ms < 0 || policy.retry_max_delay_ms < policy.retry_base_delay_ms || policy.stale_attempt_ms < 1000) {
    throw new Error("Некорректные параметры DI3_APP_CONFIG.OPERATION_RECOVERY: проверь backoff и stale timeout.");
  }
  return policy;
}

/** A manual quarantine release begins a new bounded retry epoch without deleting history. */
function di3GetOperationAttemptExecutionRows_(attemptRows) {
  var rows = (attemptRows || []).slice().sort(function (a, b) { return a.row_number - b.row_number; });
  var lastManualReopen = -1;
  rows.forEach(function (item, index) {
    if (String(item.values[5]) === "MANUAL_REOPEN") lastManualReopen = index;
  });
  return rows.slice(lastManualReopen + 1).filter(function (item) {
    return Number(item.values[2]) > 0 && ["INITIAL", "RECOVERY"].indexOf(String(item.values[5])) !== -1;
  });
}

function di3GetOperationRetryDelayMs_(attemptNumber) {
  var policy = di3GetOperationRecoveryPolicy_();
  var exponent = Math.max(0, Math.min(30, Number(attemptNumber) - 1));
  return Math.min(policy.retry_max_delay_ms, policy.retry_base_delay_ms * Math.pow(2, exponent));
}

function di3GetOperationRetryState_(operationRecord, nowValue) {
  var now = nowValue instanceof Date ? nowValue : new Date(nowValue || new Date());
  var status = String(operationRecord && operationRecord.values ? operationRecord.values[5] : "");
  if (status !== "RETRYABLE") return { eligible: true, attempt_count: 0, next_retry_at: null };
  var operationId = String(operationRecord.values[0] || "");
  var attempts = di3GetOperationAttemptExecutionRows_(di3GetOperationAttemptRows_(operationId));
  var policy = di3GetOperationRecoveryPolicy_();
  var count = attempts.length;
  if (count >= policy.max_attempts) {
    return { eligible: false, exhausted: true, attempt_count: count, next_retry_at: null, reason: "MAX_ATTEMPTS_REACHED" };
  }
  if (!count) return { eligible: true, attempt_count: 0, next_retry_at: null };
  var last = attempts[attempts.length - 1];
  // Attempt rows are repository records shaped as {row_number, values}; never
  // read timestamps from ad-hoc properties because that would treat every
  // completed attempt as unfinished and permanently suppress retries.
  var lastValues = last.values || [];
  var lastStartedAtValue = lastValues[6];
  var lastFinishedAtValue = lastValues[7];
  var lastResultStatus = String(lastValues[8] || "");
  if (!lastFinishedAtValue || lastResultStatus === "STARTED") {
    var startedAt = lastStartedAtValue instanceof Date ? lastStartedAtValue : new Date(lastStartedAtValue);
    var staleAt = new Date(startedAt.getTime() + policy.stale_attempt_ms);
    return { eligible: false, attempt_count: count, next_retry_at: staleAt, reason: "INCOMPLETE_ATTEMPT" };
  }
  var finishedAt = lastFinishedAtValue instanceof Date ? lastFinishedAtValue : new Date(lastFinishedAtValue);
  var nextRetryAt = new Date(finishedAt.getTime() + di3GetOperationRetryDelayMs_(count));
  return {
    eligible: now.getTime() >= nextRetryAt.getTime(),
    attempt_count: count,
    next_retry_at: nextRetryAt,
    retry_delay_ms: di3GetOperationRetryDelayMs_(count),
    reason: now.getTime() >= nextRetryAt.getTime() ? "READY" : "BACKOFF"
  };
}

function di3StartOperationAttempt_(operationRecord) {
  if (!operationRecord || !operationRecord.values) throw new Error("Нельзя начать попытку без записи операции.");
  var operationId = String(operationRecord.values[0] || "");
  var attempts = di3GetOperationAttemptExecutionRows_(di3GetOperationAttemptRows_(operationId));
  var maxAttempt = attempts.reduce(function (max, item) {
    return Math.max(max, Number(item.values[2]) || 0);
  }, 0);
  var attemptId = di3MakeUuid();
  var startedAt = new Date();
  var currentStatus = String(operationRecord.values[5] || "");
  var executionMode = maxAttempt === 0 ? "INITIAL" : "RECOVERY";
  var actor = "";
  try { actor = di3GetActorEmail(); } catch (ignoreActor) {}
  var values = [attemptId, operationId, maxAttempt + 1, String(operationRecord.values[2] || ""),
    currentStatus, executionMode, startedAt, "", "STARTED", "", "", actor];
  // Audit row must be durable before the domain handler can write business data.
  di3AppendTableRows("OperationAttempts", [values]);
  var createdRows = di3ReadRowsByColumnValues("OperationAttempts", 0, [attemptId]);
  if (!createdRows || createdRows.length !== 1) {
    throw new Error("Не удалось однозначно подтвердить запись попытки OperationAttempts.");
  }
  var createdValues = createdRows[0].values || createdRows[0];
  di3AssertOperationJournalValues_(createdValues, values, "OperationAttempts " + attemptId);
  return di3BuildOperationRecord_(createdRows[0].row_number, createdValues);
}

function di3FinishOperationAttempt_(attemptRecord, resultStatus, error) {
  if (!attemptRecord || !attemptRecord.values || !attemptRecord.row_number) {
    throw new Error("Некорректная запись попытки OperationAttempts.");
  }
  var values = attemptRecord.values.slice();
  while (values.length < DI3_TABLE_SCHEMAS.OperationAttempts.length) values.push("");
  values[7] = new Date();
  values[8] = String(resultStatus || "UNKNOWN");
  values[9] = error ? di3GetOperationErrorClass_(error) : "";
  values[10] = error ? String(error.message || error) : "";
  var sheet = di3GetSheetOrThrow("OperationAttempts");
  sheet.getRange(attemptRecord.row_number, 1, 1, values.length).setValues([values]);
  var persisted = sheet.getRange(attemptRecord.row_number, 1, 1, values.length).getValues()[0];
  di3AssertOperationJournalValues_(persisted, values, "OperationAttempts " + String(values[0]));
  return { attempt_id: String(values[0]), result_status: values[8] };
}

function di3GetOperationAttemptStats_() {
  var stats = Object.create(null);
  var incomplete = [];
  var manualReviews = [];
  if (!di3GetSpreadsheet().getSheetByName("OperationAttempts")) {
    return { by_operation_id: stats, incomplete: incomplete, manual_reviews: manualReviews };
  }
  di3ReadTableValues("OperationAttempts").forEach(function (row, index) {
    var operationId = String(row[1] || "");
    if (!operationId) return;
    var item = {
      row_number: index + 2,
      attempt_id: String(row[0] || ""),
      operation_id: operationId,
      attempt_number: Number(row[2]) || 0,
      operation_type: String(row[3] || ""),
      status_before: String(row[4] || ""),
      execution_mode: String(row[5] || ""),
      started_at: row[6] || "",
      finished_at: row[7] || "",
      result_status: String(row[8] || ""),
      error_class: String(row[9] || ""),
      error_message: String(row[10] || ""),
      actor: String(row[11] || "")
    };
    if (item.execution_mode === "MANUAL_REOPEN") {
      manualReviews.push(item);
    } else if (!item.finished_at || item.result_status === "STARTED") {
      incomplete.push(item);
    }
    if (!stats[operationId]) stats[operationId] = { attempt_count: 0, manual_reopen_count: 0, last_attempt: null, all_attempts: [] };
    stats[operationId].all_attempts.push(item);
    if (item.execution_mode === "MANUAL_REOPEN") {
      stats[operationId].manual_reopen_count++;
    }
  });
  Object.keys(stats).forEach(function (operationId) {
    var active = di3GetOperationAttemptExecutionRows_(stats[operationId].all_attempts.map(function (item) {
      return { row_number: item.row_number, values: [item.attempt_id, item.operation_id, item.attempt_number, item.operation_type, item.status_before, item.execution_mode, item.started_at, item.finished_at, item.result_status, item.error_class, item.error_message, item.actor] };
    }));
    stats[operationId].attempt_count = active.length;
    if (active.length) {
      var last = active[active.length - 1];
      stats[operationId].last_attempt = {
        attempt_id: String(last.values[0]), operation_id: operationId,
        attempt_number: Number(last.values[2]) || 0, execution_mode: String(last.values[5] || ""),
        started_at: last.values[6] || "", finished_at: last.values[7] || "",
        result_status: String(last.values[8] || ""), error_class: String(last.values[9] || ""), error_message: String(last.values[10] || ""),
        actor: String(last.values[11] || "")
      };
    }
    delete stats[operationId].all_attempts;
  });
  return { by_operation_id: stats, incomplete: incomplete, manual_reviews: manualReviews };
}

/** Resolve old STARTED journal rows only after the configured stale timeout. */
function di3ResolveStaleOperationAttempts_(operationTypes, nowValue) {
  var allowed = null;
  if (Array.isArray(operationTypes)) {
    allowed = Object.create(null);
    operationTypes.forEach(function (type) { allowed[String(type)] = true; });
  }
  var now = nowValue instanceof Date ? nowValue : new Date(nowValue || new Date());
  var policy = di3GetOperationRecoveryPolicy_();
  var operations = di3ReadTableValues("Operations");
  var operationRowsById = Object.create(null);
  var operationRowsByIdempotencyKey = Object.create(null);
  operations.forEach(function (row, index) {
    var id = String(row[0] || "");
    var idempotencyKey = String(row[1] || "");
    var record = { row_number: index + 2, values: row };
    if (id) {
      if (!operationRowsById[id]) operationRowsById[id] = [];
      operationRowsById[id].push(record);
    }
    if (idempotencyKey) {
      if (!operationRowsByIdempotencyKey[idempotencyKey]) operationRowsByIdempotencyKey[idempotencyKey] = [];
      operationRowsByIdempotencyKey[idempotencyKey].push(record);
    }
  });

  var attemptRows = di3ReadTableValues("OperationAttempts");
  var attemptIds = Object.create(null);
  var incompleteByOperation = Object.create(null);
  attemptRows.forEach(function (row, index) {
    var attemptId = String(row[0] || "");
    if (attemptId) {
      if (!attemptIds[attemptId]) attemptIds[attemptId] = [];
      attemptIds[attemptId].push({ row_number: index + 2, values: row });
    }
    var resultStatus = String(row[8] || "");
    var finishedAt = row[7];
    if (resultStatus !== "STARTED" && finishedAt) return;
    var operationId = String(row[1] || "");
    if (!operationId) return;
    if (!incompleteByOperation[operationId]) incompleteByOperation[operationId] = [];
    incompleteByOperation[operationId].push({ row_number: index + 2, values: row });
  });

  var duplicateAttemptIds = Object.create(null);
  Object.keys(attemptIds).forEach(function (id) {
    if (attemptIds[id].length > 1) {
      attemptIds[id].forEach(function (record) {
        var operationId = String(record.values[1] || "");
        if (operationId) duplicateAttemptIds[operationId] = true;
      });
    }
  });

  var resolved = [], waiting = [];
  Object.keys(incompleteByOperation).forEach(function (operationId) {
    var pendingAttempts = incompleteByOperation[operationId];
    var operationMatches = operationRowsById[operationId] || [];
    var operationType = operationMatches.length === 1 ? String(operationMatches[0].values[2] || "") : "";
    if (allowed && operationType && !allowed[operationType]) return;

    if (operationMatches.length !== 1) {
      waiting.push({ operation_id: operationId, attempt_ids: pendingAttempts.map(function (x) { return String(x.values[0] || ""); }),
        reason: operationMatches.length ? "DUPLICATE_OPERATION_ID" : "ORPHAN_OPERATION_ATTEMPT" });
      return;
    }
    var operationIdempotencyKey = String(operationMatches[0].values[1] || "");
    var idempotencyMatches = operationIdempotencyKey
      ? (operationRowsByIdempotencyKey[operationIdempotencyKey] || []) : [];
    if (!operationIdempotencyKey || idempotencyMatches.length !== 1 ||
        String(idempotencyMatches[0].values[0] || "") !== operationId) {
      waiting.push({ operation_id: operationId, attempt_ids: pendingAttempts.map(function (x) { return String(x.values[0] || ""); }),
        reason: operationIdempotencyKey ? "DUPLICATE_IDEMPOTENCY_KEY" : "MISSING_IDEMPOTENCY_KEY" });
      return;
    }
    if (duplicateAttemptIds[operationId]) {
      waiting.push({ operation_id: operationId, attempt_ids: pendingAttempts.map(function (x) { return String(x.values[0] || ""); }),
        reason: "DUPLICATE_ATTEMPT_ID" });
      return;
    }
    if (pendingAttempts.length !== 1) {
      waiting.push({ operation_id: operationId, attempt_ids: pendingAttempts.map(function (x) { return String(x.values[0] || ""); }),
        reason: "MULTIPLE_INCOMPLETE_ATTEMPTS" });
      return;
    }

    var attemptRecord = pendingAttempts[0];
    var row = attemptRecord.values;
    var attemptId = String(row[0] || "");
    if (!attemptId || String(row[3] || "") !== operationType ||
        !(Number(row[2]) > 0) || ["INITIAL", "RECOVERY"].indexOf(String(row[5] || "")) === -1) {
      waiting.push({ attempt_id: attemptId, operation_id: operationId, reason: "INVALID_ATTEMPT_ENVELOPE" });
      return;
    }
    var startedAt = row[6] instanceof Date ? row[6] : new Date(row[6]);
    if (!Number.isFinite(startedAt.getTime())) {
      waiting.push({ attempt_id: attemptId, operation_id: operationId, reason: "INVALID_STARTED_AT" });
      return;
    }
    var ageMs = now.getTime() - startedAt.getTime();
    if (ageMs < policy.stale_attempt_ms) {
      waiting.push({ attempt_id: attemptId, operation_id: operationId, age_ms: ageMs,
        stale_after_ms: policy.stale_attempt_ms, reason: "NOT_STALE_YET" });
      return;
    }

    var operation = operationMatches[0];
    var currentStatus = String(operation.values[5] || "");
    if (currentStatus === "COMMITTED" || currentStatus === "REJECTED" || currentStatus === "QUARANTINED") {
      var terminalResult = currentStatus === "COMMITTED" ? "AUDIT_INCOMPLETE_AFTER_COMMIT" : "ABANDONED_" + currentStatus;
      di3FinishOperationAttempt_(attemptRecord, terminalResult, new Error("Выполнение прервано до завершения записи журнала попыток; операция уже имеет статус " + currentStatus + "."));
      resolved.push({ operation_id: operationId, attempt_id: attemptId, result: terminalResult, operation_status: currentStatus });
      return;
    }
    if (DI3_OPERATION_PENDING_STATUSES.indexOf(currentStatus) === -1) {
      waiting.push({ attempt_id: attemptId, operation_id: operationId, reason: "OPERATION_NOT_PENDING", operation_status: currentStatus });
      return;
    }

    var interruption = new Error("Apps Script не завершил попытку " + attemptId + ". Срок ожидания истёк; разрешено безопасное recovery по неизменяемому payload.");
    interruption.di3OperationErrorClass = "EXECUTION_INTERRUPTED";
    di3FinishOperationAttempt_(attemptRecord, "INTERRUPTED", interruption);
    var executionRows = di3GetOperationAttemptExecutionRows_(di3GetOperationAttemptRows_(operationId));
    var nextStatus = executionRows.length >= policy.max_attempts ? "QUARANTINED" : "RETRYABLE";
    di3SetOperationStatus(operation.row_number, nextStatus, "", di3FormatOperationError_(interruption));
    resolved.push({ operation_id: operationId, attempt_id: attemptId, result: "INTERRUPTED", operation_status: nextStatus });
  });
  return { resolved: resolved, waiting: waiting, counts: { resolved: resolved.length, waiting: waiting.length } };
}
function di3GetOperationErrorClass_(error) {
  if (error && error.di3OperationErrorClass) return String(error.di3OperationErrorClass);
  var message = String(error && error.message ? error.message : error || "");
  if (/service invoked too many times|service spreadsheets failed|internal error|temporarily unavailable|backend error|timed? ?out|exceeded maximum execution time|try again later/i.test(message)) {
    return "GOOGLE_SERVICE_TRANSIENT";
  }
  if (error && error.di3OperationDisposition) return String(error.di3OperationDisposition);
  if (error && error.di3OperationQuarantined) return "INTEGRITY_QUARANTINE";
  return "UNCLASSIFIED";
}

function di3ResolveOperationFailureStatus_(error, currentStatus) {
  var disposition = String(error && error.di3OperationDisposition || "").toUpperCase();
  if (disposition === "REJECTED" || disposition === "RETRYABLE" || disposition === "QUARANTINED") return disposition;
  if (error && error.di3OperationQuarantined) return "QUARANTINED";
  if (di3GetOperationErrorClass_(error) === "GOOGLE_SERVICE_TRANSIENT") return "RETRYABLE";
  return String(currentStatus) === "RETRYABLE" ? "RETRYABLE" : "PREPARED";
}

function di3FormatOperationError_(error) {
  var message = String(error && error.message ? error.message : error || "Неизвестная ошибка операции.");
  var errorClass = di3GetOperationErrorClass_(error);
  return "[" + errorClass + "] " + message;
}

/** Public cross-module facade for the locked, idempotent operation executor. */
function di3ExecutePreparedOperation(operationRecord) {
  return di3ExecutePreparedOperation_(operationRecord);
}

function di3ExecutePreparedOperation_(operationRecord) {
  if (!operationRecord || !operationRecord.values) throw new Error("Не передана запись операции для исполнения.");
  var requestedOperationId = String(operationRecord.values[0] || "");
  if (!requestedOperationId) throw new Error("Нельзя исполнить операцию без operation_id.");

  // The executor is a public mutation boundary: acquire ScriptLock even when a
  // caller forgot to do so, then discard any stale caller snapshot and resolve
  // the unique durable operation and idempotency identities under the lock.
  return di3WithLock(function () {
    var operationMatches = di3ReadRowsByColumnValues("Operations", 0, [requestedOperationId]);
    if (!operationMatches || operationMatches.length !== 1) {
      throw new Error("Исполнение заблокировано: для operation_id " + requestedOperationId +
        " найдено строк Operations: " + (operationMatches ? operationMatches.length : 0) + ". Требуется ровно одна запись.");
    }
    var latestRecord = operationMatches[0];
    var latestValues = latestRecord.values || latestRecord;
    var idempotencyKey = String(latestValues[1] || "");
    if (!idempotencyKey) throw new Error("Исполнение заблокировано: у операции отсутствует idempotency_key.");
    var idempotencyMatches = di3ReadRowsByColumnValues("Operations", 1, [idempotencyKey]);
    if (!idempotencyMatches || idempotencyMatches.length !== 1 ||
        String((idempotencyMatches[0].values || idempotencyMatches[0])[0] || "") !== requestedOperationId) {
      throw new Error("Исполнение заблокировано: idempotency_key операции " + requestedOperationId +
        " не уникален в Operations (найдено строк: " + (idempotencyMatches ? idempotencyMatches.length : 0) + ").");
    }
    return di3ExecutePreparedOperationLocked_(di3BuildOperationRecord_(latestRecord.row_number, latestValues));
  });
}

function di3ExecutePreparedOperationLocked_(operationRecord) {
  if (!operationRecord || !operationRecord.values) throw new Error("Не передана запись операции для исполнения.");
  var operationId = String(operationRecord.values[0] || "");
  var operationType = String(operationRecord.values[2] || "");
  var currentStatus = String(operationRecord.values[5] || "");
  if (currentStatus === "COMMITTED") return { status: "ALREADY_COMMITTED", operation_id: operationId };
  if (currentStatus === "REJECTED") throw new Error("Операция ранее отклонена: " + operationId + ". Создай новую команду с новым ключом идемпотентности.");
  if (currentStatus === "QUARANTINED") throw new Error("Операция находится в карантине и требует ручной проверки: " + operationId);
  if (DI3_OPERATION_PENDING_STATUSES.indexOf(currentStatus) === -1) {
    throw new Error("Недопустимый статус операции " + operationId + ": " + currentStatus);
  }

  var registry = di3GetOperationHandlerRegistry_();
  var handler = registry[operationType];
  if (typeof handler !== "function") {
    throw new Error("Для типа операции не зарегистрирован обработчик: " + operationType);
  }
  var retryState = di3GetOperationRetryState_(operationRecord, new Date());
  if (retryState.exhausted) {
    var exhaustedMessage = "Операция достигла лимита " + di3GetOperationRecoveryPolicy_().max_attempts + " попыток и помещена в карантин. Проверь складские события и восстановление вручную.";
    di3SetOperationStatus(operationRecord.row_number, "QUARANTINED", "", exhaustedMessage);
    throw new Error(exhaustedMessage);
  }
  if (!retryState.eligible) {
    return { status: "RETRY_DEFERRED", operation_id: operationId, next_retry_at: retryState.next_retry_at, reason: retryState.reason };
  }
  var payload = di3ReadVerifiedOperationPayload_(operationRecord);
  // The attempt journal is written before any domain side effects. If this write
  // fails, the operation remains pending and its handler is not called.
  var attemptRecord = di3StartOperationAttempt_(operationRecord);
  try {
    var result = handler(operationRecord, payload);
    // The business handler must complete all required writes before this single
    // terminal transition. A failed status write leaves an idempotently resumable
    // PREPARED operation rather than falsely reporting success.
    di3SetOperationStatus(operationRecord.row_number, "COMMITTED", new Date(), "");
    // Audit-log completion is best-effort after COMMITTED: a failure here must
    // never downgrade a business operation that is already durably committed.
    try { di3FinishOperationAttempt_(attemptRecord, "COMMITTED", null); } catch (attemptAuditError) {}
    if (result && typeof result === "object" && !result.operation_id) result.operation_id = operationId;
    return result;
  } catch (error) {
    // Explicit handler dispositions take precedence. Known temporary Google
    // service failures become RETRYABLE; unknown failures remain PREPARED so
    // recovery is possible but no unsafe automatic rejection is inferred.
    var failureStatus = di3ResolveOperationFailureStatus_(error, currentStatus);
    var maxAttempts = di3GetOperationRecoveryPolicy_().max_attempts;
    if (failureStatus === "RETRYABLE" && Number(attemptRecord.values[2]) >= maxAttempts) {
      failureStatus = "QUARANTINED";
      error.di3OperationErrorClass = "MAX_ATTEMPTS_REACHED";
      error.message = String(error.message || error) + " Лимит попыток исчерпан (" + maxAttempts + "); операция помещена в карантин.";
    }
    var statusPersisted = false;
    var attemptResultStatus = "STATUS_WRITE_FAILED";
    var durableCommitConfirmed = false;
    try {
      // Re-read the durable operation state before publishing a failure status.
      // A Sheets write can persist and still surface an acknowledgement error;
      // blindly writing failureStatus here could downgrade a committed business
      // operation to PREPARED/RETRYABLE after its final COMMITTED write succeeded.
      var latestOperation = di3FindRowByFirstColumn("Operations", operationId);
      if (!latestOperation || !latestOperation.values) {
        throw new Error("Не удалось повторно прочитать операцию " + operationId + " перед фиксацией ошибки.");
      }
      var latestStatus = String(latestOperation.values[5] || "");
      if (["COMMITTED", "REJECTED", "QUARANTINED"].indexOf(latestStatus) !== -1) {
        // A terminal state is durable and takes precedence over the lost
        // acknowledgement. Never downgrade it because of a later exception.
        statusPersisted = true;
        attemptResultStatus = latestStatus;
        durableCommitConfirmed = latestStatus === "COMMITTED";
      } else {
        di3SetOperationStatus(operationRecord.row_number, failureStatus, "", di3FormatOperationError_(error));
        statusPersisted = true;
        attemptResultStatus = failureStatus;
      }
    } catch (statusError) {
      // The failure-state write can also persist before its acknowledgement is
      // lost. Re-read once to report the durable result accurately; never issue
      // another status write from this recovery path.
      try {
        var afterStatusWrite = di3FindRowByFirstColumn("Operations", operationId);
        var afterStatus = afterStatusWrite && afterStatusWrite.values
          ? String(afterStatusWrite.values[5] || "") : "";
        if (["COMMITTED", "REJECTED", "QUARANTINED"].indexOf(afterStatus) !== -1 || afterStatus === failureStatus) {
          statusPersisted = true;
          attemptResultStatus = afterStatus;
          durableCommitConfirmed = afterStatus === "COMMITTED";
        }
      } catch (verifyStatusError) {
        // Preserve the original operation error and the last visible journal state.
      }
    }
    try {
      di3FinishOperationAttempt_(attemptRecord, statusPersisted ? attemptResultStatus : "STATUS_WRITE_FAILED", error);
    } catch (attemptAuditError) {
      // Do not mask the operation error; a STARTED journal row remains visible.
    }
    if (durableCommitConfirmed) {
      // The business operation is already durably committed. Return success so
      // callers do not display a false failure and encourage duplicate retries.
      var committedResult = result && typeof result === "object" ? Object.assign({}, result) : {};
      if (!committedResult.status) committedResult.status = "COMMITTED";
      if (!committedResult.operation_id) committedResult.operation_id = operationId;
      committedResult.commit_ack_recovered = true;
      return committedResult;
    }
    throw error;
  }
}

/** Public facade for assigning an explicit disposition to a domain error. */
function di3MarkOperationErrorDisposition(error, disposition) {
  return di3MarkOperationErrorDisposition_(error, disposition);
}

function di3MarkOperationErrorDisposition_(error, disposition) {
  var target = error instanceof Error ? error : new Error(String(error));
  var value = String(disposition || "RETRYABLE").toUpperCase();
  if (["REJECTED", "RETRYABLE", "QUARANTINED"].indexOf(value) === -1) {
    throw new Error("Недопустимая disposition операции: " + value + ". Разрешены REJECTED, RETRYABLE, QUARANTINED.");
  }
  target.di3OperationDisposition = value;
  if (value === "QUARANTINED") target.di3OperationQuarantined = true;
  return target;
}

/** Public cross-module facade for locked, type-scoped prepared-operation recovery. */
function di3RecoverPreparedOperations(operationTypes) {
  return di3RecoverPreparedOperations_(operationTypes);
}

function di3RecoverPreparedOperations_(operationTypes) {
  return di3WithLock(function () {
    return di3RecoverPreparedOperationsLocked_(operationTypes);
  });
}

function di3RecoverPreparedOperationsLocked_(operationTypes) {
  var allowed = {};
  (operationTypes || []).forEach(function (type) { allowed[String(type)] = true; });
  var staleReport = di3ResolveStaleOperationAttempts_(operationTypes, new Date());
  var rows = di3ReadTableValues("Operations");
  var attemptStats = di3GetOperationAttemptStats_();
  var incompleteByOperation = Object.create(null);
  attemptStats.incomplete.forEach(function (item) { incompleteByOperation[item.operation_id] = item; });
  var operationIdCounts = Object.create(null);
  var idempotencyKeyCounts = Object.create(null);
  rows.forEach(function (row) {
    var id = String(row[0] || "");
    var key = String(row[1] || "");
    if (id) operationIdCounts[id] = (operationIdCounts[id] || 0) + 1;
    if (key) idempotencyKeyCounts[key] = (idempotencyKeyCounts[key] || 0) + 1;
  });
  var results = [];
  rows.forEach(function (row, index) {
    var operationId = String(row[0] || "");
    var idempotencyKey = String(row[1] || "");
    var type = String(row[2] || "");
    var status = String(row[5] || "");
    if (!allowed[type] || DI3_OPERATION_PENDING_STATUSES.indexOf(status) === -1) return;
    if (!operationId || operationIdCounts[operationId] !== 1) {
      results.push({ operation_id: operationId, status: "BLOCKED", operation_status: status,
        reason: operationId ? "DUPLICATE_OPERATION_ID" : "MISSING_OPERATION_ID" });
      return;
    }
    if (!idempotencyKey || idempotencyKeyCounts[idempotencyKey] !== 1) {
      results.push({ operation_id: operationId, status: "BLOCKED", operation_status: status,
        reason: idempotencyKey ? "DUPLICATE_IDEMPOTENCY_KEY" : "MISSING_IDEMPOTENCY_KEY" });
      return;
    }
    if (incompleteByOperation[operationId]) {
      results.push({ operation_id: operationId, status: "WAITING_FOR_STALE_ATTEMPT",
        operation_status: status, attempt_id: incompleteByOperation[operationId].attempt_id,
        reason: "INCOMPLETE_ATTEMPT_NOT_STALE" });
      return;
    }
    var record = di3BuildOperationRecord_(index + 2, row);
    try {
      results.push(di3ExecutePreparedOperation_(record));
    } catch (error) {
      var latest = di3GetSheetOrThrow("Operations").getRange(index + 2, 6, 1, 1).getValue();
      results.push({
        operation_id: operationId,
        status: String(latest) === "QUARANTINED" ? "BLOCKED" : (String(latest) === "RETRYABLE" ? "RETRYABLE" : "FAILED"),
        operation_status: String(latest),
        error_class: di3GetOperationErrorClass_(error),
        error: error && error.message ? error.message : String(error)
      });
    }
  });
  return {
    recovered: results.filter(function (result) {
      return result.status === "COMMITTED" || result.status === "CREATED";
    }).length,
    stale_attempts: staleReport,
    results: results
  };
}

/** Manually release a quarantined operation only after explicit reconciliation by the owner. */
function di3RequeueQuarantinedOperation(operationId, confirmation, reason) {
  return di3WithLock(function () {
    var id = String(operationId || "").trim();
    var why = di3NormalizeText(reason);
    if (!id) throw new Error("Укажи operation_id операции.");
    if (String(confirmation || "") !== "RESUME_AFTER_RECONCILIATION") {
      throw new Error("Для ручного снятия карантина требуется confirmation=RESUME_AFTER_RECONCILIATION.");
    }
    if (!why || why.length < 20) throw new Error("Укажи подробную причину сверки (не менее 20 символов).");

    var operationMatches = di3ReadRowsByColumnValues("Operations", 0, [id]);
    if (!operationMatches || operationMatches.length !== 1) {
      throw new Error("Нельзя снять карантин: для operation_id " + id + " найдено строк Operations: " + (operationMatches ? operationMatches.length : 0) + ". Требуется ровно одна запись.");
    }
    var record = operationMatches[0];
    var status = String(record.values[5] || "");
    if (status !== "QUARANTINED") throw new Error("Ручное снятие карантина допустимо только для QUARANTINED; текущий статус: " + status);
    var registry = di3GetOperationHandlerRegistry_();
    if (typeof registry[String(record.values[2] || "")] !== "function") throw new Error("Для этой операции нет зарегистрированного обработчика восстановления.");

    var attempts = di3GetOperationAttemptRows_(id);
    var seenAttemptIds = Object.create(null);
    attempts.forEach(function (item) {
      var attemptId = String(item.values[0] || "");
      if (!attemptId || seenAttemptIds[attemptId]) {
        throw new Error("Нельзя снять карантин: журнал OperationAttempts содержит пустой или повторный attempt_id.");
      }
      seenAttemptIds[attemptId] = true;
    });
    if (attempts.some(function (item) { return !item.values[7] || String(item.values[8]) === "STARTED"; })) {
      throw new Error("Нельзя снимать карантин: есть незавершённая попытка. Сначала дождись stale timeout и запусти recovery.");
    }

    // Re-verify immutable recovery payload before changing state.
    di3ReadVerifiedOperationPayload_(record);
    var now = new Date();
    var actor = "";
    try { actor = di3GetActorEmail(); } catch (ignoreActor) {}
    var reviewId = di3MakeUuid();
    var existingReviewIds = di3ReadRowsByColumnValues("OperationAttempts", 0, [reviewId]);
    if (existingReviewIds && existingReviewIds.length) {
      throw new Error("Нельзя снять карантин: сгенерированный review_id уже существует в OperationAttempts.");
    }
    var auditMessage = "Manual quarantine release by " + (actor || "unknown actor") + ": " + why;
    // A review row is separate from execution attempts (attempt_number=0) and
    // starts a new bounded retry epoch without deleting earlier attempts.
    var reviewValues = [reviewId, id, 0, String(record.values[2] || ""),
      "QUARANTINED", "MANUAL_REOPEN", now, now, "REQUEUE_REQUESTED", "MANUAL_REVIEW", auditMessage, actor];
    di3AppendTableRows("OperationAttempts", [reviewValues]);
    var persistedReviews = di3ReadRowsByColumnValues("OperationAttempts", 0, [reviewId]);
    if (!persistedReviews || persistedReviews.length !== 1) {
      throw new Error("Не удалось однозначно подтвердить запись ручной сверки OperationAttempts для " + id + ". Статус операции не изменён.");
    }
    var persistedReviewValues = persistedReviews[0].values || persistedReviews[0];
    di3AssertOperationJournalValues_(persistedReviewValues, reviewValues, "OperationAttempts manual review " + reviewId);

    di3SetOperationStatus(record.row_number, "RETRYABLE", "", auditMessage);
    return { status: "REQUEUED", operation_id: id, review_id: reviewId, reason: why, actor: actor };
  });
}
function di3PromptRequeueQuarantinedOperation() {
  var ui = SpreadsheetApp.getUi();
  var idPrompt = ui.prompt("Снятие карантина", "Введи operation_id после ручной сверки складских документов и событий.", ui.ButtonSet.OK_CANCEL);
  if (idPrompt.getSelectedButton() !== ui.Button.OK) return { status: "CANCELLED" };
  var reasonPrompt = ui.prompt("Причина снятия карантина", "Опиши, какие Ledger/Details/Lots/Allocations и документ были сверены (не менее 20 символов).", ui.ButtonSet.OK_CANCEL);
  if (reasonPrompt.getSelectedButton() !== ui.Button.OK) return { status: "CANCELLED" };
  return di3RequeueQuarantinedOperation(idPrompt.getResponseText(), "RESUME_AFTER_RECONCILIATION", reasonPrompt.getResponseText());
}

function di3FindUnregisteredPendingOperations_() {
  var registry = di3GetOperationHandlerRegistry_();
  return di3ReadTableValues("Operations").reduce(function (result, row, index) {
    var status = String(row[5] || "");
    var type = String(row[2] || "");
    if (DI3_OPERATION_PENDING_STATUSES.indexOf(status) !== -1 && typeof registry[type] !== "function") {
      result.push({
        row_number: index + 2,
        operation_id: String(row[0]),
        operation_type: type,
        status: status,
        reason: "NO_RESUME_HANDLER"
      });
    }
    return result;
  }, []);
}


/** Read-only inventory of recoverable, quarantined, rejected and unsupported operations. */
/** Public cross-module facade for the read-only operation recovery inventory. */
function di3GetOperationRecoveryReport() {
  return di3GetOperationRecoveryReport_();
}

function di3GetOperationRecoveryReport_() {
  var rows = di3ReadTableValues("Operations");
  var registry = di3GetOperationHandlerRegistry_();
  var attemptStats = di3GetOperationAttemptStats_();
  var recoverable = [], quarantined = [], rejected = [], unsupported = [], other = [];
  rows.forEach(function (row, index) {
    var status = String(row[5] || "");
    var type = String(row[2] || "");
    if (!row[0]) return;
    var operationId = String(row[0]);
    var attempts = attemptStats.by_operation_id[operationId] || { attempt_count: 0, manual_reopen_count: 0, last_attempt: null };
    var retryState = status === "RETRYABLE" ? di3GetOperationRetryState_(di3BuildOperationRecord_(index + 2, row), new Date()) : { eligible: status === "PREPARED", next_retry_at: null, reason: status === "PREPARED" ? "PREPARED" : "NOT_PENDING" };
    var incompleteAttempt = attemptStats.incomplete.filter(function (attempt) { return attempt.operation_id === operationId; })[0] || null;
    var item = {
      row_number: index + 2,
      operation_id: operationId,
      operation_type: type,
      document_type: String(row[3] || ""),
      document_id: String(row[4] || ""),
      status: status,
      error: String(row[9] || ""),
      handler_available: typeof registry[type] === "function",
      attempt_count: attempts.attempt_count,
      manual_reopen_count: attempts.manual_reopen_count || 0,
      last_attempt: attempts.last_attempt,
      retry_ready: retryState.eligible,
      next_retry_at: retryState.next_retry_at || null,
      retry_reason: retryState.reason || "",
      incomplete_attempt: incompleteAttempt
    };
    if (status === "PREPARED" || status === "RETRYABLE") {
      recoverable.push(item);
      if (!item.handler_available) unsupported.push(Object.assign({}, item, { reason: "NO_RESUME_HANDLER" }));
    } else if (status === "QUARANTINED") quarantined.push(item);
    else if (status === "REJECTED") rejected.push(item);
    else if (status && status !== "COMMITTED") other.push(item);
  });
  return {
    recoverable: recoverable,
    quarantined: quarantined,
    rejected: rejected,
    unsupported: unsupported,
    other_nonterminal: other,
    incomplete_attempts: attemptStats.incomplete,
    manual_reviews: attemptStats.manual_reviews,
    counts: {
      recoverable: recoverable.length,
      quarantined: quarantined.length,
      rejected: rejected.length,
      unsupported: unsupported.length,
      other_nonterminal: other.length,
      incomplete_attempts: attemptStats.incomplete.length,
      manual_reviews: attemptStats.manual_reviews.length
    }
  };
}

/** Menu action: log operation details and show a compact status summary. */
function di3ShowOperationRecoveryReport() {
  var report = di3GetOperationRecoveryReport_();
  if (typeof Logger !== "undefined" && Logger && typeof Logger.log === "function") {
    Logger.log(JSON.stringify(report, null, 2));
  }
  var message = "К восстановлению: " + report.counts.recoverable +
    " · Карантин: " + report.counts.quarantined +
    " · Без обработчика: " + report.counts.unsupported +
    " · Отклонено: " + report.counts.rejected +
    " · Незавершённых попыток: " + report.counts.incomplete_attempts +
    " · Ручных снятий карантина: " + report.counts.manual_reviews +
    ". Подробности — в журнале выполнения.";
  try { di3GetSpreadsheet().toast(message, "Состояние операций", 10); } catch (ignoreToast) {}
  return report;
}
