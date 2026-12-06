/**
 * Deterministic product FIFO valuation projection.
 *
 * Inputs are repository rows supplied by the Application/Infrastructure caller.
 * This module performs no Sheet, Drive, lock, trigger or UI operations.
 */
function di3BuildProductValuation(productId, lotRows, allocationRows) {
  return di3BuildProductValuationDomain_(productId, lotRows, allocationRows);
}

function di3BuildProductValuationDomain_(productId, lotRows, allocationRows) {
  var consumedByLot = {};
  (allocationRows || []).forEach(function (row) {
    if (String(row[4]) !== String(productId)) return;
    var lotId = String(row[3]);
    var amount = Number(row[6]) || 0;
    if (String(row[5]) === "CONSUME") consumedByLot[lotId] = (consumedByLot[lotId] || 0) + amount;
  });
  var totalQuantity = 0, knownQuantity = 0, unknownQuantity = 0, knownValueMinor = 0;
  var lots = [];
  (lotRows || []).forEach(function (row) {
    if (String(row[1]) !== String(productId)) return;
    var original = Number(row[8]) || 0;
    var consumed = consumedByLot[String(row[0])] || 0;
    var derivedRemaining = original - consumed;
    if (derivedRemaining < -1e-9) throw new Error("FIFO-распределения превысили количество партии " + row[0] + ".");
    if (derivedRemaining < 0) derivedRemaining = 0;
    var cachedRemaining = row.length > 13 && row[13] !== "" && row[13] != null ? Number(row[13]) : derivedRemaining;
    if (!Number.isFinite(cachedRemaining) || Math.abs(cachedRemaining - derivedRemaining) > 1e-9) {
      throw new Error("Кэш remaining_quantity партии " + row[0] + " не совпадает с активными FIFO-распределениями. Запусти полный FIFO rebuild.");
    }
    var remaining = cachedRemaining;
    totalQuantity += remaining;
    var costStatus = String(row[10] || "UNKNOWN");
    var unitCost = row[9] === "" || row[9] == null ? null : Number(row[9]);
    var totalCostMinor = di3MoneyGetLotTotalCostMinor(row);
    var remainingCostMinor = costStatus === "UNKNOWN" ? null : di3MoneyGetLotRemainingCostMinor(row, remaining);
    if (costStatus === "UNKNOWN") unknownQuantity += remaining;
    else {
      knownQuantity += remaining;
      knownValueMinor += Number(remainingCostMinor);
    }
    var nextUnitCostMinor = remaining > 0 && costStatus !== "UNKNOWN"
      ? di3MoneyAllocateLotCostMinor(Number(totalCostMinor), original, consumed, 1) : null;
    lots.push({
      lot_id: String(row[0]), source_movement_id: String(row[2]),
      effective_at: row[6], recorded_at: row[7], initial_quantity: original,
      consumed_quantity: consumed, remaining_quantity: remaining,
      unit_cost: unitCost, total_cost_minor: totalCostMinor, remaining_cost_minor: remainingCostMinor,
      next_unit_cost_minor: nextUnitCostMinor, cost_status: costStatus
    });
  });
  lots.sort(function (a, b) {
    var byEffective = di3ToMillis(a.effective_at) - di3ToMillis(b.effective_at);
    if (byEffective) return byEffective;
    var byRecorded = di3ToMillis(a.recorded_at) - di3ToMillis(b.recorded_at);
    if (byRecorded) return byRecorded;
    return a.lot_id.localeCompare(b.lot_id);
  });
  var nextLot = lots.filter(function (lot) { return lot.remaining_quantity > 0; })[0] || null;
  var nextFifoCost = nextLot && nextLot.cost_status !== "UNKNOWN"
    ? di3MoneyFromMinorUnits(Number(nextLot.next_unit_cost_minor || 0)) : null;
  var knownValue = di3MoneyFromMinorUnits(knownValueMinor);
  var averageKnown = knownQuantity > 0 ? knownValue / knownQuantity : null;
  var status = totalQuantity === 0 ? "EMPTY" : (unknownQuantity > 0
    ? (knownQuantity > 0 ? "PARTIAL" : "UNVALUED") : "COMPLETE");
  return {
    product_id: String(productId), total_quantity: totalQuantity,
    known_quantity: knownQuantity, unknown_quantity: unknownQuantity,
    known_inventory_value_minor: knownValueMinor,
    known_inventory_value: knownValue,
    inventory_value: unknownQuantity === 0 ? knownValue : null,
    average_known_unit_cost: averageKnown,
    average_unit_cost: unknownQuantity === 0 && totalQuantity > 0 ? knownValue / totalQuantity : null,
    next_fifo_unit_cost: nextFifoCost,
    next_fifo_cost_status: nextLot ? nextLot.cost_status : "EMPTY",
    next_fifo_lot_id: nextLot ? nextLot.lot_id : null,
    cost_coverage_pct: totalQuantity > 0 ? knownQuantity / totalQuantity * 100 : 100,
    valuation_status: status, lots: lots
  };
}

