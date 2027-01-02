# M1 — current-head source tree reconciliation

**Audit date:** 2027-01-01  
**Repository:** `brusvv/dots_inventory-`  
**Branch:** `fix/rc9-a07-retention-20270101`  
**Inspected HEAD:** `e3fb486f5ae38b485c488b1012925876220bc419`  
**Base integration branch:** `docs/rc9-requirements-reconciliation`  
**Source manifest blob:** `98bf7ea56d9e2d0d5732b1239b474e77230b7cae`

## 1. Scope and confidence

This is a fresh physical-tree and manifest reconciliation at the exact inspected HEAD. It supersedes the older module-count snapshots for physical inventory only.

It does **not** claim that the function-level dependency graph, side-effect map, callback map, layer violations or module ownership have been fully re-audited. Those require the exact-HEAD AST artifact and a function-level review. M1 therefore remains PARTIAL.

## 2. Exact inventory

The recursive Git tree and `tools/build/source-manifest.json` were compared at the inspected HEAD.

| Inventory | Count | Evidence |
|---|---:|---|
| Production `.gs` files under `src/apps_script/` | 77 | Recursive Git tree |
| Manifest entries | 77 | `modules[]` |
| Manifest `expectedModuleCount` | 77 | `source-manifest.json` |
| Manifest paths missing from tree | 0 | Exact path-set comparison |
| Physical production files absent from manifest | 0 | Exact path-set comparison |
| QA `.gs` files under `tests/apps_script/` | 20 | Recursive Git tree |
| Runtime probe/fixture `.gs` files under `runtime/probes/` | 13 | Recursive Git tree |

### Production distribution by top-level folder

| Folder | Count |
|---|---:|
| Source root | 39 |
| `github_updater/` | 11 |
| `infrastructure/` | 8 |
| `application/` | 8 |
| `core/` | 4 |
| `domain/` | 3 |
| `presentation/` | 4 |
| **Total** | **77** |

All 77 manifest entries still use generic role `application`. This role is not a meaningful architectural layer classification and must not be used as evidence that the modules have correct layer ownership.

## 3. QA reconciliation

WP-1 added `tests/apps_script/43_DI3_FinanceDashboardDataTests.gs`. The current QA tree contains 20 modules. `SOURCE_MODULE_INDEX.md` was updated from 19 to 20 and now lists this module.

QA modules remain outside `tools/build/source-manifest.json` and the production bundle. The separate Finance Dashboard Node runner loads production modules unchanged and stubs Apps Script services.

## 4. Runtime probe inventory

The 13 runtime probes/fixtures remain under `runtime/probes/`, with files distributed across:
- root probe: 1;
- `active/`: 6;
- `installer-fixtures/`: 1;
- `needs_refactor/`: 5.

No runtime probe was executed as part of this read-only inventory.

## 5. Confirmed findings

1. Production manifest and physical production tree agree exactly: 77/77.
2. The old QA count of 19 was stale after WP-1; the current count is 20.
3. Runtime probe count remains 13.
4. Production source root still contains 39 modules. The layered architecture is only partially materialized; the manifest's generic role field does not classify layer ownership.
5. The detailed function-level inventory dated 2026-12-05 is a historical snapshot, not an exact-current-HEAD audit. Its historical function/call-graph numbers must not be reused as current facts.

## 6. M1 remaining work

- [ ] Capture and inspect the AST dependency artifact produced by Quality Gates on the exact current candidate SHA.
- [ ] Reconcile declared globals, duplicate globals, unresolved callbacks/RPCs, initializer order and dependency cycles.
- [ ] Map public entrypoints, private cross-module calls and dynamic dispatch against current call sites.
- [ ] Classify module responsibilities, side effects, lock ownership, repository access and presentation coupling.
- [ ] Reconcile every production module with QA coverage and runtime probes.
- [ ] Produce the reviewed current function-level inventory and target-path map.
- [ ] Obtain review of the proposed M2 boundaries before any production file move.

## 7. Safety

Read-only GitHub tree, manifest and documentation inspection only. No production source mutation, spreadsheet access, Apps Script deployment, Drive operation, migration, restore, FIFO rebuild or runtime probe execution occurred during the inventory.
