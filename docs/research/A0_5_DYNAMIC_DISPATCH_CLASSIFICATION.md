# A0.5 — Dynamic invocation and dispatch classification

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected source baseline: `6bc72a80b5648125e703779071433ac5904b3cec`  
Status: all 30 AST-detected `.call/.apply` sites classified; no unresolved computed-call, `eval`, or `Function` invocation site was found in the inspected source snapshot.

## 1. Scope

A0.2 identified 30 dynamic-dispatch-shaped expressions. This pass records the actual target expression and classifies each site rather than treating every `.call` or `.apply` as an arbitrary callback dispatch.

## 2. Result

| Pattern | Count | Interpretation |
|---|---:|---|
| `Object.prototype.hasOwnProperty.call(...)` | 26 | Standard own-property checks; not application handler dispatch |
| `Array.prototype.push.apply(...)` / array `.push.apply(...)` | 3 | Collection concatenation |
| `stores[table].push.apply(...)` in a test file | 1 | Test-fixture collection operation |
| Computed function calls | 0 | None found |
| `eval` calls | 0 | None found |
| `Function` constructor calls | 0 | None found |

The 30 sites are therefore not evidence of an unresolved runtime plugin/handler dispatcher. The only computed receiver in this group is `stores[table].push.apply(...)` in `09_DI3_StockCoreTests.gs`, which is test-only.

## 3. Source locations

### 3.1 Own-property checks

All 26 `.call` sites target `Object.prototype.hasOwnProperty`:

- `00_DI3_SchemaRegistry.gs`: lines 626, 697, 707
- `02_DI3_ProductsRepository.gs`: lines 20, 23
- `07_DI3_StockCore.gs`: lines 216, 1033
- `15_DI3_OrderDomain.gs`: line 97
- `16_DI3_OrderWorkflow.gs`: line 303
- `24_DI3_IncrementalFifo.gs`: lines 45, 196, 208, 238, 330, 356, 760, 784, 1111, 1435, 1450, 1455, 1750
- `09_DI3_StockCoreTests.gs`: lines 472, 999, 1000, 1001

These are ordinary own-property membership checks and do not require a separate dynamic-dispatch abstraction.

### 3.2 Array push/apply sites

- `07_DI3_StockCore.gs:398` — `Array.prototype.push.apply` collection operation.
- `24_DI3_IncrementalFifo.gs:1489` — `stateRowsToWrite.push.apply` collection operation.
- `43_DI3_GitHubDeploymentManager.gs:172` — `Array.prototype.push.apply` collection operation.
- `09_DI3_StockCoreTests.gs:474` — `stores[table].push.apply` in a test fixture.

The test-only computed receiver should remain confined to the test harness.

## 4. Other dispatch surfaces already verified

The dynamic-call classification complements the other A0 findings:
- 6 operation registry entries all resolve to declared handler functions;
- 2 inline HtmlService `google.script.run` methods both resolve to declared server functions;
- 83 supported menu/trigger/conventional callback references have no unresolved names;
- no parser errors were reported for the 48 Apps Script source files.

The remaining 11 unresolved direct-call names are not evidence of missing handlers. They are primarily JavaScript built-ins (`String`, `Number`, `isNaN`, `encodeURIComponent`, `Boolean`) and local/contextual names such as `callback`, `assign`, `build`, `fn`, `predicate`, and `handler`.

## 5. Architecture conclusion

No separate dynamic function-dispatch framework is justified by these 30 sites. Preserve:
- the existing explicit operation handler registry and its six operation keys;
- public Apps Script entrypoints;
- the two backup-dialog RPC names;
- the standard own-property and array collection idioms as ordinary utility code.

The remaining dispatch work is not to build a generic resolver. It is to preserve the known registries and browser/server entrypoints while moving them behind explicit application/presentation adapters.

## 6. A0.6 follow-up checklist

- [x] Record exact `.call/.apply` target expressions.
- [x] Classify all 30 sites by purpose and source file.
- [x] Confirm no computed-call, `eval`, or `Function` site in this source snapshot.
- [x] Cross-check the operation registry, menu/trigger callbacks, and HtmlService RPCs.
- [x] Build production-only dependency graph and separate test-only edges; see [A0.6](./A0_6_PRODUCTION_DEPENDENCY_CYCLES.md).
- [ ] Detect file/module cycles and forbidden layer dependencies.
- [ ] Turn test-runner loading sets into a generated/validated source manifest.
- [ ] Use the combined A0 evidence to finalize A1 builder constraints.

## 7. CI and safety

The AST analyzer, its unit tests, syntax checks, and existing Node regression suites passed on [GitHub Actions run 46514500684](https://github.com/brusvv/dots_inventory-/actions/runs/46514500684). The `apps-script-ast-audit` artifact contains the exact dynamic-dispatch locations and target expressions.

This was a static repository audit. No Google Sheet, deployed Apps Script project, inventory data, or runtime probe was changed or executed.
