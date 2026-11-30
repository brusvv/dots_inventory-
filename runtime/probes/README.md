# Runtime probes

Runtime probes are temporary diagnostic programs for a bound Apps Script test project. They are not production modules and are not part of the normal Node/CI test suites.

## Folders

| Folder | Meaning | Rule |
|---|---|---|
| [active/](active/) | Probes aligned with the current source contract. | May be used for their stated scope, with the safety preconditions in the probe and [runtime instructions](../../docs/04_platform/runtime/RUNTIME_PROBES.md). |
| [needs_refactor/](needs_refactor/) | Useful probes whose assumptions or implementation are not yet valid for the current RC9/v4 baseline. | Do not run as current acceptance tests. Refactor, validate, then move to `active/`. |

## Other lifecycle outcomes

Do not create folders pre-emptively. Add them only when an actual asset qualifies:

- **legacy** — tests intentionally retained for a still-supported older release, schema or compatibility path. Document the exact target version.
- **retired** — no longer used for supported validation, but worth preserving as historical evidence.
- **discard** — not a storage folder. After checking references, CI/workflow usage, replacement coverage and historical value, record the reason and delete the file.
- **review required** — a temporary triage state when it is not yet clear whether an asset should be refactored, kept as legacy, retired or discarded.

A file does not become legacy merely because it is old. A successful historical run does not make an outdated probe safe for the current baseline.

## Current handling rules

1. Keep runtime probes separate from maintained source-level tests in `src/apps_script/` and `tools/`.
2. Before running a probe, read its header and [runtime safety instructions](../../docs/04_platform/runtime/RUNTIME_PROBES.md).
3. Never run mutating/fault-injection probes against a production workbook. Require a restored disposable copy, a verified backup and explicit approval for the exact test.
4. Save full output and record the source revision, environment, date and scope.
5. When a probe is refactored, update its lifecycle entry in [TEST_LIFECYCLE_AND_STATUS.md](../../docs/05_quality/TEST_LIFECYCLE_AND_STATUS.md), then move it to `active/` only after review.
