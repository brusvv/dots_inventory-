/** Pack variant helpers. A product may have multiple distinct pack sizes. */
/** Public cross-module facade for the stable product/pack-size identity key. */
function di3BuildPackVariantKey(productId, unitsPerPack) {
  return di3BuildPackVariantKey_(productId, unitsPerPack);
}

function di3BuildPackVariantKey_(productId, unitsPerPack) {
  var units = Number(unitsPerPack);
  if (!productId) throw new Error('Для варианта упаковки не указан product_id.');
  if (!Number.isInteger(units) || units <= 0) {
    throw new Error('Количество единиц в упаковке должно быть положительным целым числом.');
  }
  return String(productId) + "\u001f" + String(units);
}

/** Public cross-module facade for the PackVariants lookup indexes. */
function di3LoadPackVariantIndex() {
  return di3LoadPackVariantIndex_();
}

function di3LoadPackVariantIndex_() {
  var rows = di3ReadTableValues("PackVariants");
  var schema = DI3_TABLE_SCHEMAS.PackVariants;
  var index = {};
  var idIndex = {};
  rows.forEach(function (row, offset) {
    var record = {};
    schema.forEach(function (header, i) { record[header] = row[i]; });
    var key = di3BuildPackVariantKey_(record.product_id, record.units_per_pack);
    var id = String(record.pack_variant_id || "");
    if (!id) throw new Error('PackVariants: отсутствует pack_variant_id в строке ' + (offset + 2));
    if (index[key]) throw new Error('PackVariants: повторяется пара product_id + units_per_pack в строках ' +
      index[key].row_number + ' и ' + (offset + 2) + '.');
    if (idIndex[id]) throw new Error('PackVariants: повторяется pack_variant_id "' + id + '".');
    record.row_number = offset + 2;
    index[key] = record;
    idIndex[id] = record;
  });
  return { byProductAndUnits: index, byId: idIndex };
}

function di3BuildPackVariantRow_(productId, unitsPerPack, timestamp, source) {
  var units = Number(unitsPerPack);
  di3BuildPackVariantKey_(productId, units);
  return [
    di3MakeUuid(),
    productId,
    units,
    units + " шт.",
    true,
    true,
    source || "MANUAL_CATALOG",
    timestamp,
    timestamp
  ];
}

/** Assert that the current synchronous execution owns the ScriptLock. */
function di3AssertPackVariantsLockHeld_() {
  if (typeof DI3_SCRIPT_LOCK_DEPTH_ !== "number" || DI3_SCRIPT_LOCK_DEPTH_ < 1) {
    throw new Error("PackVariants caller-held contract requires an active ScriptLock.");
  }
}

/** Return an active variant or register a new pack configuration. */
function di3GetOrCreatePackVariant(productId, unitsPerPack, source) {
  return di3WithLock(function () {
    return di3GetOrCreatePackVariant_(productId, unitsPerPack, source);
  });
}

/**
 * Cross-module contract for callers that already own ScriptLock.
 * This function never acquires or releases the lock; callers must enter through
 * di3WithLock/di3WithLock_ and keep the lock for the complete operation.
 */
function di3GetOrCreatePackVariantUnderLock(productId, unitsPerPack, source) {
  di3AssertPackVariantsLockHeld_();
  return di3GetOrCreatePackVariant_(productId, unitsPerPack, source);
}

/** Internal implementation for a caller-held ScriptLock. */
function di3GetOrCreatePackVariant_(productId, unitsPerPack, source) {
  var product = di3LoadProductById(productId);
  if (!product) throw new Error('Не найден товар с product_id ' + productId + '.');
  if (product.active === false || String(product.active).toLowerCase() === "false") {
    throw new Error('Товар отключён и не может использоваться в новой поставке.');
  }
  var key = di3BuildPackVariantKey_(productId, unitsPerPack);
  var index = di3LoadPackVariantIndex_();
  var existing = index.byProductAndUnits[key];
  if (existing) {
    if (existing.active === false || String(existing.active).toLowerCase() === "false") {
      throw new Error('Вариант упаковки ' + unitsPerPack + ' шт. отключён.');
    }
    return {
      created: false,
      pack_variant_id: String(existing.pack_variant_id),
      product_id: String(productId),
      units_per_pack: Number(unitsPerPack)
    };
  }
  var row = di3BuildPackVariantRow_(productId, unitsPerPack, new Date(), source || "SUPPLY");
  row[4] = false;
  di3AppendTableRows("PackVariants", [row]);
  return {
    created: true,
    pack_variant_id: String(row[0]),
    product_id: String(productId),
    units_per_pack: Number(unitsPerPack)
  };
}

/**
 * Validate supply lines: same product may appear more than once only when the
 * pack variant differs. Duplicate product_id + pack_variant_id is rejected.
 */
function di3ValidateSupplyPackLines_(lines, variantsById) {
  var seen = {};
  var errors = [];
  (lines || []).forEach(function (line, index) {
    var productId = String(line.product_id || "");
    var variantId = String(line.pack_variant_id || "");
    if (!productId || !variantId) {
      errors.push('Позиция ' + (index + 1) + ': обязательны product_id и pack_variant_id.');
      return;
    }
    if (variantsById) {
      var variant = variantsById[variantId];
      if (!variant) {
        errors.push('Позиция ' + (index + 1) + ': вариант упаковки не найден.');
        return;
      }
      if (String(variant.product_id) !== productId) {
        errors.push('Позиция ' + (index + 1) + ': вариант упаковки принадлежит другому товару.');
        return;
      }
      if (variant.active === false || String(variant.active).toLowerCase() === "false") {
        errors.push('Позиция ' + (index + 1) + ': вариант упаковки отключён.');
        return;
      }
    }
    var key = productId + "\u001f" + variantId;
    if (seen[key] !== undefined) {
      errors.push('Позиции ' + (seen[key] + 1) + ' и ' + (index + 1) +
        ' повторяют один товар и один вариант упаковки.');
    } else {
      seen[key] = index;
    }
  });
  return { valid: errors.length === 0, errors: errors };
}

function di3ValidateSupplyPackLinesAgainstRepository_(lines) {
  var products = di3LoadProductsIndex();
  var variants = di3LoadPackVariantIndex_();
  var errors = [];
  (lines || []).forEach(function (line, index) {
    var product = products.byId[String(line.product_id || "")];
    if (!product) errors.push('Позиция ' + (index + 1) + ': товар не найден.');
    else if (product.active === false || String(product.active).toLowerCase() === "false") {
      errors.push('Позиция ' + (index + 1) + ': товар отключён.');
    }
  });
  if (errors.length) return { valid: false, errors: errors };
  return di3ValidateSupplyPackLines_(lines, variants.byId);
}


/**
 * Cross-module batch contract for a caller-held ScriptLock.
 * Uses caller-owned snapshots and performs at most one PackVariants append.
 */
function di3GetOrCreatePackVariantsUnderLock(requests, source, productsById, variantIndex) {
  di3AssertPackVariantsLockHeld_();
  return di3GetOrCreatePackVariants_(requests, source, productsById, variantIndex);
}

/** Batch variant resolver implementation used by supply form materialization. */
function di3GetOrCreatePackVariants_(requests, source, productsById, variantIndex) {
  if (!Array.isArray(requests)) throw new Error("Для пакетного создания фасовок передай массив позиций.");
  var productMap = productsById || di3LoadProductsIndex().byId;
  var variants = variantIndex || di3LoadPackVariantIndex_();
  var rowsToAppend = [];
  var results = [];

  requests.forEach(function (request, index) {
    var productId = String(request && request.product_id || "");
    var units = Number(request && request.units_per_pack);
    var product = productMap[productId];
    if (!product) throw new Error("Позиция " + (index + 1) + ": не найден товар с product_id " + productId + ".");
    if (product.active === false || String(product.active).toLowerCase() === "false") {
      throw new Error("Позиция " + (index + 1) + ": товар отключён и не может использоваться в новой поставке.");
    }
    var key = di3BuildPackVariantKey_(productId, units);
    var existing = variants.byProductAndUnits[key];
    if (existing) {
      if (existing.active === false || String(existing.active).toLowerCase() === "false") {
        throw new Error("Позиция " + (index + 1) + ": вариант упаковки " + units + " шт. отключён.");
      }
      results.push({
        created: false,
        pack_variant_id: String(existing.pack_variant_id),
        product_id: productId,
        units_per_pack: units
      });
      return;
    }

    var row = di3BuildPackVariantRow_(productId, units, new Date(), source || "SUPPLY");
    row[4] = false;
    var record = {};
    DI3_TABLE_SCHEMAS.PackVariants.forEach(function (header, column) { record[header] = row[column]; });
    record.row_number = null;
    variants.byProductAndUnits[key] = record;
    variants.byId[String(record.pack_variant_id)] = record;
    rowsToAppend.push(row);
    results.push({
      created: true,
      pack_variant_id: String(record.pack_variant_id),
      product_id: productId,
      units_per_pack: units
    });
  });

  if (rowsToAppend.length) di3AppendTableRows("PackVariants", rowsToAppend);
  return results;
}
