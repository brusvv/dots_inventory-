# A1.8 — Disposable Apps Script runtime acceptance

Date: 2026-12-01  
Repository: `brusvv/dots_inventory-`  
Branch: `feature/apps-script-modular-architecture`  
Status: **RUNBOOK PREPARED — RUNTIME ACCEPTANCE NOT PERFORMED**

## Purpose

CI proves that the 40-module candidate can be built, parsed by the repository's tooling, checked against source-map and hash invariants, and passed through the existing Node regression suites. It does not prove that Google Apps Script accepts the generated project content or that the merged application initializes and behaves correctly in the Apps Script runtime.

This runbook defines the next isolated test. It is not authorization to update the working Apps Script project or production spreadsheet.

## Required isolation

Before starting, create:

1. A separate disposable copy of the Google spreadsheet, with no production users depending on it.
2. A separate container-bound Apps Script project opened from that copied spreadsheet.
3. A recoverable copy of the disposable spreadsheet before any test that could write data.

Do not use the working spreadsheet, its installed Apps Script project, production backup as a live restore target, or any production deployment. Keep the disposable project clearly named as a test candidate.

## Candidate artifact

Use the `di3-apps-script-candidate` artifact from the exact accepted quality-gates run:

- [Accepted quality-gates run](https://github.com/brusvv/dots_inventory-/actions/runs/46528006309)
- [Candidate bundle artifact](https://github.com/brusvv/dots_inventory-/actions/runs/46528006309)

Expected candidate identity:

- Bundle: `DI3_Bundle.gs`
- 40 application modules
- 1,111,738 UTF-8 bytes
- SHA-256: `68a27d4ea73ff3921bd6eaca40b18a12eb36eb044a4f63db11de0d91bc9aa381`

The bundle must match this identity before importing. If a newer source/test commit is accepted, regenerate this section from its artifact; do not reuse this historical hash.

## Project setup

1. Open the copied spreadsheet and use **Extensions → Apps Script** to open its bound project.
2. Record the disposable spreadsheet ID and Apps Script project ID in the test log (do not place either identifier in this public repository document).
3. Preserve the copied project's existing `appsscript.json` configuration unless a reviewed requirement proves it must change. Do not invent scopes or runtime settings.
4. Remove or rename only duplicate application code files in this disposable project so the candidate does not collide with existing global declarations. Retain the project manifest and any explicitly required HTML assets.
5. Add `DI3_Bundle.gs` as the application source. Do not import QA test modules, runtime probes or package tooling into the application project.
6. Save the project and record whether the Apps Script editor accepts the file and persists it without a project-size error.

If using the Apps Script API instead of the editor, remember that `projects.updateContent` replaces the project's entire file set. First retrieve the complete disposable project's content and preserve every required file; never send a partial file array.

## Acceptance sequence

### Gate 1 — Platform import and save

- Candidate hash and byte count match the expected identity.
- Apps Script accepts the bundle and saves the project.
- No missing-file, duplicate-file, parser or project-size errors occur.
- Record the actual save result and any editor/API diagnostics.

### Gate 2 — Load and initialization

- Open/reload the disposable spreadsheet.
- Confirm the project initializes without syntax or top-level initialization errors.
- Check Apps Script execution logs for startup errors.
- Confirm the expected custom menu is visible.
- Confirm no unexpected trigger is created merely by opening the spreadsheet.

### Gate 3 — Read-only smoke checks

- Run only already-reviewed read-only diagnostics against the disposable spreadsheet.
- Verify that required sheets, headers and schema metadata are detected.
- Confirm diagnostics do not write to sheets, alter stock, rebuild FIFO, create/cancel supplies or modify order state.
- Capture execution logs and before/after sheet checks.

The exact read-only entrypoints must be selected from the current source and reviewed immediately before execution. This runbook intentionally does not guess function names or authorize a broad setup function.

### Gate 4 — Controlled UI checks

Only after Gates 1–3 pass:

- Open the primary menu and each non-mutating dialog.
- Confirm dialogs load and server-side callbacks resolve.
- Do not submit operations that create/edit/cancel supplies, change inventory, alter orders, run migrations, restore backups or rebuild FIFO.

Any write-path acceptance requires a separately approved test case and a fresh disposable backup.

## Evidence to record

For each gate, record:

- exact source commit and artifact SHA-256;
- disposable project/spreadsheet identifiers in a private test log;
- date/time and Apps Script runtime result;
- pass/fail for each check;
- execution log excerpts and any console/API error;
- before/after evidence for the read-only checks;
- any deviation from the expected project manifest or file set.

A failed gate blocks runtime acceptance. Fixes must be made on the feature branch, then the candidate must be rebuilt and all relevant CI gates rerun before repeating the disposable test.

## Explicitly prohibited during this gate

- No live-project import or update.
- No setup or schema migration.
- No FIFO rebuild or replay.
- No backup restore.
- No Supply Correction or fault injection (including deferred N-02).
- No inventory, supply or order mutations.
- No deployment, release or merge to `dev`/`main`.

## Completion criteria

A1.8 can be marked runtime-accepted only when all four gates pass in the disposable project and the evidence log identifies the exact accepted bundle. A successful CI run or a successful editor save alone is insufficient.

The current ChatGPT GitHub connection can read and modify the repository, but it does not expose an Apps Script project-management/API connector for creating or updating a Google Apps Script project. Therefore this runbook is prepared, but the actual import and runtime checks remain pending until an isolated project is available through an authorized workflow.
