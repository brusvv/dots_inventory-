# Dots Inventory v4 — RC9 work plan and acceptance checklist

Last updated: 2026-11-30  
Working branch: `feature/order-product-lifecycle-compare-preview`  
Latest source/test commit at update: `fc404715e182cfc63e0330208909bb4eea482314`

> This is the execution checklist. Mark an item `[x]` only when the stated evidence exists. `[ ]` means not done or not evidenced; `[~]` means partially completed; `[!]` means blocked/deferred. Source implementation, CI, and live Google Apps Script acceptance are separate evidence classes.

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

### 1.4 N11 runtime evidence — 2026-11-29

- [x] N11-A controlled lock holder overlapped installer lock attempt; installer returned `LOCK_NOT_ACQUIRED`, `write_performed:false`.
- [x] N11-B controlled lock holder overlapped rollback lock attempt; rollback returned `LOCK_NOT_ACQUIRED`, `write_performed:false`.
- [x] N11-C post-holder probe acquired and released the project ScriptLock.
- [ ] N11-A independent before/after project fingerprint comparison.
- [ ] N11-B independent before/after project fingerprint comparison.
- [ ] Remove temporary N11 helper only after final inventory/fingerprint evidence and cleanup record.
- [ ] Formal N11 acceptance closure after all evidence above is retained.

### 1.5 Release governance

- [ ] D-03 read-only release inspection accepted in disposable Apps Script project.
- [ ] D-04 Drive source backup/read-back accepted.
- [ ] D-05 preview accepted.
- [ ] D-05 confirmed install and post-write verification accepted.
- [ ] D-06 source rollback accepted.
- [ ] D-07 runtime acceptance completed on disposable project/workbook.
- [ ] D-08 browser bootstrap accepted separately.
- [ ] PR review and merge decision explicitly approved.
- [ ] Preview tag/release explicitly approved and verified.
- [ ] Stable/RC9 release explicitly approved only after all required gates pass.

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
- [x] Preserve module 47 (GitHub install lifecycle probe); place correction modules in 48–61.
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
- [ ] On a disposable workbook, reconcile multi-line order COGS/profit after correction against the new active FIFO allocations and snapshot history.
- [ ] On a disposable workbook, verify the current committed-return guard blocks without side effects; verify correction-before-return creates the return using corrected active dispatch allocations. After separate approval to enable revaluation, verify one-to-one return-before-correction valuation and downstream FIFO/COGS.
- [x] Implement and focused-source-test the [ORDER_RETURN lot-cost revaluation design](./research/ORDER_RETURN_LOT_COST_REVALUATION_DESIGN.md): candidate two-pass replay, immutable payload loading, effective FIFO snapshot overlay, FULL/PRODUCT recovery, incremental tail/preflight, stock valuation/dashboard/history. Focused isolated harnesses: FIFO/StockCore 51/51, correction FIFO preview 7/7, correction FIFO integration 31/31, correction execution core 29/29; eight modified Apps Script modules pass V8 syntax compilation. Production guard intentionally remains fail-closed.
- [x] Add a behavioral regression for interrupted correction-aware PRODUCT replay: recovery reloads the operation-scoped relation map, restores FIFO root-order aliases and return-lot valuation overlay for physical projection/state rows, and leaves persisted StockLots cost fields unchanged. FIFO/StockCore runner now passes 52/52.
- [ ] Run the full repository supply-domain Node runner and obtain recorded green GitHub Actions quality-gates, Release Pipeline and package-build results on the exact source/test HEAD.
- [ ] Review exact source diff against the current main baseline; remove unrelated legacy-branch changes.
- [ ] Run SC-01 source audit on a restored disposable workbook.
- [ ] Run SC-02/SC-03 relation and candidate FIFO cases on disposable fixtures.
- [ ] Run SC-04 all-sheet read-only preview probe and verify workbook unchanged.
- [ ] Obtain separate explicit approval before any mutating correction or failure-injection test.
- [ ] Complete SC-04 recovery/failure-point acceptance and financial/order reconciliation.
- [ ] Add and runtime-accept a user-facing correction menu/dialog only after the source/runtime gates above.

**Current gate:** source-side ORDER_RETURN revaluation is implemented and source-tested. Exact source/test commit `19fd3673cfe79f08ea8c85676dae0140d0edaae0` passed all three GitHub Actions workflows: Apps Script quality gates, Release pipeline checks and installation package build. The quality gate loaded 63 Apps Script modules; FIFO/StockCore 52/52, supply-domain/correction 197/197 (including preview 7/7, integration 31/31 and execution core 29/29), FIFO replay, order, supply UX, historical supply, catalog/order UX, safety UX, warehouse dashboard and finance schema suites all passed. Release pipeline also validated all 71 `.gs` modules and its independent regression suites. The six commits from the prior source/test HEAD to `b82eb3b` were documentation-only; the current HEAD now includes the additional recovery regression. The return guard intentionally remains fail-closed until disposable-workbook runtime acceptance is completed. The feature branch is substantially ahead of `main` and its exact diff still needs review; do not merge before that review. Runtime acceptance for partial writes, F-06 interruption/recovery, supply-register rewrite interruption, order-return temporal cases and financial reconciliation remains open. The mutating API is not in the menu. No correction has been executed.


### Follow-up source audit — SC-04 correction guards (2026-11-30)

- [x] Add regression proving a second correction of the same supply remains blocked until correction-chain source hydration exists.
- [x] Correct read-only preview status mapping: PREPARED / RETRYABLE are resumable; COMMITTED is already complete; REJECTED / QUARANTINED are terminal; unknown states are BLOCKED.
- [x] Extend SC-04 execution-core suite from 29 to 31 cases.
- [ ] Confirm full CI on exact source/test commit fc404715e182cfc63e0330208909bb4eea482314.
- [ ] Continue disposable-workbook SC-04 read-only preview and failure/recovery acceptance only after confirming the test environment and obtaining separate approval for writes.

Repeated correction of a previously corrected supply remains unsupported and blocked. The ORDER_RETURN return-before-correction guard remains enabled. No runtime or workbook operation was performed in this source-only iteration.


### Follow-up source audit — SC-04 / PeriodGuard (2026-11-30)

- [x] Add `SUPPLY_CORRECTION` to PeriodGuard's pending-operation blockers so an unfinished correction prevents accounting-period close.
- [x] Check the original receipt effective date during correction preview/preparation and again before every execution/recovery attempt.
- [x] Add two source regressions: pending correction blocks period close; correction passes its historical receipt date to PeriodGuard.
- [x] Extend SC-04 execution-core source suite from 31 to 33 cases.
- [ ] Confirm full CI on exact source/test commit `a51c311b0d6b5328bdf928bfe735ec7aeca15bc8`.
- [ ] Run PeriodGuard/correction interaction and partial-write recovery on a disposable restored workbook after separate approval for writes.

Current topology at `3cda44413dc6a720c6a96a4aa49fde8eb54c8159`: this branch is 261 commits ahead / 2 behind `main`, and 261 ahead / 148 behind `dev` (merge base `3d26c7a13dc64e480fc9dc54282eed3e67e1e51d`). The two commits on `main` since the merge base add and then remove the same branch-audit document; `main` tree SHA is identical to the merge-base tree, so there is no net source/content delta to reconcile from `main`. `dev` is the integration baseline identified by the repository branch-topology audit; do not merge it wholesale into this work branch. Keep this branch unmerged and plan selective migration to a fresh branch from current `dev` after source audit/runtime gates. No live workbook/runtime operation was performed.


### Follow-up source audit — PackVariants projection (2026-11-30)

- [x] Read back `PackVariants` after correction reconciliation and verify every affected product's expected `is_current` flag before the operation can commit.
- [x] Add regression for a write call that returns without persisting the current-flag updates; reconciliation now fails closed.
- [x] Extend PackVariants correction projection suite to 20 source cases.
- [ ] Confirm full CI on exact source/test commit `4a3d98b21e6beca63cfa63ade9c1cf5cfe804c42`.
- [ ] Verify interrupted/partial PackVariants writes and retry on a disposable restored workbook.


### Follow-up source audit — order FIFO financial projections (2026-11-30)

- [x] Read back every appended `OrderCostSnapshots` row by `snapshot_id`; reject missing, duplicate or altered rows.
- [x] Read back affected `V3_OrderItems` rows by `order_item_id` after FIFO COGS updates.
- [x] Read back affected `V3_Orders` rows by `order_id` after total COGS/profit updates.
- [x] Add order-domain regression for successful, missing, duplicate and altered projection rows; order-domain suite passes 27/27.
- [x] Fix test fixture for the repeated-correction guard so it reaches the intended guard instead of failing earlier on an empty replacement list.
- [x] Exact source/test commit `d7b16c0fbdfd9d1501aafde48b3f20ac23f6fb5a`: all three GitHub Actions workflows PASS. Quality gates include syntax 71 modules; FIFO replay 52/52; order domain 27/27; supply-domain/correction 202/202 across 12 suites; historical supply 12/12; catalog/order UX 19/19; system safety 40/40; warehouse dashboard 11/11; finance schema 4/4; snapshot auditor 8/8. Release pipeline and package build PASS.
- [ ] On a disposable restored workbook, interrupt between snapshot append, V3_OrderItems update and V3_Orders update; verify retry completes missing rows without duplicate cost-history versions.


### Follow-up source audit — FifoProductState projection (2026-11-30)

- [x] Verify every `FifoProductState` target row by `product_id` after update/append and before FIFO replay advances to cursor/replay COMMITTED.
- [x] Reject duplicate existing product IDs and duplicate/empty target product IDs.
- [x] Add regression for a write that acknowledges without persistence, successful retry, and duplicate target rows; FIFO/StockCore suite passes 53/53.
- [x] Exact source/test commit `0e5ba24e5475f75a187f2b4b59ca62b2b44bd1c0`: Apps Script quality gates, Release pipeline checks and installation package build all PASS.
- [ ] Verify partial `FifoProductState` updates/appends and recovery on a disposable restored workbook.



### Follow-up source audit — FIFO commit-marker persistence (2026-11-30)

- [x] Verify `fifo_ledger_sequence_cursor` by reading AppMeta back after the setter; fail closed if the stored sequence differs.
- [x] Verify FifoAllocationRuns status, committed timestamp, allocation count and error text after every status write.
- [x] Add lost-write-acknowledgement regressions for cursor and run-status persistence; FIFO/StockCore suite increased to 55/55.
- [x] Confirm operation-backed empty-tail recovery can reuse its saved scope after cursor advance (existing regression retained).
- [x] Final exact source/test commit `61421020200b7b7dcf10caf072d1cee29226bdfc` (including the zero-cursor missing-value guard and corrected lost-write fixture): Apps Script quality gates, Release pipeline checks and installation package build all PASS.
- [ ] On a disposable restored workbook, interrupt after cursor write and between replay COMMITTED event / run status update; verify recovery end-to-end without duplicate allocations, cost snapshots or ledger movements.
- [ ] Keep ORDER_RETURN correction guard enabled and repeated-correction guard in place until runtime acceptance is approved and completed.



### Follow-up source audit — FIFO active projection read-back (2026-11-30)

- [x] Read back affected active `StockAllocations` after replay replacement and compare the complete target allocation fingerprint.
- [x] Read back affected physical `StockLots` after replay replacement and compare remaining-quantity fingerprints.
- [x] Fail closed with a FIFO integrity error before product state, cursor, replay event or run commit can advance when either projection differs.
- [x] Add regressions for acknowledged-but-missing allocation append and acknowledged-but-stale lot cache; FIFO/StockCore suite passes 56/56.
- [x] Exact source/test commit `9b705ec983f8f0788120026284f9b8e768795216`: Apps Script quality gates, Release pipeline checks and installation package build all PASS.
- [ ] On a disposable restored workbook, inject lost writes into allocation append and lot remaining updates; verify the first retry restores/rebuilds safely and persistent integrity failures enter quarantine without advancing cursor.
- [ ] Verify full interruption matrix for PRODUCT and FULL replay, including failure after COMMITTED event but before FifoAllocationRuns COMMITTED status.



### Follow-up source audit — F-06 final commit retry windows (2026-11-30)

- [x] Revalidate active allocation and lot fingerprints when resuming a replay whose latest event is already `COMMITTED`; do not append duplicate COMMITTED events.
- [x] Permit safe empty-tail resume for a unique pending non-operation PRODUCT_SET run after cursor advance, preserving its original scope and replay ID.
- [x] Add regression for committed-event projection mismatch/idempotency and non-operation empty-tail resume; FIFO/StockCore suite passes 57/57.
- [x] Exact source/test commit `28cc47b0bbffe2bb7b72968a8a7933dbd60549ff`: Apps Script quality gates, Release pipeline checks and installation package build all PASS.
- [ ] On a disposable restored workbook, interrupt after cursor write, after COMMITTED replay event, and before FifoAllocationRuns COMMITTED status; verify operation-backed and non-operation runs resume without duplicate allocation/archive/order snapshot rows.
- [ ] Verify that any active projection mismatch on already-COMMITTED replay is detected on resume and cannot be silently accepted.



### Repository topology checkpoint (2026-11-30)

- [x] Compare current working branch against `main`: 295 ahead / 2 behind (latest comparison 2026-11-30); main's current tree remains identical to the merge-base tree after its add/remove audit-document commits.
- [x] Compare current working branch against `dev`: 261 ahead / 148 behind; merge base is `3d26c7a13dc64e480fc9dc54282eed3e67e1e51d`.
- [x] Confirm the two commits unique to main are documentation-only and net to no tree change.
- [ ] Do not merge either baseline into this work branch. Before promotion, selectively migrate audited changes to a fresh feature branch from current `dev`, following the repository branch migration playbook.

### Follow-up source audit — SUPPLY_CORRECTION operation registration and journal (2026-11-30)

- [x] Verify immutable OperationPayloads row after append, including exact serialized payload, parseability and operation payload hash, before publishing Operations/PREPARED.
- [x] Verify exactly one complete Operations row after append; a missing/lost operation write is not reported as successful registration.
- [x] Verify exactly one complete OperationAttempts/STARTED row before the domain handler can perform business writes.
- [x] Verify the complete OperationAttempts finished envelope after update; a lost/partial audit write is surfaced without downgrading a durable COMMITTED operation.
- [x] Add regressions for lost payload append, lost Operations append, orphan payload retry, lost attempt-start append and lost attempt-finish write.
- [x] Exact source/test commit `5ea02429e7019cf75868d441254b5556da51de51`: Apps Script quality gates (71/71 syntax; FIFO 57/57; order 27/27; Supply Workspace UX 17/17; supply domain/correction 207/207, SC-04 38/38; historical supply 12/12; catalog/order UX 19/19; system safety 40/40; warehouse dashboard 11/11; finance schema 4/4; snapshot auditor 8/8), Release Pipeline and Package Build all PASS.
- [ ] On a disposable restored workbook, interrupt after payload append but before Operations append; verify no PREPARED row is published without a verified payload and orphan payloads do not block a fresh retry.
- [ ] On a disposable restored workbook, interrupt after OperationAttempts/STARTED append and after attempt finish write; verify the handler never runs without a verified STARTED row, stale resolution remains safe, and finished journal records are not duplicated.
- [ ] Continue testing immutable payload corruption, duplicate operation/payload keys, and status-write acknowledgement loss against a disposable workbook.
- [ ] Keep live workbook and real inventory data untouched until explicit runtime-acceptance approval.

### Follow-up source audit — operation identity and manual quarantine release (2026-11-30)

- [x] Reject duplicate idempotency keys across Operations rows; never select an arbitrary first row.
- [x] Require exactly one immutable OperationPayloads row and quarantine missing, duplicate, malformed or hash-mismatched payloads.
- [x] Make stale recovery fail closed for duplicate operation IDs, duplicate attempt IDs, orphan attempts, malformed attempt envelopes and multiple incomplete attempts.
- [x] Verify exactly one Operations row and the immutable payload before manual quarantine release.
- [x] Verify the MANUAL_REOPEN review ID is unused and read back the complete review journal row before changing QUARANTINED to RETRYABLE.
- [x] Add regressions for duplicate identities, ambiguous stale recovery, duplicate operation identity during manual release and lost manual-review append.
- [x] Exact source/test commit `279a94fd9dcd76d491af84011023e303e05aaed6`: Apps Script quality gates (71/71 syntax; FIFO 57/57; order 27/27; Supply Workspace UX 17/17; supply domain/correction 212/212; SC-04 43/43; historical supply 12/12; catalog/order UX 19/19; system safety 40/40; warehouse dashboard 11/11; finance schema 4/4; snapshot auditor 8/8), Release Pipeline and Package Build all PASS.
- [ ] On a disposable restored workbook, create deliberately duplicated journal identities and verify that recovery/manual release remains blocked without changing stock, ledger, lots, allocations or operation status.
- [ ] On a disposable restored workbook, interrupt manual quarantine release after the MANUAL_REOPEN append and before the status transition; verify that a missing/unreadable review row cannot move the operation to RETRYABLE.
- [ ] Keep live workbook and real inventory data untouched until explicit runtime-acceptance approval.

### Follow-up source audit — executor lock boundary and recovery identity gate (2026-11-30)

- [x] Enforce ScriptLock inside `di3ExecutePreparedOperation_()`, then reload the unique durable operation row after lock acquisition rather than trusting the caller's snapshot.
- [x] Require exactly one Operations row for operation_id and exactly one idempotency_key row resolving to that same operation before handler execution.
- [x] Enforce ScriptLock inside `di3RecoverPreparedOperations_()`; nested callers reuse the current execution's lock depth.
- [x] Pre-count all Operations identities before recovery and block duplicate/missing operation IDs or idempotency keys even when no attempt is incomplete.
- [x] Add regressions for stale snapshots, duplicate executor identities and recovery with duplicate identities but no incomplete attempts.
- [x] Exact source/test commit `ebbaac7e49945cfeace37effaa70f020a172055b`: Apps Script quality gates (71/71 syntax; FIFO 57/57; order 27/27; Supply Workspace UX 17/17; supply domain/correction 215/215; SC-04 46/46; historical supply 12/12; catalog/order UX 19/19; system safety 40/40; warehouse dashboard 11/11; finance schema 4/4; snapshot auditor 8/8), Release Pipeline and Package Build all PASS.
- [ ] On a disposable restored workbook, start two simultaneous executions against the same PREPARED operation and verify only one handler enters the mutation path; the second must observe the persisted terminal/pending state after acquiring ScriptLock.
- [ ] On a disposable restored workbook, verify duplicate operation/idempotency identities remain blocked when no STARTED attempt exists.
- [ ] Keep live workbook and real inventory data untouched until explicit runtime-acceptance approval.

### Follow-up source audit — stale recovery idempotency gate (2026-11-30)

- [x] Before resolving a stale STARTED attempt, require its owning Operations row to have exactly one non-empty idempotency key that maps uniquely back to the same operation ID.
- [x] Add regression proving duplicate idempotency keys prevent stale attempt completion and operation status changes.
- [x] Exact source/test commit `42b2104529be27170bef96258dbba9729fe14abf`: Apps Script quality gates (71/71 syntax; FIFO 57/57; order 27/27; Supply Workspace UX 17/17; supply domain/correction 215/215; SC-04 46/46; historical supply 12/12; catalog/order UX 19/19; system safety 40/40; warehouse dashboard 11/11; finance schema 4/4; snapshot auditor 8/8), Release Pipeline and Package Build all PASS.
- [ ] On a disposable restored workbook, create two Operations rows with different operation IDs but the same idempotency key and an old STARTED attempt; verify recovery does not finish the attempt or change either operation status.

### Follow-up source audit — deterministic ScriptLock helper regression (2026-11-30)

- [x] Verify nested `di3WithLock_()` calls reuse one ScriptLock rather than attempting a non-reentrant second acquisition.
- [x] Verify SpreadsheetApp.flush() occurs before releaseLock() at the outermost lock boundary.
- [x] Verify callback exceptions propagate only after flush/release cleanup, and lock contention prevents callback execution.
- [x] Exact source/test commit `6c87ba4beeddb3a83aaad6973462a7512a536973`: Apps Script quality gates (71/71 syntax; FIFO 57/57; order 27/27; Supply Workspace UX 17/17; supply domain/correction 215/215; SC-04 46/46; historical supply 12/12; catalog/order UX 19/19; System Safety UX 41/41; warehouse dashboard 11/11; finance schema 4/4; snapshot auditor 8/8), Release Pipeline and Package Build all PASS.
- [ ] Run the existing two-session ScriptLock runtime probe on a disposable restored workbook and verify the second session cannot enter the critical section until the first releases the lock.
- [ ] Keep live workbook and real inventory data untouched until explicit runtime-acceptance approval.


### C-06 ScriptLock probe diagnostic hardening (2026-11-30)

- [x] Prevent a release-requested Script Properties marker from being misclassified as an active lock after Session A releases ScriptLock.
- [x] Validate probe ID, token, timestamp and marker age before treating the marker as active.
- [x] Add five deterministic marker-state regression cases.
- [ ] Standalone local helper check was not independently run; marker-state cases are covered by the Apps Script regression suite.
- [ ] Confirm full quality-gates CI on the updated source/test HEAD.
- [ ] Run both two-session contention and acquire-after-release cases on a disposable restored workbook.
- [ ] Retain execution IDs, timestamps and outputs; no business tables should be read or written by the probe.


### C-06 isolated two-session ScriptLock runtime probe — PASS (2026-12-01)

- [x] Scenario 1: Session A held ScriptLock for 25,160 ms; concurrent Session B waited 20,068 ms and returned `CONTENDED`; callback was not entered; lock depth returned to 0.
- [x] Scenario 2: Session A held ScriptLock for 10,149 ms; concurrent Session B waited 9,531 ms and returned `ACQUIRED_AFTER_RELEASE`; callback entered only after release; active marker was false; lock depth returned to 0.
- [x] Both sessions in both scenarios reported `business_data_touched: false`.
- [x] Executed only in the disposable test copy; live workbook and production Apps Script project untouched.
- [ ] Runtime-test two simultaneous executions against the same PREPARED operation; verify one handler enters and the second observes durable state after acquiring the lock.
- [ ] Runtime-test duplicate operation/idempotency identities and stale-attempt idempotency gate on disposable data.
