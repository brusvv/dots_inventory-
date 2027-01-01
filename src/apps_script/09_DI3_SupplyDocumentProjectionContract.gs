/** Pure shared contract for persisted Supply document projections. */
function di3NormalizeSupplyProjectionValue(value) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return "";
    return value.toISOString();
  }
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
  if (typeof value === "boolean") return value;
  return String(value);
}

/**
 * Verify the complete document projection against the immutable operation payload.
 * Inputs are repository matches ({row_number, values}); this helper is pure so
 * missing, duplicate, foreign-owned, extra and content-mismatched rows are testable.
 */
function di3AssertSupplyDocumentProjection(
  supplyId, expectedParentRow, actualParentMatches, expectedItemRows, actualItemMatches
) {
  var id = String(supplyId || "");
  if (!id || !Array.isArray(expectedParentRow) || !Array.isArray(expectedItemRows)) {
    throw new Error("Некорректные ожидаемые данные проекции SUPPLY_DOCUMENT_EDIT.");
  }

  function normalized(row) {
    return (row || []).map(di3NormalizeSupplyProjectionValue);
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

