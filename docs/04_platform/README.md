# Platform

Platform documentation is split by responsibility:

- [GitHub Updater](github_updater/README.md) — branch selection, preview/install, backups, rollback and updater acceptance.
- [CI/CD](ci_cd/README.md) — GitHub Actions, automated checks, packaging and release automation.
- [Runtime](runtime/README.md) — installation environment, Apps Script services and runtime probes.

Actual workflow definitions stay in `.github/workflows/`; Apps Script application code in `src/apps_script/`; local runners in `tools/`; runtime probes in `runtime/probes/`.
