/**
 * Dots Inventory — explicitly confirmed GitHub Apps Script installer.
 *
 * This is the only module in the release manager that calls projects.updateContent.
 * It always verifies a Drive source backup and asks for an explicit YES before
 * replacing the complete Apps Script project file set. It never deploys a version,
 * runs setup, migrates schema, rebuilds FIFO or changes spreadsheet data.
 */
var DI3_GITHUB_INSTALL_FORMAT = "dots-inventory-confirmed-install/v1";

function di3AppsScriptFilesFingerprint_(files) {
  if (!Array.isArray(files) || !files.length) throw new Error("Нельзя вычислить fingerprint пустого набора файлов Apps Script.");
  var seen = {};
  var normalized = files.map(function (file) {
    if (!file || !String(file.name || "").trim() || !String(file.type || "").trim() || typeof file.source !== "string") {
      throw new Error("Fingerprint остановлен: файл Apps Script имеет неполные поля.");
    }
    var name = String(file.name), type = String(file.type);
    var key = name.toLowerCase();
    if (seen[key]) throw new Error("Fingerprint остановлен: дублирующееся имя файла между типами " + name + ".");
    seen[key] = true;
    return { name: name, type: type, source: file.source };
  });
  normalized.sort(function (a, b) {
    var ak = a.type.toLowerCase() + "|" + a.name.toLowerCase();
    var bk = b.type.toLowerCase() + "|" + b.name.toLowerCase();
    return ak < bk ? -1 : ak > bk ? 1 : 0;
  });
  return di3Sha256Hex_(JSON.stringify(normalized));
}

function di3VerifyInstallBackupMatches_(envelope, expectedScriptId, expectedFingerprint) {
  var verified = di3VerifyAppsScriptSourceBackupEnvelope_(envelope);
  if (String(verified.script_id) !== String(expectedScriptId)) {
    throw new Error("Резервная копия относится к другому Script ID; установка заблокирована.");
  }
  var backupFingerprint = di3AppsScriptFilesFingerprint_(envelope.payload.files);
  if (backupFingerprint !== expectedFingerprint) {
    throw new Error("Содержимое резервной копии не совпадает с исходным проектом; установка заблокирована.");
  }
  return { status: "VERIFIED", script_id: verified.script_id, file_count: verified.file_count, fingerprint: backupFingerprint };
}

function di3ReadAndVerifyInstallBackup_(backup, expectedScriptId, expectedFingerprint) {
  if (!backup || backup.status !== "VERIFIED" || !backup.file_id) {
    throw new Error("Установка заблокирована: резервная копия Apps Script не подтверждена.");
  }
  var file;
  try { file = DriveApp.getFileById(String(backup.file_id)); }
  catch (error) { throw new Error("Не удалось повторно открыть source backup в Drive: " + (error.message || String(error))); }
  var text = file.getBlob().getDataAsString("UTF-8");
  var envelope;
  try { envelope = JSON.parse(text); }
  catch (error) { throw new Error("Source backup в Drive содержит некорректный JSON; установка заблокирована."); }
  var verified = di3VerifyInstallBackupMatches_(envelope, expectedScriptId, expectedFingerprint);
  var config = di3GetGitHubDeploymentConfig_();
  var fileName = String(file.getName() || "");
  if (fileName !== String(backup.file_name || "") || fileName.indexOf(config.source_backup_prefix) !== 0) {
    throw new Error("Имя файла резервной копии изменилось или не соответствует префиксу; установка заблокирована.");
  }
  var description = String(file.getDescription() || "");
  var descriptionPrefix = "DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:";
  if (description.indexOf(descriptionPrefix) !== 0) {
    throw new Error("В метаданных Drive отсутствует маркер VERIFIED source backup; установка заблокирована.");
  }
  var metadata;
  try { metadata = JSON.parse(description.slice(descriptionPrefix.length)); }
  catch (error) { throw new Error("Метаданные Drive source backup повреждены; установка заблокирована."); }
  if (!metadata || metadata.status !== "VERIFIED" || String(metadata.script_id) !== String(expectedScriptId) ||
      Number(metadata.file_count) !== verified.file_count || metadata.payload_sha256 !== envelope.payload_sha256) {
    throw new Error("Метаданные Drive source backup не совпадают с проверенным содержимым проекта; установка заблокирована.");
  }
  var parents = file.getParents();
  var expectedFolderId = di3GetBackupFolder_().getId();
  var inExpectedFolder = false;
  while (parents.hasNext()) {
    if (String(parents.next().getId()) === String(expectedFolderId)) inExpectedFolder = true;
  }
  if (!inExpectedFolder) throw new Error("Source backup находится вне папки резервных копий Dots Inventory; установка заблокирована.");
  return { file_id: backup.file_id, file_name: fileName, url: file.getUrl(), verification: verified };
}

function di3AssertAppsScriptContentMatches_(expectedFiles, actualFiles) {
  var expected = di3AppsScriptFilesFingerprint_(expectedFiles);
  var actual = di3AppsScriptFilesFingerprint_(actualFiles);
  if (expected !== actual) {
    throw new Error("Проверка после записи не пройдена: фактический набор файлов Apps Script отличается от подготовленного. Резервная копия сохранена; автоматический откат не выполнялся.");
  }
  return { status: "VERIFIED", file_count: actualFiles.length, fingerprint: actual };
}

function di3UpdateAppsScriptProjectContent_(scriptId, files) {
  if (!scriptId || !Array.isArray(files) || !files.length) throw new Error("projects.updateContent: Script ID или полный набор файлов отсутствует.");
  var token = "";
  try { token = String(ScriptApp.getOAuthToken() || ""); }
  catch (error) { throw new Error("Не удалось получить OAuth token для записи Apps Script: " + (error.message || String(error))); }
  if (!token) throw new Error("OAuth token пуст; запись Apps Script запрещена.");
  var url = "https://script.googleapis.com/v1/projects/" + encodeURIComponent(scriptId) + "/content";
  var response;
  try {
    response = UrlFetchApp.fetch(url, {
      method: "put",
      contentType: "application/json",
      payload: JSON.stringify({ files: files }),
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      muteHttpExceptions: true,
      // Never forward the OAuth bearer token through an automatic redirect.
      followRedirects: false
    });
  } catch (error) {
    throw new Error("Вызов Apps Script API projects.updateContent завершился ошибкой. Source backup сохранён. " +
      (error.message || String(error)));
  }
  var code = Number(response.getResponseCode());
  var body = String(response.getContentText() || "");
  if (code !== 200) {
    throw new Error("Apps Script API projects.updateContent вернул HTTP " + code +
      ". Source backup сохранён; проверь проект перед повторной попыткой. Ответ: " + body.slice(0, 700));
  }
  try { return JSON.parse(body); }
  catch (error) { throw new Error("projects.updateContent вернул HTTP 200, но некорректный JSON. Source backup сохранён; требуется ручная проверка."); }
}

function di3InstallLatestGitHubReleaseWithConfirmation() {
  var installStartedAt = Date.now();
  var timings = {};
  function di3MarkInstallStage_(name, startedAt) {
    timings[name] = Date.now() - startedAt;
    try { Logger.log("DI3_INSTALL_TIMING " + JSON.stringify({ stage: name, elapsed_ms: timings[name], timings_ms: timings })); } catch (ignoreTimingLog) {}
  }
  var stageStartedAt = Date.now();
  // The confirmed installer shows one comprehensive YES/NO dialog after backup verification.
  // Suppress the standalone Preview alert here to avoid a redundant blocking modal.
  var preview = di3PrepareGitHubInstallPreview({ suppressUi: true });
  di3MarkInstallStage_("preview", stageStartedAt);
  if (preview && preview.timings_ms) timings.preview_detail = preview.timings_ms;
  if (!preview || preview.status !== "PREVIEW_READY") return { status: "BLOCKED", reason: "PREVIEW_NOT_READY", preview: preview || null };
  if (preview.summary.removed !== 0) throw new Error("Установка заблокирована: preview содержит удаления файлов.");

  // Capture a fresh baseline and ensure it is exactly the project used by preview.
  stageStartedAt = Date.now();
  var baseline = di3GetAppsScriptProjectContent_();
  var baselineFingerprint = di3AppsScriptFilesFingerprint_(baseline.content.files);
  di3MarkInstallStage_("baseline_read_and_fingerprint", stageStartedAt);
  if (baseline.script_id !== preview.project_id || baselineFingerprint !== preview.source_project_fingerprint) {
    throw new Error("Проект изменился после предварительного просмотра. Повтори preview; резервная копия и установка не выполнялись.");
  }

  // The existing D-04 routine writes a source snapshot, reads it back and verifies
  // every source hash. Reopen that exact Drive file and compare it to our baseline.
  stageStartedAt = Date.now();
  var backup = di3CreateAppsScriptSourceBackup(baseline, { suppressUi: true, backupPurpose: "INSTALL_PENDING" });
  di3MarkInstallStage_("backup_create_and_self_verify", stageStartedAt);
  stageStartedAt = Date.now();
  var verifiedBackup = di3ReadAndVerifyInstallBackup_(backup, baseline.script_id, baselineFingerprint);
  di3MarkInstallStage_("backup_reopen_and_verify", stageStartedAt);

  var ui = SpreadsheetApp.getUi();
  var changedNames = preview.diff.added.concat(preview.diff.changed);
  var message = [
    "Источник: " + di3GetGitHubSourceLabel_(preview.release_channel) + (preview.source_branch ? " · ветка: " + preview.source_branch : ""),
    "Релиз: " + preview.release_tag,
    "Commit: " + preview.commit,
    "Проект: " + baseline.script_id,
    "Файлов в полном наборе: " + preview.summary.target_file_count,
    "Новых: " + preview.summary.added + " · изменённых: " + preview.summary.changed +
      " · без изменений: " + preview.summary.unchanged,
    "Сохранено локальных модулей: " + preview.summary.preserved_unmanaged,
    "Сохранено файлов других типов: " + preview.summary.preserved_non_server,
    "Удалений: 0",
    "",
    "Проверенная резервная копия: " + verifiedBackup.file_name,
    "Drive: " + verifiedBackup.url,
    "",
    "Подтверждение заменит ПОЛНОСТЬЮ всё содержимое проекта Apps Script указанным набором файлов.",
    "После записи будет выполнено повторное чтение и сравнение каждого файла.",
    "Развёртывания версий, миграции схемы, setup и перестройка FIFO не запускаются.",
    "",
    "Файлы к добавлению/замене:",
    changedNames.length ? changedNames.slice(0, 30).join("\n") : "Нет — исходники уже совпадают.",
    changedNames.length > 30 ? "… и ещё " + (changedNames.length - 30) + " файлов." : "",
    "",
    "Продолжить установку?"
  ].join("\n");
  stageStartedAt = Date.now();
  var answer = ui.alert("GitHub · подтверждение установки", message, ui.ButtonSet.YES_NO);
  di3MarkInstallStage_("confirmation_dialog_wait", stageStartedAt);
  if (answer !== ui.Button.YES) {
    return { status: "CANCELLED", write_performed: false, backup: verifiedBackup, release_tag: preview.release_tag };
  }

  // Serialize confirmed installs within this Apps Script project. The lock is
  // acquired only after YES and is held through the final guard, write and read-back.
  var installLock = LockService.getScriptLock();
  stageStartedAt = Date.now();
  var lockAcquired = installLock.tryLock(1000);
  di3MarkInstallStage_("lock_wait", stageStartedAt);
  if (!lockAcquired) {
    var lockError = "Другой процесс установки уже выполняется. Запись исходников не производилась. Повтори preview после его завершения.";
    timings.total_before_exit = Date.now() - installStartedAt;
    try { Logger.log("DI3_INSTALL_TIMING " + JSON.stringify({ status: "LOCK_NOT_ACQUIRED", write_performed: false, timings_ms: timings })); } catch (ignoreLockTimingLog) {}
    var lockAlertShown = false;
    var lockAlertError = null;
    try {
      ui.alert("GitHub · установка заблокирована", lockError, ui.ButtonSet.OK);
      lockAlertShown = true;
    } catch (lockAlertException) {
      lockAlertError = lockAlertException && lockAlertException.message
        ? String(lockAlertException.message) : String(lockAlertException);
      try {
        Logger.log("DI3_INSTALL_ALERT_ERROR " + JSON.stringify({
          alert: "LOCK_NOT_ACQUIRED",
          message: lockAlertError,
          write_performed: false
        }));
      } catch (ignoreLockAlertLog) {}
    }
    try {
      Logger.log("DI3_INSTALL_ALERT_RESULT " + JSON.stringify({
        alert: "LOCK_NOT_ACQUIRED",
        shown: lockAlertShown,
        error: lockAlertError,
        write_performed: false
      }));
    } catch (ignoreLockAlertResultLog) {}
    return { status: "LOCK_NOT_ACQUIRED", write_performed: false, backup: verifiedBackup,
      release_tag: preview.release_tag, timings_ms: timings, error: lockError,
      alert_shown: lockAlertShown, alert_error: lockAlertError };
  }
  try {
  // Last-moment concurrency guard: do not overwrite edits made while the dialog
  // was open, and do not proceed if the project identity changed.
  stageStartedAt = Date.now();
  var immediatelyBeforeWrite = di3GetAppsScriptProjectContent_();
  di3MarkInstallStage_("final_project_read", stageStartedAt);
  if (immediatelyBeforeWrite.script_id !== baseline.script_id ||
      di3AppsScriptFilesFingerprint_(immediatelyBeforeWrite.content.files) !== baselineFingerprint) {
    throw new Error("Установка отменена: Apps Script проект изменился после подтверждения резервной копии. Повтори preview и подтверждение.");
  }

  stageStartedAt = Date.now();
  var finalCompatibility = di3GetGitHubInstallCompatibilityReport_({ target_schema_version: preview.target_schema_version, application_time_zone: preview.target_time_zone }, immediatelyBeforeWrite.content.files);
  di3MarkInstallStage_("final_compatibility_check", stageStartedAt);
  if (finalCompatibility.status !== "READY") throw new Error("Установка отменена: совместимость схемы или часовых поясов изменилась после подтверждения:\n• " + finalCompatibility.issues.join("\n• "));

  // The branch may advance while the verified backup and YES/NO dialog are open.
  // Recheck its live HEAD immediately before the write; never install a stale Preview.
  if (preview.release_channel === "branch") {
    stageStartedAt = Date.now();
    di3AssertGitHubBranchHeadUnchanged_(preview.source_branch, preview.commit);
    di3MarkInstallStage_("final_branch_head_check", stageStartedAt);
  }

  var updateResult;
  try {
    stageStartedAt = Date.now();
    updateResult = di3UpdateAppsScriptProjectContent_(baseline.script_id, preview.target_files);
    di3MarkInstallStage_("projects_update_content", stageStartedAt);
  } catch (updateError) {
    di3MarkInstallStage_("projects_update_content", stageStartedAt);
    var updateFailure = {
      status: "UPDATE_RESULT_UNCERTAIN",
      write_performed: "UNKNOWN",
      backup: verifiedBackup,
      release_tag: preview.release_tag,
      error: updateError.message || String(updateError),
      timings_ms: timings
    };
    try { ui.alert("GitHub · результат записи не подтверждён", updateFailure.error +
      "\nНе запускай установку повторно, пока не проверишь текущее содержимое проекта.\nРезервная копия: " +
      verifiedBackup.url, ui.ButtonSet.OK); } catch (ignoreUpdateAlert) {}
    return updateFailure;
  }

  var after;
  try {
    stageStartedAt = Date.now();
    after = di3GetAppsScriptProjectContent_();
    di3MarkInstallStage_("post_write_project_read", stageStartedAt);
  } catch (readAfterError) {
    var readFailure = {
      status: "POST_WRITE_VERIFICATION_UNAVAILABLE",
      write_performed: true,
      backup: verifiedBackup,
      release_tag: preview.release_tag,
      error: readAfterError.message || String(readAfterError)
    };
    try { ui.alert("GitHub · не удалось проверить результат", readFailure.error +
      "\nЗапись была принята API, но повторное чтение не удалось. Резервная копия: " +
      verifiedBackup.url, ui.ButtonSet.OK); } catch (ignoreReadAfterAlert) {}
    return readFailure;
  }
  if (after.script_id !== baseline.script_id) {
    var wrongProjectError = "После записи API вернул другой Script ID.";
    try { ui.alert("GitHub · требуется проверка", wrongProjectError +
      "\nРезервная копия: " + verifiedBackup.url, ui.ButtonSet.OK); } catch (ignoreWrongProjectAlert) {}
    return { status: "POST_WRITE_VERIFICATION_FAILED", write_performed: true, backup: verifiedBackup,
      release_tag: preview.release_tag, error: wrongProjectError };
  }
  var verification;
  try {
    stageStartedAt = Date.now();
    verification = di3AssertAppsScriptContentMatches_(preview.target_files, after.content.files);
    di3MarkInstallStage_("post_write_fingerprint_verify", stageStartedAt);
  }
  catch (verifyError) {
    try { ui.alert("GitHub · требуется проверка", (verifyError.message || String(verifyError)) +
      "\nРезервная копия: " + verifiedBackup.url, ui.ButtonSet.OK); } catch (ignoreVerifyAlert) {}
    return { status: "POST_WRITE_VERIFICATION_FAILED", write_performed: true, backup: verifiedBackup,
      release_tag: preview.release_tag, error: verifyError.message || String(verifyError) };
  }

  var metadataWarning = null;
  try {
    PropertiesService.getScriptProperties().setProperties({
      DI3_INSTALLED_RELEASE_TAG: String(preview.release_tag || ""),
      DI3_INSTALLED_RELEASE_COMMIT: String(preview.commit || ""),
      DI3_INSTALLED_RELEASE_BRANCH: String(preview.source_branch || "")
    });
  } catch (metadataError) {
    metadataWarning = metadataError && metadataError.message ? String(metadataError.message) : String(metadataError);
    try { Logger.log("DI3_INSTALL_METADATA_WARNING " + JSON.stringify({ warning: metadataWarning, source_write_verified: true })); } catch (ignoreMetadataLog) {}
  }
  var retentionReport = null;
  try {
    di3MarkSourceBackupInstallSucceeded_(verifiedBackup);
    retentionReport = di3PruneSuccessfulInstallSourceBackups_();
  } catch (retentionError) {
    retentionReport = { status: "FAILED", error: retentionError.message || String(retentionError) };
    try { Logger.log("DI3_SOURCE_BACKUP_RETENTION_WARNING " + JSON.stringify(retentionReport)); } catch (ignoreRetentionLog) {}
  }
  var result = {
    status: "INSTALLED_AND_VERIFIED",
    write_performed: true,
    release_tag: preview.release_tag,
    release_channel: preview.release_channel,
    source_branch: preview.source_branch || null,
    commit: preview.commit,
    project_id: baseline.script_id,
    file_count: verification.file_count,
    fingerprint: verification.fingerprint,
    backup: verifiedBackup,
    backup_retention: retentionReport,
    metadata_persisted: !metadataWarning,
    metadata_warning: metadataWarning,
    api_update_time: updateResult.updateTime || null,
    verification: verification
  };
  try {
    ui.alert("GitHub · установка проверена", "Исходники релиза установлены и повторно сверены с Apps Script API.\n" +
      "Релиз: " + result.release_tag + "\nФайлов: " + result.file_count +
      "\nРезервная копия: " + verifiedBackup.url +
      "\n\nНикакое развёртывание или изменение данных таблицы не выполнялось.\n" +
      (metadataWarning ? "\nВнимание: исходники проверены, но metadata Script Properties не сохранена: " + metadataWarning + "\n" : "") +
    "Время этапов (мс): " + JSON.stringify(timings), ui.ButtonSet.OK);
  } catch (ignoreSuccessAlert) {}
  timings.total_before_release = Date.now() - installStartedAt;
  result.timings_ms = timings;
  try { Logger.log("DI3_INSTALL_TIMING " + JSON.stringify({ status: result.status, write_performed: result.write_performed, timings_ms: timings })); } catch (ignoreFinalTimingLog) {}
  return result;
  } finally {
    installLock.releaseLock();
  }
}

function di3InstallLatestGitHubReleaseFromMenu() {
  return di3InstallLatestGitHubReleaseWithConfirmation();
}
