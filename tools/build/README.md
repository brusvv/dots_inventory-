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

## Important transition constraints

- The manifest currently includes 35 application candidates only.
- The 12 Apps Script test modules and D-09 lifecycle probe are excluded.
- The explicit legacy order is retained because the function-call graph still contains two production strongly connected components.
- The builder validates the two cross-file top-level initializer dependencies from A0.8 and rejects any unlisted/new initializer dependency.
- It rejects syntax errors, duplicate top-level global names, source-set drift, missing files, test/probe inclusion, path traversal and initializer cycles/order violations.
- It does not yet enforce strict function dependency layering or reorder functions topologically.
- This is a candidate build artifact. It is not yet a production deployment or approval to replace a live Apps Script project. Validate size, initialization behavior and runtime acceptance on a disposable project first.

The CI workflow builds and uploads the candidate bundle separately from the source audit artifact.
