# Installer performance + N11 runtime acceptance

Status: **CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

This runbook combines the installer performance instrumentation/optimizations on
`perf/github-installer-stage-timing` with the real Apps Script N11 lock test.
It supplements, and does not replace, the broader branch-selector acceptance
procedure or the rollback-specific N11 procedure.

## Reviewed source

- Branch: `perf/github-installer-stage-timing`
- Exact commit: `29252f7c52cdd8fbe9e6260d19904a5691033624`
- Base: `f642a36c9fe7d50040013da0460dab53e95205a2`
- CI run: [run #94](https://github.com/brusvv/dots_inventory-/actions/runs/46193977546) — **PASS**
  - Apps Script syntax check — PASS
  - Deployment-manager regression suite — 80 tests PASS
  - Git tree preflight fixtures — 9 tests PASS

CI success is not evidence of Apps Script runtime performance or runtime locking.

## Safety boundary

- Use only the disposable Apps Script project and disposable spreadsheet.
- The previously recorded test Script ID is
  `1ZyZcv7Z_DRjf30_062HRRPWmcXpqrSxIMSNtJlwGqOolMRJTCXSMsrxk`.
  Verify it in Project Settings immediately before every test session. If it
  differs, stop and update the test record; never infer project identity.
- Never use production RC8, a production deployment, or a production spreadsheet.
- Do not run setup, migrations, schema changes, FIFO rebuilds, stock changes,
  deployment/version creation, or deployment-pointer changes.
- The installer replaces the complete Apps Script project source set. Click YES
  only after verifying Script ID, branch, exact commit, file count, zero removals,
  compatibility, and the VERIFIED backup link.
- Do not paste OAuth/GitHub tokens or Script Properties values into logs.
- A normal confirmed install creates Drive source backups before the YES/NO
  prompt. A lock-contention result therefore may create a new verified backup,
  but must not call `projects.updateContent`.

## Important boundary: branch selection is a separate fetch pass

The menu action that selects a branch currently calls
`di3GetGitHubBranchManifest_(selected)` to validate the commit, Git tree and
all source blobs before it persists the selected branch/commit. That action
downloads and verifies the branch sources, but does not persist those source
bytes for the later preview. The subsequent preview resolves the pinned commit
again and downloads/verifies its sources once more.

Therefore the current optimization removes the duplicate download **inside one
preview preparation** (manifest resolution -> preview build), but it does not
remove the separate fetch pass performed earlier by the branch-selection menu.
The `release_resolution` timing in preview includes the latter preview-time
manifest/tree/source fetch. Do not claim that the whole user journey downloads
the branch only once.

This is intentionally left unchanged for now: branch selection validates the
complete source snapshot before saving the selection. Any future cross-step
cache must be keyed by the exact repository, branch and immutable commit SHA,
must expire safely, and must revalidate source integrity before preview/install.
Do not add a cache or weaken the validation gates as part of the runtime test.

## What the optimization changes

1. Branch manifest resolution fetches each source once and verifies its Git blob
   SHA-1 and byte size. It now returns those exact source bytes in
   `source_files`; preview reuses them instead of downloading the same branch
   files a second time.
2. The installer passes its already-read baseline snapshot into
   `di3CreateAppsScriptSourceBackup(baseline)`, avoiding the backup routine's
   redundant initial `projects.getContent` read. The saved backup is still
   reopened and independently verified.
3. Final pre-write project read, compatibility check, ScriptLock, update,
   post-write read-back, and exact file verification remain in place. These are
   deliberate safety checks and must not be removed to improve timing.

## Phase 0 — preflight

1. Open the disposable spreadsheet and Apps Script editor.
2. Verify Script ID against the expected test ID above and record the actual ID.
3. Record current project file inventory/fingerprint, schema version, timezone,
   actual `appsscript.json`, triggers, deployments and relevant Script Property
   key names (never values).
4. Check whether temporary file `98_DI3_N11_RuntimeLockTest.gs` already exists.
   If it exists, identify it as the N11 helper; do not count it as a release file.
5. Ensure a verified Drive source backup belongs to this exact Script ID.
6. Ensure the updater's selected branch is
   `perf/github-installer-stage-timing` and its persisted commit is the exact
   SHA above. If selection is not pinned to that SHA, select it and verify again.

Stop if project identity, pinned source, compatibility, or backup cannot be
verified.

## Phase 1 — bootstrap the optimized updater

This first installation puts the new installer code into the disposable project.
It is **not** the N11 contention test: the currently executing installer keeps
running its old in-memory code even when it writes new source files into the
project.

1. Run the normal read-only GitHub install preview.
2. Verify branch and commit, complete source set, schema/timezone compatibility,
   no removals, and the expected project ID.
3. Run the confirmed installer. Inspect the VERIFIED backup and all confirmation
   details before choosing YES.
4. Wait for `INSTALLED_AND_VERIFIED`.
5. Record the installed commit and file count. Re-read the project source list
   and confirm modules 43, 44 and 45 are the versions from the reviewed commit.
6. Confirm no spreadsheet data, schema, FIFO, stock, triggers, deployments or
   deployment pointers changed.

If the install is uncertain, fails read-back, or targets another Script ID, stop.
Do not launch another install blindly.

## Phase 2 — verify the optimized code is active

Before testing N11, verify the installed source itself:

- Module 43 contains the `source_files` construction and returns it from
  `di3GetGitHubBranchManifest_`.
- Module 43 accepts the optional `projectSnapshot` parameter in
  `di3CreateAppsScriptSourceBackup`.
- Module 44 reuses `releaseResult.source_files` when present and retains the
  legacy pinned-download path for other release channels.
- Module 45 passes `baseline` into the backup function and contains
  `LockService.getScriptLock()` with `tryLock(1000)`.
- Module 45 logs `DI3_INSTALL_TIMING` records.

Do not proceed if any marker is missing or the installed modules do not match
the reviewed commit.

## Phase 3 — N11 contention test against the already-installed code

Use the temporary helper from
[GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md](GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md).
If it is not present, create it in the disposable project exactly as described
there. It must acquire the same project-wide ScriptLock and hold it for 90
seconds.

1. Start `di3N11HoldScriptLockForRuntimeTest` from the Apps Script editor.
2. Confirm its execution log contains `N11_LOCK_HOLDER` and
   `LOCK_ACQUIRED`.
3. While the holder is active, start a **second** confirmed installer execution
   from the spreadsheet menu. This second run must execute the optimized
   installer already installed in Phase 1.
4. Verify project ID, pinned branch/commit, file count, zero removals and the
   newly VERIFIED backup in the confirmation dialog.
5. Click YES while the helper still holds the lock.
6. Expected result:
   `status: LOCK_NOT_ACQUIRED`,
   `write_performed: false`.
7. Verify the execution finishes before the holder's 90-second window ends.
   Inspect `DI3_INSTALL_TIMING` logs, including `lock_wait`.
8. Verify no source write occurred: the project fingerprint must be unchanged
   except for the known temporary helper file. A new verified backup is allowed.

This second execution is the decisive N11 runtime check. A success alert from
the bootstrap install in Phase 1 does not test the new lock.

If the holder did not acquire the lock, the second execution outlasted the hold,
or the result is ambiguous, mark N11 runtime **INCONCLUSIVE**.

## Phase 4 — successful install and performance timings

After the lock holder logs `LOCK_RELEASED`:

1. Run `di3N11ProbeScriptLockAvailability`; expect
   `LOCK_ACQUIRED` and release.
2. Run the confirmed installer again, review its preview and verified backup,
   then choose YES.
3. Expect `INSTALLED_AND_VERIFIED`; verify exact project file set and
   fingerprint/read-back evidence.
4. Save all `DI3_INSTALL_TIMING` log entries and the returned `timings_ms`.
5. Record at least these timings:
   - `preview_detail.release_resolution`
   - `preview_detail.project_read_and_compatibility`
   - `preview_detail.source_download`
   - `preview_detail.preview_build`
   - `baseline_read_and_fingerprint`
   - `backup_create_and_self_verify`
   - `backup_reopen_and_verify`
   - `confirmation_dialog_wait`
   - `lock_wait`
   - `final_project_read`
   - `final_compatibility_check`
   - `projects_update_content`
   - `post_write_project_read`
   - `post_write_fingerprint_verify`
   - `total_before_release`

Interpretation:
- For branch source reuse, `release_resolution` includes the one required
  source-fetch/verification pass; `source_download` in preview should be near
  zero because the exact verified bytes are reused.
- Backup creation still includes Drive write, read-back and envelope verification.
  The optimization removes only the duplicate initial project read; it does not
  remove backup integrity checks.
- Compare timings only across runs with the same project, network conditions,
  file count and source size. One run is a baseline observation, not a reliable
  benchmark or proof of a percentage improvement.
- If `LOCK_NOT_ACQUIRED` is returned, no `projects.updateContent` timing is
  expected because the write must not happen.

## Phase 5 — cleanup and evidence

1. Wait for all executions to finish.
2. Delete only the temporary `98_DI3_N11_RuntimeLockTest.gs` helper from the
   disposable project.
3. Re-read the file inventory and fingerprint. Confirm the helper is gone and
   all release modules still match the installed commit.
4. Retain the verified Drive backups created by the test.
5. Confirm spreadsheet data, schema, FIFO, stock, triggers, deployments and
   deployment pointers remain unchanged.
6. Save execution IDs, timestamps/timezone, holder logs, installer return
   statuses, before/after fingerprints, backup IDs and all timing records.
   Redact tokens and Script Properties values.

## Acceptance

| Check | PASS evidence |
|---|---|
| Correct target | Exact disposable Script ID |
| Reviewed source | Branch and full commit SHA match this runbook |
| Bootstrap | `INSTALLED_AND_VERIFIED`; installed source markers match |
| N11 holder | `LOCK_ACQUIRED` |
| N11 installer contention | `LOCK_NOT_ACQUIRED`; `write_performed:false` |
| N11 no-write | Fingerprint unchanged except helper file |
| Lock release | Holder logs `LOCK_RELEASED`; availability probe acquires lock |
| Optimized successful install | `INSTALLED_AND_VERIFIED`; exact post-write verification |
| Performance evidence | Complete `DI3_INSTALL_TIMING` records saved |
| Cleanup | Helper removed; project matches recorded release source |

Overall runtime status is **PASS** only when all applicable rows pass with
retained evidence. CI PASS does not substitute for any runtime row.
