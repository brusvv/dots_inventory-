# RC9 M2-D — AST Analyzer Precision Audit

**Audit date:** 2027-01-02  
**Repository:** `brusvv/dots_inventory-`  
**Exact analyzed head:** `a49e963b9ccb4bd1573193b3d7f27c0cda2f3393`  
**Workflow:** Apps Script Quality Gates run `53213823000` — PASS  
**Branch provenance:** run `53213822982` — PASS  
**AST artifact:** `18431146460`  
**Scope:** analyzer/tooling precision and regression fixtures; production-source findings are recorded separately.

## 1. M2-D disposition

**M2-D: COMPLETE for the scoped analyzer precision work.**

The analyzer now:
1. recognizes the observed standard global call names `String`, `Number`, `Boolean`, `Error`, `isNaN` and `encodeURIComponent`;
2. resolves local callback parameters, local function declarations, function-valued local variables and function-valued aliases supplied through property/element access or fallback expressions;
3. preserves unresolved findings for non-callable local bindings and unknown calls;
4. respects local shadowing of standard global names;
5. treats reviewed static `Object.create`, `Object.freeze` and `Object.keys` wrappers as non-side-effectful while continuing to inspect nested arguments;
6. adds an additive `classification` field to dynamic-dispatch findings.

The existing report format identifier remains unchanged; the new classification is additive.

## 2. Regression fixtures

New fixtures cover:
- standard built-in global calls;
- local callback parameters and function-valued local declarations;
- property/element-access aliases and `||` fallback function bindings;
- non-callable local variables remaining unresolved;
- lexical block scope;
- local shadowing of a standard global;
- known own-property checks, array-push dispatch, FIFO/Order projection-hook registries, the operation-handler registry and dependency-injected callbacks;
- reviewed pure static initializer wrappers and nested side-effect detection.

## 3. Exact-head AST results

| Metric | Result |
|---|---:|
| Production source files | 78 |
| Unique global names | 1,104 |
| Duplicate global names | 0 |
| Parse errors | 0 |
| Unresolved direct-call names | 0 |
| Top-level initializers conservatively classified as side-effectful | 0 |
| Top-level initializer cycles | 0 |
| Dynamic-dispatch sites | 52 |
| Cross-module private call edges | 15 |
| Production file dependency SCCs | **1** |

Dynamic-dispatch classifications:
- 43 own-property checks;
- 3 array-push method dispatches;
- 2 projection-hook registry dispatches;
- 1 operation-handler registry dispatch;
- 3 dependency-injected callback invocations.

The prior M2-A repeat audit was based on commit `6fa83900f0313af35fa48f5cfe64749465ce18bd` and reported zero production SCCs. The newer exact-head audit identifies one cycle introduced after that snapshot; the historical M2-A report is not rewritten.

## 4. Production architecture finding — tracked separately

The single SCC is:

`src/apps_script/15_DI3_OrderDomain.gs → src/apps_script/16_DI3_OrderWorkflow.gs → src/apps_script/15_DI3_OrderDomain.gs`

Verified cause:
- OrderDomain's `di3ApplyOrderCreateOperation_` calls `di3EnsureOrderStatusHistory` in OrderWorkflow.
- OrderWorkflow already calls OrderDomain order APIs.
- PR #56 introduced the reverse call by routing order creation history through a facade that was placed in Workflow.

This is a real production dependency cycle, not an analyzer false positive. It is not part of the analyzer code change in PR #62.

**Remediation PR:** [#63 — resolve status-history ownership cycle](https://github.com/brusvv/dots_inventory-/pull/63). It moves idempotent order status-history persistence to OrderDomain and changes Workflow to call the public Domain facade. PR #63 is merged. The status-history helper now belongs to OrderDomain and Workflow calls its public facade; the integrated combined AST reports 0 production SCCs.

## 5. CI evidence

At exact head `a49e963b9ccb4bd1573193b3d7f27c0cda2f3393`:
- Apps Script Quality Gates run `53213823000`: completed SUCCESS. Analyzer tests, AST build/artifact, bundle build and all remaining regression steps passed.
- Branch Provenance run `53213822982`: completed SUCCESS.
- AST artifact `18431146460`: 52 dynamic-dispatch sites, including the operation handler registry and three dependency-injected callbacks.

PR #63 source-remediation evidence: head `6fab71499465babc178c0eafa5d2653ac0a78917`; Quality Gates run `53212130093` PASS; Branch Provenance run `53212130142` PASS; AST artifact `18430477638` reports 0 production SCCs.

This evidence is tooling/Node/CI evidence only. It is not GAS Runtime Acceptance or disposable-sheet User Acceptance.

## 6. Next M2 steps

- M2-D analyzer precision: **COMPLETE** for this scoped work.
- M2-E final architecture audit: **COMPLETE on combined validation head `586c7676fee3ecea4d371e41bec6b4f0eac91018`**. PR #61–#65 are merged; combined M2-E is integrated at target HEAD `b2f20833013e891ed2548339e606119d1b3c583b`.
- M3 bounded module decomposition: **BLOCKED** until M2-E is complete.
- WP-3 live concurrency probe and all GAS runtime scenarios remain separate and NOT RUN unless separately authorized.

No production data, live spreadsheet, Drive backup, restore, migration, FIFO rebuild or deployment was performed by this analyzer audit.
