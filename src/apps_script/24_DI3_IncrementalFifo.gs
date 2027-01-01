/** Dots Inventory v3 — incremental FIFO state, product-scoped replay and allocation compaction. */
var DI3_FIFO_STATE_VERSION = "4";


/** Return matching repository rows tagged with their physical sheet row number. */
function di3ReadTaggedRowsByColumnValue_(sheetName, columnIndexZeroBased, value) {
  return di3ReadRowsByColumnValue(sheetName, columnIndexZeroBased, value).map(function (match) {
    var row = match.values;
    row._di3RowNumber = Number(match.row_number);
    return row;
  });
}

/** Return matching rows for several keys, retaining physical sheet row numbers. */
function di3ReadTaggedRowsByColumnValues_(sheetName, columnIndexZeroBased, values) {
  return di3ReadRowsByColumnValues(sheetName, columnIndexZeroBased, values).map(function (match) {
    var row = match.values;
    row._di3RowNumber = Number(match.row_number);
    return row;
  });
}

/** Public read-only facade for validating and indexing immutable StockLedger sequences. */
function di3GetLedgerSequenceIndex() {
  return di3ReadLedgerSequenceIndex_();
}

/** Validate immutable ledger sequences and retain physical row locations only for reads. */
function di3ReadLedgerSequenceIndex_() {
  var sequenceIndex = DI3_TABLE_SCHEMAS.StockLedger.indexOf("ledger_sequence");
  if (sequenceIndex < 0) throw new Error("StockLedger schema has no ledger_sequence column.");
  var sheet = di3GetSheetOrThrow("StockLedger");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { max_sequence: 0, rows: [], movement_count: 0 };
  var count = lastRow - 1;
  var movementIds = sheet.getRange(2, 1, count, 1).getValues();
  var productIds = sheet.getRange(2, 4, count, 1).getValues();
  var sequences = sheet.getRange(2, sequenceIndex + 1, count, 1).getValues();
  var seen = Object.create(null), rows = [], maxSequence = 0, movementCount = 0;
  for (var i = 0; i < count; i++) {
    var movementId = String(movementIds[i][0] == null ? "" : movementIds[i][0]).trim();
    var productId = String(productIds[i][0] == null ? "" : productIds[i][0]).trim();
    var raw = sequences[i][0], blankSequence = raw === "" || raw == null;
    if (!movementId && !productId && blankSequence) continue;
    if (!movementId) throw new Error("StockLedger: заполненная строка без movement_id (строка " + (i + 2) + ").");
    if (!productId) throw new Error("StockLedger: пустой product_id у движения " + movementId + " (строка " + (i + 2) + ").");
    if (blankSequence) throw new Error("StockLedger: отсутствует ledger_sequence у движения " + movementId + " (строка " + (i + 2) + ").");
    var sequence = Number(raw);
    if (!Number.isSafeInteger(sequence) || sequence <= 0) throw new Error("StockLedger: ledger_sequence должен быть положительным целым числом у движения " + movementId + ".");
    if (Object.prototype.hasOwnProperty.call(seen, String(sequence))) {
      throw new Error("StockLedger: повторяется ledger_sequence " + sequence + " у движений " + seen[String(sequence)] + " и " + movementId + ".");
    }
    seen[String(sequence)] = movementId;
    rows.push({ row_number: i + 2, movement_id: movementId, product_id: productId, sequence: sequence });
    maxSequence = Math.max(maxSequence, sequence);
    movementCount++;
  }
  return { max_sequence: maxSequence, rows: rows, movement_count: movementCount };
}

/** Allocate a unique sequence block while the caller owns the ScriptLock. */
function di3AllocateLedgerSequenceBlock_(count) {
  count = Number(count);
  if (!Number.isInteger(count) || count < 1) throw new Error("Для выделения ledger sequence требуется положительное целое количество.");
  if (typeof DI3_SCRIPT_LOCK_DEPTH_ !== "number" || DI3_SCRIPT_LOCK_DEPTH_ < 1) throw new Error("ledger_sequence можно выделять только внутри ScriptLock.");
  di3AssertNoPendingFifoRuns_();
  var index = di3ReadLedgerSequenceIndex_();
  if (index.max_sequence + count > Number.MAX_SAFE_INTEGER) throw new Error("Исчерпан диапазон безопасных целых чисел для ledger_sequence.");
  var sequences = [];
  for (var i = 1; i <= count; i++) sequences.push(index.max_sequence + i);
  return sequences;
}

/** Store sequence identities in the immutable operation payload before ledger append. */
/** Public cross-module facade for assigning immutable ledger sequence blocks. Caller must already own ScriptLock. */
function di3AssignLedgerSequencesToLines(lines) {
  return di3AssignLedgerSequencesToLines_(lines);
}

function di3AssignLedgerSequencesToLines_(lines) {
  if (!Array.isArray(lines) || !lines.length) throw new Error("Не переданы строки для назначения ledger_sequence.");
  var sequences = di3AllocateLedgerSequenceBlock_(lines.length);
  lines.forEach(function (line, index) { line.ledger_sequence = sequences[index]; });
  return sequences;
}

/** Fail before a domain handler appends an event whose immutable sequence is absent or invalid. */
/** Public cross-module facade for validating immutable ledger sequence values. */
function di3RequireLedgerSequence(value, movementId) {
  return di3RequireLedgerSequence_(value, movementId);
}

function di3RequireLedgerSequence_(value, movementId) {
  var sequence = Number(value);
  if (!Number.isSafeInteger(sequence) || sequence <= 0) {
    throw new Error("Для складского движения " + String(movementId || "") + " отсутствует корректный ledger_sequence.");
  }
  return sequence;
}

/** Read full rows only for events whose immutable sequence exceeds the committed cursor. */
function di3ReadFifoLedgerTail_(cursor, sequenceIndex) {
  cursor = Number(cursor);
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new Error("Некорректный FIFO ledger sequence cursor.");
  var index = sequenceIndex || di3ReadLedgerSequenceIndex_();
  var selected = index.rows.filter(function (item) { return item.sequence > cursor; })
    .sort(function (a, b) { return a.row_number - b.row_number; });
  if (!selected.length) return [];
  var sheet = di3GetSheetOrThrow("StockLedger"), width = DI3_TABLE_SCHEMAS.StockLedger.length;
  var selectedByRow = Object.create(null);
  selected.forEach(function (item) { selectedByRow[String(item.row_number)] = item; });
  var rows = [], groupStart = selected[0].row_number, groupEnd = groupStart;
  function flushGroup_() {
    var block = sheet.getRange(groupStart, 1, groupEnd - groupStart + 1, width).getValues();
    block.forEach(function (row, offset) {
      var rowNumber = groupStart + offset;
      var expected = selectedByRow[String(rowNumber)];
      if (!expected || String(row[0]) !== expected.movement_id ||
          String(row[3]) !== expected.product_id || Number(row[12]) !== expected.sequence) {
        throw new Error("StockLedger изменился во время чтения FIFO tail (строка " + rowNumber + "). Повтори операцию после завершения сортировки или редактирования журнала.");
      }
      row._di3RowNumber = rowNumber;
      rows.push(row);
    });
  }
  for (var i = 1; i < selected.length; i++) {
    var rowNumber = selected[i].row_number;
    if (rowNumber === groupEnd + 1) groupEnd = rowNumber;
    else { flushGroup_(); groupStart = rowNumber; groupEnd = rowNumber; }
  }
  flushGroup_();
  rows.sort(function (a, b) { return Number(a[12]) - Number(b[12]); });
  return rows;
}


/** Public cross-module facade for building validated, deterministically ordered product FIFO events. */
function di3BuildFifoEventsForProduct(productId, ledgerRows, detailRows, lotRows) {
  return di3GetFifoEventsForProduct_(productId, ledgerRows, detailRows, lotRows);
}

function di3GetFifoEventsForProduct_(productId, ledgerRows, detailRows, lotRows) {
  var detailByMovement = {};
  (detailRows || []).forEach(function (row) {
    detailByMovement[String(row[0])] = row;
  });
  var lotByMovement = {};
  (lotRows || []).forEach(function (row) {
    if (String(row[1]) === String(productId)) lotByMovement[String(row[2])] = row;
  });
  var events = [];
  (ledgerRows || []).forEach(function (row, index) {
    if (String(row[3]) !== String(productId)) return;
    var detail = detailByMovement[String(row[0])];
    if (!detail) throw new Error("Для движения " + row[0] + " отсутствует StockMovementDetails.");
    var delta = Number(row[6]);
    if (!Number.isFinite(delta) || delta === 0) throw new Error("Некорректное количество у движения " + row[0] + ".");
    var type = String(detail[2]);
    if ((type === "IN" && delta <= 0) || (type === "OUT" && delta >= 0) || ["IN", "OUT"].indexOf(type) === -1) {
      throw new Error("Неверный тип или знак движения " + row[0] + ".");
    }
    var event = {
      movement_id: String(row[0]), fifo_order_movement_id: String(row._di3FifoOrderMovementId || row[0]),
      product_id: String(productId), movement_type: type,
      quantity: Math.abs(delta), effective_at: di3ToDate(row[7], "StockLedger.effective_at"),
      recorded_at: di3ToDate(row[8], "StockLedger.recorded_at"), row_number: Number(row._di3RowNumber || index + 2)
    };
    if (type === "IN") {
      var lot = lotByMovement[event.movement_id];
      if (!lot) throw new Error("Для прихода " + event.movement_id + " отсутствует FIFO-партия.");
      if (Number(lot[8]) !== event.quantity) throw new Error("Количество партии не совпадает с приходом " + event.movement_id + ".");
      event.lot = lot;
    }
    events.push(event);
  });
  events.sort(di3FifoEventCompare);
  return events;
}

function di3BuildProductFifoReplayPlan_(productId, ledgerRows, detailRows, lotRows) {
  var filteredLedger = (ledgerRows || []).filter(function (row) { return String(row[3]) === String(productId); });
  var movementIds = {};
  filteredLedger.forEach(function (row) { movementIds[String(row[0])] = true; });
  var filteredDetails = (detailRows || []).filter(function (row) { return movementIds[String(row[0])]; });
  var filteredLots = (lotRows || []).filter(function (row) { return String(row[1]) === String(productId); });
  return di3BuildFifoReplayPlan(filteredLedger, filteredDetails, filteredLots, null);
}

function di3BuildFifoAllocationRows_(runId, allocations, replayId) {
  return (allocations || []).map(function (allocation, index) {
    var allocationId = replayId
      ? "F06:" + String(replayId) + ":" + String(index + 1).padStart(6, "0")
      : di3MakeUuid();
    return [
      allocationId, runId, allocation.movement_id, allocation.lot_id,
      allocation.product_id, allocation.allocation_type, allocation.quantity,
      allocation.unit_cost == null ? "" : allocation.unit_cost,
      allocation.cost_status,
      allocation.allocated_cost == null ? "" : allocation.allocated_cost,
      allocation.effective_at, allocation.recorded_at, "",
      allocation.allocated_cost_minor == null ? "" : allocation.allocated_cost_minor
    ];
  });
}

function di3UpdateLotRemainingRows_(lotRows, remainingByLotId) {
  var updates = [];
  (lotRows || []).forEach(function (row, index) {
    var lotId = String(row[0]);
    if (!Object.prototype.hasOwnProperty.call(remainingByLotId, lotId)) return;
    var remaining = Number(remainingByLotId[lotId]);
    if (!Number.isFinite(remaining) || remaining < 0) throw new Error("Некорректный остаток партии " + lotId + ".");
    var values = row.slice();
    values[13] = remaining;
    if (row[13] === "" || row[13] == null || Number(row[13]) !== remaining) {
      updates.push({ row_number: Number(row._di3RowNumber || index + 2), values: values });
    }
  });
  if (updates.length) di3ApplyContiguousRowUpdates("StockLots", updates);
  (lotRows || []).forEach(function (row) {
    var lotId = String(row[0]);
    if (Object.prototype.hasOwnProperty.call(remainingByLotId, lotId)) row[13] = Number(remainingByLotId[lotId]);
  });
  return updates.length;
}

function di3DeleteStockAllocationRows_(predicate, productId) {
  var sheet = di3GetSheetOrThrow("StockAllocations");
  var rows = productId
    ? di3ReadTaggedRowsByColumnValue_("StockAllocations", 4, productId)
    : di3ReadTableValues("StockAllocations");
  var rowNumbers = [];
  rows.forEach(function (row, index) {
    if (predicate(row)) rowNumbers.push(Number(row._di3RowNumber || index + 2));
  });
  if (!rowNumbers.length) return 0;
  // Delete contiguous blocks from bottom to top so row numbers remain stable.
  var blocks = [];
  rowNumbers.sort(function (a, b) { return a - b; }).forEach(function (rowNumber) {
    var last = blocks.length ? blocks[blocks.length - 1] : null;
    if (last && rowNumber === last.start + last.count) last.count++;
    else blocks.push({ start: rowNumber, count: 1 });
  });
  for (var i = blocks.length - 1; i >= 0; i--) sheet.deleteRows(blocks[i].start, blocks[i].count);
  return rowNumbers.length;
}

function di3SetAllLotRemainingFromReplay_(lotRows, replayPlan) {
  var remaining = {};
  (replayPlan.remaining_lots || []).forEach(function (lot) { remaining[String(lot.lot_id)] = Number(lot.remaining_quantity); });
  (lotRows || []).forEach(function (row) {
    if (!Object.prototype.hasOwnProperty.call(remaining, String(row[0]))) remaining[String(row[0])] = Number(row[8]);
  });
  return di3UpdateLotRemainingRows_(lotRows, remaining);
}


/** Pure selector for an interrupted FIFO run; ambiguous or changed identity fails closed. */
function di3SelectReusableFifoRun_(candidateRows, options) {
  options = options || {};
  var operationId = String(options.operation_id || "");
  var scopeType = String(options.scope_type || (options.full_replay ? "FULL" : "PRODUCT_SET"));
  var scopeJson = String(options.scope_json || "[]");
  var inputFingerprint = String(options.input_fingerprint || "");
  var pending = (candidateRows || []).filter(function (match) {
    var row = match.values || match;
    var status = String(row[2] || "");
    if (status !== "PREPARED" && status !== "FAILED") return false;
    if (operationId) return String(row[10] || "") === operationId;
    return !String(row[10] || "") && String(row[12] || "") === scopeType;
  });
  if (!pending.length) return null;
  if (pending.length !== 1) throw new Error("Найдено несколько незавершённых FIFO run для одной операции/области. Автоматическое продолжение запрещено.");
  var match = pending[0], row = match.values || match;
  // A non-operation incremental run can also be interrupted after its
  // product watermark/cursor advanced. With the one-pending-run invariant,
  // the unique matching PRODUCT_SET run is safe to resume on an empty tail.
  var emptyTailResume = !!options.allow_resume_empty_tail &&
    scopeType === "PRODUCT_SET" && scopeJson === "[]";
  if (String(row[12] || "") !== scopeType || String(row[13] || "") !== scopeJson ||
      String(row[14] || "") !== inputFingerprint) {
    if (!emptyTailResume || String(row[12] || "") !== "PRODUCT_SET") {
      throw new Error("Незавершённый FIFO run имеет другой scope или input fingerprint. Новое исполнение заблокировано до сверки.");
    }
  }
  return {
    run_id: String(row[0]), run_sequence: Number(row[1]), row_number: Number(match.row_number || 0), created_at: row[4],
    operation_id: String(row[10] || ""), replay_id: String(row[11] || ""),
    scope_type: String(row[12] || ""), scope_json: String(row[13] || ""),
    input_fingerprint: String(row[14] || ""), status: String(row[2] || ""),
    resumed_after_cursor_advance: emptyTailResume
  };
}

function di3GetPendingFifoRunForOperation_(operationId) {
  if (!operationId) return null;
  var matches = di3ReadRowsByColumnValue("FifoAllocationRuns", 10, operationId)
    .filter(function (match) {
      var status = String(match.values[2] || "");
      return status === "PREPARED" || status === "FAILED";
    });
  if (matches.length > 1) throw new Error("Для операции найдено несколько незавершённых FIFO run: " + operationId + ".");
  if (!matches.length) return null;
  var row = matches[0].values;
  return {
    run_id: String(row[0]), status: String(row[2]), scope_type: String(row[12] || ""),
    scope_json: String(row[13] || ""), input_fingerprint: String(row[14] || "")
  };
}

function di3AssertNoConflictingPendingFifoRuns_(reusableRunId) {
  var sheet = di3GetSheetOrThrow("FifoAllocationRuns");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return true;
  var count = lastRow - 1;
  var runIds = sheet.getRange(2, 1, count, 1).getValues();
  var statuses = sheet.getRange(2, 3, count, 1).getValues();
  var conflicts = [];
  for (var i = 0; i < count; i++) {
    var status = String(statuses[i][0] || "");
    var runId = String(runIds[i][0] || "");
    if ((status === "PREPARED" || status === "FAILED") && runId !== String(reusableRunId || "")) conflicts.push(runId);
  }
  if (conflicts.length) {
    throw new Error("Обнаружен другой незавершённый FIFO run (" + conflicts.join(", ") +
      "). Сначала восстанови именно его; параллельный full/product replay запрещён.");
  }
  return true;
}

/** Stable SHA-256 fingerprint for replay inputs and projection snapshots. */


/** Fingerprint immutable replay inputs; mutable StockLots.remaining_quantity is excluded. */
function di3BuildFifoReplayInputFingerprint_(productId, ledgerRows, detailRows, lotRows) {
  var scopedLedger = (ledgerRows || []).filter(function (row) {
    return productId == null || String(row[3]) === String(productId);
  }).slice().sort(function (a, b) { return Number(a[12]) - Number(b[12]); });
  var movementIds = Object.create(null);
  scopedLedger.forEach(function (row) { movementIds[String(row[0])] = true; });
  var scopedDetails = (detailRows || []).filter(function (row) {
    return Object.prototype.hasOwnProperty.call(movementIds, String(row[0]));
  }).slice().sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
  var scopedLots = (lotRows || []).filter(function (row) {
    return productId == null || String(row[1]) === String(productId);
  }).map(function (row) {
    return row.slice(0, 13).concat(row.slice(14));
  }).sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
  return di3BuildFifoFingerprint({
    product_id: productId == null ? "FULL" : String(productId),
    ledger: scopedLedger,
    details: scopedDetails,
    lots: scopedLots
  });
}

/** Public cross-module facade for the stable active-allocation snapshot fingerprint. */
function di3BuildFifoAllocationSnapshotFingerprint(allocationRows) {
  return di3BuildFifoAllocationSnapshotFingerprint_(allocationRows);
}

function di3BuildFifoAllocationSnapshotFingerprint_(allocationRows) {
  var stableRows = (allocationRows || []).map(function (row) { return row.slice(0, 14); })
    .sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
  return di3BuildFifoFingerprint(stableRows);
}

/** Public cross-module facade for the stable FIFO lot-cache snapshot projection. */
function di3BuildFifoLotCacheSnapshot(lotRows, remainingByLotId, productId) {
  return di3BuildFifoLotCacheSnapshot_(lotRows, remainingByLotId, productId);
}

function di3BuildFifoLotCacheSnapshot_(lotRows, remainingByLotId, productId) {
  return (lotRows || []).filter(function (row) {
    return productId == null || String(row[1]) === String(productId);
  }).map(function (row) {
    var lotId = String(row[0]);
    var remaining = remainingByLotId && Object.prototype.hasOwnProperty.call(remainingByLotId, lotId)
      ? remainingByLotId[lotId] : row[13];
    return [lotId, String(row[1]), remaining];
  }).sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
}

function di3AppendFifoArchiveRowsIdempotently_(tableName, rows) {
  if (!rows || !rows.length) return 0;
  var ids = rows.map(function (row) { return String(row[0]); });
  var expectedIds = Object.create(null);
  ids.forEach(function (id) {
    if (!id || expectedIds[id]) throw new Error(tableName + ": duplicate or blank expected archive_row_id " + id + ".");
    expectedIds[id] = true;
  });
  var existing = di3ReadRowsByColumnValues(tableName, 0, ids);
  var existingById = Object.create(null);
  existing.forEach(function (match) {
    var id = String(match.values[0]);
    if (existingById[id]) throw di3FifoReplayIntegrityError_(tableName + ": duplicate archive_row_id " + id + ".");
    existingById[id] = match.values;
  });
  var missing = [];
  rows.forEach(function (row) {
    var id = String(row[0]), saved = existingById[id];
    if (!saved) { missing.push(row); return; }
    if (di3BuildFifoFingerprint(saved) !== di3BuildFifoFingerprint(row)) {
      throw di3FifoReplayIntegrityError_(tableName + ": archive row content mismatch for " + id + ".");
    }
  });
  di3AppendTableRows(tableName, missing);
  return missing.length;
}

function di3FifoReplayIntegrityError_(message) {
  var error = new Error(message);
  error.di3FifoReplayIntegrity = true;
  return error;
}

function di3GetLatestFifoReplayEvent_(replayId) {
  var matches = di3ReadRowsByColumnValue("FifoReplayEvents", 1, replayId);
  if (!matches.length) return null;
  matches.forEach(function (match) {
    var sequence = Number(match.values[2]);
    if (!Number.isSafeInteger(sequence) || sequence <= 0) {
      throw di3FifoReplayIntegrityError_("FifoReplayEvents: invalid event_sequence for replay " + replayId + ".");
    }
  });
  matches.sort(function (a, b) { return Number(a.values[2]) - Number(b.values[2]); });
  for (var i = 1; i < matches.length; i++) {
    if (Number(matches[i - 1].values[2]) === Number(matches[i].values[2])) {
      throw di3FifoReplayIntegrityError_("FifoReplayEvents: duplicate event_sequence for replay " + replayId + ".");
    }
  }
  return matches[matches.length - 1];
}

function di3AppendFifoReplayEvent_(context, eventType, fingerprints, details) {
  var latest = di3GetLatestFifoReplayEvent_(context.replay_id);
  if (latest) {
    var latestRow = latest.values;
    if (String(latestRow[8]) !== String(context.input_fingerprint) ||
        String(latestRow[9]) !== String(fingerprints.source_allocations) ||
        String(latestRow[10]) !== String(fingerprints.target_allocations) ||
        String(latestRow[11]) !== String(fingerprints.source_lots) ||
        String(latestRow[12]) !== String(fingerprints.target_lots)) {
      throw di3FifoReplayIntegrityError_("FIFO replay " + context.replay_id + " уже существует с другими fingerprint-значениями.");
    }
    if (String(latestRow[3]) === eventType || String(latestRow[3]) === "COMMITTED") return latest;
    var manualQuarantineResolution = String(latestRow[3]) === "QUARANTINED" && eventType === "MANUALLY_RESOLVED";
    if (String(latestRow[3]) !== "PREPARED" && !manualQuarantineResolution) {
      throw di3FifoReplayIntegrityError_("FIFO replay " + context.replay_id + " находится в терминальном состоянии " + latestRow[3] + ".");
    }
  }
  var eventSequence = latest ? Number(latest.values[2]) + 1 : 1;
  var row = [
    di3MakeUuid(), context.replay_id, eventSequence, eventType,
    context.fifo_run_id, context.operation_id || "", context.scope_type,
    context.scope_json, context.input_fingerprint,
    fingerprints.source_allocations, fingerprints.target_allocations,
    fingerprints.source_lots, fingerprints.target_lots,
    new Date(), JSON.stringify(details || {})
  ];
  di3AppendTableRows("FifoReplayEvents", [row]);
  var verified = di3GetLatestFifoReplayEvent_(context.replay_id);
  if (!verified || Number(verified.values[2]) !== eventSequence ||
      String(verified.values[3]) !== eventType ||
      di3BuildFifoFingerprint(verified.values) !== di3BuildFifoFingerprint(row)) {
    throw di3FifoReplayIntegrityError_("FifoReplayEvents: не удалось подтвердить сохранение события " +
      eventType + " для replay " + context.replay_id + ".");
  }
  return { row_number: verified.row_number || di3GetSheetOrThrow("FifoReplayEvents").getLastRow(), values: verified.values };
}

/**
 * Release a quarantined FIFO replay only after an owner has reconciled the
 * ledger, movement details, lots, active allocations, product states,
 * sequence cursor and affected order snapshots. This appends an audit event;
 * it never edits business projections. A linked quarantined operation is
 * requeued into a new retry epoch after the FIFO run is released.
 */
function di3ResolveQuarantinedFifoReplay(replayId, confirmation, reason) {
  var id = String(replayId || "").trim();
  var why = di3NormalizeText(reason);
  if (!id) throw new Error("Укажи replay_id FIFO.");
  if (String(confirmation || "") !== "RESOLVE_AFTER_MANUAL_RECONCILIATION") {
    throw new Error("Для разрешения FIFO quarantine требуется точное подтверждение RESOLVE_AFTER_MANUAL_RECONCILIATION.");
  }
  if (!why || why.length < 30) {
    throw new Error("Опиши ручную сверку не менее чем в 30 символах.");
  }

  var result = di3WithLock(function () {
    var latest = di3GetLatestFifoReplayEvent_(id);
    if (!latest || String(latest.values[3]) !== "QUARANTINED") {
      throw new Error("Разрешить можно только replay с последним событием QUARANTINED.");
    }
    var event = latest.values;
    var runId = String(event[4] || "");
    var runMatches = di3ReadRowsByColumnValue("FifoAllocationRuns", 0, runId);
    if (runMatches.length !== 1) throw new Error("Не удалось однозначно найти исходный FIFO run.");
    var runRecord = runMatches[0];
    if (String(runRecord.values[2]) !== "FAILED") {
      throw new Error("Исходный FIFO run должен иметь статус FAILED; фактический статус: " + runRecord.values[2]);
    }
    if (String(runRecord.values[10] || "") !== String(event[5] || "")) {
      throw di3FifoReplayIntegrityError_("operation_id в FIFO run не совпадает с карантинным replay event.");
    }

    // Verify that the immutable source archive itself is intact before
    // accepting an operator's reconciliation attestation.
    var archive = di3ReadFifoReplayArchiveSnapshots_(id);
    var sourceAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(archive.allocation_rows);
    var sourceLotSnapshot = archive.lot_archive_rows.map(function (row) {
      return [String(row[2]), String(row[3]), row[4]];
    });
    sourceLotSnapshot.sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
    var sourceLotFingerprint = di3BuildFifoFingerprint(sourceLotSnapshot);
    if (sourceAllocationFingerprint !== String(event[9]) || sourceLotFingerprint !== String(event[11])) {
      throw di3FifoReplayIntegrityError_("FIFO archive snapshots do not match the quarantined replay fingerprints.");
    }

    var operationId = String(event[5] || "");
    var operationStatus = "";
    var operationRecord = null;
    if (operationId) {
      operationRecord = di3FindRowByFirstColumn("Operations", operationId);
      if (!operationRecord) throw new Error("Связанная операция не найдена: " + operationId);
      operationStatus = String(operationRecord.values[5] || "");
      var attempts = di3GetOperationAttemptRows(operationId);
      if (attempts.some(function (item) {
        return !item.values[7] || String(item.values[8]) === "STARTED";
      })) {
        throw new Error("Нельзя разрешить FIFO quarantine: у связанной операции есть незавершённая попытка.");
      }
      if (operationStatus === "QUARANTINED") {
        if (!di3HasOperationHandler(operationRecord.values[2])) {
          throw new Error("Для связанной операции нет зарегистрированного обработчика восстановления.");
        }
        di3ReadVerifiedOperationPayload(operationRecord);
      } else if (["COMMITTED", "RETRYABLE", "PREPARED", "REJECTED"].indexOf(operationStatus) < 0) {
        throw new Error("Неизвестный статус связанной операции: " + operationStatus);
      }
    }

    var actor = "";
    try { actor = typeof di3GetActorEmail === "function" ? di3GetActorEmail() : ""; } catch (ignoreActor) {}
    var fingerprints = {
      source_allocations: String(event[9]), target_allocations: String(event[10]),
      source_lots: String(event[11]), target_lots: String(event[12])
    };
    var context = {
      replay_id: id, fifo_run_id: runId, operation_id: operationId,
      scope_type: String(event[6]), scope_json: String(event[7]),
      input_fingerprint: String(event[8])
    };
    var audit = {
      resolution: "OWNER_ATTESTED_MANUAL_RECONCILIATION",
      reason: why,
      actor: actor || "UNAVAILABLE",
      linked_operation_status_before: operationStatus,
      note: "No stock/FIFO projection rows were changed by this resolution."
    };
    di3AppendFifoReplayEvent_(context, "MANUALLY_RESOLVED", fingerprints, audit);
    di3UpdateFifoRunStatus_(runRecord.row_number, "MANUALLY_RESOLVED", "",
      "Manually resolved after owner reconciliation: " + why, null);
    return {
      status: "MANUALLY_RESOLVED",
      replay_id: id,
      fifo_run_id: runId,
      operation_id: operationId,
      operation_status: operationStatus,
      actor: actor || "UNAVAILABLE"
    };
  });

  // Start a new bounded retry epoch only after the FIFO quarantine event and
  // run have been durably resolved. The retry itself remains an explicit
  // operation-recovery action; no stock mutation is executed here.
  if (result.operation_status === "QUARANTINED") {
    try {
      result.operation_requeue = di3RequeueQuarantinedOperation(
        result.operation_id, "RESUME_AFTER_RECONCILIATION", why
      );
    } catch (requeueError) {
      result.operation_requeue_error = requeueError && requeueError.message
        ? requeueError.message : String(requeueError);
    }
  }
  return result;
}

function di3PromptResolveQuarantinedFifoReplay() {
  var ui = SpreadsheetApp.getUi();
  var idPrompt = ui.prompt("Разрешение FIFO quarantine",
    "Введи replay_id после сверки StockLedger, StockMovementDetails, StockLots, StockAllocations, FifoProductState, курсора и связанных OrderCostSnapshots.",
    ui.ButtonSet.OK_CANCEL);
  if (idPrompt.getSelectedButton() !== ui.Button.OK) return { status: "CANCELLED" };
  var reasonPrompt = ui.prompt("Результат ручной сверки",
    "Опиши, что именно сверено и как обеспечена согласованность данных (не менее 30 символов).",
    ui.ButtonSet.OK_CANCEL);
  if (reasonPrompt.getSelectedButton() !== ui.Button.OK) return { status: "CANCELLED" };
  var answer = ui.alert("Подтверждение разрешения FIFO quarantine",
    "Это не исправляет и не перестраивает FIFO автоматически. Команда запишет неизменяемое событие MANUALLY_RESOLVED после твоей ручной сверки. Связанная QUARANTINED-операция будет переведена в RETRYABLE, но не исполнится автоматически. Продолжить?",
    ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return { status: "CANCELLED_BY_USER" };
  return di3ResolveQuarantinedFifoReplay(idPrompt.getResponseText(),
    "RESOLVE_AFTER_MANUAL_RECONCILIATION", reasonPrompt.getResponseText());
}

/** Public lock-bound read facade for immutable F-06 FIFO replay archive snapshots. */
function di3ReadFifoReplayArchiveSnapshots(replayId) {
  if (typeof DI3_SCRIPT_LOCK_DEPTH_ !== "number" || DI3_SCRIPT_LOCK_DEPTH_ < 1) {
    throw new Error("FIFO replay archive snapshots require caller-owned ScriptLock.");
  }
  return di3ReadFifoReplayArchiveSnapshots_(replayId);
}

function di3ReadFifoReplayArchiveSnapshots_(replayId) {
  var allocationMatches = di3ReadRowsByColumnValue("FifoAllocationArchive", 1, replayId);
  var lotMatches = di3ReadRowsByColumnValue("FifoLotCacheArchive", 1, replayId);
  var allocationIds = Object.create(null), lotIds = Object.create(null);
  allocationMatches.forEach(function (match) {
    var id = String(match.values[0]);
    if (allocationIds[id]) throw di3FifoReplayIntegrityError_("FifoAllocationArchive: duplicate archive row " + id + ".");
    allocationIds[id] = true;
  });
  lotMatches.forEach(function (match) {
    var id = String(match.values[0]);
    if (lotIds[id]) throw di3FifoReplayIntegrityError_("FifoLotCacheArchive: duplicate archive row " + id + ".");
    lotIds[id] = true;
  });
  allocationMatches.sort(function (a, b) { return String(a.values[4]).localeCompare(String(b.values[4])); });
  lotMatches.sort(function (a, b) { return String(a.values[2]).localeCompare(String(b.values[2])); });
  return {
    allocation_rows: allocationMatches.map(function (match) { return match.values.slice(4, 18); }),
    allocation_archive_rows: allocationMatches.map(function (match) { return match.values; }),
    lot_archive_rows: lotMatches.map(function (match) { return match.values; })
  };
}

function di3RestoreFifoReplaySourceSnapshot_(predicate, productId, sourceRows, lotArchiveRows, lotRows) {
  di3DeleteStockAllocationRows_(predicate, productId);
  if (sourceRows && sourceRows.length) {
    di3AppendTableRows("StockAllocations", sourceRows.map(function (row) { return row.slice(0, 14); }));
  }
  var sourceRemaining = Object.create(null);
  (lotArchiveRows || []).forEach(function (row) { sourceRemaining[String(row[2])] = row[4]; });
  di3UpdateLotRemainingRows_(lotRows, sourceRemaining);
  return { allocations: (sourceRows || []).length, lots: Object.keys(sourceRemaining).length };
}

/** Persist source snapshots and PREPARED before any active FIFO projection write. */
function di3PrepareFifoReplay_(context, predicate, productId, currentRows) {
  var currentAllocationRows = (currentRows || []).map(function (row) { return row.slice(0, 14); });
  var currentAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(currentAllocationRows);
  var currentLotSnapshot = di3BuildFifoLotCacheSnapshot_(context.lot_rows, null, productId);
  var currentLotFingerprint = di3BuildFifoFingerprint(currentLotSnapshot);
  var targetAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(context.target_rows);
  var targetLotSnapshot = di3BuildFifoLotCacheSnapshot_(context.lot_rows, context.target_remaining, productId);
  var targetLotFingerprint = di3BuildFifoFingerprint(targetLotSnapshot);
  var fingerprints = {
    source_allocations: "",
    target_allocations: targetAllocationFingerprint,
    source_lots: "",
    target_lots: targetLotFingerprint
  };
  var latest = di3GetLatestFifoReplayEvent_(context.replay_id);
  var sourceRows, lotArchiveRows, sourceAllocationFingerprint, sourceLotFingerprint;
  if (latest) {
    var event = latest.values;
    if (String(event[4]) !== String(context.fifo_run_id) ||
        String(event[5] || "") !== String(context.operation_id || "") ||
        String(event[6]) !== String(context.scope_type) ||
        String(event[7]) !== String(context.scope_json) ||
        String(event[8]) !== String(context.input_fingerprint) ||
        String(event[10]) !== targetAllocationFingerprint ||
        String(event[12]) !== targetLotFingerprint) {
      throw di3FifoReplayIntegrityError_("FIFO replay identity/fingerprint mismatch for " + context.replay_id + ".");
    }
    var archive = di3ReadFifoReplayArchiveSnapshots_(context.replay_id);
    sourceRows = archive.allocation_rows;
    lotArchiveRows = archive.lot_archive_rows;
    sourceAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(sourceRows);
    var sourceLotSnapshot = lotArchiveRows.map(function (row) { return [String(row[2]), String(row[3]), row[4]]; });
    sourceLotFingerprint = di3BuildFifoFingerprint(sourceLotSnapshot);
    if (sourceAllocationFingerprint !== String(event[9]) || sourceLotFingerprint !== String(event[11])) {
      throw di3FifoReplayIntegrityError_("FIFO replay archive is incomplete or inconsistent for " + context.replay_id + ".");
    }
    if (String(event[3]) === "COMMITTED") {
      if (currentAllocationFingerprint !== targetAllocationFingerprint || currentLotFingerprint !== targetLotFingerprint) {
        throw di3FifoReplayIntegrityError_("COMMITTED FIFO replay projection no longer matches its target fingerprint: " + context.replay_id + ".");
      }
      return { already_target: true, already_committed: true, source_rows: sourceRows, lot_archive_rows: lotArchiveRows, fingerprints: fingerprints };
    }
    if (String(event[3]) !== "PREPARED") {
      throw di3FifoReplayIntegrityError_("FIFO replay cannot resume from state " + event[3] + ".");
    }
    fingerprints.source_allocations = sourceAllocationFingerprint;
    fingerprints.source_lots = sourceLotFingerprint;
    var isTarget = currentAllocationFingerprint === targetAllocationFingerprint && currentLotFingerprint === targetLotFingerprint;
    var isSource = currentAllocationFingerprint === sourceAllocationFingerprint && currentLotFingerprint === sourceLotFingerprint;
    if (isTarget) return { already_target: true, source_rows: sourceRows, lot_archive_rows: lotArchiveRows, fingerprints: fingerprints };
    if (!isSource) {
      di3RestoreFifoReplaySourceSnapshot_(predicate, productId, sourceRows, lotArchiveRows, context.lot_rows);
    }
    return { already_target: false, source_rows: sourceRows, lot_archive_rows: lotArchiveRows, fingerprints: fingerprints };
  }

  sourceRows = currentAllocationRows;
  sourceAllocationFingerprint = currentAllocationFingerprint;
  var archivedAt = context.archived_at || new Date();
  var allocationArchiveRows = sourceRows.map(function (row) {
    if (!row[0]) throw new Error("Нельзя архивировать StockAllocations без allocation_id.");
    return ["F06A:" + context.replay_id + ":" + String(row[0]), context.replay_id, archivedAt, context.reason || "FIFO_REPLAY"]
      .concat(row);
  });
  var lotArchiveRowsToWrite = currentLotSnapshot.map(function (row) {
    return ["F06L:" + context.replay_id + ":" + row[0], context.replay_id, row[0], row[1], row[2], archivedAt];
  });
  di3AppendFifoArchiveRowsIdempotently_("FifoAllocationArchive", allocationArchiveRows);
  di3AppendFifoArchiveRowsIdempotently_("FifoLotCacheArchive", lotArchiveRowsToWrite);
  var verifiedArchive = di3ReadFifoReplayArchiveSnapshots_(context.replay_id);
  var verifiedSourceAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(verifiedArchive.allocation_rows);
  var verifiedSourceLotSnapshot = verifiedArchive.lot_archive_rows.map(function (row) {
    return [String(row[2]), String(row[3]), row[4]];
  });
  var verifiedSourceLotFingerprint = di3BuildFifoFingerprint(verifiedSourceLotSnapshot);
  if (verifiedSourceAllocationFingerprint !== sourceAllocationFingerprint || verifiedSourceLotFingerprint !== currentLotFingerprint) {
    throw new Error("FIFO archive snapshot does not exactly match the active source projection for " + context.replay_id + ".");
  }
  fingerprints.source_allocations = sourceAllocationFingerprint;
  fingerprints.source_lots = currentLotFingerprint;
  di3AppendFifoReplayEvent_(context, "PREPARED", fingerprints, {
    archive_allocations: allocationArchiveRows.length,
    archive_lots: lotArchiveRowsToWrite.length
  });
  return {
    already_target: false, source_rows: sourceRows,
    lot_archive_rows: lotArchiveRowsToWrite, fingerprints: fingerprints
  };
}

function di3GetPendingFifoReplayEventsForRun_(runId) {
  var matches = di3ReadRowsByColumnValue("FifoReplayEvents", 4, runId);
  var latestByReplay = Object.create(null);
  matches.forEach(function (match) {
    var row = match.values, replayId = String(row[1]);
    if (!Number.isSafeInteger(Number(row[2])) || Number(row[2]) <= 0) {
      throw new Error("FifoReplayEvents: invalid event_sequence for replay " + replayId + ".");
    }
    var previous = latestByReplay[replayId];
    if (previous && Number(row[2]) === Number(previous.values[2])) {
      throw new Error("FifoReplayEvents: duplicate event_sequence for replay " + replayId + ".");
    }
    if (!previous || Number(row[2]) > Number(previous.values[2])) latestByReplay[replayId] = match;
  });
  return Object.keys(latestByReplay).map(function (id) { return latestByReplay[id]; })
    .filter(function (match) { return String(match.values[3]) === "PREPARED"; });
}

/** Recover every durable PREPARED replay before processing any new tail rows. */
/**
 * Rebuild the exact immutable FULL-replay input used by the original run.
 * Correction relations (including the exact pending operation) must be applied
 * before fingerprinting and replay; raw source tables are not the FIFO input.
 */
function di3BuildFifoFullReplayRecoveryInput_(ledgerRows, detailRows, lotRows, correctionMap) {
  if (!correctionMap || !String(correctionMap.fingerprint || "")) {
    throw di3FifoReplayIntegrityError_("FULL replay recovery requires a validated supply-correction relation fingerprint.");
  }
  var snapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
    ledgerRows || [], detailRows || [], lotRows || [], correctionMap
  );
  var replayInputFingerprint = di3BuildFifoReplayInputFingerprint_(
    null, snapshot.ledger_rows, snapshot.detail_rows, snapshot.lot_rows
  );
  var inputFingerprint = di3BuildFifoFingerprint({
    replay_input: replayInputFingerprint,
    supply_correction_relation_fingerprint: String(correctionMap.fingerprint)
  });
  return {
    snapshot: snapshot,
    input_fingerprint: inputFingerprint,
    product_ids: Array.from(new Set(
      snapshot.ledger_rows.map(function (row) { return String(row[3] || ""); })
        .concat(snapshot.affected_product_ids || []).filter(Boolean)
    )).sort()
  };
}

/**
 * PRODUCT replay fingerprint uses the exact correction-aware effective input.
 * Preserve the legacy raw fingerprint when no correction relations exist.
 */
function di3BuildCorrectionAwareProductFifoReplayInputFingerprint_(
  productId, ledgerRows, detailRows, lotRows, correctionMap
) {
  var replayInput = di3BuildFifoReplayInputFingerprint_(
    productId, ledgerRows, detailRows, lotRows
  );
  if (!correctionMap || !(correctionMap.relations || []).length) return replayInput;
  return di3BuildFifoFingerprint({
    replay_input: replayInput,
    supply_correction_relation_fingerprint: String(correctionMap.fingerprint || "")
  });
}

function di3RecoverPendingFifoReplaysForRun_(run, reason) {
  var pending = di3GetPendingFifoReplayEventsForRun_(run.run_id);
  if (!pending.length) return { recovered: 0, products: [], full_replay: false };
  var ledgerRows = di3ReadTableValues("StockLedger");
  var detailRows = di3ReadTableValues("StockMovementDetails");
  var lotRows = di3ReadTableValues("StockLots");
  var recoveredProducts = Object.create(null);
  var fullReplayRecovered = false;
  var replayedMovements = 0, recoveredAllocations = 0, recoveredRemoved = 0, recoveredLots = 0;

  pending.forEach(function (match) {
    var event = match.values;
    var context = {
      replay_id: String(event[1]), fifo_run_id: String(event[4]), operation_id: String(event[5] || ""),
      scope_type: String(event[6]), scope_json: String(event[7]), input_fingerprint: String(event[8]),
      reason: "RECOVERY:" + String(reason || "FIFO"), archived_at: run.created_at,
      lot_rows: lotRows
    };
    var fingerprints = {
      source_allocations: String(event[9]), target_allocations: String(event[10]),
      source_lots: String(event[11]), target_lots: String(event[12])
    };
    try {
      if (context.scope_type === "PRODUCT") {
        var scope = JSON.parse(context.scope_json);
        if (!Array.isArray(scope) || scope.length !== 1 || !scope[0]) throw di3FifoReplayIntegrityError_("Некорректный PRODUCT replay scope.");
        var productId = String(scope[0]);
        var correctionMap = typeof di3ReadSupplyCorrectionEffectiveMovementMap === "function"
          ? di3ReadSupplyCorrectionEffectiveMovementMap(context.operation_id)
          : { relations: [], fingerprint: "" };
        var productSnapshot = null;
        var productLedgerRows = ledgerRows;
        var productDetailRows = detailRows;
        var productReplayLots = lotRows;
        var productPhysicalLots = lotRows.filter(function (row) { return String(row[1]) === productId; });
        if ((correctionMap.relations || []).length) {
          productSnapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
            ledgerRows, detailRows, lotRows, correctionMap
          );
          productLedgerRows = productSnapshot.ledger_rows;
          productDetailRows = productSnapshot.detail_rows;
          productReplayLots = productSnapshot.lot_rows;
          var physicalOrdered = di3ApplySupplyCorrectionFifoOrderAliases(
            productLedgerRows, productSnapshot.all_lot_rows,
            correctionMap, productSnapshot.all_lot_rows
          );
          productPhysicalLots = di3ApplySupplyCorrectionReturnLotValuations(
            physicalOrdered.lot_rows, correctionMap.return_lot_revaluations || []
          ).filter(function (row) { return String(row[1]) === productId; });
        }
        var actualInputFingerprint = di3BuildCorrectionAwareProductFifoReplayInputFingerprint_(
          productId, productLedgerRows, productDetailRows, productReplayLots, correctionMap
        );
        if (actualInputFingerprint !== context.input_fingerprint) throw di3FifoReplayIntegrityError_("Изменился immutable input fingerprint товара " + productId + ".");
        var replay;
        try { replay = di3BuildProductFifoReplayPlan_(productId, productLedgerRows, productDetailRows, productReplayLots); }
        catch (planError) { throw di3FifoReplayIntegrityError_("Невозможно пересобрать FIFO товара " + productId + ": " + (planError && planError.message ? planError.message : String(planError))); }
        var targetRows = di3BuildFifoAllocationRows_(run.run_id, replay.allocations, context.replay_id);
        var remaining = {};
        if (productSnapshot) {
          remaining = di3BuildSupplyCorrectionTargetLotRemainingMap(
            replay.remaining_lots, productPhysicalLots, productSnapshot.superseded_movement_ids
          );
        } else {
          replay.remaining_lots.forEach(function (lot) { remaining[String(lot.lot_id)] = Number(lot.remaining_quantity); });
          productPhysicalLots.forEach(function (row) {
            if (!Object.prototype.hasOwnProperty.call(remaining, String(row[0]))) remaining[String(row[0])] = Number(row[8]);
          });
        }
        context.target_rows = targetRows;
        context.target_remaining = remaining;
        context.lot_rows = productPhysicalLots;
        var productReplace = di3ReplaceFifoProjectionSafely_(function (row) { return String(row[4]) === productId; },
          targetRows, productPhysicalLots, remaining, productId, context);
        recoveredAllocations += Number(productReplace.allocations_written || productReplace.allocations_already_present || 0);
        recoveredRemoved += Number(productReplace.allocations_removed || 0);
        recoveredLots += Object.keys(remaining).length;
        var productStateLedgerRows = productLedgerRows.filter(function (row) { return String(row[3]) === productId; });
        di3UpsertFifoProductStateRows_(di3BuildFifoProductStateRows_([productId], productStateLedgerRows, productPhysicalLots));
        recoveredProducts[productId] = true;
        replayedMovements += replay.movement_count;
      } else if (context.scope_type === "FULL") {
        if (context.scope_json !== "FULL") throw di3FifoReplayIntegrityError_("Некорректный FULL replay scope.");
        // Match the original rebuild path exactly: the operation-scoped map
        // exposes this correction's PREPARED relations during recovery, while
        // ordinary readers still cannot see them before operation commit.
        var recoveryInput;
        if (typeof di3ReadSupplyCorrectionEffectiveMovementMap === "function" &&
            typeof di3BuildSupplyCorrectionEffectiveFifoSnapshot === "function") {
          var correctionMap = di3ReadSupplyCorrectionEffectiveMovementMap(context.operation_id);
          recoveryInput = di3BuildFifoFullReplayRecoveryInput_(
            ledgerRows, detailRows, lotRows, correctionMap
          );
        } else {
          // The isolated legacy FIFO test harness loads this module without
          // supply-correction modules. Keep its non-correction FULL path, but
          // never permit an operation-backed replay to bypass correction checks.
          if (context.operation_id) {
            throw di3FifoReplayIntegrityError_("Correction-aware FIFO recovery modules are unavailable for an operation-backed FULL replay.");
          }
          recoveryInput = {
            snapshot: {
              ledger_rows: ledgerRows, detail_rows: detailRows, lot_rows: lotRows,
              all_lot_rows: lotRows, affected_product_ids: [], superseded_movement_ids: []
            },
            input_fingerprint: di3BuildFifoReplayInputFingerprint_(null, ledgerRows, detailRows, lotRows),
            product_ids: Array.from(new Set(ledgerRows.map(function (row) {
              return String(row[3] || "");
            }).filter(Boolean))).sort()
          };
        }
        var effectiveLedgerRows = recoveryInput.snapshot.ledger_rows;
        var effectiveDetailRows = recoveryInput.snapshot.detail_rows;
        var effectiveLotRows = recoveryInput.snapshot.lot_rows;
        var allLotRows = recoveryInput.snapshot.all_lot_rows;
        context.lot_rows = allLotRows;
        if (recoveryInput.input_fingerprint !== context.input_fingerprint) {
          throw di3FifoReplayIntegrityError_("Изменился immutable input fingerprint полного FIFO replay.");
        }
        var fullReplay;
        try { fullReplay = di3BuildFifoReplayPlan(effectiveLedgerRows, effectiveDetailRows, effectiveLotRows, null); }
        catch (planError) { throw di3FifoReplayIntegrityError_("Невозможно пересобрать полный FIFO replay: " + (planError && planError.message ? planError.message : String(planError))); }
        var fullTargetRows = di3BuildFifoAllocationRows_(run.run_id, fullReplay.allocations, context.replay_id);
        var fullRemaining;
        if (typeof di3BuildSupplyCorrectionTargetLotRemainingMap === "function") {
          fullRemaining = di3BuildSupplyCorrectionTargetLotRemainingMap(
            fullReplay.remaining_lots, allLotRows, recoveryInput.snapshot.superseded_movement_ids
          );
        } else {
          fullRemaining = {};
          fullReplay.remaining_lots.forEach(function (lot) {
            fullRemaining[String(lot.lot_id)] = Number(lot.remaining_quantity);
          });
          allLotRows.forEach(function (row) {
            if (!Object.prototype.hasOwnProperty.call(fullRemaining, String(row[0]))) {
              fullRemaining[String(row[0])] = Number(row[8]);
            }
          });
        }
        context.target_rows = fullTargetRows;
        context.target_remaining = fullRemaining;
        var fullReplace = di3ReplaceFifoProjectionSafely_(function () { return true; },
          fullTargetRows, allLotRows, fullRemaining, null, context);
        recoveredAllocations += Number(fullReplace.allocations_written || fullReplace.allocations_already_present || 0);
        recoveredRemoved += Number(fullReplace.allocations_removed || 0);
        recoveredLots += Object.keys(fullRemaining).length;
        var valuationLotRows = typeof di3ApplySupplyCorrectionReturnLotValuations === "function" &&
          correctionMap && Array.isArray(correctionMap.return_lot_revaluations)
          ? di3ApplySupplyCorrectionReturnLotValuations(allLotRows, correctionMap.return_lot_revaluations)
          : allLotRows;
        var stateLotRows = valuationLotRows.map(function (row) {
          var copy = row.slice();
          copy[13] = fullRemaining[String(row[0])];
          if (row._di3RowNumber) copy._di3RowNumber = row._di3RowNumber;
          if (row._di3FifoOrderLotId != null) copy._di3FifoOrderLotId = row._di3FifoOrderLotId;
          return copy;
        });
        di3UpsertFifoProductStateRows_(di3BuildFifoProductStateRows_(
          recoveryInput.product_ids, effectiveLedgerRows, stateLotRows
        ));
        fullReplayRecovered = true;
        replayedMovements += fullReplay.movement_count;
      } else {
        throw new Error("Unsupported FIFO replay scope type: " + context.scope_type);
      }
    } catch (recoveryError) {
      var recoveryMessage = recoveryError && recoveryError.message ? recoveryError.message : String(recoveryError);
      if (recoveryError && recoveryError.di3FifoReplayIntegrity === true) {
        try {
          di3AppendFifoReplayEvent_(context, "QUARANTINED", fingerprints, { recovery_error: recoveryMessage });
        } catch (ignoreQuarantineWrite) {}
        throw new Error("FIFO replay " + context.replay_id + " помещён в quarantine: " + recoveryMessage);
      }
      // Unexpected execution/service failures are not proof of corrupted data.
      // Keep the immutable replay PREPARED so the same operation can be retried.
      throw new Error("FIFO replay " + context.replay_id +
        " не завершён; состояние оставлено PREPARED для безопасного повтора: " + recoveryMessage);
    }
  });
  return {
    recovered: pending.length,
    products: Object.keys(recoveredProducts),
    full_replay: fullReplayRecovered,
    movements_replayed: replayedMovements,
    allocations_written: recoveredAllocations,
    allocations_removed: recoveredRemoved,
    lots_updated: recoveredLots
  };
}

/** Block new stock events while an earlier FIFO run is unresolved. */
function di3AssertNoPendingFifoRuns_() {
  var sheet = di3GetSheetOrThrow("FifoAllocationRuns");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return true;
  var statuses = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
  for (var i = 0; i < statuses.length; i++) {
    var status = String(statuses[i][0] || "");
    if (status === "PREPARED" || status === "FAILED") {
      throw new Error("Незавершённый FIFO run обнаружен. Сначала восстанови или проверь run в журнале FIFO: строка " + (i + 2) + ".");
    }
  }
  return true;
}

function di3CommitFifoReplayEventsForRun_(runId) {
  var matches = di3ReadRowsByColumnValue("FifoReplayEvents", 4, runId);
  var latestByReplay = Object.create(null);
  matches.forEach(function (match) {
    var row = match.values, replayId = String(row[1]);
    if (!Number.isSafeInteger(Number(row[2])) || Number(row[2]) <= 0) {
      throw new Error("FifoReplayEvents: invalid event_sequence for replay " + replayId + ".");
    }
    var previous = latestByReplay[replayId];
    if (previous && Number(row[2]) === Number(previous.values[2])) {
      throw new Error("FifoReplayEvents: duplicate event_sequence for replay " + replayId + ".");
    }
    if (!previous || Number(row[2]) > Number(previous.values[2])) latestByReplay[replayId] = match;
  });
  Object.keys(latestByReplay).forEach(function (replayId) {
    var row = latestByReplay[replayId].values;
    var replayStatus = String(row[3] || "");
    // A COMMITTED event can outlive a failed FifoAllocationRuns status write.
    // On that retry, verify the active projection again before accepting the
    // already-committed event as complete. Other terminal states are untouched.
    if (replayStatus !== "PREPARED" && replayStatus !== "COMMITTED") return;
    var context = {
      replay_id: String(row[1]), fifo_run_id: String(row[4]), operation_id: String(row[5] || ""),
      scope_type: String(row[6]), scope_json: String(row[7]), input_fingerprint: String(row[8])
    };
    var scopedProductIds = null;
    if (context.scope_type === "PRODUCT" || context.scope_type === "PRODUCT_SET") {
      try {
        scopedProductIds = JSON.parse(context.scope_json);
      } catch (scopeError) {
        throw di3FifoReplayIntegrityError_("FifoReplayEvents: invalid product scope for replay " + replayId + ".");
      }
      if (!Array.isArray(scopedProductIds) || !scopedProductIds.length ||
          scopedProductIds.some(function (id) { return !String(id || ""); }) ||
          new Set(scopedProductIds.map(String)).size !== scopedProductIds.length) {
        throw di3FifoReplayIntegrityError_("FifoReplayEvents: invalid or duplicate product scope for replay " + replayId + ".");
      }
      scopedProductIds = scopedProductIds.map(String);
    } else if (context.scope_type !== "FULL") {
      throw di3FifoReplayIntegrityError_("FifoReplayEvents: unsupported scope_type " + context.scope_type + " for replay " + replayId + ".");
    }

    // Do not append COMMITTED merely because the write routine returned.
    // Re-read the active projection and prove that both allocation rows and
    // physical lot balances equal the target snapshot recorded by PREPARED.
    var activeAllocations = di3ReadTableValues("StockAllocations").filter(function (allocation) {
      return !scopedProductIds || scopedProductIds.indexOf(String(allocation[4])) >= 0;
    }).map(function (allocation) { return allocation.slice(0, 14); });
    var activeLots = di3ReadTableValues("StockLots").filter(function (lot) {
      return !scopedProductIds || scopedProductIds.indexOf(String(lot[1])) >= 0;
    });
    var actualAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(activeAllocations);
    var actualLotFingerprint = di3BuildFifoFingerprint(
      di3BuildFifoLotCacheSnapshot_(activeLots, null, null)
    );
    if (actualAllocationFingerprint !== String(row[10]) || actualLotFingerprint !== String(row[12])) {
      throw di3FifoReplayIntegrityError_("FIFO replay " + replayId +
        " target projection fingerprint mismatch; COMMITTED state cannot be accepted.");
    }
    if (replayStatus === "COMMITTED") return;
    di3AppendFifoReplayEvent_(context, "COMMITTED", {
      source_allocations: String(row[9]), target_allocations: String(row[10]),
      source_lots: String(row[11]), target_lots: String(row[12])
    }, { committed_by_run: String(runId) });
  });
  return Object.keys(latestByReplay).length;
}

function di3CreateFifoRun_(reason, ledgerCount, allocationCount, productCount, options) {
  options = options || {};
  var sheet = di3GetSheetOrThrow("FifoAllocationRuns");
  var lastRow = sheet.getLastRow();
  var operationId = String(options.operation_id || "");
  var scopeType = String(options.scope_type || (options.full_replay ? "FULL" : "PRODUCT_SET"));
  var scopeJson = String(options.scope_json || "[]");
  var inputFingerprint = String(options.input_fingerprint || "");
  var candidates = operationId
    ? di3ReadRowsByColumnValue("FifoAllocationRuns", 10, operationId)
    : di3ReadRowsByColumnValue("FifoAllocationRuns", 12, scopeType).filter(function (match) {
        return !String(match.values[10] || "");
      });
  var reusable = di3SelectReusableFifoRun_(candidates, {
    operation_id: operationId, scope_type: scopeType, scope_json: scopeJson,
    input_fingerprint: inputFingerprint, full_replay: !!options.full_replay,
    allow_resume_empty_tail: !!options.allow_resume_empty_tail
  });
  if (reusable) {
    di3AssertNoConflictingPendingFifoRuns_(reusable.run_id);
    if (reusable.status === "FAILED") di3UpdateFifoRunStatus_(reusable.row_number, "PREPARED", "", "", null);
    reusable.status = "PREPARED";
    return reusable;
  }
  di3AssertNoConflictingPendingFifoRuns_("");
  // Run records are append-only. Read the last sequence, not the entire history.
  var lastSequence = lastRow >= 2 ? Number(sheet.getRange(lastRow, 2, 1, 1).getValue()) : 0;
  if (!Number.isFinite(lastSequence) || lastSequence < 0) {
    // Defensive compatibility fallback for a malformed final row; read only sequence column.
    var sequenceRows = lastRow >= 2 ? sheet.getRange(2, 2, lastRow - 1, 1).getValues() : [];
    lastSequence = sequenceRows.reduce(function (max, row) { return Math.max(max, Number(row[0]) || 0); }, 0);
  }
  var sequence = lastSequence + 1;
  var runId = di3MakeUuid();
  var replayId = String(options.replay_id || (operationId ? "OP:" + operationId : (scopeType === "FULL" ? "FULL:" + runId : "RUN:" + runId)));
  var row = [runId, sequence, "PREPARED", reason || "INCREMENTAL_FIFO", new Date(), "",
    ledgerCount, allocationCount, productCount, "", operationId, replayId, scopeType, scopeJson, inputFingerprint];
  di3AppendTableRows("FifoAllocationRuns", [row]);
  var verifiedRunRows = di3ReadRowsByColumnValue("FifoAllocationRuns", 0, runId);
  if (verifiedRunRows.length !== 1 ||
      di3BuildFifoFingerprint(verifiedRunRows[0].values) !== di3BuildFifoFingerprint(row)) {
    throw di3FifoReplayIntegrityError_("FifoAllocationRuns: не удалось однозначно подтвердить сохранение run " + runId + ".");
  }
  return { run_id: runId, run_sequence: sequence, row_number: verifiedRunRows[0].row_number || sheet.getLastRow(), created_at: row[4],
    operation_id: operationId, replay_id: replayId, scope_type: scopeType, scope_json: scopeJson,
    input_fingerprint: inputFingerprint };
}

function di3GetFifoProductState_(stateRows, productId) {
  for (var i = 0; i < (stateRows || []).length; i++) {
    if (String(stateRows[i][0]) === String(productId)) return stateRows[i];
  }
  return null;
}

function di3CompareEventToState_(event, stateRow) {
  if (!stateRow) return 1;
  var byEffective = di3ToMillis(event.effective_at) - di3ToMillis(stateRow[1]);
  if (byEffective) return byEffective;
  var byRecorded = di3ToMillis(event.recorded_at) - di3ToMillis(stateRow[2]);
  if (byRecorded) return byRecorded;
  return String(event.movement_id).localeCompare(String(stateRow[3]));
}

function di3BuildFifoTailPlanForProduct_(productId, tailLedgerRows, detailRows, lotRows, activeAllocationRows, stateRows) {
  var events = di3GetFifoEventsForProduct_(productId, tailLedgerRows, detailRows, lotRows);
  if (!events.length) return { mode: "NO_NEW_EVENTS", allocations: [], remaining_by_lot: {}, events: [] };
  var state = di3GetFifoProductState_(stateRows, productId);
  var productLots = (lotRows || []).filter(function (row) { return String(row[1]) === String(productId); });
  var newInboundIds = {};
  events.forEach(function (event) { if (event.movement_type === "IN") newInboundIds[event.movement_id] = true; });

  if (productLots.some(function (row) { return !newInboundIds[String(row[2])] && (row[13] === "" || row[13] == null || !Number.isFinite(Number(row[13]))); })) {
    return { mode: "PRODUCT_REPLAY_REQUIRED", reason: "MISSING_REMAINING_CACHE", events: events };
  }
  if (!state && productLots.some(function (row) { return !newInboundIds[String(row[2])]; })) {
    return { mode: "PRODUCT_REPLAY_REQUIRED", reason: "MISSING_PRODUCT_STATE", events: events };
  }
  // Product state persists the physical last_movement_id, while correction-aware
  // full replay sorts a replacement receipt by its inherited root movement ID.
  // If the watermark itself is such a replacement, a same-timestamp tail event
  // cannot be safely classified by the physical ID alone. Force a product replay
  // rather than risk accepting an event on the wrong side of the canonical order.
  if (state) {
    var lastMovementId = String(state[3] || "");
    var lastMovementIsCorrectionReplacement = productLots.some(function (row) {
      return String(row[2] || "") === lastMovementId &&
        String(row._di3FifoOrderLotId || "") !== "" &&
        String(row._di3FifoOrderLotId) !== String(row[0] || "");
    });
    if (lastMovementIsCorrectionReplacement && events.some(function (event) {
      return di3ToMillis(event.effective_at) === di3ToMillis(state[1]) &&
        di3ToMillis(event.recorded_at) === di3ToMillis(state[2]);
    })) {
      return { mode: "PRODUCT_REPLAY_REQUIRED", reason: "CORRECTION_TIE_BREAK_WATERMARK", events: events };
    }
  }
  if (state && events.some(function (event) { return di3CompareEventToState_(event, state) < 0; })) {
    return { mode: "PRODUCT_REPLAY_REQUIRED", reason: "BACKDATED_EVENT", events: events };
  }

  var allocationByMovement = {};
  (activeAllocationRows || []).forEach(function (row) {
    if (String(row[4]) !== String(productId)) return;
    var movementId = String(row[2]);
    if (!allocationByMovement[movementId]) allocationByMovement[movementId] = [];
    allocationByMovement[movementId].push(row);
  });
  // A movement with prior allocations is a retry after a partial commit. Replaying only this product
  // reconstructs both allocation rows and lot balances from the immutable ledger.
  if (events.some(function (event) { return event.movement_type === "OUT" && allocationByMovement[event.movement_id] && allocationByMovement[event.movement_id].length; })) {
    return { mode: "PRODUCT_REPLAY_REQUIRED", reason: "PARTIALLY_APPLIED_MOVEMENT", events: events };
  }

  var availableLots = [];
  var remainingByLot = {};
  productLots.forEach(function (row) {
    if (newInboundIds[String(row[2])]) return;
    var remaining = Number(row[13]);
    remainingByLot[String(row[0])] = remaining;
    if (remaining > 0) availableLots.push({
      lot_id: String(row[0]), fifo_order_lot_id: String(row._di3FifoOrderLotId || row[0]),
      product_id: String(productId), effective_at: row[6], recorded_at: row[7], remaining_quantity: remaining,
      initial_quantity: Number(row[8]), consumed_quantity: Number(row[8]) - remaining,
      unit_cost: row[9] === "" || row[9] == null ? null : Number(row[9]),
      total_cost_minor: di3MoneyGetLotTotalCostMinor(row),
      cost_status: String(row[10] || "UNKNOWN")
    });
  });

  function sortLots() {
    availableLots.sort(function (a, b) {
      var byEffective = di3ToMillis(a.effective_at) - di3ToMillis(b.effective_at);
      if (byEffective) return byEffective;
      var byRecorded = di3ToMillis(a.recorded_at) - di3ToMillis(b.recorded_at);
      if (byRecorded) return byRecorded;
      return String(a.fifo_order_lot_id || a.lot_id).localeCompare(String(b.fifo_order_lot_id || b.lot_id));
    });
  }
  sortLots();
  var allocations = [];
  var movementCosts = {};
  events.forEach(function (event) {
    if (event.movement_type === "IN") {
      var lotRow = event.lot;
      var lotId = String(lotRow[0]);
      // If remaining_quantity is already populated, a previous attempt already applied this receipt.
      var alreadyApplied = lotRow[13] !== "" && lotRow[13] != null && Number.isFinite(Number(lotRow[13]));
      var lot = {
        lot_id: lotId, fifo_order_lot_id: String(lotRow._di3FifoOrderLotId || lotId),
        product_id: String(productId), effective_at: lotRow[6], recorded_at: lotRow[7],
        remaining_quantity: alreadyApplied ? Number(lotRow[13]) : Number(lotRow[8]),
        initial_quantity: Number(lotRow[8]),
        consumed_quantity: alreadyApplied ? Number(lotRow[8]) - Number(lotRow[13]) : 0,
        unit_cost: lotRow[9] === "" || lotRow[9] == null ? null : Number(lotRow[9]),
        total_cost_minor: di3MoneyGetLotTotalCostMinor(lotRow),
        cost_status: String(lotRow[10] || "UNKNOWN")
      };
      remainingByLot[lotId] = lot.remaining_quantity;
      if (lot.remaining_quantity > 0) availableLots.push(lot);
      sortLots();
      return;
    }
    var needed = event.quantity;
    var knownQuantity = 0, unknownQuantity = 0, knownCostMinor = 0;
    var movementAllocations = [];
    for (var i = 0; i < availableLots.length && needed > 0; i++) {
      var currentLot = availableLots[i];
      if (currentLot.remaining_quantity <= 0) continue;
      var take = Math.min(needed, currentLot.remaining_quantity);
      var status = currentLot.cost_status;
      var unitCost = status === "UNKNOWN" ? null : (status === "FREE" ? 0 : Number(currentLot.unit_cost));
      if (status === "KNOWN" && (!Number.isFinite(unitCost) || unitCost < 0)) throw new Error("Некорректная себестоимость партии " + currentLot.lot_id + ".");
      var allocatedCostMinor = status === "UNKNOWN" ? null : di3MoneyAllocateLotCostMinor(
        Number(currentLot.total_cost_minor), Number(currentLot.initial_quantity),
        Number(currentLot.consumed_quantity), take);
      var allocatedCost = allocatedCostMinor == null ? null : di3MoneyFromMinorUnits(allocatedCostMinor);
      var allocation = {
        movement_id: event.movement_id, lot_id: currentLot.lot_id, product_id: String(productId),
        allocation_type: "CONSUME", quantity: take, unit_cost: unitCost,
        cost_status: status, allocated_cost: allocatedCost, allocated_cost_minor: allocatedCostMinor,
        effective_at: event.effective_at, recorded_at: event.recorded_at
      };
      allocations.push(allocation);
      movementAllocations.push(allocation);
      if (status === "UNKNOWN") unknownQuantity += take;
      else { knownQuantity += take; knownCostMinor += allocatedCostMinor; }
      currentLot.consumed_quantity += take;
      currentLot.remaining_quantity -= take;
      remainingByLot[currentLot.lot_id] = currentLot.remaining_quantity;
      needed -= take;
    }
    if (needed > 0) throw new Error("Недостаточно остатка для расхода " + event.movement_id + ": не хватает " + needed + " шт. на дату операции.");
    movementCosts[event.movement_id] = {
      movement_id: event.movement_id, quantity: event.quantity,
      known_quantity: knownQuantity, unknown_quantity: unknownQuantity,
      known_cost_minor: knownCostMinor,
      known_cost: di3MoneyFromMinorUnits(knownCostMinor),
      total_cost_minor: unknownQuantity === 0 ? knownCostMinor : null,
      total_cost: unknownQuantity === 0 ? di3MoneyFromMinorUnits(knownCostMinor) : null,
      cost_status: unknownQuantity === 0 ? "COMPLETE" : (knownQuantity ? "PARTIAL" : "UNKNOWN"),
      allocation_count: movementAllocations.length
    };
  });
  availableLots.forEach(function (lot) { remainingByLot[lot.lot_id] = lot.remaining_quantity; });
  return { mode: "INCREMENTAL_TAIL", events: events, allocations: allocations, remaining_by_lot: remainingByLot, movement_costs: movementCosts };
}

function di3RestoreLotRemainingSnapshot_(lotRows) {
  if (!lotRows || !lotRows.length) return;
  var sheet = di3GetSheetOrThrow("StockLots");
  // The supplied product-scoped snapshot is immutable during the write phase.
  // Restore by physical row instead of downloading the entire StockLots table.
  lotRows.forEach(function (row, index) {
    var rowNumber = Number(row._di3RowNumber || index + 2);
    sheet.getRange(rowNumber, 14).setValue(row[13]);
  });
}

/** Replaces one FIFO projection after a durable source snapshot and PREPARED event. */
function di3AssertFifoProjectionReadBack_(predicate, expectedAllocationRows, lotRows, remainingByLotId, productId, replayId) {
  var actualAllocationRows = (productId
    ? di3ReadTaggedRowsByColumnValue_("StockAllocations", 4, productId)
    : di3ReadTableValues("StockAllocations")).filter(predicate).map(function (row) {
      return row.slice(0, 14);
    });
  var expectedAllocations = (expectedAllocationRows || []).map(function (row) { return row.slice(0, 14); });
  var actualAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(actualAllocationRows);
  var expectedAllocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(expectedAllocations);
  if (actualAllocationFingerprint !== expectedAllocationFingerprint) {
    throw di3FifoReplayIntegrityError_("FIFO replay " + String(replayId || "") +
      ": active StockAllocations read-back does not match the target snapshot.");
  }

  var actualLotRows = productId
    ? di3ReadTaggedRowsByColumnValue_("StockLots", 1, productId)
    : di3ReadTableValues("StockLots");
  var actualLotFingerprint = di3BuildFifoFingerprint(
    di3BuildFifoLotCacheSnapshot_(actualLotRows, null, productId)
  );
  var expectedLotFingerprint = di3BuildFifoFingerprint(
    di3BuildFifoLotCacheSnapshot_(lotRows || [], remainingByLotId || {}, productId)
  );
  if (actualLotFingerprint !== expectedLotFingerprint) {
    throw di3FifoReplayIntegrityError_("FIFO replay " + String(replayId || "") +
      ": active StockLots remaining-quantity read-back does not match the target snapshot.");
  }
}

function di3ReplaceFifoProjectionSafely_(predicate, newAllocationRows, lotRows, remainingByLotId, productId, replayContext) {
  var previousRows = (productId
    ? di3ReadTaggedRowsByColumnValue_("StockAllocations", 4, productId)
    : di3ReadTableValues("StockAllocations")).filter(predicate);
  var prepared = replayContext
    ? di3PrepareFifoReplay_(replayContext, predicate, productId, previousRows)
    : null;
  if (prepared && prepared.already_target) {
    return { allocations_removed: 0, allocations_written: 0, allocations_already_present: (newAllocationRows || []).length,
      replay_id: replayContext.replay_id, replay_already_applied: true };
  }
  if (prepared) previousRows = prepared.source_rows.map(function (row) { return row.slice(0, 14); });
  var removed = 0;
  try {
    removed = di3DeleteStockAllocationRows_(predicate, productId);
    if (newAllocationRows && newAllocationRows.length) di3AppendTableRows("StockAllocations", newAllocationRows);
    di3UpdateLotRemainingRows_(lotRows, remainingByLotId || {});
    // PREPARED replay events are the recovery contract. Verify the active
    // allocation and physical lot projections before allowing the caller to
    // advance product state, the global cursor or COMMITTED markers.
    if (replayContext) {
      di3AssertFifoProjectionReadBack_(predicate, newAllocationRows, lotRows,
        remainingByLotId || {}, productId, replayContext.replay_id);
    }
    return { allocations_removed: removed, allocations_written: (newAllocationRows || []).length,
      replay_id: replayContext ? replayContext.replay_id : "" };
  } catch (writeError) {
    var rollbackError = null;
    try {
      di3DeleteStockAllocationRows_(predicate, productId);
      if (previousRows.length) di3AppendTableRows("StockAllocations", previousRows.map(function (row) { return row.slice(0, 14); }));
      di3RestoreLotRemainingSnapshot_(lotRows);
    } catch (restoreError) {
      rollbackError = restoreError;
    }
    if (rollbackError) {
      throw new Error("FIFO-проекция не записана; автоматический откат также завершился ошибкой. Исходная ошибка: " +
        (writeError && writeError.message ? writeError.message : String(writeError)) + ". Ошибка отката: " +
        (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
    }
    throw writeError;
  }
}

function di3ApplyIncrementalFifoForProduct_(productId, runId, tailLedgerRows, detailRows, lotRows, activeAllocationRows, stateRows, allLedgerRows, operationId, runCreatedAt) {
  var correctionMap = typeof di3ReadSupplyCorrectionEffectiveMovementMap === "function"
    ? di3ReadSupplyCorrectionEffectiveMovementMap(operationId)
    : { relations: [], fingerprint: "" };
  var physicalLotRows = lotRows || [];
  var allSourceLotRows = null;
  if ((correctionMap.relations || []).length) {
    allSourceLotRows = di3ReadTableValues("StockLots");
    var orderedProductLots = di3ApplySupplyCorrectionFifoOrderAliases(
      allLedgerRows || [], physicalLotRows, correctionMap, allSourceLotRows
    );
    physicalLotRows = di3ApplySupplyCorrectionReturnLotValuations(
      orderedProductLots.lot_rows, correctionMap.return_lot_revaluations || []
    );
  }

  // Tail planning must see both the corrected cost overlay and the immutable
  // root-lot tie-break identity, or a later ordinary sale could consume stale
  // return cost / a replacement layer in a different same-time order.
  var plan = di3BuildFifoTailPlanForProduct_(
    productId, tailLedgerRows, detailRows, physicalLotRows, activeAllocationRows, stateRows
  );
  if (plan.mode === "NO_NEW_EVENTS") return { mode: plan.mode, movements_replayed: 0, allocations_created: 0, allocations_replaced: 0, lots_updated: 0, movement_costs: {} };
  if (plan.mode === "PRODUCT_REPLAY_REQUIRED") {
    var replayLedgerRows = Array.isArray(allLedgerRows) ? allLedgerRows : di3ReadTableValues("StockLedger");
    var replayDetailRows = detailRows;
    var replayLotRows = physicalLotRows;
    var correctionSnapshot = null;
    if ((correctionMap.relations || []).length) {
      var fullLedgerRows = di3ReadTableValues("StockLedger");
      var fullDetailRows = di3ReadTableValues("StockMovementDetails");
      allSourceLotRows = allSourceLotRows || di3ReadTableValues("StockLots");
      correctionSnapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
        fullLedgerRows, fullDetailRows, allSourceLotRows, correctionMap
      );
      replayLedgerRows = correctionSnapshot.ledger_rows;
      replayDetailRows = correctionSnapshot.detail_rows;
      replayLotRows = correctionSnapshot.lot_rows;
    }
    var replay = di3BuildProductFifoReplayPlan_(
      productId, replayLedgerRows, replayDetailRows, replayLotRows
    );
    var replayId = operationId ? "OP:" + String(operationId) + ":PRODUCT:" + String(productId) : "RUN:" + String(runId) + ":PRODUCT:" + String(productId);
    var allocationRows = di3BuildFifoAllocationRows_(runId, replay.allocations, replayId);
    var productPhysicalLots = physicalLotRows.filter(function (row) { return String(row[1]) === String(productId); });
    var remainingFromReplay = {};
    if (correctionSnapshot) {
      remainingFromReplay = di3BuildSupplyCorrectionTargetLotRemainingMap(
        replay.remaining_lots, productPhysicalLots, correctionSnapshot.superseded_movement_ids
      );
    } else {
      replay.remaining_lots.forEach(function (lot) { remainingFromReplay[String(lot.lot_id)] = Number(lot.remaining_quantity); });
      productPhysicalLots.forEach(function (row) {
        if (!Object.prototype.hasOwnProperty.call(remainingFromReplay, String(row[0]))) {
          remainingFromReplay[String(row[0])] = Number(row[8]);
        }
      });
    }
    var replayContext = {
      replay_id: replayId,
      fifo_run_id: String(runId),
      operation_id: String(operationId || ""),
      scope_type: "PRODUCT",
      scope_json: JSON.stringify([String(productId)]),
      input_fingerprint: di3BuildCorrectionAwareProductFifoReplayInputFingerprint_(
        productId, replayLedgerRows, replayDetailRows, replayLotRows, correctionMap
      ),
      reason: "PRODUCT_REPLAY:" + String(plan.reason || "REPLAY"),
      archived_at: runCreatedAt,
      target_rows: allocationRows,
      target_remaining: remainingFromReplay,
      lot_rows: productPhysicalLots
    };
    var replaceResult = di3ReplaceFifoProjectionSafely_(function (row) { return String(row[4]) === String(productId); },
      allocationRows, productPhysicalLots, remainingFromReplay, productId, replayContext);
    return {
      mode: "PRODUCT_REPLAY", replay_reason: plan.reason, movements_replayed: replay.movement_count,
      allocations_created: allocationRows.length, allocations_replaced: replaceResult.allocations_removed,
      lots_updated: productPhysicalLots.length,
      movement_costs: replay.movement_costs
    };
  }
  var rowsToWrite = di3BuildFifoAllocationRows_(runId, plan.allocations);
  if (rowsToWrite.length) di3AppendTableRows("StockAllocations", rowsToWrite);
  var updated = di3UpdateLotRemainingRows_(physicalLotRows, plan.remaining_by_lot);
  return {
    mode: "INCREMENTAL", movements_replayed: plan.events.length,
    allocations_created: rowsToWrite.length, allocations_replaced: 0,
    lots_updated: updated, movement_costs: plan.movement_costs
  };
}

function di3PreflightFifoForProducts_(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds, existingLedgerRows) {
  // Callers that already loaded the current ledger can pass that exact pre-write
  // snapshot; avoid an otherwise redundant full-table read during preflight.
  var currentLedgerRows = Array.isArray(existingLedgerRows) ? existingLedgerRows : di3ReadTableValues("StockLedger");
  var currentIds = {};
  currentLedgerRows.forEach(function (row) { currentIds[String(row[0])] = true; });
  var newRows = (candidateLedgerRows || []).filter(function (row) { return !currentIds[String(row[0])]; });
  var newProductIds = {};
  newRows.forEach(function (row) { if (row[3]) newProductIds[String(row[3])] = true; });
  (productIds || []).forEach(function (id) { if (id && newProductIds[String(id)]) newProductIds[String(id)] = true; });
  var stateRows = di3ReadTableValues("FifoProductState");
  var activeAllocations = di3ReadTableValues("StockAllocations");
  var correctionMap = typeof di3ReadSupplyCorrectionEffectiveMovementMap === "function"
    ? di3ReadSupplyCorrectionEffectiveMovementMap()
    : { relations: [], fingerprint: "" };
  var preflightLotRows = candidateLotRows || [];
  var allSourceLots = null;
  if ((correctionMap.relations || []).length) {
    allSourceLots = di3ReadTableValues("StockLots");
    (candidateLotRows || []).forEach(function (candidateLot) {
      if (!allSourceLots.some(function (row) { return String(row[0]) === String(candidateLot[0]); })) {
        allSourceLots.push(candidateLot.slice());
      }
    });
    var orderedPreflightLots = di3ApplySupplyCorrectionFifoOrderAliases(
      candidateLedgerRows, preflightLotRows, correctionMap, allSourceLots
    );
    preflightLotRows = di3ApplySupplyCorrectionReturnLotValuations(
      orderedPreflightLots.lot_rows, correctionMap.return_lot_revaluations || []
    );
  }
  Object.keys(newProductIds).forEach(function (productId) {
    var tailRows = newRows.filter(function (row) { return String(row[3]) === productId; });
    var plan = di3BuildFifoTailPlanForProduct_(productId, tailRows, candidateDetailRows, preflightLotRows, activeAllocations, stateRows);
    if (plan.mode === "PRODUCT_REPLAY_REQUIRED") {
      if ((correctionMap.relations || []).length) {
        var correctionSnapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
          ledgerRows, detailRows, allSourceLots, correctionMap
        );
        di3BuildProductFifoReplayPlan_(
          productId, correctionSnapshot.ledger_rows, correctionSnapshot.detail_rows, correctionSnapshot.lot_rows
        );
      } else {
        di3BuildProductFifoReplayPlan_(productId, candidateLedgerRows, candidateDetailRows, preflightLotRows);
      }
    }
  });
  return { products_checked: Object.keys(newProductIds).length, tail_movements_checked: newRows.length };
}


/** Preflight candidate events while loading only histories/projections for affected products. */
/** Public cross-module facade for read-only scoped FIFO preflight. */
function di3PreflightFifoForProductsScoped(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds) {
  return di3PreflightFifoForProductsScoped_(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds);
}

function di3PreflightFifoForProductsScoped_(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds) {
  var productSet = Object.create(null);
  (productIds || []).forEach(function (id) { if (id != null && String(id)) productSet[String(id)] = true; });
  (candidateLedgerRows || []).forEach(function (row) { if (row[3]) productSet[String(row[3])] = true; });
  var productKeys = Object.keys(productSet);
  if (!productKeys.length) return { products_checked: 0, tail_movements_checked: 0 };

  // Load the complete history only for the affected products. Preserve physical row numbers
  // because a backdated event can require deterministic product replay.
  var currentLedger = di3ReadTaggedRowsByColumnValues_("StockLedger", 3, productKeys);
  var currentMovementIds = Object.create(null);
  currentLedger.forEach(function (row) { currentMovementIds[String(row[0])] = true; });
  var currentLedgerLastRow = di3GetSheetOrThrow("StockLedger").getLastRow();
  var newRows = [];
  (candidateLedgerRows || []).forEach(function (row, index) {
    var productId = String(row[3] || "");
    if (!productSet[productId] || currentMovementIds[String(row[0])]) return;
    var copy = row.slice();
    copy._di3RowNumber = currentLedgerLastRow + newRows.length + 1;
    newRows.push(copy);
    currentMovementIds[String(copy[0])] = true;
  });
  if (!newRows.length) return { products_checked: 0, tail_movements_checked: 0 };

  var ledgerRows = currentLedger.concat(newRows);
  var movementIds = [];
  var movementSet = Object.create(null);
  ledgerRows.forEach(function (row) {
    var id = String(row[0] || "");
    if (id && !movementSet[id]) { movementSet[id] = true; movementIds.push(id); }
  });
  var detailRows = di3ReadTaggedRowsByColumnValues_("StockMovementDetails", 0, movementIds);
  var detailIds = Object.create(null);
  detailRows.forEach(function (row) { detailIds[String(row[0])] = true; });
  var detailLastRow = di3GetSheetOrThrow("StockMovementDetails").getLastRow();
  (candidateDetailRows || []).forEach(function (row, index) {
    var id = String(row[0] || "");
    if (!id || detailIds[id] || !movementSet[id]) return;
    var copy = row.slice();
    copy._di3RowNumber = detailLastRow + 1;
    detailRows.push(copy);
    detailIds[id] = true;
  });

  var lotRows = di3ReadTaggedRowsByColumnValues_("StockLots", 1, productKeys);
  var lotMovementIds = Object.create(null);
  lotRows.forEach(function (row) { lotMovementIds[String(row[2])] = true; });
  var lotLastRow = di3GetSheetOrThrow("StockLots").getLastRow();
  (candidateLotRows || []).forEach(function (row, index) {
    var movementId = String(row[2] || "");
    if (!movementId || lotMovementIds[movementId] || !movementSet[movementId]) return;
    var copy = row.slice();
    copy._di3RowNumber = lotLastRow + 1;
    lotRows.push(copy);
    lotMovementIds[movementId] = true;
  });

  var correctionMap = typeof di3ReadSupplyCorrectionEffectiveMovementMap === "function"
    ? di3ReadSupplyCorrectionEffectiveMovementMap()
    : { relations: [], fingerprint: "" };
  var correctionLedgerRows = null, correctionDetailRows = null, correctionLotRows = null;
  if ((correctionMap.relations || []).length) {
    correctionLedgerRows = di3ReadTableValues("StockLedger");
    var correctionMovementIds = Object.create(null);
    correctionLedgerRows.forEach(function (row) { correctionMovementIds[String(row[0])] = true; });
    newRows.forEach(function (row) {
      if (!correctionMovementIds[String(row[0])]) correctionLedgerRows.push(row.slice());
    });
    correctionDetailRows = di3ReadTableValues("StockMovementDetails");
    var correctionDetailIds = Object.create(null);
    correctionDetailRows.forEach(function (row) { correctionDetailIds[String(row[0])] = true; });
    (candidateDetailRows || []).forEach(function (row) {
      if (movementSet[String(row[0])] && !correctionDetailIds[String(row[0])]) {
        correctionDetailRows.push(row.slice());
        correctionDetailIds[String(row[0])] = true;
      }
    });
    correctionLotRows = di3ReadTableValues("StockLots");
    var correctionLotIds = Object.create(null);
    correctionLotRows.forEach(function (row) { correctionLotIds[String(row[0])] = true; });
    (candidateLotRows || []).forEach(function (row) {
      if (movementSet[String(row[2])] && !correctionLotIds[String(row[0])]) {
        correctionLotRows.push(row.slice());
        correctionLotIds[String(row[0])] = true;
      }
    });
    var orderedScopedLots = di3ApplySupplyCorrectionFifoOrderAliases(
      correctionLedgerRows, lotRows, correctionMap, correctionLotRows
    );
    lotRows = di3ApplySupplyCorrectionReturnLotValuations(
      orderedScopedLots.lot_rows, correctionMap.return_lot_revaluations || []
    );
  }
  var stateRows = di3ReadTaggedRowsByColumnValues_("FifoProductState", 0, productKeys);
  var activeAllocations = di3ReadTaggedRowsByColumnValues_("StockAllocations", 4, productKeys);
  var productsChecked = 0;
  var tailCount = 0;
  var newProductIds = Object.create(null);
  newRows.forEach(function (row) { newProductIds[String(row[3])] = true; });
  Object.keys(newProductIds).forEach(function (productId) {
    var tailRows = newRows.filter(function (row) { return String(row[3]) === productId; });
    tailCount += tailRows.length;
    var plan = di3BuildFifoTailPlanForProduct_(productId, tailRows, detailRows, lotRows, activeAllocations, stateRows);
    if (plan.mode === "PRODUCT_REPLAY_REQUIRED") {
      if ((correctionMap.relations || []).length) {
        var correctionSnapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
          correctionLedgerRows, correctionDetailRows, correctionLotRows, correctionMap
        );
        di3BuildProductFifoReplayPlan_(
          productId, correctionSnapshot.ledger_rows, correctionSnapshot.detail_rows, correctionSnapshot.lot_rows
        );
      } else {
        di3BuildProductFifoReplayPlan_(productId, ledgerRows, detailRows, lotRows);
      }
    }
    productsChecked++;
  });
  return { products_checked: productsChecked, tail_movements_checked: tailCount };
}


/**
 * Public cross-module facade for the read-only, product-scoped FIFO preflight.
 * Caller must already own ScriptLock so the ledger/detail/lot snapshots stay coherent.
 */
function di3PreflightFifoForProductScoped(productId, candidateLedgerRow, candidateDetailRow, candidateLotRow, existingLedgerMatch) {
  return di3PreflightFifoForProductScoped_(productId, candidateLedgerRow, candidateDetailRow, candidateLotRow, existingLedgerMatch);
}

/** Preflight one candidate stock movement using only that product's history and current FIFO projection. */
function di3PreflightFifoForProductScoped_(productId, candidateLedgerRow, candidateDetailRow, candidateLotRow, existingLedgerMatch) {
  // The caller already performs an exact event_key lookup. Reuse that record and
  // avoid a product-wide Ledger scan unless a backdated/repair replay is required.
  var candidate = existingLedgerMatch ? existingLedgerMatch.values.slice() : candidateLedgerRow.slice();
  if (existingLedgerMatch) candidate._di3RowNumber = Number(existingLedgerMatch.row_number);
  else if (candidateLedgerRow._di3RowNumber) candidate._di3RowNumber = Number(candidateLedgerRow._di3RowNumber);
  else candidate._di3RowNumber = di3GetSheetOrThrow("StockLedger").getLastRow() + 1;

  var productLots = di3ReadTaggedRowsByColumnValue_("StockLots", 1, productId);
  if (candidateLotRow) {
    var candidateLotExists = productLots.some(function (row) { return String(row[0]) === String(candidateLotRow[0]); });
    if (!candidateLotExists) {
      var newLot = candidateLotRow.slice();
      newLot._di3RowNumber = di3GetSheetOrThrow("StockLots").getLastRow() + 1;
      productLots.push(newLot);
    }
  }
  var detailRows = di3ReadTaggedRowsByColumnValue_("StockMovementDetails", 0, candidate[0]);
  if (candidateDetailRow && !detailRows.some(function (row) { return String(row[0]) === String(candidateDetailRow[0]); })) {
    detailRows.push(candidateDetailRow.slice());
  }
  var correctionMap = typeof di3ReadSupplyCorrectionEffectiveMovementMap === "function"
    ? di3ReadSupplyCorrectionEffectiveMovementMap()
    : { relations: [], fingerprint: "" };
  var fullCorrectionLedger = null, fullCorrectionDetails = null, fullCorrectionLots = null;
  if ((correctionMap.relations || []).length) {
    fullCorrectionLedger = di3ReadTableValues("StockLedger");
    if (!fullCorrectionLedger.some(function (row) { return String(row[0]) === String(candidate[0]); })) {
      fullCorrectionLedger.push(candidate.slice());
    }
    fullCorrectionDetails = di3ReadTableValues("StockMovementDetails");
    if (candidateDetailRow && !fullCorrectionDetails.some(function (row) { return String(row[0]) === String(candidateDetailRow[0]); })) {
      fullCorrectionDetails.push(candidateDetailRow.slice());
    }
    fullCorrectionLots = di3ReadTableValues("StockLots");
    if (candidateLotRow && !fullCorrectionLots.some(function (row) { return String(row[0]) === String(candidateLotRow[0]); })) {
      fullCorrectionLots.push(candidateLotRow.slice());
    }
    var orderedPreflightLots = di3ApplySupplyCorrectionFifoOrderAliases(
      fullCorrectionLedger, productLots, correctionMap, fullCorrectionLots
    );
    productLots = di3ApplySupplyCorrectionReturnLotValuations(
      orderedPreflightLots.lot_rows, correctionMap.return_lot_revaluations || []
    );
  }
  // Only allocations belonging to this movement can indicate a partial retry.
  var allocations = di3ReadTaggedRowsByColumnValue_("StockAllocations", 2, candidate[0]);
  var stateRows = di3ReadTaggedRowsByColumnValue_("FifoProductState", 0, productId);
  var tailPlan = di3BuildFifoTailPlanForProduct_(productId, [candidate], detailRows, productLots, allocations, stateRows);
  if (tailPlan.mode === "PRODUCT_REPLAY_REQUIRED") {
    if ((correctionMap.relations || []).length) {
      var correctionSnapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
        fullCorrectionLedger, fullCorrectionDetails, fullCorrectionLots, correctionMap
      );
      di3BuildProductFifoReplayPlan_(
        productId, correctionSnapshot.ledger_rows, correctionSnapshot.detail_rows, correctionSnapshot.lot_rows
      );
    } else {
      var productLedgerRows = di3ReadTaggedRowsByColumnValue_("StockLedger", 3, productId);
      if (!productLedgerRows.some(function (row) { return String(row[0]) === String(candidate[0]); })) {
        productLedgerRows.push(candidate);
      }
      var movementIds = productLedgerRows.map(function (row) { return String(row[0]); });
      var allDetails = di3ReadTaggedRowsByColumnValues_("StockMovementDetails", 0, movementIds);
      if (candidateDetailRow && !allDetails.some(function (row) { return String(row[0]) === String(candidateDetailRow[0]); })) {
        allDetails.push(candidateDetailRow.slice());
      }
      di3BuildProductFifoReplayPlan_(productId, productLedgerRows, allDetails, productLots);
    }
  }
  return { status: "READY", mode: tailPlan.mode, product_id: String(productId) };
}

function di3SetFifoLedgerSequenceCursor_(sequence) {
  sequence = Number(sequence);
  if (!Number.isSafeInteger(sequence) || sequence < 0) throw new Error("Некорректный fifo_ledger_sequence_cursor.");
  di3SetAppMetaValue("fifo_ledger_sequence_cursor", sequence);
  // The cursor controls which immutable ledger events the next incremental
  // replay will read. Advancing it is therefore a commit boundary, not a
  // best-effort cache write.
  var verified = di3GetAppMetaValue("fifo_ledger_sequence_cursor");
  if (verified === "" || verified === null || verified === undefined ||
      !Number.isSafeInteger(Number(verified)) || Number(verified) !== sequence) {
    throw di3FifoReplayIntegrityError_("Не удалось подтвердить сохранение fifo_ledger_sequence_cursor: ожидалось " +
      sequence + ", прочитано " + String(verified) + ".");
  }
}

function di3BuildFifoProductStateRows_(productIds, ledgerRows, lotRows) {
  var ids = {};
  (productIds || []).forEach(function (id) { if (id) ids[String(id)] = true; });
  var aggregates = {};
  Object.keys(ids).forEach(function (id) {
    aggregates[id] = { product_id: id, last: null, last_sequence: 0, movement_count: 0, remaining: 0, unknown_remaining: false };
  });
  (ledgerRows || []).forEach(function (row) {
    var id = String(row[3] || "");
    if (!ids[id]) return;
    var sequence = Number(row[12]);
    if (!Number.isSafeInteger(sequence) || sequence <= 0) throw new Error("Невалидный ledger_sequence при построении FifoProductState для движения " + row[0] + ".");
    var event = { movement_id: String(row[0]), effective_at: row[7], recorded_at: row[8] };
    var agg = aggregates[id];
    agg.movement_count++;
    agg.last_sequence = Math.max(agg.last_sequence, sequence);
    if (!agg.last || di3FifoEventCompare(event, agg.last) > 0) agg.last = event;
  });
  (lotRows || []).forEach(function (row) {
    var id = String(row[1] || "");
    if (!ids[id]) return;
    if (row[13] === "" || row[13] == null || !Number.isFinite(Number(row[13]))) aggregates[id].unknown_remaining = true;
    else aggregates[id].remaining += Number(row[13]);
  });
  return Object.keys(aggregates).map(function (id) {
    var agg = aggregates[id];
    return [id, agg.last ? agg.last.effective_at : "", agg.last ? agg.last.recorded_at : "",
      agg.last ? agg.last.movement_id : "", agg.last_sequence, agg.movement_count,
      agg.unknown_remaining ? "" : agg.remaining, new Date()];
  });
}

function di3BuildIncrementalFifoProductStateRow_(productId, tailLedgerRows, lotRows, previousStateRow) {
  var lastEvent = previousStateRow ? {
    movement_id: String(previousStateRow[3]), effective_at: previousStateRow[1], recorded_at: previousStateRow[2]
  } : null;
  var movementCount = previousStateRow ? Number(previousStateRow[5]) || 0 : 0;
  var lastProcessedSequence = previousStateRow ? Number(previousStateRow[4]) || 0 : 0;
  (tailLedgerRows || []).forEach(function (row) {
    var sequence = Number(row[12]);
    if (!Number.isSafeInteger(sequence) || sequence <= 0) throw new Error("Невалидный ledger_sequence при обновлении FifoProductState для движения " + row[0] + ".");
    var event = { movement_id: String(row[0]), effective_at: row[7], recorded_at: row[8] };
    movementCount++;
    lastProcessedSequence = Math.max(lastProcessedSequence, sequence);
    if (!lastEvent || di3FifoEventCompare(event, lastEvent) > 0) lastEvent = event;
  });
  var remaining = 0, unknownRemaining = false;
  (lotRows || []).forEach(function (row) {
    if (row[13] === "" || row[13] == null || !Number.isFinite(Number(row[13]))) unknownRemaining = true;
    else remaining += Number(row[13]);
  });
  return [String(productId), lastEvent ? lastEvent.effective_at : "", lastEvent ? lastEvent.recorded_at : "",
    lastEvent ? lastEvent.movement_id : "", lastProcessedSequence, movementCount,
    unknownRemaining ? "" : remaining, new Date()];
}

function di3UpsertFifoProductStateRows_(stateRowsToWrite) {
  if (!stateRowsToWrite || !stateRowsToWrite.length) return 0;
  var productIds = stateRowsToWrite.map(function (row) { return String(row[0] || ""); });
  if (productIds.some(function (id) { return !id; }) || new Set(productIds).size !== productIds.length) {
    throw di3FifoReplayIntegrityError_("FifoProductState: empty or duplicate product_id in target rows.");
  }
  var existing = di3ReadRowsByColumnValues("FifoProductState", 0, productIds);
  var rowById = Object.create(null);
  existing.forEach(function (match) {
    var id = String(match.values[0] || "");
    if (!id || rowById[id]) throw di3FifoReplayIntegrityError_("FifoProductState: duplicate existing product_id " + id + ".");
    rowById[id] = Number(match.row_number);
  });
  var sheet = di3GetSheetOrThrow("FifoProductState");
  var append = [];
  stateRowsToWrite.forEach(function (row) {
    var rowNumber = rowById[String(row[0])];
    if (rowNumber) sheet.getRange(rowNumber, 1, 1, DI3_TABLE_SCHEMAS.FifoProductState.length).setValues([row]);
    else append.push(row);
  });
  if (append.length) di3AppendTableRows("FifoProductState", append);

  // FIFO replay must not commit with a stale incremental product-state cache.
  // Read-back also makes partial updates/append safe to resume on the next run.
  var verified = di3ReadRowsByColumnValues("FifoProductState", 0, productIds);
  var verifiedById = Object.create(null);
  verified.forEach(function (match) {
    var id = String(match.values[0] || "");
    if (!id || verifiedById[id]) throw di3FifoReplayIntegrityError_("FifoProductState: duplicate product_id after write " + id + ".");
    verifiedById[id] = match.values;
  });
  stateRowsToWrite.forEach(function (expected) {
    var id = String(expected[0]);
    var actual = verifiedById[id];
    if (!actual || di3BuildFifoFingerprint(actual) !== di3BuildFifoFingerprint(expected)) {
      throw di3FifoReplayIntegrityError_("FifoProductState: target row was not persisted for product " + id + ".");
    }
  });
  return stateRowsToWrite.length;
}

/**
 * Public cross-module FIFO rebuild API. Caller must already own ScriptLock;
 * this facade deliberately does not acquire another lock.
 */
function di3RebuildFifoAllocations(reason, affectedProductIds, options) {
  return di3RebuildFifoAllocations_(reason, affectedProductIds, options);
}

function di3RebuildFifoAllocations_(reason, affectedProductIds, options) {
  options = options || {};
  var operationId = String(options.operation_id || "");
  var ledgerSheet = di3GetSheetOrThrow("StockLedger");
  var ledgerCount = Math.max(0, ledgerSheet.getLastRow() - 1);
  var sequenceIndex = di3ReadLedgerSequenceIndex_();
  var maxLedgerSequence = sequenceIndex.max_sequence;
  var isFullReplay = !Array.isArray(affectedProductIds) || !affectedProductIds.length;
  var pendingOperationRun = di3GetPendingFifoRunForOperation_(operationId);
  if (pendingOperationRun) {
    if (pendingOperationRun.scope_type === "FULL") isFullReplay = true;
    else if (isFullReplay) throw new Error("Нельзя запускать отдельный full rebuild поверх незавершённого operation-backed FIFO run.");
  }
  var cursorRaw = di3GetAppMetaValue("fifo_ledger_sequence_cursor");
  var cursor = cursorRaw == null || cursorRaw === "" ? null : Number(cursorRaw);
  var stateVersion = di3GetAppMetaValue("fifo_state_version");
  if (!isFullReplay && (String(stateVersion) !== DI3_FIFO_STATE_VERSION ||
      !Number.isSafeInteger(cursor) || cursor < 0 || cursor > maxLedgerSequence)) isFullReplay = true;

  // Correction relations are part of the immutable FIFO input. A changed
  // committed relation map invalidates the prior projection and forces a full
  // replay, including REMOVE-only products with no new ledger tail.
  var correctionMap = di3ReadSupplyCorrectionEffectiveMovementMap(operationId);
  var storedCorrectionFingerprint = String(di3GetAppMetaValue("fifo_supply_correction_fingerprint") || "");
  if (!isFullReplay && storedCorrectionFingerprint !== correctionMap.fingerprint) isFullReplay = true;

  var ledgerRows = null, detailRows = null, lotRows = null, allLotRows = null, newLedgerRows = [];
  var productIds = [], candidateReplay = null, effectiveSnapshot = null;
  if (isFullReplay) {
    ledgerRows = di3ReadTableValues("StockLedger");
    detailRows = di3ReadTableValues("StockMovementDetails");
    lotRows = di3ReadTableValues("StockLots");
    effectiveSnapshot = di3BuildSupplyCorrectionEffectiveFifoSnapshot(
      ledgerRows, detailRows, lotRows, correctionMap
    );
    ledgerRows = effectiveSnapshot.ledger_rows;
    detailRows = effectiveSnapshot.detail_rows;
    lotRows = effectiveSnapshot.lot_rows;
    allLotRows = effectiveSnapshot.all_lot_rows;
    productIds = Array.from(new Set(
      ledgerRows.map(function (row) { return String(row[3] || ""); })
        .concat(effectiveSnapshot.affected_product_ids).filter(Boolean)
    ));
    candidateReplay = di3BuildFifoReplayPlan(ledgerRows, detailRows, lotRows, null);
  } else {
    // Scan narrow identity columns, then read full rows only for sequences beyond the cursor.
    newLedgerRows = di3ReadFifoLedgerTail_(cursor, sequenceIndex);
    productIds = Array.from(new Set(newLedgerRows.map(function (row) { return String(row[3] || ""); }).filter(Boolean)));
  }

  var fingerprintLedgerRows = (isFullReplay ? ledgerRows : newLedgerRows).slice()
    .sort(function (a, b) { return Number(a[12]) - Number(b[12]); });
  var runInputFingerprint = isFullReplay
    ? di3BuildFifoFingerprint({
        replay_input: di3BuildFifoReplayInputFingerprint_(null, ledgerRows, detailRows, lotRows),
        supply_correction_relation_fingerprint: correctionMap.fingerprint
      })
    : di3BuildFifoFingerprint({ mode: "INCREMENTAL_TAIL", ledger: fingerprintLedgerRows,
        supply_correction_relation_fingerprint: correctionMap.fingerprint });
  var run = di3CreateFifoRun_(isFullReplay ? "FULL_REPLAY:" + (reason || "MANUAL") : (reason || "INCREMENTAL"),
    ledgerCount, 0, productIds.length, {
      operation_id: operationId,
      scope_type: isFullReplay ? "FULL" : "PRODUCT_SET",
      scope_json: isFullReplay ? "FULL" : JSON.stringify(productIds.slice().sort()),
      input_fingerprint: runInputFingerprint,
      full_replay: isFullReplay,
      allow_resume_empty_tail: !isFullReplay && !newLedgerRows.length
    });
  var runProductIds = productIds.slice();
  if (run.scope_type === "PRODUCT_SET" && run.scope_json) {
    try {
      var savedScope = JSON.parse(run.scope_json);
      if (Array.isArray(savedScope)) runProductIds = savedScope.map(String);
    } catch (ignoreScopeJson) {
      throw new Error("FifoAllocationRuns содержит некорректный scope_json у run " + run.run_id + ".");
    }
  }
  var created = 0, replaced = 0, replayedMovements = 0, updatedLots = 0;
  var fullReplayStateRows = null;
  try {
    var recoveredReplay = di3RecoverPendingFifoReplaysForRun_(run, reason);
    created += Number(recoveredReplay.allocations_written || 0);
    replaced += Number(recoveredReplay.allocations_removed || 0);
    updatedLots += Number(recoveredReplay.lots_updated || 0);
    replayedMovements += Number(recoveredReplay.movements_replayed || 0);
    if (isFullReplay) {
      var fullRows = di3BuildFifoAllocationRows_(run.run_id, candidateReplay.allocations, run.replay_id);
      var remaining = di3BuildSupplyCorrectionTargetLotRemainingMap(
        candidateReplay.remaining_lots, allLotRows, effectiveSnapshot.superseded_movement_ids
      );
      var fullReplayContext = {
        replay_id: run.replay_id,
        fifo_run_id: String(run.run_id),
        operation_id: operationId,
        scope_type: "FULL",
        scope_json: "FULL",
        input_fingerprint: di3BuildFifoFingerprint({
          replay_input: di3BuildFifoReplayInputFingerprint_(null, ledgerRows, detailRows, lotRows),
          supply_correction_relation_fingerprint: correctionMap.fingerprint
        }),
        reason: "FULL_REPLAY:" + String(reason || "MANUAL"),
        archived_at: run.created_at,
        target_rows: fullRows,
        target_remaining: remaining,
        lot_rows: allLotRows
      };
      var fullReplace = di3ReplaceFifoProjectionSafely_(function () { return true; }, fullRows, allLotRows, remaining, null, fullReplayContext);
      updatedLots = (allLotRows || []).filter(function (row) { return Object.prototype.hasOwnProperty.call(remaining, String(row[0])); }).length;
      created = fullRows.length;
      replaced = fullReplace.allocations_removed;
      replayedMovements = candidateReplay.movement_count;
      var allLotRowsForState = di3ApplySupplyCorrectionReturnLotValuations(
        allLotRows || [], correctionMap.return_lot_revaluations || []
      );
      fullReplayStateRows = di3BuildFifoProductStateRows_(productIds, ledgerRows, allLotRowsForState.map(function (row) {
        var copy = row.slice(); copy[13] = remaining[String(row[0])];
        if (row._di3RowNumber) copy._di3RowNumber = row._di3RowNumber;
        if (row._di3FifoOrderLotId != null) copy._di3FifoOrderLotId = row._di3FifoOrderLotId;
        return copy;
      }));
    } else {
      var stateRowsToWrite = [];
      productIds.forEach(function (productId) {
        var ledgerTailForProduct = newLedgerRows.filter(function (row) { return String(row[3]) === productId; });
        var productLots = di3ReadTaggedRowsByColumnValue_("StockLots", 1, productId);
        if ((correctionMap.relations || []).length) {
          var sourceLotsForAliases = di3ReadTableValues("StockLots");
          productLots = di3ApplySupplyCorrectionFifoOrderAliases(
            [], productLots, correctionMap, sourceLotsForAliases
          ).lot_rows;
          productLots = di3ApplySupplyCorrectionReturnLotValuations(
            productLots, correctionMap.return_lot_revaluations || []
          );
        }
        var productStateRows = di3ReadTaggedRowsByColumnValue_("FifoProductState", 0, productId);
        var productState = productStateRows.length ? productStateRows[0] : null;
        // Recovery may resume after the product state was written but before the
        // global ledger cursor. Ignore tail rows already represented by that state.
        var lastProcessedSequence = productState ? Number(productState[4]) || 0 : 0;
        var tailRows = ledgerTailForProduct.filter(function (row) { return Number(row[12]) > lastProcessedSequence; });
        if (!tailRows.length) return;
        var tailMovementIds = tailRows.map(function (row) { return String(row[0]); });
        var tailDetails = di3ReadTaggedRowsByColumnValues_("StockMovementDetails", 0, tailMovementIds);
        var productAllocations = di3ReadTaggedRowsByColumnValues_("StockAllocations", 2, tailMovementIds);
        var tailPlan = di3BuildFifoTailPlanForProduct_(productId, tailRows, tailDetails, productLots, productAllocations, productStateRows);
        var productLedgerRows = null;
        var productDetails = tailDetails;
        if (tailPlan.mode === "PRODUCT_REPLAY_REQUIRED") {
          productLedgerRows = di3ReadTaggedRowsByColumnValue_("StockLedger", 3, productId);
          productDetails = di3ReadTaggedRowsByColumnValues_("StockMovementDetails", 0,
            productLedgerRows.map(function (row) { return String(row[0]); }));
        }
        var result = di3ApplyIncrementalFifoForProduct_(productId, run.run_id, tailRows, productDetails,
          productLots, productAllocations, productStateRows, productLedgerRows, operationId, run.created_at);
        created += result.allocations_created;
        replaced += result.allocations_replaced;
        replayedMovements += result.movements_replayed;
        updatedLots += result.lots_updated;
        if (productLedgerRows) {
          stateRowsToWrite.push.apply(stateRowsToWrite,
            di3BuildFifoProductStateRows_([productId], productLedgerRows, productLots));
        } else {
          stateRowsToWrite.push(di3BuildIncrementalFifoProductStateRow_(productId, tailRows, productLots, productState));
        }
      });
      if (stateRowsToWrite.length) di3UpsertFifoProductStateRows_(stateRowsToWrite);
      if (runProductIds.length && typeof di3RunFifoReplayProjectionHooks === "function") {
        di3RunFifoReplayProjectionHooks({
          reason: reason || "FIFO_RECALCULATION",
          run_id: run.run_id,
          product_ids: runProductIds
        });
      }
    }
    if (isFullReplay && typeof di3RunFifoReplayProjectionHooks === "function") {
      di3RunFifoReplayProjectionHooks({
        reason: reason || "FIFO_FULL_REBUILD",
        run_id: run.run_id,
        product_ids: productIds
      });
    }
    if (fullReplayStateRows) di3UpsertFifoProductStateRows_(fullReplayStateRows);
    di3SetFifoLedgerSequenceCursor_(maxLedgerSequence);
    di3SetAppMetaValue("fifo_state_version", DI3_FIFO_STATE_VERSION);
    di3CommitFifoReplayEventsForRun_(run.run_id);
    di3UpdateFifoRunStatus_(run.row_number, "COMMITTED", new Date(), "", created);
    // Store only after the projection and replay run are committed. If the
    // process stops earlier, the next invocation still detects the mismatch.
    var hasPendingCorrectionForRun = operationId && correctionMap.relations.some(function (relation) {
      return String(relation.operation_id) === operationId;
    });
    if (!hasPendingCorrectionForRun) {
      di3SetAppMetaValue("fifo_supply_correction_fingerprint", correctionMap.fingerprint);
    }
    return {
      run_id: run.run_id, run_sequence: run.run_sequence,
      allocations_created: created, allocations_replaced: replaced,
      movements_replayed: replayedMovements, products_replayed: productIds.length,
      lots_updated: updatedLots, mode: isFullReplay ? "FULL_REPLAY" : "INCREMENTAL_TAIL"
    };
  } catch (error) {
    try { di3UpdateFifoRunStatus_(run.row_number, "FAILED", "", error && error.stack ? error.stack : String(error), created); } catch (ignore) {}
    throw error;
  }
}

/** Ensures the incremental FIFO projection is bootstrapped. Full replay remains the verification baseline. */
function di3EnsureIncrementalFifoReady_() {
  if (!di3GetSpreadsheet().getSheetByName("_AppMeta")) return { status: "SCHEMAS_NOT_READY" };
  var version = di3GetAppMetaValue("fifo_state_version");
  var cursorRaw = di3GetAppMetaValue("fifo_ledger_sequence_cursor");
  var cursor = cursorRaw === "" || cursorRaw == null ? null : Number(cursorRaw);
  var sequenceIndex = di3ReadLedgerSequenceIndex_();
  var maxLedgerSequence = sequenceIndex.max_sequence;
  if (String(version) === DI3_FIFO_STATE_VERSION && Number.isSafeInteger(cursor) &&
      cursor >= 0 && cursor <= maxLedgerSequence) {
    return { status: cursor === maxLedgerSequence ? "ALREADY_READY" : "PENDING_LEDGER_TAIL",
      cursor: cursor, max_ledger_sequence: maxLedgerSequence, ledger_rows: sequenceIndex.movement_count };
  }
  if (sequenceIndex.movement_count && typeof di3GetPendingStockOperations_ === "function") {
    var pending = di3GetPendingStockOperations();
    if (pending.length) return { status: "PENDING_OPERATIONS", pending_operations: pending.length,
      message: "FIFO bootstrap отложен: сначала восстанови незавершённые складские операции." };
  }
  var result = sequenceIndex.movement_count
    ? di3RebuildFifoAllocations_("FIFO_INCREMENTAL_BOOTSTRAP", null)
    : { mode: "EMPTY", allocations_created: 0, movements_replayed: 0 };
  di3SetAppMetaValue("fifo_state_version", DI3_FIFO_STATE_VERSION);
  di3SetFifoLedgerSequenceCursor_(maxLedgerSequence);
  if (!sequenceIndex.movement_count) di3UpsertFifoProductStateRows_([]);
  return { status: "READY", bootstrap: result, max_ledger_sequence: maxLedgerSequence };
}

/** Full FIFO reconstruction is mutating and therefore always requires a menu confirmation. */


/** Pure archive/event consistency audit; safe for read-only diagnostics and Node tests. */
function di3BuildFifoReplayArchiveDiagnostics_(runRows, allocationArchiveRows, lotArchiveRows, eventRows) {
  var errors = [], warnings = [];
  var runsById = Object.create(null), allocationIds = Object.create(null), lotArchiveIds = Object.create(null);
  var eventIds = Object.create(null), allocationsByReplay = Object.create(null), lotsByReplay = Object.create(null);
  var eventsByReplay = Object.create(null), latestByReplay = Object.create(null), eventRunIds = Object.create(null);
  (runRows || []).forEach(function (row) {
    var runId = String(row[0] || "");
    if (!runId) { errors.push("FifoAllocationRuns: пустой run_id."); return; }
    if (runsById[runId]) errors.push("FifoAllocationRuns: повторный run_id " + runId + ".");
    runsById[runId] = row;
  });
  (allocationArchiveRows || []).forEach(function (row) {
    var archiveId = String(row[0] || ""), replayId = String(row[1] || "");
    if (!archiveId || !replayId || !String(row[4] || "")) {
      errors.push("FifoAllocationArchive: пустой archive_row_id, replay_id или source_allocation_id.");
      return;
    }
    if (allocationIds[archiveId]) errors.push("FifoAllocationArchive: повторный archive_row_id " + archiveId + ".");
    allocationIds[archiveId] = true;
    if (!allocationsByReplay[replayId]) allocationsByReplay[replayId] = [];
    allocationsByReplay[replayId].push(row.slice(4, 18));
  });
  (lotArchiveRows || []).forEach(function (row) {
    var archiveId = String(row[0] || ""), replayId = String(row[1] || "");
    if (!archiveId || !replayId || !String(row[2] || "") || !String(row[3] || "")) {
      errors.push("FifoLotCacheArchive: пустой archive_row_id, replay_id, lot_id или product_id.");
      return;
    }
    if (lotArchiveIds[archiveId]) errors.push("FifoLotCacheArchive: повторный archive_row_id " + archiveId + ".");
    lotArchiveIds[archiveId] = true;
    if (!lotsByReplay[replayId]) lotsByReplay[replayId] = [];
    lotsByReplay[replayId].push([String(row[2]), String(row[3]), row[4]]);
  });
  (eventRows || []).forEach(function (row) {
    var eventId = String(row[0] || ""), replayId = String(row[1] || "");
    var sequence = Number(row[2]), eventType = String(row[3] || ""), runId = String(row[4] || "");
    if (!eventId || !replayId || !runId || !Number.isSafeInteger(sequence) || sequence <= 0) {
      errors.push("FifoReplayEvents: пустая идентичность или некорректный event_sequence.");
      return;
    }
    if (eventIds[eventId]) errors.push("FifoReplayEvents: повторный replay_event_id " + eventId + ".");
    eventIds[eventId] = true;
    if (!runsById[runId]) errors.push("FifoReplayEvents: replay " + replayId + " ссылается на отсутствующий run " + runId + ".");
    else if (String(runsById[runId][10] || "") !== String(row[5] || "")) {
      errors.push("FifoReplayEvents: operation_id не совпадает с FifoAllocationRuns для replay " + replayId + ".");
    }
    if (!eventsByReplay[replayId]) eventsByReplay[replayId] = [];
    eventsByReplay[replayId].push(row);
    eventRunIds[runId] = true;
  });

  Object.keys(eventsByReplay).forEach(function (replayId) {
    var events = eventsByReplay[replayId].slice().sort(function (a, b) { return Number(a[2]) - Number(b[2]); });
    var terminal = false;
    events.forEach(function (event, index) {
      var sequence = Number(event[2]), type = String(event[3] || "");
      if (sequence !== index + 1) errors.push("FifoReplayEvents: пропуск или неверный порядок event_sequence для replay " + replayId + ".");
      if (index > 0) {
        var first = events[0];
        [4, 5, 6, 7, 8, 9, 10, 11, 12].forEach(function (column) {
          if (String(event[column] || "") !== String(first[column] || "")) {
            errors.push("FifoReplayEvents: immutable replay identity/fingerprint изменён между событиями " + replayId + ".");
          }
        });
      }
      if (index === 0 && type !== "PREPARED") errors.push("FifoReplayEvents: первое событие replay " + replayId + " должно быть PREPARED.");
      var manualResolutionTransition = index > 0 &&
        String(events[index - 1][3]) === "QUARANTINED" && type === "MANUALLY_RESOLVED";
      if (index > 0 && !manualResolutionTransition &&
          (terminal || (type !== "COMMITTED" && type !== "QUARANTINED"))) {
        errors.push("FifoReplayEvents: недопустимый переход состояния для replay " + replayId + ".");
      }
      if (["COMMITTED", "QUARANTINED", "MANUALLY_RESOLVED"].indexOf(type) >= 0) terminal = true;
      if (["PREPARED", "COMMITTED", "QUARANTINED", "MANUALLY_RESOLVED"].indexOf(type) < 0) {
        errors.push("FifoReplayEvents: неизвестный event_type " + type + " для replay " + replayId + ".");
      }
    });
    var latest = events[events.length - 1];
    latestByReplay[replayId] = latest;
    var sourceAllocations = (allocationsByReplay[replayId] || []).slice();
    var sourceLots = (lotsByReplay[replayId] || []).slice();
    var allocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(sourceAllocations);
    sourceLots.sort(function (a, b) { return String(a[0]).localeCompare(String(b[0])); });
    var lotFingerprint = di3BuildFifoFingerprint(sourceLots);
    if (allocationFingerprint !== String(latest[9]) || lotFingerprint !== String(latest[11])) {
      errors.push("FIFO archive: source snapshot fingerprint не совпадает с событием replay " + replayId + ".");
    }
    if (String(latest[3]) === "PREPARED") warnings.push("FIFO replay " + replayId + " остаётся PREPARED и требует recovery.");
    if (String(latest[3]) === "QUARANTINED") warnings.push("FIFO replay " + replayId + " находится в QUARANTINED и требует ручной сверки.");
    if (String(latest[3]) === "MANUALLY_RESOLVED") warnings.push("FIFO replay " + replayId + " разрешён владельцем после ручной сверки; автоматическая корректировка проекции не выполнялась.");
    var run = runsById[String(latest[4])];
    if (run && String(run[2]) === "COMMITTED" && String(latest[3]) !== "COMMITTED") {
      errors.push("FifoAllocationRuns " + latest[4] + " помечен COMMITTED, но replay " + replayId + " не COMMITTED.");
    }
    if (run && String(run[2]) === "FAILED" && String(latest[3]) === "COMMITTED") {
      warnings.push("FIFO run " + latest[4] + " имеет COMMITTED replay, но статус run FAILED; требуется повторная финализация.");
    }
  });

  var archivedReplayIds = Object.create(null);
  Object.keys(allocationsByReplay).concat(Object.keys(lotsByReplay)).forEach(function (replayId) { archivedReplayIds[replayId] = true; });
  Object.keys(archivedReplayIds).forEach(function (replayId) {
    if (!eventsByReplay[replayId]) warnings.push("FIFO archive " + replayId + " не имеет PREPARED event; возможно прерывание до записи журнала.");
  });
  var pendingRuns = 0;
  Object.keys(runsById).forEach(function (runId) {
    var run = runsById[runId], status = String(run[2] || "");
    if (status === "PREPARED" || status === "FAILED") {
      pendingRuns++;
      if (!eventRunIds[runId]) warnings.push("FIFO run " + runId + " (" + status + ") не имеет replay event; проверь, не прервался ли он до первого изменения проекции.");
      else {
        var hasCommittedReplay = Object.keys(latestByReplay).some(function (replayId) {
          return String(latestByReplay[replayId][4]) === runId && String(latestByReplay[replayId][3]) === "COMMITTED";
        });
        if (hasCommittedReplay) warnings.push("FIFO run " + runId + " (" + status + ") содержит COMMITTED replay, но сам run не завершён; повтори финализацию.");
      }
    }
  });
  var pendingReplays = 0, committedReplays = 0, quarantinedReplays = 0, manuallyResolvedReplays = 0;
  Object.keys(latestByReplay).forEach(function (replayId) {
    var status = String(latestByReplay[replayId][3]);
    if (status === "PREPARED") pendingReplays++;
    else if (status === "COMMITTED") committedReplays++;
    else if (status === "QUARANTINED") quarantinedReplays++;
    else if (status === "MANUALLY_RESOLVED") manuallyResolvedReplays++;
  });
  return {
    ok: errors.length === 0,
    errors: errors,
    warnings: warnings,
    summary: {
      fifo_runs: Object.keys(runsById).length,
      pending_runs: pendingRuns,
      allocation_archive_rows: (allocationArchiveRows || []).length,
      lot_cache_archive_rows: (lotArchiveRows || []).length,
      replay_events: (eventRows || []).length,
      pending_replays: pendingReplays,
      committed_replays: committedReplays,
      quarantined_replays: quarantinedReplays,
      manually_resolved_replays: manuallyResolvedReplays
    }
  };
}

function di3GetFifoReplayArchiveDiagnostics_() {
  return di3BuildFifoReplayArchiveDiagnostics_(
    di3ReadTableValues("FifoAllocationRuns"),
    di3ReadTableValues("FifoAllocationArchive"),
    di3ReadTableValues("FifoLotCacheArchive"),
    di3ReadTableValues("FifoReplayEvents")
  );
}

/** Read-only integrity check for FIFO ledger, active allocations, lot caches and per-product cursors. */
/** Public cross-module facade for the read-only FIFO integrity report. */
function di3GetFifoIntegrityDiagnostics() {
  return di3GetFifoIntegrityDiagnostics_();
}

function di3GetFifoIntegrityDiagnostics_() {
  var ledgerRows = di3ReadTableValues("StockLedger");
  var detailRows = di3ReadTableValues("StockMovementDetails");
  var lotRows = di3ReadTableValues("StockLots");
  var allocationRows = di3ReadTableValues("StockAllocations");
  var stateRows = di3ReadTableValues("FifoProductState");
  var replayArchiveDiagnostics = di3GetFifoReplayArchiveDiagnostics_();
  var errors = replayArchiveDiagnostics.errors.slice();
  var warnings = replayArchiveDiagnostics.warnings.slice();
  var movementById = {};
  var detailById = {};
  var lotById = {};
  var consumedByLot = {};
  var allocatedCostMinorByLot = {};
  var movementsByProduct = {};
  var productIds = {};
  var lotRemainingByProduct = {};
  var movementCountByProduct = {};
  var latestMovementByProduct = {};
  var sequenceByValue = Object.create(null);
  var maxLedgerSequence = 0;

  ledgerRows.forEach(function (row, index) {
    var movementId = String(row[0] || "");
    var productId = String(row[3] || "");
    if (!movementId || !productId) { errors.push("StockLedger: пустой movement_id или product_id в строке " + (index + 2)); return; }
    if (movementById[movementId]) errors.push("StockLedger: повторный movement_id " + movementId + ".");
    movementById[movementId] = row;
    var sequence = Number(row[12]);
    if (!Number.isSafeInteger(sequence) || sequence <= 0) {
      errors.push("StockLedger: некорректный ledger_sequence в строке " + (index + 2) + ".");
    } else {
      if (Object.prototype.hasOwnProperty.call(sequenceByValue, String(sequence))) {
        errors.push("StockLedger: повторяется ledger_sequence " + sequence + ".");
      }
      sequenceByValue[String(sequence)] = movementId;
      maxLedgerSequence = Math.max(maxLedgerSequence, sequence);
    }
    productIds[productId] = true;
    movementCountByProduct[productId] = (movementCountByProduct[productId] || 0) + 1;
    var event = { movement_id: movementId, effective_at: row[7], recorded_at: row[8] };
    if (!latestMovementByProduct[productId]) {
      latestMovementByProduct[productId] = { event: event, max_ledger_sequence: Number.isSafeInteger(sequence) ? sequence : 0 };
    } else {
      latestMovementByProduct[productId].max_ledger_sequence = Math.max(
        latestMovementByProduct[productId].max_ledger_sequence, Number.isSafeInteger(sequence) ? sequence : 0);
      if (di3FifoEventCompare(event, latestMovementByProduct[productId].event) > 0) {
        latestMovementByProduct[productId].event = event;
      }
    }
  });
  detailRows.forEach(function (row) { detailById[String(row[0])] = row; });
  lotRows.forEach(function (row, index) {
    var lotId = String(row[0] || "");
    var productId = String(row[1] || "");
    if (!lotId || !productId) { errors.push("StockLots: пустой lot_id или product_id в строке " + (index + 2)); return; }
    if (lotById[lotId]) errors.push("StockLots: повторный lot_id " + lotId + ".");
    lotById[lotId] = row;
    if (!lotRemainingByProduct[productId]) lotRemainingByProduct[productId] = 0;
    if (row[13] === "" || row[13] == null || !Number.isFinite(Number(row[13]))) {
      errors.push("StockLots: не заполнен remaining_quantity у партии " + lotId + ".");
    } else {
      lotRemainingByProduct[productId] += Number(row[13]);
    }
    var sourceMovement = movementById[String(row[2])];
    if (!sourceMovement || String(sourceMovement[3]) !== productId || Number(sourceMovement[6]) <= 0) {
      errors.push("StockLots: партия " + lotId + " не связана с корректным приходом StockLedger.");
    }
  });
  allocationRows.forEach(function (row) {
    var movementId = String(row[2] || "");
    var lotId = String(row[3] || "");
    var productId = String(row[4] || "");
    var movement = movementById[movementId];
    var lot = lotById[lotId];
    if (!movement) errors.push("StockAllocations: неизвестное движение " + movementId + ".");
    if (!lot) errors.push("StockAllocations: неизвестная партия " + lotId + ".");
    if (lot && String(lot[1]) !== productId) errors.push("StockAllocations: product_id не совпадает с партией " + lotId + ".");
    if (String(row[5]) !== "CONSUME") errors.push("StockAllocations: неизвестный тип распределения " + row[5] + ".");
    var quantity = Number(row[6]);
    if (!Number.isFinite(quantity) || quantity <= 0) errors.push("StockAllocations: некорректное количество для " + movementId + ".");
    consumedByLot[lotId] = (consumedByLot[lotId] || 0) + (Number.isFinite(quantity) ? quantity : 0);
    try {
      var allocationMinor = di3MoneyGetAllocationCostMinor(row);
      if (allocationMinor != null) allocatedCostMinorByLot[lotId] = (allocatedCostMinorByLot[lotId] || 0) + allocationMinor;
    } catch (moneyAllocationError) { errors.push("StockAllocations: " + moneyAllocationError.message); }
  });
  Object.keys(lotById).forEach(function (lotId) {
    var lot = lotById[lotId];
    var expected = Number(lot[8]) - (consumedByLot[lotId] || 0);
    if (expected < -1e-8) errors.push("FIFO: расход превысил начальное количество партии " + lotId + ".");
    if (Number.isFinite(Number(lot[13])) && Math.abs(Number(lot[13]) - Math.max(0, expected)) > 1e-8) {
      errors.push("FIFO: remaining_quantity не совпадает с allocations для партии " + lotId + ".");
    }
    try {
      var totalMinor = di3MoneyGetLotTotalCostMinor(lot);
      if (totalMinor !== null) {
        var allocatedMinor = Number(allocatedCostMinorByLot[lotId] || 0);
        var expectedAllocated = di3MoneyRoundRatioToInteger(totalMinor, Number(lot[8]) - Math.max(0, expected), Number(lot[8]));
        if (allocatedMinor !== expectedAllocated) errors.push("Money FIFO: сумма allocated_cost_minor не совпадает с количеством потребления партии " + lotId + ".");
        if (lot.length <= 14 || lot[14] === "" || lot[14] == null) errors.push("Money FIFO: отсутствует total_cost_minor у партии " + lotId + ".");
      }
    } catch (moneyLotError) { errors.push("StockLots: " + moneyLotError.message); }
  });

  var stateByProduct = {};
  stateRows.forEach(function (row) { stateByProduct[String(row[0])] = row; });
  Object.keys(productIds).forEach(function (productId) {
    var state = stateByProduct[productId];
    if (!state) { errors.push("FifoProductState: отсутствует состояние для товара " + productId + "."); return; }
    if (Number(state[5]) !== Number(movementCountByProduct[productId] || 0)) {
      errors.push("FifoProductState: movement_count не совпадает для товара " + productId + ".");
    }
    var latest = latestMovementByProduct[productId];
    if (latest && (String(state[3]) !== String(latest.event.movement_id) || Number(state[4]) !== latest.max_ledger_sequence)) {
      errors.push("FifoProductState: курсор последнего движения не совпадает для товара " + productId + ".");
    }
    var stateRemaining = state[6] === "" || state[6] == null ? null : Number(state[6]);
    var calculatedRemaining = Number(lotRemainingByProduct[productId] || 0);
    if (stateRemaining == null || !Number.isFinite(stateRemaining) || Math.abs(stateRemaining - calculatedRemaining) > 1e-8) {
      errors.push("FifoProductState: remaining_quantity не совпадает для товара " + productId + ".");
    }
  });

  var version = di3GetAppMetaValue("fifo_state_version");
  var cursorRaw = di3GetAppMetaValue("fifo_ledger_sequence_cursor");
  var cursor = cursorRaw === "" || cursorRaw == null ? null : Number(cursorRaw);
  if (String(version) !== DI3_FIFO_STATE_VERSION) warnings.push("FIFO state version требует bootstrap: " + String(version || "отсутствует") + ".");
  if (cursor == null || !Number.isSafeInteger(cursor) || cursor !== maxLedgerSequence) {
    warnings.push("FIFO sequence cursor не совпадает с максимальным ledger_sequence: " + String(cursorRaw) + " / " + maxLedgerSequence + ". Следующая операция должна обработать хвост или выполнить bootstrap.");
  }
  return {
    ok: errors.length === 0,
    errors: errors,
    warnings: warnings,
    summary: {
      ledger_movements: ledgerRows.length,
      products_with_movements: Object.keys(productIds).length,
      lots: lotRows.length,
      active_allocations: allocationRows.length,
      fifo_product_states: stateRows.length,
      fifo_runs: replayArchiveDiagnostics.summary.fifo_runs,
      fifo_pending_runs: replayArchiveDiagnostics.summary.pending_runs,
      fifo_archive_allocation_rows: replayArchiveDiagnostics.summary.allocation_archive_rows,
      fifo_archive_lot_rows: replayArchiveDiagnostics.summary.lot_cache_archive_rows,
      fifo_replay_events: replayArchiveDiagnostics.summary.replay_events,
      fifo_pending_replays: replayArchiveDiagnostics.summary.pending_replays,
      fifo_committed_replays: replayArchiveDiagnostics.summary.committed_replays,
      fifo_quarantined_replays: replayArchiveDiagnostics.summary.quarantined_replays,
      fifo_manually_resolved_replays: replayArchiveDiagnostics.summary.manually_resolved_replays,
      fifo_state_version: String(version || ""),
      fifo_ledger_sequence_cursor: cursor,
      max_ledger_sequence: maxLedgerSequence,
      money_fifo_schema_version: String(di3GetAppMetaValue("money_fifo_schema_version") || ""),
      money_fifo_migration_status: String(di3GetAppMetaValue("money_fifo_migration_status") || ""),
      money_fifo_ready: String(di3GetAppMetaValue("money_fifo_schema_version") || "") === DI3_MONEY_FIFO_SCHEMA_VERSION &&
        String(di3GetAppMetaValue("money_fifo_migration_status") || "") === "READY"
    }
  };
}


/** Menu action: read-only FIFO integrity check. Never rebuilds or writes stock projections. */
function di3RunFifoIntegrityCheck() {
  var report = di3GetFifoIntegrityDiagnostics_();
  var summary = report.summary || {};
  var lines = [
    report.ok ? "Результат: ошибок не обнаружено." : "Результат: обнаружены ошибки целостности.",
    "Движений: " + Number(summary.ledger_movements || 0),
    "FIFO-партий: " + Number(summary.lots || 0),
    "Активных распределений: " + Number(summary.active_allocations || 0),
    "Состояний товаров: " + Number(summary.fifo_product_states || 0),
    "FIFO-запусков: " + Number(summary.fifo_runs || 0) + " · незавершённых: " + Number(summary.fifo_pending_runs || 0),
    "Архив: " + Number(summary.fifo_archive_allocation_rows || 0) + " распределений · " +
      Number(summary.fifo_archive_lot_rows || 0) + " остатков партий",
    "Replay-событий: " + Number(summary.fifo_replay_events || 0) + " · PREPARED: " +
      Number(summary.fifo_pending_replays || 0) + " · COMMITTED: " +
      Number(summary.fifo_committed_replays || 0) + " · QUARANTINED: " +
      Number(summary.fifo_quarantined_replays || 0) + " · MANUALLY_RESOLVED: " +
      Number(summary.fifo_manually_resolved_replays || 0),
    "Ошибок: " + (report.errors || []).length,
    "Предупреждений: " + (report.warnings || []).length,
    "\nДанные не изменялись. Полный отчёт записан в журнал выполнения."
  ];
  if (report.errors && report.errors.length) {
    lines.push("\nПервые ошибки:");
    report.errors.slice(0, 5).forEach(function (item) { lines.push("• " + item); });
  }
  if (report.warnings && report.warnings.length) {
    lines.push("\nПредупреждения:");
    report.warnings.slice(0, 5).forEach(function (item) { lines.push("• " + item); });
  }
  Logger.log("DI3 FIFO READ-ONLY INTEGRITY REPORT\n" + JSON.stringify(report, null, 2));
  SpreadsheetApp.getUi().alert("Проверка целостности FIFO (без изменений)", lines.join("\n"), SpreadsheetApp.getUi().ButtonSet.OK);
  return { status: report.ok ? "PASS" : "ISSUES_FOUND", mode: "READ_ONLY", errors: (report.errors || []).length,
    warnings: (report.warnings || []).length, summary: summary };
}


/** Persist FIFO run status and verify the journal transition by reading it back. */
function di3UpdateFifoRunStatus_(rowNumber, status, committedAt, errorText, allocationCount) {
  var row = Number(rowNumber);
  if (!Number.isInteger(row) || row < 2) throw new Error("Некорректный номер FIFO run: " + rowNumber);
  var sheet = di3GetSheetOrThrow("FifoAllocationRuns");
  var current = sheet.getRange(row, 3, 1, 8).getValues()[0];
  current[0] = String(status || "");
  current[3] = committedAt || "";
  if (allocationCount != null) current[5] = Number(allocationCount);
  current[7] = errorText || "";
  sheet.getRange(row, 3, 1, 8).setValues([current]);
  var verified = sheet.getRange(row, 3, 1, 8).getValues()[0];
  var expectedCommittedAt = current[3] instanceof Date ? current[3].getTime() : String(current[3] == null ? "" : current[3]);
  var actualCommittedAt = verified[3] instanceof Date ? verified[3].getTime() : String(verified[3] == null ? "" : verified[3]);
  if (String(verified[0] || "") !== String(current[0] || "") ||
      actualCommittedAt !== expectedCommittedAt ||
      Number(verified[5] || 0) !== Number(current[5] || 0) ||
      String(verified[7] || "") !== String(current[7] || "")) {
    var error = new Error("FifoAllocationRuns: не удалось подтвердить сохранение статуса " + String(current[0]) + " для строки " + row + ".");
    error.di3FifoReplayIntegrity = true;
    throw error;
  }
}

/** Public cross-module facade for preparing incremental FIFO state.
 * Callers retain ScriptLock ownership; this facade does not acquire a nested lock.
 */
function di3EnsureIncrementalFifoReady() {
  return di3EnsureIncrementalFifoReady_();
}
