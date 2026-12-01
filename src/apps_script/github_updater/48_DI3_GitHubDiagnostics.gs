/**
 * Dots Inventory — read-only Apps Script API access diagnostic.
 *
 * This checks Google-side Apps Script API access independently of the GitHub
 * Personal Access Token. It does not write or modify project content.
 */
function di3CheckAppsScriptApiAccessFromMenu() {
  var ui = SpreadsheetApp.getUi();
  try {
    var project = di3GetAppsScriptProjectContent_();
    var fileCount = project && project.content && Array.isArray(project.content.files)
      ? project.content.files.length : 0;
    var message = [
      "Доступ к Apps Script API подтверждён.",
      "Script ID: " + project.script_id,
      "Файлов проекта: " + fileCount,
      "",
      "Проверка только читала содержимое проекта; изменений не выполнялось."
    ].join("\n");
    ui.alert("Dev · Apps Script API", message, ui.ButtonSet.OK);
    return { status: "READY", script_id: project.script_id, file_count: fileCount, read_only: true };
  } catch (error) {
    var detail = error && error.message ? String(error.message) : String(error);
    var message = [
      "Доступ к Apps Script API не подтверждён.",
      detail,
      "",
      "GitHub token не устраняет эту ошибку: это отдельная авторизация Google Apps Script API.",
      "Проверь включение Apps Script API в связанном Google Cloud project и OAuth scopes script.projects.readonly и script.external_request."
    ].join("\n");
    ui.alert("Dev · Apps Script API", message, ui.ButtonSet.OK);
    return { status: "ERROR", read_only: true, error: detail };
  }
}
