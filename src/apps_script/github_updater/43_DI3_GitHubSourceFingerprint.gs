/**
 * Dots Inventory — shared GitHub Apps Script source integrity utilities.
 *
 * Pure source-set fingerprinting shared by install preview, confirmed install
 * and rollback. Keep this module free of UI, Drive and project-write operations.
 */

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
  return di3GetGitHubSha256Hex(JSON.stringify(normalized));
}

/** Public fingerprint API for updater workflow modules. */
function di3AppsScriptFilesFingerprint(files) {
  return di3AppsScriptFilesFingerprint_(files);
}
