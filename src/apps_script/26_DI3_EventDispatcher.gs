/** Dots Inventory v3 — one installable edit trigger with sheet-based routing. */
/**
 * Single entry point for all installable edit events.
 * Specialized handlers remain small and are invoked only for their own workspace.
 */
function di3UnifiedOnEdit(e) {
  if (!e || !e.range || !e.range.getSheet) return;
  var sheetName = e.range.getSheet().getName();

  if (sheetName === DI3_SETTINGS_WORKSPACE_SHEET) {
    var settingsResult = di3SettingsOnEdit(e);
    if (settingsResult && settingsResult.refresh_warehouse_dashboard) {
      try {
        di3RefreshWarehouseDashboard();
        di3GetSpreadsheet_().toast("Целевая маржа сохранена.", "Настройки", 5);
      } catch (refreshError) {
        try { di3RefreshSettingsWorkspace(); } catch (ignoreRefreshSettings) {}
        try {
          di3GetSpreadsheet_().toast(refreshError.message || String(refreshError), "Настройки · ошибка", 8);
        } catch (ignoreToast) {}
      }
    }
    return settingsResult;
  }
  if (sheetName === DI3_FINANCE_DASHBOARD_SHEET) {
    var editedRange = e.range;
    var firstRow = editedRange.getRow();
    var lastRow = firstRow + editedRange.getNumRows() - 1;
    var firstColumn = editedRange.getColumn();
    var lastColumn = firstColumn + editedRange.getNumColumns() - 1;
    if (firstRow <= 3 && lastRow >= 3 &&
        ((firstColumn <= 2 && lastColumn >= 2) || (firstColumn <= 4 && lastColumn >= 4) || (firstColumn <= 6 && lastColumn >= 6))) {
      return di3RefreshFinanceDashboard();
    }
    return;
  }
  if (sheetName === DI3_WAREHOUSE_MANAGER_SHEET) {
    return di3WarehouseManagerOnEdit(e);
  }
  if (sheetName === DI3_PRODUCT_FORM_SHEET) {
    return di3ProductCatalogOnEdit(e);
  }
  if (sheetName === DI3_SUPPLY_FORM_SHEET) {
    return di3SupplyFormOnEdit(e);
  }
  if (sheetName === DI3_WAREHOUSE_DASHBOARD_SHEET ||
      sheetName === DI3_STOCK_JOURNAL_SHEET ||
      sheetName === DI3_FIFO_HISTORY_SHEET) {
    return di3WarehouseViewsOnEdit(e);
  }
  return;
}
