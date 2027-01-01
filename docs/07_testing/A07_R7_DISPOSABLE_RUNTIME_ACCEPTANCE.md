# A-07 R-7 — Disposable GAS/Drive Runtime Acceptance

**Status:** test procedure prepared; runtime execution not performed by repository automation.  
**Target:** disposable Dots Inventory test spreadsheet and its separate bound Apps Script project (for example, the existing `Dots beta 4`).  
**Production boundary:** never use the production RC8 spreadsheet, its Apps Script project, its backup folder, or any production backup.

## 1. Preconditions — stop if any check fails

Run this only in the disposable spreadsheet and its dedicated test Apps Script project.

1. Open the test spreadsheet and verify its title and spreadsheet ID are the disposable test instance.
2. Open the bound Apps Script project from that spreadsheet. Verify its project is the disposable project, not the production project.
3. In **Project Settings → Script properties**, verify `DI3_BACKUP_FOLDER_ID` points to the dedicated disposable R-7 Drive folder. Do not proceed if this property is absent, points to a shared folder, or cannot be positively identified.
4. Verify the backup configuration has retention enabled and record the effective `KEEP_LAST` value. The expected value for the standard acceptance case is 10. If it differs, do not silently assume 10; adjust the fixture count and expected results.
5. The R-7 folder must contain no unrelated files and no previous R-7 fixtures. If it contains anything whose ownership is unclear, stop and use a newly cleared disposable folder.
6. Confirm the test project has the required Google Drive and Spreadsheet permissions.
7. Record the spreadsheet ID, Apps Script project ID, folder ID, effective `KEEP_LAST`, timestamp, and operator.

Do not change the production project, production script properties, or production backup configuration.

## 2. Establish baseline

Before creating fixtures:

- Capture the folder's file inventory: file ID, name, MIME type, parent folder, trashed state, description/manifest, and creation time.
- Capture the current test spreadsheet ID and script property `DI3_BACKUP_FOLDER_ID`.
- Confirm the folder is dedicated to this test.
- Use only files created in this disposable folder for all subsequent actions.

If the folder is not empty, do not run the deletion path until its contents are understood and recorded.

## 3. Required runtime cases

Record the result of each case separately. A source-level Node test is not a substitute for these live Drive observations.

| ID | Test | Expected result |
|---|---|---|
| R7-01 | Retention selection: 11 newer SAMPLED backups and one older FULL backup, with `KEEP_LAST=10` | Preview keeps the 10 newest SAMPLED plus the older FULL; exactly one oldest SAMPLED is a candidate. |
| R7-02 | Dry Run | Preview lists the exact candidate IDs; no file's trashed state changes. |
| R7-03 | Existing trashed file | An already-trashed file is skipped and counted in `trashed_skipped`; it cannot become the protected FULL backup. |
| R7-04 | Unknown, malformed, or mismatched manifest | File is protected and not a candidate. |
| R7-05 | Foreign source spreadsheet ID or folder ID | File is protected and not a candidate. |
| R7-06 | Valid sidecar | Only a manifest-linked JSON sidecar with exact expected name and correct parent folder is moved to trash with its backup. |
| R7-07 | Sidecar wrong name | Sidecar remains untouched; result reports a warning. |
| R7-08 | Sidecar wrong MIME type or parent folder | Sidecar remains untouched; result reports a warning. |
| R7-09 | Sidecar lookup failure | Backup result reports `COMPLETED_WITH_WARNINGS`; unrelated sidecar is not deleted. |
| R7-10 | Confirmation NO | Result is `CANCELLED`; no file changes. |
| R7-11 | Confirmation dialog dismissed/closed | Result is `CANCELLED`; no file changes. |
| R7-12 | Stale preview | If the candidate set changes between preview and confirmed execution, result is `STALE_PREVIEW`; zero files are moved to trash. |
| R7-13 | Confirmation YES, unchanged preview | Only the exact candidate IDs displayed in the confirmed preview are moved to trash. |

## 4. Execution order

1. Run the existing **Очистка резервных копий** menu command once and capture its Dry Run/confirmation preview. Do not press YES until candidate IDs and names have been checked against the disposable fixture inventory.
2. Exercise NO and dialog dismissal separately. After each, re-read Drive and verify that no file changed state.
3. Exercise stale-preview behavior only with disposable fixtures: after the preview, change the fixture set (for example, add one eligible test backup), then confirm. The expected result is `STALE_PREVIEW` and zero trash operations.
4. Rebuild the intended fixture set and capture a fresh preview.
5. Confirm YES only when every candidate is a disposable fixture and the candidate list matches the test case.
6. Re-read every file from Drive after execution. Do not rely solely on the returned `trashed` counter.
7. Capture post-test inventory and compare it with the baseline. Verify every changed trashed state is expected and every protected/unrelated file is unchanged.

**Important:** Do not use Restore, Clean Start, migrations, FIFO rebuild, or any inventory business operation as part of R-7.

## 5. Evidence to return

For each run, send:

- Test case ID and timestamp.
- Screenshot or copied text of the complete Apps Script execution log.
- The full returned JSON/object from the retention function, including `status`, `scanned`, `eligible`, `trashed_skipped`, `kept`, `protected_full_backup_id`, `trashed`, `protected`, and `errors`.
- Before/after Drive inventory with file IDs, names, MIME types, parent folder IDs, and trashed state.
- For sidecar cases: backup ID, sidecar ID, sidecar name, MIME type, parent folder, and before/after trashed state.
- For NO/CLOSE/STALE_PREVIEW: evidence that all file trashed states remained unchanged.
- Test spreadsheet ID, script project ID, test folder ID, and effective `KEEP_LAST`. These IDs are test-resource identifiers; redact any production identifiers if they appear in logs.

A screenshot of only the final alert is insufficient for R-7. The Drive before/after state is required.

## 6. Acceptance criteria

R-7 can be marked **PASS** only when:

- All applicable cases above have evidence.
- The exact confirmed candidate set is the only set moved to trash.
- Already-trashed, malformed, foreign, unknown, and mismatched-sidecar fixtures are preserved as specified.
- NO, CLOSE, and STALE_PREVIEW cause no writes.
- Drive read-back confirms the actual final state.
- No production resource was accessed or changed.

If any result differs from expectation, stop. Do not rerun cleanup against the same folder until the discrepancy has been investigated. Preserve the folder and evidence for review.

## 7. Current release boundary

This procedure does not itself close A-07. Until the evidence is reviewed, keep:

- F-01 through F-05: source/automated test and CI coverage only.
- R-7: NOT RUN / awaiting disposable runtime evidence.
- A-07: OPEN / P1 release blocker.

No merge or deployment is authorized by this test procedure.

## Integration note — 2027-01-02

This document is a test procedure only. It does not execute R-7, authorize runtime writes, or change any Drive file. Run the destructive/restore/retention steps only in the disposable Dots beta 4 environment after the owner separately authorizes the specific runtime actions. A-07 remains open until the runtime evidence is reviewed.
