# Application / Diagnostics

Read-only preflight use cases that collect application readiness and configuration reports for installation/setup orchestration.

## Modules

- `DI3_TimeZonePreflight.gs` — public `di3PreflightTimeZoneConfig()` report for configured, Apps Script project and spreadsheet timezones.

## Boundaries

- Reads configuration and platform state through public facades; does not change spreadsheet timezone, Apps Script manifest or settings.
- Reports `status`, `issues`, `warnings` and `planned_changes`; applying planned changes remains the responsibility of setup.
- Contains no toast, dialog or other user-facing presentation.
- The underscore implementation `di3PreflightTimeZoneConfig_()` is private to this module; cross-module callers use the public facade.

## Tests

- `node tools/run_core_domain_tests.js` — facade delegation regression.
- `node tools/run_system_safety_ux_tests.js` — installation/safety integration load path.
