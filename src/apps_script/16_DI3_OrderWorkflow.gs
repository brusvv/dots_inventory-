/** Dots Inventory v3 — order status machine, FIFO dispatch/return and recovery. */
var DI3_ORDER_ALLOWED_TRANSITIONS = Object.freeze({
  "Новый": ["В пути", "Отменен"],
  "В пути": ["Завершен", "Возвращается"],
  "Возвращается": ["Возврат"],
  "Завершен": [], "Возврат": [], "Отменен": []
});

function di3GetOrderOperationByKey_(key) {
  return di3FindRowByColumnValue("Operations", 1, key);
}

function di3IsOrderOperationPending_(operation) {
  return !!operation && ["PREPARED", "RETRYABLE"].indexOf(String(operation.values[5] || "")) !== -1;
}

function di3CreateOrderOperation_(idempotencyKey, operationType, orderId, payload) {
  return di3RegisterPreparedOperation({
    idempotency_key: idempotencyKey,
    operation_type: operationType,
    document_type: "ORDER",
    document_id: orderId,
    payload: payload
  });
}

function di3GetNextMovementDisplayCodeSequence_() {
  return di3ReadTableColumnValues("StockMovementDetails", 1).reduce(function (max, value) {
    var match = String(value || "").match(/^MOV-(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
}

function di3BuildOrderDispatchPayload_(order, items, effectiveAt, options) {
  options = options || {};
  if (!order || !items.length) throw new Error("У заказа нет позиций для отправки.");
  var recordedAt = new Date();
  var sequence = di3GetNextMovementDisplayCodeSequence_();
  var lines = items.map(function (item) {
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) {
      throw new Error("Заказ содержит некорректное количество.");
    }
    sequence++;
    return {
      order_item_id: String(item.order_item_id),
      product_id: String(item.product_id),
      product_label: String(item.product_label_snapshot || ""),
      quantity: Number(item.quantity),
      sale_unit_price: Number(item.sale_unit_price),
      line_revenue: Number(item.line_revenue),
      movement_id: di3MakeUuid(),
      event_key: "ORDER_DISPATCH:" + order.order_id + ":" + item.order_item_id,
      display_code: "MOV-" + String(sequence).padStart(6, "0")
    };
  });
  return {
    order_id: String(order.order_id),
    order_number: String(order.order_number),
    dispatched_at: effectiveAt.toISOString(),
    recorded_at: recordedAt.toISOString(),
    historical_mode: options.allowHistoricalBackdate === true,
    lines: lines
  };
}

function di3BuildOrderDispatchRows_(operationId, payload) {
  var ledger = [], details = [];
  var actor = di3GetOperationInitiatorActor(operationId);
  payload.lines.forEach(function (line) {
    ledger.push([
      line.movement_id, operationId, line.event_key, line.product_id,
      "ORDER", payload.order_id, -line.quantity,
      new Date(payload.dispatched_at), new Date(payload.recorded_at), "", "",
      "Списание при отправке заказа " + payload.order_number, di3RequireLedgerSequence(line.ledger_sequence, line.movement_id)
    ]);
    details.push([
      line.movement_id, line.display_code, "OUT", "ORDER_DISPATCH",
      line.sale_unit_price, line.line_revenue, "", "", actor,
      "Заказ " + payload.order_number, "ORDER"
    ]);
  });
  return { ledger: ledger, details: details };
}

function di3UpdateOrderItemsDispatchLinks_(payload) {
  var rows = di3ReadRowsByColumnValue("V3_OrderItems", 1, payload.order_id);
  var movementsByItem = {};
  payload.lines.forEach(function (line) { movementsByItem[String(line.order_item_id)] = String(line.movement_id); });
  var updates = [];
  var matchedItems = {};
  rows.forEach(function (match) {
    var row = match.values;
    var itemId = String(row[0] || "");
    var movementId = movementsByItem[itemId];
    if (!movementId) return;
    if (matchedItems[itemId]) throw new Error("Обнаружена повторная строка позиции заказа " + itemId + ".");
    matchedItems[itemId] = true;
    if (String(row[11] || "") === movementId) return;
    if (row[11] && String(row[11]) !== movementId) throw new Error("У позиции заказа уже есть другое движение списания.");
    var values = row.slice();
    values[11] = movementId;
    values[15] = new Date();
    updates.push({ row_number: match.row_number, values: values });
  });
  if (Object.keys(matchedItems).length !== payload.lines.length) throw new Error("Не удалось сопоставить все позиции заказа со списаниями.");
  if (updates.length) di3ApplyContiguousRowUpdates("V3_OrderItems", updates);
}

function di3WriteOrderStatus_(order, newStatus, effectiveAt, operationId, note) {
  var oldStatus = String(order.status);
  var map = {
    "В пути": "dispatched_at", "Завершен": "completed_at",
    "Возвращается": "returning_at", "Возврат": "returned_at", "Отменен": "cancelled_at"
  };
  var field = map[newStatus];
  if (!field) throw new Error("Неизвестный статус заказа: " + newStatus);
  var schema = DI3_TABLE_SCHEMAS.V3_Orders;
  var sheet = di3GetSheetOrThrow("V3_Orders");
  var row = sheet.getRange(order.row_number, 1, 1, schema.length).getValues()[0];
  row[schema.indexOf("status")] = newStatus;
  row[schema.indexOf(field)] = effectiveAt;
  row[schema.indexOf("updated_at")] = new Date();

  // A sale is financially settled only after the buyer completes pickup/receipt.
  // The payer choice determines whether the fee is added to buyer payment or
  // deducted from seller proceeds; the platform fee itself remains recorded.
  var sellerRevenueIndex = schema.indexOf("seller_revenue");
  var realizedFeeIndex = schema.indexOf("platform_commission_realized");
  var buyerPaidIndex = schema.indexOf("buyer_paid_total");
  var settlementStatusIndex = schema.indexOf("settlement_status");
  var finalizedAtIndex = schema.indexOf("settlement_finalized_at");
  if (newStatus === DI3_ORDER_STATUS.COMPLETED) {
    var goodsCents = di3OrderToCents(Number(row[schema.indexOf("goods_amount")]) || 0);
    var discountCents = di3OrderToCents(Number(row[schema.indexOf("discount_amount")]) || 0);
    var commissionCents = di3OrderToCents(Number(row[schema.indexOf("commission_amount")]) || 0);
    var payer = String(row[schema.indexOf("commission_payer")] || "BUYER");
    var split = di3CalculateOrderCommissionSplit(goodsCents, discountCents, commissionCents, payer);
    row[sellerRevenueIndex] = di3MoneyFromMinorUnits(split.seller_revenue_cents);
    row[realizedFeeIndex] = di3MoneyFromMinorUnits(commissionCents);
    row[buyerPaidIndex] = di3MoneyFromMinorUnits(split.buyer_paid_cents);
    row[settlementStatusIndex] = "SETTLED";
    row[finalizedAtIndex] = effectiveAt;
  } else if (newStatus === DI3_ORDER_STATUS.RETURNED || newStatus === DI3_ORDER_STATUS.CANCELLED) {
    // Uncollected/cancelled transaction: the quoted surcharge is not realized.
    row[sellerRevenueIndex] = 0;
    row[realizedFeeIndex] = 0;
    row[buyerPaidIndex] = 0;
    row[settlementStatusIndex] = "NOT_COMPLETED";
    row[finalizedAtIndex] = effectiveAt;
  }
  // One row write keeps status and its settlement outcome together.
  sheet.getRange(order.row_number, 1, 1, schema.length).setValues([row]);
  di3EnsureOrderStatusHistory_(order.order_id, oldStatus, newStatus, effectiveAt, operationId, note || "Изменение статуса заказа");
  return di3GetOrderById(order.order_id);
}

function di3OrderStatusHistoryCommentMatches_(newStatus, actualComment, expectedComment) {
  actualComment = String(actualComment || "");
  if (actualComment === String(expectedComment || "")) return true;
  // Accept only comments emitted by the previous recovery implementation;
  // all other identity fields must still match exactly.
  var legacyComments = {};
  legacyComments[DI3_ORDER_STATUS.IN_TRANSIT] = ["Восстановление истории отправки заказа"];
  legacyComments[DI3_ORDER_STATUS.RETURNED] = ["Восстановление истории возврата заказа"];
  legacyComments[DI3_ORDER_STATUS.COMPLETED] = ["Историческое завершение продажи"];
  return (legacyComments[newStatus] || []).indexOf(actualComment) !== -1;
}

function di3OrderStatusHistoryEventMatches_(row, orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
  if (!row || String(row[1]) !== "ORDER" || String(row[2]) !== String(orderId)) return false;
  if (String(row[3] || "") !== String(oldStatus || "") || String(row[4]) !== String(newStatus)) return false;
  if (String(row[7] || "") !== String(operationId || "")) return false;
  if (!row[5] || !effectiveAt || di3ToMillis(row[5]) !== di3ToMillis(effectiveAt)) return false;
  return di3OrderStatusHistoryCommentMatches_(newStatus, row[8], comment);
}

function di3GetOrderStatusHistoryEventMatches_(orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
  return di3ReadRowsByColumnValue("DocumentStatusHistory", 2, orderId).filter(function (match) {
    return di3OrderStatusHistoryEventMatches_(
      match.values, orderId, oldStatus, newStatus, effectiveAt, operationId, comment
    );
  });
}

function di3VerifyOrderStatusHistoryRecordId_(match) {
  var historyId = String(match && match.values && match.values[0] || "").trim();
  if (!historyId) {
    throw new Error("DocumentStatusHistory: у события заказа отсутствует постоянный history_id.");
  }
  var idMatches = di3ReadRowsByColumnValue("DocumentStatusHistory", 0, historyId);
  if (idMatches.length !== 1 || idMatches[0].row_number !== match.row_number) {
    throw new Error("DocumentStatusHistory: history_id события заказа пустой или используется более чем одной записью (" + historyId + ").");
  }
  return historyId;
}

/** Public cross-module facade for idempotent order status-history persistence. */
function di3EnsureOrderStatusHistory(orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
  return di3EnsureOrderStatusHistory_(orderId, oldStatus, newStatus, effectiveAt, operationId, comment);
}

function di3EnsureOrderStatusHistory_(orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
  oldStatus = String(oldStatus || "");
  newStatus = String(newStatus || "");
  operationId = String(operationId || "");
  comment = String(comment || "");
  if (!orderId || !newStatus || !effectiveAt) {
    throw new Error("DocumentStatusHistory: недостаточно данных для сохранения события заказа.");
  }

  var sameStatusMatches = di3ReadRowsByColumnValue("DocumentStatusHistory", 2, orderId).filter(function (match) {
    var row = match.values || [];
    return String(row[1] || "") === "ORDER" && String(row[4] || "") === newStatus;
  });
  if (sameStatusMatches.length > 1) {
    throw new Error("DocumentStatusHistory: обнаружены повторные события статуса заказа " + orderId + " → " + newStatus + ".");
  }
  if (sameStatusMatches.length === 1) {
    var existing = sameStatusMatches[0];
    if (!di3OrderStatusHistoryEventMatches_(existing.values, orderId, oldStatus, newStatus, effectiveAt, operationId, comment)) {
      throw new Error("DocumentStatusHistory: существующее событие статуса заказа не совпадает с ожидаемым переходом " + orderId + " → " + newStatus + ".");
    }
    di3VerifyOrderStatusHistoryRecordId_(existing);
    return false;
  }

  var historyId = String(di3MakeUuid() || "").trim();
  if (!historyId) throw new Error("DocumentStatusHistory: не удалось создать постоянный history_id для заказа " + orderId + ".");
  if (di3ReadRowsByColumnValue("DocumentStatusHistory", 0, historyId).length) {
    throw new Error("DocumentStatusHistory: сгенерированный history_id уже используется (" + historyId + ").");
  }
  var row = [
    historyId, "ORDER", orderId, oldStatus, newStatus,
    effectiveAt, operationId ? di3GetOperationInitiatorActor(operationId) : di3GetActorEmail(), operationId, comment
  ];
  var appendError = null;
  try {
    di3AppendTableRows("DocumentStatusHistory", [row]);
  } catch (error) {
    appendError = error;
  }

  var savedMatches;
  try {
    savedMatches = di3GetOrderStatusHistoryEventMatches_(orderId, oldStatus, newStatus, effectiveAt, operationId, comment);
  } catch (readError) {
    if (appendError) {
      throw new Error("DocumentStatusHistory: результат добавления события заказа неизвестен, а повторное чтение недоступно. Запись не повторять до сверки. Ошибка добавления: " + String(appendError.message || appendError) + "; ошибка чтения: " + String(readError.message || readError));
    }
    throw readError;
  }
  if (savedMatches.length > 1) {
    throw new Error("DocumentStatusHistory: после добавления обнаружены дубли событий заказа " + orderId + " → " + newStatus + ".");
  }
  if (!savedMatches.length) {
    if (appendError) throw appendError;
    throw new Error("DocumentStatusHistory: после добавления не найдено событие заказа " + orderId + " → " + newStatus + ".");
  }

  var savedHistoryId = di3VerifyOrderStatusHistoryRecordId_(savedMatches[0]);
  if (savedHistoryId !== historyId) {
    throw new Error("DocumentStatusHistory: после добавления найдено событие с другим history_id; результат записи требует ручной сверки для заказа " + orderId + ".");
  }
  if (appendError) return true;
  return true;
}

/** Repair a status-history event using the persisted order state and immutable operation payload. */
function di3EnsureOrderStatusHistoryForCurrentState_(order, newStatus) {
  if (String(newStatus) === DI3_ORDER_STATUS.NEW) return false;
  var predecessors = [];
  Object.keys(DI3_ORDER_ALLOWED_TRANSITIONS).forEach(function (status) {
    if ((DI3_ORDER_ALLOWED_TRANSITIONS[status] || []).indexOf(newStatus) !== -1) predecessors.push(status);
  });
  if (predecessors.length !== 1) {
    throw new Error("DocumentStatusHistory: не удалось однозначно определить предыдущий статус заказа для " + newStatus + ".");
  }
  var oldStatus = predecessors[0];
  var dateFields = {
    "В пути": "dispatched_at", "Завершен": "completed_at",
    "Возвращается": "returning_at", "Возврат": "returned_at", "Отменен": "cancelled_at"
  };
  var comments = {
    "В пути": "Склад списан по FIFO при отправке заказа",
    "Завершен": "Изменение статуса заказа",
    "Возвращается": "Изменение статуса заказа",
    "Возврат": "Товар физически вернулся; восстановлены исходные FIFO-слои",
    "Отменен": "Изменение статуса заказа"
  };
  var dateField = dateFields[newStatus];
  var effectiveAt = dateField ? order[dateField] : null;
  if (!effectiveAt) throw new Error("DocumentStatusHistory: у заказа отсутствует дата перехода для статуса " + newStatus + ".");
  var operationId = "";
  var operationKey = newStatus === DI3_ORDER_STATUS.IN_TRANSIT ? "ORDER_DISPATCH:" + order.order_id :
    (newStatus === DI3_ORDER_STATUS.RETURNED ? "ORDER_RETURN:" + order.order_id : "");
  if (operationKey) {
    var expectedType = newStatus === DI3_ORDER_STATUS.IN_TRANSIT ? "ORDER_DISPATCH" : "ORDER_RETURN";
    var operationMatches = di3ReadRowsByColumnValues("Operations", 1, [operationKey]) || [];
    if (operationMatches.length !== 1) {
      throw new Error("DocumentStatusHistory: для перехода " + order.order_id + " → " + newStatus +
        " требуется ровно одна операция " + operationKey + "; найдено: " + operationMatches.length + ".");
    }
    var operation = operationMatches[0];
    var operationValues = operation.values || operation;
    if (String(operationValues[1] || "") !== operationKey ||
        String(operationValues[2] || "") !== expectedType ||
        String(operationValues[3] || "") !== "ORDER" ||
        String(operationValues[4] || "") !== String(order.order_id) ||
        !String(operationValues[0] || "")) {
      throw new Error("DocumentStatusHistory: запись Operations не совпадает с ожидаемым типом и документом для " + operationKey + ".");
    }
    var operationStatus = String(operationValues[5] || "");
    if (operationStatus !== "COMMITTED") {
      throw new Error("DocumentStatusHistory: операция " + operationKey + " не находится в подтверждённом состоянии (текущий статус: " + operationStatus + ").");
    }
    var verifiedOperation = operation.values ? operation : {
      row_number: operation.row_number,
      values: operationValues
    };
    var payload = di3ReadVerifiedOperationPayload(verifiedOperation);
    var payloadDate = newStatus === DI3_ORDER_STATUS.IN_TRANSIT ? payload.dispatched_at : payload.returned_at;
    if (String(payload.order_id || "") !== String(order.order_id) ||
        !payloadDate || di3ToMillis(payloadDate) !== di3ToMillis(effectiveAt)) {
      throw new Error("DocumentStatusHistory: immutable payload операции " + operationKey + " не совпадает с сохранённым статусом заказа.");
    }
    operationId = String(operationValues[0] || "");
  }
  return di3EnsureOrderStatusHistory_(
    order.order_id, oldStatus, newStatus, effectiveAt, operationId, comments[newStatus]
  );
}

function di3CompleteOrderDispatch_(operationRecord, payloadOverride) {
  // payloadOverride is ignored; only the persisted, verified payload is executable.
  return di3ExecutePreparedOperation(operationRecord);
}

function di3ApplyOrderDispatchOperation_(operationRecord, payload) {
  var operationId = String(operationRecord.values[0]);
  var order = di3GetOrderById(payload.order_id);
  if (!order) throw new Error("Заказ для восстановления отправки не найден.");
  var rows = di3BuildOrderDispatchRows_(operationId, payload);
  var productIds = payload.lines.map(function (line) { return line.product_id; });
  var eventKeys = rows.ledger.map(function (row) { return String(row[2]); });
  var movementIds = rows.ledger.map(function (row) { return String(row[0]); });
  var existingLedger = di3ReadRowsByColumnValues("StockLedger", 2, eventKeys).map(function (match) { return match.values; });
  var existingDetails = di3ReadRowsByColumnValues("StockMovementDetails", 0, movementIds).map(function (match) { return match.values; });
  var ledgerKeys = Object.create(null), detailIds = Object.create(null);
  existingLedger.forEach(function (row) { ledgerKeys[String(row[2])] = true; });
  existingDetails.forEach(function (row) { detailIds[String(row[0])] = true; });
  di3PreflightFifoForProductsScoped(rows.ledger, rows.details, [], productIds);
  var missingLedger = rows.ledger.filter(function (row) { return !ledgerKeys[String(row[2])]; });
  var missingDetails = rows.details.filter(function (row) { return !detailIds[String(row[0])]; });
  di3AppendTableRows("StockLedger", missingLedger);
  di3AppendTableRows("StockMovementDetails", missingDetails);
  di3UpdateOrderItemsDispatchLinks_(payload);
  var fifo = di3RebuildFifoAllocations("ORDER_DISPATCH", productIds, { operation_id: String(operationId || "") });
  order = di3GetOrderById(payload.order_id);
  if (String(order.status) !== DI3_ORDER_STATUS.IN_TRANSIT) {
    order = di3WriteOrderStatus_(order, DI3_ORDER_STATUS.IN_TRANSIT, new Date(payload.dispatched_at), operationId,
      "Склад списан по FIFO при отправке заказа");
  } else {
    di3EnsureOrderStatusHistory_(order.order_id, DI3_ORDER_STATUS.NEW, DI3_ORDER_STATUS.IN_TRANSIT,
      order.dispatched_at || new Date(payload.dispatched_at), operationId, "Склад списан по FIFO при отправке заказа");
  }
  // FIFO replay already refreshed snapshots for affected products; rebuild only the register projection.
  di3RefreshOrderWorkspaceProjections({ options: { refreshFifoSnapshots: false } });
  return {
    status: "COMMITTED", order_id: payload.order_id, order_number: payload.order_number,
    movements_created: rows.ledger.length,
    units_dispatched: payload.lines.reduce(function (sum, line) { return sum + line.quantity; }, 0),
    fifo_run_id: fifo.run_id
  };
}

function di3DispatchOrder_(order, effectiveAt, options) {
  options = options || {};
  var allowHistoricalBackdate = options.allowHistoricalBackdate === true;
  var hasExplicitEffectiveAt = effectiveAt !== "" && effectiveAt != null;
  var date = hasExplicitEffectiveAt ? di3ToDate(effectiveAt, "Дата отправки") : new Date();
  if (date.getTime() > Date.now() + 5 * 60 * 1000) throw new Error("Дата отправки не может быть в будущем.");
  var key = "ORDER_DISPATCH:" + order.order_id;

  // The dispatch operation writes the order status before its journal row is
  // marked COMMITTED. A crash in that interval leaves IN_TRANSIT + PREPARED.
  // Recover that immutable operation instead of treating the status as proof
  // that the stock movement was fully committed.
  if (String(order.status) === DI3_ORDER_STATUS.IN_TRANSIT) {
    var inTransitOperation = di3GetOrderOperationByKey_(key);
    if (inTransitOperation) {
      di3AssertNoOtherPendingStockOperations(key);
      var inTransitPayload = di3ReadVerifiedOperationPayload(inTransitOperation);
      if (!hasExplicitEffectiveAt) date = di3ToDate(inTransitPayload.dispatched_at, "Сохранённая дата отправки");
      if (String(inTransitPayload.dispatched_at || "") !== date.toISOString()) {
        throw new Error("Заказ уже отправлен с другим временем. Историческую дату отправки изменить нельзя.");
      }
      if (Boolean(inTransitPayload.historical_mode) !== allowHistoricalBackdate) {
        throw new Error("Режим повторной отправки не совпадает с исходной операцией. Автоматическое продолжение остановлено.");
      }
      if (String(inTransitOperation.values[5]) === "COMMITTED") {
        return { status: "ALREADY_DISPATCHED", order_number: order.order_number };
      }
      if (String(inTransitOperation.values[5]) === "REJECTED") {
        throw new Error("Предыдущая операция отправки отклонена. Проверь журнал Operations.");
      }
      return di3CompleteOrderDispatch_(inTransitOperation, null);
    }
    if (hasExplicitEffectiveAt && order.dispatched_at && di3ToMillis(order.dispatched_at) !== date.getTime()) {
      throw new Error("Заказ уже отправлен с другим временем. Историческую дату отправки изменить нельзя.");
    }
    return { status: "ALREADY_DISPATCHED", order_number: order.order_number };
  }

  if (String(order.status) !== DI3_ORDER_STATUS.NEW) throw new Error("Отправить можно только заказ со статусом «Новый».");
  if (!allowHistoricalBackdate && date.getTime() < di3ToMillis(order.created_at)) {
    throw new Error("Дата отправки не может быть раньше создания заказа.");
  }
  var items = di3GetOrderItems(order.order_id);
  if (!items.length) throw new Error("У заказа нет товарных позиций.");
  di3AssertNoOtherPendingStockOperations(key);
  var existing = di3GetOrderOperationByKey_(key);
  if (existing) {
    var savedPayload = di3ReadVerifiedOperationPayload(existing);
    if (!hasExplicitEffectiveAt) date = di3ToDate(savedPayload.dispatched_at, "Сохранённая дата отправки");
    if (String(savedPayload.dispatched_at || "") !== date.toISOString()) {
      throw new Error("Для этого заказа уже зарегистрирована операция отправки с другим временем. Повтор с изменённой датой запрещён.");
    }
    if (Boolean(savedPayload.historical_mode) !== allowHistoricalBackdate) {
      throw new Error("Режим повторной отправки не совпадает с исходной операцией. Автоматическое продолжение остановлено.");
    }
    if (String(existing.values[5]) === "COMMITTED") return { status: "ALREADY_DISPATCHED", order_number: order.order_number };
    if (String(existing.values[5]) === "REJECTED") throw new Error("Предыдущая операция отправки отклонена. Проверь журнал Operations.");
    return di3CompleteOrderDispatch_(existing, null);
  }
  di3AssertPeriodOpen(date, "Отправка заказа");
  items.forEach(function (item) {
    di3AssertNoBackdatedMovementBeforeReturnedOrder(item.product_id, date, "отправка заказа");
  });
  var payload = di3BuildOrderDispatchPayload_(order, items, date, options);
  di3AssignLedgerSequencesToLines(payload.lines);
  // Preflight before creating the operation record, so insufficient stock does not leave a rejected token.
  var candidate = di3BuildOrderDispatchRows_("PREFLIGHT", payload);
  di3PreflightFifoForProductsScoped(candidate.ledger, candidate.details, [],
    payload.lines.map(function (line) { return line.product_id; }));
  var operation = di3CreateOrderOperation_(key, "ORDER_DISPATCH", order.order_id, payload);
  return di3CompleteOrderDispatch_(operation, payload);
}
function di3GetLotById_(lotId) {
  var match = di3FindRowByColumnValue("StockLots", 0, lotId);
  return match ? match.values : null;
}

/**
 * StockAllocations is the active projection, not a single-run snapshot.
 * Product replays replace the rows for one product, while incremental runs
 * append rows for the products they touched. As a result, valid active rows
 * can legitimately carry different allocation_run_id values.
 *
 * For an order return, the stable relationship is the original dispatch
 * movement_id plus allocation_type=CONSUME. Never scope this lookup to the
 * globally latest FIFO run: an unrelated stock operation may have created it.
 */
function di3SelectOrderDispatchConsumeAllocations_(allocationRows, dispatchMovementIds) {
  var movementIds = Object.create(null);
  (dispatchMovementIds || []).forEach(function (movementId) {
    if (movementId != null && String(movementId) !== "") movementIds[String(movementId)] = true;
  });
  if (!Object.keys(movementIds).length) return [];
  return (allocationRows || []).filter(function (row) {
    return Object.prototype.hasOwnProperty.call(movementIds, String(row[2])) &&
      String(row[5]) === "CONSUME";
  });
}

/** Return the original dispatch allocations for one order line, fail-closed on quantity mismatch. */
function di3GetOrderItemReturnAllocations_(allocations, item) {
  if (!item || !item.dispatch_movement_id) {
    throw new Error("У позиции заказа отсутствует движение первоначального списания.");
  }
  var itemAllocations = (allocations || []).filter(function (row) {
    return String(row[2]) === String(item.dispatch_movement_id);
  });
  var allocatedQty = itemAllocations.reduce(function (sum, row) {
    return sum + Number(row[6] || 0);
  }, 0);
  if (allocatedQty !== Number(item.quantity)) {
    throw new Error("FIFO-распределение позиции «" + item.product_label_snapshot + "» не совпадает с количеством заказа.");
  }
  return itemAllocations;
}

function di3BuildOrderReturnPayload_(order, items, effectiveAt) {
  var dispatchMovementIds = items.map(function (item) { return String(item.dispatch_movement_id || ""); }).filter(Boolean);
  var allocationRows = di3ReadRowsByColumnValues("StockAllocations", 2, dispatchMovementIds)
    .map(function (match) { return match.values; });
  var allocations = di3SelectOrderDispatchConsumeAllocations_(allocationRows, dispatchMovementIds);
  var sourceLotIds = allocations.map(function (row) { return String(row[3]); });
  var lotRows = sourceLotIds.length ? di3ReadRowsByColumnValues("StockLots", 0, sourceLotIds).map(function (match) { return match.values; }) : [];
  var lotsById = {};
  lotRows.forEach(function (row) { lotsById[String(row[0])] = row; });
  var sourceFifoRunIds = [];
  var seenSourceFifoRunIds = Object.create(null);
  allocations.forEach(function (row) {
    var runId = String(row[1] || "");
    if (runId && !seenSourceFifoRunIds[runId]) {
      seenSourceFifoRunIds[runId] = true;
      sourceFifoRunIds.push(runId);
    }
  });
  var recordedAt = new Date();
  var sequence = di3GetNextMovementDisplayCodeSequence_();
  var lines = [];
  items.forEach(function (item) {
    var itemAllocations = di3GetOrderItemReturnAllocations_(allocations, item);
    itemAllocations.forEach(function (allocation, index) {
      var sourceLot = lotsById[String(allocation[3])] || null;
      if (!sourceLot) throw new Error("Не найдена исходная FIFO-партия для возврата.");
      sequence++;
      var costStatus = String(allocation[8]);
      var totalCostMinor = di3MoneyGetAllocationCostMinor(allocation);
      lines.push({
        order_item_id: String(item.order_item_id),
        product_id: String(item.product_id),
        product_label: String(item.product_label_snapshot || ""),
        quantity: Number(allocation[6]),
        unit_cost: costStatus === "UNKNOWN" ? "" : (Number(totalCostMinor) / 100 / Number(allocation[6])),
        total_cost_minor: totalCostMinor == null ? "" : totalCostMinor,
        cost_status: costStatus,
        pack_variant_id: String(sourceLot[5] || ""),
        original_dispatch_movement_id: String(item.dispatch_movement_id),
        source_lot_id: String(allocation[3]),
        movement_id: di3MakeUuid(),
        lot_id: di3MakeUuid(),
        event_key: "ORDER_RETURN:" + order.order_id + ":" + item.order_item_id + ":" + index,
        display_code: "MOV-" + String(sequence).padStart(6, "0")
      });
    });
  });
  if (!lines.length) throw new Error("Не удалось сформировать партии возвращаемого товара.");
  return {
    order_id: String(order.order_id), order_number: String(order.order_number),
    returned_at: effectiveAt.toISOString(), recorded_at: recordedAt.toISOString(),
    // Keep run IDs as provenance only. A single order may reference active
    // allocations produced by more than one incremental FIFO run.
    source_fifo_run_id: sourceFifoRunIds.length === 1 ? sourceFifoRunIds[0] : "",
    source_fifo_run_ids: sourceFifoRunIds,
    lines: lines
  };
}

function di3BuildOrderReturnRows_(operationId, payload) {
  var ledger = [], details = [], lots = [];
  var actor = di3GetOperationInitiatorActor(operationId);
  payload.lines.forEach(function (line) {
    ledger.push([
      line.movement_id, operationId, line.event_key, line.product_id,
      "ORDER_RETURN", payload.order_id, line.quantity,
      new Date(payload.returned_at), new Date(payload.recorded_at), "", "",
      "Фактический возврат заказа " + payload.order_number, di3RequireLedgerSequence(line.ledger_sequence, line.movement_id)
    ]);
    details.push([
      line.movement_id, line.display_code, "IN", "ORDER_RETURN", "", "",
      line.cost_status, line.original_dispatch_movement_id, actor,
      "Возврат исходной FIFO-партии " + line.source_lot_id, "ORDER"
    ]);
    lots.push([
      line.lot_id, line.product_id, line.movement_id, "ORDER_RETURN", payload.order_id,
      line.pack_variant_id, new Date(payload.returned_at), new Date(payload.recorded_at),
      line.quantity, line.unit_cost, line.cost_status, di3GetBaseCurrency(),
      "Возврат заказа " + payload.order_number + "; исходная партия " + line.source_lot_id, "",
      line.total_cost_minor
    ]);
  });
  return { ledger: ledger, details: details, lots: lots };
}

function di3CompleteOrderReturn_(operationRecord, payloadOverride) {
  // payloadOverride is ignored; only the persisted, verified payload is executable.
  return di3ExecutePreparedOperation(operationRecord);
}

function di3ApplyOrderReturnOperation_(operationRecord, payload) {
  var operationId = String(operationRecord.values[0]);
  var order = di3GetOrderById(payload.order_id);
  if (!order) throw new Error("Заказ для восстановления возврата не найден.");
  var built = di3BuildOrderReturnRows_(operationId, payload);
  var productIds = payload.lines.map(function (line) { return line.product_id; });
  var eventKeys = built.ledger.map(function (row) { return String(row[2]); });
  var movementIds = built.ledger.map(function (row) { return String(row[0]); });
  var existingLedger = di3ReadRowsByColumnValues("StockLedger", 2, eventKeys).map(function (match) { return match.values; });
  var existingDetails = di3ReadRowsByColumnValues("StockMovementDetails", 0, movementIds).map(function (match) { return match.values; });
  var existingLots = di3ReadRowsByColumnValues("StockLots", 2, movementIds).map(function (match) { return match.values; });
  var keys = Object.create(null), detailIds = Object.create(null), lotMovementIds = Object.create(null);
  existingLedger.forEach(function (row) { keys[String(row[2])] = true; });
  existingDetails.forEach(function (row) { detailIds[String(row[0])] = true; });
  existingLots.forEach(function (row) { lotMovementIds[String(row[2])] = true; });
  di3PreflightFifoForProductsScoped(built.ledger, built.details, built.lots, productIds);
  di3AppendTableRows("StockLedger", built.ledger.filter(function (row) { return !keys[String(row[2])]; }));
  di3AppendTableRows("StockMovementDetails", built.details.filter(function (row) { return !detailIds[String(row[0])]; }));
  di3AppendTableRows("StockLots", built.lots.filter(function (row) { return !lotMovementIds[String(row[2])]; }));
  var fifo = di3RebuildFifoAllocations("ORDER_RETURN", productIds, { operation_id: String(operationId || "") });
  order = di3GetOrderById(payload.order_id);
  if (String(order.status) !== DI3_ORDER_STATUS.RETURNED) {
    order = di3WriteOrderStatus_(order, DI3_ORDER_STATUS.RETURNED, new Date(payload.returned_at), operationId,
      "Товар физически вернулся; восстановлены исходные FIFO-слои");
  } else {
    di3EnsureOrderStatusHistory_(order.order_id, DI3_ORDER_STATUS.RETURNING, DI3_ORDER_STATUS.RETURNED,
      order.returned_at || new Date(payload.returned_at), operationId, "Товар физически вернулся; восстановлены исходные FIFO-слои");
  }
  // FIFO replay already refreshed snapshots for affected products; rebuild only the register projection.
  di3RefreshOrderWorkspaceProjections({ options: { refreshFifoSnapshots: false } });
  return {
    status: "COMMITTED", order_id: payload.order_id, order_number: payload.order_number,
    return_movements_created: built.ledger.length,
    units_returned: payload.lines.reduce(function (sum, line) { return sum + line.quantity; }, 0),
    fifo_run_id: fifo.run_id
  };
}

function di3ReturnOrder_(order, effectiveAt) {
  if (String(order.status) === DI3_ORDER_STATUS.RETURNED) return { status: "ALREADY_RETURNED", order_number: order.order_number };
  if (String(order.status) !== DI3_ORDER_STATUS.RETURNING) throw new Error("Принять возврат можно только для заказа со статусом «Возвращается».");
  var date = di3ParseSupplyEffectiveDate(effectiveAt, new Date());
  if (date.getTime() > Date.now() + 5 * 60 * 1000) throw new Error("Дата возврата не может быть в будущем.");
  if (date.getTime() < di3ToMillis(order.returning_at)) throw new Error("Дата возврата не может быть раньше даты статуса «Возвращается».");
  var key = "ORDER_RETURN:" + order.order_id;
  di3AssertNoOtherPendingStockOperations(key);
  var existing = di3GetOrderOperationByKey_(key);
  if (existing) {
    if (String(existing.values[5]) === "COMMITTED") return { status: "ALREADY_RETURNED", order_number: order.order_number };
    if (String(existing.values[5]) === "REJECTED") throw new Error("Предыдущая операция возврата отклонена. Проверь журнал Operations.");
    return di3CompleteOrderReturn_(existing, null);
  }
  di3AssertPeriodOpen(date, "Фактический возврат заказа");
  var items = di3GetOrderItems(order.order_id);
  items.forEach(function (item) {
    di3AssertNoBackdatedMovementBeforeReturnedOrder(item.product_id, date, "возврат заказа");
  });
  var payload = di3BuildOrderReturnPayload_(order, items, date);
  di3AssignLedgerSequencesToLines(payload.lines);
  var built = di3BuildOrderReturnRows_("PREFLIGHT", payload);
  di3PreflightFifoForProductsScoped(built.ledger, built.details, built.lots,
    payload.lines.map(function (line) { return line.product_id; }));
  var operation = di3CreateOrderOperation_(key, "ORDER_RETURN", order.order_id, payload);
  return di3CompleteOrderReturn_(operation, payload);
}

function di3CreateHistoricalSale(command) {
  return di3WithLock(function () {
    di3EnsureCoreFoundationSchemas();
    command = command || {};
    if (command.historical_mode !== true) throw new Error("Историческая продажа должна быть создана через отдельный режим.");
    command.__historical_sale_authorized = true;
    var token = String(command.request_token || "").trim();
    if (!token) throw new Error("Не найден токен формы исторической продажи.");
    var dispatchAt = di3ToDate(command.historical_dispatched_at, "Историческая дата отправки");
    var completionAt = di3ToDate(command.historical_completed_at, "Историческая дата завершения");
    if (completionAt.getTime() < dispatchAt.getTime()) throw new Error("Завершение не может быть раньше фактической отправки.");
    if (dispatchAt.getTime() > Date.now() + 5 * 60 * 1000 || completionAt.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new Error("Исторические этапы не могут находиться в будущем.");
    }
    // Reject locked periods before creating an otherwise orphaned historical order draft.
    di3AssertPeriodOpen(dispatchAt, "Историческая отправка");
    di3AssertPeriodOpen(completionAt, "Историческое завершение");
    (command.lines || []).forEach(function (line) {
      di3AssertNoBackdatedMovementBeforeReturnedOrder(String(line.product_id || ""), dispatchAt, "историческая продажа");
    });
    var createResult = di3CreateOrder(command);
    var order = di3GetOrderById(createResult.order_id);
    if (!order) throw new Error("Не удалось восстановить созданный исторический заказ.");
    if (String(order.status) === DI3_ORDER_STATUS.NEW || String(order.status) === DI3_ORDER_STATUS.IN_TRANSIT) {
      // Calling the dispatch workflow for IN_TRANSIT is intentional: it verifies
      // the immutable operation timestamp/mode and resumes PREPARED if a prior
      // execution wrote the status but stopped before committing the operation.
      di3DispatchOrder_(order, dispatchAt, { allowHistoricalBackdate: true });
      order = di3GetOrderById(order.order_id);
    } else if (String(order.status) === DI3_ORDER_STATUS.COMPLETED) {
      if (!order.dispatched_at || di3ToMillis(order.dispatched_at) !== dispatchAt.getTime()) {
        throw new Error("У заказа уже сохранено другое время отправки. Повтор исторической операции остановлен.");
      }
    } else {
      throw new Error("Историческую продажу нельзя продолжить из статуса «" + order.status + "».");
    }
    var dispatchOperation = di3GetOrderOperationByKey_("ORDER_DISPATCH:" + order.order_id);
    if (!dispatchOperation) throw new Error("Для исторической продажи не найдена неизменяемая операция ORDER_DISPATCH.");
    var persistedDispatchPayload = di3ReadVerifiedOperationPayload(dispatchOperation);
    if (String(dispatchOperation.values[5]) !== "COMMITTED" ||
        String(persistedDispatchPayload.dispatched_at || "") !== dispatchAt.toISOString() ||
        persistedDispatchPayload.historical_mode !== true) {
      throw new Error("Историческое списание не подтверждено неизменяемой операцией с точной датой и историческим режимом.");
    }
    var completionAlreadyApplied = String(order.status) === DI3_ORDER_STATUS.COMPLETED;
    if (String(order.status) === DI3_ORDER_STATUS.IN_TRANSIT) {
      di3ChangeOrderNonStockStatus_(order, DI3_ORDER_STATUS.COMPLETED, completionAt);
      order = di3GetOrderById(order.order_id);
    } else if (String(order.status) === DI3_ORDER_STATUS.COMPLETED) {
      if (!order.completed_at || di3ToMillis(order.completed_at) !== completionAt.getTime()) {
        throw new Error("У заказа уже сохранено другое время завершения. Повтор исторической операции остановлен.");
      }
    }
    if (String(order.status) !== DI3_ORDER_STATUS.COMPLETED ||
        di3ToMillis(order.dispatched_at) !== dispatchAt.getTime() ||
        di3ToMillis(order.completed_at) !== completionAt.getTime()) {
      throw new Error("Не удалось подтвердить полный исторический цикл продажи.");
    }
    var committedDispatch = di3GetOrderOperationByKey_("ORDER_DISPATCH:" + order.order_id);
    if (!committedDispatch) throw new Error("Для исторической продажи отсутствует журнал операции FIFO-списания.");
    var committedDispatchPayload = di3ReadVerifiedOperationPayload(committedDispatch);
    if (String(committedDispatchPayload.dispatched_at || "") !== dispatchAt.toISOString() ||
        committedDispatchPayload.historical_mode !== true ||
        String(committedDispatch.values[5]) !== "COMMITTED") {
      throw new Error("Операция FIFO-списания исторической продажи не подтверждена или не совпадает с заданной датой.");
    }
    // Repair the status history if execution stopped after the order row was
    // updated but before its history row was appended.
    di3EnsureOrderStatusHistory_(order.order_id, DI3_ORDER_STATUS.IN_TRANSIT,
      DI3_ORDER_STATUS.COMPLETED, completionAt, "", "Изменение статуса заказа");
    if (completionAlreadyApplied) {
      var recoveryItems = di3GetOrderItems(order.order_id);
      var recoveryProductIds = [];
      var recoveryProductSet = Object.create(null);
      recoveryItems.forEach(function (item) {
        var productId = String(item.product_id || "");
        if (productId && !recoveryProductSet[productId]) {
          recoveryProductSet[productId] = true;
          recoveryProductIds.push(productId);
        }
      });
      if (recoveryProductIds.length) {
        di3RefreshAllOrderFifoSnapshots_("HISTORICAL_SALE_RECOVERY", "", recoveryProductIds);
      }
      di3RefreshOrderWorkspaceProjections({ options: { refreshFifoSnapshots: false } });
    }
    // A retry that finds the immutable completion timestamp already written repairs
    // derived snapshots/register. The first completion path already refreshes them.
    return { status: "HISTORICAL_SALE_COMPLETED", order_id: order.order_id,
      order_number: order.order_number, business_date: di3FormatBusinessDate(order.business_date),
      created_at: order.created_at, dispatched_at: order.dispatched_at, completed_at: order.completed_at };
  });
}

function di3ChangeOrderNonStockStatus_(order, nextStatus, effectiveAt) {
  var previousDates = {
    "Завершен": order.dispatched_at,
    "Возвращается": order.dispatched_at,
    "Отменен": order.created_at
  };
  var date = di3ParseSupplyEffectiveDate(effectiveAt, new Date());
  if (date.getTime() > Date.now() + 5 * 60 * 1000) throw new Error("Дата этапа заказа не может быть в будущем.");
  if (previousDates[nextStatus] && date.getTime() < di3ToMillis(previousDates[nextStatus])) {
    throw new Error("Дата этапа не может быть раньше предыдущего этапа заказа.");
  }
  di3AssertPeriodOpen(date, "Изменение статуса заказа");
  var updated = di3WriteOrderStatus_(order, nextStatus, date, "", "Изменение статуса заказа");
  if (nextStatus === DI3_ORDER_STATUS.COMPLETED) {
    var items = di3GetOrderItems(order.order_id);
    var productIds = [];
    var productSet = Object.create(null);
    items.forEach(function (item) {
      var productId = String(item.product_id || "");
      if (productId && !productSet[productId]) {
        productSet[productId] = true;
        productIds.push(productId);
      }
    });
    if (productIds.length) di3RefreshAllOrderFifoSnapshots_("ORDER_COMPLETED", "", productIds);
  }
  di3RefreshOrderWorkspaceProjections({ options: { refreshFifoSnapshots: false } });
  return { status: "UPDATED", order_number: updated.order_number, old_status: order.status, new_status: nextStatus, effective_at: date };
}

function di3AdvanceOrderStatus(orderNumber, nextStatus, effectiveAt) {
  return di3WithLock(function () {
    di3EnsureCoreFoundationSchemas();
    var order = di3FindOrderByNumber(String(orderNumber || "").trim());
    if (!order) throw new Error("Заказ не найден: " + orderNumber);
    nextStatus = String(nextStatus || "");
    if (String(order.status) === nextStatus) {
      if (nextStatus === DI3_ORDER_STATUS.IN_TRANSIT) {
        var dispatchOperation = di3GetOrderOperationByKey_("ORDER_DISPATCH:" + order.order_id);
        if (di3IsOrderOperationPending_(dispatchOperation)) {
          return di3CompleteOrderDispatch_(dispatchOperation, null);
        }
      }
      if (nextStatus === DI3_ORDER_STATUS.RETURNED) {
        var returnOperation = di3GetOrderOperationByKey_("ORDER_RETURN:" + order.order_id);
        if (di3IsOrderOperationPending_(returnOperation)) {
          return di3CompleteOrderReturn_(returnOperation, null);
        }
      }
      di3EnsureOrderStatusHistoryForCurrentState_(order, nextStatus);
      return { status: "ALREADY_IN_STATUS", order_number: order.order_number, new_status: nextStatus };
    }
    var allowed = DI3_ORDER_ALLOWED_TRANSITIONS[String(order.status)] || [];
    if (allowed.indexOf(nextStatus) === -1) {
      throw new Error("Недопустимый переход статуса заказа: «" + order.status + "» → «" + nextStatus + "»." );
    }
    if (nextStatus === DI3_ORDER_STATUS.IN_TRANSIT) return di3DispatchOrder_(order, effectiveAt);
    if (nextStatus === DI3_ORDER_STATUS.RETURNED) return di3ReturnOrder_(order, effectiveAt);
    return di3ChangeOrderNonStockStatus_(order, nextStatus, effectiveAt);
  });
}

function di3ResolveOrderFifoSnapshotStatus_(bucket) {
  bucket = bucket || {};
  var count = Number(bucket.count) || 0;
  var dispatched = Number(bucket.dispatched) || 0;
  var complete = Number(bucket.complete) || 0;
  if (dispatched <= 0) return "NOT_DISPATCHED";
  // A partially linked dispatch must never be reported as a complete cost.
  if (dispatched !== count) return "PENDING";
  if (complete === dispatched && !bucket.partial && !bucket.unknown) return "COMPLETE";
  if (bucket.partial || (complete > 0 && bucket.unknown)) return "PARTIAL";
  if (bucket.unknown) return "UNKNOWN";
  return "PENDING";
}

function di3NormalizeOrderProjectionRow_(row) {
  return (row || []).map(function (value) {
    if (value instanceof Date) return { __date__: value.toISOString() };
    return value == null ? "" : value;
  });
}

function di3AssertOrderProjectionRowsPersisted_(tableName, keyColumnIndex, expectedRows, label) {
  var rows = expectedRows || [];
  if (!rows.length) return 0;
  var ids = rows.map(function (entry) { return String(entry.values[keyColumnIndex] || ""); });
  if (ids.some(function (id) { return !id; }) || new Set(ids).size !== ids.length) {
    throw new Error((label || tableName) + ": пустой или повторный ключ в ожидаемой проекции.");
  }
  var matches = di3ReadRowsByColumnValues(tableName, keyColumnIndex, ids);
  var actualById = Object.create(null);
  matches.forEach(function (match) {
    var row = match && match.values;
    var id = String(row && row[keyColumnIndex] || "");
    if (!id || actualById[id]) throw new Error((label || tableName) + ": повторная или пустая строка при read-back " + id + ".");
    actualById[id] = row;
  });
  rows.forEach(function (entry) {
    var expected = entry.values;
    var id = String(expected[keyColumnIndex]);
    var actual = actualById[id];
    if (!actual || JSON.stringify(di3NormalizeOrderProjectionRow_(actual)) !==
        JSON.stringify(di3NormalizeOrderProjectionRow_(expected))) {
      throw new Error((label || tableName) + ": не подтверждена сохранённая строка " + id + ". Повторный запуск безопасно продолжит с подтверждённых данных.");
    }
  });
  return rows.length;
}

function di3RefreshAllOrderFifoSnapshots_(reason, fifoRunId, affectedProductIds) {
  var orderSheet = di3GetSpreadsheet().getSheetByName("V3_Orders");
  var itemSheet = di3GetSpreadsheet().getSheetByName("V3_OrderItems");
  if (!orderSheet || !itemSheet || orderSheet.getLastRow() < 2) return { orders: 0, items: 0, snapshots: 0 };

  var affectedProductKeys = [];
  var affectedProductSet = null;
  if (Array.isArray(affectedProductIds) && affectedProductIds.length) {
    affectedProductSet = Object.create(null);
    affectedProductIds.forEach(function (id) {
      var key = String(id == null ? "" : id);
      if (key && !affectedProductSet[key]) {
        affectedProductSet[key] = true;
        affectedProductKeys.push(key);
      }
    });
  }

  var itemMatches;
  var impactedOrderIds = null;
  if (affectedProductSet) {
    // First identify orders touched by the changed products; then load every line
    // of those orders so order-level totals never omit an unaffected line item.
    var changedProductItems = di3ReadRowsByColumnValues("V3_OrderItems", 3, affectedProductKeys);
    impactedOrderIds = Object.create(null);
    changedProductItems.forEach(function (match) {
      var row = match.values;
      var orderId = String(row[1] || "");
      if (orderId && row[11]) impactedOrderIds[orderId] = true;
    });
    var impactedOrderKeys = Object.keys(impactedOrderIds);
    if (!impactedOrderKeys.length) return { orders: 0, items: 0, snapshots: 0 };
    itemMatches = di3ReadRowsByColumnValues("V3_OrderItems", 1, impactedOrderKeys);
  } else {
    itemMatches = di3ReadTableValues("V3_OrderItems").map(function (row, index) {
      return { row_number: index + 2, values: row };
    });
  }
  if (!itemMatches.length) return { orders: 0, items: 0, snapshots: 0 };

  // Affected-product rebuilds only need allocations for dispatch movements in
  // the impacted orders. Full refreshes retain the complete active projection.
  var activeRun, allocationRows;
  if (affectedProductSet) {
    activeRun = di3GetLatestFifoAllocationRun();
    var movementIds = [];
    var movementSet = Object.create(null);
    itemMatches.forEach(function (match) {
      var movementId = String(match.values[11] || "");
      if (movementId && !movementSet[movementId]) {
        movementSet[movementId] = true;
        movementIds.push(movementId);
      }
    });
    allocationRows = movementIds.length ? di3ReadRowsByColumnValues("StockAllocations", 2, movementIds).map(function (match) { return match.values; }) : [];
  } else {
    var active = di3GetActiveRunAllocations();
    activeRun = active.run;
    allocationRows = active.rows;
  }

  var allocationsByMovement = {};
  allocationRows.forEach(function (row) {
    if (String(row[5]) !== "CONSUME") return;
    var id = String(row[2]);
    if (!allocationsByMovement[id]) allocationsByMovement[id] = [];
    allocationsByMovement[id].push(row);
  });

  var itemIds = [];
  var itemIdSet = Object.create(null);
  itemMatches.forEach(function (match) {
    var itemId = String(match.values[0] || "");
    if (itemId && !itemIdSet[itemId]) {
      itemIdSet[itemId] = true;
      itemIds.push(itemId);
    }
  });
  var snapshotMatches = itemIds.length ? di3ReadRowsByColumnValues("OrderCostSnapshots", 2, itemIds) : [];
  var latestSnapshotByItem = {};
  snapshotMatches.forEach(function (match) {
    var row = match.values;
    var itemId = String(row[2] || "");
    if (!itemId) return;
    var current = latestSnapshotByItem[itemId];
    var version = Number(row[3]) || 0;
    if (!current || version > current.version) {
      latestSnapshotByItem[itemId] = {
        version: version, snapshot_id: String(row[0]),
        cost_minor: row[5] === "" || row[5] == null ? null : Number(row[5]),
        cost_status: String(row[6] || "")
      };
    }
  });

  var itemUpdates = [];
  var costsByOrder = {};
  var snapshotsToAppend = [];
  var now = new Date();
  itemMatches.forEach(function (match) {
    var row = match.values;
    var orderId = String(row[1] || "");
    var movementId = String(row[11] || "");
    if (!orderId) return;
    if (!costsByOrder[orderId]) costsByOrder[orderId] = { count: 0, complete: 0, partial: false, unknown: false, total_minor: 0, dispatched: 0 };
    var bucket = costsByOrder[orderId];
    bucket.count++;
    var cost = null, status = "NOT_DISPATCHED";
    if (movementId) {
      bucket.dispatched++;
      var allocs = allocationsByMovement[movementId] || [];
      var qty = 0, unknownQty = 0, totalMinor = 0;
      allocs.forEach(function (allocation) {
        qty += Number(allocation[6]) || 0;
        if (String(allocation[8]) === "UNKNOWN") unknownQty += Number(allocation[6]) || 0;
        else totalMinor += Number(di3MoneyGetAllocationCostMinor(allocation) || 0);
      });
      if (qty === Number(row[5]) && qty > 0) {
        status = unknownQty === 0 ? "COMPLETE" : (unknownQty === qty ? "UNKNOWN" : "PARTIAL");
        cost = unknownQty === 0 ? totalMinor / 100 : "";
      } else {
        status = "PENDING";
      }
    }
    var itemId = String(row[0]);
    var latest = latestSnapshotByItem[itemId] || null;
    var nextMinor = cost === "" || cost == null ? null : di3MoneyToMinorUnits(Number(cost), "Себестоимость заказа", false);
    var snapshotChanged = !latest || latest.cost_status !== status || latest.cost_minor !== nextMinor;
    if (movementId && snapshotChanged) {
      var previousMinor = latest ? latest.cost_minor : null;
      snapshotsToAppend.push([
        di3MakeUuid(), orderId, itemId, latest ? latest.version + 1 : 1,
        String(fifoRunId || (activeRun ? activeRun.run_id : "")),
        nextMinor == null ? "" : nextMinor, status, Number(row[5]), now,
        String(reason || "FIFO_RECALCULATION"), latest ? latest.snapshot_id : "",
        previousMinor == null || nextMinor == null ? "" : nextMinor - previousMinor
      ]);
      latestSnapshotByItem[itemId] = {
        version: latest ? latest.version + 1 : 1,
        snapshot_id: snapshotsToAppend[snapshotsToAppend.length - 1][0],
        cost_minor: nextMinor, cost_status: status
      };
    }
    var values = row.slice();
    values[12] = cost == null ? "" : cost;
    values[13] = status;
    values[15] = now;
    if (String(row[12]) !== String(values[12]) || String(row[13]) !== String(values[13])) {
      itemUpdates.push({ row_number: match.row_number, values: values });
    }
    if (movementId) {
      if (status === "COMPLETE") { bucket.complete++; bucket.total_minor += Number(nextMinor || 0); }
      else if (status === "PARTIAL") bucket.partial = true;
      else bucket.unknown = true;
    }
  });

  // Append immutable cost snapshots before updating the mutable current projections.
  // A partial append is detected here; retry reads the persisted latest versions
  // and appends only the still-missing snapshots.
  if (snapshotsToAppend.length) {
    di3AppendTableRows("OrderCostSnapshots", snapshotsToAppend);
    di3AssertOrderProjectionRowsPersisted_("OrderCostSnapshots", 0, snapshotsToAppend.map(function (row) {
      return { values: row };
    }), "OrderCostSnapshots");
  }
  di3ApplyContiguousRowUpdates("V3_OrderItems", itemUpdates);
  di3AssertOrderProjectionRowsPersisted_("V3_OrderItems", 0, itemUpdates, "V3_OrderItems FIFO cost projection");

  var orderKeys = Object.keys(costsByOrder);
  var orderMatches = affectedProductSet
    ? (orderKeys.length ? di3ReadRowsByColumnValues("V3_Orders", 0, orderKeys) : [])
    : di3ReadTableValues("V3_Orders").map(function (row, index) { return { row_number: index + 2, values: row }; });
  var orderUpdates = [];
  orderMatches.forEach(function (match) {
    var row = match.values;
    var orderId = String(row[0] || "");
    var bucket = costsByOrder[orderId];
    if (!orderId || !bucket) return;
    var status = di3ResolveOrderFifoSnapshotStatus_(bucket);
    var total = "", profit = "";
    if (status === "COMPLETE") total = di3MoneyFromMinorUnits(bucket.total_minor);
    if (String(row[3]) === DI3_ORDER_STATUS.COMPLETED && status === "COMPLETE") {
      var sellerRevenueMinor = di3MoneyToMinorUnits(Number(row[23]), "Выручка продавца", false);
      profit = di3MoneyFromMinorUnits(sellerRevenueMinor - bucket.total_minor);
    }
    var values = row.slice();
    values[12] = total;
    values[13] = status;
    values[14] = profit;
    values[22] = now;
    if (String(row[12]) !== String(values[12]) || String(row[13]) !== String(values[13]) || String(row[14]) !== String(values[14])) {
      orderUpdates.push({ row_number: match.row_number, values: values });
    }
  });
  di3ApplyContiguousRowUpdates("V3_Orders", orderUpdates);
  di3AssertOrderProjectionRowsPersisted_("V3_Orders", 0, orderUpdates, "V3_Orders FIFO financial projection");
  return { orders: orderUpdates.length, items: itemUpdates.length, snapshots: snapshotsToAppend.length };
}

function di3RefreshOrderFifoSnapshots() {
  return di3RefreshAllOrderFifoSnapshots_();
}

function di3RecoverPendingOrderOperations_() {
  var result = di3RecoverPreparedOperations(["ORDER_CREATE", "ORDER_DISPATCH", "ORDER_RETURN"]);
  if (result && Number(result.recovered || 0) > 0 && typeof di3RefreshOrderRegister === "function") {
    di3RefreshOrderWorkspaceProjections({ options: { refreshFifoSnapshots: false } });
  }
  return result;
}

function di3GetOrderFinancialSummary(orderNumber) {
  di3AssertNoPendingStockOperations();
  var order = di3FindOrderByNumber(orderNumber);
  if (!order) throw new Error("Заказ не найден: " + orderNumber);
  return {
    order_number: order.order_number,
    status: order.status,
    goods_amount: order.goods_amount,
    commission_quote_rate: order.commission_rate,
    commission_quote_amount: order.commission_amount,
    discount_amount: order.discount_amount,
    buyer_payable_quote: order.payable_total,
    seller_revenue_estimate: di3OrderRoundMoney(
      Number(order.goods_amount) - Number(order.discount_amount) -
      (String(order.commission_payer || "BUYER") === "SELLER" ? Number(order.commission_amount || 0) : 0)
    ),
    commission_payer: String(order.commission_payer || "BUYER"),
    seller_revenue: order.seller_revenue,
    platform_commission_realized: order.platform_commission_realized,
    buyer_paid_total: order.buyer_paid_total,
    settlement_status: order.settlement_status,
    settlement_finalized_at: order.settlement_finalized_at,
    estimated_fifo_cost_total: order.estimated_fifo_cost_total,
    estimated_fifo_cost_status: order.estimated_fifo_cost_status,
    actual_fifo_cost_total: order.actual_fifo_cost_total,
    actual_fifo_cost_status: order.actual_fifo_cost_status,
    profit_total: order.profit_total
  };
}

// Register order snapshots as a post-replay projection hook.
if (typeof di3RegisterFifoReplayProjectionHook === "function") {
  di3RegisterFifoReplayProjectionHook("ORDER_FIFO_SNAPSHOTS", function (context) {
    context = context || {};
    return di3RefreshAllOrderFifoSnapshots_(
      context.reason,
      context.run_id,
      context.product_ids || []
    );
  });
}
