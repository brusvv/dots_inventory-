# Documentation index

Start with this index, then open the README in the section relevant to your task.

- [Getting started](00_getting_started/README.md) — onboarding and current handoff.
- [Project](01_project/README.md) — roadmap, status and RC9 checklist.
- [Architecture](02_architecture/README.md) — source map and schema design.
- [Workstreams](03_workstreams/README.md) — business domains and UX.
- [Platform](04_platform/README.md) — GitHub updater, CI/CD and runtime.
- [Quality](05_quality/README.md) — tests, acceptance, audits and performance.
- [History](06_history/README.md) — superseded snapshots and patch records.
- [Research](research/README.md) — exploratory material not yet promoted to an accepted specification.

## Rules

1. Every documentation folder has a README explaining its contents and where related implementation lives.
2. Executable code stays in `src/`, `tools/`, `runtime/` or `.github/workflows/`, not in this documentation tree.
3. Keep current status in the roadmap/checklist; do not promote historical test results to current evidence.
4. Preserve historical records and label them as historical. Use repository-relative links and update them when files move.
