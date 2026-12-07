/**
 * Dots Inventory v3 — controlled full supply document editing.
 * Phase B supports all document fields before receipt and safe metadata edits
 * after receipt. Stock-affecting changes on received supplies are fail-closed
 * until SUPPLY_CORRECTION/FIFO replay is implemented and runtime-accepted.
 */

var DI3_SUPPLY_FULL_EDIT_MODE_VALUE = "FULL_EDIT";
var DI3_SUPPLY_FULL_EDIT_ALLOWED_STATUSES = Object.freeze([
  DI3_SUPPLY_STATUS.CREATED,
  DI3_SUPPLY_STATUS.SENT,
  DI3_SUPPLY_STATUS.AWAITING,
  DI3_SUPPLY_STATUS.RECEIVED
]);

function di3SupplyFullEditNormalizeValue_(value) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return "";
    return value.toISOString();
  }
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "boolean") return value;
  return String(value);
}



/** Read-only authoritative snapshot. It does not create sheets, operations or rows. */
function di3BuildSupplyFullEditSnapshot_(supplyId, options) {
  options = options || {};
  var id = String(supplyId || "").trim();
  if (!id) throw new Error("Для аудита полного редактирования требуется supply_id.");

  // Full audit remains the default. Interactive editor entry/save paths may
  // request only the business fingerprint and receipt-payload integrity.
  var includeStockAudit = options.includeStockAudit !== false;
  var includeReceiptPayload = options.includeReceiptPayload !== false;
  var supply = options.supply || di3GetSupplyById(id);
  if (!supply) throw new Error("Поставка не найдена по supply_id " + id + ".");
  var items = di3GetSupplyItems(id);
  var receiptOperation = options.includeReceiptOperation === false ? null
    : (Object.prototype.hasOwnProperty.call(options, "receiptOperation")
      ? options.receiptOperation : di3GetSupplyReceiptOperation(id));
  var receiptPayload = null;
  var receiptPayloadIntegrity = receiptOperation ? "NOT_CHECKED" : "NOT_APPLICABLE";
  if (includeReceiptPayload && receiptOperation &&
      ["PREPARED", "RETRYABLE", "COMMITTED", "QUARANTINED", "REJECTED"].indexOf(String(receiptOperation.values[5])) !== -1) {
    // This is a strict read-only audit. Do not call the operation verifier:
    // that helper quarantines a damaged operation and therefore writes state.
    var rawPayloadRecord = di3FindRowByFirstColumn("OperationPayloads", String(receiptOperation.values[0]));
    if (!rawPayloadRecord) {
      receiptPayloadIntegrity = "MISSING";
    } else {
      try {
        receiptPayload = JSON.parse(String(rawPayloadRecord.values[1] || ""));
        var actualReceiptHash = di3BuildOperationPayloadHash(String(receiptOperation.values[2]), receiptPayload);
        receiptPayloadIntegrity = actualReceiptHash === String(receiptOperation.values[6] || "") ? "VALID" : "HASH_MISMATCH";
      } catch (payloadReadError) {
        receiptPayload = null;
        receiptPayloadIntegrity = "INVALID_JSON_OR_HASH_ERROR";
      }
    }
  }

  var ledgerMatches = [];
  var detailsById = Object.create(null);
  var lots = [];
  var allocations = [];
  var costHistory = [];
  if (includeStockAudit) {
    ledgerMatches = di3ReadRowsByColumnValue("StockLedger", 5, id);
    var movementIds = ledgerMatches.map(function (match) { return String(match.values[0]); });
    if (movementIds.length) {
      di3ReadRowsByColumnValues("StockMovementDetails", 0, movementIds).forEach(function (match) {
        detailsById[String(match.values[0])] = match.values;
      });
    }
    lots = di3ReadRowsByColumnValue("StockLots", 4, id).map(function (match) { return match.values; });
    var lotIds = Object.create(null);
    lots.forEach(function (row) { lotIds[String(row[0])] = true; });
    allocations = Object.keys(lotIds).length
      ? di3ReadRowsByColumnValues("StockAllocations", 3, Object.keys(lotIds)).map(function (match) { return match.values; })
      : [];

    // The immutable receipt payload is the authoritative list of original item IDs.
    // Include current document items as a defensive fallback for pre-receipt/legacy states.
    var historyItemIds = Object.create(null);
    items.forEach(function (item) { historyItemIds[String(item.supply_item_id || "")] = true; });
    if (receiptPayload && Array.isArray(receiptPayload.lines)) {
      receiptPayload.lines.forEach(function (line) {
        if (line && line.supply_item_id) historyItemIds[String(line.supply_item_id)] = true;
      });
    }
    var costHistoryKeys = Object.keys(historyItemIds).filter(Boolean).map(function (itemId) {
      return "SUPPLY_RECEIPT:" + id + ":" + itemId;
    });
    costHistory = costHistoryKeys.length
      ? di3ReadRowsByColumnValues("ProductCostHistory", 7, costHistoryKeys).map(function (match) { return match.values; })
      : [];
  }

  var supplyData = DI3_TABLE_SCHEMAS.V3_Supplies.map(function (header) {
    return di3SupplyFullEditNormalizeValue_(supply[header]);
  });
  var itemData = items.map(function (item) {
    return DI3_TABLE_SCHEMAS.V3_SupplyItems.map(function (header) {
      return di3SupplyFullEditNormalizeValue_(item[header]);
    });
  });
  return {
    mode: "READ_ONLY",
    supply_id: id,
    supply_number: String(supply.supply_number || ""),
    status: di3NormalizeSupplyStatus(supply.status),
    supply_row_number: Number(supply.row_number),
    supply_data: supplyData,
    items: itemData,
    receipt_operation: receiptOperation ? {
      operation_id: String(receiptOperation.values[0]),
      idempotency_key: String(receiptOperation.values[1]),
      status: String(receiptOperation.values[5]),
      payload_hash: String(receiptOperation.values[6]),
      payload_integrity: receiptPayloadIntegrity,
      payload: receiptPayload
    } : null,
    stock_ledger: ledgerMatches.map(function (match) {
      return { row_number: match.row_number, values: match.values, detail: detailsById[String(match.values[0])] || null };
    }),
    stock_lots: lots,
    stock_allocations: allocations,
    product_cost_history: costHistory,
    counts: {
      supply_items: items.length,
      ledger_movements: ledgerMatches.length,
      fifo_lots: lots.length,
      fifo_allocations: allocations.length,
      cost_history_rows: costHistory.length
    },
    fingerprint: di3Sha256JsonHex({ supply: supplyData, items: itemData })
  };
}

/** Read-only entry point for the Phase A audit. */
function di3AuditSupplyForFullEdit(supplyId) {
  var id = String(supplyId || "").trim();
  if (!id) {
    var form = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
    id = String(form.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  }
  return di3BuildSupplyFullEditSnapshot_(id);
}

function di3GetSupplyFullEditContext_() {
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var mode = String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "");
  if (mode !== DI3_SUPPLY_FULL_EDIT_MODE_VALUE) {
    throw new Error("Полное редактирование не включено. Сначала выбери «Включить полное редактирование».");
  }
  var supplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  if (!supplyId) throw new Error("В форме нет загруженной поставки. Выбери её в B2 и загрузи.");
  var supply = di3GetSupplyById(supplyId);
  if (!supply) throw new Error("Загруженная поставка больше не существует. Повторно выбери документ в B2.");
  var selectedNumber = String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "").trim();
  var formNumber = String(sheet.getRange(DI3_SUPPLY_FORM.number).getValue() || "").trim();
  if (selectedNumber !== String(supply.supply_number) || formNumber !== String(supply.supply_number)) {
    throw new Error("Номер в B2/B3 не совпадает с загруженным supply_id. Повторно загрузи поставку.");
  }
  var revisionId = String(sheet.getRange(DI3_SUPPLY_FORM.fullEditRevisionId).getValue() || "").trim();
  var baseline = String(sheet.getRange(DI3_SUPPLY_FORM.fullEditBaselineHash).getValue() || "").trim();
  if (!revisionId || !baseline) throw new Error("Не сохранён контрольный снимок режима. Выключи и включи полное редактирование заново.");
  return { sheet: sheet, supply: supply, supply_id: supplyId, revision_id: revisionId, baseline_hash: baseline };
}

function di3EnableFullSupplyEditMode() {
  return di3WithLock(function () {
    var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
    if (String(sheet.getRange(DI3_SUPPLY_FORM.historicalMode).getValue() || "") === DI3_HISTORICAL_SUPPLY_MODE_VALUE) {
      throw new Error("Сначала заверши или отмени режим «Внести старую поставку». Полное редактирование и исторический ввод взаимоисключают друг друга.");
    }
    if (String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === DI3_SUPPLY_FULL_EDIT_MODE_VALUE) {
      throw new Error("Полное редактирование уже включено. Продолжай текущую корректировку или отмени её перед повторным запуском команды.");
    }
    var supplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
    if (!supplyId) throw new Error("Сначала выбери поставку в B2 и дождись её загрузки.");
    var supply = di3GetSupplyById(supplyId);
    if (!supply) throw new Error("Поставка не найдена. Обнови список и загрузи её повторно.");
    var status = di3NormalizeSupplyStatus(supply.status);
    if (status === DI3_SUPPLY_STATUS.CANCELLED) {
      throw new Error("Отменённую поставку нельзя редактировать напрямую. Сначала требуется отдельная процедура восстановления.");
    }
    if (DI3_SUPPLY_FULL_EDIT_ALLOWED_STATUSES.indexOf(status) === -1) {
      throw new Error("Полное редактирование не поддерживает неизвестный статус: " + String(supply.status));
    }
    var receipt = di3GetSupplyReceiptOperation(supplyId);
    if (status === DI3_SUPPLY_STATUS.RECEIVED && (!receipt || String(receipt.values[5]) !== "COMMITTED")) {
      throw new Error("Статус «Получена» не подтверждён завершённой операцией SUPPLY_RECEIVE. Сначала нужна сверка журнала Operations.");
    }
    if (receipt && ["PREPARED", "RETRYABLE", "QUARANTINED", "REJECTED"].indexOf(String(receipt.values[5])) !== -1) {
      throw new Error("По поставке существует операция приёмки в состоянии " + String(receipt.values[5]) + ". Сначала разберись с ней в журнале операций.");
    }
    var snapshot = di3BuildSupplyFullEditSnapshot_(supplyId, {
      includeStockAudit: false,
      includeReceiptPayload: status === DI3_SUPPLY_STATUS.RECEIVED,
      supply: supply,
      receiptOperation: receipt
    });
    if (status === DI3_SUPPLY_STATUS.RECEIVED &&
        (!snapshot.receipt_operation || snapshot.receipt_operation.status !== "COMMITTED" || snapshot.receipt_operation.payload_integrity !== "VALID")) {
      throw new Error("Для полученной поставки не удалось подтвердить целостность исходного payload SUPPLY_RECEIVE. Полное редактирование остановлено без изменений.");
    }
    sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).setValue(DI3_SUPPLY_FULL_EDIT_MODE_VALUE);
    sheet.getRange(DI3_SUPPLY_FORM.fullEditBaselineHash).setValue(snapshot.fingerprint);
    sheet.getRange(DI3_SUPPLY_FORM.fullEditRevisionId).setValue(di3MakeUuid());
    sheet.getRange(DI3_SUPPLY_FORM.fullEditRecalculateNumber).setValue(false);
    sheet.getRange("L9").setValue("Причина корректировки");
    sheet.getRange("M9").clearContent().setNote("Обязательно укажи причину изменения поставки. Она попадёт в неизменяемый payload операции.");
    sheet.getRange("M2").setValue("ПОЛНОЕ РЕДАКТИРОВАНИЕ · " + supply.supply_number + " · " + di3GetSupplyStatusLabel(supply.status));
    sheet.getRange("G4").setNumberFormat("dd.mm.yyyy hh:mm");
    sheet.getRange("G5:G7").setNumberFormat("dd.mm.yyyy");
    sheet.getRange("H5:H7").setNumberFormat("@");
    di3ApplySupplyStageInputState(sheet, supply, null);
    sheet.getRange("B3").setNote("Номер поставки защищён. Для смены номера используй отдельное действие пересчёта по G2; прямое редактирование запрещено.");
    return { status: "READY", supply_id: supplyId, supply_number: supply.supply_number, document_status: status, baseline_fingerprint: snapshot.fingerprint, stock_impact_policy: status === DI3_SUPPLY_STATUS.RECEIVED ? "STOCK_IMPACTING_CHANGES_REQUIRE_SUPPLY_CORRECTION" : "NO_RECEIPT_POSTED" };
  });
}





function di3ParseSupplyFullEditInput_(sheet) {
  var fields = sheet.getRange("B4:B8").getValues().map(function (row) { return row[0]; });
  var dates = sheet.getRange("G2:G7").getValues().map(function (row) { return row[0]; });
  var orderDate = di3ParseSupplyCalendarDate(dates[0], "Дата заказа в магазине");
  var expectedDate = di3ParseSupplyCalendarDate(dates[1], "Ожидаемая дата прибытия");
  di3ValidateSupplyPlanningDates(orderDate, expectedDate);
  var sentAt = di3ReadSupplyStageDateTime(sheet, "G5", "Дата отправки", true);
  var awaitingAt = di3ReadSupplyStageDateTime(sheet, "G6", "Дата ожидания получения", true);
  var receivedAt = di3ReadSupplyStageDateTime(sheet, "G7", "Дата получения", true);
  di3ValidateSupplyFullEditDates_({
    order_date: orderDate, expected_date: expectedDate, sent_at: sentAt,
    awaiting_at: awaitingAt, received_at: receivedAt
  });
  var sellerDiscount = fields[1] === "" || fields[1] == null ? 0 : fields[1];
  var partnerDiscount = fields[2] === "" || fields[2] == null ? 0 : fields[2];
  var shipping = fields[3] === "" || fields[3] == null ? 0 : fields[3];
  return {
    supplier: di3NormalizeText(fields[0]),
    seller_discount_amount: sellerDiscount,
    partner_discount_amount: partnerDiscount,
    shipping_amount: shipping,
    notes: di3NormalizeText(fields[4]),
    supplier_order_date: orderDate || "",
    expected_received_date: expectedDate || "",
    sent_at: sentAt || "",
    awaiting_at: awaitingAt || "",
    received_at: receivedAt || ""
  };
}


/** Pure chronology validation shared by the form and the regression suite. */
function di3ValidateSupplyFullEditDates_(input, nowMillis) {
  input = input || {};
  var orderDate = input.order_date ? di3ParseSupplyCalendarDate(input.order_date, "Дата заказа в магазине") : null;
  var expectedDate = input.expected_date ? di3ParseSupplyCalendarDate(input.expected_date, "Ожидаемая дата прибытия") : null;
  di3ValidateSupplyPlanningDates(orderDate, expectedDate);
  var sentAt = input.sent_at ? di3ParseSupplyEffectiveDate(input.sent_at, null) : null;
  var awaitingAt = input.awaiting_at ? di3ParseSupplyEffectiveDate(input.awaiting_at, null) : null;
  var receivedAt = input.received_at ? di3ParseSupplyEffectiveDate(input.received_at, null) : null;
  var now = Number.isFinite(Number(nowMillis)) ? Number(nowMillis) : Date.now();
  var nowLimit = now + 5 * 60 * 1000;
  [sentAt, awaitingAt, receivedAt].forEach(function (date, index) {
    if (date && date.getTime() > nowLimit) {
      throw new Error(["Дата отправки G5", "Дата ожидания получения G6", "Дата получения G7"][index] + " не может быть в будущем.");
    }
  });
  function dayStart(date) {
    return date ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).getTime() : null;
  }
  if ((awaitingAt || receivedAt) && !sentAt) throw new Error("Нельзя указать G6 или G7 без фактической даты отправки G5.");
  if (receivedAt && !awaitingAt) throw new Error("Нельзя указать G7 без фактической даты «Ожидает получения» G6.");
  if (sentAt && orderDate && sentAt.getTime() < dayStart(orderDate)) throw new Error("Дата отправки G5 не может быть раньше даты заказа G2.");
  if (awaitingAt && sentAt && awaitingAt.getTime() < sentAt.getTime()) throw new Error("Дата ожидания получения G6 не может быть раньше даты отправки G5.");
  if (receivedAt && awaitingAt && receivedAt.getTime() < awaitingAt.getTime()) throw new Error("Дата получения G7 не может быть раньше даты ожидания получения G6.");
  return { order_date: orderDate, expected_date: expectedDate, sent_at: sentAt, awaiting_at: awaitingAt, received_at: receivedAt };
}

function di3BuildSupplyFullEditPlan_(context, createVariants, lineSnapshot) {
  var input = di3ParseSupplyFullEditInput_(context.sheet);
  var currentStatus = di3NormalizeSupplyStatus(context.supply.status);
  if (currentStatus === DI3_SUPPLY_STATUS.RECEIVED && !input.received_at) {
    throw new Error("Для полученной поставки нельзя очистить G7 в полном редакторе. Возврат этапа получения требует отдельной складской корректировки.");
  }
  if (currentStatus !== DI3_SUPPLY_STATUS.RECEIVED && input.received_at) {
    throw new Error("Полный редактор не проводит складскую приёмку. Для перехода в «Получена» используй обычную приёмку или режим «Внести старую поставку».");
  }
  if (currentStatus === DI3_SUPPLY_STATUS.SENT && !input.sent_at) {
    // Clearing G5 intentionally rolls a not-yet-received document back to CREATED.
  }
  if (currentStatus === DI3_SUPPLY_STATUS.AWAITING && !input.awaiting_at) {
    // Clearing G6 intentionally rolls the document back to SENT (or CREATED if G5 is also cleared).
  }
  var newStatus = currentStatus === DI3_SUPPLY_STATUS.RECEIVED
    ? DI3_SUPPLY_STATUS.RECEIVED
    : (input.awaiting_at ? DI3_SUPPLY_STATUS.AWAITING : (input.sent_at ? DI3_SUPPLY_STATUS.SENT : DI3_SUPPLY_STATUS.CREATED));

  var rawLines = di3ResolveSupplyFormLines(false, true, lineSnapshot);
  if (!rawLines.length) throw new Error("Добавь хотя бы одну товарную позицию.");
  var seen = Object.create(null);
  rawLines.forEach(function (line, index) {
    var key = di3SupplyLineIdentityKey(line);
    if (seen[key]) throw new Error("Позиции " + seen[key] + " и " + (index + 1) + " повторяют товар и фасовку.");
    seen[key] = index + 1;
  });
  var plan = di3BuildSupplyFinancialPlan({
    lines: rawLines,
    seller_discount_amount: input.seller_discount_amount,
    partner_discount_amount: input.partner_discount_amount,
    shipping_amount: input.shipping_amount
  });
  var oldItems = di3GetSupplyItems(context.supply_id);
  var oldByKey = Object.create(null);
  oldItems.forEach(function (item) {
    var key = di3SupplyLineIdentityKey(item);
    if (oldByKey[key]) throw new Error("В сохранённой поставке дублируются товарные строки. Корректировка остановлена.");
    oldByKey[key] = item;
  });
  var oldComparableLines = oldItems.map(function (item) {
    return [String(item.product_id), String(item.pack_variant_id), Number(item.units_per_pack), Number(item.packs), di3ToCents(item.purchase_price_per_pack, "Закупочная цена")];
  }).sort(function (a, b) { return JSON.stringify(a).localeCompare(JSON.stringify(b)); });
  var newComparableLines = plan.lines.map(function (line) {
    return [String(line.product_id), String(line.pack_variant_id).replace(/^PREVIEW:/, ""), Number(line.units_per_pack), Number(line.packs), di3ToCents(line.purchase_price_per_pack, "Закупочная цена")];
  }).sort(function (a, b) { return JSON.stringify(a).localeCompare(JSON.stringify(b)); });
  var linesChanged = JSON.stringify(oldComparableLines) !== JSON.stringify(newComparableLines);
  var financialChanged = [
    [di3ToCents(context.supply.goods_amount, "Старая стоимость товаров"), di3ToCents(plan.goods_amount, "Стоимость товаров")],
    [di3ToCents(context.supply.seller_discount_amount, "Старая скидка продавца"), di3ToCents(plan.seller_discount_amount, "Скидка продавца")],
    [di3ToCents(context.supply.partner_discount_amount, "Старая скидка партнёров"), di3ToCents(plan.partner_discount_amount, "Скидка партнёров")],
    [di3ToCents(context.supply.shipping_amount, "Старая доставка"), di3ToCents(plan.shipping_amount, "Доставка")],
    [di3ToCents(context.supply.final_amount, "Старая итоговая сумма"), di3ToCents(plan.final_amount, "Итоговая сумма")]
  ].some(function (pair) { return pair[0] !== pair[1]; });
  var receivedDateChanged = currentStatus === DI3_SUPPLY_STATUS.RECEIVED &&
    di3ToMillis(context.supply.received_at) !== (input.received_at ? input.received_at.getTime() : 0);
  var stockSensitiveChanges = linesChanged || financialChanged || receivedDateChanged;
  var stockImpact = currentStatus === DI3_SUPPLY_STATUS.RECEIVED && stockSensitiveChanges;
  if (currentStatus === DI3_SUPPLY_STATUS.RECEIVED && stockSensitiveChanges) {
    throw new Error("Эта поставка уже оприходована. Изменение товаров, количества, закупочных цен, скидок, доставки или G7 требует отдельной операции SUPPLY_CORRECTION с пересчётом FIFO. Поля оставлены в форме; складские данные не изменены.");
  }
  var reason = di3NormalizeText(context.sheet.getRange("M9").getValue());
  if (!reason) throw new Error("Укажи причину корректировки в M9. Она будет сохранена в аудите операции.");
  var numberInForm = String(context.sheet.getRange(DI3_SUPPLY_FORM.number).getValue() || "").trim();
  var proposedNumber = String(context.sheet.getRange(DI3_SUPPLY_FORM.fullEditRecalculateNumber).getValue() || "").trim();
  var targetNumber = String(context.supply.supply_number);
  if (numberInForm !== targetNumber) throw new Error("Номер поставки защищён от прямого ввода. Используй отдельную команду пересчёта номера по G2.");
  if (proposedNumber) {
    targetNumber = proposedNumber;
    var collision = di3FindSupplyByNumber(targetNumber);
    if (collision && String(collision.supply_id) !== context.supply_id) throw new Error("Номер " + targetNumber + " уже используется другой поставкой.");
  }
  // All form, financial, stock-policy, audit-reason and number checks have passed.
  // Only now create missing pack variants; invalid edits must not leave catalogue rows.
  if (createVariants) {
    rawLines = di3ResolveSupplyFormLines(true, true, lineSnapshot);
    plan = di3BuildSupplyFinancialPlan({
      lines: rawLines,
      seller_discount_amount: input.seller_discount_amount,
      partner_discount_amount: input.partner_discount_amount,
      shipping_amount: input.shipping_amount
    });
  }
  var retainedIds = Object.create(null);
  var itemRows = plan.lines.map(function (line, index) {
    var old = oldByKey[di3SupplyLineIdentityKey(line)] || null;
    var row = di3SupplyItemToRow(context.supply_id, line, index + 1, old);
    retainedIds[String(row[0])] = true;
    return row;
  });
  var removedIds = oldItems.filter(function (item) { return !retainedIds[String(item.supply_item_id)]; })
    .map(function (item) { return String(item.supply_item_id); });
  var headers = DI3_TABLE_SCHEMAS.V3_Supplies;
  var parentRow = headers.map(function (header) { return context.supply[header]; });
  var assign = function (key, value) { parentRow[headers.indexOf(key)] = value; };
  assign("supply_number", targetNumber);
  assign("supplier", input.supplier);
  assign("status", newStatus);
  assign("sent_at", input.sent_at);
  assign("awaiting_at", input.awaiting_at);
  assign("received_at", input.received_at);
  assign("goods_amount", plan.goods_amount);
  assign("seller_discount_amount", plan.seller_discount_amount);
  assign("partner_discount_amount", plan.partner_discount_amount);
  assign("discount_total", plan.discount_total);
  assign("shipping_amount", plan.shipping_amount);
  assign("final_amount", plan.final_amount);
  assign("notes", input.notes);
  assign("updated_at", new Date());
  assign("supplier_order_date", input.supplier_order_date);
  assign("expected_received_date", input.expected_received_date);
  return {
    input: input,
    plan: plan,
    status: newStatus,
    reason: reason,
    stock_impact: stockImpact,
    lines_changed: linesChanged,
    financial_changed: financialChanged,
    received_date_changed: receivedDateChanged,
    supply_row: parentRow,
    supply_row_number: Number(context.supply.row_number),
    item_rows: itemRows,
    removed_item_ids: removedIds,
    item_ids: itemRows.map(function (row) { return String(row[0]); }),
    current_status: currentStatus,
    target_number: targetNumber,
    number_recalculated: targetNumber !== String(context.supply.supply_number),
    old_snapshot_hash: context.baseline_hash
  };
}

/**
 * Detect edits that invalidate the financial preview in the full supply editor.
 * Supports single-cell edits and pasted multi-cell ranges.
 */
/** Public cross-module facade for detecting edits that invalidate the full-edit financial preview. */
function di3IsSupplyFullEditFinancialInputRange(row, column, numRows, numColumns) {
  return di3IsSupplyFullEditFinancialInputRange_(row, column, numRows, numColumns);
}

function di3IsSupplyFullEditFinancialInputRange_(row, column, numRows, numColumns) {
  row = Number(row); column = Number(column);
  numRows = Math.max(1, Number(numRows) || 1);
  numColumns = Math.max(1, Number(numColumns) || 1);
  var lastRow = row + numRows - 1;
  var lastColumn = column + numColumns - 1;
  function intersects(r1, c1, r2, c2) {
    return row <= r2 && lastRow >= r1 && column <= c2 && lastColumn >= c1;
  }
  // Product, units per pack, pack count and purchase price.
  return intersects(DI3_SUPPLY_FORM.firstLine, 1,
      DI3_SUPPLY_FORM.firstLine + DI3_SUPPLY_FORM.lineCount - 1, 4) ||
    // Seller discount, partner discount and shipping.
    intersects(5, 2, 7, 2);
}

/**
 * Recalculate the full-edit form preview only. This function never creates
 * pack variants, persists supply rows, posts stock movements or starts FIFO.
 * Invalid intermediate input clears the previous preview so stale values are
 * never mistaken for the current calculation.
 */
/** Public cross-module facade for refreshing the full-edit financial preview. */
function di3RefreshSupplyFullEditFinancialPreview(sheet) {
  return di3RefreshSupplyFullEditFinancialPreview_(sheet);
}

function di3RefreshSupplyFullEditFinancialPreview_(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  try {
    var lines = di3ResolveSupplyFormLines(false, true);
    var financialInputs = sheet.getRange("B5:B7").getValues().map(function (row) {
      return row[0] === "" || row[0] == null ? 0 : row[0];
    });
    var plan = di3BuildSupplyFinancialPlan({
      lines: lines,
      seller_discount_amount: financialInputs[0],
      partner_discount_amount: financialInputs[1],
      shipping_amount: financialInputs[2]
    });
    di3RenderSupplyFinancialPreview(plan);
    sheet.getRange("M2").setNote("Предварительный расчёт обновляется автоматически при изменении товара, фасовки, количества упаковок, закупочной цены, скидок или доставки. Это расчёт документа, не проведение складской корректировки.");
    return {
      status: "PREVIEW_UPDATED",
      lines: plan.lines.length,
      goods_amount: plan.goods_amount,
      final_amount: plan.final_amount
    };
  } catch (error) {
    sheet.getRange(DI3_SUPPLY_FORM.firstLine, 5, DI3_SUPPLY_FORM.lineCount, 6).clearContent();
    sheet.getRange("L4:M8").clearContent();
    sheet.getRange("M2").setNote("Предварительный расчёт не обновлён: " + (error && error.message ? error.message : String(error)) +
      ". Исправь данные в строках поставки или финансовых полях. Сохранение с некорректными данными также будет заблокировано.");
    return {
      status: "PREVIEW_INVALID",
      error: error && error.message ? error.message : String(error)
    };
  }
}

function di3PreviewFullSupplyEdit() {
  var context = di3GetSupplyFullEditContext_();
  var currentSnapshot = di3BuildSupplyFullEditSnapshot_(context.supply_id);
  if (currentSnapshot.fingerprint !== context.baseline_hash) {
    throw new Error("Поставка изменилась после включения режима. Предварительный просмотр остановлен; выключи режим и загрузи актуальную версию.");
  }
  var plan = di3BuildSupplyFullEditPlan_(context, false);
  var currentItems = di3GetSupplyItems(context.supply_id);
  return {
    status: "PREVIEW_ONLY",
    supply_id: context.supply_id,
    supply_number: context.supply.supply_number,
    current_status: plan.current_status,
    target_status: plan.status,
    lines_before: currentItems.length,
    lines_after: plan.plan.lines.length,
    lines_changed: plan.lines_changed,
    financial_changed: plan.financial_changed,
    stock_impact: plan.stock_impact,
    number_recalculated: plan.number_recalculated,
    proposed_supply_number: plan.target_number,
    final_amount_before: Number(context.supply.final_amount) || 0,
    final_amount_after: plan.plan.final_amount,
    reason: plan.reason,
    received_supply_policy: plan.current_status === DI3_SUPPLY_STATUS.RECEIVED ? "STOCK_IMPACTING_CHANGES_REQUIRE_SUPPLY_CORRECTION" : "NO_RECEIPT_POSTED"
  };
}

function di3RecalculateSupplyNumberInFullEdit() {
  return di3WithLock(function () {
    var context = di3GetSupplyFullEditContext_();
    var orderDate = di3ParseSupplyCalendarDate(context.sheet.getRange("G2").getValue(), "Дата заказа в магазине");
    if (!orderDate) throw new Error("Для пересчёта номера нужна дата заказа в G2.");
    var nextNumber = di3PeekSupplyNumberForDate(orderDate);
    var collision = di3FindSupplyByNumber(nextNumber);
    if (collision && String(collision.supply_id) !== context.supply_id) {
      throw new Error("Не удалось пересчитать номер: " + nextNumber + " уже используется другой поставкой.");
    }
    context.sheet.getRange(DI3_SUPPLY_FORM.fullEditRecalculateNumber).setValue(nextNumber);
    return { status: "NUMBER_PREVIEW_UPDATED", previous_number: context.supply.supply_number, proposed_number: nextNumber };
  });
}

function di3SupplyFullEditDateFingerprint_(value) {
  return value instanceof Date && !isNaN(value.getTime()) ? value.toISOString() : "";
}

/** Stable fingerprint of editable inputs, independent of rows already partly applied by recovery. */
function di3BuildSupplyFullEditRequestFingerprint_(plan) {
  if (!plan || !plan.input || !plan.plan || !Array.isArray(plan.plan.lines)) {
    throw new Error("Не удалось собрать fingerprint входных данных полного редактирования.");
  }
  var input = plan.input;
  var lines = plan.plan.lines.map(function (line) {
    return {
      product_id: String(line.product_id || ""),
      // A new pack variant gets its permanent ID only during first save.
      // Product + units is the stable business identity across preview/retry.
      units_per_pack: Number(line.units_per_pack),
      packs: Number(line.packs),
      purchase_price_minor: di3ToCents(line.purchase_price_per_pack, "Закупочная цена")
    };
  });
  return JSON.stringify({
    schema_version: 1,
    supplier: String(input.supplier || ""),
    seller_discount_minor: di3ToCents(input.seller_discount_amount || 0, "Скидка продавца"),
    partner_discount_minor: di3ToCents(input.partner_discount_amount || 0, "Скидка партнёров"),
    shipping_minor: di3ToCents(input.shipping_amount || 0, "Доставка"),
    notes: String(input.notes || ""),
    supplier_order_date: di3SupplyFullEditDateFingerprint_(input.supplier_order_date),
    expected_received_date: di3SupplyFullEditDateFingerprint_(input.expected_received_date),
    sent_at: di3SupplyFullEditDateFingerprint_(input.sent_at),
    awaiting_at: di3SupplyFullEditDateFingerprint_(input.awaiting_at),
    received_at: di3SupplyFullEditDateFingerprint_(input.received_at),
    target_number: String(plan.target_number || ""),
    target_status: String(plan.status || ""),
    reason: String(plan.reason || ""),
    lines: lines
  });
}

function di3BuildSupplyFullEditOperationPayload_(context, plan) {
  return {
    schema_version: 1,
    supply_id: context.supply_id,
    supply_number_before: String(context.supply.supply_number),
    supply_number_after: String(plan.target_number),
    supply_row_number: plan.supply_row_number,
    supply_row: plan.supply_row,
    item_rows: plan.item_rows,
    item_ids: plan.item_ids,
    removed_item_ids: plan.removed_item_ids,
    expected_baseline_hash: context.baseline_hash,
    request_fingerprint: di3BuildSupplyFullEditRequestFingerprint_(plan),
    old_status: plan.current_status,
    new_status: plan.status,
    reason: plan.reason,
    edited_at: new Date().toISOString(),
    edited_by: di3GetActorEmail(),
    impact: { stock: false, lines_changed: plan.lines_changed, financial_changed: plan.financial_changed, received_date_changed: plan.received_date_changed },
    audit_before: di3BuildSupplyFullEditSnapshot_(context.supply_id),
    audit_after: {
      supply_row: plan.supply_row.map(di3SupplyFullEditNormalizeValue_),
      item_rows: plan.item_rows.map(function (row) { return row.map(di3SupplyFullEditNormalizeValue_); })
    }
  };
}

function di3SaveFullSupplyEdit() {
  return di3WithLock(function () {
    var context = di3GetSupplyFullEditContext_();
    var idempotencyKey = "SUPPLY_DOCUMENT_EDIT:" + context.supply_id + ":" + context.revision_id;
    var existingOperation = di3FindRowByColumnValue("Operations", 1, idempotencyKey);
    if (existingOperation) {
      // Never resume an immutable operation blindly: the user may have changed
      // the form after a failed/lost acknowledgement. Rebuild a side-effect-free
      // request fingerprint and only resume when it exactly matches the payload.
      var requestLineSnapshot = di3LoadSupplyFormLineSnapshot(true);
      var currentRequestPlan = di3BuildSupplyFullEditPlan_(context, false, requestLineSnapshot);
      if (currentRequestPlan.current_status !== DI3_SUPPLY_STATUS.RECEIVED) {
        // Variant creation is deliberately not repeated for the comparison path.
        // PREVIEW IDs are normalized away by the request fingerprint helper.
      }
      var savedPayload = di3ReadVerifiedOperationPayload(existingOperation);
      if (!savedPayload || !savedPayload.request_fingerprint) {
        throw new Error("Для этой версии операции SUPPLY_DOCUMENT_EDIT нет fingerprint исходных данных. Автоматическое возобновление остановлено, чтобы не применить старый payload к изменённой форме. Проверь запись Operations и восстанови/отмени режим после сверки.");
      }
      var currentRequestFingerprint = di3BuildSupplyFullEditRequestFingerprint_(currentRequestPlan);
      if (String(savedPayload.request_fingerprint) !== currentRequestFingerprint) {
        throw new Error("Форма поставки отличается от неизменяемого payload незавершённой/уже сохранённой корректировки. Старые данные не будут применены повторно. Отмени режим и заново включи полное редактирование либо сначала разберись с операцией в Operations.");
      }
      var resumed = di3ExecutePreparedOperation(existingOperation);
      if (["COMMITTED", "ALREADY_COMMITTED"].indexOf(String(resumed.status)) !== -1) {
        di3GetSpreadsheet().toast("Изменения поставки сохранены", "Поставки", 5);
        di3EndFullSupplyEditMode(true);
      }
      return resumed;
    }
    var pendingEdits = di3ReadRowsByColumnValue("Operations", 4, context.supply_id).filter(function (match) {
      var operationType = String(match.values[2] || "");
      var operationStatus = String(match.values[5] || "");
      return operationType === "SUPPLY_DOCUMENT_EDIT" && ["PREPARED", "RETRYABLE", "QUARANTINED"].indexOf(operationStatus) !== -1;
    });
    if (pendingEdits.length) {
      throw new Error("По этой поставке уже есть незавершённая корректировка. Сначала восстанови или проверь её в журнале операций: " + String(pendingEdits[0].values[0]));
    }
    var snapshot = di3BuildSupplyFullEditSnapshot_(context.supply_id, {
      includeStockAudit: false,
      includeReceiptPayload: false,
      includeReceiptOperation: false,
      supply: context.supply
    });
    if (snapshot.fingerprint !== context.baseline_hash) {
      throw new Error("Поставка была изменена после включения полного редактирования. Изменения не применены. Отмени режим и загрузи свежую версию.");
    }
    var lineSnapshot = di3LoadSupplyFormLineSnapshot(true);
    var plan = di3BuildSupplyFullEditPlan_(context, false, lineSnapshot);
    if (plan.current_status !== DI3_SUPPLY_STATUS.RECEIVED) {
      plan = di3BuildSupplyFullEditPlan_(context, true, lineSnapshot);
    }
    if (plan.target_number !== String(context.supply.supply_number)) {
      di3SetSupplySelectorValidation(context.sheet, plan.target_number);
    }
    var payload = di3BuildSupplyFullEditOperationPayload_(context, plan);
    var operation = di3RegisterPreparedOperation({
      idempotency_key: idempotencyKey,
      operation_type: "SUPPLY_DOCUMENT_EDIT",
      document_type: "SUPPLY",
      document_id: context.supply_id,
      payload: payload
    });
    var result = di3ExecutePreparedOperation(operation);
    if (["COMMITTED", "ALREADY_COMMITTED"].indexOf(String(result.status)) !== -1) {
      di3GetSpreadsheet().toast("Изменения поставки сохранены", "Поставки", 5);
      di3EndFullSupplyEditMode(true);
    }
    return result;
  });
}

/** Public cross-module facade for defensive full-edit row hydration. */
function di3HydrateSupplyFullEditRow(row, kind) {
  return di3HydrateSupplyFullEditRow_(row, kind);
}

function di3HydrateSupplyFullEditRow_(row, kind) {
  var values = row.slice();
  if (kind === "SUPPLY") {
    [4, 5, 6, 7, 16, 17, 18].forEach(function (index) {
      if (values[index] === "" || values[index] == null) values[index] = "";
      else if (!(values[index] instanceof Date)) values[index] = new Date(values[index]);
    });
  } else {
    [17, 18].forEach(function (index) {
      if (values[index] === "" || values[index] == null) values[index] = "";
      else if (!(values[index] instanceof Date)) values[index] = new Date(values[index]);
    });
  }
  return values;
}

/** Build an explicit adjacent status-history path for a corrected stage chain. */
function di3BuildSupplyFullEditStatusHistoryTransitions_(oldStatus, newStatus) {
  var order = [DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, DI3_SUPPLY_STATUS.RECEIVED];
  var from = order.indexOf(di3NormalizeSupplyStatus(oldStatus));
  var to = order.indexOf(di3NormalizeSupplyStatus(newStatus));
  if (from < 0 || to < 0 || from === to) return from === to ? [] : [[String(oldStatus || ""), String(newStatus || "")]];
  var result = [];
  var step = from < to ? 1 : -1;
  for (var index = from; index !== to; index += step) {
    result.push([order[index], order[index + step]]);
  }
  return result;
}


/**
 * Verify the complete document projection against the immutable operation payload.
 * Inputs are repository matches ({row_number, values}); this helper is pure so
 * missing, duplicate, foreign-owned, extra and content-mismatched rows are testable.
 */
function di3AssertSupplyFullEditProjection_(
  supplyId, expectedParentRow, actualParentMatches, expectedItemRows, actualItemMatches
) {
  var id = String(supplyId || "");
  if (!id || !Array.isArray(expectedParentRow) || !Array.isArray(expectedItemRows)) {
    throw new Error("Некорректные ожидаемые данные проекции SUPPLY_DOCUMENT_EDIT.");
  }

  function normalized(row) {
    return (row || []).map(di3SupplyFullEditNormalizeValue_);
  }
  function sameRow(actual, expected) {
    return JSON.stringify(normalized(actual)) === JSON.stringify(normalized(expected));
  }

  var parentMatches = actualParentMatches || [];
  if (parentMatches.length !== 1) {
    throw new Error("V3_Supplies: после записи ожидалась ровно одна строка поставки " + id + ".");
  }
  if (String(parentMatches[0].values[0] || "") !== id ||
      !sameRow(parentMatches[0].values, expectedParentRow)) {
    throw new Error("V3_Supplies: сохранённая строка не совпадает с immutable payload поставки " + id + ".");
  }

  var expectedById = Object.create(null);
  (expectedItemRows || []).forEach(function (row) {
    var itemId = String(row && row[0] || "");
    if (!itemId || String(row[1] || "") !== id || Object.prototype.hasOwnProperty.call(expectedById, itemId)) {
      throw new Error("Immutable payload SUPPLY_DOCUMENT_EDIT содержит пустой, повторный или чужой supply_item_id.");
    }
    expectedById[itemId] = row;
  });

  var actualById = Object.create(null);
  (actualItemMatches || []).forEach(function (match) {
    var row = match && match.values;
    var itemId = String(row && row[0] || "");
    if (!itemId || String(row[1] || "") !== id) {
      throw new Error("V3_SupplyItems: обнаружена строка с пустой идентичностью или чужой поставкой.");
    }
    if (!Object.prototype.hasOwnProperty.call(expectedById, itemId)) {
      throw new Error("V3_SupplyItems: обнаружена лишняя или не удалённая строка " + itemId + ".");
    }
    if (Object.prototype.hasOwnProperty.call(actualById, itemId)) {
      throw new Error("V3_SupplyItems: обнаружен повторяющийся supply_item_id " + itemId + ".");
    }
    if (!sameRow(row, expectedById[itemId])) {
      throw new Error("V3_SupplyItems: строка " + itemId + " не совпадает с immutable payload.");
    }
    actualById[itemId] = true;
  });

  Object.keys(expectedById).forEach(function (itemId) {
    if (!Object.prototype.hasOwnProperty.call(actualById, itemId)) {
      throw new Error("V3_SupplyItems: после записи отсутствует строка " + itemId + ".");
    }
  });
  return {
    status: "VERIFIED",
    supply_id: id,
    item_rows: Object.keys(expectedById).length
  };
}

/**
 * Execute the document projection writes through injected repository actions.
 * Keeping the write sequence explicit makes partial-write recovery testable:
 * every retry rebuilds the plan from persisted rows before calling this helper.
 */
function di3PersistAndVerifySupplyFullEditProjection_(args) {
  args = args || {};
  if (typeof args.writeParent !== "function" ||
      typeof args.updateItems !== "function" ||
      typeof args.appendItems !== "function" ||
      typeof args.deleteItems !== "function" ||
      typeof args.readParent !== "function" ||
      typeof args.readItems !== "function") {
    throw new Error("Не переданы все операции хранения проекции SUPPLY_DOCUMENT_EDIT.");
  }
  args.writeParent();
  args.updateItems();
  args.appendItems();
  args.deleteItems();
  return di3AssertSupplyFullEditProjection_(
    args.supplyId, args.expectedParentRow,
    args.readParent(), args.expectedItemRows, args.readItems()
  );
}

/** Idempotent document-only operation handler. Never writes StockLedger/FIFO. */
/**
 * Build a complete item-row projection plan before the first document write.
 * Existing identities are resolved in one repository read by the caller.
 */
function di3BuildSupplyFullEditItemProjectionPlan_(targetRows, removedItemIds, existingMatches, supplyId) {
  var id = String(supplyId || "");
  var seenTargetIds = Object.create(null);
  (targetRows || []).forEach(function (row) {
    var itemId = String(row && row[0] || "");
    if (!itemId || seenTargetIds[itemId] || String(row[1]) !== id) {
      throw new Error("В payload повторяется или не согласован supply_item_id.");
    }
    seenTargetIds[itemId] = true;
  });

  var removeIds = (removedItemIds || []).map(function (value) { return String(value || ""); });
  var seenRemoveIds = Object.create(null);
  removeIds.forEach(function (itemId) {
    if (!itemId || seenRemoveIds[itemId]) throw new Error("В payload повторяется или не согласован удаляемый supply_item_id.");
    if (seenTargetIds[itemId]) throw new Error("Одна товарная строка одновременно добавлена и помечена к удалению: " + itemId);
    seenRemoveIds[itemId] = true;
  });

  var existingById = Object.create(null);
  (existingMatches || []).forEach(function (match) {
    var itemId = String(match && match.values && match.values[0] || "");
    if (!itemId || existingById[itemId]) throw new Error("В V3_SupplyItems найден повторяющийся supply_item_id: " + itemId);
    existingById[itemId] = match;
  });

  var itemUpdates = [];
  var itemAppends = [];
  (targetRows || []).forEach(function (row) {
    var itemId = String(row[0]);
    var existing = existingById[itemId];
    if (existing) {
      if (String(existing.values[1]) !== id) throw new Error("supply_item_id уже принадлежит другой поставке: " + itemId);
      itemUpdates.push({ row_number: Number(existing.row_number), values: row });
    } else {
      itemAppends.push(row);
    }
  });

  var removeRowNumbers = [];
  removeIds.forEach(function (itemId) {
    var match = existingById[itemId];
    if (!match) return;
    if (String(match.values[1]) !== id) throw new Error("Нельзя удалить товарную строку другой поставки.");
    removeRowNumbers.push(Number(match.row_number));
  });

  return {
    item_updates: itemUpdates,
    item_appends: itemAppends,
    remove_row_numbers: removeRowNumbers
  };
}

function di3ApplySupplyDocumentEditOperation_(operationRecord, payload) {
  if (!payload || Number(payload.schema_version) !== 1 || !payload.supply_id || !Array.isArray(payload.supply_row) || !Array.isArray(payload.item_rows)) {
    throw new Error("Некорректный immutable payload SUPPLY_DOCUMENT_EDIT.");
  }
  var supply = di3GetSupplyById(String(payload.supply_id));
  if (!supply) throw new Error("Поставка для корректировки больше не найдена: " + payload.supply_id);
  var receipt = di3GetSupplyReceiptOperation(payload.supply_id);
  var storedStatus = di3NormalizeSupplyStatus(supply.status);
  var incomingImpact = payload.impact || {};
  var payloadOldStatus = di3NormalizeSupplyStatus(payload.old_status);
  var payloadNewStatus = di3NormalizeSupplyStatus(payload.new_status);
  var targetParent = di3HydrateSupplyFullEditRow_(payload.supply_row, "SUPPLY");
  if (storedStatus !== payloadOldStatus && storedStatus !== payloadNewStatus) {
    throw new Error("Статус поставки изменился после подготовки корректировки. Операция не будет перезаписывать более новое состояние.");
  }
  if (DI3_SUPPLY_FULL_EDIT_ALLOWED_STATUSES.indexOf(payloadNewStatus) === -1 ||
      di3NormalizeSupplyStatus(targetParent[3]) !== payloadNewStatus) {
    throw new Error("В payload указано недопустимое или несогласованное целевое состояние поставки.");
  }
  if (storedStatus === DI3_SUPPLY_STATUS.CANCELLED) throw new Error("Отменённую поставку нельзя корректировать без отдельного восстановления.");
  if (storedStatus === DI3_SUPPLY_STATUS.RECEIVED) {
    if (!receipt || String(receipt.values[5]) !== "COMMITTED") throw new Error("Полученная поставка не имеет подтверждённой операции приёмки.");
    // This handler only needs to verify the immutable receipt payload. The
    // full stock/FIFO audit remains available through the explicit audit entrypoint.
    var receiptAudit = di3BuildSupplyFullEditSnapshot_(String(payload.supply_id), {
      includeStockAudit: false,
      includeReceiptPayload: true,
      supply: supply,
      receiptOperation: receipt
    }).receipt_operation;
    if (!receiptAudit || receiptAudit.payload_integrity !== "VALID") {
      throw new Error("Не удалось подтвердить целостность исходного payload SUPPLY_RECEIVE. Документная корректировка остановлена без изменений.");
    }
    if (incomingImpact.stock === true || incomingImpact.lines_changed || incomingImpact.financial_changed || incomingImpact.received_date_changed) {
      throw new Error("SUPPLY_DOCUMENT_EDIT не может менять складские данные уже полученной поставки.");
    }
  } else if (receipt) {
    throw new Error("У неполученной поставки уже существует операция приёмки. Сначала требуется сверка Operations.");
  }
  // Preserve immutable identity fields even if an edited payload is malformed.
  targetParent[0] = String(payload.supply_id);
  targetParent[4] = supply.created_at;
  if (String(targetParent[1]) !== String(payload.supply_number_after)) throw new Error("Номер поставки в payload не согласован.");
  var itemsSheet = di3GetSheetOrThrow("V3_SupplyItems");
  var targetRows = payload.item_rows.map(function (row) { return di3HydrateSupplyFullEditRow_(row, "ITEM"); });
  var removeIds = (payload.removed_item_ids || []).map(String);
  var lookupIds = targetRows.map(function (row) { return String(row[0] || ""); }).concat(removeIds);
  var existingMatches = lookupIds.length
    ? di3ReadRowsByColumnValues("V3_SupplyItems", 0, lookupIds)
    : [];
  // Validate every target/removal identity and ownership before writing the parent
  // document or any item projection. This also makes retries deterministic.
  var itemPlan = di3BuildSupplyFullEditItemProjectionPlan_(
    targetRows, removeIds, existingMatches, String(payload.supply_id)
  );

  if (Number(supply.row_number) !== Number(payload.supply_row_number)) {
    // The document row may move only through controlled sheet maintenance. Find it again by ID.
    payload.supply_row_number = Number(supply.row_number);
  }
  // COMMITTED is permitted only after the ordered writes and exact read-back.
  // The item plan is rebuilt from current persisted rows on every operation retry.
  di3PersistAndVerifySupplyFullEditProjection_({
    supplyId: String(payload.supply_id),
    expectedParentRow: targetParent,
    expectedItemRows: targetRows,
    writeParent: function () {
      di3ApplyContiguousRowUpdates("V3_Supplies", [{ row_number: supply.row_number, values: targetParent }]);
    },
    updateItems: function () {
      if (itemPlan.item_updates.length) di3ApplyContiguousRowUpdates("V3_SupplyItems", itemPlan.item_updates);
    },
    appendItems: function () {
      if (itemPlan.item_appends.length) di3AppendTableRows("V3_SupplyItems", itemPlan.item_appends);
    },
    deleteItems: function () {
      itemPlan.remove_row_numbers.slice().sort(function (a, b) { return b - a; })
        .forEach(function (rowNumber) { itemsSheet.deleteRow(rowNumber); });
    },
    readParent: function () {
      return di3ReadRowsByColumnValue("V3_Supplies", 0, String(payload.supply_id));
    },
    readItems: function () {
      return di3ReadRowsByColumnValue("V3_SupplyItems", 1, String(payload.supply_id));
    }
  });

  var operationId = String(operationRecord.values[0]);
  var statusTransitions = di3BuildSupplyFullEditStatusHistoryTransitions_(payload.old_status, payload.new_status);
  if (statusTransitions.length) {
    var historyEffectiveAt = new Date(payload.edited_at);
    if (isNaN(historyEffectiveAt.getTime())) throw new Error("В payload SUPPLY_DOCUMENT_EDIT сохранена некорректная дата истории статусов.");
    var historyComment = "Полная корректировка поставки: " + String(payload.reason || "");
    // Share the same durable identity, unique history_id and uncertain-append
    // reconciliation contract as ordinary status transitions and receipt.
    statusTransitions.forEach(function (transition) {
      di3EnsureSupplyStatusHistory(
        String(payload.supply_id), transition[0], transition[1],
        historyEffectiveAt, operationId, historyComment
      );
    });
  }
  di3RefreshSupplyRegister();
  return {
    status: "COMMITTED",
    supply_id: String(payload.supply_id),
    supply_number: String(payload.supply_number_after),
    old_status: String(payload.old_status),
    new_status: String(payload.new_status),
    item_rows: targetRows.length,
    removed_item_rows: itemPlan.remove_row_numbers.length,
    stock_movements_created: 0,
    audit_payload: "OperationPayloads"
  };
}

function di3DiagnoseFullSupplyEditMode() {
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var supplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var supply = supplyId ? di3GetSupplyById(supplyId) : null;
  var snapshot = supply ? di3BuildSupplyFullEditSnapshot_(supplyId) : null;
  return {
    mode: String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "STANDARD"),
    supply_id: supplyId,
    supply_number: supply ? String(supply.supply_number) : "",
    status: supply ? di3NormalizeSupplyStatus(supply.status) : "UNLOADED",
    baseline_hash_present: !!String(sheet.getRange(DI3_SUPPLY_FORM.fullEditBaselineHash).getValue() || ""),
    baseline_matches: snapshot ? snapshot.fingerprint === String(sheet.getRange(DI3_SUPPLY_FORM.fullEditBaselineHash).getValue() || "") : false,
    revision_id_present: !!String(sheet.getRange(DI3_SUPPLY_FORM.fullEditRevisionId).getValue() || ""),
    stock: snapshot ? snapshot.counts : null,
    receipt_operation: snapshot ? snapshot.receipt_operation && {
      operation_id: snapshot.receipt_operation.operation_id,
      status: snapshot.receipt_operation.status
    } : null,
    read_only: true
  };
}
