# Apps Script build specification

Date: 2026-11-30  
Status: proposed; validate against actual Apps Script project limits and current updater behavior before implementation.

## 1. Objectives

The build pipeline must allow maintainable nested source modules while producing a deterministic artifact compatible with the Apps Script deployment API and current project safety rules.

The build is not allowed to introduce a Node runtime dependency into Apps Script production code.

## 2. Source and artifact separation

- Production source: `src/apps_script/**` excluding tests, probes, fixtures, and generated artifacts.
- Contracts: `src/contracts/**` if they are build-time metadata or source contracts; decide explicitly whether any contract is emitted into Apps Script code.
- Tests: `tests/**`, never included in the production deployment artifact.
- Runtime probes: `runtime/probes/**`, never included in the production deployment artifact.
- Build output: `dist/**`, generated and normally not committed.
- Tools: Node.js build, verification, test harness, and release scripts.

## 3. Initial bundle strategy

**Preferred initial proposal:** build one deterministic `DI3_Bundle.gs`.

Benefits:
- Removes reliance on Apps Script multi-file initialization order.
- Creates one deployable JavaScript source file with explicit module ordering.
- Gives the snapshot auditor a single deployment artifact to verify.
- Keeps nested source files as the maintainable authoring units.

This remains conditional. Before adopting one bundle, verify:
- Apps Script file/script size constraints relevant to the actual deployment path;
- source map/debuggability and stack trace behavior;
- top-level declaration collisions;
- global initialization side effects;
- any API/tooling assumptions about multiple `SERVER_JS` files.

If a single bundle is unsuitable, use a small number of deterministic chunks with an explicit dependency graph and no cross-file top-level initialization dependency.

## 4. Deterministic ordering and module contract

The builder must not use incidental filesystem or alphabetical order as the architecture contract.

Each module should have explicit metadata, either in a machine-readable module registry or a constrained source header:
- stable module ID;
- source path;
- architectural layer;
- module dependencies;
- exported/global symbols;
- optional entrypoint designation;
- test visibility or build exclusions.

The builder must:
1. discover production modules recursively;
2. validate paths and reject symlinks/unsupported file types;
3. resolve the dependency graph;
4. detect missing dependencies and cycles;
5. enforce allowed layer directions;
6. compute deterministic topological ordering;
7. concatenate with clear source boundary comments;
8. preserve provenance and diagnostics;
9. emit stable output for identical source and metadata.

Do not introduce ES module `import`/ `export` statements into Apps Script runtime unless the deployment process explicitly transforms them into supported global code.

## 5. Output contract

Proposed output:

```text
dist/
  apps-script/
    DI3_Bundle.gs
    bundle-manifest.json
    source-map.json
  test/
    test-manifest.json
  release/
    release-manifest.json
```

The bundle manifest should include:
- format/version;
- repository and commit SHA;
- branch/tag metadata where applicable;
- build tool version;
- ordered module list;
- source path and module ID;
- source byte size and SHA-256;
- output artifact byte size and SHA-256;
- source-to-bundle line/offset mapping;
- build timestamp only if it does not compromise reproducibility (prefer deterministic metadata).

Separate content hashes from volatile metadata so the same source produces the same artifact hash.

## 6. Global namespace strategy

Apps Script executes global-scope code. Avoid an aggressive all-at-once conversion to a new namespace if it increases migration risk.

Recommended incremental approach:
- keep public Apps Script entrypoint names stable;
- add thin compatibility facades at the boundary;
- introduce module-scoped naming/namespace conventions for newly extracted modules;
- reduce mutable globals and hidden initialization dependencies;
- add duplicate global symbol and declaration collision checks;
- migrate callers in small groups.

Do not wrap all code in a closure if that hides required Apps Script entrypoints or trigger handlers.

## 7. Tests and harness

The test harness must load production modules separately from test modules. It should:
- load only production source needed by a suite;
- provide explicit GAS service stubs;
- use fixtures for spreadsheet, PropertiesService, LockService, Drive, and UrlFetch behavior;
- detect accidental use of production service APIs in unit suites;
- keep test globals out of the release artifact;
- provide deterministic suite ordering and exit codes.

Runtime probes and acceptance scripts must be in a separate category and must clearly identify whether they are read-only or mutation-capable.

## 8. Required build validators

Initial validators:
- source tree shape and allowed extensions;
- module registry/schema validity;
- missing module dependency;
- dependency cycle;
- forbidden layer dependency;
- duplicate global function/variable/class declarations;
- duplicate public entrypoint names;
- unresolved referenced symbols where statically detectable;
- accidental test/probe inclusion;
- deterministic output/hash reproducibility;
- artifact size and Apps Script compatibility check;
- manifest/source/artifact hash consistency.

Static analysis must acknowledge the limits of dynamic Apps Script behavior; unresolved dynamic dispatch should be surfaced as an explicit review item, not falsely declared safe.

## 9. Migration compatibility

The builder and release package must coexist with the current flat-source builder until the new pipeline is proven. Introduce a versioned build artifact and release contract rather than silently changing the meaning of current v1 manifests.

The snapshot auditor must compare the installed project against the deployment artifact and preserve the existing backup/manifest/unmanaged-file checks.

## 10. Acceptance criteria

- Two clean builds from identical commit and tool versions produce byte-identical bundle content and stable content hashes.
- Test/probe sources are absent from production output.
- All existing automated tests pass against the modular source.
- Entry points remain callable by existing triggers and UI menus.
- No dependency cycles or unauthorized layer imports exist.
- Release preview and project-content replacement preserve target metadata and unmanaged files.


## A0 static dependency evidence

The A0.0–A0.8 audits are indexed in [research README](./README.md). In particular, [A0.8 top-level initializer order](../a0-audits/A0_8_TOP_LEVEL_INITIALIZER_ORDER_AUDIT.md) identifies the two cross-file variable-initializer dependencies that a deterministic bundle must honor. The production function-call graph still has two SCCs; use an explicit legacy-compatible order during the first builder phase rather than requiring a full topological function graph before refactoring.


## A1 implementation status

The first candidate builder is implemented on `feature/apps-script-modular-architecture`. See [A1_BUILDER_IMPLEMENTATION.md](A1_BUILDER_IMPLEMENTATION.md) for the source manifest, validation rules, CI evidence, candidate size/hash, package separation and runtime-acceptance limitations.
