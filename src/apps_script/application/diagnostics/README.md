# Application / Diagnostics

Read-only preflight use cases that collect application readiness and configuration reports for installation/setup orchestration.

## Modules

- `DI3_TimeZonePreflight.gs` — public `di3PreflightTimeZoneConfig()` report for configured, Apps Script project and spreadsheet timezones.
- `DI3_InstallationDiagnosticsReport.gs` — public `di3BuildInstallationDiagnosticsReport()` read-only installation/system report, including sheet-grid and operational checks.

## Boundaries

- Reads configuration and platform state through public facades; does not change spreadsheet timezone, Apps Script manifest or settings.
- Reports `status`, `issues`, `warnings` and `planned_changes`; applying planned changes remains the responsibility of setup.
- Contains no toast, dialog or other user-facing presentation.
- Installation report generation does not display UI; the Presentation view owns the existing menu-facing `di3RunInstallationDiagnostics()` and `di3LogSheetGridReport()` entrypoints.
- The underscore implementation `di3PreflightTimeZoneConfig_()` is private to its module; cross-module callers use the public facade.
- The underscore implementation `di3BuildInstallationDiagnosticsReport_()` is private to its module; Presentation calls `di3BuildInstallationDiagnosticsReport()`.

## Tests

- `node tools/run_core_domain_tests.js` — facade delegation regression.
- `node tools/run_system_safety_ux_tests.js` — installation/safety integration load path.
