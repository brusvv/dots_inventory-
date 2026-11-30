# CI/CD and GitHub Actions

This folder describes automated repository checks and release workflows. Workflow source files remain under `.github/workflows/`.

| Workflow | Responsibility |
|---|---|
| `quality-gates.yml` | Repository quality gates and static checks. |
| `package-installation.yml` | Installation package validation. |
| `release-pipeline-tests.yml` | Release pipeline regression checks. |
| `release.yml` | Release publication workflow. |
| `branch-selector-checks.yml` | Branch-selector checks. |

Local tooling: `tools/check_syntax.sh`, `tools/test_project_docs.js`, `tools/build_release_manifest.js`, `tools/test_release_manifest.js`, `tools/validate_release_tag.sh` and `tools/test_release_tag_policy.sh`. Other focused test runners are indexed in [05_quality](../../05_quality/README.md).

Passing CI is not proof of live Apps Script or Drive runtime acceptance. Track those separately in [runtime](../runtime/README.md) and the RC9 checklist.
