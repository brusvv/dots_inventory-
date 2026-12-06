/**
 * Dots Inventory v3 — stable user configuration entry point and timezone compatibility facades.
 *
 * To change the business time zone, edit TIME_ZONE here, then run
 * `node node/sync_manifest_timezone.js` to synchronize the required Apps Script
 * manifest field. All runtime date formatting, document numbering and setup
 * read this value; setup also synchronizes the spreadsheet timezone.
 */
var DI3_APP_CONFIG = Object.freeze({
  TIME_ZONE: "Europe/Moscow",
  OPERATION_RECOVERY: Object.freeze({
    MAX_ATTEMPTS: 5,
    RETRY_BASE_DELAY_MS: 30000,
    RETRY_MAX_DELAY_MS: 1800000,
    STALE_ATTEMPT_MS: 900000
  }),
  BACKUP: Object.freeze({
    FOLDER_NAME: "Dots Inventory Backups",
    FILE_PREFIX: "DotsInventoryV3_BACKUP_",
    VERIFY_CHUNK_ROWS: 100,
    FULL_HASH_MAX_CELLS_PER_SHEET: 250000,
    FULL_HASH_MAX_CELLS_TOTAL: 750000,
    RETENTION: Object.freeze({
      ENABLED: true,
      KEEP_LAST: 10
    })
  }),
  GITHUB_RELEASE: Object.freeze({
    REPOSITORY: "brusvv/dots_inventory-",
    // stable = only verified main releases; preview = prereleases from feature/release branches.
    RELEASE_CHANNEL: "stable",
    TOKEN_PROPERTY: "DI3_GITHUB_READ_TOKEN",
    SOURCE_BACKUP_PREFIX: "DotsInventory_AppsScript_Source_",
    MAX_SOURCE_BACKUP_BYTES: 10000000,
    SOURCE_BACKUP_RETENTION: Object.freeze({
      ENABLED: true,
      KEEP_LAST: 10
    })
  })
});

/** Compatibility adapters retained in AppConfig for existing cross-module callers. */
function di3GetConfiguredTimeZone_() { return di3ResolveConfiguredTimeZone(); }
function di3GetScriptTimeZone_() { return di3ResolveScriptTimeZone(); }

/** Public timezone accessors for cross-module workflows. */
function di3GetConfiguredTimeZone() { return di3GetConfiguredTimeZone_(); }
function di3GetScriptTimeZone() { return di3GetScriptTimeZone_(); }
