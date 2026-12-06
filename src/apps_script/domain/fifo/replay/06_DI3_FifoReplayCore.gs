/**
 * Shared deterministic FIFO replay and fingerprint primitives.
 * Keep pure replay planning here; stock persistence and replay orchestration stay in their owning modules.
 */
/** Public cross-module facade for deterministic FIFO event ordering. */
function di3FifoEventCompare(a, b) {
  return di3FifoEventCompare_(a, b);
}

function di3FifoEventCompare_(a, b) {
  var byEffective = di3ToMillis(a.effective_at) - di3ToMillis(b.effective_at);
  if (byEffective) return byEffective;
  var byRecorded = di3ToMillis(a.recorded_at) - di3ToMillis(b.recorded_at);
  if (byRecorded) return byRecorded;
  // A correction replacement inherits the original receipt's FIFO tie-break
  // identity. Its new immutable movement_id must not move it across events
  // sharing the exact same effective_at/recorded_at timestamps.
  var aOrderId = String(a.fifo_order_movement_id || a.movement_id);
  var bOrderId = String(b.fifo_order_movement_id || b.movement_id);
  return aOrderId.localeCompare(bOrderId);
}

/** Keep same-time FIFO layers in their source receipt order after replacement. */
function di3FifoLotCompare_(a, b) {
  var byEffective = di3ToMillis(a.effective_at) - di3ToMillis(b.effective_at);
  if (byEffective) return byEffective;
  var byRecorded = di3ToMillis(a.recorded_at) - di3ToMillis(b.recorded_at);
  if (byRecorded) return byRecorded;
  var aOrderId = String(a.fifo_order_lot_id || a.lot_id);
  var bOrderId = String(b.fifo_order_lot_id || b.lot_id);
  return aOrderId.localeCompare(bOrderId);
}

/** Public cross-module facade for deterministic FIFO replay planning. */
function di3BuildFifoReplayPlan(ledgerRows, detailRows, lotRows, cutoff) {
  return di3BuildFifoReplayPlan_(ledgerRows, detailRows, lotRows, cutoff);
}

function di3BuildFifoReplayPlan_(ledgerRows, detailRows, lotRows, cutoff) {
  var cutoffMillis = cutoff == null ? null : di3ToMillis(cutoff);
  var detailsByMovement = {};
  (detailRows || []).forEach(function (row) {
    var id = String(row[0] || "");
    if (!id) throw new Error("StockMovementDetails содержит запись без movement_id.");
    if (detailsByMovement[id]) throw new Error("StockMovementDetails: дублируется movement_id " + id + ".");
    detailsByMovement[id] = {
      movement_id: id,
      movement_type: String(row[2] || ""),
      reason_code: String(row[3] || ""),
      unit_sale_price: row[4] === "" || row[4] == null ? null : Number(row[4]),
      revenue_amount: row[5] === "" || row[5] == null ? null : Number(row[5]),
      cost_status: String(row[6] || ""),
      reversal_of_movement_id: String(row[7] || ""),
      actor: String(row[8] || ""),
      note: String(row[9] || "")
    };
  });
  var lotsByMovement = {};
  (lotRows || []).forEach(function (row) {
    var movementId = String(row[2] || "");
    if (!movementId) throw new Error("StockLots содержит партию без source_movement_id.");
    if (lotsByMovement[movementId]) throw new Error("Для движения " + movementId + " создано больше одной партии. Пока одна строка прихода создаёт одну FIFO-партию.");
    var lotQuantity = Number(row[8]);
    if (!Number.isInteger(lotQuantity) || lotQuantity <= 0) throw new Error("У партии " + row[0] + " некорректное initial_quantity.");
    var lotCostStatus = String(row[10] || "UNKNOWN");
    if (["KNOWN", "FREE", "UNKNOWN"].indexOf(lotCostStatus) === -1) throw new Error("У партии " + row[0] + " неизвестный cost_status.");
    if (lotCostStatus === "KNOWN" && (row[9] === "" || row[9] == null || !Number.isFinite(Number(row[9])) || Number(row[9]) < 0)) {
      throw new Error("У партии " + row[0] + " некорректная себестоимость.");
    }
    lotsByMovement[movementId] = {
      lot_id: String(row[0] || ""),
      fifo_order_lot_id: String(row._di3FifoOrderLotId || row[0] || ""),
      product_id: String(row[1] || ""),
      source_movement_id: movementId,
      effective_at: row[6],
      recorded_at: row[7],
      initial_quantity: lotQuantity,
      unit_cost: row[9] === "" || row[9] == null ? null : Number(row[9]),
      total_cost_minor: di3MoneyGetLotTotalCostMinor(row),
      consumed_quantity: 0,
      cost_status: lotCostStatus
    };
  });

  var events = [];
  (ledgerRows || []).forEach(function (row, index) {
    var movementId = String(row[0] || "");
    if (!movementId) throw new Error("StockLedger: пустой movement_id в записи " + (index + 2) + ".");
    var productId = String(row[3] || "");
    var delta = Number(row[6]);
    if (!productId || !Number.isFinite(delta) || delta === 0) {
      throw new Error("StockLedger: некорректный товар или quantity_delta в записи " + (index + 2) + ".");
    }
    var detail = detailsByMovement[movementId];
    if (!detail) throw new Error("Для складского движения " + movementId + " отсутствует StockMovementDetails.");
    var effectiveAt = di3ToDate(row[7], "StockLedger.effective_at");
    var recordedAt = di3ToDate(row[8], "StockLedger.recorded_at");
    var effectiveMillis = effectiveAt.getTime();
    if (cutoffMillis !== null && effectiveMillis > cutoffMillis) return;
    var movementType = detail.movement_type;
    if (movementType !== "IN" && movementType !== "OUT") {
      throw new Error("Неизвестный movement_type у движения " + movementId + ".");
    }
    if ((movementType === "IN" && delta <= 0) || (movementType === "OUT" && delta >= 0)) {
      throw new Error("Знак quantity_delta не соответствует типу движения " + movementId + ".");
    }
    var event = {
      movement_id: movementId,
      fifo_order_movement_id: String(row._di3FifoOrderMovementId || movementId),
      product_id: productId,
      movement_type: movementType,
      quantity: Math.abs(delta),
      effective_at: effectiveAt,
      recorded_at: recordedAt,
      reason_code: detail.reason_code,
      row_number: index + 2
    };
    if (movementType === "IN") {
      var lot = lotsByMovement[movementId];
      if (!lot) throw new Error("Для прихода " + movementId + " отсутствует партия StockLots.");
      if (lot.product_id !== productId || lot.initial_quantity !== event.quantity) {
        throw new Error("Данные StockLots не совпадают с движением " + movementId + ".");
      }
      event.lot = lot;
    }
    events.push(event);
  });

  events.sort(di3FifoEventCompare_);

  var availableByProduct = {};
  var allocations = [];
  var movementCosts = {};
  var productsSeen = {};
  events.forEach(function (event) {
    productsSeen[event.product_id] = true;
    if (!availableByProduct[event.product_id]) availableByProduct[event.product_id] = [];
    var availableLots = availableByProduct[event.product_id];
    if (event.movement_type === "IN") {
      availableLots.push({
        lot_id: event.lot.lot_id,
        fifo_order_lot_id: event.lot.fifo_order_lot_id || event.lot.lot_id,
        product_id: event.product_id,
        effective_at: event.lot.effective_at,
        recorded_at: event.lot.recorded_at,
        initial_quantity: event.lot.initial_quantity,
        remaining_quantity: event.lot.initial_quantity,
        unit_cost: event.lot.unit_cost,
        total_cost_minor: event.lot.total_cost_minor,
        consumed_quantity: 0,
        cost_status: event.lot.cost_status
      });
      availableLots.sort(di3FifoLotCompare_);
      return;
    }

    var needed = event.quantity;
    var movementAllocationRows = [];
    var knownQuantity = 0;
    var unknownQuantity = 0;
    var knownCostMinor = 0;
    for (var i = 0; i < availableLots.length && needed > 0; i++) {
      var currentLot = availableLots[i];
      if (currentLot.remaining_quantity <= 0) continue;
      var take = Math.min(needed, currentLot.remaining_quantity);
      var lotStatus = String(currentLot.cost_status || "UNKNOWN");
      if (["KNOWN", "FREE", "UNKNOWN"].indexOf(lotStatus) === -1) {
        throw new Error("У партии " + currentLot.lot_id + " неизвестный cost_status.");
      }
      var unitCost = lotStatus === "UNKNOWN" ? null : Number(currentLot.unit_cost);
      if (lotStatus === "KNOWN" && (!Number.isFinite(unitCost) || unitCost < 0)) {
        throw new Error("У партии " + currentLot.lot_id + " некорректная себестоимость.");
      }
      if (lotStatus === "FREE") unitCost = 0;
      var allocatedCostMinor = lotStatus === "UNKNOWN" ? null : di3MoneyAllocateLotCostMinor(
        Number(currentLot.total_cost_minor), Number(currentLot.initial_quantity),
        Number(currentLot.consumed_quantity), take);
      var allocatedCost = allocatedCostMinor == null ? null : di3MoneyFromMinorUnits(allocatedCostMinor);
      movementAllocationRows.push({
        movement_id: event.movement_id,
        lot_id: currentLot.lot_id,
        product_id: event.product_id,
        allocation_type: "CONSUME",
        quantity: take,
        unit_cost: unitCost,
        cost_status: lotStatus,
        allocated_cost: allocatedCost,
        allocated_cost_minor: allocatedCostMinor,
        effective_at: event.effective_at,
        recorded_at: event.recorded_at
      });
      if (lotStatus === "UNKNOWN") unknownQuantity += take;
      else {
        knownQuantity += take;
        knownCostMinor += allocatedCostMinor;
      }
      currentLot.consumed_quantity += take;
      currentLot.remaining_quantity -= take;
      needed -= take;
    }
    if (needed > 0) {
      throw new Error("Недостаточно остатка для расхода " + event.movement_id + ": не хватает " + needed + " шт. на дату операции.");
    }
    Array.prototype.push.apply(allocations, movementAllocationRows);
    var costStatus = unknownQuantity === 0 ? "COMPLETE" : (knownQuantity === 0 ? "UNKNOWN" : "PARTIAL");
    movementCosts[event.movement_id] = {
      movement_id: event.movement_id,
      quantity: event.quantity,
      known_quantity: knownQuantity,
      unknown_quantity: unknownQuantity,
      known_cost_minor: knownCostMinor,
      known_cost: di3MoneyFromMinorUnits(knownCostMinor),
      total_cost_minor: unknownQuantity === 0 ? knownCostMinor : null,
      total_cost: unknownQuantity === 0 ? di3MoneyFromMinorUnits(knownCostMinor) : null,
      cost_status: costStatus,
      allocation_count: movementAllocationRows.length
    };
  });

  var remainingLots = [];
  Object.keys(availableByProduct).forEach(function (productId) {
    availableByProduct[productId].forEach(function (lot) {
      remainingLots.push(lot);
    });
  });
  return {
    allocations: allocations,
    movement_costs: movementCosts,
    remaining_lots: remainingLots,
    movement_count: events.length,
    product_count: Object.keys(productsSeen).length,
    as_of: cutoffMillis === null ? null : new Date(cutoffMillis)
  };
}

/** Public cross-module facade for the canonical FIFO replay fingerprint. */
function di3BuildFifoFingerprint(value) {
  return di3BuildFifoFingerprint_(value);
}

function di3BuildFifoFingerprint_(value) {
  if (typeof di3BuildManualOperationPayloadHash !== "function") {
    throw new Error("FIFO fingerprint helper is unavailable; load OperationState before replay.");
  }
  return di3BuildManualOperationPayloadHash(value);
}
