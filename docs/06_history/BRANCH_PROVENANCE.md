# Branch provenance register

This register records the exact origin of every task/release branch created after adoption of this policy. It is append-only: do not rewrite historical origin data when a branch is rebased or merged. Record later changes separately.

## Required fields

For each new branch, record:

- Branch name
- Base branch or tag
- Exact base commit SHA (full 40-character SHA)
- Creation date/time in UTC
- Purpose / task identifier
- Creator or responsible owner
- Optional dependency on another unmerged branch, with its exact SHA and reason
- Intended PR target (the base branch selected when the PR is opened)

The base SHA must be captured immediately before branch creation from the ref actually used. Do not infer it later from the branch's current merge-base, because rebases, merges and fast-forward updates can change the apparent ancestry. The register is a consistency/audit record, not cryptographic proof of a GitHub branch-creation event.

## Automated branch creation

Use the repository helper from a clean working tree:

    node tools/create_branch.js fix/short-task-name --base dev --task "RC9: short task description" --owner "brusvv (repository owner)"

For work that intentionally depends on an unmerged parent branch:

    node tools/create_branch.js fix/short-task-name --base feature/parent-architecture --task "RC9: dependent fix" --owner "responsible owner" --depends-on "feature/parent-architecture@<full-sha>"

The helper:

1. Validates the task branch name, base, owner, and a clean working tree.
2. Fetches the selected origin branch and captures its exact full SHA.
3. If a dependency is supplied, requires the dependency branch to equal the selected base and verifies that the supplied SHA matches both the fetched base and the current remote dependency head.
4. Refuses to reuse an existing local or remote task branch name.
5. Creates the task branch from the pinned SHA.
6. Appends the timestamped provenance entry using a same-directory temporary file and atomic rename. If the write fails, it attempts to return to the original branch and delete the newly created local branch.
7. Prints the exact provenance block to copy into the PR description.

The helper does not push, commit, open a PR or merge automatically. Review and commit the generated register entry with the task work, then push and open a Draft PR against the approved base. This keeps remote mutations and integration decisions explicit.

## PR validation and bootstrap behavior

The Branch provenance GitHub Actions workflow checks out the trusted PR base revision, runs the validator available in that base revision, and reads the register from the PR head. It compares the actual PR target branch and every provenance field in the PR description with the PR-head register entry.

The first PR that introduces the validator cannot run that new validator from the base branch, because the validator does not exist there yet. During this bootstrap PR, an inline fallback compares the PR provenance fields with the PR-head register and actual PR target. After the bootstrap change is merged, subsequent PRs use the validator checked out from the trusted base revision. Do not execute validator code copied from an untrusted PR head as the trusted checker.

The check verifies consistency and required fields; it does not authenticate the person who created a branch or independently prove the creation timestamp. `NOT RECOVERED` is not a general bypass. The validator permits it only for explicitly allowlisted historical branches that have a corresponding legacy record in this register. Adding another exception requires an intentional change to `LEGACY_ALLOWLIST` in tools/validate_branch_provenance.js and review. New branches must always have a full SHA and real UTC creation timestamp.

## Entry template

    ### `fix/example-task`

    - Created at (UTC): YYYY-MM-DDTHH:MM:SSZ
    - Base ref: `dev`
    - Base commit: `<full-40-character-sha>`
    - Purpose: <task / issue / workstream>
    - Responsible owner: <person or accountable role>
    - Depends on: none | <branch> at <full-sha>
    - PR: <URL when opened>
    - Notes: <optional>

## Existing branches

Branches that existed before this register was adopted are not assigned guessed origin data. Their origin may be added only when it is proven from GitHub events, audit evidence or repository history; otherwise mark it explicitly as `NOT RECOVERED`.

## Recording rule

1. Select the intended base and PR target before branch creation.
2. Capture the exact full SHA and UTC creation time.
3. Create the new branch from that exact SHA.
4. Immediately append an entry here and include the same provenance in the PR description.
5. If the branch is created from a dependency branch rather than dev, record the exact dependency SHA; put the reason for depending on that branch in the Purpose or Notes field. Keep the Depends on value in the exact branch-name at full-sha format accepted by the validator.
6. Record the PR URL when the PR is opened. A PR has one base branch; if work must be proposed to multiple targets, create and review separate PRs with target-specific diffs.

## Recovered legacy branch entry

### `feature/github-updater-menu-folder`

- Created at (UTC): `NOT RECOVERED`
- Base ref: feature/apps-script-modular-architecture (strongly indicated by current ancestry; exact branch-creation event is not independently recovered)
- Recovered base-lineage commit: `3d5399a668d391b8da846137beefcb02f81239cd` — current merge base with feature/apps-script-modular-architecture
- Relationship to dev: the comparison from feature/apps-script-modular-architecture to dev shows the dev-side changes since their common ancestor are documentation-only. This supports treating those documentation changes as synchronization, not as the task's implementation base.
- Purpose: Isolate the GitHub updater folder/menu reorganization, token settings and diagnostics work.
- Depends on: No separate unmerged dependency branch is established by the available evidence.
- Intended PR target (base): feature/apps-script-modular-architecture
- PR: https://github.com/brusvv/dots_inventory-/pull/20 (merged into feature/apps-script-modular-architecture).
- Notes: The current task branch is 16 commits ahead of feature/apps-script-modular-architecture and 0 behind it. The common-ancestor SHA is strong graph evidence for the base lineage, but it is not proof of the exact branch-creation event or timestamp. Do not treat it as an independently verified creation record.

### `fix/integration-tooling-bootstrap`

- Created at (UTC): `2026-12-04T10:38:26Z`
- Base ref: `dev`
- Base commit: `12016de2f07441b12ce06df4fc88e1512602e92e`
- Purpose: Harden branch creation, provenance validation, and CI integration tooling
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `dev`
- PR: https://github.com/brusvv/dots_inventory-/pull/21
- Notes: Branch created from the exact dev SHA shown above. No changes have been made to dev or main.
