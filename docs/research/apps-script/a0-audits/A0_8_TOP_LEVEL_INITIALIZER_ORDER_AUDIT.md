# A0.8 — Top-level initializer dependencies and bundle order

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected source baseline: `e29c7f09eda2bd4dada926f59ef26f2b3daa68ec`  
Status: variable-initializer dependency pass completed; no cross-file top-level initializer cycle found.

## 1. Purpose

The function-call graph contains two production strongly connected components, but that does not necessarily prevent concatenating source files into one deterministic Apps Script bundle. Function declarations can be resolved independently of declaration order; top-level variable initializers are the more immediate ordering concern.

This pass scans top-level variable initializers for references and direct calls to global symbols declared in other `.gs` files. It deliberately skips function bodies because they are deferred until invocation.

## 2. Verified results

| Metric | Result |
|---|---:|
| Top-level variable initializers | 100 |
| Cross-file initializer references | 5 |
| Distinct cross-file initializer file edges | 2 |
| Cross-file initializer direct function calls | 0 |
| Top-level initializer SCCs | 0 |

All five references are symbol references, not direct function calls. They produce two ordering constraints:

| Initializing file | Required declaration file | Variable | Dependency |
|---|---|---|---|
| `29_DI3_SettingsRepository.gs` | `00_DI3_AppConfig.gs` | `DI3_SETTINGS_DEFAULT_TIME_ZONE` | `DI3_APP_CONFIG` |
| `36_DI3_SupplyFullEdit.gs` | `11_DI3_SupplyDomain.gs` | `DI3_SUPPLY_FULL_EDIT_ALLOWED_STATUSES` | `DI3_SUPPLY_STATUS` (4 property references) |

Source evidence:
- `29_DI3_SettingsRepository.gs:3` initializes `DI3_SETTINGS_DEFAULT_TIME_ZONE = DI3_APP_CONFIG.TIME_ZONE`.
- `36_DI3_SupplyFullEdit.gs:10–13` initializes the allowed status array from `DI3_SUPPLY_STATUS.CREATED/SENT/AWAITING/RECEIVED`.

No cycle exists in this top-level initializer graph.

## 3. Implications for the deterministic builder

1. **Keep the two dependencies explicit.** `00_DI3_AppConfig.gs` must precede `29_DI3_SettingsRepository.gs`; `11_DI3_SupplyDomain.gs` must precede `36_DI3_SupplyFullEdit.gs`.
2. **Do not derive the bundle order from alphabetical names alone.** The current flat names happen to put both dependencies first, but a nested modular source tree must preserve declared initializer dependencies.
3. **Function-call SCCs do not automatically block concatenation.** The 27-file production SCC is a runtime dependency/coupling problem, not a top-level initializer-order cycle. A deterministic single bundle can still be emitted if top-level initialization dependencies are honored and no unsafe side-effect execution is introduced.
4. **Do not eagerly execute application entrypoints during bundling.** The current scan found no direct cross-file function call inside a variable initializer, but it does not prove that every top-level expression statement or class static initializer is side-effect-free.
5. **Keep a compatibility manifest during migration.** Until source modules are decomposed, combine an explicit legacy-compatible order with these initializer edges. Do not make function-call SCCs a hard build failure while the source remains in its current mixed-file state.

## 4. Limitations

This pass analyzes top-level variable initializers only:
- it does not yet inventory all top-level expression statements;
- it does not model class static fields or `static { }` blocks;
- it skips function-expression/arrow bodies as deferred code;
- it does not resolve references through computed properties, aliases, or dynamic evaluation;
- it does not establish Apps Script's actual runtime evaluation behavior across separate files.

Therefore, the result is a verified minimum set of cross-file initializer constraints, not a proof that all top-level initialization is side-effect-free.

## 5. A0.9 follow-up checklist

- [x] Inventory top-level variable initializers.
- [x] Resolve cross-file global symbol references in initializers.
- [x] Detect top-level initializer SCCs (none found).
- [x] Record explicit source-order constraints for the two cross-file references.
- [ ] Scan top-level expression statements and class static initialization.
- [ ] Add a deterministic builder test that verifies these dependencies are respected.
- [ ] Validate bundle initialization on a disposable Apps Script project.
- [ ] Keep runtime setup/migration functions out of eager top-level initialization.

## 6. CI and safety

The AST analyzer tests, syntax checks, and existing Node regression suites passed on [GitHub Actions run 46516307305](https://github.com/brusvv/dots_inventory-/actions/runs/46516307305). The `apps-script-ast-audit` artifact includes all top-level initializer references and file edges.

This was a static repository audit. No Google Sheet, deployed Apps Script project, schema, FIFO ledger, or inventory data was accessed or changed.
