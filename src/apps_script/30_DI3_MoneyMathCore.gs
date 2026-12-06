/** Dots Inventory — pure money and FIFO minor-unit primitives. */
var DI3_MONEY_MINOR_UNIT_SCALE = 100;

/** Convert a finite amount to integer minor units using a single rounding rule. */
/** Public cross-module facade for converting decimal amounts to integer minor units. */
function di3MoneyToMinorUnits(value, fieldName, allowNegative) {
  return di3MoneyToMinorUnits_(value, fieldName, allowNegative);
}

function di3MoneyToMinorUnits_(value, fieldName, allowNegative) {
  var amount = Number(value);
  var label = String(fieldName || "Сумма");
  if (!Number.isFinite(amount) || (!allowNegative && amount < 0)) {
    throw new Error(label + (allowNegative ? " должна быть числом." : " должна быть неотрицательным числом."));
  }
  var scaled = amount * DI3_MONEY_MINOR_UNIT_SCALE;
  // Normalize the usual binary floating-point representation noise before
  // applying decimal half-up rounding (e.g. 10.075 * 100 may be 1007.499999…).
  // Keep the exact sign-aware rule for negative values as well; Math.round()
  // alone rounds negative halves toward +Infinity.
  var normalized = Math.abs(scaled) < 1e15 ? Number(scaled.toPrecision(15)) : scaled;
  var magnitude = Math.floor(Math.abs(normalized) + 0.5);
  var minorUnits = normalized < 0 ? -magnitude : magnitude;
  if (!Number.isSafeInteger(minorUnits)) throw new Error(label + " выходит за допустимый денежный диапазон.");
  return minorUnits;
}

/** Convert integer minor units to the current base-currency decimal amount. */

/** Public cross-module facade for converting integer minor units to a decimal amount. */
function di3MoneyFromMinorUnits(minorUnits) {
  return di3MoneyFromMinorUnits_(minorUnits);
}

function di3MoneyFromMinorUnits_(minorUnits) {
  var value = Number(minorUnits);
  if (!Number.isSafeInteger(value)) throw new Error("Денежная сумма в копейках должна быть безопасным целым числом.");
  return value / DI3_MONEY_MINOR_UNIT_SCALE;
}

/** Public cross-module facade for decimal money rounding. */
function di3MoneyRound(value) {
  return di3MoneyRound_(value);
}

/** Round a decimal amount to the base currency's minor-unit precision. */

function di3MoneyRound_(value) {
  return di3MoneyFromMinorUnits_(di3MoneyToMinorUnits_(value, "Сумма", true));
}

/** Money FIFO schema version. Integer minor-unit fields are the financial source of truth. */
var DI3_MONEY_FIFO_SCHEMA_VERSION = "1";

/**
 * Multiply/divide/round non-negative safe integers without an unsafe intermediate product.
 * Preconditions are intentionally narrower than generic mul-div: 0 <= left < denominator,
 * 0 <= right <= denominator. The quotient is therefore bounded by `left`.
 */

function di3MoneyMulDivRoundHalfUpSafe_(left, right, denominator) {
  var a = Number(left), b = Number(right), d = Number(denominator);
  if (!Number.isSafeInteger(a) || a < 0 || !Number.isSafeInteger(b) || b < 0 ||
      !Number.isSafeInteger(d) || d <= 0 || a >= d || b > d) {
    throw new Error("Некорректные параметры точного целочисленного умножения/деления.");
  }
  if (a === 0 || b === 0) return 0;

  // Process multiplier bits while keeping quotient and remainder separately.
  // The remainder is always below d. Compare against (d - remainder) instead
  // of doubling it, and against (d - a) instead of adding a, to avoid overflow.
  var bits = [];
  var remaining = b;
  while (remaining > 0) {
    bits.push(remaining % 2);
    remaining = Math.floor(remaining / 2);
  }
  var quotient = 0;
  var remainder = 0;
  for (var i = bits.length - 1; i >= 0; i--) {
    var carry = 0;
    if (remainder >= d - remainder) {
      remainder = remainder - (d - remainder);
      carry = 1;
    } else {
      remainder = remainder + remainder;
    }
    quotient = quotient * 2 + carry;
    if (bits[i]) {
      if (remainder >= d - a) {
        remainder = remainder - (d - a);
        quotient += 1;
      } else {
        remainder = remainder + a;
      }
    }
  }
  if (remainder >= Math.ceil(d / 2)) quotient += 1;
  if (!Number.isSafeInteger(quotient)) {
    throw new Error("Результат распределения себестоимости выходит за безопасный диапазон.");
  }
  return quotient;
}

/** Round a non-negative rational amount to the nearest integer minor unit (half up). */

/** Public cross-module facade for proportional minor-unit rounding. */
function di3MoneyRoundRatioToInteger(totalMinor, numerator, denominator) {
  return di3MoneyRoundRatioToInteger_(totalMinor, numerator, denominator);
}

function di3MoneyRoundRatioToInteger_(totalMinor, numerator, denominator) {
  var total = Number(totalMinor), part = Number(numerator), whole = Number(denominator);
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(part) ||
      !Number.isSafeInteger(whole) || whole <= 0 || part < 0 || part > whole) {
    throw new Error("Некорректные параметры распределения денежной суммы по количеству.");
  }
  var quotient = Math.floor(total / whole);
  var remainder = total - quotient * whole;
  var base = quotient * part;
  if (!Number.isSafeInteger(base)) {
    throw new Error("Распределение себестоимости выходит за безопасный целочисленный диапазон.");
  }
  var fractional = di3MoneyMulDivRoundHalfUpSafe_(remainder, part, whole);
  var result = base + fractional;
  if (!Number.isSafeInteger(result)) throw new Error("Результат распределения себестоимости выходит за безопасный диапазон.");
  return result;
}

/**
 * Allocate one FIFO chunk from a lot using cumulative proportional rounding.
 * The sum of all chunks consumed from a lot is exactly its total_cost_minor,
 * independent of how consumption is split across movements.
 */

/** Public cross-module facade for cumulative FIFO lot-cost allocation. */
function di3MoneyAllocateLotCostMinor(totalMinor, initialQuantity, consumedBefore, takeQuantity) {
  return di3MoneyAllocateLotCostMinor_(totalMinor, initialQuantity, consumedBefore, takeQuantity);
}

function di3MoneyAllocateLotCostMinor_(totalMinor, initialQuantity, consumedBefore, takeQuantity) {
  var total = Number(totalMinor), initial = Number(initialQuantity);
  var consumed = Number(consumedBefore), take = Number(takeQuantity);
  if (!Number.isSafeInteger(initial) || initial <= 0 || !Number.isSafeInteger(consumed) ||
      !Number.isSafeInteger(take) || consumed < 0 || take <= 0 || consumed + take > initial) {
    throw new Error("Некорректное количество при распределении себестоимости FIFO-партии.");
  }
  var before = di3MoneyRoundRatioToInteger_(total, consumed, initial);
  var after = di3MoneyRoundRatioToInteger_(total, consumed + take, initial);
  return after - before;
}

/** Resolve the exact total cost of a FIFO lot, with a compatibility fallback for pre-migration rows. */

/** Public cross-module facade for resolving a FIFO lot's total cost in minor units. */
function di3MoneyGetLotTotalCostMinor(lotRow) {
  return di3MoneyGetLotTotalCostMinor_(lotRow);
}

function di3MoneyGetLotTotalCostMinor_(lotRow) {
  if (!lotRow) throw new Error("Не передана FIFO-партия для расчёта себестоимости.");
  var status = String(lotRow[10] || "UNKNOWN");
  var quantity = Number(lotRow[8]);
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("Некорректное количество FIFO-партии " + String(lotRow[0] || "") + ".");
  var stored = lotRow.length > 14 ? lotRow[14] : "";
  if (status === "UNKNOWN") {
    if (stored !== "" && stored != null) throw new Error("UNKNOWN-партия " + String(lotRow[0] || "") + " не должна содержать total_cost_minor.");
    return null;
  }
  if (status === "FREE") {
    if (stored !== "" && stored != null && (!Number.isSafeInteger(Number(stored)) || Number(stored) !== 0)) {
      throw new Error("FREE-партия " + String(lotRow[0] || "") + " должна иметь total_cost_minor = 0.");
    }
    return 0;
  }
  if (status !== "KNOWN") throw new Error("Неизвестный статус себестоимости FIFO-партии " + String(lotRow[0] || "") + ".");
  if (stored !== "" && stored != null) {
    var minor = Number(stored);
    if (!Number.isSafeInteger(minor) || minor < 0) throw new Error("Некорректное значение total_cost_minor у партии " + String(lotRow[0] || "") + ".");
    return minor;
  }
  var unitCost = Number(lotRow[9]);
  if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error("Некорректная unit_cost у партии " + String(lotRow[0] || "") + ".");
  return di3MoneyToMinorUnits_(unitCost * quantity, "Полная себестоимость партии", false);
}

/** Resolve the exact cost of a FIFO allocation, preserving UNKNOWN and FREE semantics. */
/** Public cross-module facade for resolving an allocation's cost in minor units. */
function di3MoneyGetAllocationCostMinor(allocationRow) {
  return di3MoneyGetAllocationCostMinor_(allocationRow);
}

function di3MoneyGetAllocationCostMinor_(allocationRow) {
  if (!allocationRow) throw new Error("Не передана строка FIFO-распределения.");
  var status = String(allocationRow[8] || "UNKNOWN");
  var stored = allocationRow.length > 13 ? allocationRow[13] : "";
  if (status === "UNKNOWN") {
    if (stored !== "" && stored != null) throw new Error("UNKNOWN-распределение не должно содержать allocated_cost_minor.");
    return null;
  }
  if (status === "FREE") {
    if (stored !== "" && stored != null && (!Number.isSafeInteger(Number(stored)) || Number(stored) !== 0)) {
      throw new Error("FREE-распределение должно иметь allocated_cost_minor = 0.");
    }
    return 0;
  }
  if (status !== "KNOWN") throw new Error("Неизвестный статус себестоимости FIFO-распределения.");
  if (stored !== "" && stored != null) {
    var value = Number(stored);
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("Некорректное allocated_cost_minor.");
    return value;
  }
  return di3MoneyToMinorUnits_(Number(allocationRow[9]), "Стоимость FIFO-распределения", false);
}

/** Public cross-module facade for resolving remaining FIFO lot cost. */
function di3MoneyGetLotRemainingCostMinor(lotRow, remainingQuantity) {
  return di3MoneyGetLotRemainingCostMinor_(lotRow, remainingQuantity);
}

function di3MoneyGetLotRemainingCostMinor_(lotRow, remainingQuantity) {
  var status = String(lotRow[10] || "UNKNOWN");
  if (status === "UNKNOWN") return null;
  if (status === "FREE") return 0;
  var initial = Number(lotRow[8]);
  var remaining = Number(remainingQuantity);
  if (!Number.isSafeInteger(remaining) || remaining < 0 || remaining > initial) {
    throw new Error("Некорректный остаток для расчёта стоимости партии " + String(lotRow[0] || "") + ".");
  }
  var total = di3MoneyGetLotTotalCostMinor_(lotRow);
  return total - di3MoneyRoundRatioToInteger_(total, initial - remaining, initial);
}
