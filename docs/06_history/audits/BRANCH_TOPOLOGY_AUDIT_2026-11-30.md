# Branch topology audit — 30 November 2026

## Scope and snapshot

This audit compares all repository branches returned by GitHub at the time of inspection. Commit counts are relative to the exact `dev` HEAD below; they will change when branches advance.

- Repository: `brusvv/dots_inventory-`
- Integration branch `dev`: `79bb35067e6bfd839cd2a9c6d84606908c837259`
- Stable branch `main`: `3d26c7a13dc64e480fc9dc54282eed3e67e1e51d`
- `dev` is 135 commits ahead of `main`; `main` has no commits absent from `dev`.
- Both `main` and `dev` reported `protected: false` during this audit. The branch admission rules in documentation are therefore procedural, not enforced by GitHub branch protection.

## Branch comparison

The counts below are GitHub compare results using `base=dev` and `head=<branch>`. “Branch-only” means commits reachable from that branch but not from `dev`; “dev-only” means commits in `dev` absent from that branch.

| Branch | Branch-only | dev-only | Last observed HEAD | PR / evidence | Disposition |
|---|---:|---:|---|---|---|
| `feature/github-preview-releases` | 0 | 157 | `5821c88725282274afde8defcd942ca65f78f1c8` | PR #7 closed unmerged; PR #13 and #14 merged from earlier branch snapshots | Stale pointer; archive/cleanup candidate after reference check |
| `feature/order-product-lifecycle-audit` | 0 | 196 | `99d67a4b1b0c1e3f5700be3e5d36885542595145` | PR #12 closed unmerged | No unique commits relative to dev; cleanup candidate after reference check |
| `feature/order-product-lifecycle-compare-preview` | 210 | 135 | `3f848567a8983eb8deca555ed25803d9d157874f` | PR #15 merged to main; PR #16 merged main back into this branch; subsequent branch-only work exists | Keep; audit and selectively migrate useful work |
| `feature/supply-correction-fifo-replay` | 337 | 213 | `96a73ac0b479a7d543f9387283521bf82641ba16` | PR #11 closed unmerged | Keep as alternate historical implementation until SC audit; do not merge wholesale |
| `test/d09-runtime-acceptance` | 102 | 213 | `6159f88cb920b849a358c56fce7958442e63cd5f` | D09 audit and runtime evidence retained in docs/history | Preserve as evidence pointer; no code merge |

## Important findings

### 1. main is not current dev

`main` is a strict ancestor of `dev`; the gap is 135 commits at the snapshot above. This is not a reason to merge all of `dev` into `main`. The current roadmap records unresolved P0 GitHub updater runtime acceptance. Promotion must wait for the [main admission policy](../../04_platform/MAIN_BRANCH_ADMISSION_POLICY.md), including the applicable disposable-project runtime evidence.

### 2. Preview is a release channel, not a permanent branch

The tag validator `tools/validate_release_tag.sh` enforces:
- Stable tag `dots-inventory-vX.Y.Z`: annotated tag, commit must be reachable from `origin/main`.
- Preview tag `dots-inventory-vX.Y.Z-preview.N`: annotated tag with exactly one `source-branch: ...` declaration; the source branch must exist on origin and contain the tagged commit.
- Current allowed Preview source prefixes are `feature/`, `release/` and `hotfix/`; `dev` is not accepted directly.

For integrated Preview candidates, create `release/<version>` from current `dev`, then publish a Preview tag from that branch. The old `feature/github-preview-releases` ref is not the current Preview channel.

### 3. Supply correction work exists outside dev

The current `dev` tree contains the supply-correction design and runtime acceptance documents, but does not contain the implementation modules `48_DI3_SupplyCorrection.gs` through `61_DI3_SupplyCorrectionRuntimeProbe.gs` found on `feature/order-product-lifecycle-compare-preview`.

The separate `feature/supply-correction-fifo-replay` branch contains another divergent supply-correction implementation lineage (modules numbered 47–60 in its tree), alongside legacy/archive material. The two branches diverge from a common ancestor and have different histories. Do not copy either branch's entire source tree, cherry-pick a large commit series, or treat matching feature names as proof of equivalent behavior. Follow the selective migration process in [BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md](../BRANCH_AUDIT_AND_MIGRATION_PLAYBOOK.md): compare module contents, dependencies, schema assumptions, operation identity, FIFO semantics, tests and runtime acceptance, then port reviewed changes onto a fresh branch from `dev`.

The compare-preview branch's latest observed commit is a documentation/checklist update for SC-04, so it should be treated as continuing work rather than a disposable stale branch. The supply-correction-fifo-replay branch is an alternate lineage and must be audited before any deletion.

### 4. D09 is a historical evidence branch

The D09 branch has 102 branch-only commits, but the previous D09 audit found no current updater implementation that should be copied over the evolved `dev` implementation. Keep it as a historical pointer until the exact SHA, acceptance evidence and external references are safely archived. Do not merge it.

### 5. Closed PRs are not current work queues

Observed PR states:
- #7, #10, #11 and #12: closed without merge.
- #13 and #14: merged; these refer to earlier snapshots of the former Preview branch.
- #15 and #16: merged; #15 promoted the audited order/product lifecycle changes to main, #16 synchronized main back into the compare-preview branch.

Some closed PRs still carry the historical `draft: true` field. Their authoritative state is **closed**, not an active Draft review. Do not reopen or merge them simply because their description contains old “Draft” language.

## CI and repository policy corrections

The following were updated on `dev` during this audit:
- `branch-selector-checks.yml` now triggers for relevant changes on `dev`, `main`, feature, release and hotfix branches, and for PRs targeting `dev` or `main`.
- `quality-gates.yml` and `release-pipeline-tests.yml` now treat `dev` and `main` as the PR integration targets and include task/release branch push patterns.
- `package-installation.yml` now builds on `dev`, `main`, feature, release and hotfix branches and on PRs targeting `dev` or `main`.
- The package workflow now copies the nested `runtime/probes/` tree instead of assuming .gs probes exist at its root.
- The curated Project Docs builder was updated to use the current nested paths under `docs/03_workstreams`, `docs/04_platform`, `docs/05_quality`, `docs/06_history` and `docs/02_architecture`; its fixture test now creates nested source paths.

CI evidence after the documentation/source-path fix:
- At commit `79bb35067e6bfd839cd2a9c6d84606908c837259`, Quality Gates PASS ([run 46364526019](https://github.com/brusvv/dots_inventory-/actions/runs/46364526019)), Release Pipeline PASS ([run 46364525965](https://github.com/brusvv/dots_inventory-/actions/runs/46364525965)) and Package Installation PASS ([run 46364526020](https://github.com/brusvv/dots_inventory-/actions/runs/46364526020)).
- Branch Selector checks PASS at commit `deefa8d429be481114f7a8bfa3768e0f1b337067` ([run 46364446610](https://github.com/brusvv/dots_inventory-/actions/runs/46364446610)).
- On docs-only commit `bab46f69264ebed428bfff395d729110ef64bebf`, Package Installation PASS ([run 46364625154](https://github.com/brusvv/dots_inventory-/actions/runs/46364625154)) and Release Pipeline PASS ([run 46364625200](https://github.com/brusvv/dots_inventory-/actions/runs/46364625200)).
- After the repository-history correction, Package Installation PASS ([run 46364770461](https://github.com/brusvv/dots_inventory-/actions/runs/46364770461)) and Release Pipeline PASS ([run 46364770515](https://github.com/brusvv/dots_inventory-/actions/runs/46364770515)) on commit `624d2695`.
- After the final root README link update, Package Installation PASS ([run 46364810527](https://github.com/brusvv/dots_inventory-/actions/runs/46364810527)) on commit `c84268be`.
- Earlier package failures at `62377c8` and `688de384` preceded the completed path + fixture-test correction and are superseded by the successful runs above.

## Recommended actions

1. Keep `dev` as the sole integration baseline and `main` as Stable.
2. Do not merge `dev` into `main` until all applicable P0 release gates pass.
3. Keep `feature/order-product-lifecycle-compare-preview` and `feature/supply-correction-fifo-replay` while supply-correction implementation is audited; migrate selectively to a fresh `feature/supply-correction-...` branch from current `dev`.
4. Preserve `test/d09-runtime-acceptance` as a historical evidence pointer until an archive tag/reference plan is approved.
5. Consider deleting `feature/github-preview-releases` and `feature/order-product-lifecycle-audit` only after confirming no external automation, local work or documentation depends on their refs and recording their exact SHAs.
6. Enable GitHub branch protection/rulesets for `main` and `dev`: require PRs, required CI checks, prohibit force-push and deletion on `main`, and require review/CI on promotion. This audit only observed protection state; no repository settings were changed.

No feature/test branch was deleted, force-updated, merged or retagged during this audit.

### Repository-history correction

The audit report was initially created on the repository default branch (`main`) because the first create-file operation omitted its branch argument. It was immediately deleted from `main`, then recreated on `dev`. The report-add commit was `f08b1cde978da9a4d05cddf2dde0bba98b278b4c`; its removal from `main` was `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`. Those commits have no net tree change. A no-content-change merge commit `82c567248c97f87d57ad49093f5017b3c4fbf72d` was added to `dev` to retain `main` as an ancestor and restore the intended branch topology. The report itself exists only on `dev`. This was a documentation-history correction, not a product-source merge.
