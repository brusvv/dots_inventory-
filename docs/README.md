# Documentation index

Open the section that matches your task. Each major section has one navigation README; nested topic folders use descriptive document filenames indexed by the parent section.

- [Project](01_project/README.md) — roadmap, current status and RC9 acceptance checklist.
- [Architecture](02_architecture/README.md) — source module map, schema, structural design and [modularization completion plan](02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md).
- [Workstreams](03_workstreams/README.md) — supplies, FIFO, orders and sales, finance, and UX.
- [Platform](04_platform/README.md) — GitHub updater, CI/CD, installation and runtime.
- [Quality](05_quality/README.md) — test plans, audits, local runners and acceptance evidence.
- [History](06_history/README.md) — multi-branch comparison, historical audits, snapshots, solved engineering work and UX patch records.
- [Research](research/README.md) — grouped Apps Script architecture, A0/A1 audits, branch integration and release research.
- [User guide](07_user_guide/MENU_REFERENCE.md) — справочник всех разделов меню и команд Dots Inventory v4.
- [Backup retention acceptance](01_project/BACKUP_RETENTION_RUNTIME_ACCEPTANCE.md) — runtime-результат ручной очистки и оставшиеся проверки.
  - [Multi-branch comparison playbook](06_history/MULTI_BRANCH_COMPARISON_PLAYBOOK.md) — select a structural baseline and reconcile unique changes across branches.

## Documentation conventions

1. Keep one `README.md` at the documentation root and one in each major section when it materially improves navigation.
2. Do not create a README in every nested topic folder. Use descriptive names such as `F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md` and index them from the parent section.
3. Avoid empty placeholder folders; create a topic folder when it contains actual documents.
4. Executable code stays in `src/`, `tools/`, `runtime/` or `.github/workflows/`, not in this documentation tree.
5. Keep current status in the roadmap/checklist; do not promote historical test results to current evidence.
6. Preserve historical records and label them as historical. Use repository-relative links and update them when files move.
