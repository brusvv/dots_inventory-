# Legacy compatibility assets

This directory is reserved for tests, adapters and documentation that are intentionally maintained to support a **still-supported older release, schema or compatibility path**.

It is not a general archive for old experiments, unfinished features or duplicate files.

## Current state

There are currently no version-specific legacy test suites or compatibility adapters in this directory. The README is retained to define the boundary before such assets are added.

## Placement rules

- Older version still supported and actively tested → `legacy/<product-or-schema-version>/`.
- Useful unfinished work intended for current v4/RC9 → `staging/` or `runtime/probes/needs_refactor/`.
- No longer used, but useful as historical or diagnostic evidence → `retired/` or `docs/06_history/`.
- Exact duplicate, dead draft or artifact with no remaining historical/diagnostic value → verify references and delete; do not create a `discard/` folder.

A test is not LEGACY merely because it was written earlier. The `LEGACY` lifecycle label requires an explicit target version/schema and a reason that version remains supported.
