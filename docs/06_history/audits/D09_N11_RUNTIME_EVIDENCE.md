# D-09-N11 — Apps Script runtime concurrency test

Status: **RUNBOOK PREPARED; RUNTIME NOT RUN**.

This procedure tests the real Apps Script `LockService.getScriptLock()` used by the confirmed installer and code rollback. It is intentionally performed only in the isolated disposable project `Dots beta 4`.

## Safety boundary

- Target project: disposable Apps Script project `Dots beta 4` only.
- Expected Script ID recorded in the preceding project handoff: `[REDACTED — retrieve the current Script ID from the disposable project's Project Settings]`. **Verify it in Project Settings immediately before starting. If it differs, stop.**
- Source branch: `feature/github-branch-selector`.
- Source commit: `05e01800276c73a452522514634a6d78364569f6` (the branch may have advanced; record the actual installed commit and do not assume this SHA is currently installed).
- Never use production RC8, a production deployment, or a production spreadsheet.
- No setup, migration, schema changes, FIFO rebuild, inventory edits, or deployment actions are part of this test.
- The test intentionally creates verified Drive source backups as part of the install/rollback confirmation flow. It must not call `projects.updateContent` while the lock is held.
- Do not paste OAuth tokens, GitHub tokens, or Script Properties values into the test log.

## What this verifies

Both `di3InstallLatestGitHubReleaseWithConfirmation()` and `di3RollbackAppsScriptCodeWithConfirmation()` acquire the same project-wide ScriptLock **after** the user confirms YES, with a 1000 ms wait. If another execution owns the lock, the operation must return:

```text
status: LOCK_NOT_ACQUIRED
write_performed: false
```

For this outcome, `projects.updateContent` must not be called. The installer keeps its verified source backup; rollback keeps both the selected backup and the verified backup of the current project.

This test does not claim to protect other Script IDs or writers that do not use this ScriptLock.

## Preparation

1. Open the disposable `Dots beta 4` spreadsheet and its bound Apps Script project.
2. In **Project Settings**, verify the Script ID exactly matches the ID above. If not, stop; do not run any test.
3. Verify the installed updater files `43_DI3_GitHubDeploymentManager.gs` through `46_DI3_GitHubCodeRollback.gs` are from the same reviewed branch-selector commit. Record the actual installed branch/commit shown by the updater and the project file inventory.
4. Record the current Apps Script file inventory and fingerprint using the project's existing read-only diagnostic. Record the actual `appsscript.json` name/type and timezone. Do not alter the manifest or scopes.
5. Ensure the disposable project has a usable verified source backup. For rollback contention, note the ID of a verified backup belonging to this **same Script ID**. Never use a backup from another project.
6. Keep the spreadsheet open in one browser tab and the Apps Script editor open in another. Do not run any install/rollback YES confirmation yet.

If the project identity, source set, or backup cannot be verified, stop.

## Temporary lock-holder helper

Create a temporary file named `98_DI3_N11_RuntimeLockTest.gs` in the disposable Apps Script project only. Paste exactly this code:

```javascript
/**
 * TEMPORARY D-09-N11 TEST ONLY.
 * Holds this project's ScriptLock for up to 90 seconds.
 * Does not read or write project content, Drive files, Properties, or Sheets.
 */
function di3N11HoldScriptLockForRuntimeTest() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) {
    Logger.log(JSON.stringify({
      test: "N11_LOCK_HOLDER",
      status: "LOCK_NOT_ACQUIRED",
      write_performed: false
    }));
    return;
  }
  var startedAt = new Date().toISOString();
  try {
    Logger.log(JSON.stringify({
      test: "N11_LOCK_HOLDER",
      status: "LOCK_ACQUIRED",
      hold_seconds: 90,
      started_at: startedAt
    }));
    Utilities.sleep(90000);
  } finally {
    lock.releaseLock();
    Logger.log(JSON.stringify({
      test: "N11_LOCK_HOLDER",
      status: "LOCK_RELEASED",
      released_at: new Date().toISOString()
    }));
  }
}

/**
 * Read-only lock availability probe. Acquires and immediately releases
 * the same project-wide ScriptLock; it does not modify project content.
 */
function di3N11ProbeScriptLockAvailability() {
  var lock = LockService.getScriptLock();
  var acquired = lock.tryLock(1000);
  if (!acquired) {
    Logger.log(JSON.stringify({
      test: "N11_LOCK_PROBE",
      status: "LOCK_NOT_ACQUIRED"
    }));
    return { status: "LOCK_NOT_ACQUIRED" };
  }
  try {
    Logger.log(JSON.stringify({
      test: "N11_LOCK_PROBE",
      status: "LOCK_ACQUIRED"
    }));
    return { status: "LOCK_ACQUIRED" };
  } finally {
    lock.releaseLock();
  }
}
```

Save the file. This temporary file changes the test project's file inventory; record its presence so it can be removed at the end. Do not copy this helper into the repository's production source modules.

## N11-A — installer is rejected while the lock is held

1. In Apps Script editor, select `di3N11HoldScriptLockForRuntimeTest` and click **Run**.
2. Open **Executions** and confirm the holder execution started and logged `LOCK_ACQUIRED`.
3. While its 90-second hold is active, switch to the disposable spreadsheet.
4. Run the normal menu command for GitHub confirmed installation. Complete the read-only preview. The installer may create and verify its normal Drive source backup before showing the confirmation dialog; this is expected.
5. Inspect the confirmation details: project ID must be the disposable Script ID, branch/commit and file counts must be expected, removed files must be zero, and the backup must be VERIFIED.
6. Click **YES** while the helper still holds the lock.
7. Expected installer result: `LOCK_NOT_ACQUIRED`, `write_performed: false`. It must not report `INSTALLED_AND_VERIFIED`.
8. Check Apps Script Executions/logs for the result. Verify the installer execution completed inside the lock-holder's 90-second window.
9. Re-read the project file inventory/fingerprint. It must match the pre-operation inventory/fingerprint, except for the already-recorded temporary helper file. A new verified Drive backup is expected. No project source write is expected.

If the lock holder did not log `LOCK_ACQUIRED`, if the operation outlasted the 90-second hold, or if the result is ambiguous, mark the test **INCONCLUSIVE** and repeat only after diagnosing the cause. Do not infer a pass from a generic UI message.

## N11-B — rollback is rejected while the lock is held

1. Confirm a verified source backup exists for the same disposable Script ID. Keep its file ID ready.
2. Start `di3N11HoldScriptLockForRuntimeTest` again from Apps Script editor.
3. Confirm `LOCK_ACQUIRED` in the holder execution log.
4. While the lock is held, use the normal menu command for Apps Script code rollback.
5. Supply the ID of the verified same-project backup. Check that the selected backup and target project are correct.
6. The rollback flow creates and verifies a backup of the current project before its YES/NO dialog; this is expected.
7. Click **YES** while the helper still holds the lock.
8. Expected result: `LOCK_NOT_ACQUIRED`, `write_performed: false`. It must not report `ROLLED_BACK_AND_VERIFIED`.
9. Verify the project inventory/fingerprint is unchanged (apart from the temporary helper file), and confirm no Apps Script source write occurred. The selected backup and current-state backup should remain available.

Do not select a backup from another Script ID. Do not test rollback by choosing a backup that would intentionally downgrade the project.

## N11-C — lock is available after the holder exits

1. Wait until the lock-holder execution has completed and logged `LOCK_RELEASED`.
2. Run `di3N11ProbeScriptLockAvailability` from the Apps Script editor.
3. Expected result: `LOCK_ACQUIRED`, followed by release in the helper's `finally`.
4. This confirms that the test holder released the project lock. It does **not** independently prove that installer/rollback release their lock in runtime; those `finally` paths remain covered by the passing CI regression tests.

## Cleanup

1. Wait until all N11 executions have completed.
2. Delete only the temporary file `98_DI3_N11_RuntimeLockTest.gs` from the disposable Apps Script project.
3. Save, then re-read the project file inventory/fingerprint. Confirm the temporary file is gone and all other files match the recorded baseline.
4. Do not delete the verified Drive backups created during the test; they are harmless and preserve recovery evidence.
5. Confirm spreadsheet data, schema, FIFO, stock, triggers, deployments, and deployment pointers were not changed.
6. Save the execution IDs, timestamps/timezone, holder logs, installer/rollback return statuses, before/after fingerprints, and backup file IDs in the test report. Redact tokens and Script Properties values.

## Acceptance table

| Check | Required evidence | Pass condition |
|---|---|---|
| Target isolation | Script ID from Project Settings | Exact disposable project ID |
| N11-A holder | Execution log | `LOCK_ACQUIRED` |
| N11-A installer | Execution result | `LOCK_NOT_ACQUIRED`; `write_performed:false` |
| N11-A no-write | Before/after fingerprint | No source changes except temporary helper file |
| N11-B holder | Execution log | `LOCK_ACQUIRED` |
| N11-B rollback | Execution result | `LOCK_NOT_ACQUIRED`; `write_performed:false` |
| N11-B no-write | Before/after fingerprint | No source changes except temporary helper file |
| N11-C release | Probe execution | `LOCK_ACQUIRED` |
| Cleanup | Final inventory | Temporary helper removed; remaining source set restored |

Overall N11 runtime status is **PASS** only when all rows pass with retained evidence. Any missing log, timeout, wrong Script ID, unexpected write, or ambiguous status makes the affected case **INCONCLUSIVE/FAIL**, not PASS.


## Runtime observation — installer refused while ScriptLock was busy

Date: 2026-11-29. Environment: user-reported Apps Script execution; exact execution ID, target Script ID, lock-holder identity and timestamps were not included in the supplied message.

Observed UI result:

```text
GitHub · установка заблокирована

Другой процесс установки уже выполняется.
Запись исходников не производилась.
Повтори preview после его завершения.
```

Classification: **LOCK-CONTENTION OBSERVATION / N11-A PARTIAL; NOT ACCEPTED**.

What this supports:
- The confirmed installer surfaced its busy-lock refusal message.
- The user-facing result explicitly says no source write was performed.
- The installer instructed the operator to repeat Preview after the other process finishes.

What is still missing for N11-A PASS:
- Execution log identifying the actual lock owner and proving that the controlled helper logged `LOCK_ACQUIRED` during this attempt.
- Installer execution result with structured `status: LOCK_NOT_ACQUIRED` and `write_performed: false`.
- Installer execution ID/timestamps proving it completed while the holder still owned the lock.
- Before/after Apps Script project inventory and fingerprint matching (excluding only the already-recorded temporary N11 helper file).
- Confirmation that no `projects.updateContent` call occurred.

Do not assume the other process was the N11 helper: it may have been another installer execution. Do not infer an unchanged project fingerprint from the alert alone. Keep N11-A **INCONCLUSIVE** until the required evidence is collected. Do not start another installer while the lock remains busy. Once the other process has completed, rerun read-only Preview before any new installation attempt, as the UI instructs.


## N11-A controlled lock-contention execution — 2026-11-29

User supplied correlated Apps Script execution records for the disposable-project test:

- Installer: `di3InstallLatestGitHubReleaseFromMenu`, started **08:19:19**, completed **08:19:49** (29.761 s).
- Controlled holder: `di3N11HoldScriptLockForRuntimeTest`, started **08:19:13**, completed **08:20:45** (91.839 s).
- Holder logged `LOCK_ACQUIRED` at **08:19:15**, `LOCK_HOLDER_FINISHED` at **08:20:45**, then `LOCK_RELEASED` at **08:20:45**.
- Installer logged `lock_wait` = **1,091 ms**, then structured result `status: LOCK_NOT_ACQUIRED`, `write_performed: false` at **08:19:43**.
- Installer alert result: `alert: LOCK_NOT_ACQUIRED`, `shown: true`, `error: null`, `write_performed: false` at **08:19:49**.
- Holder remained active until 08:20:45, so the installer refusal occurred while the controlled helper still owned the lock.

The execution also created and reopened/verified its Drive backup before the YES confirmation, as expected. The branch manifest stage took 4,912 ms (49 source files, 1,286,180 bytes); full install preview took 6,647 ms. These timings are diagnostic only and do not affect the lock acceptance decision.

Classification: **N11-A LOCK CONTENTION / NO-WRITE RESULT — PASS; PROJECT FINGERPRINT ACCEPTANCE PENDING**.

The controlled holder identity, overlapping execution window and structured installer refusal are now demonstrated. The installer result explicitly reports no source write. To close the remaining no-write acceptance row, capture and compare the Apps Script project inventory/fingerprint immediately before and after this attempt (excluding only the already-recorded temporary helper file), and retain the execution IDs and exact disposable Script ID. The supplied table does not contain those fingerprints or an explicit API-call trace proving `projects.updateContent` was not invoked; do not claim those independent checks are complete.

N11-B remains **NOT RUN**. N11-C remains **PARTIAL** until a post-holder lock-availability probe is recorded. Do not remove the temporary helper until the remaining evidence and cleanup baseline are captured. Production RC8 remains out of scope.


## N11-B rollback contention observation — 2026-11-29

User supplied the Apps Script execution log for `di3RollbackAppsScriptCodeFromMenu`:

- Started at **09:02:00**, completed in **20.024 s**.
- Read current project baseline: **517 ms**.
- Read and verified selected rollback backup: **1,366 ms**.
- Built rollback preview: **499 ms**.
- Created and verified protective backup of the current project: **7,191 ms**.
- Confirmation dialog wait: **2,188 ms**.
- Lock wait: **1,059 ms**.
- At **09:02:16**, structured result: `status: LOCK_NOT_ACQUIRED`, `write_performed: false`.
- User-facing alert: “Другой процесс установки или отката уже выполняется. Запись исходников не производилась. Повтори операцию после его завершения.”

Classification: **N11-B ROLLBACK REFUSAL / NO-WRITE RESULT OBSERVED — PARTIAL; HOLDER CORRELATION PENDING**.

This confirms that rollback reached the shared ScriptLock guard after validating the selected backup, building the rollback preview, creating/verifying a current-state backup and receiving YES; it then returned without performing a source write.

Still required for controlled N11-B PASS:
- The controlled `di3N11HoldScriptLockForRuntimeTest` execution log showing `LOCK_ACQUIRED` before the rollback attempt and `LOCK_RELEASED` only after 09:02:16.
- Correlated execution IDs/timestamps proving the helper held the lock during the rollback's lock attempt.
- Before/after Apps Script project inventory/fingerprint comparison (excluding the temporary helper file).
- Retain both selected backup and newly created current-state protective backup IDs.

Do not infer that the controlled helper was the lock owner from the rollback alert alone. N11-B remains **INCONCLUSIVE / PARTIAL** until holder correlation and fingerprint evidence are supplied. N11-C remains pending a post-holder probe. Keep the temporary helper; production RC8 remains out of scope.


## N11-B controlled rollback contention — 2026-11-29

User supplied the controlled holder execution record:

- Holder function: `di3N11HoldScriptLockForRuntimeTest`.
- Holder started at **09:01:55**; logged `LOCK_ACQUIRED` at **09:01:56**.
- Rollback execution `di3RollbackAppsScriptCodeFromMenu` attempted the shared lock at approximately **09:02:16** and returned `status: LOCK_NOT_ACQUIRED`, `write_performed: false`.
- Holder logged `LOCK_HOLDER_FINISHED` and `LOCK_RELEASED` at **09:03:26**.
- Therefore, the rollback's lock attempt occurred while the controlled helper still owned ScriptLock.

Classification: **N11-B CONTROLLED LOCK CONTENTION / NO-WRITE RESULT — PASS; PROJECT FINGERPRINT ACCEPTANCE PENDING**.

The rollback had already validated the selected same-project backup, built the preview, and created/verified a protective backup of the current project before the lock refusal. Keep both backup IDs as evidence. The independent before/after project inventory/fingerprint comparison and explicit API-call trace remain outstanding; do not claim those checks are complete.

## N11-C post-holder lock availability — 2026-11-29

User supplied the execution log for `di3N11ProbeScriptLockAvailability`:

```text
19:55:08  Execution started
19:55:09  LOCK_ACQUIRED
19:55:09  LOCK_RELEASED
19:55:09  Execution completed
```

Classification: **N11-C PASS**. The probe successfully acquired the same project-wide ScriptLock after the holder had exited and released it in its `finally` path.

This confirms the temporary holder did not leave the ScriptLock stuck. It does not independently exercise the installer's or rollback's own lock-release `finally` paths; those remain covered by regression tests.

## Consolidated N11 status

- N11-A: **PASS for controlled contention refusal/no-write result**; independent before/after fingerprint still pending.
- N11-B: **PASS for controlled contention refusal/no-write result**; independent before/after fingerprint still pending.
- N11-C: **PASS**.
- Overall formal N11 acceptance: **PARTIAL / NOT CLOSED** until before/after project fingerprints (and final cleanup inventory) are captured. Do not remove the temporary helper until those evidence captures are complete.
