# M1 — AST dependency audit at current RC9 candidate HEAD

**Audit date:** 2027-01-01  
**Repository:** `brusvv/dots_inventory-`  
**Candidate branch audited:** `fix/a12b-dashboard-commission-payer-rc9`  
**Exact candidate HEAD:** `e092ac2634076162d4d064ef8987889dc7b9fe3f`  
**Artifact:** GitHub Actions `apps-script-ast-audit`, run `53111021997`, artifact `18389559821`  
**Artifact SHA-256:** `a5b5f0d1d575e67415a01d6a2c6f3bc164a01df3a03567f69fff1e2b7108aea3`  
**Analyzer:** `tools/research/analyze_apps_script_ast.js`, format `dots-inventory-apps-script-ast-audit/v3`

## 1. Scope and confidence

This report records the machine-generated AST inventory from the exact candidate HEAD above. The analyzer covered 77 production Apps Script files. It did not include QA or runtime probe source files in this artifact (their counts are separately reconciled in the current-tree report).

The report is structural evidence, not a complete semantic proof. Dynamic member dispatch, reflection, indirect callbacks, Apps Script runtime behavior, side-effect meaning and actual execution order still require targeted manual review. Do not treat this report as an automatic module-move plan.

## 2. Inventory and graph totals

| Metric | Result |
|---|---:|
| Production source files | 77 |
| Top-level symbols / unique global names | 1,095 |
| Function declarations | 991 |
| Duplicate global names | 0 |
| Direct function-call edges | 3,268 |
| Cross-file call edges | 1,968 |
| File dependency edges | 378 |
| Cross-module private call edges | 23 |
| Private helper targets | 17 |
| Caller files containing private cross-module calls | 9 |
| Distinct private-call file pairs | 18 |
| Callback references | 90 |
| Resolved callback references | 90 |
| Parse errors | 0 |
| Dynamic-dispatch sites | 48 |
| Operation registry handlers | 7, all resolved |
| HtmlService RPC methods | 2, both resolved |
| Top-level variable initializers | 104 |
| Top-level executable initializers | 0 |
| Top-level initializer cycles | 0 |
| Strongly connected production file components | 1 |

The 14 names in the analyzer's `unresolvedDirectCalls` summary are not automatically unresolved project functions: this bucket includes built-ins, standard APIs, local callback/parameter names and dynamic targets. It must not be interpreted as 14 missing functions. The listed names include `String`, `Number`, `isNaN`, `Boolean`, `encodeURIComponent`, `assign`, `build`, `callback`, `readHistory`, `verifyHistoryId`, `ensureEvent`, `predicate`, `handler` and `makeId`. Each needs classification before any defect is filed.

## 3. Confirmed production dependency cycle

The analyzer reports one strongly connected component containing four files:

- `src/apps_script/11_DI3_SupplyDomain.gs`
- `src/apps_script/12_DI3_SupplyReceiving.gs`
- `src/apps_script/14_DI3_SupplyFormLifecycle.gs`
- `src/apps_script/36_DI3_SupplyFullEdit.gs`

Representative cycle:
`11_DI3_SupplyDomain.gs → 36_DI3_SupplyFullEdit.gs → 11_DI3_SupplyDomain.gs`

This is a confirmed static file-level cycle in the analyzer's direct-call graph. It is the first M1 blocker for a safe physical split of the supply modules. Before moving files, classify the actual call paths and determine whether the cycle can be broken through a narrow public contract, extracted shared policy/projection module or orchestration boundary. Do not introduce compatibility aliases merely to make the graph look acyclic.

## 4. Cross-module private calls

The 23 edges target 17 underscore-suffixed private helpers. Important clusters include:

- Setup orchestration calling schema/money/FIFO/settings initialization helpers in other modules.
- Stock/product/supply workflows calling pack-variant helpers.
- Supply domain calling the supply full-edit projection assertion.
- Historical supply calling the receiving worker.
- FIFO rebuild calling projection hooks.
- Supply correction operation calling execution-core and pack-variant projection helpers.

The setup cluster deserves separate treatment: some private calls are initialization/migration orchestration, not ordinary domain coupling. Their order and idempotency must be preserved. The historical-supply → receiving worker edge is especially sensitive because it crosses a write workflow and must retain locking, validation and recovery semantics.

## 5. Callbacks and dynamic dispatch

- 88 menu-handler references and 2 trigger-handler references were statically resolved.
- Both HtmlService RPC method names were resolved.
- All 7 operation registry handlers were resolved.
- 48 dynamic-dispatch sites remain outside ordinary direct-call resolution. This includes property/method-based dispatch and callback-style indirection; it is not equivalent to 48 defects.

Before a move, the relevant dispatch sites must be mapped to their actual target registries and runtime contracts, particularly operation execution, menu handlers, trigger lifecycle and projection hooks.

## 6. Global state and initialization

The analyzer found 1,095 unique global names and no duplicate global names. It reported four direct global-binding writes to `DI3_SCRIPT_LOCK_DEPTH_` in `00_DI3_RuntimeServices.gs`, plus two global-object member mutations that register FIFO and order projection hooks.

There are 104 top-level variable initializers and zero top-level executable initializers. The analyzer flags 33 initializers as side-effectful because they invoke calls such as `Object.freeze`, `Object.create` or `Object.keys`; manual inspection is required before interpreting this as external I/O or runtime mutation. No top-level initializer cycle was found.

## 7. Runtime/service and spreadsheet coupling indicators

| Metric | Count |
|---|---:|
| Declared schema tables | 28 |
| Table helper calls | 476 |
| Sheet lookups | 121 |
| `getRange` calls | 1,016 |
| Sheet read/write/format method calls | 1,498 |
| Read calls | 522 |
| Write or format calls | 976 |
| Service calls | 226 |
| Resolved sheet-range bindings | 260 |
| Resolved range operations | 244 |

These are AST call-site counts, not unique business operations or runtime call frequencies. They indicate that repository and SpreadsheetApp coupling is broad and should be considered when choosing domain/infrastructure boundaries.

## 8. QA runner inventory

The AST artifact identified 14 Node runners and 20 explicit source-file lists, with no dynamic directory scans and no runner parse errors. This means runner coverage is based on explicit load lists. Any module move must update every affected runner list and package/manifest reference; a passing runner that does not load a moved module is not meaningful coverage for that module.

## 9. M1 status and required next work

**M1 remains PARTIAL.** The current AST artifact closes the mechanical inventory refresh, but not the complete semantic audit.

- [x] Exact-HEAD production AST inventory captured.
- [x] Duplicate globals and parse errors checked.
- [x] Callback, operation registry and HtmlService RPC targets checked.
- [x] Production file dependency graph refreshed.
- [x] Four-file supply SCC identified.
- [ ] Manually classify all 23 private cross-module call edges and assign owners/contracts.
- [ ] Trace all 48 dynamic-dispatch sites to concrete registries/targets.
- [ ] Review the two global hook registries and their registration/execution ordering.
- [ ] Classify the 33 call-bearing initializers as pure construction versus observable side effects.
- [ ] Map all 14 runner explicit source lists to production modules and QA coverage.
- [ ] Reconcile the 378 dependency edges with the existing M2 boundary proposal and current folder layout.
- [ ] Review the supply SCC and approve a safe cycle-breaking design before moving any supply module.
- [ ] Produce the reviewed module ownership and move matrix.

## 10. Safety

This audit used the GitHub Actions artifact and read-only source inspection. No production source, Google Sheet, Drive backup, deployment, migration, restore or FIFO rebuild was changed or executed.
