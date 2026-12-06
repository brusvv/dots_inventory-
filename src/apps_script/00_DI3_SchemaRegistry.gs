/** Dots Inventory v3 schema registry. Standalone application schema; no external data import is included. */

/** Finds a registered row by its first key column. */
function di3FindRowByFirstColumn_(sheetName, key) {
  return di3ReadRowByColumnValue_(sheetName, 0, key);
}

/** Public cross-module facade for first-column row lookup. */
function di3FindRowByFirstColumn(sheetName, key) {
  return di3FindRowByFirstColumn_(sheetName, key);
}

/** Public cross-module facade for first-match lookup by a zero-based column index. */
function di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value) {
  return di3FindRowByColumnValue_(sheetName, columnIndexZeroBased, value);
}

function di3FindRowByColumnValue_(sheetName, columnIndexZeroBased, value) {
  return di3ReadRowByColumnValue_(sheetName, columnIndexZeroBased, value);
}

function di3NormalizeHeader_(value) {
  return String(value == null ? "" : value).trim().replace(/\s+/g, " ");
}

/** Public cross-module facade for normalized schema/header text. */
function di3NormalizeHeader(value) {
  return di3NormalizeHeader_(value);
}

/** Validate all existing target sheets without creating or changing anything. */
/** Public cross-module facade for read-only validation of existing core sheet schemas. */
function di3ValidateExistingCoreSchemas() {
  return di3ValidateExistingCoreSchemas_();
}

function di3ValidateExistingCoreSchemas_() {
  var ss = di3GetSpreadsheet();
  var issues = [];
  DI3_CORE_TABLE_NAMES.forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) return;
    var expected = DI3_TABLE_SCHEMAS[name];
    var lastColumn = sheet.getLastColumn();
    var readableWidth = Math.min(expected.length, sheet.getMaxColumns());
    var actual = (readableWidth ? sheet.getRange(1, 1, 1, readableWidth).getDisplayValues()[0] : [])
      .map(di3NormalizeHeader_);
    while (actual.length < expected.length) actual.push("");
    var blank = actual.every(function (value) { return value === ""; });
    if (blank) {
      if (sheet.getLastRow() > 1) {
        issues.push(name + ': заголовки пустые, но ниже есть данные.');
      }
      return;
    }
    var compatibleLegacy = false;
    if (name === "V3_Orders") {
      var legacyOrder23 = expected.slice(0, 23).every(function (header, index) { return actual[index] === header; }) &&
        actual.slice(23).every(function (value) { return value === ""; });
      var settlementOrder28 = expected.slice(0, 28).every(function (header, index) { return actual[index] === header; }) &&
        actual[28] === "" && actual[29] === "";
      var commissionPayerOrder29 = expected.slice(0, 29).every(function (header, index) { return actual[index] === header; }) &&
        actual[29] === "";
      compatibleLegacy = legacyOrder23 || settlementOrder28 || commissionPayerOrder29;
    } else if (name === "V3_Supplies") {
      var supplies17 = expected.slice(0, 17).every(function (header, index) { return actual[index] === header; });
      var planningTail = actual.slice(17, 19);
      compatibleLegacy = supplies17 && (planningTail.every(function (value) { return value === ""; }) ||
        (planningTail[0] === "supplier_order_date" && planningTail[1] === ""));
    } else if (name === "StockLots") {
      var lots13 = expected.slice(0, 13).every(function (header, index) { return actual[index] === header; });
      var lots14 = expected.slice(0, 14).every(function (header, index) { return actual[index] === header; });
      compatibleLegacy = lots13 || lots14;
    } else if (name === "StockAllocations") {
      compatibleLegacy = expected.slice(0, 13).every(function (header, index) { return actual[index] === header; });
    }
    if (!compatibleLegacy) {
      for (var i = 0; i < expected.length; i++) {
        if (actual[i] !== expected[i]) {
          issues.push(name + '! колонка ' + (i + 1) + ': ожидался заголовок "' +
            expected[i] + '", найден "' + actual[i] + '".');
          break;
        }
      }
    }
    if (lastColumn > expected.length) {
      var extra = sheet.getRange(1, expected.length + 1, 1, lastColumn - expected.length)
        .getDisplayValues()[0];
      if (extra.some(function (value) { return di3NormalizeHeader_(value) !== ""; })) {
        issues.push(name + ': обнаружены дополнительные заголовки справа от ожидаемой схемы.');
      }
    }
  });
  return issues;
}

/** Ensure a sheet has just enough grid to hold the requested working area. */
function di3GetFormRequestToken_(formKey) {
  var key = "DI3_FORM_REQUEST_TOKEN_" + String(formKey || "").toUpperCase();
  var properties = di3DocumentProperties();
  var token = properties.getProperty(key);
  if (!token) {
    token = di3MakeUuid();
    properties.setProperty(key, token);
  }
  return token;
}

function di3RotateFormRequestToken_(formKey) {
  var key = "DI3_FORM_REQUEST_TOKEN_" + String(formKey || "").toUpperCase();
  var token = di3MakeUuid();
  di3DocumentProperties().setProperty(key, token);
  return token;
}

/** Move an old hidden-cell anti-duplicate token into DocumentProperties, then clear the cell. */
function di3AdoptLegacyFormRequestToken_(formKey, sheet, legacyCellA1) {
  var key = "DI3_FORM_REQUEST_TOKEN_" + String(formKey || "").toUpperCase();
  var properties = di3DocumentProperties();
  var stored = properties.getProperty(key);
  var legacy = String(sheet.getRange(legacyCellA1).getValue() || "").trim();
  if (!stored && legacy) properties.setProperty(key, legacy);
  sheet.getRange(legacyCellA1).clearContent();
  return di3GetFormRequestToken_(formKey);
}

/** Public cross-module facade for retrieving or creating a form request token. */
function di3GetFormRequestToken(formKey) {
  return di3GetFormRequestToken_(formKey);
}

/** Public cross-module facade for rotating a form request token. */
function di3RotateFormRequestToken(formKey) {
  return di3RotateFormRequestToken_(formKey);
}

/** Public cross-module facade for adopting a legacy hidden-cell form token. */
function di3AdoptLegacyFormRequestToken(formKey, sheet, legacyCellA1) {
  return di3AdoptLegacyFormRequestToken_(formKey, sheet, legacyCellA1);
}

/** Add remaining_quantity to the known 13-column StockLots predecessor without moving existing columns. */
function di3UpgradeStockLotsSchema_() {
  var ss = di3GetSpreadsheet();
  var sheet = ss.getSheetByName("StockLots");
  if (!sheet || sheet.getLastRow() === 0) return { upgraded: false, reason: "SHEET_NOT_CREATED_OR_EMPTY" };
  var oldWidth = 13;
  var oldHeaders = DI3_TABLE_SCHEMAS.StockLots.slice(0, oldWidth);
  var actualPrefix = sheet.getRange(1, 1, 1, oldWidth).getDisplayValues()[0].map(di3NormalizeHeader_);
  if (!oldHeaders.every(function (header, index) { return actualPrefix[index] === header; })) {
    var currentRemaining = sheet.getMaxColumns() >= 14 ? di3NormalizeHeader_(sheet.getRange(1, 14).getDisplayValue()) : "";
    if (currentRemaining === "remaining_quantity") return { upgraded: false, reason: "ALREADY_CURRENT" };
    throw new Error("StockLots: несовместимая схема. Обновление remaining_quantity остановлено без изменений.");
  }
  if (sheet.getMaxColumns() < 14) sheet.insertColumnsAfter(sheet.getMaxColumns(), 14 - sheet.getMaxColumns());
  var lastHeader = di3NormalizeHeader_(sheet.getRange(1, 14).getDisplayValue());
  if (lastHeader && lastHeader !== "remaining_quantity") {
    throw new Error("StockLots: колонка N занята заголовком «" + lastHeader + "». Автоматическое обновление остановлено.");
  }
  if (!lastHeader) {
    if (di3PreflightHasBodyValues_(sheet, 14, 1)) {
      throw new Error("StockLots: колонка remaining_quantity содержит данные при пустом заголовке. Обновление остановлено без перезаписи.");
    }
    sheet.getRange(1, 14).setValue("remaining_quantity");
    sheet.getRange(1, 14).setFontWeight("bold");
  }
  return { upgraded: !lastHeader, added_column: "remaining_quantity" };
}

/** Add planning dates to the known 18-column Supplies schema without moving existing data. */
function di3PreflightHasBodyValues_(sheet, startColumn, width) {
  var lastRow = sheet.getLastRow();
  var available = Math.min(width, sheet.getMaxColumns() - startColumn + 1);
  if (lastRow < 2 || available <= 0) return false;
  var values = sheet.getRange(2, startColumn, lastRow - 1, available).getValues();
  return values.some(function (row) {
    return row.some(function (value) { return value !== "" && value != null; });
  });
}

/** Public cross-module facade for checking whether a column range contains body data. */
function di3PreflightHasBodyValues(sheet, startColumn, width) {
  return di3PreflightHasBodyValues_(sheet, startColumn, width);
}

function di3UpgradeSupplyPlanningDatesSchema_() {
  var sheet = di3GetSpreadsheet().getSheetByName("V3_Supplies");
  if (!sheet || sheet.getLastRow() === 0) return { upgraded: false, reason: "SHEET_NOT_CREATED_OR_EMPTY" };
  var oldHeaders = DI3_TABLE_SCHEMAS.V3_Supplies.slice(0, 17);
  var expectedTail = ["supplier_order_date", "expected_received_date"];
  var readableWidth = Math.min(19, sheet.getMaxColumns());
  var actual = sheet.getRange(1, 1, 1, Math.max(17, readableWidth)).getDisplayValues()[0].map(di3NormalizeHeader_);
  while (actual.length < 19) actual.push("");
  if (!oldHeaders.every(function (header, index) { return actual[index] === header; })) {
    throw new Error("V3_Supplies: несовместимый базовый заголовок. Добавление плановых дат остановлено без изменений.");
  }
  for (var i = 0; i < 2; i++) {
    if (actual[17 + i] && actual[17 + i] !== expectedTail[i]) {
      throw new Error("V3_Supplies: колонка " + (18 + i) + " занята неизвестным заголовком «" + actual[17 + i] + "». Обновление остановлено.");
    }
    if (!actual[17 + i] && sheet.getMaxColumns() >= 18 + i && sheet.getLastRow() > 1) {
      var body = sheet.getRange(2, 18 + i, sheet.getLastRow() - 1, 1).getValues();
      if (body.some(function (row) { return row[0] !== "" && row[0] != null; })) {
        throw new Error("V3_Supplies: колонка " + (18 + i) + " содержит данные при пустом заголовке. Плановые даты не будут перезаписывать данные.");
      }
    }
  }
  var changed = false;
  if (sheet.getMaxColumns() < 19) sheet.insertColumnsAfter(sheet.getMaxColumns(), 19 - sheet.getMaxColumns());
  for (var j = 0; j < 2; j++) {
    if (!actual[17 + j]) {
      sheet.getRange(1, 18 + j).setValue(expectedTail[j]).setFontWeight("bold");
      changed = true;
    }
  }
  di3CompactSheet(sheet, Math.max(1, sheet.getLastRow()), 19);
  return { upgraded: changed, added_columns: changed ? expectedTail.filter(function (_, index) { return !actual[17 + index]; }) : [] };
}

/** Create missing v3 tables, or initialize a completely empty existing sheet. */
function di3EnsureCoreFoundationSchemas_(allowPlannedSchemaMigrations) {
  // This helper only ensures base tables. Existing-workbook migrations are dispatched
  // explicitly by setup after Dry Run and a verified backup; ordinary calls never migrate.
  var ss = di3GetSpreadsheet();
  var created = [];
  DI3_CORE_TABLE_NAMES.forEach(function (name) {
    var headers = DI3_TABLE_SCHEMAS[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      created.push(name);
      di3PrepareNewSheet(sheet, 1, headers.length);
    }
    if (sheet.getMaxColumns() < headers.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
    }
    var actual = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0]
      .map(di3NormalizeHeader_);
    var blank = actual.every(function (value) { return value === ""; });
    if (blank) {
      if (sheet.getLastRow() > 1) {
        throw new Error(name + ': нельзя установить заголовки — ниже уже есть данные.');
      }
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      di3SetFrozenRowsSafely(sheet, 1);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
      if (name === "V3_Orders" && headers.length === 30 && sheet.getMaxRows() > 1) {
        sheet.getRange(2, 30, sheet.getMaxRows() - 1, 1).setNumberFormat("dd.mm.yyyy");
      }
      di3CompactSheet(sheet, DI3_TABLE_MIN_ROWS[name] || 1, headers.length);
      return;
    }
    // During the explicit setup/migration path only, permit the validated v3 order prefix
    // to reach Schema Versioning. The v4 migration itself journals and fills column AD.
    if (name === "V3_Orders" && allowPlannedSchemaMigrations === true &&
        headers.length === 30 && headers[29] === "business_date" &&
        headers.slice(0, 29).every(function (header, index) { return actual[index] === header; }) &&
        actual[29] === "") {
      if (sheet.getMaxRows() > 1) sheet.getRange(2, 30, sheet.getMaxRows() - 1, 1).setNumberFormat("dd.mm.yyyy");
      di3CompactSheet(sheet, Math.max(DI3_TABLE_MIN_ROWS[name] || 1, sheet.getLastRow() || 0), 30);
      return;
    }
    for (var i = 0; i < headers.length; i++) {
      if (actual[i] !== headers[i]) {
        throw new Error(name + '! строка 1 не соответствует схеме. Ожидался заголовок "' +
          headers[i] + '", найден "' + actual[i] + '". Ничего не перезаписано.');
      }
    }
    // Product diameter is a textual measurement (for example "6.5"), not a date.
    // Keep its storage column in plain-text mode before any future append/update.
    if (name === "Products" && sheet.getMaxRows() > 1) {
      sheet.getRange(2, 5, sheet.getMaxRows() - 1, 1).setNumberFormat("@");
    }
    if (name === "V3_Orders" && headers.length === 30 && sheet.getMaxRows() > 1) {
      sheet.getRange(2, 30, sheet.getMaxRows() - 1, 1).setNumberFormat("dd.mm.yyyy");
    }
    di3CompactSheet(sheet, Math.max(DI3_TABLE_MIN_ROWS[name] || 1, sheet.getLastRow() || 0), headers.length);
  });
  return created;
}

/** Public cross-module facade for validating and ensuring core schemas. */
function di3EnsureCoreFoundationSchemas(allowPlannedSchemaMigrations) {
  return di3EnsureCoreFoundationSchemas_(allowPlannedSchemaMigrations);
}

function di3GetHeaderMap_(sheetName) {
  var headers = DI3_TABLE_SCHEMAS[sheetName];
  if (!headers) throw new Error('Неизвестная схема: ' + sheetName);
  var sheet = di3GetSheetOrThrow(sheetName);
  var actual = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0]
    .map(di3NormalizeHeader_);
  var map = {};
  headers.forEach(function (header, index) {
    if (actual[index] !== header) {
      throw new Error(sheetName + ': неверный заголовок в колонке ' + (index + 1));
    }
    map[header] = index;
  });
  return map;
}

function di3ReadTableValues_(sheetName) {
  var sheet = di3GetSheetOrThrow(sheetName);
  var width = DI3_TABLE_SCHEMAS[sheetName].length;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, width).getValues();
}

/** Public cross-module facade for reading all data rows from a registered table. */
function di3ReadTableValues(sheetName) {
  return di3ReadTableValues_(sheetName);
}

/**
 * Read only rows matching one exact key in a known column.
 * TextFinder searches the key column server-side; matching full rows are fetched
 * in contiguous blocks so callers avoid transferring the entire repository.
 * The returned rows retain physical sheet row numbers for safe targeted updates.
 */
function di3ReadRowsByColumnValue_(sheetName, columnIndexZeroBased, value) {
  var schema = DI3_TABLE_SCHEMAS[sheetName];
  if (!schema) throw new Error("Неизвестная системная таблица: " + sheetName);
  var columnIndex = Number(columnIndexZeroBased);
  if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= schema.length) {
    throw new Error("Некорректный индекс колонки поиска для " + sheetName + ": " + columnIndexZeroBased);
  }
  if (value == null || String(value) === "") return [];

  var sheet = di3GetSheetOrThrow(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var target = String(value);
  var matches = [];
  var searchRange = sheet.getRange(2, columnIndex + 1, lastRow - 1, 1);

  if (typeof searchRange.createTextFinder === "function") {
    var finder = searchRange.createTextFinder(target)
      .matchCase(true)
      .matchEntireCell(true)
      .matchFormulaText(false)
      .useRegularExpression(false);
    matches = finder.findAll().map(function (range) { return range.getRow(); });
  } else {
    // Compatibility fallback for test doubles or older non-GAS adapters.
    var fallbackRows = di3ReadTableValues_(sheetName);
    fallbackRows.forEach(function (row, index) {
      if (String(row[columnIndex]) === target) matches.push(index + 2);
    });
  }

  if (!matches.length) return [];
  matches = matches.filter(function (rowNumber, index, all) {
    return Number.isInteger(rowNumber) && rowNumber >= 2 && all.indexOf(rowNumber) === index;
  }).sort(function (a, b) { return a - b; });

  var result = [];
  var groupStart = matches[0];
  var previousRow = matches[0];
  function flushGroup_(start, end) {
    var block = sheet.getRange(start, 1, end - start + 1, schema.length).getValues();
    block.forEach(function (row, offset) {
      // Preserve the old String(rawValue) equality even if TextFinder's display layer
      // yields a false-positive because of formatting or a formula's display value.
      if (String(row[columnIndex]) !== target) return;
      result.push({ row_number: start + offset, values: row });
    });
  }
  for (var i = 1; i < matches.length; i++) {
    if (matches[i] !== previousRow + 1) {
      flushGroup_(groupStart, previousRow);
      groupStart = matches[i];
    }
    previousRow = matches[i];
  }
  flushGroup_(groupStart, previousRow);
  return result;
}

/** Find rows matching any exact key with server-side TextFinder, then read only matching row blocks. */
/** Public exact-key read API; returns physical row numbers and full matching rows. */
function di3ReadRowsByColumnValuesExact(sheetName, columnIndexZeroBased, values) {
  return di3ReadRowsByColumnValuesViaTextFinder_(sheetName, columnIndexZeroBased, values);
}

function di3ReadRowsByColumnValuesViaTextFinder_(sheetName, columnIndexZeroBased, values) {
  if (!Array.isArray(values) || !values.length) return [];
  var schema = DI3_TABLE_SCHEMAS[sheetName];
  if (!schema) throw new Error("Неизвестная системная таблица: " + sheetName);
  var columnIndex = Number(columnIndexZeroBased);
  if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= schema.length) {
    throw new Error("Некорректный индекс колонки поиска для " + sheetName + ": " + columnIndexZeroBased);
  }
  var targets = Object.create(null);
  values.forEach(function (value) { if (value != null && String(value) !== "") targets[String(value)] = true; });
  var keys = Object.keys(targets);
  if (!keys.length) return [];
  var sheet = di3GetSheetOrThrow(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var searchRange = sheet.getRange(2, columnIndex + 1, lastRow - 1, 1);
  if (typeof searchRange.createTextFinder !== "function") {
    return di3ReadRowsByColumnValues_(sheetName, columnIndex, keys);
  }
  var rowSet = Object.create(null);
  // A small exact-key set (for example, three pending statuses) can be searched
  // with one anchored alternation instead of one remote TextFinder call per key.
  // Keep the number of alternatives bounded; large fan-outs use the one-column
  // read helper so regex size and server-side search complexity stay predictable.
  if (keys.length <= 25) {
    var escaped = keys.map(function (key) { return key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); });
    var pattern = "^(?:" + escaped.join("|") + ")$";
    searchRange.createTextFinder(pattern).matchCase(true).matchEntireCell(true)
      .matchFormulaText(false).useRegularExpression(true).findAll().forEach(function (range) {
        var rowNumber = Number(range.getRow());
        if (rowNumber >= 2 && rowNumber <= lastRow) rowSet[rowNumber] = true;
      });
  } else {
    keys.forEach(function (key) {
      searchRange.createTextFinder(key).matchCase(true).matchEntireCell(true)
        .matchFormulaText(false).useRegularExpression(false).findAll().forEach(function (range) {
          var rowNumber = Number(range.getRow());
          if (rowNumber >= 2 && rowNumber <= lastRow) rowSet[rowNumber] = true;
        });
    });
  }
  var rowNumbers = Object.keys(rowSet).map(Number).sort(function (a, b) { return a - b; });
  if (!rowNumbers.length) return [];
  var result = [];
  var groupStart = rowNumbers[0], previousRow = rowNumbers[0];
  function flush(start, end) {
    var block = sheet.getRange(start, 1, end - start + 1, schema.length).getValues();
    block.forEach(function (row, offset) {
      if (Object.prototype.hasOwnProperty.call(targets, String(row[columnIndex]))) {
        result.push({ row_number: start + offset, values: row });
      }
    });
  }
  for (var i = 1; i < rowNumbers.length; i++) {
    if (rowNumbers[i] !== previousRow + 1) {
      flush(groupStart, previousRow);
      groupStart = rowNumbers[i];
    }
    previousRow = rowNumbers[i];
  }
  flush(groupStart, previousRow);
  return result;
}

function di3ReadRowByColumnValue_(sheetName, columnIndexZeroBased, value) {
  var rows = di3ReadRowsByColumnValue_(sheetName, columnIndexZeroBased, value);
  return rows.length ? rows[0] : null;
}

/**
 * Core application-metadata repository.
 * Keep this in SchemaRegistry rather than a feature module: setup, schema
 * versioning, diagnostics and backup metadata all need _AppMeta before FIFO
 * operations are available or initialized.
 */
function di3GetAppMetaValue_(key) {
  var match = di3ReadRowByColumnValue_("_AppMeta", 0, String(key));
  return match ? match.values[1] : null;
}

function di3SetAppMetaValue_(key, value) {
  var match = di3ReadRowByColumnValue_("_AppMeta", 0, String(key));
  var sheet = di3GetSheetOrThrow("_AppMeta");
  if (match) {
    sheet.getRange(Number(match.row_number), 2, 1, 2).setValues([[value, new Date()]]);
    return Number(match.row_number);
  }
  di3AppendTableRows_("_AppMeta", [[String(key), value, new Date()]]);
  return sheet.getLastRow();
}

/** Public cross-module facade for reading an application metadata value. */
function di3GetAppMetaValue(key) {
  return di3GetAppMetaValue_(key);
}

/** Public cross-module facade for setting an application metadata value. */
function di3SetAppMetaValue(key, value) {
  return di3SetAppMetaValue_(key, value);
}

/** Public cross-module facade for a single exact-key repository row read. */
function di3ReadRowsByColumnValue(sheetName, columnIndexZeroBased, value) {
  return di3ReadRowsByColumnValue_(sheetName, columnIndexZeroBased, value);
}

/**
 * Read rows matching any of several exact keys in one repository column.
 * The key column is transferred once, then only matching full-row blocks are read.
 * This is intended for bounded, operation-local fan-out (for example, all items
 * belonging to a set of affected orders), not as a persistent cache.
 */
function di3ReadRowsByColumnValues_(sheetName, columnIndexZeroBased, values) {
  if (!Array.isArray(values) || !values.length) return [];
  var schema = DI3_TABLE_SCHEMAS[sheetName];
  if (!schema) throw new Error("Неизвестная системная таблица: " + sheetName);
  var columnIndex = Number(columnIndexZeroBased);
  if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= schema.length) {
    throw new Error("Некорректный индекс колонки поиска для " + sheetName + ": " + columnIndexZeroBased);
  }
  var targets = Object.create(null);
  values.forEach(function (value) {
    if (value != null && String(value) !== "") targets[String(value)] = true;
  });
  var targetKeys = Object.keys(targets);
  if (!targetKeys.length) return [];
  if (targetKeys.length === 1) return di3ReadRowsByColumnValue_(sheetName, columnIndex, targetKeys[0]);

  var sheet = di3GetSheetOrThrow(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var keyValues = sheet.getRange(2, columnIndex + 1, lastRow - 1, 1).getValues();
  var matches = [];
  keyValues.forEach(function (row, index) {
    if (Object.prototype.hasOwnProperty.call(targets, String(row[0]))) matches.push(index + 2);
  });
  if (!matches.length) return [];

  var result = [];
  var groupStart = matches[0];
  var previousRow = matches[0];
  function flushGroup_(start, end) {
    var block = sheet.getRange(start, 1, end - start + 1, schema.length).getValues();
    block.forEach(function (row, offset) {
      if (!Object.prototype.hasOwnProperty.call(targets, String(row[columnIndex]))) return;
      result.push({ row_number: start + offset, values: row });
    });
  }
  for (var i = 1; i < matches.length; i++) {
    if (matches[i] !== previousRow + 1) {
      flushGroup_(groupStart, previousRow);
      groupStart = matches[i];
    }
    previousRow = matches[i];
  }
  flushGroup_(groupStart, previousRow);
  return result;
}

/** Public cross-module facade for multi-key repository row reads. */
function di3ReadRowsByColumnValues(sheetName, columnIndexZeroBased, values) {
  return di3ReadRowsByColumnValues_(sheetName, columnIndexZeroBased, values);
}

/** Read a single repository column when a caller only needs one index field. */
/** Public cross-module facade for schema-validated single-column table reads. */
function di3ReadTableColumnValues(sheetName, columnIndexZeroBased) {
  return di3ReadTableColumnValues_(sheetName, columnIndexZeroBased);
}

function di3ReadTableColumnValues_(sheetName, columnIndexZeroBased) {
  var schema = DI3_TABLE_SCHEMAS[sheetName];
  var columnIndex = Number(columnIndexZeroBased);
  if (!schema) throw new Error("Неизвестная системная таблица: " + sheetName);
  if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= schema.length) {
    throw new Error("Некорректный индекс колонки для " + sheetName + ": " + columnIndexZeroBased);
  }
  var sheet = di3GetSheetOrThrow(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, columnIndex + 1, lastRow - 1, 1).getValues().map(function (row) { return row[0]; });
}

function di3AppendTableRows_(sheetName, rows) {
  if (!rows || !rows.length) return 0;
  var width = DI3_TABLE_SCHEMAS[sheetName].length;
  rows.forEach(function (row, index) {
    if (!Array.isArray(row) || row.length !== width) {
      throw new Error(sheetName + ': строка ' + (index + 1) + ' имеет неверную ширину.');
    }
  });
  var sheet = di3GetSheetOrThrow(sheetName);
  var startRow = Math.max(sheet.getLastRow(), 1) + 1;
  var requiredLastRow = startRow + rows.length - 1;
  di3EnsureSheetCapacity(sheet, requiredLastRow, width);
  if (sheetName === "Products") sheet.getRange(startRow, 5, rows.length, 1).setNumberFormat("@");
  sheet.getRange(startRow, 1, rows.length, width).setValues(rows);
  return rows.length;
}

/** Public cross-module facade for appending schema-validated table rows. */
function di3AppendTableRows(sheetName, rows) {
  return di3AppendTableRows_(sheetName, rows);
}

function di3ApplyContiguousRowUpdates_(sheetName, updates) {
  if (!updates || !updates.length) return 0;
  var width = DI3_TABLE_SCHEMAS[sheetName].length;
  var sorted = updates.slice().sort(function (a, b) { return a.row_number - b.row_number; });
  var sheet = di3GetSheetOrThrow(sheetName);
  var groups = [];
  sorted.forEach(function (item) {
    if (!Array.isArray(item.values) || item.values.length !== width) {
      throw new Error(sheetName + ': неверная ширина обновляемой строки.');
    }
    var lastGroup = groups.length ? groups[groups.length - 1] : null;
    if (lastGroup && item.row_number === lastGroup.start_row + lastGroup.rows.length) {
      lastGroup.rows.push(item.values);
    } else {
      groups.push({ start_row: item.row_number, rows: [item.values] });
    }
  });
  groups.forEach(function (group) {
    if (sheetName === "Products") sheet.getRange(group.start_row, 5, group.rows.length, 1).setNumberFormat("@");
    sheet.getRange(group.start_row, 1, group.rows.length, width).setValues(group.rows);
  });
  return sorted.length;
}

/** Public cross-module facade for schema-validated contiguous row updates. */
function di3ApplyContiguousRowUpdates(sheetName, updates) {
  return di3ApplyContiguousRowUpdates_(sheetName, updates);
}

/** Public cross-module facade for configured-timezone effective date/time construction. */
function di3BuildEffectiveDateTime(dateValue, timeValue, label) {
  return di3BuildEffectiveDateTime_(dateValue, timeValue, label);
}

function di3BuildEffectiveDateTime_(dateValue, timeValue, label) {
  label = String(label || "Дата и время операции");
  if (!(dateValue instanceof Date) || !Number.isFinite(dateValue.getTime())) {
    throw new Error(label + ": укажи корректную календарную дату.");
  }
  var time = String(timeValue == null ? "" : timeValue).trim();
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new Error(label + ": обязательное время должно быть в формате HH:mm (24 часа).");
  }
  var timezone = di3GetConfiguredTimeZone();
  var dateText = Utilities.formatDate(dateValue, timezone, "yyyy-MM-dd");
  var canonicalText = dateText + " " + time;
  var parsed = Utilities.parseDate(canonicalText, timezone, "yyyy-MM-dd HH:mm");
  if (!(parsed instanceof Date) || !Number.isFinite(parsed.getTime()) ||
      Utilities.formatDate(parsed, timezone, "yyyy-MM-dd HH:mm") !== canonicalText) {
    throw new Error(label + ": дата или локальное время не существует в часовом поясе " + timezone + ".");
  }
  parsed.setSeconds(0, 0);
  return parsed;
}

/** Split a stored event instant into a date-picker value and a visible HH:mm input. */


