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

## Important transition constraints

- The explicit source manifest currently includes **52 production application modules**.
- The QA suite contains **18 Apps Script test modules** under `tests/apps_script/`, outside the production source tree.
- The D-09 updater lifecycle probe is stored under `runtime/probes/installer-fixtures/` and is packaged separately from the general runtime probes.
- The prior AST artifact reported two production strongly connected components. The A1.11 GitHub API Client extraction statically breaks the two-file updater cycle; the large domain SCC remains. Refresh the full AST artifact on the current 52-module HEAD before updating the authoritative SCC count.
- The builder validates the two cross-file top-level initializer dependencies from A0.8 and rejects any unlisted/new initializer dependency.
- It rejects syntax errors, duplicate top-level global names, source-set drift, missing files, test/probe inclusion, path traversal and initializer cycles/order violations. Both the candidate builder and release-manifest builder apply the same test-file exclusion pattern; the release-manifest contract test also validates the checked-in repository source tree.
- It does not yet enforce strict function dependency layering or reorder functions topologically.
- This is a candidate build artifact. It is not yet a production deployment or approval to replace a live Apps Script project. Validate size, initialization behavior and runtime acceptance on a disposable project first.

The CI workflow builds and uploads the candidate bundle separately from the source audit artifact.
