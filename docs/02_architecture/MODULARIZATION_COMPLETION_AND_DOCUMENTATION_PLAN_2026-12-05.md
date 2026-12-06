# Modularization completion and documentation reconciliation plan

**Audit date:** 2026-12-05  
**Repository:** `brusvv/dots_inventory-`  
**Working branch:** `feature/apps-script-modular-architecture`  
**Feature HEAD:** `6b5cfc2c2c00b743d22abe9b03611a911f680a0f`  
**dev HEAD:** `0baab5d0dfb85b03922daf5af970197bba50c5b3`  
**main HEAD:** `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`

> This is the current source-tree and documentation baseline, not an approval to merge, rebase, deploy, run production operations, or perform runtime mutations. All implementation work described below stays on the modular feature branch until separately reviewed.

## 1. Executive conclusion

The project has achieved meaningful **source-level decomposition**: 68 production modules are listed in an explicit build manifest, QA modules and runtime probes are excluded from the production bundle, and the latest recorded AST/CI checkpoint reports no production dependency SCCs.

However, the modularization is **not complete as a layered folder architecture**:

- 51 of 68 production modules remain directly in `src/apps_script/`.
- 11 production modules are grouped under `src/apps_script/github_updater/`, one is under `src/apps_script/core/dates/`, and one is under `src/apps_script/core/money/`, one is under `src/apps_script/core/identity/`, and one is under `src/apps_script/infrastructure/repositories/supplies/`.
- All 19 QA modules remain directly under `tests/apps_script/`.
- The architecture map describes a proposed target tree; most of that tree has not been implemented.
- Several existing files are still mixed-responsibility modules. A file move alone will not resolve those boundaries.
- The manifest uses `orderStrategy: legacy-explicit` and lists 67 exact paths. Any move or split must update the manifest and preserve required concatenation/initializer order.
- The manifest currently assigns the package role `application` to every production module. That is not yet a useful domain/layer ownership map.

Therefore the correct status is:

**Source decomposition: advanced; physical folder organization: incomplete; responsibility-level decomposition: partially complete; disposable Apps Script runtime acceptance: open.**

Do not mark the architecture complete or prepare the final integration solely because the AST SCC count is zero.

## 2. Verified repository baseline

### Branches and integration topology

| Ref | Verified HEAD |
|---|---|
| `dev` | `0baab5d0dfb85b03922daf5af970197bba50c5b3` |
| `feature/apps-script-modular-architecture` | `6b5cfc2c2c00b743d22abe9b03611a911f680a0f` |
| `main` | `5db36940454b7eb33e120c7d55b3d5c2ee266f2e` |

Current compare `dev...feature/apps-script-modular-architecture`:

- Feature ahead: **566 commits**
- Feature behind: **38 commits**
- Merge base: `695bd1536adacdeac5aef46a4a447aea8cc4481e`
- Changed paths in the compare: **195**

PR #21 (bootstrap branch provenance/integration tooling) was merged into `dev` on 2026-12-05 as merge commit `0baab5d0dfb85b03922daf5af970197bba50c5b3`. PR #22 is already merged into the modular feature branch. This changes the branch comparison baseline: older reports showing 9 commits behind `dev` are historical and must not be reused as current facts.

The 38 commits unique to `dev` since the merge base touch 11 paths:

- `.github/pull_request_template.md`
- `.github/workflows/branch-provenance.yml`
- `.github/workflows/package-installation.yml`
- `.github/workflows/quality-gates.yml`
- `README.md`
- `docs/04_platform/GIT_BRANCH_WORKFLOW.md`
- `docs/06_history/BRANCH_PROVENANCE.md`
- `docs/06_history/README.md`
- `tools/create_branch.js`
- `tools/test_branch_provenance.js`
- `tools/validate_branch_provenance.js`

These paths require semantic reconciliation before the modular feature is integrated. The full 195-path compare also contains the feature's source, test, build, and documentation work; it is not equivalent to 195 conflicts.

### Current file-tree counts on the feature branch

| Area | Verified count | Current placement |
|---|---:|---|
| Production Apps Script modules | 68 | 51 at `src/apps_script/` root; 11 in `github_updater/`; one each in Core dates/money/identity, Infrastructure repositories/products and supplies, and Application catalog maintenance |
| QA Apps Script modules | 19 | All directly under `tests/apps_script/` |
| Runtime probe `.gs` files | 13 | Under `runtime/probes/` subfolders |
| Production functional subdirectories | 7 | `github_updater/`; `core/dates/`; `core/money/`; `core/identity/`; `infrastructure/repositories/products/`; `infrastructure/repositories/supplies/`; `application/catalog/maintenance/` |

The exact production inventory is `tools/build/source-manifest.json`, with `expectedModuleCount: 68`. The manifest's ordered list is the build authority; directory enumeration must not replace it implicitly.

The QA count is 19, not 18. The additional file omitted from the earlier index is `42_DI3_TriggerLifecycleTests.gs`.

### Static and CI evidence

The latest recorded source/test checkpoint is `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`. Its Quality Gates, Package Build and Release Pipeline workflows all completed successfully. The recorded AST audit covered 101 `.gs` files and reported zero parse errors, zero unresolved callback references, zero top-level initializer SCCs and zero production dependency SCCs.

The current feature HEAD is 32 commits after that source/test checkpoint. The intervening 17 changed paths are documentation and integration-tooling/workflow paths; the production source, QA modules and runtime probes were not changed in that interval. This preserves the applicability of the 6dfbaf source/test evidence to the current source snapshot, but a fresh CI run is still required after any subsequent source or manifest changes.

CI and Node tests do not establish Apps Script runtime acceptance.

## 3. Architecture target and folder policy

Use the proposed layers in `docs/research/apps-script/architecture/APPS_SCRIPT_MODULE_MAP.md` as a design target, not as a claim about the current tree.

Recommended top-level organization (create only folders with real modules):

```text
src/apps_script/
  core/                 # pure values and reusable primitives
  domain/               # business rules and domain models
  application/          # use cases, orchestration and recovery
  infrastructure/       # Sheets/Drive persistence, schema, locks, settings
  presentation/         # menus, dialogs, workspaces and dashboards
  platform/
    apps_script/        # Apps Script-specific adapters/entrypoints
    github_updater/     # GitHub updater and deployment integration
  entrypoints/          # stable public menu/trigger/API entrypoints
```

Possible subdomains include catalog, supplies, stock, FIFO, orders/returns, finance, operations, backup/schema, warehouse UI and GitHub updater. Exact subfolder granularity must be decided from function-level ownership and dependency evidence. Do not create empty folders or move mixed-responsibility files unchanged merely to make the tree look layered.

Apps Script source files share a global runtime. Physical directories are repository organization, not ES-module namespaces. The build manifest must continue to control exact inclusion and deterministic concatenation order.

## 4. Execution plan

### M0 — Freeze and reconcile the baseline

- [x] Refresh feature, dev and main branch HEADs.
- [x] Refresh the feature-to-dev compare after PR #21.
- [x] Verify production, QA and runtime-probe counts from the actual tree.
- [x] Verify the manifest's exact production count and explicit ordering.
- [x] Record that the module map is proposed and the source tree is not yet folder-complete.
- [x] Reconcile documentation intent across README, branch workflow, provenance register and history index; preserve feature-specific architecture/history links and record the merged PR #21 provenance entry.
- [ ] Reconcile the remaining workflow/tooling differences across the 11 dev-only paths, including package/quality workflows, branch-provenance fallback and the three branch helper/validator scripts.
- [ ] Refresh all branch/provenance and merge-readiness documentation after reconciliation.

**Exit gate:** one agreed baseline with no stale branch SHAs, no unexplained test-count mismatch and no document claiming the proposed folder tree already exists.

### M1 — Build the function-level module inventory

For each of the 67 production files, record:

- current path and manifest order;
- business/domain ownership;
- architectural layer (core/domain/application/infrastructure/presentation/platform/entrypoint);
- public global functions and callbacks;
- direct reads/writes and Apps Script services used;
- dependencies and reverse callers;
- initializer/top-level side effects;
- associated test suites and runtime probes;
- mixed responsibilities that require extraction;
- proposed destination path and migration status.

Do the same for the 19 QA modules and 13 probes, but keep their inventories separate from production.

**Exit gate:** every source file has an evidence-backed owner, layer, test association and target path; ambiguous modules are explicitly marked for inspection rather than guessed.

**M1 result:** [M1 function-level module inventory](M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md) covers all 68 production manifest paths, 19 QA modules and 13 runtime probes, with provisional responsibility/layer/path mapping, mixed-file split notes and top-level public-function candidates. The current-source AST graph is acyclic; all 11 unresolved direct-call names were manually classified as built-ins or local function values; 90 menu/trigger callbacks, seven operation handlers and two HtmlService RPCs are mapped to owner modules. M1 remains **PARTIAL** pending site-by-site ownership of 32 dynamic dispatch and 79 global-object member-call sites, a full cross-module underscore-helper/API matrix, public facade vs entrypoint decisions and function-to-test traceability. No production source files were moved.

The current-source AST evidence is now recorded in the M1 inventory: 67 production files, 868 unique global names, 1,936 cross-file call edges, 359 file dependency edges, zero parse errors/duplicate globals/production SCCs, 90 resolved callback references, seven resolved operation handlers and two resolved HtmlService RPC calls. Manual review classified all 11 unresolved call names as built-ins or local function values and identified four global binding writes (the lock-depth counter) plus two hook-registry object mutations. Remaining work: site-by-site ownership of 32 dynamic dispatch sites and 79 global-object member calls, public API/cross-module helper ownership and function-to-test traceability. Three full-tree runners were subsequently made recursive and their loader tests pass 3/3.

### M2 — Agree boundaries before moving files

Prioritize the remaining mixed-responsibility seams:

1. **Catalog and pack variants:** pure identity/validation rules vs persistence, entrypoints and UI.
2. **Supplies:** domain policy vs receiving orchestration, historical supply, full edit, form events/lifecycle and repositories.
3. **Stock and FIFO:** deterministic replay/value rules vs ledger access, replay execution, rebuild UI, projections and recovery.
4. **Orders and returns:** domain calculations vs workflow orchestration, persistence and workspace.
5. **Money and finance:** pure integer arithmetic vs schema/workbook integration and dashboard/read model.
6. **Operations and recovery:** immutable operation contracts, executor, journal/state, locking, recovery coordinator and UI commands.
7. **Schema/settings/backup:** pure schema definitions vs Sheets repository, migrations, Drive adapters and backup/restore orchestration.
8. **Presentation and entrypoints:** menus, dialogs, workspaces, dashboard rendering, triggers and stable public function names.
9. **GitHub updater:** retain its existing folder boundary; verify internal roles and bootstrap dependency closure.

The 67-module count is not a target to preserve. A split may increase the count when it creates a real independent responsibility; do not create tiny modules without a stable contract.

**Exit gate:** reviewed dependency diagram and file/function mapping for each slice; existing public entrypoints and data invariants are documented.

**M2 design checkpoint:** [M2 module boundary decisions](M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md) records six high-priority seams. The first-pass [B1/B2 caller matrix](M2_B1_B2_CALLER_MATRIX_2026-12-05.md) now maps SchemaRegistry and RuntimeServices helpers to their callers across all 68 source blobs. M2 remains in progress until AST/token-scan reconciliation, exact public facade contracts and remaining seam caller matrices are reviewed; no source move is authorized by the design note.

### M3 — Migrate folders in bounded slices

- Move one coherent domain/layer slice at a time.
- Update `source-manifest.json` paths in the same commit as each move.
- Preserve explicit module order and initializer dependencies.
- Update bootstrap module paths and any path-based tooling.
- Update all test runners, syntax checks, package staging and documentation links that refer to moved files.
- [x] Add shared recursive loading for the three full-tree runners and CI tests (Quality Gates #47523132864, 3/3 loader tests PASS); update the ten explicit-path runners as each module moves.
- Keep the GitHub updater's bootstrap set complete and independently verifiable.
- Prefer rename-only commits where possible; separate behavior changes from physical moves.
- Never combine broad file moves with financial, FIFO, schema or operation-behavior changes in one unreviewable patch.

**Exit gate for each slice:** exact manifest coverage, deterministic bundle, unchanged intended public entrypoints, full relevant tests and AST/dependency checks pass.

### M4 — Organize QA and runtime assets

The 19 QA modules are currently flat under `tests/apps_script/`. The three full-tree runners now use the shared recursive loader (3/3 loader tests PASS); the ten explicit-path runners remain path-specific and must be updated for each move. Group tests by concern incrementally, proving each module is loaded exactly once and no basename/path collision is introduced.

Suggested groups: core, catalog-supplies, FIFO-stock, orders-returns, finance-schema, UX, safety-recovery, supply-correction and updater. Preserve test function names and runner coverage.

Keep runtime probes outside production source. Maintain explicit active / needs-refactor / installer-fixture classifications. Mutation-capable probes remain restricted to a disposable project/workbook.

**Exit gate:** all test modules discovered exactly once; no QA/probe file enters the production manifest or bundle; package archive layout is verified.

### M5 — Full static/build regression after the final moves

Required checks:

1. Manifest audit: every production `.gs` appears exactly once; no missing or unlisted production file; count matches the manifest.
2. Deterministic build: repeated builds from the same commit produce byte-identical bundle and source map.
3. Build order: explicit manifest order and initializer dependencies are honored.
4. AST: syntax, duplicate globals, unresolved callbacks, initializer order and dependency graph.
5. Architecture: no production dependency SCCs; layer-direction violations are reported and dispositioned.
6. Bootstrap: the updater bootstrap set is complete and can be installed independently.
7. QA: all existing suites pass, including FIFO, Supply Correction, operation recovery, trigger lifecycle, finance and UX.
8. Packaging: production bundle contains only manifest modules; QA and probes are in their designated package locations.
9. CI: Quality Gates, Package Build and Release Pipeline pass on the exact candidate HEAD.

A folder-only move should preserve bundle bytes if manifest order and source content remain unchanged. Treat a changed bundle hash after a move-only patch as a signal to investigate ordering/content drift.

### M6 — Disposable Apps Script runtime acceptance

Only after M5 passes:

- Prepare a separate disposable Apps Script project and restored test workbook.
- Record Script ID, Spreadsheet ID, source commit, bundle SHA-256, actual `appsscript.json`, project/spreadsheet timezone and baseline fingerprints.
- Import the exact candidate and verify project file set and script save/parse.
- Verify initialization, menus, triggers/read-only diagnostics and absence of unintended writes.
- Run write-path scenarios only with a separately approved test case and fresh disposable backup.
- Record logs, execution IDs, before/after fingerprints and expected/actual state.
- Keep production RC8 and its workbook untouched.

This gate does not authorize Clean Start, migrations, restore, FIFO rebuild, production deployment or release publication.

### M7 — RC9 business/runtime acceptance

After architecture acceptance, continue the existing RC9 checklist for supply lifecycle, full edit/cancel, FIFO replay and returns, commission/finance, dashboard, Backup/Restore, concurrency, schema versioning and updater behavior.

N-02 fault injection remains deferred. Do not run it without separate explicit authorization.

### M8 — Final dev integration

- Refresh both refs and compare after all source/folder work.
- Reconcile the 11 dev-only integration-tooling paths and any newly changed overlaps.
- Resolve the modular branch provenance issue only from authoritative evidence or an explicitly approved narrow legacy exception; never invent the original base SHA or creation timestamp.
- Review all renames, deletions, manifest paths, workflow changes and package contents.
- Run CI on the exact feature HEAD and verify target-branch checks.
- Prepare a Draft PR only after the owner-approved integration gate is satisfied.
- Do not merge to `dev` or `main` without a separate explicit approval.

## 5. Documentation reconciliation checklist

The following documents must agree on the same live facts:

| Document | Required update |
|---|---|
| `README.md` | Link this plan; distinguish current source tree from target architecture |
| `docs/02_architecture/SOURCE_MODULE_INDEX.md` | Correct QA count to 19; add current physical folder status and authoritative manifest note |
| `docs/research/apps-script/architecture/APPS_SCRIPT_MODULE_MAP.md` | Label target tree as proposed; add current-vs-target status and migration tracking |
| `docs/04_platform/APPS_SCRIPT_MODULE_STANDARDS.md` | Confirm folder, manifest, load-order, naming and path-move rules |
| `docs/01_project/ROADMAP_AND_STATUS.md` | Record current refs, branch delta, folder-migration status and open runtime gates |
| `docs/01_project/RC9_WORK_PLAN_CHECKLIST.md` | Add executable unchecked tasks; do not mark folder migration or runtime acceptance complete |
| `docs/06_history/audits/MODULAR_FEATURE_TO_DEV_MERGE_READINESS_2026-12-04.md` | Add post-PR-#21 live compare; keep old snapshots historical |
| `docs/02_architecture/README.md`, research README files | Link the plan and explain the current/target distinction |

## 6. Safety and scope boundaries

- No production Google Sheet or Apps Script project is available through the current GitHub workflow; runtime acceptance remains open.
- Do not use the production RC8 workbook for experiments.
- Do not run Clean Start, schema migrations, restore, FIFO rebuild/replay, inventory/order/supply mutations or release publication without approval for that exact action.
- Do not rewrite historical StockLedger, FIFO history or committed operation payloads as a refactoring shortcut.
- Keep N-02 deferred.
- Keep `dev` and `main` unchanged during source architecture work; use the modular feature branch for implementation and documentation.
- Preserve the distinction between source implementation, CI/Node tests and live Apps Script runtime evidence.

## 7. Current decision

**M1 is PARTIAL; M2 design is in progress.** The first-pass inventory covers all 67 production modules, 19 QA modules and 13 runtime probes. Current-source AST evidence is acyclic; all 11 unresolved direct-call names were classified as built-ins or local function values; 90 menu/trigger callbacks, seven operation handlers and two HtmlService RPCs are mapped. The three non-recursive full-tree test runners have been made recursive and their fixture tests pass 3/3.

Remaining M1 gates: site-by-site ownership for 32 dynamic dispatch and 79 global-object member-call sites; stable public facade vs entrypoint classification; full cross-module private-helper/API matrix; function-to-test traceability.

M2 has documented six priority seams in [M2 module boundary decisions](M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md) and a first-pass [B1/B2 caller matrix](M2_B1_B2_CALLER_MATRIX_2026-12-05.md). The AST now measures **1,754** cross-module private-helper call edges across 204 targets, 47 caller modules and 303 file pairs. The next work item is to review the proposed low-risk DateCore facade slice (`di3ToDate_`/`di3ToMillis_`, 72 cross-module calls) and finish the highest-fan-out B1/B2 helper ownership matrix. **Do not move or split production modules until those contracts and the first bounded migration slice are reviewed.**

The folder migration is not complete, disposable Apps Script runtime acceptance remains open, and the modular feature branch is not yet ready for final dev integration.


## 8. Documentation reconciliation follow-up — 2026-12-05

The header and Section 2 record the initial live baseline used to create this plan. After the documentation updates were committed, a second read-only verification immediately before this follow-up found:

- Feature HEAD: `ef82a2320fb38a718eb3fc872a3f0877519bfea8`.
- `dev` remained `0baab5d0dfb85b03922daf5af970197bba50c5b3`; `main` remained `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`.
- Refreshed compare: **580 ahead / 38 behind**, 198 changed paths, same merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.
- The 46 commits from source/test checkpoint `6dfbaf6` to this documentation checkpoint changed 24 paths; none were under `src/apps_script/`, `tests/apps_script/` or `runtime/probes/`.
- Package Build run #47518838891 and Release Pipeline run #47518838874 completed successfully on the documentation checkpoint. No Apps Script source changed; the existing source/test CI evidence remains tied to `6dfbaf6`.

The new 580/38/198 compare replaces the initial 566/38/195 snapshot for future planning. The feature remains behind `dev` by 38 commits, so final integration still requires a fresh semantic reconciliation.


## 9. Documentation branch reconciliation — 2026-12-05

The documentation review compared the dev and feature versions of the overlapping branch-governance files.

- `README.md`: keep the feature version as the richer project entrypoint; it already contains the menu, backup-retention, module-standards and modularization-plan links, plus the provenance requirements.
- `docs/04_platform/GIT_BRANCH_WORKFLOW.md`: keep the feature-specific full workflow and add the dev-side explanation of the trusted-base bootstrap fallback. Document that the current `dev` has the validator and that the fallback was not proven to execute in PR #21's green workflow.
- `docs/06_history/BRANCH_PROVENANCE.md`: append the exact `fix/integration-tooling-bootstrap` entry from PR #21, including its recorded creation timestamp, base SHA, purpose, owner and merged PR reference. Do not fabricate a provenance entry for the long-lived modular branch.
- `docs/06_history/README.md`: retain the feature version because it includes the modular refactoring lineage and current moved research paths; its branch-provenance workflow link and bootstrap caveat are already present.
- `.github/pull_request_template.md`: dev and feature copies are identical; no change required.
- `.github/workflows/branch-provenance.yml`: retain the difference intentionally for now. The dev version has a bootstrap fallback for a trusted base without the validator; the feature version invokes the trusted-base validator directly, which exists on that branch. Do not copy the inline fallback into feature without a need and fixture-driven test coverage.

The remaining semantic review is code/workflow integration, not documentation: `package-installation.yml`, `quality-gates.yml`, `create_branch.js`, `test_branch_provenance.js` and `validate_branch_provenance.js` still need exact behavior-level comparison before a final feature-to-dev PR.


## 10. Live branch and work checkpoint — 2026-12-05

Immediately before this update, the verified refs and comparison were:

- `feature/apps-script-modular-architecture`: `c003b8bdc016843ee8c8c594a81b53b619bb383d`.
- `dev`: `0baab5d0dfb85b03922daf5af970197bba50c5b3` (unchanged).
- `main`: `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`. Its Git tree is `196c5c4f2b67f281fed23145d6e1dca6202c4528`, identical to the tree at pre-correction `main` commit `5db36940454b7eb33e120c7d55b3d5c2ee266f2e); the earlier accidental Roadmap file was removed, but the two correction commits remain in main history.
- Refreshed compare: feature is **641 ahead / 38 behind** `dev`, **204 changed paths**, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.

### Source and test evidence

- The 67 production modules, 19 QA modules and 13 runtime probes remain at the same source snapshot as `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`; the changes since that checkpoint are documentation, build/test tooling and workflow files. No production Apps Script module was moved or changed.
- Quality Gates run **#47523132864** on `d23f99828be0dc358b7fcac08843ef237c02af71` passed, including 3/3 recursive-loader tests, the 67-module AST scan, builder tests and configured regression suites.
- Current source AST evidence: 67 production files, 868 unique globals, 1,936 cross-file call edges, 359 production file edges, 0 parse errors, 0 duplicate globals, 0 production SCCs, 90 resolved callbacks, seven resolved operation handlers and two resolved HtmlService RPCs.
- The 88 menu callbacks and two installable trigger callbacks have been mapped; all seven operation handlers and both RPC methods have current owner modules recorded.
- M1 remains partial because dynamic dispatch/member-call ownership, public API classification and function-level test traceability are not yet closed. M2 boundary design is documented but not approved as an implementation contract.

No production source move, business-logic change, schema migration, runtime probe, workbook mutation, deployment, merge, rebase or N-02 fault injection was performed in this checkpoint.


## 11. AST schema-v3 and private-helper debt checkpoint — 2026-12-05

The AST analyzer was extended to emit all production cross-module private-helper call edges and summary counts, and its report format was bumped to `dots-inventory-apps-script-ast-audit/v3`.

- Quality Gates #47525405140 — PASS on `5f37b0817c00bcb5655c51426625f9f27aebea67`.
- Package Build #47525405106 — PASS on the same commit.
- Private-helper baseline remains **1,754 edges / 204 targets / 47 caller modules / 303 file pairs**.
- Production dependency SCCs remain **0**; no production source module changed.
- The complete private-call array and hotspot summaries are included in the uploaded AST JSON artifact. The check remains report-only while the existing debt is remediated in bounded slices.


## 12. Live checkpoint after M2 caller matrix and DateCore slice proposal — 2026-12-05

Verified immediately before this update:

- Feature branch: `2c8bad12395c7df4558458ccab7faf891744915a`.
- `dev`: `0baab5d0dfb85b03922daf5af970197bba50c5b3` (unchanged).
- `main`: `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`; tree hash remains identical to pre-correction `main`.
- Feature-to-dev compare: **674 ahead / 38 behind**, 205 changed paths, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.

Current feature tree: 67 production modules (56 at source root, 11 under `github_updater/`), 19 QA modules and 13 runtime probes. No source, QA or runtime-probe `.gs` files have been moved.

Quality Gates #47525405140 and Package Build #47525405106 passed on tooling commit `5f37b0817c00bcb5655c51426625f9f27aebea67`. AST report schema v3 records 1,754 cross-module private-helper call edges across 204 helper functions, 47 caller modules and 303 file pairs; production SCC count remains zero.

M1 remains PARTIAL. M2 has six boundary proposals, a first-pass SchemaRegistry/RuntimeServices caller matrix and a proposed DateCore API slice that would remove 72 cross-module private calls. The candidate public facade names `di3ToDate` and `di3ToMillis` are proposals only; no production implementation or folder move has been performed.

Next: review the DateCore facade contract and affected caller list, then implement only after the public API/compatibility contract is agreed. Runtime acceptance, RC9 business acceptance and final dev integration remain open.


## 13. Current work checkpoint after DateCore move planning — 2026-12-05

Verified before this update:

- Feature: `e0396ab32969bbbeb3403ff72b19894e29f3307b`.
- `dev`: `0baab5d0dfb85b03922daf5af970197bba50c5b3`.
- `main`: `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`; its tree remains identical to the pre-correction tree.
- Compare: **684 ahead / 38 behind**, 205 changed paths; merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.

Current tree contains 68 production modules, 19 QA modules and 13 runtime probes. Production folders include `github_updater/`, Core dates/money/identity, Infrastructure repositories/products and supplies, and Application catalog maintenance. Three bounded moves and one responsibility split are complete; bulk folder migration and remaining responsibility-level splits are open.

M2 now has a proposed first slice:
- S1a: add public DateCore facades `di3ToDate` and `di3ToMillis`, preserving existing private implementations and behavior. This is expected to remove 72 cross-module private-helper edges.
- S1b: in a separate rename-only change, move DateCore to `src/apps_script/core/dates/`, update manifest path and seven explicit-path runners, add folder README and preserve manifest order. Three full-tree runners already recurse.

Both steps remain proposals pending review of facade names and caller compatibility. No production code change or file move was made.


## Execution checkpoint — DateCore S1a complete (2026-12-05)

**Verified feature HEAD:** `317e6fe6dd30508a62b29fe48e895c5bfbbe009d`

S1a is complete. Public facades `di3ToDate(value, fieldName)` and `di3ToMillis(value)` are implemented in DateCore, covered by tests, and used by all 17 production caller modules. All 72 cross-module private calls to `di3ToDate_`/`di3ToMillis_` were replaced; the private helpers remain only as DateCore implementations and as intentional test monkey-patch seams.

The fresh AST artifact reports 1,682 cross-module private call edges, down from 1,754; private helper targets fell from 204 to 202 and file pairs from 303 to 286. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero. The exact HEAD passed all three workflows: Apps Script Quality Gates, Package Build and Release Pipeline.

**S1a exit gate: PASS (source and CI).** This does not imply Apps Script runtime acceptance.

### Next: S1b — DateCore physical move

- [x] Move only `src/apps_script/00_DI3_DateCore.gs` to `src/apps_script/core/dates/00_DI3_DateCore.gs`.
- [x] Update `tools/build/source-manifest.json` in the same change; preserve the existing manifest order and the expected count of 67 production modules.
- [x] Update the seven explicit-path test runners identified in the DateCore move audit; keep the three recursive full-tree runners unchanged.
- [x] Update path references in architecture/index documentation.
- [x] Verify basename uniqueness, manifest resolution, bootstrap closure, AST dependencies and all regression suites.
- [x] Compare the pre-move and post-move production bundle: after removing the two source-provenance marker lines containing the module path, bundle content is byte-identical. Raw bundle bytes differ only because those markers intentionally expose the current source path.
- [x] Keep runtime acceptance separate; no deployment or working-spreadsheet mutation was performed.

No other production file move is included in S1b.


### S1b completion evidence — 2026-12-05

**Move commit:** `355d502a5f212a532acc9651c423d3db61e81dc9`.

The move was applied as one Git tree commit: the old path is absent, the new path exists, and the original DateCore blob SHA is unchanged. Manifest count remains 67, `expectedModuleCount=67`, `orderStrategy=legacy-explicit`, and DateCore remains at module index 2. Exactly seven explicit-path runners were updated; the three recursive full-tree runners were left unchanged.

The pre-move candidate bundle (source/test HEAD `317e6fe6dd30508a62b29fe48e895c5bfbbe009d`) and post-move installation bundle were compared. Raw bundle SHA changes because the builder embeds the source path in BEGIN/END provenance markers. After removing only those marker lines, the entire bundle is byte-identical: normalized SHA-256 `35f565e42e8c3326476ecb9bddf0e9284e67e92081181c330829fd011c40bb9b` on both sides. All 67 source sections remain present.

Quality Gates, Package Build and Release Pipeline all PASS on the exact move commit. This closes S1b at source/CI/package level; Apps Script runtime acceptance remains separate.


## Execution checkpoint — RuntimeServices facade slice (2026-12-05)

Source/test HEAD: `c3b6ee84d4ef31fe17c6731f2e8db62a0a08d801`.

- [x] Add `di3MakeUuid()` public facade and test delegation to `di3MakeUuid_`.
- [x] Replace all 36 cross-module `di3MakeUuid_` calls across 14 production callers.
- [x] Move the existing `di3GetSpreadsheet()` facade from SchemaRegistry to RuntimeServices without changing its public name or behavior.
- [x] Replace all 148 cross-module `di3GetSpreadsheet_` calls across 37 production callers.
- [x] Preserve private helper implementations and test monkey-patches.
- [x] Add RuntimeServices to the explicit Trigger Lifecycle test runner after its first CI attempt revealed the missing source fixture.
- [x] Verify AST has zero remaining cross-module private calls to `di3MakeUuid_` and `di3GetSpreadsheet_`.
- [x] Verify Quality Gates and Package Build PASS on the exact runner-fixed HEAD; Release Pipeline passed on the preceding source HEAD before the runner-only fix.

Current AST private-call debt: 1,498 edges / 200 helper targets / 44 caller modules / 275 file pairs. B1 SchemaRegistry: 403 edges, 22 helpers, 34 callers. B2 RuntimeServices: 232 edges, eight helpers, 30 callers.

**Next bounded candidate:** `di3GetSheetOrThrow(sheetName)` (86 cross-module private calls). Review call-site semantics and test monkey-patches before adding the public facade; do not combine this with `di3WithLock_` (38 calls), whose lock/re-entrancy/flush/release behavior requires a separate contract and focused regression coverage.


## S2c AST update — public sheet accessor (2026-12-05)

**Verified source/test HEAD:** `da570798e819693beae741bc0fe5088107c28e9f`. All three workflows PASS on this exact HEAD.

The public `di3GetSheetOrThrow(sheetName)` facade now belongs to RuntimeServices and delegates to the original `di3GetSheetOrThrow_` implementation. All 86 cross-module calls across 18 production callers were migrated. The missing-sheet error contract is unchanged; Core Foundation tests cover delegation, and existing StockCore/Catalog/Order/Supply Correction test monkey-patches remain on the private helper.

Fresh AST totals: **1,412** cross-module private call edges, **199** helper targets, **44** caller modules and **273** file pairs. There are zero cross-module private calls to `di3ToDate_`, `di3ToMillis_`, `di3MakeUuid_`, `di3GetSpreadsheet_` and `di3GetSheetOrThrow_`. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 146 | 7 | 28 |

RuntimeServices' remaining private calls: `di3WithLock_` (38), `di3CompactSheet_` (28), `di3EnsureSheetCapacity_` (21), `di3SetFrozenRowsSafely_` (20), `di3PrepareNewSheet_` (16), `di3GetActorEmail_` (12), `di3DocumentProperties_` (11).

**Next bounded candidate:** `di3WithLock_(callback)` (38 calls). Treat as a separate higher-risk contract: preserve synchronous nesting/re-entrancy, ScriptLock acquisition, flush-before-release, error precedence and release behavior. Do not combine with sheet-layout helpers.


## S2d AST update — public lock facade (2026-12-05)

**Verified source/test HEAD:** `dbff58706b730ae753b07c5262fe5bffabac3d44`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

The public `di3WithLock(callback)` facade now delegates to the original `di3WithLock_` implementation. All 38 cross-module calls across 21 production callers were migrated. The public wrapper preserves the existing synchronous callback contract. Existing System Safety tests now exercise the public API for nesting, lock contention, flush-before-release, error propagation and lock-depth reset; private-helper monkey-patches remain available in the focused domain tests. The three runtime probes that referenced the private helper were also migrated to the public API.

Fresh AST totals: **1,374** cross-module private call edges, **198** helper targets, **44** caller modules and **262** file pairs. There are zero cross-module private calls to `di3ToDate_`, `di3ToMillis_`, `di3MakeUuid_`, `di3GetSpreadsheet_`, `di3GetSheetOrThrow_` and `di3WithLock_`. Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 108 | 6 | 17 |

RuntimeServices now has only six cross-module private helper targets: `di3CompactSheet_` (28), `di3EnsureSheetCapacity_` (21), `di3SetFrozenRowsSafely_` (20), `di3PrepareNewSheet_` (16), `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11).

**Next bounded candidate:** the four sheet-layout helpers form a coherent group of 85 calls across 12 caller modules. Review their call semantics and static tests before exposing public facades. Keep actor identity and DocumentProperties as separate contracts; do not combine them with sheet-grid operations.



## S2e AST update — public sheet-layout services (2026-12-05)

**Verified source/test HEAD:** `36292d674addfd858ba9c0e8f6dedcf1023c477d`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3CompactSheet(sheet, minimumRows, minimumColumns)` facade.
- [x] Add `di3EnsureSheetCapacity(sheet, requiredRows, requiredColumns)` facade.
- [x] Add `di3SetFrozenRowsSafely(sheet, requestedRows)` facade.
- [x] Add `di3PrepareNewSheet(sheet, minimumRows, minimumColumns)` facade.
- [x] Replace all 85 cross-module calls across 12 production callers.
- [x] Preserve private implementations and their same-module internal calls; keep Grid Safety runtime probes on private implementations.
- [x] Add Core Foundation delegation tests for all four facades.
- [x] Verify AST has zero cross-module private calls to all four migrated helpers.
- [x] Verify Quality Gates, Package Build and Release Pipeline PASS on the exact HEAD.

Fresh AST totals: **1,289** cross-module private call edges, **194** helper targets, **44** caller modules and **257** file pairs. Cumulative reduction from baseline: **465** calls (1,754 → 1,289). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 23 | 2 | 12 |

RuntimeServices' only remaining cross-module private targets are `di3GetActorEmail_` (12) and `di3DocumentProperties_` (11). The sheet-layout slice is complete at source/CI level; live Apps Script runtime acceptance remains separate.

**Next bounded candidate:** assess actor identity and DocumentProperties independently. Preserve active-user identity semantics and the DocumentProperties availability/error contract; do not bundle them with one another or with schema repository work.



## S2f AST update — public actor identity service (2026-12-05)

**Verified source/test HEAD:** `df0669bc53515699c0593299f61776389a73e21e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetActorEmail()` as the public RuntimeServices facade over `di3GetActorEmail_()`.
- [x] Replace all 12 cross-module calls across nine production callers.
- [x] Preserve active-user-only identity semantics and the empty-string fallback when identity is unavailable.
- [x] Preserve private-helper monkey-patches in focused StockCore/System Safety tests; update static cross-module source expectations to the public API.
- [x] Verify AST has zero cross-module private calls to `di3GetActorEmail_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **1,277** cross-module private call edges, **193** helper targets, **44** caller modules and **248** file pairs. Cumulative reduction from baseline: **477** calls (1,754 → 1,277). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | 11 | 1 | 11 |

RuntimeServices' only remaining cross-module private target is `di3DocumentProperties_` (11 calls). The actor identity slice is complete at source/CI level; live Apps Script runtime acceptance remains separate.

**Next bounded candidate:** `di3DocumentProperties_()`. Preserve the existing DocumentProperties availability guard and actionable error message; do not broaden this into unrelated properties or settings behavior.



## S2g AST update — DocumentProperties boundary closure (2026-12-05)

**Verified source/test HEAD:** `c43acc46397cc1f7c009a79cf448d33b01041f32`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3DocumentProperties()` public RuntimeServices facade over `di3DocumentProperties_()`.
- [x] Replace all 11 cross-module calls across three production callers.
- [x] Preserve the DocumentProperties availability guard and actionable error contract in the private implementation.
- [x] Add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3DocumentProperties_` and zero remaining cross-module private calls owned by RuntimeServices.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **1,266** cross-module private call edges, **192** helper targets, **44** caller modules and **245** file pairs. Cumulative reduction from baseline: **488** calls (1,754 → 1,266). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 403 | 22 | 34 |
| RuntimeServices | **0** | **0** | **0** |

**B2 RuntimeServices boundary is closed** for the current AST inventory. The next major bounded area is B1 SchemaRegistry (403 calls / 22 helpers / 34 callers); begin with the highest-fan-out read helper and inspect schema/read contracts before choosing public API shapes. Live Apps Script runtime acceptance remains separate.



## S3a AST update — public SchemaRegistry table-read service (2026-12-05)

**Verified source/test HEAD:** `2fe4e6d694ea5069278316b02ae562a25702d5e3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadTableValues(sheetName)` as the public SchemaRegistry facade.
- [x] Replace all 87 cross-module calls across 21 production callers.
- [x] Keep SchemaRegistry's internal fallback call and other same-module calls on the private implementation.
- [x] Preserve private-helper monkey-patches in focused tests; add Core Foundation facade delegation coverage.
- [x] Move three runtime probes to the public table-read API.
- [x] Verify AST has zero cross-module private calls to `di3ReadTableValues_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **1,179** cross-module private call edges, **191** helper targets, **44** caller modules and **244** file pairs. Cumulative reduction from baseline: **575** calls (1,754 → 1,179). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 316 | 21 | 33 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ReadRowsByColumnValues_` (70 cross-module calls). Inspect its multi-key matching, row-number preservation, empty-input and fallback behavior before exposing the facade. Do not combine with append/update operations.



## S3b AST update — public multi-key row-read service (2026-12-05)

**Verified source/test HEAD:** `2fdb6af4fe768a9e0a0d28a9226b627fea182424`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadRowsByColumnValues(sheetName, columnIndexZeroBased, values)` public SchemaRegistry facade.
- [x] Replace all 70 cross-module calls across 14 production callers.
- [x] Preserve validation, empty-input handling, de-duplication, single-key delegation, contiguous-range reads and physical row numbers in the private implementation.
- [x] Preserve test monkey-patches of the private helper; add Core Foundation facade delegation coverage.
- [x] Update C08 runtime probe to require the public facade.
- [x] Update Supply Full Edit and Supply Correction static source assertions to the public API.
- [x] Verify AST has zero cross-module private calls to `di3ReadRowsByColumnValues_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **1,109** cross-module private call edges, **190** helper targets, **44** caller modules and **243** file pairs. Cumulative reduction from baseline: **645** calls (1,754 → 1,109). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 246 | 20 | 32 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ReadRowsByColumnValue_` (41 cross-module calls). Preserve exact-match semantics, validation, row-number metadata and fallback behavior. Keep the single-key read facade separate from append/update contracts.



## S3c AST update — public single-key row-read service (2026-12-05)

**Verified source/test HEAD:** `96ff626689a7d2e5613299a9067a98b19f43bbe7`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadRowsByColumnValue(sheetName, columnIndexZeroBased, value)` public SchemaRegistry facade.
- [x] Replace all 41 cross-module calls across 10 production callers.
- [x] Preserve schema/index validation, empty-value behavior, exact string equality, TextFinder configuration, fallback reads, row-number validation and contiguous range reads in the private implementation.
- [x] Keep same-module delegation from multi-key reads private and preserve private-helper monkey-patches in focused tests.
- [x] Migrate C08, C04 and Supply Cancel runtime probes to the public API.
- [x] Update the Supply Correction static source assertion and add Core Foundation facade delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3ReadRowsByColumnValue_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **1,068** cross-module private call edges, **189** helper targets, **44** caller modules and **243** file pairs. Cumulative reduction from baseline: **686** calls (1,754 → 1,068). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 205 | 19 | 32 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidates:** `di3AppendTableRows_` (49 calls), `di3GetAppMetaValue_` (24 calls) and `di3EnsureCoreFoundationSchemas_` (20 calls). Keep mutation, metadata and schema-bootstrap contracts separate.



## S3d AST update — public append-rows service (2026-12-05)

**Verified source/test HEAD:** `0b9d1acd743088b0ae9c775ad5988271fcbe1fb6`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AppendTableRows(sheetName, rows)` public SchemaRegistry facade.
- [x] Replace all 49 cross-module calls across 16 production callers.
- [x] Preserve empty-input behavior, schema-width validation, capacity preparation, Products code text formatting, batch write and return count in the private implementation.
- [x] Preserve private-helper monkey-patches and fault-injection probes.
- [x] Update Supply Full Edit and System Safety static source assertions to the public API/compatible name pattern.
- [x] Add Core Foundation facade delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3AppendTableRows_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **1,019** cross-module private call edges, **188** helper targets, **44** caller modules and **241** file pairs. Cumulative reduction from baseline: **735** calls (1,754 → 1,019). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 156 | 18 | 30 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidates:** `di3GetAppMetaValue_` (24 calls) and `di3EnsureCoreFoundationSchemas_` (20 calls). Keep metadata access and schema bootstrap separate; do not infer a generic repository facade from the append API.



## S3e AST update — public AppMeta repository APIs (2026-12-05)

**Verified source/test HEAD:** `05a961e40d6026f8f334295b6655a3ffea0f2c62`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetAppMetaValue(key)` public facade.
- [x] Add `di3SetAppMetaValue(key, value)` public facade.
- [x] Replace all 39 cross-module calls (24 reads + 15 writes) across eight production callers.
- [x] Preserve missing-key `null`, update-or-append behavior, timestamp updates and row-number return semantics.
- [x] Keep same-module private calls to the row reader and append writer unchanged.
- [x] Preserve private-helper monkey-patches and add Core Foundation facade delegation coverage.
- [x] Verify AST has zero cross-module private calls to both AppMeta helpers.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **980** cross-module private call edges, **186** helper targets, **44** caller modules and **239** file pairs. Cumulative reduction from baseline: **774** calls (1,754 → 980). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 117 | 16 | 28 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3EnsureCoreFoundationSchemas_` (20 calls / 13 callers). Inspect its schema validation, repair and creation behavior before exposing the facade; do not combine it with individual schema migration helpers.



## S3f AST update — public core-schema ensure service (2026-12-05)

**Verified source/test HEAD:** `98749feb72dcbe7f9d0a702bbe23d448c3ec64a0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureCoreFoundationSchemas(allowPlannedSchemaMigrations)` public facade.
- [x] Replace all 20 cross-module calls across 13 production callers.
- [x] Preserve the explicit authorization gate: only `true` enables the planned migration path; omitted/false remains non-migrating.
- [x] Preserve schema validation, blank-sheet initialization, additive repair, formatting and compaction behavior in the private implementation.
- [x] Add Core Foundation tests for explicit `true` and omitted argument delegation.
- [x] Verify AST has zero cross-module private calls to `di3EnsureCoreFoundationSchemas_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **960** cross-module private call edges, **185** helper targets, **44** caller modules and **233** file pairs. Cumulative reduction from baseline: **794** calls (1,754 → 960). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 97 | 15 | 22 |
| RuntimeServices | 0 | 0 | 0 |

Remaining SchemaRegistry candidates are lower-fan-out helpers. Review first-column lookup (15), contiguous row updates (13) and preflight body detection (13) as distinct read/write contracts.



## S3g AST update — public first-column row lookup (2026-12-05)

**Verified source/test HEAD:** `807d02ef390b65e45e9d0e44356d159fde6c0373`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindRowByFirstColumn(sheetName, key)` public SchemaRegistry facade.
- [x] Replace all 15 cross-module calls across six production callers.
- [x] Preserve the private implementation and its row/physical row-number result contract.
- [x] Preserve private-helper monkey-patches in focused tests; add Core Foundation delegation coverage.
- [x] Move the C04 runtime probe and Supply Correction SC-01 source assertion to the public API.
- [x] Correct the stale UUID-generation comment above the row lookup implementation.
- [x] Verify AST has zero cross-module private calls to `di3FindRowByFirstColumn_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **945** cross-module private call edges, **184** helper targets, **44** caller modules and **231** file pairs. Cumulative reduction from baseline: **809** calls (1,754 → 945). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 82 | 14 | 20 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates include contiguous row updates (13), preflight body detection (13), header normalization (10) and form-request token helpers (9). Keep mutation, validation and token lifecycle contracts distinct.



## S3h AST update — public contiguous row-update service (2026-12-05)

**Verified source/test HEAD:** `8131f50390085062d36003e8c8b215455f6a3186`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ApplyContiguousRowUpdates(sheetName, updates)` public SchemaRegistry facade.
- [x] Replace all 13 cross-module calls across eight production callers.
- [x] Preserve empty-input behavior, schema-width validation, sorted updates, contiguous grouping, per-group batch writes, Products code text formatting and return count.
- [x] Add Core Foundation facade delegation coverage.
- [x] Update Catalog UX and Supply Full Edit static source assertions to the public API.
- [x] Verify AST has zero cross-module private calls to `di3ApplyContiguousRowUpdates_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **932** cross-module private call edges, **183** helper targets, **44** caller modules and **228** file pairs. Cumulative reduction from baseline: **822** calls (1,754 → 932). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 69 | 13 | 17 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: preflight body detection (13), header normalization (10), form-request token helpers (9) and single-column read helpers (8 each). Keep preflight validation separate from row mutation.



## S3i AST update — public preflight body-detection service (2026-12-05)

**Verified source/test HEAD:** `807037349f2cc7f8a70537821bd4da6e93d58257`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3PreflightHasBodyValues(sheet, startColumn, width)` public SchemaRegistry facade.
- [x] Replace all 13 cross-module calls across six production callers.
- [x] Preserve width clamping, no-body/zero-width false result, raw value inspection and non-empty/non-null detection.
- [x] Add Core Foundation delegation coverage for sheet, column, width and result.
- [x] Verify AST has zero cross-module private calls to `di3PreflightHasBodyValues_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **919** cross-module private call edges, **182** helper targets, **44** caller modules and **228** file pairs. Cumulative reduction from baseline: **835** calls (1,754 → 919). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 56 | 12 | 17 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: header normalization (10), form-request token helpers (9), single-row reads (8) and column-value lookup (8). Keep read validation separate from write operations.



## S3j AST update — public header normalization service (2026-12-05)

**Verified source/test HEAD:** `c2ece104662aca92a60391b339425999074827ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeHeader(value)` public SchemaRegistry facade.
- [x] Replace all 10 cross-module calls across three production callers.
- [x] Preserve nullish-to-empty conversion, trim and whitespace-run collapse behavior.
- [x] Add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3NormalizeHeader_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **909** cross-module private call edges, **181** helper targets, **44** caller modules and **226** file pairs. Cumulative reduction from baseline: **845** calls (1,754 → 909). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 46 | 11 | 15 |
| RuntimeServices | 0 | 0 | 0 |

Next candidates: form-request token lifecycle helpers (9 + 4 + 2 calls) and single-row repository reads (8 calls each). Preserve the token lifecycle and legacy adoption contracts as a coherent but separately reviewed API slice.



## S3k AST update — public form-request token lifecycle (2026-12-05)

**Verified source/test HEAD:** `114710a67ea707060d81e0088c729acab6a1e092`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetFormRequestToken(formKey)` public facade.
- [x] Add `di3RotateFormRequestToken(formKey)` public facade.
- [x] Add `di3AdoptLegacyFormRequestToken(formKey, sheet, legacyCellA1)` public facade.
- [x] Replace all 15 cross-module calls (9 get / 4 rotate / 2 adopt) across the two form-workspace callers.
- [x] Preserve uppercase keys, DocumentProperties storage, UUID generation, reuse/rotation semantics, legacy-cell adoption/clearing and token return behavior.
- [x] Keep same-module adoption-to-getter composition private; add Core Foundation delegation tests for all three APIs.
- [x] Verify AST has zero cross-module private calls to all three token helpers.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **894** cross-module private call edges, **178** helper targets, **44** caller modules and **226** file pairs. Cumulative reduction from baseline: **860** calls (1,754 → 894). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

Updated owner totals:

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |

**Next candidates:** money conversion (41 calls) and configured timezone access (31 calls). Review timezone access as part of the central regional-time configuration contract.



## S3l — AppConfig timezone boundary closure (2026-12-06)

**Verified source/test HEAD:** `4dddbe6e9c70320c385cc3fe507b57924cd4dde4`. Quality Gates, Package Build and Release Pipeline all PASS.

- [x] Route all 31 cross-module configured-timezone calls across 16 callers through `di3GetConfiguredTimeZone()`.
- [x] Route the two script-timezone calls across two callers through `di3GetScriptTimeZone()`.
- [x] Preserve strict IANA configuration validation/errors and best-effort Session lookup with empty-string fallback.
- [x] Add Core Foundation delegation coverage for both public accessors.
- [x] Verify zero cross-module private calls to both AppConfig timezone implementations.

AppConfig now has zero cross-module private calls. The configured-timezone slice reduced the AST from 894 to 863; the script-timezone calls were then removed as part of closing the same boundary.

## S4a — MoneyMathCore minor-unit-to-decimal facade (2026-12-06)

**Verified source/test HEAD:** `742defb12dd9b1cedbfd4836a94dbc62acf95501`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3MoneyFromMinorUnits(minorUnits)` over the existing private converter.
- [x] Replace all 41 cross-module calls across eight production callers.
- [x] Preserve safe-integer validation, error text and minor-unit scale conversion.
- [x] Keep `di3MoneyRound_`'s same-module call private and preserve direct private-helper tests.
- [x] Add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3MoneyFromMinorUnits_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **820** cross-module private call edges, **175** helper targets, **40** caller modules and **210** file pairs. Cumulative reduction from baseline: **934** calls (1,754 → 820). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| MoneyMathCore | 52 | — | — |

**Next bounded candidate:** `di3MoneyToMinorUnits_` (27 calls). Review numeric coercion, negative-value policy, field labels, half-up rounding and safe-integer overflow behavior before exposing the facade.



## S4b — MoneyMathCore decimal-to-minor-unit facade (2026-12-06)

**Verified source/test HEAD:** `64c36065e8653cca598d81553f1ee53a75750836`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3MoneyToMinorUnits(value, fieldName, allowNegative)` public MoneyMathCore facade.
- [x] Replace all 27 cross-module calls across ten production callers.
- [x] Preserve Number coercion, field-specific validation, negative-value policy, decimal half-up rounding, sign-aware negative rounding, precision normalization and safe-integer overflow rejection.
- [x] Keep same-module calls private and retain direct private-helper behavior tests.
- [x] Add Core Foundation delegation coverage for all three arguments and result.
- [x] Verify AST has zero cross-module private calls to `di3MoneyToMinorUnits_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **793** cross-module private call edges, **174** helper targets, **40** caller modules and **207** file pairs. Cumulative reduction from baseline: **961** calls (1,754 → 793). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| MoneyMathCore | 25 | 6 | — |

Next step: inspect the remaining pure money/FIFO helpers (lot cost, allocation cost, cost allocation and rounding) and choose one narrow contract at a time.



## S4c — MoneyMathCore cross-module boundary closure (2026-12-06)

**Verified source/test HEAD:** `722fc7e80bcc19820ce531600a78016fdab6154b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add public FIFO allocation-cost facade `di3MoneyGetAllocationCostMinor(allocationRow)` and migrate all six cross-module calls.
- [x] Add public cumulative FIFO lot allocation facade `di3MoneyAllocateLotCostMinor(totalMinor, initialQuantity, consumedBefore, takeQuantity)` and migrate all four calls.
- [x] Add public money rounding facade `di3MoneyRound(value)` and migrate all three calls.
- [x] Add public remaining FIFO lot-cost facade `di3MoneyGetLotRemainingCostMinor(lotRow, remainingQuantity)` and migrate both calls.
- [x] Add public proportional rounding facade `di3MoneyRoundRatioToInteger(totalMinor, numerator, denominator)` and migrate the remaining call.
- [x] Preserve private implementations, same-module composition and direct private-helper behavior tests; add Core Foundation delegation tests.
- [x] Verify AST has zero cross-module private calls to all five helpers and zero remaining cross-module private calls owned by MoneyMathCore.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **768** cross-module private call edges, **168** helper targets, **39** caller modules and **196** file pairs. Cumulative reduction from baseline: **986** calls (1,754 → 768). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| MoneyMathCore | **0** | **0** | **0** |

**Next bounded candidate:** SupplyRepository's `di3GetSupplyById_` (35 calls across seven callers). Inspect its null/missing-record and physical-row-number contract before adding a facade.



## S5a — SupplyRepository boundary closure (2026-12-06)

**Verified source/test HEAD:** `bea2c738e40c3c15ac185bfbaaa38a1ad9f5664a`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyById(supplyId)` public SupplyRepository facade.
- [x] Replace all 35 cross-module calls across seven production callers.
- [x] Preserve missing-record `null`, schema-header record mapping and physical `row_number` metadata.
- [x] Add Core Foundation delegation coverage; preserve focused private-helper monkey-patches and update Supply Full Edit's static source assertion.
- [x] Migrate the two runtime probes to the public API.
- [x] Verify AST has zero cross-module private calls to `di3GetSupplyById_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **733** cross-module private call edges, **167** helper targets, **39** caller modules and **189** file pairs. Cumulative reduction from baseline: **1,021** calls (1,754 → 733). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyRepository | **0** | **0** | **0** |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| SchemaRegistry | 31 | 8 | 15 |

**Next bounded candidate:** the SupplyDomain status mapping pair, `di3GetSupplyStatusLabel_` (17) and `di3NormalizeSupplyStatus_` (32). Preserve the distinction between user-facing labels and stable stored status values.



## S5b — SupplyDomain status API migration (2026-12-06)

**Verified source/test HEAD:** `a20ae4a3e650da964ff818144f733254bd084d5e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyStatusLabel(status)` public facade.
- [x] Add `di3NormalizeSupplyStatus(status)` public facade.
- [x] Replace all 49 cross-module calls (17 label + 32 normalization) across six production callers.
- [x] Preserve the distinction between user-facing display labels and stable stored status values.
- [x] Keep same-module normalization-to-label composition private.
- [x] Add Core Foundation delegation tests; preserve direct private behavior tests and private-helper monkey-patches.
- [x] Verify AST has zero cross-module private calls to both status helpers.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **684** cross-module private call edges, **165** helper targets, **39** caller modules and **188** file pairs. Cumulative reduction from baseline: **1,070** calls (1,754 → 684). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 91 | 21 | 7 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| SchemaRegistry | 31 | 8 | 15 |

**Next bounded candidate:** `di3ToCents_` (22 calls across two callers). Preserve its default label and non-negative-only policy.



## S5c — SupplyDomain currency adapter facade (2026-12-06)

**Verified source/test HEAD:** `75bf3ba279fde057bd83f900c0e63b1b2c18f27b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ToCents(value, fieldName)` public SupplyDomain facade.
- [x] Replace all 22 cross-module calls across two production callers.
- [x] Preserve the default field label `Сумма` and non-negative-only validation policy.
- [x] Preserve MoneyMathCore as the underlying conversion owner.
- [x] Add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3ToCents_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **662** cross-module private call edges, **164** helper targets, **39** caller modules and **188** file pairs. Cumulative reduction from baseline: **1,092** calls (1,754 → 662). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| SchemaRegistry | 31 | 8 | 15 |

**Next candidates:** FIFO fingerprinting (`di3BuildFifoFingerprint_`, 30 calls / four callers) and shared text normalization (`di3NormalizeText_`, 27 calls / ten callers). Inspect each contract before selecting a public facade.



## S5d — FifoReplayCore fingerprint API (2026-12-06)

**Verified source/test HEAD:** `1b6f6b5a9661e6d59aa9b4caebe661f6ca9a29e2`. Quality Gates, Package Build and Release Pipeline all PASS.

- [x] Add `di3BuildFifoFingerprint(value)` public FifoReplayCore facade.
- [x] Replace all 30 cross-module calls across four production callers.
- [x] Preserve the dependency-availability guard and canonical manual-operation payload hash delegation.
- [x] Keep private-helper monkey-patches and direct behavior tests intact; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3BuildFifoFingerprint_`.

## S5e — ProductIdentity text normalization API (2026-12-06)

**Verified source/test HEAD:** `6af4a5a6bef21e34f786f8f17ce85f39bbccb3ed`. Quality Gates, Package Build and Release Pipeline all PASS.

- [x] Add `di3NormalizeText(value)` public ProductIdentity facade.
- [x] Replace all 27 cross-module calls across ten production callers.
- [x] Preserve nullish-to-empty conversion, String coercion, optional NFKC normalization, trimming and whitespace-run collapse.
- [x] Keep same-module composition and private-helper monkey-patches intact; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3NormalizeText_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **605** cross-module private call edges, **162** helper targets, **38** caller modules and **179** file pairs. Cumulative reduction from baseline: **1,149** calls (1,754 → 605). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |

Next highest candidates: product public-code mapping (16) and period-open assertion (15).



## S5f — StockCore product-code map API (2026-12-06)

**Verified source/test HEAD:** `1200d1010af5dbcf318e75eeeb04da78b8d6da59`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetProductPublicCodeMap()` public StockCore facade.
- [x] Replace all 16 cross-module calls across eight production callers.
- [x] Preserve empty-map behavior when ProductPublicCodes is absent and registered-table product_id-to-display_code mapping.
- [x] Preserve private-helper monkey-patches; add Core Foundation delegation coverage.
- [x] Update the Supply Catalog runtime probe to check/use the public API.
- [x] Verify AST has zero cross-module private calls to `di3GetProductPublicCodeMap_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **589** cross-module private call edges, **161** helper targets, **38** caller modules and **179** file pairs. Cumulative reduction from baseline: **1,165** calls (1,754 → 589). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| StockCore | 76 | 14 | 15 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |

**Next bounded candidate:** `di3AssertPeriodOpen_` (15 calls across five callers), with its date-validation and closed-period rejection contract preserved.



## S5g — PeriodGuard boundary closure (2026-12-06)

**Verified source/test HEAD:** `c45fd4056978889a97f6fdd5e5837da54e21652c`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertPeriodOpen(effectiveAt, operationLabel)` public PeriodGuard facade.
- [x] Replace all 15 cross-module calls across five production callers.
- [x] Preserve strict date conversion, no-locked-period allow result, rejection at/before the latest locked-period end, operation-specific error text and period metadata result.
- [x] Keep same-module composition private; add Core Foundation delegation coverage.
- [x] Preserve the Supply Correction execution test's private-helper monkey-patch.
- [x] Verify AST has zero cross-module private calls to `di3AssertPeriodOpen_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **574** cross-module private call edges, **160** helper targets, **38** caller modules and **174** file pairs. Cumulative reduction from baseline: **1,180** calls (1,754 → 574). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| PeriodGuard | **0** | **0** | **0** |
| StockCore | 76 | 14 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| SchemaRegistry | 31 | 8 | 15 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |

**Next bounded candidate:** `di3GetProductOptionLabelWithMap_` (14 calls across nine callers).



## S5h — StockCore product option-label API (2026-12-06)

**Verified source/test HEAD:** `d66b298beb864cc213430d92f4896518cb650443`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetProductOptionLabelWithMap(product, codeMap)` public StockCore facade.
- [x] Replace all 14 cross-module calls across nine production callers.
- [x] Preserve short-code fallback and the `code | product label` output contract.
- [x] Keep same-module code/label helper composition private.
- [x] Preserve private-helper monkey-patches; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3GetProductOptionLabelWithMap_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **560** cross-module private call edges, **159** helper targets, **38** caller modules and **174** file pairs. Cumulative reduction from baseline: **1,194** calls (1,754 → 560). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| StockCore | 62 | 13 | 15 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| PeriodGuard | 0 | 0 | 0 |

**Next bounded candidate:** `di3ListAllProductsForWarehouse_` (13 calls), preserving active/inactive inclusion and ordering semantics.



## S5i — StockCore all-products listing API (2026-12-06)

**Verified source/test HEAD:** `6165fc1a236668d6a65f7dbb2a438490c8aa1a64`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ListAllProductsForWarehouse()` public StockCore facade.
- [x] Replace all 13 cross-module calls across six production callers.
- [x] Preserve inclusion of inactive products and Russian-locale sorting by canonical product label.
- [x] Keep same-module active-products filtering private and unchanged.
- [x] Preserve private-helper monkey-patches; add Core Foundation delegation coverage.
- [x] Update the Supply Catalog runtime probe to check/use the public API.
- [x] Verify AST has zero cross-module private calls to `di3ListAllProductsForWarehouse_`.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **547** cross-module private call edges, **158** helper targets, **38** caller modules and **172** file pairs. Cumulative reduction from baseline: **1,207** calls (1,754 → 547). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| StockCore | 49 | 12 | 13 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| PeriodGuard | 0 | 0 | 0 |

**Next bounded candidate:** `di3GetProductLabel_` (10 calls across seven callers).



## S5j — StockCore product-label API closure (2026-12-06)

**Verified source/test HEAD:** `514020a564c1ae6e8e72cba13a050cd21d981f7d`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetProductLabel(product)` public facade.
- [x] Add `di3GetProductOptionLabel(product)` public facade.
- [x] Replace all 11 cross-module calls (10 product-label calls across seven callers; one product-option-label call).
- [x] Preserve private formatter implementations and same-module composition.
- [x] Preserve focused private-helper monkey-patches; add Core Foundation delegation coverage for both APIs.
- [x] Verify AST has zero cross-module private calls to both formatter helpers.
- [x] Verify all three CI workflow families PASS on the exact HEAD.

Fresh AST totals: **536** cross-module private call edges, **156** helper targets, **38** caller modules and **170** file pairs. Cumulative reduction from baseline: **1,218** calls (1,754 → 536). Duplicate globals, parse errors, unresolved callbacks and production SCCs remain zero.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| StockCore | 38 | 10 | 11 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyDomain | 69 | 20 | 7 |
| ProductIdentity | 12 | 4 | 4 |
| FifoReplayCore | 8 | 2 | 2 |
| SupplyRepository | 0 | 0 | 0 |
| MoneyMathCore | 0 | 0 | 0 |
| RuntimeServices | 0 | 0 | 0 |
| AppConfig | 0 | 0 | 0 |
| PeriodGuard | 0 | 0 | 0 |

**Next candidates:** StockCore schema ensure (9 calls) and pending-operation safety guard (8 calls); inspect side effects and fail-closed semantics before adding facades.



## S5k–S5m — StockCore, OperationState and Supply Correction API checkpoints (2026-12-06)

**Verified source/test HEAD:** `4edf2c9bf72ff66d5552a5a47285e3ef9bdf9cfc`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

### S5k — StockCore schema and pending-operation services

- [x] Add `di3EnsureStockCoreSchemas()` facade; migrate all 9 cross-module calls across five callers. Preserve its orchestration of core schemas, money minor-unit state, product public codes and incremental FIFO readiness; return the original created-schema result.
- [x] Add `di3AssertNoOtherPendingStockOperations(currentIdempotencyKey)`; migrate all 8 cross-module calls across three callers. Preserve exclusion of the current idempotency key and the existing fail-closed error when another pending operation exists.
- [x] Add Core Foundation delegation tests; retain private implementation seams.

### S5l — OperationState pending-operation guard

- [x] Add `di3AssertNoPendingStockOperations()` facade; migrate all 9 cross-module calls across four callers.
- [x] Preserve fail-closed behavior and the existing actionable recovery error; add a test proving the facade propagates the underlying guard failure.
- [x] Update the Money Migration callers and verify AST has zero cross-module private calls to this helper.

### S5m — Supply Correction FIFO relation and return-lot APIs

- [x] Add `di3ReadSupplyCorrectionEffectiveMovementMap(includeOperationId)` facade and migrate all 13 cross-module calls across three callers. Preserve relation-event loading, operation lookup, return-lot revaluation metadata and fingerprint composition.
- [x] Add `di3ApplySupplyCorrectionReturnLotValuations(lotRows, revaluationRecords)` facade and migrate all 13 cross-module calls across three callers. Preserve copy-on-transform behavior, lot identity/quantity checks, valuation-state validation, immutable snapshot verification and overlay markers.
- [x] Keep same-module composition and private implementation tests intact. Update FIFO replay availability checks and focused test fixtures to stub the public contract rather than a private symbol.
- [x] Verify AST has zero cross-module private calls to all four helpers migrated in S5k–S5m.

Fresh AST totals: **484** cross-module private call edges, **151** helper targets, **38** caller modules and **165** file pairs. Cumulative reduction from the original 1,754 baseline: **1,270** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 56 | 12 | 13 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ReadVerifiedOperationPayload_` (11 calls across six callers, owned by OperationExecutor). Inspect payload-hash verification, operation ownership/identity checks and failure semantics before adding a facade.



## S5n–S5o — OperationExecutor payload verification and SettingsRepository currency API (2026-12-06)

**Verified source/test HEAD:** `43eacd34021ac799d2b8649286eb356ff258884f`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

### S5n — immutable operation payload verification

- [x] Add `di3ReadVerifiedOperationPayload(operationRecord)` as the public OperationExecutor facade.
- [x] Replace all 11 cross-module calls across six production callers; retain same-module private calls inside OperationExecutor.
- [x] Preserve operation-row validation, unique immutable-payload lookup, JSON parsing, payload hash recomputation, quarantine on missing/corrupt/mismatched payload, and return of the verified payload.
- [x] Preserve private implementation test seams. Update the StockCore and Order test fixtures to stub the public contract because their focused runners do not load the complete OperationExecutor module; retain direct private implementation tests in the dedicated Supply Correction execution suite.
- [x] Update the Supply Workspace static source assertion to the public API and verify all three CI workflow families PASS.

### S5o — validated base currency setting

- [x] Add `di3GetBaseCurrency()` as the public SettingsRepository facade.
- [x] Replace all 9 cross-module calls across six production callers and update the optional-availability check in SupplyDomain to inspect the public API.
- [x] Preserve the default currency and the existing fail-closed rejection of unsupported base currencies; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3GetBaseCurrency_` and all three CI workflow families PASS.

Fresh AST totals: **464** cross-module private call edges, **149** helper targets, **38** caller modules and **160** file pairs. Cumulative reduction from the original 1,754 baseline: **1,290** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 45 | 11 | 12 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| MenuAndFilterUtils | 24 | 6 | 8 |
| SupplyReceiving | 24 | 6 | 6 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| SettingsRepository | 13 | 7 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3ApplyLightBandingWithDarkText_` (9 calls across six callers, owned by MenuAndFilterUtils). Review range dimensions, formatting side effects and empty-range handling before exposing it. Keep UI formatting APIs separate from domain/data services.



## S5p — MenuAndFilterUtils public row-banding style API (2026-12-06)

**Verified source/test HEAD:** `0420a9081db4cfa0079366266bfb580774b010ba`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ApplyLightBandingWithDarkText(range)` as the public MenuAndFilterUtils facade.
- [x] Replace all 9 cross-module calls across six production callers.
- [x] Preserve the legacy formatting behavior exactly: apply the LIGHT_GREY row-banding theme, set font color to `#202124`, return `{ status: "READY", font_color: "#202124" }`, and throw the existing error for a missing range.
- [x] Keep the private formatter as the implementation/test seam; add Core Foundation delegation coverage.
- [x] Verify AST has zero cross-module private calls to `di3ApplyLightBandingWithDarkText_` and all three CI workflow families PASS.

Fresh AST totals: **455** cross-module private call edges, **148** helper targets, **38** caller modules and **157** file pairs. Cumulative reduction from the original 1,754 baseline: **1,299** calls. Duplicate globals, parse errors, unresolved callback references and production SCCs remain zero; all 67 production modules remain present.

| Owner | Calls | Helpers | Callers |
|---|---:|---:|---:|
| SupplyDomain | 69 | 20 | 7 |
| OperationExecutor | 45 | 11 | 12 |
| OrderDomain | 35 | 11 | 5 |
| IncrementalFifo | 32 | 13 | 9 |
| SchemaRegistry | 31 | 8 | 15 |
| SupplyCorrectionFifoIntegration | 30 | 7 | 4 |
| SupplyReceiving | 24 | 6 | 6 |
| OperationState | 21 | 3 | 12 |
| StockCore | 21 | 8 | 9 |
| MenuAndFilterUtils | 15 | 5 | 5 |
| SettingsRepository | 13 | 7 | 9 |
| RuntimeServices | 0 | 0 | 0 |

**Next bounded candidate:** `di3BuildManualOperationPayloadHash_` (9 calls across nine callers, owned by OperationState). Review canonicalization, allowed payload shapes and hash stability before exposing this integrity-critical helper.


## S5q — OperationState payload-hash public API (2026-12-06)

**Verified source/test HEAD:** `3ec4fbc4fdf706add5abf23ebfbc253ecb1ead08`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildManualOperationPayloadHash(payload)` as the public OperationState facade.
- [x] Replace all 9 cross-module calls across nine caller modules: FifoReplayCore, StockCore, ProductCatalog, OrderDomain, OrderWorkspace, OperationExecutor, HistoricalSupply, SupplyCorrectionRelations and SupplyCorrectionFifoPreview.
- [x] Preserve the implementation byte-for-byte: `JSON.stringify` property insertion order, SHA-256, UTF-8 input and lowercase hexadecimal output. No key sorting, canonicalization, payload rewriting or hash-algorithm change was introduced.
- [x] Preserve OperationExecutor's existing exclusion of `recorded_at` for manual stock movement before hashing.
- [x] Keep `di3BuildManualOperationPayloadHash_` as the private implementation and monkey-patch seam; the existing Order tests continue to replace it.
- [x] Add Core Foundation delegation coverage.
- [x] Update the FIFO fingerprint availability guard to inspect the public facade and identify OperationState as its owner.

Fresh AST totals: **446** cross-module private call edges, **147** helper targets, **37** caller files and **150** file pairs. Cumulative reduction from the original 1,754 baseline: **1,308** calls. AST confirms zero remaining cross-module calls to `di3BuildManualOperationPayloadHash_`; 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1973](https://github.com/brusvv/dots_inventory-/actions/runs/47605848831) — PASS.
- [Package Build #2487](https://github.com/brusvv/dots_inventory-/actions/runs/47605848791) — PASS.
- [Release Pipeline #2545](https://github.com/brusvv/dots_inventory-/actions/runs/47605848826) — PASS.
- AST artifact: `15969097256`; production candidate artifact: `15969137129`; installation ZIP artifact: `15968987311`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

## S5r — ProductsRepository public product-index API (2026-12-06)

**Verified source/test HEAD:** `6ace56b663d19587fc07d40a9ff5fb810d3b89b0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadProductsIndex()` as the public ProductsRepository facade; retain `di3LoadProductsIndex_()` as the private implementation.
- [x] Replace all 9 cross-module calls across six callers: PackVariants (2), StockCore (2), ProductCatalog (1), OrderDomain (1), OrderWorkspace (2) and WarehouseViews (1). Same-module private calls in ProductsRepository remain private.
- [x] Preserve the returned `{ byIdentity, byId }` maps, record fields, physical `row_number`, required-ID checks, duplicate detection and fresh table read on every invocation. No cache or altered refresh semantics introduced.
- [x] Add Core Foundation delegation coverage with the private loader monkey-patched; keep the private implementation as the test seam.

Fresh AST totals: **437** cross-module private call edges, **146** helper targets, **37** caller files and **147** file pairs. This is 9 fewer edges than S5q and a cumulative reduction of **1,317** from the original 1,754 baseline (**75.0%**). AST confirms zero remaining cross-module calls to `di3LoadProductsIndex_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1974](https://github.com/brusvv/dots_inventory-/actions/runs/47606184039) — PASS.
- [Package Build #2488](https://github.com/brusvv/dots_inventory-/actions/runs/47606184049) — PASS.
- [Release Pipeline #2546](https://github.com/brusvv/dots_inventory-/actions/runs/47606184036) — PASS.
- AST artifact: `15969651306`; production candidate artifact: `15969137800`; installation ZIP artifact: `15969297385`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

**Next candidate for audit:** `di3ExecutePreparedOperation_` (9 cross-module calls; OperationExecutor). Review its operation lifecycle, idempotency, lock ownership and existing test seams before deciding whether a public facade is appropriate.

## S5s — OperationExecutor public operation-execution API (2026-12-06)

**Verified source/test HEAD:** `6895c8f44e6676c112b1de16565012115b5caaca`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ExecutePreparedOperation(operationRecord)` as the public OperationExecutor facade; keep `di3ExecutePreparedOperation_()` as the private implementation and internal recovery/test seam.
- [x] Replace all 9 cross-module calls across six callers: StockCore (1), SupplyReceiving (1), OrderDomain (1), OrderWorkflow (2), SupplyFullEdit (2) and SupplyCorrectionOperation (2). The executor's own recovery loop continues to call its private implementation.
- [x] Preserve the full execution boundary unchanged: acquire ScriptLock, re-read durable operation and idempotency identities under lock, verify uniqueness, validate status, retry eligibility and payload integrity, journal attempts, commit only after handler success, and reconcile uncertain status-write acknowledgements without downgrading durable terminal states.
- [x] Add Core Foundation delegation coverage. Update the Supply Workspace UX source assertion to expect the public facade; retain Supply Correction execution-core tests that deliberately monkey-patch the private executor for internal recovery behavior.

Fresh AST totals: **428** cross-module private call edges, **145** helper targets, **37** caller files and **147** file pairs. This is 9 fewer edges than S5r and a cumulative reduction of **1,326** from the original 1,754 baseline (**75.6%**). AST confirms zero remaining cross-module calls to `di3ExecutePreparedOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1977](https://github.com/brusvv/dots_inventory-/actions/runs/47607752398) — PASS.
- [Package Build #2493](https://github.com/brusvv/dots_inventory-/actions/runs/47607752401) — PASS.
- [Release Pipeline #2551](https://github.com/brusvv/dots_inventory-/actions/runs/47607752391) — PASS.
- AST artifact: `15968859716`; production candidate artifact: `15969752266`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay or production deployment was performed.

**Next bounded candidate for audit:** `di3ApplySupplyCorrectionFifoOrderAliases_` (8 cross-module calls; owned by SupplyCorrectionFifoIntegration). Review its alias ordering, FIFO projection/replay invariants and test seams before exposing a public facade.

## S5t — SupplyCorrectionFifoIntegration public FIFO-order alias API (2026-12-06)

**Verified source/test HEAD:** `30f9cb0f2e8f2c4a4b77f559a5f912a2cf769b7b`; focused FIFO runner compatibility fix: `c637c7d5434ef9ec01977e2e7b9cd8b6e2f4455a`.

- [x] Add `di3ApplySupplyCorrectionFifoOrderAliases()` as the public SupplyCorrectionFifoIntegration facade; retain the private implementation.
- [x] Replace all 8 cross-module calls across three callers: StockCore (1), IncrementalFifo (6) and SupplyCorrectionFifoPreview (1). The same-module snapshot builder retains its private call.
- [x] Preserve the alias contract: follow replacement chains to the root movement, detect cycles, require the original root lot, clone rows rather than mutate persisted snapshots, and retain physical row/revaluation metadata.
- [x] Existing Supply Correction FIFO integration, preview and relation suites continue to cover replacement chains, immutable source rows, FIFO tie-break order and candidate projections. Add Core Foundation facade-delegation coverage.
- [x] Keep the focused FIFO runner isolated: it does not load the entire integration module; it provides a minimal public-facade adapter that delegates dynamically to the private helper so the established monkey-patch seam remains testable without pulling unrelated integration functions into the runner.

Fresh AST totals: **420** cross-module private call edges, **144** helper targets, **37** caller files and **147** file pairs. This is 8 fewer private cross-module edges than S5s and a cumulative reduction of **1,334** from the original 1,754 baseline (**76.1%**). AST confirms zero remaining cross-module calls to `di3ApplySupplyCorrectionFifoOrderAliases_`. All 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence:
- [Apps Script Quality Gates #1980](https://github.com/brusvv/dots_inventory-/actions/runs/47607992800) — PASS on runner-fix HEAD `c637c7d`.
- [Package Build #2495](https://github.com/brusvv/dots_inventory-/actions/runs/47607879438) — PASS on production-source HEAD `30f9cb0`; runner-only changes do not alter the production bundle.
- [Release Pipeline #2554](https://github.com/brusvv/dots_inventory-/actions/runs/47608073118) — PASS on documentation checkpoint `74a09a8`. The earlier #2553 failure was the focused runner's missing facade adapter; the runner fix resolved it.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3FindRowByColumnValue_` (8 cross-module calls; owned by SchemaRegistry). Review exact-match semantics, duplicate handling, row metadata and read/write boundaries before exposing a public facade.

## S5u — SchemaRegistry public column-value row lookup API (2026-12-06)

**Verified source/test HEAD:** `bdb96705b6800b787101e9b284afe489aa19203f`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value)` as the public SchemaRegistry facade; retain `di3FindRowByColumnValue_()` as the private implementation/test seam.
- [x] Replace all 8 cross-module calls across seven callers: StockCore (1), WarehouseManager (1), SupplyReceiving (1), OrderDomain (1), OrderWorkflow (1), SupplyFullEdit (1) and SupplyCorrectionOperation (2).
- [x] Preserve exact lookup semantics: zero-based column index, exact key delegated to the existing reader, first matching row returned as `{ row_number, values }`, and `null` on no match. The helper does not enforce uniqueness or reject duplicate matches; this migration intentionally does not change that behavior.
- [x] Keep the underlying `di3ReadRowByColumnValue_()` implementation and all same-module calls unchanged. Add Core Foundation delegation coverage; retain the existing private-helper monkey-patch in Supply Correction execution-core tests.

Fresh AST totals: **412** cross-module private call edges, **143** helper targets, **37** caller files and **145** file pairs. This is 8 fewer private cross-module edges than S5t and a cumulative reduction of **1,342** from the original 1,754 baseline (**76.5%**). AST confirms zero remaining cross-module calls to `di3FindRowByColumnValue_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1981](https://github.com/brusvv/dots_inventory-/actions/runs/47608288771) — PASS.
- [Package Build #2500](https://github.com/brusvv/dots_inventory-/actions/runs/47608288795) — PASS.
- [Release Pipeline #2556](https://github.com/brusvv/dots_inventory-/actions/runs/47608288778) — PASS.
- AST artifact: `15969852452`; production candidate artifact: `15969768029`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadRowByColumnValue_` (8 cross-module calls; owned by SchemaRegistry). Review its first-match semantics, missing-row behavior, row metadata and callers before exposing a public facade.

## S5v — Reuse public SchemaRegistry first-match row lookup (2026-12-06)

**Verified source/test HEAD:** `01590764063f912b4087b218e494cd34a4f8c18a`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Reuse the already-public `di3FindRowByColumnValue(sheetName, columnIndexZeroBased, value)` facade rather than introducing a duplicate public `ReadRow` API.
- [x] Replace all 8 cross-module calls to `di3ReadRowByColumnValue_()` across five caller modules: SupplyRepository (1), StockCore (3), SupplyDomain (1), OrderDomain (2) and OrderWorkflow (1).
- [x] Preserve the exact existing first-match behavior, zero-based column index, exact key comparison, `{ row_number, values }` record and `null` on a miss. The migration does not add duplicate rejection or change the reader's ordering.
- [x] Keep `di3ReadRowByColumnValue_()` and its same-module callers private. Update the Catalog/Supply source-contract assertion to verify the public facade; existing row-reader behavior tests remain unchanged.

Fresh AST totals: **404** cross-module private call edges, **142** helper targets, **36** caller files and **143** file pairs. This is 8 fewer private cross-module edges than S5u and a cumulative reduction of **1,350** from the original 1,754 baseline (**77.0%**). AST confirms zero remaining cross-module calls to `di3ReadRowByColumnValue_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1982](https://github.com/brusvv/dots_inventory-/actions/runs/47608446155) — PASS.
- [Package Build #2502](https://github.com/brusvv/dots_inventory-/actions/runs/47608446254) — PASS.
- [Release Pipeline #2558](https://github.com/brusvv/dots_inventory-/actions/runs/47608446164) — PASS.
- AST artifact: `15970136364`; production candidate artifact: `15970570777`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetOperationInitiatorActor_` (8 cross-module calls; owned by OperationExecutor). Review actor fallback order, operation-row input contract and audit attribution behavior before exposing a public facade.

## S5w — OperationExecutor public operation-initiator identity API (2026-12-06)

**Verified source/test HEAD:** `53c10507e9658a61d4667c038ec752e1b06a56cf`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOperationInitiatorActor(operationId)` as the public OperationExecutor facade; keep `di3GetOperationInitiatorActor_()` as the private implementation and monkey-patch seam.
- [x] Replace all 8 cross-module calls across five callers: StockCore (1), SupplyReceiving (2), OrderDomain (1), OrderWorkflow (3) and SupplyCorrectionExecutionCore (1).
- [x] Preserve audit attribution exactly: a missing operation ID uses the current actor; an operation ID with no matching Operations row returns blank; a persisted blank initiator remains blank; otherwise the immutable initiator in Operations column 11 is returned. Recovery executor identity is never substituted for an operation's original actor.
- [x] Add Core Foundation delegation coverage. Update System Safety UX source-contract assertions to the public API; retain tests that directly exercise and monkey-patch the private resolver.

Fresh AST totals: **396** cross-module private call edges, **141** helper targets, **36** caller files and **142** file pairs. This is 8 fewer private cross-module edges than S5v and a cumulative reduction of **1,358** from the original 1,754 baseline (**77.4%**). AST confirms zero remaining cross-module calls to `di3GetOperationInitiatorActor_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1983](https://github.com/brusvv/dots_inventory-/actions/runs/47608624479) — PASS.
- [Package Build #2504](https://github.com/brusvv/dots_inventory-/actions/runs/47608624380) — PASS.
- [Release Pipeline #2560](https://github.com/brusvv/dots_inventory-/actions/runs/47608624381) — PASS.
- AST artifact: `15970551554`; production candidate artifact: `15970072532`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetOrderById_` (8 cross-module calls; owned by OrderDomain). Review lookup behavior, row identity, missing-order handling and caller expectations before exposing a public facade.

## S5x — OrderDomain public order-by-ID API (2026-12-06)

**Verified source/test HEAD:** `f0f08e3bdf4b33364cd4bde0015bfdcd690f56a3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOrderById(orderId)` as the public OrderDomain facade; keep `di3GetOrderById_()` as the private implementation.
- [x] Replace all 8 cross-module calls in OrderWorkflow with the public API. Same-module OrderDomain helpers and the distinct order-number lookup remain unchanged.
- [x] Preserve the returned order object exactly: schema-header mapping, physical `row_number`, and `null` when the ID is absent. The underlying first-match lookup behavior is unchanged.
- [x] Add Core Foundation delegation coverage; no existing test monkey-patches or source-contract assertions required changes.

Fresh AST totals: **388** cross-module private call edges, **140** helper targets, **36** caller files and **142** file pairs. This is 8 fewer private cross-module edges than S5w and a cumulative reduction of **1,366** from the original 1,754 baseline (**77.9%**). AST confirms zero remaining cross-module calls to `di3GetOrderById_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1984](https://github.com/brusvv/dots_inventory-/actions/runs/47608765848) — PASS.
- [Package Build #2506](https://github.com/brusvv/dots_inventory-/actions/runs/47608765875) — PASS.
- [Release Pipeline #2562](https://github.com/brusvv/dots_inventory-/actions/runs/47608765922) — PASS.
- AST artifact: `15970302290`; production candidate artifact: `15970830961`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetSupplyReceiptOperation_` (8 cross-module calls; owned by SupplyReceiving). Review idempotency-key construction, lookup uniqueness expectations and operation-status handling before exposing a public facade.

## S5y — SupplyReceiving public receipt-operation lookup API (2026-12-06)

**Verified source/test HEAD:** `35913e661d6280184f5d88daf71f2f105b41ceb3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyReceiptOperation(supplyId)` as the public SupplyReceiving facade; retain `di3GetSupplyReceiptOperation_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across four callers: HistoricalSupply (3), SupplyFullEdit (3), SupplyCorrection (1) and SupplyCorrectionOperation (1).
- [x] Preserve the stable `SUPPLY_RECEIVE:` + supply ID idempotency key and the existing first-match lookup in Operations. No status filtering, uniqueness check or duplicate handling was added.
- [x] Keep same-module calls inside SupplyReceiving private. Preserve tests that monkey-patch the private lookup in SupplyFullEdit and Supply Correction execution-core suites; the Historical Supply source assertion continues to verify the private call used internally by the owner module.
- [x] Add Core Foundation delegation coverage and update the cross-module Historical Supply call-site contract to the public API.

Fresh AST totals: **380** cross-module private call edges, **139** helper targets, **36** caller files and **140** file pairs. This is 8 fewer private cross-module edges than S5x and a cumulative reduction of **1,374** from the original 1,754 baseline (**78.3%**). AST confirms zero remaining cross-module calls to `di3GetSupplyReceiptOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1986](https://github.com/brusvv/dots_inventory-/actions/runs/47609014415) — PASS.
- [Package Build #2509](https://github.com/brusvv/dots_inventory-/actions/runs/47609014409) — PASS.
- [Release Pipeline #2565](https://github.com/brusvv/dots_inventory-/actions/runs/47609014440) — PASS.
- AST artifact: `15970202126`; production candidate artifact: `15969878241`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3LoadPackVariantIndex_` (8 cross-module calls; owned by PackVariants). Review its identity maps, duplicate/invalid-row handling, fresh-read behavior and callers before exposing a public facade.

## S5z — PackVariants public lookup-index API (2026-12-06)

**Verified source/test HEAD:** `4b5fd5d3df3c8bee96f6760a6ce5b0c5dee0a868`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadPackVariantIndex()` as the public PackVariants facade; retain `di3LoadPackVariantIndex_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across five callers: ProductCatalog (1), SupplyDomain (1), SupplyReceiving (2), SupplyCorrectionOperation (2) and SupplyCorrectionPackVariantProjection (2). Same-module PackVariants calls remain private.
- [x] Preserve the returned `{ byProductAndUnits, byId }` maps, schema-derived record fields, physical `row_number`, missing-ID rejection, duplicate product/units-pair rejection and duplicate pack-variant-ID rejection. No caching or altered fresh-read behavior.
- [x] Add Core Foundation delegation coverage; retain existing tests in Catalog/Supply and Supply Correction PackVariant suites that monkey-patch the private loader.

Fresh AST totals: **372** cross-module private call edges, **138** helper targets, **35** caller files and **137** file pairs. This is 8 fewer private cross-module edges than S5y and a cumulative reduction of **1,382** from the original 1,754 baseline (**78.8%**). AST confirms zero remaining cross-module calls to `di3LoadPackVariantIndex_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1987](https://github.com/brusvv/dots_inventory-/actions/runs/47609173335) — PASS.
- [Package Build #2511](https://github.com/brusvv/dots_inventory-/actions/runs/47609173377) — PASS.
- [Release Pipeline #2567](https://github.com/brusvv/dots_inventory-/actions/runs/47609173385) — PASS.
- AST artifact: `15970707318`; production candidate artifact: `15970233510`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ParseSupplyCalendarDate_` (8 cross-module calls; owned by SupplyDomain). Review accepted input formats, timezone/date-only handling, invalid-date behavior and callers before exposing a public facade.

## S6a — SupplyDomain public calendar-date parser API (2026-12-06)

**Verified source/test HEAD:** `ee3b06c766095fa1e69e6b84849b45da5c7a4995`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ParseSupplyCalendarDate(value, fieldName)` as the public SupplyDomain facade; keep `di3ParseSupplyCalendarDate_()` as the private implementation and same-module helper.
- [x] Replace all 8 cross-module calls across three callers: SupplyReceiving (1), HistoricalSupply (2) and SupplyFullEdit (5). Same-module planning-date validation remains private.
- [x] Preserve accepted inputs and behavior: blank/null/undefined → `null`; valid Date objects → local calendar date at noon; strings accept `ДД.ММ.ГГГГ`, `ДД/ММ/ГГГГ` and `ГГГГ-ММ-ДД`; invalid calendar dates, malformed strings and numeric/other inputs keep their existing errors.
- [x] Preserve the current local-timezone calendar interpretation and date-only noon normalization; no timezone conversion or date arithmetic was introduced. Add Core Foundation delegation coverage.

Fresh AST totals: **364** cross-module private call edges, **137** helper targets, **35** caller files and **137** file pairs. This is 8 fewer private cross-module edges than S5z and a cumulative reduction of **1,390** from the original 1,754 baseline (**79.2%**). AST confirms zero remaining cross-module calls to `di3ParseSupplyCalendarDate_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1988](https://github.com/brusvv/dots_inventory-/actions/runs/47609361022) — PASS.
- [Package Build #2513](https://github.com/brusvv/dots_inventory-/actions/runs/47609360979) — PASS.
- [Release Pipeline #2569](https://github.com/brusvv/dots_inventory-/actions/runs/47609360946) — PASS.
- AST artifact: `15970656875`; production candidate artifact: `15970202646`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ParseSupplyEffectiveDate_` (8 cross-module calls; owned by SupplyDomain). Review date-time parsing, timezone configuration, accepted clock formats and effective-date validation before exposing a public facade.

## S6b — SupplyReceiving public effective date/time parser API (2026-12-06)

**Verified source/test HEAD:** `c707c9a3659f564c6c5ecf9729ef265637c80387`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ParseSupplyEffectiveDate(value, fallback)` as the public SupplyReceiving facade; retain `di3ParseSupplyEffectiveDate_()` as the private implementation and same-module helper.
- [x] Replace all 8 cross-module calls across three callers: OrderWorkflow (2), HistoricalSupply (3) and SupplyFullEdit (3). Same-module SupplyReceiving calls remain private.
- [x] Preserve fallback behavior: blank/null input clones a valid Date fallback or parses a valid non-null fallback; otherwise it throws the existing missing-date error. Date input is cloned without mutation.
- [x] Preserve accepted parsing behavior: Russian `ДД.ММ.ГГГГ` / `ДД/ММ/ГГГГ` with optional `HH:mm[:ss]`; other strings continue through the existing JavaScript Date parser. Keep validation of calendar day and time bounds, local timezone interpretation and all existing error messages.
- [x] Add Core Foundation delegation coverage. Existing SupplyReceiving tests continue to exercise the private parser directly for valid values, invalid dates/times and missing-date behavior.

Fresh AST totals: **356** cross-module private call edges, **136** helper targets, **35** caller files and **135** file pairs. This is 8 fewer private cross-module edges than S6a and a cumulative reduction of **1,398** from the original 1,754 baseline (**79.7%**). AST confirms zero remaining cross-module calls to `di3ParseSupplyEffectiveDate_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1989](https://github.com/brusvv/dots_inventory-/actions/runs/47609524674) — PASS.
- [Package Build #2515](https://github.com/brusvv/dots_inventory-/actions/runs/47609524704) — PASS.
- [Release Pipeline #2571](https://github.com/brusvv/dots_inventory-/actions/runs/47609524675) — PASS.
- AST artifact: `15969873917`; production candidate artifact: `15970612214`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RecoverPreparedOperations_` (8 cross-module calls; owned by OperationExecutor). Review operation-type filtering, recovery eligibility, retry/lock boundaries and failure isolation before exposing a public facade.

## S6c — OperationExecutor public prepared-operation recovery API (2026-12-06)

**Verified source/test HEAD:** `0ea4ed9e6dfc2c3ba6cf9e62a57d2c2be4434602`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RecoverPreparedOperations(operationTypes)` as the public OperationExecutor facade; retain `di3RecoverPreparedOperations_()` as the private implementation and test seam.
- [x] Replace all 8 cross-module calls across four callers: StockCore (1), SupplyReceiving (1), OrderWorkflow (1) and OperationRecoveryCoordinator (5).
- [x] Preserve the lock boundary and recovery sequence: resolve stale attempts first, read the durable Operations journal, compute duplicate operation/idempotency identities, filter only requested operation types and pending statuses, defer operations with non-stale incomplete attempts, execute eligible records, isolate per-operation failures into the result list, and return the same recovered count and stale-attempt report.
- [x] Preserve nested caller lock behavior and per-operation execution through the private executor. Add Core Foundation delegation coverage; update the System Safety UX source assertion to the public API; retain tests that directly exercise the private recovery implementation.

Fresh AST totals: **348** cross-module private call edges, **135** helper targets, **35** caller files and **135** file pairs. This is 8 fewer private cross-module edges than S6b and a cumulative reduction of **1,406** from the original 1,754 baseline (**80.2%**). AST confirms zero remaining cross-module calls to `di3RecoverPreparedOperations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1990](https://github.com/brusvv/dots_inventory-/actions/runs/47609710553) — PASS.
- [Package Build #2517](https://github.com/brusvv/dots_inventory-/actions/runs/47609710519) — PASS.
- [Release Pipeline #2573](https://github.com/brusvv/dots_inventory-/actions/runs/47609710563) — PASS.
- AST artifact: `15970448723`; production candidate artifact: `15970199615`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionEffectiveFifoSnapshot_` (7 cross-module calls; owned by SupplyCorrectionFifoIntegration). Review its source/effective movement overlays, lot selection, row metadata and replacement-chain behavior before exposing a public facade.

## S6d — SupplyCorrectionFifoIntegration public effective FIFO snapshot API (2026-12-06)

**Verified source/test HEAD:** `7ef5b4779b8e615ac719b4d804323d016f62eb98`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionEffectiveFifoSnapshot(ledgerRows, detailRows, lotRows, effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private snapshot builder.
- [x] Replace all 7 cross-module calls in IncrementalFifo and update the optional-module availability guard to check the public facade.
- [x] Preserve the correction-aware immutable snapshot contract: unique movement identities, source/replacement receipt ownership and timestamp checks, superseded movement filtering, detail filtering, lot-to-ledger validation, physical `_di3RowNumber` retention, FIFO order aliases, return-lot valuation overlays, and fail-closed inbound/lot consistency checks. Persisted source rows remain untouched.
- [x] Add Core Foundation delegation coverage. Keep the focused FIFO runner isolated by adding a minimal facade adapter that dynamically delegates to the private helper; existing tests that monkey-patch the private snapshot builder continue to work without loading the entire integration module. Keep integration tests that call the private helper directly unchanged.

Fresh AST totals: **341** cross-module private call edges, **134** helper targets, **35** caller files and **135** file pairs. This is 7 fewer private cross-module edges than S6c and a cumulative reduction of **1,413** from the original 1,754 baseline (**80.6%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyCorrectionEffectiveFifoSnapshot_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1991](https://github.com/brusvv/dots_inventory-/actions/runs/47609902245) — PASS.
- [Package Build #2519](https://github.com/brusvv/dots_inventory-/actions/runs/47609902181) — PASS.
- [Release Pipeline #2575](https://github.com/brusvv/dots_inventory-/actions/runs/47609902177) — PASS.
- AST artifact: `15970289775`; production candidate artifact: `15970593953`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetSupplyItems_` (7 cross-module calls; owned by SupplyDomain). Review sheet-row projection, item ordering, row metadata and callers before exposing a public facade.

## S6e — SupplyDomain public ordered supply-items API (2026-12-06)

**Verified source/test HEAD:** `d5626bb57c26dfba5e3136bf53c69d04cd3f35bd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetSupplyItems(supplyId)` as the public SupplyDomain facade; retain `di3GetSupplyItems_()` as the private implementation and test seam.
- [x] Replace all 7 cross-module calls across four callers: SupplyReceiving (1), SupplyFullEdit (3), SupplyCorrection (1) and SupplyCorrectionOperation (2). Same-module SupplyDomain calls remain private.
- [x] Preserve the table read by `supply_id`, schema-header mapping, physical `row_number`, ascending `line_no` sort, empty-array behavior and fresh-read semantics. No row filtering, caching or mutation was introduced.
- [x] Add Core Foundation delegation coverage; retain SupplyFullEdit tests that monkey-patch the private loader.

Fresh AST totals: **334** cross-module private call edges, **133** helper targets, **35** caller files and **134** file pairs. This is 7 fewer private cross-module edges than S6d and a cumulative reduction of **1,420** from the original 1,754 baseline (**81.0%**). AST confirms zero remaining cross-module calls to `di3GetSupplyItems_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1992](https://github.com/brusvv/dots_inventory-/actions/runs/47610087342) — PASS.
- [Package Build #2521](https://github.com/brusvv/dots_inventory-/actions/runs/47610087346) — PASS.
- [Release Pipeline #2577](https://github.com/brusvv/dots_inventory-/actions/runs/47610087381) — PASS.
- AST artifact: `15971096018`; production candidate artifact: `15970459417`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadSupplyStageDateTime_` (7 cross-module calls; owned by SupplyDomain). Review date/time cell reads, optional-empty behavior, label-specific validation, configured timezone handling and caller side effects before exposing a public facade.

## S6f — SupplyDomain public supply-stage date/time cell reader API (2026-12-06)

**Verified source/test HEAD:** `3acc316b9e1cc4f41836cc45daab1cd9cb866429`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadSupplyStageDateTime(sheet, dateCell, label, optional)` as the public SupplyDomain facade; retain `di3ReadSupplyStageDateTime_()` as the private implementation.
- [x] Replace all 7 cross-module calls across three callers: SupplyReceiving (1), HistoricalSupply (3) and SupplyFullEdit (3).
- [x] Preserve read behavior: default to the supply form sheet when no sheet is supplied; read the date cell value and matching H-row display value; return `null` only when both are blank and `optional === true`; otherwise delegate to the existing effective date/time builder with the same label.
- [x] Keep the helper read-only; no sheet writes, timezone conversion, validation changes or new fallback behavior. Add Core Foundation delegation coverage and update Supply Workspace UX source assertions to the public API while retaining the private helper implementation assertion.

Fresh AST totals: **327** cross-module private call edges, **132** helper targets, **35** caller files and **134** file pairs. This is 7 fewer private cross-module edges than S6e and a cumulative reduction of **1,427** from the original 1,754 baseline (**81.3%**). AST confirms zero remaining cross-module calls to `di3ReadSupplyStageDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1993](https://github.com/brusvv/dots_inventory-/actions/runs/47610284973) — PASS.
- [Package Build #2523](https://github.com/brusvv/dots_inventory-/actions/runs/47610284981) — PASS.
- [Release Pipeline #2579](https://github.com/brusvv/dots_inventory-/actions/runs/47610284966) — PASS.
- AST artifact: `15970976160`; production candidate artifact: `15970638265`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RebuildFifoAllocations_` (7 cross-module calls; owned by IncrementalFifo). Review lock ownership, rebuild scope, cache invalidation, lot remaining quantities, allocation ordering and rollback/error behavior before exposing a public facade.

## S6g — IncrementalFifo public FIFO rebuild API with caller-owned lock contract (2026-12-06)

**Verified source/test HEAD:** `99b097930a6967fbbadf83054e08a44c68db7fea`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RebuildFifoAllocations(reason, affectedProductIds, options)` as the public IncrementalFifo facade; retain `di3RebuildFifoAllocations_()` as the private implementation.
- [x] Replace all 7 cross-module calls across six callers: StockCore (1), SupplyReceiving (1), OrderWorkflow (2), FifoRebuildWorkspace (1), MoneyMigration (1) and SupplyCorrectionOperation (1).
- [x] Preserve the caller-owned ScriptLock contract: the facade deliberately does **not** acquire another lock. All existing call paths already execute under the operation executor's lock or an explicit `di3WithLock` boundary; no locking, retry or re-entrancy behavior changed.
- [x] Preserve incremental/full replay selection, pending operation-backed run checks, correction-map fingerprint invalidation, ledger sequence cursor logic, immutable effective snapshot construction, F-06 archive/replace protocol, recovery of incomplete replay runs, allocation/lot cache updates and result shape.
- [x] Add Core Foundation delegation coverage. Existing source-contract tests that assert no direct rebuild in UI preview/full-edit paths remain unchanged.

Fresh AST totals: **320** cross-module private call edges, **131** helper targets, **35** caller files and **133** file pairs. This is 7 fewer private cross-module edges than S6f and a cumulative reduction of **1,434** from the original 1,754 baseline (**81.8%**). AST confirms zero remaining cross-module calls to `di3RebuildFifoAllocations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1994](https://github.com/brusvv/dots_inventory-/actions/runs/47610578164) — PASS.
- [Package Build #2525](https://github.com/brusvv/dots_inventory-/actions/runs/47610578202) — PASS.
- [Release Pipeline #2581](https://github.com/brusvv/dots_inventory-/actions/runs/47610578309) — PASS.
- AST artifact: `15971136787`; production candidate artifact: `15971470689`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RefreshSupplyDatePanel_` (7 cross-module calls; owned by SupplyDomain). Review sheet write ranges, draft-value preservation, stage-specific editability, historical/full-edit mode interactions and no-sheet behavior before exposing a public facade.

## S6h — SupplyDomain public supply date-panel refresh API (2026-12-06)

**Verified source/test HEAD:** `12759c2925420ace1eb3c75bb343f093d39cf890`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshSupplyDatePanel(supply, options)` as the public SupplyDomain facade; retain `di3RefreshSupplyDatePanel_()` as the private implementation and same-module helper.
- [x] Replace all 7 cross-module calls across three callers: SupplyReceiving (3), SupplyFormLifecycle (1) and HistoricalSupply (3). Same-module SupplyDomain draft-save calls remain private.
- [x] Preserve the complete sheet projection behavior: missing-sheet result, standard/historical/full-edit mode detection, saved-date restoration, pending-input preservation, clearing stale validations before restoring values, G4 system timestamp, G5:G7 date values, H5:H7 time values, stage-specific validation/notes/colors, and the returned mode/next-input metadata.
- [x] Add Core Foundation delegation coverage. Update the SupplyReceiving source assertion to the public API; retain tests that inspect the private helper implementation and same-module call path.

Fresh AST totals: **313** cross-module private call edges, **130** helper targets, **35** caller files and **133** file pairs. This is 7 fewer private cross-module edges than S6g and a cumulative reduction of **1,441** from the original 1,754 baseline (**82.1%**). AST confirms zero remaining cross-module calls to `di3RefreshSupplyDatePanel_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1995](https://github.com/brusvv/dots_inventory-/actions/runs/47610791126) — PASS.
- [Package Build #2527](https://github.com/brusvv/dots_inventory-/actions/runs/47610791156) — PASS.
- [Release Pipeline #2583](https://github.com/brusvv/dots_inventory-/actions/runs/47610791179) — PASS.
- AST artifact: `15971580464`; production candidate artifact: `15970972029`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOperationPayloadHash_` (6 cross-module calls; owned by OperationExecutor). Review its relationship to the generic CryptoServices JSON/SHA-256 helper, payload-shape constraints, hash stability and test monkey-patches before deciding whether to expose or consolidate it.

## S6i — OperationExecutor public operation-type-aware payload hash API (2026-12-06)

**Verified source/test HEAD:** `d65e938ca34d4beba0fb7f6b910a01516e10df6e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildOperationPayloadHash(operationType, payload)` as the public OperationExecutor facade; retain `di3BuildOperationPayloadHash_()` as the private implementation and monkey-patch seam.
- [x] Replace all 6 cross-module calls across four callers: SupplyFullEdit (1), SupplyCorrection (1), SupplyCorrectionFifoIntegration (1) and SupplyCorrectionOperation (3).
- [x] Preserve operation-type-aware hashing: only `MANUAL_STOCK_MOVEMENT` clones the payload and removes `recorded_at`; all other operation types hash the supplied payload unchanged. The resulting fingerprint still delegates to the existing public OperationState manual-payload hash API.
- [x] Add Core Foundation delegation coverage; retain Supply Correction FIFO integration and execution-core tests that monkey-patch the private hash helper.
- [x] Keep the separate generic `di3Sha256JsonHex_()` CryptoServices implementation unchanged. The possible duplicate low-level SHA-256 implementation remains a separate consolidation decision; this facade migration does not claim global hash centralization.

Fresh AST totals: **307** cross-module private call edges, **129** helper targets, **35** caller files and **131** file pairs. This is 6 fewer private cross-module edges than S6h and a cumulative reduction of **1,447** from the original 1,754 baseline (**82.5%**). AST confirms zero remaining cross-module calls to `di3BuildOperationPayloadHash_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1996](https://github.com/brusvv/dots_inventory-/actions/runs/47611067224) — PASS.
- [Package Build #2529](https://github.com/brusvv/dots_inventory-/actions/runs/47611067205) — PASS.
- [Release Pipeline #2585](https://github.com/brusvv/dots_inventory-/actions/runs/47611067194) — PASS.
- AST artifact: `15971086922`; production candidate artifact: `15970654404`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3FindSupplyByNumber_` (6 cross-module calls; owned by SupplyRepository). Review normalization, exact/partial matching, duplicate handling, physical row metadata and callers before exposing a public facade.

## S6j — SupplyDomain public supply-number lookup API (2026-12-06)

**Verified source/test HEAD:** `5e7b5c05891dda389e5bfcbc0febf36b86520d60`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindSupplyByNumber(supplyNumber)` as the public SupplyDomain facade; retain `di3FindSupplyByNumber_()` as the private implementation and same-module helper.
- [x] Replace all 6 cross-module calls across SupplyReceiving (3), SupplyFormLifecycle (1) and SupplyFullEdit (2). Same-module implementation details remain private.
- [x] Preserve exact lookup semantics: pass the supplied key unchanged to the private helper; the helper stringifies it using the existing `String(supplyNumber || "")` rule, performs the existing first-match lookup in `V3_Supplies` by column 1, returns `null` if missing, maps the row through the existing schema, and preserves physical `row_number`. No implicit trim, duplicate detection or new normalization was introduced.
- [x] Add Core Foundation delegation coverage asserting that the exact input value, including surrounding whitespace, reaches the private implementation.

Fresh AST totals: **301** cross-module private call edges, **128** helper targets, **35** caller files and **131** file pairs. This is 6 fewer private cross-module edges than S6i and a cumulative reduction of **1,453** from the original 1,754 baseline (**82.8%**). AST confirms zero remaining cross-module calls to `di3FindSupplyByNumber_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1997](https://github.com/brusvv/dots_inventory-/actions/runs/47615363270) — PASS.
- [Package Build #2531](https://github.com/brusvv/dots_inventory-/actions/runs/47615363318) — PASS.
- [Release Pipeline #2587](https://github.com/brusvv/dots_inventory-/actions/runs/47615363248) — PASS.
- AST artifact: `15972579940`; production candidate artifact: `15973460953`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetPendingStockOperations_` (6 cross-module calls; owned by OperationState). Review status filtering, operation ordering, journal read semantics and callers before exposing a public facade.

## S6k — OperationState public pending-stock-operation projection API (2026-12-06)

**Verified source/test HEAD:** `cfab626da64a0fe84f476690a84745583b94222b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetPendingStockOperations()` as the public OperationState facade; retain `di3GetPendingStockOperations_()` as the private implementation. The same-module fail-closed assertion continues to call the private helper.
- [x] Replace all 6 cross-module calls across StockCore (2), WarehouseViews (2), IncrementalFifo (1) and BackupRestore (1).
- [x] Preserve the existing fixed operation-type allowlist, TextFinder status selection (`PREPARED`, `RETRYABLE`, `QUARANTINED`), sheet-order projection and returned fields. No sorting, status expansion, caching or filtering changes were introduced.
- [x] Add Core Foundation delegation coverage and update the Warehouse Dashboard source-contract assertion to the public API.

Fresh AST totals: **295** cross-module private call edges, **127** helper targets, **35** caller files and **127** file pairs. This is 6 fewer private cross-module edges than S6j and a cumulative reduction of **1,459** from the original 1,754 baseline (**83.2%**). AST confirms zero remaining cross-module calls to `di3GetPendingStockOperations_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1998](https://github.com/brusvv/dots_inventory-/actions/runs/47615564772) — PASS.
- [Package Build #2533](https://github.com/brusvv/dots_inventory-/actions/runs/47615564738) — PASS.
- [Release Pipeline #2589](https://github.com/brusvv/dots_inventory-/actions/runs/47615564725) — PASS.
- AST artifact: `15972764519`; production candidate artifact: `15973103144`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3GetTargetGrossMargin_` (6 cross-module calls; owned by SettingsRepository). Review settings fallback, parsing/validation, effective default and callers before exposing a public facade.

## S6l — SettingsRepository public target gross-margin API (2026-12-06)

**Verified source/test HEAD:** `0b8c7c0b2444ea8f47e4dbd7d223caea68cfd148`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetTargetGrossMargin()` as the public SettingsRepository facade; retain `di3GetTargetGrossMargin_()` as the private implementation.
- [x] Replace all 6 cross-module calls across StockCore (1), ProductCatalog (1) and WarehouseViews (4). Update ProductCatalog's optional-dependency guard to check the public facade; keep the existing 0.30 fallback when the facade is unavailable.
- [x] Preserve settings precedence and validation: a non-empty Settings value is parsed and invalid configured values throw; otherwise the legacy `Склад!B10` fallback is used, with the existing default margin for absent/invalid legacy values. No migration or settings writes were introduced.
- [x] Add Core Foundation delegation coverage. Retain the System Safety UX assertion against the private owner implementation because that test verifies its Settings repository and legacy fallback responsibilities.

Fresh AST totals: **289** cross-module private call edges, **126** helper targets, **35** caller files and **125** file pairs. This is 6 fewer private cross-module edges than S6k and a cumulative reduction of **1,465** from the original 1,754 baseline (**83.5%**). AST confirms zero remaining cross-module calls to `di3GetTargetGrossMargin_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #1999](https://github.com/brusvv/dots_inventory-/actions/runs/47615721712) — PASS.
- [Package Build #2535](https://github.com/brusvv/dots_inventory-/actions/runs/47615721734) — PASS.
- [Release Pipeline #2591](https://github.com/brusvv/dots_inventory-/actions/runs/47615721718) — PASS.
- AST artifact: `15973775459`; production candidate artifact: `15973471577`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3NormalizeDiameter_` (6 cross-module calls; owned by ProductCatalog). Review accepted numeric/string formats, decimal separator and text preservation before exposing a public facade.

## S6m — ProductIdentity public diameter normalization API (2026-12-06)

**Verified source/test HEAD:** `498cdd8351202bd2e5e9074334dc56898f5c94c9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeDiameter(value, displayValue)` as the public ProductIdentity facade; retain `di3NormalizeDiameter_()` as the private implementation and same-module helper for identity-key and product-label construction.
- [x] Replace all 6 cross-module calls across ProductsRepository (1), StockCore (1), ProductCatalog (3) and ProductCatalogEntrypoints (1).
- [x] Preserve date-coercion detection, display-value precedence, text normalization, comma-to-dot conversion, optional `мм` suffix removal, numeric rounding to four decimal places and nonnumeric identity-part normalization. The return shape remains `{ value, invalidDate }`; invalid date-like inputs still return an empty value with `invalidDate: true`.
- [x] Add Core Foundation delegation coverage asserting both inputs pass through unchanged. Existing tests that exercise the private normalizer directly remain valid.

Fresh AST totals: **283** cross-module private call edges, **125** helper targets, **35** caller files and **125** file pairs. This is 6 fewer private cross-module edges than S6l and a cumulative reduction of **1,471** from the original 1,754 baseline (**83.9%**). AST confirms zero remaining cross-module calls to `di3NormalizeDiameter_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2000](https://github.com/brusvv/dots_inventory-/actions/runs/47615948167) — PASS.
- [Package Build #2537](https://github.com/brusvv/dots_inventory-/actions/runs/47615948164) — PASS.
- [Release Pipeline #2593](https://github.com/brusvv/dots_inventory-/actions/runs/47615948203) — PASS.
- AST artifact: `15973128745`; production candidate artifact: `15972984530`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3RegisterPreparedOperation_` (6 cross-module calls; owned by OperationExecutor). This is a write-critical idempotency boundary: review immutable payload verification, duplicate-key behavior, durable payload-before-PREPARED ordering, read-back confirmation and test monkey-patches before exposing a public facade.

## S6n — OperationExecutor public prepared-operation registration API (2026-12-06)

**Verified source/test HEAD:** `f6802b1c3661587ce31887720644e1ca23b36f33`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RegisterPreparedOperation(spec)` as the public OperationExecutor facade; retain `di3RegisterPreparedOperation_()` as the private implementation and owner-local test seam.
- [x] Replace all 6 cross-module calls across StockCore, SupplyReceiving, OrderDomain, OrderWorkflow, SupplyFullEdit and SupplyCorrectionOperation.
- [x] Preserve the idempotency boundary exactly: required key/type/document fields, object payload requirement, optional hash-payload source, duplicate-key rejection, operation/document identity checks, payload-hash match, immutable-payload read-back, payload-before-PREPARED write order, row read-back verification and existing operation-record return shape.
- [x] Keep direct private-helper tests in Supply Correction execution-core coverage unchanged; add Core Foundation delegation coverage for exact spec identity and return passthrough.

Fresh AST totals: **277** cross-module private call edges, **124** helper targets, **35** caller files and **120** file pairs. This is 6 fewer private cross-module edges than S6m and a cumulative reduction of **1,477** from the original 1,754 baseline (**84.2%**). AST confirms zero remaining cross-module calls to `di3RegisterPreparedOperation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2001](https://github.com/brusvv/dots_inventory-/actions/runs/47616152095) — PASS.
- [Package Build #2539](https://github.com/brusvv/dots_inventory-/actions/runs/47616152013) — PASS.
- [Release Pipeline #2595](https://github.com/brusvv/dots_inventory-/actions/runs/47616152057) — PASS.
- AST artifact: `15973382644`; production candidate artifact: `15973756306`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3SetOperationStatus_` (6 cross-module calls; owned by OperationState). Review status-envelope fields, read-modify-write semantics, read-back confirmation, error propagation and caller expectations before exposing a public facade.

## S6o — OperationState public verified status-envelope writer API (2026-12-06)

**Verified source/test HEAD:** `ab7516a1daff72d4b5a328ca4f5851a3f4bc24a0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SetOperationStatus(operationRowNumber, status, committedAt, errorText)` as the public OperationState facade; retain `di3SetOperationStatus_()` as the private implementation.
- [x] Replace all 6 cross-module calls in OperationExecutor. Owner-local OperationState code and test harnesses that deliberately capture/monkey-patch the private helper remain unchanged; the facade dynamically delegates to the private implementation so those seams continue to work.
- [x] Preserve row-number validation, the single status-envelope read-modify-write, retention of payload hash/started_at/actor fields, committedAt/error placement, complete read-back comparison (including Date normalization), and existing failure propagation. No status transition policy or lock semantics were changed.
- [x] Add Core Foundation delegation coverage asserting all four arguments and return passthrough.

Fresh AST totals: **271** cross-module private call edges, **123** helper targets, **35** caller files and **119** file pairs. This is 6 fewer private cross-module edges than S6n and a cumulative reduction of **1,483** from the original 1,754 baseline (**84.5%**). AST confirms zero remaining cross-module calls to `di3SetOperationStatus_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2002](https://github.com/brusvv/dots_inventory-/actions/runs/47616325984) — PASS.
- [Package Build #2541](https://github.com/brusvv/dots_inventory-/actions/runs/47616325897) — PASS.
- [Release Pipeline #2597](https://github.com/brusvv/dots_inventory-/actions/runs/47616325918) — PASS.
- AST artifact: `15973233227`; production candidate artifact: `15974080168`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3AssertSupplyCorrectionFifoProjectionCurrent_` (5 cross-module calls; owned by SupplyCorrectionFifoPreview). Review snapshot version/hash comparison, stale-projection failure semantics and callers before exposing a public facade.

## S6p — SupplyCorrectionFifoIntegration public FIFO projection consistency guard (2026-12-06)

**Verified source/test HEAD:** `6c43c45405b54cb242820c533390a58ebb353069`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertSupplyCorrectionFifoProjectionCurrent(effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private guard implementation and direct private-helper tests.
- [x] Replace all 5 cross-module calls in StockCore.
- [x] Preserve backward compatibility for empty relation maps, the existing fingerprint read from AppMeta, exact fingerprint comparison and fail-closed error when correction relations exist but the FIFO projection has not been rebuilt. No projection rebuild or mutation is performed by this guard.
- [x] Add Core Foundation delegation coverage for the exact effective-map object and boolean result.

Fresh AST totals: **266** cross-module private call edges, **122** helper targets, **35** caller files and **119** file pairs. This is 5 fewer private cross-module edges than S6o and a cumulative reduction of **1,488** from the original 1,754 baseline (**84.8%**). AST confirms zero remaining cross-module calls to `di3AssertSupplyCorrectionFifoProjectionCurrent_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2003](https://github.com/brusvv/dots_inventory-/actions/runs/47616485893) — PASS.
- [Package Build #2543](https://github.com/brusvv/dots_inventory-/actions/runs/47616485866) — PASS.
- [Release Pipeline #2599](https://github.com/brusvv/dots_inventory-/actions/runs/47616486133) — PASS.
- AST artifact: `15973911379`; production candidate artifact: `15974005775`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildEffectiveDateTime_` (5 cross-module calls; owned by SchemaRegistry). Review local date/time parsing, timezone assumptions, validation and the distinction between calendar dates and effective timestamps before exposing a public facade.

## S6q — SchemaRegistry public effective date/time builder API (2026-12-06)

**Verified source/test HEAD:** `49f58458f816b62fa49c5466f43603266ea89ae9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD after correcting the Supply Workspace UX source-contract assertion to expect the public facade.

- [x] Add `di3BuildEffectiveDateTime(dateValue, timeValue, label)` as the public SchemaRegistry facade; retain `di3BuildEffectiveDateTime_()` as the private implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), SupplyDomain (1), SupplyReceiving (1) and OrderWorkspace (2).
- [x] Preserve strict Date-object validation, mandatory 24-hour `HH:mm` input, configured timezone formatting/parsing, rejection of nonexistent local times (including DST gaps), exact round-trip validation and zeroed seconds/milliseconds.
- [x] Add Core Foundation delegation coverage. Keep the private-helper behavioral tests in OrderTests unchanged; update source-contract assertions for cross-module callers while retaining owner-local private implementation assertions.
- [x] Correct the UX test assertion that verifies SupplyDomain's dependency: `di3ReadSupplyStageDateTime_()` now calls the public SchemaRegistry facade.

Fresh AST totals: **261** cross-module private call edges, **121** helper targets, **35** caller files and **116** file pairs. This is 5 fewer private cross-module edges than S6p and a cumulative reduction of **1,493** from the original 1,754 baseline (**85.1%**). AST confirms zero remaining cross-module calls to `di3BuildEffectiveDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2005](https://github.com/brusvv/dots_inventory-/actions/runs/47616785398) — PASS.
- [Package Build #2546](https://github.com/brusvv/dots_inventory-/actions/runs/47616785407) — PASS.
- [Release Pipeline #2602](https://github.com/brusvv/dots_inventory-/actions/runs/47616785401) — PASS.
- AST artifact: `15973463627`; production candidate artifact: `15973463624`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildFifoReplayPlan_` (5 cross-module calls; owned by IncrementalFifo). Review event ordering, movement/lot inputs, projection-only behavior, returned plan shape and all callers before exposing a public facade.

## S6r — FifoReplayCore public deterministic FIFO planner API (2026-12-06)

**Verified source/test HEAD:** `0154d1aa2bf35070b8bc35c13ef7e5a241417fdf`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildFifoReplayPlan(ledgerRows, detailRows, lotRows, cutoff)` as the public FifoReplayCore facade; retain `di3BuildFifoReplayPlan_()` as the private implementation and owner-local test seam.
- [x] Replace all 5 cross-module calls across IncrementalFifo (3) and SupplyCorrectionFifoPreview (2).
- [x] Preserve deterministic pure replay semantics: detail/lot identity validation, source-row integrity checks, cutoff filtering, event and lot ordering, correction-inherited FIFO tie-break identities, allocation/cost calculations and the existing replay-plan shape. No persistence or orchestration was added to the pure core.
- [x] Add Core Foundation delegation coverage for all four inputs and result passthrough. Keep direct private-helper behavior tests and test harness monkey-patches unchanged; the public facade delegates dynamically to the private implementation.

Fresh AST totals: **256** cross-module private call edges, **120** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6q and a cumulative reduction of **1,498** from the original 1,754 baseline (**85.4%**). AST confirms zero remaining cross-module calls to `di3BuildFifoReplayPlan_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2006](https://github.com/brusvv/dots_inventory-/actions/runs/47616997236) — PASS.
- [Package Build #2548](https://github.com/brusvv/dots_inventory-/actions/runs/47616997245) — PASS.
- [Release Pipeline #2604](https://github.com/brusvv/dots_inventory-/actions/runs/47616997246) — PASS.
- AST artifact: `15973692083`; production candidate artifact: `15973183622`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOptionalNonnegativeNumberValidation_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6s — MenuAndFilterUtils public optional nonnegative validation API (2026-12-06)

**Verified source/test HEAD:** `76b872153d88fc67deb60c51c66b137a4eb5bc18`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS on this exact HEAD.

- [x] Add `di3BuildOptionalNonnegativeNumberValidation(maxValue)` as the public MenuAndFilterUtils facade; retain the private builder implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), ProductCatalog (1), SupplyDomain (1) and OrderWorkspace (2).
- [x] Preserve the existing default maximum of 1,000,000,000, numeric coercion, rejection of non-finite/negative limits, and the same Google Sheets validation rule (`requireNumberBetween(0, limit)`, invalid values disallowed). No field-specific limits or new normalization were introduced.
- [x] Add Core Foundation delegation coverage asserting the exact maximum argument and return passthrough.

Fresh AST totals: **251** cross-module private call edges, **119** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6r and a cumulative reduction of **1,503** from the original 1,754 baseline (**85.7%**). AST confirms zero remaining cross-module calls to `di3BuildOptionalNonnegativeNumberValidation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2007](https://github.com/brusvv/dots_inventory-/actions/runs/47617206865) — PASS.
- [Package Build #2550](https://github.com/brusvv/dots_inventory-/actions/runs/47617206883) — PASS.
- [Release Pipeline #2606](https://github.com/brusvv/dots_inventory-/actions/runs/47617206860) — PASS.
- [GitHub branch selector #253](https://github.com/brusvv/dots_inventory-/actions/runs/47617206911) — PASS.
- AST artifact: `15973957535`; production candidate artifact: `15973409551`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildOptionalPositiveIntegerValidation_` (5 cross-module calls; owned by MenuAndFilterUtils). Review cell-reference normalization, integer bounds, default maximum, formula-separator handling and callers before exposing a public facade.

## S6t — MenuAndFilterUtils public optional positive-integer validation API (2026-12-06)

**Verified source/test HEAD:** `fca22841eb2b42afe1de771b9b8b98916aa1a5e6`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS on this exact HEAD.

- [x] Add `di3BuildOptionalPositiveIntegerValidation(cellA1, maxValue)` as the public MenuAndFilterUtils facade; retain the private builder implementation.
- [x] Replace all 5 cross-module calls across ProductCatalog (1), SupplyDomain (2) and OrderWorkspace (2).
- [x] Preserve cell-reference trim/uppercase normalization and strict A1 validation, default maximum of 100,000,000, positive integer bound validation, locale-aware formula argument separator and the optional-cell formula contract (`OR(cell="", AND(ISNUMBER(cell), cell=INT(cell), cell>=1, cell<=limit))`). Invalid values remain disallowed.
- [x] Add Core Foundation delegation coverage asserting both inputs and return passthrough.

Fresh AST totals: **246** cross-module private call edges, **118** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6s and a cumulative reduction of **1,508** from the original 1,754 baseline (**86.0%**). AST confirms zero remaining cross-module calls to `di3BuildOptionalPositiveIntegerValidation_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2008](https://github.com/brusvv/dots_inventory-/actions/runs/47617412327) — PASS.
- [Package Build #2552](https://github.com/brusvv/dots_inventory-/actions/runs/47617412334) — PASS.
- [Release Pipeline #2608](https://github.com/brusvv/dots_inventory-/actions/runs/47617412431) — PASS.
- [GitHub branch selector #254](https://github.com/brusvv/dots_inventory-/actions/runs/47617412404) — PASS.
- AST artifact: `15973464930`; production candidate artifact: `15974077309`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3BuildSupplyFinancialPlan_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6u — SupplyDomain public supply financial-plan API (2026-12-06)

**Verified source/test HEAD:** `22dbd8b6d8992f582a2846d94127278f4ce549e3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyFinancialPlan(input)` as the public SupplyDomain facade; retain `di3BuildSupplyFinancialPlan_()` as the private implementation and same-module helper.
- [x] Replace all 5 cross-module calls across HistoricalSupply (1), SupplyFullEdit (3) and SupplyCorrectionOperation (1).
- [x] Preserve the normalized draft contract: required lines and product/pack identity, integer pack quantities, nonnegative purchase prices, duplicate product/pack rejection, cents-based discount and shipping allocation, seller/partner discount caps, line-level final costs, totals and currency fallback. No pricing, allocation or rounding rules were changed.
- [x] Add Core Foundation delegation coverage asserting the exact input object and return passthrough. Keep direct private-helper behavior tests in SupplyFullEdit tests unchanged.

Fresh AST totals: **241** cross-module private call edges, **117** helper targets, **35** caller files and **115** file pairs. This is 5 fewer private cross-module edges than S6t and a cumulative reduction of **1,513** from the original 1,754 baseline (**86.3%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyFinancialPlan_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2009](https://github.com/brusvv/dots_inventory-/actions/runs/47617700683) — PASS.
- [Package Build #2554](https://github.com/brusvv/dots_inventory-/actions/runs/47617700613) — PASS.
- [Release Pipeline #2610](https://github.com/brusvv/dots_inventory-/actions/runs/47617700406) — PASS.
- AST artifact: `15973789383`; production candidate artifact: `15973938542`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3EnsureProductPublicCodes_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6v — StockCore public product-code ensure API (2026-12-06)

**Verified source/test HEAD:** `61cfc61bb3cf7ef88bb34de1d548f3f6eb71e0ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureProductPublicCodes()` as the public StockCore facade; retain `di3EnsureProductPublicCodes_()` as the private implementation and test seam.
- [x] Replace all 5 cross-module calls across WarehouseManager (1), ProductCatalog (2), SupplyDomain (1) and OrderWorkspace (1).
- [x] Preserve the lock boundary, no-op behavior when required sheets are absent, duplicate product/code validation, existing PRD sequence discovery, deterministic sequential code allocation, append-only behavior and `{ added }` result. No code reassignment or product-row mutation was introduced.
- [x] Add Core Foundation delegation coverage. The read-only product option-index test continues to monkey-patch the private helper; the public facade dynamically delegates to it, preserving the existing test seam and skip behavior.

Fresh AST totals: **236** cross-module private call edges, **116** helper targets, **35** caller files and **114** file pairs. This is 5 fewer private cross-module edges than S6u and a cumulative reduction of **1,518** from the original 1,754 baseline (**86.5%**). AST confirms zero remaining cross-module calls to `di3EnsureProductPublicCodes_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2010](https://github.com/brusvv/dots_inventory-/actions/runs/47617940865) — PASS.
- [Package Build #2556](https://github.com/brusvv/dots_inventory-/actions/runs/47617940883) — PASS.
- [Release Pipeline #2612](https://github.com/brusvv/dots_inventory-/actions/runs/47617940957) — PASS.
- AST artifact: `15974192373`; production candidate artifact: `15974127660`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ListActiveProductsForWarehouse_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6w — StockCore public active warehouse-products API (2026-12-06)

**Verified source/test HEAD:** `8cc16f0c31ffe0de37782d05706f9a8bc45da68e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ListActiveProductsForWarehouse()` as the public StockCore facade; retain `di3ListActiveProductsForWarehouse_()` as the private implementation.
- [x] Replace all 5 cross-module calls across WarehouseManager (3), SupplyDomain (1) and OrderWorkspace (1).
- [x] Preserve the existing repository-backed full product list, Russian-locale label sorting, and active filter semantics (`active !== false` and string `"false"` excluded). No caching, reordering or inactive-product handling changes were introduced.
- [x] Add Core Foundation delegation coverage asserting the returned ordered-list reference and call count.

Fresh AST totals: **231** cross-module private call edges, **115** helper targets, **35** caller files and **112** file pairs. This is 5 fewer private cross-module edges than S6v and a cumulative reduction of **1,523** from the original 1,754 baseline (**86.8%**). AST confirms zero remaining cross-module calls to `di3ListActiveProductsForWarehouse_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2011](https://github.com/brusvv/dots_inventory-/actions/runs/47618157871) — PASS.
- [Package Build #2558](https://github.com/brusvv/dots_inventory-/actions/runs/47618157873) — PASS.
- [Release Pipeline #2614](https://github.com/brusvv/dots_inventory-/actions/runs/47618157877) — PASS.
- AST artifact: `15974317555`; production candidate artifact: `15974606011`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3PreflightFifoForProductsScoped_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6x — IncrementalFifo public scoped preflight API (2026-12-06)

**Verified source/test HEAD:** `a1083d7ea0a9ae6a13e9b835280106d7f0fc91de`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3PreflightFifoForProductsScoped(candidateLedgerRows, candidateDetailRows, candidateLotRows, productIds)` as the public IncrementalFifo facade; retain the private implementation.
- [x] Replace all 5 cross-module calls across SupplyReceiving (1) and OrderWorkflow (4).
- [x] Preserve the read-only scoped preflight contract: derive the affected product set from explicit IDs and candidate ledger rows; read only those products' histories and active projections; preserve physical row metadata; append candidate rows only to in-memory inputs; include correction-aware overlays when relations exist; and validate tail or full product replay without persisting FIFO state.
- [x] Add Core Foundation delegation coverage asserting all four inputs and result passthrough. No existing test monkey-patches or source-contract assertions required changes.

Fresh AST totals: **226** cross-module private call edges, **114** helper targets, **35** caller files and **112** file pairs. This is 5 fewer private cross-module edges than S6w and a cumulative reduction of **1,528** from the original 1,754 baseline (**87.1%**). AST confirms zero remaining cross-module calls to `di3PreflightFifoForProductsScoped_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2012](https://github.com/brusvv/dots_inventory-/actions/runs/47618393003) — PASS.
- [Package Build #2560](https://github.com/brusvv/dots_inventory-/actions/runs/47618393060) — PASS.
- [Release Pipeline #2616](https://github.com/brusvv/dots_inventory-/actions/runs/47618392982) — PASS.
- AST artifact: `15974128452`; production candidate artifact: `15974765927`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration, FIFO replay against live data or production deployment was performed.

**Next bounded candidate for audit:** `di3ReadTableColumnValues_` (5 cross-module calls; identify its exact owner and caller contracts from the AST before changing it).

## S6y — SchemaRegistry public single-column table reader API (2026-12-06)

**Verified source/test HEAD:** `b50dd74a8832a148fefccc18139dee7fc194daed`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ReadTableColumnValues(sheetName, columnIndexZeroBased)` as the public SchemaRegistry facade; retain `di3ReadTableColumnValues_()` as the private implementation.
- [x] Replace all 5 cross-module calls across SupplyDomain (1), OrderDomain (1), OrderWorkflow (1) and SupplyCorrectionRelations (2).
- [x] Preserve schema-name validation, integer zero-based column bounds, sheet-not-found behavior, empty result when the table has no data rows, and the original column values in physical sheet order. No row projection, sorting, coercion or caching was added.
- [x] Add Core Foundation delegation coverage asserting the exact table name, zero-based index and return passthrough.

Fresh AST totals: **221** cross-module private call edges, **113** helper targets, **34** caller files and **108** file pairs. This is 5 fewer private cross-module edges than S6x and a cumulative reduction of **1,533** from the original 1,754 baseline (**87.4%**). AST confirms zero remaining cross-module calls to `di3ReadTableColumnValues_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2013](https://github.com/brusvv/dots_inventory-/actions/runs/47618637461) — PASS.
- [Package Build #2562](https://github.com/brusvv/dots_inventory-/actions/runs/47618637408) — PASS.
- [Release Pipeline #2618](https://github.com/brusvv/dots_inventory-/actions/runs/47618637407) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6z — DateTimeCore public effective date/time splitter API (2026-12-06)

**Verified source/test HEAD:** `848124f63dda3014e429d71f41675e1e038c59cd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SplitEffectiveDateTime(value, label)` as the public DateTimeCore facade; retain `di3SplitEffectiveDateTime_()` as the private implementation and same-module helper.
- [x] Replace all 5 cross-module calls across WarehouseManager (3) and SupplyDomain (2). The same-module register-input parser continues to use the private helper.
- [x] Preserve strict date conversion, configured-timezone calendar-date extraction, noon normalization of the date component, and `HH:mm` display-time extraction. The facade introduces no timezone conversion or date mutation of its own.
- [x] Add Core Foundation delegation coverage for the exact value and label. Existing register effective-input tests continue to verify the private helper's availability.

Fresh AST totals: **216** cross-module private call edges, **112** helper targets, **34** caller files and **106** file pairs. This is 5 fewer private cross-module edges than S6y and a cumulative reduction of **1,538** from the original 1,754 baseline (**87.7%**). AST confirms zero remaining cross-module calls to `di3SplitEffectiveDateTime_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2014](https://github.com/brusvv/dots_inventory-/actions/runs/47622885275) — PASS.
- [Package Build #2563](https://github.com/brusvv/dots_inventory-/actions/runs/47622885272) — PASS.
- [Release Pipeline #2619](https://github.com/brusvv/dots_inventory-/actions/runs/47622885265) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6aa — OrderWorkspaceHooks public projection dispatcher API (2026-12-06)

**Verified source/test HEAD:** `e885aeeff3ca799afa27816671792c901e8b71dd`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshOrderWorkspaceProjections(context)` as the public OrderWorkspaceHooks facade; retain `di3RefreshOrderWorkspaceProjections_()` as the private implementation.
- [x] Replace all 5 cross-module calls in OrderWorkflow.
- [x] Preserve the shared context object, lexicographically sorted hook-key execution order, callback invocation and result shape `{ executed, hook_keys }`. No per-hook error isolation was added; an exception continues to propagate and stop the dispatch as before.
- [x] Add Core Foundation delegation coverage. Update the Catalog/Order UX dispatch test to exercise the public API; retain the hook registry and callback assertions.

Fresh AST totals: **211** cross-module private call edges, **111** helper targets, **34** caller files and **105** file pairs. This is 5 fewer private cross-module edges than S6z and a cumulative reduction of **1,543** from the original 1,754 baseline (**88.0%**). AST confirms zero remaining cross-module calls to `di3RefreshOrderWorkspaceProjections_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2015](https://github.com/brusvv/dots_inventory-/actions/runs/47622999967) — PASS.
- [Package Build #2564](https://github.com/brusvv/dots_inventory-/actions/runs/47622999961) — PASS.
- [Release Pipeline #2620](https://github.com/brusvv/dots_inventory-/actions/runs/47622999930) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.


## S6ab — WarehouseViews public post-commit refresh API (2026-12-06)

**Verified source/test HEAD:** `070271be861eea1423ff3edb5277009094f8eb27`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RefreshWarehouseViewsAfterCommit(sourceLabel)` as the public WarehouseViews facade; retain `di3RefreshWarehouseViewsAfterCommit_()` as the private implementation.
- [x] Replace all 5 cross-module calls and optional-availability guards across WarehouseManager (1), SupplyReceiving (2), OrderWorkspace (1) and HistoricalSupply (1).
- [x] Preserve best-effort post-commit semantics: attempt `di3RefreshWarehouseViews()`; on failure, derive the same error message, attempt the existing toast using the supplied source label (or `Склад`), swallow toast failures, and return `{ refreshed: false, error }`. The refresh error does not roll back or reclassify the already-committed operation.
- [x] Add Core Foundation delegation coverage for the exact source label and result passthrough. No test suites monkey-patched or asserted the old private call sites.

Fresh AST totals: **206** cross-module private call edges, **110** helper targets, **34** caller files and **101** file pairs. This is 5 fewer private cross-module edges than S6aa and a cumulative reduction of **1,548** from the original 1,754 baseline (**88.3%**). AST confirms zero remaining cross-module calls to `di3RefreshWarehouseViewsAfterCommit_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2016](https://github.com/brusvv/dots_inventory-/actions/runs/47623142233) — PASS.
- [Package Build #2565](https://github.com/brusvv/dots_inventory-/actions/runs/47623142231) — PASS.
- [Release Pipeline #2621](https://github.com/brusvv/dots_inventory-/actions/runs/47623142225) — PASS.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3RequireLedgerSequence_` (5 cross-module calls, IncrementalFifo owner) and `di3SupplyFullEditHash_` (5 calls, CryptoServices owner). Review their invariants and test seams before selecting the next migration.

## S6ac — IncrementalFifo public ledger-sequence validator API (2026-12-06)

**Verified source/test HEAD:** `14907078401ea1167d4598b979eb1529a1804d14`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3RequireLedgerSequence(value, movementId)` as the public IncrementalFifo facade; retain `di3RequireLedgerSequence_()` as the private implementation.
- [x] Replace all 5 cross-module calls across StockCore (1), SupplyReceiving (1), OrderWorkflow (2) and SupplyCorrectionExecutionCore (1). Same-module IncrementalFifo code remains private.
- [x] Preserve coercion through `Number(value)`, the positive safe-integer requirement, the exact error message (including the existing `String(movementId || "")` fallback), and the numeric return value. No sequence allocation or ledger mutation was added to the validator.
- [x] Add Core Foundation delegation coverage asserting both original arguments and return passthrough. Keep the Supply Correction execution-core test that monkey-patches the private validator unchanged; the facade dynamically delegates to that seam.

Fresh AST totals: **201** cross-module private call edges, **109** helper targets, **34** caller files and **100** file pairs. This is 5 fewer private cross-module edges than S6ab and a cumulative reduction of **1,553** from the original 1,754 baseline (**88.5%**). AST confirms zero remaining cross-module calls to `di3RequireLedgerSequence_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2017](https://github.com/brusvv/dots_inventory-/actions/runs/47623416783) — PASS.
- [Package Build #2567](https://github.com/brusvv/dots_inventory-/actions/runs/47623416857) — PASS.
- [Release Pipeline #2623](https://github.com/brusvv/dots_inventory-/actions/runs/47623416785) — PASS.
- AST artifact: `15976496798`; production candidate artifact: `15976083246`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3SupplyFullEditHash_` (5 cross-module calls; owned by CryptoServices). Review its historical alias semantics, input serialization and existing test monkey-patches before deciding whether the public facade should expose this legacy name or a more generic hash API.

## S6ad — CryptoServices public JSON SHA-256 fingerprint API (2026-12-06)

**Verified source/test HEAD:** `111f1cc02eafb64c4103e34e58bcd329049146ab`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3Sha256JsonHex(value)` as the public CryptoServices facade; retain `di3Sha256JsonHex_()` as the private implementation.
- [x] Replace all 5 cross-module calls in SupplyCorrection (2) and SupplyCorrectionOperation (3), moving callers off the deprecated `di3SupplyFullEditHash_()` compatibility alias. The deprecated alias remains owner-local and delegates to the same implementation.
- [x] Preserve `JSON.stringify(value)` serialization without key sorting, UTF-8 SHA-256 digesting and lowercase two-digit hexadecimal output. No payload normalization or canonical key ordering was introduced.
- [x] Add Core Foundation delegation coverage asserting payload identity and return passthrough. Existing SupplyFullEdit tests that exercise the private SHA helper remain unchanged.
- [x] Keep OperationState's separate manual-operation payload hashing implementation unchanged. This API migration does not claim that all SHA-256 implementations have been consolidated.

Fresh AST totals: **196** cross-module private call edges, **108** helper targets, **33** caller files and **98** file pairs. This is 5 fewer private cross-module edges than S6ac and a cumulative reduction of **1,558** from the original 1,754 baseline (**88.8%**). AST confirms zero remaining cross-module calls to `di3SupplyFullEditHash_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2018](https://github.com/brusvv/dots_inventory-/actions/runs/47623606402) — PASS.
- [Package Build #2569](https://github.com/brusvv/dots_inventory-/actions/runs/47623606434) — PASS.
- [Release Pipeline #2625](https://github.com/brusvv/dots_inventory-/actions/runs/47623606406) — PASS.
- AST artifact: `15975654723`; production candidate artifact: `15977045050`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3AssertNoBackdatedMovementBeforeReturnedOrder_` (4 cross-module calls). Review the stock-ledger chronological guard, return-order lookup, inclusive/exclusive date boundary and failure behavior before selecting its owning module and public facade name.

## S6ae — StockCore public returned-order chronology guard API (2026-12-06)

**Verified source/test HEAD:** `ae0696a60e35b4e4cf07ba5de38194957745fad9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssertNoBackdatedMovementBeforeReturnedOrder(productId, effectiveAt, operationLabel)` as the public StockCore facade; retain the private guard and owner-local calls.
- [x] Replace all 4 cross-module calls across SupplyReceiving (1) and OrderWorkflow (3). StockCore's own manual-stock and receipt-specific wrapper paths continue to use the private helper.
- [x] Preserve the early success result when order sheets are missing/empty; convert the candidate movement time with the existing strict date parser; consider only orders whose status is exactly `Возврат` and which have a dispatch timestamp; reject only when the proposed movement time is strictly earlier than the returned order's dispatch time; reject only when the same product occurs in one of those returned orders. Equal timestamps remain allowed.
- [x] Preserve the existing error wording and affected order-number list. No FIFO replay, order mutation, locking or chronology policy was added to the facade.
- [x] Add Core Foundation delegation coverage asserting all three original arguments and return passthrough. No existing test suite monkey-patched or asserted the old private call sites.

Fresh AST totals: **192** cross-module private call edges, **107** helper targets, **33** caller files and **98** file pairs. This is 4 fewer private cross-module edges than S6ad and a cumulative reduction of **1,562** from the original 1,754 baseline (**89.1%**). AST confirms zero remaining cross-module calls to `di3AssertNoBackdatedMovementBeforeReturnedOrder_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2019](https://github.com/brusvv/dots_inventory-/actions/runs/47623799115) — PASS.
- [Package Build #2571](https://github.com/brusvv/dots_inventory-/actions/runs/47623799125) — PASS.
- [Release Pipeline #2627](https://github.com/brusvv/dots_inventory-/actions/runs/47623799145) — PASS.
- AST artifact: `15976578161`; production candidate artifact: `15976916737`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3AssignLedgerSequencesToLines_` (4 cross-module calls; IncrementalFifo owner). Review its batch-size constraints, allocation locking, sequence assignment mutation and caller retry/idempotency boundaries before exposing a public facade.

## S6af — IncrementalFifo public ledger-sequence assignment API (2026-12-06)

**Verified source/test HEAD:** `2f6081402d5a9b87fd74af88d1ec9329b58c9ab0`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AssignLedgerSequencesToLines(lines)` as the public IncrementalFifo facade; retain `di3AssignLedgerSequencesToLines_()` as the private implementation.
- [x] Replace all 4 cross-module calls across StockCore (1), SupplyReceiving (1) and OrderWorkflow (2). Same-module IncrementalFifo allocation logic remains private.
- [x] Preserve the caller-owned ScriptLock contract: the facade does not acquire a lock. The private allocator still rejects calls outside the active ScriptLock, rejects empty/non-array line collections, validates the existing ledger sequence index and pending FIFO run state, guards the safe-integer upper bound, mutates each supplied line with its assigned sequence, and returns the assigned sequence array.
- [x] Add Core Foundation delegation coverage asserting the exact lines-array identity and return passthrough. No existing test suite directly referenced or monkey-patched the private assignment helper.

Fresh AST totals: **188** cross-module private call edges, **106** helper targets, **33** caller files and **96** file pairs. This is 4 fewer private cross-module edges than S6ae and a cumulative reduction of **1,566** from the original 1,754 baseline (**89.3%**). AST confirms zero remaining cross-module calls to `di3AssignLedgerSequencesToLines_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2020](https://github.com/brusvv/dots_inventory-/actions/runs/47624009510) — PASS.
- [Package Build #2573](https://github.com/brusvv/dots_inventory-/actions/runs/47624009494) — PASS.
- [Release Pipeline #2629](https://github.com/brusvv/dots_inventory-/actions/runs/47624009593) — PASS.
- AST artifact: `15976668058`; production candidate artifact: `15977041344`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3BuildSupplyCorrectionTargetLotRemainingMap_` and `di3GetOrderItems_` (4 cross-module calls each). Review correction lot valuation/remaining-quantity semantics and order-item row projection/ordering respectively before selecting the next migration.

## S6ag — OrderDomain public order-items repository API (2026-12-06)

**Verified source/test HEAD:** `2776b23d4128ee25402c956291b57a591cc7356b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOrderItems(orderId)` as the public OrderDomain facade; retain `di3GetOrderItems_()` as the private implementation and test seam.
- [x] Replace all 4 cross-module calls in OrderWorkflow.
- [x] Preserve the read from `V3_OrderItems` by the existing zero-based order-ID column, schema-header-to-record mapping, physical `row_number`, ascending numeric `line_no` sort and empty-array behavior. No row filtering, caching or mutation was introduced.
- [x] Add Core Foundation delegation coverage for the exact order ID and return passthrough. Keep OrderTests that monkey-patch the private loader unchanged; the public facade delegates dynamically so those seams remain effective.

Fresh AST totals: **184** cross-module private call edges, **105** helper targets, **33** caller files and **96** file pairs. This is 4 fewer private cross-module edges than S6af and a cumulative reduction of **1,570** from the original 1,754 baseline (**89.5%**). AST confirms zero remaining cross-module calls to `di3GetOrderItems_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2021](https://github.com/brusvv/dots_inventory-/actions/runs/47624178404) — PASS.
- [Package Build #2575](https://github.com/brusvv/dots_inventory-/actions/runs/47624178396) — PASS.
- [Release Pipeline #2631](https://github.com/brusvv/dots_inventory-/actions/runs/47624178447) — PASS.
- AST artifact: `15976702123`; production candidate artifact: `15976497906`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3BuildSupplyCorrectionTargetLotRemainingMap_` and `di3HydrateSupplyFullEditRow_` (4 cross-module calls each). Review correction FIFO lot remaining-quantity derivation and full-edit hydration/projection contracts before selecting the next migration.

## S6ah — SupplyCorrectionFifoIntegration public target-lot remaining-map API (2026-12-06)

**Verified source/test HEAD:** `946233928d34b1a0941fae94a4e3e014447e549e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionTargetLotRemainingMap(candidateRemainingLots, allLotRows, supersededMovementIds)` as the public SupplyCorrectionFifoIntegration facade; retain the private pure implementation.
- [x] Replace all 4 cross-module calls in IncrementalFifo, including the optional-facade availability check in FULL replay recovery.
- [x] Preserve the returned null-prototype lot-ID map; validate candidate lot IDs and nonnegative safe-integer remaining quantities; reject duplicate candidate lot IDs; set missing superseded physical lots to zero; reject any effective physical lot omitted by the candidate replay. No source rows are mutated.
- [x] Add Core Foundation delegation coverage for all three input identities and result passthrough. Keep the FIFO integration behavioral tests that call the private helper directly; update only the source-contract assertion to expect the public cross-module facade.
- [x] Update the focused FIFO runner with a dynamic optional facade adapter. It delegates to a test-provided private helper when present and reports the public facade as unavailable otherwise, preserving the runner's legacy optional-module fallback behavior.

Fresh AST totals: **180** cross-module private call edges, **104** helper targets, **33** caller files and **95** file pairs. This is 4 fewer private cross-module edges than S6ag and a cumulative reduction of **1,574** from the original 1,754 baseline (**89.7%**). AST confirms zero remaining cross-module calls to `di3BuildSupplyCorrectionTargetLotRemainingMap_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2025](https://github.com/brusvv/dots_inventory-/actions/runs/47624632160) — PASS.
- [Package Build #2580](https://github.com/brusvv/dots_inventory-/actions/runs/47624632155) — PASS.
- [Release Pipeline #2634](https://github.com/brusvv/dots_inventory-/actions/runs/47624632164) — PASS.
- AST artifact: `15976643039`; production candidate artifact: `15977280837`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3HydrateSupplyFullEditRow_`, `di3InstallUnifiedEditTrigger_`, `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review their read/write boundaries, trigger lifecycle and form validation contracts before selecting the next migration.

## S6ai — SupplyFullEdit public row hydration API (2026-12-06)

**Verified source/test HEAD:** `08e998acf7a1001f105c49377ef0bd4a433e5c8e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3HydrateSupplyFullEditRow(row, kind)` as the public SupplyFullEdit facade; retain `di3HydrateSupplyFullEditRow_()` as the private implementation and owner-local call path.
- [x] Replace all 4 cross-module calls in SupplyCorrectionOperation.
- [x] Preserve defensive row copying via `slice()`; for `SUPPLY`, convert nonempty date fields at indexes 4, 5, 6, 7, 16, 17 and 18 to Date objects; for item rows, convert indexes 17 and 18. Empty/null values remain empty strings. No input-row mutation or additional date validation was introduced.
- [x] Add Core Foundation delegation coverage asserting the exact row-array identity, kind and return passthrough. No existing test suite directly referenced or monkey-patched the private hydrator.

Fresh AST totals: **176** cross-module private call edges, **103** helper targets, **33** caller files and **94** file pairs. This is 4 fewer private cross-module edges than S6ah and a cumulative reduction of **1,578** from the original 1,754 baseline (**90.0%**). AST confirms zero remaining cross-module calls to `di3HydrateSupplyFullEditRow_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2026](https://github.com/brusvv/dots_inventory-/actions/runs/47624860268) — PASS.
- [Package Build #2582](https://github.com/brusvv/dots_inventory-/actions/runs/47624860295) — PASS.
- [Release Pipeline #2636](https://github.com/brusvv/dots_inventory-/actions/runs/47624860307) — PASS.
- AST artifact: `15976749534`; production candidate artifact: `15977550430`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidates for audit:** `di3InstallUnifiedEditTrigger_`, `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review trigger ownership/cleanup, numeric coercion and supply-form line resolution respectively before selecting the next migration.

## S6aj — TriggerLifecycle public unified edit-trigger installer API (2026-12-06)

**Verified source/test HEAD:** `651e2b2440b75cbf40659e9e412b32942f412265`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3InstallUnifiedEditTrigger()` as the public TriggerLifecycle facade; retain `di3InstallUnifiedEditTrigger_()` as the private implementation and owner-local compatibility alias.
- [x] Replace all 4 cross-module calls across WarehouseManager, ProductCatalog, SupplyDomain and FinanceDashboard.
- [x] Preserve no-op behavior when `ScriptApp` is unavailable; enumerate project triggers; retain one existing `di3UnifiedOnEdit` trigger; delete duplicate unified and legacy managed workspace triggers after enumeration; create the unified spreadsheet `onEdit` trigger only when no keeper exists; and return the same boolean result.
- [x] Add Core Foundation delegation coverage. Keep TriggerLifecycle tests that directly exercise the private installer for missing ScriptApp, stale-trigger cleanup and idempotent installation unchanged.

Fresh AST totals: **172** cross-module private call edges, **102** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6ai and a cumulative reduction of **1,582** from the original 1,754 baseline (**90.2%**). AST confirms zero remaining cross-module calls to `di3InstallUnifiedEditTrigger_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2027](https://github.com/brusvv/dots_inventory-/actions/runs/47625058013) — PASS.
- [Package Build #2584](https://github.com/brusvv/dots_inventory-/actions/runs/47625058020) — PASS.
- [Release Pipeline #2638](https://github.com/brusvv/dots_inventory-/actions/runs/47625058047) — PASS.
- AST artifact: `15976543803`; production candidate artifact: `15976548901`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, trigger installation in a live project or production deployment was performed.

**Next bounded candidates for audit:** `di3NormalizeOrderPercentInput_` and `di3ResolveSupplyFormLines_` (4 cross-module calls each). Review percent-input coercion/validation and the supply-form row-to-domain projection contract before selecting the next migration.

## S6ak — OrderDomain public percentage-cell normalizer API (2026-12-06)

**Verified source/test HEAD:** `828bb39e8aec1efb8b71846b70f56397e29247d3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeOrderPercentInput(value, numberFormat, fieldName)` as the public OrderDomain facade; retain `di3NormalizeOrderPercentInput_()` as the private implementation.
- [x] Replace all 4 cross-module calls in OrderWorkspace (commission and discount fields for standard orders and historical sales).
- [x] Preserve blank/null-to-zero handling, numeric coercion, rejection of non-finite/negative values, removal of quoted number-format literals before checking for native percent formatting, fraction passthrough for native percent cells, divide-by-100 for literal-percent cells, and the inclusive 0–100% bound. Keep the existing field-specific error wording.
- [x] Add Core Foundation delegation coverage asserting the exact value, number format and field label. Keep OrderTests that directly verify native-percent and literal-percent conversions through the private helper unchanged.

Fresh AST totals: **168** cross-module private call edges, **101** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6aj and a cumulative reduction of **1,586** from the original 1,754 baseline (**90.4%**). AST confirms zero remaining cross-module calls to `di3NormalizeOrderPercentInput_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2028](https://github.com/brusvv/dots_inventory-/actions/runs/47625239462) — PASS.
- [Package Build #2586](https://github.com/brusvv/dots_inventory-/actions/runs/47625239399) — PASS.
- [Release Pipeline #2640](https://github.com/brusvv/dots_inventory-/actions/runs/47625239404) — PASS.
- AST artifact: `15977113395`; production candidate artifact: `15976839983`.

This is source/CI evidence only. No Apps Script runtime, Google Sheets, Drive, migration or production deployment was performed.

**Next bounded candidate for audit:** `di3ResolveSupplyFormLines_` (4 cross-module calls; SupplyDomain owner). Review its source row/field resolution, product/pack-variant identity handling, ordering and invalid-row behavior before exposing a public facade.

## S6al — SupplyDomain public supply-form line resolver API (2026-12-06)

**Verified source/test HEAD:** `e08723b63633188d328e7d2e79fd3336cf11c15d`. The initial source commit `c2d2129` exposed the facade and migrated callers; the first CI run identified three stale source-contract assertions in the full-edit tests. Those assertions were updated to verify the public API, and all CI gates then passed on the verified HEAD below.

- [x] Add `di3ResolveSupplyFormLines(createVariants, readOnlyCatalog, lineSnapshot)` as the public SupplyDomain facade; retain `di3ResolveSupplyFormLines_()` as the private implementation.
- [x] Replace all 4 cross-module calls across HistoricalSupply (1) and SupplyFullEdit (3). Same-module owner calls remain private.
- [x] Preserve the shared form/catalogue snapshot contract. Read-only preview resolves existing variants or preview IDs and does not create pack variants; materialization uses the supplied snapshot and creates missing variants only when explicitly requested. Preserve validation, line ordering and error behavior.
- [x] Add Core Foundation delegation coverage. Update the three full-edit source-contract assertions to follow the new public cross-module contract; keep direct tests of the private implementation intact.

Fresh AST totals: **164** cross-module private call edges, **100** helper targets, **33** caller files and **90** file pairs. This is 4 fewer private cross-module edges than S6ak and a cumulative reduction of **1,590** from the original 1,754 baseline (**90.6%**). AST confirms zero remaining cross-module calls to `di3ResolveSupplyFormLines_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact verified HEAD:
- [Apps Script Quality Gates #2030](https://github.com/brusvv/dots_inventory-/actions/runs/47628137891) — PASS.
- [Package Build #2589](https://github.com/brusvv/dots_inventory-/actions/runs/47628137861) — PASS.
- [Release Pipeline #2643](https://github.com/brusvv/dots_inventory-/actions/runs/47628137867) — PASS.
- AST artifact: `15978985479`; production candidate artifact: `15978870364`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

## S6am — ProductIdentity public product identity-key API (2026-12-06)

**Verified source/test HEAD:** `9ff06bfa120a572868055f651fed1f91a832c4f3`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildIdentityKey(brand, model, diameter)` as the public ProductIdentity facade; retain `di3BuildIdentityKey_()` as the private implementation.
- [x] Replace all 3 cross-module calls in StockCore, ProductCatalog and ProductCatalogEntrypoints. Same-module ProductIdentity behavior remains private.
- [x] Preserve normalization and identity semantics: normalized brand/model, normalized diameter, mandatory non-empty brand, blank model as an explicit identity component, and the same JSON tuple serialization. No identity schema or matching behavior changed.
- [x] Add Core Foundation delegation coverage. Existing direct identity tests continue to exercise the private implementation's normalization, empty-model and missing-brand behavior.

Fresh AST totals: **161** cross-module private call edges, **99** helper targets, **33** caller files and **88** file pairs. This is 3 fewer private cross-module edges than S6al and a cumulative reduction of **1,593** from the original 1,754 baseline (**90.8%**). AST confirms zero remaining cross-module calls to `di3BuildIdentityKey_`; all 67 production modules remain present, with zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2031](https://github.com/brusvv/dots_inventory-/actions/runs/47628389491) — PASS.
- [Package Build #2590](https://github.com/brusvv/dots_inventory-/actions/runs/47628389445) — PASS.
- [Release Pipeline #2644](https://github.com/brusvv/dots_inventory-/actions/runs/47628389447) — PASS.
- AST artifact: `15979115654`; production candidate artifact: `15978736840`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionEffectiveMovementMap_` (3 cross-module calls; owned by SupplyCorrectionRelations). It is a state-machine projection over relation events and Operations status, with duplicate-ID/sequence checks, ownership validation, lifecycle-transition guards, active supersession indexes and cycle detection. Before exposing a facade, verify its exact input row forms, include-operation exception and returned fingerprint contract; preserve the direct private-helper tests.

## S6an — SupplyCorrectionRelations public effective movement-map API (2026-12-06)

**Verified source/test HEAD:** `ca992509fc3a3a293f02e40b30caa4d6bcb53434`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionEffectiveMovementMap(relationRows, operationRows, options)` as the public SupplyCorrectionRelations facade; retain the private state-machine projection.
- [x] Replace all 3 cross-module calls: SupplyCorrectionFifoPreview (1) and SupplyCorrectionFifoIntegration (2). Same-module test calls to the private implementation remain intact.
- [x] Preserve accepted row shapes (raw value arrays or repository matches), operation ID uniqueness, relation event ID/sequence uniqueness, event-type validation, immutable relation metadata consistency, operation ownership/status checks, lifecycle-transition guards, include-operation exception for PREPARED/RETRYABLE recovery, supersession one-to-one indexes, replacement-chain cycle detection, sorted output and payload fingerprint.
- [x] Add Core Foundation delegation coverage; leave direct relation-state-machine tests in the FIFO integration suite against the private implementation.

Fresh AST totals: **158** cross-module private call edges, **98** helper targets, **32** caller files and **86** file pairs. This is 3 fewer private cross-module edges than S6am and a cumulative reduction of **1,596** from the original 1,754 baseline (**91.0%**). AST: 67 production modules, zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence:
- [Apps Script Quality Gates #2032](https://github.com/brusvv/dots_inventory-/actions/runs/47628583307) — PASS.
- [Package Build #2592](https://github.com/brusvv/dots_inventory-/actions/runs/47628583304) — PASS.
- [Release Pipeline #2646](https://github.com/brusvv/dots_inventory-/actions/runs/47628583321) — PASS.
- AST artifact: `15977659823`; production candidate artifact: `15977929157`.

## S6ao — OrderDomain public commission-split API (2026-12-06)

**Verified source/test HEAD:** `f9bb2e1835c0aa2d7bdcb5295e16adb08ecf9c40`. All three CI gates PASS.

- [x] Add `di3CalculateOrderCommissionSplit(goodsCents, discountCents, commissionCents, payer)` as the public OrderDomain facade; keep the private arithmetic implementation and same-module financial-plan call.
- [x] Replace all 3 cross-module calls: OrderWorkflow (1), FinanceDashboard (2).
- [x] Preserve integer-kopeck arithmetic and payer normalization. BUYER: buyer pays goods minus discount plus commission, seller receives goods minus discount. SELLER: buyer pays goods minus discount, seller receives goods minus discount minus commission. Unknown/blank payer continues to default to BUYER.
- [x] Add Core Foundation delegation coverage; existing order/finance tests continue to validate the downstream financial outcomes.

Fresh AST totals: **155** cross-module private call edges, **97** helper targets, **31** caller files and **85** file pairs; cumulative reduction **1,599 / 1,754 (91.1%)**. No duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs; all 67 production modules remain present.

CI: [Quality Gates #2033](https://github.com/brusvv/dots_inventory-/actions/runs/47628691735), [Package Build #2593](https://github.com/brusvv/dots_inventory-/actions/runs/47628691384), [Release Pipeline #2647](https://github.com/brusvv/dots_inventory-/actions/runs/47628691383) — all PASS. AST artifact `15978034160`; production candidate `15978089288`.

## S6ap — FifoReplayCore public deterministic event comparator API (2026-12-06)

**Verified source/test HEAD:** `984d68a02b55a9503d85377df11ccf7001b1e248`. All three CI gates PASS.

- [x] Add `di3FifoEventCompare(a, b)` as the public FifoReplayCore facade; keep the private comparator and its same-module replay sort call.
- [x] Replace all 3 cross-module calls in IncrementalFifo.
- [x] Preserve exact ordering: effective timestamp, then recorded timestamp, then `fifo_order_movement_id` falling back to immutable `movement_id`. This preserves correction replacement's inherited FIFO tie-break identity.
- [x] Add Core Foundation delegation coverage; retain direct private-comparator behavior tests in the correction/FIFO integration suite.

Fresh AST totals: **152** cross-module private call edges, **96** helper targets, **31** caller files and **84** file pairs; cumulative reduction **1,602 / 1,754 (91.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2034](https://github.com/brusvv/dots_inventory-/actions/runs/47628826904), [Package Build #2594](https://github.com/brusvv/dots_inventory-/actions/runs/47628826927), [Release Pipeline #2648](https://github.com/brusvv/dots_inventory-/actions/runs/47628826989) — all PASS. AST artifact `15979320174`; production candidate `15978369897`.

## S6aq — OrderDomain public business-date formatter API (2026-12-06)

**Verified source/test HEAD:** `9083958f5b7a8fd948816b681eceb3030d2d8902`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS.

- [x] Add `di3FormatBusinessDate(value)` as the public OrderDomain facade; retain the private formatter and same-module private parsing/hash paths.
- [x] Replace all 3 cross-module calls in OrderWorkflow, OrderWorkspace and SchemaVersioning.
- [x] Preserve configured-timezone formatting, strict `YYYY-MM-DD` string input, Utilities.parseDate/formatDate round-trip validation, invalid-Date rejection and exact existing errors. Date objects are formatted in the configured business timezone; no UTC conversion was introduced.
- [x] Add Core Foundation delegation coverage. Preserve the existing OrderTests monkey-patch of the private formatter; the facade continues to delegate through that seam.

Fresh AST totals: **149** cross-module private call edges, **95** helper targets, **31** caller files and **83** file pairs; cumulative reduction **1,605 / 1,754 (91.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2035](https://github.com/brusvv/dots_inventory-/actions/runs/47628942635), [Package Build #2595](https://github.com/brusvv/dots_inventory-/actions/runs/47628942698), [Release Pipeline #2649](https://github.com/brusvv/dots_inventory-/actions/runs/47628942672), [Branch Selector #255](https://github.com/brusvv/dots_inventory-/actions/runs/47628942678) — all PASS. AST artifact `15979012076`; production candidate `15978877322`.

## S6ar — OrderDomain public delivery-method catalogue API (2026-12-06)

**Verified source/test HEAD:** `1df721c3070e7cc178b4431526ca072887a093a1`. All three CI gates PASS.

- [x] Add `di3GetDeliveryMethodNames()` as the public OrderDomain facade; retain the private reader.
- [x] Replace all 3 cross-module calls in OrderWorkspace (setup summary, order form validation and historical-sale form validation).
- [x] Preserve read behavior: return an empty list when `V3_DeliveryMethods` is absent; otherwise read rows, include only nonblank active methods, sort by configured display order and return normalized names. No caching or data mutation added.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches the private reader.

Fresh AST totals: **146** cross-module private call edges, **94** helper targets, **31** caller files and **83** file pairs; cumulative reduction **1,608 / 1,754 (91.7%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2036](https://github.com/brusvv/dots_inventory-/actions/runs/47629091056), [Package Build #2596](https://github.com/brusvv/dots_inventory-/actions/runs/47629091057), [Release Pipeline #2650](https://github.com/brusvv/dots_inventory-/actions/runs/47629091038) — all PASS. AST artifact `15978522518`; production candidate `15978712124`.

## S6as — SupplyCorrectionFifoIntegration public superseded-lot filter API (2026-12-06)

**Verified source/test HEAD:** `457b12e71a41dd9a9008726e2743c3c3c0215835`. All three CI gates PASS.

- [x] Add `di3FilterSupplyCorrectionSupersededLotRows(lotRows, effectiveMap)` as the public SupplyCorrectionFifoIntegration facade; retain the private filter.
- [x] Replace all 3 cross-module calls in StockCore valuation, inventory summary and FIFO valuation-history paths.
- [x] Preserve the read-only filter contract: derive a set from `effectiveMap.superseded_movement_ids`, filter only rows whose source movement ID is superseded, preserve input row order and all remaining row objects. No sorting, mutation or persistence introduced.
- [x] Add Core Foundation delegation coverage; keep direct behavior coverage in the correction FIFO integration tests.

Fresh AST totals: **143** cross-module private call edges, **93** helper targets, **31** caller files and **82** file pairs; cumulative reduction **1,611 / 1,754 (91.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, initializer cycles or production SCCs.

CI: [Quality Gates #2037](https://github.com/brusvv/dots_inventory-/actions/runs/47629209937), [Package Build #2597](https://github.com/brusvv/dots_inventory-/actions/runs/47629209842), [Release Pipeline #2651](https://github.com/brusvv/dots_inventory-/actions/runs/47629209924) — all PASS. AST artifact `15978443059`; production candidate `15979260733`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched in these stages.

**Next bounded candidate for audit:** `di3FindOrderByNumber_` (3 cross-module calls; owned by OrderDomain). Its current contract maps the first matching `V3_Orders` row by order number to schema-named fields, preserves physical `row_number`, and returns `null` when absent. Preserve the exact string conversion, first-match behavior and caller-specific trimming; inspect tests before adding the public facade.

## S6at — OrderDomain public order-number lookup API (2026-12-06)

**Verified source/test HEAD:** `0ff223ec78cae1f80fc5339d540b9941614b7b12`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3FindOrderByNumber(orderNumber)` as the public OrderDomain facade; retain `di3FindOrderByNumber_()` as the private implementation.
- [x] Replace all 3 cross-module calls: OrderWorkflow (2) and OrderWorkspace (1).
- [x] Preserve exact repository behavior: query `V3_Orders` column 1 using `String(orderNumber || "")`; return `null` when absent; map the first matching row through `DI3_TABLE_SCHEMAS.V3_Orders`; preserve physical `row_number`. No new trim, case-folding, duplicate check or normalization was added. Existing callers retain their own trim behavior.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **140** cross-module private call edges, **92** helper targets, **31** caller files and **82** file pairs; cumulative reduction **1,614 / 1,754 (92.0%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2038](https://github.com/brusvv/dots_inventory-/actions/runs/47629440395), [Package Build #2599](https://github.com/brusvv/dots_inventory-/actions/runs/47629440376), [Release Pipeline #2653](https://github.com/brusvv/dots_inventory-/actions/runs/47629440361) — all PASS. AST artifact `15978593833`; production candidate `15978958106`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3LoadProductById_` (3 cross-module calls; owned by ProductsRepository). It currently loads the full validated Products index, then returns `byId[String(productId)]` or `null`; preserve fresh-read semantics, duplicate/required-field validation and the returned schema-mapped record with `row_number`.

## S6au — ProductsRepository public product-by-ID lookup API (2026-12-06)

**Verified source/test HEAD:** `52bb2ce7b79de208c87cca0eaee323c9f648e643`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadProductById(productId)` as the public ProductsRepository facade; retain `di3LoadProductById_()` as the private implementation.
- [x] Replace all 3 cross-module calls: PackVariants (1), StockCore (2).
- [x] Preserve lookup behavior: load the full validated Products index, return `byId[String(productId)]` or `null`; retain schema-mapped product fields and physical `row_number`. This remains a fresh read per invocation; no cache or direct-row shortcut was introduced, so required-field and duplicate identity/product-ID validation still run.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **137** cross-module private call edges, **91** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,617 / 1,754 (92.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2039](https://github.com/brusvv/dots_inventory-/actions/runs/47629621082), [Package Build #2601](https://github.com/brusvv/dots_inventory-/actions/runs/47629621024), [Release Pipeline #2655](https://github.com/brusvv/dots_inventory-/actions/runs/47629621031) — all PASS. AST artifact `15978872518`; production candidate `15979276259`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3OrderToCents_` (3 cross-module calls in OrderWorkflow; owned by OrderDomain). It delegates to MoneyCore's minor-unit conversion with the existing default field label and `false` mode; preserve its exact argument forwarding and money-rounding semantics.

## S6av — OrderDomain public order-money minor-unit converter API (2026-12-06)

**Verified source/test HEAD:** `a9ae45e042a204efe244d4e80117d5ca530b0e35`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3OrderToCents(value, fieldName)` as the public OrderDomain facade; retain the private helper and same-module callers.
- [x] Replace all 3 cross-module calls in OrderWorkflow (goods, discount and commission amounts).
- [x] Preserve exact forwarding to `di3MoneyToMinorUnits(value, fieldName || "Сумма", false)`; no new rounding, validation, defaults or conversion behavior was introduced.
- [x] Add Core Foundation delegation coverage for both value and field label.

Fresh AST totals: **134** cross-module private call edges, **90** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,620 / 1,754 (92.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2040](https://github.com/brusvv/dots_inventory-/actions/runs/47629797843), [Package Build #2603](https://github.com/brusvv/dots_inventory-/actions/runs/47629797834), [Release Pipeline #2657](https://github.com/brusvv/dots_inventory-/actions/runs/47629797871) — all PASS. AST artifact `15978789280`; production candidate `15979406873`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SupplyLineIdentityKey_` (3 cross-module calls in SupplyFullEdit; owned by SupplyDomain). It constructs the exact key as `String(product_id || "") + "\\u001f" + String(pack_variant_id || "")`; preserve the separator, fallback and ordering exactly.

## S6aw — SupplyDomain public supply-line identity-key API (2026-12-06)

**Verified source/test HEAD:** `01af0d6e0a618b465fd9c8388cbe154da622c9a6`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SupplyLineIdentityKey(line)` as the public SupplyDomain facade; retain the private implementation.
- [x] Replace all 3 cross-module calls in SupplyFullEdit.
- [x] Preserve exact identity construction: `String(product_id || "") + "\\u001f" + String(pack_variant_id || "")`. Product ID remains first, pack-variant ID second, and the unit-separator delimiter and empty fallbacks are unchanged.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches the private helper.

Fresh AST totals: **131** cross-module private call edges, **89** helper targets, **30** caller files and **80** file pairs; cumulative reduction **1,623 / 1,754 (92.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2041](https://github.com/brusvv/dots_inventory-/actions/runs/47629998771), [Package Build #2605](https://github.com/brusvv/dots_inventory-/actions/runs/47629998763), [Release Pipeline #2659](https://github.com/brusvv/dots_inventory-/actions/runs/47629998755) — all PASS. AST artifact `15978959134`; production candidate `15978989082`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SplitRegisterEffectiveInput_` (3 cross-module calls; owned by DateTimeCore). Preserve blank-input output, configured-timezone split behavior, legacy date-only midnight handling and invalid-input error; retain direct private implementation tests while updating source-contract checks to the public facade.

## S6ax — DateTimeCore public register effective-input parser API (2026-12-06)

**Verified source/test HEAD:** `8625b9c1830292597912a312426878a4dd33fcb8`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SplitRegisterEffectiveInput(value)` as the public DateTimeCore facade; retain the private parser and its same-module helper dependency.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1) and OrderWorkspace (2).
- [x] Preserve behavior: blank/null input returns `{date:"", time:""}`; valid Date input is split using configured-timezone effective-date logic; legacy date-only midnight values keep an empty time; invalid non-Date input retains the existing Russian validation error.
- [x] Add Core Foundation delegation coverage. Update the order-register source-contract assertion to the public API; retain direct private-parser behavior tests and private-function existence coverage.

Fresh AST totals: **128** cross-module private call edges, **88** helper targets, **30** caller files and **78** file pairs; cumulative reduction **1,626 / 1,754 (92.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2042](https://github.com/brusvv/dots_inventory-/actions/runs/47630211009), [Package Build #2607](https://github.com/brusvv/dots_inventory-/actions/runs/47630210989), [Release Pipeline #2661](https://github.com/brusvv/dots_inventory-/actions/runs/47630210927) — all PASS. AST artifact `15979521457`; production candidate `15979581104`.

## S6ay — OperationExecutor public read-only recovery-report API (2026-12-06)

**Verified source/test HEAD:** `43611f43e2a5810b1d7132b3f62b92b079db3c8e`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetOperationRecoveryReport()` as the public OperationExecutor facade; retain the private report builder and same-module menu-display call.
- [x] Replace all 3 cross-module calls: ReleaseDiagnostics (1), OperationRecoveryCoordinator (2).
- [x] Preserve the read-only inventory and categories: recoverable PREPARED/RETRYABLE, quarantined, rejected, unsupported (missing handler), other nonterminal, incomplete attempts and manual reviews, with the same item fields and counts. No status mutation, recovery execution or quarantine action was added.
- [x] Add Core Foundation delegation coverage; update the System Safety UX source assertion to the public API. The recovery coordinator's read-only preview still precedes confirmation and lock acquisition.

Fresh AST totals: **125** cross-module private call edges, **87** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,629 / 1,754 (92.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2043](https://github.com/brusvv/dots_inventory-/actions/runs/47630368764), [Package Build #2608](https://github.com/brusvv/dots_inventory-/actions/runs/47630368871), [Release Pipeline #2662](https://github.com/brusvv/dots_inventory-/actions/runs/47630368757) — all PASS. AST artifact `15978989869`; production candidate `15979815461`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3ValidateSupplyPlanningDates_` (3 cross-module calls; owned by SupplyDomain). Preserve the configured/local calendar-day comparison, future store-order-date rejection, expected-arrival-before-order-date rejection and exact errors; the helper returns `true` for valid input.

## S6az — SupplyDomain public planning-date validator API (2026-12-06)

**Verified source/test HEAD:** `2cb3a3c26cf7a0352819d63de40d1a1768ec54aa`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3ValidateSupplyPlanningDates(orderCreatedInStoreDate, expectedReceivedDate)` as the public SupplyDomain facade; retain the private validator.
- [x] Replace all 3 cross-module calls: HistoricalSupply (1), SupplyFullEdit (2).
- [x] Preserve configured/local calendar-day comparison and exact validation rules: store-order date cannot be in the future; expected arrival cannot precede the store-order date; valid input returns `true`. Existing error messages remain unchanged.
- [x] Add Core Foundation delegation coverage.

Fresh AST totals: **122** cross-module private call edges, **86** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,632 / 1,754 (93.0%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2044](https://github.com/brusvv/dots_inventory-/actions/runs/47630562169), [Package Build #2610](https://github.com/brusvv/dots_inventory-/actions/runs/47630562156), [Release Pipeline #2664](https://github.com/brusvv/dots_inventory-/actions/runs/47630562172) — all PASS. AST artifact `15980020276`; production candidate `15979965263`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3HasUnsavedSupplyFormChanges_` (3 cross-module calls; owned by SupplyDomain). It reads the form's saved baseline hash and compares it with the current form-state hash; when no baseline exists, it uses the legacy user-data check. Preserve this fail-safe legacy fallback and read-only behavior; update the Supply Workspace UX source assertion when migrating callers.

## S6ba — SupplyDomain public unsaved-form detector API (2026-12-06)

**Verified source/test HEAD:** `edbc4475136208a7b134daff47610d0470ec9b53`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3HasUnsavedSupplyFormChanges(sheet)` as the public SupplyDomain facade; retain the private detector and same-module calls.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1), SupplyFormEvents (1), HistoricalSupply (1).
- [x] Preserve read-only dirty-state detection: compare the current form-state hash with the stored baseline; if no baseline exists, fail safe through the legacy user-data check. No sheet writes, baseline resets or selector changes are performed by the detector.
- [x] Add Core Foundation delegation coverage. Update the Supply Workspace UX source assertion to the public API; retain tests that verify the caller's discard-confirmation flow.

Fresh AST totals: **119** cross-module private call edges, **85** helper targets, **30** caller files and **76** file pairs; cumulative reduction **1,635 / 1,754 (93.2%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2045](https://github.com/brusvv/dots_inventory-/actions/runs/47630774541), [Package Build #2612](https://github.com/brusvv/dots_inventory-/actions/runs/47630774271), [Release Pipeline #2666](https://github.com/brusvv/dots_inventory-/actions/runs/47630774358) — all PASS. AST artifact `15979945320`; production candidate `15979312707`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SetSupplyFormStateBaseline_` (3 cross-module calls; owned by SupplyDomain). It writes the current form-state hash to the baseline cell, clears the pending/previous selector range, and returns the hash. Preserve this exact side-effect boundary and default-sheet behavior; update the two Supply Workspace UX source assertions to the public facade.

## S6bb — SupplyDomain public form-baseline setter API (2026-12-06)

**Verified source/test HEAD:** `05f5035f966dc0946a6c0130ebc9685fb62b4f74`. The first Release Pipeline run caught one incorrect test expectation: the baseline reset inside SupplyDomain itself must remain a private same-module call. The test was corrected to assert that private call while asserting the public facade only at the cross-module SupplyReceiving caller. All CI gates pass on the verified HEAD below.

- [x] Add `di3SetSupplyFormStateBaseline(sheet)` as the public SupplyDomain facade; keep `di3SetSupplyFormStateBaseline_()` for same-module use.
- [x] Replace all 3 cross-module calls: SupplyReceiving (1), HistoricalSupply (2).
- [x] Preserve the exact side-effect boundary: calculate the current form-state hash, write it to the baseline cell, clear the pending-selector/previous-selector range, and return the hash. Default to the configured supply form sheet when no sheet is supplied.
- [x] Add Core Foundation delegation coverage. Update the two Supply Workspace UX source assertions for the cross-module calls; retain the private assertion for the owner module's same-module save path.

Fresh AST totals: **116** cross-module private call edges, **84** helper targets, **30** caller files and **75** file pairs; cumulative reduction **1,638 / 1,754 (93.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2047](https://github.com/brusvv/dots_inventory-/actions/runs/47631125852), [Package Build #2615](https://github.com/brusvv/dots_inventory-/actions/runs/47631125760), [Release Pipeline #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47631125805) — all PASS. AST artifact `15980141035`; production candidate `15980365020`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SetFilterRangePreservingCriteria_` (3 cross-module calls; owned by MenuAndFilterUtils). It recreates a sheet filter only when the target range changes, copies criteria in the overlapping columns, removes the old filter before creating the replacement, restores each criterion independently and returns restore errors rather than aborting the whole restoration. Preserve this order and result shape.

## S6bc — MenuAndFilterUtils public filter-range preservation API (2026-12-06)

**Verified source/test HEAD:** `3e770822ad41b0b13b28b508e84d9a169bb91d07`. Quality Gates, Package Build, Release Pipeline and GitHub branch-selector checks all PASS.

- [x] Add `di3SetFilterRangePreservingCriteria(sheet, targetRange)` as the public MenuAndFilterUtils facade; retain the private implementation.
- [x] Replace all 3 cross-module calls: ProductCatalog (1), SupplyReceiving (1), OrderWorkspace (1).
- [x] Preserve filter resize behavior: validate both inputs; snapshot criteria only across the old/new column overlap (copy/build when supported); return unchanged when row/column/dimensions match; otherwise remove the old filter, create the new range filter, restore each criterion independently and report per-column restore errors without aborting the rest.
- [x] Add Core Foundation delegation coverage. No existing test monkey-patches or directly references the private helper.

Fresh AST totals: **113** cross-module private call edges, **83** helper targets, **30** caller files and **72** file pairs; cumulative reduction **1,641 / 1,754 (93.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI: [Quality Gates #2048](https://github.com/brusvv/dots_inventory-/actions/runs/47631459725), [Package Build #2617](https://github.com/brusvv/dots_inventory-/actions/runs/47631459651), [Release Pipeline #2671](https://github.com/brusvv/dots_inventory-/actions/runs/47631459659), [Branch Selector #256](https://github.com/brusvv/dots_inventory-/actions/runs/47631459710) — all PASS. AST artifact `15979926359`; production candidate `15980150803`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildOrderFinancialPlan_` (2 cross-module calls in OrderWorkspace; owned by OrderDomain). It is a pure calculation that validates/normalizes order lines, applies cent rounding, computes buyer/seller commission split and discounts, and derives estimated FIFO cost/profit. Preserve all validation, backward-compatibility and integer-minor-unit semantics; keep direct private tests in OrderTests.

## S6bd — OrderDomain public financial-plan API (2026-12-06)

**Verified source/test HEAD:** `9d14a7d7bdbc9b87da7a6af16d8608cc2a2bed4b`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildOrderFinancialPlan(input)` as the public OrderDomain facade; keep `di3BuildOrderFinancialPlan_()` as the private implementation and same-module call target.
- [x] Replace both cross-module calls in OrderWorkspace: order preview and historical-sale preview. Keep all direct unit tests in OrderTests on the private implementation.
- [x] Preserve the pure calculation contract: line/product validation and duplicate rejection, integer quantities, cent-rounded unit and line prices, estimated FIFO costs, commission and discount rate validation, legacy `commission_enabled` compatibility, buyer/seller commission payer split, commission on gross goods before discount, integer-minor-unit arithmetic, and returned plan fields. No calculation, rate, rounding or settlement policy changed.
- [x] Add Core Foundation delegation coverage with the exact input object and return object; no existing test monkey-patches or source assertions required changes.

Fresh AST totals: **111** cross-module private call edges, **82** helper targets, **30** caller files and **71** file pairs. This is 2 fewer private cross-module edges than S6bc and a cumulative reduction of **1,643 / 1,754 (93.7%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2049](https://github.com/brusvv/dots_inventory-/actions/runs/47635007572) — PASS.
- [Package Build #2619](https://github.com/brusvv/dots_inventory-/actions/runs/47635007521) — PASS.
- [Release Pipeline #2673](https://github.com/brusvv/dots_inventory-/actions/runs/47635007520) — PASS.
- AST artifact: `15981690700`; production candidate artifact: `15981715693`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3EnsureSupplyStatusHistory_` (3 cross-module calls from HistoricalSupply; owned by SupplyReceiving). Preserve idempotent event detection, append shape, operation-initiator attribution and return value; keep same-module receiving/status transitions on the private implementation.

## S6be — SupplyReceiving public status-history persistence API (2026-12-06)

**Verified source/test HEAD:** `e01b80ea09edc856433837ea80a35bf65d6c4531`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3EnsureSupplyStatusHistory(supplyId, oldStatus, newStatus, effectiveAt, operationId, comment)` as the public SupplyReceiving facade; retain `di3EnsureSupplyStatusHistory_()` as the private implementation and same-module call target.
- [x] Replace all 3 cross-module calls in HistoricalSupply (the historical CREATED, SENT and AWAITING events). Same-module status transitions and receipt/cancellation paths remain private.
- [x] Preserve idempotency matching across document type, supply ID, old/new status, operation ID and effective timestamp; preserve append row shape, initiator attribution (operation initiator when operation ID exists, otherwise current actor), comment, and boolean return semantics (false when already present, true when appended).
- [x] Add Core Foundation delegation coverage for all six arguments. Keep System Safety assertions against the private implementation body, which still contains the initiator-attribution logic.

Fresh AST totals: **108** cross-module private call edges, **81** helper targets, **30** caller files and **71** file pairs. This is 3 fewer private cross-module edges than S6bd and a cumulative reduction of **1,646 / 1,754 (93.8%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2050](https://github.com/brusvv/dots_inventory-/actions/runs/47635171711) — PASS.
- [Package Build #2621](https://github.com/brusvv/dots_inventory-/actions/runs/47635171682) — PASS.
- [Release Pipeline #2675](https://github.com/brusvv/dots_inventory-/actions/runs/47635171685) — PASS.
- AST artifact: `15980873460`; production candidate artifact: `15980763728`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3LoadSupplyFormLineSnapshot_` (2 cross-module calls from SupplyFullEdit; owned by SupplyDomain). Preserve operation-local snapshot semantics, one form-range read, read-only catalogue mode and pack-variant index shape; keep same-module resolver calls private and update only the caller-side source assertion.

## S6bf — SupplyDomain public form-line snapshot API (2026-12-06)

**Verified source/test HEAD:** `ad50d5041e94010a1c4a5d491b74d66aa08fa386`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3LoadSupplyFormLineSnapshot(readOnlyCatalog)` as the public SupplyDomain facade; keep `di3LoadSupplyFormLineSnapshot_()` as the private implementation and same-module resolver target.
- [x] Replace both cross-module calls in SupplyFullEdit: the preflight request snapshot and the final save/materialization snapshot. Same-module form-line resolution continues using the private implementation.
- [x] Preserve operation-local behavior: read the configured form line range once, load the product option index with the requested read-only catalogue mode, load the current pack-variant index, and return the same `{ values, products, variants }` shape. No persistence, cross-operation caching or reuse was introduced.
- [x] Add Core Foundation delegation coverage for both `true` and `false` catalogue modes. Update only the caller-side source assertion; keep private implementation/source assertions and the same-module resolver assertion intact.

Fresh AST totals: **106** cross-module private call edges, **80** helper targets, **30** caller files and **71** file pairs. This is 2 fewer private cross-module edges than S6be and a cumulative reduction of **1,648 / 1,754 (93.9%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2051](https://github.com/brusvv/dots_inventory-/actions/runs/47635363649) — PASS.
- [Package Build #2623](https://github.com/brusvv/dots_inventory-/actions/runs/47635363607) — PASS.
- [Release Pipeline #2677](https://github.com/brusvv/dots_inventory-/actions/runs/47635363620) — PASS.
- AST artifact: `15981279032`; production candidate artifact: `15981980172`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next audit note:** `di3CreateSpreadsheetBackupInternal_` has three cross-module callers, but it is intentionally an internal worker whose callers may already hold the shared mutation lock. Do not expose a facade until the lock contract is audited; a wrapper that silently acquires another lock could change setup, FIFO rebuild and money-migration behavior. Prefer a pure/domain helper for the next bounded facade.

## S6bg — ProductIdentity public identity-part normalization API (2026-12-06)

**Verified source/test HEAD:** `df7e57725905525572736b8dcd24c2f1e03c4363`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3NormalizeIdentityPart(value)` as the public ProductIdentity facade; retain `di3NormalizeIdentityPart_()` as the private implementation and same-module helper for identity-key and diameter normalization.
- [x] Replace both cross-module calls in ProductsRepository's legacy date-coerced diameter repair path.
- [x] Preserve NFKC normalization via the shared text normalizer, trim, whitespace collapse and lowercase conversion exactly. No transliteration, locale-sensitive casing, punctuation removal or identity-key format change.
- [x] Add Core Foundation delegation coverage for the exact input and return value; retain existing direct tests of the private helper.

Fresh AST totals: **104** cross-module private call edges, **79** helper targets, **29** caller files and **70** file pairs. This is 2 fewer private cross-module edges than S6bf and a cumulative reduction of **1,650 / 1,754 (94.1%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2052](https://github.com/brusvv/dots_inventory-/actions/runs/47635535927) — PASS.
- [Package Build #2625](https://github.com/brusvv/dots_inventory-/actions/runs/47635536012) — PASS.
- [Release Pipeline #2679](https://github.com/brusvv/dots_inventory-/actions/runs/47635535972) — PASS.
- AST artifact: `15980649938`; production candidate artifact: `15980953845`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3SupplyItemToRow_` (2 cross-module calls from SupplyFullEdit and SupplyCorrectionOperation; owned by SupplyDomain). Preserve the 19-column row mapping, existing item ID/created_at retention, generated UUID and timestamp for new rows, and current timestamp update. Keep the owner module's same-module call private.

**Explicitly deferred:** `di3GetOrCreatePackVariant_` is an already-lock-held internal worker. Its cross-module callers run inside the shared mutation lock, while the public `di3GetOrCreatePackVariant()` acquires that lock. Do not replace those calls with the locking public entry point or introduce nested-lock behavior without a separate lock-contract redesign.

## S6bh — SupplyDomain public supply-item row mapper API (2026-12-06)

**Verified source/test HEAD:** `3c18924cfaaea2884eab0a980407f6806f9c50ac`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3SupplyItemToRow(supplyId, line, lineNo, existing)` as the public SupplyDomain facade; keep `di3SupplyItemToRow_()` as the private implementation and same-module writer target.
- [x] Replace both cross-module calls: SupplyFullEdit and SupplyCorrectionOperation. Same-module SupplyDomain persistence remains private.
- [x] Preserve the 19-column V3_SupplyItems row mapping, supplied line order, existing `supply_item_id` and `created_at` retention, UUID/time generation for new rows, and `updated_at` refresh. No field order, defaults or persistence behavior changed.
- [x] Add Core Foundation delegation coverage for all four arguments and return value. No existing tests monkey-patched or asserted this helper directly.

Fresh AST totals: **102** cross-module private call edges, **78** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bg and a cumulative reduction of **1,652 / 1,754 (94.2%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2053](https://github.com/brusvv/dots_inventory-/actions/runs/47635774658) — PASS.
- [Package Build #2627](https://github.com/brusvv/dots_inventory-/actions/runs/47635774646) — PASS.
- [Release Pipeline #2681](https://github.com/brusvv/dots_inventory-/actions/runs/47635774618) — PASS.
- AST artifact: `15982065589`; production candidate artifact: `15982100504`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionReceiptRows_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrectionExecutionCore). Review row construction, actor attribution, event/ledger sequence fields and source immutability; preserve the pure builder contract and existing direct tests.

## S6bi — SupplyCorrectionExecutionCore public receipt-row builder API (2026-12-06)

**Verified source/test HEAD:** `f1fc83698fab0c9745d64ce6a25628982004d9de`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionReceiptRows(operationId, payload)` as the public SupplyCorrectionExecutionCore facade; retain `di3BuildSupplyCorrectionReceiptRows_()` as the private implementation and same-module target.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: payload construction and immutable-source verification.
- [x] Preserve fail-closed validation of operation ID and non-empty replacement lines; uniqueness of movement/lot/event IDs; required supply-item/product/pack identities; safe positive quantity; finite nonnegative unit cost; safe nonnegative minor-unit total; allowed KNOWN/FREE cost status; valid effective/recorded timestamps; required ledger sequence; and exact 13/11/15-column ledger/detail/lot row shapes.
- [x] Preserve operation-initiator attribution, currency fallback and immutable append-only row construction. Add Core Foundation delegation coverage; retain direct builder tests in SupplyCorrectionExecutionCoreTests.

Fresh AST totals: **100** cross-module private call edges, **77** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bh and a cumulative reduction of **1,654 / 1,754 (94.3%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2054](https://github.com/brusvv/dots_inventory-/actions/runs/47635935995) — PASS.
- [Package Build #2629](https://github.com/brusvv/dots_inventory-/actions/runs/47635935970) — PASS.
- [Release Pipeline #2683](https://github.com/brusvv/dots_inventory-/actions/runs/47635935987) — PASS.
- AST artifact: `15980754927`; production candidate artifact: `15981752867`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionAllocationAudit_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrection). Review how allocation evidence is derived from immutable source rows, ordering, rounding and reconciliation totals before exposing a public facade.

## S6bj — SupplyCorrection public FIFO allocation-audit API (2026-12-06)

**Verified source/test HEAD:** `f888106309264b7357ff045a754159baf305bf88`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionAllocationAudit(sourceLines, allocationMatches)` as the public SupplyCorrection facade; retain `di3BuildSupplyCorrectionAllocationAudit_()` as the private implementation and same-module target.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: immutable source verification and archived FIFO allocation verification.
- [x] Preserve validation of source-lot remaining/initial quantities; unique allocation IDs; lot/product/CONSUME/cost-status ownership; UNKNOWN-vs-monetary allocation rules; safe nonnegative minor-unit costs; exact consumed + remaining reconciliation; and exact expected allocated-minor cost reconciliation.
- [x] Preserve the existing in-memory enrichment of source-line objects with `consumed_quantity` and `allocation_count`, stable allocation row projection/sorting by allocation ID, and SHA-256 fingerprint. The helper performs no persistent writes; it does mutate the supplied source-line objects as before.
- [x] Add Core Foundation delegation coverage for both evidence inputs. No existing tests monkey-patched or asserted this helper directly.

Fresh AST totals: **98** cross-module private call edges, **76** helper targets, **29** caller files and **69** file pairs. This is 2 fewer private cross-module edges than S6bi and a cumulative reduction of **1,656 / 1,754 (94.4%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2055](https://github.com/brusvv/dots_inventory-/actions/runs/47636180874) — PASS.
- [Package Build #2631](https://github.com/brusvv/dots_inventory-/actions/runs/47636180771) — PASS.
- [Release Pipeline #2685](https://github.com/brusvv/dots_inventory-/actions/runs/47636180796) — PASS.
- AST artifact: `15981499578`; production candidate artifact: `15981977021`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3BuildSupplyCorrectionReturnLotRevaluations_` (2 cross-module calls from SupplyCorrectionFifoPreview; owned by SupplyCorrectionFifoIntegration). Preserve strict one-to-one mapping between returned lots, effective source lots and candidate dispatch allocations; canonical dispatch-before-return ordering; KNOWN/FREE/UNKNOWN minor-unit valuation; immutable source-allocation fingerprints; and sorted result fingerprint. Keep direct tests in SupplyCorrectionFifoIntegrationTests on the private implementation.

## S6bk — SupplyCorrectionFifoIntegration public return-lot revaluation API (2026-12-06)

**Verified source/test HEAD:** `cdcfe903ac2b37bf696dcfa0002d2ad83fd57ea9`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3BuildSupplyCorrectionReturnLotRevaluations(returnLines, returnLotRows, candidateAllocations, effectiveLotRows)` as the public SupplyCorrectionFifoIntegration facade; retain the private builder.
- [x] Replace both cross-module calls in SupplyCorrectionFifoPreview: candidate replay planning and verified replay comparison. Keep direct tests in SupplyCorrectionFifoIntegrationTests on the private implementation.
- [x] Preserve strict one-to-one mapping between immutable returned lines, persisted return lots, effective source lots and candidate dispatch allocations; reject missing/duplicate identities, mismatched products/quantities and ambiguous source roots.
- [x] Preserve canonical dispatch-before-return ordering (`effective_at → recorded_at → movement_id`), KNOWN/FREE/UNKNOWN valuation rules, minor-unit-derived unit cost, source-allocation fingerprint, deterministic record sorting and final fingerprint. Inputs remain read-only; the function only constructs revaluation records.
- [x] Add Core Foundation delegation coverage for all four input collections.

Fresh AST totals: **96** cross-module private call edges, **75** helper targets, **28** caller files and **68** file pairs. This is 2 fewer private cross-module edges than S6bj and a cumulative reduction of **1,658 / 1,754 (94.5%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2056](https://github.com/brusvv/dots_inventory-/actions/runs/47636525272) — PASS.
- [Package Build #2633](https://github.com/brusvv/dots_inventory-/actions/runs/47636525278) — PASS.
- [Release Pipeline #2687](https://github.com/brusvv/dots_inventory-/actions/runs/47636525280) — PASS.
- AST artifact: `15982361586`; production candidate artifact: `15981803530`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3AppendSupplyCorrectionRelationEvents_` (2 cross-module calls from SupplyCorrectionOperation; owned by SupplyCorrectionRelations). Review append idempotency, relation identity validation, event ordering and partial-write/retry behavior before exposing a public facade.

## S6bl — SupplyCorrectionRelations public relation-event append API (2026-12-06)

**Verified source/test HEAD:** `aaf68c74ed8b205569d9940d430d854496f89f25`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3AppendSupplyCorrectionRelationEvents(relations, eventType, operationId, detailsByRelationId)` as the public SupplyCorrectionRelations facade; retain the private writer.
- [x] Replace both cross-module calls in SupplyCorrectionOperation: PREPARED and COMMITTED relation-event stages. Keep direct tests in SupplyCorrectionRelationTests on the private implementation.
- [x] Preserve event-type validation, non-empty operation/relations requirement, unique relation IDs, existing event identity `relation_id|operation_id|event_type`, duplicate sequence detection, relation metadata validation, JSON size limit and exact 17-column event row shape.
- [x] Preserve retry idempotency: an existing event is skipped only if metadata and details JSON match exactly; newly appended rows are read back and verified; partial appends fail closed so retry appends only missing events. Preserve the final sequence-integrity scan and `{ appended, skipped_existing }` result.
- [x] Preserve the lock boundary: the implementation itself calls `di3WithLock`, which safely reuses an execution-local outer lock. The public facade delegates directly and does not add another lock layer.
- [x] Add Core Foundation delegation coverage for all four arguments.

Fresh AST totals: **94** cross-module private call edges, **74** helper targets, **28** caller files and **67** file pairs. This is 2 fewer private cross-module edges than S6bk and a cumulative reduction of **1,660 / 1,754 (94.6%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2057](https://github.com/brusvv/dots_inventory-/actions/runs/47636755741) — PASS.
- [Package Build #2635](https://github.com/brusvv/dots_inventory-/actions/runs/47636755659) — PASS.
- [Release Pipeline #2689](https://github.com/brusvv/dots_inventory-/actions/runs/47636755671) — PASS.
- AST artifact: `15982430944`; production candidate artifact: `15981937252`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3GetFifoIntegrityDiagnostics_` (2 cross-module calls from ReleaseDiagnostics and MoneyMigration; owned by IncrementalFifo). It is a read-only multi-table consistency report. Preserve all error/warning accumulation, replay-archive diagnostics, money/FIFO reconciliation and the exact `{ ok, errors, warnings, summary }` result. Keep the menu action's same-module private call unchanged.

## S6bm — IncrementalFifo public integrity-diagnostics API (2026-12-06)

**Verified source/test HEAD:** `62eaa4197b47f32778bc92fa516b31f847130b13`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- [x] Add `di3GetFifoIntegrityDiagnostics()` as the public IncrementalFifo facade; retain `di3GetFifoIntegrityDiagnostics_()` as the private implementation and same-module menu-action target.
- [x] Replace both cross-module calls: ReleaseDiagnostics and MoneyMigration.
- [x] Preserve read-only behavior and the exact `{ ok, errors, warnings, summary }` result. The report still reads ledger, details, lots, allocations, per-product FIFO state and replay archives; validates movement/lot/allocation links, sequence uniqueness, quantity and minor-unit cost reconciliation, product cursors and remaining stock; combines replay-archive findings; and reports state-version/sequence-cursor warnings.
- [x] Add Core Foundation delegation coverage. Keep the Supply Workspace UX assertion against the private call inside `di3RunFifoIntegrityCheck`, since that call is same-module and must not be migrated.

Fresh AST totals: **92** cross-module private call edges, **73** helper targets, **28** caller files and **65** file pairs. This is 2 fewer private cross-module edges than S6bl and a cumulative reduction of **1,662 / 1,754 (94.8%)**. All 67 production modules remain present; zero duplicate globals, parse errors, unresolved callbacks, top-level initializer cycles or production SCCs.

CI evidence on the exact HEAD:
- [Apps Script Quality Gates #2058](https://github.com/brusvv/dots_inventory-/actions/runs/47637107557) — PASS.
- [Package Build #2637](https://github.com/brusvv/dots_inventory-/actions/runs/47637107471) — PASS.
- [Release Pipeline #2691](https://github.com/brusvv/dots_inventory-/actions/runs/47637107504) — PASS.
- AST artifact: `15981718524`; production candidate artifact: `15982665774`.

No Apps Script runtime, live spreadsheet, Drive data, migration or production deployment was touched.

**Next bounded candidate for audit:** `di3GetActiveRunAllocations_` (2 cross-module calls from OrderWorkflow and WarehouseViews; owned by StockCore). Preserve the latest-run metadata lookup and the current active `StockAllocations` row snapshot shape; keep same-module use private.

## S6bn–S6by — cross-module API boundary continuation (2026-12-06)

**Source/test HEAD:** `8d32ab67b71586bcc8deb54a864050471f7ea492`. All three CI workflows passed on this exact code/test HEAD; this documentation checkpoint is a docs-only follow-up.

### Regression follow-up: S6ak supply full-edit test failure

The failure on `c2d212902482aeefd311d7e8388cdd679b5a9b02` was confined to two source-contract assertions in `37_DI3_SupplyFullEditTests.gs`. The production call sites had correctly migrated from `di3ResolveSupplyFormLines_()` to the public `di3ResolveSupplyFormLines()`, while the two assertions still searched for the private spelling. Commit `e08723b63633188d328e7d2e79fd3336cf11c15d` updated those expectations; no supply-edit business logic was changed to address this failure. Subsequent Quality Gates, Release Pipeline and Package Build runs passed.

### Completed facade migrations

- **S6bn — BackupRestore:** exposed `di3CreateSpreadsheetBackupInternal(reason)`; migrated Setup, full FIFO rebuild and Money Migration. The caller must already own the shared mutation lock; the facade does not acquire or release it. Preserved verified-copy, flush-before-snapshot/copy and failure-report behavior. Kept the private implementation inspection in System Safety tests and updated the FIFO rebuild ordering assertion to the public entrypoint.
- **S6bo — SupplyReceiving:** exposed `di3ValidateSupplyStatusTransition(currentStatus, nextStatus)`; migrated HistoricalSupply. Preserved status normalization, state-machine checks and error messages; retained direct private-helper tests.
- **S6bp — SchemaVersioning:** exposed `di3GetSchemaVersioningReport()`; migrated ReleaseDiagnostics and InstallationPreflight. Preserved the read-only report shape, clean-baseline logic and the private implementation as the test seam.
- **S6bq — SupplyDomain:** exposed `di3GetCurrentSupplyFormSelector(sheet)`; migrated both SupplyFormEvents call sites. Preserved the current edit-supply ID lookup and blank fallback behavior.
- **S6br — SettingsRepository:** exposed `di3GetDocumentMonthCodes()`; migrated SupplyDomain and OrderDomain. Preserved default-list copying and configured-value normalization.
- **S6bs — StockCore:** exposed `di3NextMovementDisplayCode(existingRows)`; migrated SupplyReceiving and SupplyCorrectionOperation. Preserved supplied-row max calculation, append-only last-row fast path and legacy-column fallback. Existing tests that monkey-patch the private helper remain valid through delegation.
- **S6bt — SchemaRegistry:** exposed `di3ValidateExistingCoreSchemas()`; migrated ReleaseDiagnostics and SchemaVersioning. Preserved read-only validation, legacy-compatible header variants and issue list; retained private monkey-patching in System Safety tests.
- **S6bu — CryptoServices:** migrated SupplyDomain and SupplyFullEdit to the already-existing public `di3Sha256JsonHex(value)` facade. Preserved JSON.stringify + SHA-256 + UTF-8 + lowercase-hex behavior; did not consolidate the separate OperationState hash implementation in this step.
- **S6bv — SupplyDomain:** exposed `di3CompareSupplyOrderChronology(...)`; migrated SupplyReceiving. Preserved newest store-order date first, undated legacy rows last, system-created timestamp tie-break and supply-number final tie-break.
- **S6bw — PackVariants:** exposed `di3BuildPackVariantKey(productId, unitsPerPack)`; migrated SupplyDomain. Preserved product-ID validation, positive-integer validation and the existing unit-separator key format.
- **S6bx — ProductIdentity:** exposed `di3CreateProductLabel(brand, model, diameter)`; migrated StockCore. Preserved text/diameter normalization and display formatting; retained direct private-helper tests.
- **S6by — IncrementalFifo:** exposed `di3BuildFifoAllocationSnapshotFingerprint(allocationRows)` and `di3BuildFifoLotCacheSnapshot(lotRows, remainingByLotId, productId)`; migrated SupplyCorrectionOperation. Preserved stable row ordering, 14-column allocation projection, product filtering, remaining-quantity overlays and lot-ID ordering.

### Verified architecture state

Fresh AST artifact from Quality Gates: `15985181505`.

- Production source modules: **67**
- Top-level symbols: **1,008**; function declarations: **905**
- Function call edges: **3,151**; cross-file call edges: **1,935**
- Cross-module private call edges: **68** (down from the original **1,754** baseline: **1,686 fewer / 96.1% reduction**)
- Private helper targets: **59**; caller files: **25**; file pairs: **50**
- Duplicate globals: **0**; unresolved callbacks: **0**; parse errors: **0**
- Top-level initializer cycles: **0**; production strongly connected components: **0**

### CI evidence on exact source/test HEAD `8d32ab67`

- [Apps Script Quality Gates #2071](https://github.com/brusvv/dots_inventory-/actions/runs/47643422712) — PASS.
- [Package Build #2651](https://github.com/brusvv/dots_inventory-/actions/runs/47643422750) — PASS.
- [Release Pipeline #2705](https://github.com/brusvv/dots_inventory-/actions/runs/47643422693) — PASS.
- AST artifact: `15985181505`; production candidate artifact: `15984778510`.

This is source and CI verification only. No Apps Script runtime, live Google Sheets, Drive backup/restore, migration, production FIFO rebuild or deployment was performed. Neither `dev` nor `main` was changed.

**Next bounded audit candidate:** `di3GetLatestFifoAllocationRun_` (one remaining cross-module call from OrderWorkflow; owned by StockCore). Inspect latest-run selection, ordering and returned metadata shape before deciding whether to expose a facade. The two-call readiness/migration helpers remain higher-risk and are not selected without a separate behavior review.

---

## Execution checkpoint — 2026-12-06, S6bz–S6ci

**Latest source/test HEAD:** `e01b1ee16bb2878dd03e07574feef1cbcbc047c1`  
**Current feature branch HEAD:** `eed293bb7fe2693581475f951f4c0189b4f258f5` (test-only correction after the S6ci caller migration).

The API-boundary cleanup advanced through ten bounded migrations, S6bz–S6ci. The complete list, contracts and current AST evidence are in the [M1 function inventory](M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md).

**Latest verified AST checkpoint (2026-12-06):** source/test HEAD `e01b1ee16bb2878dd03e07574feef1cbcbc047c1`; branch HEAD after test-only assertion fix `eed293bb7fe2693581475f951f4c0189b4f258f5`.

- Production modules: **67**; top-level symbols / unique globals: **1,018**; functions: **915**.
- Function call edges: **3,161**; cross-file call edges: **1,935**; cross-module private call edges: **59**.
- Private helper targets / caller files / file pairs: **50 / 23 / 42**.
- Original private cross-module baseline: **1,754**; reduction: **1,695 / 1,754 (96.64%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **359**.
- Bundle: 67 modules, **1,445,664 bytes**, SHA-256 `58b3c5059773403d452950be07be29c6a488c4b273bf189e9a1989b30aafab1e`.

This is source/AST/CI evidence only; it is not Google Apps Script runtime acceptance.

- [Apps Script Quality Gates #2085](https://github.com/brusvv/dots_inventory-/actions/runs/47644954393) — PASS.
- [Package Build #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47644954509) — PASS.
- [Release Pipeline #2723](https://github.com/brusvv/dots_inventory-/actions/runs/47644954398) — PASS.
- AST artifact: [15985901485](https://github.com/brusvv/dots_inventory-/actions/runs/47644954393/artifacts/15985901485); production candidate artifact: [15985408547](https://github.com/brusvv/dots_inventory-/actions/runs/47644954393/artifacts/15985408547).


### Phase status

- **M1 — function ownership/inventory:** baseline inventory exists and is being incrementally reconciled with exact call-site/AST results; not considered fully closed until all owners, callers, effects and tests are reconciled.
- **M2 — boundary contracts:** ongoing. The underscore/private cross-file call count is down to 59; high-risk mutable helpers remain for explicit audit.
- **M3 — physical folder decomposition:** not started as a bulk move. Only the previously existing `github_updater/` and `core/dates/` subtrees exist; preserve the 67-file manifest order.
- **M4 — QA/probe organization:** not started; QA remains 19 modules and runtime probes 13 files.
- **M5 — static verification:** latest AST and all three CI workflow families pass on the current branch HEAD.
- **M6/M7 — Apps Script runtime / RC9 acceptance:** not performed; separate disposable runtime environment remains required.
- **M8 — dev integration:** not started; do not merge or alter `dev`/ `main` as part of this checkpoint.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment or release publication was performed.

---

## Execution checkpoint — 2026-12-06, S6cj–S6cl

Latest source/test HEAD: `4007dca71898f30535852f43c410d17b474b03af`.

Three low-risk API boundary migrations were completed. The complete migration list and behavior contracts are in the [M1 function inventory](M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md).

**Latest verified AST checkpoint:** production/test source at `4007dca71898f30535852f43c410d17b474b03af`; CI run on the exact commit.

- Production modules: **67**; top-level symbols / unique globals: **1,021**; functions: **918**.
- Function call edges: **3,164**; cross-file call edges: **1,935**; cross-module private call edges: **56**.
- Private helper targets / caller files / file pairs: **47 / 22 / 40**.
- Original private cross-module baseline: **1,754**; reduction: **1,698 / 1,754 (96.81%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **359**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2087](https://github.com/brusvv/dots_inventory-/actions/runs/47647980004) — PASS.
- [Package Build #2669](https://github.com/brusvv/dots_inventory-/actions/runs/47647980020) — PASS.
- [Release Pipeline #2723](https://github.com/brusvv/dots_inventory-/actions/runs/47647980024) — PASS.
- AST artifact: [15986198979](https://github.com/brusvv/dots_inventory-/actions/runs/47647980004/artifacts/15986198979); production candidate: [15986712312](https://github.com/brusvv/dots_inventory-/actions/runs/47647980004/artifacts/15986712312).


- M1 inventory/reconciliation: ongoing.
- M2 public boundary cleanup: ongoing; 56 cross-module private call edges remain.
- M3 physical folder decomposition: first bounded rename-only slice completed; broader migration remains in progress. Manifest order remains explicit and unchanged.
- M4 QA/probe organization: not started.
- M5 static/CI verification: PASS on the exact source/test HEAD above.
- M6 Apps Script runtime acceptance and M7 RC9: not performed.
- M8 dev integration: not started; `dev` and `main` remain untouched.

No live Sheets, Drive backup/restore, schema migration, FIFO rebuild or deployment was performed.

---

## S6cm — safe OperationExecutor recovery API boundaries (2026-12-06)

**Source/test HEAD:** `b23e39623176c878606b57466fbd8d28f6dce3b6`. All three CI workflow families PASS on this exact source/test HEAD.

### Completed API-boundary migrations

- **OperationExecutor → IncrementalFifo:** added `di3GetOperationAttemptRows(operationId)`, a read-only facade over the attempt journal. FIFO quarantine resolution now reads the durable attempt rows through the public contract; the private helper and its internal call sites remain unchanged. The existing `[]` behavior for a blank operation ID or absent journal sheet and the `{ row_number, values }` row shape are preserved.
- **OperationExecutor → IncrementalFifo:** added `di3HasOperationHandler(operationType)`, a read-only boolean capability check. It reports whether a registered handler exists without returning or exposing executable domain-handler functions. FIFO quarantine resolution now uses this predicate.
- **OperationExecutor → StockCore:** added `di3MarkOperationErrorDisposition(error, disposition)`; StockCore uses it for the existing preflight rejection path. The private implementation retains the allowed dispositions (`REJECTED`, `RETRYABLE`, `QUARANTINED`), error identity behavior and quarantine marker semantics.
- **OperationExecutor → SettingsRepository:** replaced the one-line private `di3SettingsActor_()` alias with the existing public `di3GetActorEmail()` accessor. The alias delegated directly to that accessor; actor resolution semantics are unchanged.

All three new facades delegate to retained private implementations and have Core Foundation delegation tests. The FIFO quarantine regression now stubs the public capability/read facades at its isolated module boundary. No operation execution, status transition, lock, retry, payload, FIFO, journal-write or business-domain logic was changed.

### Operation execution and recovery audit

- `di3ExecutePreparedOperation()` is the public mutation boundary. It acquires the shared ScriptLock, re-reads the durable operation by ID, verifies unique operation and idempotency identities, then dispatches only a pending operation.
- The executor verifies the immutable payload before writing a durable `STARTED` attempt row; the attempt row is verified before the domain handler can write business data.
- A successful handler is followed by the terminal `COMMITTED` transition. Attempt-journal completion is best-effort after commit. Failure handling re-reads durable state and never downgrades a terminal status after a lost write acknowledgement.
- Retry eligibility remains bounded by configured max attempts, stale-attempt timeout and exponential backoff. Ambiguous or integrity failures remain fail-closed; exhausted attempts enter quarantine.
- Manual quarantine release still requires explicit confirmation, a reconciliation reason, no unfinished attempts, and re-verification of the immutable payload. A `MANUAL_REOPEN` audit row is persisted before the operation becomes `RETRYABLE`; it is not automatically executed.
- `di3RecoverAllPendingOperations()` shows the read-only confirmation before taking the lock, then rechecks and recovers operation types sequentially inside one outer lock. Nested `di3WithLock()` calls reuse the execution-local lock-depth counter; they do not acquire a second native ScriptLock.
- FIFO replay resolution appends and verifies `MANUALLY_RESOLVED` and updates the FIFO run before attempting a linked operation requeue outside that FIFO lock. A requeue failure is reported separately and does not undo the already-recorded FIFO resolution.

These are audit findings, not new runtime acceptance evidence. The orchestration, execution, recovery and lock mechanisms were deliberately left unchanged.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,025**; function declarations: **922**.
- Function call edges: **3,168**; cross-file call edges: **1,935**; cross-module private call edges: **52**.
- Private helper targets / caller files / file pairs: **43 / 22 / 38**.
- Original private cross-module baseline: **1,754**; reduction: **1,702 / 1,754 (97.04%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2091](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655) — PASS.
- [Package Build #2675](https://github.com/brusvv/dots_inventory-/actions/runs/47648908632) — PASS.
- [Release Pipeline #2729](https://github.com/brusvv/dots_inventory-/actions/runs/47648908736) — PASS.
- AST artifact: [15987790618](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655/artifacts/15987790618); production candidate: [15987920133](https://github.com/brusvv/dots_inventory-/actions/runs/47648908655/artifacts/15987920133).
- Candidate bundle SHA-256: `f41616bfd78799679d7371193a2809c770bc674ef37a31ecc496677414b50fc9`.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

### Phase status after S6cm

- **M1:** ongoing; function inventory and owner/caller reconciliation continue.
- **M2:** ongoing; 52 cross-module private calls remain (97.04% reduction from baseline).
- **M3:** not started as a bulk move; 67-module manifest order unchanged.
- **M4:** not started.
- **M5:** PASS on exact source/test HEAD `b23e396`.
- **M6/M7:** runtime acceptance and RC9 remain open.
- **M8:** dev integration not started; do not merge or alter `dev` / `main`.

**Next audit candidate:** `di3AssertMoneyMinorUnitsReady_` in MoneyCore. Inspect its read-only readiness assertion and registration precondition separately from the mutating money migration path.

---

## S6cn — MoneyCore read-only readiness API (2026-12-06)

**Source/test HEAD:** `0d3964e5b13777f3280c67003098e82d9cc4a619`. Quality Gates, Package Build and Release Pipeline all PASS on this exact HEAD.

- Added `di3AssertMoneyMinorUnitsReady()` as a public MoneyCore facade and migrated the OperationExecutor registration precondition from the private `di3AssertMoneyMinorUnitsReady_()` call.
- Preserved the optional-function guard for compatibility with source sets where the MoneyCore assertion is unavailable.
- The assertion remains read-only: it reads the money/FIFO migration status and schema version, throws the same migration-required error unless both markers are READY/current, and returns `true` when ready.
- Added Core Foundation delegation coverage. The private implementation remains the behavior-test seam.
- Deliberately did **not** expose or change `di3EnsureMoneyMinorUnitsState_()`: that helper can write AppMeta readiness markers and is a separate setup/migration concern.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,026**; function declarations: **923**.
- Function call edges: **3,169**; cross-file call edges: **1,935**; cross-module private call edges: **51**.
- Private helper targets / caller files / file pairs: **42 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,703 / 1,754 (97.09%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2092](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832) — PASS.
- [Package Build #2677](https://github.com/brusvv/dots_inventory-/actions/runs/47649183839) — PASS.
- [Release Pipeline #2731](https://github.com/brusvv/dots_inventory-/actions/runs/47649183790) — PASS.
- AST artifact: [15987044581](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832/artifacts/15987044581); production candidate: [15987487270](https://github.com/brusvv/dots_inventory-/actions/runs/47649183832/artifacts/15987487270).
- Candidate bundle SHA-256: `97b096ddaacb0026d32e08e6dd82fefeb86dee3de9b0343f61f5a9c4125b30a8`.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next bounded audit candidate:** `di3GetFifoEventsForProduct_` in IncrementalFifo, called by StockCore's product FIFO valuation history. It is an in-memory projection over already-loaded ledger/detail/lot snapshots; before exposing it, preserve movement/detail validation, positive/negative direction checks, required inbound lot matching, quantity equality, date conversion and canonical FIFO event ordering.

---

## S6co — validated product FIFO event API (2026-12-06)

**Source/test HEAD:** `57eef97865095e2743742afd1714496fdd30cb44`. All three CI workflow families PASS on this exact source/test HEAD.

- Added `di3BuildFifoEventsForProduct(productId, ledgerRows, detailRows, lotRows)` in IncrementalFifo as a public facade over the retained private event builder.
- Migrated the StockCore product FIFO valuation-history caller to the public facade.
- Changed the event builder's comparator call to the existing public `di3FifoEventCompare()` facade; the private comparator implementation remains encapsulated in FifoReplayCore.
- Added behavior tests for product scoping, effective/recorded timestamp ordering, correction-inherited FIFO tie-break identity, lot attachment and fallback row numbering.
- Added fail-closed regression coverage for missing movement details, non-finite/zero quantities, invalid movement types or direction signs, missing inbound lots and lot/movement quantity mismatch.
- Added Core Foundation delegation coverage for exact argument identity and returned event-array identity.

The helper remains an in-memory projection over caller-supplied snapshots. It does not read or write Sheets, acquire locks, mutate ledger/lot rows, allocate costs or trigger replay. Existing correction aliases and the exact event ordering comparator are preserved.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,027**; function declarations: **924**.
- Function call edges: **3,170**; cross-file call edges: **1,935**; cross-module private call edges: **50**.
- Private helper targets / caller files / file pairs: **41 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,704 / 1,754 (97.15%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2093](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051) — PASS.
- [Package Build #2679](https://github.com/brusvv/dots_inventory-/actions/runs/47652931035) — PASS.
- [Release Pipeline #2733](https://github.com/brusvv/dots_inventory-/actions/runs/47652931054) — PASS.
- AST artifact: [15989181527](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051/artifacts/15989181527); production candidate: [15988669496](https://github.com/brusvv/dots_inventory-/actions/runs/47652931051/artifacts/15988669496).
- Candidate bundle SHA-256: `618e0fa31c31bc5462f68fc41d071e644c3ba395398c9a23d6139cb4eb385dfe`; installation artifact size: **5,097,108 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

## S6cq — product-scoped FIFO preflight API (2026-12-06)

**Source/test HEAD:** `f392f2905a4bf26b4b5771e521b1222c3455deb5`. All three CI workflow families PASS on this exact source/test HEAD.

- Added `di3PreflightFifoForProductScoped(...)` as a public IncrementalFifo facade over the retained private `di3PreflightFifoForProductScoped_(...)` implementation.
- Migrated the manual stock-operation handler in StockCore to the public facade.
- Confirmed the lock boundary: normal manual stock posting enters through `di3PostManualStockMovement()` under `di3WithLock()`; the registered handler is invoked by `di3ExecutePreparedOperation()`, which independently acquires/reuses the ScriptLock and re-resolves the durable operation. Recovery also runs under the lock. The preflight itself does not acquire a lock; its caller must already own ScriptLock.
- The preflight reads product-scoped ledger/lot/detail/allocation/state rows. If correction relations exist, it also builds a full correction-aware snapshot and applies FIFO order aliases and return-lot revaluations to in-memory copies.
- Candidate ledger/detail/lot arrays are copied before row-number metadata is attached or they are added to snapshots. The correction alias path also clones rows before adding alias metadata. No sheet writes, FIFO cursor changes, operation state transitions or allocation writes occur during preflight.
- Added StockCore regression coverage for candidate-copy isolation, physical row hints, the read-only tail-preflight path and its result; added Core Foundation facade-delegation coverage.
- Preserved the existing tail-plan/full-replay decision, correction projection logic, failure behavior and caller-owned lock contract. The private implementation remains the behavior-test seam.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,029**.
- Function call edges: **3,172**; cross-file call edges: **1,935**; cross-module private call edges: **48**.
- Private helper targets / caller files / file pairs: **39 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,706 / 1,754 (97.26%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation registry handlers: **0**; unresolved embedded RPC calls: **0**; parse errors: **0**.
- Unresolved direct call names: **11** (AST candidates requiring manual classification; not treated as unresolved callbacks/handlers).
- Top-level initializer SCCs: **0**; production SCCs: **0**; production file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2097](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548) — PASS.
- [Package Build #2685](https://github.com/brusvv/dots_inventory-/actions/runs/47653997438) — PASS.
- [Release Pipeline #2739](https://github.com/brusvv/dots_inventory-/actions/runs/47653997402) — PASS.
- AST artifact: [15988514982](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548/artifacts/15988514982); production candidate: [15988649709](https://github.com/brusvv/dots_inventory-/actions/runs/47653997548/artifacts/15988649709).
- Candidate bundle SHA-256: `d9c972efdaf36e6ef39b66deabadf55882656fe959af237226bf94d075132f61`; installation artifact size: **5,099,508 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next step:** classify the remaining private cross-module calls by side-effect and lock risk before choosing another facade. In particular, keep setup/migration helpers out of mechanical API exposure until their write behavior and call-time lifecycle are audited.

---

## S6cp — read-only ledger sequence index API (2026-12-06)

**Source/test HEAD:** `4b6ab727add105c718a6c818e0a69c5cb242f308`. Quality Gates, Package Build and Release Pipeline all PASS on this exact source/test HEAD.

- Added `di3GetLedgerSequenceIndex()` as a public IncrementalFifo facade over the retained private `di3ReadLedgerSequenceIndex_()` implementation.
- Migrated the SupplyCorrection runtime prerequisite audit in `58_DI3_SupplyCorrectionOperation.gs` to the public facade.
- Preserved the returned shape: `max_sequence`, physical-row-aware `rows` entries (`row_number`, `movement_id`, `product_id`, `sequence`) and `movement_count`.
- Preserved all fail-closed validation: missing schema column, partially populated rows, missing movement/product IDs, missing/non-positive/non-safe-integer sequence values, and duplicate sequence identities.
- Existing internal FIFO allocation and tail-read paths still use the private helper; their lock and sequencing behavior is unchanged. The SupplyCorrection caller already runs inside the existing `di3WithLock()` boundary; the facade does not acquire a lock itself.
- Added Core Foundation facade-delegation coverage. Existing sequence-index and FIFO-tail regression tests remain attached to the private implementation.

The facade performs read-only Spreadsheet reads and does not write sequence values, advance the FIFO cursor, allocate a sequence block or change operation state.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,027**; function declarations: **924**.
- Function call edges: **3,170**; cross-file call edges: **1,935**; cross-module private call edges: **49**.
- Private helper targets / caller files / file pairs: **40 / 21 / 37**.
- Original private cross-module baseline: **1,754**; reduction: **1,705 / 1,754 (97.21%)**.
- Duplicate globals: **0**; unresolved callbacks: **0/90**; unresolved operation handlers: **0/7**; unresolved HTML RPCs: **0/2**; parse errors: **0**.
- Top-level initializer cycles: **0**; production SCCs: **0**; application file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2094](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006) — PASS.
- [Package Build #2681](https://github.com/brusvv/dots_inventory-/actions/runs/47653150025) — PASS.
- [Release Pipeline #2735](https://github.com/brusvv/dots_inventory-/actions/runs/47653150022) — PASS.
- AST artifact: [15988779756](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006/artifacts/15988779756); production candidate: [15989416075](https://github.com/brusvv/dots_inventory-/actions/runs/47653150006/artifacts/15989416075).
- Candidate bundle SHA-256: `3e60e05612526f55ba6b9cf68fbce005ca316405273c376a6745d04ae385ef83`; installation artifact size: **5,098,035 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next bounded audit candidate:** `di3PreflightFifoForProductScoped_` in IncrementalFifo, called by StockCore before manual stock operation execution. It performs multi-table reads, applies correction aliases and may run either a tail plan or a full product replay preflight. Audit its caller's lock boundary, the candidate-vs-persisted row contract, correction projection freshness, and the guarantee that all branches remain read-only before considering a facade. `di3BuildFifoTailPlanForProduct_` remains an internal helper, not a cross-module API candidate.


## S6cr — reuse public manual movement command API (2026-12-06)

**Source/test HEAD:** `4d5eb3195d9f451eccf448285e0dff659a49c2b8`. All three CI workflow families PASS on this exact source/test HEAD.

- Migrated `di3SubmitWarehouseManagerForm()` in WarehouseManager from the private cross-module call `di3BuildManualMovementCommand_(command)` to the already-existing public facade `di3BuildManualMovementCommand(command)`.
- No new API or validation logic was introduced. The public facade delegates to the same retained private implementation; normalized command shape, product lookup, validation errors and confirmation-before-posting order remain unchanged.
- Updated the System Safety UX source-contract assertion to check the public API name. Existing Core Foundation delegation coverage for this facade remains in place.
- This removes one cross-module private call without changing stock operation, lock, idempotency or FIFO behavior.

### Latest verified AST and CI

- Production modules: **67**; top-level symbols / unique global names: **1,029**.
- Function call edges: **3,172**; cross-file call edges: **1,935**; cross-module private call edges: **47**.
- Private helper targets / caller files / file pairs: **38 / 20 / 36**.
- Original private cross-module baseline: **1,754**; reduction: **1,707 / 1,754 (97.32%)**.
- Duplicate global names: **0**; unresolved callbacks: **0/90**; unresolved operation registry handlers: **0**; unresolved embedded RPC calls: **0**; parse errors: **0**.
- Unresolved direct call names: **11** (AST candidates requiring manual classification).
- Top-level initializer SCCs: **0**; production SCCs: **0**; production file-dependency edges: **358**.

This is source/AST/CI evidence only; it is not Apps Script runtime acceptance.

- [Apps Script Quality Gates #2099](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677) — PASS.
- [Package Build #2688](https://github.com/brusvv/dots_inventory-/actions/runs/47654438623) — PASS.
- [Release Pipeline #2742](https://github.com/brusvv/dots_inventory-/actions/runs/47654438624) — PASS.
- AST artifact: [15990155405](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677/artifacts/15990155405); production candidate: [15989277899](https://github.com/brusvv/dots_inventory-/actions/runs/47654438677/artifacts/15989277899).
- Candidate bundle SHA-256: `3c7073aca22188e7488fb9e9cf88222c67cec95380ee9fc7930b2764d0d7b3d5`; installation artifact size: **5,100,403 bytes**.

No Apps Script runtime, live workbook, Drive operation, migration, FIFO rebuild, deployment, `dev` or `main` change was performed.

**Next step:** classify the remaining private cross-module calls by side-effect and lock risk before choosing another facade. Keep setup/migration helpers and operation-internal read models out of mechanical API exposure until their write behavior and allowed call-time lifecycle are audited.

## M3 execution update — 2026-12-06

The first rename-only production folder slice is complete on the modular feature branch: `30_DI3_MoneyMathCore.gs` now lives in `src/apps_script/core/money/`. Its source bytes and explicit manifest position were preserved; the source manifest, five focused test runners, source-root index and folder READMEs were updated. The `core/`, `core/dates/` and `core/money/` directories now have tailored READMEs. Production count remains 67. This is the first physical move only; the remaining 66 modules still require their own ownership/migration treatment, and mixed modules must be split rather than relocated wholesale.


The second bounded Core move is complete: `01_DI3_ProductIdentity.gs` is now in `src/apps_script/core/identity/`; the explicit manifest and FIFO replay runner were updated, and the folder README was added. Current source-tree counts: 67 production modules; 53 at the source root, 11 in GitHub Updater, and one each in Core dates, money and identity.


The first two Core moves passed all three CI workflow families on source/test HEAD `bd7fc4106dffadc8ea2d1e3424b98587d5bd016f`: Quality Gates #2124, Package Build #2733 and Release Pipeline #2787. AST confirms 67 production files, zero parse/duplicate/callback/handler/RPC/initializer-cycle/production-SCC issues and 35 cross-module private calls. Candidate bundle: 1,450,507 bytes, SHA-256 `2ca439e7caea6a1b71dbc1cb6198d9e38e84872864a3fc3ab55ead69661a14f2`.


Third M3 slice: the read-only `02_DI3_SupplyRepository.gs` adapter now lives in `infrastructure/repositories/supplies/`. The source manifest and the two focused runners that explicitly load it were updated. Folder-level READMEs were added at `infrastructure/`, `infrastructure/repositories/` and `infrastructure/repositories/supplies/`. The exact source/test HEAD `6a9faab` passed Quality Gates, Package Build and Release Pipeline; AST still reports 35 cross-module private calls, zero parse errors/duplicate globals/unresolved callbacks/operation handlers/HtmlService RPCs/initializer cycles/production SCCs. Candidate bundle: 1,450,581 bytes, SHA-256 `ef319ab98766bc67a583b77f6e27fa5183dd71d903fc430f5f1d52e3f5be4ad2`.


M3 fourth slice split the mixed ProductsRepository module. Four repository functions moved to `infrastructure/repositories/products/02_DI3_ProductsRepository.gs`; the one-time mutating diameter repair retained its public entrypoint but moved to `application/catalog/maintenance/DI3_ProductDiameterRepair.gs`. Manifest count is 68; the two focused runners were updated. The exact split HEAD `3baf61a` has no associated CI runs yet, so the slice remains **awaiting verification**.
