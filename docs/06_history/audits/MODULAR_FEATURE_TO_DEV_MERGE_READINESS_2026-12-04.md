# Merge-readiness audit: modular architecture feature → dev

**Audit date:** 2026-12-04  
**Repository:** brusvv/dots_inventory-  
**Audited feature ref:** feature/apps-script-modular-architecture  
**Audited feature HEAD:** 9dd2b2d76345d57fdf378cea9208d55544165811  
**Audited target ref:** dev  
**Audited target HEAD:** 12016de2f07441b12ce06df4fc88e1512602e92e  
**Main HEAD (reference only):** 5db36940454b7eb33e120c7d55b3d5c2ee266f2e  
**Merge base:** 695bd1536adacdeac5aef46a4a447aea8cc4481e

> Dated evidence snapshot only. It is not permission to merge, release, deploy, or run runtime mutations. Refresh refs and rerun comparisons before acting.

## 1. Executive decision

**The feature branch is suitable for continued source-level work and testing, but is not yet ready to merge into dev.**

Integration sequence:
1. fix the confirmed release-manifest source inventory defect and add a real-tree regression test;
2. reconcile the six paths changed by the nine dev-only commits, including three add/add files and one overlapping workflow document;
3. rerun required CI on the exact updated feature HEAD;
4. complete or explicitly disposition runtime/release gates;
5. review the final feature-to-dev diff and open an audited PR targeting dev.

No merge to dev/main, deployment, runtime probe, workbook mutation, migration, FIFO rebuild, stock/order/supply operation, backup/restore or fault injection was performed.

## 2. Branch topology and change scope

Live comparison at the audited refs:
- status: diverged;
- feature ahead of dev: **422 commits**;
- feature behind dev: **9 commits**;
- changed files in dev...feature: **157**;
- common ancestor: 695bd1536adacdeac5aef46a4a447aea8cc4481e.

The nine commits unique to dev touch exactly six paths:
1. .github/pull_request_template.md — added;
2. .github/workflows/branch-provenance.yml — added;
3. README.md — modified;
4. docs/04_platform/GIT_BRANCH_WORKFLOW.md — modified;
5. docs/06_history/BRANCH_PROVENANCE.md — added;
6. docs/06_history/README.md — modified.

All six paths are also changed on feature. This requires reconciliation, but does not prove every path has a textual merge conflict.

The 157-file comparison was grouped as follows:

| Area | Files |
|---|---:|
| src/apps_script/ | 57 |
| docs/ | 61 |
| tools/ | 28 |
| .github/ | 6 |
| runtime/ | 2 |
| repository root | 3 |

The Apps Script source comparison reported 25 additions, 27 modifications, four renames and one deletion.

The feature is a long-lived architecture/integration branch with 422 unique commits. Do not replace it with a branch recreated from dev. Follow the approved feature-lineage rules for dependent work.

## 3. Required conflict and intent reconciliation

### 3.1 Three add/add paths

These files were independently added on both sides after the merge base and need an explicit combined version:
- .github/pull_request_template.md;
- .github/workflows/branch-provenance.yml;
- docs/06_history/BRANCH_PROVENANCE.md.

Preserve dev's provenance/PR additions while retaining the feature branch's stricter branch-origin evidence and long-lived dependent-feature workflow. Do not blindly choose either side.

### 3.2 Overlapping workflow and history files

- docs/04_platform/GIT_BRANCH_WORKFLOW.md: reconcile both sets of changes. Preserve the distinction between independent work based on dev and dependent work based on an explicitly approved parent feature branch; SHA-pinned provenance; PR target rules; source/runtime evidence distinctions; and no-main-without-owner-approval.
- README.md and docs/06_history/README.md: preserve useful navigation and project-state content from both sides; remove stale links only after verifying their targets.

### 3.3 CI workflow compatibility

The audited dev workflow set predates the feature's modular build/test layout. Its installation packaging path uses a flat src/apps_script/*.gs copy and does not express the feature's manifest-driven nested source packaging. The feature CI configuration contains newer quality gates and release/bundle validation.

Before PR integration, ensure the target branch has CI definitions that validate the merged tree. A workflow present only on feature must not be assumed to protect the PR before those workflow changes are merged. Preserve branch-provenance validation too.

## 4. Confirmed P0 defect: release manifest source inventory

At feature HEAD 9dd2b2d76345d57fdf378cea9208d55544165811:
- src/apps_script/ contains **70** .gs files;
- **18** are test modules matching configured pattern (?:Tests|Test)\.gs$;
- tools/build/source-manifest.json declares **51** production modules and expectedModuleCount=51;
- the manifest configures exclusions.testFilePattern, but the builder does not apply it;
- exclusions.runtimeProbeFiles explicitly excludes only src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs;
- runtime/probes/ is outside this source-root count.

In tools/build_release_manifest.js, loadSourceManifest() calculates walkGsFiles(...).filter(p => !excluded.has(p)), where excluded contains only runtimeProbeFiles. The declared testFilePattern is never compiled or applied. The actual source inventory therefore contains 70 − 1 = **69** files against 51 declared production modules; the 18 test modules are reported as undeclared.

The current tools/test_release_manifest.js fixture contains only four declared production modules and no test-pattern files, so it cannot catch this repository-shaped defect.

**Required correction:**
1. apply the manifest's test-file exclusion policy safely and deterministically (or move test modules outside the production source root under a separately approved refactor; do not silently add tests to the release bundle);
2. preserve explicit runtime-probe exclusions and ensure exclusions cannot hide declared production modules;
3. add fixture tests for matching test names, non-matching names, explicitly excluded runtime probes, and a declared production module that matches an exclusion;
4. add a real-tree integration check loading the checked-in source manifest and verifying the exact 51 production paths;
5. run release-manifest tests, full quality gates, release pipeline and installation bundle on the exact resulting HEAD.

This is a source-level finding. No release build was run in a checked-out container; the defect is established by the checked-in builder logic and exact Git tree inventory.

## 5. Source and CI evidence

### 5.1 Code/test baseline

Code/test HEAD: 3f366cfdf9aa116fe514689a80d76ea8672484c1.

Successful GitHub Actions runs on that exact SHA:
- Apps Script Quality Gates — run **47022850897**;
- Release Pipeline — run **47022850755**;
- Installation bundle — run **47022850729**.

Recorded source suite totals:
- Supply Correction: **137/137**;
- FIFO replay: **57/57**;
- System Safety: **42/42**.

### 5.2 Documentation HEAD

The audited feature HEAD 9dd2b2d76345d57fdf378cea9208d55544165811 is nine documentation-only commits after the code/test HEAD. The comparison showed no changes to src/, runtime/, tools/ or .github/ in that interval.

On exact HEAD 9dd2b2d76345d57fdf378cea9208d55544165811:
- Release Pipeline — run **47092888738**, success;
- Installation bundle — run **47092888715**, success;
- no separate Apps Script Quality Gates push run was returned for this SHA.

CI results are commit-specific. After any source fix or merge reconciliation, rerun required workflows on the new exact HEAD.

## 6. Supply Correction safety and acceptance boundaries

Static review confirms the intended split:
- production application modules: 48, 50, 52, 54, 56, 58, 59;
- test-only modules: 49, 51, 53, 55, 57, 60;
- read-only runtime probe: runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs, outside production source inventory.

Relevant source guards remain fail-closed:
- correction requires a received supply and verified read-only source audit;
- committed ORDER_RETURN affecting source receipt lots blocks correction pending acceptance;
- repeated correction of the same supply remains blocked pending correction-chain hydration;
- candidate FIFO replay and immutable source checks are part of prepared-operation/recovery.

These are source-level observations only, not Google Sheets / Apps Script runtime acceptance.

Open acceptance/risk items:
- SC-04 runtime acceptance;
- C-06 same-PREPARED two-session concurrency risk;
- N-02 FIFO quarantine fault injection — **deferred by the user; do not resume without a new explicit decision**;
- C-01 FIFO load, C-03 partial returns, C-04 fault injection, C-16 runtime acceptance, C-17 final UX audit;
- N-03 clean baseline/recovery acceptance;
- D-07 updater runtime acceptance and related live runtime cases;
- Backup/Restore, Schema Versioning, finance/commission and end-to-end business-cycle acceptance.

Passing Node/CI suites does not close these runtime items.

## 7. Integration sequence

1. Fix the P0 release-manifest test-file exclusion and add real-tree regression coverage.
2. Run source-level test runners and CI on exact updated feature HEAD.
3. Reconcile the three add/add files and overlapping workflow/history documents, preserving both branches' intent.
4. Reconcile CI/release packaging so the PR target validates the merged source layout.
5. Refresh refs and compare again; review every changed path, rename and deletion against the new merge base.
6. Perform approved disposable-workbook runtime acceptance. Do not run mutating checks in the production workbook.
7. Open an audited PR from feature/apps-script-modular-architecture to dev; do not target main.
8. Merge only after explicit owner approval and closure or documented disposition of required gates; verify post-merge CI on dev.

## 8. Reuse instructions for a future session

1. Read this document first.
2. Refresh live HEADs for feature/apps-script-modular-architecture, dev and main.
3. Compare current feature and dev refs again; this report's SHAs are a snapshot, not current truth.
4. Inspect commits and changed files after the recorded feature and dev HEADs.
5. Verify whether the P0 builder fix and regression tests have landed.
6. Update only changed evidence and unresolved items, preserving this report as a dated snapshot.

**No branch merge, rebase, release, deployment, runtime mutation, workbook change, migration, FIFO rebuild or fault injection was performed for this report.**


## 9. Follow-up after the audit — release manifest fix (2026-12-04)

The P0 source finding above was corrected on the same feature branch:
- Commit 32caaecc42730ee4e52f164d80430aa28db3a7fb: release-manifest builder now applies exclusions.testFilePattern to source basenames while retaining explicit runtimeProbeFiles exclusions. Invalid regex configuration fails closed. Declared production modules that match the test pattern are still detected as missing rather than silently excluded.
- Commit 6918afb130673f5097b3e0653f3f8737f64f1550: added fixture coverage for matching/non-matching test filenames, explicit runtime-probe exclusions, declared production modules matching the test pattern, malformed regex and a real-repository source-tree check against the checked-in manifest.
- The real-tree test confirms the manifest resolves to exactly 51 production source paths and that test-pattern files are excluded from the release inventory.
- Release-manifest suite: **23 tests passed**. The checked-in source tree is exercised by the test, not only a four-file fixture.

GitHub Actions on exact code/test HEAD 6918afb130673f5097b3e0653f3f8737f64f1550 all completed successfully:
- Release pipeline checks — run 47234194706; job 144708823805; the “Test release manifest contract” step passed.
- Apps Script quality gates — run 47234194767; job 144708824435.
- Installation bundle — run 47234194833; job 144708824562.

This closes the specific source-level release-manifest inventory blocker found in section 4. It does **not** close merge readiness as a whole: the six dev-side paths still require reconciliation, the target CI definitions still require review, and runtime/release acceptance gates in section 6 remain open. No merge, deployment or runtime mutation was performed.


The real-tree regression was strengthened in commit 7b7257251f4bf08f182e0c93da4e98b4dd91fc07: it now calls buildManifest() against the checked-in source directory, verifies all 51 output paths in manifest order, and validates every emitted SHA-256. All three workflows passed on this exact source/test HEAD:
- Release pipeline checks — run 47234583061; “Validate manifest and Project Docs builder syntax” and “Test release manifest contract” both passed; 23 release-manifest tests passed.
- Apps Script quality gates — run 47234583165, success.
- Installation bundle — run 47234583066, success.

The earlier intermediate attempt at strengthening this test had a JavaScript syntax error and failed before the test step; it was corrected in 7b7257251f4bf08f182e0c93da4e98b4dd91fc07. The successful evidence above is tied to the corrected commit, not the failed intermediate commit.


The disposable Apps Script runtime runbook was also refreshed to the accepted candidate from quality-gates run 47234583165 (source/test commit 7b7257251f4bf08f182e0c93da4e98b4dd91fc07): 51 production modules, 1,407,506 UTF-8 bytes, SHA-256 48a1735e9b18e9822f1b2148ac7b05ce12bd4a3d99d2286175122b100bc06752. This is below the manifest's internal 1,500,000-byte budget. The runbook remains **RUNTIME ACCEPTANCE NOT PERFORMED**; artifact generation does not authorize import into a production project or workbook.


## 10. Follow-up — QA test modules moved outside production source (2026-12-04)

The modular source boundary was improved on feature commit `1bf25e8eee853124a8a1b0b44cf9caa31d79a680`:
- all 18 Apps Script test modules were moved unchanged from `src/apps_script/` to `tests/apps_script/`;
- the production source root now contains 52 `.gs` files: 51 manifest application modules plus the separately excluded D-09 installer lifecycle probe;
- the production manifest remains at 51 modules;
- full-tree Core, Historical Supply and Supply Correction runners now load production and QA sources from separate directories; seven explicit suite runners use the new test paths;
- syntax checks and CI path filters include `tests/apps_script/`;
- installation packaging copies the 18 test modules from the dedicated QA directory.

All three workflows passed on exact source/test HEAD `1bf25e8eee853124a8a1b0b44cf9caa31d79a680`:
- Release pipeline checks — run 47235455206, success; 23 release-manifest tests passed.
- Apps Script quality gates — run 47235455219, success; syntax check covered 84 `.gs` files and source regression runners passed.
- Installation bundle — run 47235455235, success; package assertions confirmed one production `.gs` bundle and 18 QA modules in the separate package directory.

The D-09 updater lifecycle probe remains under `src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs`, excluded by explicit manifest path. Its relocation to `runtime/probes/` remains a separate follow-up. The 18 test files are no longer part of the production source root. No runtime acceptance, workbook mutation, merge, release or deployment was performed.

This closes the planned QA-source separation task at source/CI level. It does not close the remaining branch-to-dev reconciliation or disposable Apps Script runtime acceptance gates.


## 11. Follow-up — D-09 runtime probe moved out of production source (2026-12-04)

Moved the D-09 GitHub install lifecycle fixture from `src/apps_script/47_DI3_GitHubInstallLifecycleProbe.gs` to `runtime/probes/installer-fixtures/47_DI3_GitHubInstallLifecycleProbe.gs` in commit `e4d17eab8f2021d5c661438cb701d43349c30a44`. The production source root now contains exactly 51 .gs files, all declared in the production manifest. The 18 QA test modules remain under `tests/apps_script/`; runtime probe count is now 13. The manifest's `runtimeProbeFiles` list is empty; the exclusion mechanism remains available for future temporary legacy fixtures.

The installation package copies D-09 once to `Runtime_Probes/Installer_Fixtures/` and copies the other runtime probe directories separately. Release Pipeline (run 47235797042), Apps Script Quality Gates (run 47235796959) and GitHub Branch Selector (run 47235796995) passed on the relocation commit. The first installation-package attempt exposed an incorrectly escaped `find -exec` terminator; the copy command was corrected to use `cp -t ... {} +` in commit `5e36dc7ef04ddaea41b6fe1bfc14d4dd047b3ed2`. On that exact correction commit, Apps Script Quality Gates run 47235860326 and Installation Bundle run 47235860404 passed. Package logs confirm D-09 was copied to the dedicated fixture folder and the ZIP artifact finalized.

The source tree is now cleanly separated: 51 production modules, 18 QA modules and 13 runtime probes. This does not close live D-09 acceptance or A1.8 disposable Apps Script runtime acceptance. No workbook mutation, Apps Script project update, merge, release or deployment was performed.


## 12. Follow-up — GitHub Updater shared API client extraction (2026-12-04)

Created `43_DI3_GitHubApiClient.gs` and moved shared GitHub API/configuration, HTTP transport, release-manifest validation, version/hash helpers, Apps Script filename normalization and safe branch/source-path functions out of Branch Selector and Deployment Manager. Added the module to the production and bootstrap manifests. Production module count is now **52**; bootstrapModules contains **13** files.

Static cross-file reference verification after commit `88cabd12d37882d0a6c9c3d02db030425b91b232` shows Branch Selector → API Client only, Deployment Manager → API Client + Branch Selector, and API Client → neither of those modules. No cross-module underscore-suffixed private helper calls or duplicate declarations remain across the three modules. This breaks the previously identified two-file updater SCC at the inspected source boundary. The separate 21-file business-domain SCC remains unresolved.

A new full AST/CI run has **not yet been obtained** for this extraction. The current 52-module candidate therefore has no refreshed CI artifact identity; the A1.8 runbook still records the previous 51-module artifact and must not be used as the candidate for this source HEAD. This is not CI acceptance or runtime acceptance. No merge, release, deployment, Apps Script project update or workbook mutation was performed.


## 13. Latest continuation checkpoint — 2026-12-04

After the source-boundary work, live branch comparison at feature HEAD `1597d1a58faf3f28147975a6c5074f90b8f4017f` returned:
- `dev`: `12016de2f07441b12ce06df4fc88e1512602e92e`;
- common merge base: `695bd1536adacdeac5aef46a4a447aea8cc4481e`;
- feature ahead by **461** commits and behind by **9**;
- **169** changed paths in the current compare.

Current feature source boundaries: 52 production modules, 18 QA test modules under `tests/apps_script/`, 13 runtime probes under `runtime/probes/`, and 13 bootstrap files (11 updater modules + two base dependencies). The current source/test checkpoint for A1.11 is `88cabd12d37882d0a6c9c3d02db030425b91b232`; the latest branch HEAD above adds documentation/checklist updates after it.

No new CI/AST workflow result was returned for the A1.11 source/test checkpoint. The two-file updater cycle is statically broken by the API Client extraction; the 21-file domain SCC from the previous AST artifact remains. The previous 51-module A1.8 candidate is marked superseded. Next continuation should obtain a fresh quality-gates/AST artifact on the current 52-module source, refresh A1.8 candidate identity, then address the remaining domain SCC or proceed to explicitly approved disposable-project runtime acceptance. The nine dev-only commits and six overlapping paths still require reconciliation before PR/merge. No merge, release, deployment or runtime mutation was performed.


## 14. Ref refresh after documentation reconciliation — 2026-12-04

Latest live feature HEAD: `bf1bff30190212db694e09c35b77e42633d713db`. The latest compare against `dev` (`12016de2f07441b12ce06df4fc88e1512602e92e`) reports feature ahead **465**, behind **9**, **169** changed paths, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`. The previous section 13 values were a prior checkpoint before the final documentation corrections.

A fresh tree check at this checkpoint confirms: 52 production .gs files, 18 QA modules, 13 runtime probes; manifest modules=expectedModuleCount=52; bootstrapModules=13; all 52 source paths are present in the source tree. Static updater module-reference verification still shows Branch Selector → API Client, Deployment Manager → API Client + Branch Selector, API Client → neither, with no cross-module private helper calls. The two-file updater cycle is therefore statically broken. The current source/test commit remains `88cabd12d37882d0a6c9c3d02db030425b91b232`; no fresh CI/AST run has been obtained for it. No merge or runtime mutation was performed.

## 15. Refreshed integration preflight after 67-module acyclic source validation (2026-12-04)

The source architecture milestone is complete at source/CI level:
- CI-validated source/test HEAD: `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`;
- 67 production modules, 19 QA modules, 13 runtime probes;
- Quality Gates #47260235709, Package Build #47260235720 and Release Pipeline #47260235729 all PASS;
- AST checked 101 `.gs` files and reported zero production dependency SCCs, zero top-level initializer SCCs, zero parse errors and zero unresolved callback references;
- runtime acceptance remains NOT PERFORMED.

Latest live branch topology:
- feature HEAD: `ccec4205cccb8dfe3104317e570bc05ac4dfba22` (documentation-only commits after the CI-validated source/test HEAD);
- dev HEAD: `12016de2f07441b12ce06df4fc88e1512602e92e`;
- common merge base: `695bd1536adacdeac5aef46a4a447aea8cc4481e`;
- feature ahead by **535** commits and behind by **9**;
- **193** changed paths in the feature-to-dev comparison.

The nine dev-only commits are:
- `23b31ea` — require exact branch provenance in README;
- `8f712ef` — capture immutable branch origin at creation;
- `19155f6` — add append-only branch provenance register;
- `8b06f92` — require provenance capture before branch creation;
- `9ba2b2f` — add branch-provenance PR template;
- `4970327` — validate branch provenance in pull requests;
- `d353905` — format provenance validation errors;
- `a4697fc` — describe branch-provenance PR gate;
- `12016de` — index branch-provenance workflow.

They touch six paths: `.github/pull_request_template.md`, `.github/workflows/branch-provenance.yml`, `README.md`, `docs/04_platform/GIT_BRANCH_WORKFLOW.md`, `docs/06_history/BRANCH_PROVENANCE.md` and `docs/06_history/README.md`. The PR template, workflow and provenance register are add/add; the other three are overlapping modifications.

The two provenance implementations are not interchangeable:
- dev's workflow validates required fields in the PR description;
- the feature workflow checks out the trusted PR base, then validates the PR description against the branch-head provenance register and the actual PR base;
- the feature validator's `LEGACY_ALLOWLIST` currently contains only `feature/github-updater-menu-folder`;
- the feature provenance register has no entry for `feature/apps-script-modular-architecture`; its exact creation timestamp and base SHA are not recovered in current evidence.

Do not infer the branch's creation SHA from the present merge base and do not invent a timestamp. The current feature branch is not allowlisted for the legacy exception. Before opening a PR, either recover the exact origin from authoritative repository evidence or obtain explicit owner approval for a documented legacy exception and corresponding validator change. Reconcile the two provenance workflows so the eventual PR is validated by the intended trusted-base policy.

No PR exists for `feature/apps-script-modular-architecture`. Open PR #17 is a separate Draft from `feature/supply-correction-dev-port`; it is not this branch. No merge, rebase, branch synchronization, release, deployment or runtime mutation was performed.


## 16. Follow-up — live integration reconciliation check (2026-12-05)

This section supersedes the branch counts in section 15 and records a fresh comparison after the integration-tooling and test-coverage documentation commits.

### 16.1 Current refs

- `feature/apps-script-modular-architecture` HEAD: `1d5827d7e8d035ef4dfdcf95ed65d21043251352`.
- `dev` HEAD: `12016de2f07441b12ce06df4fc88e1512602e92e`.
- Common merge base: `695bd1536adacdeac5aef46a4a447aea8cc4481e`.
- Feature branch: **564 commits ahead / 9 behind**.
- Current compare reports **195 changed paths**. This is a live comparison count and replaces the earlier 193-path snapshot.

The source/test milestone remains the 67-production-module checkpoint `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`. The current branch additionally contains documentation and integration-tooling commits. QA inventory is **18 modules**, not 19; the 18-count reconciliation is recorded in `DEV_TEST_COVERAGE_RECONCILIATION_2026-12-05.md`. The 19-module figure in section 15 is superseded and must not be reused.

### 16.2 Six overlapping paths — reconciliation decisions

The live compare confirms the same six paths:

| Path | Compare status | Reconciliation decision |
|---|---|---|
| `.github/pull_request_template.md` | add/add | Keep the feature template's generated provenance block, including responsible owner and dependency. It matches the strict validator and branch helper. |
| `.github/workflows/branch-provenance.yml` | add/add | Keep the trusted-base validation design, but do not treat it as operational on current `dev` until its trusted validator dependency is present there. See §16.3. |
| `docs/06_history/BRANCH_PROVENANCE.md` | add/add | Merge append-only. Preserve all proven dev-side entries and all feature-side entries; do not replace the register with either branch's copy. Keep the explicit legacy exception narrow. |
| `README.md` | modified on both | Keep the feature's expanded branch workflow links and current project navigation, while retaining the dev-side branch-provenance requirement. |
| `docs/04_platform/GIT_BRANCH_WORKFLOW.md` | modified on both | Prefer the feature's helper-based, SHA-pinned procedure and explicit no-guessing rule. Retain any dev guidance not contradicted by the helper, especially approved-base review and safe PR/merge procedure. |
| `docs/06_history/README.md` | modified on both | Keep the feature's more accurate description of strict trusted-base validation and the register; update links only if the final reconciled paths change. |

The three add/add files are not simple duplicate additions: their implementations and required fields differ. The three overlapping documents also contain substantive content on both sides and must be reconciled semantically, not resolved by accepting one side wholesale.

### 16.3 Bootstrap dependency: strict validator is not yet executable on dev

A fresh read of the current `dev` tree established:

- `.github/workflows/branch-provenance.yml` on `dev` runs an inline format/completeness check against the PR description only.
- `tools/validate_branch_provenance.js` is **absent** from `dev`.
- `tools/create_branch.js` is **absent** from `dev`.
- The feature workflow checks out the trusted PR base into the workspace, checks out the PR head into `pr-head/`, and invokes `node tools/validate_branch_provenance.js` from the trusted-base workspace while pointing the register path at the PR-head checkout.

Therefore the feature workflow is designed to execute trusted validator code from the target branch, but the current target branch does not yet contain that validator. Simply opening a PR from this feature branch to current `dev` would not make the feature's workflow definition trusted or active for that PR, and the present `dev` workflow does not provide the register-to-description consistency check.

PR #21 (`fix/integration-tooling-bootstrap` → `dev`) is still open and Draft, and has not been merged. It is the existing bootstrap path for bringing the helper/validator and stricter workflow into `dev`. Do not merge it without the owner's separate explicit approval. After an approved bootstrap merge, verify that the validator and helper are present on the new `dev` HEAD and that the trusted-base workflow runs successfully before opening the modular architecture PR.

### 16.4 Remaining provenance blocker for the modular branch

The feature register still has no provenance entry for `feature/apps-script-modular-architecture`. Its exact branch-creation timestamp and original base SHA are not established by the evidence inspected here. The current merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e` is not proof of the original creation SHA.

The validator's legacy allowlist currently contains only `feature/github-updater-menu-folder`. Do not add the modular branch to that allowlist or invent a timestamp/base SHA without explicit owner approval. The strict PR check cannot be considered satisfied until the origin is recovered from authoritative evidence or the owner explicitly approves a narrowly documented legacy exception.

### 16.5 Safe next sequence

1. Keep this architecture branch unchanged with respect to `dev` and `main`; do not merge, rebase or force-push.
2. Obtain the owner's decision on PR #21 separately. If approved and merged, verify the new `dev` workflow and trusted validator on the exact resulting base SHA.
3. Recover the modular branch's original provenance from authoritative evidence, or request an explicit decision on a narrow legacy exception. Do not infer either field.
4. Complete the six-path semantic reconciliation against refreshed refs after the bootstrap decision.
5. Re-run the full compare, inspect every changed path and rename/deletion, then prepare a Draft PR only when provenance and target-branch CI are valid.

No source modules, tests, workflows, `dev`, `main`, production Apps Script project or workbook were changed in this follow-up. No PR was opened or merged, no branch was rebased, and no runtime operation or N-02 fault injection was performed.


## 17. Follow-up — bootstrap PR #21 code and CI evidence review (2026-12-05)

A read-only review was performed against the current open Draft PR #21, `fix/integration-tooling-bootstrap` → `dev`. The PR head remains the previously audited bootstrap commit `6a34a7b161e75372db80d97c30bbca72c939381e`; the PR is open, Draft and unmerged. The target `dev` HEAD remains `12016de2f07441b12ce06df4fc88e1512602e92e`.

### 17.1 Current CI evidence

All five workflow runs associated with the PR head completed successfully:

- Apps Script Quality Gates — run #1432: success.
- Package Installation — run #1608: success.
- Release Pipeline — run #1683: success.
- Branch Provenance — runs #28 and #29: success.

The PR description records 17/17 branch-provenance regression tests and passing existing source regression suites. It also explicitly states that Branch Provenance run #28 executed the pre-existing `dev` workflow, which checked required PR-description fields only. An independent read-only comparison confirmed the six PR provenance values match the PR-head register and that the recorded base SHA matches the actual PR base.

Package Installation #1608 exercised the **legacy flat-source mode** on the PR's `dev`-based tree and packaged 48 source files. It did not exercise the manifest-driven modular packaging path. That path has separate CI evidence on the architecture branch; do not conflate the two.

### 17.2 Bootstrap fallback is not proven by the PR's green workflow

PR #21 introduces an inline bootstrap fallback in `.github/workflows/branch-provenance.yml` for a trusted base that does not yet contain `tools/validate_branch_provenance.js`. However, the PR's own recorded Branch Provenance run used the pre-existing workflow from `dev`; therefore the green run is not evidence that the newly added inline fallback executed.

After the bootstrap tooling is integrated into `dev`, the normal trusted-base path should find `tools/validate_branch_provenance.js` and invoke that validator. The fallback remains a compatibility path for a target branch that has not yet received the validator. Its behavior should be tested independently before relying on it for any such target.

Recommended non-production follow-up if this fallback is retained:
1. Extract the inline bootstrap comparison into a small testable script or add a fixture-driven test harness.
2. Cover matching register/PR fields, missing branch entry, mismatched target, malformed SHA/timestamp, and mismatched dependency.
3. Keep the fallback limited to consistency checks; do not use it to bypass the validator's legacy allowlist.

### 17.3 Source-level review boundaries

The PR's 11 changed paths are limited to branch helper/validator/tests, GitHub workflows, and branch-process documentation. No Apps Script production module or inventory business logic is included. The helper validates branch naming, clean working tree, selected base SHA, optional pinned dependency, branch-name reuse, atomic register update and rollback on register-write failure. The validator checks the register entry against the actual PR target and PR description, with one explicit historical allowlist entry.

No source-level blocker was established in this read-only pass that would justify modifying PR #21 without owner direction. This is not a complete adversarial security review, and the PR's green CI does not establish that its new workflow file ran in its own PR context.

### 17.4 Decision boundary and next action

PR #21 remains a separate owner-approval decision. This audit did not edit its branch, PR description, review state or target. Do not merge it automatically. If the owner approves its merge, verify the resulting `dev` HEAD contains the helper and validator, then open a subsequent test PR or equivalent controlled validation to prove the trusted-base workflow executes the validator from `dev`.

The modular branch remains unchanged relative to `dev` and `main`; no merge, rebase, force-push, release, deployment, Apps Script project update, workbook mutation, or N-02 fault injection was performed.


## 18. Live follow-up — after PR #21 merge and modularization status refresh (2026-12-05)

This section supersedes the earlier PR #21 state and branch-count snapshots above. Sections 1–17 remain historical evidence for their recorded dates and refs.

### 18.1 Current refs and compare

- `dev`: `0baab5d0dfb85b03922daf5af970197bba50c5b3`.
- `feature/apps-script-modular-architecture`: `6b5cfc2c2c00b743d22abe9b03611a911f680a0f`.
- `main`: `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`.
- Current compare: feature **566 ahead / 38 behind**, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`, 195 changed paths.
- PR #21 was merged into `dev` on 2026-12-05. Merge commit and current `dev` HEAD are both `0baab5d0dfb85b03922daf5af970197bba50c5b3`.
- PR #22 remains merged into the modular feature branch. No modular architecture merge into `dev` has occurred.

The 38 commits unique to `dev` since the merge base affect 11 paths: PR template; branch-provenance workflow; package-installation and quality-gates workflows; README; Git branch workflow guide; branch provenance register; history README; branch helper; provenance tests; and provenance validator. These need semantic reconciliation against the feature versions. Do not blindly replace either side.

### 18.2 Current modular source layout

The feature tree currently contains 67 production `.gs` modules, 19 QA `.gs` modules and 13 runtime-probe `.gs` files. Of the 67 production modules, 56 remain directly under `src/apps_script/` and 11 are in `src/apps_script/github_updater/`. The 19 QA modules remain flat under `tests/apps_script/`.

The production manifest remains explicit and ordered (`expectedModuleCount=67`, `orderStrategy=legacy-explicit`). The target layered tree in `APPS_SCRIPT_MODULE_MAP.md` is not implemented yet. This is a source-decomposition milestone, not completion of physical folder organization or function-level responsibility decomposition.

The current source/test evidence remains the 67-module checkpoint `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`, where all three CI workflows passed and AST reported zero production dependency SCCs. The current feature HEAD is 32 commits after that checkpoint; the intervening changes are documentation and integration tooling/workflow paths, with no changes to production source, QA modules or runtime probes. Fresh CI is required after the next source/manifest edit.

### 18.3 Documentation corrections and remaining work

- The current QA inventory is 19, including `42_DI3_TriggerLifecycleTests.gs`; earlier 18-module statements are stale.
- The source index now distinguishes the current physical tree from the proposed target folders.
- The modularization completion plan defines M0–M8 gates: baseline, function-level inventory, responsibility boundaries, bounded folder moves, QA/probe organization, full static/build regression, disposable runtime acceptance and final dev integration.
- The feature's original provenance remains unresolved unless authoritative creation evidence is recovered. Do not infer its original base SHA or creation timestamp from the merge base or current branch history.
- Disposable Apps Script runtime acceptance remains open. CI/AST success does not close it.
- N-02 remains deferred by owner instruction.

Plan: [MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md](../../02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md).

### 18.4 Safe next sequence

1. Finish semantic reconciliation of the 11 dev-only integration-tooling paths.
2. Complete the function-level inventory and target path map for all production modules.
3. Review mixed-responsibility boundaries before any physical move.
4. Implement one bounded slice per change, preserving manifest order and bootstrap closure.
5. Run exact CI/AST/package checks after each source slice.
6. Complete disposable runtime acceptance and RC9 operational gates.
7. Refresh the compare and provenance gate before preparing any Draft PR.

No merge, rebase, force-push, deployment, production Apps Script update, workbook mutation, migration, FIFO rebuild or N-02 fault injection was performed as part of this documentation refresh.


## 19. Documentation-only reconciliation checkpoint — 2026-12-05

Following Section 18, the documentation set was reconciled on `feature/apps-script-modular-architecture`:

- Added [the modularization completion and documentation reconciliation plan](../../../02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md).
- Corrected the QA inventory from 18 to 19 and added the omitted `42_DI3_TriggerLifecycleTests.gs`.
- Marked the multi-layer module map as a proposed target rather than implemented structure.
- Added source-folder migration rules to the Apps Script module standards.
- Linked the plan from root/project/architecture documentation and updated roadmap/checklist status.
- Preserved Sections 1–18 as dated evidence snapshots; older branch counts and PR #21 state are not current facts.

Immediately before this follow-up commit, the verified feature HEAD was `ef82a2320fb38a718eb3fc872a3f0877519bfea8`; `dev` remained `0baab5d0dfb85b03922daf5af970197bba50c5b3`, and `main` remained `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`. The refreshed compare was **580 ahead / 38 behind**, 198 changed paths, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.

No `src/apps_script/`, `tests/apps_script/` or `runtime/probes/` files changed in the 46 commits after source/test checkpoint `6dfbaf6`. Package Build #47518838891 and Release Pipeline #47518838874 passed on the documentation checkpoint. The source/test CI evidence remains the earlier 6dfbaf checkpoint; rerun all required checks after the next source or manifest change.

No source modules were moved in this documentation pass. The physical folder migration and function-level inventory remain open. No merge, rebase, production runtime operation or N-02 fault injection was performed.


## 20. Documentation overlap decisions — 2026-12-05

The overlapping documentation was compared directly between current `dev` and the modular feature branch.

- Root `README.md`: retain the feature version, which contains the additional menu, backup-retention, module-standards and modularization-plan links. Its branch provenance requirements are consistent with PR #21.
- `docs/04_platform/GIT_BRANCH_WORKFLOW.md`: retain the feature-specific workflow and add the trusted-base bootstrap-fallback explanation from dev, including the fact that PR #21's green run did not prove fallback execution.
- `docs/06_history/BRANCH_PROVENANCE.md`: append the exact PR #21 branch entry from dev. It records branch `fix/integration-tooling-bootstrap`, creation time `2026-12-04T10:38:26Z`, base SHA `12016de2f07441b12ce06df4fc88e1512602e92e`, owner, purpose, dependency and merged PR URL.
- `docs/06_history/README.md`: retain the feature version; it has additional modular lineage and the correctly relocated research paths.
- `.github/pull_request_template.md`: identical on both branches.
- `.github/workflows/branch-provenance.yml`: retain the intentional difference for now. `dev` has a bootstrap fallback for a target without the validator; feature invokes the trusted-base validator directly. The current dev branch contains the validator. Do not transplant the fallback without fixture-driven tests.

The documentation portion of the overlap is reconciled. The remaining behavior-level review concerns `package-installation.yml`, `quality-gates.yml`, `create_branch.js`, `test_branch_provenance.js` and `validate_branch_provenance.js`. The final 11-path integration review is therefore still open; this is not authorization to merge.


## 21. M1/M2 architecture work and live branch checkpoint — 2026-12-05

### 21.1 Live refs

- Feature: `c003b8bdc016843ee8c8c594a81b53b619bb383d` at the audit checkpoint.
- `dev`: `0baab5d0dfb85b03922daf5af970197bba50c5b3` (unchanged).
- `main`: `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`; tree hash `196c5c4f2b67f281fed23145d6e1dca6202c4528`, identical to the pre-correction `main` tree at `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`. The earlier accidental Roadmap addition was removed; the two correction commits remain in main history.
- Compare feature → dev: **641 ahead / 38 behind**, 204 changed paths, merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.

### 21.2 M1 inventory and current-source AST

- Added [M1 function-level module inventory](../../../02_architecture/M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md): 67 production modules, 19 QA modules, 13 runtime probes; provisional responsibility/layer/target path for every production file; top-level public-function candidates; QA-to-runner mapping; callback/trigger/operation-handler/HtmlService RPC owner mapping; and sampled cross-module private-helper violations.
- Current-source AST snapshot: 67 production files, 868 unique globals, 1,936 cross-file calls, 359 production file edges, zero parse errors, zero duplicate globals and zero production SCCs.
- All 11 AST unresolved direct-call names were manually classified as built-ins or local function values. Four global binding writes target the lock-depth counter; two global-object mutations are the FIFO and Order Workspace projection-hook registries.
- All 90 callback references resolve: 88 menu item handlers and two installable trigger handler strings. Seven operation registry handlers and two HtmlService RPC methods are mapped to owner modules.
- M1 remains PARTIAL: the complete 32-site dynamic-dispatch and 79-site global-object member-call ownership maps, public facade vs entrypoint classification, full private-helper caller matrix and function-to-test traceability remain open.

### 21.3 Test-runner migration readiness

- The three full-tree Node runners were changed to use shared recursive `tools/test_support/gs_file_loader.js`.
- Loader tests cover nested discovery/order, duplicate basename rejection and invalid roots: 3/3 PASS.
- Quality Gates run #47523132864 passed on tooling commit `d23f99828be0dc358b7fcac08843ef237c02af71`, including AST, builder and configured regressions.
- Ten focused runners still contain explicit path lists; update them in each bounded file-move change.
- No production `.gs` module, QA `.gs` module or runtime-probe `.gs` file was moved as part of this work.

### 21.4 M2 boundary design

Added [M2 module boundary decisions](../../../02_architecture/M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md), defining proposed seams for SchemaRegistry/repositories, RuntimeServices/platform adapters, SupplyDomain/lifecycle, IncrementalFifo/correction overlay, OperationExecutor/operation state and presentation/entrypoints.

M2 is design-in-progress, not approved implementation. The next step is the exact B1/B2 caller matrix and review of repository/adapter facade contracts. No source move, behavior change, schema migration, runtime probe, workbook mutation, deployment, merge, rebase or N-02 fault injection was performed.


## 22. AST private-helper debt and first M2 slice proposal — 2026-12-05

- Live refs before this documentation update: feature `2c8bad12395c7df4558458ccab7faf891744915a`, `dev` `0baab5d0dfb85b03922daf5af970197bba50c5b3`, `main` `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`.
- Feature compare: **674 ahead / 38 behind**, 205 changed paths; merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.
- AST report schema v3 now records **1,754** cross-module private-helper call edges across 204 targets, 47 caller modules and 303 caller→owner file pairs. Quality Gates #47525405140 and Package Build #47525405106 passed on tooling commit `5f37b0817c00bcb5655c51426625f9f27aebea67`.
- This is measurable API-boundary debt despite zero production SCCs. The analyzer remains report-only until the baseline is reduced; do not add new cross-module private calls.
- Added a first bounded API proposal for DateCore: `di3ToDate_` (35 calls) and `di3ToMillis_` (37 calls), with 17 caller modules and candidate public facades `di3ToDate` / `di3ToMillis`. This is a design proposal only; no production code or folder move has been made.
- M1 remains partial; M2 design and B1/B2 caller matrix are in progress. No merge, rebase, runtime operation, workbook mutation or N-02 fault injection was performed.


## 23. DateCore facade and physical folder move proposal — 2026-12-05

- Live refs before this documentation update: feature `e0396ab32969bbbeb3403ff72b19894e29f3307b`, `dev` `0baab5d0dfb85b03922daf5af970197bba50c5b3`, `main` `8fb6458d01c6128fe4a3e519cf4a4bf557c32f8b`.
- Compare: feature **684 ahead / 38 behind**, 205 changed paths; merge base `695bd1536adacdeac5aef46a4a447aea8cc4481e`.
- Current tree remains 67 production / 19 QA / 13 runtime probes; 56 production files remain at source root and 11 in `github_updater/`. No production module has been moved.
- Proposed first bounded API slice: public DateCore facades `di3ToDate` and `di3ToMillis`, preserving private implementations and behavior. Existing Core tests directly test the private helpers; Order tests monkey-patch them, so wrappers must delegate to the existing private functions.
- Proposed separate physical move: `00_DI3_DateCore.gs` → `src/apps_script/core/dates/00_DI3_DateCore.gs`. Seven focused runners have explicit paths that need updating; three full-tree runners already recurse.
- Expected S1a reduction: 72 cross-module private-helper edges (35 + 37). Expected S1b move-only bundle JavaScript bytes: identical, with manifest order unchanged.
- This is a design proposal only. No source, manifest, runner or folder changes for DateCore have been made. M1/M2, disposable runtime acceptance and final dev integration remain open.
