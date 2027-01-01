/** Dots Inventory v3 — supply domain, cost allocation and draft repository. */
// Stored values remain stable for compatibility with existing V3_Supplies and status-history rows.
// User-facing labels are normalized separately and may evolve without a data migration.
var DI3_SUPPLY_STATUS = Object.freeze({ CREATED: "Создан", SENT: "Отправлен", AWAITING: "Ожидает получения", RECEIVED: "Доставлен", CANCELLED: "Отменен" });

/** Public cross-module facade for the user-facing supply status label. */
function di3GetSupplyStatusLabel(status) {
  return di3GetSupplyStatusLabel_(status);
}

/** Public cross-module facade for normalizing stored and display supply statuses. */
function di3NormalizeSupplyStatus(status) {
  return di3NormalizeSupplyStatus_(status);
}

function di3GetSupplyStatusLabel_(status) {
  var labels = {
    "Создан": "Оформлена",
    "Создана": "Оформлена",
    "Оформлена": "Оформлена",
    "Отправлен": "Отправлена",
    "Отправлена": "Отправлена",
    "Ожидает получения": "Ожидает получения",
    "Доставлен": "Получена",
    "Доставлена": "Получена",
    "Получена": "Получена",
    "Отменен": "Отменена",
    "Отменена": "Отменена"
  };
  var key = String(status || "").trim();
  return labels[key] || key;
}

/** Normalize legacy/internal and user-facing labels to stable stored status values. */
function di3NormalizeSupplyStatus_(status) {
  var key = String(status || "").trim();
  var label = di3GetSupplyStatusLabel_(key);
  if (label === "Оформлена") return DI3_SUPPLY_STATUS.CREATED;
  if (label === "Отправлена") return DI3_SUPPLY_STATUS.SENT;
  if (label === "Ожидает получения") return DI3_SUPPLY_STATUS.AWAITING;
  if (label === "Получена") return DI3_SUPPLY_STATUS.RECEIVED;
  if (label === "Отменена") return DI3_SUPPLY_STATUS.CANCELLED;
  return key;
}

/** Public cross-module facade for resolving the next supply lifecycle stage. */
function di3GetNextSupplyStageConfig(currentStatus) {
  return di3GetNextSupplyStageConfig_(currentStatus);
}

function di3GetNextSupplyStageConfig_(currentStatus) {
  var status = di3NormalizeSupplyStatus_(currentStatus);
  if (status === DI3_SUPPLY_STATUS.CREATED) {
    return { input_cell: "G5", date_field: "sent_at", next_status: DI3_SUPPLY_STATUS.SENT, label: "Отправлена" };
  }
  if (status === DI3_SUPPLY_STATUS.SENT) {
    return { input_cell: "G6", date_field: "awaiting_at", next_status: DI3_SUPPLY_STATUS.AWAITING, label: "Ожидает получения" };
  }
  if (status === DI3_SUPPLY_STATUS.AWAITING) {
    return { input_cell: "G7", date_field: "received_at", next_status: DI3_SUPPLY_STATUS.RECEIVED, label: "Получена", requires_receipt_confirmation: true };
  }
  return null;
}
var DI3_SUPPLY_FORM_SHEET = "Поставка v3";
var DI3_SUPPLY_FORM = Object.freeze({
  selector: "B2", number: "B3", supplier: "B4", sellerDiscount: "B5",
  partnerDiscount: "B6", shipping: "B7", notes: "B8",
  orderCreatedInStoreDate: "G2", expectedReceivedDate: "G3",
  editSupplyId: "N2", historicalMode: "N3",
  fullEditMode: "N4", fullEditBaselineHash: "N5", fullEditRevisionId: "N6", fullEditRecalculateNumber: "N7",
  formStateBaseline: "N8", pendingSelector: "N9", previousSelector: "N10",
  firstLine: 12, lineCount: 20
});
var DI3_SUPPLY_LINE_COLUMNS = 10;
var DI3_SUPPLY_LINE_HEADERS = [
  "Товар", "Шт. в упаковке", "Упаковок", "Цена закупки за упаковку, ₽",
  "Стоимость товаров, ₽", "Скидка продавца, ₽", "Скидка партнёров, ₽",
  "Доставка, ₽", "Итог за упаковку, ₽", "Получено единиц"
];

function di3RoundMoney_(value) {
  return di3MoneyRound(value);
}

/** Public cross-module facade for non-negative supply currency conversion to minor units. */
function di3ToCents(value, fieldName) {
  return di3ToCents_(value, fieldName);
}

function di3ToCents_(value, fieldName) {
  return di3MoneyToMinorUnits(value, fieldName || "Сумма", false);
}

/** Allocate an amount in integer kopeks using largest-remainder distribution. */
function di3AllocateSupplyAmount_(amount, weights) {
  var amountCents = di3ToCents_(amount, "Распределяемая сумма");
  if (!Array.isArray(weights) || !weights.length) {
    if (amountCents === 0) return [];
    throw new Error("Нельзя распределить сумму без товарных строк.");
  }
  var cleanWeights = weights.map(function (weight) {
    var n = Number(weight);
    if (!Number.isFinite(n) || n < 0) throw new Error("Вес распределения должен быть неотрицательным.");
    return n;
  });
  var totalWeight = cleanWeights.reduce(function (sum, value) { return sum + value; }, 0);
  if (totalWeight <= 0) {
    if (amountCents === 0) return cleanWeights.map(function () { return 0; });
    throw new Error("Невозможно распределить расходы: сумма весов равна нулю.");
  }
  var shares = cleanWeights.map(function (weight, index) {
    var exact = amountCents * weight / totalWeight;
    var floor = Math.floor(exact);
    return { index: index, cents: floor, remainder: exact - floor };
  });
  var assigned = shares.reduce(function (sum, share) { return sum + share.cents; }, 0);
  var remainderCents = amountCents - assigned;
  shares.slice().sort(function (a, b) {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.index - b.index;
  }).slice(0, remainderCents).forEach(function (share) {
    shares[share.index].cents += 1;
  });
  shares.sort(function (a, b) { return a.index - b.index; });
  return shares.map(function (share) { return share.cents / 100; });
}

/** Allocate an amount without allowing any line to receive more discount than its base. */
function di3AllocateSupplyAmountWithCaps_(amount, weights, capacityAmounts) {
  var targetCents = di3ToCents_(amount, "Распределяемая сумма");
  if (!Array.isArray(weights) || !Array.isArray(capacityAmounts) || weights.length !== capacityAmounts.length) {
    throw new Error("Для распределения со связанными лимитами нужны одинаковые массивы весов и лимитов.");
  }
  var capacities = capacityAmounts.map(function (value) { return di3ToCents_(value, "Лимит распределения"); });
  var totalCapacity = capacities.reduce(function (sum, value) { return sum + value; }, 0);
  if (targetCents > totalCapacity) throw new Error("Распределяемая скидка превышает стоимость товаров.");
  var allocated = capacities.map(function () { return 0; });
  var remaining = targetCents;
  while (remaining > 0) {
    var active = [];
    var totalWeight = 0;
    capacities.forEach(function (capacity, index) {
      if (capacity - allocated[index] <= 0) return;
      var weight = Math.max(0, Number(weights[index]) || 0);
      active.push({ index: index, weight: weight, capacity: capacity - allocated[index] });
      totalWeight += weight;
    });
    if (!active.length) throw new Error("Не удалось распределить скидку в пределах стоимости строк.");
    if (totalWeight <= 0) {
      active.forEach(function (item) { item.weight = item.capacity; });
      totalWeight = active.reduce(function (sum, item) { return sum + item.weight; }, 0);
    }
    var candidates = active.map(function (item) {
      var exact = remaining * item.weight / totalWeight;
      var floor = Math.min(item.capacity, Math.floor(exact));
      return { index: item.index, capacity: item.capacity, assigned: floor, remainder: exact - Math.floor(exact) };
    });
    var assignedThisRound = 0;
    candidates.forEach(function (candidate) {
      allocated[candidate.index] += candidate.assigned;
      assignedThisRound += candidate.assigned;
    });
    remaining -= assignedThisRound;
    if (remaining <= 0) break;
    var order = candidates.filter(function (candidate) { return candidate.capacity - candidate.assigned > 0; })
      .sort(function (a, b) {
        if (b.remainder !== a.remainder) return b.remainder - a.remainder;
        return a.index - b.index;
      });
    var centsAdded = 0;
    for (var i = 0; i < order.length && remaining > 0; i++) {
      if (capacities[order[i].index] - allocated[order[i].index] <= 0) continue;
      allocated[order[i].index] += 1;
      remaining -= 1;
      centsAdded += 1;
    }
    if (assignedThisRound === 0 && centsAdded === 0) throw new Error("Не удалось распределить остаток округления скидки.");
  }
  return allocated.map(function (cents) { return cents / 100; });
}

/** Pure financial calculation for one draft. Input lines are already normalized. */
/** Public cross-module facade for normalized supply financial planning. */
function di3BuildSupplyFinancialPlan(input) {
  return di3BuildSupplyFinancialPlan_(input);
}

function di3BuildSupplyFinancialPlan_(input) {
  input = input || {};
  var lines = Array.isArray(input.lines) ? input.lines : [];
  if (!lines.length) throw new Error("Нельзя сохранить поставку без товарных позиций.");
  var seen = {};
  var normalized = lines.map(function (line, index) {
    var productId = String(line.product_id || "");
    var packVariantId = String(line.pack_variant_id || "");
    var units = Number(line.units_per_pack);
    var packs = Number(line.packs);
    var price = Number(line.purchase_price_per_pack);
    if (line.purchase_price_per_pack === "" || line.purchase_price_per_pack === null || line.purchase_price_per_pack === undefined) {
      throw new Error("Позиция " + (index + 1) + ": укажи закупочную цену за упаковку (0 допустимо только для бесплатного товара).");
    }
    if (!productId || !packVariantId) throw new Error("Позиция " + (index + 1) + ": не выбран товар или фасовка.");
    if (!Number.isInteger(units) || units <= 0) throw new Error("Позиция " + (index + 1) + ": фасовка должна быть положительным целым числом.");
    if (!Number.isInteger(packs) || packs <= 0) throw new Error("Позиция " + (index + 1) + ": количество упаковок должно быть положительным целым числом.");
    if (!Number.isFinite(price) || price < 0) throw new Error("Позиция " + (index + 1) + ": цена упаковки должна быть неотрицательной.");
    var key = productId + "\u001f" + packVariantId;
    if (seen[key] !== undefined) throw new Error("Позиции " + (seen[key] + 1) + " и " + (index + 1) + " повторяют товар и фасовку.");
    seen[key] = index;
    var base = di3RoundMoney_(packs * di3RoundMoney_(price));
    return {
      product_id: productId, pack_variant_id: packVariantId, units_per_pack: units,
      packs: packs, purchase_price_per_pack: di3RoundMoney_(price),
      base_line_amount: base, received_units: packs * units
    };
  });
  var goodsCents = normalized.reduce(function (sum, line) { return sum + di3ToCents_(line.base_line_amount); }, 0);
  var sellerCents = di3ToCents_(input.seller_discount_amount || 0, "Скидка продавца");
  var partnerCents = di3ToCents_(input.partner_discount_amount || 0, "Скидка партнёров");
  var shippingCents = di3ToCents_(input.shipping_amount || 0, "Доставка");
  if (sellerCents + partnerCents > goodsCents) {
    throw new Error("Сумма скидок не может превышать исходную стоимость товаров.");
  }
  var weights = normalized.map(function (line) { return di3ToCents_(line.base_line_amount); });
  if (weights.reduce(function (sum, n) { return sum + n; }, 0) === 0) {
    weights = normalized.map(function (line) { return line.received_units; });
  }
  var capacities = normalized.map(function (line) { return line.base_line_amount; });
  var sellerAlloc = di3AllocateSupplyAmountWithCaps_(sellerCents / 100, weights, capacities);
  var remainingCapacity = capacities.map(function (value, index) {
    return di3RoundMoney_(value - sellerAlloc[index]);
  });
  var partnerAlloc = di3AllocateSupplyAmountWithCaps_(partnerCents / 100, weights, remainingCapacity);
  var shippingAlloc = di3AllocateSupplyAmount_(shippingCents / 100, weights);
  normalized = normalized.map(function (line, index) {
    var finalLineCents = di3ToCents_(line.base_line_amount) - di3ToCents_(sellerAlloc[index]) -
      di3ToCents_(partnerAlloc[index]) + di3ToCents_(shippingAlloc[index]);
    if (finalLineCents < 0) throw new Error("После распределения расходов стоимость позиции не может быть отрицательной.");
    var finalLineAmount = finalLineCents / 100;
    return Object.assign({}, line, {
      allocated_seller_discount: sellerAlloc[index],
      allocated_partner_discount: partnerAlloc[index],
      allocated_shipping: shippingAlloc[index],
      final_line_amount: finalLineAmount,
      final_pack_cost: line.packs ? finalLineAmount / line.packs : 0,
      unit_cost: line.received_units ? finalLineAmount / line.received_units : 0
    });
  });
  var goodsAmount = goodsCents / 100;
  var discounts = (sellerCents + partnerCents) / 100;
  var shipping = shippingCents / 100;
  return {
    lines: normalized,
    goods_amount: goodsAmount,
    seller_discount_amount: sellerCents / 100,
    partner_discount_amount: partnerCents / 100,
    discount_total: discounts,
    shipping_amount: shipping,
    final_amount: goodsAmount - discounts + shipping,
    currency: typeof di3GetBaseCurrency === "function" ? di3GetBaseCurrency() : "RUB"
  };
}

function di3GetProductFormOptionIndex_(skipPublicCodeEnsure) {
  if (skipPublicCodeEnsure !== true) di3EnsureProductPublicCodes();
  // Load the catalogue once. Active products feed the selector; byId retains
  // inactive products so an existing historical supply still renders its label.
  var allProducts = di3ListAllProductsForWarehouse();
  var products = allProducts.filter(function (product) {
    return product.active !== false && String(product.active).toLowerCase() !== "false";
  });
  var codes = di3GetProductPublicCodeMap();
  var byLabel = {};
  var byId = Object.create(null);
  allProducts.forEach(function (product) { byId[String(product.product_id)] = product; });
  products.forEach(function (product) {
    byLabel[di3GetProductOptionLabelWithMap(product, codes)] = product;
  });
  return { products: products, byId: byId, codes: codes, byLabel: byLabel, options: Object.keys(byLabel).sort() };
}

/**
 * Load the supply form/catalogue repositories once for a single validation +
 * materialization transaction. The snapshot is operation-local and must not
 * be persisted or reused across separate executions.
 */
/** Public cross-module facade for an operation-local supply form/catalogue snapshot. */
function di3LoadSupplyFormLineSnapshot(readOnlyCatalog) {
  return di3LoadSupplyFormLineSnapshot_(readOnlyCatalog);
}

function di3LoadSupplyFormLineSnapshot_(readOnlyCatalog) {
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  return {
    values: sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 4).getValues(),
    products: di3GetProductFormOptionIndex_(readOnlyCatalog === true),
    variants: di3LoadPackVariantIndex()
  };
}

/** Build supply-form rows from one preloaded product index (no per-line repository reads). */
function di3BuildSupplyLoadedLineRows_(items, productIndex) {
  productIndex = productIndex || {};
  var productsById = productIndex.byId || Object.create(null);
  var codes = productIndex.codes || {};
  return (items || []).map(function (item) {
    var product = productsById[String(item.product_id)] || null;
    var label = product
      ? di3GetProductOptionLabelWithMap(product, codes)
      : (item.product_label_snapshot || "Неизвестный товар");
    return [label, item.units_per_pack, item.packs, item.purchase_price_per_pack];
  });
}

/** Parse a date-only input into a stable local calendar date (stored at noon). */
/** Public cross-module facade for local calendar-date parsing. */
function di3ParseSupplyCalendarDate(value, fieldName) {
  return di3ParseSupplyCalendarDate_(value, fieldName);
}

function di3ParseSupplyCalendarDate_(value, fieldName) {
  if (value === "" || value === null || value === undefined) return null;
  var date = null;
  if (value instanceof Date) {
    if (isNaN(value.getTime())) throw new Error((fieldName || "Дата") + ": некорректная дата.");
    date = new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0, 0);
  } else if (typeof value === "string") {
    var text = value.trim();
    var dmy = text.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/);
    var iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var year, month, day;
    if (dmy) { day = Number(dmy[1]); month = Number(dmy[2]); year = Number(dmy[3]); }
    else if (iso) { year = Number(iso[1]); month = Number(iso[2]); day = Number(iso[3]); }
    else throw new Error((fieldName || "Дата") + ": используй формат ДД.ММ.ГГГГ.");
    date = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      throw new Error((fieldName || "Дата") + ": такой календарной даты не существует.");
    }
  } else {
    throw new Error((fieldName || "Дата") + ": ожидается дата, а не число или произвольный текст.");
  }
  return date;
}

/**
 * Sort supplies by the date the order was created in the store, not by the
 * automatic system-record timestamp. Undated legacy records stay at the end;
 * system created_at is only a tie-breaker for equal/missing order dates.
 */
/** Public cross-module facade for the supply register's stable chronology comparator. */
function di3CompareSupplyOrderChronology(aOrderDate, aSystemCreatedAt, aNumber, bOrderDate, bSystemCreatedAt, bNumber) {
  return di3CompareSupplyOrderChronology_(aOrderDate, aSystemCreatedAt, aNumber, bOrderDate, bSystemCreatedAt, bNumber);
}

function di3CompareSupplyOrderChronology_(aOrderDate, aSystemCreatedAt, aNumber, bOrderDate, bSystemCreatedAt, bNumber) {
  var aOrderMs = aOrderDate ? di3ToMillis(aOrderDate) : 0;
  var bOrderMs = bOrderDate ? di3ToMillis(bOrderDate) : 0;
  if (aOrderMs !== bOrderMs) {
    if (!aOrderMs) return 1;
    if (!bOrderMs) return -1;
    return bOrderMs - aOrderMs; // newest store order first
  }
  var aSystemMs = aSystemCreatedAt ? di3ToMillis(aSystemCreatedAt) : 0;
  var bSystemMs = bSystemCreatedAt ? di3ToMillis(bSystemCreatedAt) : 0;
  if (aSystemMs !== bSystemMs) return bSystemMs - aSystemMs;
  return String(bNumber || "").localeCompare(String(aNumber || ""));
}

/** Public cross-module facade for supply planning-date validation. */
function di3ValidateSupplyPlanningDates(orderCreatedInStoreDate, expectedReceivedDate) {
  return di3ValidateSupplyPlanningDates_(orderCreatedInStoreDate, expectedReceivedDate);
}

function di3ValidateSupplyPlanningDates_(orderCreatedInStoreDate, expectedReceivedDate) {
  var today = di3ParseSupplyCalendarDate_(new Date(), "Сегодня");
  if (orderCreatedInStoreDate && orderCreatedInStoreDate.getTime() > today.getTime()) {
    throw new Error("Дата создания заказа в магазине не может быть в будущем.");
  }
  if (orderCreatedInStoreDate && expectedReceivedDate && expectedReceivedDate.getTime() < orderCreatedInStoreDate.getTime()) {
    throw new Error("Ожидаемая дата прибытия не может быть раньше даты создания заказа в магазине.");
  }
  return true;
}

/**
 * Refreshes the factual date panel. G4 is always system-generated. G5:G7 show
 * persisted timestamps, while only the next stage's cell is enabled for input.
 * When saving a draft, preserve the one pending next-stage value typed by the user.
 */
/** Public cross-module facade for reading the supply stage date/time input cells. */
function di3ReadSupplyStageDateTime(sheet, dateCell, label, optional) {
  return di3ReadSupplyStageDateTime_(sheet, dateCell, label, optional);
}

function di3ReadSupplyStageDateTime_(sheet, dateCell, label, optional) {
  sheet = sheet || di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var dateValue = sheet.getRange(dateCell).getValue();
  var rowNumber = String(dateCell).replace(/^[A-Z]+/, "");
  var timeValue = sheet.getRange("H" + rowNumber).getDisplayValue();
  if ((dateValue === "" || dateValue == null) && !String(timeValue || "").trim() && optional === true) return null;
  return di3BuildEffectiveDateTime(dateValue, timeValue, label);
}

/** G4 is system time; G5:G7 are date-picker values and H5:H7 are mandatory HH:mm inputs. */
/** Public cross-module facade for the supply date/time panel projection. */
function di3RefreshSupplyDatePanel(supply, options) {
  return di3RefreshSupplyDatePanel_(supply, options);
}

function di3RefreshSupplyDatePanel_(supply, options) {
  options = options || {};
  var sheet = di3GetSpreadsheet().getSheetByName(DI3_SUPPLY_FORM_SHEET);
  if (!sheet) return { refreshed: false, reason: "SHEET_MISSING" };
  var historicalMode = String(sheet.getRange(DI3_SUPPLY_FORM.historicalMode).getValue() || "") === "HISTORICAL_CREATE";
  var fullEditMode = String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT";
  var previousDates = sheet.getRange("G5:G7").getValues().map(function (row) { return row[0]; });
  var previousTimes = sheet.getRange("H5:H7").getDisplayValues().map(function (row) { return String(row[0] || ""); });
  var nextStage = supply && typeof di3GetNextSupplyStageConfig_ === "function"
    ? di3GetNextSupplyStageConfig_(supply.status) : null;
  var values = supply
    ? [supply.created_at || "", supply.sent_at || "", supply.awaiting_at || "", supply.received_at || ""]
    : ["", "", "", ""];
  var dateValues = ["", "", ""], timeValues = ["", "", ""];
  for (var i = 0; i < 3; i++) {
    if (values[i + 1]) {
      var parts = di3SplitEffectiveDateTime(values[i + 1], "Сохранённый этап поставки");
      dateValues[i] = parts.date; timeValues[i] = parts.time;
    } else if (historicalMode || fullEditMode ||
        (options.preservePendingInput === true && nextStage && nextStage.input_cell === ("G" + (i + 5)))) {
      dateValues[i] = previousDates[i] || "";
      timeValues[i] = previousTimes[i] || "";
    }
  }
  // The previous render may have installed blocked validations on completed
  // stages. Clear them before restoring persisted dates/times; the state
  // machine below reapplies the correct editable/blocked rules afterwards.
  // Otherwise setValues() can reject even the already-saved H5:H7 values
  // when the form is refreshed after a successful receipt.
  sheet.getRange("G5:H7").clearDataValidations();
  sheet.getRange("G4").setValue(values[0] || "").setNumberFormat("dd.mm.yyyy hh:mm");
  sheet.getRange("G5:G7").setValues(dateValues.map(function (value) { return [value]; })).setNumberFormat("dd.mm.yyyy");
  sheet.getRange("H5:H7").setValues(timeValues.map(function (value) { return [value]; })).setNumberFormat("@");
  di3ApplySupplyStageInputState_(sheet, supply, nextStage);
  return {
    refreshed: true,
    supply_number: supply ? String(supply.supply_number || "") : "",
    next_input_cell: (historicalMode || fullEditMode) ? "G5:H7" : (nextStage ? nextStage.input_cell + ":H" + nextStage.input_cell.substring(1) : ""),
    mode: historicalMode ? "HISTORICAL_CREATE" : (fullEditMode ? "FULL_EDIT" : "STANDARD")
  };
}

/** Public presentation contract for applying supply-stage input availability and formatting. */
function di3ApplySupplyStageInputState(sheet, supply, nextStage) {
  return di3ApplySupplyStageInputState_(sheet, supply, nextStage);
}

function di3ApplySupplyStageInputState_(sheet, supply, nextStage) {
  var inputs = [
    { cell: "G5", field: "sent_at", label: "отправки" },
    { cell: "G6", field: "awaiting_at", label: "этапа «Ожидает получения»" },
    { cell: "G7", field: "received_at", label: "фактического получения" }
  ];
  var validation = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build();
  var blockedValidation = SpreadsheetApp.newDataValidation().requireFormulaSatisfied("=FALSE").setAllowInvalid(false).build();
  var historicalMode = String(sheet.getRange(DI3_SUPPLY_FORM.historicalMode).getValue() || "") === "HISTORICAL_CREATE";
  var fullEditMode = String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT";
  inputs.forEach(function (item) {
    var rowNumber = item.cell.substring(1);
    var dateCell = sheet.getRange(item.cell);
    var timeCell = sheet.getRange("H" + rowNumber);
    var editable = historicalMode || fullEditMode || !!(nextStage && nextStage.input_cell === item.cell);
    dateCell.setDataValidation(editable ? validation : blockedValidation);
    if (editable) timeCell.clearDataValidations(); else timeCell.setDataValidation(blockedValidation);
    timeCell.setNumberFormat("@");
    sheet.getRange("G" + rowNumber + ":H" + rowNumber)
      .setBackground(editable ? "#FFF7E6" : "#F1F5F9")
      .setFontColor(editable ? "#1F2937" : "#64748B");
    dateCell.setNote(editable
      ? "Введи календарную дату " + item.label + ". Время укажи отдельно в H" + rowNumber + " в формате HH:mm."
      : (supply && supply[item.field] ? "Сохранённая дата этапа. Поле доступно только для просмотра." : "Поле пока недоступно. Сначала заверши предыдущий этап поставки."));
    timeCell.setNote(editable
      ? "Обязательное фактическое время " + item.label + " в формате HH:mm (24 часа)."
      : "Время сохранённого этапа или заблокированное поле.");
  });
}

function di3EnsureSupplyDatePanelLayout_(sheet) {
  var labels = [
    "Дата создания заказа в магазине", "Ожидаемая дата прибытия", "Запись создана в системе",
    "Отправлена", "Ожидает получения", "Получена"
  ];
  var previousLabels = [
    "Дата заказа у продавца", "Ожидаемая дата получения", "Создана в системе",
    "Отправлена", "Готова к получению", "Фактически получена"
  ];
  var existingLabels = sheet.getRange("D2:D7").getDisplayValues().map(function (row) { return String(row[0] || "").trim(); });
  var knownNote = "G2 — дата заказа в магазине; G3 — плановая дата прибытия; G4 — системное время записи. Для фактических этапов укажи дату в G5:G7 и отдельное время HH:mm в H5:H7. G7 запускает фактическую приёмку и создание складских движений.";
  var previousKnownNote = "G2 — дата заказа в магазине; G3 — плановая дата прибытия; G4 — системная дата записи. Вводи фактические даты по очереди в доступное поле G5, G6 или G7 и выполняй «Поставки» → «Применить следующий этап из формы». G7 запускает фактическую приёмку и создание складских движений.";
  var previousNote = "Плановые даты можно менять в черновике; фактические даты фиксируются при смене статуса.";
  var previousOrderDateSemanticsNote = "Дата создания заказа в магазине определяет сортировку. Запись в системе и фактические этапы фиксируются автоматически; ожидаемая дата — плановая.";
  var existingNote = String(sheet.getRange("D8").getDisplayValue() || "").trim();
  var labelsCompatible = existingLabels.every(function (value, index) {
    return !value || value === labels[index] || value === previousLabels[index];
  });
  var panelValues = sheet.getRange("D2:J8").getValues();
  var unexpectedContent = false;
  panelValues.forEach(function (row, rowIndex) {
    row.forEach(function (value, columnIndex) {
      if (value === "" || value == null) return;
      var isLabel = columnIndex === 0 && rowIndex < 6;
      var isNote = columnIndex === 0 && rowIndex === 6;
      var isDateValue = columnIndex === 3 && rowIndex < 6;
      var isTimeValue = columnIndex === 4 && rowIndex >= 3 && rowIndex <= 5;
      if (!isLabel && !isNote && !isDateValue && !isTimeValue) unexpectedContent = true;
    });
  });
  if (!labelsCompatible || (existingNote && existingNote !== knownNote && existingNote !== previousNote &&
      existingNote !== previousOrderDateSemanticsNote && existingNote !== previousKnownNote &&
      existingNote.indexOf("Вводи фактические даты по очереди") !== 0) || unexpectedContent) {
    throw new Error("Область D2:J8 листа «Поставка v3» содержит неизвестную структуру или данные. Размещение панели дат остановлено без перезаписи.");
  }
  // Upgrade legacy combined timestamps without inventing midnight precision.
  var legacyDates = sheet.getRange("G5:G7").getValues().map(function (row) { return row[0]; });
  var legacyTimes = sheet.getRange("H5:H7").getDisplayValues().map(function (row) { return String(row[0] || "").trim(); });
  var migratedDates = [], migratedTimes = [];
  legacyDates.forEach(function (value, index) {
    if (value === "" || value == null) {
      migratedDates.push([""]); migratedTimes.push([legacyTimes[index] || ""]); return;
    }
    if (!(value instanceof Date) || isNaN(value.getTime())) {
      throw new Error("Поле G" + (index + 5) + " содержит некорректную старую дату. Исправь её вручную до обновления панели.");
    }
    var parts = di3SplitEffectiveDateTime(value, "Старый этап поставки");
    migratedDates.push([parts.date]);
    migratedTimes.push([legacyTimes[index] || (parts.time === "00:00" ? "" : parts.time)]);
  });
  [["D2:F2", "G2:J2"], ["D3:F3", "G3:J3"], ["D4:F4", "G4:J4"],
    ["D5:F5", "G5:J5"], ["D6:F6", "G6:J6"], ["D7:F7", "G7:J7"]].forEach(function (pair) {
    sheet.getRange(pair[0]).breakApart().merge();
    sheet.getRange(pair[1]).breakApart();
  });
  sheet.getRange("D2:D7").setValues(labels.map(function (label) { return [label]; }));
  sheet.getRange("G5:G7").setValues(migratedDates);
  sheet.getRange("H5:H7").setValues(migratedTimes);
  sheet.getRange("D8:J8").breakApart().merge();
  sheet.getRange("D8").setValue(knownNote);
  sheet.getRange("D2:F7").setBackground("#EEF2F7").setFontWeight("bold");
  sheet.getRange("G2:J3").setBackground("#FFFFFF");
  sheet.getRange("G4:J4").setBackground("#F1F5F9").setFontColor("#475569");
  sheet.getRange("G5:H7").setBackground("#F1F5F9").setFontColor("#64748B");
  sheet.getRange("D8:J8").setBackground("#F8FAFC").setFontColor("#64748B");
  var dateValidation = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build();
  sheet.getRange("G2:G3").setDataValidation(dateValidation).setNumberFormat("dd.mm.yyyy");
  sheet.getRange("G4").setNumberFormat("dd.mm.yyyy hh:mm");
  sheet.getRange("G5:G7").setDataValidation(dateValidation).setNumberFormat("dd.mm.yyyy");
  sheet.getRange("H5:H7").setNumberFormat("@");
  sheet.getRange("G5").setNote("Календарная дата фактической отправки. Время обязательно укажи отдельно в H5.");
  sheet.getRange("G6").setNote("Календарная дата фактического этапа «Ожидает получения». Время обязательно укажи отдельно в H6.");
  sheet.getRange("G7").setNote("Календарная дата фактического получения. Время обязательно укажи отдельно в H7.");
  ["H5", "H6", "H7"].forEach(function (cell) {
    sheet.getRange(cell).setNote("Обязательное местное время в формате HH:mm (24 часа).");
  });
  sheet.setColumnWidth(8, 110);
  sheet.setRowHeights(2, 6, 28);
  sheet.setRowHeight(8, 28);
  if (!sheet.getRange("G2").getValue() && !sheet.getRange("B3").getValue()) {
    sheet.getRange("G2").setValue(di3ParseSupplyCalendarDate_(new Date(), "Дата создания заказа в магазине"));
  }
  return { status: "READY", planned_date_cells: ["G2", "G3"], system_date_cell: "G4", stage_input_pairs: [["G5", "H5"], ["G6", "H6"], ["G7", "H7"]] };
}

function di3SupplyNumberPrefixForDate_(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) {
    throw new Error("Для формирования номера поставки укажи корректную дату заказа в магазине (G2).");
  }
  var tz = di3GetConfiguredTimeZone();
  var yy = Utilities.formatDate(date, tz, "yy");
  var month = Number(Utilities.formatDate(date, tz, "M"));
  var dd = Utilities.formatDate(date, tz, "dd");
  var monthCodes = di3GetDocumentMonthCodes();
  var code = monthCodes[month - 1];
  return yy + code + dd;
}

function di3GetSupplyNumberCandidate_(date) {
  var prefix = di3SupplyNumberPrefixForDate_(date);
  var supplyNumbers = di3ReadTableColumnValues("V3_Supplies", 1);
  var maxSequence = 0;
  supplyNumbers.forEach(function (value) {
    var number = String(value || "");
    if (number.indexOf(prefix) !== 0) return;
    var suffix = number.slice(prefix.length);
    if (/^\d+$/.test(suffix)) maxSequence = Math.max(maxSequence, Number(suffix));
  });
  var props = PropertiesService.getScriptProperties();
  var propertyKey = "DI3_SUPPLY_SEQUENCE_" + prefix;
  maxSequence = Math.max(maxSequence, Number(props.getProperty(propertyKey) || 0));
  return { prefix: prefix, property_key: propertyKey, sequence: maxSequence + 1, number: prefix + String(maxSequence + 1) };
}

/** Preview the next available number without consuming its sequence. */
/** Public cross-module facade for a read-only supply-number preview. */
function di3PeekSupplyNumberForDate(date) {
  return di3PeekSupplyNumberForDate_(date);
}

function di3PeekSupplyNumberForDate_(date) {
  return di3GetSupplyNumberCandidate_(date).number;
}

/** Reserve a sequence number. Call only from the locked document-save path. */
function di3SupplyNumberForDate_(date) {
  var candidate = di3GetSupplyNumberCandidate_(date);
  PropertiesService.getScriptProperties().setProperty(candidate.property_key, String(candidate.sequence));
  return candidate.number;
}

/** Public cross-module facade for supply lookup by display number. */
function di3FindSupplyByNumber(supplyNumber) {
  return di3FindSupplyByNumber_(supplyNumber);
}

function di3FindSupplyByNumber_(supplyNumber) {
  var match = di3FindRowByColumnValue("V3_Supplies", 1, String(supplyNumber || ""));
  if (!match) return null;
  var record = {};
  DI3_TABLE_SCHEMAS.V3_Supplies.forEach(function (header, index) { record[header] = match.values[index]; });
  record.row_number = match.row_number;
  return record;
}

/** Public cross-module facade for ordered supply line records. */
function di3GetSupplyItems(supplyId) {
  return di3GetSupplyItems_(supplyId);
}

function di3GetSupplyItems_(supplyId) {
  return di3ReadRowsByColumnValue("V3_SupplyItems", 1, supplyId).map(function (match) {
    var record = {};
    DI3_TABLE_SCHEMAS.V3_SupplyItems.forEach(function (header, i) { record[header] = match.values[i]; });
    record.row_number = match.row_number;
    return record;
  }).sort(function (a, b) { return Number(a.line_no) - Number(b.line_no); });
}

function di3SupplyToRow_(supply, existing) {
  var now = new Date();
  return [
    supply.supply_id,
    supply.supply_number,
    supply.supplier || "",
    supply.status || DI3_SUPPLY_STATUS.CREATED,
    existing && existing.created_at ? existing.created_at : supply.created_at || now,
    existing && existing.sent_at ? existing.sent_at : "",
    existing && existing.awaiting_at ? existing.awaiting_at : "",
    existing && existing.received_at ? existing.received_at : "",
    supply.goods_amount,
    supply.seller_discount_amount,
    supply.partner_discount_amount,
    supply.discount_total,
    supply.shipping_amount,
    supply.final_amount,
    supply.notes || "",
    di3GetBaseCurrency(),
    now,
    supply.supplier_order_date || "",
    supply.expected_received_date || ""
  ];
}

/** Public cross-module facade for mapping a supply line to its persisted row. */
function di3SupplyItemToRow(supplyId, line, lineNo, existing) {
  return di3SupplyItemToRow_(supplyId, line, lineNo, existing);
}

function di3SupplyItemToRow_(supplyId, line, lineNo, existing) {
  var now = new Date();
  return [
    existing ? existing.supply_item_id : di3MakeUuid(), supplyId, lineNo,
    line.product_id, line.product_label_snapshot, line.pack_variant_id,
    line.units_per_pack, line.packs, line.purchase_price_per_pack,
    line.base_line_amount, line.allocated_seller_discount,
    line.allocated_partner_discount, line.allocated_shipping,
    line.final_pack_cost, line.received_units, line.final_line_amount,
    line.unit_cost, existing ? existing.created_at : now, now
  ];
}

/** Public cross-module facade for refreshing the supply-form selector validation. */
function di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary) {
  return di3SetSupplySelectorValidation_(sheet, includeNumber, supplySummary);
}

function di3SetSupplySelectorValidation_(sheet, includeNumber, supplySummary) {
  var summary = Array.isArray(supplySummary) ? supplySummary : di3GetSupplyFormLoadSummary_();
  var numbers = summary.map(function (supply) { return String(supply.supply_number); });
  if (includeNumber) numbers.push(String(includeNumber));
  var seen = Object.create(null);
  numbers = numbers.filter(function (number) {
    if (!number || seen[number]) return false;
    seen[number] = true;
    return true;
  });
  var selector = sheet.getRange(DI3_SUPPLY_FORM.selector);
  if (numbers.length) {
    selector.setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(numbers, true).setAllowInvalid(false).build());
  } else {
    selector.clearDataValidations();
  }
  return numbers;
}

function di3SetSupplyDraftEditContext_(sheet, supplyNumber, supplyId, options) {
  options = options || {};
  // B2 is a strict dropdown. Include the in-flight number before writing it,
  // because a new parent row does not exist yet at this point in the save flow.
  if (options.skipSelectorValidation !== true) di3SetSupplySelectorValidation_(sheet, supplyNumber);
  // Write the technical target first. If execution stops between these cell
  // updates and the parent append, the next save can safely detect stale context.
  sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).setValue(String(supplyId));
  sheet.getRange("B2:B3").setValues([[String(supplyNumber)], [String(supplyNumber)]]);
  sheet.getRange("M2").setValue("Редактирование: " + String(supplyNumber));
  return { supply_id: String(supplyId), supply_number: String(supplyNumber) };
}

function di3ClearStaleSupplyDraftEditContext_(sheet) {
  // Keep all business inputs and product lines so a failed first save does not
  // force the user to re-enter the form. Only stale document identity is reset.
  sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).clearContent();
  sheet.getRange("B2:B3").clearContent();
  sheet.getRange("M2").setValue("Новая поставка");
  try { di3SetSupplySelectorValidation_(sheet, ""); } catch (ignore) {}
}

function di3ResolveSupplyDraftEditTarget_(sheet) {
  var editSupplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var selectorNumber = String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "").trim();
  var formNumber = String(sheet.getRange(DI3_SUPPLY_FORM.number).getValue() || "").trim();

  if (editSupplyId) {
    var byId = di3GetSupplyById(editSupplyId);
    if (!byId) {
      // A hard stop may have happened after the form stored its generated ID but
      // before V3_Supplies accepted the parent row. Recover as a new draft only
      // when neither visible number resolves to a real document.
      var staleReference = selectorNumber || formNumber;
      var conflictingDocument = staleReference ? di3FindSupplyByNumber_(staleReference) : null;
      if (!conflictingDocument) {
        di3ClearStaleSupplyDraftEditContext_(sheet);
        return null;
      }
      throw new Error("Служебный ID режима редактирования не совпадает с существующей поставкой. Обнови форму и выбери черновик заново.");
    }
    if (di3NormalizeSupplyStatus_(byId.status) !== DI3_SUPPLY_STATUS.CREATED) {
      throw new Error("Редактировать можно только поставку со статусом «Оформлена».");
    }
    if (selectorNumber && selectorNumber !== String(byId.supply_number)) {
      throw new Error("В списке выбран другой черновик. Дождись его загрузки или заново выбери нужный документ.");
    }
    if (formNumber && formNumber !== String(byId.supply_number)) {
      throw new Error("Номер в форме не совпадает с загруженной поставкой. Загрузите черновик заново.");
    }
    return byId;
  }

  // A number or selector without an explicit edit context must never silently
  // fall through into CREATE. This catches a missed/onEdit trigger and prevents
  // the exact duplicate-document behaviour reported by users.
  var referenceNumber = selectorNumber || formNumber;
  if (referenceNumber) {
    var referenced = di3FindSupplyByNumber_(referenceNumber);
    if (!referenced) {
      if (selectorNumber) throw new Error("Выбранный черновик " + selectorNumber + " больше не найден. Обнови список поставок.");
      if (formNumber) throw new Error("В поле номера указан неизвестный документ. Для черновика поставки используй команду «Новая поставка».");
    } else {
      if (di3NormalizeSupplyStatus_(referenced.status) !== DI3_SUPPLY_STATUS.CREATED) {
        throw new Error("Эту поставку нельзя редактировать: её статус — «" + di3GetSupplyStatusLabel_(referenced.status) + "».");
      }
      throw new Error("Черновик " + referenceNumber + " выбран, но не загружен в режим редактирования. Выбери его в B2 и дождись заполнения формы либо используй команду «Загрузить выбранную поставку».");
    }
  }
  return null;
}

/** Public cross-module facade for stable supply-line identity keys. */
function di3SupplyLineIdentityKey(line) {
  return di3SupplyLineIdentityKey_(line);
}

function di3SupplyLineIdentityKey_(line) {
  return String(line.product_id || "") + "\u001f" + String(line.pack_variant_id || "");
}

/**
 * Compare the complete newly-created supply parent row after an ambiguous append.
 * Dates are compared by epoch; all other values retain their native type.
 */
function di3AssertSupplyDraftParentProjection_(supplyId, expectedRow, matches) {
  if (!Array.isArray(matches) || matches.length !== 1) {
    throw new Error("Неоднозначная запись черновика поставки " + supplyId +
      ": ожидалась ровно одна родительская строка, найдено " +
      (Array.isArray(matches) ? matches.length : "неизвестное число") + ".");
  }
  var actual = matches[0] && matches[0].values;
  if (!Array.isArray(actual) || actual.length !== expectedRow.length) {
    throw new Error("Сохранённая строка черновика поставки " + supplyId + " имеет неверную структуру.");
  }
  for (var i = 0; i < expectedRow.length; i++) {
    var expected = expectedRow[i];
    var value = actual[i];
    if (expected instanceof Date || value instanceof Date) {
      var expectedTime = expected instanceof Date ? expected.getTime() : expected;
      var actualTime = value instanceof Date ? value.getTime() : value;
      if (expectedTime !== actualTime) {
        throw new Error("Сохранённая строка черновика поставки " + supplyId +
          " не совпадает с ожидаемыми данными (колонка " + (i + 1) + ").");
      }
    } else {
      var normalizedExpected = expected == null ? "" : expected;
      var normalizedActual = value == null ? "" : value;
      if (normalizedExpected !== normalizedActual) {
        throw new Error("Сохранённая строка черновика поставки " + supplyId +
          " не совпадает с ожидаемыми данными (колонка " + (i + 1) + ").");
      }
    }
  }
  return { row_number: matches[0].row_number, supply_id: String(supplyId), status: "VERIFIED" };
}

/**
 * Persist an existing draft parent row and reconcile uncertain write outcomes
 * against the complete expected row before allowing the save to continue.
 */
function di3UpdateSupplyDraftParentWithRecovery_(args) {
  args = args || {};
  if (!args.supplyId || !Array.isArray(args.expectedRow) ||
      typeof args.updateParent !== "function" || typeof args.readParent !== "function") {
    throw new Error("Не переданы все операции восстановления родительской строки черновика.");
  }
  var writeError = null;
  try {
    args.updateParent();
  } catch (error) {
    writeError = error;
  }
  var matches;
  try {
    matches = args.readParent();
  } catch (readError) {
    if (writeError) {
      throw new Error("Результат обновления черновика поставки неизвестен, а повторное чтение недоступно. " +
        "Проверь поставку по ID " + args.supplyId + " перед повторной попыткой. Причина записи: " +
        String(writeError.message || writeError) + "; причина чтения: " +
        String(readError.message || readError));
    }
    throw readError;
  }
  try {
    di3AssertSupplyDraftParentProjection_(args.supplyId, args.expectedRow, matches);
  } catch (verifyError) {
    if (writeError) {
      throw new Error("Не удалось подтвердить обновление черновика поставки " + args.supplyId +
        ". Запись завершилась неоднозначно; требуется сверка перед повторной попыткой. " +
        String(verifyError.message || verifyError));
    }
    throw verifyError;
  }
  return { status: writeError ? "RECOVERED" : "VERIFIED" };
}

/**
 * Recover a new-parent append only when read-back proves the exact one-row write.
 * An unavailable/ambiguous read-back preserves the edit context for reconciliation.
 */
function di3AppendNewSupplyDraftParentWithRecovery_(args) {
  args = args || {};
  if (typeof args.appendParent !== "function" ||
      typeof args.readParent !== "function" ||
      typeof args.clearContext !== "function") {
    throw new Error("Не переданы все операции восстановления родительской строки черновика поставки.");
  }
  try {
    args.appendParent();
    return { status: "APPENDED" };
  } catch (writeError) {
    var matches;
    try {
      matches = args.readParent();
    } catch (readError) {
      throw new Error("Подтверждение создания поставки потеряно, а повторное чтение недоступно. " +
        "Контекст редактирования сохранён; проверь поставку по ID " + args.supplyId +
        " перед повторной попыткой. Причина чтения: " + String(readError && readError.message || readError));
    }
    if (!Array.isArray(matches) || matches.length === 0) {
      args.clearContext();
      throw writeError;
    }
    di3AssertSupplyDraftParentProjection_(args.supplyId, args.expectedRow, matches);
    return { status: "RECOVERED", parent_match: matches[0] };
  }
}

/**
 * Build a retry-safe item projection from the rows currently persisted for a draft.
 * Existing immutable item IDs are retained by product + pack-variant identity.
 */
function di3BuildSupplyDraftItemReconciliationPlan_(supplyId, lines, existingItems) {
  supplyId = String(supplyId || "");
  if (!supplyId) throw new Error("Не указан ID поставки для согласования товарных строк.");
  if (!Array.isArray(lines) || !Array.isArray(existingItems)) {
    throw new Error("Некорректные данные для согласования товарных строк поставки.");
  }
  var oldItemsByKey = Object.create(null);
  var oldItemIds = Object.create(null);
  existingItems.forEach(function (item) {
    var itemId = String(item && item.supply_item_id || "");
    if (!itemId) throw new Error("В сохранённой поставке найдена товарная строка без supply_item_id.");
    if (String(item.supply_id || "") !== supplyId) {
      throw new Error("Обнаружена товарная строка другой поставки. Автоматическое обновление остановлено.");
    }
    if (!Number.isInteger(Number(item.row_number)) || Number(item.row_number) < 2) {
      throw new Error("Не удалось определить физическую строку для supply_item_id " + itemId + ".");
    }
    if (oldItemIds[itemId]) throw new Error("В сохранённой поставке обнаружен повторяющийся supply_item_id: " + itemId);
    oldItemIds[itemId] = true;
    var key = di3SupplyLineIdentityKey_(item);
    if (!item.product_id || !item.pack_variant_id || oldItemsByKey[key]) {
      throw new Error("В сохранённом черновике найдены повторяющиеся или неполные товарные строки. Автоматическое обновление остановлено.");
    }
    oldItemsByKey[key] = item;
  });

  var targetItemRows = [];
  var updates = [];
  var appends = [];
  var retainedItemIds = Object.create(null);
  var targetItemIds = Object.create(null);
  var targetKeys = Object.create(null);
  lines.forEach(function (line, index) {
    var key = di3SupplyLineIdentityKey_(line);
    if (!line.product_id || !line.pack_variant_id || targetKeys[key]) {
      throw new Error("В целевой поставке найдены повторяющиеся или неполные товарные строки.");
    }
    targetKeys[key] = true;
    var old = oldItemsByKey[key] || null;
    var row = di3SupplyItemToRow_(supplyId, line, index + 1, old);
    var targetItemId = String(row[0] || "");
    if (!targetItemId || targetItemIds[targetItemId]) {
      throw new Error("Целевая поставка содержит повторяющийся или пустой supply_item_id.");
    }
    targetItemIds[targetItemId] = true;
    targetItemRows.push(row);
    if (old) {
      if (!Number.isInteger(Number(old.row_number)) || Number(old.row_number) < 2) {
        throw new Error("Не удалось определить физическую строку для supply_item_id " + old.supply_item_id + ".");
      }
      updates.push({ row_number: old.row_number, values: row });
      retainedItemIds[String(old.supply_item_id)] = true;
    } else {
      appends.push(row);
    }
  });
  var removals = existingItems.filter(function (item) {
    return !retainedItemIds[String(item.supply_item_id)];
  }).slice().sort(function (a, b) { return Number(b.row_number) - Number(a.row_number); });
  return {
    target_item_rows: targetItemRows,
    updates: updates,
    appends: appends,
    removals: removals
  };
}

/**
 * Apply one reconciliation plan. If a write fails, the caller must retry by
 * rebuilding the plan from a fresh read of persisted rows, never by replaying it.
 */
function di3ApplySupplyDraftItemReconciliationPlan_(plan, operations) {
  if (!plan || !operations ||
      typeof operations.updateRows !== "function" ||
      typeof operations.appendRows !== "function" ||
      typeof operations.deleteRow !== "function") {
    throw new Error("Не переданы операции согласования товарных строк поставки.");
  }
  if (plan.updates.length) operations.updateRows(plan.updates);
  if (plan.appends.length) operations.appendRows(plan.appends);
  plan.removals.forEach(function (item) { operations.deleteRow(item.row_number); });
  return plan.target_item_rows;
}

/**
 * Ensure that an ordinary draft has exactly one initial CREATED history event.
 * The supply's immutable created_at is used as the event time so retries share
 * the same event identity even when a previous append acknowledgement was lost.
 */
function di3EnsureInitialSupplyDraftStatusHistory_(supplyId, createdAt, operations) {
  operations = operations || {};
  var readHistory = operations.readHistory || function () {
    return di3ReadRowsByColumnValue("DocumentStatusHistory", 2, supplyId);
  };
  var verifyHistoryId = operations.verifyHistoryId || di3VerifySupplyStatusHistoryRecordId;
  var ensureEvent = operations.ensureEvent || di3EnsureSupplyStatusHistory;
  if (!supplyId) throw new Error("Не указан ID поставки для начального события истории.");
  var createdEvents = readHistory().filter(function (match) {
    var row = match && match.values || [];
    return String(row[1] || "") === "SUPPLY" &&
      String(row[4] || "") === DI3_SUPPLY_STATUS.CREATED;
  });
  if (createdEvents.length > 1) {
    throw new Error("DocumentStatusHistory: для черновика поставки " + supplyId + " обнаружено несколько начальных событий CREATED.");
  }
  if (createdEvents.length === 1) {
    var row = createdEvents[0].values || [];
    verifyHistoryId(createdEvents[0]);
    if (String(row[3] || "") !== "" || String(row[7] || "") !== "") {
      throw new Error("DocumentStatusHistory: существующее начальное событие CREATED имеет неожиданный предыдущий статус или operation_id для поставки " + supplyId + ".");
    }
    return false;
  }
  if (!(createdAt instanceof Date) || isNaN(createdAt.getTime())) {
    throw new Error("DocumentStatusHistory: у черновика поставки " + supplyId + " отсутствует корректная дата created_at; начальное событие не добавлено.");
  }
  return ensureEvent(
    supplyId, "", DI3_SUPPLY_STATUS.CREATED, createdAt, "",
    "Создание черновика поставки"
  );
}

/**
 * Complete the post-persistence UI finalization in a retryable order.
 * Every action must be safe to repeat: durable rows/history have already been
 * verified, and the form baseline is committed only after all UI projections.
 */
function di3FinalizeSupplyDraftSave_(operations) {
  operations = operations || {};
  ["updateEditContext", "renderFinancialPreview", "refreshDatePanel", "setFormBaseline"]
    .forEach(function (name) {
      if (typeof operations[name] !== "function") {
        throw new Error("Не задан обязательный шаг завершения сохранения черновика: " + name + ".");
      }
    });
  operations.updateEditContext();
  operations.renderFinancialPreview();
  operations.refreshDatePanel();
  operations.setFormBaseline();
  return true;
}

function di3SaveSupplyDraft(options) {
  options = options || {};
  var initialSheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  if (String(initialSheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT") {
    throw new Error("Включено «Полное редактирование поставки». Используй «Сохранить изменения поставки», чтобы не обойти аудит корректировки.");
  }
  var historicalMode = String(initialSheet.getRange(DI3_SUPPLY_FORM.historicalMode).getValue() || "") === "HISTORICAL_CREATE";
  if (historicalMode && options.skipInitialStatusHistory !== true) {
    throw new Error("В режиме «Внести старую поставку» используй команду «Сохранить и оприходовать старую поставку». Обычное сохранение создаст незавершённый черновик без складской приёмки.");
  }
  var recalculateNumber = options.recalculateNumber === true;
  var requireExisting = options.requireExisting === true;
  return di3WithLock(function () {
    di3EnsureCoreFoundationSchemas();
    var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
    var existing = di3ResolveSupplyDraftEditTarget_(sheet);
    if (requireExisting && !existing) {
      throw new Error("Команда «Обновить черновик» доступна только для уже загруженной поставки. Выбери её в B2 и дождись загрузки формы.");
    }
    var form = sheet.getRange("B3:B8").getValues().map(function (row) { return row[0]; });
    var supplier = di3NormalizeText(form[1]);
    var sellerDiscount = form[2] === "" ? 0 : form[2];
    var partnerDiscount = form[3] === "" ? 0 : form[3];
    var shipping = form[4] === "" ? 0 : form[4];
    var notes = di3NormalizeText(form[5]);
    var planningDateValues = sheet.getRange("G2:G3").getValues();
    var orderCreatedInStoreDate = di3ParseSupplyCalendarDate_(planningDateValues[0][0], "Дата создания заказа в магазине");
    var expectedReceivedDate = di3ParseSupplyCalendarDate_(planningDateValues[1][0], "Ожидаемая дата прибытия");
    di3ValidateSupplyPlanningDates_(orderCreatedInStoreDate, expectedReceivedDate);

    // Resolve against the current display-code map without allocating missing codes.
    // A failed form/financial validation must not create durable catalogue IDs.
    var lineSnapshot = di3LoadSupplyFormLineSnapshot_(true);
    var currentLines = di3ResolveSupplyFormLines_(false, false, lineSnapshot);
    if (!currentLines.length) throw new Error("Добавь хотя бы одну товарную позицию.");
    // Validate every input and all money allocation before any catalogue/variant writes.
    di3BuildSupplyFinancialPlan_({
      lines: currentLines,
      seller_discount_amount: sellerDiscount,
      partner_discount_amount: partnerDiscount,
      shipping_amount: shipping
    });
    var plan = di3BuildSupplyFinancialPlan_({
      lines: currentLines,
      seller_discount_amount: sellerDiscount,
      partner_discount_amount: partnerDiscount,
      shipping_amount: shipping
    });

    var now = new Date();
    var supplyId = existing ? String(existing.supply_id) : di3MakeUuid();
    var previousSupplyNumber = existing ? String(existing.supply_number) : "";
    // Ordinary saves preserve the assigned number. The explicit update command
    // only allocates a new number when G2 now points to a different date prefix.
    var supplyNumber = existing ? previousSupplyNumber : di3SupplyNumberForDate_(orderCreatedInStoreDate);
    var numberRecalculated = false;
    if (existing && recalculateNumber) {
      if (!orderCreatedInStoreDate) {
        throw new Error("Для пересчёта номера заполни дату создания заказа в магазине в G2.");
      }
      var expectedPrefix = di3SupplyNumberPrefixForDate_(orderCreatedInStoreDate);
      if (supplyNumber.indexOf(expectedPrefix) !== 0) {
        supplyNumber = di3SupplyNumberForDate_(orderCreatedInStoreDate);
        var numberCollision = di3FindSupplyByNumber_(supplyNumber);
        if (numberCollision && String(numberCollision.supply_id) !== supplyId) {
          throw new Error("Не удалось обновить номер поставки: номер «" + supplyNumber + "» уже используется другим документом. Данные не изменены.");
        }
        numberRecalculated = supplyNumber !== previousSupplyNumber;
      }
    }
    // The request and target number are now fully validated. Only now repair
    // missing durable display codes and materialize pack variants.
    di3EnsureProductPublicCodes();
    currentLines = di3ResolveSupplyFormLines_(true, false, lineSnapshot);
    plan = di3BuildSupplyFinancialPlan_({
      lines: currentLines,
      seller_discount_amount: sellerDiscount,
      partner_discount_amount: partnerDiscount,
      shipping_amount: shipping
    });

    var supplyRecord = {
      supply_id: supplyId, supply_number: supplyNumber, supplier: supplier,
      status: DI3_SUPPLY_STATUS.CREATED, created_at: existing ? existing.created_at : now,
      sent_at: existing && existing.sent_at || "", awaiting_at: existing && existing.awaiting_at || "",
      received_at: existing && existing.received_at || "",
      goods_amount: plan.goods_amount, seller_discount_amount: plan.seller_discount_amount,
      partner_discount_amount: plan.partner_discount_amount, discount_total: plan.discount_total,
      shipping_amount: plan.shipping_amount, final_amount: plan.final_amount, notes: notes,
      supplier_order_date: orderCreatedInStoreDate || "", expected_received_date: expectedReceivedDate || ""
    };

    var supplyRow = di3SupplyToRow_(supplyRecord, existing);
    var isNewDraft = !existing;
    // Persist edit identity before the first business write. If a later item-row
    // write fails (or its acknowledgement is lost), the next click on Save updates
    // this same document instead of appending a duplicate supply.
    if (isNewDraft) {
      di3SetSupplyDraftEditContext_(sheet, supplyNumber, supplyId);
      var parentAppendResult = di3AppendNewSupplyDraftParentWithRecovery_({
        supplyId: supplyId,
        expectedRow: supplyRow,
        appendParent: function () { di3AppendTableRows("V3_Supplies", [supplyRow]); },
        readParent: function () { return di3ReadRowsByColumnValue("V3_Supplies", 0, supplyId); },
        clearContext: function () { di3ClearStaleSupplyDraftEditContext_(sheet); }
      });
      if (parentAppendResult.status === "RECOVERED") {
        // The helper has proved exactly one complete parent row by immutable ID.
        existing = di3GetSupplyById(supplyId);
      }
    }

    // Always rebuild the item plan from current persisted rows. After a partial
    // write, the next save therefore reuses already-appended IDs and only applies
    // the still-missing updates/appends/deletions.
    var oldItems = existing ? di3GetSupplyItems_(supplyId) : [];
    var itemReconciliationPlan = di3BuildSupplyDraftItemReconciliationPlan_(
      supplyId, plan.lines, oldItems
    );
    var targetItemRows = di3ApplySupplyDraftItemReconciliationPlan_(itemReconciliationPlan, {
      updateRows: function (updates) { di3ApplyContiguousRowUpdates("V3_SupplyItems", updates); },
      appendRows: function (rows) { di3AppendTableRows("V3_SupplyItems", rows); },
      deleteRow: function (rowNumber) { di3GetSheetOrThrow("V3_SupplyItems").deleteRow(rowNumber); }
    });

    if (existing) {
      di3UpdateSupplyDraftParentWithRecovery_({
        supplyId: supplyId,
        expectedRow: supplyRow,
        updateParent: function () {
          di3ApplyContiguousRowUpdates("V3_Supplies", [{ row_number: existing.row_number, values: supplyRow }]);
        },
        readParent: function () { return di3ReadRowsByColumnValue("V3_Supplies", 0, supplyId); }
      });
    }

    // Do not publish a successful draft save or refresh the form baseline until
    // both persisted document projections exactly match the rows built above.
    var savedParentMatches = di3ReadRowsByColumnValue("V3_Supplies", 0, supplyId);
    var savedItemMatches = di3ReadRowsByColumnValue("V3_SupplyItems", 1, supplyId);
    di3AssertSupplyDocumentProjection(
      supplyId, supplyRow, savedParentMatches, targetItemRows, savedItemMatches
    );

    if (options.skipInitialStatusHistory !== true) {
      di3EnsureInitialSupplyDraftStatusHistory_(supplyId, supplyRecord.created_at);
    }

    // New drafts already persisted their edit identity before the parent append.
    // Existing drafts keep that identity; only a recalculated number needs a new
    // selector rule. Product/money validations are unchanged by saving a supply.
    // Re-running this coordinator is safe after any UI failure: it rebuilds each
    // projection from the persisted document and commits baseline only at the end.
    di3FinalizeSupplyDraftSave_({
      updateEditContext: function () {
        if (!isNewDraft) {
          di3SetSupplyDraftEditContext_(sheet, supplyNumber, supplyId, {
            skipSelectorValidation: !numberRecalculated
          });
        }
      },
      renderFinancialPreview: function () { di3RenderSupplyFinancialPreview_(plan); },
      refreshDatePanel: function () {
        di3RefreshSupplyDatePanel_(supplyRecord, { preservePendingInput: true });
      },
      setFormBaseline: function () { di3SetSupplyFormStateBaseline_(sheet); }
    });
    return {
      status: isNewDraft ? "CREATED" : "UPDATED",
      supply_id: supplyId,
      supply_number: supplyNumber,
      previous_supply_number: previousSupplyNumber || supplyNumber,
      number_recalculated: numberRecalculated,
      lines: plan.lines.length,
      goods_amount: plan.goods_amount,
      discount_total: plan.discount_total,
      shipping_amount: plan.shipping_amount,
      final_amount: plan.final_amount,
      supplier_order_date: orderCreatedInStoreDate || "",
      expected_received_date: expectedReceivedDate || ""
    };
  });
}

function di3UpdateSupplyDraft() {
  var result = di3SaveSupplyDraft({ recalculateNumber: true, requireExisting: true });
  di3GetSpreadsheet().toast(
    result.number_recalculated
      ? "Черновик обновлён. Номер изменён: " + result.previous_supply_number + " → " + result.supply_number
      : "Черновик обновлён. Номер уже соответствует дате G2.",
    "Поставки", 6
  );
  return result;
}

function di3GetSupplyFormLoadSummary_() {
  var statuses = [DI3_SUPPLY_STATUS.CREATED, "Создана", "Оформлена",
    DI3_SUPPLY_STATUS.SENT, "Отправлена",
    DI3_SUPPLY_STATUS.AWAITING,
    DI3_SUPPLY_STATUS.RECEIVED, "Доставлена", "Получена",
    DI3_SUPPLY_STATUS.CANCELLED, "Отменена"];
  var byId = Object.create(null);
  di3ReadRowsByColumnValues("V3_Supplies", 3, statuses).forEach(function (match) {
    var row = match.values;
    var supplyId = String(row[0] || "");
    if (!supplyId || byId[supplyId]) return;
    byId[supplyId] = {
      supply_id: supplyId, supply_number: String(row[1] || ""), supplier: String(row[2] || ""),
      status: String(row[3] || ""), created_at: row[4] || "", supplier_order_date: row[17] || ""
    };
  });
  return Object.keys(byId).map(function (id) { return byId[id]; }).sort(function (a, b) {
    return di3CompareSupplyOrderChronology_(a.supplier_order_date, a.created_at, a.supply_number,
      b.supplier_order_date, b.created_at, b.supply_number);
  });
}

function di3GetSupplyDraftSummary() {
  var rows = di3ReadRowsByColumnValues("V3_Supplies", 3,
    [DI3_SUPPLY_STATUS.CREATED, "Создана", "Оформлена"]);
  var seenSupplyIds = Object.create(null);
  var result = [];
  rows.forEach(function (match) {
    var row = match.values;
    var supplyId = String(row[0] || "");
    if (!supplyId || seenSupplyIds[supplyId]) return;
    seenSupplyIds[supplyId] = true;
    result.push({
      supply_id: row[0], supply_number: row[1], supplier: row[2], status: di3GetSupplyStatusLabel_(row[3]), final_amount: row[13],
      created_at: row[4] || "", supplier_order_date: row[17] || ""
    });
  });
  return result.sort(function (a, b) {
    return di3CompareSupplyOrderChronology_(a.supplier_order_date, a.created_at, a.supply_number,
      b.supplier_order_date, b.created_at, b.supply_number);
  });
}

/** Preview never creates pack variants or writes document records. */
function di3PreviewSupplyForm() {
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var lines = di3ResolveSupplyFormLines_(false, true);
  var form = sheet.getRange("B5:B7").getValues().map(function (row) { return row[0]; });
  var plan = di3BuildSupplyFinancialPlan_({
    lines: lines,
    seller_discount_amount: form[0] === "" ? 0 : form[0],
    partner_discount_amount: form[1] === "" ? 0 : form[1],
    shipping_amount: form[2] === "" ? 0 : form[2]
  });
  di3RenderSupplyFinancialPreview_(plan);
  return {
    lines: plan.lines.length, goods_amount: plan.goods_amount,
    discount_total: plan.discount_total, shipping_amount: plan.shipping_amount,
    final_amount: plan.final_amount
  };
}

/** Public presentation contract for rendering the supply financial preview. */
function di3RenderSupplyFinancialPreview(plan) {
  return di3RenderSupplyFinancialPreview_(plan);
}

function di3RenderSupplyFinancialPreview_(plan) {
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var rows = plan.lines.map(function (line) {
    return [
      line.base_line_amount, line.allocated_seller_discount,
      line.allocated_partner_discount, line.allocated_shipping,
      line.final_pack_cost, line.received_units
    ];
  });
  var range = sheet.getRange(DI3_SUPPLY_FORM.firstLine, 5, DI3_SUPPLY_FORM.lineCount, 6);
  range.clearContent();
  if (rows.length) sheet.getRange(DI3_SUPPLY_FORM.firstLine, 5, rows.length, 6).setValues(rows);
  sheet.getRange(DI3_SUPPLY_FORM.firstLine, 5, DI3_SUPPLY_FORM.lineCount, 5).setNumberFormat("#,##0.00 ₽");
  sheet.getRange(DI3_SUPPLY_FORM.firstLine, 10, DI3_SUPPLY_FORM.lineCount, 1).setNumberFormat("#,##0");
  sheet.getRange("L4:M8").setValues([
    ["Товары", plan.goods_amount], ["Скидка продавца", plan.seller_discount_amount],
    ["Скидка партнёров", plan.partner_discount_amount], ["Доставка", plan.shipping_amount],
    ["Итого", plan.final_amount]
  ]);
  sheet.getRange("M4:M8").setNumberFormat("#,##0.00 ₽");
}

/** Public cross-module facade for resolving supply form rows into domain lines. */
function di3ResolveSupplyFormLines(createVariants, readOnlyCatalog, lineSnapshot) {
  return di3ResolveSupplyFormLines_(createVariants, readOnlyCatalog, lineSnapshot);
}

function di3ResolveSupplyFormLines_(createVariants, readOnlyCatalog, lineSnapshot) {
  var snapshot = lineSnapshot || di3LoadSupplyFormLineSnapshot_(readOnlyCatalog);
  var values = snapshot.values;
  var products = snapshot.products;
  var variants = snapshot.variants;
  var lines = [];
  values.forEach(function (row, offset) {
    var label = String(row[0] || "").trim();
    if (!label && row.slice(1).every(function (value) { return value === "" || value == null; })) return;
    if (!label) throw new Error("Строка " + (DI3_SUPPLY_FORM.firstLine + offset) + ": выбери товар.");
    var product = products.byLabel[label];
    if (!product) throw new Error("Строка " + (DI3_SUPPLY_FORM.firstLine + offset) + ": товар не найден в каталоге. Обнови список.");
    var units = Number(row[1]);
    if (!Number.isInteger(units) || units <= 0) throw new Error("Строка " + (DI3_SUPPLY_FORM.firstLine + offset) + ": укажи фасовку в штуках.");
    var key = di3BuildPackVariantKey(String(product.product_id), units);
    var existingVariant = variants.byProductAndUnits[key];
    lines.push({
      product_id: String(product.product_id),
      pack_variant_id: existingVariant ? String(existingVariant.pack_variant_id) : "PREVIEW:" + key,
      product_label_snapshot: di3GetProductLabel(product), units_per_pack: units,
      packs: row[2], purchase_price_per_pack: row[3]
    });
  });
  if (createVariants && lines.length) {
    // The caller may pass a single operation-local snapshot through validation
    // and materialization, avoiding duplicate form/catalogue repository reads.
    var resolved = di3GetOrCreatePackVariantsUnderLock(lines, "SUPPLY_DRAFT", products.byId, variants);
    lines.forEach(function (line, index) {
      line.pack_variant_id = resolved[index].pack_variant_id;
    });
  }
  return lines;
}

function di3RefreshSupplyFormValidations(options) {
  options = options || {};
  var sheet = di3GetSpreadsheet().getSheetByName(DI3_SUPPLY_FORM_SHEET);
  if (!sheet) throw new Error('Сначала запусти di3SetupSupplyForm().');
  // Refreshing UI validation is not catalogue maintenance; keep the default lookup read-only.
  var productIndex = options.productIndex || di3GetProductFormOptionIndex_(true);
  var productRange = sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 1);
  if (productIndex.options.length) {
    productRange.setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(productIndex.options, true).setAllowInvalid(false).build());
  } else {
    productRange.clearDataValidations();
  }
  var moneyValidation = di3BuildOptionalNonnegativeNumberValidation();
  sheet.getRange("B5:B7").setDataValidation(moneyValidation).setNumberFormat("#,##0.00 ₽");
  sheet.getRange("B12:B31").setDataValidation(di3BuildOptionalPositiveIntegerValidation("B12")).setNumberFormat("0");
  sheet.getRange("C12:C31").setDataValidation(di3BuildOptionalPositiveIntegerValidation("C12")).setNumberFormat("0");
  sheet.getRange("D12:D31").setDataValidation(moneyValidation).setNumberFormat("#,##0.00 ₽");
  sheet.getRange("B5").setNote("Необязательно. Сумма скидки продавца — неотрицательное число; скидка не может превышать стоимость товаров.");
  sheet.getRange("B6").setNote("Необязательно. Сумма скидки партнёров — неотрицательное число; скидки вместе не могут превышать стоимость товаров.");
  sheet.getRange("B7").setNote("Необязательно. Доставка — неотрицательная сумма в рублях.");
  sheet.getRange("B12").setNote("Для заполненной строки: штук в упаковке — положительное целое число.");
  sheet.getRange("C12").setNote("Для заполненной строки: число упаковок — положительное целое число.");
  sheet.getRange("D12").setNote("Для заполненной строки: закупочная цена за упаковку — неотрицательное число; 0 допустим для бесплатного товара.");
  var selectableSupplies = Array.isArray(options.supplySummary)
    ? options.supplySummary : di3GetSupplyFormLoadSummary_();
  var drafts = selectableSupplies.filter(function (supply) {
    return di3NormalizeSupplyStatus_(supply.status) === DI3_SUPPLY_STATUS.CREATED;
  });
  di3SetSupplySelectorValidation_(sheet, "", selectableSupplies);

  // This menu command is also the supported repair path for stale G5:G7 rules.
  // Re-apply the next-stage validation from the authoritative loaded supply ID,
  // preserving any pending date already entered in the currently active field.
  var activeSupplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var activeSupply = activeSupplyId ? di3GetSupplyById(activeSupplyId) : null;
  if (activeSupply) {
    var selectedNumber = String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "").trim();
    if (selectedNumber && selectedNumber !== String(activeSupply.supply_number)) {
      throw new Error("B2 и загруженный supply_id указывают на разные поставки. Повторно выбери документ в B2.");
    }
    di3RefreshSupplyDatePanel_(activeSupply, { preservePendingInput: true });
  } else {
    di3RefreshSupplyDatePanel_(null);
  }
  return { products: productIndex.options.length, drafts: drafts.length, selectable_supplies: selectableSupplies.length, numeric_validation_ranges: 4, numeric_validation_cells: 63, stage_input_refreshed: true, active_supply_id: activeSupply ? activeSupplyId : "" };
}

/** Read-only diagnosis of the loaded supply and the active factual-date input. */
function di3DiagnoseSupplyStageInputState() {
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var supplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var supply = supplyId ? di3GetSupplyById(supplyId) : null;
  var rawStatus = supply ? String(supply.status || "") : "";
  var normalizedStatus = supply ? di3NormalizeSupplyStatus_(rawStatus) : "";
  var nextStage = supply ? di3GetNextSupplyStageConfig_(rawStatus) : null;
  var validations = ["G5", "G6", "G7"].map(function (address) {
    var rule = sheet.getRange(address).getDataValidation();
    var criteria = rule ? String(rule.getCriteriaType()) : "NONE";
    var values = rule && typeof rule.getCriteriaValues === "function" ? rule.getCriteriaValues() : [];
    return {
      cell: address,
      criteria: criteria,
      allow_invalid: rule && typeof rule.getAllowInvalid === "function" ? rule.getAllowInvalid() : null,
      criteria_values: (values || []).map(function (value) {
        return value instanceof Date ? Utilities.formatDate(value, di3GetConfiguredTimeZone(), "dd.MM.yyyy HH:mm:ss") : String(value);
      })
    };
  });
  return {
    mode: "READ_ONLY",
    selector: String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || ""),
    form_number: String(sheet.getRange(DI3_SUPPLY_FORM.number).getValue() || ""),
    supply_id: supplyId,
    supply_found: !!supply,
    stored_status: rawStatus,
    normalized_status: normalizedStatus,
    next_input_cell: nextStage ? nextStage.input_cell : "",
    values: {
      G5: sheet.getRange("G5").getValue(), H5: sheet.getRange("H5").getDisplayValue(),
      G6: sheet.getRange("G6").getValue(), H6: sheet.getRange("H6").getDisplayValue(),
      G7: sheet.getRange("G7").getValue(), H7: sheet.getRange("H7").getDisplayValue()
    },
    form_mode: String(sheet.getRange(DI3_SUPPLY_FORM.historicalMode).getValue() || "") || "STANDARD",
    validations: validations
  };
}

function di3SetupSupplyForm() {
  di3EnsureCoreFoundationSchemas();
  var ss = di3GetSpreadsheet();
  var sheet = ss.getSheetByName(DI3_SUPPLY_FORM_SHEET);
  var created = false;
  if (!sheet) {
    sheet = ss.insertSheet(DI3_SUPPLY_FORM_SHEET);
    di3PrepareNewSheet(sheet, DI3_SUPPLY_FORM.firstLine + DI3_SUPPLY_FORM.lineCount - 1, 14);
    created = true;
  }
  if (created || sheet.getLastRow() === 0) {
    sheet.getRange("A1:J1").merge();
    sheet.getRange("A1").setValue("СОЗДАНИЕ И РЕДАКТИРОВАНИЕ ПОСТАВКИ");
    sheet.getRange("A2").setValue("Выбрать поставку");
    sheet.getRange("A3:A8").setValues([
      ["Номер поставки"], ["Продавец"], ["Скидка продавца, ₽"],
      ["Скидка партнёров, ₽"], ["Доставка, ₽"], ["Комментарий"]
    ]);
    sheet.getRange("A9:J9").merge();
    sheet.getRange("A9").setValue("Строки 12–31: A — товар, B — штук в упаковке, C — число упаковок, D — закупочная цена за упаковку. Обычное сохранение работает с черновиком; «Полное редактирование» разрешает корректировать ранее пройденные этапы. При несохранённых изменениях переключение B2 и очистка формы потребуют подтверждения. Изменения склада для полученных поставок требуют отдельной корректировки FIFO.");
    sheet.getRange("A10:J10").merge();
    sheet.getRange("A10").setValue("ТОВАРНЫЕ ПОЗИЦИИ — один товар может встречаться несколько раз с разными фасовками");
    sheet.getRange(11, 1, 1, DI3_SUPPLY_LINE_HEADERS.length).setValues([DI3_SUPPLY_LINE_HEADERS]);
    sheet.getRange("L3:M3").merge();
    sheet.getRange("L3").setValue("РАСЧЁТ ПОСТАВКИ");
    sheet.getRange("L4:L8").setValues([["Товары"], ["Скидка продавца"], ["Скидка партнёров"], ["Доставка"], ["Итого"]]);
    sheet.getRange("L9").setValue("Причина корректировки");
    sheet.getRange("A1:J1").setBackground("#17243A").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(14);
    sheet.getRange("A2:A8").setBackground("#EEF2F7").setFontWeight("bold");
    sheet.getRange("A9:J9").setBackground("#F8FAFC").setFontColor("#475569");
    sheet.getRange("A10:J10").setBackground("#EAF0F7").setFontWeight("bold");
    sheet.getRange("A11:J11").setBackground("#253B59").setFontColor("#FFFFFF").setFontWeight("bold");
    sheet.getRange("L3:M3").setBackground("#17243A").setFontColor("#FFFFFF").setFontWeight("bold");
    sheet.getRange("L4:L8").setBackground("#EEF2F7").setFontWeight("bold");
    sheet.getRange("L9").setBackground("#EEF2F7").setFontWeight("bold");
    sheet.getRange("M9").setBackground("#FFFFFF");
    sheet.getRange("B2:B8").setBackground("#FFFFFF");
    di3SetFrozenRowsSafely(sheet, 11);
    sheet.setColumnWidths(1, 1, 280);
    sheet.setColumnWidths(2, 3, 125);
    sheet.setColumnWidth(4, 170);
    sheet.setColumnWidths(5, 5, 145);
    sheet.setColumnWidth(10, 130);
    sheet.setColumnWidth(11, 24);
    sheet.setColumnWidth(12, 170);
    sheet.setColumnWidth(13, 145);
    sheet.setRowHeight(1, 36);
    sheet.setRowHeights(2, 7, 28);
    sheet.setRowHeight(9, 32);
    sheet.setRowHeight(10, 28);
    sheet.setRowHeight(11, 38);
    sheet.getRange("B5:B7").setNumberFormat("#,##0.00 ₽");
  } else {
    var actualHeaders = sheet.getRange("A11:J11").getDisplayValues()[0];
    for (var i = 0; i < DI3_SUPPLY_LINE_HEADERS.length; i++) {
      if (actualHeaders[i] !== DI3_SUPPLY_LINE_HEADERS[i]) {
        throw new Error('Лист «Поставка» имеет несовместимые заголовки в A11:J11. Автоматическая перезапись запрещена.');
      }
    }
  }
  if (!created) {
    // Keep concise operating instructions visible on workspaces installed before this help row existed.
    sheet.getRange("A9").setValue("Строки 12–31: A — товар, B — штук в упаковке, C — число упаковок, D — закупочная цена за упаковку. Обычное сохранение работает с черновиком; «Полное редактирование» разрешает корректировать ранее пройденные этапы. При несохранённых изменениях переключение B2 и очистка формы потребуют подтверждения. Изменения склада для полученных поставок требуют отдельной корректировки FIFO.");
    sheet.getRange("A9:J9").setBackground("#F8FAFC").setFontColor("#475569");
    sheet.setRowHeight(9, 32);
  }
  di3EnsureSupplyDatePanelLayout_(sheet);
  sheet.getRange("A2").setValue("Выбрать поставку");
  sheet.getRange("B2").setNote("Выбери номер поставки. Если форма не изменена, документ загрузится автоматически. Если есть несохранённые изменения, выбор будет временно отменён: запусти «Поставки → Выбор и просмотр → Загрузить выбранную поставку» и подтверди замену. Для черновика поставки используй «Новая поставка», для уже полученной, но ещё не оприходованной поставки — «Внести старую поставку». Фактические даты и время обычной поставки применяются по очереди: дата G5:G7, время H5:H7.");
  sheet.getRange("B3").setNote("Номер документа. Для новой или старой поставки формируется системой по дате заказа в G2.");
  sheet.getRange("L2").setValue("Режим:").setBackground("#EEF2F7").setFontWeight("bold");
  sheet.getRange("L9").setValue("Причина корректировки").setBackground("#EEF2F7").setFontWeight("bold");
  sheet.getRange("M9").setNote("Поле используется в режиме полного редактирования. Укажи причину изменения перед сохранением.");
  di3CompactSheet(sheet, DI3_SUPPLY_FORM.firstLine + DI3_SUPPLY_FORM.lineCount - 1, 14);
  sheet.hideColumns(14);
  sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).setNote("Служебное поле supply_id текущей поставки. Не изменять вручную.");
  sheet.getRange("N4:N7").setNote("Служебные параметры полного редактирования. Не изменять вручную.");
  sheet.getRange("N8:N10").setNote("Служебное состояние защиты формы от потери несохранённых данных. Не изменять вручную.");
  sheet.getRange(DI3_SUPPLY_FORM.historicalMode).setNote("Служебное поле режима внесения старой поставки. Не изменять вручную.");
  var editSupplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var historicalMode = String(sheet.getRange(DI3_SUPPLY_FORM.historicalMode).getValue() || "") === "HISTORICAL_CREATE";
  if (historicalMode) {
    sheet.getRange("D8").setValue("Режим «Внести старую поставку»: заполни G2, при необходимости G3, а также фактические даты G5:G7 и время HH:mm в H5:H7. После проверки и отдельного подтверждения создаётся документ и выполняется одна складская приёмка. G4 остаётся системным временем внесения записи.");
  }
  if (editSupplyId) {
    var editSupply = di3GetSupplyById(editSupplyId);
    if (editSupply) {
      sheet.getRange("M2").setValue(historicalMode
        ? "Внесение старой поставки: " + editSupply.supply_number + " — " + di3GetSupplyStatusLabel_(editSupply.status)
        : (di3NormalizeSupplyStatus_(editSupply.status) === DI3_SUPPLY_STATUS.CREATED
          ? "Редактирование: " + editSupply.supply_number
          : "Просмотр / этапы: " + editSupply.supply_number + " — " + di3GetSupplyStatusLabel_(editSupply.status)));
    } else {
      sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).clearContent();
      sheet.getRange("M2").setValue(historicalMode ? "Внесение старой поставки" : "Новая поставка");
    }
  } else {
    sheet.getRange("M2").setValue(historicalMode ? "Внесение старой поставки" : "Новая поставка");
  }
  sheet.setHiddenGridlines(true);
  di3RefreshSupplyFormValidations();
  var selectedSupplyNumber = String(sheet.getRange(DI3_SUPPLY_FORM.number).getValue() || "").trim();
  di3RefreshSupplyDatePanel_(selectedSupplyNumber ? di3FindSupplyByNumber_(selectedSupplyNumber) : null);
  di3InstallSupplyFormTrigger_();
  return { status: "READY", sheet: DI3_SUPPLY_FORM_SHEET, products: di3ListActiveProductsForWarehouse().length };
}

/** Normalize form values before hashing; formulas/rendered totals are deliberately excluded. */
function di3NormalizeSupplyFormStateValue_(value) {
  if (value instanceof Date) return isNaN(value.getTime()) ? "" : value.toISOString();
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return value.map(di3NormalizeSupplyFormStateValue_);
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "boolean") return value;
  return String(value);
}

/** Pure payload builder for the editable cells in the Supply Workspace. */
function di3BuildSupplyFormStatePayload_(fields) {
  fields = fields || {};
  return {
    document: di3NormalizeSupplyFormStateValue_(fields.document || []), // B3:B8
    dates: di3NormalizeSupplyFormStateValue_(fields.dates || []),       // G2:G7
    times: di3NormalizeSupplyFormStateValue_(fields.times || []),       // H5:H7
    lines: di3NormalizeSupplyFormStateValue_(fields.lines || []),       // A12:D31
    reason: di3NormalizeSupplyFormStateValue_(fields.reason == null ? "" : fields.reason) // M9
  };
}

function di3GetSupplyFormStateHash_(sheet) {
  if (!sheet) throw new Error("Для проверки состояния формы нужен лист поставки.");
  if (typeof di3Sha256JsonHex !== "function") {
    throw new Error("SHA-256 helper для контроля формы не загружен. Проверь модуль CryptoServices.");
  }
  var payload = di3BuildSupplyFormStatePayload_({
    document: sheet.getRange("B3:B8").getValues(),
    dates: sheet.getRange("G2:G7").getValues(),
    times: sheet.getRange("H5:H7").getDisplayValues(),
    lines: sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 4).getValues(),
    reason: sheet.getRange("M9").getValue()
  });
  return di3Sha256JsonHex(payload);
}

/** Public cross-module facade for resetting the supply-form state baseline. */
function di3SetSupplyFormStateBaseline(sheet) {
  return di3SetSupplyFormStateBaseline_(sheet);
}

function di3SetSupplyFormStateBaseline_(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var hash = di3GetSupplyFormStateHash_(sheet);
  sheet.getRange(DI3_SUPPLY_FORM.formStateBaseline).setValue(hash);
  sheet.getRange(DI3_SUPPLY_FORM.pendingSelector + ":" + DI3_SUPPLY_FORM.previousSelector).clearContent();
  return hash;
}

function di3HasSupplyFormUserData_(sheet) {
  function hasValue(value) { return value !== "" && value !== null && value !== undefined; }
  var documentValues = sheet.getRange("B3:B8").getValues();
  var stageDates = sheet.getRange("G3:G7").getValues();
  var stageTimes = sheet.getRange("H5:H7").getDisplayValues();
  var lines = sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 4).getValues();
  var reason = sheet.getRange("M9").getValue();
  if (documentValues.some(function (row) { return hasValue(row[0]); })) return true;
  if (stageDates.some(function (row) { return hasValue(row[0]); })) return true;
  if (stageTimes.some(function (row) { return hasValue(row[0]); })) return true;
  if (lines.some(function (row) { return row.some(hasValue); })) return true;
  if (hasValue(reason)) return true;
  // G2 is prefilled with today's date for a new blank supply. Treat another date
  // as user data, while avoiding a false warning on a pristine, upgraded form.
  var orderDate = sheet.getRange("G2").getValue();
  if (hasValue(orderDate)) {
    if (!(orderDate instanceof Date) || isNaN(orderDate.getTime())) return true;
    var tz = di3GetConfiguredTimeZone();
    var orderKey = Utilities.formatDate(orderDate, tz, "yyyy-MM-dd");
    var todayKey = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
    if (orderKey !== todayKey) return true;
  }
  return false;
}

/** True means the current editable form differs from the last explicit load/reset baseline. */
/** Public cross-module facade for read-only supply-form dirty-state detection. */
function di3HasUnsavedSupplyFormChanges(sheet) {
  return di3HasUnsavedSupplyFormChanges_(sheet);
}

function di3HasUnsavedSupplyFormChanges_(sheet) {
  sheet = sheet || di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  var baseline = String(sheet.getRange(DI3_SUPPLY_FORM.formStateBaseline).getValue() || "").trim();
  if (!baseline) return di3HasSupplyFormUserData_(sheet); // Legacy form: fail safe.
  return di3GetSupplyFormStateHash_(sheet) !== baseline;
}

function di3ConfirmSupplyFormDiscard_(title, message) {
  var ui = SpreadsheetApp.getUi();
  return ui.alert(title, message, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

function di3ShouldConfirmSupplyFormDiscard_(hasUnsavedChanges, options) {
  return hasUnsavedChanges === true && !(options && options.skipUnsavedConfirmation === true);
}

/** Public cross-module facade for resolving the current supply-form selector value. */
function di3GetCurrentSupplyFormSelector(sheet) {
  return di3GetCurrentSupplyFormSelector_(sheet);
}

function di3GetCurrentSupplyFormSelector_(sheet) {
  var supplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var supply = supplyId ? di3GetSupplyById(supplyId) : null;
  return supply ? String(supply.supply_number || "") : "";
}

function di3NewSupplyForm(options) {
  options = options || {};
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  if (String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT") {
    throw new Error("Сначала сохрани или отмени полную корректировку поставки. Новая поставка не должна очищать несохранённые изменения.");
  }
  if (di3ShouldConfirmSupplyFormDiscard_(di3HasUnsavedSupplyFormChanges_(sheet), options)) {
    var confirmed = di3ConfirmSupplyFormDiscard_("Очистить текущую форму поставки?",
      "В форме есть несохранённые изменения. Команда «Новая поставка» очистит реквизиты, даты и товарные строки. Уже сохранённые документы и складские движения не удаляются. Продолжить?");
    if (!confirmed) return { status: "CANCELLED_BY_USER", cleared: false };
  }
  sheet.getRange("B2:B8").clearContent();
  sheet.getRange("G2:G7").clearContent();
  sheet.getRange("H5:H7").clearContent();
  sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 10).clearContent();
  // Adjacent transient form fields are cleared in one range call each.
  sheet.getRange("M4:M9").clearContent();
  sheet.getRange("N2:N7").clearContent();
  sheet.getRange("M2").setValue("Новая поставка");
  sheet.getRange("G2").setValue(di3ParseSupplyCalendarDate_(new Date(), "Дата создания заказа в магазине"));
  // Clearing values does not remove existing data validations. Keep the
  // installed product/money/selector rules instead of rebuilding catalogue
  // indexes and both supply summaries on every "New supply" action.
  di3RefreshSupplyDatePanel_(null);
  di3SetSupplyFormStateBaseline_(sheet);
  return { status: "READY", cleared: true };
}

function di3PreviewSupplyDraft() {
  return di3PreviewSupplyForm();
}

function di3LoadSelectedSupplyDraft(options) {
  options = options || {};
  var sheet = di3GetSheetOrThrow(DI3_SUPPLY_FORM_SHEET);
  if (String(sheet.getRange(DI3_SUPPLY_FORM.fullEditMode).getValue() || "") === "FULL_EDIT") {
    var activeNumber = di3GetCurrentSupplyFormSelector_(sheet);
    sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(activeNumber);
    sheet.getRange(DI3_SUPPLY_FORM.pendingSelector + ":" + DI3_SUPPLY_FORM.previousSelector).clearContent();
    throw new Error("Полное редактирование уже включено. Чтобы не потерять изменения, сначала сохрани или отмени корректировку.");
  }
  var pendingNumber = String(sheet.getRange(DI3_SUPPLY_FORM.pendingSelector).getValue() || "").trim();
  var number = pendingNumber || String(sheet.getRange(DI3_SUPPLY_FORM.selector).getValue() || "").trim();
  if (!number) return { loaded: false };
  var currentSupplyId = String(sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).getValue() || "").trim();
  var currentSupply = currentSupplyId ? di3GetSupplyById(currentSupplyId) : null;
  if (di3ShouldConfirmSupplyFormDiscard_(di3HasUnsavedSupplyFormChanges_(sheet), options)) {
    var confirmed = di3ConfirmSupplyFormDiscard_("Заменить данные формы поставки?",
      "В форме есть несохранённые изменения. При загрузке поставки " + number + " текущие данные формы будут заменены. Документы, уже сохранённые в реестре, не изменяются. Продолжить?");
    if (!confirmed) {
      var previousNumber = pendingNumber
        ? String(sheet.getRange(DI3_SUPPLY_FORM.previousSelector).getValue() || "")
        : (currentSupply ? String(currentSupply.supply_number || "") : "");
      sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(previousNumber);
      sheet.getRange(DI3_SUPPLY_FORM.pendingSelector + ":" + DI3_SUPPLY_FORM.previousSelector).clearContent();
      return { status: "CANCELLED_BY_USER", loaded: false };
    }
  }
  var supply = di3FindSupplyByNumber_(number);
  if (!supply) throw new Error("Поставка с номером " + number + " не найдена.");
  var items = di3GetSupplyItems_(supply.supply_id);
  if (items.length > DI3_SUPPLY_FORM.lineCount) throw new Error("В поставке " + number + " больше товарных строк, чем поддерживает форма. Автоматическое усечение запрещено.");
  // Resolve the complete display snapshot before changing the current form.
  // Loading an existing document is a view operation: it must not allocate
  // durable product codes, and catalogue failures must leave the form intact.
  var productIndex = di3GetProductFormOptionIndex_(true);
  var output = di3BuildSupplyLoadedLineRows_(items, productIndex);
  // The B2 onEdit handler may have restored the old selector while waiting
  // for a menu confirmation. Commit the requested selector only after the
  // target document, line set and catalogue display snapshot are validated.
  sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(supply.supply_number);
  sheet.getRange(DI3_SUPPLY_FORM.number).setValue(supply.supply_number);
  sheet.getRange(DI3_SUPPLY_FORM.editSupplyId).setValue(String(supply.supply_id));
  sheet.getRange(DI3_SUPPLY_FORM.historicalMode).clearContent();
  sheet.getRange("N4:N7").clearContent();
  sheet.getRange("M9").clearContent();
  sheet.getRange("M2").setValue(di3NormalizeSupplyStatus_(supply.status) === DI3_SUPPLY_STATUS.CREATED
    ? "Редактирование: " + supply.supply_number
    : "Просмотр / этапы: " + supply.supply_number + " — " + di3GetSupplyStatusLabel_(supply.status));
  sheet.getRange("B4:B8").setValues([
    [supply.supplier || ""], [supply.seller_discount_amount], [supply.partner_discount_amount],
    [supply.shipping_amount], [supply.notes || ""]
  ]);
  sheet.getRange("G2:G3").setValues([[supply.supplier_order_date || ""], [supply.expected_received_date || ""]]);
  di3RefreshSupplyDatePanel_(supply);
  sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 10).clearContent();
  if (output.length) sheet.getRange(DI3_SUPPLY_FORM.firstLine, 1, output.length, 4).setValues(output);
  di3RenderSupplyFinancialPreview_({
    lines: items.map(function (item) {
      return {
        base_line_amount: Number(item.base_line_amount),
        allocated_seller_discount: Number(item.allocated_seller_discount),
        allocated_partner_discount: Number(item.allocated_partner_discount),
        allocated_shipping: Number(item.allocated_shipping),
        final_pack_cost: Number(item.final_pack_cost),
        received_units: Number(item.received_units)
      };
    }),
    goods_amount: Number(supply.goods_amount), seller_discount_amount: Number(supply.seller_discount_amount),
    partner_discount_amount: Number(supply.partner_discount_amount), shipping_amount: Number(supply.shipping_amount),
    final_amount: Number(supply.final_amount)
  });
  if (options.skipValidationRefresh !== true) {
    di3RefreshSupplyFormValidations({ productIndex: productIndex });
  }
  di3SetSupplyFormStateBaseline_(sheet);
  return { loaded: true, supply_number: supply.supply_number, items: items.length };
}

function di3InstallSupplyFormTrigger_() {
  return di3InstallUnifiedEditTrigger();
}



function di3SupplyOnOpen() {
  return di3BuildMenus();
}

function di3SetupCatalogAndSupply() {
  di3EnsureCoreFoundationSchemas();
  var products = di3SetupProductsSheet();
  var supply = di3SetupSupplyForm();
  return { status: "READY", products_sheet: products, supply_sheet: supply };
}

