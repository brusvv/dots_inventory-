/**
 * GitHub Updater — branch selection and immutable branch manifest resolution.
 *
 * Owns selected branch/commit state, branch metadata, recursive tree preflight,
 * source integrity checks and branch compatibility classification.
 */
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

function di3GetSelectedGitHubBranchSelection_() {
  try {
    var properties = PropertiesService.getScriptProperties();
    var branch = String(properties.getProperty("DI3_GITHUB_SELECTED_BRANCH") || "").trim();
    if (!branch) return null;
    branch = di3ValidateGitHubBranchName_(branch);
    var commit = String(properties.getProperty("DI3_GITHUB_SELECTED_COMMIT") || "").trim().toLowerCase();
    if (!/^[0-9a-f]{40}$/.test(commit)) {
      throw new Error("Для выбранной ветки не сохранён полный commit SHA. Сбрось выбор ветки и выбери её заново.");
    }
    return { branch: branch, commit: commit };
  } catch (error) {
    if (String(error && error.message || "").indexOf("Разрешены только ветки") === 0 ||
        String(error && error.message || "").indexOf("Сохранённый commit") === 0) throw error;
    throw new Error("Не удалось прочитать сохранённый источник GitHub: " + (error.message || String(error)));
  }
}

function di3GetSelectedGitHubBranch_() {
  var selection = di3GetSelectedGitHubBranchSelection_();
  return selection ? selection.branch : "";
}

/** Resolve the live branch HEAD and fail closed if it cannot be identified. */
function di3GetGitHubBranchHeadCommit_(branch) {
  var config = di3GetGitHubDeploymentConfig();
  branch = di3ValidateGitHubBranchName_(branch);
  var result = di3FetchGitHubJson("https://api.github.com/repos/" + config.repository +
    "/branches/" + encodeURIComponent(branch));
  if (result.status !== "OK" || !result.data || String(result.data.name || "") !== branch) {
    throw new Error("Не удалось повторно проверить HEAD выбранной ветки " + branch + ".");
  }
  var commit = String(result.data.commit && result.data.commit.sha || "").toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error("GitHub вернул некорректный HEAD commit для ветки " + branch + ".");
  }
  return commit;
}

/** Last-moment guard: the branch must still point to the exact Preview commit. */
function di3AssertGitHubBranchHeadUnchanged_(branch, expectedCommit) {
  branch = di3ValidateGitHubBranchName_(branch);
  var selection = di3GetSelectedGitHubBranchSelection_();
  if (!selection || selection.branch !== branch) {
    throw new Error("Выбранная ветка изменилась после Preview. Повтори проверку и установку.");
  }
  var expected = String(expectedCommit || "").toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(expected)) {
    throw new Error("Preview не содержит полный commit SHA; установка заблокирована.");
  }
  var actual = di3GetGitHubBranchHeadCommit_(branch);
  if (actual !== expected) {
    throw new Error("Ветка " + branch + " обновилась после Preview.\nПроверенный commit: " +
      expected + "\n\nТекущий HEAD: " + actual + "\n\nУстановка не выполнялась. Запусти проверку обновлений или установку повторно.");
  }
  return { status: "UNCHANGED", branch: branch, commit: actual };
}

function di3GetGitHubSourceLabel_(channel) {
  return channel === "branch" ? "BRANCH" : (channel === "preview" ? "PREVIEW" : "STABLE");
}

function di3GitBlobSha1Hex_(source) {
  var size = Utilities.newBlob(String(source == null ? "" : source)).getBytes().length;
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1,
    "blob " + size + String.fromCharCode(0) + String(source == null ? "" : source), Utilities.Charset.UTF_8);
  return bytes.map(function (byte) {
    var normalized = byte < 0 ? byte + 256 : byte;
    return ("0" + normalized.toString(16)).slice(-2);
  }).join("");
}

function di3EncodeGitHubSourcePath_(relativePath) {
  return String(relativePath || "").split("/").map(function (segment) {
    return encodeURIComponent(segment);
  }).join("/");
}

function di3GetGitHubSourceBaseName_(sourcePath) {
  var parts = String(sourcePath || "").split("/");
  return parts[parts.length - 1] || "";
}

function di3IsSafeGitHubSourcePath_(sourcePath) {
  var value = String(sourcePath || "");
  if (!/^src\/apps_script\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.gs$/.test(value)) return false;
  var relative = value.slice("src/apps_script/".length);
  return relative.split("/").every(function (part) {
    return Boolean(part) && part !== "." && part !== ".." && part.indexOf("..") === -1;
  });
}

/**
 * Keep the fast update check aligned with the full manifest builder.
 * Legacy branches that do not ship the branch-aware updater preserve their
 * updater modules locally; those files must not be counted as remote changes.
 */
function di3IsGitHubBranchSelectorCapable_(sourceTexts, updaterDirectory, updaterSource) {
  sourceTexts = sourceTexts || {};
  var selectorSource = String(sourceTexts[String(updaterDirectory || "") + "43_DI3_GitHubBranchSelector.gs"] || "");
  return /function\s+di3SelectGitHubSourceBranch\s*\(/.test(selectorSource) ||
    /function\s+di3SelectGitHubSourceBranch\s*\(/.test(String(updaterSource || ""));
}

function di3GetGitHubBranchComparableTreeEntries_(treeEntries, branchSelectorCapable) {
  if (!Array.isArray(treeEntries)) throw new Error("Git tree выбранной ветки отсутствует.");
  if (branchSelectorCapable) return treeEntries.slice();
  return treeEntries.filter(function (entry) {
    return !/^4[3-6]_DI3_GitHub.*\.gs$/i.test(di3GetGitHubSourceBaseName_(entry.path));
  });
}

function di3BuildGitHubBranchManifestFromSources_(branch, commit, treeEntries, sourceTexts) {
  branch = di3ValidateGitHubBranchName_(branch);
  commit = String(commit || "").toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("GitHub branch не вернул полный commit SHA.");
  if (!Array.isArray(treeEntries) || !sourceTexts || typeof sourceTexts !== "object") throw new Error("Git tree или исходники ветки неполны.");
  var newUpdaterManagerPath = "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs";
  var legacyUpdaterManagerPath = "src/apps_script/43_DI3_GitHubDeploymentManager.gs";
  var updaterManagerPath = typeof sourceTexts[newUpdaterManagerPath] === "string"
    ? newUpdaterManagerPath : legacyUpdaterManagerPath;
  var updaterSource = sourceTexts[updaterManagerPath];
  var branchSelectorCapable = di3IsGitHubBranchSelectorCapable_(sourceTexts, updaterDirectory, updaterSource);
  var updaterDirectory = updaterManagerPath.slice(0, updaterManagerPath.lastIndexOf("/") + 1);
  if (branchSelectorCapable) {
    ["00_DI3_GitHubStartup.gs", "43_DI3_GitHubDeploymentManager.gs", "43_DI3_GitHubSourceFingerprint.gs",
      "44_DI3_GitHubInstallPreview.gs", "45_DI3_GitHubConfirmedInstaller.gs", "46_DI3_GitHubCodeRollback.gs"].forEach(function (name) {
      if (!treeEntries.some(function (entry) { return entry && entry.type === "blob" && entry.path === updaterDirectory + name; })) {
        throw new Error("Ветка содержит branch-selector updater, но не содержит полный согласованный набор updater-модулей: " + name + ". Обновление заблокировано.");
      }
    });
  }
  var sourceFiles = treeEntries.filter(function (entry) {
    var path = String(entry && entry.path || "");
    if (path.indexOf("src/apps_script/") !== 0 || !path.toLowerCase().endsWith(".gs")) return false;
    if (!di3IsSafeGitHubSourcePath_(path)) throw new Error("В Git tree найден небезопасный путь Apps Script исходника: " + path);
    // Older branches without the branch-aware updater keep the currently
    // installed updater as local extras, regardless of the folder layout.
    if (!branchSelectorCapable && /^4[3-6]_DI3_GitHub.*\.gs$/i.test(di3GetGitHubSourceBaseName_(path))) return false;
    return true;
  });
  if (!sourceFiles.length || sourceFiles.length > 200) throw new Error("В выбранной ветке нет допустимого набора Apps Script .gs файлов (1–200).");
  sourceFiles.sort(function (a, b) { return a.path < b.path ? -1 : (a.path > b.path ? 1 : 0); });
  var files = [], seen = {};
  var integrityTimings = { byte_size_ms: 0, git_blob_sha1_ms: 0, sha256_ms: 0, file_count: 0 };
  sourceFiles.forEach(function (entry) {
    var relativePath = String(entry.path).slice("src/apps_script/".length);
    var name = di3GetGitHubSourceBaseName_(entry.path);
    if (entry.type !== "blob" || (entry.mode !== "100644" && entry.mode !== "100755")) {
      throw new Error("Git tree entry " + name + " не является обычным файлом Apps Script.");
    }
    if (!/^[A-Za-z0-9_.-]+\.gs$/.test(name) || name.indexOf("..") !== -1) throw new Error("В Git tree найдено недопустимое имя Apps Script файла: " + name);
    var key = name.toLowerCase();
    if (seen[key]) throw new Error("В Git tree найден повтор Apps Script файла: " + name);
    seen[key] = true;
    if (typeof sourceTexts[entry.path] !== "string") throw new Error("Не удалось получить исходник " + entry.path);
    var source = sourceTexts[entry.path];
    var integrityStageStartedAt = Date.now();
    var size = Utilities.newBlob(source).getBytes().length;
    integrityTimings.byte_size_ms += Date.now() - integrityStageStartedAt;
    if (Number(entry.size) !== size) throw new Error("Размер исходника не совпадает с Git tree: " + name);
    integrityStageStartedAt = Date.now();
    var gitBlobSha1 = di3GitBlobSha1Hex_(source).toLowerCase();
    integrityTimings.git_blob_sha1_ms += Date.now() - integrityStageStartedAt;
    if (!/^[0-9a-f]{40}$/i.test(String(entry.sha || "")) || gitBlobSha1 !== String(entry.sha).toLowerCase()) {
      throw new Error("Git blob SHA-1 исходника не совпадает с выбранным commit: " + name);
    }
    integrityStageStartedAt = Date.now();
    var sourceSha256 = di3GetGitHubSha256Hex(source);
    integrityTimings.sha256_ms += Date.now() - integrityStageStartedAt;
    integrityTimings.file_count++;
    files.push({ name: name, type: "SERVER_JS", source_path: entry.path,
      raw_url: "https://raw.githubusercontent.com/" + di3GetGitHubDeploymentConfig().repository + "/" + commit + "/src/apps_script/" + di3EncodeGitHubSourcePath_(relativePath),
      size_bytes: size, sha256: sourceSha256 });
  });
  try { Logger.log("DI3_GITHUB_SOURCE_INTEGRITY_TIMING " + JSON.stringify(integrityTimings)); } catch (ignoreIntegrityTimingLog) {}
  var configSource = sourceTexts["src/apps_script/00_DI3_AppConfig.gs"] || "";
  var schemaSource = sourceTexts["src/apps_script/33_DI3_SchemaVersioning.gs"] || "";
  var timezoneMatch = configSource.match(/^\s*var\s+DI3_APP_CONFIG\s*=\s*Object\.freeze\s*\(\s*\{\s*TIME_ZONE\s*:\s*["']([^"']+)["']/m);
  var schemaMatch = schemaSource.match(/^\s*var\s+DI3_SCHEMA_VERSION\s*=\s*([0-9]+)\s*;/m);
  if (!timezoneMatch || !schemaMatch) throw new Error("Ветка не содержит достоверные DI3_APP_CONFIG.TIME_ZONE и DI3_SCHEMA_VERSION; установка заблокирована.");
  if (branchSelectorCapable) {
    var updaterMatch = updaterSource.match(/var\s+DI3_GITHUB_UPDATER_VERSION\s*=\s*["']([^"']+)["']/);
    if (!updaterMatch) {
      throw new Error("Ветка выбрана, но её GitHub updater имеет неизвестную версию. Preview и установка этой ветки заблокированы, чтобы не заменить текущий updater непроверенным кодом. Сначала установи согласованный актуальный набор модулей GitHub Updater.");
    }
    if (di3CompareUpdaterVersions(updaterMatch[1], DI3_GITHUB_UPDATER_VERSION) < 0) {
      throw new Error("Ветка выбрана, но содержит GitHub updater версии " + updaterMatch[1] +
        ", которая старее установленной версии " + DI3_GITHUB_UPDATER_VERSION +
        ". Preview и установка заблокированы во избежание downgrade. Сначала обнови GitHub Updater отдельно, затем повтори Preview.");
    }
  }
  return { format: DI3_GITHUB_RELEASE_FORMAT, git_tag: "branch:" + branch + "@" + commit.slice(0, 12),
    release_channel: "branch", source_branch: branch, git_commit: commit,
    target_schema_version: Number(schemaMatch[1]), application_time_zone: timezoneMatch[1],
    minimum_updater_version: DI3_GITHUB_UPDATER_VERSION,
    manifest_policy: "PRESERVE_TARGET_PROJECT_MANIFEST", source_policy: "PINNED_COMMIT_RAW_FILES", files: files };
}

function di3ValidateGitHubBranchTreeEntries_(treeEntries) {
  if (!Array.isArray(treeEntries)) throw new Error("Git tree выбранной ветки не содержит массив файлов.");
  var entries = treeEntries.filter(function (entry) {
    var path = String(entry && entry.path || "");
    return path.indexOf("src/apps_script/") === 0 && path.toLowerCase().endsWith(".gs");
  });
  if (!entries.length || entries.length > 200) {
    throw new Error("В Git tree должно быть от 1 до 200 Apps Script .gs файлов во всём sourceRoot; загрузка остановлена до скачивания исходников.");
  }
  var seenNames = {};
  var totalSourceBytes = 0;
  entries.forEach(function (entry) {
    var name = di3GetGitHubSourceBaseName_(entry.path);
    if (!di3IsSafeGitHubSourcePath_(entry.path)) {
      throw new Error("Недопустимый путь Apps Script файла в Git tree: " + String(entry.path || ""));
    }
    if (entry.type !== "blob" || (entry.mode !== "100644" && entry.mode !== "100755")) {
      throw new Error("Недопустимый тип Git tree entry для Apps Script файла " + name + "; разрешены только обычные файлы.");
    }
    var key = name.toLowerCase();
    if (seenNames[key]) throw new Error("Повторяющееся имя Apps Script файла в Git tree: " + name);
    seenNames[key] = true;
    if (!/^[0-9a-f]{40}$/i.test(String(entry.sha || "")) ||
        !Number.isSafeInteger(Number(entry.size)) || Number(entry.size) < 0) {
      throw new Error("Git tree не содержит достоверные SHA/size для " + name);
    }
    totalSourceBytes += Number(entry.size);
    if (totalSourceBytes > 10000000) throw new Error("Общий размер исходников ветки превышает 10 MB; загрузка остановлена.");
  });
  return entries;
}

/**
 * Classify a branch's updater without making branch selection depend on a
 * parseable updater version. Unknown/malformed versions remain selectable;
 * the Preview manifest builder is the strict compatibility gate.
 */
function di3ClassifyGitHubUpdaterCompatibility_(branchSelectorCapable, version) {
  if (!branchSelectorCapable) return "LEGACY_PRESERVED";
  var normalized = String(version || "").trim();
  if (!normalized) return "UNKNOWN";
  try {
    var comparison = di3CompareUpdaterVersions(normalized, DI3_GITHUB_UPDATER_VERSION);
    return comparison < 0 ? "OLDER" : (comparison === 0 ? "CURRENT" : "NEWER");
  } catch (ignoreInvalidVersion) {
    return "UNKNOWN";
  }
}

/** Resolve branch metadata without downloading the full Apps Script source set. */
function di3GetGitHubBranchMetadata_(branch) {
  var config = di3GetGitHubDeploymentConfig();
  branch = di3ValidateGitHubBranchName_(branch);
  var apiBase = "https://api.github.com/repos/" + config.repository;
  var branchResult = di3FetchGitHubJson(apiBase + "/branches/" + encodeURIComponent(branch));
  if (branchResult.status !== "OK" || !branchResult.data || String(branchResult.data.name || "") !== branch) {
    throw new Error("Ветка " + branch + " не найдена в GitHub или недоступна.");
  }
  var commit = String(branchResult.data.commit && branchResult.data.commit.sha || "").toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("GitHub вернул некорректный commit SHA для ветки " + branch + ".");
  var commitResult = di3FetchGitHubJson(apiBase + "/git/commits/" + commit);
  if (commitResult.status !== "OK" || !commitResult.data || String(commitResult.data.sha || "").toLowerCase() !== commit) {
    throw new Error("Не удалось проверить commit выбранной ветки.");
  }
  var treeSha = String(commitResult.data.tree && commitResult.data.tree.sha || "");
  if (!/^[0-9a-f]{40}$/i.test(treeSha)) throw new Error("GitHub commit не содержит корректный tree SHA.");
  var treeResult = di3FetchGitHubJson(apiBase + "/git/trees/" + treeSha + "?recursive=1");
  if (treeResult.status !== "OK" || !treeResult.data || !Array.isArray(treeResult.data.tree) || treeResult.data.truncated) {
    throw new Error("Git tree выбранной ветки неполон или превышает лимит GitHub API; выбор остановлен.");
  }
  var entries = di3ValidateGitHubBranchTreeEntries_(treeResult.data.tree);
  var byPath = {};
  entries.forEach(function (entry) { byPath[entry.path] = entry; });
  var updaterManagerPath = byPath["src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs"]
    ? "src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs"
    : "src/apps_script/43_DI3_GitHubDeploymentManager.gs";
  var updaterDirectory = updaterManagerPath.slice(0, updaterManagerPath.lastIndexOf("/") + 1);
  var requiredPaths = ["src/apps_script/00_DI3_AppConfig.gs", "src/apps_script/33_DI3_SchemaVersioning.gs", updaterManagerPath];
  var updaterBranchSelectorPath = updaterDirectory + "43_DI3_GitHubBranchSelector.gs";
  if (byPath[updaterBranchSelectorPath]) requiredPaths.push(updaterBranchSelectorPath);
  requiredPaths.forEach(function (path) {
    if (!byPath[path]) throw new Error("Ветка не содержит обязательный файл " + path + ".");
  });
  var requests = requiredPaths.map(function (path) {
    var relativePath = path.slice("src/apps_script/".length);
    return { url: "https://raw.githubusercontent.com/" + config.repository + "/" + commit +
      "/src/apps_script/" + di3EncodeGitHubSourcePath_(relativePath), method: "get", headers: { Accept: "text/plain" },
      muteHttpExceptions: true, followRedirects: false };
  });
  var responses = di3FetchGitHubRawBatch(requests);
  if (!Array.isArray(responses) || responses.length !== requests.length) throw new Error("GitHub вернул неполный набор metadata-файлов ветки.");
  var sources = {};
  responses.forEach(function (response, index) {
    var entry = byPath[requiredPaths[index]];
    var code = Number(response.getResponseCode());
    if (code !== 200) throw new Error("Загрузка " + entry.path + " остановлена: HTTP " + code + ".");
    var source = String(response.getContentText() == null ? "" : response.getContentText());
    if (Utilities.newBlob(source).getBytes().length !== Number(entry.size) ||
        di3GitBlobSha1Hex_(source).toLowerCase() !== String(entry.sha).toLowerCase()) {
      throw new Error("Проверка Git tree size/blob SHA-1 не пройдена: " + entry.path + ".");
    }
    sources[requiredPaths[index]] = source;
  });
  var updaterSource = sources[updaterManagerPath];
  var branchSelectorCapable = di3IsGitHubBranchSelectorCapable_(sources, updaterDirectory, updaterSource);
  var updaterMatch = null;
  if (branchSelectorCapable) {
    ["00_DI3_GitHubStartup.gs", "43_DI3_GitHubDeploymentManager.gs", "43_DI3_GitHubSourceFingerprint.gs",
      "44_DI3_GitHubInstallPreview.gs", "45_DI3_GitHubConfirmedInstaller.gs", "46_DI3_GitHubCodeRollback.gs"].forEach(function (name) {
      if (!byPath[updaterDirectory + name]) throw new Error("Ветка содержит branch-selector updater, но не содержит полный согласованный набор updater-модулей: " + name + ".");
    });
    updaterMatch = updaterSource.match(/var\s+DI3_GITHUB_UPDATER_VERSION\s*=\s*["']([^"']+)["']/);
  }
  var updaterVersion = updaterMatch ? String(updaterMatch[1] || "").trim() : "";
  var updaterCompatibility = di3ClassifyGitHubUpdaterCompatibility_(branchSelectorCapable, updaterVersion);
  var timezoneMatch = sources[requiredPaths[0]].match(/^\s*var\s+DI3_APP_CONFIG\s*=\s*Object\.freeze\s*\(\s*\{\s*TIME_ZONE\s*:\s*["']([^"']+)["']/m);
  var schemaMatch = sources[requiredPaths[1]].match(/^\s*var\s+DI3_SCHEMA_VERSION\s*=\s*([0-9]+)\s*;/m);
  if (!timezoneMatch || !schemaMatch) throw new Error("Ветка не содержит достоверные DI3_APP_CONFIG.TIME_ZONE и DI3_SCHEMA_VERSION.");
  var comparableEntries = di3GetGitHubBranchComparableTreeEntries_(entries, branchSelectorCapable);
  return { status: "READY", branch: branch, commit: commit, target_schema_version: Number(schemaMatch[1]),
    application_time_zone: timezoneMatch[1], updater_version: updaterVersion, updater_compatibility: updaterCompatibility,
    metadata_file_count: requiredPaths.length, tree_file_count: entries.length,
    comparable_file_count: comparableEntries.length, tree_entries: comparableEntries };
}

function di3GetGitHubBranchManifest_(branch, pinnedCommit) {
  var operationStartedAt = Date.now(), stageStartedAt = Date.now(), stageTimings = {};
  var config = di3GetGitHubDeploymentConfig();
  branch = di3ValidateGitHubBranchName_(branch);
  var apiBase = "https://api.github.com/repos/" + config.repository;
  var commit = String(pinnedCommit || "").trim().toLowerCase();
  if (!commit) {
    var branchPath = encodeURIComponent(branch);
    var branchResult = di3FetchGitHubJson(apiBase + "/branches/" + branchPath);
    if (branchResult.status !== "OK" || !branchResult.data || String(branchResult.data.name || "") !== branch) {
      throw new Error("Ветка " + branch + " не найдена в GitHub или недоступна.");
    }
    commit = String(branchResult.data.commit && branchResult.data.commit.sha || "").toLowerCase();
    stageTimings.branch_lookup_ms = Date.now() - stageStartedAt;
  } else { stageTimings.branch_lookup_ms = 0; }
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("GitHub вернул некорректный commit SHA для ветки " + branch + ".");
  stageStartedAt = Date.now();
  var commitResult = di3FetchGitHubJson(apiBase + "/git/commits/" + commit);
  stageTimings.commit_lookup_ms = Date.now() - stageStartedAt;
  if (commitResult.status !== "OK" || !commitResult.data || String(commitResult.data.sha || "").toLowerCase() !== commit) {
    throw new Error("Не удалось проверить commit выбранной ветки.");
  }
  var treeSha = String(commitResult.data.tree && commitResult.data.tree.sha || "");
  if (!/^[0-9a-f]{40}$/i.test(treeSha)) throw new Error("GitHub commit не содержит корректный tree SHA.");
  stageStartedAt = Date.now();
  var treeResult = di3FetchGitHubJson(apiBase + "/git/trees/" + treeSha + "?recursive=1");
  stageTimings.tree_fetch_ms = Date.now() - stageStartedAt;
  if (treeResult.status !== "OK" || !treeResult.data || !Array.isArray(treeResult.data.tree) || treeResult.data.truncated) {
    throw new Error("Git tree выбранной ветки неполон или превышает лимит GitHub API; установка заблокирована.");
  }
  stageStartedAt = Date.now();
  var entries = di3ValidateGitHubBranchTreeEntries_(treeResult.data.tree);
  stageTimings.tree_validation_ms = Date.now() - stageStartedAt;
  var sourceTexts = {}, sourceBytes = 0;
  stageStartedAt = Date.now();
  var sourceRequests = entries.map(function (entry) {
    var relativePath = String(entry.path).slice("src/apps_script/".length);
    return { url: "https://raw.githubusercontent.com/" + config.repository + "/" + commit +
      "/src/apps_script/" + di3EncodeGitHubSourcePath_(relativePath), method: "get", headers: { Accept: "text/plain" },
      muteHttpExceptions: true, followRedirects: false };
  });
  var sourceResponses;
  try { sourceResponses = di3FetchGitHubRawBatch(sourceRequests); }
  catch (fetchAllError) {
    throw new Error("Не удалось параллельно загрузить исходники выбранного commit: " +
      (fetchAllError && fetchAllError.message ? fetchAllError.message : String(fetchAllError)));
  }
  if (!Array.isArray(sourceResponses) || sourceResponses.length !== entries.length) {
    throw new Error("GitHub вернул неполный набор исходников выбранного commit.");
  }
  sourceResponses.forEach(function (response, index) {
    var entry = entries[index];
    var name = di3GetGitHubSourceBaseName_(entry.path);
    var code = Number(response.getResponseCode());
    if (code !== 200) throw new Error("Загрузка " + name + " из выбранного commit остановлена: HTTP " + code + ".");
    var source = String(response.getContentText() == null ? "" : response.getContentText());
    sourceTexts[entry.path] = source;
    sourceBytes += Utilities.newBlob(source).getBytes().length;
  });
  stageTimings.source_download_ms = Date.now() - stageStartedAt;
  stageTimings.source_file_count = entries.length;
  stageTimings.source_bytes = sourceBytes;
  stageStartedAt = Date.now();
  var manifest = di3BuildGitHubBranchManifestFromSources_(branch, commit, entries, sourceTexts);
  stageTimings.manifest_build_ms = Date.now() - stageStartedAt;
  stageStartedAt = Date.now();
  var validation = di3ValidateGitHubReleaseManifest(manifest, manifest.git_tag);
  stageTimings.manifest_validation_ms = Date.now() - stageStartedAt;
  // Reuse these exact commit-pinned, Git-blob-verified bytes in install preview.
  // This avoids downloading every branch source a second time in module 44.
  // The manifest builder has already verified each exact source against Git tree
  // size/blob SHA-1 and calculated its SHA-256. Reuse those verified values instead
  // of hashing and measuring the same source set again.
  var sourceFiles = manifest.files.map(function (file) {
    var source = sourceTexts[file.source_path];
    if (typeof source !== "string") throw new Error("Проверенный исходник отсутствует: " + file.name);
    return { name: file.name, source: source, size_bytes: Number(file.size_bytes), sha256: String(file.sha256) };
  });
  stageTimings.total_ms = Date.now() - operationStartedAt;
  try { Logger.log("DI3_GITHUB_TIMING " + JSON.stringify({ operation: "branch_manifest", status: "READY", timings_ms: stageTimings })); } catch (ignoreTimingLog) {}
  return { status: "READY", release: { tag_name: manifest.git_tag, name: "Branch " + branch + " @ " + commit.slice(0, 12),
    html_url: "https://github.com/" + config.repository + "/tree/" + branch,
    published_at: "", prerelease: true, channel: "branch", source_branch: branch },
    manifest: manifest, validation: validation, source_files: sourceFiles, source_integrity_verified: true };
}

function di3GetGitHubBranchNames_() {
  var config = di3GetGitHubDeploymentConfig();
  var apiBase = "https://api.github.com/repos/" + config.repository + "/branches?per_page=100&page=";
  var allowed = [];
  var seen = {};
  // GitHub paginates the branches endpoint. Read up to 1,000 entries so a
  // branch outside page 1 is still selectable; fail closed beyond that cap.
  for (var page = 1; page <= 10; page++) {
    var response = di3FetchGitHubJson(apiBase + page);
    if (response.status !== "OK" || !Array.isArray(response.data)) {
      throw new Error("Не удалось получить страницу " + page + " списка веток GitHub.");
    }
    response.data.forEach(function (item) {
      var name = String(item && item.name || "");
      try {
        di3ValidateGitHubBranchName_(name);
        if (!seen[name]) { seen[name] = true; allowed.push(name); }
      } catch (ignoreUnsafeBranch) {}
    });
    if (response.data.length < 100) return allowed;
  }
  var overflow = di3FetchGitHubJson(apiBase + "11");
  if (overflow.status !== "OK" || !Array.isArray(overflow.data)) {
    throw new Error("Не удалось проверить границу пагинации списка веток GitHub.");
  }
  if (overflow.data.length) {
    throw new Error("В репозитории более 1 000 веток; выбор остановлен, чтобы не показывать неполный список.");
  }
  return allowed;
}

function di3SelectGitHubSourceBranch() {
  var allowed = di3GetGitHubBranchNames_();
  if (!allowed.length) throw new Error("В репозитории нет веток с поддерживаемыми безопасными именами.");
  var ui = SpreadsheetApp.getUi(), current = di3GetSelectedGitHubBranch_();
  var prompt = ui.prompt("GitHub · выбор ветки",
    "Введи точное имя ветки. Доступные ветки (первые 40):\n" + allowed.slice(0, 40).join("\n") +
      (allowed.length > 40 ? "\n… и ещё " + (allowed.length - 40) : "") +
      (current ? "\n\nСейчас выбрана: " + current : "") +
      "\n\nВетка будет закреплена за текущим commit SHA. Перед установкой потребуются preview, backup и YES.",
    ui.ButtonSet.OK_CANCEL);
  if (prompt.getSelectedButton() !== ui.Button.OK) return { status: "CANCELLED" };
  var selected = di3ValidateGitHubBranchName_(prompt.getResponseText());
  if (allowed.indexOf(selected) === -1) throw new Error("Ветка отсутствует в полученном списке GitHub. Обнови список и повтори выбор.");
  var result = di3GetGitHubBranchMetadata_(selected);
  PropertiesService.getScriptProperties().setProperties({
    DI3_GITHUB_SELECTED_BRANCH: selected,
    DI3_GITHUB_SELECTED_COMMIT: result.commit
  });
  var updaterWarning = "";
  if (result.updater_compatibility === "OLDER" || result.updater_compatibility === "UNKNOWN") {
    updaterWarning = "\n\nВНИМАНИЕ: ветка сохранена как источник, но её GitHub Updater " +
      (result.updater_compatibility === "OLDER" ? "старее установленного (" + result.updater_version + ")." : "имеет неизвестную версию.") +
      " При запуске Preview установка будет заблокирована, чтобы не заменить текущий updater более старым или непроверенным кодом. Сначала потребуется отдельно обновить согласованный набор модулей GitHub Updater.";
  }
  ui.alert("GitHub · источник выбран", "Ветка: " + selected + "\nCommit: " + result.commit +
    "\nСхема: v" + result.target_schema_version + "\nЧасовой пояс: " + result.application_time_zone +
    (result.updater_version ? "\nGitHub Updater в ветке: " + result.updater_version : "") +
    "\n\nПроверка, preview и установка будут использовать этот commit ветки. Это не опубликованный Stable/Preview релиз." +
    updaterWarning, ui.ButtonSet.OK);
  return { status: "SELECTED", branch: selected, commit: result.commit };
}

function di3ClearGitHubSourceBranchSelection() {
  PropertiesService.getScriptProperties().deleteProperty("DI3_GITHUB_SELECTED_BRANCH");
  PropertiesService.getScriptProperties().deleteProperty("DI3_GITHUB_SELECTED_COMMIT");
  var channel = di3GetGitHubDeploymentConfig().release_channel.toUpperCase();
  try { SpreadsheetApp.getUi().alert("GitHub · источник сброшен",
    "Выбор ветки удалён. Теперь используется настроенный канал " + channel + ".", SpreadsheetApp.getUi().ButtonSet.OK); }
  catch (ignoreUi) {}
  return { status: "CLEARED", release_channel: channel };
}

/** Public Branch Selector API consumed by release resolution and workflows. */
function di3GetSelectedGitHubBranchSelection() { return di3GetSelectedGitHubBranchSelection_(); }
function di3GetSelectedGitHubBranch() { return di3GetSelectedGitHubBranch_(); }
function di3AssertGitHubBranchHeadUnchanged(branch, expectedCommit) {
  return di3AssertGitHubBranchHeadUnchanged_(branch, expectedCommit);
}
function di3GetGitHubSourceLabel(channel) { return di3GetGitHubSourceLabel_(channel); }
function di3GetGitHubBranchMetadata(branch) { return di3GetGitHubBranchMetadata_(branch); }
function di3GetGitHubBranchManifest(branch, pinnedCommit) {
  return di3GetGitHubBranchManifest_(branch, pinnedCommit);
}
/**
 * Fast branch update comparison. Git tree blob SHA-1 values are compared with
 * hashes of the already-read local Apps Script sources; no full remote source
 * download or SHA-256 manifest construction is needed for this read-only check.
 */

function di3ValidateGitHubBranchName(branch) { return di3ValidateGitHubBranchName_(branch); }
function di3EncodeGitHubSourcePath(path) { return di3EncodeGitHubSourcePath_(path); }
function di3IsSafeGitHubSourcePath(path) { return di3IsSafeGitHubSourcePath_(path); }

function di3BuildGitHubBranchTreeDiff(treeEntries, projectFiles) {
  if (!Array.isArray(treeEntries) || !Array.isArray(projectFiles)) {
    throw new Error("Git tree или содержимое Apps Script проекта отсутствует.");
  }
  var remoteByName = {};
  treeEntries.forEach(function (entry) {
    var name = di3GetGitHubSourceBaseName_(entry.path);
    remoteByName[name] = entry;
  });
  var localByName = {};
  projectFiles.forEach(function (file) {
    var name = di3NormalizeAppsScriptApiFileName(file);
    if (!name) throw new Error("В Apps Script API найден файл без имени.");
    if (file.type === "SERVER_JS") {
      if (localByName[name]) throw new Error("В Apps Script API обнаружены дублирующиеся SERVER_JS файлы: " + name + ".");
      localByName[name] = file;
    }
  });
  var added = [], changed = [], unchanged = [];
  Object.keys(remoteByName).sort().forEach(function (name) {
    var remote = remoteByName[name];
    var local = localByName[name];
    if (!local) {
      added.push(name);
      return;
    }
    var source = String(local.source == null ? "" : local.source);
    var localSize = Utilities.newBlob(source).getBytes().length;
    var localBlobSha = di3GitBlobSha1Hex_(source);
    if (localSize !== Number(remote.size) || localBlobSha.toLowerCase() !== String(remote.sha).toLowerCase()) {
      changed.push({ name: name, local_git_blob_sha1: localBlobSha, release_git_blob_sha1: remote.sha });
    } else {
      unchanged.push(name);
    }
  });
  var remoteNames = {};
  Object.keys(remoteByName).forEach(function (name) { remoteNames[name] = true; });
  var preservedUnmanaged = Object.keys(localByName).filter(function (name) { return !remoteNames[name]; }).sort();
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
      release_files: treeEntries.length,
      local_server_js_files: Object.keys(localByName).length,
      added: added.length,
      changed: changed.length,
      unchanged: unchanged.length,
      preserved_unmanaged: preservedUnmanaged.length,
      non_server_files_preserved: nonServerFiles.length
    }
  };
}
