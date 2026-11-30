# Solved engineering work

This archive contains detailed historical Roadmap entries for engineering work that reached a completed source/design/CI milestone. It is deliberately separate from `legacy/`: these are project decisions and implementation records, not obsolete executable code.

## Main archive

- [ENGINEERING_WORK_LOG.md](ENGINEERING_WORK_LOG.md) — detailed historical entries migrated from the Roadmap, including implementation rationale, code behavior, regression coverage, CI runs, known limitations and runtime acceptance boundaries.

## Important status rule

“Moved to solved” means the engineering task or documented implementation phase reached its recorded completion point. It does **not** automatically mean the complete product scenario was accepted in Google Apps Script / Google Sheets / Drive.

Each entry keeps its original wording and dated evidence. If it says runtime acceptance is pending, the feature remains open for that acceptance. Current status is always governed by:

- [Active Roadmap](../../01_project/ROADMAP_AND_STATUS.md)
- [RC9 Work Plan Checklist](../../01_project/RC9_WORK_PLAN_CHECKLIST.md)

## What belongs here

- Completed source patches and their rationale.
- Architecture decisions and accepted specifications.
- Audits whose findings were resolved at source level.
- CI/regression evidence tied to exact commits.
- Follow-up hardening records, including what remains unverified.

## Where the actual work lives

- Active application implementation: `src/apps_script/`.
- Local test runners and validation tools: `tools/`.
- Temporary Apps Script runtime probes: `runtime/probes/`.
- GitHub Actions definitions: `.github/workflows/`.
- Current test and runtime acceptance status: `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`.

This archive stores explanations and evidence, not executable code.

## What does not belong here

- Open tasks with no completed engineering milestone.
- Runtime acceptance presented as passed when it was not.
- Executable legacy scripts or probes (those remain in `legacy/` or `runtime/`).
- Current priorities and next actions (keep them in the Roadmap/checklist).
