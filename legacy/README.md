# Legacy scripts and tests

This directory preserves standalone scripts and diagnostics from earlier development branches.

## Structure

- `scripts/` — archived utility or staging scripts that are not part of the active Apps Script deployment.
- `tests/` — archived test functions and manual runtime probes.

## Historical supply batch import

The historical batch import module is a read-only staging implementation. It validates a source register and deliberately does not write to Supplies, Operations, StockLedger, StockLots, or FIFO. Its batch commit remains fail-closed. The associated test function is preserved separately under `tests/`.

The module is archived and is not wired into the active spreadsheet menu.

## Warehouse dashboard probes

The dashboard probes are manual diagnostics for chart layout, axis behavior, options, ordering, and runtime state. They are retained for reference and are not part of the production Apps Script source.

Production changes from the old dashboard-probe branch were not copied wholesale: that branch diverged substantially from the FIFO branch and its `19_DI3_WarehouseViews.gs` contains unrelated older code differences. Only the standalone diagnostic probes are archived here.


## GitHub browser-only first-install bootstrap (D-08)

The original D-08 browser bootstrap has been archived under `legacy/github-browser-bootstrap/`:

- `DI3_GitHubBootstrap.gs` — the original one-shot installer, pinned to commit `39ae1b1af9753a31ab3c92175d5fe6d33ef92f16` and expecting the historical 47-module source set.
- `BROWSER_ONLY_BOOTSTRAP.md` — its original installation procedure.
- `test_github_browser_bootstrap.js` — historical static source-policy checks.
- `README.md` — archive scope, limitations and reusable security ideas.

This is historical material, **not an active installer**. It predates the current Branch Selector updater and must not be copied into a current/production Apps Script project as an installation path. Its pinned source snapshot is stale relative to the current branch-selector implementation. Runtime acceptance was not performed.

Reusable ideas for future D-09 hardening: immutable commit/tree binding, fail-closed truncated-tree handling, per-blob size and Git SHA verification, same-host-only redirect handling, never forwarding GitHub credentials to raw-content hosts, blank-project guard, verified backup read-back, pre/post full-project fingerprint, and explicit negative checks that deployment bootstrap does not mutate business data.
