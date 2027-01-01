# Apps Script QA test modules

This directory contains 20 Apps Script-compatible test modules used by the repository's Node VM regression runners (reconciled against the exact repository tree on 2027-01-02).

## Rules

- These files are QA source, not production application modules.
- Do not add paths from this directory to tools/build/source-manifest.json or bootstrapModules.
- Do not upload these files into a live Apps Script project.
- Keep test filenames stable unless every runner, CI workflow, inventory document and package rule is updated in the same change.
- Production modules remain under src/apps_script/; runtime probes remain under runtime/probes/.
- tools/check_syntax.sh validates these test files in addition to production and runtime sources.

## Runner ownership

- Core, historical-supply and Supply Correction full-tree runners use `tools/test_support/gs_file_loader.js` to recursively load production source and this directory as separate inputs; the loader rejects duplicate basenames and sorts deterministically.
- FIFO, Order, Supply Workspace, Catalog/Order, System Safety, Warehouse Dashboard and Finance Schema runners load their corresponding test module explicitly.
- The installation package copies this directory to QA_Tools/Apps_Script_Tests/.

The source module inventory and current module boundaries are documented in docs/02_architecture/SOURCE_MODULE_INDEX.md.
