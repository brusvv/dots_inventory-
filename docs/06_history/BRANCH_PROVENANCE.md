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

The base SHA must be captured immediately before branch creation from the ref actually used. Do not infer it later from the branch's current merge-base, because rebases, merges and fast-forward updates can change the apparent ancestry.

## Entry template

```markdown
### `feature/example-task`

- Created at (UTC): YYYY-MM-DDTHH:MM:SSZ
- Base ref: `dev`
- Base commit: `<full-40-character-sha>`
- Purpose: <task / issue / workstream>
- Depends on: none | `branch-name` at `<full-sha>` — <reason>
- PR: <URL when opened>
- Notes: <optional>
```

## Existing branches

Branches that existed before this register was adopted are not assigned guessed origin data. Their origin may be added only when it is proven from GitHub events, audit evidence or repository history; otherwise mark it explicitly as `NOT RECOVERED`.

## Recording rule

1. Inspect and update the intended base branch.
2. Capture its exact full SHA.
3. Create the new branch from that exact SHA.
4. Immediately append an entry here and include the same provenance in the PR description.
5. If the branch is created from a dependency branch rather than `dev`, record both the actual base and the dependency rationale.

## Recovered legacy branch entry

### `feature/github-updater-menu-folder`

- Created at (UTC): `NOT RECOVERED`
- Base ref: `NOT RECOVERED` (the current Git graph establishes `dev` as the common-ancestor line, but does not independently prove which ref was checked out at branch creation)
- Common-ancestor commit with current `dev`: `695bd1536adacdeac5aef46a4a447aea8cc4481e` — [Document retrospective D-09 source role correction](https://github.com/brusvv/dots_inventory-/commit/695bd1536adacdeac5aef46a4a447aea8cc4481e), 2026-11-30T21:31:35Z
- Purpose: Isolate the GitHub updater folder/menu reorganization, token settings and diagnostics work.
- Depends on: No separate unmerged dependency branch is established by the available evidence.
- Intended PR target (base): `dev`
- PR: Not opened.
- Notes: Recovered retrospectively from the GitHub commit graph. Comparing the current branch with `dev` reports this commit as their merge base; this is reliable common-ancestor evidence, not proof of the exact branch-creation event. Do not treat the merge-base SHA as a verified branch-creation SHA.
