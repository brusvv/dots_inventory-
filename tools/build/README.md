# Apps Script candidate builder

The A1 builder emits a deterministic, production-only single-file candidate bundle from the explicit source manifest.

## Local use

Install the pinned tooling dependency:

```bash
npm install --prefix tools --ignore-scripts --no-audit --no-fund --package-lock=false
```

Run builder tests:

```bash
node --test tools/build/build_apps_script.test.js
```

Build the candidate:

```bash
node tools/build/build_apps_script.js \
  --manifest tools/build/source-manifest.json \
  --out-dir dist/apps-script
```

Outputs:
- `DI3_Bundle.gs` — concatenated production application source;
- `bundle-manifest.json` — source and bundle SHA-256 values, sizes and initializer dependencies;
- `source-map.json` — source file and bundle line mapping.

## Integrity and size policy

The builder requires `limits.maxBundleBytes` in the source manifest. The current value is **1,500,000 UTF-8 bytes**. This is an internal Dots Inventory candidate-bundle budget, not a Google-published Apps Script quota or guaranteed platform limit.

After writing the candidate outputs, the builder verifies:

- bundle SHA-256, UTF-8 byte count and emitted line count against `bundle-manifest.json`;
- module count, path order, per-module hashes and byte counts across the source manifest, bundle manifest and source map;
- non-overlapping source-map line ranges and matching BEGIN/END markers;
- exact source-content reconstruction from each mapped bundle line range, including its UTF-8 byte count and SHA-256.

The builder fails closed if any integrity check fails or the configured byte budget is exceeded. The test suite also compares the bundle, bundle manifest and source map byte-for-byte across repeated builds and injects a tampered bundle to verify detection.

## Current modular-branch baseline — 2026-12-05

- The explicit source manifest contains **68 production modules**. It is the authoritative ordered set; every current entry has package role `application`.
- The QA suite contains **19 Apps Script test modules** under `tests/apps_script/`, outside the production source tree.
- There are **13 runtime probe/fixture `.gs` files** under `runtime/probes/`; none belongs in the production manifest.
- Physical layout is still mostly flat: 51 production modules are in the source root, 11 are under `github_updater/`, one each is under `core/dates/`, `core/money/` and `core/identity/`, one each is under `infrastructure/repositories/products/` and `infrastructure/repositories/supplies/`, and one is under `application/catalog/maintenance/`. The `core/` layer has `dates/`, `money/` and `identity/` subfolders, Infrastructure has products/supplies repository adapters and Application has the extracted catalog maintenance action; remaining layered/domain folders remain a proposed target.
- Historical AST evidence (Quality Gates #47260235709 on source checkpoint `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`) reported 67 files, 868 unique globals, 1,936 cross-file call edges, 359 production file-dependency edges, zero parse errors, zero duplicate globals and zero production SCCs. This is an acyclic call graph, not proof of low coupling or correct layer boundaries.
- The two cross-file top-level initializer dependencies remain explicit: AppConfig before SettingsRepository (`DI3_APP_CONFIG`) and SupplyDomain before SupplyFullEdit (`DI3_SUPPLY_STATUS`).
- The AST analyzer now reports cross-module calls to underscore-private functions. Current baseline: **1,754** direct call edges across 204 helper targets, 47 caller modules and 303 file pairs. This is report-only debt; every bounded extraction should reduce the count, with no new violations.
- The 67-module candidate bundle built in that historical quality-gate run was 1,416,871 bytes with SHA-256 `2f0ff1c024260893157a7aa258f6c8b8b15c90aa44371cbdcef039d3eae6835e`.
- The builder recursively discovers nested production `.gs` files and compares the exact discovered application set with the manifest. It rejects syntax errors, duplicate top-level global names, source-set drift, missing files, test/probe inclusion, path traversal and initializer cycles/order violations.
- Three full-tree Node test runners now use `tools/test_support/gs_file_loader.js` for deterministic recursive source/test discovery; its fixture tests pass 3/3 in Quality Gates #47523132864. Ten focused runners use explicit file lists and must be updated as individual modules move.
- The builder does not yet enforce strict function dependency layering or automatically reorder function dependencies. Keep `legacy-explicit` order until source decomposition and a separate order audit justify a change.
- AST report schema v3 (Quality Gates #47525405140) records **1,754** cross-module private-helper call edges across 204 targets, 47 caller modules and 303 file pairs. This is report-only legacy debt; each bounded extraction must reduce the count and introduce no new violations.
- The D-09 updater lifecycle fixture is under `runtime/probes/installer-fixtures/` and is packaged separately from general runtime probes.

This is a candidate build artifact, not a production deployment or approval to replace a live Apps Script project. Validate Apps Script import, initialization behavior and runtime acceptance on a disposable project first.

The CI workflow builds and uploads the candidate bundle separately from the source audit artifact.


The current 68-module ProductsRepository split is recorded in the source manifest and architecture inventory. Its exact source/test HEAD `3baf61a` passed all three workflow families: Apps Script Quality Gates #2171, Package Build #2805 and Release Pipeline #2846. The earlier 67-module AST/package evidence remains historical and must not be presented as evidence for the 68-module split.
