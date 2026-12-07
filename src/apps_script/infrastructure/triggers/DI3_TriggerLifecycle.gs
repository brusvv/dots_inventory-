/** Dots Inventory — managed installable-trigger lifecycle. */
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


/** Managed installable onOpen handlers; all workspace menus share one entry point. */
var DI3_MANAGED_OPEN_TRIGGER_HANDLERS = Object.freeze([
  "di3WarehouseManagerOnOpen",
  "di3SupplyOnOpen"
]);

/**
 * Public lifecycle coordinator for workspace setup and post-restore repair.
 * Reconciles both managed installable triggers without touching unrelated triggers.
 */
function di3EnsureManagedTriggers() {
  if (typeof ScriptApp === "undefined") return false;
  di3InstallUnifiedEditTrigger_();
  return di3EnsureSupplyOnOpenTrigger_();
}

function di3EnsureSupplyOnOpenTrigger_() {
  if (typeof ScriptApp === "undefined") return false;
  var triggers = ScriptApp.getProjectTriggers();
  var keeper = null;
  var stale = [];
  triggers.forEach(function (trigger) {
    var handler = trigger.getHandlerFunction();
    if (handler === "di3SupplyOnOpen" && !keeper) {
      keeper = trigger;
      return;
    }
    if (DI3_MANAGED_OPEN_TRIGGER_HANDLERS.indexOf(handler) !== -1) stale.push(trigger);
  });
  // Keep the canonical supply menu handler and remove duplicates/legacy warehouse handlers.
  stale.forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
  if (!keeper) {
    ScriptApp.newTrigger("di3SupplyOnOpen")
      .forSpreadsheet(di3GetSpreadsheet())
      .onOpen()
      .create();
  }
  return true;
}
