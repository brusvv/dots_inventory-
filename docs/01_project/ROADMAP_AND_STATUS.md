# Текущий архитектурный checkpoint — 06.12.2026, source/test HEAD 49cf3a9

> Этот checkpoint supersedes более ранние исторические module-count, path и AST показатели ниже.

- Текущая ветка: `feature/apps-script-modular-architecture`; source/test HEAD: `49cf3a993c21094cb4eadd7e6d763ecefc380572`.
- Production manifest: **77 модулей**; source-root modules: **44**.
- Подтверждены два rename-only M3 moves: `15_DI3_OrderWorkspaceHooks.gs` → `application/orders/projections/DI3_OrderWorkspaceHooks.gs` и `06_DI3_FifoReplayHooks.gs` → `application/fifo/projections/DI3_FifoReplayHooks.gs`. Для обоих сохранены source bytes, callback registry/dispatch, return contracts и manifest load position.
- Fresh AST after FIFO move: 77 modules, 1,063 unique global names, 960 function declarations, 3,207 function-call edges, 1,952 cross-file edges, 35 cross-module private calls (26 targets, 16 caller files, 27 file pairs), 377 production file-dependency edges.
- AST blockers: 0 parse errors, duplicate globals, unresolved callbacks (90 inspected), operation handlers (7), HtmlService RPCs (2), initializer cycles and production SCCs. There are 33 top-level side-effectful initializer records; they are not zero and remain part of load-order review.
- Both moves passed all three workflow families. OrderWorkspaceHooks exact HEAD `edbe8a7`: Quality Gates #2258, Package Build #2958, Release Pipeline #2966. FIFO hooks exact HEAD `49cf3a9`: Quality Gates #2269, Package Build #2974, Release Pipeline #2978.
- FIFO move artifacts: AST audit [16003136332](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445/artifacts/16003136332), candidate bundle [16001939858](https://github.com/brusvv/dots_inventory-/actions/runs/47686231445/artifacts/16001939858), installation ZIP [16003191537](https://github.com/brusvv/dots_inventory-/actions/runs/47686231334/artifacts/16003191537), 5,115,032 bytes.
- Source/AST/CI evidence only; disposable Apps Script runtime acceptance remains separate. No live Sheets/Drive, Apps Script deployment, migration, FIFO rebuild, restore, `dev` or `main` changes. N-02 fault injection remains deferred.

**Next step:** consider a narrowly scoped Infrastructure placement for the SHA-256 Utilities adapter; inspect every caller and explicit runner path first, then verify exact-head CI before selecting another move.

---

