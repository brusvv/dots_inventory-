# Apps Script architecture reference

These documents describe the repository baseline, target boundaries and rules that modularization must preserve.

- [Repository baseline](APPS_SCRIPT_REPOSITORY_BASELINE.md) — source inventory, branch snapshots and build/test constraints at the recorded baseline.
- [Module map and dependency architecture](APPS_SCRIPT_MODULE_MAP.md) — proposed target tree, layer responsibilities and provisional file mapping.
- [Architecture invariants](APPS_SCRIPT_ARCHITECTURE_INVARIANTS.md) — product, supply, FIFO, order, finance, recovery, backup and release rules.
- [Modularization roadmap](APPS_SCRIPT_MODULARIZATION_ROADMAP.md) — staged A0–A10 implementation and acceptance sequence.
- [Current completion and folder-migration plan](../../../02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md) — verified current tree, remaining decomposition and migration gates.

The module map is a design aid, not authorization to move entire mixed-responsibility files unchanged. Prefer function-level decomposition and evidence-backed gates.
