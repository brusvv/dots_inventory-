> **Исторический снимок.** Ниже без изменений сохранён чек-лист RC9 в состоянии на `1d17455d`. Статусы и release gate в нём не действуют: актуальные находятся в [RC9_WORK_PLAN_CHECKLIST.md](../01_project/RC9_WORK_PLAN_CHECKLIST.md).

# Dots Inventory v4 — RC9 work plan and acceptance checklist

Last updated: 2026-12-04\
Working branch: `feature/apps-script-modular-architecture`\
Performance instrumentation source checkpoint: `d4bb92b535a9a16baa5a78dfe0a5f386c36c0274`

> This is the execution checklist. Mark an item `[x]` only when the stated evidence exists. `[ ]` means not done or not evidenced; `[~]` means partially completed; `[!]` means blocked/deferred. Source implementation, CI, and live Google Apps Script acceptance are separate evidence classes.

## Modular source architecture — 2026-12-04

- [x] Keep production source separate from QA and runtime probes: 67 production modules in `src/apps_script/`, 19 QA modules in `tests/apps_script/`, 13 runtime probes in `runtime/probes/`.
- [x] Extract FIFO replay primitives into `06_DI3_FifoReplayCore.gs`; route post-replay order projections through `06_DI3_FifoReplayHooks.gs`.
- [x] Extract managed edit-trigger lifecycle into `25_DI3_TriggerLifecycle.gs`; move the FIFO-history compatibility trigger alias there.
- [x] Extract pure minor-unit arithmetic and FIFO cost helpers into `30_DI3_MoneyMathCore.gs`; keep workbook readiness and schema upgrades in MoneyCore.
- [x] Extract static table headers into SchemaDefinitions and timezone-aware presentation helpers into DateTimeCore.
- [x] Extract Apps Script service adapters, safe sheet primitives, reentrant ScriptLock lifecycle and actor identity capture into RuntimeServices.
- [x] Remove StockCore → WarehouseViews and ProductCatalog → WarehouseViews direct presentation dependencies.
- [x] Separate shared supply lookup, stage policy, canonical JSON SHA-256, form event routing, full-edit exit lifecycle and batch recovery orchestration.
- [x] Move full FIFO rebuild UI orchestration out of IncrementalFifo; route order snapshot refresh through neutral FIFO projection hooks.
- [x] Move order register refresh requests behind OrderWorkspace projection hooks; move register date/time splitting to DateTimeCore.
- [x] Remove SupplyDomain → SupplyReceiving, SupplyDomain → SupplyFullEdit, SupplyReceiving → SupplyFullEdit, SupplyReceiving → OrderWorkspace, OrderWorkflow → OrderWorkspace, IncrementalFifo → OrderWorkflow, and WarehouseViews ↔ FifoHistoryWorkspace direct cycles.
- [x] Obtain fresh full CI and AST evidence for source/test HEAD `6dfbaf623c9b2dedf324cf7c6fb0651a776a32fb`: Quality Gates #47260235709, Package Build #47260235720 and Release Pipeline #47260235729 all PASS.
- [x] Refresh the A1.8 candidate identity from the 67-module CI-validated candidate; older 62-module artifacts are superseded.
- [x] Recalculate production dependency SCCs: zero remain in the 67-module AST snapshot.
- [ ] Complete disposable Apps Script runtime acceptance; no runtime project or workbook has been modified.
- [ ] Reconcile the three add/add and three overlapping paths from the nine dev-only provenance commits; preserve both branches' intent.
- [ ] Recover the exact base SHA and UTC creation timestamp for `feature/apps-script-modular-architecture`, or obtain explicit owner approval for a documented legacy exception and validator allowlist change. Do not infer origin from merge-base.
- [ ] Reconcile the dev PR template / simple provenance workflow with the feature's trusted-base register validator; ensure the PR target runs the intended checks.
- [ ] Complete feature-to-dev conflict reconciliation and integration gates before any PR merge.

The 67-module source/test commit `6dfbaf6` passed syntax checks for 101 `.gs` files, AST dependency analysis, bundle builder, snapshot auditor, Core Foundation (17/17), Catalog and Supply Domain (22/22), Supply Receiving (22/22), Supply Full Edit (41/41), Historical Supply batch staging (11/11), FIFO replay (61/61), Order Domain (28/28), Trigger Lifecycle (3/3), Supply Workspace UX (17/17), Historical Supply (12/12), Supply Correction (137/137), Catalog and Order UX (22/22), System Safety (44/44), Warehouse Dashboard (12/12), Finance Schema (4/4), and all other configured suites. Quality Gates #47260235709, Package Build #47260235720 and Release Pipeline #47260235729 all PASS. CI does not replace live Apps Script runtime acceptance.

## Modularization folder migration and documentation reconciliation — 2026-12-05

- [x] Refresh live feature/dev/main refs after PR #21 merge.
- [x] Verify current source tree: 67 production modules, 19 QA modules and 13 runtime probe .gs files.
- [x] Verify physical layout: 56 production modules at `src/apps_script/` root and 11 under `github_updater/`; no other production subfolders exist.
- [x] Verify `source-manifest.json` remains authoritative with `expectedModuleCount=67` and `orderStrategy=legacy-explicit`.
- [x] Record that the layered folder map is a target, not the implemented current tree.
- [x] Correct QA inventory to include `42_DI3_TriggerLifecycleTests.gs`.
- [x] Add the [modularization completion plan](../02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md).
- [x] Reconcile overlapping README, Git branch workflow, branch provenance register and history index documentation between `dev` and the modular feature branch; record the exact merged PR #21 branch provenance entry.
- [ ] Finish behavior-level reconciliation of the remaining package/quality workflows and branch helper/validator scripts; do not merge based on documentation review alone.
- [x] Build a first-pass responsibility/layer/target-path inventory for all 67 production modules, 19 QA modules and 13 runtime probes: [M1 inventory](../02_architecture/M1_FUNCTION_LEVEL_MODULE_INVENTORY_2026-12-05.md).
- [x] Inspect AST evidence for the exact current production source contents: 67 files, 868 unique globals, 1,936 cross-file calls, 359 file edges, 0 parse errors/duplicate globals/production SCCs; 90 callbacks, 7 operation handlers and 2 HtmlService RPCs resolve.
- [x] Identify test-runner migration blockers: three full-tree runners use non-recursive `readdirSync`; ten others contain explicit path lists.
- [x] Manually classify all 11 unresolved direct-call names as built-ins or local function values; identify four global binding writes and two hook-registry object mutations.
- [x] Resolve/map 90 menu and trigger callback references, seven operation registry handlers and two HtmlService RPCs to their owning modules.
- [x] Extract top-level public-function candidates for all 67 production modules and link them to the M1 responsibility/target-path map.
- [ ] Classify each public candidate as stable cross-module facade, menu/trigger/HTML entrypoint or accidentally public helper; freeze compatibility names before moves.
- [ ] Complete site-by-site classification of 32 dynamic dispatch sites and 79 global-object member calls; decide public facade vs entrypoint ownership and map cross-module underscore-helper calls.
- [x] Make the three full-tree runners recursively load nested `.gs` files exactly once in deterministic order; shared loader tests 3/3 PASS in Quality Gates #47523132864.
- [ ] Map each function to actual test runners/suites and runtime acceptance evidence.
- [ ] Identify and review mixed-responsibility files before moving any source.
- [x] Draft M2 boundary decisions for SchemaRegistry, RuntimeServices, SupplyDomain, FIFO/correction overlay, OperationExecutor and presentation/entrypoints: [M2 boundary decisions](../02_architecture/M2_MODULE_BOUNDARY_DECISIONS_2026-12-05.md).
- [x] Produce first-pass B1/B2 caller/helper matrix for SchemaRegistry and RuntimeServices across all 67 production source blobs: [M2 B1/B2 caller matrix](../02_architecture/M2_B1_B2_CALLER_MATRIX_2026-12-05.md).
- [x] Extend AST audit to report cross-module private-helper calls; current baseline is 1,754 edges across 204 helper targets, 47 caller modules and 303 file pairs (Quality Gates #47525235710 PASS).
- [ ] Reconcile the full token-scan matrix with AST call edges and review false positives; classify top helper targets by owner and agree exact public repository/adapter facade names.
- [x] Identify a low-risk first API slice: DateCore `di3ToDate_` / `di3ToMillis_` (35 + 37 cross-module calls); document candidate public facades and affected callers in M2.
- [ ] Review/approve DateCore facade names and caller list before implementation; preserve current behavior and manifest order.
- [x] Identify the seven explicit-path runners that must be updated for a later DateCore folder move; three full-tree runners are already recursive.
- [ ] Implement DateCore public facades after contract review; verify a 72-edge reduction in the AST private-helper report.
- [ ] Move DateCore to `src/apps_script/core/dates/` in a separate rename-only change; update manifest, seven runners and folder README, preserving manifest order.
- [ ] Review and approve exact public facade contracts, caller matrix and dependency direction for each bounded slice.
- [ ] Extend builder/tests for nested source paths, duplicate basenames and deterministic ordering before broad folder moves.
- [ ] Move one bounded source slice at a time; update manifest/bootstrap/runners/docs in the same change.
- [ ] Group QA modules only after recursive deterministic runner discovery is tested.
- [ ] Verify probes remain outside production manifest and package.
- [ ] Run manifest completeness, deterministic build, AST/global/callback/initializer/layer checks and all regression suites on the exact post-move HEAD.
- [ ] Complete disposable Apps Script import, initialization, menu and read-only runtime acceptance.
- [ ] Complete RC9 business/runtime acceptance on disposable project/workbook; keep N-02 deferred.
- [ ] Reconcile current dev-only integration tooling paths and provenance before preparing a Draft PR.

Evidence and current baseline: [Modularization completion plan](../02_architecture/MODULARIZATION_COMPLETION_AND_DOCUMENTATION_PLAN_2026-12-05.md).

## Documentation reconciliation — Supply Correction module boundaries (2026-12-03)

- [x] Refresh live branch HEAD before recording the result: `6e4e46a3ace1035acddec8e0ab6dd334be1074fd`.
- [x] Record the production application modules separately from test-only modules and the runtime probe.
- [x] Verify manifest inclusion/exclusion and `expectedModuleCount=51`.
- [x] Reconcile the six architecture/history documents and link the evidence from Roadmap and this checklist.
- [x] Confirm the eight commits from code/test HEAD `3f366cfdf9aa116fe514689a80d76ea8672484c1` to the audited HEAD were documentation-only.
- [x] Preserve the distinction between source/CI evidence and live runtime acceptance.
- [x] Preserve all outstanding safety restrictions; no runtime mutation, merge, release or deployment was performed.

Evidence: [SUPPLY_CORRECTION_MODULE_BOUNDARY_RECONCILIATION_2026-12-03.md](../06_history/audits/SUPPLY_CORRECTION_MODULE_BOUNDARY_RECONCILIATION_2026-12-03.md).

## 0. Safety and scope gates

- [x] Keep production RC8 and its workbook untouched.
- [x] Keep PR #7 Draft; no merge, tag, GitHub Release, Preview/Stable publication, or production update.
- [x] Keep N-02 runtime fault-injection deferred at the user's request.
- [ ] Confirm the exact disposable Apps Script project and workbook before any write/runtime acceptance.
- [ ] Obtain explicit approval immediately before each destructive or business-data write operation.
- [ ] Record before/after fingerprints and backup references for every approved write test.

## 1. Source audit and GitHub release pipeline — current work

### 1.1 Redirect security patch

- [x] Disable automatic redirects for authenticated GitHub API requests.
- [x] Follow signed asset redirects manually, with redirects disabled per request.
- [x] Validate every redirect hop as HTTPS and allowlisted to GitHub asset hosts.
- [x] Enforce redirect hop limit and fail closed on untrusted host / invalid response.
- [x] Add regression tests for untrusted second-hop redirect and API 302 behavior.
- [x] GitHub Actions passed for commit `1e5fa4181f106ba31560aa2578248599424abd4a` (includes redirect tests).
- [x] Workflow logs reviewed: 40 GitHub deployment-manager tests passed; release contract and tag policy passed; Apps Script quality gates passed; package build passed.

### 1.2 Continue static installer / rollback audit

- [x] Re-open and fully revalidate the selected rollback backup after YES: file identity, name, metadata, Script ID, folder membership, envelope/hash, and target fingerprint are checked again immediately before update.
- [x] Regression tests: selected backup is re-read after confirmation; if it becomes unavailable before write, rollback fails closed and makes zero `projects.updateContent` calls.
- [x] CI for source/test state `05d0fafe634f7bb7086faa2c46df0082468bf085`: Release Pipeline, Apps Script quality gates and package build all passed. Release Pipeline includes rollback revalidation (57/57); snapshot auditor/probe tests 8/8.

- [x] Source review + regression test: preview preserves exact target `appsscript.json`.
- [x] Source review + regression test: preview preserves non-`SERVER_JS` files and unmanaged local `SERVER_JS` modules.
- [x] Source review + regression test: Apps Script `SERVER_JS` name normalization verified.
- [x] Duplicate manifest names, non-server name collisions, missing source, source hash/size mismatch, extra downloaded files and cross-type project-name collisions are fail-closed across preview, fingerprint and source-backup creation/validation.
- [x] Source review + regression tests: fingerprint includes name, type and source, sorted deterministically.
- [x] Source review: NO returns `CANCELLED` without `projects.updateContent`; verified source backup is retained and returned.
- [x] Source review: fingerprint checked against preview, after backup, and immediately before `projects.updateContent`.
- [x] Source review: ambiguous update error returns `UPDATE_RESULT_UNCERTAIN`; no retry or rollback is invoked automatically.
- [x] Source review: unavailable read-back and mismatched read-back return separate statuses with backup link.
- [x] Source review: rollback validates Drive metadata, folder membership, Script ID, envelope and per-file hashes.
- [x] Source review + regression test: rollback preserves current manifest and post-write verifies the complete target file set.
- [x] Regression coverage before selected-backup revalidation: 55 GitHub Deployment Manager tests. Added mocked integration-style installer and rollback tests for NO cancellation, uncertain update result (single call/no retry), unavailable post-write read-back, mismatched post-write file set, final fingerprint/concurrency guards, Drive metadata mismatch and backup moved outside the configured folder. Live Apps Script behavior remains unverified.
- [x] Source: rollback reopens and fully revalidates the selected Drive backup after YES, rebuilds the rollback target and checks the target fingerprint before update.
- [x] Tests: added successful post-confirmation re-read and fail-closed backup-unavailable-after-YES cases.
- [x] Initial harness scoping and fixture issues were corrected; final source/test commit `f818dc2dc72663f32579f3aee534abc8c2af294e` passed all three CI workflows. GitHub Deployment Manager: 57/57.
- [x] Limits documented in release pipeline and rollback confirmation.

### 1.3 Final updater source audit — 2026-11-29

Status: **SOURCE AUDIT COMPLETE; RUNTIME ACCEPTANCE OPEN**.

- [x] Review startup entry point and menu wiring: startup is read-only and is not a first-install bootstrap.
- [x] Review branch selector, branch pagination, safe branch names, current HEAD refresh and immutable commit pinning.
- [x] Review Git tree preflight, truncation/symlink/duplicate/size limits, source SHA-1/SHA-256 checks and bounded raw-source fetch.
- [x] Review update check and Preview: preserve actual appsscript.json, non-SERVER_JS and unmanaged local SERVER_JS; no planned deletions; no updateContent in Preview.
- [x] Review confirmed install: baseline fingerprint, verified Drive backup, explicit YES/NO, shared ScriptLock, final project fingerprint and branch HEAD guards.
- [x] Review post-write read-back and distinct uncertain/unavailable/mismatch result statuses; no automatic retry or rollback.
- [x] Review rollback: same-project backup verification, post-YES backup re-read, current manifest preservation, protective current-state backup and complete post-write fingerprint check.
- [x] Review backup retention and classification of manual / rollback-protection / install-success backups.
- [x] Review CI on exact source/test commit `d90f88c324b68e96844556868af61d2b9b5b3b37`: [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46291346460) PASS; [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46291346462) PASS.
- [x] No critical source defect requiring a branch stop was found.
- [x] Branch selector behavior documented: explicit branch selection overrides configured Stable/Preview until selection is cleared; selection is refreshed against live HEAD before Preview/Install.
- [x] Branch movement after Preview is fail-closed before write; branch source is fetched from immutable commit and verified against Git tree/blob identity.
- [x] Confirmed boundary: resolving a branch during check/Preview currently updates `DI3_GITHUB_SELECTED_COMMIT` in Script Properties; project source and spreadsheet data are not written.
- [x] Confirmed boundary: unmanaged local SERVER_JS are preserved, including potentially obsolete product modules; no automatic file deletion is currently performed.
- [ ] **UPD-06 (P2):** Add a managed-file registry and stale-managed-file Preview. Keep user unmanaged modules distinct; remove obsolete managed modules only after explicit confirmation. No automatic deletion before this is implemented and tested.
- [ ] **UPD-07 (P2):** Separate persistent branch selection from the transient commit resolved for a Preview. Preview/check must not overwrite `DI3_GITHUB_SELECTED_COMMIT`; retain resolved commit in Preview and invalidate Preview when selection changes. Recheck live HEAD before write.
- [ ] **UPD-01 (P1):** Before retention trashes an old INSTALL_SUCCESS backup, re-read and verify its envelope checksum, Script ID, payload SHA-256 and per-file hashes. Invalid/unreadable files must remain untouched and be reported as protected/errors. Add corruption/tampered-metadata regression tests.
- [ ] **UPD-02 (P2):** Reduce duplicate INSTALL_PENDING / ROLLBACK_PROTECTION backups during concurrent confirmations without holding ScriptLock across UI dialogs. Preserve the final shared lock and fingerprint guard immediately before writes.
- [ ] **UPD-03 (P1):** Add an uncertain-write recovery runbook for installer and rollback statuses. Read-only compare actual project fingerprint against baseline and intended target; classify exact-target, exact-baseline or unknown/partial; prohibit retry until classified; restore the pre-operation backup only after explicit YES.
- [ ] **UPD-04 (P0 release gate):** Complete D-03–D-07 runtime acceptance on a disposable Apps Script project/workbook: inspect, Drive backup/read-back, Preview, NO, YES/install/read-back, branch HEAD movement, lock contention, rollback, API failure and uncertain-result recovery. Retain execution IDs, timestamps, before/after fingerprints and backup IDs.
- [ ] **UPD-05 (P2):** Runtime-test retention in a disposable Drive backup folder: keep_last, equal timestamps, corrupt/unknown metadata, manual and rollback protection, Drive trash errors. Do not change production retention or manually prune before acceptance.

#Last updated: 2026-12-03\
Working branch: `feature/apps-script-modular-architecture`\
Latest backup-retention command/test work: in progress; confirm CI against latest HEAD before runtime use.

## 1.7 Full spreadsheet backup retention — manual cleanup

- [x] Add configurable retention for full Google Sheets copies: keep the latest 10 VERIFIED copies belonging to the current source workbook.
- [x] Protect unknown, malformed, legacy-unverified, and other-workbook files from automatic cleanup.
- [x] Trash a JSON sidecar only when its manifest-recorded ID, expected name, MIME type and backup-folder membership all match.
- [x] Run automatic retention after a new full copy is successfully verified; retention failure is a warning and does not invalidate the verified backup.
- [x] Add a separate menu command under **Система → Резервное копирование**.
- [x] Command performs a read-only Dry Run first and requires a separate YES before moving old verified copies to Drive trash.
- [x] Regression test asserts Dry Run does not trash files and actual pruning keeps the configured newest set.
- [ ] CI pass on the final command/test HEAD.
- [ ] Live acceptance on disposable Drive folder: Dry Run → NO (no Drive changes) → prepare test copies → YES → verify keep_last, sidecars and protected files.
- [ ] Verify manual command is visible in the installed Google Sheets menu after updating disposable Apps Script project.

## 1.4 N11 runtime evidence — 2026-11-29

- [x] N11-A controlled lock holder overlapped installer lock attempt; installer returned `LOCK_NOT_ACQUIRED`, `write_performed:false`.
- [x] N11-B controlled lock holder overlapped rollback lock attempt; rollback returned `LOCK_NOT_ACQUIRED`, `write_performed:false`.
- [x] N11-C post-holder probe acquired and released the project ScriptLock.
- [ ] N11-A independent before/after project fingerprint comparison.
- [ ] N11-B independent before/after project fingerprint comparison.
- [ ] Remove temporary N11 helper only after final inventory/fingerprint evidence and cleanup record.
- [ ] Formal N11 acceptance closure after all evidence above is retained.

### 1.5 Release governance

- [~] D-03 read-only release inspection / update check: RT-01 executed; independent before/after fingerprint and sheet aggregates remain unrecorded.
- [x] D-04 Drive source backup/read-back: RT-02 returned `VERIFIED` with 81 files and recorded payload SHA-256.
- [~] D-05a Preview + NO/cancel: RT-03 executed; no write stage appears in the supplied log, but a separate API write-call counter / machine `CANCELLED` record is absent.
- [~] D-05b confirmed install and post-write verification: RT-04 returned `INSTALLED_AND_VERIFIED`; operator probe result and independent side-effect comparison remain incomplete.
- [~] D-06 source rollback: RT-05 returned `ROLLED_BACK_AND_VERIFIED`; independent triggers / non-marker Script Properties comparison remains open.
- [~] D-07 overall runtime acceptance: RT-01…RT-08 executed with evidence caveats; RT-09…RT-12 are automated-harness-only and live runtime acceptance remains OPEN.
- [ ] D-08 browser bootstrap accepted separately.
- [ ] PR review and merge decision explicitly approved.
- [ ] Preview tag/release explicitly approved and verified.
- [ ] Stable/RC9 release explicitly approved only after all required gates pass.

### 1.6 GitHub Updater — focused runtime acceptance (2026-12-02)

Status: **IN PROGRESS — RT-01…RT-08 executed with evidence caveats; RT-09…RT-12 AUTOMATED HARNESS PASS / LIVE RUNTIME OPEN.** Detailed evidence: [GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md](../04_platform/github_updater/GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md).

The disposable Apps Script project was used for RT-01…RT-08. This does not mean every Gate 0 baseline item was independently archived: the smoke report still lacks a complete independent baseline package for project fingerprint, triggers/deployments and Script Properties key inventory. Do not mark the overall runtime gate complete.

**Executed live scenarios (scenario run completed; caveats remain where stated):**
- [x] RT-01: update check returned `UP_TO_DATE`; independent before/after project fingerprint and sheet aggregates are not attached.
- [x] RT-02: Drive source backup created and read back as `VERIFIED` (81 files; payload SHA-256 recorded in the smoke report).
- [x] RT-03: Preview + operator-confirmed NO/cancel; no write stage appears in the supplied execution log. A separate API write-call counter / explicit machine `CANCELLED` record is absent.
- [x] RT-04: changed and new `SERVER_JS` installed; `INSTALLED_AND_VERIFIED`, post-write read-back/fingerprint passed. Probe execution was operator-confirmed, but its returned object and independent side-effect comparison were not attached.
- [x] RT-05: rollback returned `ROLLED_BACK_AND_VERIFIED`; 81 files restored and checked, current `appsscript.json` preserved, protective backup verified. Independent before/after comparison of triggers and non-marker Script Properties remains open.
- [x] RT-06: project fingerprint drift after Preview detected; installer stopped before `projects.updateContent`.
- [x] RT-07: branch HEAD movement after Preview detected; stale Preview rejected before write.
- [x] RT-08: controlled ScriptLock contention returned `LOCK_NOT_ACQUIRED`, `write_performed:false`; no API write stage. A separate post-holder availability probe log is missing; lock release is supported by source/tests but not independently evidenced in this runtime log.

**Automated fault/regression harness (not live Apps Script runtime acceptance):**
- [x] RT-09: HTTP 500, transport timeout and pre-fetch OAuth failure classification; uncertain write is not retried; backup reference and lock-release behavior covered.
- [x] RT-10: post-write read-back unavailable and fingerprint mismatch; no automatic retry/rollback; backup reference and metadata/UI behavior covered.
- [x] RT-11: Preview-builder tests cover unmanaged `SERVER_JS`, `appsscript.json` and non-server file preservation; installer harness covers full target-set handoff and post-write verification. `PREVIEW_READY` in the end-to-end harness is a controlled fixture.
- [x] RT-12: rollback reopens and revalidates the selected backup after YES; unavailable or changed payload fails closed before `projects.updateContent`.

**Still open:**
- [ ] Close RT-01/03/04/05/08 evidence caveats where independent evidence is available; do not manufacture evidence retroactively.
- [ ] RT-09…RT-12 live runtime acceptance remains OPEN. Do not inject ambiguous real `projects.updateContent` failures into a live project; use the approved fault-injection harness.
- [ ] Complete applicable P0/P1 runtime acceptance and retain execution IDs, timestamps, Script ID, backup IDs/hashes, before/after fingerprints, file inventory, triggers/deployments and sheet aggregates.
- [ ] N11 remains PARTIAL until independent A/B fingerprints and temporary-helper cleanup inventory are recorded (see section 1.4).
- [ ] P2: UI/toast/logs and retention behavior on a separate test Drive folder.
- [ ] Run the separate Updater Performance Audit only after the current documentation/status reconciliation. Capture a repeatable baseline first; do not change production code or weaken integrity/backup/fingerprint/HEAD/read-back guards before measurement.

- [x] Performance Audit diagnostic instrumentation patch committed on `e6a70cc`: fixed `unattributed_ms`, added per-batch GitHub fetch, source-integrity, Apps Script get/update, Preview fingerprint, backup re-verification and retention timings.
- [x] Instrumentation regression CI: 105 GitHub deployment-manager tests and 15 Git tree preflight tests passed; Apps Script quality gates and Release Pipeline passed on source checkpoint `d4bb92b`; package build and Release Pipeline also passed on docs commit `88875a8`.
- [ ] Install the instrumented source in the disposable bound Apps Script project and collect five comparable read-only timing runs.
- [ ] Collect confirmed install / post-write / retention timings only after explicit operator approval, with a verified backup and rollback plan.

Safety: do not use production RC8; do not modify `main` or `dev`, merge, tag, release or publish Preview/Stable in this work. Each write to the disposable Apps Script project requires target Script ID verification and explicit operator YES immediately before the operation.

## 2. R0 — test environment inventory (runtime inspection read-only; temporary probe insertion is a separately approved source write)

- [x] Extend the runtime probe to report manifest timezone/OAuth scopes, project fingerprint, trigger metadata, deployment version metadata, Script Properties key names only, and backup payload/Drive metadata/folder membership.
- [x] Harden OAuth-authenticated Apps Script API reads in the probe with `followRedirects: false`.
- [x] Strengthen snapshot auditor backup acceptance to require valid Drive metadata and configured-folder membership.
- [x] Add regression coverage for probe redirect behavior and invalid backup metadata/folder membership; Apps Script quality gates passed 8/8. Current verified branch HEAD `4aae90bad96d73a73d98b741f9000fc01d4acd5a`: Release Pipeline, quality gates and package build all PASS.
- [ ] Obtain explicit approval before adding/removing the temporary probe file in the exact disposable bound project.
- [x] Identify Dots beta 4 as the test workbook.
- [x] Confirm separate bound Apps Script Script ID is recorded by owner.
- [x] Confirm initial Bootstrap reported 47/47 modules installed and verified.
- [x] Confirm initial timezone evidence: `Europe/Moscow`.
- [x] Confirm Dry Run: READY, schema v4 target v4, clean final baseline, no planned changes.
- [x] Confirm Dashboard chart geometry: anchor row 81, 480 px height, 25 reserved rows, grid 106 rows; rows 100–106 must not be deleted.
- [x] Confirm bootstrap source backup payload/hash/read-back and target IDs; note it contains only pre-install manifest + Bootstrap, not all 47 modules or Script Properties.
- [~] Runtime source comparison: 44/47 modules matched Bootstrap commit; 3 modules differ; full mismatch details still required.
- [ ] Obtain correct `DI3_MISMATCH_DETAILS` for modules 11, 19 and 35.
- [ ] Resolve/accept each of the three diffs; do not overwrite based on summary fragments.
- [ ] Verify actual `appsscript.json` timezone and OAuth scopes.
- [ ] Inventory deployments and trigger handlers.
- [ ] Inventory Script Properties by key names/presence only; do not export secret values.
- [ ] Capture current project file fingerprint and compare against intended release source.
- [ ] Verify backup metadata, size, folder membership and contents; distinguish bootstrap backup from full source backup.

## 3. N-03 — clean final schema v4

Status: runtime acceptance pending. No destructive operation has been approved.

- [ ] Re-run read-only Dry Run and Diagnostics immediately before test.
- [ ] Verify no unexpected populated tabs and no pending stock operations.
- [ ] Verify backup is current and recoverable for the exact disposable target.
- [ ] Review exact migration/setup plan and expected writes.
- [ ] Obtain explicit approval for Clean Start / schema migration.
- [ ] Run clean baseline installation on disposable copy.
- [ ] Verify schema v4, required sheets, headers, indexes and migration journal.
- [ ] Re-run installation; confirm idempotency and no duplicate sheets/ranges/triggers.
- [ ] Test controlled interruption at approved safe checkpoint.
- [ ] Verify resume/recovery and no partial business-data mutation.
- [ ] Verify menu, triggers, timezone and diagnostics after installation.
- [ ] Record final before/after fingerprints and logs.

## 4. Supply Workspace and UX acceptance

### 4.1 Existing UX scenarios

- [~] UX-01–06: implemented; user previously checked 7 of 8 scenarios.
- [ ] Complete the remaining product identity scenario.
- [ ] UX-07–09: verify actual confirmation dialogs and decline via NO.
- [ ] UX-10: verify manual IN/OUT confirmation and decline via NO.
- [ ] Verify each operation's cancel path leaves data unchanged.
- [ ] Verify confirmation text identifies the exact operation and affected entity.

### 4.2 Supply lifecycle

- [ ] Create a new test supply.
- [ ] Verify lifecycle: Оформлена → Отправлена → Ожидает получения → Получена.
- [ ] Verify receipt of multiple products/variants and exact quantities.
- [ ] Verify FIFO layers are created exactly once.
- [ ] Verify retry/double-click does not duplicate receipt or stock movements.
- [ ] Verify full edit of a test supply, including all supported fields.
- [ ] Verify edit/cancel behavior by status and closed-period rules.
- [ ] Verify historical supply entry mode and recovery of interrupted receipt.
- [ ] Verify mutually exclusive modes: new supply vs historical supply vs full edit.
- [ ] Verify menu commands and context availability in every supply status.
- [ ] Verify ScriptLock is not held while a user dialog is open.
- [ ] Verify register ordering and supply number date prefix.
- [ ] Verify diameter/shape/thickness/foam values remain text/typed correctly.

### 4.3 Warehouse Dashboard

- [x] Source chart sizing calculation aligned with Dashboard layout.
- [x] Live chart geometry confirmed; 106-row grid is correct.
- [ ] Verify chart actually renders data in Sheets.
- [ ] Verify source range `N1:O21` and hidden helper range.
- [ ] Run W-1 through W-10 and record individual results.
- [ ] Verify filter labels, category ordering, duplicate product labels and chart explanation.
- [ ] Verify view errors are isolated and chart recreation is idempotent.
- [ ] Verify Dashboard refresh does not mutate stock/FIFO ledgers.

## 5. FIFO, orders, returns and historical sales

### 5.1 F-01 — return after later stock movement

- [x] Source fix implemented (source-ready; not runtime accepted).
- [ ] Test dispatch of order A.
- [ ] Perform a separate stock/FIFO operation after dispatch.
- [ ] Return order A.
- [ ] Verify return resolves original allocations by stable movement identity, not only current active FIFO run.
- [ ] Verify exact lots, quantities, costs and ledger linkage.
- [ ] Verify retry does not double-return stock.

### 5.2 F-02 — historical sales

- [x] Source implementation exists (source-ready; not runtime accepted).
- [ ] Verify historical sale date and dispatch/completion dates.
- [ ] Verify FIFO chronology and cost allocation relative to later/earlier movements.
- [ ] Verify PeriodGuard and closed-period behavior.
- [ ] Verify migration v3 → v4 only on disposable copy and only after approval.
- [ ] Verify Finance records and dashboard reflect historical business date.
- [ ] Verify duplicate import/retry protection.

### 5.3 FIFO integrity and recovery

- [ ] Verify F-06 archive/replacement of FIFO allocations.
- [ ] Verify F-07 stable ledger sequence/cursors independent of row numbers.
- [ ] Verify FIFO integrity checks on normal and interrupted operations.
- [ ] Verify F-09 view/log update isolation and bounded reads.
- [ ] Verify F-10 repeated period close preserves opening audit trail.
- [ ] Verify F-18 money rounding at half-cent boundaries, including 10.075.
- [ ] Verify F-19 replay/recovery regression coverage and failure classification.
- [ ] Verify F-20 actor attribution and audit identity limitations.

### 5.4 N-02 — deferred runtime fault injection

- [!] Deferred by user. Do not run until explicitly resumed.
- [ ] Transient service error leaves replay PREPARED and retryable.
- [ ] Integrity violation moves replay to QUARANTINED.
- [ ] Quarantine resolution requires owner attestation and reason.
- [ ] Archive fingerprints are validated.
- [ ] Related operation is re-enqueued in a new retry epoch.
- [ ] Manual resolution never directly edits StockLedger, StockLots, StockAllocations or FifoProductState.

## 6. Finance and commission

- [x] Commission payer selection and calculation changes exist in source.
- [ ] Verify BUYER payer case with goods 300, commission 10%, FIFO cost 105.
- [ ] Verify SELLER payer case with same amounts.
- [ ] Verify buyer payable, seller revenue and profit are separated correctly.
- [ ] Verify rates 5%, 9%, 10% and a nonstandard configured rate.
- [ ] Verify discounts are applied to seller revenue as specified.
- [ ] Reconcile a set of completed test orders against ledger and Finance.
- [ ] Verify Finance Dashboard values and labels.
- [ ] Verify schema migration and old-order compatibility on disposable copy.
- [ ] Verify F-16 Finance Dashboard does not rely on fragile magic column indexes.

## 7. Reliability, concurrency and performance

- [ ] F-03: historical-supply dialogs do not hold global ScriptLock while waiting.
- [ ] F-04: payload size limits and safe failure around 50,000 characters.
- [ ] F-05: stale payload cannot be executed by a repeated save.
- [ ] F-08: restore cancelled supply only if included in RC9 scope; otherwise track as post-RC9.
- [ ] F-11: previewing a sequence number does not consume it.
- [ ] F-13: backup flush/read-back/timestamp/lock duration.
- [ ] F-14: two independent GAS sessions prove concurrency behavior.
- [ ] C-01: FIFO load tests at 500 / 1,000 / 2,000 movements.
- [ ] C-06: concurrent mutation and lock behavior.
- [ ] C-08: TextFinder behavior and bounds.
- [ ] C-09: UNKNOWN/FREE inventory cases.
- [ ] C-10: Money Core boundaries.
- [ ] C-15: finance reconciliation under load.
- [ ] C-16: Finance Dashboard runtime acceptance.
- [ ] C-17: final UX/role/access audit, subject to owner agreement on roles.

## 8. Historical supplies import — separate controlled workstream

- [ ] Complete missing source data for historical supply #8 (switheskeys).
- [ ] Reconcile total and Jade Air unit allocations for historical supply #11.
- [ ] Verify fractional amount 1,579.15 ₽ across two packages for Mifuny #4; do not silently round.
- [ ] Confirm discount allocation rules for supplies #4–5, #7, #10 and #11.
- [ ] Keep NxGLOBAL #6 excluded from the #4–5 shared discount.
- [ ] Build import preview with product/variant rows, package counts and unit costs.
- [ ] Check duplicate historical supply detection and import idempotency.
- [ ] Obtain explicit approval before import/receipt.
- [ ] Import through supported supply workflow only; never write directly to stock ledger.
- [ ] Reconcile final stock, FIFO layers, costs and supplier totals.

## 9. Post-RC9 backlog (not a release blocker unless scope changes)

- [ ] SUPPLY_CORRECTION with compensating movements and candidate FIFO replay.
- [ ] Partial order returns.
- [ ] Duplicate historical supply detection enhancements.
- [ ] Restore cancelled supplies (if not promoted into RC9).
- [ ] Selective export/import.
- [ ] Scheduled backups and retention policy.
- [ ] F-17 delivery methods reference data and management.
- [ ] Final role model and C-17 access policy if not agreed before release.

## 11. Завершение updater/menu branch и интеграция

- [x] Реализовать ручную очистку полных резервных копий с Dry Run и отдельным подтверждением YES.
- [x] Проверить в Apps Script меню и Dry Run на текущем disposable окружении: проверенных копий 0, кандидатов на удаление 0; Drive не изменялся.
- [x] Добавить runtime acceptance record и справочник текущих разделов/команд меню.
- [ ] После обновления документации проверить CI на точном финальном HEAD этой ветки.
- [x] Провести финальный diff review и объединить `feature/github-updater-menu-folder` в `feature/apps-script-modular-architecture` через PR #20 (merge commit `39d2f7937504f1b99484bfbae84da96641bb808e`); `main` и `dev` не затрагивались.
- [x] CI на merge commit `39d2f7937504f1b99484bfbae84da96641bb808e`: все четыре workflow завершились PASS — Apps Script quality gates ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47013563895)), Release pipeline ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47013563915)), package build ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47013563878)), GitHub branch selector checks ([run](https://github.com/brusvv/dots_inventory-/actions/runs/47013563862)).
- [ ] Удаление исходной feature-ветки — только после подтверждения CI на целевой ветке; пока ветку сохранить.

### Будущая документация пользователя (не блокирует merge)

- [ ] Расширить `docs/07_user_guide/MENU_REFERENCE.md` до полноценной инструкции: описать рабочие формы и поля, добавить последовательности действий, скриншоты и типовые ошибки для продуктов, поставок, склада, заказов, финансов и системных операций.
- [ ] Сверять руководство с фактическим UI установленной версии; отдельно маркировать непроверенные runtime-сценарии.

## 10. RC9 release gate

RC9 may be considered only when all mandatory release-blocking items have evidence and the owner approves promotion.

- [ ] All P0 business-cycle defects accepted in runtime: supply → receipt → FIFO → order → dispatch → return → finance.
- [ ] N-03 clean baseline and recovery accepted on disposable copy.
- [ ] N-02 runtime acceptance resumed and completed, or explicitly reclassified by owner as post-RC9 with documented risk acceptance.
- [ ] Finance and commission reconciliation accepted.
- [ ] Dashboard visual/data acceptance accepted.
- [ ] Backup/restore and concurrency acceptance accepted.
- [ ] D-07 runtime acceptance passed.
- [ ] CI green for exact release candidate commit.
- [ ] PR chain reviewed and merged only with approval.
- [ ] Preview and Stable release actions explicitly approved.
- [ ] Final production backup and deployment plan reviewed before any production update.

---

## Evidence log

Add one entry per executed test. Include date/time, target copy, source commit, test ID, input fixture, expected result, actual result, log/artifact link, and operator. Do not paste secrets or full IDs.

| Date | Target copy | Commit | Test ID | Result | Evidence |
|---|---|---|---|---|---|
| 2026-11-28 | GitHub source branch | 1e5fa418 | GitHub + Google API redirect hardening; 40 deployment-manager tests, quality gates and package build passed | PASS (source/CI only) | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46082609384), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46082609396), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46082609330) |
| 2026-11-28 | GitHub source branch | 3c7d67c8 | Cross-type duplicate identity hardening; installer cancel/uncertain-write/post-write read-back regression tests; 47 deployment-manager tests passed | PASS (source/CI only) | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083590635), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083590632), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083590656) |
| 2026-11-28 | GitHub source branch | 5302163d | Added rollback cancel/uncertain-write/read-back failure regression tests; 51 deployment-manager tests passed | PASS (source/CI only) | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083678406), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083678413), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083678340) |
| 2026-11-28 | GitHub source branch | 27d56ec7 | Added installer and rollback final fingerprint/concurrency guard tests; 53 deployment-manager tests passed | PASS (source/CI only) | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083741968), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083742016), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083741941) |


| 2026-11-28 | GitHub source branch | 4f4508ad | Installer now revalidates Drive backup metadata, payload identity and backup-folder membership; 55 deployment-manager tests passed | PASS (source/CI only) | [Release pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46083992642), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46083992555), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46083992637) |


## 2026-11-28 — Evidence: rollback backup revalidation

| Date | Target copy | Commit | Test ID | Result | Evidence |
|---|---|---|---|---|---|
| 2026-11-28 | GitHub source branch | 76cfd014 | Re-read selected rollback backup after YES; block if backup disappears before write | Source change + regression tests committed; package build PASS; two CI workflows pending at record time | [Source commit](https://github.com/brusvv/dots_inventory-/commit/0b8f3f30ff6375162748b57796438ab51b7a1c67), [Test commit](https://github.com/brusvv/dots_inventory-/commit/76cfd0140ce39c403a203251a76dac7740eed3dd), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46084373426), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46084373429), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46084373385) |


## Evidence update — post-confirmation selected-backup revalidation

| Date | Target | Commit | Result | Evidence |
|---|---|---|---|---|
| 2026-11-28 | GitHub source branch | 0b8f3f30 / 76cfd014 / 05a84fbc | Source fix committed; first runner attempt failed due to test harness ReferenceError; harness corrected; CI pending at evidence update | [Source](https://github.com/brusvv/dots_inventory-/commit/0b8f3f30ff6375162748b57796438ab51b7a1c67), [Tests](https://github.com/brusvv/dots_inventory-/commit/76cfd0140ce39c403a203251a76dac7740eed3dd), [Harness fix](https://github.com/brusvv/dots_inventory-/commit/05a84fbc290543fe1684e264c477d1a3c4fbd02a), [Release Pipeline run](https://github.com/brusvv/dots_inventory-/actions/runs/46084428704), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46084428707), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46084428715) |


## Evidence update — selected rollback backup revalidation

| Date | Target | Source/test state | Result | Evidence |
|---|---|---|---|---|
| 2026-11-28 | GitHub source branch | `57327687990979594ed69aa7ee88cb7f6b132738` | PASS — Release Pipeline, Apps Script quality gates, package build; includes rollback backup reread after YES and unavailable-backup fail-closed test | [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46084515885), [Quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46084515883), [Package](https://github.com/brusvv/dots_inventory-/actions/runs/46084515887) |


## SUPPLY_CORRECTION — selective source transplant (2026-11-30)

- [x] Keep the current lifecycle/Preview branch; do not create a new branch or merge the divergent PR #11 branch.
- [x] Preserve module 47 (GitHub install lifecycle probe). Supply Correction application modules are 48, 50, 52, 54, 56, 58 and 59; test-only modules are 49, 51, 53, 55, 57 and 60. Keep `runtime/probes/61_DI3_SupplyCorrectionRuntimeProbe.gs` outside the production manifest and bundle.
- [x] Port SC-01 source audit, SC-02 append-only relation journal, SC-03 candidate FIFO preview/effective stream, and SC-04 staged operation source.
- [x] Add schema, operation-handler, pending-operation, FIFO replay and stock-view integration points.
- [x] Add `SUPPLY_CORRECTION` to the confirmed batch recovery dispatch and expose its result separately; add a structural regression test.
- [x] Add a read-only correction preview product index that does not allocate public product codes.
- [x] Add a dedicated supply-domain regression runner and include it in quality gates.
- [x] Verify full quality gates, Release Pipeline and package build on exact source/test commit `6a440b9b5b7eee501869d0934ebaa59fa9389e21`: [quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46345218980), [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46345218963), [package build](https://github.com/brusvv/dots_inventory-/actions/runs/46345219017) — all PASS.
- [x] Static audit fix: historical FIFO valuation now blocks on stale correction/FIFO fingerprint and excludes superseded source lots; regression test added.
- [x] Static audit fix: replacement movements/lots inherit the root receipt's in-memory FIFO tie-break identity in full replay and historical valuation; source rows remain immutable.
- [x] Focused FIFO/correction integration suite: 18/18 PASS in an isolated 8-module harness using deterministic stubs for payload hashing/date conversion; not a substitute for the full repository runner.
- [x] Focused JavaScript parse check: six touched modules parsed successfully; the original transplant's 18-module parse check remains recorded above.
- [x] Implement source-level fail-closed guard for return-before-correction: if an immutable ORDER_RETURN payload references an affected source lot, block before operation registration/writes; verify operation/payload integrity and never parse StockLots.note.
- [x] Add eight guard regression cases, including PREPARED/RETRYABLE blocking and REJECTED/no-stock allowance; execution-core suite passes 26/26 in isolated harness.
- [x] Full GitHub Actions regression runner passes on exact commit `6a440b9b5b7eee501869d0934ebaa59fa9389e21` (all 14 quality-gate steps, Release Pipeline and package build).
- [x] Verify source-level correction FIFO replay refreshes all lines of impacted orders, appends immutable OrderCostSnapshots, and updates V3_OrderItems/V3_Orders COGS and completed-order profit.
- [x] Static audit fix: F-06 FULL replay recovery now rebuilds the same operation-scoped effective correction snapshot and composite input fingerprint as the original replay; superseded lot cache targets are zeroed and REMOVE-only products remain in state scope.
- [x] Add PREPARED correction-relation/FULL recovery fingerprint and superseded-lot cache regression tests; full quality gates, Release Pipeline and package build pass on exact commit `ab298ea370fbf6e6c81dd3f7b0188b0bbfb18ed9`.
- [x] Make final supply-register refresh retry-safe: write target rows before clearing stale trailing rows and prefer the first supply-ID row when recovering M:N user-entered stage date/time values.
- [x] Add a structural regression for interrupted register refresh; all three push workflows pass on exact source/test commit `5471c49fc580360c0bc5fb3fffb6f558b6cac02d`.
- [x] Verify ProductCostHistory append read-back: reject duplicate payload source keys, missing/duplicate post-write keys and content mismatch; partial append retry adds only missing keys.
- [x] Verify SupplyCorrectionEvents append read-back: every relation/operation/event-type must exist exactly once with matching immutable metadata/details and globally unique event_sequence; partial append retry adds only missing events.
- [x] Add deterministic partial-write/retry tests. Full supply-domain runner passes 186/186 across 11 suites; all three workflows pass on source/test commit `5cadfcdeb5c56d1e3db01452eec74e036e62813d`.
- [x] Verify FifoReplayEvents read-back after PREPARED/COMMITTED append; missing or altered event persistence fails closed.
- [x] Before appending FIFO replay COMMITTED, re-read active StockAllocations and StockLots for the replay scope and compare actual fingerprints with PREPARED target fingerprints.
- [x] Add FIFO replay event-persistence and target-projection guard regressions; FIFO replay runner passes 48/48 and supply-domain runner 186/186. All three workflows pass on exact source/test commit `53423656d8dc9ce8462296d9f98772ceafd66058`.
- [x] Verify newly appended FifoAllocationRuns row by run_id and full-row fingerprint before replay archive/event staging; missing or duplicate run rows fail closed.
- [x] Add FIFO run-record persistence regression; FIFO replay runner passes 49/49 and supply-domain runner 186/186. All three workflows pass on exact source/test commit `045aeb3697855ac493eb4c6f0d45daa355989cce`.
- [x] Reconcile the integrated Supply Correction code/test HEAD `3f366cfdf9aa116fe514689a80d76ea8672484c1`: Apps Script Quality Gates [47022850897], Release Pipeline [47022850755] and installation package [47022850729] all PASS. Supply Correction runner 137/137; FIFO replay 57/57; System Safety 42/42. The current branch HEAD `8c89e20da9f39b5aa749e4163e5f9fc073253be6` is six documentation-only commits ahead; no source, test or workflow files changed.
- [ ] On a disposable workbook, reconcile multi-line order COGS/profit after correction against the new active FIFO allocations and snapshot history.
- [ ] On a disposable workbook, verify return-before-correction is blocked without side effects and correction-before-return creates the return using corrected active dispatch allocations.
- [ ] Obtain a recorded green GitHub Actions run for the new supply-domain regression runner.
- [ ] Review exact source diff against the current main baseline; remove unrelated legacy-branch changes.
- [ ] Run SC-01 source audit on a restored disposable workbook.
- [ ] Run SC-02/SC-03 relation and candidate FIFO cases on disposable fixtures.
- [ ] Run SC-04 all-sheet read-only preview probe and verify workbook unchanged.
- [ ] Obtain separate explicit approval before any mutating correction or failure-injection test.
- [ ] Complete SC-04 recovery/failure-point acceptance and financial/order reconciliation.
- [ ] Add and runtime-accept a user-facing correction menu/dialog only after the source/runtime gates above.

**Current gate (reconciled 2026-12-03):** Supply Correction source implementation and regression suites are integrated in `feature/apps-script-modular-architecture`. The exact code/test HEAD is `3f366cfdf9aa116fe514689a80d76ea8672484c1`; all three workflows pass on that exact code/test HEAD (Quality Gates 47022850897, Release Pipeline 47022850755, Package 47022850729). Supply Correction runner: 137/137; FIFO replay: 57/57; System Safety: 42/42. The audited documentation checkpoint before the current docs-only commit is `6e4e46a3ace1035acddec8e0ab6dd334be1074fd`, eight commits after the code/test HEAD; all eight commits are documentation-only. The latest module-boundary evidence is recorded in [the 2026-12-03 reconciliation audit](../06_history/audits/SUPPLY_CORRECTION_MODULE_BOUNDARY_RECONCILIATION_2026-12-03.md). Supply Correction application modules are 48, 50, 52, 54, 56, 58 and 59; test-only modules are 49, 51, 53, 55, 57 and 60. Module 61 is a read-only runtime probe under `runtime/probes/`, excluded from the production manifest and bundle. Disposable-workbook runtime acceptance remains NOT RUN: SC-01/SC-02/SC-03/SC-04 preview, failure/recovery, actual partial range writes, F-06 interruption/recovery, register rewrite interruption and order-return temporal cases remain open. The mutating API is not in the menu. No correction has been executed. Committed affected ORDER_RETURN remains blocked, repeated correction remains blocked pending chain hydration, C-06 same-PREPARED runtime remains open, and N-02 fault injection remains deferred.


## Supply Full Edit projection read-back and recovery — 2026-12-07

- [x] Verify the complete `V3_Supplies` parent projection against immutable `SUPPLY_DOCUMENT_EDIT` payload after write.
- [x] Verify the complete `V3_SupplyItems` row set against immutable `payload.item_rows`, including absence of removed IDs and extra rows.
- [x] Reject missing/duplicate IDs, unexpected rows, wrong supply ownership and content mismatches.
- [x] Add deterministic failure/retry tests for lost acknowledgements after parent write, item update, append and deletion; verify retry completion from partial state.
- [x] Apply exact parent/item projection read-back to ordinary draft save before status-history and UI-baseline updates.
- [x] Run focused Core Domain tests, all Quality Gates, Package Build and Release Pipeline on exact HEAD `124021d9f4044e57f163c0631d2391d10b57b581`: all PASS.
- [ ] Run Apps Script / Sheets runtime acceptance on a disposable workbook; source stubs are not a substitute for service-level fault injection.


## New supply creation — parent append recovery — 2026-12-07

- [x] Persist the new draft's edit identity before attempting the parent-row append.
- [x] Recover a lost append acknowledgement only after exact read-back confirms one complete parent row by immutable `supply_id`.
- [x] Clear stale context only when read-back proves no parent row was written.
- [x] Preserve edit context and fail closed for duplicate/mismatched parent rows or unavailable reconciliation read-back.
- [x] Add regression coverage for all four recovery outcomes and verify identity-before-append ordering.
- [x] Run Quality Gates, Package Build and Release Pipeline on exact source/test HEAD `8370c20ef2ecb312f2cedce5ec542e924d29b63b`: all PASS.
- [ ] Verify parent append and interrupted item-row writes on a disposable Google Sheets workbook.


## Ordinary supply draft — item-row retry and reconciliation — 2026-12-07

- [x] Extract a deterministic item reconciliation planner based on freshly read persisted rows.
- [x] Preserve existing `supply_item_id` by product + pack-variant identity after interrupted appends.
- [x] Rebuild updates from current row locations after partial update failures.
- [x] Recalculate and retry descending deletions after partial deletion failures.
- [x] Reject duplicate/empty IDs, duplicate identities, foreign-supply rows and invalid row references.
- [x] Add deterministic partial-append, partial-update and partial-delete retry tests; verify no duplicate IDs or orphan rows remain.
- [x] Run Quality Gates, Package Build and Release Pipeline on exact source/test HEAD `8cad90ae49886c1866dae131f03b421ec3583022`: all PASS.
- [ ] Verify interrupted multi-row append/update/delete against a disposable Google Sheets workbook; source stubs are not service-level fault injection.


## Ordinary supply draft — initial status-history recovery — 2026-12-07

- [x] Replace the direct initial `DocumentStatusHistory` append with the shared verified history contract.
- [x] Use stable supply `created_at` as the initial event's effective timestamp for retry identity.
- [x] Verify existing initial event uniqueness, `history_id`, empty predecessor and empty `operation_id`.
- [x] Fail closed for duplicate/malformed events and missing or invalid `created_at`.
- [x] Add deterministic tests for append acknowledgement loss and subsequent retry, duplicates, malformed history identity and missing creation timestamp.
- [x] Run Quality Gates, Package Build and Release Pipeline on exact source/test HEAD `3df6ea57f6c785c3e864a39909e6e1c71bee00fa`: all PASS.
- [ ] Verify initial history append and retry behavior on a disposable Google Sheets workbook.


## Ordinary supply draft — existing parent update recovery — 2026-12-07

- [x] Read back the complete existing `V3_Supplies` parent row after every update attempt.
- [x] Recover a lost update acknowledgement only when exactly one row matches the full expected projection.
- [x] Fail closed for a definitely absent row, duplicate/mismatched row or unavailable read-back after an uncertain write.
- [x] Keep history append and UI baseline after exact parent + item projection verification.
- [x] Add deterministic tests for recovered update, definite non-write, unavailable read-back and content mismatch.
- [x] Run Quality Gates, Package Build and Release Pipeline on exact source/test HEAD `9131ed96043455b38a86efb6a132a9e7b3ed4e94`: all PASS.
- [ ] Verify parent update acknowledgement loss and retry on a disposable Google Sheets workbook.


## Ordinary supply draft — post-persistence UI finalization — 2026-12-07

- [x] Extract ordered finalization coordinator: edit-context update → financial preview render → date-panel refresh → baseline commit.
- [x] Ensure a failure stops subsequent actions and leaves the form baseline uncommitted.
- [x] Add deterministic fail-once/retry coverage for each of the four actions; verify baseline commits exactly once after a successful retry.
- [x] Verify initial status history precedes UI finalization and the baseline callback is the final action.
- [x] Run Apps Script Quality Gates, Package Build and Release Pipeline on exact source/test HEAD `7a79040b58c54162adf83bd1500c956617a255ef`: all PASS.
- [ ] Verify each UI refresh interruption and retry on a disposable Google Sheets workbook; deterministic callback tests are not Apps Script service-level acceptance.