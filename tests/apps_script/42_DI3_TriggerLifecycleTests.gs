function di3RunTriggerLifecycleUnitTests() {
  var passed = 0;
  var failures = [];
  function assert(condition, message) { if (!condition) throw new Error(message); }
  function run(name, fn) {
    try { fn(); passed++; }
    catch (error) { failures.push({ name: name, error: String(error && error.message || error) }); }
  }

  run("keeps one unified trigger and removes legacy handlers", function () {
    var keeper = { handler: "di3UnifiedOnEdit", getHandlerFunction: function () { return this.handler; } };
    var duplicate = { handler: "di3UnifiedOnEdit", getHandlerFunction: function () { return this.handler; } };
    var legacy = { handler: "di3ProductCatalogOnEdit", getHandlerFunction: function () { return this.handler; } };
    var unrelated = { handler: "otherHandler", getHandlerFunction: function () { return this.handler; } };
    var triggers = [keeper, duplicate, legacy, unrelated];
    var deleted = [];
    ScriptApp = {
      getProjectTriggers: function () { return triggers.slice(); },
      deleteTrigger: function (trigger) { deleted.push(trigger); }
    };
    assert(di3InstallUnifiedEditTrigger_() === true, "installer should report success");
    assert(deleted.length === 2, "duplicate and legacy managed triggers should be removed");
    assert(deleted[0] === duplicate && deleted[1] === legacy, "only stale managed triggers should be deleted");
  });

  run("creates the unified trigger when none exists", function () {
    var created = null;
    var spreadsheet = { id: "test-spreadsheet" };
    di3GetSpreadsheet_ = function () { return spreadsheet; };
    ScriptApp = {
      getProjectTriggers: function () { return []; },
      deleteTrigger: function () {},
      newTrigger: function (handler) {
        created = { handler: handler, spreadsheet: null, edit: false, saved: false };
        return {
          forSpreadsheet: function (value) { created.spreadsheet = value; return this; },
          onEdit: function () { created.edit = true; return this; },
          create: function () { created.saved = true; return created; }
        };
      }
    };
    assert(di3InstallUnifiedEditTrigger_() === true, "installer should report success");
    assert(created && created.handler === "di3UnifiedOnEdit", "unified handler should be installed");
    assert(created.spreadsheet === spreadsheet && created.edit && created.saved, "trigger should bind to active spreadsheet and onEdit");
  });

  run("returns false when Apps Script trigger service is unavailable", function () {
    ScriptApp = undefined;
    assert(di3InstallUnifiedEditTrigger_() === false, "missing ScriptApp should be a safe no-op");
  });

  return { passed: passed, failed: failures.length, failures: failures };
}
