/**
 * Dots Inventory — GitHub token settings for developer tools.
 *
 * The token is stored only in Script Properties under the configured property
 * key. It is never displayed, logged, copied to a sheet, or included in source
 * backups. Script Properties are shared by the Apps Script project.
 */
function di3GetGitHubTokenStatus_() {
  var config = di3GetGitHubDeploymentConfig_();
  var propertyKey = String(config.token_property || "DI3_GITHUB_READ_TOKEN").trim();
  var token = "";
  try {
    token = String(PropertiesService.getScriptProperties().getProperty(propertyKey) || "").trim();
  } catch (error) {
    throw new Error("Не удалось прочитать Script Properties: " + (error.message || String(error)));
  }
  return { configured: Boolean(token), property_key: propertyKey };
}

function di3SetGitHubTokenFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var config = di3GetGitHubDeploymentConfig_();
  var propertyKey = String(config.token_property || "DI3_GITHUB_READ_TOKEN").trim();
  var response = ui.prompt(
    "Dev · GitHub token",
    "Вставь GitHub Personal Access Token. Для приватного репозитория достаточно Contents: Read.\n\nТокен будет сохранён в Script Properties проекта и не будет показан повторно.",
    ui.Button.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return { status: "CANCELLED" };
  var token = String(response.getResponseText() || "").trim();
  if (!token || token.length < 20 || token.length > 512 || /\s/.test(token)) {
    ui.alert("Dev · GitHub token", "Токен пустой или имеет некорректный формат. Значение не сохранено.", ui.ButtonSet.OK);
    return { status: "INVALID_TOKEN" };
  }
  PropertiesService.getScriptProperties().setProperty(propertyKey, token);
  ui.alert("Dev · GitHub token", "Токен сохранён в Script Properties. Его значение не отображается.", ui.ButtonSet.OK);
  return { status: "SAVED", property_key: propertyKey };
}

function di3ShowGitHubTokenStatusFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var status = di3GetGitHubTokenStatus_();
  var message = status.configured
    ? "GitHub token настроен.\nХранилище: Script Properties (" + status.property_key + ").\nСам токен не отображается."
    : "GitHub token не настроен.\nДля публичного репозитория updater может работать без токена; для приватного нужен read-only token.";
  ui.alert("Dev · GitHub token", message, ui.ButtonSet.OK);
  return { status: status.configured ? "CONFIGURED" : "NOT_CONFIGURED", property_key: status.property_key };
}

function di3CheckGitHubTokenAccessFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var tokenStatus = di3GetGitHubTokenStatus_();
  var config = di3GetGitHubDeploymentConfig_();
  try {
    var result = di3FetchGitHubJson_("https://api.github.com/repos/" + config.repository);
    if (!result || result.status !== "OK" || !result.data) {
      throw new Error("GitHub API не подтвердил доступ к репозиторию " + config.repository + ".");
    }
    var repositoryName = String(result.data.full_name || config.repository);
    var visibility = result.data.private ? "приватный" : "публичный";
    ui.alert("Dev · проверка GitHub",
      "Доступ к репозиторию подтверждён.\nРепозиторий: " + repositoryName +
      "\nТип: " + visibility +
      "\nАвторизация: " + (tokenStatus.configured ? "сохранённый Script Properties token" : "анонимный запрос, без токена"),
      ui.ButtonSet.OK);
    return { status: "READY", repository: repositoryName, private: Boolean(result.data.private), token_configured: tokenStatus.configured };
  } catch (error) {
    var message = error && error.message ? String(error.message) : String(error);
    ui.alert("Dev · GitHub недоступен", message, ui.ButtonSet.OK);
    return { status: "ERROR", token_configured: tokenStatus.configured, error: message };
  }
}

function di3DeleteGitHubTokenFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var status = di3GetGitHubTokenStatus_();
  if (!status.configured) {
    ui.alert("Dev · GitHub token", "Сохранённый токен не найден.", ui.ButtonSet.OK);
    return { status: "NOT_CONFIGURED" };
  }
  var answer = ui.alert("Dev · удалить GitHub token",
    "Удалить токен из Script Properties? Проверка и загрузка исходников публичного репозитория продолжат работать анонимно, если лимита GitHub API достаточно.",
    ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return { status: "CANCELLED" };
  PropertiesService.getScriptProperties().deleteProperty(status.property_key);
  ui.alert("Dev · GitHub token", "Токен удалён из Script Properties.", ui.ButtonSet.OK);
  return { status: "DELETED", property_key: status.property_key };
}
