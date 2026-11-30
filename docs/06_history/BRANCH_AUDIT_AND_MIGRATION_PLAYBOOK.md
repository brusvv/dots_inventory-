# Old branch audit and selective migration into dev

This playbook is for branches that have aged, diverged, contain mixed experiments, or may include useful work that is not in `dev`. Its purpose is to recover useful changes without blindly merging an old source tree into the current application.

For comparisons involving multiple candidate branches and selection of a structural baseline, start with [MULTI_BRANCH_COMPARISON_PLAYBOOK.md](MULTI_BRANCH_COMPARISON_PLAYBOOK.md). For the latest repository-wide snapshot, see [BRANCH_TOPOLOGY_AUDIT_2026-11-30.md](audits/BRANCH_TOPOLOGY_AUDIT_2026-11-30.md). Re-run comparisons before acting; branch SHAs and ahead/behind counts are time-dependent.

**Default rule: audit first, classify second, migrate selectively, validate on a migration branch, then PR into `dev`. Do not delete the source branch until the migration is verified.**

## 1. Why an old branch must not be merged blindly

An old branch can contain a mixture of:

- useful implementation not present in `dev`;
- files already merged or recreated under different paths;
- obsolete code tied to an older schema or module layout;
- tests that no longer reflect current behavior;
- runtime probes that mutate real data or acquire locks;
- historical evidence that should be archived, not executed;
- experiments that should be discarded;
- commits that depend on other unmerged branches.

A file existing in an old branch does not prove it is missing from `dev`. A path missing from `dev` does not prove its contents are still valid. Compare content, behavior, dependencies and assumptions.

## 2. Freeze and identify the branch

Record:

- repository and exact branch name;
- current branch HEAD SHA;
- current `dev` HEAD SHA;
- associated PR(s), issue(s), release/tag references and CI runs;
- whether anyone is still working on the branch;
- whether the branch is a feature, QA, release, migration or historical branch.

Do not push to, rebase, merge, rename or delete the old branch during the initial audit.

Refresh remote refs:

```bash
git fetch origin --prune
git branch -a --no-color
git status --short
```

Inspect the exact branch and its last commit:

```bash
git show -s --format=fuller origin/<old-branch>
git show -s --format=fuller origin/dev
```

Capture both full SHAs in the audit record. Branch names can be reused or moved; SHAs identify the exact snapshots.

## 3. Compare commit topology before looking at files

Run:

```bash
git rev-list --left-right --count origin/dev...origin/<old-branch>
git merge-base origin/dev origin/<old-branch>
git log --graph --decorate --oneline --boundary origin/dev...origin/<old-branch>
git log --left-right --cherry-pick --oneline origin/dev...origin/<old-branch>
```

Interpretation of `rev-list`:

- first number: commits reachable only from `dev`;
- second number: commits reachable only from the old branch.

Possible outcomes:

| Result | Meaning | Next step |
|---|---|---|
| 0 ahead, N behind | No unique branch commits remain relative to dev. | Check PRs, tags and external references; branch may be removable. |
| N ahead, 0 behind | Old branch is ahead and based on current dev history. | Audit all unique commits and files; do not merge without review. |
| N ahead, M behind | Branches diverged. | Full migration audit; no blind merge or rebase. |
| 0 ahead, 0 behind | Same commit history. | Verify exact refs and whether the branch is still used. |

Counts are not a quality score. One unique commit can contain a critical fix; hundreds of commits can be obsolete or already represented through cherry-picks and file moves.

## 4. Build a file-level inventory

Compare the trees:

```bash
git diff --stat origin/dev...origin/<old-branch>
git diff --name-status --find-renames origin/dev...origin/<old-branch>
git diff --summary origin/dev...origin/<old-branch>
```

For each changed path, inspect the actual diff:

```bash
git diff --find-renames origin/dev...origin/<old-branch> -- path/to/file
```

If a path was renamed, inspect both the old and new paths. If a file is binary or a large generated artifact, record its blob/object identity and do not assume a text diff is sufficient.

Search for:

- duplicate content under a different filename;
- the same logic already implemented in a newer module;
- references to old module numbers, function names or menu items;
- old schema versions, column indexes and sheet names;
- old config keys, Script Properties, IDs or deployment assumptions;
- tests that are no longer called by any runner or workflow;
- CI workflow paths that no longer match the current tree;
- documentation that describes behavior no longer present in source.

For a file with the same path in both branches, compare blob IDs:

```bash
git rev-parse origin/dev:path/to/file
git rev-parse origin/<old-branch>:path/to/file
```

Equal blob IDs mean byte-identical content. Different IDs require a real content review; they do not automatically mean the old version is newer or better.

## 5. Inspect commits and PR history

Review commits unique to the old branch:

```bash
git log --reverse --format='%H %ad %an %s' --date=short origin/dev..origin/<old-branch>
```

Group commits by coherent purpose. Identify merges from other branches and dependencies on work that is not in `dev`.

For every associated PR, record:

- PR number, title, source branch and base branch;
- Draft / open / closed / merged state;
- merge commit SHA, if merged;
- review comments and unresolved requests;
- CI status on the latest head;
- whether runtime acceptance was required and completed.

Do not infer PR state from an old description or a README. Check the live PR record. If a PR is still open or Draft, coordinate its disposition before deleting its source branch.

## 6. Classify every file or coherent asset

Use one of these dispositions. Keep the disposition separate from whether the file's tests currently pass.

| Disposition | Meaning | Typical destination |
|---|---|---|
| ADOPT | Current, useful implementation that should become part of dev. | `src/apps_script/`, `tools/`, current docs |
| UPDATE | Useful idea/code, but requires adaptation to current schema or contracts. | Migration branch, then current destination |
| ACTIVE PROBE | Reviewed against current assumptions; still requires its documented safe environment and runtime procedure. | `runtime/probes/active/` |
| NEEDS REFACTOR | Potentially useful probe/test, but tied to old APIs/schema or unsafe assumptions. | `runtime/probes/needs_refactor/` |
| STAGING | Useful unfinished current-version work, not production source. | `staging/<topic>/` |
| RETIRE | No longer part of current validation or runtime; preserve for history/diagnostics. | `retired/` or historical docs |
| ARCHIVE EVIDENCE | Historical decision, test result or acceptance evidence. | `docs/06_history/` |
| LEGACY COMPATIBILITY | Adapter/test for an explicitly supported older version only. | `legacy/` |
| DISCARD | Duplicate, generated, unsafe, irrelevant or irrecoverably obsolete. | Do not copy; record reason in audit |

Important distinctions:

- `ACTIVE` is a lifecycle label, not a PASS result and not permission to run a probe in production.
- `NEEDS_REFACTOR` means do not run as current acceptance until updated and reviewed.
- `RETIRED` means retained for reference, not current production code.
- `LEGACY` is not a synonym for old or archived.
- A `DISCARD` decision is not a folder. Record what was discarded and why.

## 7. Check compatibility before adopting code

For Apps Script source, verify at minimum:

1. Current schema version and exact table/column definitions.
2. Function signatures and all callers.
3. Module numbering and filename collisions.
4. Menu and UI entry points.
5. Operation/event contracts, idempotency and recovery behavior.
6. FIFO, stock ledger, lot and historical-event invariants.
7. Timezone, currency and money-rounding rules.
8. Backup, lock, confirmation and post-write verification boundaries.
9. Test runner coverage and CI path filters.
10. Runtime probe safety, data mutation and cleanup behavior.

Never copy an entire module based only on its filename. Never replace a newer `dev` file with an older snapshot because the old branch has a more complete-looking implementation. Compare the exact code and dependencies.

For test assets, confirm that the test is actually invoked by a runner or a documented Apps Script entry point. If it is a runtime probe, move it out of production source and classify it under `runtime/probes/`. If it relies on old schema or RC8 behavior, use `needs_refactor/`.

For historical import/migration code, preserve source provenance and blockers. Do not turn a read-only preview into a write-enabled importer as part of a file move.

## 8. Choose the correct transfer method

### A. Cherry-pick a self-contained commit

Use only when the commit is coherent, its dependencies are present in `dev`, and its diff has been reviewed:

```bash
git switch dev
git pull --ff-only origin dev
git switch -c migration/recover-short-topic
git cherry-pick <commit-sha>
```

Resolve conflicts deliberately. Re-run tests and inspect the final diff. Cherry-picking a merge commit requires choosing a parent and should not be done casually.

### B. Port selected files or hunks

Use when only part of the branch is useful, or when the old branch has diverged:

```bash
git switch dev
git pull --ff-only origin dev
git switch -c migration/port-short-topic
git restore --source=origin/<old-branch> -- path/to/selected-file
# or manually port only reviewed hunks
git diff --check
git diff --stat
```

Then adapt the file to current contracts. Do not overwrite a current file until its old and new versions have been compared. Prefer a deliberate patch over copying a whole directory.

### C. Merge the whole branch

A full merge is appropriate only when the branch represents one coherent, still-valid line of development, its unique commits are intended as a unit, all dependencies are understood, and the project owner explicitly chooses integration of the whole line.

For a deeply diverged branch with mixed experiments, old schema assumptions or unrelated work, do not use this method.

### D. Preserve without adopting

Move historical evidence to `docs/06_history/`, obsolete experiments to `retired/`, unfinished current work to `staging/`, or old-schema probes to `runtime/probes/needs_refactor/`. Add an index/README when needed. Preserve dates, source branch, commit SHA and acceptance limitations.

## 9. Validate the migration on its own branch

Do not migrate directly onto `dev`. Create a migration branch from the latest `dev` and make the smallest coherent set of changes.

Run:

```bash
bash tools/check_syntax.sh
# Run every relevant test runner for the changed modules.
git diff --check origin/dev...HEAD
git diff --name-status origin/dev...HEAD
git diff --stat origin/dev...HEAD
```

Also verify:

- no old branch-only dependencies were omitted;
- docs and navigation indexes are updated;
- CI workflow path filters include new files where required;
- moved files no longer have stale references;
- no production runtime probes were executed;
- runtime acceptance is marked pending unless actual live evidence exists.

Open a PR from the migration branch into `dev`. In its description, identify the source branch and SHA, list adopted/moved/retired/discarded assets, explain adaptations and provide test/CI evidence. The old branch remains untouched while the PR is reviewed.

## 10. Branch deletion gate

Delete an old branch only when all applicable checks are satisfied:

- [ ] Exact branch HEAD SHA has been recorded.
- [ ] Unique commits and file changes have been inventoried.
- [ ] Every useful asset has been adopted, staged, refactored or archived.
- [ ] Discard decisions have a recorded reason.
- [ ] No unresolved PR, review, release, tag or automation depends on the branch.
- [ ] Any migration PR is merged and post-merge CI is verified.
- [ ] Required runtime acceptance is complete, or the branch is deliberately retained as the evidence source for pending acceptance.
- [ ] No other contributor is using the branch.
- [ ] The branch is not a release/deployment source still referenced by an installed system.

If any item is unknown, retain the branch. Do not force-delete to make the branch list tidy.

A deleted Git branch does not normally erase commits already reachable from other refs or PR history, but it can remove the easiest named pointer to unique commits. Preserve a full SHA and audit report before deletion. Do not assume a closed PR or an archived document preserves every branch-only file.

## 11. Required audit record

For any substantial old branch, create a report with:

| Field | Value |
|---|---|
| Repository | |
| Source branch | |
| Source HEAD SHA | |
| Target branch | `dev` |
| Target HEAD SHA | |
| Merge base SHA | |
| Ahead / behind | |
| Related PRs and states | |
| Unique commits reviewed | |
| Files reviewed | |
| ADOPT / UPDATE | |
| ACTIVE PROBE / NEEDS REFACTOR | |
| STAGING / RETIRE / ARCHIVE | |
| DISCARD + reason | |
| Tests and CI | |
| Runtime acceptance | |
| Remaining blockers | |
| Deletion decision | KEEP / DELETE AFTER GATES / NOT SAFE |
| Audit date | |

Keep the report concise but traceable. Link it from the appropriate section README.

## 12. Example: current D-09 branch-selector audit warning

At the time of the latest repository inspection in this audit:

- `dev` HEAD: `0462665b1d5bf8e8a0c2b3b16f39eab9cb176a4e`.
- `test/d09-runtime-acceptance` exists.
- Compare against `dev`: 102 commits ahead, 188 behind; status `diverged`.
- The compared tree includes changes to GitHub updater modules 43–47, deployment-manager tests, Git tree preflight, workflow configuration and D-09 runtime-acceptance documentation.
- PR search returned D-09 PR #10. Its description says Draft / unmerged and records incomplete runtime acceptance, including pending independent before/after project fingerprints and helper-cleanup evidence. The live PR state must be checked again before acting; the PR description alone is not a live-state guarantee.
- Some D-09 test assets and historical documents have already been selectively migrated to `dev`. That does not mean the updater implementation or the entire branch has been migrated.

**Disposition: KEEP. Do not delete or merge this branch as a whole.** Audit the remaining updater changes as a separate workstream, reconcile the PR, and only then decide whether to port selected commits/files or retain the branch for runtime acceptance evidence.

This example is a warning, not a permanent statement of branch status. Re-run the comparison and inspect the live PR whenever resuming the D-09 work.
