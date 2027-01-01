/**
 * GitHub Updater — verified Apps Script source backups and retention.
 *
 * Owns source snapshot envelopes, Drive persistence/read-back verification,
 * install-success marking, retention and the read-only backup inventory UI.
 * Cross-module calls use the public Deployment Manager and Fingerprint APIs.
 */
var DI3_SOURCE_BACKUP_FORMAT = "dots-inventory-appsscript-source-backup/v1";

function di3BuildAppsScriptSourceBackupEnvelope_(project, spreadsheetId, createdAt) {
  if (!project || !project.script_id || !project.content || !Array.isArray(project.content.files) || !project.content.files.length) {
    throw new Error("Нельзя создать backup: данные Apps Script проекта неполны.");
  }
  var hasManifest = project.content.files.some(function (file) {
    return file && file.type === "JSON" && file.name === "appsscript";
  });
  if (!hasManifest) throw new Error("Source backup остановлен: в содержимом проекта отсутствует appsscript.json.");
  var backupNames = {};
  var files = project.content.files.map(function (file) {
    var name = String(file.name || "");
    var type = String(file.type || "");
    var key = name.toLowerCase();
    if (!name || !type || typeof file.source !== "string") {
      throw new Error("Нельзя создать backup: файл проекта имеет неполные метаданные или не содержит source.");
    }
    if (backupNames[key]) throw new Error("Нельзя создать backup: дублирующееся имя файла между типами " + name + ".");
    backupNames[key] = true;
    return {
      name: name,
      type: type,
      source: file.source,
      sha256: di3GetGitHubSha256Hex(file.source),
      size_bytes: Utilities.newBlob(file.source).getBytes().length
    };
  });
  var payload = {
    format: DI3_SOURCE_BACKUP_FORMAT,
    script_id: project.script_id,
    spreadsheet_id: String(spreadsheetId || ""),
    created_at_utc: String(createdAt || new Date().toISOString()),
    file_count: files.length,
    files: files
  };
  var payloadJson = JSON.stringify(payload);
  return {
    format: DI3_SOURCE_BACKUP_FORMAT,
    payload_sha256: di3GetGitHubSha256Hex(payloadJson),
    payload: payload
  };
}

function di3VerifyAppsScriptSourceBackupEnvelope(envelope) {
  if (!envelope || envelope.format !== DI3_SOURCE_BACKUP_FORMAT || !envelope.payload) {
    throw new Error("Неверный формат Apps Script source backup.");
  }
  var payload = envelope.payload;
  if (envelope.payload_sha256 !== di3GetGitHubSha256Hex(JSON.stringify(payload))) {
    throw new Error("Контрольная сумма payload Apps Script source backup не совпадает.");
  }
  if (!payload.script_id || !Array.isArray(payload.files) || !payload.files.length || payload.file_count !== payload.files.length) {
    throw new Error("В Apps Script source backup отсутствуют обязательные файлы проекта.");
  }
  var seen = {};
  payload.files.forEach(function (file) {
    var key = String(file.name || "").toLowerCase();
    if (!file.name || !file.type || typeof file.source !== "string" || seen[key]) {
      throw new Error("Apps Script source backup содержит некорректный или дублирующийся файл (имя должно быть уникальным между типами).");
    }
    seen[key] = true;
    if (di3GetGitHubSha256Hex(file.source) !== file.sha256 ||
        Utilities.newBlob(file.source).getBytes().length !== Number(file.size_bytes)) {
      throw new Error("Проверка SHA-256/размера файла не пройдена: " + file.name + ".");
    }
  });
  return { status: "VERIFIED", file_count: payload.files.length, script_id: payload.script_id };
}

/**
 * Verify a just-written Drive read-back against the exact in-memory envelope.
 * Per-file hashes were computed while building that envelope; the payload digest
 * covers every persisted file and metadata field. A full per-file recheck is still
 * performed after the install confirmation by di3ReadAndVerifyInstallBackup().
 */
function di3VerifyAppsScriptSourceBackupReadback_(savedEnvelope, expectedEnvelope, expectedScriptId, expectedFileCount) {
  if (!savedEnvelope || savedEnvelope.format !== DI3_SOURCE_BACKUP_FORMAT ||
      !savedEnvelope.payload || !expectedEnvelope ||
      savedEnvelope.payload_sha256 !== expectedEnvelope.payload_sha256 ||
      savedEnvelope.payload_sha256 !== di3GetGitHubSha256Hex(JSON.stringify(savedEnvelope.payload))) {
    throw new Error("Source backup read-back: контрольная сумма сохранённого payload не совпала.");
  }
  var payload = savedEnvelope.payload;
  if (String(payload.script_id || "") !== String(expectedScriptId || "") ||
      !Array.isArray(payload.files) || payload.file_count !== expectedFileCount ||
      payload.files.length !== expectedFileCount ||
      !payload.files.some(function (item) { return item.type === "JSON" && item.name === "appsscript"; })) {
    throw new Error("Source backup read-back: состав проекта или Script ID не совпадает.");
  }
  return {
    status: "VERIFIED",
    file_count: payload.files.length,
    script_id: payload.script_id,
    payload_sha256: savedEnvelope.payload_sha256,
    per_file_hashes_verified: true
  };
}

function di3CreateAppsScriptSourceBackup(projectSnapshot, options) {
  options = options || {};
  // Installer may pass its already-read baseline. The snapshot is still bound
  // to this exact Script ID and is independently verified after being saved.
  var project = projectSnapshot || di3GetAppsScriptProjectContent();
  if (!project || !project.content || !Array.isArray(project.content.files) || !project.content.files.length ||
      String(project.script_id || "") !== String(ScriptApp.getScriptId() || "")) {
    throw new Error("Source backup остановлен: переданный snapshot не относится к текущему Apps Script проекту.");
  }
  var spreadsheetId = "";
  try { spreadsheetId = di3GetSpreadsheet().getId(); } catch (ignoreSpreadsheet) {}
  var backupTimings = {};
  var backupStageStartedAt = Date.now();
  var envelope = di3BuildAppsScriptSourceBackupEnvelope_(project, spreadsheetId, new Date().toISOString());
  backupTimings.envelope_build_ms = Date.now() - backupStageStartedAt;
  backupStageStartedAt = Date.now();
  var serialized = JSON.stringify(envelope, null, 2);
  var config = di3GetGitHubDeploymentConfig();
  var byteSize = Utilities.newBlob(serialized).getBytes().length;
  if (byteSize > config.max_source_backup_bytes) {
    throw new Error("Backup остановлен: размер исходников " + byteSize + " байт превышает лимит " +
      config.max_source_backup_bytes + ". Увеличь GITHUB_RELEASE.MAX_SOURCE_BACKUP_BYTES после проверки.");
  }
  var folder = di3GetBackupFolder();
  var timezone = di3GetConfiguredTimeZone();
  var stamp = Utilities.formatDate(new Date(), timezone, "yyyyMMdd_HHmmss");
  var fileName = config.source_backup_prefix + stamp + "_" + Utilities.getUuid().replace(/-/g, "").slice(0, 8) + ".json";
  backupTimings.serialization_and_preflight_ms = Date.now() - backupStageStartedAt;
  backupStageStartedAt = Date.now();
  var file = folder.createFile(fileName, serialized, "application/json");
  backupTimings.drive_create_ms = Date.now() - backupStageStartedAt;
  backupStageStartedAt = Date.now();
  var savedText = "";
  try { savedText = file.getBlob().getDataAsString("UTF-8"); }
  catch (readError) {
    throw new Error("Source backup создан, но не удалось прочитать его для проверки. Файл сохранён: " + file.getId() + ". " +
      (readError.message || String(readError)));
  }
  var savedEnvelope;
  try { savedEnvelope = JSON.parse(savedText); }
  catch (parseError) { throw new Error("Source backup создан, но JSON не читается. Файл сохранён: " + file.getId() + "."); }
  var verification;
  try {
    verification = di3VerifyAppsScriptSourceBackupReadback_(
      savedEnvelope, envelope, project.script_id, project.content.files.length);
  } catch (verificationError) {
    throw new Error("Source backup создан, но read-back не прошёл проверку. Файл сохранён: " +
      file.getId() + ". " + (verificationError.message || String(verificationError)));
  }
  backupTimings.drive_readback_and_digest_verify_ms = Date.now() - backupStageStartedAt;
  backupStageStartedAt = Date.now();
  var backupPurpose = String(options.backupPurpose || "MANUAL").toUpperCase();
  if (["INSTALL_PENDING", "ROLLBACK_PROTECTION", "MANUAL"].indexOf(backupPurpose) === -1) backupPurpose = "MANUAL";
  file.setDescription("DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:" + JSON.stringify({
    status: "VERIFIED",
    purpose: backupPurpose,
    script_id: project.script_id,
    file_count: verification.file_count,
    payload_sha256: savedEnvelope.payload_sha256,
    created_at_utc: savedEnvelope.payload.created_at_utc
  }));
  try { PropertiesService.getScriptProperties().setProperty("DI3_LAST_SOURCE_BACKUP_FILE_ID", file.getId()); }
  catch (ignoreLastBackupProperty) {}
  backupTimings.drive_metadata_and_properties_ms = Date.now() - backupStageStartedAt;
  backupTimings.total_ms = Object.keys(backupTimings).reduce(function (sum, key) {
    return sum + (Number(backupTimings[key]) || 0);
  }, 0);
  try { Logger.log("DI3_SOURCE_BACKUP_TIMING " + JSON.stringify(backupTimings)); } catch (ignoreBackupTimingLog) {}
  var result = {
    status: "VERIFIED",
    file_id: file.getId(),
    file_name: file.getName(),
    url: file.getUrl(),
    folder_url: folder.getUrl(),
    script_id: project.script_id,
    file_count: verification.file_count,
    size_bytes: byteSize,
    payload_sha256: savedEnvelope.payload_sha256,
    includes_appsscript_manifest: savedEnvelope.payload.files.some(function (item) { return item.type === "JSON" && item.name === "appsscript"; }),
    verification: verification
  };
  if (!options.suppressUi) try {
    SpreadsheetApp.getUi().alert("Apps Script · backup VERIFIED",
      "Файл проекта сохранён и повторно прочитан.\nФайлов: " + result.file_count +
      "\nРазмер: " + result.size_bytes + " байт\nappsscript.json включён: " +
      (result.includes_appsscript_manifest ? "да" : "нет") + "\nSHA-256: " + result.payload_sha256 +
      "\n\n" + result.url, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (ignoreBackupUi) {}
  return result;
}

/** Mark a pre-install snapshot as retention-eligible only after post-write verification. */
function di3MarkSourceBackupInstallSucceeded(backup) {
  if (!backup || !backup.file_id) throw new Error("Не указан source backup для фиксации успешной установки.");
  var config = di3GetGitHubDeploymentConfig();
  var file = DriveApp.getFileById(String(backup.file_id));
  if (String(file.getName() || "").indexOf(config.source_backup_prefix) !== 0) throw new Error("Неверный префикс source backup.");
  var prefix = "DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:";
  var description = String(file.getDescription() || "");
  if (description.indexOf(prefix) !== 0) throw new Error("У source backup отсутствуют VERIFIED metadata.");
  var metadata = JSON.parse(description.slice(prefix.length));
  if (!metadata || metadata.status !== "VERIFIED" || String(metadata.script_id) !== String(ScriptApp.getScriptId())) throw new Error("Source backup не прошёл проверку проекта.");
  metadata.purpose = "INSTALL_SUCCESS";
  metadata.install_verified_at_utc = new Date().toISOString();
  file.setDescription(prefix + JSON.stringify(metadata));
  return { status: "MARKED_INSTALL_SUCCESS", file_id: file.getId(), file_name: file.getName() };
}

/** Keep only the newest N verified successful-install snapshots for this Script ID. */
function di3PruneSuccessfulInstallSourceBackups() {
  var retentionStartedAt = Date.now();
  var retentionTimings = {};
  var config = di3GetGitHubDeploymentConfig();
  var policy = config.source_backup_retention;
  var report = { status: "SKIPPED", enabled: policy.enabled, keep_last: policy.keep_last, scanned: 0, eligible: 0, trashed: 0, protected: 0, errors: [] };
  if (!policy.enabled || policy.keep_last === 0) { report.reason = "RETENTION_DISABLED"; return report; }
  var folder = di3GetBackupFolder();
  var files = folder.getFiles();
  var eligible = [];
  var prefix = "DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:";
  var scriptId = String(ScriptApp.getScriptId() || "");
  var scanStartedAt = Date.now();
  while (files.hasNext()) {
    var file = files.next();
    report.scanned++;
    var fileId = "";
    try {
      fileId = String(file.getId() || "");
      var name = String(file.getName() || "");
      if (name.indexOf(config.source_backup_prefix) !== 0) { report.protected++; continue; }

      var description = String(file.getDescription() || "");
      if (description.indexOf(prefix) !== 0) { report.protected++; continue; }
      var metadata = JSON.parse(description.slice(prefix.length));
      if (!metadata || metadata.status !== "VERIFIED" ||
          metadata.purpose !== "INSTALL_SUCCESS" ||
          String(metadata.script_id || "") !== scriptId) {
        report.protected++;
        continue;
      }

      // Drive description is only an eligibility hint, never proof that the
      // stored backup is still usable. Reopen and verify the full envelope,
      // payload digest and every per-file digest before it can enter retention.
      var savedText = file.getBlob().getDataAsString("UTF-8");
      var envelope = JSON.parse(savedText);
      var verification = di3VerifyAppsScriptSourceBackupEnvelope(envelope);
      var payload = envelope.payload || {};
      if (String(payload.script_id || "") !== scriptId ||
          String(metadata.script_id || "") !== String(payload.script_id || "")) {
        throw new Error("Source backup retention: Script ID metadata does not match the verified payload.");
      }
      if (String(metadata.payload_sha256 || "") !== String(envelope.payload_sha256 || "")) {
        throw new Error("Source backup retention: payload SHA-256 metadata does not match the verified envelope.");
      }
      if (Number(metadata.file_count) !== verification.file_count ||
          Number(payload.file_count) !== verification.file_count) {
        throw new Error("Source backup retention: file_count metadata does not match the verified envelope.");
      }
      if (!payload.created_at_utc ||
          String(metadata.created_at_utc || "") !== String(payload.created_at_utc)) {
        throw new Error("Source backup retention: created_at metadata does not match the verified payload.");
      }

      var payloadCreated = Date.parse(payload.created_at_utc);
      var installVerifiedAt = Date.parse(metadata.install_verified_at_utc || metadata.created_at_utc || "");
      if (!Number.isFinite(payloadCreated) || !Number.isFinite(installVerifiedAt) || installVerifiedAt < payloadCreated) {
        throw new Error("Source backup retention: install verification timestamp is missing or invalid.");
      }
      eligible.push({ file: file, created: installVerifiedAt, id: fileId });
    } catch (error) {
      // Any content, digest, metadata or Drive read error protects this file.
      report.protected++;
      report.errors.push({ file_id: fileId || "<unknown>", error: error.message || String(error) });
    }
  }
  retentionTimings.folder_scan_and_integrity_verify_ms = Date.now() - scanStartedAt;
  var sortStartedAt = Date.now();
  eligible.sort(function(a,b){ return b.created-a.created || b.id.localeCompare(a.id); });
  retentionTimings.sort_ms = Date.now() - sortStartedAt;
  report.eligible = eligible.length;
  var trashStartedAt = Date.now();
  eligible.slice(policy.keep_last).forEach(function(item){
    try { item.file.setTrashed(true); report.trashed++; }
    catch(error){ report.errors.push({file_id:item.id,error:error.message||String(error)}); }
  });
  retentionTimings.trash_ms = Date.now() - trashStartedAt;
  retentionTimings.total_ms = Date.now() - retentionStartedAt;
  report.timings_ms = retentionTimings;
  report.status = report.errors.length ? "COMPLETED_WITH_ERRORS" : "COMPLETED";
  report.kept = Math.min(eligible.length, policy.keep_last);
  try { Logger.log("DI3_SOURCE_BACKUP_RETENTION " + JSON.stringify(report)); } catch(ignoreLog) {}
  return report;
}

/** Read-only inventory for the GitHub source-backup management menu. */
function di3GetSourceBackupInventory_() {
  var config = di3GetGitHubDeploymentConfig();
  var folder = di3GetBackupFolder();
  var files = folder.getFiles();
  var report = { folder_url: folder.getUrl(), retention: config.source_backup_retention, total: 0, install_success: 0, manual: 0, rollback_protection: 0, pending_or_legacy: 0, total_bytes: 0, items: [] };
  var prefix = "DI3_APPS_SCRIPT_SOURCE_BACKUP_V1:";
  while (files.hasNext()) {
    var file = files.next(), name = String(file.getName() || "");
    if (name.indexOf(config.source_backup_prefix) !== 0) continue;
    report.total++;
    var size = 0; try { size = file.getSize(); } catch(ignoreSize) {}
    report.total_bytes += Number(size) || 0;
    var purpose = "LEGACY_OR_UNVERIFIED";
    try {
      var description = String(file.getDescription() || "");
      if (description.indexOf(prefix) === 0) {
        var metadata = JSON.parse(description.slice(prefix.length));
        if (metadata && metadata.status === "VERIFIED" && String(metadata.script_id) === String(ScriptApp.getScriptId())) purpose = String(metadata.purpose || "LEGACY_OR_UNVERIFIED");
      }
    } catch(ignoreMetadata) {}
    if (purpose === "INSTALL_SUCCESS") report.install_success++;
    else if (purpose === "MANUAL") report.manual++;
    else if (purpose === "ROLLBACK_PROTECTION") report.rollback_protection++;
    else report.pending_or_legacy++;
    report.items.push({ name:name, purpose:purpose, size_bytes:Number(size)||0, created_at:file.getDateCreated().toISOString(), url:file.getUrl() });
  }
  return report;
}

function di3ShowSourceBackupManagement() {
  var report = di3GetSourceBackupInventory_();
  var mb = (report.total_bytes / 1048576).toFixed(2);
  var message = [
    "Папка: " + report.folder_url,
    "Всего source backup: " + report.total,
    "Успешные установки: " + report.install_success,
    "Ручные: " + report.manual,
    "Защитные перед откатом: " + report.rollback_protection,
    "Ожидающие / старые / нераспознанные: " + report.pending_or_legacy,
    "Общий размер: " + mb + " МБ",
    "",
    "Автоочистка успешных установок: " + (report.retention.enabled && report.retention.keep_last > 0 ? "включена" : "отключена"),
    "Хранить последних: " + report.retention.keep_last,
    "Ручные и rollback-копии автоматическая очистка не удаляет."
  ].join("\\n");
  SpreadsheetApp.getUi().alert("GitHub · резервные копии исходников", message, SpreadsheetApp.getUi().ButtonSet.OK);
  return report;
}

function di3CreateAppsScriptSourceBackupFromMenu() {
  return di3CreateAppsScriptSourceBackup();
}
