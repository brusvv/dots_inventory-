# Supply audit archive

Status: historical source-audit material preserved before retiring the source branch.

## Provenance

- Source repository: `brusvv/dots_inventory-`
- Source branch: `feature/supply-correction-fifo-replay`
- Source branch HEAD at audit: `96a73ac0b479a7d543f9387283521bf82641ba16`
- Target branch for this archive: `dev`
- Archive scope: three static supply-subsystem audit documents; no Apps Script source, runtime probe, workbook, schema, stock, supply or FIFO data is changed by this archive.

## Preserved documents

- [Supply scripts audit and optimization plan](SUPPLY_SCRIPTS_AUDIT_AND_OPTIMIZATION_PLAN.md) — initial audit scope, optimization stages and pending disposable-workbook performance measurements.
- [Supply scripts audit report](SUPPLY_SCRIPTS_AUDIT_REPORT.md) — static findings, implemented source changes, regression/CI evidence and explicit runtime limitations.
- [Supply subsystem audit and optimization plan](SUPPLY_SUBSYSTEM_AUDIT_AND_OPTIMIZATION_PLAN.md) — broader lifecycle/integrity audit, correction design history, source-level implementation milestones and remaining runtime gates.

The files are preserved verbatim from the source branch. Their dates, branch names, baseline SHAs and CI references are historical snapshots, not current project status.

## Reading rule

Use the current `dev` source, current RC9 roadmap/checklist, and current Supply Correction implementation/runtime-acceptance documents for present-day status. These archived audits are provenance and design history. In particular:

- source/Node CI PASS does not establish Apps Script runtime acceptance;
- runtime timing, concurrency, partial-write, recovery and write-boundary acceptance remain separate from static source review;
- no archived report authorizes mutation of a live workbook or supply/FIFO data;
- old branch/commit references must not be treated as current refs.

## Branch-retirement consequence

The three audit documents are now preserved under `docs/06_history/audits/supply/`. The original `feature/supply-correction-fifo-replay` ref is no longer required solely to retain these reports.
