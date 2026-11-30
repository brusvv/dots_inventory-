# Retired artifacts

This directory preserves material that is no longer part of supported validation or production installation but still has historical, diagnostic or source-archaeology value.

Nothing under `retired/` is part of the production Apps Script source set or a standard CI gate. Do not copy retired source over current modules. Consult the accompanying README in each subfolder before reusing anything.

## Contents

- [GitHub browser bootstrap (D-08)](github-browser-bootstrap/README.md) — superseded one-shot installer and its static test.
- [PR #1 useful changes](notes/pr-01-useful-changes/README.md) — historical source/test snapshots; current behavior differs and must be checked against active source.
- [Warehouse dashboard experiments](tests/warehouse-dashboard/) — chart layout/options probes retained after the investigation. The current read-only dashboard diagnostics and chart runtime probe are maintained under `runtime/probes/active/`.

Use `legacy/` only for an explicitly supported older release/schema compatibility path. Use `staging/` for unfinished work that still has a planned path to promotion. Do not use `retired/` as a general junk drawer; items with no historical or diagnostic value should be removed after dependency checks.
