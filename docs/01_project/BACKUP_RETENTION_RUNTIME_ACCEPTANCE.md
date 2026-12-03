# Backup retention — runtime acceptance record

**Working branch:** `feature/github-updater-menu-folder`  
**Scope:** full Google Sheets backups for the current spreadsheet; not Apps Script source backups.  
**Retention policy:** keep the 10 newest verified full copies belonging to the current spreadsheet.

## Implemented behavior

- Automatic retention runs after a newly created full spreadsheet backup has been successfully verified.
- A separate manual command is available at `Система → Резервное копирование → Очистить старые резервные копии…`.
- Manual cleanup begins with a read-only Dry Run. It reports verified copies, retention count, eligible candidates and protected unknown/foreign files.
- Actual cleanup requires a separate YES confirmation. Only eligible old verified copies and their precisely linked sidecars may be moved to Drive trash.
- Unknown, malformed, legacy-unverified and foreign-workbook files are protected.
- Apps Script source backups have a separate retention policy and are not included in this full-spreadsheet cleanup.

## Runtime evidence supplied by operator — 2026-12-03

The operator ran the manual cleanup command and reported this result:

```text
Очистка резервных копий

Удалять нечего. Проверенных копий: 0; будет сохранено: 0; защищено неизвестных/чужих файлов: 0.
```

**Recorded result:** PASS for menu command invocation and the no-candidate Dry Run path. There were zero verified copies, zero deletion candidates, and zero protected unknown/foreign files. No deletion was needed or performed.

**Not proven by this run:** behavior when eligible old backups exist; the YES confirmation path; exact sidecar trashing; protection of unknown/foreign/unverified files in a populated Drive folder; the NO/cancel path. Do not mark those scenarios complete from this empty-folder result.

## Remaining acceptance plan

1. Confirm the current disposable Apps Script project is the intended target before any source update. Verify its Script ID privately; never print it into logs or chat.
2. Install the current branch source only after explicit operator approval immediately before the write.
3. Confirm the menu path is present and run Dry Run against the disposable workbook.
4. Prepare a dedicated disposable Drive backup folder containing:
   - more than 10 valid verified full copies for the same spreadsheet;
   - their correctly linked sidecars;
   - at least one malformed/unverified file;
   - at least one backup belonging to another spreadsheet;
   - where feasible, a file with mismatched manifest metadata.
5. Capture the Dry Run report and verify that it proposes only eligible copies older than the newest 10.
6. Test NO/cancel first and verify that no file is moved to trash.
7. Obtain separate explicit operator approval before testing YES. Verify that only eligible older copies and exact linked sidecars move to trash; newest 10 and all protected files remain untouched.
8. Record before/after Drive inventory and the operation result. Keep this acceptance separate from production data and from Apps Script source-backup retention.

## CI / runtime distinction

GitHub Actions and Node harness tests validate source/package contracts. They do not prove Google Drive behavior. The empty-folder runtime result above is a genuine operator-reported Apps Script result, but it does not close the populated-folder deletion acceptance.

## Safety boundary

- No production RC8 cleanup.
- No deletion test in the user's ordinary backup folder.
- No YES path until a disposable folder has been populated and the exact candidates have been reviewed.
- No source installation without exact target verification and explicit approval.
