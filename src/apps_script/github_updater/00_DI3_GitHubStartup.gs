/**
 * Dots Inventory — safe GitHub updater startup entry point.
 *
 * This is a lightweight operator-facing function for an already initialized
 * spreadsheet-bound Apps Script project. It does not download, replace or
 * mutate source files. It directs the operator to the maintained Branch
 * Selector and the normal Preview → verified backup → YES/NO install flow.
 *
 * Do not use this function as a first-install/bootstrap installer.
 */
function di3GitHubStartup() {
  var ui = SpreadsheetApp.getUi();
  var report = {
    script_id: "",
    spreadsheet_id: "",
    selected_branch: "",
    selected_commit: "",
    installed_release_tag: "",
    installed_release_commit: "",
    installed_release_branch: "",
    installed_metadata_status: "NOT_FOUND",
    status: "READY"
  };

  try {
    report.script_id = String(ScriptApp.getScriptId() || "");
    var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    report.spreadsheet_id = spreadsheet ? String(spreadsheet.getId() || "") : "";
    var properties = PropertiesService.getScriptProperties();
    report.selected_branch = String(properties.getProperty("DI3_GITHUB_SELECTED_BRANCH") || "");
    report.selected_commit = String(properties.getProperty("DI3_GITHUB_SELECTED_COMMIT") || "");
    report.installed_release_tag = String(properties.getProperty("DI3_INSTALLED_RELEASE_TAG") || "");
    report.installed_release_commit = String(properties.getProperty("DI3_INSTALLED_RELEASE_COMMIT") || "");
    report.installed_release_branch = String(properties.getProperty("DI3_INSTALLED_RELEASE_BRANCH") || "");
    report.installed_metadata_status = report.installed_release_tag && report.installed_release_commit
      ? "AVAILABLE" : "NOT_FOUND_OR_INCOMPLETE";

    var hasSelector = typeof di3SelectGitHubSourceBranch === "function";
    var hasPreview = typeof di3PrepareGitHubInstallPreview === "function";
    var hasInstaller = typeof di3InstallLatestGitHubReleaseWithConfirmation === "function";
    if (!report.script_id || !report.spreadsheet_id) {
      report.status = "NOT_BOUND_TO_SPREADSHEET";
    } else if (!hasSelector || !hasPreview || !hasInstaller) {
      report.status = "UPDATER_MODULES_MISSING";
    }
  } catch (error) {
    report.status = "PREFLIGHT_ERROR";
    report.error = error && error.message ? String(error.message) : String(error);
  }

  var lines = [
    "Проверка точки запуска GitHub updater",
    "",
    "Статус: " + report.status,
    "Apps Script ID: " + (report.script_id || "не определён"),
    "Spreadsheet ID: " + (report.spreadsheet_id || "проект не привязан к активной таблице"),
    "Выбранная ветка: " + (report.selected_branch || "нет — используется настроенный канал релиза"),
    "Закреплённый commit для следующей установки: " + (report.selected_commit || "не задан"),
    "",
    "Последняя установленная версия:",
    "Релиз: " + (report.installed_release_tag || "не записан"),
    "Ветка: " + (report.installed_release_branch || "не записана"),
    "Commit: " + (report.installed_release_commit ? report.installed_release_commit.slice(0, 12) : "не записан"),
    "Состояние метаданных: " + report.installed_metadata_status,
    "",
    "Эта функция ничего не записывает в Apps Script, Drive или Google Sheets.",
    "Она не запускает bootstrap, setup, миграции, FIFO, импорт или складские операции."
  ];

  if (report.status === "READY") {
    lines.push(
      "",
      "Следующий шаг: выбери ветку штатной командой di3SelectGitHubSourceBranch(),",
      "затем выполни Preview и установку только через подтверждённый updater."
    );
  } else if (report.status === "UPDATER_MODULES_MISSING") {
    lines.push("", "Не хватает модулей Branch Selector/updater. Не запускай legacy bootstrap автоматически.");
  } else if (report.status === "NOT_BOUND_TO_SPREADSHEET") {
    lines.push("", "Открой Apps Script из целевой Google-таблицы. Эта функция не предназначена для чистого первого запуска.");
  } else if (report.error) {
    lines.push("", "Причина: " + report.error);
  }

  try {
    ui.alert("Dots Inventory · старт GitHub updater", lines.join("\n"), ui.ButtonSet.OK);
  } catch (ignoreUi) {
    try { Logger.log(JSON.stringify(report)); } catch (ignoreLog) {}
  }
  return report;
}
