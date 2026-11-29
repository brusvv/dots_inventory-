# Apps Script source backup retention

## Configuration

In `src/apps_script/00_DI3_AppConfig.gs`:

```javascript
GITHUB_RELEASE: Object.freeze({
  // ...
  SOURCE_BACKUP_RETENTION: Object.freeze({
    ENABLED: true,
    KEEP_LAST: 10
  })
})
```

- `ENABLED: false` disables automatic pruning.
- `KEEP_LAST: 0` also disables pruning (fail-safe).
- A positive `KEEP_LAST` retains that many newest verified successful-install snapshots for the current Apps Script Script ID.

## Lifecycle and safety

A backup created before installation starts with purpose `INSTALL_PENDING`. It becomes `INSTALL_SUCCESS` only after the installer receives `INSTALLED_AND_VERIFIED` post-write verification. Retention then scans the configured backup folder and trashes only excess files that satisfy all of these conditions:

- expected Apps Script source-backup filename prefix;
- verified metadata marker and `status: VERIFIED`;
- matching current Script ID;
- explicit `purpose: INSTALL_SUCCESS`;
- valid installation-verification timestamp.

Manual backups (`MANUAL`), rollback-protection backups (`ROLLBACK_PROTECTION`), pending backups, legacy backups without a purpose, malformed metadata, and backups for other Script IDs are preserved. Files are moved to Google Drive trash with `setTrashed(true)`, not permanently deleted.

Retention errors are logged and returned as `backup_retention` on the successful install result; they do not convert a verified source installation into a failed installation.

## Management

The menu command **Система → GitHub и обновления → Управление резервными копиями кода** displays folder link, counts by purpose, total size, and current retention policy. It is read-only.

The retention scan runs only after a successful verified install. Preview, cancel, lock refusal, failed install, and rollback do not trigger pruning. Rollback always creates a protected `ROLLBACK_PROTECTION` backup.
