# Staging assets

This directory contains useful but unfinished work that is not part of the production Apps Script source set and is not a supported legacy-version implementation.

- [Historical supply batch import](historical-supply-batch-import/README.md) — read-only reconciliation and validation of an 11-document historical supply source. Import/commit is intentionally disabled until the documented source ambiguities are resolved and an adapter to the standard receipt pipeline is designed and tested.

Staging code must never be copied into `src/apps_script/` or run as a production operation merely because its validation tests pass. Promote it only through a reviewed implementation plan and the normal regression/runtime acceptance process.
