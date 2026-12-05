# Git branch workflow: creating branches, working, pull requests and cleanup

This guide defines the standard workflow for the Dots Inventory repository. The default integration branch is `dev`. Some workstreams intentionally develop on a long-lived architectural or release feature branch; such a branch may be the approved base and PR target for dependent tasks. A task branch is an isolated work area, not an alternative source of truth.

## 1. Branch model

| Branch pattern | Purpose |
|---|---|
| `dev` | Default integration baseline for independent work. |
| `feature/<topic>` | A new capability, substantial enhancement, or explicitly approved architectural workstream. |
| `fix/<topic>` | A focused bug fix. |
| `test/<topic>` | Test development, acceptance fixtures or a controlled test campaign. |
| `docs/<topic>` | Documentation-only work. |
| `hotfix/<topic>` | An urgent fix when the project owner explicitly chooses this path. |

Use lowercase kebab-case names. Keep one branch focused on one coherent task. Avoid names such as `new`, `final`, `test2`, `latest` or names tied only to a date.

Examples:

- `feature/supply-correction-preview`
- `fix/supply-register-date-preservation`
- `test/rc9-runtime-acceptance`
- `docs/git-branch-workflow`

### Choosing the base and PR target

Use `dev` for independent work by default. A task may instead branch from an unmerged feature/architecture branch when its implementation depends on that branch's source layout, APIs, contracts or unfinished work. In that case:

1. The owner explicitly identifies the dependency branch as the task's base.
2. The task branch is created from the exact current SHA of that dependency branch.
3. Its PR targets that same dependency branch, not `dev`.
4. The dependency branch is recorded in provenance and the PR description, including the full SHA used. Pass that exact SHA to `--depends-on` and verify it is still the expected dependency head before opening the PR.
5. The dependent PR is merged before the parent feature branch is integrated into `dev`, unless the owner explicitly chooses another integration sequence.

Do not create a branch from an old feature branch merely because the subject is related. The dependency must be real and necessary. Do not target `dev` when doing so would make the PR include the entire unmerged parent feature history.

## 2. Create a branch from the approved base

Before creating a branch, inspect the working tree and fetch refs:

```bash
git status --short
git fetch origin --prune
git branch -vv
```

The working tree must be clean before switching branches. Do not hide unrelated edits in a new branch.

For the default independent-work path:

```bash
git switch dev
git pull --ff-only origin dev
BASE_BRANCH=dev
BASE_SHA=$(git rev-parse "origin/${BASE_BRANCH}")
```

For an approved dependent task, use the actual dependency branch:

```bash
BASE_BRANCH=feature/parent-architecture
git switch "${BASE_BRANCH}"
git pull --ff-only origin "${BASE_BRANCH}"
BASE_SHA=$(git rev-parse "origin/${BASE_BRANCH}")
```

In either case, capture the SHA and timestamp immediately before branch creation:

```bash
printf 'base_branch=%s\nbase_sha=%s\ncreated_at_utc=%s\n' \
  "$BASE_BRANCH" "$BASE_SHA" "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
git switch -c feature/short-task-name "$BASE_SHA"
git push -u origin feature/short-task-name
```

Use the equivalent exact SHA when the approved base is a tag or release ref. Do not use a moving branch name alone as the provenance record.

**Repository default:** use `node tools/create_branch.js` for every new task branch. The manual `git switch -c` example above is a conceptual fallback/reference, not the normal workflow; if the helper is unavailable, stop and repair/use the helper rather than silently creating a branch without its provenance entry.

## 2A. Record branch provenance (mandatory)

**Preferred automated path:** after confirming the approved base, create the branch with `node tools/create_branch.js <branch-name> --base <approved-base> --task "<task description>" --owner "<responsible owner>"`. The helper requires an explicit responsible owner, checks the clean working tree, fetches and pins the exact base SHA, validates a supplied dependency against the selected base and current remote head, creates the branch, atomically appends the register entry and prints the PR provenance block. For dependent work, add `--depends-on "<parent-branch>@<full-sha>"`; the dependency branch must equal `--base`, and the SHA must match the fetched base and current remote head. If the register write fails, the helper attempts to switch back and delete the new local branch. It deliberately does not push, commit or open a PR; review and commit the generated register entry with the task changes, then push. See [BRANCH_PROVENANCE.md](../06_history/BRANCH_PROVENANCE.md) for full behavior and the legacy exception policy.

A branch name and its current HEAD are not enough to explain where work originated. Record the immutable starting point at the moment the branch is created.

Append an entry to [BRANCH_PROVENANCE.md](../06_history/BRANCH_PROVENANCE.md) with:

- new branch name;
- actual base branch/tag and full base commit SHA;
- creation timestamp in UTC;
- purpose / task ID;
- responsible owner (an accountable person or role; do not infer it from local Git configuration);
- dependency branch and exact SHA, if the task intentionally builds on unmerged work; explain the reason in Purpose or Notes;
- intended PR target;
- PR URL when available.

Copy the generated block into the PR description verbatim. The PR validation workflow checks the PR target against the recorded base and compares the PR description with the register, including base SHA, timestamp, purpose, responsible owner and dependency. This is a consistency check, not cryptographic proof of the branch-creation event. The first PR that introduces the validator cannot run it from the trusted base because the file is not there yet. During bootstrap, the workflow uses a small inline fallback to compare the PR provenance fields with the PR-head register and actual PR target. After the bootstrap PR is merged, subsequent PRs use the validator checked out from the trusted base revision. If a branch is rebased later, keep its original creation provenance unchanged and add a separate note describing the rebase target and commit. Never replace the original base SHA with the latest `dev` SHA.

**Do not retrofit provenance by guessing.** For existing branches, recover origin only from verifiable evidence. If it cannot be proven, use `NOT RECOVERED` only where the validator allowlists that specific legacy branch; do not broaden the allowlist to make a new PR pass.

For branches that existed before this rule, do not guess. Recover the origin only from reliable GitHub/repository evidence; otherwise write `NOT RECOVERED`. A common ancestor is evidence of graph lineage, but not proof of the branch-creation event or timestamp.

## 3. Work only within the task branch

1. Confirm the current branch before editing: `git branch --show-current`.
2. Read the relevant source module, its callers, schema declarations, tests and architecture notes before changing behavior.
3. Keep production source, tests, runtime probes, staging utilities and historical records in their designated folders. Do not move a file merely to make a test pass.
4. **Mandatory documentation gate for `.gs` structure changes:** whenever a `.gs` file is created, deleted, renamed or split into multiple files, update the README in the affected functional folder(s) in the same PR. Reflect the final file inventory, responsibilities, public API and dependencies; remove stale references when deleting and document responsibility boundaries when splitting. Also update source/bootstrap manifests, tests and module maps where applicable. A code change that leaves its folder README stale is incomplete.
4. Make small, coherent commits. A commit should represent one understandable change.
5. Do not include generated files, local credentials, Script IDs, private spreadsheet data, backups or unrelated formatting changes.
6. Do not rewrite shared branch history with force-push. If a private, unpublished branch needs rebasing, use `--force-with-lease`, never an unconditional force push.

Useful commands:

```bash
git branch --show-current
git status --short
git diff --check
git diff --stat
git diff
git add <specific-paths>
git commit -m "fix: preserve supply register dates"
git push
```

Prefer adding explicit paths to `git add` over `git add .`, especially in a repository containing runtime evidence, staging assets and historical documents.

## 4. Keep the branch aligned with its approved base

First inspect how far the branches have diverged. Substitute the actual approved base, not automatically `dev`:

```bash
git fetch origin --prune
BASE=origin/feature/parent-architecture
git rev-list --left-right --count "${BASE}...HEAD"
git log --oneline --left-right "${BASE}...HEAD"
```

The count is `base-only commits ... branch-only commits`. Inspect the diff before updating.

For a branch used only by you, rebasing onto the latest approved base can keep history linear:

```bash
git rebase "$BASE"
git push --force-with-lease
```

For a branch shared with another contributor, do not rebase it without agreement. Merge the approved base into the task branch instead. Do not update a branch mechanically if it is deeply divergent. For a comparison involving multiple feature branches, first use the [MULTI_BRANCH_COMPARISON_PLAYBOOK.md](../06_history/MULTI_BRANCH_COMPARISON_PLAYBOOK.md) to select a structural baseline and classify unique changes. For subsequent selective migration and branch-retention procedure, use [BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md](../06_history/BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md).

## 5. Validate before opening a PR

Run checks relevant to the changed surface. For Apps Script work, the baseline local checks include:

```bash
bash tools/check_syntax.sh
node tools/run_core_domain_tests.js
node tools/run_fifo_replay_tests.js
node tools/run_order_domain_tests.js
node tools/run_supply_workspace_ux_tests.js
node tools/run_catalog_order_ux_tests.js
node tools/run_system_safety_ux_tests.js
```

Run additional relevant runners listed in [Quality documentation](../05_quality/README.md). Inspect the current workflow files under `.github/workflows/`; do not assume a test is covered by CI merely because a similarly named workflow exists.

Keep evidence classes separate:

- static source review;
- Node/local tests;
- GitHub Actions CI;
- Apps Script test functions;
- live Apps Script / Sheets / Drive runtime acceptance.

Passing CI does not prove live Google runtime behavior. Runtime probes must be classified and read before execution. Never run mutating probes against production. Use a restored disposable workbook and project, verified backup, and explicit approval for the exact mutating operation.

Before opening a PR, first confirm `git branch --show-current`, the branch's provenance entry and intended PR base. Open a Draft PR as soon as the first coherent commit is pushed so the target branch and scope are visible early; keep it Draft until implementation and required evidence are complete. Compare against the **approved PR base**:

```bash
git diff --check origin/<approved-base>...HEAD
git diff --stat origin/<approved-base>...HEAD
git diff --name-status origin/<approved-base>...HEAD
```

Review every changed path. Check that no temporary debug file, stale snapshot, accidental rename or unrelated change slipped in. If the task branch depends on an unmerged parent branch, do not compare it to `dev` to decide task scope; that would include parent-branch work by design.

## 6. Open the pull request

Create a PR with:

- **Base:** the approved integration/dependency branch recorded in provenance;
- **Compare/head:** the task branch;
- **Title:** concise, action-oriented, preferably with task identifier;
- **Description:** problem, implementation, files/modules changed, tests run, runtime evidence, known limitations, dependency/base SHA and rollback/safety notes.

Suggested PR body:

```markdown
## Goal
What problem does this change solve?

## Branch lineage
- Base / PR target:
- Exact base commit:
- Parent/dependency branch (if any):
- Why this task depends on that branch:

## Changes
- ...

## Scope
- Source:
- Tests:
- Docs:
- Runtime probes / staging:

## Validation
- [ ] Syntax
- [ ] Relevant local test runners
- [ ] GitHub Actions CI
- [ ] Runtime acceptance (if required)

Commands and results:
- ...

## Risks and limitations
- ...

## Safety
- Disposable environment used:
- Backup / restore evidence:
- Mutating operations performed:
```

Open a Draft PR after the first coherent commit is pushed, even while implementation is in progress. Keep it Draft while implementation or required evidence is incomplete. A Draft PR makes the exact target branch visible early, but it is not approval to merge or deploy.

Do not open a PR against `main` or another release branch unless the project owner explicitly changes the integration policy.

## 7. Review and merge

Before merging, verify:

1. PR base and head match the approved branch plan.
2. The PR contains only the task's changes relative to that base.
3. Every changed file has been reviewed, including renames and deletions.
4. Required CI checks pass on the latest PR head.
5. Review comments are resolved or explicitly dispositioned.
6. Runtime acceptance is complete when the task requires it. If incomplete, keep the PR Draft or clearly blocked.
7. No unrelated branch commits are included relative to the selected base.
8. Documentation indexes and source/test inventories are updated where applicable.

For a dependent task, merge its PR into the parent feature branch first. Later integrate the parent feature branch into `dev` through its own audited PR. Do not merge the parent into `dev` merely to make a child PR appear green or smaller.

Use the repository's configured merge policy. Do not merge solely because CI is green when runtime acceptance or owner approval is still required.

After merge:

- confirm the PR says **Merged** and records the expected merge commit;
- do not delete the task branch automatically; first satisfy the deletion gate in section 8 and preserve any branch still used as a parent for dependent work;
- fetch the target branch and verify the merge commit is present;
- confirm the post-merge CI run is green;
- check that the relevant files are actually present on the target branch;
- update the roadmap/checklist and evidence records if the task changed acceptance status.

## 8. What to do with the branch after the PR

### PR merged

Delete the remote task branch once the merge is verified and no further work is planned on it. If Git refuses local deletion because it sees unmerged commits, do not force-delete. Inspect the branch and compare it with its PR base first.

### PR closed without merge

Do not delete the branch automatically. First determine whether it contains useful unique commits or files. If work is abandoned, record why and then delete it. If some work is still useful, preserve it and transfer only after a file/commit audit.

### PR still Draft or runtime acceptance incomplete

Keep the branch. Record the outstanding tests, evidence and safe execution environment. Do not treat a source merge as a substitute for live acceptance.

## 9. Special rules for Dots Inventory

- `dev` is the default integration baseline, not a mandatory target for every dependent task PR.
- An unmerged feature/architecture branch may be the approved parent for dependent work; document exact base SHA and target branch.
- Current application source belongs in `src/apps_script/`; local runners in `tools/`; runtime probes in `runtime/probes/`; unfinished current-version work in `staging/`; superseded experiments in `retired/`; historical audits in `docs/06_history/`.
- `legacy/` is reserved for explicit compatibility code for supported older versions. It is not a general archive.
- Test lifecycle (ACTIVE / NEEDS_REFACTOR / RETIRED etc.) is distinct from execution result (PASS / FAIL / BLOCKED / NOT_RUN).
- Do not mark an Apps Script runtime scenario accepted from Node or CI results alone.
- Do not import an entire old branch just because it has a useful feature. Follow the selective migration procedure in the companion playbook.

## 10. Final checklist

- [ ] Approved base and PR target selected (default `dev`, or documented dependency branch).
- [ ] Exact base SHA and UTC creation time recorded, or an explicitly allowlisted legacy origin marked unrecovered.
- [ ] Branch helper and PR provenance check used successfully.
- [ ] Branch name describes one task.
- [ ] Working tree and commits contain no unrelated files.
- [ ] Relevant source, tests, docs and safety constraints reviewed.
- [ ] Local checks and CI passed.
- [ ] PR target and dependency lineage are correct and clearly described.
- [ ] Runtime acceptance is complete or explicitly marked pending.
- [ ] PR merged and post-merge CI verified.
- [ ] Branch deleted only after merge and verification; otherwise retained with a reason.
