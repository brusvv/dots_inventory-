/** Dots Inventory — order workspace projection hooks used by order workflows without a reverse UI dependency. */
var DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_ = Object.create(null);

function di3RegisterOrderWorkspaceProjectionHook_(key, callback) {
  key = String(key || "").trim();
  if (!key) throw new Error("Order workspace projection hook requires a stable key.");
  if (typeof callback !== "function") throw new Error("Order workspace projection hook must be a function.");
  DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_[key] = callback;
  return true;
}

/** Public cross-module facade for ordered order-workspace projection hooks. */
function di3RefreshOrderWorkspaceProjections(context) {
  return di3RefreshOrderWorkspaceProjections_(context);
}

function di3RefreshOrderWorkspaceProjections_(context) {
  context = context || {};
  var keys = Object.keys(DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_).sort();
  keys.forEach(function (key) {
    DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_[key](context);
  });
  return { executed: keys.length, hook_keys: keys };
}
