# A0.6 — Production dependency graph and strongly connected components

Date: 2026-11-30  
Repository: `brusvv/dots_inventory-`  
Branch: `dev`  
Inspected source baseline: `6e7b2f5cbf9d64f17a75199ff8a583210839ef3f`  
Status: direct identifier-call graph split by application/test source; production strongly connected components and representative shortest cycles identified.

## 1. Scope and graph semantics

**Source-role correction:** the original A0.6 graph run counted the D-09 probe among 36 non-test files. A0.9 reclassifies it separately as a probe, yielding 35 application candidates / 12 tests / 1 probe. The probe has no direct cross-file function-call edge, so the 222 application file-pair edges and both SCC memberships are unchanged.

This pass builds a file-level graph from the AST-resolved direct identifier-call edges:
- nodes are `.gs` source files;
- an edge `A -> B` exists when a function in file A directly calls a global function declared in file B;
- test files are separated from application files;
- strongly connected components (SCCs) are calculated on the application-only graph.

The graph does not yet include all property/member calls, computed dispatch, dynamic callbacks, menu/trigger string references, or interprocedural alias resolution. An SCC means every node in that component is reachable from every other node through directed paths. It does **not** mean every listed file directly calls every other file.

## 2. Verified graph counts

| Metric | Result |
|---|---:|
| Application source files | 35 |
| Test source files | 12 |
| Runtime probe source files | 1 |
| Production file-pair dependency edges | 222 |
| Test → application file-pair edges | 26 |
| Application → test file-pair edges | 0 |
| Test → test file-pair edges | 0 |
| Production SCCs with more than one file | 2 |

The absence of application-to-test and application-to-probe edges is a useful boundary result: direct application calls do not resolve to functions declared in the 12 test files. The 26 test-to-application edges are expected test dependencies. The D-09 probe has no direct application/test dependency edge in this graph.

## 3. Production strongly connected components

### SCC 1 — 27 application files

The following files belong to one strongly connected component:

- `00_DI3_AppConfig.gs`
- `00_DI3_SchemaRegistry.gs`
- `02_DI3_ProductsRepository.gs`
- `03_DI3_PackVariants.gs`
- `07_DI3_StockCore.gs`
- `08_DI3_WarehouseManager.gs`
- `10_DI3_ProductCatalog.gs`
- `11_DI3_SupplyDomain.gs`
- `12_DI3_SupplyReceiving.gs`
- `15_DI3_OrderDomain.gs`
- `16_DI3_OrderWorkflow.gs`
- `17_DI3_OrderWorkspace.gs`
- `19_DI3_WarehouseViews.gs`
- `20_DI3_FifoHistoryWorkspace.gs`
- `21_DI3_ReleaseDiagnostics.gs`
- `22_DI3_MenuAndFilterUtils.gs`
- `23_DI3_PeriodGuard.gs`
- `24_DI3_IncrementalFifo.gs`
- `26_DI3_EventDispatcher.gs`
- `27_DI3_OperationExecutor.gs`
- `28_DI3_InstallationPreflight.gs`
- `29_DI3_SettingsRepository.gs`
- `30_DI3_MoneyCore.gs`
- `31_DI3_FinanceDashboard.gs`
- `32_DI3_BackupRestore.gs`
- `33_DI3_SchemaVersioning.gs`
- `36_DI3_SupplyFullEdit.gs`

The shortest representative cycle found inside this component is:

`00_DI3_AppConfig.gs -> 00_DI3_SchemaRegistry.gs -> 00_DI3_AppConfig.gs`

Evidence:
- `00_DI3_AppConfig.gs` calls `di3GetSpreadsheet_()` in its timezone preflight/reporting path (lines 75 and 95); the function is declared in `00_DI3_SchemaRegistry.gs`.
- `00_DI3_SchemaRegistry.gs` calls `di3GetConfiguredTimeZone_()` from its effective date/time helpers (lines 856 and 870); the function is declared in `00_DI3_AppConfig.gs`.

This is a concrete two-file cycle at the foundation layer. It should be addressed before extracting other modules because both files are intended to be low-level dependencies.

A second high-risk coupling point is `di3EnsureCoreFoundationSchemas_()` in SchemaRegistry. It directly invokes schema-upgrade functions owned by other modules, including order settlement and stock-lot/allocation upgrades. This makes the schema registry a migration orchestrator as well as a schema/storage module. Domain-owned migrations should be invoked by an explicit setup/migration coordinator rather than making the generic registry depend on every domain module.

Other high-frequency internal edges reinforce the broad coupling:
- `24_DI3_IncrementalFifo.gs -> 00_DI3_SchemaRegistry.gs`: 75 direct call sites;
- `17_DI3_OrderWorkspace.gs -> 00_DI3_SchemaRegistry.gs`: 57;
- `36_DI3_SupplyFullEdit.gs -> 11_DI3_SupplyDomain.gs`: 51;
- `12_DI3_SupplyReceiving.gs -> 00_DI3_SchemaRegistry.gs`: 46;
- `10_DI3_ProductCatalog.gs -> 00_DI3_SchemaRegistry.gs`: 42;
- `11_DI3_SupplyDomain.gs -> 00_DI3_SchemaRegistry.gs`: 39;
- `12_DI3_SupplyReceiving.gs -> 11_DI3_SupplyDomain.gs`: 38;
- `07_DI3_StockCore.gs -> 00_DI3_SchemaRegistry.gs`: 37;
- `19_DI3_WarehouseViews.gs -> 00_DI3_SchemaRegistry.gs`: 37;
- `16_DI3_OrderWorkflow.gs -> 00_DI3_SchemaRegistry.gs`: 35.

These are call-site counts, not unique user workflows. They show where direct dependencies concentrate, not which module should own every called function.

### SCC 2 — GitHub install preview and confirmed installer

Two files form a direct two-node cycle:

`44_DI3_GitHubInstallPreview.gs -> 45_DI3_GitHubConfirmedInstaller.gs -> 44_DI3_GitHubInstallPreview.gs`

Evidence:
- Preview calls `di3AppsScriptFilesFingerprint_()` at line 176; the function is declared in the confirmed-installer file.
- Confirmed installer calls `di3PrepareGitHubInstallPreview()` at line 134; the function is declared in the preview file.

**Candidate boundary:** move the pure file-fingerprint function into a shared deployment utility module (or another lower-level source-integrity module). This removes the Preview → Installer dependency while preserving the Installer → Preview workflow. This is a proposed extraction, not yet implemented.

## 4. Architectural interpretation

1. **The flat source files are not independently orderable modules today.** A 27-file SCC means a simple topological sort cannot produce a valid file order for that group.
2. **SchemaRegistry is both a high-fan-in dependency and part of the foundation cycle.** It also owns migration orchestration for functions defined elsewhere. Split schema contracts, spreadsheet access, metadata/locking, date/time helpers, and migration coordination.
3. **The deployment preview/installer cycle is small and has a clear pure-function extraction candidate.**
4. **Test dependencies are one-way.** Tests call application modules, while no direct application-to-test dependency was found. This supports physically moving tests out of the production source tree, provided the test harness is updated to load them separately.
5. **The SCC graph is incomplete by design.** Adding menu callbacks, property calls, and dynamic invocation may add edges; it cannot make the observed direct-call cycles disappear.

## 5. Recommended cycle-breaking order

1. Extract the shared spreadsheet runtime accessor from SchemaRegistry so AppConfig does not call back into SchemaRegistry. Keep timezone configuration policy separate from spreadsheet access.
2. Move domain-specific schema-upgrade orchestration out of SchemaRegistry into an explicit migration/setup coordinator. Keep the low-level registry responsible for schema contracts and table access.
3. Break the Preview/Installer cycle by moving `di3AppsScriptFilesFingerprint_()` to a shared deployment utility.
4. Re-run the production-only graph after each extraction. Do not attempt a broad 27-file rewrite in one step.
5. Once the SCC shrinks, assign formal layers and enforce allowed dependency directions in CI.

## 6. A0.7–A0.8 follow-up checklist

- [x] Separate application and test dependency edges.
- [x] Detect production SCCs and representative shortest cycles.
- [x] Confirm the AppConfig/SchemaRegistry foundation cycle from source call sites.
- [x] Confirm the GitHub Preview/Installer two-file cycle.
- [ ] Trace all edges inside the 27-file SCC to identify additional cycle-breaking seams.
- [x] Draft provisional file-to-layer assignments and candidate forbidden dependency directions; see [A0.7](./A0_7_LAYER_BOUNDARY_AND_CYCLE_BREAK_PLAN.md).
- [ ] Implement the first low-risk cycle break on a feature branch with regression coverage.
- [ ] Re-run the graph and confirm the expected SCC reduction.
- [ ] Only then finalize deterministic build ordering.

## 7. CI and safety

The AST analyzer tests, syntax checks, and existing Node regression suites passed on [GitHub Actions run 46515342676](https://github.com/brusvv/dots_inventory-/actions/runs/46515342676). The `apps-script-ast-audit` artifact contains the full file graph, edge counts, SCC membership, and representative cycles.

This was a static repository audit. No production `.gs` module, Google Sheet, deployed Apps Script project, inventory data, or runtime probe was changed or executed.
