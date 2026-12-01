# Git branch workflow: creating branches, working, pull requests and cleanup

This guide defines the standard workflow for the Dots Inventory repository. The integration branch is `dev`. A feature or fix branch is a temporary, isolated work area; it is not an alternative source of truth.

## 1. Branch model

| Branch pattern | Purpose |
|---|---|
| `dev` | Current integration baseline. New work branches start here and completed work returns here through a PR. |
| `feature/<topic>` | A new capability or a substantial enhancement. |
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

Do not create a branch from an old feature branch just because it contains related code. Start from the current `dev`, unless the task explicitly depends on an unmerged branch. If it does, document that dependency in the PR.

## 2. Create a branch from the current dev

Before creating a branch, inspect the working tree and update the local `dev`:

```bash
git status --short
git fetch origin --prune
git switch dev
git pull --ff-only origin dev
git status --short
git log -1 --oneline
```

The working tree must be clean before switching branches. Do not hide unrelated edits in a new branch.

Create and publish the task branch only after completing the mandatory provenance capture in §2A below. Use the captured full SHA as the branch start point; do not create from a moving ref and attempt to reconstruct the origin afterward.

In GitHub UI, select the intended base branch, note its exact current commit SHA before creating the branch, then create the branch from that commit. Immediately record the same provenance in the register and PR description.

## 2A. Record branch provenance (mandatory)

A branch name and its current HEAD are not enough to explain where work originated. Record the immutable starting point at the moment the branch is created.

Immediately before creation, capture the full 40-character SHA of the actual base ref:

```bash
git fetch origin --prune
git switch dev
git pull --ff-only origin dev
BASE_BRANCH=dev
BASE_SHA=$(git rev-parse "origin/${BASE_BRANCH}")
printf 'base_branch=%s\nbase_sha=%s\ncreated_at_utc=%s\n' \
  "$BASE_BRANCH" "$BASE_SHA" "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
git switch -c feature/short-task-name "$BASE_SHA"
git push -u origin feature/short-task-name
```

Use the equivalent exact SHA when the approved base is a tag, release branch or dependency branch. Do not use a moving branch name alone as the provenance record.

Append an entry to [BRANCH_PROVENANCE.md](../06_history/BRANCH_PROVENANCE.md) with:

- new branch name;
- base branch/tag and full base commit SHA;
- creation timestamp in UTC;
- purpose / task ID;
- dependency branch and exact SHA, if the task intentionally builds on unmerged work;
- PR URL when available.

Copy the same information into the PR description. If a branch is rebased later, keep its original creation provenance unchanged and add a separate note describing the rebase target and commit. Never replace the original base SHA with the latest `dev` SHA.

For branches that existed before this rule, do not guess. Recover the origin only from reliable GitHub/repository evidence; otherwise write `NOT RECOVERED`.

## 3. Work only within the task branch

1. Confirm the current branch before editing: `git branch --show-current`.
2. Read the relevant source module, its callers, schema declarations, tests and architecture notes before changing behavior.
3. Keep production source, tests, runtime probes, staging utilities and historical records in their designated folders. Do not move a file merely to make a test pass.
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

## 4. Keep the branch aligned with dev

First inspect how far the branches have diverged:

```bash
git fetch origin --prune
git rev-list --left-right --count origin/dev...HEAD
git log --oneline --left-right origin/dev...HEAD
```

The count is `dev-only commits ... branch-only commits`. Inspect the diff before updating.

For a branch used only by you, rebasing onto the latest `dev` can keep history linear:

```bash
git rebase origin/dev
git push --force-with-lease
```

For a branch shared with another contributor, do not rebase it without agreement. Merge `dev` into the task branch instead:

```bash
git merge origin/dev
# resolve conflicts, run checks, then:
git push
```

Do not update a branch mechanically if it is deeply divergent. For a comparison involving multiple feature branches, first use the [MULTI_BRANCH_COMPARISON_PLAYBOOK.md](../06_history/MULTI_BRANCH_COMPARISON_PLAYBOOK.md) to select a structural baseline and classify unique changes. For the subsequent selective migration and branch-retention procedure, use [BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md](../06_history/BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md).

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

Before opening a PR:

```bash
git diff --check origin/dev...HEAD
git diff --stat origin/dev...HEAD
git diff --name-status origin/dev...HEAD
```

Review every changed path. Check that no temporary debug file, stale snapshot, accidental rename or unrelated change slipped in.

## 6. Open the pull request

Create a PR with:

- **Base:** `dev`
- **Compare/head:** the task branch
- **Title:** concise, action-oriented, preferably with task identifier
- **Description:** problem, implementation, files/modules changed, tests run, runtime evidence, known limitations and rollback/safety notes.

Suggested PR body:

```markdown
## Goal
What problem does this change solve?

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

Use **Draft** while implementation or required evidence is incomplete. A Draft PR is useful for early review, but it is not approval to merge or deploy.

Do not open a PR against `main` or another release branch unless the project owner explicitly changes the integration policy.

## 7. Review and merge

Before merging, verify:

1. PR base is `dev`, head is the intended task branch.
2. The PR contains only the intended task.
3. Every changed file has been reviewed, including renames and deletions.
4. Required CI checks pass on the latest PR head.
5. Review comments are resolved or explicitly dispositioned.
6. Runtime acceptance is complete when the task requires it. If it is incomplete, keep the PR Draft or clearly blocked.
7. No unrelated branch commits are included.
8. Documentation indexes and source/test inventories are updated where applicable.

Use the repository's configured merge policy. If no policy is documented, choose a consistent merge method for the project and preserve a useful PR/commit message. Do not merge solely because CI is green when runtime acceptance or owner approval is still required.

After merge:

- confirm the PR says **Merged** and records the expected merge commit;
- fetch `dev` and verify the merge commit is present;
- confirm the post-merge CI run is green;
- check that the relevant files are actually present on `dev`;
- update the roadmap/checklist and evidence records if the task changed acceptance status.

## 8. What to do with the branch after the PR

### PR merged

Delete the remote task branch once the merge is verified and no further work is planned on it:

```bash
git switch dev
git pull --ff-only origin dev
git branch -d feature/short-task-name
git push origin --delete feature/short-task-name
git fetch origin --prune
```

If Git refuses local deletion because it sees unmerged commits, do not force-delete. Inspect the branch and compare it with `dev` first. GitHub's **Delete branch** button is appropriate only after the same checks.

A merged PR and its commits remain visible in GitHub history. The branch name itself usually does not need to be retained.

### PR closed without merge

Do not delete the branch automatically. First determine whether it contains useful unique commits or files. If the work is abandoned, record why and then delete it. If some work is still useful, preserve it and transfer only after a file/commit audit.

### PR still Draft or runtime acceptance incomplete

Keep the branch. Record the outstanding tests, evidence and safe execution environment. Do not treat a source merge as a substitute for live acceptance.

## 9. Special rules for Dots Inventory

- `dev` is the integration baseline used by this workflow. Always verify its live HEAD before creating a branch.
- Current application source belongs in `src/apps_script/`; local runners in `tools/`; runtime probes in `runtime/probes/`; unfinished current-version work in `staging/`; superseded experiments in `retired/`; historical audits in `docs/06_history/`.
- `legacy/` is reserved for explicit compatibility code for supported older versions. It is not a general archive.
- Test lifecycle (ACTIVE / NEEDS_REFACTOR / RETIRED etc.) is distinct from execution result (PASS / FAIL / BLOCKED / NOT_RUN).
- Do not mark an Apps Script runtime scenario accepted from Node or CI results alone.
- Do not import an entire old branch just because it has a useful feature. Follow the selective migration procedure in the companion playbook.

## 10. Final checklist

- [ ] Branch created from current `dev`.
- [ ] Branch name describes one task.
- [ ] Working tree and commits contain no unrelated files.
- [ ] Relevant source, tests, docs and safety constraints reviewed.
- [ ] Local checks and CI passed.
- [ ] PR targets `dev` and describes evidence and limitations.
- [ ] Runtime acceptance is complete or explicitly marked pending.
- [ ] PR merged and post-merge CI verified.
- [ ] Branch deleted only after merge and verification; otherwise retained with a reason.
