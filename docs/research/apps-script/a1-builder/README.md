# A1 — Builder, bundle integrity and runtime acceptance

This section contains the build contract and implementation evidence for the Apps Script modularization work.

- [Apps Script build specification](APPS_SCRIPT_BUILD_SPEC.md) — proposed source/artifact separation, deterministic ordering, validation and acceptance criteria.
- [A1 builder implementation](A1_BUILDER_IMPLEMENTATION.md) — explicit manifest, candidate builder, CI/package evidence and implementation lineage.
- [A1.6 executable initializer audit](A1_6_EXECUTABLE_INITIALIZER_AUDIT.md) — top-level executable initializer analysis and regression coverage.
- [A1.7 bundle integrity audit](A1_7_BUNDLE_INTEGRITY_AUDIT.md) — reproducibility, source-map round trips, hashes and size budget.
- [A1.8 disposable Apps Script runtime acceptance](A1_8_DISPOSABLE_APPS_SCRIPT_RUNTIME_ACCEPTANCE.md) — isolated project setup and manual acceptance procedure.

The build/CI reports do not replace live Apps Script runtime acceptance. Treat each CI result as tied to its exact commit and workflow run.
