/** Dots Inventory — money readiness and schema integration.
 * Pure integer-minor-unit arithmetic lives in 30_DI3_MoneyMathCore.gs.
 */
/** Readiness marker. A non-empty legacy workbook must be explicitly rebuilt before new operations. */
function di3EnsureMoneyMinorUnitsState_() {
  var version = typeof di3GetAppMetaValue === "function" ? di3GetAppMetaValue("money_fifo_schema_version") : null;
  var status = typeof di3GetAppMetaValue === "function" ? di3GetAppMetaValue("money_fifo_migration_status") : null;
  if (String(version || "") === DI3_MONEY_FIFO_SCHEMA_VERSION && String(status || "") === "READY") {
    return { status: "READY", version: String(version) };
  }
  var ledger = di3ReadTableValues("StockLedger");
  var lots = di3ReadTableValues("StockLots");
  var allocations = di3ReadTableValues("StockAllocations");
  if (!ledger.length && !lots.length && !allocations.length) {
    di3SetAppMetaValue("money_fifo_schema_version", DI3_MONEY_FIFO_SCHEMA_VERSION);
    di3SetAppMetaValue("money_fifo_migration_status", "READY");
    return { status: "READY", initialized_empty: true, version: DI3_MONEY_FIFO_SCHEMA_VERSION };
  }
  di3SetAppMetaValue("money_fifo_migration_status", "MIGRATION_REQUIRED");
  return { status: "MIGRATION_REQUIRED", version: String(version || ""), lots: lots.length, allocations: allocations.length, movements: ledger.length };
}

/** Public read-only precondition for operations that require the minor-unit FIFO schema. */
function di3AssertMoneyMinorUnitsReady() {
  return di3AssertMoneyMinorUnitsReady_();
}

function di3AssertMoneyMinorUnitsReady_() {
  var status = typeof di3GetAppMetaValue === "function" ? di3GetAppMetaValue("money_fifo_migration_status") : null;
  var version = typeof di3GetAppMetaValue === "function" ? di3GetAppMetaValue("money_fifo_schema_version") : null;
  if (String(status || "") !== "READY" || String(version || "") !== DI3_MONEY_FIFO_SCHEMA_VERSION) {
    throw new Error("Денежная модель FIFO ещё не мигрирована. Создай резервную копию и запусти «Система → Пересчитать FIFO в копейках» перед новыми складскими операциями.");
  }
  return true;
}

/** Add StockLots.total_cost_minor without moving any existing columns. */
function di3UpgradeStockLotsMoneySchema_(forceBackfill) {
  var sheet = di3GetSpreadsheet().getSheetByName("StockLots");
  if (!sheet || sheet.getLastRow() === 0) return { upgraded: false, reason: "SHEET_NOT_CREATED_OR_EMPTY" };
  var header = sheet.getMaxColumns() >= 15 ? di3NormalizeHeader(sheet.getRange(1, 15).getDisplayValue()) : "";
  if (header && header !== "total_cost_minor") throw new Error("StockLots: колонка O занята заголовком «" + header + "». Миграция остановлена.");
  if (!header && di3PreflightHasBodyValues(sheet, 15, 1)) throw new Error("StockLots: колонка O содержит данные при пустом заголовке. Миграция остановлена без перезаписи.");
  if (sheet.getMaxColumns() < 15) sheet.insertColumnsAfter(sheet.getMaxColumns(), 15 - sheet.getMaxColumns());
  if (!header) sheet.getRange(1, 15).setValue("total_cost_minor");
  // A complete money schema is checked by the explicit migration and readiness marker.
  // Do not scan all historical lots on every ordinary stock operation.
  if (header === "total_cost_minor" && !forceBackfill) return { upgraded: false, already_current: true, backfill_skipped: true };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { upgraded: !header, backfilled: 0 };
  var rows = sheet.getRange(2, 1, lastRow - 1, 15).getValues();
  var updates = [];
  rows.forEach(function (row, index) {
    if (!row[0]) return;
    var status = String(row[10] || "UNKNOWN");
    var current = row[14];
    var expected = status === "UNKNOWN" ? "" : (status === "FREE" ? 0 : di3MoneyGetLotTotalCostMinor(row));
    if (status !== "KNOWN" && status !== "FREE" && status !== "UNKNOWN") {
      throw new Error("StockLots: неизвестный cost_status в строке " + (index + 2) + ".");
    }
    if (current !== "" && current != null) {
      if (!Number.isSafeInteger(Number(current)) || Number(current) < 0) throw new Error("StockLots: некорректный total_cost_minor в строке " + (index + 2) + ".");
      if (status !== "UNKNOWN" && Number(current) !== Number(expected)) {
        // Existing exact values are authoritative; expected is only a legacy-derived compatibility check.
        if (header === "total_cost_minor") return;
      }
      return;
    }
    if (status === "UNKNOWN") return;
    updates.push({ row_number: index + 2, value: expected });
  });
  updates.forEach(function (item) { sheet.getRange(item.row_number, 15).setValue(item.value); });
  return { upgraded: !header, backfilled: updates.length };
}

/** Add StockAllocations.allocated_cost_minor. Values are populated by the mandatory full FIFO replay. */
function di3UpgradeStockAllocationsMoneySchema_() {
  var sheet = di3GetSpreadsheet().getSheetByName("StockAllocations");
  if (!sheet || sheet.getLastRow() === 0) return { upgraded: false, reason: "SHEET_NOT_CREATED_OR_EMPTY" };
  var header = sheet.getMaxColumns() >= 14 ? di3NormalizeHeader(sheet.getRange(1, 14).getDisplayValue()) : "";
  if (header && header !== "allocated_cost_minor") throw new Error("StockAllocations: колонка N занята заголовком «" + header + "». Миграция остановлена.");
  if (!header && di3PreflightHasBodyValues(sheet, 14, 1)) throw new Error("StockAllocations: колонка N содержит данные при пустом заголовке. Миграция остановлена без перезаписи.");
  if (sheet.getMaxColumns() < 14) sheet.insertColumnsAfter(sheet.getMaxColumns(), 14 - sheet.getMaxColumns());
  if (!header) sheet.getRange(1, 14).setValue("allocated_cost_minor");
  return { upgraded: !header };
}

/** Validate and explicitly rebuild the active FIFO projection using exact integer minor units. */

/** Public cross-module facade for ensuring minor-unit money state.
 * Callers retain ScriptLock ownership; this facade does not acquire a nested lock.
 */
function di3EnsureMoneyMinorUnitsState() {
  return di3EnsureMoneyMinorUnitsState_();
}
