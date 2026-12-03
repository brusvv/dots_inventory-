# Release Manifest v2 — architecture proposal

Date: 2026-11-30  
Status: proposed contract; not implemented. Current repository tooling was observed to use `dots-inventory-release/v1`.

## 1. Why v2 is needed

The current v1 manifest is coupled to a flat source directory and enumerates individual root-level `.gs` files. A modular source tree with a generated bundle changes the deployment unit. This needs an explicit manifest version and updater compatibility gate.

Do not silently change v1 semantics or reinterpret a v1 payload as a bundle manifest.

## 2. Proposed format identifier

`dots-inventory-release/v2`

The exact JSON schema and required/optional fields must be finalized during A1 after reviewing the deployed updater versions and current manifest validation code.

## 3. Proposed manifest sections

| Section | Proposed information |
|---|---|
| `format` | Exact format identifier |
| `minimum_updater_version` | Minimum updater that understands v2 |
| `repository` | Repository identity |
| `source_revision` | Immutable commit SHA; optional tag/branch as descriptive metadata |
| `application` | App version, schema version, timezone |
| `artifact` | Deployment artifact filename, content type, size, SHA-256, retrieval URL |
| `modules` | Ordered source module provenance: IDs, paths, source hashes and sizes |
| `build` | Builder version, build metadata, deterministic artifact hash |
| `compatibility` | Schema/timezone and updater compatibility policy |
| `preservation_policy` | Target project manifest and unmanaged-file preservation behavior |

Avoid making a mutable branch URL the deployment source. The build artifact must be pinned to an immutable commit or release object.

## 4. Artifact model

Preferred initial artifact is one generated `DI3_Bundle.gs`, subject to the compatibility checks in `APPS_SCRIPT_BUILD_SPEC.md`.

The manifest should separately identify:
- deployment artifact hash and size;
- individual source module hashes and sizes for traceability;
- immutable source revision;
- build provenance.

Source module hashes do not replace verification of the deployed artifact. The updater must verify the exact bytes that it will install.

## 5. Updater v2 behavior

The v2 updater must:
1. validate the exact manifest format;
2. reject unsupported format versions;
3. enforce minimum updater version;
4. pin all artifact retrieval to the declared immutable revision;
5. verify downloaded artifact hash and size;
6. obtain current target project content before preparing replacement;
7. preserve the target's actual `appsscript.json` and unmanaged files;
8. create and validate a complete backup;
9. show a preview/diff and require explicit confirmation;
10. apply the complete project content set;
11. read back installed content and verify the artifact hash;
12. retain clear recovery and code rollback behavior.

The Apps Script API `projects.updateContent` replaces the project file set. Uploading only the new bundle without merging preserved target files would risk deleting the target manifest or other files.

## 6. Snapshot auditor changes

The current snapshot auditor compares multiple installed `.gs` files with the root source tree and checks backup metadata. For v2 it must:
- compare the installed deployment artifact to the manifest's artifact definition;
- verify exact file content and hash after installation;
- validate preserved manifest/unmanaged files;
- continue checking backup identity, hashes, and read-back;
- report source module provenance separately from the deployed file snapshot.

## 7. v1/v2 coexistence

Recommended compatibility strategy:
- retain a v1 parser/installer path while v1 releases remain supported;
- add explicit v2 parsing and validation;
- use the minimum updater gate for v2;
- never guess the version from presence/absence of fields;
- include tests for malformed, mixed, downgraded, or unsupported manifests;
- document the bootstrap upgrade path using a disposable Apps Script project.

Older updater behavior must be confirmed from exact installed versions. In particular, do not assume older clients enforce a new minimum-updater field they do not understand.

## 8. Schema and timezone compatibility

Keep current compatibility checks:
- installed `_AppMeta.schema_version`;
- installed `DI3_SCHEMA_VERSION`;
- release schema version;
- configured `DI3_APP_CONFIG.TIME_ZONE`;
- actual Apps Script project timezone;
- spreadsheet timezone.

Do not encode Europe/Moscow as a universal constant from a feature-branch observation. Read the actual target baseline and enforce the project's configured policy.

## 9. Rollback boundary

Code rollback restores the previous Apps Script project code state. It does not reverse stock movements, supply edits, order dispatches, returns, schema migrations, or other spreadsheet data mutations.

The preview, backup, confirmation, read-back, and recovery safety contract remains mandatory across both manifest versions.

## 10. Open questions before implementation

- What exact Apps Script project file-size constraints apply to a single bundle on the supported deployment route?
- Does the current updater accept a generated artifact URL or only a list of raw source files?
- Which updater versions are deployed and how is bootstrap performed safely?
- How are unmanaged project files identified and retained?
- Is one bundle sufficient, or are deterministic chunks required?
- What exact v1 deprecation window is required?

These questions must be closed in A1/A10 before v2 becomes a production release format.
