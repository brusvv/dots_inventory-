/**
 * Preserve the original receipt's deterministic FIFO ordering identity for
 * replacement movements/lots. Persisted movement_id/lot_id values remain
 * unique and immutable; aliases exist only on in-memory snapshot copies.
 */
/** Public cross-module facade for immutable Supply Correction FIFO order aliases. */
function di3ApplySupplyCorrectionFifoOrderAliases(ledgerRows, lotRows, effectiveMap, sourceLotRows) {
  return di3ApplySupplyCorrectionFifoOrderAliases_(ledgerRows, lotRows, effectiveMap, sourceLotRows);
}

function di3ApplySupplyCorrectionFifoOrderAliases_(ledgerRows, lotRows, effectiveMap, sourceLotRows) {
  var sourceByReplacement = Object.create(null);
  (effectiveMap && effectiveMap.relations || []).forEach(function (relation) {
    if (relation.source_movement_id && relation.replacement_movement_id) {
      sourceByReplacement[String(relation.replacement_movement_id)] = String(relation.source_movement_id);
    }
  });
  var lotIdByMovement = Object.create(null);
  (sourceLotRows || lotRows || []).forEach(function (row) {
    lotIdByMovement[String(row[2] || "")] = String(row[0] || "");
  });
  function rootMovementId(movementId) {
    var current = String(movementId || "");
    var visited = Object.create(null);
    while (sourceByReplacement[current]) {
      if (visited[current]) throw new Error("Supply correction FIFO order aliases contain a cycle at " + current + ".");
      visited[current] = true;
      current = sourceByReplacement[current];
    }
    return current;
  }
  var aliases = Object.create(null);
  Object.keys(sourceByReplacement).forEach(function (replacementId) {
    var rootId = rootMovementId(replacementId);
    var rootLotId = lotIdByMovement[rootId];
    if (!rootLotId) throw new Error("Supply correction FIFO order alias has no original lot for movement " + rootId + ".");
    aliases[replacementId] = { movement_id: rootId, lot_id: rootLotId };
  });
  var orderedLedger = (ledgerRows || []).map(function (row) {
    var copy = row.slice();
    if (row._di3RowNumber != null) copy._di3RowNumber = row._di3RowNumber;
    var alias = aliases[String(row[0] || "")];
    if (alias) copy._di3FifoOrderMovementId = alias.movement_id;
    return copy;
  });
  var orderedLots = (lotRows || []).map(function (row) {
    var copy = row.slice();
    if (row._di3RowNumber != null) copy._di3RowNumber = row._di3RowNumber;
    if (row._di3ReturnLotRevaluationFingerprint != null) copy._di3ReturnLotRevaluationFingerprint = row._di3ReturnLotRevaluationFingerprint;
    var alias = aliases[String(row[2] || "")];
    if (alias) copy._di3FifoOrderLotId = alias.lot_id;
    return copy;
  });
  return { ledger_rows: orderedLedger, lot_rows: orderedLots };
}

/**
 * Dots Inventory v3 — correction-aware immutable FIFO input snapshot.
 *
 * Applies only committed correction relations (or the exact pending operation
 * explicitly supplied by a recovery/candidate caller) to a read-only snapshot.
 * Original StockLedger, StockMovementDetails and StockLots rows are never edited.
 */
/** Public cross-module facade for the immutable correction-aware FIFO snapshot. */
function di3BuildSupplyCorrectionEffectiveFifoSnapshot(ledgerRows, detailRows, lotRows, effectiveMap) {
  return di3BuildSupplyCorrectionEffectiveFifoSnapshot_(ledgerRows, detailRows, lotRows, effectiveMap);
}

function di3BuildSupplyCorrectionEffectiveFifoSnapshot_(ledgerRows, detailRows, lotRows, effectiveMap) {
  effectiveMap = effectiveMap || di3BuildSupplyCorrectionEffectiveMovementMap([], [], {});
  var ledgerByMovement = Object.create(null);
  (ledgerRows || []).forEach(function (row) {
    var id = String(row[0] || "");
    if (!id) throw new Error("StockLedger: пустой movement_id при построении effective FIFO snapshot.");
    if (ledgerByMovement[id]) throw new Error("StockLedger: повторяется movement_id " + id + ".");
    ledgerByMovement[id] = row;
  });
  var detailByMovement = Object.create(null);
  (detailRows || []).forEach(function (row) {
    var id = String(row[0] || "");
    if (!id) throw new Error("StockMovementDetails: пустой movement_id при построении effective FIFO snapshot.");
    if (detailByMovement[id]) throw new Error("StockMovementDetails: повторяется movement_id " + id + ".");
    detailByMovement[id] = row;
  });
  var lotByMovement = Object.create(null);
  (lotRows || []).forEach(function (row) {
    var id = String(row[2] || "");
    if (!id) throw new Error("StockLots: пустой source_movement_id при построении effective FIFO snapshot.");
    if (lotByMovement[id]) throw new Error("StockLots: повторяется source_movement_id " + id + ".");
    lotByMovement[id] = row;
  });

  var affectedProducts = Object.create(null);
  (effectiveMap.relations || []).forEach(function (relation) {
    if (relation.source_product_id) affectedProducts[String(relation.source_product_id)] = true;
    if (relation.replacement_product_id) affectedProducts[String(relation.replacement_product_id)] = true;

    function assertInbound(movementId, productId, role) {
      var ledger = ledgerByMovement[String(movementId)];
      var detail = detailByMovement[String(movementId)];
      if (!ledger || !detail) throw new Error("SupplyCorrectionEvents: " + role + " movement " + movementId + " отсутствует в FIFO snapshot.");
      if (String(ledger[3]) !== String(productId) ||
          String(ledger[4]) !== "SUPPLY" || String(ledger[5]) !== String(relation.supply_id)) {
        throw new Error("SupplyCorrectionEvents: " + role + " movement " + movementId + " не принадлежит указанной поставке/товару.");
      }
      if (String(detail[2]) !== "IN" || !(Number(ledger[6]) > 0) ||
          ["SUPPLY_RECEIVE", "SUPPLY_CORRECTION"].indexOf(String(detail[3])) === -1 ||
          String(detail[10]) !== "SUPPLY") {
        throw new Error("SupplyCorrectionEvents: " + role + " movement " + movementId + " должен быть положительным приходом SUPPLY IN.");
      }
      var lot = lotByMovement[String(movementId)];
      if (!lot || String(lot[1]) !== String(productId) ||
          String(lot[3]) !== "SUPPLY" || String(lot[4]) !== String(relation.supply_id) ||
          Number(lot[8]) !== Number(ledger[6])) {
        throw new Error("SupplyCorrectionEvents: FIFO lot " + movementId + " не соответствует поставке/товару/количеству.");
      }
      var movementAt = di3ToDate(ledger[7], "StockLedger.effective_at").getTime();
      var relationAt = new Date(relation.effective_at).getTime();
      if (new Date(lot[6]).getTime() !== movementAt || new Date(lot[7]).getTime() !== new Date(ledger[8]).getTime()) {
        throw new Error("SupplyCorrectionEvents: effective/recorded timestamps FIFO lot " + movementId + " не совпадают с StockLedger.");
      }
      if (relation.source_movement_id && relation.replacement_movement_id) {
        var sourceLedger = ledgerByMovement[String(relation.source_movement_id)];
        if (!sourceLedger || new Date(sourceLedger[8]).getTime() !== new Date(ledger[8]).getTime()) {
          throw new Error("SupplyCorrectionEvents: replacement recorded_at должен совпадать с исходным receipt recorded_at.");
        }
      }
      if (movementAt !== relationAt) {
        throw new Error("SupplyCorrectionEvents: effective_at " + role + " movement " + movementId + " не совпадает с исходной датой приёмки.");
      }
    }

    if (relation.source_movement_id) {
      assertInbound(relation.source_movement_id, relation.source_product_id, "source");
    }
    if (relation.replacement_movement_id) {
      assertInbound(relation.replacement_movement_id, relation.replacement_product_id, "replacement");
    }
  });

  var superseded = Object.create(null);
  (effectiveMap.superseded_movement_ids || []).forEach(function (id) { superseded[String(id)] = true; });
  var effectiveLedger = (ledgerRows || []).filter(function (row) {
    return !superseded[String(row[0] || "")];
  });
  var retained = Object.create(null);
  effectiveLedger.forEach(function (row) { retained[String(row[0])] = true; });
  var effectiveDetails = (detailRows || []).filter(function (row) {
    return !!retained[String(row[0] || "")];
  });
  var allLots = [];
  (lotRows || []).forEach(function (row, index) {
    var copy = row.slice();
    // Keep physical row identity for F-06 source archival and cache updates.
    copy._di3RowNumber = Number(row._di3RowNumber || index + 2);
    var movementId = String(copy[2] || "");
    if (!ledgerByMovement[movementId]) {
      throw new Error("StockLots: партия " + String(copy[0]) + " ссылается на отсутствующее StockLedger движение " + movementId + ".");
    }
    if (String(copy[1]) !== String(ledgerByMovement[movementId][3])) {
      throw new Error("StockLots: product_id партии " + String(copy[0]) + " не совпадает с StockLedger.");
    }
    allLots.push(copy);
  });
  var effectiveLots = allLots.filter(function (row) {
    return !!retained[String(row[2] || "")];
  });
  // Keep replacement receipts at the same deterministic FIFO tie-break position
  // as their superseded source receipt, without mutating the persisted source rows.
  var ordered = di3ApplySupplyCorrectionFifoOrderAliases_(effectiveLedger, effectiveLots, effectiveMap, allLots);
  effectiveLedger = ordered.ledger_rows;
  effectiveLots = ordered.lot_rows;
  // Return-lot revaluation is a derived valuation overlay. Apply it only to
  // cloned effective rows; allLotRows remains the immutable physical snapshot
  // used by F-06 archival and cache updates.
  if (Array.isArray(effectiveMap.return_lot_revaluations) &&
      effectiveMap.return_lot_revaluations.length) {
    effectiveLots = di3ApplySupplyCorrectionReturnLotValuations_(
      effectiveLots, effectiveMap.return_lot_revaluations
    );
  }

  // Fail closed if any effective inbound ledger row has no corresponding lot;
  // the FIFO planner performs the same check, but this makes the snapshot
  // contract explicit before it is passed to other projection builders.
  var lotMovementIds = Object.create(null);
  effectiveLots.forEach(function (row) {
    var movementId = String(row[2] || "");
    if (!movementId) throw new Error("StockLots: партия без source_movement_id в effective FIFO snapshot.");
    if (lotMovementIds[movementId]) throw new Error("StockLots: несколько партий ссылаются на движение " + movementId + ".");
    lotMovementIds[movementId] = true;
  });
  effectiveLedger.forEach(function (row) {
    var movementId = String(row[0] || "");
    var detail = detailByMovement[movementId];
    if (detail && String(detail[2]) === "IN" && !lotMovementIds[movementId]) {
      throw new Error("Для эффективного прихода " + movementId + " отсутствует StockLots.");
    }
  });

  return {
    ledger_rows: effectiveLedger,
    detail_rows: effectiveDetails,
    lot_rows: effectiveLots,
    // All source lot rows are returned separately: F-06 must archive their
    // pre-correction remaining cache, including lots superseded by REMOVE or REPLACE.
    all_lot_rows: allLots,
    affected_product_ids: Object.keys(affectedProducts).sort(),
    superseded_movement_ids: (effectiveMap.superseded_movement_ids || []).slice(),
    active_replacement_movement_ids: (effectiveMap.active_replacement_movement_ids || []).slice(),
    relation_fingerprint: String(effectiveMap.fingerprint || "")
  };
}

/** Read only Operations rows referenced by correction relation events. */
/** Public lock-bound read model for Operations rows referenced by correction relations. */
function di3ReadSupplyCorrectionOperationRows(relationRows) {
  if (typeof DI3_SCRIPT_LOCK_DEPTH_ !== "number" || DI3_SCRIPT_LOCK_DEPTH_ < 1) {
    throw new Error("Supply correction operation snapshot requires caller-owned ScriptLock.");
  }
  return di3ReadSupplyCorrectionOperationRows_(relationRows);
}

function di3ReadSupplyCorrectionOperationRows_(relationRows) {
  var relationHeaders = DI3_TABLE_SCHEMAS.SupplyCorrectionEvents || [];
  var operationHeaders = DI3_TABLE_SCHEMAS.Operations || [];
  var relationOperationIndex = relationHeaders.indexOf("operation_id");
  var operationIdIndex = operationHeaders.indexOf("operation_id");
  if (relationOperationIndex < 0 || operationIdIndex < 0) {
    throw new Error("Supply correction operation lookup requires operation_id schema columns.");
  }
  var ids = Object.create(null);
  (relationRows || []).forEach(function (row) {
    var id = String(row[relationOperationIndex] || "");
    if (id) ids[id] = true;
  });
  var keys = Object.keys(ids);
  return keys.length
    ? di3ReadRowsByColumnValues("Operations", operationIdIndex, keys).map(function (match) { return match.values; })
    : [];
}

/** Read the committed relation map used by ordinary FIFO projection rebuilds. */
/**
 * Read and verify immutable return-lot valuation records from correction payloads.
 * Only committed corrections are visible to ordinary readers; the exact pending
 * operation may see its own PREPARED/RETRYABLE payload during recovery.
 */
function di3ReadSupplyCorrectionReturnLotRevaluations_(operationRows, includeOperationId) {
  var includeId = String(includeOperationId || "");
  var relevant = (operationRows || []).filter(function (row) {
    if (String(row[2] || "") !== "SUPPLY_CORRECTION") return false;
    var operationId = String(row[0] || "");
    var status = String(row[5] || "");
    return status === "COMMITTED" ||
      (!!includeId && operationId === includeId && ["PREPARED", "RETRYABLE", "QUARANTINED"].indexOf(status) >= 0);
  });
  if (!relevant.length) {
    return { records: [], fingerprint: di3BuildFifoFingerprint([]) };
  }
  var operationIds = relevant.map(function (row) { return String(row[0] || ""); });
  if (operationIds.some(function (id) { return !id; }) ||
      new Set(operationIds).size !== operationIds.length) {
    throw new Error("Supply correction return valuation: empty or duplicate operation_id.");
  }
  var payloadMatches = di3ReadRowsByColumnValues("OperationPayloads", 0, operationIds);
  var payloadsByOperation = Object.create(null);
  payloadMatches.forEach(function (match) {
    var row = match && match.values;
    if (!row || !String(row[0] || "")) throw new Error("Supply correction return valuation: malformed OperationPayloads row.");
    var id = String(row[0]);
    if (!payloadsByOperation[id]) payloadsByOperation[id] = [];
    payloadsByOperation[id].push(row);
  });
  var records = [], seenReturnLots = Object.create(null);
  relevant.forEach(function (operation) {
    var operationId = String(operation[0]);
    var matches = payloadsByOperation[operationId] || [];
    if (matches.length !== 1) {
      throw new Error("Supply correction return valuation: missing/duplicate immutable payload for " + operationId + ".");
    }
    var payload;
    try { payload = JSON.parse(String(matches[0][1] || "")); }
    catch (error) { throw new Error("Supply correction return valuation: invalid payload JSON for " + operationId + "."); }
    if (!payload || String(payload.supply_id || "") !== String(operation[4] || "") ||
        di3BuildOperationPayloadHash("SUPPLY_CORRECTION", payload) !== String(operation[6] || "")) {
      throw new Error("Supply correction return valuation: operation/payload identity or hash mismatch for " + operationId + ".");
    }
    var operationRecords = Array.isArray(payload.return_lot_revaluations)
      ? payload.return_lot_revaluations : [];
    var declaredFingerprint = String(payload.return_lot_revaluation_fingerprint || "");
    if (operationRecords.length) {
      var actualFingerprint = di3BuildFifoFingerprint(operationRecords);
      if (!declaredFingerprint || actualFingerprint !== declaredFingerprint) {
        throw new Error("Supply correction return valuation: immutable revaluation fingerprint mismatch for " + operationId + ".");
      }
    } else if (declaredFingerprint && declaredFingerprint !== di3BuildFifoFingerprint([])) {
      throw new Error("Supply correction return valuation: empty revaluation list has a non-empty fingerprint for " + operationId + ".");
    }
    operationRecords.forEach(function (record) {
      var lotId = String(record && record.return_lot_id || "");
      var targetStatus = String(record && record.cost_status || "");
      var originalStatus = String(record && record.original_cost_status || "");
      var quantity = Number(record && record.quantity);
      if (!lotId || seenReturnLots[lotId]) {
        throw new Error("Supply correction return valuation: empty or duplicate return_lot_id " + lotId + ".");
      }
      if (!String(record.return_movement_id || "") || !String(record.return_operation_id || "") ||
          !String(record.dispatch_movement_id || "") || !String(record.source_lot_id || "") ||
          !String(record.effective_dispatch_lot_id || "") || !String(record.product_id || "") ||
          !Number.isSafeInteger(quantity) || quantity <= 0 ||
          !String(record.source_allocation_fingerprint || "") ||
          ["KNOWN", "FREE", "UNKNOWN"].indexOf(targetStatus) < 0 ||
          ["KNOWN", "FREE", "UNKNOWN"].indexOf(originalStatus) < 0) {
        throw new Error("Supply correction return valuation: malformed immutable revaluation record for " + lotId + ".");
      }
      if (targetStatus === "KNOWN" &&
          (!Number.isFinite(Number(record.unit_cost)) || !Number.isSafeInteger(Number(record.total_cost_minor)))) {
        throw new Error("Supply correction return valuation: invalid KNOWN cost fields for " + lotId + ".");
      }
      if (targetStatus === "FREE" && Number(record.total_cost_minor) !== 0) {
        throw new Error("Supply correction return valuation: FREE cost must be zero for " + lotId + ".");
      }
      if (targetStatus === "UNKNOWN" && record.total_cost_minor != null) {
        throw new Error("Supply correction return valuation: UNKNOWN cost must be null for " + lotId + ".");
      }
      seenReturnLots[lotId] = true;
      records.push(record);
    });
  });
  records.sort(function (a, b) {
    return String(a.return_lot_id).localeCompare(String(b.return_lot_id));
  });
  return { records: records, fingerprint: di3BuildFifoFingerprint(records) };
}

/** Public cross-module facade for the effective supply-correction FIFO relation map. */
function di3ReadSupplyCorrectionEffectiveMovementMap(includeOperationId) {
  return di3ReadSupplyCorrectionEffectiveMovementMap_(includeOperationId);
}

function di3ReadSupplyCorrectionEffectiveMovementMap_(includeOperationId) {
  var spreadsheet = di3GetSpreadsheet();
  var relationRows = spreadsheet && spreadsheet.getSheetByName("SupplyCorrectionEvents")
    ? di3ReadTableValues("SupplyCorrectionEvents") : [];
  var operationRows = relationRows.length
    ? di3ReadSupplyCorrectionOperationRows_(relationRows) : [];
  var map = di3BuildSupplyCorrectionEffectiveMovementMap(relationRows, operationRows, {
    include_operation_id: String(includeOperationId || "")
  });
  var revaluations = di3ReadSupplyCorrectionReturnLotRevaluations_(
    operationRows, String(includeOperationId || "")
  );
  map.return_lot_revaluations = revaluations.records;
  map.return_lot_revaluation_fingerprint = revaluations.fingerprint;
  // Preserve the historical relation-only fingerprint for corrections without
  // return lots. Once a revaluation exists, bind it into the projection identity.
  if (revaluations.records.length) {
    map.fingerprint = di3BuildFifoFingerprint({
      relation_fingerprint: String(map.fingerprint || ""),
      return_lot_revaluation_fingerprint: revaluations.fingerprint
    });
  }
  return map;
}

/**
 * Prevent read models from combining a newly committed correction map with
 * stale FIFO allocations. Empty relation maps remain backward compatible for
 * existing workbooks until their next normal FIFO rebuild.
 */
/** Public cross-module facade for the fail-closed correction/FIFO projection consistency guard. */
function di3AssertSupplyCorrectionFifoProjectionCurrent(effectiveMap) {
  return di3AssertSupplyCorrectionFifoProjectionCurrent_(effectiveMap);
}

function di3AssertSupplyCorrectionFifoProjectionCurrent_(effectiveMap) {
  var map = effectiveMap || di3ReadSupplyCorrectionEffectiveMovementMap_();
  if (!(map.relations || []).length) return true;
  var stored = String(di3GetAppMetaValue("fifo_supply_correction_fingerprint") || "");
  if (stored !== String(map.fingerprint || "")) {
    throw new Error("FIFO-проекция ещё не пересчитана после исправления поставки. Чтение складской оценки и журнала временно заблокировано; выполни штатную полную перестройку FIFO и повтори запрос.");
  }
  return true;
}

/** Build the F-06 target cache: effective lots use replay balances; superseded lots become zero. */
/** Public cross-module facade for the correction-aware target FIFO lot cache. */
function di3BuildSupplyCorrectionTargetLotRemainingMap(candidateRemainingLots, allLotRows, supersededMovementIds) {
  return di3BuildSupplyCorrectionTargetLotRemainingMap_(candidateRemainingLots, allLotRows, supersededMovementIds);
}

function di3BuildSupplyCorrectionTargetLotRemainingMap_(candidateRemainingLots, allLotRows, supersededMovementIds) {
  var remaining = Object.create(null);
  (candidateRemainingLots || []).forEach(function (lot) {
    var id = String(lot.lot_id || "");
    var quantity = Number(lot.remaining_quantity);
    if (!id || !Number.isSafeInteger(quantity) || quantity < 0) {
      throw new Error("Candidate FIFO contains an invalid remaining lot.");
    }
    if (Object.prototype.hasOwnProperty.call(remaining, id)) {
      throw new Error("Candidate FIFO repeats lot_id " + id + ".");
    }
    remaining[id] = quantity;
  });
  var superseded = Object.create(null);
  (supersededMovementIds || []).forEach(function (id) { superseded[String(id)] = true; });
  (allLotRows || []).forEach(function (row) {
    var lotId = String(row[0] || ""), movementId = String(row[2] || "");
    if (!lotId || !movementId) throw new Error("StockLots contains an empty lot_id/source_movement_id.");
    if (Object.prototype.hasOwnProperty.call(remaining, lotId)) return;
    if (superseded[movementId]) {
      // F-06 archives the pre-correction cache before this target is written.
      remaining[lotId] = 0;
      return;
    }
    throw new Error("Effective StockLots row " + lotId + " is missing from candidate FIFO replay.");
  });
  return remaining;
}


/** Filter historical receipt lots superseded by committed correction relations. */
/** Public cross-module facade for excluding superseded receipt lots from valuation. */
function di3FilterSupplyCorrectionSupersededLotRows(lotRows, effectiveMap) {
  return di3FilterSupplyCorrectionSupersededLotRows_(lotRows, effectiveMap);
}

function di3FilterSupplyCorrectionSupersededLotRows_(lotRows, effectiveMap) {
  var superseded = Object.create(null);
  ((effectiveMap && effectiveMap.superseded_movement_ids) || []).forEach(function (id) {
    superseded[String(id)] = true;
  });
  return (lotRows || []).filter(function (row) {
    return !superseded[String(row && row[2] || "")];
  });
}


/**
 * Build immutable, one-to-one cost revaluation records for committed ORDER_RETURN
 * lots. The dispatch allocation is taken from the candidate replay (Pass A);
 * the original return payload and physical StockLots rows are read-only inputs.
 *
 * A return line currently represents one complete dispatch allocation. If a
 * future partial-return workflow is introduced, its proportional minor-unit
 * allocation contract must be designed separately rather than guessed here.
 */
/** Public cross-module facade for immutable ORDER_RETURN lot-cost revaluation planning. */
function di3BuildSupplyCorrectionReturnLotRevaluations(returnLines, returnLotRows, candidateAllocations, effectiveLotRows) {
  return di3BuildSupplyCorrectionReturnLotRevaluations_(returnLines, returnLotRows, candidateAllocations, effectiveLotRows);
}

function di3BuildSupplyCorrectionReturnLotRevaluations_(
  returnLines, returnLotRows, candidateAllocations, effectiveLotRows
) {
  var lotsByMovement = Object.create(null);
  (returnLotRows || []).forEach(function (row) {
    var movementId = String(row && row[2] || "");
    if (!movementId) throw new Error("ORDER_RETURN revaluation: StockLots row has no source_movement_id.");
    if (lotsByMovement[movementId]) throw new Error("ORDER_RETURN revaluation: duplicate return lot for movement " + movementId + ".");
    lotsByMovement[movementId] = row;
  });

  var effectiveLotsByRoot = Object.create(null);
  (effectiveLotRows || []).forEach(function (row) {
    var lotId = String(row && row[0] || "");
    var rootLotId = String(row && (row._di3FifoOrderLotId || row[0]) || "");
    if (!lotId || !rootLotId) throw new Error("ORDER_RETURN revaluation: effective FIFO lot identity is incomplete.");
    if (!effectiveLotsByRoot[rootLotId]) effectiveLotsByRoot[rootLotId] = [];
    effectiveLotsByRoot[rootLotId].push(row);
  });

  var allocationsByDispatch = Object.create(null);
  (candidateAllocations || []).forEach(function (allocation) {
    if (String(allocation && allocation.allocation_type || "") !== "CONSUME") return;
    var movementId = String(allocation.movement_id || "");
    if (!movementId) throw new Error("ORDER_RETURN revaluation: candidate allocation has no movement_id.");
    if (!allocationsByDispatch[movementId]) allocationsByDispatch[movementId] = [];
    allocationsByDispatch[movementId].push(allocation);
  });

  var seenMovements = Object.create(null), seenLots = Object.create(null);
  var records = (returnLines || []).map(function (line) {
    var returnMovementId = String(line && line.movement_id || "");
    var returnLotId = String(line && line.lot_id || "");
    var dispatchMovementId = String(line && line.original_dispatch_movement_id || "");
    var sourceLotId = String(line && line.source_lot_id || "");
    var productId = String(line && line.product_id || "");
    var quantity = Number(line && line.quantity);
    if (!returnMovementId || !returnLotId || !dispatchMovementId || !sourceLotId ||
        !productId || !Number.isSafeInteger(quantity) || quantity <= 0 ||
        seenMovements[returnMovementId] || seenLots[returnLotId]) {
      throw new Error("ORDER_RETURN revaluation: malformed or duplicate immutable return line.");
    }
    seenMovements[returnMovementId] = true;
    seenLots[returnLotId] = true;

    var returnLot = lotsByMovement[returnMovementId];
    if (!returnLot || String(returnLot[0]) !== returnLotId ||
        String(returnLot[1]) !== productId || String(returnLot[3]) !== "ORDER_RETURN" ||
        Number(returnLot[8]) !== quantity) {
      throw new Error("ORDER_RETURN revaluation: persisted return lot does not match immutable line " + returnMovementId + ".");
    }

    var effectiveLots = effectiveLotsByRoot[sourceLotId] || [];
    if (effectiveLots.length !== 1) {
      throw new Error("ORDER_RETURN revaluation: source lot " + sourceLotId +
        " resolves to " + effectiveLots.length + " effective FIFO lots; one-to-one mapping is required. Effective roots: " +
        Object.keys(effectiveLotsByRoot).sort().join(",") + ".");
    }
    var effectiveLot = effectiveLots[0];
    if (String(effectiveLot[1]) !== productId) {
      throw new Error("ORDER_RETURN revaluation: effective source lot product mismatch for " + sourceLotId + ".");
    }

    var dispatchAllocations = (allocationsByDispatch[dispatchMovementId] || []).filter(function (allocation) {
      return String(allocation.lot_id || "") === String(effectiveLot[0]) &&
        String(allocation.product_id || "") === productId;
    });
    if (dispatchAllocations.length !== 1) {
      throw new Error("ORDER_RETURN revaluation: dispatch " + dispatchMovementId +
        " has " + dispatchAllocations.length + " candidate allocations for source root " + sourceLotId + ".");
    }
    var allocation = dispatchAllocations[0];
    if (Number(allocation.quantity) !== quantity) {
      throw new Error("ORDER_RETURN revaluation: dispatch allocation quantity differs from immutable returned quantity for " + returnMovementId + ".");
    }

    // The original dispatch must precede the return under the same canonical
    // effective_at → recorded_at → movement_id ordering used by FIFO replay.
    var dispatchEffective = new Date(allocation.effective_at).getTime();
    var returnEffective = new Date(returnLot[6]).getTime();
    var dispatchRecorded = new Date(allocation.recorded_at).getTime();
    var returnRecorded = new Date(returnLot[7]).getTime();
    if (!Number.isFinite(dispatchEffective) || !Number.isFinite(returnEffective) ||
        !Number.isFinite(dispatchRecorded) || !Number.isFinite(returnRecorded)) {
      throw new Error("ORDER_RETURN revaluation: invalid dispatch/return timestamps for " + returnMovementId + ".");
    }
    var chronology = dispatchEffective - returnEffective ||
      dispatchRecorded - returnRecorded ||
      dispatchMovementId.localeCompare(returnMovementId);
    if (chronology >= 0) {
      throw new Error("ORDER_RETURN revaluation: original dispatch does not precede return in canonical FIFO order for " + returnMovementId + ".");
    }

    var costStatus = String(allocation.cost_status || "");
    if (["KNOWN", "FREE", "UNKNOWN"].indexOf(costStatus) < 0) {
      throw new Error("ORDER_RETURN revaluation: unsupported candidate cost status for " + returnMovementId + ".");
    }
    var totalCostMinor = allocation.allocated_cost_minor == null || allocation.allocated_cost_minor === ""
      ? null : Number(allocation.allocated_cost_minor);
    if (costStatus === "UNKNOWN") {
      if (totalCostMinor != null) throw new Error("ORDER_RETURN revaluation: UNKNOWN allocation unexpectedly has a monetary value.");
    } else if (!Number.isSafeInteger(totalCostMinor) || totalCostMinor < 0) {
      throw new Error("ORDER_RETURN revaluation: KNOWN/FREE allocation has invalid allocated_cost_minor.");
    }
    var dispatchUnitCost = costStatus === "UNKNOWN" ? null :
      (costStatus === "FREE" ? 0 : Number(allocation.unit_cost));
    if (costStatus === "KNOWN" && (!Number.isFinite(dispatchUnitCost) || dispatchUnitCost < 0)) {
      throw new Error("ORDER_RETURN revaluation: KNOWN allocation has invalid unit_cost.");
    }
    // Match ORDER_RETURN creation: its per-unit snapshot is derived from the
    // exact allocated minor-unit amount, not copied from the source lot's
    // nominal unit_cost (which can differ after cent-level allocation).
    var unitCost = costStatus === "UNKNOWN" ? null :
      (costStatus === "FREE" ? 0 : totalCostMinor / 100 / quantity);
    if (costStatus === "FREE" && totalCostMinor !== 0) {
      throw new Error("ORDER_RETURN revaluation: FREE allocation must have zero total cost.");
    }

    var sourceAllocation = {
      movement_id: dispatchMovementId,
      lot_id: String(effectiveLot[0]),
      fifo_order_lot_id: sourceLotId,
      product_id: productId,
      quantity: quantity,
      unit_cost: dispatchUnitCost,
      cost_status: costStatus,
      allocated_cost_minor: totalCostMinor,
      effective_at: new Date(allocation.effective_at).toISOString(),
      recorded_at: new Date(allocation.recorded_at).toISOString()
    };
    return {
      return_operation_id: String(line.return_operation_id || ""),
      return_movement_id: returnMovementId,
      return_lot_id: returnLotId,
      dispatch_movement_id: dispatchMovementId,
      source_lot_id: sourceLotId,
      effective_dispatch_lot_id: String(effectiveLot[0]),
      product_id: productId,
      quantity: quantity,
      original_unit_cost: line.event_unit_cost == null ? null : Number(line.event_unit_cost),
      original_cost_status: String(line.event_cost_status || ""),
      original_total_cost_minor: line.event_total_cost_minor == null ? null : Number(line.event_total_cost_minor),
      unit_cost: unitCost,
      cost_status: costStatus,
      total_cost_minor: totalCostMinor,
      source_allocation_fingerprint: di3BuildFifoFingerprint(sourceAllocation)
    };
  });
  records.sort(function (a, b) {
    return String(a.return_lot_id).localeCompare(String(b.return_lot_id));
  });
  return {
    records: records,
    fingerprint: di3BuildFifoFingerprint(records)
  };
}

/** Apply a verified return-lot valuation overlay to cloned FIFO lot rows only. */
/** Public cross-module facade for applying verified return-lot valuation overlays. */
function di3ApplySupplyCorrectionReturnLotValuations(lotRows, revaluationRecords) {
  return di3ApplySupplyCorrectionReturnLotValuations_(lotRows, revaluationRecords);
}

function di3ApplySupplyCorrectionReturnLotValuations_(lotRows, revaluationRecords) {
  var byLotId = Object.create(null);
  (revaluationRecords || []).forEach(function (record) {
    var lotId = String(record && record.return_lot_id || "");
    if (!lotId || byLotId[lotId]) {
      throw new Error("ORDER_RETURN revaluation overlay: empty or duplicate return_lot_id.");
    }
    byLotId[lotId] = record;
  });
  var seen = Object.create(null);
  var result = (lotRows || []).map(function (row) {
    var copy = row.slice();
    if (row._di3RowNumber != null) copy._di3RowNumber = row._di3RowNumber;
    if (row._di3FifoOrderLotId != null) copy._di3FifoOrderLotId = row._di3FifoOrderLotId;
    if (row._di3FifoOrderMovementId != null) copy._di3FifoOrderMovementId = row._di3FifoOrderMovementId;
    if (row._di3ReturnLotRevaluationFingerprint != null) copy._di3ReturnLotRevaluationFingerprint = row._di3ReturnLotRevaluationFingerprint;
    var record = byLotId[String(row[0] || "")];
    if (!record) return copy;
    var lotId = String(row[0]);
    if (seen[lotId]) throw new Error("ORDER_RETURN revaluation overlay: duplicate physical lot " + lotId + ".");
    seen[lotId] = true;
    if (String(row[2]) !== String(record.return_movement_id) ||
        String(row[3]) !== "ORDER_RETURN" ||
        String(row[1]) !== String(record.product_id) ||
        Number(row[8]) !== Number(record.quantity)) {
      throw new Error("ORDER_RETURN revaluation overlay: lot identity/quantity mismatch for " + lotId + ".");
    }
    var status = String(record.cost_status || "");
    if (["KNOWN", "FREE", "UNKNOWN"].indexOf(status) < 0) {
      throw new Error("ORDER_RETURN revaluation overlay: unsupported cost status for " + lotId + ".");
    }
    if (status === "KNOWN" &&
        (!Number.isFinite(Number(record.unit_cost)) || Number(record.unit_cost) < 0 ||
         !Number.isSafeInteger(Number(record.total_cost_minor)) || Number(record.total_cost_minor) < 0)) {
      throw new Error("ORDER_RETURN revaluation overlay: invalid KNOWN valuation for " + lotId + ".");
    }
    if (status === "FREE" && Number(record.total_cost_minor) !== 0) {
      throw new Error("ORDER_RETURN revaluation overlay: FREE lot must have zero total cost.");
    }
    if (status === "UNKNOWN" && record.total_cost_minor != null) {
      throw new Error("ORDER_RETURN revaluation overlay: UNKNOWN lot must not have total cost.");
    }
    var rawUnitCost = row[9] === "" || row[9] == null ? null : Number(row[9]);
    var rawTotalCostMinor = row[14] === "" || row[14] == null ? null : Number(row[14]);
    var originalUnitCost = record.original_unit_cost == null ? null : Number(record.original_unit_cost);
    var originalTotalCostMinor = record.original_total_cost_minor == null ? null : Number(record.original_total_cost_minor);
    var targetUnitCost = record.unit_cost == null ? null : Number(record.unit_cost);
    var targetTotalCostMinor = record.total_cost_minor == null ? null : Number(record.total_cost_minor);
    var rawMatchesOriginal = String(row[10] || "") === String(record.original_cost_status || "") &&
      rawUnitCost === originalUnitCost && rawTotalCostMinor === originalTotalCostMinor;
    var hasVerifiedOverlayMarker = String(row._di3ReturnLotRevaluationFingerprint || "") ===
      String(record.source_allocation_fingerprint || "");
    var rawAlreadyRevalued = hasVerifiedOverlayMarker && String(row[10] || "") === status &&
      rawUnitCost === targetUnitCost && rawTotalCostMinor === targetTotalCostMinor;
    if (!rawMatchesOriginal && !rawAlreadyRevalued) {
      throw new Error("ORDER_RETURN revaluation overlay: physical event-time cost differs from immutable return snapshot for " + lotId + ".");
    }
    copy._di3ReturnLotRevaluationFingerprint = String(record.source_allocation_fingerprint || "");
    copy[9] = status === "UNKNOWN" ? "" : Number(record.unit_cost);
    copy[10] = status;
    copy[14] = record.total_cost_minor == null ? "" : Number(record.total_cost_minor);
    return copy;
  });
  Object.keys(byLotId).forEach(function (lotId) {
    if (!seen[lotId]) throw new Error("ORDER_RETURN revaluation overlay: target lot " + lotId + " is absent from FIFO snapshot.");
  });
  return result;
}
