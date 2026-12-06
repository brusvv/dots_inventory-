/** Dots Inventory — decoupled post-FIFO projection hooks. Hooks run after FIFO projections are written and before the replay run is committed. */
var DI3_FIFO_REPLAY_PROJECTION_HOOKS_ = Object.create(null);

function di3RegisterFifoReplayProjectionHook_(key, callback) {
  key = String(key || "").trim();
  if (!key) throw new Error("FIFO projection hook requires a stable key.");
  if (typeof callback !== "function") throw new Error("FIFO projection hook must be a function.");
  DI3_FIFO_REPLAY_PROJECTION_HOOKS_[key] = callback;
  return true;
}

function di3RunFifoReplayProjectionHooks_(context) {
  context = context || {};
  var keys = Object.keys(DI3_FIFO_REPLAY_PROJECTION_HOOKS_).sort();
  keys.forEach(function (key) {
    DI3_FIFO_REPLAY_PROJECTION_HOOKS_[key](context);
  });
  return { executed: keys.length, hook_keys: keys };
}
