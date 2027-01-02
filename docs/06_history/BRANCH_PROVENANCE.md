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

## Automated branch creation

Use the repository helper from a clean working tree:

```bash
node tools/create_branch.js feature/short-task-name --base dev --task "RC9: short task description" --owner "brusvv (repository owner)"
```

For work that intentionally depends on an unmerged parent branch:

```bash
node tools/create_branch.js fix/short-task-name --base feature/parent-architecture --task "RC9: dependent fix" --owner "responsible owner" --depends-on "feature/parent-architecture@<full-sha>"
```

The helper:

1. Validates the task branch name, base, explicit owner, and clean working tree.
2. Fetches the selected origin ref and captures its exact full SHA from `FETCH_HEAD`.
3. If a dependency is supplied, requires it to equal the selected base and verifies the pinned SHA against the fetched base and current remote head.
4. Refuses to reuse an existing local or remote branch name.
5. Creates the branch from that immutable SHA.
6. Appends the timestamped entry with a same-directory temporary file and atomic rename; if writing fails, it attempts to return to the original branch and delete the new branch.
7. Prints the exact `## Branch provenance` block to copy into the PR description.

The helper does not push or commit automatically. Review the generated entry, commit it with the task work, and then push the branch. This keeps remote mutations and commit boundaries explicit.

## PR validation

The `Branch provenance` GitHub Actions workflow checks the PR head's register entry and compares every provenance field in the PR description with that entry. It also checks that the recorded base ref matches the actual PR target. A changed or missing value fails validation.

`NOT RECOVERED` is not a general bypass. The validator permits it only for explicitly allowlisted historical branches that have a corresponding legacy record in this register. Adding another exception requires an intentional change to `LEGACY_ALLOWLIST` in `tools/validate_branch_provenance.js` and review. New branches must always have a full SHA and real UTC creation timestamp.

## Entry template

```markdown
### `feature/example-task`

- Created at (UTC): YYYY-MM-DDTHH:MM:SSZ
- Base ref: `dev`
- Base commit: `<full-40-character-sha>`
- Purpose: <task / issue / workstream>
- Responsible owner: <person or accountable role>
- Depends on: none | `branch-name` at `<full-sha>`
- Notes: <dependency rationale, if applicable; otherwise optional>
- PR: <URL when opened>
```

## Existing branches

Branches that existed before this register was adopted are not assigned guessed origin data. Their origin may be added only when it is proven from GitHub events, audit evidence or repository history; otherwise mark it explicitly as `NOT RECOVERED`.

## Recording rule

1. Inspect and update the intended base branch.
2. Capture its exact full SHA.
3. Create the new branch from that exact SHA.
4. Immediately append an entry here and include the same provenance in the PR description.
5. If the branch is created from a dependency branch rather than `dev`, record the exact dependency SHA; put the reason for depending on that branch in the Purpose or Notes field. Keep the `Depends on` value in the exact `branch-name at full-sha` format accepted by the validator.

## Recovered legacy branch entry

### `feature/github-updater-menu-folder`

- Created at (UTC): `NOT RECOVERED`
- Base ref: `feature/apps-script-modular-architecture` (strongly indicated by current ancestry; exact branch-creation event is not independently recovered)
- Recovered base-lineage commit: `3d5399a668d391b8da846137beefcb02f81239cd` — current merge base with `feature/apps-script-modular-architecture`
- Relationship to `dev`: the comparison from `feature/apps-script-modular-architecture` to `dev` shows the `dev`-side changes since their common ancestor are documentation-only. This supports treating those documentation changes as synchronization, not as the task's implementation base.
- Purpose: Isolate the GitHub updater folder/menu reorganization, token settings and diagnostics work.
- Depends on: No separate unmerged dependency branch is established by the available evidence.
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/20 (merged into `feature/apps-script-modular-architecture`).
- Notes: The current task branch is 16 commits ahead of `feature/apps-script-modular-architecture` and 0 behind it. The common-ancestor SHA is strong graph evidence for the base lineage, but it is not proof of the exact branch-creation event or timestamp. Do not treat it as an independently verified creation record.
### `fix/integration-tooling-modules`

- Created at (UTC): `2026-12-04T10:50:10Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `2ede39fe389b25d09db3e3c9d946a6d3464345a9`
- Purpose: Carry hardened branch provenance and integration CI tooling into the modular architecture branch
- Responsible owner: brusvv (repository owner)
- Depends on: feature/apps-script-modular-architecture at 2ede39fe389b25d09db3e3c9d946a6d3464345a9
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/22
- Notes: Created directly from the exact feature branch HEAD; no Apps Script production modules or inventory business logic changed.

### `fix/integration-tooling-bootstrap`

- Created at (UTC): `2026-12-04T10:38:26Z`
- Base ref: `dev`
- Base commit: `12016de2f07441b12ce06df4fc88e1512602e92e`
- Purpose: Harden branch creation, provenance validation, and CI integration tooling
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `dev`
- PR: https://github.com/brusvv/dots_inventory-/pull/21
- Notes: Merged into `dev` on 2026-12-05 as `0baab5d0dfb85b03922daf5af970197bba50c5b3`. The PR changed branch tooling, workflows and documentation only; no Apps Script production modules or inventory business logic were changed.


### `feature/datetime-core-responsibility-split`

- Created at (UTC): `2026-12-06T16:02:28Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `7ae0fb4517b968396b070bd2df05cbe6e8525e12`
- Purpose: Split DateTimeCore by responsibility and move the configured timezone adapter and order-register input parser into their functional folders
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/25
- Notes: Created from the exact feature-branch HEAD. The prepared task commits were fast-forwarded from a temporary staging ref with the same base; no additional unmerged branch dependency is required.


### `feature/event-dispatcher-folder-move`

- Created at (UTC): `2026-12-06T16:13:39Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `a1ebe7ba1daaf581ad2d30f1f45f4d324e823261`
- Purpose: Move the unified edit-event dispatcher into application/events as a rename-only folder migration; preserve di3UnifiedOnEdit and manifest position
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/26
- Notes: The source body and public trigger entrypoint are unchanged. Manifest order is unchanged; no live Apps Script or spreadsheet operations were performed.


### `feature/diagnostics-folder-move`

- Created at (UTC): `2026-12-06T16:20:36Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `50604a32d59d2afc1944aa60012a7ceebd90396e`
- Purpose: Split TimeZoneDiagnostics by responsibility: move read-only preflight into application/diagnostics and the timezone toast view into presentation/diagnostics; preserve public APIs
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/27
- Notes: The public preflight and toast entrypoints are preserved. No spreadsheet, timezone setting, Apps Script manifest or deployment was changed.


### `feature/installation-diagnostics-split`

- Created at (UTC): `2026-12-06T16:28:54Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `a14df6b5b94359391914366e94a7d02e44eb5e18`
- Purpose: Split ReleaseDiagnostics by responsibility: move read-only installation report generation into application/diagnostics and toast/grid logging entrypoints into presentation/diagnostics; preserve public menu APIs
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/28
- Notes: The existing public menu entrypoints and report result are preserved. No spreadsheet data, schema, triggers or deployments were changed.


### `feature/timezone-provider-extraction`

- Created at (UTC): `2026-12-06T16:36:59Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `c2944a77de813fa3723ff49bb6400fa2b96cc5f3`
- Purpose: Extract Utilities/Session timezone implementation into infrastructure/time while retaining AppConfig as the stable user-configuration and Bootstrap compatibility seam; preserve public timezone APIs
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- PR: https://github.com/brusvv/dots_inventory-/pull/29
- Notes: AppConfig path and DI3_APP_CONFIG object remain stable. Bootstrap adds the uniquely named provider while preserving installed AppConfig files; no live Apps Script project or spreadsheet was changed.

### `test/rc9-finance-dashboard`

- Created at (UTC): 2026-12-30T22:39:04Z
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `1d17455d6a8517e9b056d49ea9956cb5d9e85151`
- Purpose: RC9 WP-1: data-driven Finance Dashboard tests
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- Notes: Recorded during WP-2 from the local reflog of the creating clone. Not pushed at record time.


### `docs/rc9-requirements-reconciliation`

- Created at (UTC): `2026-12-31T09:43:48Z`
- Base ref: `feature/apps-script-modular-architecture`
- Base commit: `1d17455d6a8517e9b056d49ea9956cb5d9e85151`
- Purpose: RC9 WP-2: requirements reconciliation and documentation
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `feature/apps-script-modular-architecture`
- Notes: Documentation only. Created from the local reflog of the creating clone.

### `fix/wp1-finance-dashboard-tests-rc9`

- Created at (UTC): `2027-01-01T10:00:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `f23224ec856bc19c66d0137fb01742afb31f8d84`
- Purpose: Integrate restored WP-1 Finance Dashboard tests into the RC9 requirements reconciliation branch
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`
- Notes: Reconstructed on the exact RC9 documentation branch HEAD to avoid cross-branch merge conflicts. Production Apps Script modules and spreadsheet data are unchanged.

### `fix/rc9-a07-retention-20270101`

- Created at (UTC): `2027-01-01T11:30:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `a85bd86414e358c858517e3ea18dfe14dab5f853`
- Purpose: Fix RC9 A-07 so retention preserves the newest fully verified spreadsheet backup in addition to the newest keep_last backups; add deterministic regression tests
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`
- Notes: Source-only change and Node regression tests. No Drive, spreadsheet, restore, deletion, migration or deployment operation was executed.

### `fix/a12b-dashboard-commission-payer-rc9`

- Created at (UTC): `2027-01-01T12:15:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `7bec944224d4a0d90951d73d37d9667901bdcb04`
- Purpose: Integrate A-12b Finance Dashboard commission-by-payer metrics and regression tests on the current RC9 integration head
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 7bec944224d4a0d90951d73d37d9667901bdcb04
- Intended PR target (base): `docs/rc9-requirements-reconciliation`
- Notes: Reconstructed from the reviewed A-12b patch onto the current RC9 head to avoid divergent branch history. No Apps Script deployment or production spreadsheet mutation.

### `docs/m1-ast-current-head-rc9-20270101`

- Created at (UTC): `2027-01-01T12:40:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `e53dbe108f5db1b8a95c5ce24a79eb20aabdabbd`
- Purpose: Record exact-HEAD AST dependency evidence and remaining M1 work on the updated RC9 integration head
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at e53dbe108f5db1b8a95c5ce24a79eb20aabdabbd
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/m1-private-edge-review-20270101`

- Created at (UTC): `2027-01-01T13:00:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `5c470ecca4600e32d05c792066c03ff92a794286`
- Purpose: Classify all 23 cross-module private-call edges and 48 AST dynamic-dispatch records for M1
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 5c470ecca4600e32d05c792066c03ff92a794286
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/m1-supply-projection-design-rc9-20270101`

- Created at (UTC): `2027-01-01T13:40:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `dc40d7fe32bfc34882b58f00436747c02e97607e`
- Purpose: Carry forward the Supply SCC function map and projection contract extraction design after M1 private-call classification was merged
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at dc40d7fe32bfc34882b58f00436747c02e97607e
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/m1-projection-runner-inventory-20270101`

- Created at (UTC): `2027-01-01T14:00:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `2d018f196f9c2b1814e37fd3893e31396c9ca869`
- Purpose: Inventory the production source manifest, explicit and recursive Node runners, and CI/package impact for the Supply Projection Contract extraction
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 2d018f196f9c2b1814e37fd3893e31396c9ca869
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/supply-projection-contract-20270101`

- Created at (UTC): `2027-01-01T14:30:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `6d8a712fe727d79c419fe57398d3a5532d34c2e3`
- Purpose: Extract the pure Supply document projection normalization and assertion contract, update consumers, manifest and explicit test runners, and preserve existing behavior
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`


### `fix/rc9-backup-retention-a07-20270101`

- Created at (UTC): `2027-01-01T14:24:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `6d8a712fe727d79c419fe57398d3a5532d34c2e3`
- Purpose: Strengthen A-07 backup retention regression coverage at the pruning boundary, including the last FULL copy and protected/invalid backup metadata
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/rc9-execution-plan-update-20270101`

- Created at (UTC): `2027-01-01T15:15:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `23a2ddbbf887f65049b09aa8f74cc1b145c13bb9`
- Purpose: Consolidate RC9 execution order, QA runner coverage and M1 architecture audit status after PR #42 integration
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 23a2ddbbf887f65049b09aa8f74cc1b145c13bb9
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/rc9-m1-ownership-and-ci-map-20270101`

- Created at (UTC): `2027-01-01T16:05:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `f362467de527c017757dc09beec4f9409d84fdfe`
- Purpose: Document the path-derived 78-module ownership map, QA-to-runner mapping and CI workflow invocation evidence for RC9 M1
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at f362467de527c017757dc09beec4f9409d84fdfe
- Intended PR target (base): `docs/rc9-requirements-reconciliation`


### `docs/rc9-m1-callsite-classification-20270101`

- Created at (UTC): `2027-01-01T16:45:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `e6d6e11f23ffb3a20fd5b11faf086f324ae8c013`
- Purpose: Classify 22 cross-module private call edges, 48 dispatch sites, global writes and initializer findings using the exact CI AST artifact
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at e6d6e11f23ffb3a20fd5b11faf086f324ae8c013
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/rc9-hook-lifecycle-tests-20270101`

- Created at (UTC): `2027-01-01T17:10:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `be155c47ca97aaf5465b64bd18f1f621126f4b17`
- Purpose: Add focused regression coverage for FIFO and Order Workspace projection hook registration, deterministic ordering, context delivery and fail-fast exception semantics
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at be155c47ca97aaf5465b64bd18f1f621126f4b17
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `docs/rc9-m1-final-report-20270101`

- Created at (UTC): `2027-01-01T12:30:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `c9739546e2eb942e07ee3bb545097b536bc4ca41`
- Purpose: Publish M1 final architecture audit and M2 boundary-cleanup entry decision
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at c9739546e2eb942e07ee3bb545097b536bc4ca41
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `test/rc9-packvariants-contract-20270101`

- Created at (UTC): `2027-01-01T13:05:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `1ca2cc9f754c1a23e139bf24b340a09aea4d3d2b`
- Purpose: Add focused PackVariants single-item lock-facade and batch snapshot/write contract regression tests
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 1ca2cc9f754c1a23e139bf24b340a09aea4d3d2b
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/rc9-packvariants-lock-contract-20270101`

- Created at (UTC): `2027-01-01T13:20:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `b353ec648b01ff64b80edd5ebe841d19cfa0cdc0`
- Purpose: Formalize PackVariants caller-held ScriptLock contracts for single and batch operations and migrate three cross-module callers without changing batching semantics
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at b353ec648b01ff64b80edd5ebe841d19cfa0cdc0
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/rc9-fifo-hook-contract-20270101`

- Created at (UTC): `2027-01-01T14:10:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `f2c7378f39ba0b2950a7abb048463380dbb273c3`
- Purpose: Promote FIFO replay projection hook registration and dispatch to stable cross-module APIs and update the replay caller/tests without changing ordering or fail-fast semantics
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at f2c7378f39ba0b2950a7abb048463380dbb273c3
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/rc9-order-workspace-hook-contract-20270101`

- Created at (UTC): `2027-01-01T16:30:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `0554528e3cf07eb4cb427944e353a7eea241e985`
- Purpose: Promote Order Workspace projection hook registration to a stable API and exercise the public dispatcher in regression tests without changing hook order or failure semantics
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 0554528e3cf07eb4cb427944e353a7eea241e985
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/rc9-historical-supply-receipt-contract-20270101`

- Created at (UTC): `2027-01-01T16:45:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `ca0d7cc7ec261432ccb230e4e742613ae5857dc7`
- Purpose: Formalize Historical Supply's caller-held SUPPLY_RECEIVE application contract while preserving the canonical idempotent receipt pipeline
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at ca0d7cc7ec261432ccb230e4e742613ae5857dc7
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `fix/order-workspace-fifo-projection-boundary-20270101`

- Created at (UTC): `2027-01-01T18:00:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `714d76bf667b33789874870b60abd4fdb92dd990`
- Purpose: Replace Order Workspace's cross-module call to a private Order Workflow FIFO snapshot helper with a stable application facade and add regression coverage without changing refresh behavior
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 714d76bf667b33789874870b60abd4fdb92dd990
- Intended PR target (base): `docs/rc9-requirements-reconciliation`


### `test/packvariants-regression-contract-20270101`

- Created at (UTC): `2027-01-01T16:55:00Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `83b3eabb2f782a78ecc1328b5350f42936eacfaa`
- Purpose: M2-B PackVariants regression coverage and P2 snapshot hardening
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`
- PR: https://github.com/brusvv/dots_inventory-/pull/55
- Notes: Add lock precondition, batch ordering/no-op, caller snapshot validation-failure retry, post-append publication, single-item create/reuse/inactive rejection, and append acknowledgement-loss tests. Production change stages new batch index entries locally and publishes them only after the single append succeeds. No FIFO algorithm, operation lock lifecycle, supply lifecycle, or migration semantics changed. No GAS runtime or spreadsheet operation performed.


### `fix/order-status-history-recovery-20270101-stack`

- Created at (UTC): `2027-01-01T17:47:50Z`
- Base ref: `test/packvariants-regression-contract-20270101`
- Base commit: `855bc9061f9239fdb1bbe7b607f8fa116afe6e03`
- Purpose: Harden Order status-history identity, append acknowledgement recovery, and reconstruction from immutable operation payloads; add focused regression coverage for M2-B
- Responsible owner: brusvv (repository owner)
- Depends on: test/packvariants-regression-contract-20270101 at 855bc9061f9239fdb1bbe7b607f8fa116afe6e03
- Intended PR target (base): `test/packvariants-regression-contract-20270101`

### `fix/periodguard-reopen-recovery-20270101`

- Created at (UTC): `2027-01-01T17:52:08Z`
- Base ref: `fix/order-status-history-recovery-20270101-stack`
- Base commit: `74f5386cd40a01e9e06cb7253e0df82acc7db22b`
- Purpose: Make PeriodGuard reopen retries idempotent after a lost PeriodLocks append acknowledgement and add fault-injection regression coverage
- Responsible owner: brusvv (repository owner)
- Depends on: fix/order-status-history-recovery-20270101-stack at 74f5386cd40a01e9e06cb7253e0df82acc7db22b
- Current PR base HEAD synchronized into this branch: 7bd8655e74f514a146bb02005c8b8d3441ddb011
- Intended PR target (base): `fix/order-status-history-recovery-20270101-stack`


### `docs/m2c-runner-reconciliation-20270102`

- Created at (UTC): `2027-01-01T22:42:40Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: RC9 M2-C QA module, Node runner, recursive loader and CI workflow reconciliation; correct QA module inventory count
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `fix/m2d-analyzer-precision-20270102`

- Created at (UTC): `2027-01-01T22:46:29Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Improve RC9 M2-D AST analyzer precision and regression fixtures
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `fix/order-status-history-ownership-cycle-20270102`

- Created at (UTC): `2027-01-01T22:51:05Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Resolve OrderDomain ↔ OrderWorkflow dependency cycle by restoring status-history persistence ownership to OrderDomain
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `fix/upd01-retention-integrity-gate-20270102`

- Created at (UTC): `2027-01-01T22:55:08Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Verify source backup envelope, Script ID, payload SHA-256, file count and per-file hashes before updater retention pruning
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/m2b-private-boundaries-20270102`

- Created at (UTC): `2027-01-01T23:11:35Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Close M2-B shared readiness and utility private-boundary findings and document accepted orchestration exceptions
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `test/a07-retention-invariants-20270101`

- Created at (UTC): `2027-01-01T20:34:17Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Strengthen A-07 backup retention behavioral tests for selective pruning and read-only Dry Run while preserving the last FULL-verified backup
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308
- Intended PR target (base): `docs/rc9-requirements-reconciliation`
- PR: https://github.com/brusvv/dots_inventory-/pull/58
- Notes: Test-only change. No production source, Google Drive, Apps Script runtime, spreadsheet or backup was modified.

### `fix/a07-skip-trashed-backups-20270102`

- Created at (UTC): `2027-01-01T21:29:53Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Harden A-07 retention by excluding already-trashed files, binding confirmed deletion to the exact fresh candidate set under ScriptLock, and testing sidecar, multiple-FULL and confirmation-decision boundaries
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308
- Intended PR target (base): `docs/rc9-requirements-reconciliation`
- Notes: Separate follow-up to PR #58; includes F-01 trashed-file handling, F-02 stale-preview protection, F-03 sidecar safety, F-04 multiple-FULL selection, and F-05 confirmation-decision regression coverage (18 top-level retention scenarios, executed by Apps Script Quality Gates). No merge, deployment, GAS runtime, Drive, spreadsheet, backup or production data operation performed.

### `docs/a07-r7-runtime-acceptance-20270102`

- Created at (UTC): `2027-01-01T22:07:45Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308`
- Purpose: Document the disposable GAS/Drive runtime acceptance procedure and evidence requirements for A-07 R-7 without accessing production resources
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at da605fb2a4a5dd534997e6d44a9c2e5f4bb2c308


### `test/wp5-behavioral-cancellation-20270102`

- Created at (UTC): `2027-01-01T23:53:49Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `4f9c6613a06a032df41452d8fbe6290489474457`
- Purpose: Add behavior-based regression coverage for cancellation/no-mutation paths and confirmed batch recovery in RC9 WP-5
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`


### `refactor/m3-order-transition-confirmation-view-20270102`

- Created at (UTC): `2027-01-02T10:16:05Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `4f9c6613a06a032df41452d8fbe6290489474457`
- Purpose: Extract the order transition confirmation text builder into a dedicated presentation module without changing order workflow semantics
- Responsible owner: brusvv (repository owner)
- Depends on: none
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

### `refactor/m3-next-bounded-slice-20270102`

- Created at (UTC): `2027-01-02T12:20:51Z`
- Base ref: `docs/rc9-requirements-reconciliation`
- Base commit: `97d889500c3e3fc19905adaa811044c7f242189b`
- Purpose: Extract order form editable-state fingerprint, dirty-state detection, baseline persistence and discard confirmation into a dedicated presentation module; preserve behavior and avoid cross-module private calls by exposing four narrow public facades; enable package CI for docs integration PRs
- Responsible owner: brusvv (repository owner)
- Depends on: docs/rc9-requirements-reconciliation at 97d889500c3e3fc19905adaa811044c7f242189b
- Intended PR target (base): `docs/rc9-requirements-reconciliation`

