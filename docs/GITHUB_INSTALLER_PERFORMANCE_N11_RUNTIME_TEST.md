# Installer performance and N11 runtime acceptance

The authoritative test procedure is maintained on the dedicated acceptance branch:

- [D-09 runtime acceptance and performance/N11 runbook](https://github.com/brusvv/dots_inventory-/blob/feature/github-preview-releases/docs/GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md)
- [D-09 branch-selector acceptance checklist](https://github.com/brusvv/dots_inventory-/blob/feature/github-preview-releases/docs/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md)
- [N11 lock runtime procedure](https://github.com/brusvv/dots_inventory-/blob/feature/github-preview-releases/docs/GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md)

## Source branch

The installer code and performance optimizations are integrated into
`feature/github-preview-releases`. Do not use the retired
`perf/github-installer-stage-timing` branch as a test source.

## Evidence boundary

- GitHub Actions syntax, unit and fixture checks are CI evidence only.
- Apps Script runtime acceptance and real timing measurements must be run in
  the disposable Apps Script project, never production.
- The D-09 acceptance branch contains the detailed test procedures and
  performance measurement record.
- PR #10 remains Draft/open until runtime acceptance is complete and explicitly
  reviewed. No merge or production deployment is implied by CI success.
