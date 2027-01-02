/** Local structural regression tests for consequential System menu actions. */
function di3RunSystemSafetyUxUnitTests() {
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

  test("batch recovery performs a read-only preview before showing confirmation", function () {
    var source = di3RecoverAllPendingOperations.toString();
    includes(source, "orders.recovered");
    includes(source, "di3RefreshOrderRegister");

    var preview = source.indexOf("di3GetOperationRecoveryReport()");
    var prompt = source.indexOf("ui.alert(");
    var lock = source.indexOf("di3WithLock(");
    equal(preview >= 0 && prompt > preview && lock > prompt, true);
    includes(source, "CANCELLED_BY_USER");
  });
  test("recovery confirmation explains eligible, waiting, unsupported and quarantined operations", function () {
    var source = di3BuildRecoverPendingOperationsConfirmationText_.toString();
    ["PREPARED/RETRYABLE", "eligible", "handler_available", "retry_ready", "unsupported", "quarantined", "движения склада", "исправления поставок", "idempotency"].forEach(function (fragment) {
      includes(source, fragment);
    });
  });
  test("batch recovery resumes SUPPLY_CORRECTION and returns its recovery report", function () {
    var source = di3RecoverAllPendingOperations.toString();
    includes(source, 'di3RecoverPreparedOperations(["SUPPLY_CORRECTION"])');
    includes(source, "supply_corrections: supplyCorrections");
  });
  test("recovery counts only registered and currently eligible operations as ready", function () {
    var source = di3BuildRecoverPendingOperationsConfirmationText_.toString();
    includes(source, "item.handler_available && (item.retry_ready || String(item.status) === \"PREPARED\")");
  });
  test("money migration NO cancels before lock, backup, schema or FIFO work", function () {
    var originals = {
      withLock: di3WithLock,
      dryRun: di3DryRunInstallation,
      backup: di3CreateSpreadsheetBackupInternal,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      rebuild: di3RebuildFifoAllocations
    };
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var events = [];
    var ui = {
      ButtonSet: { YES_NO: "YES_NO" },
      Button: { YES: "YES", NO: "NO" },
      alert: function () { events.push("confirm"); return "NO"; }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      di3WithLock = function (callback) { events.push("lock"); return callback(); };
      di3DryRunInstallation = function () { events.push("preflight"); return { status: "READY", issues: [] }; };
      di3CreateSpreadsheetBackupInternal = function () { events.push("backup"); return { status: "VERIFIED" }; };
      di3EnsureCoreFoundationSchemas = function () { events.push("schema"); };
      di3RebuildFifoAllocations = function () { events.push("fifo_rebuild"); };

      var result = di3RunMoneyMinorUnitsMigration();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.migrated, false);
      equal(events.join("|"), "confirm",
        "declining migration must stop before lock, preflight, backup, schema or FIFO work");
    } finally {
      di3WithLock = originals.withLock;
      di3DryRunInstallation = originals.dryRun;
      di3CreateSpreadsheetBackupInternal = originals.backup;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      di3RebuildFifoAllocations = originals.rebuild;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
    }
  });
  test("period reopen reason-prompt cancellation stops before second confirmation and mutation", function () {
    var originalStatus = di3GetPeriodGuardStatus;
    var originalReopen = di3ReopenAccountingPeriod;
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var promptCalls = 0;
    var alertCalls = 0;
    var reopenCalls = 0;
    var ui = {
      ButtonSet: { OK: "OK", OK_CANCEL: "OK_CANCEL", YES_NO: "YES_NO" },
      Button: { OK: "OK", CANCEL: "CANCEL", YES: "YES", NO: "NO" },
      prompt: function () {
        promptCalls++;
        return { getSelectedButton: function () { return "CANCEL"; }, getResponseText: function () { return ""; } };
      },
      alert: function () { alertCalls++; return "YES"; }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      di3GetPeriodGuardStatus = function () { return { locked_through: "2026-10" }; };
      di3ReopenAccountingPeriod = function () { reopenCalls++; return { status: "REOPENED" }; };

      var result = di3PromptReopenAccountingPeriod();
      equal(result.status, "CANCELLED");
      equal(promptCalls, 1);
      equal(alertCalls, 0, "cancelled reason prompt must not show the second confirmation");
      equal(reopenCalls, 0, "cancelled reason prompt must not reopen the period");
    } finally {
      di3GetPeriodGuardStatus = originalStatus;
      di3ReopenAccountingPeriod = originalReopen;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
    }
  });
  test("manual warehouse movement confirms before posting the stock operation", function () {
    var source = di3SubmitWarehouseManagerForm.toString();
    var normalize = source.indexOf("di3BuildManualMovementCommand(command)");
    var prompt = source.indexOf("ui.alert(");
    var post = source.indexOf("di3PostManualStockMovement(command)");
    var clear = source.indexOf('sheet.getRange("B5:B11").clearContent()');
    equal(normalize >= 0 && prompt > normalize && post > prompt && clear > post, true);
    includes(source, "CANCELLED_BY_USER");
  });
  test("manual warehouse confirmation renders inbound stock and FIFO effects", function () {
    var text = di3BuildWarehouseManualMovementConfirmationText_({
      direction: "IN",
      product_id: "product-1",
      reason_code: "PURCHASE",
      effective_at: "not-a-date",
      quantity: 3,
      cost_status: "KNOWN",
      unit_cost: 12.5
    }, "Product A", "Покупка", "test note");
    includes(text, "Движение: Приход");
    includes(text, "Товар: Product A");
    includes(text, "Основание: Покупка");
    includes(text, "Количество: 3 шт.");
    includes(text, "Себестоимость: KNOWN");
    includes(text, "Себестоимость за единицу: 12.50 ₽");
    includes(text, "StockLedger");
    includes(text, "FIFO-партия");
    includes(text, "Комментарий: test note");
  });

  test("manual warehouse confirmation renders outbound FIFO and offline sale revenue", function () {
    var text = di3BuildWarehouseManualMovementConfirmationText_({
      direction: "OUT",
      product_id: "product-1",
      reason_code: "OFFLINE_SALE",
      effective_at: "not-a-date",
      quantity: 3,
      unit_sale_price: 20
    }, "Product A", "Продажа вне системы", "");
    includes(text, "Движение: Расход");
    includes(text, "Количество: 3 шт.");
    includes(text, "списано со склада");
    includes(text, "FIFO-распределения расхода");
    includes(text, "Цена продажи за единицу: 20.00 ₽");
    includes(text, "Выручка вне системы: 60.00 ₽");
  });

  test("order transition domain enforces allowed source-to-target state edges", function () {
    equal(DI3_ORDER_ALLOWED_TRANSITIONS["Новый"].join("|"), "В пути|Отменен");
    equal(DI3_ORDER_ALLOWED_TRANSITIONS["В пути"].join("|"), "Завершен|Возвращается");
    equal(DI3_ORDER_ALLOWED_TRANSITIONS["Возвращается"].join("|"), "Возврат");
    equal(DI3_ORDER_ALLOWED_TRANSITIONS["Завершен"].length, 0);
  });
  test("order domain rejects an invalid transition before dispatch, return or status writes", function () {
    var originals = {
      withLock: di3WithLock,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      findOrder: di3FindOrderByNumber,
      dispatch: di3DispatchOrder_,
      returnOrder: di3ReturnOrder_,
      changeStatus: di3ChangeOrderNonStockStatus_
    };
    var events = [];
    try {
      di3WithLock = function (callback) { events.push("lock"); return callback(); };
      di3EnsureCoreFoundationSchemas = function () { events.push("ensure_schemas"); };
      di3FindOrderByNumber = function (number) {
        events.push("find:" + number);
        return { order_number: number, status: "Новый" };
      };
      di3DispatchOrder_ = function () { events.push("dispatch"); };
      di3ReturnOrder_ = function () { events.push("return"); };
      di3ChangeOrderNonStockStatus_ = function () { events.push("status_write"); };

      var caught = null;
      try { di3AdvanceOrderStatus("ORD-INVALID", DI3_ORDER_STATUS.COMPLETED, "2027-01-02T10:00:00Z"); }
      catch (error) { caught = error; }
      equal(!!caught, true);
      includes(caught.message, "Недопустимый переход статуса заказа");
      equal(events.join("|"), "lock|ensure_schemas|find:ORD-INVALID",
        "invalid transition must be rejected before dispatch, return or status mutation");
    } finally {
      di3WithLock = originals.withLock;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      di3FindOrderByNumber = originals.findOrder;
      di3DispatchOrder_ = originals.dispatch;
      di3ReturnOrder_ = originals.returnOrder;
      di3ChangeOrderNonStockStatus_ = originals.changeStatus;
    }
  });
  test("mutating system menu items visibly indicate confirmation or deliberate action", function () {
    var source = di3BuildMenus_.toString();
    ["Восстановить незавершённые операции…", "Снять карантин операции после ручной сверки…", "Разрешить FIFO quarantine после ручной сверки…", "Пересчитать FIFO в копейках…", "Перестроить FIFO полностью…", "Открыть последний закрытый месяц…", "Восстановить в новую таблицу…"].forEach(function (label) {
      includes(source, label);
    });
  });

  test("period close and reopen append immutable PeriodLocks events", function () {
    var closeSource = di3CloseAccountingPeriod.toString();
    var reopenSource = di3ReopenAccountingPeriod.toString();
    includes(closeSource, 'di3AppendTableRows("PeriodLocks", [row])');
    includes(reopenSource, 'di3AppendTableRows("PeriodLocks", [row])');
    equal(closeSource.indexOf(".setValues("), -1, "Period close must not overwrite an event");
    equal(reopenSource.indexOf(".setValues("), -1, "Period reopen must not overwrite an event");
  });
  test("PeriodGuard derives current state from the last event for each period", function () {
    var latestSource = di3GetLatestLockedPeriod_.toString();
    var eventSource = di3GetLatestPeriodEvents_.toString();
    includes(latestSource, "di3GetLatestPeriodEvents_()");
    includes(latestSource, 'item.status === "LOCKED"');
    includes(eventSource, "item.row_number > previous.row_number");
  });
  test("period status exposes one latest event per period with actor and reason", function () {
    var source = di3GetPeriodGuardStatus.toString();
    includes(source, "di3GetLatestPeriodEvents_()");
    ["locked_by", "reopened_by", "reopen_reason"].forEach(function (field) { includes(source, field); });
  });


  test("actor identity capture distinguishes identified and unavailable Sessions", function () {
    var identified = di3CaptureActorContext_({
      getActiveUser: function () { return { getEmail: function () { return "initiator@example.test"; } }; }
    });
    equal(identified.email, "initiator@example.test");
    equal(identified.identity_status, "IDENTIFIED");
    equal(identified.identity_source, "ACTIVE_USER");

    var empty = di3CaptureActorContext_({
      getActiveUser: function () { return { getEmail: function () { return ""; } }; }
    });
    equal(empty.email, "");
    equal(empty.identity_status, "UNAVAILABLE");
    equal(empty.identity_source, "NONE");

    var unavailable = di3CaptureActorContext_({
      getActiveUser: function () { throw new Error("identity unavailable"); }
    });
    equal(unavailable.email, "");
    equal(unavailable.identity_status, "UNAVAILABLE");
    equal(unavailable.identity_source, "NONE");

    var source = di3CaptureActorContext_.toString();
    equal(source.indexOf("getEffectiveUser"), -1, "Effective user must never be used as a fallback");
    includes(di3GetActorEmail_.toString(), "di3CaptureActorContext_()");
    var requeueSource = di3RequeueQuarantinedOperation.toString();
    includes(requeueSource, "di3GetActorEmail()");
    equal(requeueSource.indexOf("di3SettingsActor_()"), -1);
  });

  test("operation-backed domain audit uses the immutable initiator, not the recovery executor", function () {
    var originalFind = di3FindRowByFirstColumn_;
    var originalGetActor = di3GetActorEmail_;
    var originalInitiator = di3GetOperationInitiatorActor_;
    var originalCurrency = di3GetBaseCurrency_;
    try {
      di3FindRowByFirstColumn_ = function (table, operationId) {
        equal(table, "Operations");
        if (operationId === "operation-a") return { values: ["operation-a", "", "", "", "", "COMMITTED", "", "", "", "", "user-a@example.test"] };
        if (operationId === "operation-empty") return { values: ["operation-empty", "", "", "", "", "COMMITTED", "", "", "", "", ""] };
        return null;
      };
      di3GetActorEmail_ = function () { return "recovery-user-b@example.test"; };
      equal(di3GetOperationInitiatorActor_("operation-a"), "user-a@example.test");
      equal(di3GetOperationInitiatorActor_("operation-empty"), "", "A blank persisted initiator must stay blank");
      equal(di3GetOperationInitiatorActor_(""), "recovery-user-b@example.test", "Non-operation events use the current actor");
      equal(di3GetOperationInitiatorActor_("missing-operation"), "", "A missing operation must not be attributed to the current executor");

      di3GetOperationInitiatorActor_ = function () { return "user-a@example.test"; };
      di3GetBaseCurrency_ = function () { return "RUB"; };
      var dispatch = di3BuildOrderDispatchRows_("operation-a", {
        order_id: "order-1", order_number: "ORD-1", dispatched_at: "2026-11-25T10:00:00Z",
        recorded_at: "2026-11-25T10:01:00Z",
        lines: [{ movement_id: "move-out", event_key: "evt-out", product_id: "product-1", ledger_sequence: 1, quantity: 1,
          display_code: "P-1", sale_unit_price: 100, line_revenue: 100 }]
      });
      equal(dispatch.details[0][8], "user-a@example.test", "Dispatch detail must record the initiator");
      equal(dispatch.ledger[0][12], 1, "Dispatch ledger row must persist its assigned sequence");

      var returned = di3BuildOrderReturnRows_("operation-a", {
        order_id: "order-1", order_number: "ORD-1", returned_at: "2026-11-25T12:00:00Z",
        recorded_at: "2026-11-25T12:01:00Z",
        lines: [{ movement_id: "move-in", event_key: "evt-in", product_id: "product-1", ledger_sequence: 2, quantity: 1,
          display_code: "P-1", cost_status: "KNOWN", original_dispatch_movement_id: "move-out",
          source_lot_id: "lot-1", lot_id: "lot-return", pack_variant_id: "pack-1", unit_cost: 50, total_cost_minor: 5000 }]
      });
      equal(returned.details[0][8], "user-a@example.test", "Return detail must record the initiator");
      equal(returned.ledger[0][12], 2, "Return ledger row must persist its assigned sequence");

      var receipt = di3BuildSupplyReceiptRows_("operation-a", {
        supply_id: "supply-1", supply_number: "SUP-1",
        lines: [{ movement_id: "move-supply", event_key: "evt-supply", product_id: "product-1", ledger_sequence: 3,
          quantity: 1, display_code: "P-1", cost_status: "KNOWN",
          effective_at: "2026-11-25T12:00:00Z", recorded_at: "2026-11-25T12:01:00Z",
          lot_id: "lot-supply", pack_variant_id: "pack-1", unit_cost: 50, total_cost_minor: 5000,
          supply_item_id: "item-1" }]
      });
      equal(receipt.details[0][8], "user-a@example.test", "Supply receipt detail must record the initiator");
      equal(receipt.ledger[0][12], 3, "Supply ledger row must persist its assigned sequence");
    } finally {
      di3FindRowByFirstColumn_ = originalFind;
      di3GetActorEmail_ = originalGetActor;
      di3GetOperationInitiatorActor_ = originalInitiator;
      di3GetBaseCurrency_ = originalCurrency;
    }
    includes(di3EnsureOrderStatusHistory_.toString(), "di3GetOperationInitiatorActor");
    includes(di3EnsureSupplyStatusHistory_.toString(), "di3GetOperationInitiatorActor");
    includes(di3BuildSupplyReceiptRows_.toString(), "di3GetOperationInitiatorActor");
    includes(di3ApplyManualStockOperation_.toString(), "di3GetOperationInitiatorActor");
    includes(di3BuildOrderDispatchRows_.toString(), "di3GetOperationInitiatorActor");
    includes(di3BuildOrderReturnRows_.toString(), "di3GetOperationInitiatorActor");
  });

  test("remaining manual and administrative audit writers use the centralized actor accessor", function () {
    includes(di3RequeueQuarantinedOperation.toString(), "di3GetActorEmail()");
    equal(di3RequeueQuarantinedOperation.toString().indexOf("di3SettingsActor_()"), -1);
    includes(di3RequeueQuarantinedOperation.toString(), '"MANUAL_REOPEN"');
    includes(di3CloseAccountingPeriod.toString(), "di3GetActorEmail()");
    includes(di3ReopenAccountingPeriod.toString(), "di3GetActorEmail()");
    includes(di3CreateSchemaMigrationRecord_.toString(), "di3GetActorEmail()");
    includes(di3BuildSupplyFullEditOperationPayload_.toString(), "edited_by: di3GetActorEmail()");
    includes(di3ApplySupplyDocumentEditOperation_.toString(), "di3EnsureSupplyStatusHistory");
    equal(di3ApplySupplyDocumentEditOperation_.toString().indexOf("payload.edited_by"), -1,
      "full-edit history actor must come from the immutable Operations initiator via the shared history writer");
  });

  test("operation attempt diagnostics preserve the executor actor across recovery and manual review", function () {
    var originalGetSpreadsheet = di3GetSpreadsheet_;
    var originalReadTableValues = di3ReadTableValues_;
    try {
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) { return name === "OperationAttempts" ? {} : null; } };
      };
      di3ReadTableValues_ = function (name) {
        if (name !== "OperationAttempts") throw new Error("Unexpected table read: " + name);
        return [
          ["attempt-a", "operation-1", 1, "ORDER_DISPATCH", "PREPARED", "INITIAL",
            "2026-11-25T10:00:00Z", "2026-11-25T10:00:01Z", "INTERRUPTED", "EXECUTION_INTERRUPTED", "timeout", "user-a@example.test"],
          ["review-c", "operation-1", 0, "ORDER_DISPATCH", "QUARANTINED", "MANUAL_REOPEN",
            "2026-11-25T10:05:00Z", "2026-11-25T10:05:00Z", "REQUEUE_REQUESTED", "MANUAL_REVIEW", "reviewed", "user-c@example.test"],
          ["attempt-b", "operation-1", 2, "ORDER_DISPATCH", "RETRYABLE", "RECOVERY",
            "2026-11-25T10:06:00Z", "2026-11-25T10:06:02Z", "COMMITTED", "", "", "user-b@example.test"]
        ];
      };
      var report = di3GetOperationAttemptStats_();
      var stats = report.by_operation_id["operation-1"];
      equal(stats.attempt_count, 1, "Only attempts after the latest manual reopen belong to the active retry epoch");
      equal(stats.last_attempt.actor, "user-b@example.test", "Latest recovery executor must be exposed");
      equal(stats.last_attempt.execution_mode, "RECOVERY");
      equal(report.manual_reviews.length, 1);
      equal(report.manual_reviews[0].actor, "user-c@example.test", "Manual reviewer must remain visible");
      equal(report.manual_reviews[0].execution_mode, "MANUAL_REOPEN");
    } finally {
      di3GetSpreadsheet_ = originalGetSpreadsheet;
      di3ReadTableValues_ = originalReadTableValues;
    }
  });

  test("installation preflight blocks unknown populated tabs but ignores managed and blank tabs", function () {
    function fakeSheet(name, lastRow, lastColumn, charts, hidden) {
      return {
        getName: function () { return name; },
        getLastRow: function () { return lastRow; },
        getLastColumn: function () { return lastColumn; },
        getCharts: function () { return new Array(charts || 0); },
        isSheetHidden: function () { return !!hidden; }
      };
    }
    var unexpected = di3FindUnexpectedPopulatedTabs_([
      fakeSheet("StockLedger", 20, 13, 0),
      fakeSheet("Продукты", 30, 21, 0),
      fakeSheet("Sheet1", 0, 0, 0),
      fakeSheet("Sheet1", 2, 2, 0),
      fakeSheet("Scratch", 4, 3, 0, true),
      fakeSheet("Imported chart", 0, 0, 1)
    ]);
    equal(unexpected.length, 3);
    equal(unexpected[0].name, "Sheet1");
    equal(unexpected[1].name, "Scratch");
    equal(unexpected[1].hidden, true);
    equal(unexpected[2].name, "Imported chart");
  });

  test("clean baseline accepts a genuinely empty unversioned workbook", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      di3GetSpreadsheet_ = function () { return { getSheetByName: function () { return null; } }; };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      var state = di3GetCleanBaselineState_();
      equal(state.eligible, true);
      equal(state.current_version, 0);
      equal(state.record, null);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean baseline rejects an unversioned workbook containing business rows", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var headers = DI3_TABLE_SCHEMAS.Products.slice();
      var productSheet = {
        getLastRow: function () { return 2; },
        getLastColumn: function () { return headers.length; },
        getMaxColumns: function () { return headers.length; },
        getRange: function () { return { getDisplayValues: function () { return [headers]; } }; }
      };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) { return name === "Products" ? productSheet : null; } };
      };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      equal(di3GetCleanBaselineState_().eligible, false);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean baseline rejects populated managed workspaces before first adoption", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var workspaceSheet = {
        getLastRow: function () { return 8; },
        getLastColumn: function () { return 5; },
        getCharts: function () { return []; }
      };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) { return name === "Продукты" ? workspaceSheet : null; } };
      };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      var populatedState = di3GetCleanBaselineState_();
      equal(populatedState.eligible, false);
      equal(populatedState.issues.some(function (issue) { return issue.indexOf("пользовательского листа") >= 0; }), true);

      workspaceSheet = {
        getLastRow: function () { return 0; },
        getLastColumn: function () { return 0; },
        getCharts: function () { return []; }
      };
      equal(di3GetCleanBaselineState_().eligible, true,
        "An existing but genuinely empty managed workspace must not block clean installation");
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean baseline rejects legacy or partially mismatched system headers", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var headers = DI3_TABLE_SCHEMAS.Products.slice();
      headers[0] = "legacy_product_id";
      var productSheet = {
        getLastRow: function () { return 1; },
        getLastColumn: function () { return headers.length; },
        getMaxColumns: function () { return headers.length; },
        getRange: function () { return { getDisplayValues: function () { return [headers]; } }; }
      };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) { return name === "Products" ? productSheet : null; } };
      };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      equal(di3GetCleanBaselineState_().eligible, false);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("completed clean baseline remains recognizable after normal business rows exist", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var headers = DI3_TABLE_SCHEMAS.Products.slice();
      var productSheet = {
        getLastRow: function () { return 2; },
        getLastColumn: function () { return headers.length; },
        getMaxColumns: function () { return headers.length; },
        getRange: function () { return { getDisplayValues: function () { return [headers]; } }; }
      };
      function headerOnlySheet(name) {
        var expected = DI3_TABLE_SCHEMAS[name];
        return {
          getLastRow: function () { return 1; },
          getLastColumn: function () { return expected.length; },
          getMaxColumns: function () { return expected.length; },
          getRange: function () { return { getDisplayValues: function () { return [expected]; } }; }
        };
      }
      var metaSheet = headerOnlySheet("_AppMeta");
      var migrationSheet = headerOnlySheet("SchemaMigrations");
      var record = { migration_key: DI3_CLEAN_BASELINE_MIGRATION_KEY, from_schema_version: 0,
        to_schema_version: DI3_SCHEMA_VERSION, status: "COMPLETED", row_number: 2 };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) {
          if (name === "Products") return productSheet;
          if (DI3_TABLE_SCHEMAS[name]) return headerOnlySheet(name);
          return null;
        } };
      };
      di3GetSchemaVersion_ = function () { return DI3_SCHEMA_VERSION; };
      di3GetSchemaMigrationRows_ = function () { return [record]; };
      var state = di3GetCleanBaselineState_();
      equal(state.eligible, true);
      equal(state.record.status, "COMPLETED");
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean install Dry Run proposes one final baseline, not the RC8 migration chain", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      di3GetSpreadsheet_ = function () { return { getSheetByName: function () { return null; } }; };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      var report = di3GetSchemaVersioningReport_();
      equal(report.status, "READY");
      equal(report.installation_path, "CLEAN_FINAL_BASELINE");
      equal(report.planned_changes.length, 1);
      equal(report.planned_changes[0].migration_key, DI3_CLEAN_BASELINE_MIGRATION_KEY);
      equal(report.planned_changes.some(function (item) { return String(item.migration_key).indexOf("RC8_") === 0; }), false);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("unversioned populated workbook is blocked instead of being adopted as clean or legacy", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var headers = DI3_TABLE_SCHEMAS.Products.slice();
      var productSheet = {
        getLastRow: function () { return 2; },
        getLastColumn: function () { return headers.length; },
        getMaxColumns: function () { return headers.length; },
        getRange: function () { return { getDisplayValues: function () { return [headers]; } }; }
      };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) { return name === "Products" ? productSheet : null; } };
      };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      var report = di3GetSchemaVersioningReport_();
      equal(report.status, "BLOCKED");
      equal(report.installation_path, "UNRECOGNIZED_OR_DAMAGED");
      equal(report.planned_changes.length, 0);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("interrupted clean baseline with STARTED record can resume after header revalidation", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var headers = DI3_TABLE_SCHEMAS.Products.slice();
      var productSheet = {
        getLastRow: function () { return 2; },
        getLastColumn: function () { return headers.length; },
        getMaxColumns: function () { return headers.length; },
        getRange: function () { return { getDisplayValues: function () { return [headers]; } }; }
      };
      function headerOnlySheet(name) {
        var expected = DI3_TABLE_SCHEMAS[name];
        return {
          getLastRow: function () { return 1; },
          getLastColumn: function () { return expected.length; },
          getMaxColumns: function () { return expected.length; },
          getRange: function () { return { getDisplayValues: function () { return [expected]; } }; }
        };
      }
      var record = { migration_key: DI3_CLEAN_BASELINE_MIGRATION_KEY, from_schema_version: 0,
        to_schema_version: DI3_SCHEMA_VERSION, status: "STARTED", row_number: 2 };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) {
          if (name === "Products") return productSheet;
          if (DI3_TABLE_SCHEMAS[name]) return headerOnlySheet(name);
          return null;
        } };
      };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return [record]; };
      var state = di3GetCleanBaselineState_();
      equal(state.eligible, true);
      var report = di3GetSchemaVersioningReport_();
      equal(report.status, "READY");
      equal(report.planned_changes.length, 1);
      equal(report.planned_changes[0].type, "RESUME_CLEAN_FINAL_BASELINE");
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean baseline rejects a duplicate or version-mismatched journal identity", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      function headerOnlySheet(name) {
        var expected = DI3_TABLE_SCHEMAS[name];
        return {
          getLastRow: function () { return 1; },
          getLastColumn: function () { return expected.length; },
          getMaxColumns: function () { return expected.length; },
          getRange: function () { return { getDisplayValues: function () { return [expected]; } }; }
        };
      }
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) {
          return DI3_TABLE_SCHEMAS[name] ? headerOnlySheet(name) : null;
        } };
      };
      di3GetSchemaVersion_ = function () { return DI3_SCHEMA_VERSION; };
      var record = { migration_key: DI3_CLEAN_BASELINE_MIGRATION_KEY, from_schema_version: 0,
        to_schema_version: DI3_SCHEMA_VERSION, status: "COMPLETED", row_number: 2 };
      di3GetSchemaMigrationRows_ = function () { return [record, Object.assign({}, record, { row_number: 3 })]; };
      equal(di3GetCleanBaselineState_().eligible, false, "Duplicate baseline rows must be rejected");
      di3GetSchemaMigrationRows_ = function () {
        return [{ migration_key: DI3_CLEAN_BASELINE_MIGRATION_KEY, from_schema_version: 0,
          to_schema_version: DI3_SCHEMA_VERSION, status: "STARTED", row_number: 2 }];
      };
      di3GetSchemaVersion_ = function () { return 1; };
      equal(di3GetCleanBaselineState_().eligible, false, "Unexpected version must be rejected");
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean baseline rejects populated columns outside the target table schema", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      var headers = DI3_TABLE_SCHEMAS.Products.slice();
      var productSheet = {
        getLastRow: function () { return 1; },
        getLastColumn: function () { return headers.length + 1; },
        getMaxColumns: function () { return headers.length + 1; },
        getRange: function () { return { getDisplayValues: function () { return [headers]; } }; }
      };
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) { return name === "Products" ? productSheet : null; } };
      };
      di3GetSchemaVersion_ = function () { return 0; };
      di3GetSchemaMigrationRows_ = function () { return []; };
      equal(di3GetCleanBaselineState_().eligible, false);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("completed clean baseline blocks setup when a required system table is missing", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      function headerOnlySheet(name) {
        var expected = DI3_TABLE_SCHEMAS[name];
        return {
          getLastRow: function () { return 1; },
          getLastColumn: function () { return expected.length; },
          getMaxColumns: function () { return expected.length; },
          getRange: function () { return { getDisplayValues: function () { return [expected]; } }; }
        };
      }
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) {
          return name === "_AppMeta" || name === "SchemaMigrations" ? headerOnlySheet(name) : null;
        } };
      };
      di3GetSchemaVersion_ = function () { return DI3_SCHEMA_VERSION; };
      di3GetSchemaMigrationRows_ = function () {
        return [{ migration_key: DI3_CLEAN_BASELINE_MIGRATION_KEY, from_schema_version: 0,
          to_schema_version: DI3_SCHEMA_VERSION, status: "COMPLETED", row_number: 2 }];
      };
      var state = di3GetCleanBaselineState_();
      equal(state.eligible, false);
      equal(state.issues.some(function (issue) { return issue.indexOf("Products") >= 0; }), true);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("completed clean baseline rejects a system table whose entire header row was cleared", function () {
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalVersion = di3GetSchemaVersion_;
    var originalRows = di3GetSchemaMigrationRows_;
    try {
      function headerSheet(name, blankHeader) {
        var expected = DI3_TABLE_SCHEMAS[name];
        var values = blankHeader ? expected.map(function () { return ""; }) : expected.slice();
        return {
          getLastRow: function () { return name === "Products" ? 2 : 1; },
          getLastColumn: function () { return expected.length; },
          getMaxColumns: function () { return expected.length; },
          getRange: function () { return { getDisplayValues: function () { return [values]; } }; }
        };
      }
      di3GetSpreadsheet_ = function () {
        return { getSheetByName: function (name) {
          return DI3_TABLE_SCHEMAS[name] ? headerSheet(name, name === "Products") : null;
        } };
      };
      di3GetSchemaVersion_ = function () { return DI3_SCHEMA_VERSION; };
      di3GetSchemaMigrationRows_ = function () {
        return [{ migration_key: DI3_CLEAN_BASELINE_MIGRATION_KEY, from_schema_version: 0,
          to_schema_version: DI3_SCHEMA_VERSION, status: "COMPLETED", row_number: 2 }];
      };
      var state = di3GetCleanBaselineState_();
      equal(state.eligible, false);
      equal(state.issues.some(function (issue) {
        return issue.indexOf("Products") >= 0 && issue.indexOf("заголовков") >= 0;
      }), true);
    } finally {
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3GetSchemaVersion_ = originalVersion;
      di3GetSchemaMigrationRows_ = originalRows;
    }
  });

  test("clean baseline adoption writes one final journal record and reruns idempotently", function () {
    var originals = {
      report: di3GetSchemaVersioningReport_,
      validate: di3ValidateExistingCoreSchemas_,
      spreadsheet: di3GetSpreadsheet_,
      state: di3GetCleanBaselineState_,
      version: di3GetSchemaVersion_,
      rows: di3GetSchemaMigrationRows_,
      create: di3CreateSchemaMigrationRecord_,
      setMeta: di3SetAppMetaValue_,
      setStatus: di3SetSchemaMigrationStatus_
    };
    var version = 0;
    var records = [];
    var createCount = 0;
    var statusWriteCount = 0;
    try {
      di3GetSchemaVersioningReport_ = function () { return { issues: [] }; };
      di3ValidateExistingCoreSchemas_ = function () { return []; };
      di3GetSpreadsheet_ = function () { return { getSheetByName: function () { return {}; } }; };
      di3GetCleanBaselineState_ = function () {
        return { eligible: true, record: records.length ? records[0] : null };
      };
      di3GetSchemaVersion_ = function () { return version; };
      di3GetSchemaMigrationRows_ = function () { return records; };
      di3CreateSchemaMigrationRecord_ = function (definition) {
        createCount++;
        records.push({
          migration_key: definition.key, from_schema_version: definition.from,
          to_schema_version: definition.to, status: "STARTED", row_number: 2
        });
        return records[0];
      };
      di3SetAppMetaValue_ = function (key, value) {
        equal(key, "schema_version");
        version = value;
      };
      di3SetSchemaMigrationStatus_ = function (rowNumber, status) {
        equal(rowNumber, 2);
        records[0].status = status;
        statusWriteCount++;
      };

      var first = di3EnsureSchemaVersioning_(null);
      equal(first.installation_path, "CLEAN_FINAL_BASELINE");
      equal(first.status, "INITIALIZED_CLEAN_BASELINE");
      equal(version, DI3_SCHEMA_VERSION);
      equal(records.length, 1);
      equal(records[0].migration_key, DI3_CLEAN_BASELINE_MIGRATION_KEY);
      equal(records[0].status, "COMPLETED");
      equal(createCount, 1);
      equal(statusWriteCount, 1);

      var second = di3EnsureSchemaVersioning_(null);
      equal(second.installation_path, "CLEAN_FINAL_BASELINE");
      equal(second.status, "CURRENT");
      equal(records.length, 1, "Rerun must not append another baseline record");
      equal(createCount, 1, "Rerun must not recreate the baseline");
      equal(statusWriteCount, 1, "Rerun must not rewrite a completed journal row");

      // Simulate interruption after schema_version was written but before
      // the clean-baseline journal row was marked COMPLETED.
      records[0].status = "STARTED";
      var resumed = di3EnsureSchemaVersioning_(null);
      equal(resumed.status, "RESUMED_CLEAN_BASELINE");
      equal(version, DI3_SCHEMA_VERSION, "Recovery must not rewrite an already-correct version");
      equal(records.length, 1, "Recovery must reuse the original baseline row");
      equal(createCount, 1, "Recovery must not create a duplicate baseline row");
      equal(records[0].status, "COMPLETED");
      equal(statusWriteCount, 2, "Recovery must complete the existing journal row once");
    } finally {
      di3GetSchemaVersioningReport_ = originals.report;
      di3ValidateExistingCoreSchemas_ = originals.validate;
      di3GetSpreadsheet_ = originals.spreadsheet;
      di3GetCleanBaselineState_ = originals.state;
      di3GetSchemaVersion_ = originals.version;
      di3GetSchemaMigrationRows_ = originals.rows;
      di3CreateSchemaMigrationRecord_ = originals.create;
      di3SetAppMetaValue_ = originals.setMeta;
      di3SetSchemaMigrationStatus_ = originals.setStatus;
    }
  });

  test("F-14 lock probe treats a release-requested marker as inactive", function () {
    var now = 1795680000000;
    var active = { probe_id: "C06-test", token: "token-a", started_at_ms: now - 1000 };
    equal(di3TmpC06IsMarkerActive_(active, "C06-test", now), true,
      "A fresh marker without a release request must be active");
    equal(di3TmpC06IsMarkerActive_(Object.assign({}, active, { release_requested_at_ms: now }), "C06-test", now), false,
      "A marker written immediately before release must not be treated as an active lock");
    equal(di3TmpC06IsMarkerActive_(Object.assign({}, active, { started_at_ms: now - 120001 }), "C06-test", now), false,
      "An expired marker must not be active");
    equal(di3TmpC06IsMarkerActive_(active, "C06-other", now), false,
      "A marker for another probe ID must not be active");
    equal(di3TmpC06IsMarkerActive_({ probe_id: "C06-test", token: "token-a", started_at_ms: "bad" }, "C06-test", now), false,
      "A malformed marker must not be trusted");
  });

  test("F-14 two-session ScriptLock probe detects overlap without touching business tables", function () {
    var hold = di3TmpC06HoldScriptLock.toString();
    var contend = di3TmpC06ProbeContendedLock.toString();
    includes(hold, "LockService.getScriptLock()");
    includes(hold, "PropertiesService.getScriptProperties()");
    includes(hold, "release_requested_at_ms");
    includes(contend, "di3WithLock(function ()");
    includes(contend, "di3TmpC06IsMarkerActive_(marker, probeId, Date.now())");
    includes(contend, "OVERLAP_DETECTED");
    includes(contend, "CONTENDED");
    includes(contend, "ACQUIRED_AFTER_RELEASE");
    includes(hold, "business_data_touched: false");
    includes(contend, "business_data_touched: false");
    equal((hold.match(/StockLedger|StockLots|StockAllocations|V3_Orders|V3_Supplies/g) || []).length, 0);
    equal((contend.match(/StockLedger|StockLots|StockAllocations|V3_Orders|V3_Supplies/g) || []).length, 0);
  });

  test("F-13 backup flushes before snapshot/copy and records phase timings", function () {
    var internal = di3CreateSpreadsheetBackupInternal_.toString();
    var flush = internal.indexOf("SpreadsheetApp.flush()");
    var snapshot = internal.indexOf("di3GetSpreadsheetBackupSnapshot_(spreadsheet)");
    var copy = internal.indexOf("sourceFile.makeCopy(backupName, folder)");
    var verify = internal.indexOf("di3VerifySpreadsheetBackupSnapshot_(copiedSpreadsheet, sourceSheets)");
    equal(flush >= 0 && snapshot > flush && copy > snapshot && verify > copy, true,
      "flush must complete before snapshot/copy, and verification must inspect the copy");
    includes(internal, "typeof SpreadsheetApp.flush !== \"function\"");
    includes(internal, "flush_ms: flushMs");
    includes(internal, "source_snapshot_ms: snapshotMs");
    includes(internal, "drive_copy_ms: copyMs");
    includes(internal, "verification_ms: verificationMs");
    includes(internal, "created_at_utc: backupCreatedAt.toISOString()");
  });

  test("F-13 manual backup reports lock wait/hold duration and toasts after lock release", function () {
    var source = di3CreateSpreadsheetBackup.toString();
    var lock = source.indexOf("di3WithLock(");
    var toast = source.indexOf(".toast(");
    equal(lock >= 0 && toast > lock, true);
    includes(source, "lock_wait_ms");
    includes(source, "lock_held_ms");
  });

  test("manual warehouse movement uses separate date and required HH:mm inputs", function () {
    equal(DI3_WAREHOUSE_MANAGER_CELLS.effective_at, "B4");
    equal(DI3_WAREHOUSE_MANAGER_CELLS.effective_time, "C4");
    var setup = di3SetupWarehouseManager.toString();
    includes(setup, 'sheet.getRange("B4").setValue(initialParts.date)');
    includes(setup, 'sheet.getRange("C4").setNumberFormat("@").setValue(initialParts.time)');
    var submit = di3SubmitWarehouseManagerForm.toString();
    includes(submit, 'di3BuildEffectiveDateTime(values[1], sheet.getRange("C4").getDisplayValue()');
    includes(submit, "di3PostManualStockMovement(command)");
  });

  test("F-02 freezes business_date as the final v4 order column and a 3-to-4 migration", function () {
    equal(DI3_SCHEMA_VERSION, 4);
    equal(DI3_TABLE_SCHEMAS.V3_Orders.length, 30);
    equal(DI3_TABLE_SCHEMAS.V3_Orders[28], "commission_payer");
    equal(DI3_TABLE_SCHEMAS.V3_Orders[29], "business_date");
    var migration = DI3_SCHEMA_MIGRATION_DEFINITIONS.filter(function (item) {
      return item.key === "RC8_ORDER_BUSINESS_DATE_V4";
    })[0];
    equal(!!migration, true);
    equal(migration.from, 3);
    equal(migration.to, 4);
  });

  test("F-02 migration writes only column AD and preflight blocks ambiguous tail data", function () {
    var migrationSource = di3ApplyOrderBusinessDateMigration_.toString();
    includes(migrationSource, 'sheet.getRange(2, 30, updates.length, 1).setValues(updates)');
    includes(migrationSource, 'sheet.getRange(1, 30).setValue(targetHeader)');
    equal(migrationSource.indexOf('getRange(2, 1,') === -1, true,
      "Business-date backfill must not rewrite the existing order row prefix");
    var preflightSource = di3PreflightCoreSchemas_.toString();
    includes(preflightSource, "business_date");
    includes(preflightSource, "businessDateHeader");
    var historicalWorkflowSource = di3CreateHistoricalSale.toString();
    includes(historicalWorkflowSource, 'dispatchOperation.values[5]');
    includes(historicalWorkflowSource, 'persistedDispatchPayload.historical_mode !== true');
  });

  test("backup full-hash priority includes append-only FIFO archive and replay history", function () {
    ["StockLedger", "StockAllocations", "FifoAllocationRuns", "FifoAllocationArchive",
      "FifoLotCacheArchive", "FifoReplayEvents"].forEach(function (sheetName) {
      equal(DI3_BACKUP_HASH_PRIORITY_SHEETS.indexOf(sheetName) >= 0, true,
        "Backup priority must include " + sheetName);
    });
    includes(di3GetSpreadsheetBackupSnapshot_.toString(), "spreadsheet.getSheets()");
  });


  test("F-14 ScriptLock helper serializes nested work, flushes before release and releases after errors", function () {
    var runtimeGlobal = globalThis;
    var hadLockService = Object.prototype.hasOwnProperty.call(runtimeGlobal, "LockService");
    var originalLockService = runtimeGlobal.LockService;
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(runtimeGlobal, "SpreadsheetApp");
    var originalSpreadsheetApp = runtimeGlobal.SpreadsheetApp;
    var spreadsheetApp = originalSpreadsheetApp || {};
    var originalFlush = spreadsheetApp.flush;
    var originalDepth = DI3_SCRIPT_LOCK_DEPTH_;
    var events = [];
    try {
      runtimeGlobal.LockService = { getScriptLock: function () {
        events.push("getScriptLock");
        return {
          tryLock: function (timeout) { events.push("tryLock:" + timeout); return true; },
          releaseLock: function () { events.push("releaseLock"); }
        };
      } };
      runtimeGlobal.SpreadsheetApp = spreadsheetApp;
      spreadsheetApp.flush = function () { events.push("flush"); };

      di3WithLock(function () {
        events.push("outer");
        di3WithLock(function () { events.push("inner"); });
      });
      equal(events.join("|"), "getScriptLock|tryLock:20000|outer|inner|flush|releaseLock",
        "nested work must reuse one lock and flush before releasing it");

      events = [];
      var caught = null;
      try {
        di3WithLock(function () { events.push("throw"); throw new Error("expected callback failure"); });
      } catch (error) { caught = error; }
      equal(!!caught, true, "callback errors must propagate");
      equal(events.join("|"), "getScriptLock|tryLock:20000|throw|flush|releaseLock",
        "flush and release must still happen after callback failure");
      equal(DI3_SCRIPT_LOCK_DEPTH_, 0, "lock depth must reset after errors");

      events = [];
      runtimeGlobal.LockService.getScriptLock = function () {
        events.push("getScriptLock");
        return {
          tryLock: function (timeout) { events.push("tryLock:" + timeout); return false; },
          releaseLock: function () { events.push("releaseLock"); }
        };
      };
      var callbackRan = false;
      caught = null;
      try { di3WithLock(function () { callbackRan = true; }); }
      catch (error) { caught = error; }
      equal(!!caught, true, "lock contention must fail closed");
      equal(callbackRan, false, "business callback must not run without the lock");
      equal(events.join("|"), "getScriptLock|tryLock:20000",
        "failed acquisition must not flush or release an unacquired lock");
      equal(DI3_SCRIPT_LOCK_DEPTH_, 0, "lock depth must remain clear after acquisition failure");
    } finally {
      if (hadLockService) runtimeGlobal.LockService = originalLockService;
      else delete runtimeGlobal.LockService;
      if (hadSpreadsheetApp) {
        originalSpreadsheetApp.flush = originalFlush;
        runtimeGlobal.SpreadsheetApp = originalSpreadsheetApp;
      } else {
        delete runtimeGlobal.SpreadsheetApp;
      }
      DI3_SCRIPT_LOCK_DEPTH_ = originalDepth;
    }
  });


  test("settings repository owns target margin lookup and does not call warehouse presentation", function () {
    var settingsSource = di3GetTargetGrossMargin_.toString();
    includes(settingsSource, 'di3GetSettingValue_("target_gross_margin", null)');
    includes(settingsSource, 'getSheetByName("Склад")');
    equal(di3SettingsOnEdit.toString().indexOf("di3RefreshWarehouseDashboard()"), -1,
      "settings edit handler must not invoke a presentation refresh");
    includes(di3SettingsOnEdit.toString(), "refresh_warehouse_dashboard: true");
  });

  test("settings event dispatcher performs requested dashboard refresh and preserves failure feedback", function () {
    var originalHandler = di3SettingsOnEdit;
    var originalDashboard = di3RefreshWarehouseDashboard;
    var originalSettingsRefresh = di3RefreshSettingsWorkspace;
    var originalSpreadsheet = di3GetSpreadsheet_;
    var events = [];
    try {
      di3SettingsOnEdit = function () { events.push("settings"); return { refresh_warehouse_dashboard: true }; };
      di3RefreshWarehouseDashboard = function () { events.push("dashboard"); return { refreshed: true }; };
      di3RefreshSettingsWorkspace = function () { events.push("restore_settings"); };
      di3GetSpreadsheet_ = function () { return { toast: function (message, title) { events.push("toast:" + title); } }; };
      var event = { range: { getSheet: function () { return { getName: function () { return DI3_SETTINGS_WORKSPACE_SHEET; } }; } } };
      var result = di3UnifiedOnEdit(event);
      equal(result.refresh_warehouse_dashboard, true);
      equal(events.join("|"), "settings|dashboard|toast:Настройки");

      events = [];
      di3RefreshWarehouseDashboard = function () { events.push("dashboard"); throw new Error("dashboard unavailable"); };
      result = di3UnifiedOnEdit(event);
      equal(result.refresh_warehouse_dashboard, true);
      equal(events.join("|"), "settings|dashboard|restore_settings|toast:Настройки · ошибка");
    } finally {
      di3SettingsOnEdit = originalHandler;
      di3RefreshWarehouseDashboard = originalDashboard;
      di3RefreshSettingsWorkspace = originalSettingsRefresh;
      di3GetSpreadsheet_ = originalSpreadsheet;
    }
  });

  test("PeriodGuard reopen retry recognizes a persisted event after lost append acknowledgement", function () {
    var originals = {
      withLock: di3WithLock,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      normalizeText: globalThis.di3NormalizeText,
      latestEvent: di3GetLatestPeriodEvent_,
      latestLocked: di3GetLatestLockedPeriod_,
      actor: di3GetActorEmail,
      append: di3AppendTableRows
    };
    var events = [{
      period_key: "2026-10", period_start: new Date("2026-10-01T00:00:00Z"),
      period_end: new Date("2026-10-31T23:59:59Z"), status: "LOCKED",
      locked_at: new Date("2026-11-01T00:00:00Z"), locked_by: "actor",
      reopened_at: "", reopened_by: "", reopen_reason: "", note: "close note"
    }];
    var appendCalls = 0;
    try {
      di3WithLock = function (callback) { return callback(); };
      di3EnsureCoreFoundationSchemas = function () {};
      globalThis.di3NormalizeText = function (value) { return String(value || "").trim(); };
      di3GetLatestPeriodEvent_ = function (key) {
        var matches = events.filter(function (event) { return event.period_key === String(key); });
        return matches.length ? matches[matches.length - 1] : null;
      };
      di3GetLatestLockedPeriod_ = function () {
        var matches = events.filter(function (event) { return event.status === "LOCKED"; });
        return matches.length ? matches[matches.length - 1] : null;
      };
      di3GetActorEmail = function () { return "actor"; };
      di3AppendTableRows = function (table, batch) {
        if (table !== "PeriodLocks") throw new Error("Unexpected table " + table);
        appendCalls++;
        var row = batch[0];
        events.push({
          period_key: row[0], period_start: row[1], period_end: row[2], status: row[3],
          locked_at: row[4], locked_by: row[5], reopened_at: row[6],
          reopened_by: row[7], reopen_reason: row[8], note: row[9]
        });
        throw new Error("PeriodLocks append acknowledgement lost");
      };

      var firstError = null;
      try { di3ReopenAccountingPeriod("2026-10", "Исправление сверки"); }
      catch (error) { firstError = error; }
      equal(!!firstError, true);
      includes(firstError.message, "acknowledgement lost");
      equal(appendCalls, 1);

      var retry = di3ReopenAccountingPeriod("2026-10", "Исправление сверки");
      equal(retry.status, "ALREADY_REOPENED");
      equal(retry.reason, "Исправление сверки");
      equal(retry.reopened_by, "actor");
      equal(appendCalls, 1);
    } finally {
      di3WithLock = originals.withLock;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      globalThis.di3NormalizeText = originals.normalizeText;
      di3GetLatestPeriodEvent_ = originals.latestEvent;
      di3GetLatestLockedPeriod_ = originals.latestLocked;
      di3GetActorEmail = originals.actor;
      di3AppendTableRows = originals.append;
    }
  });

  test("PeriodGuard refuses to disguise a different reopen reason as an idempotent retry", function () {
    var originals = {
      withLock: di3WithLock,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      normalizeText: globalThis.di3NormalizeText,
      latestEvent: di3GetLatestPeriodEvent_,
      actor: di3GetActorEmail,
      append: di3AppendTableRows
    };
    var appendCalls = 0;
    try {
      di3WithLock = function (callback) { return callback(); };
      di3EnsureCoreFoundationSchemas = function () {};
      globalThis.di3NormalizeText = function (value) { return String(value || "").trim(); };
      di3GetLatestPeriodEvent_ = function () {
        return { period_key: "2026-10", status: "REOPENED", reopen_reason: "Старая причина", reopened_by: "actor" };
      };
      di3GetActorEmail = function () { return "actor"; };
      di3AppendTableRows = function () { appendCalls++; };
      var error = null;
      try { di3ReopenAccountingPeriod("2026-10", "Другая причина"); }
      catch (caught) { error = caught; }
      equal(!!error, true);
      includes(error.message, "другой причиной");
      equal(appendCalls, 0);
    } finally {
      di3WithLock = originals.withLock;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      globalThis.di3NormalizeText = originals.normalizeText;
      di3GetLatestPeriodEvent_ = originals.latestEvent;
      di3GetActorEmail = originals.actor;
      di3AppendTableRows = originals.append;
    }
  });

  test("PeriodGuard reopen retry succeeds when the first append failed before persistence", function () {
    var originals = {
      withLock: di3WithLock,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      normalizeText: globalThis.di3NormalizeText,
      latestEvent: di3GetLatestPeriodEvent_,
      latestLocked: di3GetLatestLockedPeriod_,
      actor: di3GetActorEmail,
      append: di3AppendTableRows
    };
    var events = [{
      period_key: "2026-10", period_start: new Date("2026-10-01T00:00:00Z"),
      period_end: new Date("2026-10-31T23:59:59Z"), status: "LOCKED",
      locked_at: new Date("2026-11-01T00:00:00Z"), locked_by: "actor",
      reopened_at: "", reopened_by: "", reopen_reason: "", note: "close note"
    }];
    var appendCalls = 0;
    try {
      di3WithLock = function (callback) { return callback(); };
      di3EnsureCoreFoundationSchemas = function () {};
      globalThis.di3NormalizeText = function (value) { return String(value || "").trim(); };
      di3GetLatestPeriodEvent_ = function (key) {
        var matches = events.filter(function (event) { return event.period_key === String(key); });
        return matches.length ? matches[matches.length - 1] : null;
      };
      di3GetLatestLockedPeriod_ = function () {
        var matches = events.filter(function (event) { return event.status === "LOCKED"; });
        return matches.length ? matches[matches.length - 1] : null;
      };
      di3GetActorEmail = function () { return "actor"; };
      di3AppendTableRows = function (table, batch) {
        if (table !== "PeriodLocks") throw new Error("Unexpected table " + table);
        appendCalls++;
        if (appendCalls === 1) throw new Error("append failed before persistence");
        var row = batch[0];
        events.push({
          period_key: row[0], period_start: row[1], period_end: row[2], status: row[3],
          locked_at: row[4], locked_by: row[5], reopened_at: row[6],
          reopened_by: row[7], reopen_reason: row[8], note: row[9]
        });
      };

      var firstError = null;
      try { di3ReopenAccountingPeriod("2026-10", "Исправление сверки"); }
      catch (error) { firstError = error; }
      equal(!!firstError, true);
      includes(firstError.message, "append failed before persistence");
      equal(appendCalls, 1);

      var retry = di3ReopenAccountingPeriod("2026-10", "Исправление сверки");
      equal(retry.status, "REOPENED");
      equal(appendCalls, 2);
      var confirmed = di3ReopenAccountingPeriod("2026-10", "Исправление сверки");
      equal(confirmed.status, "ALREADY_REOPENED");
      equal(appendCalls, 2);
    } finally {
      di3WithLock = originals.withLock;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      globalThis.di3NormalizeText = originals.normalizeText;
      di3GetLatestPeriodEvent_ = originals.latestEvent;
      di3GetLatestLockedPeriod_ = originals.latestLocked;
      di3GetActorEmail = originals.actor;
      di3AppendTableRows = originals.append;
    }
  });

  test("PeriodGuard does not confirm a malformed REOPENED event without a timestamp", function () {
    var originals = {
      withLock: di3WithLock,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      normalizeText: globalThis.di3NormalizeText,
      latestEvent: di3GetLatestPeriodEvent_,
      actor: di3GetActorEmail,
      append: di3AppendTableRows
    };
    var appendCalls = 0;
    try {
      di3WithLock = function (callback) { return callback(); };
      di3EnsureCoreFoundationSchemas = function () {};
      globalThis.di3NormalizeText = function (value) { return String(value || "").trim(); };
      di3GetLatestPeriodEvent_ = function () {
        return { period_key: "2026-10", status: "REOPENED", reopened_at: "", reopen_reason: "Причина" };
      };
      di3GetActorEmail = function () { return "actor"; };
      di3AppendTableRows = function () { appendCalls++; };
      var caught = null;
      try { di3ReopenAccountingPeriod("2026-10", "Причина"); }
      catch (error) { caught = error; }
      equal(!!caught, true);
      includes(caught.message, "не содержит корректную дату повторного открытия");
      equal(appendCalls, 0);
    } finally {
      di3WithLock = originals.withLock;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      globalThis.di3NormalizeText = originals.normalizeText;
      di3GetLatestPeriodEvent_ = originals.latestEvent;
      di3GetActorEmail = originals.actor;
      di3AppendTableRows = originals.append;
    }
  });

  test("operation recovery NO is behaviorally read-only and never enters ScriptLock", function () {
    var originals = {
      getReport: di3GetOperationRecoveryReport,
      buildText: di3BuildRecoverPendingOperationsConfirmationText,
      withLock: di3WithLock,
      ensureSchemas: di3EnsureStockCoreSchemas,
      recover: di3RecoverPreparedOperations,
      getSpreadsheet: di3GetSpreadsheet,
      refreshOrderRegister: di3RefreshOrderRegister
    };
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var events = [];
    var ui = {
      ButtonSet: { YES_NO: "YES_NO" },
      Button: { YES: "YES", NO: "NO" },
      alert: function () { events.push("confirm"); return "NO"; }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      di3GetOperationRecoveryReport = function () {
        events.push("preview");
        return { total: 1, eligible: 1, unsupported: [], quarantined: [] };
      };
      di3BuildRecoverPendingOperationsConfirmationText = function () {
        events.push("confirmation_text");
        return "preview";
      };
      di3WithLock = function (callback) {
        events.push("lock");
        return callback();
      };
      di3EnsureStockCoreSchemas = function () { events.push("schema_write"); };
      di3RecoverPreparedOperations = function () { events.push("recover_write"); return { recovered: 0, results: [] }; };
      di3GetSpreadsheet = function () { events.push("get_spreadsheet"); return { getSheetByName: function () { return null; } }; };
      di3RefreshOrderRegister = function () { events.push("refresh_register"); };

      var result = di3RecoverAllPendingOperations();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.recovered, 0);
      equal(events.join("|"), "preview|confirmation_text|confirm",
        "declining recovery must stop before lock, schema bootstrap or recovery handlers");
    } finally {
      di3GetOperationRecoveryReport = originals.getReport;
      di3BuildRecoverPendingOperationsConfirmationText = originals.buildText;
      di3WithLock = originals.withLock;
      di3EnsureStockCoreSchemas = originals.ensureSchemas;
      di3RecoverPreparedOperations = originals.recover;
      di3GetSpreadsheet = originals.getSpreadsheet;
      di3RefreshOrderRegister = originals.refreshOrderRegister;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
    }
  });

  test("operation recovery YES enters one lock and dispatches each registered recovery family", function () {
    var originals = {
      getReport: di3GetOperationRecoveryReport,
      buildText: di3BuildRecoverPendingOperationsConfirmationText,
      withLock: di3WithLock,
      ensureSchemas: di3EnsureStockCoreSchemas,
      recover: di3RecoverPreparedOperations,
      getSpreadsheet: di3GetSpreadsheet,
      refreshOrderRegister: di3RefreshOrderRegister
    };
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var events = [];
    var calls = [];
    var reportCount = 0;
    var lockCount = 0;
    var orderRecoveryIndex = -1;
    var refreshIndex = -1;
    var ui = {
      ButtonSet: { YES_NO: "YES_NO" },
      Button: { YES: "YES", NO: "NO" },
      alert: function () { events.push("confirm"); return "YES"; }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      di3GetOperationRecoveryReport = function () {
        reportCount++;
        events.push(reportCount === 1 ? "preview" : "final_report");
        return { unsupported: [], quarantined: [], total: 0 };
      };
      di3BuildRecoverPendingOperationsConfirmationText = function () {
        events.push("confirmation_text");
        return "preview";
      };
      di3WithLock = function (callback) {
        lockCount++;
        events.push("lock");
        return callback();
      };
      di3EnsureStockCoreSchemas = function () { events.push("ensure_schemas"); };
      di3RecoverPreparedOperations = function (types) {
        var type = types.join(",");
        calls.push(type);
        events.push("recover:" + type);
        if (types.indexOf("ORDER_CREATE") >= 0) orderRecoveryIndex = events.length - 1;
        return { recovered: types.indexOf("ORDER_CREATE") >= 0 ? 1 : 0, results: [] };
      };
      di3GetSpreadsheet = function () {
        events.push("get_spreadsheet");
        return { getSheetByName: function () { return null; } };
      };
      di3RefreshOrderRegister = function () {
        refreshIndex = events.length;
        events.push("refresh_register");
      };

      var result = di3RecoverAllPendingOperations();
      equal(result.recovery_report.total, 0);
      equal(result.orders.recovered, 1);
      equal(lockCount, 1, "all recovery families must execute inside exactly one ScriptLock wrapper");
      equal(calls.join("|"), "MANUAL_STOCK_MOVEMENT|SUPPLY_RECEIVE|SUPPLY_CORRECTION|SUPPLY_DOCUMENT_EDIT|ORDER_CREATE,ORDER_DISPATCH,ORDER_RETURN");
      equal(events[0], "preview");
      equal(events[1], "confirmation_text");
      equal(events[2], "confirm");
      equal(events[3], "lock");
      equal(events[4], "ensure_schemas");
      equal(events[events.length - 1], "final_report");
      equal(refreshIndex > orderRecoveryIndex, true,
        "order register refresh must occur after the order recovery handler returns");
    } finally {
      di3GetOperationRecoveryReport = originals.getReport;
      di3BuildRecoverPendingOperationsConfirmationText = originals.buildText;
      di3WithLock = originals.withLock;
      di3EnsureStockCoreSchemas = originals.ensureSchemas;
      di3RecoverPreparedOperations = originals.recover;
      di3GetSpreadsheet = originals.getSpreadsheet;
      di3RefreshOrderRegister = originals.refreshOrderRegister;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
    }
  });

  test("PeriodGuard reopen prompt cancellation does not call the domain mutation", function () {
    var originalStatus = di3GetPeriodGuardStatus;
    var originalReopen = di3ReopenAccountingPeriod;
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var events = [];
    var reopenCalls = 0;
    var ui = {
      ButtonSet: { OK: "OK", OK_CANCEL: "OK_CANCEL", YES_NO: "YES_NO" },
      Button: { OK: "OK", YES: "YES", NO: "NO" },
      prompt: function () {
        events.push("reason_prompt");
        return { getSelectedButton: function () { return "OK"; }, getResponseText: function () { return "Причина теста"; } };
      },
      alert: function (title) {
        events.push("alert:" + title);
        return "NO";
      }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      di3GetPeriodGuardStatus = function () { events.push("status_read"); return { locked_through: "2026-10" }; };
      di3ReopenAccountingPeriod = function () { reopenCalls++; events.push("reopen_write"); return { status: "REOPENED" }; };

      var result = di3PromptReopenAccountingPeriod();
      equal(result.status, "CANCELLED_BY_USER");
      equal(reopenCalls, 0);
      equal(events.join("|"), "status_read|reason_prompt|alert:Подтверди повторное открытие периода");
    } finally {
      di3GetPeriodGuardStatus = originalStatus;
      di3ReopenAccountingPeriod = originalReopen;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
    }
  });

  test("new order form cancellation leaves all cells untouched", function () {
    var originals = {
      getSheet: di3GetSheetOrThrow,
      hasChanges: di3HasUnsavedOrderFormChanges_,
      confirm: di3ConfirmOrderFormDiscard_
    };
    var rangeCalls = 0;
    var sheet = { getRange: function () { rangeCalls++; throw new Error("unexpected range mutation/read"); } };
    try {
      di3GetSheetOrThrow = function () { return sheet; };
      di3HasUnsavedOrderFormChanges_ = function () { return true; };
      di3ConfirmOrderFormDiscard_ = function () { return false; };

      var result = di3NewOrderForm();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.cleared, false);
      equal(rangeCalls, 0, "NO must return before accessing or clearing form ranges");
    } finally {
      di3GetSheetOrThrow = originals.getSheet;
      di3HasUnsavedOrderFormChanges_ = originals.hasChanges;
      di3ConfirmOrderFormDiscard_ = originals.confirm;
    }
  });

  test("new supply form cancellation preserves existing values and skips baseline refresh", function () {
    var originals = {
      getSheet: di3GetSheetOrThrow,
      shouldConfirm: di3ShouldConfirmSupplyFormDiscard_,
      hasChanges: di3HasUnsavedSupplyFormChanges_,
      confirm: di3ConfirmSupplyFormDiscard_,
      refreshDates: di3RefreshSupplyDatePanel_,
      setBaseline: di3SetSupplyFormStateBaseline_
    };
    var state = { fullEditMode: "", cleared: 0, set: 0, baseline: 0, refreshed: 0 };
    var sheet = {
      getRange: function () {
        return {
          getValue: function () { return state.fullEditMode; },
          clearContent: function () { state.cleared++; },
          setValue: function () { state.set++; }
        };
      }
    };
    try {
      di3GetSheetOrThrow = function () { return sheet; };
      di3ShouldConfirmSupplyFormDiscard_ = function () { return true; };
      di3HasUnsavedSupplyFormChanges_ = function () { return true; };
      di3ConfirmSupplyFormDiscard_ = function () { return false; };
      di3RefreshSupplyDatePanel_ = function () { state.refreshed++; };
      di3SetSupplyFormStateBaseline_ = function () { state.baseline++; };

      var result = di3NewSupplyForm();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.cleared, false);
      equal(state.cleared, 0);
      equal(state.set, 0);
      equal(state.baseline, 0);
      equal(state.refreshed, 0);
    } finally {
      di3GetSheetOrThrow = originals.getSheet;
      di3ShouldConfirmSupplyFormDiscard_ = originals.shouldConfirm;
      di3HasUnsavedSupplyFormChanges_ = originals.hasChanges;
      di3ConfirmSupplyFormDiscard_ = originals.confirm;
      di3RefreshSupplyDatePanel_ = originals.refreshDates;
      di3SetSupplyFormStateBaseline_ = originals.setBaseline;
    }
  });

  test("selected order transition NO does not call domain transition or clear one-shot date", function () {
    var originals = {
      getSelected: di3GetSelectedOrderRegisterRow_,
      findOrder: di3FindOrderByNumber,
      confirmationText: di3GetOrderTransitionConfirmationText_,
      advance: di3AdvanceOrderStatus
    };
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var advanceCalls = 0;
    var uiEvents = [];
    var ui = {
      ButtonSet: { YES_NO: "YES_NO" },
      Button: { YES: "YES", NO: "NO" },
      alert: function (title) { uiEvents.push(title); return "NO"; }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      di3GetSelectedOrderRegisterRow_ = function () {
        return { order_number: "ORD-TEST-1", order_id: "order-id-1", effective_at: "2027-01-02T10:00:00Z" };
      };
      di3FindOrderByNumber = function (number) {
        equal(number, "ORD-TEST-1");
        return { order_number: number, status: "Оформлен" };
      };
      di3GetOrderTransitionConfirmationText_ = function () { return "test confirmation"; };
      di3AdvanceOrderStatus = function () { advanceCalls++; return { status: "UPDATED" }; };

      var result = di3TransitionSelectedOrder_(DI3_ORDER_STATUS.IN_TRANSIT);
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.order_number, "ORD-TEST-1");
      equal(advanceCalls, 0, "NO must stop before the stock-affecting order transition");
      equal(uiEvents.length, 1);
    } finally {
      di3GetSelectedOrderRegisterRow_ = originals.getSelected;
      di3FindOrderByNumber = originals.findOrder;
      di3GetOrderTransitionConfirmationText_ = originals.confirmationText;
      di3AdvanceOrderStatus = originals.advance;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
    }
  });

  test("manual warehouse movement NO does not post stock or clear the form", function () {
    var originals = {
      getSpreadsheet: di3GetSpreadsheet,
      listProducts: di3ListActiveProductsForWarehouse,
      getCodeMap: di3GetProductPublicCodeMap,
      optionLabel: di3GetProductOptionLabelWithMap,
      reasonCode: di3GetWarehouseReasonCode_,
      buildDateTime: di3BuildEffectiveDateTime,
      requestToken: di3GetFormRequestToken,
      buildCommand: di3BuildManualMovementCommand,
      confirmationText: di3BuildWarehouseManualMovementConfirmationText_,
      post: di3PostManualStockMovement,
      rotateToken: di3RotateFormRequestToken,
      refreshViews: di3RefreshWarehouseViewsAfterCommit
    };
    var hadSpreadsheetApp = Object.prototype.hasOwnProperty.call(globalThis, "SpreadsheetApp");
    var originalSpreadsheetApp = globalThis.SpreadsheetApp;
    var hadUtilities = Object.prototype.hasOwnProperty.call(globalThis, "Utilities");
    var originalUtilities = globalThis.Utilities;
    var postCalls = 0;
    var clearCalls = 0;
    var setCalls = 0;
    var tokenRotations = 0;
    var refreshCalls = 0;
    var toastCalls = 0;
    var ui = {
      ButtonSet: { YES_NO: "YES_NO" },
      Button: { YES: "YES", NO: "NO" },
      alert: function () { return "NO"; }
    };
    var values = ["Приход", new Date("2027-01-02T10:00:00Z"), "TEST-PRODUCT", "Корректировка", 2, "KNOWN", 12.5, "", "test"];
    var sheet = {
      getRange: function (a1) {
        if (a1 === "B3:B11") return { getValues: function () { return values.map(function (value) { return [value]; }); } };
        if (a1 === "C4") return { getDisplayValue: function () { return "13:00"; } };
        return {
          clearContent: function () { clearCalls++; },
          setValue: function () { setCalls++; },
          setNumberFormat: function () { return this; }
        };
      }
    };
    try {
      globalThis.SpreadsheetApp = { getUi: function () { return ui; } };
      globalThis.Utilities = {};
      di3GetSpreadsheet = function () {
        return {
          getSheetByName: function (name) { equal(name, DI3_WAREHOUSE_MANAGER_SHEET); return sheet; },
          toast: function () { toastCalls++; }
        };
      };
      di3ListActiveProductsForWarehouse = function () { return [{ product_id: "product-1" }]; };
      di3GetProductPublicCodeMap = function () { return {}; };
      di3GetProductOptionLabelWithMap = function () { return "TEST-PRODUCT"; };
      di3GetWarehouseReasonCode_ = function () { return "ADJUSTMENT"; };
      di3BuildEffectiveDateTime = function () { return new Date("2027-01-02T10:00:00Z"); };
      di3GetFormRequestToken = function () { return "request-token"; };
      di3BuildManualMovementCommand = function (command) {
        return Object.assign({}, command, { quantity: 2, direction: "IN", note: "test" });
      };
      di3BuildWarehouseManualMovementConfirmationText_ = function () { return "test confirmation"; };
      di3PostManualStockMovement = function () { postCalls++; return { status: "COMMITTED", direction: "IN", quantity: 2 }; };
      di3RotateFormRequestToken = function () { tokenRotations++; };
      di3RefreshWarehouseViewsAfterCommit = function () { refreshCalls++; };

      var result = di3SubmitWarehouseManagerForm();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.direction, "IN");
      equal(result.quantity, 2);
      equal(postCalls, 0, "NO must not append a stock movement");
      equal(clearCalls, 0, "NO must preserve entered form values");
      equal(setCalls, 0, "NO must not reset date/time fields");
      equal(tokenRotations, 0, "NO must preserve the idempotency request token");
      equal(refreshCalls, 0);
      equal(toastCalls, 0);
    } finally {
      di3GetSpreadsheet = originals.getSpreadsheet;
      di3ListActiveProductsForWarehouse = originals.listProducts;
      di3GetProductPublicCodeMap = originals.getCodeMap;
      di3GetProductOptionLabelWithMap = originals.optionLabel;
      di3GetWarehouseReasonCode_ = originals.reasonCode;
      di3BuildEffectiveDateTime = originals.buildDateTime;
      di3GetFormRequestToken = originals.requestToken;
      di3BuildManualMovementCommand = originals.buildCommand;
      di3BuildWarehouseManualMovementConfirmationText_ = originals.confirmationText;
      di3PostManualStockMovement = originals.post;
      di3RotateFormRequestToken = originals.rotateToken;
      di3RefreshWarehouseViewsAfterCommit = originals.refreshViews;
      if (hadSpreadsheetApp) globalThis.SpreadsheetApp = originalSpreadsheetApp;
      else delete globalThis.SpreadsheetApp;
      if (hadUtilities) globalThis.Utilities = originalUtilities;
      else delete globalThis.Utilities;
    }
  });

  test("supply draft replacement NO restores the previous selector without loading or replacing the form", function () {
    var originals = {
      getSheet: di3GetSheetOrThrow,
      form: DI3_SUPPLY_FORM,
      getCurrentSupply: di3GetSupplyById,
      shouldConfirm: di3ShouldConfirmSupplyFormDiscard_,
      hasChanges: di3HasUnsavedSupplyFormChanges_,
      confirm: di3ConfirmSupplyFormDiscard_,
      findSupply: di3FindSupplyByNumber_
    };
    var writes = [];
    var findCalls = 0;
    var values = {};
    values.A1 = "";
    var sheet = {
      getRange: function (a1) {
        var current = {
          fullEditMode: "",
          pendingSelector: "SUP-NEW",
          selector: "SUP-OLD",
          editSupplyId: "supply-old-id",
          previousSelector: "SUP-OLD"
        };
        var key = Object.keys(current).filter(function (name) { return DI3_SUPPLY_FORM[name] === a1; })[0];
        return {
          getValue: function () { return key ? current[key] : ""; },
          setValue: function (value) { writes.push({ kind: "set", range: a1, value: value }); },
          clearContent: function () { writes.push({ kind: "clear", range: a1 }); }
        };
      }
    };
    try {
      DI3_SUPPLY_FORM = Object.assign({}, originals.form, {
        fullEditMode: "M9",
        pendingSelector: "N4",
        selector: "B2",
        editSupplyId: "M8",
        previousSelector: "N5"
      });
      di3GetSheetOrThrow = function () { return sheet; };
      di3GetSupplyById = function () { return { supply_number: "SUP-OLD" }; };
      di3ShouldConfirmSupplyFormDiscard_ = function () { return true; };
      di3HasUnsavedSupplyFormChanges_ = function () { return true; };
      di3ConfirmSupplyFormDiscard_ = function () { return false; };
      di3FindSupplyByNumber_ = function () { findCalls++; return null; };

      var result = di3LoadSelectedSupplyDraft();
      equal(result.status, "CANCELLED_BY_USER");
      equal(result.loaded, false);
      equal(findCalls, 0, "NO must stop before resolving or loading the requested supply");
      equal(writes.length, 2);
      equal(writes[0].kind, "set");
      equal(writes[0].range, "B2");
      equal(writes[0].value, "SUP-OLD");
      equal(writes[1].kind, "clear");
      equal(writes[1].range, "N4:N5");
    } finally {
      di3GetSheetOrThrow = originals.getSheet;
      DI3_SUPPLY_FORM = originals.form;
      di3GetSupplyById = originals.getCurrentSupply;
      di3ShouldConfirmSupplyFormDiscard_ = originals.shouldConfirm;
      di3HasUnsavedSupplyFormChanges_ = originals.hasChanges;
      di3ConfirmSupplyFormDiscard_ = originals.confirm;
      di3FindSupplyByNumber_ = originals.findSupply;
    }
  });

  test("setup BLOCKED preflight exits before any setup mutation", function () {
    var originals = {
      withLock: di3WithLock,
      dryRun: di3DryRunInstallation,
      ensureTimeZone: di3EnsureSpreadsheetTimeZone_,
      migrations: di3RunCoreSchemaMigrations_,
      ensureSchemas: di3EnsureCoreFoundationSchemas,
      recordVersion: di3RecordApplicationVersion_,
      ensureSettings: di3EnsureSettingsRepository_
    };
    var events = [];
    try {
      di3WithLock = function (callback) {
        events.push("lock");
        return callback();
      };
      di3DryRunInstallation = function () {
        events.push("preflight");
        return {
          status: "BLOCKED",
          summary: "blocked test preflight",
          issues: ["unknown populated tab"]
        };
      };
      di3EnsureSpreadsheetTimeZone_ = function () { events.push("timezone_write"); };
      di3RunCoreSchemaMigrations_ = function () { events.push("migration_write"); };
      di3EnsureCoreFoundationSchemas = function () { events.push("schema_write"); };
      di3RecordApplicationVersion_ = function () { events.push("version_write"); };
      di3EnsureSettingsRepository_ = function () { events.push("settings_write"); };

      var caught = null;
      try { setupDotsInventoryV3(); }
      catch (error) { caught = error; }
      equal(!!caught, true);
      includes(caught.message, "blocked test preflight");
      equal(events.join("|"), "lock|preflight",
        "BLOCKED preflight must return before timezone, migration, schema, version or settings writes");
    } finally {
      di3WithLock = originals.withLock;
      di3DryRunInstallation = originals.dryRun;
      di3EnsureSpreadsheetTimeZone_ = originals.ensureTimeZone;
      di3RunCoreSchemaMigrations_ = originals.migrations;
      di3EnsureCoreFoundationSchemas = originals.ensureSchemas;
      di3RecordApplicationVersion_ = originals.recordVersion;
      di3EnsureSettingsRepository_ = originals.ensureSettings;
    }
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("System Safety UX tests failed: " + JSON.stringify(failed));
  return report;
}
