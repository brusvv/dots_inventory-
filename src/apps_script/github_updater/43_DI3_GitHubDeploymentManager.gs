/**
 * Dots Inventory — read-only GitHub release inspection and Apps Script source backup.
 *
 * This module never writes to the Apps Script project. It reads the published
 * release manifest, compares the release checksums with the current project,
 * and can save a verified source snapshot to the existing Drive backup folder.
 *
 * Apps Script API access requires the project API to be enabled and the OAuth
 * scopes documented in docs/GITHUB_RELEASE_PIPELINE.md. The actual target
 * appsscript.json is read and included in backups; this code never replaces it.
 */
var DI3_GITHUB_RELEASE_FORMAT = "dots-inventory-release/v1";
var DI3_GITHUB_API_VERSION = "2022-11-28";
var DI3_GITHUB_UPDATER_VERSION = "0.3.0";

/** Compare strict numeric MAJOR.MINOR.PATCH versions. Returns -1, 0 or 1. */
function di3CompareUpdaterVersions_(left, right) {
  function parse(value) {
    var match = String(value || "").trim().match(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    if (!match) throw new Error("Некорректная версия updater: " + String(value || ""));
    var parts = match.slice(1).map(Number);
    if (parts.some(function (part) { return !Number.isSafeInteger(part); })) throw new Error("Версия updater выходит за безопасный числовой диапазон: " + value);
    return parts;
  }
  var a = parse(left), b = parse(right);
  for (var i = 0; i < 3; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; }
  return 0;
}

function di3BuildGitHubInstallCompatibilityReport_(manifest, context) {
  context = context || {};
  var issues = (context.read_errors || []).slice();
  var targetSchema = Number(manifest && manifest.target_schema_version);
  var workbookSchema = Number(context.workbook_schema_version);
  var codeSchema = Number(context.code_schema_version);
  if (!Number.isSafeInteger(targetSchema) || targetSchema < 1) issues.push("Релиз содержит некорректную целевую версию схемы.");
  if (!Number.isSafeInteger(workbookSchema) || workbookSchema < 0) issues.push("Не удалось достоверно определить _AppMeta.schema_version текущей таблицы.");
  else if (Number.isSafeInteger(targetSchema) && workbookSchema !== targetSchema) issues.push("Версия схемы таблицы v" + workbookSchema + " не совпадает со схемой релиза v" + targetSchema + ". Установщик обновляет только код и не выполняет миграции.");
  if (!Number.isSafeInteger(codeSchema) || codeSchema < 1) issues.push("Не удалось определить DI3_SCHEMA_VERSION текущего кода.");
  else if (Number.isSafeInteger(targetSchema) && codeSchema !== targetSchema) issues.push("Текущий код поддерживает схему v" + codeSchema + ", а релиз требует v" + targetSchema + ". Обновление кода без отдельной миграции заблокировано.");
  var targetZone = String(manifest && manifest.application_time_zone || "").trim();
  if (!targetZone) issues.push("В release manifest отсутствует application_time_zone.");
  [
    ["DI3_APP_CONFIG.TIME_ZONE", context.config_time_zone],
    ["appsscript.json timeZone", context.manifest_time_zone],
    ["Session.getScriptTimeZone()", context.script_time_zone],
    ["часовой пояс Google Sheets", context.spreadsheet_time_zone]
  ].forEach(function (entry) {
    var actual = String(entry[1] || "").trim();
    if (!actual) issues.push("Не удалось прочитать " + entry[0] + "; требуется точная проверка часового пояса.");
    else if (targetZone && actual !== targetZone) issues.push(entry[0] + " = " + actual + ", а релиз требует " + targetZone + ".");
  });
  return {
    status: issues.length ? "BLOCKED" : "READY",
    target_schema_version: Number.isSafeInteger(targetSchema) ? targetSchema : null,
    workbook_schema_version: Number.isSafeInteger(workbookSchema) ? workbookSchema : null,
    current_code_schema_version: Number.isSafeInteger(codeSchema) ? codeSchema : null,
    target_time_zone: targetZone,
    time_zones: {
      app_config: String(context.config_time_zone || ""),
      appsscript_manifest: String(context.manifest_time_zone || ""),
      script_runtime: String(context.script_time_zone || ""),
      spreadsheet: String(context.spreadsheet_time_zone || "")
    },
    issues: issues
  };
}

/** Read-only compatibility gate. No schema, timezone, date or project data is changed. */
function di3GetGitHubInstallCompatibilityReport_(manifest, projectFiles) {
  var context = { read_errors: [] };
  try { context.workbook_schema_version = di3GetSchemaVersion(); }
  catch (error) { context.read_errors.push("Не удалось прочитать версию схемы таблицы: " + (error.message || String(error))); }
  try { context.code_schema_version = Number(DI3_SCHEMA_VERSION); }
  catch (error) { context.read_errors.push("Не удалось прочитать DI3_SCHEMA_VERSION: " + (error.message || String(error))); }
  try { context.config_time_zone = di3GetConfiguredTimeZone(); }
  catch (error) { context.read_errors.push("Некорректный DI3_APP_CONFIG.TIME_ZONE: " + (error.message || String(error))); }
  try { context.script_time_zone = di3GetScriptTimeZone(); }
  catch (error) { context.read_errors.push("Не удалось прочитать часовой пояс Apps Script: " + (error.message || String(error))); }
  try { context.spreadsheet_time_zone = di3GetSpreadsheet().getSpreadsheetTimeZone(); }
  catch (error) { context.read_errors.push("Не удалось прочитать часовой пояс Google Sheets: " + (error.message || String(error))); }
  var manifests = (projectFiles || []).filter(function (file) { return file && file.type === "JSON" && file.name === "appsscript"; });
  if (manifests.length !== 1) {
    context.read_errors.push("Для проверки timezone нужен ровно один фактический appsscript.json.");
  } else {
    try { context.manifest_time_zone = String(JSON.parse(String(manifests[0].source || "")).timeZone || ""); }
    catch (error) { context.read_errors.push("Фактический appsscript.json содержит некорректный JSON: " + (error.message || String(error))); }
  }
  return di3BuildGitHubInstallCompatibilityReport_(manifest, context);
}


function di3GetGitHubDeploymentConfig_() {
  var config = DI3_APP_CONFIG && DI3_APP_CONFIG.GITHUB_RELEASE ? DI3_APP_CONFIG.GITHUB_RELEASE : {};
  return {
    repository: String(config.REPOSITORY || "brusvv/dots_inventory-").trim(),
    release_channel: String(config.RELEASE_CHANNEL || "stable").trim().toLowerCase(),
    token_property: String(config.TOKEN_PROPERTY || "DI3_GITHUB_READ_TOKEN").trim(),
    source_backup_prefix: String(config.SOURCE_BACKUP_PREFIX || "DotsInventory_AppsScript_Source_"),
    max_source_backup_bytes: Math.max(100000, Number(config.MAX_SOURCE_BACKUP_BYTES) || 10000000),
    source_backup_retention: {
      enabled: config.SOURCE_BACKUP_RETENTION ? config.SOURCE_BACKUP_RETENTION.ENABLED !== false : true,
      keep_last: config.SOURCE_BACKUP_RETENTION && Number.isInteger(Number(config.SOURCE_BACKUP_RETENTION.KEEP_LAST)) && Number(config.SOURCE_BACKUP_RETENTION.KEEP_LAST) >= 0
        ? Number(config.SOURCE_BACKUP_RETENTION.KEEP_LAST) : 10
    }
  };
}

function di3Sha256Hex_(value) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(value == null ? "" : value),
    Utilities.Charset.UTF_8
  );
  return bytes.map(function (byte) {
    var normalized = byte < 0 ? byte + 256 : byte;
    return ("0" + normalized.toString(16)).slice(-2);
  }).join("");
}

function di3GetGitHubHeaders_() {
  var config = di3GetGitHubDeploymentConfig_();
  var headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": DI3_GITHUB_API_VERSION
  };
  var token = "";
  try { token = String(PropertiesService.getScriptProperties().getProperty(config.token_property) || "").trim(); }
  catch (ignoreProperties) {}
  if (token) headers.Authorization = "Bearer " + token;
  return headers;
}

function di3FetchGitHubResponse_(url, accept, followRedirects) {
  if (typeof UrlFetchApp === "undefined") {
    throw new Error("UrlFetchApp недоступен. Проверка релизов требует разрешения script.external_request.");
  }
  var headers = di3GetGitHubHeaders_();
  if (accept) headers.Accept = accept;
  var response;
  try {
    // GitHub API endpoints should not redirect. Fail closed rather than
    // forwarding an Authorization header to a redirect target.
    response = UrlFetchApp.fetch(url, { method: "get", headers: headers, muteHttpExceptions: true,
      followRedirects: false });
  } catch (error) {
    throw new Error("Не удалось обратиться к GitHub. Проверь доступ к сети и разрешение script.external_request. " +
      (error && error.message ? error.message : String(error)));
  }
  return {
    code: Number(response.getResponseCode()),
    text: String(response.getContentText() || ""),
    headers: typeof response.getAllHeaders === "function" ? response.getAllHeaders() : {}
  };
}

/** Use Apps Script batch HTTP where available; retain a simple test/runtime fallback. */
function di3FetchGitHubRawBatch_(requests) {
  var responses = [];
  // Keep concurrency bounded; Apps Script still overlaps network I/O within
  // each batch without creating one oversized 200-request burst.
  var batchSize = 25;
  var batchCount = Math.ceil(requests.length / batchSize);
  for (var offset = 0; offset < requests.length; offset += batchSize) {
    var batch = requests.slice(offset, offset + batchSize);
    var batchStartedAt = Date.now();
    var usedFetchAll = typeof UrlFetchApp.fetchAll === "function";
    var result = usedFetchAll
      ? UrlFetchApp.fetchAll(batch)
      : batch.map(function (request) { return UrlFetchApp.fetch(request.url, request); });
    var fetchElapsedMs = Date.now() - batchStartedAt;
    if (!Array.isArray(result) || result.length !== batch.length) {
      throw new Error("HTTP batch вернул неполный набор ответов.");
    }
    try {
      Logger.log("DI3_GITHUB_FETCH_BATCH_TIMING " + JSON.stringify({
        batch_index: Math.floor(offset / batchSize) + 1,
        batch_count: batchCount,
        request_count: batch.length,
        response_count: result.length,
        transport: usedFetchAll ? "fetchAll" : "sequential_fallback",
        fetch_elapsed_ms: fetchElapsedMs
      }));
    } catch (ignoreBatchTimingLog) {}
    Array.prototype.push.apply(responses, result);
  }
  return responses;
}

function di3FetchGitHubJson_(url) {
  var response = di3FetchGitHubResponse_(url, "application/vnd.github+json");
  if (response.code !== 200) {
    if (response.code === 404) return { status: "NOT_FOUND", http_status: 404 };
    if (response.code === 401 || response.code === 403) {
      throw new Error("GitHub отклонил запрос (" + response.code + "). Если репозиторий приватный, задай read-only token в Script Properties: " +
        di3GetGitHubDeploymentConfig_().token_property + ". Токену достаточно Contents: read.");
    }
    throw new Error("GitHub API вернул HTTP " + response.code + ": " + response.text.slice(0, 500));
  }
  try { return { status: "OK", data: JSON.parse(response.text) }; }
  catch (error) { throw new Error("GitHub API вернул некорректный JSON: " + (error.message || String(error))); }
}

function di3ValidateGitHubReleaseManifest_(manifest, releaseTag) {
  var issues = [];
  var config = di3GetGitHubDeploymentConfig_();
  var channel = String(manifest && manifest.release_channel || "");
  var sourceBranch = String(manifest && manifest.source_branch || "");
  if (channel !== "stable" && channel !== "preview" && channel !== "branch") issues.push("Некорректный release_channel в манифесте.");
  var tag = String(releaseTag || "");
  if (channel === "stable" && (sourceBranch !== "main" || !/^dots-inventory-v[0-9]+\.[0-9]+\.[0-9]+$/.test(tag))) {
    issues.push("Stable-релиз должен иметь source_branch=main и точный тег dots-inventory-vX.Y.Z.");
  }
  if (channel === "preview" && (!/^(feature|release|hotfix)\/[A-Za-z0-9._/-]+$/.test(sourceBranch) ||
      !/^dots-inventory-v[0-9]+\.[0-9]+\.[0-9]+-preview\.[0-9]+$/.test(tag))) {
    issues.push("Preview должен иметь тег dots-inventory-vX.Y.Z-preview.N и source_branch из feature/*, release/* или hotfix/*.");
  }
  if (channel === "branch") {
    try { di3ValidateGitHubBranchName(sourceBranch); }
    catch (branchError) { issues.push(branchError.message || String(branchError)); }
  }
  if (channel !== "branch" && channel && channel !== config.release_channel) issues.push("Канал манифеста (" + channel + ") не совпадает с выбранным каналом установки (" + config.release_channel + ").");
  var repository = config.repository;
  var commit = String(manifest && manifest.git_commit || "").toLowerCase();
  if (!manifest || manifest.format !== DI3_GITHUB_RELEASE_FORMAT) issues.push("Неподдерживаемый format манифеста.");
  if (channel === "branch") {
    if (!/^[0-9a-f]{40}$/.test(commit) || tag !== "branch:" + sourceBranch + "@" + commit.slice(0, 12)) {
      issues.push("Branch snapshot должен быть привязан к точному commit SHA и выбранной ветке.");
    }
  } else if (!/^dots-inventory-v[0-9]+\.[0-9]+\.[0-9]+(-preview\.[0-9]+)?$/.test(String(releaseTag || ""))) {
    issues.push("Некорректный GitHub release tag.");
  }
  if (manifest && manifest.git_tag !== releaseTag) issues.push("git_tag манифеста не совпадает с GitHub Release.");
  if (!/^[0-9a-f]{40}$/.test(commit)) issues.push("git_commit должен быть полным SHA из 40 hex-символов.");
  if (!manifest || !Number.isSafeInteger(Number(manifest.target_schema_version)) || Number(manifest.target_schema_version) < 1) {
    issues.push("Некорректная target_schema_version.");
  }
  if (!manifest || !String(manifest.application_time_zone || "").trim()) issues.push("В манифесте отсутствует application_time_zone.");
  var minimumUpdater = String(manifest && manifest.minimum_updater_version || "").trim();
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(minimumUpdater)) issues.push("В манифесте отсутствует корректная minimum_updater_version (MAJOR.MINOR.PATCH).");
  else if (di3CompareUpdaterVersions_(DI3_GITHUB_UPDATER_VERSION, minimumUpdater) < 0) issues.push("Релиз требует минимальную версию updater " + minimumUpdater + ", текущая версия " + DI3_GITHUB_UPDATER_VERSION + ". Обнови updater отдельно перед установкой.");
  if (!manifest || manifest.manifest_policy !== "PRESERVE_TARGET_PROJECT_MANIFEST") {
    issues.push("Манифест не гарантирует сохранение appsscript.json целевого проекта.");
  }
  if (!manifest || manifest.source_policy !== "PINNED_COMMIT_RAW_FILES") {
    issues.push("Неизвестная политика получения исходников.");
  }
  if (!manifest || !Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 200) {
    issues.push("Список Apps Script файлов пуст или превышает безопасный предел 200.");
  } else {
    var seen = {};
    manifest.files.forEach(function (file, index) {
      var name = String(file && file.name || "");
      if (!/^[A-Za-z0-9_.-]+\.gs$/.test(name) || name.indexOf("..") !== -1) {
        issues.push("Недопустимое имя файла в files[" + index + "].");
        return;
      }
      var key = name.toLowerCase();
      if (seen[key]) issues.push("Дублирующееся имя файла: " + name + ".");
      seen[key] = true;
      if (file.type !== "SERVER_JS") issues.push(name + ": ожидался тип SERVER_JS.");
      var sourcePath = String(file.source_path || "");
      var sourceRelativePath = sourcePath.indexOf("src/apps_script/") === 0
        ? sourcePath.slice("src/apps_script/".length) : "";
      var sourceSegments = sourceRelativePath.split("/");
      var sourceBaseName = sourceSegments.length ? sourceSegments[sourceSegments.length - 1] : "";
      if (!di3IsSafeGitHubSourcePath(sourcePath) || sourceBaseName !== name) {
        issues.push(name + ": source_path не соответствует безопасному пути и имени файла.");
      }
      if (!/^[0-9a-f]{64}$/i.test(String(file.sha256 || ""))) issues.push(name + ": некорректный SHA-256.");
      if (!Number.isSafeInteger(Number(file.size_bytes)) || Number(file.size_bytes) < 0) issues.push(name + ": некорректный size_bytes.");
      var expectedUrl = "https://raw.githubusercontent.com/" + repository + "/" + commit + "/src/apps_script/" +
        di3EncodeGitHubSourcePath(sourceRelativePath);
      if (file.raw_url !== expectedUrl) issues.push(name + ": URL не закреплён за ожидаемым репозиторием и commit.");
    });
  }
  if (issues.length) throw new Error("Проверка release manifest не пройдена:\n• " + issues.join("\n• "));
  return { status: "VALID", file_count: manifest.files.length, commit: commit };
}

function di3IsSafeGitHubAssetRedirect_(url) {
  return /^https:\/\/(?:release-assets|objects)\.githubusercontent\.com\//i.test(String(url || ""));
}

function di3FetchGitHubAsset_(asset, expectedName) {
  var config = di3GetGitHubDeploymentConfig_();
  var expectedApiUrl = "https://api.github.com/repos/" + config.repository + "/releases/assets/" + Number(asset && asset.id);
  if (!asset || !Number.isSafeInteger(Number(asset.id)) || Number(asset.id) < 1 || asset.url !== expectedApiUrl) {
    throw new Error("GitHub asset " + expectedName + " имеет неожиданный API URL.");
  }
  var response = di3FetchGitHubResponse_(expectedApiUrl, "application/octet-stream", false);
  if (response.code === 200) return response.text;
  if ([301, 302, 303, 307, 308].indexOf(response.code) === -1) {
    throw new Error("Не удалось скачать GitHub asset " + expectedName + ": HTTP " + response.code + ".");
  }
  var location = String(response.headers.Location || response.headers.location || "");
  if (!di3IsSafeGitHubAssetRedirect_(location)) {
    throw new Error("GitHub asset " + expectedName + " перенаправляет на недоверенный адрес; загрузка остановлена.");
  }
  // Fetch signed asset URLs without credentials and validate every redirect
  // hop. A trusted first host must not be allowed to redirect to an arbitrary host.
  var currentUrl = location;
  var maxRedirects = 5;
  for (var hop = 0; hop <= maxRedirects; hop++) {
    if (!di3IsSafeGitHubAssetRedirect_(currentUrl)) {
      throw new Error("GitHub asset " + expectedName + " перенаправляет на недоверенный адрес; загрузка остановлена.");
    }
    var redirected;
    try {
      redirected = UrlFetchApp.fetch(currentUrl, {
        method: "get", headers: { Accept: "application/octet-stream" },
        muteHttpExceptions: true, followRedirects: false
      });
    } catch (error) {
      throw new Error("Не удалось скачать GitHub asset после безопасного перенаправления: " +
        (error && error.message ? error.message : String(error)));
    }
    var redirectedCode = Number(redirected.getResponseCode());
    if (redirectedCode === 200) return String(redirected.getContentText() || "");
    if ([301, 302, 303, 307, 308].indexOf(redirectedCode) === -1) {
      throw new Error("GitHub asset " + expectedName + " вернул HTTP " + redirectedCode + " после перенаправления.");
    }
    if (hop === maxRedirects) throw new Error("GitHub asset " + expectedName + " превысил лимит перенаправлений.");
    var redirectHeaders = redirected.getAllHeaders ? redirected.getAllHeaders() : {};
    var nextUrl = "";
    Object.keys(redirectHeaders || {}).some(function (key) {
      if (String(key).toLowerCase() === "location") {
        nextUrl = String(redirectHeaders[key] || "");
        return true;
      }
      return false;
    });
    if (!nextUrl || !di3IsSafeGitHubAssetRedirect_(nextUrl)) {
      throw new Error("GitHub asset " + expectedName + " перенаправляет на недоверенный адрес; загрузка остановлена.");
    }
    currentUrl = nextUrl;
  }
  throw new Error("GitHub asset " + expectedName + " остановлен: недостижимое состояние загрузчика.");
}


/** Validate a user-selected branch name before it is used in GitHub API or raw URLs. */
function di3GetLatestGitHubReleaseManifest_() {
  var config = di3GetGitHubDeploymentConfig_();
  if (config.repository.split("/").length !== 2 || !/^[A-Za-z0-9_.-]+$/.test(config.repository.split("/")[0]) || !/^[A-Za-z0-9_.-]+$/.test(config.repository.split("/")[1])) throw new Error("Некорректный DI3_APP_CONFIG.GITHUB_RELEASE.REPOSITORY.");
  var selectedBranch = di3GetSelectedGitHubBranchSelection();
  if (selectedBranch) {
    // Update checks and Preview/Install must inspect the current branch HEAD,
    // not the commit that happened to be selected in an earlier session.
    // The manifest builder then pins every source URL to this resolved SHA.
    var refreshedBranch = di3GetGitHubBranchManifest(selectedBranch.branch, null);
    if (!refreshedBranch || refreshedBranch.status !== "READY" || !refreshedBranch.manifest ||
        !/^[0-9a-f]{40}$/.test(String(refreshedBranch.manifest.git_commit || ""))) {
      throw new Error("Не удалось полностью проверить текущий commit выбранной ветки; операция заблокирована.");
    }
    PropertiesService.getScriptProperties().setProperty(
      "DI3_GITHUB_SELECTED_COMMIT", refreshedBranch.manifest.git_commit
    );
    return refreshedBranch;
  }
  if (config.release_channel !== "stable" && config.release_channel !== "preview") throw new Error("GITHUB_RELEASE.RELEASE_CHANNEL должен быть stable или preview.");
  var apiBase = "https://api.github.com/repos/" + config.repository;
  var release;
  if (config.release_channel === "stable") {
    var stableResult = di3FetchGitHubJson_(apiBase + "/releases/latest");
    if (stableResult.status === "NOT_FOUND") return { status: "NO_RELEASE", message: "Опубликованный Stable-релиз не найден." };
    release = stableResult.data;
    if (!release || release.draft || release.prerelease) throw new Error("GitHub latest release не является стабильным релизом.");
  } else {
    var listResult = di3FetchGitHubJson_(apiBase + "/releases?per_page=100");
    if (listResult.status === "NOT_FOUND" || !Array.isArray(listResult.data)) return { status: "NO_RELEASE", message: "Список GitHub Releases недоступен или Preview-релизов пока нет." };
    var previews = listResult.data.filter(function (item) { return item && !item.draft && item.prerelease && /^dots-inventory-v[0-9]+[.][0-9]+[.][0-9]+-preview[.][0-9]+$/.test(String(item.tag_name || "")); });
    if (!previews.length) return { status: "NO_RELEASE", message: "Опубликованный Preview-релиз не найден." };
    release = previews[0];
  }
  var assets = Array.isArray(release.assets) ? release.assets : [];
  function asset(name) {
    var matches = assets.filter(function (item) { return item && item.name === name && item.id && item.url; });
    if (matches.length !== 1) throw new Error("В релизе должен находиться ровно один asset " + name + ".");
    return matches[0];
  }
  var manifestText = di3FetchGitHubAsset_(asset("release-manifest.json"), "release-manifest.json");
  var checksumText = di3FetchGitHubAsset_(asset("release-manifest.asset.sha256"), "release-manifest.asset.sha256");
  var checksumMatch = checksumText.trim().match(/^([0-9a-f]{64})\s+\*?.*release-manifest[.]json$/i);
  if (!checksumMatch) throw new Error("Файл release-manifest.asset.sha256 имеет неизвестный формат.");
  if (di3Sha256Hex_(manifestText).toLowerCase() !== checksumMatch[1].toLowerCase()) throw new Error("SHA-256 release-manifest.json не совпадает с контрольной суммой из релиза.");
  var manifest;
  try { manifest = JSON.parse(manifestText); } catch (error) { throw new Error("release-manifest.json содержит некорректный JSON: " + (error.message || String(error))); }
  var validation = di3ValidateGitHubReleaseManifest_(manifest, release.tag_name);
  if (Boolean(release.prerelease) !== (manifest.release_channel === "preview")) throw new Error("Тип GitHub Release не совпадает с release_channel манифеста.");
  return { status: "READY", release: { tag_name: release.tag_name, name: String(release.name || release.tag_name),
    html_url: String(release.html_url || ""), published_at: String(release.published_at || ""),
    prerelease: Boolean(release.prerelease), channel: manifest.release_channel, source_branch: manifest.source_branch },
    manifest: manifest, validation: validation };
}
function di3GetAppsScriptProjectContent_() {
  var apiStartedAt = Date.now();
  var apiTimings = {};
  var apiStageStartedAt = Date.now();
  var scriptId = "";
  try { scriptId = String(ScriptApp.getScriptId() || "").trim(); }
  catch (error) { throw new Error("Не удалось получить Script ID текущего проекта Apps Script: " + (error.message || String(error))); }
  if (!scriptId) throw new Error("Apps Script API: текущий Script ID пуст.");
  apiTimings.script_id_ms = Date.now() - apiStageStartedAt;
  apiStageStartedAt = Date.now();
  var token = "";
  try { token = ScriptApp.getOAuthToken(); }
  catch (error) { throw new Error("Не удалось получить OAuth token. Проверь авторизацию Apps Script API и scope script.projects. " + (error.message || String(error))); }
  apiTimings.oauth_token_ms = Date.now() - apiStageStartedAt;
  var url = "https://script.googleapis.com/v1/projects/" + encodeURIComponent(scriptId) + "/content";
  var response;
  try {
    response = UrlFetchApp.fetch(url, {
      method: "get",
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      muteHttpExceptions: true,
      // Never forward the OAuth bearer token through an automatic redirect.
      followRedirects: false
    });
  } catch (error) {
    throw new Error("Не удалось вызвать Apps Script API. Включи Google Apps Script API и проверь scopes script.projects и script.external_request. " +
      (error.message || String(error)));
  }
  apiTimings.http_request_ms = Date.now() - apiStageStartedAt;
  apiStageStartedAt = Date.now();
  var code = Number(response.getResponseCode());
  var text = String(response.getContentText() || "");
  if (code !== 200) {
    var hint = code === 401 || code === 403 ?
      " Нужны включённый Apps Script API и OAuth scopes https://www.googleapis.com/auth/script.projects.readonly и https://www.googleapis.com/auth/script.external_request." : "";
    throw new Error("Apps Script API projects.getContent вернул HTTP " + code + "." + hint + " Ответ: " + text.slice(0, 500));
  }
  var content;
  try { content = JSON.parse(text); }
  catch (error) { throw new Error("Apps Script API вернул некорректный JSON: " + (error.message || String(error))); }
  if (!Array.isArray(content.files) || !content.files.length) {
    throw new Error("Apps Script API вернул пустой список файлов; резервирование и сравнение остановлены.");
  }
  if (content.scriptId && String(content.scriptId) !== scriptId) {
    throw new Error("Apps Script API вернул содержимое другого Script ID; операция остановлена.");
  }
  var hasManifest = content.files.some(function (file) {
    return file && file.type === "JSON" && file.name === "appsscript";
  });
  if (!hasManifest) {
    throw new Error("Apps Script API не вернул appsscript.json. Неполное содержимое проекта нельзя сравнивать или резервировать.");
  }
  apiTimings.response_parse_and_validation_ms = Date.now() - apiStageStartedAt;
  apiTimings.total_ms = Date.now() - apiStartedAt;
  apiTimings.file_count = content.files.length;
  apiTimings.source_bytes = content.files.reduce(function (sum, file) {
    return sum + Utilities.newBlob(String(file.source == null ? "" : file.source)).getBytes().length;
  }, 0);
  try { Logger.log("DI3_APPS_SCRIPT_GET_CONTENT_TIMING " + JSON.stringify(apiTimings)); } catch (ignoreApiTimingLog) {}
  return { script_id: scriptId, content: content };
}

function di3NormalizeAppsScriptApiFileName_(file) {
  var name = String(file && file.name || "");
  if (file && file.type === "SERVER_JS" && !/\.gs$/i.test(name)) return name + ".gs";
  return name;
}

function di3BuildGitHubSourceDiff_(manifest, projectFiles) {
  if (!Array.isArray(projectFiles)) throw new Error("Apps Script project files отсутствуют.");
  var localByName = {};
  projectFiles.forEach(function (file) {
    var name = di3NormalizeAppsScriptApiFileName_(file);
    if (!name) throw new Error("В Apps Script API найден файл без имени.");
    if (file.type === "SERVER_JS") {
      if (localByName[name]) throw new Error("В Apps Script API обнаружены дублирующиеся SERVER_JS файлы: " + name + ".");
      localByName[name] = file;
    }
  });
  var releaseNames = {};
  var added = [];
  var changed = [];
  var unchanged = [];
  manifest.files.forEach(function (file) {
    releaseNames[file.name] = true;
    var local = localByName[file.name];
    if (!local) {
      added.push(file.name);
      return;
    }
    var localSource = String(local.source == null ? "" : local.source);
    var localHash = di3Sha256Hex_(localSource);
    var localSize = Utilities.newBlob(localSource).getBytes().length;
    if (localHash.toLowerCase() !== String(file.sha256).toLowerCase() || localSize !== Number(file.size_bytes)) {
      changed.push({ name: file.name, local_sha256: localHash, release_sha256: file.sha256 });
    } else {
      unchanged.push(file.name);
    }
  });
  var preservedUnmanaged = Object.keys(localByName).filter(function (name) { return !releaseNames[name]; }).sort();
  var nonServerFiles = projectFiles.filter(function (file) { return file.type !== "SERVER_JS"; }).map(function (file) {
    return { name: String(file.name || ""), type: String(file.type || "") };
  });
  return {
    added: added,
    changed: changed,
    unchanged: unchanged,
    preserved_unmanaged_server_js: preservedUnmanaged,
    preserved_non_server_files: nonServerFiles,
    manifest_preserved: nonServerFiles.some(function (file) { return file.type === "JSON" && file.name === "appsscript"; }),
    summary: {
      release_files: manifest.files.length,
      local_server_js_files: Object.keys(localByName).length,
      added: added.length,
      changed: changed.length,
      unchanged: unchanged.length,
      preserved_unmanaged: preservedUnmanaged.length,
      non_server_files_preserved: nonServerFiles.length
    }
  };
}

function di3CheckGitHubRelease() {
  var checkStartedAt = Date.now();
  var checkTimings = {};
  function markCheckStage(name, startedAt) {
    checkTimings[name] = Date.now() - startedAt;
  }
  var selectedBranch = di3GetSelectedGitHubBranchSelection();
  var releaseResult;
  var project;
  var diff;
  var checkManifest;
  var stageStartedAt = Date.now();
  if (selectedBranch) {
    // Lightweight path: branch metadata + Git tree + three trusted metadata
    // files. Compare local Git blob SHA-1 values directly with the tree; do not
    // download the full branch source set just to answer "is an update available?".
    var metadata = di3GetGitHubBranchMetadata(selectedBranch.branch);
    markCheckStage("github_branch_metadata_tree_and_metadata_files", stageStartedAt);
    stageStartedAt = Date.now();
    PropertiesService.getScriptProperties().setProperty("DI3_GITHUB_SELECTED_COMMIT", metadata.commit);
    markCheckStage("persist_selected_commit", stageStartedAt);
    releaseResult = {
      status: "READY",
      release: {
        tag_name: "branch:" + metadata.branch + "@" + metadata.commit.slice(0, 12),
        name: "Branch " + metadata.branch + " @ " + metadata.commit.slice(0, 12),
        html_url: "https://github.com/" + di3GetGitHubDeploymentConfig_().repository + "/tree/" + metadata.branch,
        published_at: "", prerelease: true, channel: "branch", source_branch: metadata.branch
      },
      manifest: {
        git_commit: metadata.commit,
        target_schema_version: metadata.target_schema_version,
        application_time_zone: metadata.application_time_zone,
        files: metadata.tree_entries
      }
    };
    checkManifest = releaseResult.manifest;
  } else {
    releaseResult = di3GetLatestGitHubReleaseManifest_();
    markCheckStage("github_release_resolution_and_manifest_validation", stageStartedAt);
    if (releaseResult.status === "NO_RELEASE") {
      var noRelease = { status: "NO_RELEASE", message: releaseResult.message };
      try { SpreadsheetApp.getUi().alert("GitHub · обновления", noRelease.message, SpreadsheetApp.getUi().ButtonSet.OK); } catch (ignoreNoReleaseUi) {}
      return noRelease;
    }
    checkManifest = releaseResult.manifest;
  }
  stageStartedAt = Date.now();
  project = di3GetAppsScriptProjectContent_();
  markCheckStage("apps_script_project_read", stageStartedAt);
  stageStartedAt = Date.now();
  diff = selectedBranch
    ? di3BuildGitHubBranchTreeDiff(releaseResult.manifest.files, project.content.files)
    : di3BuildGitHubSourceDiff_(releaseResult.manifest, project.content.files);
  markCheckStage("local_diff_calculation", stageStartedAt);
  var installedTag = "";
  try { installedTag = String(PropertiesService.getScriptProperties().getProperty("DI3_INSTALLED_RELEASE_TAG") || ""); }
  catch (ignoreInstalledTag) {}
  var result = {
    status: diff.added.length || diff.changed.length ? "UPDATE_AVAILABLE" : "UP_TO_DATE",
    release_channel: releaseResult.release.channel,
    source_branch: releaseResult.release.source_branch,
    release: releaseResult.release,
    manifest: {
      schema_version: Number(checkManifest.target_schema_version),
      time_zone: checkManifest.application_time_zone,
      commit: checkManifest.git_commit,
      file_count: checkManifest.files.length
    },
    installed_release_tag: installedTag || null,
    diff: diff,
    project_id: project.script_id,
    write_performed: false,
    manifest_preserved: diff.manifest_preserved
  };
  var lines = [
    "Источник: " + di3GetGitHubSourceLabel(result.release_channel) + (result.source_branch ? " · ветка: " + result.source_branch : ""),
    "Релиз: " + result.release.tag_name,
    "Схема: v" + result.manifest.schema_version + " · часовой пояс: " + result.manifest.time_zone,
    "Файлов релиза: " + diff.summary.release_files,
    "Новых: " + diff.summary.added + " · изменённых: " + diff.summary.changed + " · без изменений: " + diff.summary.unchanged,
    "Локальных дополнительных .gs (будут сохранены): " + diff.summary.preserved_unmanaged,
    "Файлов других типов (включая appsscript.json): " + diff.summary.non_server_files_preserved,
    "Манифест appsscript.json обнаружен: " + (diff.manifest_preserved ? "да" : "нет"),
    "",
    result.status === "UP_TO_DATE" ? "Исходники совпадают с опубликованным релизом." : "Доступны изменения. Автоматическая установка не выполнялась."
  ];
  var changedNames = diff.added.concat(diff.changed.map(function (item) { return item.name; }));
  if (changedNames.length) lines.push("", "Файлы:", changedNames.slice(0, 20).join("\n") +
    (changedNames.length > 20 ? "\n… и ещё " + (changedNames.length - 20) : ""));
  stageStartedAt = Date.now();
  try {
    SpreadsheetApp.getUi().alert("GitHub · " + (result.status === "UP_TO_DATE" ? "обновлений нет" : "доступно обновление"),
      lines.join("\n"), SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (ignoreUpdateUi) {}
  markCheckStage("result_dialog_wait", stageStartedAt);
  checkTimings.total_ms = Date.now() - checkStartedAt;
  result.timings_ms = checkTimings;
  try {
    Logger.log("DI3_GITHUB_CHECK_TIMING " + JSON.stringify({
      status: result.status,
      release_channel: result.release_channel,
      branch: result.source_branch || null,
      remote_file_count: diff.summary.release_files,
      local_file_count: diff.summary.local_server_js_files,
      timings_ms: checkTimings
    }));
  } catch (ignoreCheckTimingLog) {}
  return result;
}

/**
 * Public cross-module API. Internal helpers above remain private by convention.
 * Keep this surface small; other updater modules must not call suffixed helpers.
 */
function di3GetGitHubDeploymentConfig() { return di3GetGitHubDeploymentConfig_(); }

function di3CompareUpdaterVersions(left, right) { return di3CompareUpdaterVersions_(left, right); }
function di3ValidateGitHubReleaseManifest(manifest, releaseTag) {
  return di3ValidateGitHubReleaseManifest_(manifest, releaseTag);
}
function di3GetGitHubSha256Hex(value) { return di3Sha256Hex_(value); }
function di3GetGitHubInstallCompatibilityReport(manifest, projectFiles) {
  return di3GetGitHubInstallCompatibilityReport_(manifest, projectFiles);
}
function di3GetLatestGitHubReleaseManifest() { return di3GetLatestGitHubReleaseManifest_(); }
function di3GetAppsScriptProjectContent() { return di3GetAppsScriptProjectContent_(); }
function di3FetchGitHubJson(url) { return di3FetchGitHubJson_(url); }
function di3FetchGitHubRawBatch(requests) { return di3FetchGitHubRawBatch_(requests); }
function di3NormalizeAppsScriptApiFileName(file) {
  return di3NormalizeAppsScriptApiFileName_(file);
}
