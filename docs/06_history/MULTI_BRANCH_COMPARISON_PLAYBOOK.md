# Multi-branch comparison playbook

## Purpose and relationship to the branch migration playbook

Use this document when comparing **two or more active or historical branches** to identify the current structural baseline, compare competing implementations, preserve unique improvements and prepare a safe integration plan.

This document answers: **which branch should define the current project structure, what does each branch uniquely contribute, and how should useful changes be reconciled?**

For the subsequent migration of an old branch into `dev`, including branch-retention/deletion gates and migration PR procedure, follow [BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md](BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md). The two playbooks are complementary:
- this playbook performs the multi-branch comparison and selects the structural/functional integration strategy;
- the migration playbook governs selective adoption, validation, PR and branch cleanup.

**Default rule: identify the structural baseline first, compare functionality second, decide what to preserve third, and only then modify a branch. Never start by merging the branch that appears newest or largest.**

## 1. Scope and comparison model

A comparison may include:
- the current integration branch (`dev`);
- one or more feature branches;
- release or preview branches;
- test/acceptance branches;
- historical branches containing alternate implementations.

Do not assume that one branch is globally superior. A branch can have the newest file layout but lack a critical bug fix; another can have stronger tests but use obsolete schema assumptions.

Separate these questions:
1. **Structural currency:** which branch reflects the intended current file/module organization?
2. **Functional currency:** which implementation best satisfies current requirements and invariants?
3. **Evidence quality:** which behavior is actually covered by tests, CI and runtime acceptance?
4. **Integration suitability:** which changes can be adopted safely, and what adaptation is required?

A single branch may be the answer to the first question but not the other three.

## 2. Freeze the comparison snapshot

Before analysis, fetch current remote refs and record the exact commit SHA for every branch. Branch names are movable pointers; all conclusions must refer to immutable commit IDs.

```bash
git fetch origin --prune
git status --short
git branch -a -vv
git for-each-ref --format='%(refname:short) %(objectname) %(committerdate:iso8601) %(subject)' refs/remotes/origin/
```

For each branch, record:
- repository and branch name;
- full HEAD SHA and commit date;
- branch purpose and owner/status, if known;
- base branch and related PRs;
- CI runs associated with that exact SHA;
- whether the branch is still being actively used.

Do not rebase, merge, force-push, rename or delete any source branch during the initial comparison. Do not treat the working tree's local branch as equivalent to the latest remote ref unless the SHAs match.

Create a comparison snapshot table:

| Branch | HEAD SHA | Purpose | PR/status | CI at exact SHA | Initial role |
|---|---|---|---|---|---|
| `dev` | | Integration baseline | | | Candidate baseline |
| Branch B | | | | | Candidate |
| Branch C | | | | | Candidate |

If a branch advances during the audit, stop and either restart against the new SHA or explicitly keep the old immutable snapshot as the scope.

## 3. Compare branch topology

Compare every branch with the intended integration baseline and compare divergent feature branches pairwise where useful.

```bash
git merge-base origin/dev origin/<branch>
git rev-list --left-right --count origin/dev...origin/<branch>
git log --graph --decorate --oneline --boundary origin/dev...origin/<branch>
git log --left-right --cherry-pick --oneline origin/dev...origin/<branch>
```

For two feature branches:

```bash
git merge-base origin/<branch-A> origin/<branch-B>
git rev-list --left-right --count origin/<branch-A>...origin/<branch-B>
git log --left-right --cherry-pick --oneline origin/<branch-A>...origin/<branch-B>
```

Interpret the counts relative to the exact left/right order used in the command. Counts describe reachability, not quality or implementation completeness.

Check for:
- shared ancestry and multiple merge bases;
- branch divergence;
- cherry-picked or equivalent changes with different SHAs;
- merge commits that brought in unrelated work;
- commits later reverted or superseded;
- dependencies on another unmerged branch.

Do not compare only commit counts. A large branch may contain mostly obsolete history; a one-commit branch may contain a critical fix.

## 4. Select the structural baseline

The structural baseline is the branch whose **current project organization** should be used when reconciling code. It is not automatically the branch with the latest timestamp, most commits, most files or highest version label.

Inspect each candidate's tree:

```bash
git ls-tree -r --name-only origin/<branch>
git diff --name-status --find-renames origin/<baseline> origin/<candidate>
```

Evaluate:
1. Current module/file inventory.
2. Naming and numbering conventions.
3. File moves, splits, merges and deletions.
4. Separation of production source, tests, runtime probes, staging and retired assets.
5. Current schema and API contracts referenced by the modules.
6. Test-runner and CI workflow organization.
7. Documentation paths and navigation indexes.
8. Whether the structure is internally consistent and matches the current project direction.

### Important Apps Script distinction

For this repository, numbered filenames help communicate and preserve the source module organization. Do not assume that the numeric prefix alone defines Apps Script runtime execution order. Verify actual build/packaging behavior, global symbol dependencies and the project's documented conventions.

When a newer structural baseline has renamed, renumbered, split or combined modules, map old functionality into the current destination. Do not restore an obsolete filename merely because an older branch implemented the feature there.

Record the decision and rationale:

| Candidate | Structural strengths | Structural debt | Decision |
|---|---|---|---|
| Branch A | | | BASELINE / NOT BASELINE |
| Branch B | | | BASELINE / NOT BASELINE |
| Branch C | | | BASELINE / NOT BASELINE |

If no branch is a sound baseline, use current `dev` as the integration base and plan a deliberate structural refactor separately. Do not create a hybrid tree by copying arbitrary directories from multiple branches.

## 5. Build a cross-branch file map

Compare all candidates against the selected structural baseline. For important modules, also compare the feature branches directly.

```bash
git diff --name-status --find-renames origin/<baseline> origin/<candidate>
git diff --stat origin/<baseline> origin/<candidate>
git diff --find-renames origin/<baseline> origin/<candidate> -- path/to/file
git rev-parse origin/<branch>:path/to/file
```

For each relevant file, determine:
- same path and identical blob;
- same path but changed content;
- renamed or moved file;
- file split into multiple modules;
- multiple old files consolidated into one current module;
- newly introduced or removed file;
- duplicate implementation under another name;
- tests or runners that no longer reference the file.

Do not rely only on filename matching or Git rename detection. Search for functions, constants, operation types and call sites across the complete source tree. Different paths can contain the same functionality; the same path can contain substantially different behavior.

Use this mapping table:

| Source branch/file | Baseline destination | Functional area | Main differences | Dependencies/callers | Tests | Proposed action |
|---|---|---|---|---|---|---|
| | | | | | | |

For large comparisons, group files by functional domain (schema, supplies, FIFO, orders, finance, UI, safety, updater, tests, tools, docs) before inspecting individual functions.

## 6. Compare implementations by behavior, not by file size

For every material difference, inspect:
- public and internal functions;
- function signatures and callers;
- preconditions and validation;
- persisted data and side effects;
- operation/event contracts;
- idempotency and duplicate detection;
- locking and concurrency behavior;
- partial-write and retry recovery;
- read-back and post-write verification;
- error handling and fail-closed behavior;
- schema, column, timezone and configuration assumptions;
- compatibility with current modules.

A longer file is not necessarily more complete. A newer commit is not necessarily safer. A helper function is not useful if its caller, runner or workflow is missing.

For each feature, compare the complete execution path: entry point → validation → operation preparation → side effects → persistence/read-back → projection/recovery → UI/reporting. Include all relevant callers and consumers.

## 7. Compare tests and evidence separately

Build a test inventory for each branch. Identify tests that are:
- added, removed, renamed or changed;
- not invoked by any runner;
- invoked locally but omitted from CI;
- duplicated or weaker than an existing regression test;
- tied to an obsolete schema or runtime contract.

Classify test coverage:

| Type | What it establishes |
|---|---|
| Unit | Isolated deterministic logic |
| Integration | Interaction between modules |
| Regression | Previously observed defect remains fixed |
| Recovery | Retry and partial-failure behavior |
| Concurrency | Locking and overlapping execution behavior |
| Runtime probe | Behavior in the actual Apps Script environment |
| Acceptance | End-to-end user workflow in a controlled environment |

Record the exact test command, result, branch SHA and workflow run. A passing test on one branch does not validate another branch's different code.

Keep evidence levels distinct:
- source inspection;
- static/syntax checks;
- local Node tests;
- GitHub Actions CI;
- Apps Script runtime;
- disposable-workbook acceptance.

**CI and Node tests do not establish Google Sheets, Apps Script services, LockService, triggers or Drive behavior.** Never label runtime acceptance PASS unless it was actually executed in the approved environment and its evidence was recorded.

## 8. Maintain a functional difference matrix

For three or more branches, use one matrix rather than a sequence of disconnected pairwise summaries.

| Functional area | Structural baseline | Branch B | Branch C | Evidence | Decision |
|---|---|---|---|---|---|
| Module structure | | | | Tree/file map | |
| Schema/contracts | | | | Source/tests | |
| Supply lifecycle | | | | Source/regression | |
| FIFO/replay | | | | Source/tests/runtime | |
| Orders/returns | | | | Source/tests/runtime | |
| Operation identity/recovery | | | | Source/tests | |
| Locking/concurrency | | | | Source/probe | |
| UI/dashboard | | | | Source/runtime | |
| Build/CI | | | | Workflow runs | |
| Documentation | | | | Link/path audit | |

Use explicit values such as PRESENT, ABSENT, DIFFERENT, SUPERSEDED, PARTIAL, NOT TESTED or NOT APPLICABLE. Do not use vague marks such as a checkmark without explaining what is present and how it was verified.

## 9. Classify each unique change

Assign one disposition to every meaningful change or coherent group:

| Disposition | Meaning |
|---|---|
| KEEP | Already correctly represented in the chosen baseline |
| PORT | Useful change absent from the baseline; adapt and transfer it |
| MERGE | Both implementations contain valuable behavior that must be reconciled |
| REWRITE | The behavior is useful but must be reimplemented against current contracts |
| REPLACE | A verified newer implementation supersedes the older one |
| DROP | Obsolete, duplicate, unsafe or out of scope; record why |
| INVESTIGATE | Evidence is insufficient to decide |
| RUNTIME-GATED | Source integration may proceed, but use/acceptance remains blocked pending runtime evidence |

For each decision record:
- source branch and exact SHA;
- file/function/commit;
- behavior and problem addressed;
- destination in the structural baseline;
- dependencies and affected callers;
- test coverage and evidence;
- data-integrity or compatibility risk;
- decision and rationale.

Do not infer that a change is absent merely because its original file is absent. It may have been renamed, reimplemented or absorbed into another module.

## 10. Apply critical-domain review

For Dots Inventory, treat the following as high-risk areas:
- schema registry and migrations;
- supply receipt, full edit, cancellation and correction;
- StockLedger, StockLots and FIFO replay/rebuild;
- orders, partial returns and `ORDER_RETURN` cost provenance;
- operation journal, idempotency and recovery;
- ScriptLock and concurrency;
- period guards and financial calculations;
- backup/restore and source updater;
- package/build manifests and CI path filters.

For each high-risk change answer:
1. Which persisted rows/projections can change?
2. Is the source event/history immutable?
3. Can the operation be safely retried?
4. What prevents duplicate or foreign writes?
5. What happens after a failure between side effects?
6. Are identity, sequence and provenance checks exact?
7. Can a parallel execution race with it?
8. Are all current callers and recovery paths compatible?
9. Which negative/regression scenarios cover it?
10. Does it require a disposable-workbook runtime test?

Never rewrite historical ledger, committed operation payloads or FIFO projections merely to make branches match. Preserve current invariants and follow the relevant domain design and runtime-acceptance documents.

## 11. Choose an integration strategy

Choose one explicit strategy:

### A. Use one branch as the baseline
Appropriate only when its structure and required functionality are already coherent and other branches add no necessary unique changes.

### B. Selectively port changes
Use when one branch is the structural baseline and other branches contain independent improvements. Port reviewed functions/hunks into current destination modules; preserve the baseline's newer organization.

### C. Functionally merge implementations
Use when multiple branches contain useful but incompatible implementations of the same feature. Reconcile contracts and tests explicitly; do not overwrite one whole file with another.

### D. Rebuild on the current integration baseline
Use when all feature branches are too divergent, use obsolete assumptions or contain intertwined experiments. Reimplement selected behavior on a fresh branch from current `dev`.

A whole-branch merge is exceptional. Use it only when the branch is a coherent line of development, all dependencies are understood, its structure is still current and the project owner explicitly approves that strategy.

## 12. Safe integration procedure

After the comparison is approved:

1. Re-fetch refs and verify that the recorded source SHAs have not changed.
2. Create a new migration/feature branch from the exact current `dev` HEAD unless a different base is explicitly approved.
3. Preserve source branches unchanged.
4. Port one coherent functional block at a time.
5. Adapt filenames, numbering, imports/callers, menus, runners and docs to the structural baseline.
6. Bring over relevant regression tests; merge test cases rather than blindly replacing test files.
7. Check CI path filters and package inclusion for newly added files.
8. Run targeted tests after each block, then the full required suite.
9. Review the final tree and complete diff for accidental omissions, duplicate functions and stale references.
10. Open a PR into `dev`; keep it Draft or blocked while required evidence is incomplete.

Useful final checks:

```bash
git diff --check origin/dev...HEAD
git diff --name-status --find-renames origin/dev...HEAD
git diff --stat origin/dev...HEAD
git status --short
```

For detailed migration commands, PR requirements and branch-deletion gates, use [BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md](BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md).

## 13. Required deliverables

A substantial multi-branch audit must produce:

1. **Branch snapshot** — names, exact SHAs, purposes, PRs and CI evidence.
2. **Topology comparison** — merge bases, divergence and unique commit history.
3. **Structural baseline decision** — selected branch and evidence-based rationale.
4. **File map** — renames, moves, splits, merges and destination mapping.
5. **Functional comparison** — material behavior differences by domain.
6. **Test/evidence comparison** — coverage, runners, CI and runtime gaps.
7. **Risk register** — compatibility and data-integrity risks.
8. **Change disposition list** — KEEP / PORT / MERGE / REWRITE / REPLACE / DROP / INVESTIGATE / RUNTIME-GATED.
9. **Integration plan** — ordered, reviewable blocks and target modules.
10. **Verification report** — exact tested SHA, commands, workflow runs and outstanding runtime acceptance.

### Audit report template

```markdown
# Multi-branch comparison — <topic>

Date:
Repository:
Branches and exact HEAD SHAs:
Intended integration target:
Structural baseline:
Baseline rationale:

## Topology
- Merge bases:
- Ahead/behind:
- PR lineage:

## Structural comparison
- File inventory:
- Renames/moves/splits/merges:
- Module numbering and packaging:
- Documentation/navigation:

## Functional comparison
| Area | Branch A | Branch B | Branch C | Evidence | Decision |
|---|---|---|---|---|---|

## Unique changes and disposition
| Change | Source SHA | Destination | Tests/evidence | Risk | Decision |
|---|---|---|---|---|---|

## Runtime and data-integrity gates
- PASS:
- NOT RUN:
- BLOCKED:
- Required disposable-workbook scenarios:

## Integration plan
1.
2.
3.

## Final status
READY FOR SELECTIVE PORT / PARTIALLY READY / BLOCKED / RUNTIME ACCEPTANCE REQUIRED
```

## 14. Completion criteria

The comparison is complete only when:
- every branch is pinned to an exact SHA;
- the structural baseline is explicitly selected or the absence of a suitable baseline is recorded;
- material files and functions have been mapped across branches;
- unique changes have a disposition and rationale;
- critical dependencies and schema assumptions have been reviewed;
- tests and CI are attributed to exact SHAs;
- runtime gaps are explicit;
- the integration strategy and target are documented;
- no branch has been modified or deleted merely as a side effect of comparison.

**Final principle:** the structural baseline determines where code belongs; functional and evidence review determines what code deserves to survive. A good integration preserves valuable behavior without preserving obsolete project structure.
