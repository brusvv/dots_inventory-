/** Read-only timezone preflight. Spreadsheet timezone is synchronized by setup;
 * Apps Script manifest timezone must be edited by the project owner. */
/** Public read-only timezone preflight used by installation orchestration. */
function di3PreflightTimeZoneConfig() {
  return di3PreflightTimeZoneConfig_();
}

function di3PreflightTimeZoneConfig_() {
  var issues = [];
  var warnings = [];
  var plannedChanges = [];
  var configured = "";
  try { configured = di3GetConfiguredTimeZone(); }
  catch (error) { issues.push(error.message || String(error)); }

  var scriptTimeZone = di3GetScriptTimeZone();
  if (configured && scriptTimeZone && scriptTimeZone !== configured) {
    issues.push("Часовой пояс проекта Apps Script (appsscript.json): " + scriptTimeZone + ". Он должен совпадать с DI3_APP_CONFIG.TIME_ZONE: " + configured + ". Измени поле timeZone в манифесте перед установкой.");
  } else if (configured && !scriptTimeZone) {
    warnings.push("Не удалось прочитать часовой пояс проекта Apps Script. Проверь appsscript.json: timeZone должен быть " + configured + ".");
  }

  var spreadsheetTimeZone = "";
  try { spreadsheetTimeZone = di3GetSpreadsheet().getSpreadsheetTimeZone(); } catch (ignoreSpreadsheetTimeZone) {}
  if (configured && spreadsheetTimeZone && spreadsheetTimeZone !== configured) {
    plannedChanges.push({ type: "SET_SPREADSHEET_TIME_ZONE", from: spreadsheetTimeZone, to: configured });
    warnings.push("Часовой пояс таблицы будет синхронизирован с DI3_APP_CONFIG.TIME_ZONE: " + spreadsheetTimeZone + " → " + configured + ".");
  }
  return {
    status: issues.length ? "BLOCKED" : "READY",
    configured_time_zone: configured,
    script_time_zone: scriptTimeZone,
    spreadsheet_time_zone: spreadsheetTimeZone,
    issues: issues, warnings: warnings, planned_changes: plannedChanges
  };
}

