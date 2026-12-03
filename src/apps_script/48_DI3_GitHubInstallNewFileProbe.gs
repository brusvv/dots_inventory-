/**
 * Runtime probe for GitHub Updater RT-04.
 *
 * This file exists only to verify that the updater can create a new
 * SERVER_JS file through projects.updateContent and read it back.
 *
 * Safe to execute manually: performs no writes to spreadsheet data,
 * Script Properties, Drive, triggers, deployments, or other project files.
 */
var DI3_GITHUB_INSTALL_NEW_FILE_PROBE_REVISION = "D09-NEW-FILE-PROBE-V1";

function di3RunGitHubInstallNewFileProbe() {
  return {
    status: "PROBE_OK",
    fixture: "DI3_GITHUB_INSTALL_NEW_FILE_PROBE",
    revision: DI3_GITHUB_INSTALL_NEW_FILE_PROBE_REVISION,
    script_id: ScriptApp.getScriptId(),
    executed_at: new Date().toISOString(),
    note: "Read-only probe; no project or spreadsheet state was changed."
  };
}
