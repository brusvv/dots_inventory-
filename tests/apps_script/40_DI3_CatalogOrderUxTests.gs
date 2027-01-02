/** Local structural regression tests for product/order editor UX and menu discoverability. */
function di3RunCatalogOrderUxUnitTests() {
  var passed = 0;
  var failed = [];
  function test(name, callback) {
    try { callback(); passed++; }
    catch (error) { failed.push({ name: name, error: error.message || String(error) }); }
  }
  function equal(actual, expected, message) {
    if (actual !== expected) throw new Error((message || "Values differ") + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
  function includes(source, fragment, message) {
    equal(String(source).indexOf(fragment) !== -1, true, message || ("Expected source to contain: " + fragment));
  }

  test("order form fingerprint contains only settings and editable line rows", function () {
    var payload = di3BuildOrderFormStatePayload_({ settings: [[false], [5], [true]], lines: [["Mousepad", 2, 100]] });
    equal(Object.keys(payload).join(","), "settings,lines");
    equal(payload.lines[0][1], 2);
  });
  test("order form state hash reads only settings and editable line ranges", function () {
    var originalHash = di3BuildManualOperationPayloadHash;
    var received = null;
    var calls = [];
    var sheet = {
      getRange: function () {
        var args = Array.prototype.slice.call(arguments);
        calls.push(args);
        return { getValues: function () {
          return args[0] === "B3:B8" ? [["enabled"], [5], [false], [0], [""], [""]] : [["Mousepad", 2, 100]];
        } };
      }
    };
    try {
      di3BuildManualOperationPayloadHash = function (payload) { received = payload; return "fingerprint"; };
      equal(di3GetOrderFormStateHash_(sheet), "fingerprint");
      equal(calls.length, 2);
      equal(calls[0][0], "B3:B8");
      equal(calls[1].join(","), [DI3_ORDER_FORM.firstLine, 1, DI3_ORDER_FORM.lineCount, 3].join(","));
      equal(Object.keys(received).join(","), "settings,lines");
      equal(received.lines[0][0], "Mousepad");
    } finally {
      di3BuildManualOperationPayloadHash = originalHash;
    }
  });

  test("order form user-data detection recognizes settings and line values", function () {
    function makeSheet(settings, lines) {
      return { getRange: function () {
        var key = arguments[0];
        return { getValues: function () { return key === "B3:B8" ? settings : lines; } };
      } };
    }
    var empty = makeSheet([[""], [0], [false], [0], [""], [""]], [["", "", ""], ["", "", ""]]);
    var rate = makeSheet([[""], [5], [false], [0], [""], [""]], [["", "", ""]]);
    var line = makeSheet([[""], [0], [false], [0], [""], [""]], [["SKU-1", "", ""]]);
    equal(di3HasOrderFormUserData_(empty), false);
    equal(di3HasOrderFormUserData_(rate), true);
    equal(di3HasOrderFormUserData_(line), true);
  });

  test("order form dirty-state compares saved baseline and falls back to actual data", function () {
    var originals = {
      properties: di3DocumentProperties,
      hash: di3GetOrderFormStateHash_,
      userData: di3HasOrderFormUserData_
    };
    var baseline = "same";
    var hash = "same";
    var hasData = false;
    try {
      di3DocumentProperties = function () { return { getProperty: function () { return baseline; } }; };
      di3GetOrderFormStateHash_ = function () { return hash; };
      di3HasOrderFormUserData_ = function () { return hasData; };
      equal(di3HasUnsavedOrderFormChanges({}), false);
      hash = "changed";
      equal(di3HasUnsavedOrderFormChanges({}), true);
      baseline = null;
      equal(di3HasUnsavedOrderFormChanges({}), false);
      hasData = true;
      equal(di3HasUnsavedOrderFormChanges({}), true);
    } finally {
      di3DocumentProperties = originals.properties;
      di3GetOrderFormStateHash_ = originals.hash;
      di3HasOrderFormUserData_ = originals.userData;
    }
  });

  test("setting order form baseline persists and returns the computed fingerprint", function () {
    var originalProperties = di3DocumentProperties;
    var originalHash = di3GetOrderFormStateHash_;
    var saved = null;
    try {
      di3DocumentProperties = function () { return { setProperty: function (key, value) { saved = [key, value]; } }; };
      di3GetOrderFormStateHash_ = function () { return "state-hash"; };
      equal(di3SetOrderFormStateBaseline_({}), "state-hash");
      equal(saved.join("|"), "DI3_ORDER_FORM_STATE_BASELINE|state-hash");
    } finally {
      di3DocumentProperties = originalProperties;
      di3GetOrderFormStateHash_ = originalHash;
    }
  });

  test("order form discard confirmation returns true only for YES", function () {
    var had = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var original = globalThis.SpreadsheetApp;
    var answer = "YES";
    try {
      globalThis.SpreadsheetApp = {
        getUi: function () {
          return {
            ButtonSet: { YES_NO: "YES_NO" },
            Button: { YES: "YES", NO: "NO" },
            alert: function (title, message, buttons) {
              equal(title, "Очистить калькулятор заказа?");
              equal(buttons, "YES_NO");
              includes(message, "Созданные ранее заказы и складские движения не удаляются");
              return answer;
            }
          };
        }
      };
      equal(di3ConfirmOrderFormDiscard(), true);
      answer = "NO";
      equal(di3ConfirmOrderFormDiscard(), false);
    } finally {
      if (had) globalThis.SpreadsheetApp = original;
      else delete globalThis.SpreadsheetApp;
    }
  });

  test("declining new order leaves the existing order form untouched", function () {
    var originals = {
      getSheet: di3GetSheetOrThrow,
      dirty: di3HasUnsavedOrderFormChanges,
      confirm: di3ConfirmOrderFormDiscard
    };
    var writes = [];
    var sheet = { getRange: function () { writes.push(Array.prototype.slice.call(arguments)); return { clearContent: function () { writes.push("clear"); } }; } };
    try {
      di3GetSheetOrThrow = function () { return sheet; };
      di3HasUnsavedOrderFormChanges = function () { return true; };
      di3ConfirmOrderFormDiscard = function () { return false; };
      var result = di3NewOrderForm();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.cleared, false);
      equal(writes.length, 0, "NO must not clear or write any order-form cells");
    } finally {
      di3GetSheetOrThrow = originals.getSheet;
      di3HasUnsavedOrderFormChanges = originals.dirty;
      di3ConfirmOrderFormDiscard = originals.confirm;
    }
  });
  test("successful order save bypasses the second discard prompt only after creation", function () {
    var source = di3SaveOrderForm.toString();
    var create = source.indexOf("di3CreateOrder(command)");
    var retryGuard = source.indexOf('["CREATED", "ALREADY_CREATED"]');
    var reset = source.indexOf("di3NewOrderForm({ skipUnsavedConfirmation: true })");
    equal(create >= 0 && retryGuard > create && reset > retryGuard, true);
    includes(source, "RETRY_DEFERRED");
    includes(source, "Форма сохранена");
  });
  test("product form baseline facade delegates sheet and product ID", function () {
    var original = di3SetProductFormStateBaseline_;
    var received = null;
    var expected = { baseline_set: true, product_id: "P-7" };
    try {
      di3SetProductFormStateBaseline_ = function (sheet, productId) {
        received = [sheet, productId];
        return expected;
      };
      var sheet = { name: "Product form test double" };
      equal(di3SetProductFormStateBaseline(sheet, "P-7"), expected);
      equal(received[0], sheet);
      equal(received[1], "P-7");
    } finally {
      di3SetProductFormStateBaseline_ = original;
    }
  });
  test("product fingerprint excludes selector and read-only pack summary", function () {
    var source = di3GetProductFormStateHash_.toString();
    includes(source, 'getRange("B6:B15")');
    equal(source.indexOf("B4") === -1, true);
    equal(source.indexOf("B16") === -1, true);
  });
  test("new product form protects dirty card before clearing", function () {
    var source = di3NewProductForm.toString();
    var guard = source.indexOf("di3HasUnsavedProductFormChanges_");
    var clear = source.indexOf('sheet.getRange("B4:B16").clearContent()');
    equal(guard >= 0 && clear > guard, true);
    includes(source, "CANCELLED_BY_USER");
  });
  test("product selector defers replacement while the current card is dirty", function () {
    var source = di3ProductCatalogOnEdit.toString();
    includes(source, "DI3_PRODUCT_FORM_STATE_KEYS.pending");
    includes(source, "DI3_PRODUCT_FORM_STATE_KEYS.previous");
    includes(source, "CONFIRMATION_REQUIRED");
    includes(source, "Загрузить выбранный товар");
  });
  test("explicit product load asks before writing replacement fields", function () {
    var source = di3LoadSelectedProductToForm.toString();
    var confirm = source.indexOf("di3ConfirmProductFormDiscard_");
    var write = source.indexOf('sheet.getRange("B6:B15").setValues');
    equal(confirm >= 0 && write > confirm, true);
    includes(source, "CANCELLED_BY_USER");
  });
  test("duplicate identity path does not bypass unsaved-card confirmation", function () {
    var source = di3SaveNewProductForm.toString();
    var duplicate = source.indexOf("if (existing)");
    var load = source.indexOf("di3LoadSelectedProductToForm({ requestedOption: existingOption })");
    equal(duplicate >= 0 && load > duplicate, true);
    equal(source.indexOf("skipUnsavedConfirmation: true") === -1, true);
  });
  test("system menu is grouped by settings, diagnostics, period, operations and backups", function () {
    var source = di3BuildMenus_.toString();
    ["Настройки", "Установка и диагностика", "Учётный период", "Операции и FIFO", "Резервное копирование"].forEach(function (name) {
      includes(source, 'subMenu("' + name + '"');
    });
  });
  test("order menu names required source and target statuses for transitions", function () {
    var source = di3BuildMenus_.toString();
    includes(source, "Отправить выбранный заказ (Новый → В пути)…");
    includes(source, "Завершить выбранный заказ (В пути → Завершен)…");
    includes(source, "Принять возврат (из «Возвращается»)…");
    includes(source, "Отменить заказ (только «Новый»)…");
  });
  test("order register uses adjacent date and HH:mm inputs for lifecycle transitions", function () {
    equal(DI3_ORDER_REGISTER_HEADERS.length, 19);
    equal(DI3_ORDER_REGISTER_HEADERS[15], "Дата следующего этапа");
    equal(DI3_ORDER_REGISTER_HEADERS[16], "Время следующего этапа (HH:mm)");
    var setup = di3SetupOrderRegister.toString();
    includes(setup, "DI3_ORDER_REGISTER_PREVIOUS_CURRENT_HEADERS");
    includes(setup, "di3SplitRegisterEffectiveInput");
    var selected = di3GetSelectedOrderRegisterRow_.toString();
    includes(selected, "di3BuildEffectiveDateTime");
    includes(selected, "sheet.getRange(row, 17).getDisplayValue()");
    includes(selected, "sheet.getRange(row, 18).getValue()");
    var transition = di3TransitionSelectedOrder_.toString();
    includes(transition, "di3FindOrderRegisterRowById_(sheet, selected.order_id)");
    equal(transition.indexOf("selected.row_number") === -1, true);
    equal(transition.indexOf("di3RefreshOrderRegister()") === -1, true);
    var registerRefresh = di3RefreshOrderRegister.toString();
    includes(registerRefresh, "options.refreshFifoSnapshots !== false");
  });

  test("order transitions require YES before domain transition executes", function () {
    var source = di3TransitionSelectedOrder_.toString();
    var prompt = source.indexOf("SpreadsheetApp.getUi().alert");
    var advance = source.indexOf("di3AdvanceOrderStatus(");
    equal(prompt >= 0 && advance > prompt, true);
    includes(source, "CANCELLED_BY_USER");
  });
  test("order transition confirmation renders the correct stock effect for each status", function () {
    var order = { order_number: "ORD-TEST-1", status: "Оформлен" };
    var date = "2027-01-02T10:00:00Z";
    var dispatch = di3GetOrderTransitionConfirmationText_(order, DI3_ORDER_STATUS.IN_TRANSIT, date);
    includes(dispatch, "Статус заказа изменится с «Оформлен»");
    includes(dispatch, "складские движения расхода");
    includes(dispatch, "FIFO-распределения");
    includes(dispatch, date);

    var returned = di3GetOrderTransitionConfirmationText_(order, DI3_ORDER_STATUS.RETURNED, date);
    includes(returned, "фактический возврат");
    includes(returned, "складские движения прихода");
    includes(returned, "FIFO-партии");

    var completed = di3GetOrderTransitionConfirmationText_(order, DI3_ORDER_STATUS.COMPLETED, date);
    includes(completed, "Складское списание уже произошло");
    includes(completed, "повторяться не будет");

    var returning = di3GetOrderTransitionConfirmationText_(order, DI3_ORDER_STATUS.RETURNING, date);
    includes(returning, "отдельной командой «Принять возврат»");

    var cancelled = di3GetOrderTransitionConfirmationText_(order, DI3_ORDER_STATUS.CANCELLED, date);
    includes(cancelled, "Заказ будет отменён");
    includes(cancelled, "не создаёт складских движений");
  });

  test("historical-sale confirmation uses the same form snapshot as creation", function () {
    var preview = di3PreviewHistoricalSaleForm.toString();
    var save = di3SaveHistoricalSaleForm.toString();
    includes(preview, "command = command || di3ReadHistoricalSaleFormCommand_({ readOnly: true })");
    var readCommand = di3ReadHistoricalSaleFormCommand_.toString();
    includes(readCommand, 'sheet.getRange("C5").getDisplayValue()');
    includes(readCommand, 'sheet.getRange("C6").getDisplayValue()');
    var read = save.indexOf("di3ReadHistoricalSaleFormCommand_()");
    var plan = save.indexOf("di3PreviewHistoricalSaleForm(command)");
    var confirm = save.indexOf("ui.alert(");
    var create = save.indexOf("di3CreateHistoricalSale(command)");
    equal(read >= 0 && plan > read && confirm > plan && create > confirm, true);
    includes(save, 'sheet.getRange("C5:C6").clearContent()');
    includes(save, 'sheet.getRange("B7").setValue(true)');
    equal(save.indexOf('sheet.getRange("D5:D6").clearContent()') === -1, true);
  });


  test("order and historical previews use read-only product option indexes", function () {
    includes(di3PreviewOrderForm.toString(), "di3ReadOrderFormCommand_({ readOnly: true })");
    includes(di3PreviewHistoricalSaleForm.toString(), "di3ReadHistoricalSaleFormCommand_({ readOnly: true })");
    includes(di3GetOrderProductOptionIndex_.toString(), "options.readOnly !== true");
  });

  test("order preview caches each product FIFO valuation", function () {
    var source = di3BuildOrderPreviewPlan_.toString();
    includes(source, "var valuationByProductId = Object.create(null)");
    includes(source, "var valuation = valuationByProductId[productId]");
    includes(source, "valuationByProductId[productId] = valuation");
    equal(source.indexOf("var valuation = di3GetProductFifoValuation(productId)", source.indexOf("Object.keys(quantities)")) === -1, true);
  });

  test("product edit resolves a previously selected product by immutable ID on retry", function () {
    var source = di3SaveProductForm.toString();
    includes(source, "DI3_PRODUCT_FORM_STATE_KEYS.selectedProductId");
    includes(source, "trackedProductId");
    includes(di3SetProductFormStateBaseline_.toString(), "properties.setProperty(DI3_PRODUCT_FORM_STATE_KEYS.selectedProductId");
  });

  test("pack variant is validated before product fields are written", function () {
    var source = di3SaveProductForm.toString();
    var variant = source.indexOf("di3GetOrCreatePackVariantUnderLock");
    var write = source.indexOf('di3ApplyContiguousRowUpdates("Products"');
    equal(variant >= 0 && write > variant, true);
  });

  test("duplicate product path returns when replacement was cancelled", function () {
    var source = di3SaveNewProductForm.toString();
    var load = source.indexOf("var loadResult = di3LoadSelectedProductToForm");
    var cancel = source.indexOf('loadResult.status === "CANCELLED_BY_USER"');
    var toast = source.indexOf('"Товар уже существует"', cancel);
    equal(load >= 0 && cancel > load && toast > cancel, true);
  });


  test("dependent catalog views facade delegates and preserves refresh result", function () {
    var original = di3RefreshDependentCatalogViews_;
    var expected = { dashboard: { refreshed: true }, journal_filters: { refreshed: true } };
    try {
      di3RefreshDependentCatalogViews_ = function () { return expected; };
      equal(di3RefreshDependentCatalogViews(), expected);
    } finally {
      di3RefreshDependentCatalogViews_ = original;
    }
  });

  test("product catalog command entrypoint owns cross-view refresh after a successful save", function () {
    var productSave = di3SaveProductForm.toString();
    equal(productSave.indexOf("di3RefreshDependentCatalogViews()"), -1,
      "catalog persistence must not depend directly on warehouse presentation");
    var entrypoint = di3SaveNewProductForm.toString();
    var updateSave = entrypoint.indexOf("di3SaveProductForm()");
    var updateRefresh = entrypoint.indexOf("di3RefreshDependentCatalogViews()", updateSave);
    equal(updateSave >= 0 && updateRefresh > updateSave, true,
      "successful product edit must refresh dependent views after saving");
    var create = entrypoint.indexOf("di3CreateProduct(command)");
    var createRefresh = entrypoint.indexOf("di3RefreshDependentCatalogViews()", create);
    equal(create >= 0 && createRefresh > create, true,
      "successful product creation must refresh dependent views");
  });


  test("order register refresh is dispatched through a registered workspace projection hook", function () {
    var hooks = DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_;
    var originalHook = hooks.ORDER_REGISTER;
    var originalRefresh = di3RefreshOrderRegister;
    var calls = [];
    equal(typeof originalHook, "function");
    try {
      di3RefreshOrderRegister = function (dateTimes, options) {
        calls.push({ dateTimes: dateTimes, options: options });
        return { refreshed: true };
      };
      var result = di3RefreshOrderWorkspaceProjections({
        options: { refreshFifoSnapshots: false }
      });
      equal(result.executed, 1);
      equal(result.hook_keys[0], "ORDER_REGISTER");
      equal(calls.length, 1);
      equal(calls[0].dateTimes, null);
      equal(calls[0].options.refreshFifoSnapshots, false);
    } finally {
      di3RefreshOrderRegister = originalRefresh;
      hooks.ORDER_REGISTER = originalHook;
    }
  });

  test("shared register effective-input parser remains available outside order workspace", function () {
    equal(di3SplitRegisterEffectiveInput_("").date, "");
    equal(di3SplitRegisterEffectiveInput_("").time, "");
    equal(typeof di3SplitEffectiveDateTime_, "function");
    equal(typeof di3SplitRegisterEffectiveInput, "function");
    equal(typeof di3SplitRegisterEffectiveInput_, "function");
  });

  test("register effective-input parser crosses into timezone adapter through public facade", function () {
    var original = di3SplitEffectiveDateTime;
    var received = null;
    var expected = { date: "2026-12-06", time: "11:30" };
    try {
      di3SplitEffectiveDateTime = function (value, label) {
        received = [value, label];
        return { date: expected.date, time: expected.time };
      };
      var input = new Date("2026-12-06T11:30:00Z");
      var actual = di3SplitRegisterEffectiveInput_(input);
      equal(actual.date, expected.date);
      equal(actual.time, expected.time);
      equal(received[0], input);
      equal(received[1], "Сохранённая дата следующего этапа");
    } finally {
      di3SplitEffectiveDateTime = original;
    }
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Catalog/Order UX tests failed: " + JSON.stringify(failed));
  return report;
}
