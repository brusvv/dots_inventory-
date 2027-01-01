/** Pure and structural tests for controlled full supply editing. */
function di3RunSupplyFullEditUnitTests() {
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
  function throws(callback, pattern) {
    var error = null;
    try { callback(); } catch (caught) { error = caught; }
    if (!error) throw new Error("Expected error matching " + pattern + ", but no error was thrown");
    if (pattern && !pattern.test(String(error.message || error))) {
      throw new Error("Expected error matching " + pattern + ", got: " + String(error.message || error));
    }
  }
  var fixedNow = new Date(2026, 10, 23, 12, 0, 0).getTime();
  function dates() {
    return {
      order_date: new Date(2026, 6, 2, 0, 0, 0),
      expected_date: new Date(2026, 6, 15, 0, 0, 0),
      sent_at: new Date(2026, 6, 4, 10, 0, 0),
      awaiting_at: new Date(2026, 6, 12, 12, 0, 0),
      received_at: new Date(2026, 6, 14, 15, 0, 0)
    };
  }

  test("full edit accepts the requested historical date correction 02.07 -> 04.07", function () {
    var input = dates();
    input.sent_at = new Date(2026, 6, 4, 0, 0, 0);
    var result = di3ValidateSupplyFullEditDates_(input, fixedNow);
    equal(result.sent_at.getFullYear(), 2026);
    equal(result.sent_at.getMonth(), 6);
    equal(result.sent_at.getDate(), 4);
  });
  test("full edit accepts an incomplete SENT document with only G5", function () {
    var input = dates(); input.awaiting_at = ""; input.received_at = "";
    equal(di3ValidateSupplyFullEditDates_(input, fixedNow).awaiting_at, null);
  });
  test("full edit accepts an AWAITING document with G5 and G6", function () {
    var input = dates(); input.received_at = "";
    equal(di3ValidateSupplyFullEditDates_(input, fixedNow).received_at, null);
  });
  test("full edit accepts an empty optional expected arrival date", function () {
    var input = dates(); input.expected_date = "";
    equal(di3ValidateSupplyFullEditDates_(input, fixedNow).expected_date, null);
  });
  test("full edit rejects G5 earlier than the store order date", function () {
    var input = dates(); input.sent_at = new Date(2026, 6, 1, 23, 59, 0);
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /G5 не может быть раньше даты заказа G2/);
  });
  test("full edit rejects G6 without G5", function () {
    var input = dates(); input.sent_at = "";
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /без фактической даты отправки G5/);
  });
  test("full edit rejects G7 without G6", function () {
    var input = dates(); input.awaiting_at = "";
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /без фактической даты.*G6/);
  });
  test("full edit rejects G6 earlier than G5", function () {
    var input = dates(); input.awaiting_at = new Date(2026, 6, 4, 9, 59, 59);
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /G6 не может быть раньше даты отправки G5/);
  });
  test("full edit rejects G7 earlier than G6", function () {
    var input = dates(); input.received_at = new Date(2026, 6, 12, 11, 59, 59);
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /G7 не может быть раньше даты ожидания получения G6/);
  });
  test("full edit rejects future factual dates", function () {
    var input = dates(); input.sent_at = new Date(2026, 10, 24, 9, 0, 0);
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /не может быть в будущем/);
  });
  test("full edit rejects an expected arrival before the store order date", function () {
    var input = dates(); input.expected_date = new Date(2026, 6, 1, 0, 0, 0);
    throws(function () { di3ValidateSupplyFullEditDates_(input, fixedNow); }, /Ожидаемая дата прибытия не может быть раньше даты создания заказа/);
  });
  test("full edit fingerprint is stable for equivalent normalized snapshots", function () {
    var left = { supply: ["SUP-1", new Date(2026, 6, 4)], items: [["ITEM-1", 5]] };
    var right = { supply: ["SUP-1", new Date(2026, 6, 4)], items: [["ITEM-1", 5]] };
    equal(di3Sha256JsonHex_(left), di3Sha256JsonHex_(right));
  });
  test("full edit fingerprint changes when a business field changes", function () {
    var before = { supplier: "A", shipping: 0 };
    var after = { supplier: "A", shipping: 10 };
    equal(di3Sha256JsonHex_(before) === di3Sha256JsonHex_(after), false);
  });
  test("document edit handler is registered as a dedicated OperationExecutor type", function () {
    var registry = di3GetOperationHandlerRegistry_();
    equal(typeof registry.SUPPLY_DOCUMENT_EDIT, "function");
    equal(registry.SUPPLY_DOCUMENT_EDIT, di3ApplySupplyDocumentEditOperation_);
  });
  test("document edit handler never writes receipt, ledger, lots or FIFO projections", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    equal(/di3AppendTableRows_?\(\s*["']StockLedger/.test(source), false);
    equal(/di3AppendTableRows_?\(\s*["']StockLots/.test(source), false);
    equal(/di3RebuildFifoAllocations_\s*\(/.test(source), false);
    equal(/di3CreateSupplyReceiptOperation_\s*\(/.test(source), false);
  });
  test("full edit status history records adjacent forward transitions instead of skipping stages", function () {
    var transitions = di3BuildSupplyFullEditStatusHistoryTransitions_(DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.AWAITING);
    equal(JSON.stringify(transitions), JSON.stringify([[DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.SENT], [DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING]]));
  });
  test("full edit status history records adjacent reverse corrections", function () {
    var transitions = di3BuildSupplyFullEditStatusHistoryTransitions_(DI3_SUPPLY_STATUS.AWAITING, DI3_SUPPLY_STATUS.CREATED);
    equal(JSON.stringify(transitions), JSON.stringify([[DI3_SUPPLY_STATUS.AWAITING, DI3_SUPPLY_STATUS.SENT], [DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.CREATED]]));
  });

  test("full edit status history uses shared verified idempotent persistence", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    includes(source, "di3EnsureSupplyStatusHistory(");
    includes(source, "historyEffectiveAt");
    includes(source, "historyComment");
    equal(source.indexOf('di3AppendTableRows("DocumentStatusHistory"'), -1);
    equal(source.indexOf('di3ReadRowsByColumnValue("DocumentStatusHistory", 7'), -1);
  });
  test("full edit uses a revision-scoped idempotency key and validates baseline fingerprint", function () {
    var source = di3SaveFullSupplyEdit.toString();
    equal(source.indexOf("SUPPLY_DOCUMENT_EDIT:") !== -1, true);
    equal(source.indexOf("context.revision_id") !== -1, true);
    equal(source.indexOf("snapshot.fingerprint !== context.baseline_hash") !== -1, true);
  });
  test("full edit preserves immutable supply identity and created_at", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    equal(source.indexOf("targetParent[0] = String(payload.supply_id)") !== -1, true);
    equal(source.indexOf("targetParent[4] = supply.created_at") !== -1, true);
  });
  test("received supply stock-impacting edits fail closed until SUPPLY_CORRECTION exists", function () {
    var source = di3BuildSupplyFullEditPlan_.toString();
    equal(source.indexOf("SUPPLY_CORRECTION") !== -1, true);
    equal(source.indexOf("stockSensitiveChanges") !== -1, true);
    equal(source.indexOf("currentStatus === DI3_SUPPLY_STATUS.RECEIVED && stockSensitiveChanges") !== -1, true);
  });
  test("full edit audit snapshot does not call the mutating quarantine-on-error payload verifier", function () {
    var source = di3BuildSupplyFullEditSnapshot_.toString();
    equal(/di3ReadVerifiedOperationPayload_\s*\(/.test(source), false);
    equal(source.indexOf("payload_integrity") !== -1, true);
  });
  test("received supply full-edit mode requires a verified immutable receipt payload", function () {
    var enableSource = di3EnableFullSupplyEditMode.toString();
    var handlerSource = di3ApplySupplyDocumentEditOperation_.toString();
    equal(enableSource.indexOf("snapshot.receipt_operation.payload_integrity !== \"VALID\"") !== -1, true);
    equal(handlerSource.indexOf("receiptAudit.payload_integrity !== \"VALID\"") !== -1, true);
  });

  test("interactive full-edit snapshots skip unrelated stock audit tables but retain receipt verification", function () {
    var snapshotSource = di3BuildSupplyFullEditSnapshot_.toString();
    var enableSource = di3EnableFullSupplyEditMode.toString();
    var saveSource = di3SaveFullSupplyEdit.toString();
    includes(snapshotSource, "options.includeStockAudit !== false");
    includes(snapshotSource, "if (includeStockAudit)");
    includes(snapshotSource, "options.includeReceiptPayload !== false");
    includes(snapshotSource, "options.supply || di3GetSupplyById(id)");
    includes(snapshotSource, "options.receiptOperation");
    includes(enableSource, "includeStockAudit: false");
    includes(enableSource, "includeReceiptPayload: status === DI3_SUPPLY_STATUS.RECEIVED");
    includes(enableSource, "receiptOperation: receipt");
    includes(saveSource, "includeStockAudit: false");
    includes(saveSource, "includeReceiptPayload: false");
    includes(saveSource, "includeReceiptOperation: false");
    // The public audit entry point deliberately keeps the default, complete snapshot.
    includes(di3AuditSupplyForFullEdit.toString(), "di3BuildSupplyFullEditSnapshot_(id)");
  });

  test("lightweight full-edit snapshot avoids every stock audit table read", function () {
    var originals = {
      getSupply: di3GetSupplyById_,
      getItems: di3GetSupplyItems_,
      getReceipt: di3GetSupplyReceiptOperation_,
      readOne: di3ReadRowsByColumnValue_,
      readMany: di3ReadRowsByColumnValues_
    };
    var readTables = [];
    var supply = {};
    DI3_TABLE_SCHEMAS.V3_Supplies.forEach(function (header) { supply[header] = ""; });
    supply.supply_id = "S-LIGHT";
    supply.supply_number = "26NR001";
    supply.status = DI3_SUPPLY_STATUS.CREATED;
    supply.row_number = 2;
    try {
      di3GetSupplyById_ = function () { return supply; };
      di3GetSupplyItems_ = function () { return []; };
      di3GetSupplyReceiptOperation_ = function () { throw new Error("Receipt lookup must be skipped"); };
      di3ReadRowsByColumnValue_ = function (table) { readTables.push(table); return []; };
      di3ReadRowsByColumnValues_ = function (table) { readTables.push(table); return []; };
      var result = di3BuildSupplyFullEditSnapshot_("S-LIGHT", {
        includeStockAudit: false,
        includeReceiptPayload: false,
        includeReceiptOperation: false,
        supply: supply
      });
      equal(readTables.length, 0);
      equal(result.counts.ledger_movements, 0);
      equal(result.counts.fifo_lots, 0);
      equal(result.counts.fifo_allocations, 0);
      equal(result.counts.cost_history_rows, 0);
      equal(!!result.fingerprint, true);
    } finally {
      di3GetSupplyById_ = originals.getSupply;
      di3GetSupplyItems_ = originals.getItems;
      di3GetSupplyReceiptOperation_ = originals.getReceipt;
      di3ReadRowsByColumnValue_ = originals.readOne;
      di3ReadRowsByColumnValues_ = originals.readMany;
    }
  });

  test("default full-edit audit snapshot still reads stock and FIFO evidence", function () {
    var originals = {
      getSupply: di3GetSupplyById_,
      getItems: di3GetSupplyItems_,
      getReceipt: di3GetSupplyReceiptOperation_,
      readOne: di3ReadRowsByColumnValue_,
      readMany: di3ReadRowsByColumnValues_
    };
    var readTables = [];
    var supply = {};
    DI3_TABLE_SCHEMAS.V3_Supplies.forEach(function (header) { supply[header] = ""; });
    supply.supply_id = "S-AUDIT";
    supply.supply_number = "26NR002";
    supply.status = DI3_SUPPLY_STATUS.CREATED;
    supply.row_number = 3;
    try {
      di3GetSupplyById_ = function () { return supply; };
      di3GetSupplyItems_ = function () { return []; };
      di3GetSupplyReceiptOperation_ = function () { return null; };
      di3ReadRowsByColumnValue_ = function (table) { readTables.push(table); return []; };
      di3ReadRowsByColumnValues_ = function (table) { readTables.push(table); return []; };
      var result = di3BuildSupplyFullEditSnapshot_("S-AUDIT");
      equal(readTables.indexOf("StockLedger") !== -1, true);
      equal(readTables.indexOf("StockLots") !== -1, true);
      equal(result.counts.ledger_movements, 0);
      equal(!!result.fingerprint, true);
    } finally {
      di3GetSupplyById_ = originals.getSupply;
      di3GetSupplyItems_ = originals.getItems;
      di3GetSupplyReceiptOperation_ = originals.getReceipt;
      di3ReadRowsByColumnValue_ = originals.readOne;
      di3ReadRowsByColumnValues_ = originals.readMany;
    }
  });

  test("full-edit cancel and successful reload can reuse existing form validations", function () {
    var endSource = di3EndFullSupplyEditMode.toString();
    var loadSource = di3LoadSelectedSupplyDraft.toString();
    includes(endSource, "skipValidationRefresh: true");
    includes(endSource, "di3SetSupplySelectorValidation(sheet, current.supply_number)");
    includes(loadSource, "options.skipValidationRefresh !== true");
  });

  test("full edit auto-preview reacts to quantity, pack size, price and financial inputs", function () {
    equal(di3IsSupplyFullEditFinancialInputRange_(12, 2, 1, 1), true, "units per pack");
    equal(di3IsSupplyFullEditFinancialInputRange_(12, 3, 1, 1), true, "pack count");
    equal(di3IsSupplyFullEditFinancialInputRange_(12, 4, 1, 1), true, "purchase price");
    equal(di3IsSupplyFullEditFinancialInputRange_(12, 1, 1, 1), true, "product");
    equal(di3IsSupplyFullEditFinancialInputRange_(5, 2, 1, 1), true, "seller discount");
    equal(di3IsSupplyFullEditFinancialInputRange_(6, 2, 2, 1), true, "partner discount and shipping paste");
    equal(di3IsSupplyFullEditFinancialInputRange_(12, 5, 1, 1), false, "calculated columns do not trigger recalculation");
    equal(di3IsSupplyFullEditFinancialInputRange_(8, 2, 1, 1), false, "notes do not trigger recalculation");
    equal(di3IsSupplyFullEditFinancialInputRange_(31, 1, 1, 4), true, "last supported item row");
    equal(di3IsSupplyFullEditFinancialInputRange_(32, 1, 1, 4), false, "rows below supply form do not trigger recalculation");
  });
  test("changing units per pack recalculates received units and unit cost", function () {
    var original = di3BuildSupplyFinancialPlan_({
      lines: [{ product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 3, purchase_price_per_pack: 100 }],
      seller_discount_amount: 10, partner_discount_amount: 20, shipping_amount: 15
    });
    var changed = di3BuildSupplyFinancialPlan_({
      lines: [{ product_id: "P1", pack_variant_id: "V40", units_per_pack: 40, packs: 3, purchase_price_per_pack: 100 }],
      seller_discount_amount: 10, partner_discount_amount: 20, shipping_amount: 15
    });
    equal(original.lines[0].received_units, 60);
    equal(changed.lines[0].received_units, 120);
    equal(changed.goods_amount, original.goods_amount);
    equal(changed.final_amount, original.final_amount);
    equal(changed.lines[0].final_line_amount, original.lines[0].final_line_amount);
    equal(changed.lines[0].unit_cost, original.lines[0].unit_cost / 2);
  });
  test("changing pack count recalculates goods, discounts, shipping and final unit cost", function () {
    var original = di3BuildSupplyFinancialPlan_({
      lines: [{ product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 3, purchase_price_per_pack: 100 }],
      seller_discount_amount: 10, partner_discount_amount: 20, shipping_amount: 15
    });
    var changed = di3BuildSupplyFinancialPlan_({
      lines: [{ product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 4, purchase_price_per_pack: 100 }],
      seller_discount_amount: 10, partner_discount_amount: 20, shipping_amount: 15
    });
    equal(changed.lines[0].received_units, 80);
    equal(changed.goods_amount, 400);
    equal(changed.discount_total, 30);
    equal(changed.shipping_amount, 15);
    equal(changed.final_amount, 385);
    equal(changed.lines[0].final_pack_cost, 96.25);
    equal(changed.lines[0].unit_cost, 4.8125);
  });
  test("full edit automatic preview is read-only and never posts stock or creates pack variants", function () {
    var source = di3RefreshSupplyFullEditFinancialPreview_.toString();
    equal(source.indexOf("di3ResolveSupplyFormLines(false, true)") !== -1, true);
    equal(source.indexOf("di3GetOrCreatePackVariant_") === -1, true);
    var resolverSource = di3ResolveSupplyFormLines_.toString();
    equal(resolverSource.indexOf("di3LoadSupplyFormLineSnapshot_(readOnlyCatalog)") !== -1, true);
    var snapshotSource = di3LoadSupplyFormLineSnapshot_.toString();
    equal(snapshotSource.indexOf("di3GetProductFormOptionIndex_(readOnlyCatalog === true)") !== -1, true);
    var indexSource = di3GetProductFormOptionIndex_.toString();
    equal(indexSource.indexOf("if (skipPublicCodeEnsure !== true)") !== -1, true);
    equal(source.indexOf("di3AppendTableRows") === -1, true);
    equal(source.indexOf("di3RebuildFifoAllocations_") === -1, true);
    var handler = di3SupplyFormOnEdit.toString();
    equal(handler.indexOf("di3IsSupplyFullEditFinancialInputRange") !== -1, true);
    equal(handler.indexOf("di3RefreshSupplyFullEditFinancialPreview") !== -1, true);
  });

  test("supply-stage input-state facade delegates all arguments and result", function () {
    var original = di3ApplySupplyStageInputState_;
    var received = null;
    var expected = { applied: true };
    try {
      di3ApplySupplyStageInputState_ = function (sheet, supply, nextStage) {
        received = [sheet, supply, nextStage];
        return expected;
      };
      var sheet = { name: "Supply form test double" };
      var supply = { supply_number: "SUP-TEST" };
      equal(di3ApplySupplyStageInputState(sheet, supply, null), expected);
      equal(received[0], sheet);
      equal(received[1], supply);
      equal(received[2], null);
    } finally {
      di3ApplySupplyStageInputState_ = original;
    }
  });

  test("supply financial preview renderer facade delegates plan and preserves result", function () {
    var original = di3RenderSupplyFinancialPreview_;
    var received = null;
    var expected = { rendered: true };
    try {
      di3RenderSupplyFinancialPreview_ = function (plan) {
        received = plan;
        return expected;
      };
      var plan = { final_amount: 123.45, lines: [] };
      equal(di3RenderSupplyFinancialPreview(plan), expected);
      equal(received, plan);
    } finally {
      di3RenderSupplyFinancialPreview_ = original;
    }
  });

  test("full edit item projection batches identity resolution and plans updates, appends and removals", function () {
    var plan = di3BuildSupplyFullEditItemProjectionPlan_([
      ["I1", "S1", "P1", "V1"],
      ["I3", "S1", "P3", "V3"]
    ], ["I2"], [
      { row_number: 10, values: ["I1", "S1", "P1", "V1"] },
      { row_number: 11, values: ["I2", "S1", "P2", "V2"] }
    ], "S1");
    equal(plan.item_updates.length, 1);
    equal(plan.item_updates[0].row_number, 10);
    equal(plan.item_appends.length, 1);
    equal(plan.item_appends[0][0], "I3");
    equal(plan.remove_row_numbers.length, 1);
    equal(plan.remove_row_numbers[0], 11);
  });
  test("full edit item projection rejects target IDs owned by another supply", function () {
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([["I1", "S1"]], [], [
        { row_number: 10, values: ["I1", "S2"] }
      ], "S1");
    }, /принадлежит другой поставке/);
  });
  test("full edit item projection rejects removal IDs owned by another supply", function () {
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([], ["I1"], [
        { row_number: 10, values: ["I1", "S2"] }
      ], "S1");
    }, /удалить товарную строку другой поставки/);
  });
  test("full edit item projection rejects target/removal overlap and duplicate database identities", function () {
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([["I1", "S1"]], ["I1"], [], "S1");
    }, /одновременно добавлена и помечена к удалению/);
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([["I1", "S1"]], [], [
        { row_number: 10, values: ["I1", "S1"] },
        { row_number: 11, values: ["I1", "S1"] }
      ], "S1");
    }, /повторяющийся supply_item_id/);
  });
  test("full edit item projection rejects duplicate and empty payload identities", function () {
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([["I1", "S1"], ["I1", "S1"]], [], [], "S1");
    }, /повторяется или не согласован supply_item_id/);
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([["", "S1"]], [], [], "S1");
    }, /повторяется или не согласован supply_item_id/);
    throws(function () {
      di3BuildSupplyFullEditItemProjectionPlan_([], [""], [], "S1");
    }, /удаляемый supply_item_id/);
  });

  test("Supply projection normalizer preserves canonical date and primitive semantics", function () {
    equal(di3NormalizeSupplyProjectionValue(new Date("2026-07-04T10:20:30.000Z")), "2026-07-04T10:20:30.000Z");
    equal(di3NormalizeSupplyProjectionValue(new Date(NaN)), "");
    equal(di3NormalizeSupplyProjectionValue(null), "");
    equal(di3NormalizeSupplyProjectionValue(undefined), "");
    equal(di3NormalizeSupplyProjectionValue(12.5), 12.5);
    equal(di3NormalizeSupplyProjectionValue(NaN), "NaN");
    equal(di3NormalizeSupplyProjectionValue(Infinity), "Infinity");
    equal(di3NormalizeSupplyProjectionValue(-Infinity), "-Infinity");
    equal(di3NormalizeSupplyProjectionValue(false), false);
    equal(di3NormalizeSupplyProjectionValue("value"), "value");
    equal(di3NormalizeSupplyProjectionValue({ value: 1 }), "[object Object]");
  });

  test("full-edit projection verifier accepts an exact parent and complete item set", function () {
    var parent = ["S1", "SUP-1", "supplier", "CREATED"];
    var itemA = ["I1", "S1", "P1", 2];
    var itemB = ["I2", "S1", "P2", 3];
    var result = di3AssertSupplyDocumentProjection("S1", parent,
      [{ row_number: 2, values: parent }], [itemA, itemB], [
        { row_number: 2, values: itemA }, { row_number: 3, values: itemB }
      ]);
    equal(result.status, "VERIFIED");
    equal(result.item_rows, 2);
  });

  test("full-edit projection verifier rejects missing, duplicate, extra and mismatched item rows", function () {
    var parent = ["S1", "SUP-1"];
    var item = ["I1", "S1", "P1"];
    var parentMatch = [{ row_number: 2, values: parent }];
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, parentMatch, [item], []);
    }, /отсутствует строка/);
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, parentMatch, [item], [
        { row_number: 2, values: item }, { row_number: 3, values: item }
      ]);
    }, /повторяющийся supply_item_id/);
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, parentMatch, [item], [
        { row_number: 2, values: item }, { row_number: 3, values: ["I2", "S1", "P2"] }
      ]);
    }, /лишняя или не удалённая строка/);
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, parentMatch, [item], [
        { row_number: 2, values: ["I1", "S1", "CHANGED"] }
      ]);
    }, /не совпадает с immutable payload/);
  });

  test("full-edit projection verifier rejects duplicate or mismatched parent rows", function () {
    var parent = ["S1", "SUP-1"];
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, [], [], []);
    }, /ровно одна строка поставки/);
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, [
        { row_number: 2, values: parent }, { row_number: 3, values: parent }
      ], [], []);
    }, /ровно одна строка поставки/);
    throws(function () {
      di3AssertSupplyDocumentProjection("S1", parent, [
        { row_number: 2, values: ["S1", "WRONG"] }
      ], [], []);
    }, /не совпадает с immutable payload поставки/);
  });

  test("full-edit projection write sequence recovers partial writes and lost acknowledgements on retry", function () {
    var initialParent = ["S-FAULT", "OLD"];
    var targetParent = ["S-FAULT", "NEW"];
    var initialItems = [
      ["I-KEEP", "S-FAULT", "old"],
      ["I-REMOVE", "S-FAULT", "remove"]
    ];
    var targetItems = [
      ["I-KEEP", "S-FAULT", "updated"],
      ["I-ADD", "S-FAULT", "added"]
    ];
    var failures = ["parent", "update", "append", "delete"];
    failures.forEach(function (failurePoint) {
      var state = {
        parent: initialParent.slice(),
        items: initialItems.map(function (row) { return row.slice(); }),
        injected: false
      };
      function matches(ids) {
        return state.items.map(function (row, index) {
          return { row_number: index + 2, values: row.slice() };
        }).filter(function (match) { return ids.indexOf(String(match.values[0])) !== -1; });
      }
      function runAttempt() {
        var ids = targetItems.map(function (row) { return row[0]; }).concat(["I-REMOVE"]);
        var plan = di3BuildSupplyFullEditItemProjectionPlan_(targetItems, ["I-REMOVE"], matches(ids), "S-FAULT");
        return di3PersistAndVerifySupplyFullEditProjection_({
          supplyId: "S-FAULT",
          expectedParentRow: targetParent,
          expectedItemRows: targetItems,
          writeParent: function () {
            state.parent = targetParent.slice();
            if (failurePoint === "parent" && !state.injected) { state.injected = true; throw new Error("lost parent acknowledgement"); }
          },
          updateItems: function () {
            plan.item_updates.forEach(function (update) {
              var index = state.items.findIndex(function (row) { return row[0] === update.values[0]; });
              state.items[index] = update.values.slice();
            });
            if (failurePoint === "update" && !state.injected) { state.injected = true; throw new Error("lost update acknowledgement"); }
          },
          appendItems: function () {
            plan.item_appends.forEach(function (row) { state.items.push(row.slice()); });
            if (failurePoint === "append" && !state.injected) { state.injected = true; throw new Error("lost append acknowledgement"); }
          },
          deleteItems: function () {
            plan.remove_row_numbers.slice().sort(function (a, b) { return b - a; }).forEach(function (rowNumber) {
              state.items.splice(rowNumber - 2, 1);
            });
            if (failurePoint === "delete" && !state.injected) { state.injected = true; throw new Error("lost delete acknowledgement"); }
          },
          readParent: function () { return [{ row_number: 2, values: state.parent.slice() }]; },
          readItems: function () { return matches(["I-KEEP", "I-ADD", "I-REMOVE"]); }
        });
      }
      throws(runAttempt, /lost .* acknowledgement/);
      var retry = runAttempt();
      equal(retry.status, "VERIFIED", failurePoint + " retry");
      equal(state.items.length, 2, failurePoint + " item count");
      equal(JSON.stringify(state.items.slice().sort()), JSON.stringify(targetItems.slice().sort()), failurePoint + " exact item set");
      equal(JSON.stringify(state.parent), JSON.stringify(targetParent), failurePoint + " parent");
    });
  });

  test("full-edit handler delegates ordered writes and read-back before history and COMMITTED", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    var persist = source.indexOf("di3PersistAndVerifySupplyFullEditProjection_");
    var history = source.indexOf("di3EnsureSupplyStatusHistory(");
    var committed = source.indexOf('status: "COMMITTED"');
    includes(source, 'di3ReadRowsByColumnValue("V3_Supplies", 0');
    includes(source, 'di3ReadRowsByColumnValue("V3_SupplyItems", 1');
    equal(persist >= 0 && persist < history && persist < committed, true);
    var helperSource = di3PersistAndVerifySupplyFullEditProjection_.toString();
    equal(helperSource.indexOf("args.writeParent()") < helperSource.indexOf("args.updateItems()"), true);
    equal(helperSource.indexOf("args.deleteItems()") < helperSource.indexOf("args.readParent()"), true);
  });

  test("full-edit handler verifies both projections by immutable IDs before returning COMMITTED", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    var persist = source.indexOf("di3PersistAndVerifySupplyFullEditProjection_");
    var history = source.indexOf("di3EnsureSupplyStatusHistory(");
    var committed = source.indexOf('status: "COMMITTED"');
    includes(source, 'di3ReadRowsByColumnValue("V3_Supplies", 0');
    includes(source, 'di3ReadRowsByColumnValue("V3_SupplyItems", 1');
    equal(persist >= 0 && persist < history && persist < committed, true,
      "verified projection persistence must precede history completion and COMMITTED");
    includes(di3PersistAndVerifySupplyFullEditProjection_.toString(), "di3AssertSupplyDocumentProjection(");
  });

  test("full edit handler returns the planned removal count and does not reference an undefined collection", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    includes(source, "removed_item_rows: itemPlan.remove_row_numbers.length");
    equal(source.indexOf("removeRows.length"), -1);
  });
  test("received full-edit commit verifies receipt payload without loading full stock audit", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    includes(source, "includeStockAudit: false");
    includes(source, "includeReceiptPayload: true");
    includes(source, "receiptOperation: receipt");
  });
  test("full edit handler resolves all item IDs in one batch before parent projection write", function () {
    var source = di3ApplySupplyDocumentEditOperation_.toString();
    equal(source.indexOf("di3ReadRowsByColumnValues(\"V3_SupplyItems\", 0, lookupIds)") !== -1, true);
    equal(/di3FindRowByFirstColumn_\s*\(\s*[\"']V3_SupplyItems/.test(source), false);
    equal(source.indexOf("di3BuildSupplyFullEditItemProjectionPlan_") < source.indexOf("di3ApplyContiguousRowUpdates(\"V3_Supplies\""), true);
  });

  test("full-edit pack variants are materialized only after all request validations", function () {
    var source = di3BuildSupplyFullEditPlan_.toString();
    var materialize = source.indexOf("di3ResolveSupplyFormLines(true, true, lineSnapshot)");
    var reason = source.indexOf("if (!reason) throw new Error");
    var numberCollision = source.indexOf('уже используется другой поставкой');
    var rows = source.indexOf("var itemRows = plan.lines.map");
    equal(reason >= 0 && numberCollision > reason && materialize > numberCollision && rows > materialize, true,
      "pack variants must be created only after reason and number-collision validation");
  });

  test("full-edit preview, save and retry compare against a read-only catalogue", function () {
    var planSource = di3BuildSupplyFullEditPlan_.toString();
    var saveSource = di3SaveFullSupplyEdit.toString();
    var previewSource = di3PreviewFullSupplyEdit.toString();
    includes(planSource, "di3ResolveSupplyFormLines(false, true, lineSnapshot)");
    includes(saveSource, "di3LoadSupplyFormLineSnapshot(true)");
    equal(saveSource.indexOf("di3LoadSupplyFormLineSnapshot(false)"), -1);
    includes(previewSource, "di3BuildSupplyFullEditPlan_(context, false)");
  });

  test("full edit validation and materialization share one form/catalogue snapshot", function () {
    var planSource = di3BuildSupplyFullEditPlan_.toString();
    var saveSource = di3SaveFullSupplyEdit.toString();
    equal(planSource.indexOf("di3ResolveSupplyFormLines(false, true, lineSnapshot)") !== -1, true);
    equal(planSource.indexOf("di3ResolveSupplyFormLines(true, true, lineSnapshot)") !== -1, true);
    equal(saveSource.indexOf("var lineSnapshot = di3LoadSupplyFormLineSnapshot(true)") !== -1, true);
    equal(saveSource.indexOf("var requestLineSnapshot = di3LoadSupplyFormLineSnapshot(true)") !== -1, true);
    equal(saveSource.indexOf("di3LoadSupplyFormLineSnapshot(false)") === -1, true);
    equal(saveSource.indexOf("di3BuildSupplyFullEditPlan_(context, false, lineSnapshot)") !== -1, true);
    equal(saveSource.indexOf("di3BuildSupplyFullEditPlan_(context, true, lineSnapshot)") !== -1, true);
  });


  test("canonical SHA-256 helper is provided by the shared crypto services module", function () {
    equal(typeof di3Sha256JsonHex_, "function");
    equal(di3Sha256JsonHex_({ a: 1 }), di3Sha256JsonHex_({ a: 1 }));
    equal(di3Sha256JsonHex_({ a: 1 }) === di3Sha256JsonHex_({ a: 2 }), false);
  });


  test("supply edit exit lifecycle reloads authoritative form state without owning edit persistence", function () {
    equal(typeof di3EndFullSupplyEditMode, "function");
    equal(typeof di3CancelFullSupplyEditMode, "function");
    includes(di3EndFullSupplyEditMode.toString(), "di3LoadSelectedSupplyDraft");
    includes(di3CancelFullSupplyEditMode.toString(), "di3EndFullSupplyEditMode(true)");
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Supply full editing tests failed: " + JSON.stringify(failed));
  return report;
}
