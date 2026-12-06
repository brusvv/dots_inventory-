/**
 * Domain policy for manual warehouse IN/OUT commands.
 *
 * The caller supplies the product snapshot. This module does not read Sheets,
 * register operations, acquire locks, or perform stock/FIFO writes.
 */
var DI3_STOCK_REASON_LABELS = Object.freeze({
  IN: {
    OLD_STOCK_NO_DOC: "Старые запасы без документа",
    PERSONAL_STOCK: "Личные запасы",
    FREE_GOODS: "Получено бесплатно",
    CUSTOMER_RETURN: "Возврат товара",
    ADJUSTMENT: "Корректировка остатка",
    OTHER: "Другое"
  },
  OUT: {
    TESTING: "Тестирование продукта",
    OFFLINE_SALE: "Продажа вне системы",
    INTERNAL_USE: "Внутреннее использование",
    DAMAGE_LOSS: "Порча / утрата",
    ADJUSTMENT: "Корректировка остатка",
    OTHER: "Другое"
  }
});

/** Public pure policy facade for normalizing a stock cost state. */
function di3NormalizeManualStockCostStatus(value) {
  return di3NormalizeManualStockCostStatus_(value);
}

function di3NormalizeManualStockCostStatus_(value) {
  var text = String(value || "").trim().toUpperCase();
  if (text === "KNOWN" || text === "FREE" || text === "UNKNOWN") return text;
  var localized = String(value || "").trim().toLowerCase();
  if (localized === "известна") return "KNOWN";
  if (localized === "бесплатно") return "FREE";
  if (localized === "неизвестна") return "UNKNOWN";
  return "";
}

/** Public pure policy facade for inbound cost validation. */
function di3ValidateManualInboundCost(costStatus, unitCost) {
  return di3ValidateManualInboundCost_(costStatus, unitCost);
}

function di3ValidateManualInboundCost_(costStatus, unitCost) {
  var status = di3NormalizeManualStockCostStatus_(costStatus);
  if (!status) throw new Error("Для прихода выбери состояние себестоимости: известна, бесплатно или неизвестна.");
  if (status === "UNKNOWN") return { cost_status: status, unit_cost: "" };
  if (status === "FREE") return { cost_status: status, unit_cost: 0 };
  var cost = Number(unitCost);
  if (unitCost === "" || unitCost == null || !Number.isFinite(cost) || cost < 0) {
    throw new Error("Для известной себестоимости укажи неотрицательную стоимость единицы.");
  }
  return { cost_status: status, unit_cost: cost };
}

/** Public pure policy facade for movement reason validation. */
function di3ValidateManualStockReason(movementType, reasonCode, note) {
  return di3ValidateManualStockReason_(movementType, reasonCode, note);
}

function di3ValidateManualStockReason_(movementType, reasonCode, note) {
  var table = DI3_STOCK_REASON_LABELS[movementType];
  if (!table || !Object.prototype.hasOwnProperty.call(table, reasonCode)) {
    throw new Error("Основание операции не подходит выбранному типу движения.");
  }
  if (reasonCode === "OTHER" && !di3NormalizeText(note)) {
    throw new Error("Для основания «Другое» обязательно заполни комментарий.");
  }
}

/**
 * Build the canonical manual movement payload from an already-loaded product.
 * nowValue is an optional deterministic clock input for tests.
 */
function di3BuildManualMovementCommandPolicy(product, command, nowValue) {
  return di3BuildManualMovementCommandPolicy_(product, command, nowValue);
}

function di3BuildManualMovementCommandPolicy_(product, command, nowValue) {
  command = command || {};
  var direction = String(command.direction || "").toUpperCase();
  if (direction !== "IN" && direction !== "OUT") throw new Error("Тип движения должен быть IN или OUT.");
  var productId = String(command.product_id || "");
  if (!product) throw new Error("Выбранный товар не найден в Products.");
  if (product.active === false || String(product.active).toLowerCase() === "false") throw new Error("Выбранный товар отключён.");
  var quantity = Number(command.quantity);
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Количество должно быть положительным целым числом.");
  var effectiveAt = di3ToDate(command.effective_at, "Дата операции");
  var now = nowValue == null ? new Date() : (nowValue instanceof Date ? nowValue : new Date(nowValue));
  if (!Number.isFinite(now.getTime())) throw new Error("Некорректное текущее время для проверки даты операции.");
  if (effectiveAt.getTime() > now.getTime() + 5 * 60 * 1000) {
    throw new Error("Нельзя провести ручное складское движение будущей датой. Для ожидаемого поступления используй документ поставки.");
  }
  var reasonCode = String(command.reason_code || "");
  var note = di3NormalizeText(command.note);
  di3ValidateManualStockReason_(direction, reasonCode, note);
  var cost = null;
  var salePrice = null;
  if (direction === "IN") {
    cost = di3ValidateManualInboundCost_(command.cost_status, command.unit_cost);
    if (reasonCode === "FREE_GOODS" && cost.cost_status !== "FREE") {
      throw new Error("Для основания «Получено бесплатно» себестоимость должна иметь статус «Бесплатно».");
    }
  } else if (reasonCode === "OFFLINE_SALE") {
    salePrice = Number(command.unit_sale_price);
    if (command.unit_sale_price === "" || !Number.isFinite(salePrice) || salePrice <= 0) {
      throw new Error("Для продажи вне системы укажи положительную цену продажи за единицу.");
    }
  } else if (command.unit_sale_price !== "" && command.unit_sale_price != null) {
    salePrice = Number(command.unit_sale_price);
    if (!Number.isFinite(salePrice) || salePrice < 0) throw new Error("Цена продажи должна быть неотрицательной.");
  }
  var token = String(command.request_token || "").trim();
  if (!token) throw new Error("Не найден токен запроса. Обнови форму Менеджера склада.");
  return {
    request_token: token,
    direction: direction,
    product_id: productId,
    quantity: quantity,
    effective_at: effectiveAt.toISOString(),
    reason_code: reasonCode,
    note: note,
    cost_status: cost ? cost.cost_status : "",
    unit_cost: cost ? cost.unit_cost : "",
    unit_sale_price: salePrice == null ? "" : salePrice,
    source_module: "WAREHOUSE_MANAGER"
  };
}
