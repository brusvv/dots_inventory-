# Infrastructure / Crypto

Apps Script platform adapter for canonical SHA-256 fingerprints.

## Module

- `DI3_Sha256Service.gs` — serializes application payloads with `JSON.stringify`, calls `Utilities.computeDigest(SHA_256)`, and returns a lowercase hexadecimal digest.
- Public cross-module contract: `di3Sha256JsonHex(value)`.
- `di3SupplyFullEditHash_(value)` remains a deprecated compatibility alias for historical callers.

## Boundaries

- This is Infrastructure, not a pure Domain/Core primitive: it depends on Google Apps Script `Utilities`.
- Callers own canonical payload construction and immutability rules; this adapter only hashes the supplied JSON serialization.
- Keep the existing public facade and alias stable. Do not silently change serialization, digest algorithm, character set or hex encoding.
- No SpreadsheetApp, DriveApp, LockService, UI or mutable registry dependency.

## Load order and tests

The source manifest retains this module in its existing slot immediately after RuntimeServices and before SchemaDefinitions. Physical folder placement does not define Apps Script load order.

- `node tools/run_supply_workspace_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
- Full Apps Script Quality Gates and Package Build.
