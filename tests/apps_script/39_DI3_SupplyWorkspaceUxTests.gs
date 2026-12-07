/** Pure and structural regression tests for Supply Workspace UX protections and FIFO menu safety. */
function di3RunSupplyWorkspaceUxUnitTests() {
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

  test("form-state fingerprint payload tracks only editable business inputs", function () {
    var date = new Date("2026-11-25T10:30:00.000Z");
    var payload = di3BuildSupplyFormStatePayload_({
      document: [["SUP-1"], ["Vendor"], [0], [0], [5], ["note"]],
      dates: [[date], [""], [date], [""], [""], [""]],
      times: [["09:30"], [""], [""]],
      lines: [["Product", 20, 2, 100]],
      reason: "Correction reason"
    });
    equal(Object.keys(payload).join(","), "document,dates,times,lines,reason");
    equal(payload.dates[0][0], date.toISOString());
    equal(payload.times[0][0], "09:30");
    equal(payload.lines[0][1], 20);
    equal(payload.reason, "Correction reason");
  });

  test("supply factual event inputs use separate date and mandatory HH:mm cells", function () {
    includes(di3ReadSupplyStageDateTime_.toString(), "di3BuildEffectiveDateTime");
    includes(di3RefreshSupplyDatePanel_.toString(), 'sheet.getRange("H5:H7")');
    includes(di3ApplySupplyStageInputState_.toString(), 'sheet.getRange("H" + rowNumber)');
    includes(di3ApplyNextSupplyStageFromForm.toString(), "di3ReadSupplyStageDateTime");
    includes(di3GetHistoricalSupplyFormSnapshot_.toString(), "di3ReadSupplyStageDateTime");
    includes(di3ParseSupplyFullEditInput_.toString(), "di3ReadSupplyStageDateTime");
    includes(di3GetSupplyFormStateHash_.toString(), 'times: sheet.getRange("H5:H7")');
    includes(di3HasSupplyFormUserData_.toString(), 'sheet.getRange("H5:H7")');
    var layout = di3EnsureSupplyDatePanelLayout_.toString();
    includes(layout, "previousKnownNote");
    includes(layout, 'parts.time === "00:00" ? "" : parts.time');
  });

  test("supply register next-stage date/time cells are separate and both required", function () {
    equal(DI3_SUPPLY_REGISTER_HEADERS.length, 14);
    equal(DI3_SUPPLY_REGISTER_HEADERS[12], "Дата следующего этапа");
    equal(DI3_SUPPLY_REGISTER_HEADERS[13], "Время следующего этапа (HH:mm)");
    includes(di3GetSelectedSupplyRegisterRow_.toString(), "di3BuildEffectiveDateTime");
    includes(di3RefreshSupplyRegister.toString(), "input.time");
    var transition = di3TransitionSelectedSupply_.toString();
    includes(transition, "selected.supply_id");
    includes(transition, "targetRow");
    includes(transition, "getRange(targetRow, 13, 1, 2).clearContent()");
    equal(transition.indexOf("selected.row_number") === -1, true);
  });

  test("discard confirmation is requested for dirty forms unless an internal caller explicitly bypasses it", function () {
    equal(di3ShouldConfirmSupplyFormDiscard_(true, {}), true);
    equal(di3ShouldConfirmSupplyFormDiscard_(false, {}), false);
    equal(di3ShouldConfirmSupplyFormDiscard_(true, { skipUnsavedConfirmation: true }), false);
  });

  test("new supply form checks dirty state and asks before any clearing", function () {
    var source = di3NewSupplyForm.toString();
    var guard = source.indexOf("di3ShouldConfirmSupplyFormDiscard_");
    var clear = source.indexOf('sheet.getRange("B2:B8").clearContent()');
    includes(source, "di3HasUnsavedSupplyFormChanges");
    equal(guard >= 0 && clear > guard, true, "dirty-state guard must precede form clearing");
    includes(source, "CANCELLED_BY_USER");
  });

  test("switching B2 with unsaved data stores the requested document and restores the previous selector", function () {
    var source = di3SupplyFormOnEdit.toString();
    includes(source, "DI3_SUPPLY_FORM.pendingSelector");
    includes(source, "DI3_SUPPLY_FORM.previousSelector");
    includes(source, "setValue(previousNumber)");
    includes(source, "CONFIRMATION_REQUIRED");
    includes(source, "BLOCKED_FULL_EDIT");
  });

  test("explicit load confirms before replacing the form and supports a pending B2 selection", function () {
    var source = di3LoadSelectedSupplyDraft.toString();
    includes(source, "pendingNumber");
    includes(source, "di3ShouldConfirmSupplyFormDiscard_");
    includes(source, "CANCELLED_BY_USER");
    var confirmIndex = source.indexOf("di3ConfirmSupplyFormDiscard_");
    var clearLinesIndex = source.indexOf("DI3_SUPPLY_FORM.firstLine, 1, DI3_SUPPLY_FORM.lineCount, 10).clearContent()");
    equal(confirmIndex >= 0 && clearLinesIndex > confirmIndex, true, "load confirmation must precede item-row replacement");
    includes(source, "setValue(supply.supply_number)");
  });

  test("refreshing supply-form validations does not allocate durable product codes", function () {
    var source = di3RefreshSupplyFormValidations.toString();
    includes(source, "di3GetProductFormOptionIndex_(true)");
    equal(source.indexOf("di3EnsureProductPublicCodes"), -1,
      "UI validation refresh must not perform catalogue code maintenance");
  });

  test("loading a saved supply resolves its read-only catalogue snapshot before mutating the form", function () {
    var source = di3LoadSelectedSupplyDraft.toString();
    var items = source.indexOf("di3GetSupplyItems_(supply.supply_id)");
    var productIndex = source.indexOf("di3GetProductFormOptionIndex_(true)");
    var output = source.indexOf("di3BuildSupplyLoadedLineRows_(items, productIndex)");
    var firstWrite = source.indexOf("sheet.getRange(DI3_SUPPLY_FORM.selector).setValue(supply.supply_number)");
    equal(items >= 0 && productIndex > items && output > productIndex && firstWrite > output, true,
      "complete catalogue display data must be resolved before replacing the current form");
    equal(source.indexOf("di3GetProductFormOptionIndex_()"), -1,
      "loading an existing supply must not allocate missing durable product codes");
    includes(source, "di3RefreshSupplyFormValidations({ productIndex: productIndex })");
  });

  test("supply draft validates with a read-only catalogue snapshot before allocating codes or pack variants", function () {
    var source = di3SaveSupplyDraft.toString();
    var snapshot = source.indexOf("di3LoadSupplyFormLineSnapshot_(true)");
    var resolve = source.indexOf("di3ResolveSupplyFormLines_(false, false, lineSnapshot)");
    var validation = source.indexOf("di3BuildSupplyFinancialPlan_({");
    var codeAllocation = source.indexOf("di3EnsureProductPublicCodes()");
    var numberAllocation = source.indexOf("di3SupplyNumberForDate_(orderCreatedInStoreDate)");
    var collisionGuard = source.indexOf("if (numberCollision && String(numberCollision.supply_id) !== supplyId)");
    var materialization = source.indexOf("di3ResolveSupplyFormLines_(true, false, lineSnapshot)");
    equal(snapshot >= 0 && resolve > snapshot && validation > resolve &&
      numberAllocation > validation && collisionGuard > numberAllocation &&
      codeAllocation > collisionGuard && materialization > codeAllocation, true,
      "catalogue writes must follow form, financial and supply-number validation");
  });

  test("saving a draft and committing a stage reset the form baseline only after persistence", function () {
    var saveSource = di3SaveSupplyDraft.toString();
    var saveBaseline = saveSource.indexOf("di3SetSupplyFormStateBaseline_(sheet)");
    var saveRefresh = saveSource.indexOf("di3RefreshSupplyDatePanel_");
    equal(saveBaseline > saveRefresh, true);
    var stageSource = di3ApplyNextSupplyStageFromForm.toString();
    includes(stageSource, "di3SetSupplyFormStateBaseline(sheet)");
  });

  test("menu separates read-only FIFO integrity checking from full rebuild", function () {
    var source = di3BuildMenus_.toString();
    includes(source, '"Проверить целостность FIFO (без изменений)", "di3RunFifoIntegrityCheck"');
    includes(source, '"Перестроить FIFO полностью…", "di3RunFullFifoRebuild"');
    equal(source.indexOf('"Полная сверка FIFO"') === -1, true);
  });

  test("FIFO integrity menu action uses only the read-only diagnostics path", function () {
    var source = di3RunFifoIntegrityCheck.toString();
    includes(source, "di3GetFifoIntegrityDiagnostics_()");
    equal(source.indexOf("di3RunFullFifoRebuild") === -1, true);
    equal(source.indexOf("di3RebuildFifoAllocations_") === -1, true);
    equal(source.indexOf("di3WithLock") === -1, true);
    includes(source, "mode: \"READ_ONLY\"");
  });

  test("full FIFO rebuild prompts before acquiring the lock or creating a backup", function () {
    var source = di3RunFullFifoRebuild.toString();
    var prompt = source.indexOf("ui.alert(");
    var lock = source.indexOf("di3WithLock(");
    var backup = source.indexOf("di3CreateSpreadsheetBackupInternal");
    equal(prompt >= 0 && lock > prompt && backup > lock, true);
    includes(source, "CANCELLED_BY_USER");
  });

  test("full-edit retry compares the current request fingerprint before reusing an immutable operation", function () {
    var source = di3SaveFullSupplyEdit.toString();
    var readPayload = source.indexOf("di3ReadVerifiedOperationPayload(existingOperation)");
    var compare = source.indexOf("savedPayload.request_fingerprint");
    var execute = source.indexOf("di3ExecutePreparedOperation(existingOperation)");
    equal(readPayload >= 0 && compare > readPayload && execute > compare, true);
    includes(source, "Форма поставки отличается от неизменяемого payload");
    includes(source, "Автоматическое возобновление остановлено");
  });

  test("full-edit request fingerprint changes when a business input changes but ignores preview pack IDs", function () {
    var plan = {
      input: {
        supplier: "Vendor", seller_discount_amount: 0, partner_discount_amount: 0, shipping_amount: 5,
        notes: "note", supplier_order_date: new Date("2026-01-01T12:00:00Z"),
        expected_received_date: "", sent_at: "", awaiting_at: "", received_at: ""
      },
      plan: { lines: [{ product_id: "P1", pack_variant_id: "PREVIEW:P1:10", units_per_pack: 10, packs: 2, purchase_price_per_pack: 100 }] },
      target_number: "26JA011", status: "Создан", reason: "Fix"
    };
    var first = di3BuildSupplyFullEditRequestFingerprint_(plan);
    var persistedVariantPlan = {
      input: plan.input,
      plan: { lines: [{
        product_id: "P1", pack_variant_id: "PACK-PERSISTED-ID", units_per_pack: 10,
        packs: 2, purchase_price_per_pack: 100
      }] },
      target_number: plan.target_number, status: plan.status, reason: plan.reason
    };
    equal(di3BuildSupplyFullEditRequestFingerprint_(persistedVariantPlan), first);
    persistedVariantPlan.plan.lines[0].packs = 3;
    equal(di3BuildSupplyFullEditRequestFingerprint_(persistedVariantPlan) === first, false);
  });

  test("full-edit financial-input range facade delegates all range coordinates", function () {
    var original = di3IsSupplyFullEditFinancialInputRange_;
    var received = null;
    try {
      di3IsSupplyFullEditFinancialInputRange_ = function (row, column, rows, columns) {
        received = [row, column, rows, columns];
        return true;
      };
      equal(di3IsSupplyFullEditFinancialInputRange(12, 1, 2, 4), true);
      equal(received.join(","), "12,1,2,4");
    } finally {
      di3IsSupplyFullEditFinancialInputRange_ = original;
    }
  });

  test("supply selector validation facade delegates all arguments and result", function () {
    var original = di3SetSupplySelectorValidation_;
    var received = null;
    var expected = ["SUP-1", "SUP-2"];
    try {
      di3SetSupplySelectorValidation_ = function (sheet, includeNumber, summary) {
        received = [sheet, includeNumber, summary];
        return expected;
      };
      var sheet = { name: "Supply form test double" };
      var summary = [{ supply_number: "SUP-1" }];
      equal(di3SetSupplySelectorValidation(sheet, "SUP-2", summary), expected);
      equal(received[0], sheet);
      equal(received[1], "SUP-2");
      equal(received[2], summary);
    } finally {
      di3SetSupplySelectorValidation_ = original;
    }
  });

  test("top-level menu facade delegates to the existing menu builder", function () {
    var original = di3BuildMenus_;
    var expected = { menus: ["Продукты", "Поставки", "Склад"] };
    try {
      di3BuildMenus_ = function () { return expected; };
      equal(di3BuildMenus(), expected);
    } finally {
      di3BuildMenus_ = original;
    }
  });

  test("full-edit financial preview facade delegates the target sheet", function () {
    var original = di3RefreshSupplyFullEditFinancialPreview_;
    var received = null;
    var expected = { status: "PREVIEW_UPDATED" };
    try {
      di3RefreshSupplyFullEditFinancialPreview_ = function (sheet) {
        received = sheet;
        return expected;
      };
      var sheet = { name: "Supply form test double" };
      equal(di3RefreshSupplyFullEditFinancialPreview(sheet), expected);
      equal(received, sheet);
    } finally {
      di3RefreshSupplyFullEditFinancialPreview_ = original;
    }
  });

  test("full-edit financial-input range detects line and discount intersections only", function () {
    var first = DI3_SUPPLY_FORM.firstLine;
    var last = first + DI3_SUPPLY_FORM.lineCount - 1;
    equal(di3IsSupplyFullEditFinancialInputRange(first, 1, 1, 1), true);
    equal(di3IsSupplyFullEditFinancialInputRange(last, 4, 1, 1), true);
    equal(di3IsSupplyFullEditFinancialInputRange(5, 2, 1, 1), true);
    equal(di3IsSupplyFullEditFinancialInputRange(7, 2, 1, 1), true);
    equal(di3IsSupplyFullEditFinancialInputRange(5, 1, 1, 1), false);
    equal(di3IsSupplyFullEditFinancialInputRange(8, 2, 1, 1), false);
    equal(di3IsSupplyFullEditFinancialInputRange(first - 1, 1, 1, 4), false);
    equal(di3IsSupplyFullEditFinancialInputRange(first - 1, 4, 2, 2), true);
    equal(di3IsSupplyFullEditFinancialInputRange(4, 1, 4, 2), true);
  });

  test("number preview peeks without reserving a sequence", function () {
    includes(di3RecalculateSupplyNumberInFullEdit.toString(), "di3PeekSupplyNumberForDate");
    equal(di3PeekSupplyNumberForDate_.toString().indexOf("setProperty") === -1, true);
    includes(di3SupplyNumberForDate_.toString(), "setProperty");
  });

  test("historical entry and full edit modes are mutually exclusive in both directions", function () {
    var source = di3EnableFullSupplyEditMode.toString();
    var guard = source.indexOf("DI3_SUPPLY_FORM.historicalMode");
    var enter = source.indexOf("DI3_SUPPLY_FORM.fullEditMode).setValue");
    equal(guard >= 0 && enter > guard, true);
    includes(source, "взаимоисключают друг друга");
  });

  test("historical supply confirmation dialog is outside the ScriptLock critical section", function () {
    var source = di3CommitHistoricalSupplyEntry.toString();
    var alertAt = source.indexOf("ui.alert(");
    var lockAfterConfirmation = source.indexOf("di3WithLock(function () { return di3CommitHistoricalSupplyEntryLocked_(preflight); })", alertAt);
    equal(alertAt >= 0 && lockAfterConfirmation > alertAt, true);
    var preflight = di3BuildHistoricalSupplyCommitPreflight_.toString();
    equal(preflight.indexOf("getUi") === -1 && preflight.indexOf("alert(") === -1, true);
    includes(preflight, "di3WithLock");
    var lockedCommit = di3CommitHistoricalSupplyEntryLocked_.toString();
    equal(lockedCommit.indexOf("getUi") === -1 && lockedCommit.indexOf("alert(") === -1, true);
  });

  test("historical supply commit revalidates the exact form fingerprint and operation identity after confirmation", function () {
    var source = di3CommitHistoricalSupplyEntryLocked_.toString();
    includes(source, "DI3_SUPPLY_FORM.historicalMode");
    includes(source, "preflight.operation_id");
    includes(source, "preflight.payload_hash");
    includes(source, "di3BuildHistoricalSupplySnapshotFingerprint_(snapshot)");
    includes(source, "Состояние поставки или операции приёмки изменилось");
    var fingerprint = di3BuildHistoricalSupplySnapshotFingerprint_.toString();
    includes(fingerprint, "received_at");
    includes(fingerprint, "pack_variant_id");
    includes(fingerprint, "purchase_price_per_pack");
    includes(fingerprint, "final_amount");
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Supply Workspace UX tests failed: " + JSON.stringify(failed));
  return report;
}
