/** Unit tests for correction-aware FIFO source snapshot construction. */
function di3RunSupplyCorrectionFifoIntegrationTests() {
  var passed = 0, failed = [];
  function test(name, callback) {
    try { callback(); passed++; }
    catch (error) { failed.push({ name: name, error: error.message || String(error) }); }
  }
  function equal(actual, expected, message) {
    if (actual !== expected) throw new Error((message || "Values differ") + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
  function throws(callback, pattern) {
    var error = null;
    try { callback(); } catch (caught) { error = caught; }
    if (!error) throw new Error("Expected error matching " + pattern + ", but no error was thrown");
    if (pattern && !pattern.test(String(error.message || error))) throw new Error("Expected error matching " + pattern + ", got: " + String(error.message || error));
  }
  function ledger(id, productId, delta, effectiveAt, recordedAt) {
    return [id, "OP-" + id, "EV-" + id, productId, "SUPPLY", "S1", delta,
      new Date(effectiveAt), new Date(recordedAt || effectiveAt), "", "", "", 1];
  }
  function detail(id, type) { return [id, "MOV-" + id, type, "SUPPLY_RECEIVE", "", "", "KNOWN", "", "test", "", "SUPPLY"]; }
  function lot(id, productId, movementId, quantity, unitCost, effectiveAt, recordedAt) {
    var effective = effectiveAt || "2026-01-02T09:00:00Z";
    return [id, productId, movementId, "SUPPLY", "S1", "PV-" + productId,
      new Date(effective), new Date(recordedAt || effective),
      quantity, unitCost == null ? 10 : unitCost, "KNOWN", "RUB", "", quantity,
      Math.round(quantity * (unitCost == null ? 10 : unitCost) * 100)];
  }
  function operation(id) {
    return [id, "SUPPLY_CORRECTION:" + id, "SUPPLY_CORRECTION", "SUPPLY", "S1",
      "COMMITTED", "HASH-" + id, new Date(), "", "", "test"];
  }
  function relation(seq, relationId, type, source, replacement, sourceProduct, replacementProduct, operationId) {
    return ["EVT-" + seq, relationId, "CORR-" + operationId, operationId, "S1", seq,
      "COMMITTED", type, source || "", replacement || "", sourceProduct || "",
      replacementProduct || "", source ? "ITEM-" + source : "",
      replacement ? "ITEM-" + replacement : "",
      new Date("2026-01-02T09:00:00Z"), new Date(), "{}"];
  }
  function snapshot(ledgerRows, details, lots, relations, operations) {
    var map = di3BuildSupplyCorrectionEffectiveMovementMap_(relations, operations, {});
    return di3BuildSupplyCorrectionEffectiveFifoSnapshot_(ledgerRows, details, lots, map);
  }

  test("public correction operation snapshot facade enforces ScriptLock and delegates exact relation rows", function () {
    var original = di3ReadSupplyCorrectionOperationRows_;
    var oldDepth = DI3_SCRIPT_LOCK_DEPTH_;
    var relationRows = [["EVENT-1", "REL-1", "CORR-1", "OP-1", "SUP-1"]];
    var expected = [["OP-1", "KEY", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED"]];
    var received = null;
    try {
      DI3_SCRIPT_LOCK_DEPTH_ = 0;
      throws(function () { di3ReadSupplyCorrectionOperationRows(relationRows); }, /ScriptLock/);
      DI3_SCRIPT_LOCK_DEPTH_ = 1;
      di3ReadSupplyCorrectionOperationRows_ = function (rows) { received = rows; return expected; };
      equal(di3ReadSupplyCorrectionOperationRows(relationRows), expected);
      equal(received, relationRows);
      var payloadBuilder = di3BuildSupplyCorrectionOperationPayload_.toString();
      equal(payloadBuilder.indexOf("di3ReadSupplyCorrectionOperationRows(relationRows)") >= 0, true);
      equal(payloadBuilder.indexOf("di3ReadSupplyCorrectionOperationRows_"), -1);
    } finally {
      di3ReadSupplyCorrectionOperationRows_ = original;
      DI3_SCRIPT_LOCK_DEPTH_ = oldDepth;
    }
  });

  test("correction FIFO archive assertion uses the public lock-bound archive reader", function () {
    var source = di3AssertSupplyCorrectionFifoSourceArchive_.toString();
    equal(source.indexOf("di3ReadFifoReplayArchiveSnapshots(") >= 0, true);
    equal(source.indexOf("di3ReadFifoReplayArchiveSnapshots_"), -1);
  });

  test("correction operation lookup reads only operations referenced by relation events", function () {
    var source = di3ReadSupplyCorrectionOperationRows_.toString();
    equal(source.indexOf('di3ReadRowsByColumnValues("Operations", operationIdIndex, keys)') >= 0, true);
    equal(source.indexOf('di3ReadTableValues_("Operations")'), -1);
    var relationMap = di3ReadSupplyCorrectionEffectiveMovementMap_.toString();
    equal(relationMap.indexOf('di3ReadSupplyCorrectionOperationRows_(relationRows)') >= 0, true);
    equal(relationMap.indexOf('di3ReadTableValues_("Operations")'), -1);
  });
  test("REPLACE excludes source ledger, detail and lot while retaining replacement", function () {
    var date = "2026-01-02T09:00:00Z";
    var rows = [ledger("SRC", "P1", 10, date), ledger("REPL", "P1", 10, date, date)];
    var details = [detail("SRC", "IN"), detail("REPL", "IN")];
    var lots = [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 10, 10, date, date)];
    var result = snapshot(rows, details, lots,
      [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")], [operation("OP-1")]);
    equal(result.ledger_rows.length, 1);
    equal(result.ledger_rows[0][0], "REPL");
    equal(result.detail_rows.length, 1);
    equal(result.detail_rows[0][0], "REPL");
    equal(result.lot_rows.length, 1);
    equal(result.lot_rows[0][0], "LOT-REPL");
    equal(result.lot_rows[0]._di3RowNumber, 3, "physical StockLots row must survive filtering");
    equal(result.all_lot_rows.length, 2, "F-06 must retain both source and replacement lot cache rows");
    equal(result.all_lot_rows[0][0], "LOT-SRC");
    equal(result.all_lot_rows[0]._di3RowNumber, 2, "superseded lot physical row must survive for archival");
    equal(result.affected_product_ids.join(","), "P1");
  });

  test("REPLACE preserves source FIFO tie-break identities without mutating persisted rows", function () {
    var date = "2026-01-02T09:00:00Z";
    var sourceLedger = ledger("SRC", "P1", 10, date);
    var replacementLedger = ledger("REPL", "P1", 10, date, date);
    var sourceLot = lot("LOT-SRC", "P1", "SRC", 10);
    var replacementLot = lot("LOT-REPL", "P1", "REPL", 10, 10, date, date);
    var result = snapshot([sourceLedger, replacementLedger],
      [detail("SRC", "IN"), detail("REPL", "IN")],
      [sourceLot, replacementLot],
      [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")], [operation("OP-1")]);
    equal(result.ledger_rows[0]._di3FifoOrderMovementId, "SRC");
    equal(result.lot_rows[0]._di3FifoOrderLotId, "LOT-SRC");
    equal(Object.prototype.hasOwnProperty.call(replacementLedger, "_di3FifoOrderMovementId"), false);
    equal(Object.prototype.hasOwnProperty.call(replacementLot, "_di3FifoOrderLotId"), false);
  });

  test("multi-step replacement chain keeps the root receipt FIFO ordering identity", function () {
    var date = "2026-01-02T09:00:00Z";
    var rows = [ledger("SRC", "P1", 10, date), ledger("MID", "P1", 10, date), ledger("FINAL", "P1", 10, date)];
    var details = [detail("SRC", "IN"), detail("MID", "IN"), detail("FINAL", "IN")];
    var lots = [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-MID", "P1", "MID", 10), lot("LOT-FINAL", "P1", "FINAL", 10)];
    var relations = [
      relation(1, "REL-1", "REPLACE", "SRC", "MID", "P1", "P1", "OP-1"),
      relation(2, "REL-2", "REPLACE", "MID", "FINAL", "P1", "P1", "OP-2")
    ];
    var result = snapshot(rows, details, lots, relations, [operation("OP-1"), operation("OP-2")]);
    equal(result.ledger_rows.length, 1);
    equal(result.ledger_rows[0][0], "FINAL");
    equal(result.ledger_rows[0]._di3FifoOrderMovementId, "SRC");
    equal(result.lot_rows[0]._di3FifoOrderLotId, "LOT-SRC");
  });

  test("FIFO event comparator uses original movement identity when timestamps tie", function () {
    var date = new Date("2026-01-02T09:00:00Z");
    var replacement = { movement_id: "AAA-NEW", fifo_order_movement_id: "ZZZ-ORIGINAL",
      effective_at: date, recorded_at: date };
    var other = { movement_id: "MMM-OTHER", effective_at: date, recorded_at: date };
    equal(di3FifoEventCompare_(replacement, other) > 0, true);
    equal(di3FifoEventCompare_(other, replacement) < 0, true);
  });

  test("full FIFO replay keeps a replacement receipt before same-time dispatch at its original tie-break position", function () {
    var date = new Date("2026-01-02T09:00:00Z");
    var replacementLedger = ledger("ZZZ-REPLACEMENT", "P1", 5, date, date);
    replacementLedger._di3FifoOrderMovementId = "AAA-SOURCE";
    var saleLedger = ["MMM-SALE", "OP-SALE", "EV-SALE", "P1", "ORDER", "ORDER-1", -5,
      date, date, "", "", "", 2];
    var replacementLot = lot("LOT-NEW", "P1", "ZZZ-REPLACEMENT", 5, 10, date, date);
    replacementLot._di3FifoOrderLotId = "LOT-OLD";
    var saleDetail = ["MMM-SALE", "MOV-MMM-SALE", "OUT", "ORDER_DISPATCH", 0, 50, "KNOWN", "", "test", "", "ORDER"];
    var plan = di3BuildFifoReplayPlan_(
      [replacementLedger, saleLedger],
      [detail("ZZZ-REPLACEMENT", "IN"), saleDetail],
      [replacementLot],
      null
    );
    equal(plan.allocations.length, 1);
    equal(plan.allocations[0].movement_id, "MMM-SALE");
    equal(plan.allocations[0].lot_id, "LOT-NEW");
    equal(plan.allocations[0].quantity, 5);
  });

  test("historical FIFO lot comparator uses original lot identity when timestamps tie", function () {
    var date = new Date("2026-01-02T09:00:00Z");
    var replacement = { lot_id: "AAA-NEW", fifo_order_lot_id: "ZZZ-ORIGINAL",
      effective_at: date, recorded_at: date };
    var other = { lot_id: "MMM-OTHER", effective_at: date, recorded_at: date };
    equal(di3FifoLotCompare_(replacement, other) > 0, true);
    equal(di3FifoLotCompare_(other, replacement) < 0, true);
  });

  test("F-06 target lot cache zeros superseded lots after preserving them in source snapshot", function () {
    var result = di3BuildSupplyCorrectionTargetLotRemainingMap_(
      [{ lot_id: "LOT-REPL", remaining_quantity: 7 }],
      [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 12)],
      ["SRC"]
    );
    equal(result["LOT-SRC"], 0);
    equal(result["LOT-REPL"], 7);
  });

  test("F-06 target lot cache fails if an effective lot is absent from replay", function () {
    throws(function () {
      di3BuildSupplyCorrectionTargetLotRemainingMap_([], [
        lot("LOT-ACTIVE", "P1", "ACTIVE", 10)
      ], ["OLD"]);
    }, /missing from candidate FIFO replay/);
  });

  test("REMOVE keeps no superseded receipt and still exposes affected product scope", function () {
    var date = "2026-01-02T09:00:00Z";
    var result = snapshot([ledger("SRC", "P1", 10, date)], [detail("SRC", "IN")],
      [lot("LOT-SRC", "P1", "SRC", 10)],
      [relation(1, "REL-R", "REMOVE", "SRC", "", "P1", "", "OP-1")], [operation("OP-1")]);
    equal(result.ledger_rows.length, 0);
    equal(result.lot_rows.length, 0);
    equal(result.affected_product_ids.join(","), "P1");
  });

  test("ADD retains the replacement movement and scopes its product", function () {
    var date = "2026-01-02T09:00:00Z";
    var result = snapshot([ledger("NEW", "P2", 12, date)], [detail("NEW", "IN")],
      [lot("LOT-NEW", "P2", "NEW", 12)],
      [relation(1, "REL-A", "ADD", "", "NEW", "", "P2", "OP-1")], [operation("OP-1")]);
    equal(result.ledger_rows.length, 1);
    equal(result.ledger_rows[0][0], "NEW");
    equal(result.affected_product_ids.join(","), "P2");
  });

  test("correction chain removes every superseded movement and keeps final replacement", function () {
    var date = "2026-01-02T09:00:00Z";
    var rows = ["A", "B", "C"].map(function (id, index) {
      return ledger(id, "P1", 10, date, date);
    });
    var details = ["A", "B", "C"].map(function (id) { return detail(id, "IN"); });
    var lots = ["A", "B", "C"].map(function (id) { return lot("LOT-" + id, "P1", id, 10); });
    var result = snapshot(rows, details, lots, [
      relation(1, "REL-1", "REPLACE", "A", "B", "P1", "P1", "OP-1"),
      relation(2, "REL-2", "REPLACE", "B", "C", "P1", "P1", "OP-2")
    ], [operation("OP-1"), operation("OP-2")]);
    equal(result.ledger_rows.length, 1);
    equal(result.ledger_rows[0][0], "C");
    equal(result.lot_rows[0][0], "LOT-C");
  });

  test("REPLACE preserves the original receipt recorded_at tie-break timestamp", function () {
    var date = "2026-01-02T09:00:00Z";
    var changedRecordedAt = "2026-01-04T09:00:00Z";
    throws(function () {
      snapshot(
        [ledger("SRC", "P1", 10, date, date), ledger("REPL", "P1", 10, date, changedRecordedAt)],
        [detail("SRC", "IN"), detail("REPL", "IN")],
        [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 10, 5, date, changedRecordedAt)],
        [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")],
        [operation("OP-1")]
      );
    }, /recorded_at должен совпадать с исходным receipt/);
  });

  test("source snapshots are not mutated", function () {
    var date = "2026-01-02T09:00:00Z";
    var rows = [ledger("SRC", "P1", 10, date), ledger("REPL", "P1", 10, date)];
    var details = [detail("SRC", "IN"), detail("REPL", "IN")];
    var lots = [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 10, 10, date, date)];
    var relations = [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")];
    var before = JSON.stringify({ rows: rows, details: details, lots: lots, relations: relations });
    snapshot(rows, details, lots, relations, [operation("OP-1")]);
    equal(JSON.stringify({ rows: rows, details: details, lots: lots, relations: relations }), before);
  });

  test("rejects a relation whose replacement is not an inbound movement", function () {
    var date = "2026-01-02T09:00:00Z";
    throws(function () {
      snapshot([ledger("SRC", "P1", 10, date), ledger("REPL", "P1", -10, date)],
        [detail("SRC", "IN"), detail("REPL", "OUT")],
        [lot("LOT-SRC", "P1", "SRC", 10)],
        [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")], [operation("OP-1")]);
    }, /должен быть положительным приходом SUPPLY IN/);
  });

  test("superseded receipt lots are excluded from historical FIFO replay without mutating source rows", function () {
    var oldLot = lot("LOT-OLD", "P1", "OLD-MOVE", 10);
    var currentLot = lot("LOT-CURRENT", "P1", "CURRENT-MOVE", 7);
    var before = JSON.stringify([oldLot, currentLot]);
    var filtered = di3FilterSupplyCorrectionSupersededLotRows_([oldLot, currentLot], {
      superseded_movement_ids: ["OLD-MOVE"]
    });
    equal(filtered.length, 1);
    equal(filtered[0][0], "LOT-CURRENT");
    equal(JSON.stringify([oldLot, currentLot]), before, "filter must not mutate source lot rows");
  });

  test("stale committed correction projection is rejected by stock read guards", function () {
    var original = di3GetAppMetaValue_;
    try {
      di3GetAppMetaValue_ = function (key) { return key === "fifo_supply_correction_fingerprint" ? "OLD-FINGERPRINT" : ""; };
      throws(function () {
        di3AssertSupplyCorrectionFifoProjectionCurrent_({ relations: [{ relation_id: "R1" }], fingerprint: "NEW-FINGERPRINT" });
      }, /FIFO-проекция ещё не пересчитана/);
      di3GetAppMetaValue_ = function (key) { return key === "fifo_supply_correction_fingerprint" ? "NEW-FINGERPRINT" : ""; };
      equal(di3AssertSupplyCorrectionFifoProjectionCurrent_({ relations: [{ relation_id: "R1" }], fingerprint: "NEW-FINGERPRINT" }), true);
      equal(di3AssertSupplyCorrectionFifoProjectionCurrent_({ relations: [], fingerprint: "EMPTY" }), true);
    } finally {
      di3GetAppMetaValue_ = original;
    }
  });

  test("rejects a replacement with a different effective receipt date", function () {
    var date = "2026-01-02T09:00:00Z";
    throws(function () {
      snapshot([ledger("SRC", "P1", 10, date), ledger("REPL", "P1", 10, "2026-01-03T09:00:00Z", date)],
        [detail("SRC", "IN"), detail("REPL", "IN")],
        [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 10, 10, "2026-01-03T09:00:00Z", date)],
        [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")], [operation("OP-1")]);
    }, /не совпадает с исходной датой приёмки/);
  });

  test("FULL replay recovery rebuilds the operation-scoped effective correction input", function () {
    var date = "2026-01-02T09:00:00Z";
    var rows = [ledger("SRC", "P1", 10, date), ledger("REPL", "P1", 12, date, date)];
    var details = [detail("SRC", "IN"), detail("REPL", "IN")];
    var lots = [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 12, 8, date, date)];
    var preparedRelation = relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1");
    preparedRelation[6] = "PREPARED";
    var pendingOperation = operation("OP-1");
    pendingOperation[5] = "PREPARED";
    var map = di3BuildSupplyCorrectionEffectiveMovementMap_(
      [preparedRelation], [pendingOperation], { include_operation_id: "OP-1" }
    );
    var recovery = di3BuildFifoFullReplayRecoveryInput_(rows, details, lots, map);
    equal(recovery.snapshot.ledger_rows.length, 1);
    equal(recovery.snapshot.ledger_rows[0][0], "REPL");
    equal(recovery.snapshot.detail_rows.length, 1);
    equal(recovery.snapshot.detail_rows[0][0], "REPL");
    equal(recovery.snapshot.lot_rows.length, 1);
    equal(recovery.snapshot.lot_rows[0][0], "LOT-REPL");
    equal(recovery.snapshot.all_lot_rows.length, 2);
    equal(recovery.snapshot.superseded_movement_ids.join(","), "SRC");
    var expected = di3BuildFifoFingerprint_({
      replay_input: di3BuildFifoReplayInputFingerprint_(
        null, recovery.snapshot.ledger_rows, recovery.snapshot.detail_rows, recovery.snapshot.lot_rows
      ),
      supply_correction_relation_fingerprint: map.fingerprint
    });
    equal(recovery.input_fingerprint, expected);
    equal(recovery.product_ids.join(","), "P1");
  });

  test("FULL replay recovery source path uses effective relation map and zeroes superseded lot cache", function () {
    var source = di3RecoverPendingFifoReplaysForRun_.toString();
    equal(source.indexOf("di3ReadSupplyCorrectionEffectiveMovementMap(context.operation_id)") >= 0, true);
    equal(source.indexOf("di3BuildFifoFullReplayRecoveryInput_(") >= 0, true);
    equal(source.indexOf("di3BuildSupplyCorrectionTargetLotRemainingMap(") >= 0, true);
    var remaining = di3BuildSupplyCorrectionTargetLotRemainingMap_(
      [{ lot_id: "LOT-REPL", remaining_quantity: 7 }],
      [lot("LOT-SRC", "P1", "SRC", 10), lot("LOT-REPL", "P1", "REPL", 12, 8)],
      ["SRC"]
    );
    equal(remaining["LOT-SRC"], 0);
    equal(remaining["LOT-REPL"], 7);
  });


  function returnFixture(costStatus, totalCostMinor, quantity) {
    var qty = quantity == null ? 2 : quantity;
    var dispatchAt = new Date("2026-01-02T09:00:00Z");
    var returnAt = new Date("2026-01-02T10:00:00Z");
    var returnLot = lot("RETURN-LOT", "P1", "RETURN-MOVE", qty, 4, returnAt, returnAt);
    returnLot[3] = "ORDER_RETURN";
    returnLot[4] = "ORDER-1";
    var effectiveLot = lot("REPLACEMENT-LOT", "P1", "REPLACEMENT-MOVE", 8, 6.17, dispatchAt, dispatchAt);
    effectiveLot._di3FifoOrderLotId = "SOURCE-LOT";
    var line = {
      return_operation_id: "RETURN-OP",
      movement_id: "RETURN-MOVE", lot_id: "RETURN-LOT",
      original_dispatch_movement_id: "DISPATCH-1",
      source_lot_id: "SOURCE-LOT", product_id: "P1", quantity: qty,
      event_unit_cost: 4, event_cost_status: "KNOWN", event_total_cost_minor: qty * 400
    };
    var allocation = {
      movement_id: "DISPATCH-1", lot_id: "REPLACEMENT-LOT",
      product_id: "P1", allocation_type: "CONSUME", quantity: qty,
      unit_cost: costStatus === "UNKNOWN" ? null : (costStatus === "FREE" ? 0 : 6.17),
      cost_status: costStatus,
      allocated_cost_minor: totalCostMinor,
      effective_at: dispatchAt, recorded_at: dispatchAt
    };
    return { line: line, returnLot: returnLot, effectiveLot: effectiveLot, allocation: allocation };
  }

  test("ORDER_RETURN revaluation maps replacement lot to immutable source FIFO root", function () {
    var fixture = returnFixture("KNOWN", 1235);
    var sourceBefore = JSON.stringify(fixture.returnLot);
    var result = di3BuildSupplyCorrectionReturnLotRevaluations_(
      [fixture.line], [fixture.returnLot], [fixture.allocation], [fixture.effectiveLot]
    );
    equal(result.records.length, 1);
    equal(result.records[0].return_lot_id, "RETURN-LOT");
    equal(result.records[0].effective_dispatch_lot_id, "REPLACEMENT-LOT");
    equal(result.records[0].source_lot_id, "SOURCE-LOT");
    equal(result.records[0].cost_status, "KNOWN");
    equal(result.records[0].total_cost_minor, 1235);
    equal(result.records[0].unit_cost, 6.175, "unit cost must derive from exact allocated minor units");
    equal(!!result.records[0].source_allocation_fingerprint, true);
    equal(JSON.stringify(fixture.returnLot), sourceBefore, "immutable return lot source row must not mutate");
  });

  test("ORDER_RETURN revaluation overlay updates only a cloned matching return lot", function () {
    var fixture = returnFixture("KNOWN", 1234);
    var unrelated = lot("OTHER-LOT", "P1", "OTHER-MOVE", 3, 9, fixture.returnLot[6], fixture.returnLot[7]);
    var before = JSON.stringify([fixture.returnLot, unrelated]);
    var revaluation = di3BuildSupplyCorrectionReturnLotRevaluations_(
      [fixture.line], [fixture.returnLot], [fixture.allocation], [fixture.effectiveLot]
    );
    var result = di3ApplySupplyCorrectionReturnLotValuations_(
      [fixture.returnLot, unrelated], revaluation.records
    );
    equal(result[0][9], 6.17);
    equal(result[0][10], "KNOWN");
    equal(result[0][14], 1234);
    equal(result[1][9], 9);
    equal(JSON.stringify([fixture.returnLot, unrelated]), before, "source lot rows must remain unchanged");
    var repeated = di3ApplySupplyCorrectionReturnLotValuations_(result, revaluation.records);
    equal(repeated[0][9], 6.17, "verified overlay must be idempotent");
    var tampered = fixture.returnLot.slice();
    tampered[9] = 6.17;
    tampered[14] = 1234;
    throws(function () {
      di3ApplySupplyCorrectionReturnLotValuations_([tampered], revaluation.records);
    }, /physical event-time cost differs/);
  });

  test("ORDER_RETURN revaluation preserves FREE and UNKNOWN cost semantics", function () {
    var free = returnFixture("FREE", 0);
    var freeResult = di3BuildSupplyCorrectionReturnLotRevaluations_(
      [free.line], [free.returnLot], [free.allocation], [free.effectiveLot]
    );
    equal(freeResult.records[0].unit_cost, 0);
    equal(freeResult.records[0].total_cost_minor, 0);
    var unknown = returnFixture("UNKNOWN", null);
    var unknownResult = di3BuildSupplyCorrectionReturnLotRevaluations_(
      [unknown.line], [unknown.returnLot], [unknown.allocation], [unknown.effectiveLot]
    );
    equal(unknownResult.records[0].unit_cost, null);
    equal(unknownResult.records[0].total_cost_minor, null);
    var overlaid = di3ApplySupplyCorrectionReturnLotValuations_(
      [unknown.returnLot], unknownResult.records
    );
    equal(overlaid[0][9], "");
    equal(overlaid[0][10], "UNKNOWN");
    equal(overlaid[0][14], "");
  });

  test("ORDER_RETURN revaluation rejects changed allocation quantity", function () {
    var fixture = returnFixture("KNOWN", 1234, 2);
    fixture.allocation.quantity = 3;
    throws(function () {
      di3BuildSupplyCorrectionReturnLotRevaluations_(
        [fixture.line], [fixture.returnLot], [fixture.allocation], [fixture.effectiveLot]
      );
    }, /allocation quantity differs/);
  });

  test("ORDER_RETURN revaluation rejects ambiguous correction-chain root mapping", function () {
    var fixture = returnFixture("KNOWN", 1234);
    var second = fixture.effectiveLot.slice();
    second[0] = "SECOND-REPLACEMENT-LOT";
    second._di3FifoOrderLotId = "SOURCE-LOT";
    throws(function () {
      di3BuildSupplyCorrectionReturnLotRevaluations_(
        [fixture.line], [fixture.returnLot], [fixture.allocation], [fixture.effectiveLot, second]
      );
    }, /one-to-one mapping is required/);
  });

  test("ORDER_RETURN revaluation rejects missing or split dispatch allocation", function () {
    var fixture = returnFixture("KNOWN", 1234);
    throws(function () {
      di3BuildSupplyCorrectionReturnLotRevaluations_(
        [fixture.line], [fixture.returnLot], [], [fixture.effectiveLot]
      );
    }, /candidate allocations/);
    var split = Object.assign({}, fixture.allocation, { quantity: 1 });
    fixture.allocation.quantity = 1;
    throws(function () {
      di3BuildSupplyCorrectionReturnLotRevaluations_(
        [fixture.line], [fixture.returnLot], [fixture.allocation, split], [fixture.effectiveLot]
      );
    }, /candidate allocations/);
  });

  test("ORDER_RETURN revaluation rejects a return that sorts before its dispatch", function () {
    var fixture = returnFixture("KNOWN", 1234);
    fixture.returnLot[6] = new Date("2026-01-02T08:00:00Z");
    throws(function () {
      di3BuildSupplyCorrectionReturnLotRevaluations_(
        [fixture.line], [fixture.returnLot], [fixture.allocation], [fixture.effectiveLot]
      );
    }, /does not precede return/);
  });

  test("ORDER_RETURN overlay rejects missing, duplicate or mismatched target lots", function () {
    var fixture = returnFixture("KNOWN", 1234);
    var records = di3BuildSupplyCorrectionReturnLotRevaluations_(
      [fixture.line], [fixture.returnLot], [fixture.allocation], [fixture.effectiveLot]
    ).records;
    throws(function () {
      di3ApplySupplyCorrectionReturnLotValuations_([], records);
    }, /target lot .* absent/);
    throws(function () {
      di3ApplySupplyCorrectionReturnLotValuations_([fixture.returnLot, fixture.returnLot], records);
    }, /duplicate physical lot/);
    var mismatch = fixture.returnLot.slice();
    mismatch[8] = 9;
    throws(function () {
      di3ApplySupplyCorrectionReturnLotValuations_([mismatch], records);
    }, /identity\/quantity mismatch/);
  });


  test("candidate correction preview applies root FIFO aliases and two-pass return revaluation", function () {
    var receiptAt = new Date("2026-01-02T09:00:00Z");
    var dispatchAt = new Date("2026-01-02T09:00:00Z");
    var returnAt = new Date("2026-01-02T10:00:00Z");
    var saleAt = new Date("2026-01-02T11:00:00Z");
    var sourceLedger = ledger("AAA-SOURCE", "P1", 10, receiptAt, receiptAt);
    var replacementLedger = ledger("ZZZ-REPLACEMENT", "P1", 10, receiptAt, receiptAt);
    var dispatchLedger = ["MMM-DISPATCH", "ORDER-OP", "ORDER-EVENT", "P1", "ORDER", "ORDER-1", -10,
      dispatchAt, dispatchAt, "", "", "", 2];
    var returnLedger = ["RETURN-MOVE", "RETURN-OP", "RETURN-EVENT", "P1", "ORDER_RETURN", "ORDER-1", 10,
      returnAt, returnAt, "", "", "", 3];
    var saleLedger = ["SALE-MOVE", "SALE-OP", "SALE-EVENT", "P1", "ORDER", "ORDER-2", -1,
      saleAt, saleAt, "", "", "", 4];
    var sourceLot = lot("SOURCE-LOT", "P1", "AAA-SOURCE", 10, 10, receiptAt, receiptAt);
    var replacementLot = lot("REPLACEMENT-LOT", "P1", "ZZZ-REPLACEMENT", 10, 5, receiptAt, receiptAt);
    var returnLot = lot("RETURN-LOT", "P1", "RETURN-MOVE", 10, 10, returnAt, returnAt);
    returnLot[3] = "ORDER_RETURN";
    returnLot[4] = "ORDER-1";
    var dispatchDetail = ["MMM-DISPATCH", "MOV-DISPATCH", "OUT", "ORDER_DISPATCH", "", "", "KNOWN", "", "", "", "ORDER"];
    var returnDetail = ["RETURN-MOVE", "MOV-RETURN", "IN", "ORDER_RETURN", "", "", "KNOWN", "MMM-DISPATCH", "", "", "ORDER"];
    var saleDetail = ["SALE-MOVE", "MOV-SALE", "OUT", "ORDER_DISPATCH", "", "", "KNOWN", "", "", "", "ORDER"];
    var relationRows = [relation(1, "REL-1", "REPLACE", "AAA-SOURCE", "ZZZ-REPLACEMENT", "P1", "P1", "OP-1")];
    var operationRows = [operation("OP-1")];
    var returnLines = [{
      return_operation_id: "RETURN-OP", order_id: "ORDER-1", order_item_id: "ITEM-1",
      movement_id: "RETURN-MOVE", lot_id: "RETURN-LOT",
      original_dispatch_movement_id: "MMM-DISPATCH",
      source_lot_id: "SOURCE-LOT", product_id: "P1", quantity: 10,
      event_unit_cost: 10, event_cost_status: "KNOWN", event_total_cost_minor: 10000
    }];
    var sourceBefore = JSON.stringify({
      ledger: [sourceLedger, replacementLedger, dispatchLedger, returnLedger, saleLedger],
      lots: [sourceLot, replacementLot, returnLot]
    });
    var candidate = di3BuildSupplyCorrectionCandidateFifoReplayPlan_(
      [sourceLedger, replacementLedger, dispatchLedger, returnLedger, saleLedger],
      [detail("AAA-SOURCE", "IN"), detail("ZZZ-REPLACEMENT", "IN"), dispatchDetail, returnDetail, saleDetail],
      [sourceLot, replacementLot, returnLot],
      relationRows, operationRows,
      { return_lines: returnLines }
    );
    equal(candidate.replay.allocations.length, 2);
    equal(candidate.return_lot_revaluations.length, 1);
    equal(candidate.return_lot_revaluations[0].total_cost_minor, 5000);
    equal(candidate.return_lot_revaluations[0].unit_cost, 5);
    var saleAllocation = candidate.replay.allocations.filter(function (row) {
      return row.movement_id === "SALE-MOVE";
    })[0];
    equal(saleAllocation.lot_id, "RETURN-LOT");
    equal(saleAllocation.allocated_cost_minor, 500);
    equal(JSON.stringify({
      ledger: [sourceLedger, replacementLedger, dispatchLedger, returnLedger, saleLedger],
      lots: [sourceLot, replacementLot, returnLot]
    }), sourceBefore, "candidate preview must not mutate source rows");
  });


  test("public candidate FIFO planner facade delegates the complete snapshot contract", function () {
    var original = di3BuildSupplyCorrectionCandidateFifoReplayPlan_;
    var ledger = [[ "MOVE-1" ]], details = [[ "MOVE-1", "OUT" ]], lots = [[ "LOT-1" ]];
    var relations = [[ "EVENT-1" ]], operations = [[ "OP-1" ]];
    var options = { include_operation_id: "OP-1", return_lines: [{ movement_id: "RETURN-1" }] };
    var expected = { status: "READY", replay: { allocations: [] } };
    var received = null;
    try {
      di3BuildSupplyCorrectionCandidateFifoReplayPlan_ = function (a, b, c, d, e, f) {
        received = [a, b, c, d, e, f];
        return expected;
      };
      equal(di3BuildSupplyCorrectionCandidateFifoReplayPlan(
        ledger, details, lots, relations, operations, options
      ), expected);
      equal(received[0], ledger);
      equal(received[1], details);
      equal(received[2], lots);
      equal(received[3], relations);
      equal(received[4], operations);
      equal(received[5], options);
    } finally {
      di3BuildSupplyCorrectionCandidateFifoReplayPlan_ = original;
    }
  });

  test("candidate FIFO planner remains a snapshot-only read-only calculation", function () {
    var source = di3BuildSupplyCorrectionCandidateFifoReplayPlan_.toString();
    ["di3ReadTableValues(", "di3AppendTableRows(", "di3UpdateTableRow(", "SpreadsheetApp"].forEach(function (name) {
      equal(source.indexOf(name), -1, "candidate planner must not access or mutate workbook state: " + name);
    });
  });

  test("effective FIFO snapshot applies return revaluation only to derived lot rows", function () {
    var date = "2026-01-02T09:00:00Z";
    var sourceLedger = ledger("SRC", "P1", 10, date);
    var replacementLedger = ledger("REPL", "P1", 10, date, date);
    var returnLedger = ["RETURN-MOVE", "RETURN-OP", "RETURN-EVENT", "P1", "ORDER_RETURN", "ORDER-1", 2,
      new Date("2026-01-02T10:00:00Z"), new Date("2026-01-02T10:01:00Z"), "", "", "", 2];
    var sourceLot = lot("LOT-SRC", "P1", "SRC", 10);
    var replacementLot = lot("LOT-REPL", "P1", "REPL", 10, 5, date, date);
    var returnLot = lot("RETURN-LOT", "P1", "RETURN-MOVE", 2, 10,
      "2026-01-02T10:00:00Z", "2026-01-02T10:01:00Z");
    returnLot[3] = "ORDER_RETURN";
    returnLot[4] = "ORDER-1";
    var relations = [relation(1, "REL-1", "REPLACE", "SRC", "REPL", "P1", "P1", "OP-1")];
    var operations = [operation("OP-1")];
    var map = di3BuildSupplyCorrectionEffectiveMovementMap_(relations, operations, {});
    var revaluations = [{
      return_movement_id: "RETURN-MOVE", return_lot_id: "RETURN-LOT",
      dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SRC",
      effective_dispatch_lot_id: "LOT-REPL", product_id: "P1",
      quantity: 2, original_unit_cost: 10, original_cost_status: "KNOWN", original_total_cost_minor: 2000,
      unit_cost: 5, cost_status: "KNOWN", total_cost_minor: 1000,
      source_allocation_fingerprint: "SOURCE-ALLOC-FP"
    }];
    map.return_lot_revaluations = revaluations;
    var sourceBefore = JSON.stringify(returnLot);
    var result = di3BuildSupplyCorrectionEffectiveFifoSnapshot_(
      [sourceLedger, replacementLedger, returnLedger],
      [detail("SRC", "IN"), detail("REPL", "IN"),
        ["RETURN-MOVE", "MOV-RETURN", "IN", "ORDER_RETURN", "", "", "KNOWN", "DISPATCH-1", "", "", "ORDER"]],
      [sourceLot, replacementLot, returnLot], map
    );
    var effectiveReturnLot = result.lot_rows.filter(function (row) { return row[0] === "RETURN-LOT"; })[0];
    var archivedReturnLot = result.all_lot_rows.filter(function (row) { return row[0] === "RETURN-LOT"; })[0];
    equal(effectiveReturnLot[9], 5);
    equal(effectiveReturnLot[14], 1000);
    equal(archivedReturnLot[9], 10);
    equal(archivedReturnLot[14], 2000);
    equal(JSON.stringify(returnLot), sourceBefore, "physical return lot row must remain unchanged");
  });


  test("immutable return revaluations are loaded only for committed or exact pending correction operations", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var originalHash = di3BuildOperationPayloadHash_;
    var calls = [];
    var record = {
      return_operation_id: "RETURN-OP", return_movement_id: "RETURN-MOVE", return_lot_id: "RETURN-LOT",
      dispatch_movement_id: "DISPATCH", source_lot_id: "SOURCE-LOT",
      effective_dispatch_lot_id: "REPLACEMENT-LOT", product_id: "P1",
      quantity: 2, original_unit_cost: 10, original_cost_status: "KNOWN", original_total_cost_minor: 2000,
      unit_cost: 5, cost_status: "KNOWN", total_cost_minor: 1000,
      source_allocation_fingerprint: "ALLOC-FP"
    };
    var payload = {
      supply_id: "S1", return_lot_revaluations: [record],
      return_lot_revaluation_fingerprint: di3BuildFifoFingerprint_([record])
    };
    var committed = ["OP-1", "KEY", "SUPPLY_CORRECTION", "SUPPLY", "S1", "COMMITTED", "HASH-1"];
    try {
      di3ReadRowsByColumnValues_ = function (table, column, values) {
        calls.push({ table: table, column: column, values: values });
        return [{ values: ["OP-1", JSON.stringify(payload)] }];
      };
      di3BuildOperationPayloadHash_ = function (type, value) {
        return type === "SUPPLY_CORRECTION" && value.supply_id === "S1" ? "HASH-1" : "BAD";
      };
      var result = di3ReadSupplyCorrectionReturnLotRevaluations_([committed], "");
      equal(result.records.length, 1);
      equal(result.records[0].return_lot_id, "RETURN-LOT");
      equal(result.fingerprint, di3BuildFifoFingerprint_([record]));
      equal(calls.length, 1);
      var pending = committed.slice();
      pending[5] = "PREPARED";
      calls = [];
      var invisible = di3ReadSupplyCorrectionReturnLotRevaluations_([pending], "");
      equal(invisible.records.length, 0);
      equal(calls.length, 0);
      var ownRecovery = di3ReadSupplyCorrectionReturnLotRevaluations_([pending], "OP-1");
      equal(ownRecovery.records.length, 1);
      equal(calls.length, 1);
      payload.return_lot_revaluation_fingerprint = "TAMPERED";
      throws(function () {
        di3ReadSupplyCorrectionReturnLotRevaluations_([committed], "");
      }, /fingerprint mismatch/);
    } finally {
      di3ReadRowsByColumnValues_ = originalRead;
      di3BuildOperationPayloadHash_ = originalHash;
    }
  });

  test("incremental FIFO forces product replay for same-time tail events after a corrected replacement watermark", function () {
    var date = new Date("2026-01-02T09:00:00Z");
    var correctedLastLot = lot("LOT-REPLACEMENT", "P1", "ZZZ-REPLACEMENT", 5, 8, date, date);
    correctedLastLot._di3FifoOrderLotId = "AAA-SOURCE-LOT";
    correctedLastLot[13] = 5;
    var sameTimeTailLedger = ledger("MMM-LATER", "P1", 1, date, date);
    var sameTimeTailLot = lot("LOT-LATER", "P1", "MMM-LATER", 1, 9, date, date);
    var state = [["P1", date, date, "ZZZ-REPLACEMENT", 1, 1]];
    var plan = di3BuildFifoTailPlanForProduct_(
      "P1", [sameTimeTailLedger], [detail("MMM-LATER", "IN")],
      [correctedLastLot, sameTimeTailLot], [], state
    );
    equal(plan.mode, "PRODUCT_REPLAY_REQUIRED");
    equal(plan.reason, "CORRECTION_TIE_BREAK_WATERMARK");
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Supply correction FIFO integration tests failed: " + JSON.stringify(failed));
  return report;
}
