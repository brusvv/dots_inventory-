# Presentation / Diagnostics

User-facing, read-only views for application diagnostic reports.

## Modules

- `DI3_TimeZoneDiagnosticView.gs` — formats the public `di3PreflightTimeZoneConfig()` report and displays it as a Spreadsheet toast through `di3ShowTimeZoneConfiguration()`.

## Dependencies and boundaries

- Depends on the Application diagnostics public facade and `di3GetSpreadsheet()`.
- Does not inspect timezone settings independently, mutate the spreadsheet, edit appsscript.json or apply planned changes.
- The view calls `di3PreflightTimeZoneConfig()`; it must not call the private `di3PreflightTimeZoneConfig_()` implementation.
- Existing public menu entrypoint `di3ShowTimeZoneConfiguration()` is preserved.

## Tests

- `node tools/run_core_domain_tests.js` — verifies public-facade delegation and toast arguments.
- `node tools/run_system_safety_ux_tests.js` — loads the split modules in production order.
