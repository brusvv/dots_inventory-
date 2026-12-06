/** Dots Inventory — installable edit-trigger lifecycle. */
var DI3_MANAGED_EDIT_TRIGGER_HANDLERS = Object.freeze([
  "di3UnifiedOnEdit",
  "di3WarehouseManagerOnEdit",
  "di3ProductCatalogOnEdit",
  "di3SupplyFormOnEdit",
  "di3WarehouseViewsOnEdit"
]);

/**
 * Installs exactly one managed onEdit trigger and removes legacy per-workspace triggers.
 * Safe to call repeatedly from any workspace setup function.
 */
/** Public cross-module facade for the idempotent managed edit-trigger installer. */
function di3InstallUnifiedEditTrigger() {
  return di3InstallUnifiedEditTrigger_();
}

function di3InstallUnifiedEditTrigger_() {
  if (typeof ScriptApp === "undefined") return false;

  var triggers = ScriptApp.getProjectTriggers();
  var keeper = null;
  var stale = [];
  triggers.forEach(function (trigger) {
    var handler = trigger.getHandlerFunction();
    if (handler === "di3UnifiedOnEdit" && !keeper) {
      keeper = trigger;
      return;
    }
    if (DI3_MANAGED_EDIT_TRIGGER_HANDLERS.indexOf(handler) !== -1) stale.push(trigger);
  });
  // Delete after enumeration; deleting while iterating a live trigger array can skip entries in mocks.
  stale.forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });

  if (!keeper) {
    ScriptApp.newTrigger("di3UnifiedOnEdit")
      .forSpreadsheet(di3GetSpreadsheet())
      .onEdit()
      .create();
  }
  return true;
}

/** Backwards-compatible setup alias for the FIFO history workspace. */
function di3InstallWarehouseViewsTrigger_() {
  return di3InstallUnifiedEditTrigger_();
}
