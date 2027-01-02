# RC9 M1 — Final architecture audit

**Audit base:** `c9739546e2eb942e07ee3bb545097b536bc4ca41`

## Executive result

**M1 is conditionally complete for planning purposes and may proceed to M2 targeted boundary cleanup.** This does not mean all architecture debt is fixed or that release acceptance is complete.

No production source was changed in this audit. GAS Runtime Acceptance and disposable-sheet User Acceptance remain NOT RUN.

## Evidence summary

| Area | Finding | Status |
|---|---|---|
| Production manifest | 78 modules; expected count matches | PASS |
| Parse / duplicate globals | 0 parse errors; 0 duplicate globals in audited snapshot | PASS |
| File dependency SCC | 0 production SCCs | PASS |
| Apps Script QA | 20 files mapped to runner entrypoints | PASS at source wiring level |
| Runner scripts | 14 mapped to workflow invocation | PASS at source wiring level |
| Cross-module private calls | 22 edges / 16 targets / 9 caller files / 17 file pairs classified | PASS classification |
| Dynamic dispatch | 48: 43 own-property checks, 3 array pushes, 2 hook registry dispatches | PASS classification |
| Global binding writes | 4 writes to ScriptLock depth variable | PASS classification |
| Global object mutations | 2 projection-hook registry mutations | PASS classification |
| Initializer purity | 33 conservative classifications mostly known safe constructors/inspection calls | PARTIAL analyzer precision |
| GAS Runtime Acceptance | Not run | NOT RUN |
| Disposable Sheet User Acceptance | Not run | NOT RUN |

CI evidence is commit-specific. Source/regression and branch provenance checks passed through the exact integration commit above. CI does not replace GAS runtime acceptance.

## M1 conclusions

### PackVariants — first M2 candidate

Three cross-module callers use the PackVariants internals:
- StockCore product creation calls `di3GetOrCreatePackVariant_`.
- ProductCatalog product editing calls `di3GetOrCreatePackVariant_`.
- SupplyDomain materialization calls `di3GetOrCreatePackVariants_`.

StockCore and ProductCatalog entrypoints already execute inside `di3WithLock`. SupplyDomain's supply commit path also owns ScriptLock during materialization.

PackVariants exposes:
- `di3GetOrCreatePackVariant`: public single-item facade which enters `di3WithLock`.
- `di3GetOrCreatePackVariant_`: internal helper intended for an already-held lock.
- `di3GetOrCreatePackVariants_`: batch helper accepting operation-local product and variant snapshots and appending missing rows in one write.

The lock helper is re-entrant within one synchronous Apps Script execution: nested calls reuse the existing ScriptLock and increment lock depth. Replacing private calls with public facades may therefore be safe from a lock perspective, but must be proven with focused tests. Do not remove the batch path or turn it into repeated single-item calls; that would change snapshot reuse and write batching.

Recommended M2: define a stable single/batch PackVariants application contract, state lock ownership explicitly, preserve source labels and batch semantics, add tests for nested facade use and already-held-lock use, then update callers. No correctness defect is established solely by underscore naming.

### Projection hooks

FIFO and Order Workspace registries use stable key sorting and synchronous fail-fast callback execution. PR #47 added direct tests for deterministic order, context delivery, registration validation and callback failure propagation. FIFO hooks execute before replay commit; preserve fail-fast semantics because an exception must not allow a false successful replay commit.

Order Workspace already has a public dispatcher facade. FIFO registration/dispatch remain underscore-suffixed and are the next smaller contract candidate.

### Setup and migrations

Setup-to-migration calls are intentional orchestration. Keep migration execution centralized behind setup preflight, backup and explicit confirmation. Do not expose migration helpers as general APIs merely to reduce private-call counts.

### Historical Supply and Supply Correction

Historical Supply reuses canonical SupplyReceiving behavior. Supply Correction calls within its bounded context are internal collaborations. Document ownership and preserve idempotency/lock contracts; do not broaden visibility without a second-domain caller.

## Lock and mutable state

The four global binding writes target `DI3_SCRIPT_LOCK_DEPTH_` inside RuntimeServices. Existing System Safety tests cover nested lock reuse, flush-before-release, release after callback error, acquisition failure and depth reset.

Two mutable registries are `DI3_FIFO_REPLAY_PROJECTION_HOOKS_` and `DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_`. They are intentional registries initialized without a prototype and dispatched in sorted key order. PR #47 covers ordering and fail-fast behavior. No further global-state refactor is justified in M1.

## Analyzer precision

Of 48 dispatch findings, 46 are ordinary JavaScript own-property checks or array pushes; two are projection-hook registry calls. The 33 conservative initializer classifications are largely known pure construction/inspection patterns such as `Object.freeze`, `Object.create` and `Object.keys`. Refine analyzer classifications and add unit tests in a separate tooling task; this is non-blocking technical debt for M2.

## M1 exit decision

M1 exit criteria are met for proceeding to M2:
- production inventory reconciled;
- test runner source wiring mapped;
- static dependency findings classified;
- high-risk cross-module calls classified;
- lock and projection registry behavior inspected;
- missing hook regression coverage added and merged;
- analyzer precision limitations explicitly documented.

M1 is **closed for planning purposes**, with analyzer precision retained as non-blocking technical debt. This does not mean all cross-module private calls have been eliminated.

## M2 work order

1. PackVariants contract — first priority. Define single/batch APIs and explicit lock ownership without changing behavior.
2. FIFO hook contract — define registration and dispatch facade, ordering, context and fail-fast semantics.
3. Order Workspace projection contract — confirm the existing public facade and remove only unnecessary private cross-module dependencies.
4. Historical Supply → SupplyReceiving — document canonical application-service entrypoint and lock/idempotency guarantees.
5. Run full Node regression and package installation CI on each exact PR head.
6. Re-run AST callsite audit to prove intended private cross-module edges are reduced without new cycles or duplicate globals.

Each M2 package should be a small independent PR, merged before opening the next branch. No broad module moves or unrelated cleanup.

## Release plan remains separate

- A-07 runtime and retention behavioral acceptance remain open.
- N-02 remains DEFERRED pending explicit owner decision.
- UPD-01 remains NOT VERIFIED pending targeted audit.
- GAS Runtime Acceptance remains NOT RUN.
- Disposable Sheet User Acceptance remains NOT RUN.
- Final release gate remains open.

## Guardrails

- Do not touch production RC8 or the working Google Sheet.
- No deployment, migration, restore, FIFO rebuild or production data mutation.
- No WP-3 concurrency probes without explicit authorization.
- No release/merge/deployment without relevant CI evidence and authorization.
- Keep source implementation, Node tests, CI, GAS runtime and disposable-sheet acceptance as separate evidence levels.
