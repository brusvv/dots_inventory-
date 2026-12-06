/** User-facing installation diagnostics and sheet-grid logging entrypoints. */

/**
 * Public menu entrypoint. It preserves the report contract and displays the
 * summary, while the Application module remains read-only and UI-independent.
 */
function di3RunInstallationDiagnostics() {
  var diagnostics = di3BuildInstallationDiagnosticsReport();
  try {
    var message = diagnostics.status === "READY" ? "Критических проблем не найдено." :
      (diagnostics.status === "READY_WITH_WARNINGS" ? diagnostics.warnings.join("\n") : diagnostics.errors.join("\n"));
    di3GetSpreadsheet().toast(message, "Диагностика · " + diagnostics.status, 8);
  } catch (toastError) {}
  return diagnostics;
}

/** Log physical grid dimensions for all v3-owned sheets after setup/compaction. */
function di3LogSheetGridReport() {
  var diagnostics = di3RunInstallationDiagnostics();
  var report = diagnostics.sheet_grids || [];
  if (typeof Logger !== "undefined" && Logger && typeof Logger.log === "function") {
    report.forEach(function (item) {
      Logger.log(item.sheet + " | " + item.rows + "×" + item.columns +
        " | required " + item.required_rows + "×" + item.required_columns +
        " | extra " + item.extra_rows + " rows, " + item.extra_columns + " columns");
    });
  }
  return { status: diagnostics.status, sheets: report };
}
