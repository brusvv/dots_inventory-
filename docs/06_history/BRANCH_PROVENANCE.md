# Branch provenance

This file records selective transfers between divergent feature branches. A transfer record does not imply that the source branch was merged wholesale.

## 2026-12-01 — C-06 same-PREPARED diagnostic preservation

- **Repository:** `brusvv/dots_inventory-`
- **Target ref:** `feature/supply-correction-dev-port`
- **Target base commit before transfer:** `1450fef3bceb13adeb32a2288cc0f7d5e754ce65`
- **Source ref:** `feature/order-product-lifecycle-compare-preview`
- **Source branch HEAD at audit start:** `2ec273046d34da99820e8c33be69d2931708b52b`
- **Source diagnostic file blob:** `35944a8accb10a2e3ad02e1e9bc79cb8f388280f`
- **Transferred artifacts:** `runtime/probes/active/DI3_C06_SAME_PREPARED_OPERATION_PROBE.gs`, C-06 status entry in `docs/01_project/ROADMAP_AND_STATUS.md`, and acceptance checklist entry in `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md`.
- **PR:** [#19](https://github.com/brusvv/dots_inventory-/pull/19)
- **Merge commit:** `527faa987d38edd3a8741165721a0427b5744624`
- **Disposition:** selective migration only. No source business modules, FIFO implementation, operation executor, supply receiving code, product/order lifecycle code, or CI workflows were replaced from the source branch.
- **Reason:** preserve the unique two-session same-PREPARED diagnostic and its historical runtime failure without reintroducing older source implementations.
- **Validation:** Apps Script quality gates PASS (run 1167); Release Pipeline checks PASS (run 1303); Package Installation PASS (run 1205). Branch provenance workflow run 2 initially failed because the PR body did not use the exact bold field format required by the validator; the PR description was corrected afterward.
- **Runtime status:** historical duplicate-handler failure retained as evidence. Exact source SHA for that historical run is unknown; retest against the target branch is still required. No runtime probe was executed during this transfer.
