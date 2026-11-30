# A0.2 — Global state, dynamic dispatch and test-runner audit

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected source baseline: `25dbddb22b02e1f5e091f1da103cf7b0e88b4f0d`  
Inspected tree: `8a94b3195359900f943a35d7c81a52cf795e22fd`  
Status: static A0.2 pass completed; runtime trigger installation and actual Apps Script deployment state remain unverified.

## 1. Scope and method

**Source-role correction:** the original A0.2 parser run treated all 36 non-test files as application source. A0.9 reclassified `47_DI3_GitHubInstallLifecycleProbe.gs` as a runtime probe. The underlying 48-file parse and write counts are unchanged; role-specific counts below apply the corrected 35/12/1 split.

This pass extends the TypeScript Compiler API audit to cover:
- top-level mutable bindings and assignment/update expressions;
- lexical shadowing, to avoid counting local variables as global writes;
- computed calls and `.call/.apply/.bind` dispatch sites;
- property calls whose receiver is a global symbol;
- operation-handler registry object literals;
- `google.script.run` calls embedded in inline `HtmlService` templates;
- all 11 Node test runners under `tools/run_*.js`.

The parser reads source; it does not execute Apps Script. Runner analysis is static inspection of source-loading code. It does not assert which installable triggers exist in a live Apps Script project.

## 2. Global state and writes

Source roles are 35 application candidates, 12 test modules, and one runtime acceptance probe (`47_DI3_GitHubInstallLifecycleProbe.gs`); see [A0.9](./A0_9_SOURCE_ROLE_AND_PACKAGE_INCLUSION_AUDIT.md).

### 2.1 Verified counts

| Metric | Result |
|---|---:|
| Top-level symbols | 758 |
| Unique global names | 758 |
| Duplicate global names | 0 |
| Top-level mutable bindings (`var`, `let`, function-expression bindings) | 100 |
| Mutable bindings declared in application files | 99 |
| Mutable bindings declared in test files | 0 |
| Mutable bindings declared in runtime probe | 1 |
| Global binding writes found | 345 |
| Writes in application files | 4 |
| Writes in test files | 341 |
| Writes in runtime probe | 0 |
| Global-object member assignment/update expressions found | 0 |

The 341 writes in test files are not production runtime mutations. The single mutable binding in the D-09 probe is a revision constant declared with `var`; the probe does not reassign it. The test suites deliberately replace or stub global functions in the shared VM context. The 4 application writes all target one binding: `DI3_SCRIPT_LOCK_DEPTH_`.

### 2.2 The one mutable application global

`DI3_SCRIPT_LOCK_DEPTH_` is declared in `00_DI3_SchemaRegistry.gs` and used by `di3WithLock_(callback)`:
- when the depth is already positive, the nested call increments the depth, invokes the callback, then decrements it in `finally`;
- the outermost call acquires `LockService.getScriptLock()`;
- after acquiring the lock it sets the depth to 1;
- in the outer `finally`, it resets the depth to 0 and releases the ScriptLock.

The code comment explains that ScriptLock itself is not reentrant and that the depth counter allows nested synchronous service calls to reuse the lock already held by the current execution.

**Architecture implication:** do not move or replace this counter casually. Any lock-adapter extraction must preserve nested-call semantics, exception cleanup, flush-before-release behavior, and the guarantee that the counter returns to zero. The AST report identifies the mutable binding; the source inspection establishes its role.

### 2.3 Limitations

The zero count for global-object member assignments means no matching assignment/update forms were found by this pass. It does not prove that global objects are never mutated through method calls, aliases, reflection, or service APIs. The 100 mutable declarations are syntactically mutable bindings; they are not evidence that all 100 are reassigned at runtime.

The analyzer uses conservative function-scope name collection to exclude locally shadowed identifiers. Complex block-scoped shadowing, destructuring edge cases, aliasing, and reflection still require review before using the output as an automated rename or extraction manifest.

## 3. Dynamic dispatch and service/member calls

The AST pass found:
- 30 dynamic-dispatch sites, including computed calls and function `.call/.apply/.bind` forms;
- 209 calls through property access where the receiver resolves to a top-level global symbol;
- 0 parser errors in the 48 Apps Script source files.

The 30 dynamic-dispatch sites classify as 26 `.call` and 4 `.apply`; this pass found no computed-call, `eval`, or `Function` site in the inspected source snapshot. The 209 global-receiver member calls are largely property methods on global constants/objects such as `DI3_TABLE_SCHEMAS`, `DI3_CORE_TABLE_NAMES`, and `DI3_ORDER_ALLOWED_TRANSITIONS`, not 209 additional cross-file function dependencies.

These are audit signals, not 239 unresolved application dependencies. Direct identifier-call edges remain the separately reported 2,791 total / 1,743 cross-file edges.

Do not infer that the absence of a direct identifier edge means a dependency does not exist. Property calls, computed names, and callbacks passed through variables need separate treatment.

## 4. Dynamic registries and browser-to-server calls

### 4.1 Operation handler registry

The analyzer inspected `di3GetOperationHandlerRegistry_()` in `27_DI3_OperationExecutor.gs`. All six operation keys resolve to declared global handlers:

| Operation type | Handler | Resolution |
|---|---|---|
| `MANUAL_STOCK_MOVEMENT` | `di3ApplyManualStockOperation_` | Resolved |
| `SUPPLY_RECEIVE` | `di3ApplySupplyReceiptOperation_` | Resolved |
| `SUPPLY_DOCUMENT_EDIT` | `di3ApplySupplyDocumentEditOperation_` | Resolved |
| `ORDER_DISPATCH` | `di3ApplyOrderDispatchOperation_` | Resolved |
| `ORDER_RETURN` | `di3ApplyOrderReturnOperation_` | Resolved |
| `ORDER_CREATE` | `di3ApplyOrderCreateOperation_` | Resolved |

This is a critical extraction seam: the registry is the dispatch boundary between the generic operation executor and domain-specific handlers. Preserve operation keys and handler behavior as stable contracts during modularization.

### 4.2 HtmlService RPCs

The only embedded `google.script.run` RPCs found in the inspected inline HTML templates are in `32_DI3_BackupRestore.gs`:
- `di3GetSpreadsheetBackupsForRestoreDialog`
- `di3RestoreSpreadsheetBackupFromDialog`

Both resolve to declared global functions. They are browser-to-server entrypoints and must remain callable after any module/file restructuring. This pass found no separate `.html` files in the repository tree; the inspected dialog HTML is embedded in the `.gs` source.

### 4.3 Menu and trigger callbacks

The earlier AST pass found 83 supported menu/trigger/conventional callback references and no unresolved names. Supported patterns include menu `addItem`, trigger `newTrigger` / `setHandlerFunction`, and conventional trigger names. This is not a claim that every possible dialog callback or dynamically constructed handler has been discovered.

## 5. Test-runner loading audit

Eleven `tools/run_*.js` runners were inspected. Nine use explicit source lists or literal source arrays; two enumerate the entire flat `src/apps_script` directory. The lists below were checked against the runner source, not inferred from test names.

| Runner | Source-loading behavior | Important caveat |
|---|---|---|
| `run_catalog_order_ux_tests.js` | 5 explicit modules | Includes its UX test module |
| `run_core_domain_tests.js` | Reads all 48 `.gs` files in `src/apps_script`, sorted | Loads production and test files into one shared VM context |
| `run_fifo_replay_tests.js` | 7 explicit modules | Includes `09_DI3_StockCoreTests.gs` |
| `run_finance_schema_tests.js` | 3 explicit modules | Includes finance schema tests |
| `run_github_deployment_manager_tests.js` | Loads 4 deployment modules in a loop and separately loads `00_DI3_GitHubStartup.gs` | Other `.gs` literals in this large runner include manifest/test fixtures; they are not all source files loaded by the runner |
| `run_historical_supply_batch_import_tests.js` | 2 files from `staging/historical-supply-batch-import` | Staging code, not the production `src/apps_script` tree |
| `run_historical_supply_tests.js` | Reads all 48 `.gs` files in `src/apps_script`, sorted | Also loads production and test files into one shared VM context |
| `run_order_domain_tests.js` | 8 explicit modules | Includes order tests |
| `run_supply_workspace_ux_tests.js` | 8 explicit modules | Includes supply workspace tests |
| `run_system_safety_ux_tests.js` | 21 explicit files | Includes `runtime/probes/active/DI3_C06_LOCK_CONTENTION_PROBE.gs` as source in the VM |
| `run_warehouse_dashboard_tests.js` | 4 explicit modules assembled with `path.join` | Path-join entries must be included when generating a source manifest |

### 5.1 Consequences for modularization

1. **The two directory-scanning runners are not recursive.** They call `fs.readdirSync(sourceDir)` on `src/apps_script` and select `.gs` files from that one directory. Moving source into nested folders without changing these runners will silently omit nested modules.
2. **The static runners encode paths and load order.** A nested source layout will break hard-coded `src/apps_script/<file>.gs` paths unless the runners move to a shared loader or generated manifest.
3. **The deployment-manager runner is not just a simple source list.** It loads four deployment modules plus the startup module, while also containing manifest fixtures with `.gs` names. A future source-manifest generator must distinguish loaded modules from fixture data.
4. **Tests share global state with production source.** The 341 test-file global writes are evidence of test stubbing/overrides. Moving tests out of the production tree is necessary, but test isolation must preserve the ability to replace dependencies intentionally.
5. **The system-safety runner loads a runtime probe file.** It loads `DI3_C06_LOCK_CONTENTION_PROBE.gs` into its VM context. The runner's test entrypoint is `di3RunSystemSafetyUxUnitTests()`; this static finding does not mean the two-execution C06 probe was invoked against a live spreadsheet.
6. **The historical batch runner is a separate staging surface.** Its two files should not be pulled into the normal production Apps Script bundle merely because CI validates them.

### 5.2 Existing build/check behavior

- `tools/check_syntax.sh` uses recursive `find` over `src/apps_script`, `runtime/probes`, and `staging`; it is already compatible with nested source directories for syntax checking.
- `.github/workflows/package-installation.yml` currently copies `src/apps_script/*.gs` into the installation package. That glob is root-only and will omit nested modules.
- The two directory-scanning test runners are also root-only. These three paths must be addressed before nested modular source is introduced.

## 6. Refactor constraints derived from A0.2

- Preserve `DI3_SCRIPT_LOCK_DEPTH_` semantics or replace them with an explicitly designed per-execution lock context; do not casually reset or localize it without regression coverage.
- Keep the six operation types and handler mapping stable while extracting the operation registry and handlers.
- Preserve the two backup-dialog RPC function names as public server entrypoints.
- Build a generated test/source manifest or a shared recursive loader before moving `.gs` modules into nested directories.
- Keep staging imports and runtime probes out of the production deployment artifact, even when test runners load them.
- Separate test modules from the production source bundle; the current full-tree runners rely on shared global context and intentional stubbing.
- Treat dynamic-dispatch and member-call findings as review queues, not automatic dependency edges.

## 7. A0.3 continuation

The static table/range/service inventory is recorded separately in [A0.3](./A0_3_SPREADSHEET_ACCESS_AND_STORAGE_AUDIT.md); the first local alias trace is recorded in [A0.4](./A0_4_SHEET_RANGE_ALIAS_AUDIT.md). Remaining work is branch-sensitive and interprocedural dataflow.

## 8. A0.4 follow-up checklist

- [x] Inventory mutable global declarations and direct global binding writes.
- [x] Exclude locally shadowed names from the global-write count.
- [x] Inspect operation handler registry values.
- [x] Inspect embedded `google.script.run` server calls.
- [x] Inspect all 11 `tools/run_*.js` test runners.
- [x] Identify the non-recursive test/build paths that would break on nested source.
- [x] Classify the 30 dynamic-dispatch sites by actual target and safety impact; see [A0.5](./A0_5_DYNAMIC_DISPATCH_CLASSIFICATION.md).
- [x] Inventory schema tables, sheet lookups, ranges, sheet methods, and direct service calls (A0.3).
- [ ] Complete per-use-case table/range mapping with branch-sensitive and interprocedural dataflow.
- [ ] Convert runner file lists into a versioned/generated manifest and verify the loaded source set.
- [ ] Add production-vs-test dependency graph separation and architecture-layer checks.
- [ ] Verify installed triggers and HtmlService callbacks against a disposable Apps Script project.

## 9. Safety boundary

This pass did not:
- edit production `.gs` application modules;
- run setup, schema migration, FIFO rebuild, or stock mutation;
- connect to or change a live Google Sheet or deployed Apps Script project;
- execute the C06 two-execution probe;
- modify or replace the existing Supply Correction port/retirement plan.

The complete quality-gate run for this baseline passed: [GitHub Actions run 46512497455](https://github.com/brusvv/dots_inventory-/actions/runs/46512497455). Its `apps-script-ast-audit` artifact contains the machine-readable symbol, write, dispatch, callback, and runner report.

CI ran the existing Node test suites and generated the AST report. CI success does not replace runtime acceptance in a disposable Google Sheets / Apps Script copy.
