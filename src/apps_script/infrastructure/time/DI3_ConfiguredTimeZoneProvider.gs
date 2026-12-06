/** Apps Script platform adapter for configured and project timezone access. */
function di3ResolveConfiguredTimeZone() {
  return di3ResolveConfiguredTimeZone_();
}

function di3ResolveConfiguredTimeZone_() {
  var value = String(DI3_APP_CONFIG && DI3_APP_CONFIG.TIME_ZONE || "").trim();
  if (!value) throw new Error("DI3_APP_CONFIG.TIME_ZONE не задан. Укажи часовой пояс IANA, например Europe/Moscow.");
  try {
    Utilities.formatDate(new Date(), value, "yyyy-MM-dd HH:mm:ss");
  } catch (error) {
    throw new Error("Некорректный часовой пояс DI3_APP_CONFIG.TIME_ZONE: " + value + ". Используй идентификатор IANA, например Europe/Moscow. " + (error.message || String(error)));
  }
  return value;
}

function di3ResolveScriptTimeZone() {
  return di3ResolveScriptTimeZone_();
}

function di3ResolveScriptTimeZone_() {
  try {
    return typeof Session.getScriptTimeZone === "function" ? String(Session.getScriptTimeZone() || "") : "";
  } catch (error) {
    return "";
  }
}
