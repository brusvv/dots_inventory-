# GitHub Updater — performance audit plan and N11 runtime evidence

**Updated:** 2026-12-02  
**Working branch:** `feature/github-updater-menu-folder`  
**Scope:** measurement and safe optimization of the GitHub Updater; this document does not authorize production changes.

This file keeps its historical path so existing links continue to work. N11 lock-contention acceptance and the separate performance audit are related but distinct work items.

## 1. Current implementation baseline (source review)

Reviewed current source modules under `src/apps_script/github_updater/`:

- `43_DI3_GitHubBranchSelector.gs`
- `43_DI3_GitHubDeploymentManager.gs`
- `43_DI3_GitHubSourceBackup.gs`
- `44_DI3_GitHubInstallPreview.gs`
- `45_DI3_GitHubConfirmedInstaller.gs`
- `46_DI3_GitHubCodeRollback.gs`
- `43_DI3_GitHubSourceFingerprint.gs`

### Already implemented — do not reimplement without evidence

1. **Bounded parallel source download.** Preview uses `UrlFetchApp.fetchAll()` in batches (default 20, hard maximum 25); the Deployment Manager raw-source helper also caps batches at 25. A sequential fallback is retained where `fetchAll` is unavailable.
2. **Immutable source identity and integrity.** Branch source is pinned to a resolved commit. Git tree/blob identity, byte size and SHA-256 are checked. Preview revalidates the downloaded content against manifest size/SHA-256. These checks are security/correctness controls, not disposable performance overhead.
3. **Snapshot reuse.** Preview retains the Apps Script project snapshot/fingerprint used to build the diff. The confirmed installer reuses that snapshot for the backup/baseline rather than issuing a duplicate project read solely to reconstruct it.
4. **Mandatory final guards.** After explicit YES, the installer still reads the project again, verifies project identity/fingerprint and selected branch HEAD, then calls `projects.updateContent`. Post-write read-back and full fingerprint verification remain mandatory.
5. **Backup integrity.** Backup creation hashes the file sources and serialized payload. Immediate Drive read-back verifies the serialized payload digest and key metadata. After confirmation, the installer reopens the backup and performs full per-file SHA-256/size verification before writing. Do not remove or weaken this second verification.
6. **Timing instrumentation.** Source exposes `DI3_INSTALL_TIMING` and `DI3_SOURCE_BACKUP_TIMING` stage logs. The audit must use these actual events and identify any unattributed interval.

### Update-check / Preview diff parity defect — 2026-12-02

A live operator report showed a mismatch: the branch update check reported five changed files while Preview and the installer reported zero. Source review found a capability-detection defect shared by branch metadata and manifest construction:

- The branch-aware selector is implemented in the dedicated `43_DI3_GitHubBranchSelector.gs` module.
- Both the lightweight metadata path and the full manifest builder previously searched only `43_DI3_GitHubDeploymentManager.gs` for `di3SelectGitHubSourceBranch`. In the current repository layout, that function is in the selector module, so the code incorrectly classified the branch as a legacy updater.
- As a result, the manifest builder excluded the five `43–46_DI3_GitHub*.gs` updater files from Preview/Install, while the lightweight tree diff still compared them and reported them as changed.

**Correction committed:** `2da31f5` detects branch-selector capability in the dedicated selector module (and retains compatibility with older layouts where the function may be in the manager). Metadata now fetches and validates the selector module when it exists. The existing tree filter then applies the same source-set policy to the fast check. `d0f9c66` adds regression coverage for capability detection; `375d8fb` covers legacy updater exclusion. This correction should make a branch-aware source set include the updater modules consistently in both Check and Preview.

**Follow-up defect in first correction:** the manifest builder called capability detection before initializing `updaterDirectory`; `var` hoisting made the selector lookup use the wrong path. Fixed in `d5cf084` by initializing the directory first. Added a source-order regression test in `df4aa15`. The earlier `2da31f5` correction alone is insufficient; the disposable project must receive the updated `43_DI3_GitHubBranchSelector.gs` from `d5cf084` or later.

The tests have been added but have not yet been executed in GitHub Actions or a local test runner. Do not mark the defect closed until CI passes and the same branch is rechecked in the disposable Apps Script project.

### Diagnostic instrumentation update — 2026-12-02

Instrumentation-only source checkpoint: [d4bb92b](https://github.com/brusvv/dots_inventory-/commit/d4bb92b535a9a16baa5a78dfe0a5f386c36c0274). The diagnostic work was introduced in `e6a70cc`, then refined in `81fd372` (OAuth/payload timing and byte-size measurement), `b5b000a` (avoid an extra per-file source traversal during getContent timing), and `d4bb92b` (regression test for updateContent timing). These changes do not alter source selection, integrity policy, backup policy, write guards or install behavior.

Source blob SHAs at checkpoint `d4bb92b`:
- `43_DI3_GitHubDeploymentManager.gs`: `e89c9bdd249bbbd9ff35927f0b5ad6843f891319`
- `43_DI3_GitHubBranchSelector.gs`: `1901de4444e56a5d6ff7aa47ed3d30471cf5d6c8`
- `44_DI3_GitHubInstallPreview.gs`: `9da274c50f2f95bd6c6c69e7191087a00facbb27`
- `43_DI3_GitHubSourceBackup.gs`: `6a988d94871308fe26e3cee9e053a549ff53ca89`
- `45_DI3_GitHubConfirmedInstaller.gs`: `a284cfdd4e72afecaec8812016b176306371e761`
- `tools/run_github_deployment_manager_tests.js`: `eb87680adf776a0b7739713f1d9f2b5f07534dd4`

**Defect found and corrected:** the previous `unattributed_ms` calculation included `total_before_release` in the sum of accounted stages, which forced the result to zero. A regression test now covers the arithmetic.

New/expanded timing events:

| Event / field | What it measures |
|---|---|
| `DI3_GITHUB_FETCH_BATCH_TIMING` | Each `fetchAll` batch: index/count, request/response count, transport and fetch elapsed time |
| `DI3_GITHUB_SOURCE_INTEGRITY_TIMING` | Aggregate byte-size, Git blob SHA-1 and SHA-256 calculation times |
| `DI3_APPS_SCRIPT_GET_CONTENT_TIMING` | Script ID lookup, OAuth, API request, response parse/validation, file count and source bytes |
| Preview `timings_ms` | Project read, compatibility, source download/reuse mode, preview construction and project fingerprint separately |
| `DI3_INSTALL_BACKUP_REVERIFY_TIMING` | Drive open/read, JSON parse, payload/per-file integrity, metadata/folder validation, file count and payload bytes |
| `DI3_APPS_SCRIPT_UPDATE_CONTENT_TIMING` | OAuth token acquisition, JSON payload serialization, payload byte-size measurement, HTTP request and response parsing |
| `DI3_SOURCE_BACKUP_RETENTION` | Folder scan/metadata, sorting, trash phase and total retention time |

Regression/CI evidence on the instrumentation commit:
- GitHub deployment-manager: **105 tests passed**, including regressions for corrected unattributed-time calculation, per-batch timing records, and updateContent timing without credential leakage.
- Git tree preflight: **15 tests passed**.
- Apps Script quality gates: PASS.
- Release pipeline checks: PASS.
- Installation package build: PASS.

The code is now instrumented more precisely, but **no new live Apps Script performance baseline has been collected yet**. CI and VM harness timings are not a substitute for Apps Script / Drive runtime measurements.

### Initial hypotheses to measure, not assumed defects

- GitHub raw-source transfer and Apps Script `fetchAll` batch latency.
- Time spent calculating Git blob SHA-1, SHA-256 and byte sizes, including repeated verification passes.
- Project `getContent` latency and full fingerprint calculation.
- Backup envelope construction/serialization, Drive create, immediate read-back and post-confirmation reopen/full verification.
- `projects.updateContent` and post-write `getContent`.
- Backup-folder inventory/retention scan as the folder grows.
- Repeated `PropertiesService` reads and array scans / `.some()` lookups. With roughly 58 source files, treat these as low-priority until profiling demonstrates a material cost.

## 2. Existing timing evidence — historical, not a fresh baseline

The following measurements are preserved as observations from different runs. They are **not directly comparable** and must not be combined into one synthetic total.

| Run / stage | Recorded time | Interpretation |
|---|---:|---|
| 2026-12-01 successful install, total | 28.037 s | Historical full install |
| 2026-12-01 `total_before_release` | 25.906 s | Stage sum did not reconcile; unattributed time remained |
| Preview | 6.615 s | Historical stage |
| Backup create + self-verify | 4.912 s | Historical stage |
| Backup reopen + verify | 1.626 s | Historical stage |
| Final project read | 0.842 s | Historical stage |
| Branch HEAD guard | 0.536 s | Historical stage |
| `projects.updateContent` | 3.771 s | Historical stage |
| Post-write read-back | 0.707 s | Historical stage |
| 2026-12-02 RT-01 update check | 10.931 s Apps Script execution | Internal total 9.666 s included 5.432 s result-dialog wait; not a pure backend duration |
| 2026-12-02 RT-02 backup | 3.615 s internal backup timing | 81 files; verified read-back |
| 2026-12-02 RT-03 Preview | 5.269 s | Preview-only scenario |
| 2026-12-02 RT-03 backup create / reopen | 3.591 s / 1.147 s | Cancelled-install path; not a successful write |

The 2026-12-01 run also recorded compatibility 0.224 s and metadata/retention/success-dialog instrumentation was subsequently expanded. The old stage sum did not reconcile with `total_before_release`; the newer `unattributed_ms` must be included in future reports.

A prior report described approximately 58 remote files taking around 7 seconds. Treat that as a historical operator observation until the exact run, file count, byte count, batch count and timing events are captured again.

## 3. N11 runtime acceptance — separate open item

- N11-A: controlled installer lock contention returned `LOCK_NOT_ACQUIRED`, `write_performed:false`; independent before/after project fingerprint remains pending.
- N11-B: controlled rollback lock contention returned `LOCK_NOT_ACQUIRED`, `write_performed:false`; independent before/after project fingerprint remains pending.
- N11-C: post-holder ScriptLock availability probe passed.
- Overall N11: **PARTIAL / NOT CLOSED** until A/B fingerprints and temporary-helper cleanup inventory are recorded.

Do not remove the temporary N11 helper until the evidence and cleanup record are complete. See [GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md](GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md).

## 4. Performance audit procedure

### Phase A — freeze the baseline

- [ ] Confirm the exact branch HEAD and source module SHAs; record the Apps Script source version installed in the disposable test project.
- [ ] Use a restored disposable workbook and a separate bound Apps Script Script ID. Never use production RC8, production Apps Script or production business data.
- [ ] Record source manifest/commit, remote file count, local file count, unmanaged file count, total source bytes, backup file count and backup-folder size.
- [ ] Capture initial project fingerprint, file inventory, `appsscript.json`, timezone, trigger/deployment inventory and Script Properties key names only (never secret values).
- [ ] Confirm a verified backup and a dedicated test Drive folder before any write test.
- [ ] Capture at least five comparable read-only runs for update check, Preview, project read/fingerprint and backup read/verification where safe. Record median, min/max and variability.
- [ ] Capture confirmed-install timings only on a disposable project with explicit operator approval; restore the same baseline between trials. Keep human confirmation wait separate from backend time.

### Phase B — collect stage-level measurements

| Stage | Required measurements |
|---|---|
| GitHub resolution | API calls, branch/commit resolution, Git tree request, pagination count, elapsed time |
| Source download | file count, total bytes, batch size/count, `fetchAll` elapsed time per batch, sequential fallback use, HTTP failures |
| Source integrity | Git blob SHA-1 time, SHA-256 time, byte-size checks, manifest construction time |
| Apps Script read | `projects.getContent` elapsed time, file count/bytes, response size |
| Preview build | compatibility, manifest mapping, target-file indexing, diff construction, fingerprint time |
| Backup build | per-file hash time, envelope construction, JSON serialization/preflight, payload bytes |
| Drive backup | create elapsed time, immediate read-back elapsed time, payload digest verification, metadata/Properties persistence |
| Pre-write revalidation | backup reopen/read time, envelope/metadata checks, per-file SHA-256 and size verification |
| Final guards | final `getContent`, project fingerprint, branch HEAD check, ScriptLock wait/acquire |
| Install write | `projects.updateContent` elapsed time and returned status |
| Post-write verification | post-write `getContent`, file inventory, fingerprint compare |
| Retention | folder scan time, number of Drive files inspected, metadata reads, protected/error counts, trash operations |
| End-to-end | total wall time, total backend time, dialog wait, and `unattributed_ms` reconciled separately |

Do not double-count nested Preview stages in the top-level total. Preserve raw timing events, not just rounded summaries.

### Phase C — controlled comparisons

- [ ] Compare fetch batch sizes 10, 15, 20 and 25 on the same immutable commit and equivalent test environment. Do not exceed the current hard cap of 25.
- [ ] Separate transfer time from hashing/byte-size validation time; keep all integrity checks enabled.
- [ ] Compare Preview with different source file counts and byte sizes, not only file count.
- [ ] Measure backup creation, immediate read-back and post-confirmation full backup verification independently.
- [ ] Measure Drive inventory/retention at several controlled folder sizes; do not trash real backups during the audit.
- [ ] Measure `projects.getContent`, `projects.updateContent` and post-write read-back independently; do not infer API latency from total install duration.
- [ ] Inspect repeated PropertiesService reads and array scans only after stage timing identifies CPU/local overhead as material.

### Phase D — optimization decision

For each candidate, record: observed cost, repeatability, expected gain, implementation complexity, regression risk, integrity impact, test coverage and rollback plan.

Priority order:

1. **High:** backup and Drive read/reverification costs, because they are a substantial part of install time and must remain safe.
2. **Medium:** GitHub source fetch batching and per-batch latency/throughput.
3. **Low:** repeated configuration/property reads and indexed lookups in arrays, unless profiling shows unexpectedly high cost.
4. **Low:** cosmetic loop/object-allocation changes in Preview.

No production-code optimization before a repeatable baseline exists. Any proposed change must preserve:
- commit pinning and Git tree/blob identity;
- byte-size, SHA-1 and SHA-256 validation;
- full backup integrity checks before write;
- project fingerprint and branch HEAD guards;
- shared ScriptLock behavior;
- mandatory post-write read-back and fingerprint verification;
- fail-closed behavior on uncertain API outcomes.

## 4.1 Optimization backlog — candidates for code audit

This backlog expands the audit scope. Items are **candidates, not confirmed bottlenecks**. First capture a baseline and attribute time/call counts; only then decide whether to implement each item.

### A. GitHub API and source acquisition

- [ ] **Request-count audit:** map every GitHub API request in update check, metadata resolution, manifest creation and Preview. Record calls per user action, pagination, retries and duplicate requests.
- [ ] **Metadata reuse:** check whether branch HEAD, commit metadata, tree entries and selector-capability metadata are fetched more than once during one check/Preview session. Reuse only data pinned to the same immutable commit; never reuse stale branch HEAD as the final install guard.
- [ ] **Tree-vs-content efficiency:** verify that the lightweight update check uses Git tree metadata and does not download raw file bodies unnecessarily. Download file contents only for the manifest/Preview stage that needs them.
- [ ] **Changed-file-only transfer:** evaluate whether Preview can avoid fetching unchanged source bodies when trusted tree/blob identity proves they are unchanged. Preserve complete target manifest semantics and all byte/hash validation for every body that is actually used.
- [ ] **Batch tuning:** benchmark fetchAll batch sizes 10/15/20/25 across different file counts and total bytes; record per-batch latency, failures, retries and peak response size. Keep the hard cap at 25 unless a separately reviewed platform constraint changes it.
- [ ] **Failure handling:** inspect retry/backoff behavior for 403/429/5xx/timeouts, Retry-After, partial batch failures and duplicate retries. Ensure bounded retries and fail-closed behavior; do not silently convert incomplete downloads into an empty or legacy manifest.
- [ ] **Payload efficiency:** inspect URL construction, headers and response parsing for avoidable work, but do not weaken commit pinning, response validation or source identity checks.

### B. Manifest, diff and Preview computation

- [ ] **Single-pass indexing:** inspect repeated find/some/filter calls and nested loops over local files, remote files and manifest entries. Where profiling shows cost, build maps keyed by normalized path once and reuse them.
- [ ] **Path normalization:** audit repeated path normalization, case handling, duplicate paths and slash conversion. Normalize once at input boundaries; preserve explicit collision detection rather than silently merging names.
- [ ] **Diff parity:** maintain one canonical source-set policy for fast check, metadata, manifest, Preview and install. Add regression cases for branch-aware and legacy layouts, missing selector modules, duplicate names, deleted files and unmanaged local files.
- [ ] **Preview rendering cost:** separate diff computation from dialog construction/formatting. Avoid recomputing labels, sorting and summaries when the underlying manifest and local snapshot have not changed.
- [ ] **Large-project behavior:** test 50/100/200+ source files and increasing total bytes; identify algorithmic growth and Apps Script execution-time/memory pressure, not just average latency at the current project size.

### C. Hashing, serialization and memory

- [ ] **Hash-pass inventory:** map every Git blob SHA-1, SHA-256 and byte-size calculation across download, manifest, Preview, backup creation, backup verification and final guards. Record count, input bytes and elapsed time per pass.
- [ ] **Safe hash reuse:** consider reusing a digest only when it is tied to the exact immutable byte string and its lifetime is explicit. Never trust a cached digest after content mutation or use it instead of the required independent backup/read-back verification.
- [ ] **Serialization cost:** measure JSON serialization and UTF-8 byte-size calculation separately for backup and Apps Script API payloads. Check whether payload strings or object graphs are built more than once.
- [ ] **Memory peaks:** inspect simultaneous retention of raw GitHub responses, decoded source text, manifest objects, project snapshots and backup envelopes. Release temporary references when safe; avoid streaming/chunking changes that make integrity verification incomplete.
- [ ] **Large-file edge cases:** test Unicode, CRLF/LF, empty files, large files and multibyte characters so byte counts and hashes remain byte-accurate.

### D. Apps Script and Drive operations

- [ ] **Project read deduplication:** identify duplicate projects.getContent calls within Check, Preview and install. Reuse a snapshot only for read-only computation; keep the mandatory fresh pre-write read and post-write read-back.
- [ ] **PropertiesService access:** count property reads/writes and inspect repeated configuration lookups. Cache configuration in local variables within one execution where safe; never cache mutable lock state, branch HEAD or install authorization across executions.
- [ ] **Drive call inventory:** count createFile, getBlob/read, metadata reads, folder scans and trash operations. Separate Drive API latency from JSON parsing and hashing.
- [ ] **Retention scaling:** benchmark retention with growing backup-folder sizes. Consider filtering/indexing metadata and minimizing per-file calls, while preserving protected-backup rules, deterministic retention decisions and fail-safe behavior on unreadable metadata.
- [ ] **Backup payload design:** evaluate envelope size, repeated metadata and serialization overhead. Any format change requires compatibility/migration tests and must retain payload digest, per-file hashes/sizes, source identity and read-back verification.
- [ ] **API payload limits:** measure request/response bytes and test near practical Apps Script API limits. Fail clearly before writing if a payload is too large; do not split an atomic project update into partial writes.

### E. Locking, UI and operational resilience

- [ ] **Lock scope:** audit time spent while holding ScriptLock. Move only independent, read-only preparation outside the critical section where concurrency semantics allow; keep final project/branch guards and write atomicity protected. Re-run N11 contention tests after any change.
- [ ] **Dialog wait vs backend:** report user confirmation/dialog wait separately from server/API time. Avoid presenting wall-clock UI delay as pure updater execution time.
- [ ] **Progress and diagnostics:** inspect whether long stages provide useful progress and whether logs expose enough stage identifiers to correlate one run. Keep logs bounded and redact tokens, Script IDs and secret property values.
- [ ] **Idempotency and uncertain outcomes:** audit timeout/error paths around projects.updateContent, backup creation and retention. Ensure a retry cannot create inconsistent state or report success without read-back verification.
- [ ] **Cleanup paths:** verify temporary files, helper functions, locks and backup artifacts are cleaned up on success, cancellation, timeout and exceptions.

### F. Prioritization rubric

For each candidate, add an evidence row to the audit report:

| Field | Required evidence |
|---|---|
| Candidate / code location | Exact file and function |
| Baseline | Median, range, call count, bytes/files, and test scenario |
| Contribution | Share of backend time or API calls; note nested timings |
| Expected gain | Estimated time/call/byte reduction, with assumptions |
| Correctness risk | Source selection, path collisions, stale data, partial state |
| Integrity/security impact | Hashing, backup, branch pinning, lock or guard impact |
| Validation | Regression tests, CI gates, disposable Apps Script comparison |
| Decision | Optimize / defer / reject, with reason |

Prioritize candidates by measured contribution × repeatability × achievable gain, then discount for correctness risk and implementation cost. A source-level cleanup with no measurable user-facing effect should remain deferred.

**Explicit non-goals:** do not remove SHA-256/SHA-1 checks, backup read-back, pre-write backup re-verification, final project fingerprint, branch HEAD validation, shared ScriptLock, post-write read-back, or fail-closed handling merely to improve a timing number.

## 5. Completion criteria and deliverables

- [ ] Baseline report with exact branch/commit, installed source SHAs, environment, file counts/bytes and backup-folder size.
- [ ] Raw timing log for each trial, plus median and range by stage.
- [ ] Reconciled end-to-end timing with dialog wait and unattributed time separated.
- [ ] Bottleneck ranking based on measured contribution, not source-level intuition.
- [ ] Optimization proposals with quantified expected benefit and explicit safety/regression analysis.
- [ ] If an optimization is approved: separate implementation commit, regression tests, CI evidence and repeatable before/after runtime comparison.

**Current status:** diagnostic instrumentation is implemented on source checkpoint `d4bb92b535a9a16baa5a78dfe0a5f386c36c0274`; deployment-manager tests (105), Git tree preflight tests (15), Apps Script quality gates and Release Pipeline passed. The installation package build and Release Pipeline also passed on documentation commit `88875a8251bb7679c290fae89dcb020b583fe154` (which contains the same source checkpoint). Live performance baseline is **NOT RUN**. The instrumented source must first be installed in the disposable bound Apps Script project. Capture at least five read-only runs and, only with explicit operator approval, a confirmed install/rollback timing run. RT-01…RT-08 runtime scenarios and RT-09…RT-12 automated harness results are documented in [GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md](GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md). Runtime acceptance remains OPEN; CI/mock tests do not replace live Apps Script / Drive evidence.

## 6. Related procedures

- [Runtime acceptance runbook](GITHUB_RUNTIME_ACCEPTANCE.md)
- [Focused runtime smoke test (2026-12-02)](GITHUB_UPDATER_RUNTIME_SMOKE_TEST_2026-12-02.md)
- [Branch selector acceptance](GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md)
- [Source backup retention](GITHUB_SOURCE_BACKUP_RETENTION.md)
- [GitHub release pipeline](GITHUB_RELEASE_PIPELINE.md)

## 4.2 Static code-audit pass 1 — findings and candidates

**Review basis:** source inspection of the current branch modules `43_DI3_GitHubDeploymentManager.gs`, `44_DI3_GitHubInstallPreview.gs`, `43_DI3_GitHubSourceBackup.gs` and `45_DI3_GitHubConfirmedInstaller.gs`. This is a static review only; it does not establish runtime bottlenecks.

### Finding 1 — Preview downloads every release source, including unchanged files

The Preview path calls `di3FetchPinnedGitHubSources_` for the manifest file set and verifies every downloaded body. It then builds the complete target Apps Script file set. The current implementation therefore transfers all release bodies even when the update check has already established that many local files match the pinned branch tree.

**Candidate optimization (high potential, correctness-sensitive):** reuse an existing local source body for a release file only when the local source independently matches the immutable pinned release identity and manifest metadata. The candidate must retain SHA-256 and byte-size validation against the manifest; it must not trust a stale branch HEAD, a filename match, or an unverified cached digest. Changed/new files still require pinned raw download and full validation. Preview must continue to produce the exact same complete target file set and diff as today.

**Required proof before implementation:** test same commit with all files unchanged, one changed file, one added file, local extra modules, case-collision names, and a branch moving during Preview. Compare Preview output byte-for-byte/structurally against the current implementation; verify that final installer HEAD guard remains live and unchanged.

### Finding 2 — Preview contains a per-added-file linear collision lookup

When appending newly added release files, the builder uses `target.some(...)` to check for a conflicting non-SERVER_JS name. This is a nested scan in the added-file loop.

**Candidate optimization (low priority):** build a normalized name/type index once and use constant-time lookups. Preserve case-insensitive collision rejection and duplicate detection. At the current project size (roughly 58 release files), this is not assumed to be a meaningful bottleneck; validate with 100/200+ file synthetic fixtures before changing it.

### Finding 3 — Two source-fetch implementations coexist

The Deployment Manager has a generic bounded raw-fetch helper, while Preview has its own pinned-source fetch loop with its own batch and response validation. The paths have different responsibilities and the Preview path additionally enforces the raw.githubusercontent.com host and manifest SHA-256/size.

**Candidate optimization (medium/low priority):** assess whether common transport mechanics can be shared without collapsing distinct security policies. Do not unify merely to reduce lines; preserve host allowlisting, immutable commit pinning, redirect rejection, response-count checks, per-file error context, and source integrity validation.

### Finding 4 — Backup retention performs per-file Drive metadata reads

Retention enumerates the backup folder and reads each candidate file's name and description before classifying it. Its cost will grow with folder size.

**Candidate optimization (medium priority, Drive-dependent):** measure scan time at controlled folder sizes and determine whether metadata lookups dominate. Consider a compact index only if it can be made self-healing and cannot cause an unverified or pending backup to be deleted. Keep conservative protection of malformed, legacy, pending, and non-matching backups.

### Finding 5 — Integrity and concurrency checks are deliberately repeated at trust boundaries

The confirmed installer reopens and fully verifies the backup, re-reads the Apps Script project after confirmation, checks project fingerprint and branch HEAD, performs the write, then reads the project back and verifies the complete target. These are not optimization targets unless an alternative provides equivalent independent evidence.

**Explicit non-optimization:** do not remove or cache away the final project read, branch HEAD guard, backup reopen/full per-file verification, post-write read-back, or full result verification.

### Pass-1 prioritization

| Candidate | Potential | Risk | Next action |
|---|---|---|---|
| Reuse locally matching source bodies in Preview | High reduction in GitHub transfer for mostly unchanged releases | High correctness/security sensitivity | Benchmark and design proof first; no code change yet |
| Index collision checks in Preview | Low at current scale | Low/medium | Synthetic scaling benchmark |
| Share fetch transport helpers | Unproven | Medium | Compare policy differences before refactor |
| Backup retention metadata/indexing | Depends on backup-folder size | High data-retention risk | Measure Drive scan first |
| Remove repeated integrity/concurrency guards | Not acceptable | Critical | Explicitly out of scope |

**Decision:** no production source changed in this pass. Runtime baseline is still required before implementing any performance optimization.
