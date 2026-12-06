# Supply form presentation adapter

This folder contains spreadsheet-facing event adapters for the supply workspace.

## Module

- `DI3_SupplyFormEvents.gs` — handles edits on the supply form, restores or defers selector changes when there are unsaved edits, blocks switching during full-edit mode, refreshes the full-edit financial preview, and loads the selected supply draft when safe.

## Boundaries

- This module owns edit-event interpretation, form-cell feedback, selector state restoration and user notifications.
- Supply lifecycle, persistence and full-edit planning remain in their existing Application/Infrastructure modules.
- Selector dropdown validation is invoked through public `di3SetSupplySelectorValidation(sheet, includeNumber, supplySummary)`; the facade delegates to the existing implementation without acquiring a lock.
- Preserve the existing `di3SupplyFormOnEdit(e)` entrypoint and guard order. In particular, do not bypass the unsaved-change confirmation or full-edit selector lockout.
- The full-edit preview is invoked through public `di3RefreshSupplyFullEditFinancialPreview(sheet)`; the facade delegates to the unchanged implementation in SupplyFullEdit.
- Do not acquire a new ScriptLock in the edit handler; state-changing supply workflows retain their existing lock and operation boundaries.

## Validation

- `tools/run_supply_workspace_ux_tests.js` — selector/dirty-form/full-edit protections.
- `tools/run_system_safety_ux_tests.js` — cross-cutting operation and safety regression suite.

The folder README is documentation only and is not included in the Apps Script bundle.
