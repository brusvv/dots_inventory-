function di3ShowTimeZoneConfiguration() {
  var report = di3PreflightTimeZoneConfig_();
  var message = "Конфигурация: " + (report.configured_time_zone || "не задана") +
    " · проект: " + (report.script_time_zone || "неизвестен") +
    " · таблица: " + (report.spreadsheet_time_zone || "неизвестен") +
    (report.issues.length ? " · BLOCKED: " + report.issues.join("; ") : " · READY");
  try { di3GetSpreadsheet().toast(message, "Часовой пояс", 10); } catch (ignoreToast) {}
  return report;
}
