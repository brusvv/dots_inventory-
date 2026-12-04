/**
 * GitHub Updater — shared GitHub API client and source identity primitives.
 *
 * Owns repository configuration, HTTP transport, manifest validation,
 * version comparison, SHA-256, Apps Script file-name normalization and
 * safe branch/source path validation. Branch selection and release management
 * depend on this module; this module does not depend on either of them.
 */
var DI3_GITHUB_RELEASE_FORMAT = "dots-inventory-release/v1";
var DI3_GITHUB_API_VERSION = "2022-11-28";
var DI3_GITHUB_UPDATER_VERSION = "0.3.0";

function di3NormalizeAppsScriptApiFileName(file) {
  return di3NormalizeAppsScriptApiFileName_(file);
}

function di3FetchGitHubRawBatch(requests) { return di3FetchGitHubRawBatch_(requests); }

function di3FetchGitHubJson(url) { return di3FetchGitHubJson_(url); }

function di3GetGitHubSha256Hex(value) { return di3Sha256Hex_(value); }

function di3ValidateGitHubReleaseManifest(manifest, releaseTag) {
  return di3ValidateGitHubReleaseManifest_(manifest, releaseTag);
}

function di3CompareUpdaterVersions(left, right) { return di3CompareUpdaterVersions_(left, right); }

function di3GetGitHubDeploymentConfig() { return di3GetGitHubDeploymentConfig_(); }

function di3NormalizeAppsScriptApiFileName_(file) {
  var name = String(file && file.name || "");
  if (file && file.type === "SERVER_JS" && !/\.gs$/i.test(name)) return name + ".gs";
  return name;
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

function di3IsSafeGitHubAssetRedirect_(url) {
  return /^https:\/\/(?:release-assets|objects)\.githubusercontent\.com\//i.test(String(url || ""));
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

function di3IsSafeGitHubSourcePath(path) { return di3IsSafeGitHubSourcePath_(path); }

function di3EncodeGitHubSourcePath(path) { return di3EncodeGitHubSourcePath_(path); }

function di3ValidateGitHubBranchName(branch) { return di3ValidateGitHubBranchName_(branch); }

function di3IsSafeGitHubSourcePath_(sourcePath) {
  var value = String(sourcePath || "");
  if (!/^src\/apps_script\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.gs$/.test(value)) return false;
  var relative = value.slice("src/apps_script/".length);
  return relative.split("/").every(function (part) {
    return Boolean(part) && part !== "." && part !== ".." && part.indexOf("..") === -1;
  });
}

function di3EncodeGitHubSourcePath_(relativePath) {
  return String(relativePath || "").split("/").map(function (segment) {
    return encodeURIComponent(segment);
  }).join("/");
}

function di3ValidateGitHubBranchName_(branch) {
  var value = String(branch || "").trim();
  var components = value.split("/");
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(value) ||
      value.indexOf("//") !== -1 || value.indexOf("..") !== -1 ||
      value.indexOf("@{") !== -1 || value.charAt(value.length - 1) === "/" ||
      components.some(function (part) {
        return !part || part.charAt(0) === "." || part.charAt(part.length - 1) === "." || /\.lock$/i.test(part);
      })) {
    throw new Error("Недопустимое имя GitHub-ветки. Разрешены безопасные имена веток с буквами, цифрами, точками, дефисами и слешами.");
  }
  return value;
}


/** Public facade for the verified GitHub release-asset fetcher. */
function di3FetchGitHubAsset(asset, expectedName) { return di3FetchGitHubAsset_(asset, expectedName); }
