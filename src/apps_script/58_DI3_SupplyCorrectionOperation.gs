/**
 * Dots Inventory v3 — SC-04 immutable correction operation.
 *
 * This is an explicit command API, not a menu action. It requires a caller to
 * supply a correction_id, reason and complete replacement lines. It never
 * edits the original receipt operation or its source ledger/detail/lot rows.
 */

function di3BuildSupplyCorrectionRequestFingerprint_(supplyId, spec) {
  spec = spec || {};
  var lines = Array.isArray(spec.lines) ? spec.lines : [];
  var normalizedLines = lines.map(function (line) {
    return {
      product_id: String(line.product_id || ""),
      pack_variant_id: String(line.pack_variant_id || ""),
      units_per_pack: Number(line.units_per_pack),
      packs: Number(line.packs),
      purchase_price_minor: di3ToCents_(line.purchase_price_per_pack, "Закупочная цена")
    };
  });
  return di3SupplyFullEditHash_({
    schema_version: 1,
    supply_id: String(supplyId || ""),
    correction_id: String(spec.correction_id || ""),
    reason: String(spec.reason || "").trim(),
    seller_discount_minor: di3ToCents_(spec.seller_discount_amount || 0, "Скидка продавца"),
    partner_discount_minor: di3ToCents_(spec.partner_discount_amount || 0, "Скидка партнёров"),
    shipping_minor: di3ToCents_(spec.shipping_amount || 0, "Доставка"),
    lines: normalizedLines
  });
}

function di3SupplyCorrectionRowFromRecord_(schemaName, record) {
  return DI3_TABLE_SCHEMAS[schemaName].map(function (header) { return record[header]; });
}

/**
 * Read-only preflight for the correction executor. Never bootstraps schemas,
 * money metadata, product codes or FIFO projections from a business operation.
 */
function di3BuildSupplyCorrectionPrerequisiteAudit_(sheetNames, headersByName, appMeta, sequenceIndex, recoveryContext) {
  var issues = [];
  var existing = Object.create(null);
  (sheetNames || []).forEach(function (name) { existing[String(name)] = true; });
  var headers = headersByName || {};
  var required = DI3_CORE_TABLE_NAMES.slice();

  required.forEach(function (name) {
    if (!existing[name]) {
      issues.push("Не найден обязательный системный лист " + name + ".");
      return;
    }
    var expected = DI3_TABLE_SCHEMAS[name] || [];
    var actual = Array.isArray(headers[name]) ? headers[name].map(di3NormalizeHeader_) : null;
    if (!actual) {
      issues.push(name + ": не удалось прочитать строку заголовков.");
      return;
    }
    if (actual.length !== expected.length || expected.some(function (header, index) {
      return actual[index] !== header;
    })) {
      issues.push(name + ": заголовки не соответствуют точной текущей схеме v4.");
    }
  });

  var meta = appMeta || {};
  var fifoVersion = String(meta.fifo_state_version == null ? "" : meta.fifo_state_version);
  if (fifoVersion !== String(DI3_FIFO_STATE_VERSION)) {
    issues.push("FIFO state не инициализирован для текущей версии; сначала выполни утверждённую установку/проверку схемы.");
  }
  var cursorRaw = meta.fifo_ledger_sequence_cursor;
  var cursor = cursorRaw === "" || cursorRaw == null ? NaN : Number(cursorRaw);
  var maxSequence = Number(sequenceIndex && sequenceIndex.max_sequence);
  if (!Number.isSafeInteger(cursor) || cursor < 0 || !Number.isSafeInteger(maxSequence) || maxSequence < 0) {
    issues.push("FIFO ledger sequence cursor или индекс StockLedger некорректен.");
  } else if (cursor > maxSequence) {
    issues.push("FIFO cursor опережает StockLedger: cursor " + cursor + ", max sequence " + maxSequence + ".");
  } else if (cursor < maxSequence) {
    // A pending correction may legitimately have appended its immutable
    // replacement movements before the operation-backed FIFO replay starts.
    // Permit that narrow recovery window only when every unprocessed ledger
    // row is proven to belong to the exact immutable replacement payload.
    var recovery = recoveryContext || {};
    var expectedLines = Array.isArray(recovery.expected_tail_movements)
      ? recovery.expected_tail_movements : [];
    var tailRows = (sequenceIndex.rows || []).filter(function (row) {
      return Number(row.sequence) > cursor;
    });
    var expectedByMovement = Object.create(null);
    expectedLines.forEach(function (line) {
      var movementId = String(line && line.movement_id || "");
      if (!movementId || expectedByMovement[movementId]) {
        issues.push("Recovery payload содержит пустой или повторный replacement movement_id.");
        return;
      }
      expectedByMovement[movementId] = {
        product_id: String(line.product_id || ""),
        sequence: Number(line.ledger_sequence)
      };
    });
    if (recovery.allow_pending_fifo_tail !== true || !expectedLines.length) {
      issues.push("FIFO projection отстаёт от StockLedger: cursor " + cursor + ", max sequence " + maxSequence + ". Сначала восстанови/синхронизируй FIFO.");
    } else if (tailRows.length > expectedLines.length ||
        Object.keys(expectedByMovement).length !== expectedLines.length) {
      issues.push("Непроигранный FIFO tail больше или неоднозначен относительно replacement payload корректировки.");
    } else {
      tailRows.forEach(function (row) {
        var expected = expectedByMovement[String(row.movement_id || "")];
        if (!expected || expected.product_id !== String(row.product_id || "") ||
            expected.sequence !== Number(row.sequence)) {
          issues.push("Непроигранный FIFO tail содержит движение вне immutable replacement payload: " + String(row.movement_id || "") + ".");
        }
      });
      expectedLines.forEach(function (line) {
        var movementId = String(line && line.movement_id || "");
        var found = tailRows.some(function (row) {
          return String(row.movement_id || "") === movementId &&
            String(row.product_id || "") === String(line.product_id || "") &&
            Number(row.sequence) === Number(line.ledger_sequence);
        });
        if (!found) issues.push("В FIFO tail отсутствует ожидаемое replacement movement " + movementId + ".");
      });
    }
  }

  return {
    status: issues.length ? "BLOCKED" : "READY",
    issues: issues,
    required_table_count: required.length,
    fifo_state_version: fifoVersion,
    fifo_ledger_sequence_cursor: Number.isFinite(cursor) ? cursor : null,
    max_ledger_sequence: Number.isFinite(maxSequence) ? maxSequence : null
  };
}

/** Runtime wrapper around the pure prerequisite audit; performs reads only. */
function di3AssertSupplyCorrectionRuntimeReady_(recoveryContext) {
  var spreadsheet = di3GetSpreadsheet_();
  var sheetNames = spreadsheet.getSheets().map(function (sheet) { return sheet.getName(); });
  var headersByName = Object.create(null);
  DI3_CORE_TABLE_NAMES.forEach(function (name) {
    var sheet = spreadsheet.getSheetByName(name);
    if (!sheet) return;
    var width = Math.max(DI3_TABLE_SCHEMAS[name].length, sheet.getLastColumn());
    if (sheet.getMaxColumns() < DI3_TABLE_SCHEMAS[name].length) return;
    headersByName[name] = sheet.getRange(1, 1, 1, width).getDisplayValues()[0];
  });
  var audit = di3BuildSupplyCorrectionPrerequisiteAudit_(
    sheetNames,
    headersByName,
    {
      fifo_state_version: di3GetAppMetaValue_("fifo_state_version"),
      fifo_ledger_sequence_cursor: di3GetAppMetaValue_("fifo_ledger_sequence_cursor")
    },
    di3ReadLedgerSequenceIndex_(),
    recoveryContext
  );
  if (audit.status !== "READY") {
    throw new Error("SUPPLY_CORRECTION остановлена до любых записей: " + audit.issues.join(" "));
  }
  return audit;
}

/**
 * Pure, fail-closed audit of committed ORDER_RETURN movements linked to the
 * source receipt lots being corrected. The immutable ORDER_RETURN payload is
 * the structured source_lot_id link; StockLots.note is never parsed.
 */
/**
 * Pure, fail-closed audit of ORDER_RETURN operations. The immutable payload's
 * structured source_lot_id is the discovery key; reversal_of_movement_id is
 * independently checked against the corresponding movement detail.
 */
/**
 * Pure, fail-closed audit of ORDER_RETURN operations. The immutable payload's
 * source_lot_id identifies the returned FIFO lot; V3_OrderItems independently
 * verifies the order item/dispatch link. StockMovementDetails then corroborates
 * reversal_of_movement_id. Receipt movement IDs are never compared to dispatch IDs.
 */
function di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, operationMatches, payloadMatches, ledgerMatches, detailMatches, orderItemMatches, returnLotMatches) {
  var sourceLots = Object.create(null);
  var sourceMovements = Object.create(null);
  (sourceLines || []).forEach(function (line) {
    var lotId = String(line && line.lot_id || "");
    var movementId = String(line && line.movement_id || "");
    if (!lotId || !movementId || sourceLots[lotId] || sourceMovements[movementId]) {
      throw new Error("Supply correction return guard: source lot/movement identity is empty or duplicated.");
    }
    sourceLots[lotId] = line;
    sourceMovements[movementId] = true;
  });
  if (!Object.keys(sourceLots).length) throw new Error("Supply correction return guard: source receipt lots are missing.");

  function indexRows(matches, keyIndex, label) {
    var index = Object.create(null);
    (matches || []).forEach(function (match) {
      var row = match && match.values;
      if (!row) throw new Error("Supply correction return guard: malformed " + label + " row.");
      var key = String(row[keyIndex] || "");
      if (!key) throw new Error("Supply correction return guard: empty key in " + label + ".");
      if (!index[key]) index[key] = [];
      index[key].push(row);
    });
    return index;
  }
  var payloadByOperation = indexRows(payloadMatches, 0, "OperationPayloads");
  var ledgerByMovement = indexRows(ledgerMatches, 0, "StockLedger");
  var detailByMovement = indexRows(detailMatches, 0, "StockMovementDetails");
  var itemById = indexRows(orderItemMatches, 0, "V3_OrderItems");
  var returnLotById = indexRows(returnLotMatches, 0, "StockLots ORDER_RETURN");
  var conflicts = [], returnLines = [], checked = 0, seenOperations = Object.create(null), seenReturnMovements = Object.create(null);

  (operationMatches || []).forEach(function (match) {
    var operation = match && match.values;
    if (!operation) throw new Error("Supply correction return guard: malformed Operations row.");
    var operationId = String(operation[0] || "");
    if (!operationId || seenOperations[operationId]) {
      throw new Error("Supply correction return guard: empty or duplicate ORDER_RETURN operation ID.");
    }
    seenOperations[operationId] = true;
    if (String(operation[2]) !== "ORDER_RETURN" || String(operation[3]) !== "ORDER") {
      throw new Error("Supply correction return guard: ORDER_RETURN operation has invalid type/document.");
    }
    var payloadRows = payloadByOperation[operationId] || [];
    if (payloadRows.length !== 1) {
      throw new Error("Supply correction return guard: missing/duplicate immutable payload for " + operationId + ".");
    }
    var payload;
    try { payload = JSON.parse(String(payloadRows[0][1] || "")); }
    catch (error) { throw new Error("Supply correction return guard: invalid ORDER_RETURN payload " + operationId + "."); }
    if (!payload || !String(payload.order_id || "") ||
        String(operation[1]) !== "ORDER_RETURN:" + String(payload.order_id) ||
        String(operation[4]) !== String(payload.order_id)) {
      throw new Error("Supply correction return guard: ORDER_RETURN operation/document identity mismatch for " + operationId + ".");
    }
    var actualHash = di3BuildOperationPayloadHash_("ORDER_RETURN", payload);
    if (!String(operation[6] || "") || actualHash !== String(operation[6])) {
      throw new Error("Supply correction return guard: ORDER_RETURN payload hash mismatch for " + operationId + ".");
    }
    if (!Array.isArray(payload.lines) || !payload.lines.length) {
      throw new Error("Supply correction return guard: ORDER_RETURN payload lines are missing for " + operationId + ".");
    }

    var status = String(operation[5] || "");
    var returnedByItem = Object.create(null);
    payload.lines.forEach(function (line) {
      var movementId = String(line && line.movement_id || "");
      var sourceLotId = String(line && line.source_lot_id || "");
      var dispatchId = String(line && line.original_dispatch_movement_id || "");
      var itemId = String(line && line.order_item_id || "");
      var productId = String(line && line.product_id || "");
      var quantity = Number(line && line.quantity);
      if (!movementId || !sourceLotId || !dispatchId || !itemId || !productId ||
          !Number.isSafeInteger(quantity) || quantity <= 0 || seenReturnMovements[movementId]) {
        throw new Error("Supply correction return guard: malformed or duplicate ORDER_RETURN line in " + operationId + ".");
      }
      seenReturnMovements[movementId] = true;
      var itemRows = itemById[itemId] || [];
      if (itemRows.length !== 1) {
        throw new Error("Supply correction return guard: missing/duplicate V3_OrderItems row " + itemId + ".");
      }
      var item = itemRows[0];
      if (String(item[1]) !== String(payload.order_id) || String(item[3]) !== productId ||
          String(item[11]) !== dispatchId) {
        throw new Error("Supply correction return guard: order item/dispatch identity mismatch for " + itemId + ".");
      }
      returnedByItem[itemId] = Number(returnedByItem[itemId] || 0) + quantity;

      var ledgerRows = ledgerByMovement[movementId] || [];
      var detailRows = detailByMovement[movementId] || [];
      var sourceLot = sourceLots[sourceLotId];
      if (sourceLot && String(sourceLot.product_id) !== productId) {
        throw new Error("Supply correction return guard: source lot/product identity mismatch for " + movementId + ".");
      }
      if (status !== "COMMITTED") {
        if (ledgerRows.length || detailRows.length) {
          throw new Error("Supply correction return guard: non-COMMITTED ORDER_RETURN " + operationId + " has persisted movement rows.");
        }
        // A rejected return cannot be resumed. Any other nonterminal state can
        // still commit its immutable (possibly stale-cost) payload after correction.
        if (status !== "REJECTED" && sourceLot) {
          conflicts.push({
            return_movement_id: movementId,
            order_id: String(payload.order_id),
            order_item_id: itemId,
            dispatch_movement_id: dispatchId,
            source_lot_id: sourceLotId,
            product_id: productId,
            quantity: quantity,
            operation_status: status
          });
        }
        return;
      }
      if (ledgerRows.length !== 1 || detailRows.length !== 1) {
        throw new Error("Supply correction return guard: committed ORDER_RETURN " + movementId + " has missing/duplicate ledger or detail rows.");
      }
      var ledger = ledgerRows[0], detail = detailRows[0];
      if (String(ledger[1]) !== operationId || String(ledger[3]) !== productId ||
          String(ledger[4]) !== "ORDER_RETURN" || String(ledger[5]) !== String(payload.order_id) ||
          Number(ledger[6]) !== quantity || !(Number(ledger[6]) > 0) ||
          String(detail[2]) !== "IN" || String(detail[3]) !== "ORDER_RETURN" ||
          String(detail[7]) !== dispatchId) {
        throw new Error("Supply correction return guard: committed ORDER_RETURN linkage is inconsistent for " + movementId + ".");
      }
      checked++;
      if (!sourceLot) return;
      var returnLotRows = returnLotById[String(line.lot_id || "")] || [];
      if (returnLotRows.length !== 1) {
        throw new Error("Supply correction return guard: missing/duplicate persisted ORDER_RETURN lot " + String(line.lot_id || "") + ".");
      }
      var returnLot = returnLotRows[0];
      var eventUnitCost = line.unit_cost === "" || line.unit_cost == null ? null : Number(line.unit_cost);
      var eventTotalCostMinor = line.total_cost_minor === "" || line.total_cost_minor == null ? null : Number(line.total_cost_minor);
      var persistedUnitCost = returnLot[9] === "" || returnLot[9] == null ? null : Number(returnLot[9]);
      var persistedTotalCostMinor = returnLot[14] === "" || returnLot[14] == null ? null : Number(returnLot[14]);
      if (String(returnLot[2]) !== movementId || String(returnLot[3]) !== "ORDER_RETURN" ||
          String(returnLot[4]) !== String(payload.order_id) ||
          String(returnLot[1]) !== productId || Number(returnLot[8]) !== quantity ||
          String(returnLot[10]) !== String(line.cost_status || "") ||
          persistedUnitCost !== eventUnitCost || persistedTotalCostMinor !== eventTotalCostMinor ||
          new Date(returnLot[6]).getTime() !== new Date(payload.returned_at).getTime() ||
          new Date(returnLot[7]).getTime() !== new Date(payload.recorded_at).getTime()) {
        throw new Error("Supply correction return guard: persisted ORDER_RETURN lot does not match immutable payload line " + movementId + ".");
      }
      if (!sourceLot) return;
      returnLines.push({
        return_operation_id: operationId,
        order_id: String(payload.order_id),
        order_item_id: itemId,
        movement_id: movementId,
        lot_id: String(line.lot_id),
        original_dispatch_movement_id: dispatchId,
        source_lot_id: sourceLotId,
        product_id: productId,
        quantity: quantity,
        event_unit_cost: eventUnitCost,
        event_cost_status: String(line.cost_status || ""),
        event_total_cost_minor: eventTotalCostMinor
      });
    });
    if (status === "COMMITTED") {
      Object.keys(returnedByItem).forEach(function (itemId) {
        var item = itemById[itemId][0];
        if (returnedByItem[itemId] !== Number(item[5])) {
          throw new Error("Supply correction return guard: returned quantity does not reconcile to order item " + itemId + ".");
        }
      });
    }
  });
  return { status: conflicts.length ? "BLOCKED" : "READY", checked_return_movements: checked, conflicts: conflicts, return_lines: returnLines };
}

/** Runtime read-only wrapper; immutable payloads are the discovery source. */
function di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_(sourceLines) {
  if (!(sourceLines || []).length) throw new Error("Supply correction return guard: source receipt lots are missing.");
  var operations = di3ReadRowsByColumnValue_("Operations", 2, "ORDER_RETURN");
  if (!operations.length) return { status: "READY", checked_return_movements: 0, conflicts: [], return_lines: [] };
  var operationIds = operations.map(function (match) { return String(match.values[0] || ""); });
  if (operationIds.some(function (id) { return !id; })) {
    throw new Error("Supply correction return guard: ORDER_RETURN operation ID is missing.");
  }
  var payloads = di3ReadRowsByColumnValues_("OperationPayloads", 0, operationIds);
  var movementIds = [], itemIds = [], returnLotIds = [];
  payloads.forEach(function (match) {
    var payload;
    try { payload = JSON.parse(String(match.values[1] || "")); }
    catch (error) { throw new Error("Supply correction return guard: invalid ORDER_RETURN payload JSON."); }
    (payload && Array.isArray(payload.lines) ? payload.lines : []).forEach(function (line) {
      var movementId = String(line && line.movement_id || "");
      var itemId = String(line && line.order_item_id || "");
      if (movementId && movementIds.indexOf(movementId) === -1) movementIds.push(movementId);
      if (itemId && itemIds.indexOf(itemId) === -1) itemIds.push(itemId);
      var lotId = String(line && line.lot_id || "");
      if (lotId && returnLotIds.indexOf(lotId) === -1) returnLotIds.push(lotId);
    });
  });
  var ledgers = movementIds.length ? di3ReadRowsByColumnValues_("StockLedger", 0, movementIds) : [];
  var details = movementIds.length ? di3ReadRowsByColumnValues_("StockMovementDetails", 0, movementIds) : [];
  var orderItems = itemIds.length ? di3ReadRowsByColumnValues_("V3_OrderItems", 0, itemIds) : [];
  var returnLots = returnLotIds.length ? di3ReadRowsByColumnValues_("StockLots", 0, returnLotIds) : [];
  var report = di3BuildSupplyCorrectionReturnedLotGuard_(
    sourceLines, operations, payloads, ledgers, details, orderItems, returnLots
  );
  if (report.status === "BLOCKED") {
    var lots = report.conflicts.map(function (item) { return item.source_lot_id; }).filter(function (id, index, all) { return all.indexOf(id) === index; });
    throw new Error("Исправление поставки заблокировано: есть незавершённые ORDER_RETURN операции по затронутым FIFO-партиям. Сначала заверши или отклони возврат. Партии: " + lots.join(", ") + ".");
  }
  // The two-pass revaluation and its replay/read-model overlays are source
  // integrated and regression-tested. Keep mutation fail-closed until the exact
  // source head passes full CI and disposable-workbook runtime acceptance.
  if (report.return_lines.length) {
    throw new Error("Исправление поставки пока заблокировано: найден завершённый ORDER_RETURN по затронутой партии. Переоценка реализована в исходниках, но ещё не разрешена до завершения CI и runtime acceptance на disposable workbook.");
  }
  return report;
}

function di3BuildSupplyCorrectionOperationPayload_(supplyId, spec, sourceAudit, operationId) {
  spec = spec || {};
  var supply = di3GetSupplyById_(supplyId);
  if (!supply) throw new Error("Поставка не найдена: " + supplyId);
  if (di3NormalizeSupplyStatus_(supply.status) !== DI3_SUPPLY_STATUS.RECEIVED) {
    throw new Error("Исправлять можно только поставку со статусом «Получена».");
  }
  if (!sourceAudit || sourceAudit.status !== "READY" || !sourceAudit.source_map) {
    throw new Error("Перед построением коррекции требуется успешный read-only аудит исходной приёмки.");
  }
  var returnGuard = di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_(sourceAudit.source_map.source_lines);
  var correctionId = String(spec.correction_id || "").trim();
  var reason = String(spec.reason || "").trim();
  if (!correctionId || !reason) throw new Error("Для исправления обязательны correction_id и причина.");
  if (!Array.isArray(spec.lines) || !spec.lines.length) throw new Error("В исправлении должна остаться хотя бы одна товарная позиция.");

  var sourceReceipt = di3GetSupplyReceiptOperation_(supplyId);
  if (!sourceReceipt || String(sourceReceipt.values[5]) !== "COMMITTED") {
    throw new Error("Исходная операция SUPPLY_RECEIVE не подтверждена.");
  }
  var sourcePayloadRecord = di3FindRowByFirstColumn_("OperationPayloads", String(sourceReceipt.values[0]));
  if (!sourcePayloadRecord) throw new Error("Не найден immutable payload исходной приёмки.");
  var sourceReceiptPayload = JSON.parse(String(sourcePayloadRecord.values[1] || ""));
  if (di3BuildOperationPayloadHash_("SUPPLY_RECEIVE", sourceReceiptPayload) !== String(sourceReceipt.values[6])) {
    throw new Error("Хэш исходного receipt payload не совпадает с Operations.");
  }

  // Until correction-chain source hydration is added, a second correction of
  // this document is blocked rather than incorrectly mapping the original rows.
  var existingCorrectionRelations = di3ReadRowsByColumnValue_("SupplyCorrectionEvents", 4, String(supplyId));
  if (existingCorrectionRelations.length) {
    throw new Error("У поставки уже есть история исправлений. Повторная коррекция пока заблокирована до реализации выбора текущих эффективных строк.");
  }

  var variantIndex = di3LoadPackVariantIndex_();
  var productIndex = di3GetProductFormOptionIndexReadOnly_();
  var normalizedInputLines = spec.lines.map(function (line, index) {
    var productId = String(line.product_id || "");
    var variantId = String(line.pack_variant_id || "");
    var variant = variantIndex.byId[variantId];
    if (!variant || String(variant.product_id) !== productId) {
      throw new Error("Позиция " + (index + 1) + ": фасовка отсутствует или принадлежит другому товару.");
    }
    if (Number(variant.units_per_pack) !== Number(line.units_per_pack)) {
      throw new Error("Позиция " + (index + 1) + ": units_per_pack не совпадает со справочником фасовок.");
    }
    var product = productIndex.byId[productId];
    if (!product) throw new Error("Позиция " + (index + 1) + ": товар отсутствует в каталоге.");
    return {
      product_id: productId,
      product_label_snapshot: di3GetProductOptionLabelWithMap_(product, productIndex.codes || {}),
      pack_variant_id: variantId,
      units_per_pack: Number(line.units_per_pack),
      packs: Number(line.packs),
      purchase_price_per_pack: Number(line.purchase_price_per_pack)
    };
  });
  var plan = di3BuildSupplyFinancialPlan_({
    lines: normalizedInputLines,
    seller_discount_amount: spec.seller_discount_amount || 0,
    partner_discount_amount: spec.partner_discount_amount || 0,
    shipping_amount: spec.shipping_amount || 0
  });
  var oldItems = di3GetSupplyItems_(supplyId);
  var oldComparable = oldItems.map(function (item) {
    return [String(item.product_id), String(item.pack_variant_id), Number(item.units_per_pack),
      Number(item.packs), di3ToCents_(item.purchase_price_per_pack, "Исходная закупочная цена")];
  }).sort(function (a, b) { return JSON.stringify(a).localeCompare(JSON.stringify(b)); });
  var newComparable = plan.lines.map(function (line) {
    return [String(line.product_id), String(line.pack_variant_id), Number(line.units_per_pack),
      Number(line.packs), di3ToCents_(line.purchase_price_per_pack, "Новая закупочная цена")];
  }).sort(function (a, b) { return JSON.stringify(a).localeCompare(JSON.stringify(b)); });
  var documentFinancials = [
    [di3ToCents_(supply.goods_amount, "Исходная стоимость товаров"), di3ToCents_(plan.goods_amount, "Новая стоимость товаров")],
    [di3ToCents_(supply.seller_discount_amount, "Исходная скидка продавца"), di3ToCents_(plan.seller_discount_amount, "Новая скидка продавца")],
    [di3ToCents_(supply.partner_discount_amount, "Исходная скидка партнёров"), di3ToCents_(plan.partner_discount_amount, "Новая скидка партнёров")],
    [di3ToCents_(supply.shipping_amount, "Исходная доставка"), di3ToCents_(plan.shipping_amount, "Новая доставка")],
    [di3ToCents_(supply.final_amount, "Исходная итоговая сумма"), di3ToCents_(plan.final_amount, "Новая итоговая сумма")]
  ];
  var linesChanged = JSON.stringify(oldComparable) !== JSON.stringify(newComparable);
  var financialChanged = documentFinancials.some(function (pair) { return pair[0] !== pair[1]; });
  if (!linesChanged && !financialChanged) {
    throw new Error("Новая версия поставки полностью совпадает с текущей. Пустую складскую коррекцию создавать нельзя.");
  }
  var oldByIdentity = Object.create(null);
  oldItems.forEach(function (item) {
    var key = String(item.product_id) + "\u001f" + String(item.pack_variant_id);
    if (oldByIdentity[key]) throw new Error("В исходном документе повторяется товар/фасовка; автоматическая коррекция неоднозначна.");
    oldByIdentity[key] = item;
  });

  var afterItemRows = plan.lines.map(function (line, index) {
    var key = String(line.product_id) + "\u001f" + String(line.pack_variant_id);
    return di3SupplyItemToRow_(supplyId, Object.assign({}, line, {
      product_label_snapshot: normalizedInputLines[index].product_label_snapshot
    }), index + 1, oldByIdentity[key] || null);
  });
  var afterIds = Object.create(null);
  afterItemRows.forEach(function (row) { afterIds[String(row[0])] = true; });
  var removedItemIds = oldItems.filter(function (item) { return !afterIds[String(item.supply_item_id)]; })
    .map(function (item) { return String(item.supply_item_id); });

  var now = new Date();
  var beforeSupplyRow = di3SupplyCorrectionRowFromRecord_("V3_Supplies", supply);
  var afterSupplyRow = beforeSupplyRow.slice();
  var supplyHeaders = DI3_TABLE_SCHEMAS.V3_Supplies;
  function setSupplyField(key, value) { afterSupplyRow[supplyHeaders.indexOf(key)] = value; }
  setSupplyField("goods_amount", plan.goods_amount);
  setSupplyField("seller_discount_amount", plan.seller_discount_amount);
  setSupplyField("partner_discount_amount", plan.partner_discount_amount);
  setSupplyField("discount_total", plan.discount_total);
  setSupplyField("shipping_amount", plan.shipping_amount);
  setSupplyField("final_amount", plan.final_amount);
  var priorNotes = String(supply.notes || "").trim();
  var correctionNote = "Исправление " + correctionId + " (" + now.toISOString() + "): " + reason;
  var nextNotes = priorNotes ? priorNotes + "\n" + correctionNote : correctionNote;
  if (nextNotes.length > 45000) throw new Error("Поле примечаний слишком велико для безопасного добавления записи об исправлении.");
  setSupplyField("notes", nextNotes);
  setSupplyField("updated_at", now);

  var beforeItemRows = oldItems.map(function (item) {
    return di3SupplyCorrectionRowFromRecord_("V3_SupplyItems", item);
  });
  var effectiveAt = new Date(sourceReceiptPayload.received_at);
  var originalRecordedAt = new Date(sourceReceiptPayload.recorded_at);
  if (!Number.isFinite(effectiveAt.getTime()) || !Number.isFinite(originalRecordedAt.getTime())) {
    throw new Error("В исходном receipt payload некорректны received_at/recorded_at.");
  }
  // Preview and initial registration must respect the same closed-period boundary as recovery.
  di3AssertSupplyCorrectionPeriodOpen_({ received_at: effectiveAt.toISOString() });
  // Reserve a contiguous append identity block under ScriptLock. This also
  // rejects a concurrent/unresolved FIFO replay before any operation is stored.
  var ledgerSequences = di3AllocateLedgerSequenceBlock_(plan.lines.length);
  var nextDisplayCode = di3NextMovementDisplayCode_();
  var displayMatch = String(nextDisplayCode).match(/^(.*?)(\d+)$/);
  var displayPrefix = displayMatch ? displayMatch[1] : "MOV-";
  var displayNumber = displayMatch ? Number(displayMatch[2]) : 1;

  var replacementLines = plan.lines.map(function (line, index) {
    var itemRow = afterItemRows[index];
    var itemId = String(itemRow[0]);
    var totalCostMinor = di3MoneyToMinorUnits_(line.final_line_amount, "Полная себестоимость позиции", false);
    return {
      supply_item_id: itemId,
      product_id: String(line.product_id),
      product_label: String(normalizedInputLines[index].product_label_snapshot),
      pack_variant_id: String(line.pack_variant_id),
      units_per_pack: Number(line.units_per_pack),
      packs: Number(line.packs),
      quantity: Number(line.received_units),
      purchase_price_per_pack: Number(line.purchase_price_per_pack),
      cost_per_pack: Number(line.final_pack_cost),
      unit_cost: Number(line.unit_cost),
      total_cost_minor: totalCostMinor,
      cost_status: totalCostMinor === 0 ? "FREE" : "KNOWN",
      movement_id: di3MakeUuid_(),
      lot_id: di3MakeUuid_(),
      event_key: "SUPPLY_CORRECTION:" + correctionId + ":" + itemId,
      display_code: displayPrefix + String(displayNumber + index).padStart(Math.max(6, String(displayNumber + index).length), "0"),
      ledger_sequence: ledgerSequences[index],
      effective_at: effectiveAt.toISOString(),
      recorded_at: originalRecordedAt.toISOString()
    };
  });
  var sourceLines = sourceAudit.source_map.source_lines;
  var relationPlan = di3BuildSupplyCorrectionRelationPlan_(
    sourceLines, replacementLines,
    { supply_id: supplyId, correction_id: correctionId, operation_id: operationId },
    di3MakeUuid_
  );
  var affectedSet = Object.create(null);
  sourceAudit.source_map.affected_product_ids.forEach(function (id) { affectedSet[String(id)] = true; });
  replacementLines.forEach(function (line) { affectedSet[String(line.product_id)] = true; });
  var affectedProductIds = Object.keys(affectedSet).sort();

  var payload = {
    schema_version: 1,
    correction_id: correctionId,
    supply_id: String(supplyId),
    supply_number: String(supply.supply_number),
    reason: reason,
    source_receipt_operation_id: String(sourceReceipt.values[0]),
    source_receipt_payload_hash: String(sourceReceipt.values[6]),
    source_supply_fingerprint: di3SupplyFullEditHash_({
      supply_row: beforeSupplyRow.map(di3SupplyFullEditNormalizeValue_),
      item_rows: beforeItemRows.map(function (row) { return row.map(di3SupplyFullEditNormalizeValue_); }),
      source_map_fingerprint: sourceAudit.source_map.fingerprint
    }),
    source_receipt_fingerprint: String(sourceAudit.source_map.fingerprint),
    source_fifo_allocation_fingerprint: String(sourceAudit.source_map.fifo_allocation_fingerprint),
    source_fifo_allocation_count: Number(sourceAudit.source_map.fifo_allocation_count || 0),
    source_lines: sourceLines,
    source_movement_ids: sourceLines.map(function (line) { return String(line.movement_id); }),
    source_lot_ids: sourceLines.map(function (line) { return String(line.lot_id); }),
    before_supply_row: beforeSupplyRow,
    before_item_rows: beforeItemRows,
    after_supply_row: afterSupplyRow,
    after_item_rows: afterItemRows,
    removed_item_ids: removedItemIds,
    replacement_lines: replacementLines,
    relations: relationPlan,
    affected_product_ids: affectedProductIds,
    received_at: effectiveAt.toISOString(),
    source_recorded_at: originalRecordedAt.toISOString(),
    created_at: now.toISOString(),
    created_by: "", // actor is resolved from the registered Operations row during execution
    currency: String(supply.currency || di3GetBaseCurrency_()),
    request_fingerprint: di3BuildSupplyCorrectionRequestFingerprint_(supplyId, spec)
  };

  // Dry-run the exact candidate relation set and effective stock stream before
  // registering any operation or writing any sheet.
  var replacementRows = di3BuildSupplyCorrectionReceiptRows_(operationId, payload);
  var currentLedger = di3ReadTableValues_("StockLedger");
  var currentDetails = di3ReadTableValues_("StockMovementDetails");
  var currentLots = di3ReadTableValues_("StockLots");
  var relationRows = di3ReadTableValues_("SupplyCorrectionEvents");
  var maxRelationSequence = relationRows.reduce(function (max, row) { return Math.max(max, Number(row[5]) || 0); }, 0);
  var syntheticEvents = relationPlan.map(function (relation, index) {
    return [
      "PREVIEW-EVENT-" + (index + 1), relation.relation_id, correctionId, operationId,
      String(supplyId), maxRelationSequence + index + 1, "PREPARED", relation.relation_type,
      relation.source_movement_id, relation.replacement_movement_id,
      relation.source_product_id, relation.replacement_product_id,
      relation.source_supply_item_id, relation.replacement_supply_item_id,
      new Date(relation.effective_at), now, "{}"
    ];
  });
  var syntheticOperation = [
    operationId, "SUPPLY_CORRECTION:" + supplyId + ":" + correctionId,
    "SUPPLY_CORRECTION", "SUPPLY", String(supplyId), "PREPARED",
    "PREVIEW-HASH", now, "", "", ""
  ];
  var candidate = di3BuildSupplyCorrectionCandidateFifoReplayPlan_(
    currentLedger.concat(replacementRows.ledger),
    currentDetails.concat(replacementRows.details),
    currentLots.concat(replacementRows.lots),
    relationRows.concat(syntheticEvents),
    di3ReadSupplyCorrectionOperationRows_(relationRows).concat([syntheticOperation]),
    { include_operation_id: operationId, return_lines: returnGuard.return_lines || [] }
  );
  payload.return_lot_revaluations = candidate.return_lot_revaluations || [];
  payload.return_lot_revaluation_fingerprint = candidate.return_lot_revaluation_fingerprint || di3BuildFifoFingerprint_([]);
  payload.candidate_fifo_input_fingerprint = candidate.input_fingerprint;
  payload.candidate_fifo_preview = {
    affected_product_ids: candidate.affected_product_ids,
    superseded_movement_ids: candidate.superseded_movement_ids,
    active_replacement_movement_ids: candidate.active_replacement_movement_ids,
    movement_count: candidate.replay.movement_count,
    allocation_count: candidate.replay.allocations.length,
    return_lot_revaluation_count: payload.return_lot_revaluations.length,
    return_lot_revaluation_fingerprint: payload.return_lot_revaluation_fingerprint
  };
  return payload;
}

function di3EnsureSupplyCorrectionSourceRows_(operationId, payload) {
  var expected = di3BuildSupplyCorrectionReceiptRows_(operationId, payload);
  function ensure(tableName, lookupColumn, keys, rows, label) {
    var matches = keys.length ? di3ReadRowsByColumnValues_(tableName, lookupColumn, keys) : [];
    var byKey = Object.create(null);
    matches.forEach(function (match) {
      var key = String(match.values[lookupColumn] || "");
      if (!byKey[key]) byKey[key] = [];
      byKey[key].push(match);
    });
    var append = [];
    rows.forEach(function (row, index) {
      var key = String(row[lookupColumn] || "");
      var found = byKey[key] || [];
      if (found.length > 1) throw new Error(label + ": повторяется ключ " + key + ".");
      if (!found.length) { append.push(row); return; }
      if (JSON.stringify(found[0].values.map(di3SupplyFullEditNormalizeValue_)) !==
          JSON.stringify(row.map(di3SupplyFullEditNormalizeValue_))) {
        throw new Error(label + ": существующая строка " + key + " отличается от immutable payload.");
      }
    });
    if (append.length) di3AppendTableRows_(tableName, append);
    var verified = keys.length ? di3ReadRowsByColumnValues_(tableName, lookupColumn, keys) : [];
    var verifiedByKey = Object.create(null);
    verified.forEach(function (match) {
      var key = String(match.values[lookupColumn] || "");
      if (verifiedByKey[key]) throw new Error(label + ": повторяется ключ после записи " + key + ".");
      verifiedByKey[key] = match.values;
    });
    rows.forEach(function (row) {
      var key = String(row[lookupColumn] || ""), actual = verifiedByKey[key];
      if (!actual || JSON.stringify(actual.map(di3SupplyFullEditNormalizeValue_)) !==
          JSON.stringify(row.map(di3SupplyFullEditNormalizeValue_))) {
        throw new Error(label + ": не удалось подтвердить сохранение строки " + key + ".");
      }
    });
    return append.length;
  }
  var ledgerAdded = ensure("StockLedger", 2, expected.ledger.map(function (r) { return String(r[2]); }), expected.ledger, "StockLedger");
  var ledgerByMovement = di3ReadRowsByColumnValues_("StockLedger", 0,
    expected.ledger.map(function (r) { return String(r[0]); }));
  if (ledgerByMovement.length !== expected.ledger.length) {
    throw new Error("StockLedger: replacement movement_id collision or duplicate row detected.");
  }
  var detailAdded = ensure("StockMovementDetails", 0, expected.details.map(function (r) { return String(r[0]); }), expected.details, "StockMovementDetails");
  var lotAdded = ensure("StockLots", 2, expected.lots.map(function (r) { return String(r[2]); }), expected.lots, "StockLots");
  var lotsById = di3ReadRowsByColumnValues_("StockLots", 0, expected.lots.map(function (r) { return String(r[0]); }));
  if (lotsById.length !== expected.lots.length) {
    throw new Error("StockLots: replacement lot_id collision or duplicate row detected.");
  }
  return { ledger_added: ledgerAdded, details_added: detailAdded, lots_added: lotAdded };
}

function di3EnsureSupplyCorrectionRelationStage_(relations, operationId, targetEventType) {
  var ids = relations.map(function (relation) { return String(relation.relation_id); });
  var matches = ids.length ? di3ReadRowsByColumnValues_("SupplyCorrectionEvents", 1, ids) : [];
  var latest = Object.create(null);
  matches.forEach(function (match) {
    var row = match.values, id = String(row[1]), seq = Number(row[5]);
    if (!latest[id] || seq > Number(latest[id][5])) latest[id] = row;
  });
  var missingPrepared = relations.filter(function (relation) {
    var row = latest[String(relation.relation_id)];
    if (!row) return true;
    var expectedMetadata = [
      String(relation.relation_id), String(relation.correction_id), String(operationId),
      String(relation.supply_id), String(relation.relation_type),
      String(relation.source_movement_id || ""), String(relation.replacement_movement_id || ""),
      String(relation.source_product_id || ""), String(relation.replacement_product_id || ""),
      String(relation.source_supply_item_id || ""), String(relation.replacement_supply_item_id || ""),
      new Date(relation.effective_at).toISOString()
    ];
    var actualMetadata = [
      String(row[1]), String(row[2]), String(row[3]), String(row[4]), String(row[7]),
      String(row[8] || ""), String(row[9] || ""), String(row[10] || ""),
      String(row[11] || ""), String(row[12] || ""), String(row[13] || ""),
      new Date(row[14]).toISOString()
    ];
    if (JSON.stringify(actualMetadata) !== JSON.stringify(expectedMetadata)) {
      throw new Error("SupplyCorrectionEvents relation " + relation.relation_id + " отличается от immutable operation payload.");
    }
    if (String(row[3]) !== String(operationId)) throw new Error("Relation " + relation.relation_id + " уже принадлежит другой операции.");
    if (String(row[6]) === "QUARANTINED" || String(row[6]) === "ABORTED") throw new Error("Relation " + relation.relation_id + " находится в терминальном состоянии " + row[6] + ".");
    return false;
  });
  if (missingPrepared.length) {
    di3AppendSupplyCorrectionRelationEvents_(missingPrepared, "PREPARED", operationId);
    matches = ids.length ? di3ReadRowsByColumnValues_("SupplyCorrectionEvents", 1, ids) : [];
    latest = Object.create(null);
    matches.forEach(function (match) {
      var row = match.values, id = String(row[1]), seq = Number(row[5]);
      if (!latest[id] || seq > Number(latest[id][5])) latest[id] = row;
    });
  }
  if (targetEventType === "COMMITTED") {
    var toCommit = relations.filter(function (relation) {
      var row = latest[String(relation.relation_id)];
      if (!row) throw new Error("Relation " + relation.relation_id + " не имеет PREPARED события.");
      if (String(row[6]) === "COMMITTED") return false;
      if (String(row[6]) !== "PREPARED") throw new Error("Нельзя зафиксировать relation " + relation.relation_id + " из состояния " + row[6] + ".");
      return true;
    });
    if (toCommit.length) di3AppendSupplyCorrectionRelationEvents_(toCommit, "COMMITTED", operationId);
  }
  return true;
}

function di3SupplyCorrectionRowEquals_(left, right) {
  return JSON.stringify((left || []).map(di3SupplyFullEditNormalizeValue_)) ===
    JSON.stringify((right || []).map(di3SupplyFullEditNormalizeValue_));
}

/**
 * Read-only preflight for the mutable supply-document projection.
 *
 * Validate every current row against the immutable before/after snapshots
 * before replacement ledger/detail/lot rows are appended. This prevents a
 * stale or manually edited document from being discovered only after stock
 * source rows have already been staged.
 */
function di3BuildSupplyCorrectionDocumentProjectionAudit_(currentSupplyRow, currentItemRows, payload) {
  if (!payload || !Array.isArray(payload.before_supply_row) ||
      !Array.isArray(payload.after_supply_row) ||
      !Array.isArray(payload.before_item_rows) ||
      !Array.isArray(payload.after_item_rows)) {
    throw new Error("SUPPLY_CORRECTION: отсутствуют before/after snapshots документа.");
  }
  if (!di3SupplyCorrectionRowEquals_(currentSupplyRow, payload.before_supply_row) &&
      !di3SupplyCorrectionRowEquals_(currentSupplyRow, payload.after_supply_row)) {
    throw new Error("V3_Supplies уже отличается и от source, и от target snapshot. Коррекция остановлена до складских записей.");
  }

  function indexSnapshot(rows, label) {
    var byId = Object.create(null);
    rows.forEach(function (row) {
      var id = String(row && row[0] || "");
      if (!id || byId[id]) throw new Error(label + ": пустой или повторный supply_item_id " + id + ".");
      if (String(row[1] || "") !== String(payload.supply_id)) {
        throw new Error(label + ": строка " + id + " принадлежит другой поставке.");
      }
      byId[id] = row;
    });
    return byId;
  }
  var beforeById = indexSnapshot(payload.before_item_rows, "before_item_rows");
  var afterById = indexSnapshot(payload.after_item_rows, "after_item_rows");
  var currentById = Object.create(null);
  (currentItemRows || []).forEach(function (rowOrMatch) {
    var row = rowOrMatch && Array.isArray(rowOrMatch.values) ? rowOrMatch.values : rowOrMatch;
    var id = String(row && row[0] || "");
    if (!id || currentById[id]) throw new Error("V3_SupplyItems: пустой или повторный supply_item_id " + id + ".");
    if (!beforeById[id] && !afterById[id]) {
      throw new Error("V3_SupplyItems: обнаружена посторонняя строка " + id + "; коррекция остановлена до складских записей.");
    }
    var isBefore = !!beforeById[id] && di3SupplyCorrectionRowEquals_(row, beforeById[id]);
    var isAfter = !!afterById[id] && di3SupplyCorrectionRowEquals_(row, afterById[id]);
    if (!isBefore && !isAfter) {
      throw new Error("V3_SupplyItems " + id + " отличается от source и target snapshots; коррекция остановлена до складских записей.");
    }
    currentById[id] = row;
  });

  Object.keys(beforeById).forEach(function (id) {
    if (afterById[id] && !currentById[id]) {
      throw new Error("V3_SupplyItems " + id + " отсутствует до завершения обновления документа.");
    }
  });
  return {
    status: "READY",
    before_item_count: Object.keys(beforeById).length,
    after_item_count: Object.keys(afterById).length,
    current_item_count: Object.keys(currentById).length
  };
}

function di3AssertSupplyCorrectionDocumentProjectionReady_(payload) {
  var supplyId = String(payload && payload.supply_id || "");
  var supply = di3GetSupplyById_(supplyId);
  if (!supply) throw new Error("Не найдена поставка для проверки document projection.");
  var currentSupplyRow = di3SupplyCorrectionRowFromRecord_("V3_Supplies", supply);
  var currentItems = di3ReadRowsByColumnValue_("V3_SupplyItems", 1, supplyId);
  return di3BuildSupplyCorrectionDocumentProjectionAudit_(currentSupplyRow, currentItems, payload);
}

/** Idempotent before-or-after document projection writer with fail-closed conflict detection. */
function di3ApplySupplyCorrectionDocumentProjection_(payload) {
  var supplyId = String(payload.supply_id);
  var currentSupply = di3GetSupplyById_(supplyId);
  if (!currentSupply) throw new Error("Не найдена поставка при применении коррекции.");
  var beforeSupply = di3HydrateSupplyFullEditRow_(payload.before_supply_row, "SUPPLY");
  var afterSupply = di3HydrateSupplyFullEditRow_(payload.after_supply_row, "SUPPLY");
  var currentSupplyRow = di3SupplyCorrectionRowFromRecord_("V3_Supplies", currentSupply);
  if (di3SupplyCorrectionRowEquals_(currentSupplyRow, beforeSupply)) {
    di3ApplyContiguousRowUpdates_("V3_Supplies", [{ row_number: currentSupply.row_number, values: afterSupply }]);
  } else if (!di3SupplyCorrectionRowEquals_(currentSupplyRow, afterSupply)) {
    throw new Error("V3_Supplies уже отличается и от source, и от target snapshot. Автоматическая перезапись запрещена.");
  }

  var beforeById = Object.create(null), afterById = Object.create(null);
  (payload.before_item_rows || []).forEach(function (row) { beforeById[String(row[0])] = di3HydrateSupplyFullEditRow_(row, "ITEM"); });
  (payload.after_item_rows || []).forEach(function (row) { afterById[String(row[0])] = di3HydrateSupplyFullEditRow_(row, "ITEM"); });
  var currentMatches = di3ReadRowsByColumnValue_("V3_SupplyItems", 1, supplyId);
  var currentById = Object.create(null);
  currentMatches.forEach(function (match) {
    var id = String(match.values[0] || "");
    if (currentById[id]) throw new Error("V3_SupplyItems: повторяется supply_item_id " + id + ".");
    currentById[id] = match;
    if (!beforeById[id] && !afterById[id]) throw new Error("В поставке появилась посторонняя строка " + id + " после подготовки коррекции.");
  });

  var updates = [], appends = [];
  Object.keys(afterById).forEach(function (id) {
    var current = currentById[id];
    if (!current) { appends.push(afterById[id]); return; }
    if (di3SupplyCorrectionRowEquals_(current.values, afterById[id])) return;
    if (beforeById[id] && di3SupplyCorrectionRowEquals_(current.values, beforeById[id])) {
      updates.push({ row_number: current.row_number, values: afterById[id] });
      return;
    }
    throw new Error("V3_SupplyItems " + id + " отличается от source и target snapshots.");
  });
  if (updates.length) di3ApplyContiguousRowUpdates_("V3_SupplyItems", updates);
  if (appends.length) di3AppendTableRows_("V3_SupplyItems", appends);

  var deleteRows = [];
  Object.keys(beforeById).forEach(function (id) {
    if (afterById[id]) return;
    var current = di3FindRowByFirstColumn_("V3_SupplyItems", id);
    if (!current) return;
    if (!di3SupplyCorrectionRowEquals_(current.values, beforeById[id])) {
      throw new Error("Удаляемая строка V3_SupplyItems " + id + " изменилась после подготовки коррекции.");
    }
    deleteRows.push(Number(current.row_number));
  });
  deleteRows.sort(function (a, b) { return b - a; }).forEach(function (rowNumber) {
    di3GetSheetOrThrow_("V3_SupplyItems").deleteRow(rowNumber);
  });

  var finalSupply = di3GetSupplyById_(supplyId);
  if (!finalSupply || !di3SupplyCorrectionRowEquals_(
    di3SupplyCorrectionRowFromRecord_("V3_Supplies", finalSupply), afterSupply)) {
    throw new Error("Не удалось подтвердить target row V3_Supplies после коррекции.");
  }
  var finalItems = di3GetSupplyItems_(supplyId);
  var finalById = Object.create(null);
  finalItems.forEach(function (item) { finalById[String(item.supply_item_id)] = item; });
  if (finalItems.length !== Object.keys(afterById).length) throw new Error("Количество строк V3_SupplyItems не совпадает с target snapshot.");
  Object.keys(afterById).forEach(function (id) {
    if (!finalById[id] || !di3SupplyCorrectionRowEquals_(
      di3SupplyCorrectionRowFromRecord_("V3_SupplyItems", finalById[id]), afterById[id])) {
      throw new Error("Не подтверждена target строка V3_SupplyItems " + id + ".");
    }
  });
  return { supply_id: supplyId, item_rows: finalItems.length };
}

function di3AssertSupplyCorrectionImmutableSource_(operationId, payload) {
  var receipt = di3FindRowByFirstColumn_("Operations", String(payload.source_receipt_operation_id));
  if (!receipt || String(receipt.values[2]) !== "SUPPLY_RECEIVE" ||
      String(receipt.values[3]) !== "SUPPLY" || String(receipt.values[4]) !== String(payload.supply_id) ||
      String(receipt.values[5]) !== "COMMITTED" ||
      String(receipt.values[6]) !== String(payload.source_receipt_payload_hash)) {
    throw new Error("Исходная операция SUPPLY_RECEIVE изменилась или больше не COMMITTED.");
  }
  var receiptPayloadRecord = di3FindRowByFirstColumn_("OperationPayloads", String(payload.source_receipt_operation_id));
  if (!receiptPayloadRecord) throw new Error("Не найден immutable payload исходной приёмки.");
  var receiptPayload = JSON.parse(String(receiptPayloadRecord.values[1] || ""));
  if (di3BuildOperationPayloadHash_("SUPPLY_RECEIVE", receiptPayload) !== String(receipt.values[6])) {
    throw new Error("Хэш исходной приёмки не прошёл повторную проверку.");
  }
  if (String(receiptPayload.supply_id) !== String(payload.supply_id)) throw new Error("Исходный receipt payload принадлежит другой поставке.");

  var sourceLines = payload.source_lines || [];
  if (!sourceLines.length || sourceLines.length !== (receiptPayload.lines || []).length) {
    throw new Error("Source snapshot не совпадает по количеству строк с immutable receipt payload.");
  }
  var receiptLineByMovement = Object.create(null);
  (receiptPayload.lines || []).forEach(function (line) {
    var movementId = String(line.movement_id || "");
    if (!movementId || receiptLineByMovement[movementId]) throw new Error("В исходном receipt payload повторяется movement_id.");
    receiptLineByMovement[movementId] = line;
  });
  sourceLines.forEach(function (line) {
    var original = receiptLineByMovement[String(line.movement_id)];
    if (!original || String(original.supply_item_id) !== String(line.supply_item_id) ||
        String(original.lot_id) !== String(line.lot_id) ||
        String(original.product_id) !== String(line.product_id) ||
        String(original.pack_variant_id) !== String(line.pack_variant_id) ||
        Number(original.quantity) !== Number(line.quantity) ||
        Number(original.unit_cost) !== Number(line.unit_cost) ||
        Number(original.total_cost_minor) !== Number(line.total_cost_minor) ||
        String(original.event_key) !== String(line.event_key) ||
        new Date(original.effective_at).getTime() !== new Date(line.effective_at).getTime() ||
        new Date(original.recorded_at).getTime() !== new Date(line.recorded_at).getTime()) {
      throw new Error("Source line " + line.movement_id + " не совпадает с immutable receipt payload.");
    }
  });
  var beforeItemById = Object.create(null);
  (payload.before_item_rows || []).forEach(function (row) {
    var itemId = String(row[0] || "");
    if (!itemId || beforeItemById[itemId]) throw new Error("before_item_rows содержит пустой или повторный supply_item_id.");
    beforeItemById[itemId] = row;
  });
  if (Object.keys(beforeItemById).length !== sourceLines.length) {
    throw new Error("before_item_rows содержит лишние или отсутствующие строки относительно исходной приёмки.");
  }
  sourceLines.forEach(function (line) {
    var item = beforeItemById[String(line.supply_item_id)];
    if (!item || String(item[1]) !== String(payload.supply_id) ||
        String(item[3]) !== String(line.product_id) ||
        String(item[5]) !== String(line.pack_variant_id) ||
        Number(item[6]) !== Number(receiptLineByMovement[String(line.movement_id)].units_per_pack) ||
        Number(item[7]) * Number(item[6]) !== Number(line.quantity) ||
        Number(item[14]) !== Number(line.quantity) ||
        Number(item[13]) !== Number(line.cost_per_pack) ||
        Number(item[16]) !== Number(line.unit_cost) ||
        di3MoneyToMinorUnits_(Number(item[15]), "before_item_rows.final_line_amount", false) !== Number(line.total_cost_minor)) {
      throw new Error("before_item_rows не совпадает с исходной receipt line " + line.supply_item_id + ".");
    }
  });
  var expectedSupplyFingerprint = di3SupplyFullEditHash_({
    supply_row: (payload.before_supply_row || []).map(di3SupplyFullEditNormalizeValue_),
    item_rows: (payload.before_item_rows || []).map(function (row) { return row.map(di3SupplyFullEditNormalizeValue_); }),
    source_map_fingerprint: String(payload.source_receipt_fingerprint || "")
  });
  if (expectedSupplyFingerprint !== String(payload.source_supply_fingerprint || "")) {
    throw new Error("Source supply fingerprint не совпадает с immutable before snapshot.");
  }
  var movementIds = sourceLines.map(function (line) { return String(line.movement_id); });
  var ledgerMatches = movementIds.length ? di3ReadRowsByColumnValues_("StockLedger", 0, movementIds) : [];
  var detailMatches = movementIds.length ? di3ReadRowsByColumnValues_("StockMovementDetails", 0, movementIds) : [];
  var lotMatches = movementIds.length ? di3ReadRowsByColumnValues_("StockLots", 2, movementIds) : [];
  var allSupplyLedger = di3ReadRowsByColumnValue_("StockLedger", 5, String(payload.supply_id)).filter(function (match) {
    return String(match.values[1]) === String(payload.source_receipt_operation_id);
  });
  var allSupplyLots = di3ReadRowsByColumnValue_("StockLots", 4, String(payload.supply_id));
  var replacementMovementIds = Object.create(null);
  (payload.replacement_lines || []).forEach(function (line) { replacementMovementIds[String(line.movement_id)] = true; });
  var originalSupplyLots = allSupplyLots.filter(function (match) {
    return !replacementMovementIds[String(match.values[2] || "")];
  });
  if (allSupplyLedger.length !== sourceLines.length || originalSupplyLots.length !== sourceLines.length) {
    throw new Error("Исходная поставка содержит лишние или отсутствующие StockLedger/StockLots строки.");
  }
  if (ledgerMatches.length !== sourceLines.length || detailMatches.length !== sourceLines.length || lotMatches.length !== sourceLines.length) {
    throw new Error("Исходные StockLedger/StockMovementDetails/StockLots строки неполны.");
  }
  var fifoReplayEvents = di3ReadRowsByColumnValue_("FifoReplayEvents", 5, operationId);
  var fifoReplayAlreadyStarted = fifoReplayEvents.length > 0;
  var ledgerById = Object.create(null), detailById = Object.create(null), lotByMovement = Object.create(null);
  ledgerMatches.forEach(function (m) {
    var id = String(m.values[0]);
    if (ledgerById[id]) throw new Error("Исходный StockLedger содержит повторный movement_id " + id + ".");
    ledgerById[id] = m.values;
  });
  detailMatches.forEach(function (m) {
    var id = String(m.values[0]);
    if (detailById[id]) throw new Error("Исходный StockMovementDetails содержит повторный movement_id " + id + ".");
    detailById[id] = m.values;
  });
  lotMatches.forEach(function (m) {
    var id = String(m.values[2]);
    if (lotByMovement[id]) throw new Error("Исходный StockLots содержит повторный source_movement_id " + id + ".");
    lotByMovement[id] = m.values;
  });
  sourceLines.forEach(function (line) {
    var ledger = ledgerById[String(line.movement_id)];
    var detail = detailById[String(line.movement_id)];
    var lot = lotByMovement[String(line.movement_id)];
    if (!ledger || !detail || !lot) throw new Error("Не найдено исходное движение " + line.movement_id + ".");
    if (String(ledger[1]) !== String(payload.source_receipt_operation_id) ||
        String(ledger[2]) !== String(line.event_key) || String(ledger[3]) !== String(line.product_id) ||
        String(ledger[4]) !== "SUPPLY" || String(ledger[5]) !== String(payload.supply_id) ||
        Number(ledger[6]) !== Number(line.quantity) ||
        new Date(ledger[7]).getTime() !== new Date(line.effective_at).getTime() ||
        new Date(ledger[8]).getTime() !== new Date(line.recorded_at).getTime() ||
        Number(ledger[12]) !== Number(line.ledger_sequence)) {
      throw new Error("Исходный StockLedger " + line.movement_id + " отличается от receipt snapshot.");
    }
    if (String(detail[2]) !== "IN" || String(detail[3]) !== "SUPPLY_RECEIVE" ||
        String(detail[6]) !== String(line.cost_status) || String(detail[10]) !== "SUPPLY") {
      throw new Error("Исходный StockMovementDetails " + line.movement_id + " отличается от receipt snapshot.");
    }
    if (String(lot[0]) !== String(line.lot_id) || String(lot[1]) !== String(line.product_id) ||
        String(lot[2]) !== String(line.movement_id) || String(lot[3]) !== "SUPPLY" ||
        String(lot[4]) !== String(payload.supply_id) || String(lot[5]) !== String(line.pack_variant_id) ||
        Number(lot[8]) !== Number(line.initial_quantity) || Number(lot[9]) !== Number(line.unit_cost) ||
        String(lot[10]) !== String(line.cost_status) || Number(lot[14]) !== Number(line.total_cost_minor) ||
        new Date(lot[6]).getTime() !== new Date(line.effective_at).getTime() ||
        new Date(lot[7]).getTime() !== new Date(line.recorded_at).getTime() ||
        (!fifoReplayAlreadyStarted && Number(lot[13]) !== Number(line.remaining_quantity))) {
      throw new Error("Исходный StockLots " + line.lot_id + " отличается от immutable receipt snapshot.");
    }
  });
  if (!fifoReplayAlreadyStarted) {
    var sourceAllocations = di3ReadRowsByColumnValues_("StockAllocations", 3,
      sourceLines.map(function (line) { return String(line.lot_id); }));
    var allocationAudit = di3BuildSupplyCorrectionAllocationAudit_(sourceLines, sourceAllocations);
    if (allocationAudit.allocation_count !== Number(payload.source_fifo_allocation_count) ||
        allocationAudit.fingerprint !== String(payload.source_fifo_allocation_fingerprint)) {
      throw new Error("Исходная FIFO allocation projection изменилась после подготовки коррекции.");
    }
  }
  return true;
}

function di3AssertSupplyCorrectionFifoSourceArchive_(fifoRunId, payload) {
  var run = di3FindRowByFirstColumn_("FifoAllocationRuns", String(fifoRunId || ""));
  if (!run || String(run.values[2]) !== "COMMITTED" || !String(run.values[11] || "")) {
    throw new Error("FifoAllocationRuns: correction replay has no committed F-06 archive reference.");
  }
  var archive = di3ReadFifoReplayArchiveSnapshots_(String(run.values[11]));
  var sourceLotIds = Object.create(null);
  (payload.source_lot_ids || []).forEach(function (id) { sourceLotIds[String(id)] = true; });
  var archivedAllocations = (archive.allocation_rows || []).filter(function (row) {
    return !!sourceLotIds[String(row[3] || "")];
  }).map(function (row) { return { values: row }; });
  var allocationAudit = di3BuildSupplyCorrectionAllocationAudit_(payload.source_lines, archivedAllocations);
  if (allocationAudit.allocation_count !== Number(payload.source_fifo_allocation_count) ||
      allocationAudit.fingerprint !== String(payload.source_fifo_allocation_fingerprint)) {
    throw new Error("F-06 source allocation archive не совпадает с read-only аудитом исходной приёмки.");
  }
  var archivedLots = Object.create(null);
  (archive.lot_archive_rows || []).forEach(function (row) {
    var lotId = String(row[2] || "");
    if (sourceLotIds[lotId]) {
      if (Object.prototype.hasOwnProperty.call(archivedLots, lotId)) {
        throw new Error("F-06 содержит повторный source lot cache archive " + lotId + ".");
      }
      archivedLots[lotId] = row[4];
    }
  });
  if (Object.keys(archivedLots).length !== Object.keys(sourceLotIds).length) {
    throw new Error("F-06 lot cache archive не содержит все исходные партии поставки.");
  }
  (payload.source_lines || []).forEach(function (line) {
    if (Number(archivedLots[String(line.lot_id)]) !== Number(line.remaining_quantity)) {
      throw new Error("F-06 source remaining_quantity партии " + line.lot_id + " не совпадает с read-only аудитом.");
    }
  });
  return {
    source_allocation_count: allocationAudit.allocation_count,
    source_lot_count: Object.keys(archivedLots).length,
    replay_id: String(run.values[11])
  };
}

/**
 * Select the already committed FIFO replay for a correction operation.
 * A correction retry must never create a second run after its replay committed:
 * the replay ID is operation-stable and its F-06 archive is the original source.
 */
function di3BuildCommittedSupplyCorrectionFifoRunSelection_(runRows, eventRows, operationId) {
  var id = String(operationId || "");
  if (!id) throw new Error("SUPPLY_CORRECTION: пустой operation_id при поиске committed FIFO run.");
  var operationRuns = (runRows || []).filter(function (row) {
    return String(row[10] || "") === id;
  });
  var runs = operationRuns.filter(function (row) { return String(row[2] || "") === "COMMITTED"; });
  if (!runs.length) return null;
  if (runs.length > 1) {
    throw new Error("SUPPLY_CORRECTION: найдено несколько COMMITTED FIFO runs для операции " + id + "; требуется ручная сверка.");
  }
  if (operationRuns.length !== 1) {
    throw new Error("SUPPLY_CORRECTION: для операции " + id + " найдено несколько FIFO run records; требуется ручная сверка.");
  }
  var run = runs[0];
  var replayId = String(run[11] || "");
  if (!replayId) throw new Error("SUPPLY_CORRECTION: committed FIFO run не содержит replay_id.");
  var operationEvents = (eventRows || []).filter(function (row) { return String(row[5] || "") === id; });
  if (operationEvents.some(function (row) { return String(row[1] || "") !== replayId; })) {
    throw new Error("SUPPLY_CORRECTION: операция " + id + " имеет orphan или повторный replay_id в FifoReplayEvents.");
  }
  var events = (eventRows || []).filter(function (row) { return String(row[1] || "") === replayId; });
  if (!events.length) throw new Error("SUPPLY_CORRECTION: committed FIFO run не имеет FifoReplayEvents.");
  events.sort(function (a, b) { return Number(a[2]) - Number(b[2]); });
  for (var i = 0; i < events.length; i++) {
    if (!Number.isSafeInteger(Number(events[i][2])) || Number(events[i][2]) !== i + 1) {
      throw new Error("SUPPLY_CORRECTION: нарушена последовательность FifoReplayEvents для " + replayId + ".");
    }
    if (i && Number(events[i - 1][2]) === Number(events[i][2])) {
      throw new Error("SUPPLY_CORRECTION: повторный event_sequence для " + replayId + ".");
    }
  }
  var latest = events[events.length - 1];
  if (String(latest[3]) !== "COMMITTED" ||
      String(latest[4]) !== String(run[0]) ||
      String(latest[5] || "") !== id ||
      String(latest[6] || "") !== "FULL" ||
      String(latest[7] || "") !== "FULL" ||
      String(run[12] || "") !== "FULL" ||
      String(run[13] || "") !== "FULL" ||
      String(latest[8] || "") !== String(run[14] || "")) {
    throw new Error("SUPPLY_CORRECTION: committed FIFO run и последний replay event не образуют согласованную FULL projection.");
  }
  return { run: run, replay_event: latest };
}

function di3FindCommittedSupplyCorrectionFifoRun_(operationId, payload) {
  var runRows = di3ReadTableValues_("FifoAllocationRuns");
  var eventRows = di3ReadTableValues_("FifoReplayEvents");
  var selected = di3BuildCommittedSupplyCorrectionFifoRunSelection_(runRows, eventRows, operationId);
  if (!selected) return null;

  // A COMMITTED journal entry is not sufficient by itself: verify that the
  // current active projections still match the exact target fingerprints.
  var activeAllocations = di3ReadTableValues_("StockAllocations");
  var allLots = di3ReadTableValues_("StockLots");
  var allocationFingerprint = di3BuildFifoAllocationSnapshotFingerprint_(activeAllocations);
  var lotFingerprint = di3BuildFifoFingerprint_(di3BuildFifoLotCacheSnapshot_(allLots, null, null));
  if (allocationFingerprint !== String(selected.replay_event[10]) ||
      lotFingerprint !== String(selected.replay_event[12])) {
    throw new Error("SUPPLY_CORRECTION: committed FIFO projection больше не совпадает с target fingerprints; повторный replay запрещён до сверки.");
  }

  // Also prove that F-06 still contains the original pre-correction allocation
  // and lot-cache snapshots required by the correction's source audit.
  di3AssertSupplyCorrectionFifoSourceArchive_(String(selected.run[0]), payload);
  return {
    run_id: String(selected.run[0]),
    mode: "ALREADY_COMMITTED",
    replay_id: String(selected.run[11]),
    allocations_created: 0,
    allocations_replaced: 0,
    movements_replayed: 0,
    products_replayed: 0,
    lots_updated: 0
  };
}

function di3SetSupplyCorrectionEffectiveMapFingerprint_(fingerprint) {
  var expected = String(fingerprint || "");
  if (!expected) throw new Error("SUPPLY_CORRECTION: effective movement map fingerprint is empty.");
  di3SetAppMetaValue_("fifo_supply_correction_fingerprint", expected);
  var persisted = String(di3GetAppMetaValue_("fifo_supply_correction_fingerprint") || "");
  if (persisted !== expected) {
    throw new Error("SUPPLY_CORRECTION: не удалось подтвердить сохранение effective movement map fingerprint.");
  }
  return persisted;
}

function di3AssertSupplyCorrectionPeriodOpen_(payload) {
  var receivedAt = new Date(payload && payload.received_at || "");
  if (!Number.isFinite(receivedAt.getTime())) {
    throw new Error("SUPPLY_CORRECTION: received_at отсутствует или некорректен для PeriodGuard.");
  }
  return di3AssertPeriodOpen_(receivedAt, "Исправление поставки");
}

function di3ApplySupplyCorrectionOperation_(operationRecord, payload) {
  var operationId = String(operationRecord.values[0] || "");
  if (!payload || Number(payload.schema_version) !== 1 ||
      String(payload.supply_id || "") !== String(operationRecord.values[4] || "") ||
      !payload.correction_id || !Array.isArray(payload.relations) ||
      !Array.isArray(payload.replacement_lines) || !Array.isArray(payload.after_item_rows)) {
    throw new Error("Некорректный immutable payload SUPPLY_CORRECTION.");
  }
  if (String(operationRecord.values[2]) !== "SUPPLY_CORRECTION" ||
      String(operationRecord.values[3]) !== "SUPPLY" ||
      String(operationRecord.values[1]) !== "SUPPLY_CORRECTION:" + String(payload.supply_id) + ":" + String(payload.correction_id)) {
    throw new Error("Операция не соответствует SUPPLY_CORRECTION/SUPPLY или ключу идемпотентности.");
  }
  di3AssertNoOtherPendingStockOperations_(String(operationRecord.values[1]));
  var variantIndex = di3LoadPackVariantIndex_();
  payload.replacement_lines.forEach(function (line, index) {
    var variant = variantIndex.byId[String(line.pack_variant_id)];
    if (!variant || String(variant.product_id) !== String(line.product_id) ||
        Number(variant.units_per_pack) !== Number(line.units_per_pack)) {
      throw new Error("Replacement line " + (index + 1) + ": pack variant больше не соответствует immutable payload.");
    }
  });

  di3AssertSupplyCorrectionImmutableSource_(operationId, payload);
  // Re-check on every recovery attempt: the period may have been closed since preparation.
  di3AssertSupplyCorrectionPeriodOpen_(payload);
  di3AssertSupplyCorrectionDocumentProjectionReady_(payload);
  var replacementWrite = di3EnsureSupplyCorrectionSourceRows_(operationId, payload);
  di3EnsureSupplyCorrectionRelationStage_(payload.relations, operationId, "PREPARED");
  var document = di3ApplySupplyCorrectionDocumentProjection_(payload);

  // The relation is candidate-visible only to this pending operation. The
  // normal FIFO engine uses its F-06 archive protocol and full replay because
  // the relation fingerprint changed, including products affected by REMOVE.
  // If a prior attempt already committed the operation-backed FULL replay,
  // reuse it only after checking the active target fingerprints and F-06 source
  // archive. Re-running would reuse the stable replay_id with a different run_id.
  var fifo = di3FindCommittedSupplyCorrectionFifoRun_(operationId, payload);
  if (!fifo) {
    fifo = di3RebuildFifoAllocations_("SUPPLY_CORRECTION", payload.affected_product_ids, {
      operation_id: operationId
    });
    if (!fifo || !fifo.run_id || !fifo.mode) throw new Error("Не подтверждён результат candidate FIFO replay.");
  }
  var sourceArchive = di3AssertSupplyCorrectionFifoSourceArchive_(fifo.run_id, payload);
  // Cost history becomes visible only after the new FIFO allocation projection
  // has been durably committed; stable source keys make this retry-safe.
  var costHistoryAdded = di3EnsureSupplyCorrectionCostHistory_(payload);
  di3EnsureSupplyCorrectionRelationStage_(payload.relations, operationId, "COMMITTED");

  var committedMap = di3ReadSupplyCorrectionEffectiveMovementMap_(operationId);
  if (committedMap.relations.filter(function (relation) {
    return String(relation.operation_id) === operationId;
  }).length !== payload.relations.length) {
    throw new Error("Не все relation events стали частью candidate effective movement map.");
  }
  di3SetSupplyCorrectionEffectiveMapFingerprint_(committedMap.fingerprint);
  var currentPackVariantsUpdated = di3ReconcileCurrentPackVariantsForProducts_(payload.affected_product_ids);
  di3RefreshSupplyRegister();
  di3RefreshSupplyFormValidations();
  return {
    status: "COMMITTED",
    supply_id: String(payload.supply_id),
    supply_number: String(payload.supply_number),
    correction_id: String(payload.correction_id),
    replacement_lines: payload.replacement_lines.length,
    replacement_movements_created: replacementWrite.ledger_added,
    replacement_lots_created: replacementWrite.lots_added,
    document_item_rows: document.item_rows,
    cost_history_added: costHistoryAdded,
    current_pack_variants_updated: currentPackVariantsUpdated,
    fifo_run_id: fifo.run_id,
    fifo_mode: fifo.mode,
    source_archive: sourceArchive,
    affected_product_ids: payload.affected_product_ids.slice()
  };
}

/**
 * Read-only correction preview. It runs the exact candidate FIFO calculation
 * but does not register an operation or write any workbook sheet.
 */
function di3ResolveSupplyCorrectionPreviewOperationStatus_(operationStatus) {
  var status = String(operationStatus || "");
  if (status === "COMMITTED") return "ALREADY_COMMITTED";
  if (status === "PREPARED" || status === "RETRYABLE") return "RESUME_AVAILABLE";
  if (status === "REJECTED") return "REJECTED";
  if (status === "QUARANTINED") return "QUARANTINED";
  return "BLOCKED";
}

function di3PreviewSupplyCorrection(supplyId, correctionSpec) {
  return di3WithLock_(function () {
    // Strictly read-only: missing schemas block the preview instead of being created here.
    var id = String(supplyId || "").trim();
    var spec = correctionSpec || {};
    var correctionId = String(spec.correction_id || "").trim();
    if (!id || !correctionId) throw new Error("Укажи supply_id и стабильный correction_id.");
    var idempotencyKey = "SUPPLY_CORRECTION:" + id + ":" + correctionId;
    var requestFingerprint = di3BuildSupplyCorrectionRequestFingerprint_(id, spec);
    var existing = di3FindRowByColumnValue_("Operations", 1, idempotencyKey);
    if (existing) {
      var saved = di3ReadVerifiedOperationPayload_(existing);
      if (String(saved.request_fingerprint || "") !== requestFingerprint) {
        throw new Error("Этот correction_id уже использован с другим набором исправлений.");
      }
      return {
        status: di3ResolveSupplyCorrectionPreviewOperationStatus_(existing.values[5]),
        operation_status: String(existing.values[5] || ""),
        read_only: true,
        operation_id: String(existing.values[0]),
        correction_id: correctionId,
        candidate_fifo_preview: saved.candidate_fifo_preview || null,
        affected_product_ids: saved.affected_product_ids || [],
        replacement_lines: (saved.replacement_lines || []).length
      };
    }
    di3AssertNoOtherPendingStockOperations_(idempotencyKey);
    var sourceAudit = di3AuditSupplyCorrectionSource(id);
    if (sourceAudit.status !== "READY") throw new Error("Source audit blocked: " + String(sourceAudit.reason || "unknown"));
    var previewOperationId = "PREVIEW-" + di3MakeUuid_();
    var payload = di3BuildSupplyCorrectionOperationPayload_(id, spec, sourceAudit, previewOperationId);
    return {
      status: "READY",
      read_only: true,
      correction_id: correctionId,
      supply_id: id,
      supply_number: payload.supply_number,
      reason: payload.reason,
      financials: {
        goods_amount: payload.after_supply_row[8],
        seller_discount_amount: payload.after_supply_row[9],
        partner_discount_amount: payload.after_supply_row[10],
        discount_total: payload.after_supply_row[11],
        shipping_amount: payload.after_supply_row[12],
        final_amount: payload.after_supply_row[13],
        currency: payload.currency
      },
      source_fingerprint: payload.source_supply_fingerprint,
      candidate_fifo_input_fingerprint: payload.candidate_fifo_input_fingerprint,
      candidate_fifo_preview: payload.candidate_fifo_preview,
      affected_product_ids: payload.affected_product_ids,
      relations: payload.relations.map(function (relation) {
        return {
          relation_type: relation.relation_type,
          source_movement_id: relation.source_movement_id,
          replacement_movement_id: relation.replacement_movement_id,
          source_product_id: relation.source_product_id,
          replacement_product_id: relation.replacement_product_id
        };
      }),
      replacement_lines: payload.replacement_lines.map(function (line) {
        return {
          product_id: line.product_id, product_label: line.product_label,
          pack_variant_id: line.pack_variant_id, units_per_pack: line.units_per_pack,
          packs: line.packs, quantity: line.quantity, cost_per_pack: line.cost_per_pack,
          unit_cost: line.unit_cost, total_cost_minor: line.total_cost_minor
        };
      })
    };
  });
}

/**
 * Explicit correction command. Call only after reviewing the read-only preview.
 * Repeating the same correction_id and exact request resumes its immutable op.
 */
function di3CorrectReceivedSupply(supplyId, correctionSpec) {
  return di3WithLock_(function () {
    var id = String(supplyId || "").trim();
    var spec = correctionSpec || {};
    var correctionId = String(spec.correction_id || "").trim();
    if (!id || !correctionId) throw new Error("Укажи supply_id и стабильный correction_id.");
    var idempotencyKey = "SUPPLY_CORRECTION:" + id + ":" + correctionId;
    var requestFingerprint = di3BuildSupplyCorrectionRequestFingerprint_(id, spec);
    var existing = di3FindRowByColumnValue_("Operations", 1, idempotencyKey);
    if (existing) {
      var savedPayload = di3ReadVerifiedOperationPayload_(existing);
      if (String(savedPayload.request_fingerprint || "") !== requestFingerprint) {
        throw new Error("Этот correction_id уже использован с другим набором исправлений. Создай новый correction_id.");
      }
      if (["PREPARED", "RETRYABLE"].indexOf(String(existing.values[5])) !== -1) {
        // Recovery can begin after replacement ledger rows were appended but
        // before FIFO advanced its cursor. Allow only the exact tail described
        // by this verified immutable payload; unrelated tail events still block.
        di3AssertSupplyCorrectionRuntimeReady_({
          allow_pending_fifo_tail: true,
          expected_tail_movements: savedPayload.replacement_lines || []
        });
        di3AssertNoOtherPendingStockOperations_(idempotencyKey);
      }
      return di3ExecutePreparedOperation_(existing);
    }
    di3AssertSupplyCorrectionRuntimeReady_();
    di3AssertNoOtherPendingStockOperations_(idempotencyKey);
    var sourceAudit = di3AuditSupplyCorrectionSource(id);
    if (sourceAudit.status !== "READY") throw new Error("Source audit blocked: " + String(sourceAudit.reason || "unknown"));
    var operationId = di3MakeUuid_();
    var payload = di3BuildSupplyCorrectionOperationPayload_(id, spec, sourceAudit, operationId);
    if (String(payload.request_fingerprint) !== requestFingerprint) {
      throw new Error("Request fingerprint изменился во время подготовки коррекции.");
    }
    var operation = di3RegisterPreparedOperation_({
      idempotency_key: idempotencyKey,
      operation_type: "SUPPLY_CORRECTION",
      document_type: "SUPPLY",
      document_id: id,
      payload: payload
    });
    di3EnsureSupplyCorrectionRelationStage_(payload.relations, String(operation.values[0]), "PREPARED");
    return di3ExecutePreparedOperation_(operation);
  });
}
