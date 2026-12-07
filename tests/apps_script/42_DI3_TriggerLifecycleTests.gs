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


  run("reconciles one canonical onOpen trigger and removes legacy handlers", function () {
    var edit = { handler: "di3UnifiedOnEdit", getHandlerFunction: function () { return this.handler; } };
    var legacyOpen = { handler: "di3WarehouseManagerOnOpen", getHandlerFunction: function () { return this.handler; } };
    var duplicateOpen = { handler: "di3SupplyOnOpen", getHandlerFunction: function () { return this.handler; } };
    var keeperOpen = { handler: "di3SupplyOnOpen", getHandlerFunction: function () { return this.handler; } };
    var unrelated = { handler: "unrelatedHandler", getHandlerFunction: function () { return this.handler; } };
    var triggers = [edit, legacyOpen, duplicateOpen, keeperOpen, unrelated];
    var deleted = [];
    ScriptApp = {
      getProjectTriggers: function () { return triggers.slice(); },
      deleteTrigger: function (trigger) { deleted.push(trigger); }
    };
    assert(di3EnsureManagedTriggers() === true, "coordinator should report success");
    assert(deleted.length === 2, "legacy and duplicate onOpen triggers should be removed");
    assert(deleted[0] === legacyOpen && deleted[1] === keeperOpen, "first canonical supply handler should be retained");
  });

  run("creates unified edit and supply onOpen triggers when missing", function () {
    var created = [];
    var spreadsheet = { id: "coordinator-spreadsheet" };
    di3GetSpreadsheet_ = function () { return spreadsheet; };
    ScriptApp = {
      getProjectTriggers: function () { return []; },
      deleteTrigger: function () {},
      newTrigger: function (handler) {
        var item = { handler: handler, spreadsheet: null, event: "", saved: false };
        created.push(item);
        return {
          forSpreadsheet: function (value) { item.spreadsheet = value; return this; },
          onEdit: function () { item.event = "edit"; return this; },
          onOpen: function () { item.event = "open"; return this; },
          create: function () { item.saved = true; return item; }
        };
      }
    };
    assert(di3EnsureManagedTriggers() === true, "coordinator should report success");
    assert(created.length === 2, "both managed triggers should be created");
    assert(created[0].handler === "di3UnifiedOnEdit" && created[0].event === "edit", "unified edit trigger should be created");
    assert(created[1].handler === "di3SupplyOnOpen" && created[1].event === "open", "canonical onOpen trigger should be created");
    assert(created.every(function (item) { return item.spreadsheet === spreadsheet && item.saved; }), "both triggers should bind to spreadsheet and persist");
  });

  run("leaves an already valid managed trigger pair unchanged", function () {
    var edit = { handler: "di3UnifiedOnEdit", getHandlerFunction: function () { return this.handler; } };
    var open = { handler: "di3SupplyOnOpen", getHandlerFunction: function () { return this.handler; } };
    var deleted = [];
    ScriptApp = {
      getProjectTriggers: function () { return [edit, open]; },
      deleteTrigger: function (trigger) { deleted.push(trigger); },
      newTrigger: function () { throw new Error("valid managed triggers must not be recreated"); }
    };
    assert(di3EnsureManagedTriggers() === true, "coordinator should report success");
    assert(deleted.length === 0, "valid edit and open triggers should remain untouched");
  });

  run("coordinator is a safe no-op without Apps Script trigger service", function () {
    ScriptApp = undefined;
    assert(di3EnsureManagedTriggers() === false, "missing ScriptApp should return false");
  });

  return { passed: passed, failed: failures.length, failures: failures };
}
