# RC9 M1 — Final architecture audit report

**Audit integration base:** `c9739546e2eb942e07ee3bb545097b536bc4ca41`  
**Scope:** Production module inventory, QA runner coverage, static dependency findings, cross-module callsites, dispatch, lock state and projection hooks.

## 1. Executive result

**M1 status: CONDITIONALLY COMPLETE — suitable to enter M2 targeted boundary cleanup.**

The inventory and evidence classification are complete enough to select safe M2 work. This is not a claim that every architecture issue has been fixed or that release acceptance is complete.

No production source files were changed as part of this M1 report. No GAS runtime or disposable-sheet acceptance was performed.

## 2. Evidence summary

| Area | Finding | Status |
|---|---|---|
| Production manifest | 78 modules; manifest count matches expected count | PASS |
| Production parse / duplicate globals | 0 parse errors; 0 duplicate globals in audited snapshot | PASS |
| File dependency SCC | 0 production file-level SCCs | PASS |
| Apps Script QA files | 20 files mapped to runner entrypoints | PASS at source wiring level |
| Runner scripts | 14 scripts mapped to workflow invocation | PASS at source wiring level |
| Cross-module private calls | 22 edges / 16 target helpers / 9 caller files / 17 file pairs classified | PASS classification |
| Dynamic dispatch | 48 findings: 43 own-property checks, 3 array pushes, 2 hook registry dispatches | PASS classification |
| Global binding writes | 4 writes to ScriptLock depth variable | PASS classification |
| Global object mutations | 2 projection-hook registry mutations | PASS classification |
| Top-level initialization | 0 top-level executable initializers; 33 conservative side-effect classifications mostly known safe constructors/inspection calls | PARTIAL analyzer precision |
| GAS Runtime Acceptance | Not run | NOT RUN |
| Disposable Sheet User Acceptance | Not run | NOT RUN |

CI evidence is commit-specific. The integration CI at `c9739546e2eb942e07ee3bb545097b536bc4ca41` passed the source/regression and branch provenance checks after PR #47 was merged. This does not substitute for GAS runtime acceptance.

## 3. M1 callsite conclusions

### 3.1 PackVariants — primary M2 contract candidate

Three cross-module callers use the internal helper `di3GetOrCreatePackVariant_`:
- StockCore product creation
- ProductCatalog product editing
- SupplyDomain supply line materialization uses the batch helper `di3GetOrCreatePackVariants_`

The StockCore and ProductCatalog entrypoints already execute inside `di3WithLock`. SupplyDomain's supply commit path also owns the ScriptLock while it materializes variants.

PackVariants exposes:
- `di3GetOrCreatePackVariant` — public single-item facade that enters `di3WithLock`
- `di3GetOrCreatePackVariant_` — internal helper intended for an already-held lock
- `di3GetOrCreatePackVariants_` — batch helper that accepts operation-local product and variant snapshots and appends missing rows in one write

**Important:** the lock helper is deliberately re-entrant within the same synchronous Apps Script execution: nested `di3WithLock` calls increment lock depth and reuse the already-acquired ScriptLock. Therefore, replacing private calls with public facades may be safe in lock terms, but it can add nested facade calls and must be proven with focused tests. Do not remove the batch path or force it through repeated single-item calls, as this would change snapshot reuse and write batching.

Recommended M2 direction:
1. Keep one canonical PackVariants domain service.
2. Expose a clearly named application contract for single and batch materialization.
3. Make lock ownership explicit in the contract: facade-acquires-lock versus caller-holds-lock.
4. Preserve batch snapshots, one append operation, duplicate identity handling, and source labels.
5. Add tests for nested lock facade use, already-held-lock use, and batch behavior.
6. Only then update callers and remove cross-module underscore references.

No immediate correctness defect was established solely by the underscore naming.

### 3.2 Projection hooks

FIFO and Order Workspace hooks use module-local registries, stable key sorting and synchronous fail-fast callback execution.

PR #47 added direct behavioral tests for:
- deterministic key ordering and exact context delivery;
- rejection of blank keys and non-function callbacks;
- propagation of callback errors and stopping later callbacks.

The FIFO engine invokes hooks before replay run commit. Hook failure therefore prevents a false successful commit and is treated as replay failure. Preserve this fail-fast behavior unless a separate design explicitly changes transaction/recovery semantics.

The Order Workspace module already has a public projection dispatcher facade. FIFO's register/dispatch functions remain underscore-suffixed and are the smaller remaining API-contract candidate.

### 3.3 Setup and migrations

The Setup-to-migration calls are intentional orchestration. Keep migration execution centralized behind setup preflight, backup and explicit confirmation. Do not expose migration helpers as general-purpose public APIs merely to reduce private-call counts.

### 3.4 Historical Supply and Supply Correction

Historical Supply reuses the canonical SupplyReceiving path. Supply Correction calls within its own bounded context are internal collaborations. Document ownership and preserve idempotency/lock contracts; do not broaden their visibility without a second-domain caller.

## 4. Lock and mutable state conclusions

The four global binding writes are to `DI3_SCRIPT_LOCK_DEPTH_` within RuntimeServices. Existing System Safety tests cover:
- nested lock reuse;
- flush-before-release;
- release after callback error;
- lock acquisition failure;
- depth reset after error.

Two mutable registries are:
- `DI3_FIFO_REPLAY_PROJECTION_HOOKS_`
- `DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_`

These are intentional registries initialized without a prototype and dispatched in sorted key order. PR #47 now covers ordering and fail-fast behavior. No further global-state refactor is justified in M1.

## 5. Analyzer precision follow-up

The AST report's 48 dynamic-dispatch findings are not 48 unresolved application dispatches. Forty-six are ordinary JavaScript own-property checks or array pushes. Two are projection-hook registry calls.

The 33 conservative initializer side-effect classifications are largely known pure construction/inspection patterns such as `Object.freeze`, `Object.create` and `Object.keys`. Refine analyzer classifications and add unit tests in a separate tooling task; do not block targeted M2 domain-boundary work on these known false positives.

## 6. M1 exit decision

M1 exit criteria are met for proceeding to M2:
- production inventory reconciled;
- test runner source wiring mapped;
- static dependency findings classified;
- high-risk cross-module calls classified;
- lock and projection registry behavior inspected;
- missing hook regression coverage added and merged;
- remaining analyzer precision limitations explicitly documented.

M1 is **closed for planning purposes**, with analyzer precision retained as a non-blocking technical-debt item. M1 closure does not mean all cross-module private calls have been eliminated.

## 7. M2 work order

1. **PackVariants contract** — first priority. Define single/batch APIs and explicit lock ownership without changing behavior.
2. **FIFO hook contract** — define registration and dispatch facade, ordering, context and fail-fast semantics.
3. **Order Workspace projection contract** — confirm the existing public facade and remove only unnecessary private cross-module dependencies.
4. **Historical Supply → SupplyReceiving** — document canonical application-service entrypoint and lock/idempotency guarantees.
5. Run full Node regression and package installation CI on each exact PR head.
6. Re-run AST callsite audit to prove the intended private cross-module edges are reduced without new cycles or duplicate globals.

Each M2 package should be a small independent PR, merged before opening the next branch. No broad module moves or unrelated cleanup.

## 8. Release plan remains separate

These items are not closed by M1:
- A-07 runtime and retention behavioral acceptance;
- N-02 remains DEFERRED pending explicit owner decision;
- UPD-01 remains NOT VERIFIED pending targeted audit;
- GAS Runtime Acceptance;
- disposable Google Sheet User Acceptance;
- final release gate.

## 9. Guardrails

- Do not touch production RC8 or the working Google Sheet.
- No deployment, migration, restore, FIFO rebuild or production data mutation.
- No WP-3 concurrency probes without explicit authorization.
- No release/merge/deployment without the relevant CI evidence and authorization.
- Keep source implementation, Node tests, CI, GAS runtime and disposable-sheet acceptance as separate evidence levels.
