# Research library

Research and design records are grouped by subject and workstream. This index is the stable entry point; individual folders contain focused indexes.

## Apps Script modular architecture

- [Apps Script research index](apps-script/README.md) — architecture research, source audits, modularization and build work.
  - [A0 source audits](apps-script/a0-audits/README.md) — baseline inventory, dependency graph, source roles, initializer order and reconciliation.
  - [A1 builder and runtime gates](apps-script/a1-builder/README.md) — deterministic bundle design, implementation, integrity checks and disposable runtime acceptance.
  - [Architecture reference](apps-script/architecture/README.md) — module map, invariants, repository baseline and staged roadmap.

## Cross-branch integration

- [Integration research](integration/README.md) — branch comparisons, selective port evidence and Supply Correction branch disposition.

## Release architecture

- [Release research](release/README.md) — release manifest contracts and updater compatibility proposals.

## Document conventions

The reports distinguish:
- **Observed** — directly established from the inspected repository tree, source, build output or test evidence.
- **Decision** — direction explicitly selected for this architecture effort.
- **Proposal** — recommended design that still requires validation.
- **Open** — requires additional source-level or runtime evidence.

Historical baselines remain historical. Check the report's inspected branch and commit before treating a finding or CI result as current.

No document in this library by itself authorizes changes to a live spreadsheet, deployed Apps Script project, release, branch topology or inventory data.
