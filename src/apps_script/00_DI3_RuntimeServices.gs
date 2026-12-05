/** Dots Inventory — Apps Script runtime adapters and execution lock lifecycle. */

// Execution-local nesting counter: Apps Script executions do not share this state.
// Nested services reuse the outer ScriptLock instead of attempting to acquire it again.
var DI3_SCRIPT_LOCK_DEPTH_ = 0;

function di3MakeUuid_() {
  return Utilities.getUuid();
}

/** Public cross-module facade for generating opaque internal IDs. */
function di3MakeUuid() {
  return di3MakeUuid_();
}

function di3GetSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/** Public cross-module facade for the active Apps Script spreadsheet. */
function di3GetSpreadsheet() {
  return di3GetSpreadsheet_();
}

function di3GetSheetOrThrow_(sheetName) {
  var sheet = di3GetSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Не найден системный лист "' + sheetName + '".');
  return sheet;
}

/** Public cross-module facade for resolving an existing system sheet. */
function di3GetSheetOrThrow(sheetName) {
  return di3GetSheetOrThrow_(sheetName);
}

function di3EnsureSheetCapacity_(sheet, requiredRows, requiredColumns) {
  requiredRows = Math.max(1, Number(requiredRows) || 1);
  requiredColumns = Math.max(1, Number(requiredColumns) || 1);
  var maxRows = sheet.getMaxRows();
  var maxColumns = sheet.getMaxColumns();
  if (maxRows < requiredRows) sheet.insertRowsAfter(maxRows, requiredRows - maxRows);
  if (maxColumns < requiredColumns) sheet.insertColumnsAfter(maxColumns, requiredColumns - maxColumns);
  return { rows: Math.max(maxRows, requiredRows), columns: Math.max(maxColumns, requiredColumns) };
}

/** Safely freeze rows while leaving at least one non-frozen row. */

function di3SetFrozenRowsSafely_(sheet, requestedRows) {
  if (!sheet) throw new Error("di3SetFrozenRowsSafely_: лист не задан.");
  requestedRows = Math.max(0, Math.floor(Number(requestedRows) || 0));
  if (requestedRows === 0) {
    sheet.setFrozenRows(0);
    return { frozen_rows: 0, max_rows: sheet.getMaxRows() };
  }
  var requiredRows = requestedRows + 1;
  var maxRows = sheet.getMaxRows();
  if (maxRows < requiredRows) sheet.insertRowsAfter(maxRows, requiredRows - maxRows);
  sheet.setFrozenRows(requestedRows);
  if (sheet.getFrozenRows() !== requestedRows || sheet.getMaxRows() <= requestedRows) {
    throw new Error("Не удалось безопасно закрепить строки на листе «" + sheet.getName() + "».");
  }
  return { frozen_rows: requestedRows, max_rows: sheet.getMaxRows() };
}

/** Safely freeze columns while leaving at least one non-frozen column. */

function di3SetFrozenColumnsSafely_(sheet, requestedColumns) {
  if (!sheet) throw new Error("di3SetFrozenColumnsSafely_: лист не задан.");
  requestedColumns = Math.max(0, Math.floor(Number(requestedColumns) || 0));
  if (requestedColumns === 0) {
    sheet.setFrozenColumns(0);
    return { frozen_columns: 0, max_columns: sheet.getMaxColumns() };
  }
  var requiredColumns = requestedColumns + 1;
  var maxColumns = sheet.getMaxColumns();
  if (maxColumns < requiredColumns) sheet.insertColumnsAfter(maxColumns, requiredColumns - maxColumns);
  sheet.setFrozenColumns(requestedColumns);
  if (sheet.getFrozenColumns() !== requestedColumns || sheet.getMaxColumns() <= requestedColumns) {
    throw new Error("Не удалось безопасно закрепить столбцы на листе «" + sheet.getName() + "».");
  }
  return { frozen_columns: requestedColumns, max_columns: sheet.getMaxColumns() };
}

/**
 * Trim unused grid while preserving every populated row and column.
 * Apps Script Sheet has deleteRows/deleteColumns; it does NOT have setMaxRows/setMaxColumns.
 * Only v3-owned sheets call this helper. Content outside the used boundary is never deleted.
 */

function di3CompactSheet_(sheet, minimumRows, minimumColumns) {
  if (!sheet) throw new Error("di3CompactSheet_: лист не задан.");
  minimumRows = Math.max(1, Math.floor(Number(minimumRows) || 1));
  minimumColumns = Math.max(1, Math.floor(Number(minimumColumns) || 1));

  // A frozen pane must never consume the complete physical grid. Keep at least
  // one scrollable row and column when trimming compact sheets.
  var frozenRows = Math.max(0, sheet.getFrozenRows ? (sheet.getFrozenRows() || 0) : 0);
  var frozenColumns = Math.max(0, sheet.getFrozenColumns ? (sheet.getFrozenColumns() || 0) : 0);
  var usedRows = Math.max(minimumRows, sheet.getLastRow() || 0, frozenRows + 1);
  var usedColumns = Math.max(minimumColumns, sheet.getLastColumn() || 0, frozenColumns + 1);
  // Preserve any populated cells beyond the nominal schema/working area before trimming.
  di3EnsureSheetCapacity_(sheet, usedRows, usedColumns);
  var maxRows = sheet.getMaxRows();
  var maxColumns = sheet.getMaxColumns();

  if (maxRows > usedRows) {
    if (typeof sheet.deleteRows !== "function") {
      throw new Error("Google Sheets API не предоставляет deleteRows() для листа «" + sheet.getName() + "».");
    }
    sheet.deleteRows(usedRows + 1, maxRows - usedRows);
  }
  if (maxColumns > usedColumns) {
    if (typeof sheet.deleteColumns !== "function") {
      throw new Error("Google Sheets API не предоставляет deleteColumns() для листа «" + sheet.getName() + "».");
    }
    sheet.deleteColumns(usedColumns + 1, maxColumns - usedColumns);
  }

  var finalRows = sheet.getMaxRows();
  var finalColumns = sheet.getMaxColumns();
  if (finalRows < usedRows || finalColumns < usedColumns) {
    throw new Error("Не удалось корректно уплотнить лист «" + sheet.getName() + "»: ожидалось " +
      usedRows + "×" + usedColumns + ", получено " + finalRows + "×" + finalColumns + ".");
  }
  return {
    rows: finalRows,
    columns: finalColumns,
    used_rows: usedRows,
    used_columns: usedColumns,
    deleted_rows: maxRows - finalRows,
    deleted_columns: maxColumns - finalColumns
  };
}

/** Create a compact sheet without Google's default 1,000 × 26 empty grid. */

function di3PrepareNewSheet_(sheet, minimumRows, minimumColumns) {
  if (!sheet) throw new Error("di3PrepareNewSheet_: лист не задан.");
  minimumRows = Math.max(1, Math.floor(Number(minimumRows) || 1));
  minimumColumns = Math.max(1, Math.floor(Number(minimumColumns) || 1));
  di3EnsureSheetCapacity_(sheet, minimumRows, minimumColumns);
  di3CompactSheet_(sheet, minimumRows, minimumColumns);
  return sheet;
}

/** Public cross-module facade for safely trimming unused sheet grid. */
function di3CompactSheet(sheet, minimumRows, minimumColumns) {
  return di3CompactSheet_(sheet, minimumRows, minimumColumns);
}

/** Public cross-module facade for ensuring the requested sheet dimensions. */
function di3EnsureSheetCapacity(sheet, requiredRows, requiredColumns) {
  return di3EnsureSheetCapacity_(sheet, requiredRows, requiredColumns);
}

/** Public cross-module facade for safely freezing header rows. */
function di3SetFrozenRowsSafely(sheet, requestedRows) {
  return di3SetFrozenRowsSafely_(sheet, requestedRows);
}

/** Public cross-module facade for preparing a compact new sheet. */
function di3PrepareNewSheet(sheet, minimumRows, minimumColumns) {
  return di3PrepareNewSheet_(sheet, minimumRows, minimumColumns);
}

function di3DocumentProperties_() {
  var properties = PropertiesService.getDocumentProperties();
  if (!properties) throw new Error("DocumentProperties недоступны. Убедись, что Apps Script привязан к Google-таблице.");
  return properties;
}

/** Public cross-module facade for document-scoped script properties. */
function di3DocumentProperties() {
  return di3DocumentProperties_();
}

/** Public cross-module facade for the synchronous ScriptLock lifecycle. */
function di3WithLock(callback) {
  return di3WithLock_(callback);
}

function di3WithLock_(callback) {
  if (typeof callback !== "function") throw new Error("di3WithLock_: не передана функция операции.");

  // ScriptLock is not reentrant at the service level. Reuse the lock already
  // owned by this synchronous Apps Script execution for nested service calls.
  if (DI3_SCRIPT_LOCK_DEPTH_ > 0) {
    DI3_SCRIPT_LOCK_DEPTH_++;
    try {
      return callback();
    } finally {
      DI3_SCRIPT_LOCK_DEPTH_--;
    }
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    throw new Error('Core Foundation занят другой операцией. Повтори запуск позже.');
  }

  DI3_SCRIPT_LOCK_DEPTH_ = 1;
  var result;
  var callbackError = null;
  var flushError = null;
  var releaseError = null;
  try {
    try {
      result = callback();
    } catch (error) {
      callbackError = error;
    }

    // Google recommends flushing pending SpreadsheetApp changes before
    // releasing the lock, so another execution cannot enter before writes
    // from this critical section have been committed.
    try {
      if (typeof SpreadsheetApp !== "undefined" && SpreadsheetApp && typeof SpreadsheetApp.flush === "function") {
        SpreadsheetApp.flush();
      }
    } catch (error) {
      flushError = error;
    }
  } finally {
    DI3_SCRIPT_LOCK_DEPTH_ = 0;
    try {
      lock.releaseLock();
    } catch (error) {
      releaseError = error;
    }
  }

  if (callbackError) {
    if (flushError) callbackError.di3FlushError = String(flushError && flushError.message || flushError);
    if (releaseError) callbackError.di3ReleaseError = String(releaseError && releaseError.message || releaseError);
    throw callbackError;
  }
  if (flushError) {
    if (releaseError) flushError.di3ReleaseError = String(releaseError && releaseError.message || releaseError);
    throw flushError;
  }
  if (releaseError) throw releaseError;
  return result;
}

/**
 * Combine a calendar-date cell and a mandatory HH:mm text input into one
 * canonical event timestamp in the configured spreadsheet timezone.
 * Date and time remain separate in the UI; the returned Date is the only
 * timestamp passed into immutable operation payloads and FIFO effective_at.
 */

/** Capture the active user's identity; never substitute the effective user. */
function di3CaptureActorContext_(sessionApi) {
  var email = "";
  try {
    var activeSession = sessionApi || Session;
    email = String(activeSession.getActiveUser().getEmail() || "").trim();
  } catch (ignore) {}
  return {
    email: email,
    identity_status: email ? "IDENTIFIED" : "UNAVAILABLE",
    identity_source: email ? "ACTIVE_USER" : "NONE"
  };
}

/** Backwards-compatible string accessor for existing audit columns. */
/** Public cross-module facade for the active user's audit identity. */
function di3GetActorEmail() {
  return di3GetActorEmail_();
}

function di3GetActorEmail_() {
  return di3CaptureActorContext_().email;
}
