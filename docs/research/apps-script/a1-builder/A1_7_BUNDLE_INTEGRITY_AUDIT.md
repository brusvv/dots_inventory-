# A1.7 — Bundle integrity and reproducibility audit

Date: 2026-12-01  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Accepted builder/test/manifest commit: `c156a7937c431c8b9bb1ecd376565879937b6ef3`

## Objective

Strengthen the candidate bundle builder so generated outputs are self-consistent and tampering or source-map drift is detected before an artifact is uploaded or considered for runtime testing.

## Implemented controls

The builder now verifies the generated files after writing them:

1. **Bundle integrity**
   - SHA-256 equals the value in `bundle-manifest.json`.
   - UTF-8 byte count equals the recorded byte count.
   - Emitted line count equals the recorded line count.

2. **Manifest/source-map consistency**
   - Module counts agree across the source manifest, bundle manifest and source map.
   - Module path order agrees with the explicit source manifest.
   - Per-module SHA-256 and UTF-8 byte counts agree across metadata.

3. **Source-map round trip**
   - Every line range is valid, ordered and non-overlapping.
   - BEGIN/END markers identify the expected source module.
   - Extracting the source segment from the bundle reproduces its normalized source bytes and SHA-256 exactly.

The build fails closed when any integrity check fails.

## Reproducibility

The regression suite performs two builds into separate output directories and compares the resulting `DI3_Bundle.gs`, `bundle-manifest.json` and `source-map.json` byte-for-byte.

## Output-size policy

`tools/build/source-manifest.json` now declares:

- `limits.maxBundleBytes = 1,500,000`
- measured unit: UTF-8 bytes.

This is an internal Dots Inventory engineering budget, not a Google-published Apps Script quota or a claim about a hard platform limit. The official [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas), [script project guide](https://developers.google.com/apps-script/guides/projects), and [project API overview](https://developers.google.com/apps-script/api/how-tos/manage-projects) reviewed for this task do not specify a universal source-code byte limit. A disposable-project import is still needed to establish actual acceptance.

## Regression tests

The builder suite has 10 passing tests, including the new reproducibility, source-map round-trip, configured-size rejection and post-build tamper-detection cases.

On exact commit `c156a7937c431c8b9bb1ecd376565879937b6ef3`:

- [Apps Script quality gates — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46528006309)
- [Package Dots Inventory v4 installation bundle — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46528006183)

## Measured candidate

| Property | Value |
|---|---:|
| Application modules | 40 |
| Bundle bytes | 1,111,738 |
| Configured budget | 1,500,000 |
| Budget used | 74.1% |
| Remaining budget | 388,262 |
| SHA-256 | `68a27d4ea73ff3921bd6eaca40b18a12eb36eb044a4f63db11de0d91bc9aa381` |

An earlier A1.7 attempt failed because the verifier's emitted-line-count calculation did not match the builder's trailing-line convention. The calculation was corrected; the accepted exact commit above passed all 10 builder tests and the complete quality-gates workflow.

## Safety boundary

- No production `.gs` module was edited.
- No live Google Sheet or deployed Apps Script project was accessed or changed.
- No migration, FIFO rebuild, Supply Correction, deployment or release was run.
- The Supply Correction plan was not edited.

## Next gate: A1.8

Import the candidate into a disposable Apps Script project. Verify that Google accepts the project contents, then check parsing/loading, menu and trigger discovery, and a read-only smoke path. Runtime acceptance must remain distinct from CI bundle generation.
