# GitHub updater: token settings and Dev menu

## Menu separation

The regular application installation and spreadsheet lifecycle remain under **Система**.
GitHub source inspection and Apps Script code installation are developer operations and live under **Dev**:

- **Dev → GitHub** — token settings and source branch selection.
- **Dev → Обновление скриптов** — release inspection, preview, confirmed install, source backup and rollback.
- **Dev → Диагностика** — Apps Script API read-access check.

The normal Dots Inventory setup does not require a GitHub token and does not invoke the updater.

## GitHub token

The token is stored in Script Properties using the key configured by
`DI3_APP_CONFIG.GITHUB_RELEASE.TOKEN_PROPERTY` (currently
`DI3_GITHUB_READ_TOKEN`).

The menu supports adding/replacing, checking status, testing repository access,
and deleting the token. The UI never displays the saved value and the token is
not written to a sheet, Logger, source backup, or diagnostic output.

For a public repository, the updater can make anonymous requests; a token is
optional and can help avoid unauthenticated API rate limits. For a private
repository, use a narrowly scoped read-only token (Contents: Read).

**Script Properties are shared by the Apps Script project**, not private to
each spreadsheet collaborator. Anyone who can execute or modify the bound
script should be treated as operating within the same project trust boundary.

## Google Apps Script API is separate

A GitHub token does not authorize calls to `script.googleapis.com`. The
Apps Script API diagnostic checks read access to the current script project.
A 403 can mean that the API is disabled in the associated Google Cloud project,
the OAuth scopes are missing, or the executing identity lacks access.

The diagnostic is read-only and does not modify Apps Script source. It cannot
enable the API or grant OAuth scopes automatically.

## Source layout

The updater modules are grouped under `src/apps_script/github_updater/`.
The build manifest remains the authoritative production module list; the
builder recursively discovers source files and verifies that the declared
module set exactly matches production source files.
