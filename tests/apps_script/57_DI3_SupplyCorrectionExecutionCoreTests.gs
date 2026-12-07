/** Pure tests for SC-04 correction relation planning. */
function di3RunSupplyCorrectionExecutionCoreTests() {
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
  var date = "2026-11-27T14:42:00.000Z";
  function source(id, product, variant, item) {
    return { movement_id: id, supply_item_id: item || "SI-" + id, product_id: product,
      pack_variant_id: variant, effective_at: date };
  }
  function replacement(id, product, variant, item) {
    return { movement_id: id, supply_item_id: item || "RI-" + id, product_id: product,
      pack_variant_id: variant, effective_at: date };
  }
  function build(oldLines, newLines) {
    var n = 0;
    return di3BuildSupplyCorrectionRelationPlan_(oldLines, newLines, {
      supply_id: "SUP-1", correction_id: "CORR-1", operation_id: "OP-1"
    }, function () { n++; return "REL-" + n; });
  }

  test("public relation plan facade delegates exact snapshots, metadata and ID factory", function () {
    var original = di3BuildSupplyCorrectionRelationPlan_;
    var sourceLines = [source("OLD", "P1", "V1")];
    var replacementLines = [replacement("NEW", "P1", "V1")];
    var metadata = { supply_id: "SUP-1", correction_id: "CORR-1", operation_id: "OP-1" };
    var makeId = function () { return "REL-1"; };
    var expected = [{ relation_id: "REL-1", relation_type: "REPLACE" }];
    var received = null;
    try {
      di3BuildSupplyCorrectionRelationPlan_ = function (a, b, c, d) {
        received = [a, b, c, d];
        return expected;
      };
      equal(di3BuildSupplyCorrectionRelationPlan(sourceLines, replacementLines, metadata, makeId), expected);
      equal(received[0], sourceLines);
      equal(received[1], replacementLines);
      equal(received[2], metadata);
      equal(received[3], makeId);
    } finally {
      di3BuildSupplyCorrectionRelationPlan_ = original;
    }
  });

  test("relation plan uses normalized public metadata validation without a private cross-module call", function () {
    var sourceText = di3BuildSupplyCorrectionRelationPlan_.toString();
    equal(sourceText.indexOf("di3ValidateSupplyCorrectionRelationMetadata(") !== -1, true);
    equal(sourceText.indexOf("di3ValidateSupplyCorrectionRelationMetadata_"), -1);
  });

  test("same product and variant maps to REPLACE", function () {
    var result = build([source("OLD", "P1", "V1")], [replacement("NEW", "P1", "V1")]);
    equal(result.length, 1);
    equal(result[0].relation_type, "REPLACE");
    equal(result[0].source_movement_id, "OLD");
    equal(result[0].replacement_movement_id, "NEW");
    equal(result[0].effective_at, date);
  });

  test("changed pack variant of a single product maps to REPLACE", function () {
    var result = build([source("OLD", "P1", "V1")], [replacement("NEW", "P1", "V2")]);
    equal(result.length, 1);
    equal(result[0].relation_type, "REPLACE");
    equal(result[0].source_product_id, result[0].replacement_product_id);
  });

  test("product identity change maps to REMOVE plus ADD, never cross-product REPLACE", function () {
    var result = build([source("OLD", "P1", "V1")], [replacement("NEW", "P2", "V2")]);
    equal(result.length, 2);
    equal(result.map(function (x) { return x.relation_type; }).sort().join(","), "ADD,REMOVE");
  });

  test("many source lines replaced by one new product line map to REMOVE plus ADD", function () {
    var result = build([
      source("OLD-A", "P1", "V1"), source("OLD-B", "P2", "V2")
    ], [replacement("NEW-C", "P3", "V3")]);
    equal(result.length, 3);
    equal(result.filter(function (x) { return x.relation_type === "REMOVE"; }).length, 2);
    equal(result.filter(function (x) { return x.relation_type === "ADD"; }).length, 1);
    equal(result.filter(function (x) { return x.relation_type === "REPLACE"; }).length, 0);
  });

  test("exact variant matches are preferred when a product has multiple variants", function () {
    var result = build([
      source("OLD-A", "P1", "V1"), source("OLD-B", "P1", "V2")
    ], [replacement("NEW-B", "P1", "V2"), replacement("NEW-C", "P1", "V3")]);
    equal(result.filter(function (x) { return x.relation_type === "REPLACE"; }).length, 2);
    equal(result.filter(function (x) { return x.source_movement_id === "OLD-B"; })[0].replacement_movement_id, "NEW-B");
    equal(result.filter(function (x) { return x.source_movement_id === "OLD-A"; })[0].replacement_movement_id, "NEW-C");
    equal(result.filter(function (x) { return x.relation_type === "REMOVE"; }).length, 0);
    equal(result.filter(function (x) { return x.relation_type === "ADD"; }).length, 0);
  });

  test("ambiguous many-to-one same-product mapping fails safe as REMOVE plus ADD", function () {
    var result = build([
      source("OLD-A", "P1", "V1"), source("OLD-B", "P1", "V2")
    ], [replacement("NEW-A", "P1", "V3")]);
    equal(result.filter(function (x) { return x.relation_type === "REPLACE"; }).length, 0);
    equal(result.filter(function (x) { return x.relation_type === "REMOVE"; }).length, 2);
    equal(result.filter(function (x) { return x.relation_type === "ADD"; }).length, 1);
  });

  test("duplicate movement IDs and empty correction metadata are rejected", function () {
    throws(function () {
      build([source("OLD", "P1", "V1")], [replacement("OLD", "P1", "V1")]);
    }, /must be new and distinct/);
    throws(function () {
      di3BuildSupplyCorrectionRelationPlan_([source("OLD", "P1", "V1")], [],
        { supply_id: "SUP-1", correction_id: "", operation_id: "OP-1" }, function () { return "REL"; });
    }, /отсутствует supply_id\/correction_id\/operation_id/);
  });

  test("replacement relation identity and metadata are unique and complete", function () {
    var result = build([source("OLD", "P1", "V1")], [replacement("NEW", "P1", "V1")]);
    equal(result[0].relation_id, "REL-1");
    equal(result[0].correction_id, "CORR-1");
    equal(result[0].operation_id, "OP-1");
    equal(result[0].supply_id, "SUP-1");
    equal(result[0].source_supply_item_id, "SI-OLD");
    equal(result[0].replacement_supply_item_id, "RI-NEW");
  });

  test("document projection preflight accepts untouched and fully applied snapshots", function () {
    var beforeSupply = ["SUP-1", "RECEIVED", 100];
    var afterSupply = ["SUP-1", "RECEIVED", 120];
    var beforeItem = ["ITEM-1", "SUP-1", "P1", 2];
    var afterItem = ["ITEM-1", "SUP-1", "P1", 3];
    var payload = {
      supply_id: "SUP-1",
      before_supply_row: beforeSupply,
      after_supply_row: afterSupply,
      before_item_rows: [beforeItem],
      after_item_rows: [afterItem]
    };
    equal(di3BuildSupplyCorrectionDocumentProjectionAudit_(beforeSupply, [beforeItem], payload).status, "READY");
    equal(di3BuildSupplyCorrectionDocumentProjectionAudit_(afterSupply, [afterItem], payload).status, "READY");
  });

  test("document projection preflight accepts a partially applied target with new rows not appended yet", function () {
    var beforeSupply = ["SUP-1", "RECEIVED", 100];
    var afterSupply = ["SUP-1", "RECEIVED", 120];
    var beforeItem = ["ITEM-1", "SUP-1", "P1", 2];
    var afterItem = ["ITEM-1", "SUP-1", "P1", 3];
    var addedItem = ["ITEM-2", "SUP-1", "P2", 1];
    var payload = {
      supply_id: "SUP-1",
      before_supply_row: beforeSupply,
      after_supply_row: afterSupply,
      before_item_rows: [beforeItem],
      after_item_rows: [afterItem, addedItem]
    };
    equal(di3BuildSupplyCorrectionDocumentProjectionAudit_(afterSupply, [beforeItem], payload).status, "READY");
  });

  test("document projection preflight rejects conflicting or foreign live rows before writes", function () {
    var beforeSupply = ["SUP-1", "RECEIVED", 100];
    var afterSupply = ["SUP-1", "RECEIVED", 120];
    var beforeItem = ["ITEM-1", "SUP-1", "P1", 2];
    var afterItem = ["ITEM-1", "SUP-1", "P1", 3];
    var payload = {
      supply_id: "SUP-1",
      before_supply_row: beforeSupply,
      after_supply_row: afterSupply,
      before_item_rows: [beforeItem],
      after_item_rows: [afterItem]
    };
    throws(function () {
      di3BuildSupplyCorrectionDocumentProjectionAudit_(["SUP-1", "RECEIVED", 999], [beforeItem], payload);
    }, /V3_Supplies.*source.*target/);
    throws(function () {
      di3BuildSupplyCorrectionDocumentProjectionAudit_(beforeSupply, [["FOREIGN", "SUP-1", "P2", 1]], payload);
    }, /посторонняя строка/);
    throws(function () {
      di3BuildSupplyCorrectionDocumentProjectionAudit_(beforeSupply, [["ITEM-1", "SUP-1", "P1", 9]], payload);
    }, /source и target snapshots/);
  });

  test("document projection preflight rejects duplicate or cross-supply immutable snapshots", function () {
    var beforeSupply = ["SUP-1", "RECEIVED", 100];
    var payload = {
      supply_id: "SUP-1",
      before_supply_row: beforeSupply,
      after_supply_row: beforeSupply,
      before_item_rows: [["ITEM-1", "SUP-1", "P1", 2], ["ITEM-1", "SUP-1", "P1", 3]],
      after_item_rows: []
    };
    throws(function () {
      di3BuildSupplyCorrectionDocumentProjectionAudit_(beforeSupply, [], payload);
    }, /повторный supply_item_id/);
    payload.before_item_rows = [["ITEM-1", "OTHER-SUPPLY", "P1", 2]];
    throws(function () {
      di3BuildSupplyCorrectionDocumentProjectionAudit_(beforeSupply, [], payload);
    }, /принадлежит другой поставке/);
  });

  test("committed correction FIFO run is selected only with its final matching FULL event", function () {
    var run = ["RUN-1", 1, "COMMITTED", "SUPPLY_CORRECTION", date, date, 10, 5, 2, "", "OP-1", "OP:OP-1", "FULL", "FULL", "INPUT-1"];
    var events = [
      ["EV-1", "OP:OP-1", 1, "PREPARED", "RUN-1", "OP-1", "FULL", "FULL", "INPUT-1", "SOURCE-A", "TARGET-A", "SOURCE-L", "TARGET-L", date, "{}"],
      ["EV-2", "OP:OP-1", 2, "COMMITTED", "RUN-1", "OP-1", "FULL", "FULL", "INPUT-1", "SOURCE-A", "TARGET-A", "SOURCE-L", "TARGET-L", date, "{}"]
    ];
    var selected = di3BuildCommittedSupplyCorrectionFifoRunSelection_([run], events, "OP-1");
    equal(selected.run[0], "RUN-1");
    equal(selected.replay_event[3], "COMMITTED");
  });

  test("committed correction FIFO selection rejects mismatched run/event and nonterminal replay", function () {
    var run = ["RUN-1", 1, "COMMITTED", "SUPPLY_CORRECTION", date, date, 10, 5, 2, "", "OP-1", "OP:OP-1", "FULL", "FULL", "INPUT-1"];
    var prepared = [["EV-1", "OP:OP-1", 1, "PREPARED", "RUN-1", "OP-1", "FULL", "FULL", "INPUT-1", "SOURCE-A", "TARGET-A", "SOURCE-L", "TARGET-L", date, "{}"]];
    throws(function () { di3BuildCommittedSupplyCorrectionFifoRunSelection_([run], prepared, "OP-1"); }, /не образуют согласованную FULL projection/);
    var mismatched = [["EV-1", "OP:OP-1", 1, "COMMITTED", "OTHER-RUN", "OP-1", "FULL", "FULL", "INPUT-1", "SOURCE-A", "TARGET-A", "SOURCE-L", "TARGET-L", date, "{}"]];
    throws(function () { di3BuildCommittedSupplyCorrectionFifoRunSelection_([run], mismatched, "OP-1"); }, /не образуют согласованную FULL projection/);
  });

  test("committed correction FIFO selection fails closed on duplicate runs or broken event sequence", function () {
    var run = ["RUN-1", 1, "COMMITTED", "SUPPLY_CORRECTION", date, date, 10, 5, 2, "", "OP-1", "OP:OP-1", "FULL", "FULL", "INPUT-1"];
    var second = run.slice(); second[0] = "RUN-2"; second[1] = 2; second[11] = "OP:OP-1:SECOND";
    throws(function () { di3BuildCommittedSupplyCorrectionFifoRunSelection_([run, second], [], "OP-1"); }, /несколько COMMITTED FIFO runs/);
    var broken = [
      ["EV-1", "OP:OP-1", 1, "PREPARED", "RUN-1", "OP-1", "FULL", "FULL", "INPUT-1", "SOURCE-A", "TARGET-A", "SOURCE-L", "TARGET-L", date, "{}"],
      ["EV-3", "OP:OP-1", 3, "COMMITTED", "RUN-1", "OP-1", "FULL", "FULL", "INPUT-1", "SOURCE-A", "TARGET-A", "SOURCE-L", "TARGET-L", date, "{}"]
    ];
    throws(function () { di3BuildCommittedSupplyCorrectionFifoRunSelection_([run], broken, "OP-1"); }, /нарушена последовательность/);
  });

  test("SUPPLY_CORRECTION is registered for operation recovery", function () {
    var registry = di3GetOperationHandlerRegistry_();
    if (typeof registry.SUPPLY_CORRECTION !== "function") {
      throw new Error("SUPPLY_CORRECTION handler is missing from operation registry.");
    }
  });

  test("replacement receipt rows preserve original effective and recorded timestamps", function () {
    var originalActor = di3GetOperationInitiatorActor_;
    var originalSequence = di3RequireLedgerSequence_;
    var originalCurrency = di3GetBaseCurrency_;
    try {
      di3GetOperationInitiatorActor_ = function () { return "actor@example.test"; };
      di3RequireLedgerSequence_ = function (value) { return Number(value); };
      di3GetBaseCurrency_ = function () { return "RUB"; };
      var payload = {
        supply_id: "SUP-1", supply_number: "S-17", correction_id: "CORR-1",
        currency: "RUB", created_by: "actor@example.test",
        replacement_lines: [{
          supply_item_id: "ITEM-NEW", product_id: "P1", pack_variant_id: "V1",
          movement_id: "MOVE-NEW", lot_id: "LOT-NEW", event_key: "SUPPLY_CORRECTION:CORR-1:ITEM-NEW",
          quantity: 60, unit_cost: 9.295, total_cost_minor: 55770, cost_status: "KNOWN",
          effective_at: "2026-11-27T14:42:00.000Z", recorded_at: "2026-11-27T14:42:00.000Z",
          ledger_sequence: 777, display_code: "MOV-000777"
        }]
      };
      var rows = di3BuildSupplyCorrectionReceiptRows_("OP-CORR", payload);
      equal(rows.ledger.length, 1);
      equal(rows.ledger[0][1], "OP-CORR");
      equal(rows.ledger[0][2], payload.replacement_lines[0].event_key);
      equal(rows.ledger[0][12], 777);
      equal(rows.details[0][2], "IN");
      equal(rows.details[0][3], "SUPPLY_CORRECTION");
      equal(rows.details[0][8], "actor@example.test");
      equal(rows.lots[0][9], 9.295);
      equal(rows.lots[0][14], 55770);
      equal(rows.ledger[0][7].toISOString(), "2026-11-27T14:42:00.000Z");
      equal(rows.ledger[0][8].toISOString(), "2026-11-27T14:42:00.000Z");
    } finally {
      di3GetOperationInitiatorActor_ = originalActor;
      di3RequireLedgerSequence_ = originalSequence;
      di3GetBaseCurrency_ = originalCurrency;
    }
  });

  test("return guard exposes a committed affected return for deterministic revaluation", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "COMMITTED", "HASH-1"];
    var returnedAt = new Date("2026-01-02T10:00:00Z");
    var recordedAt = new Date("2026-01-02T10:01:00Z");
    var payload = { order_id: "ORDER-1", returned_at: returnedAt.toISOString(), recorded_at: recordedAt.toISOString(),
      lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", lot_id: "RETURN-LOT-1",
        original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 2,
        unit_cost: 10, cost_status: "KNOWN", total_cost_minor: 2000 }] };
    var ledger = ["RETURN-MOVE-1", "RETURN-OP-1", "ORDER_RETURN:ORDER-1:ITEM-1:0", "P1", "ORDER_RETURN", "ORDER-1", 2];
    var detail = ["RETURN-MOVE-1", "MOV-1", "IN", "ORDER_RETURN", "", "", "KNOWN", "DISPATCH-1"];
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 2, 10, 20, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var returnLot = ["RETURN-LOT-1", "P1", "RETURN-MOVE-1", "ORDER_RETURN", "ORDER-1", "PV1",
      returnedAt, recordedAt, 2, 10, "KNOWN", "RUB", "return", 2, 2000];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function (type, value) { return type === "ORDER_RETURN" && value.order_id === "ORDER-1" ? "HASH-1" : "BAD"; };
      var report = di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
        [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [{ values: ledger }], [{ values: detail }],
        [{ values: item }], [{ values: returnLot }]);
      equal(report.status, "READY");
      equal(report.conflicts.length, 0);
      equal(report.return_lines.length, 1);
      equal(report.return_lines[0].lot_id, "RETURN-LOT-1");
      equal(report.return_lines[0].source_lot_id, "LOT-SOURCE-1");
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("return guard permits a return sourced from a different FIFO lot", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "COMMITTED", "HASH-1"];
    var payload = { order_id: "ORDER-1", lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "OTHER-LOT", product_id: "P1", quantity: 2 }] };
    var ledger = ["RETURN-MOVE-1", "RETURN-OP-1", "ORDER_RETURN:ORDER-1:ITEM-1:0", "P1", "ORDER_RETURN", "ORDER-1", 2];
    var detail = ["RETURN-MOVE-1", "MOV-1", "IN", "ORDER_RETURN", "", "", "KNOWN", "DISPATCH-1"];
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 2, 10, 20, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      var report = di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
        [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [{ values: ledger }], [{ values: detail }], [{ values: item }]);
      equal(report.status, "READY");
      equal(report.conflicts.length, 0);
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("return guard blocks PREPARED and RETRYABLE returns of affected source lots", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var payload = { order_id: "ORDER-1", lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 1,
        unit_cost: 10, cost_status: "KNOWN", total_cost_minor: 1000 }] };
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 1, 10, 10, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      ["PREPARED", "RETRYABLE"].forEach(function (status) {
        var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", status, "HASH-1"];
        var report = di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
          [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [], [], [{ values: item }]);
        equal(report.status, "BLOCKED");
        equal(report.conflicts[0].operation_status, status);
      });
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("return guard permits REJECTED return only when it has no persisted stock rows", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "REJECTED", "HASH-1"];
    var payload = { order_id: "ORDER-1", lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 1,
        unit_cost: 10, cost_status: "KNOWN", total_cost_minor: 1000 }] };
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 1, 10, 10, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      var report = di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
        [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [], [], [{ values: item }]);
      equal(report.status, "READY");
      throws(function () {
        di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
          [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }],
          [{ values: ["RETURN-MOVE-1", "RETURN-OP-1", "KEY", "P1", "ORDER_RETURN", "ORDER-1", 1] }], [],
          [{ values: item }]);
      }, /non-COMMITTED ORDER_RETURN/);
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("return guard validates operation status, document identity and immutable payload hash", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "PREPARED", "HASH-1"];
    var payload = { order_id: "ORDER-1", lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 1 }] };
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 1, 10, 10, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      var report = di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
        [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [], [], [{ values: item }]);
      equal(report.status, "BLOCKED");
      operation[5] = "COMMITTED";
      operation[4] = "OTHER-ORDER";
      throws(function () {
        di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
          [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [], [], [{ values: item }]);
      }, /identity mismatch/);
      operation[4] = "ORDER-1";
      operation[6] = "OTHER-HASH";
      throws(function () {
        di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
          [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [], [], [{ values: item }]);
      }, /payload hash mismatch/);
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("return guard fails closed when a committed return has missing movement linkage", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "COMMITTED", "HASH-1"];
    var payload = { order_id: "ORDER-1", lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 1 }] };
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 1, 10, 10, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      throws(function () {
        di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
          [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], [], [], [{ values: item }]);
      }, /missing\/duplicate ledger or detail/);
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("return guard extracts only affected lines from a multi-lot committed return", function () {
    var sourceLines = [{ movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "COMMITTED", "HASH-1"];
    var returnedAt = new Date("2026-01-02T10:00:00Z");
    var recordedAt = new Date("2026-01-02T10:01:00Z");
    var payload = { order_id: "ORDER-1", returned_at: returnedAt.toISOString(), recorded_at: recordedAt.toISOString(), lines: [
      { order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", lot_id: "RETURN-LOT-1", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 1,
        unit_cost: 10, cost_status: "KNOWN", total_cost_minor: 1000 },
      { order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-2", lot_id: "RETURN-LOT-2", original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "OTHER-LOT", product_id: "P1", quantity: 3,
        unit_cost: 10, cost_status: "KNOWN", total_cost_minor: 3000 }
    ] };
    var ledgers = [
      { values: ["RETURN-MOVE-1", "RETURN-OP-1", "KEY-1", "P1", "ORDER_RETURN", "ORDER-1", 1] },
      { values: ["RETURN-MOVE-2", "RETURN-OP-1", "KEY-2", "P1", "ORDER_RETURN", "ORDER-1", 3] }
    ];
    var details = [
      { values: ["RETURN-MOVE-1", "MOV-1", "IN", "ORDER_RETURN", "", "", "KNOWN", "DISPATCH-1"] },
      { values: ["RETURN-MOVE-2", "MOV-2", "IN", "ORDER_RETURN", "", "", "KNOWN", "DISPATCH-1"] }
    ];
    var returnLot = ["RETURN-LOT-1", "P1", "RETURN-MOVE-1", "ORDER_RETURN", "ORDER-1", "PV1", returnedAt, recordedAt, 1, 10, "KNOWN", "RUB", "return", 1, 1000];
    var item = ["ITEM-1", "ORDER-1", 1, "P1", "Product", 4, 10, 40, 0, 0, "UNKNOWN", "DISPATCH-1"];
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      var report = di3BuildSupplyCorrectionReturnedLotGuard_(sourceLines, [{ values: operation }],
        [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }], ledgers, details, [{ values: item }], [{ values: returnLot }]);
      equal(report.status, "READY");
      equal(report.conflicts.length, 0);
      equal(report.return_lines.length, 1);
      equal(report.return_lines[0].source_lot_id, "LOT-SOURCE-1");
    } finally { di3BuildOperationPayloadHash_ = originalHash; }
  });

  test("runtime return guard uses read-only lookups and returns affected lots for candidate revaluation", function () {
    var originalFind = di3ReadRowsByColumnValue_;
    var originalFindMany = di3ReadRowsByColumnValues_;
    var originalHash = di3BuildOperationPayloadHash_;
    var calls = [];
    var operation = ["RETURN-OP-1", "ORDER_RETURN:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "COMMITTED", "HASH-1"];
    var returnedAt = new Date("2026-01-02T10:00:00Z");
    var recordedAt = new Date("2026-01-02T10:01:00Z");
    var payload = { order_id: "ORDER-1", returned_at: returnedAt.toISOString(), recorded_at: recordedAt.toISOString(),
      lines: [{ order_item_id: "ITEM-1", movement_id: "RETURN-MOVE-1", lot_id: "RETURN-LOT-1",
        original_dispatch_movement_id: "DISPATCH-1", source_lot_id: "LOT-SOURCE-1", product_id: "P1", quantity: 1,
        unit_cost: 10, cost_status: "KNOWN", total_cost_minor: 1000 }] };
    try {
      di3ReadRowsByColumnValue_ = function (table, column, value) {
        calls.push(["one", table, column, value]);
        return table === "Operations" ? [{ values: operation }] : [];
      };
      di3ReadRowsByColumnValues_ = function (table, column, values) {
        calls.push(["many", table, column, values]);
        if (table === "OperationPayloads") return [{ values: ["RETURN-OP-1", JSON.stringify(payload)] }];
        if (table === "StockLedger") return [{ values: ["RETURN-MOVE-1", "RETURN-OP-1", "KEY", "P1", "ORDER_RETURN", "ORDER-1", 1] }];
        if (table === "StockMovementDetails") return [{ values: ["RETURN-MOVE-1", "MOV-1", "IN", "ORDER_RETURN", "", "", "KNOWN", "DISPATCH-1"] }];
        if (table === "V3_OrderItems") return [{ values: ["ITEM-1", "ORDER-1", 1, "P1", "Product", 1, 10, 10, 0, 0, "UNKNOWN", "DISPATCH-1"] }];
        if (table === "StockLots") return [{ values: ["RETURN-LOT-1", "P1", "RETURN-MOVE-1", "ORDER_RETURN", "ORDER-1", "PV1",
          returnedAt, recordedAt, 1, 10, "KNOWN", "RUB", "return", 1, 1000] }];
        return [];
      };
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      throws(function () {
        di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_([
          { movement_id: "SUPPLY-MOVE-1", lot_id: "LOT-SOURCE-1", product_id: "P1" }
        ]);
      }, /реализована в исходниках, но ещё не разрешена до завершения CI и runtime acceptance/);
      equal(calls.map(function (call) { return call[1]; }).join(","), "Operations,OperationPayloads,StockLedger,StockMovementDetails,V3_OrderItems,StockLots");
    } finally {
      di3ReadRowsByColumnValue_ = originalFind;
      di3ReadRowsByColumnValues_ = originalFindMany;
      di3BuildOperationPayloadHash_ = originalHash;
    }
  });

  test("correction request fingerprint is stable and changes with financial inputs", function () {
    var base = {
      correction_id: "CORR-1", reason: "Correct receipt",
      seller_discount_amount: 0, partner_discount_amount: 10, shipping_amount: 5,
      lines: [{ product_id: "P1", pack_variant_id: "V1", units_per_pack: 20, packs: 3, purchase_price_per_pack: 100 }]
    };
    var first = di3BuildSupplyCorrectionRequestFingerprint_("SUP-1", base);
    equal(di3BuildSupplyCorrectionRequestFingerprint_("SUP-1", base), first);
    var changed = JSON.parse(JSON.stringify(base));
    changed.shipping_amount = 6;
    if (di3BuildSupplyCorrectionRequestFingerprint_("SUP-1", changed) === first) {
      throw new Error("Changing shipping must change the correction request fingerprint.");
    }
  });

  test("supply register refresh preserves user-entered stage dates across an interrupted rewrite", function () {
    var refreshSource = di3RefreshSupplyRegister.toString();
    var writeAt = refreshSource.indexOf(".setValues(rows)");
    var clearAt = refreshSource.indexOf(".clearContent()");
    equal(writeAt >= 0, true, "register refresh must write its target projection");
    equal(clearAt > writeAt, true, "stale rows must be cleared only after target rows are written");
    var dateReaderSource = di3GetSupplyRegisterEffectiveDates_.toString();
    equal(dateReaderSource.indexOf("hasOwnProperty.call(result, String(supplyId))") >= 0, true,
      "retry must prefer the first refreshed row when stale duplicate IDs remain");
  });

  test("cost history partial append is detected and a retry appends only missing source keys", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var originalAppend = di3AppendTableRows_;
    var originalUuid = di3MakeUuid_;
    var originalCurrency = di3GetBaseCurrency_;
    var store = [], appendCalls = 0, uuid = 0;
    var payload = {
      correction_id: "CORR-COST", supply_number: "SUP-42", reason: "price fix",
      currency: "RUB", received_at: "2026-11-20T10:00:00Z", created_at: "2026-11-21T10:00:00Z",
      replacement_lines: [
        { supply_item_id: "ITEM-A", product_id: "P1", pack_variant_id: "V1", cost_per_pack: 100, unit_cost: 5 },
        { supply_item_id: "ITEM-B", product_id: "P2", pack_variant_id: "V2", cost_per_pack: 200, unit_cost: 10 }
      ]
    };
    try {
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "ProductCostHistory");
        equal(column, 7);
        return store.filter(function (row) { return keys.indexOf(String(row[7])) >= 0; })
          .map(function (values) { return { values: values.slice() }; });
      };
      di3AppendTableRows_ = function (table, rows) {
        equal(table, "ProductCostHistory");
        appendCalls++;
        // Emulate a multi-row append that persisted only its first row before
        // the execution was interrupted.
        store = store.concat((appendCalls === 1 ? rows.slice(0, 1) : rows).map(function (row) { return row.slice(); }));
        return rows.length;
      };
      di3MakeUuid_ = function () { uuid++; return "COST-ID-" + uuid; };
      di3GetBaseCurrency_ = function () { return "RUB"; };
      throws(function () { di3EnsureSupplyCorrectionCostHistory_(payload); }, /не подтверждена запись source_key/);
      equal(store.length, 1);
      var addedOnRetry = di3EnsureSupplyCorrectionCostHistory_(payload);
      equal(addedOnRetry, 1);
      equal(store.length, 2);
      equal(appendCalls, 2);
      equal(store.map(function (row) { return row[7]; }).sort().join(","),
        "SUPPLY_CORRECTION:CORR-COST:ITEM-A,SUPPLY_CORRECTION:CORR-COST:ITEM-B");
      equal(di3EnsureSupplyCorrectionCostHistory_(payload), 0);
      equal(store.length, 2);
    } finally {
      di3ReadRowsByColumnValues_ = originalRead;
      di3AppendTableRows_ = originalAppend;
      di3MakeUuid_ = originalUuid;
      di3GetBaseCurrency_ = originalCurrency;
    }
  });

  test("cost history rejects rows with missing durable row identity", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var originalAppend = di3AppendTableRows_;
    var payload = {
      correction_id: "CORR-MISSING-ID", received_at: "2026-11-20T10:00:00Z",
      created_at: "2026-11-21T10:00:00Z", currency: "RUB",
      replacement_lines: [
        { supply_item_id: "ITEM-A", product_id: "P1", pack_variant_id: "V1", cost_per_pack: 100, unit_cost: 5 }
      ]
    };
    var writes = 0;
    try {
      di3ReadRowsByColumnValues_ = function () {
        return [{ values: ["", "P1", "V1", 100, 5, "RUB", "SUPPLY_CORRECTION",
          "SUPPLY_CORRECTION:CORR-MISSING-ID:ITEM-A", new Date(payload.received_at),
          new Date(payload.created_at), "Исправление поставки undefined; correction CORR-MISSING-ID; "] }];
      };
      di3AppendTableRows_ = function () { writes++; };
      throws(function () { di3EnsureSupplyCorrectionCostHistory_(payload); }, /отсутствует cost_history_id/);
      equal(writes, 0);
    } finally {
      di3ReadRowsByColumnValues_ = originalRead;
      di3AppendTableRows_ = originalAppend;
    }
  });

  test("cost history rejects duplicate source keys in immutable replacement payload", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var originalAppend = di3AppendTableRows_;
    var payload = {
      correction_id: "CORR-DUP", received_at: "2026-11-20T10:00:00Z",
      created_at: "2026-11-21T10:00:00Z",
      replacement_lines: [
        { supply_item_id: "ITEM-A", product_id: "P1", pack_variant_id: "V1", cost_per_pack: 100, unit_cost: 5 },
        { supply_item_id: "ITEM-A", product_id: "P1", pack_variant_id: "V1", cost_per_pack: 100, unit_cost: 5 }
      ]
    };
    var reads = 0, writes = 0;
    try {
      di3ReadRowsByColumnValues_ = function () { reads++; return []; };
      di3AppendTableRows_ = function () { writes++; };
      throws(function () { di3EnsureSupplyCorrectionCostHistory_(payload); }, /повторный payload source_key/);
      equal(reads, 0);
      equal(writes, 0);
    } finally {
      di3ReadRowsByColumnValues_ = originalRead;
      di3AppendTableRows_ = originalAppend;
    }
  });


  test("second correction remains blocked until correction-chain source hydration", function () {
    var originals = {
      getSupply: di3GetSupplyById_,
      normalizeStatus: di3NormalizeSupplyStatus_,
      returnGuard: di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_,
      getReceipt: di3GetSupplyReceiptOperation_,
      findPayload: di3FindRowByFirstColumn_,
      payloadHash: di3BuildOperationPayloadHash_,
      readByColumn: di3ReadRowsByColumnValue_
    };
    try {
      di3GetSupplyById_ = function (supplyId) {
        return { supply_id: supplyId, supply_number: "SUP-1", status: "Получена" };
      };
      di3NormalizeSupplyStatus_ = function () { return DI3_SUPPLY_STATUS.RECEIVED; };
      di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_ = function () {
        return { status: "READY", return_lines: [] };
      };
      di3GetSupplyReceiptOperation_ = function () {
        return { values: ["RECEIPT-OP", "", "SUPPLY_RECEIVE", "SUPPLY", "SUP-1", "COMMITTED", "RECEIPT-HASH"] };
      };
      di3FindRowByFirstColumn_ = function () {
        return { values: ["RECEIPT-OP", JSON.stringify({
          received_at: date, recorded_at: date
        })] };
      };
      di3BuildOperationPayloadHash_ = function () { return "RECEIPT-HASH"; };
      di3ReadRowsByColumnValue_ = function (tableName) {
        return tableName === "SupplyCorrectionEvents" ? [{ values: ["EXISTING-CORRECTION"] }] : [];
      };
      throws(function () {
        di3BuildSupplyCorrectionOperationPayload_("SUP-1", {
          correction_id: "CORR-2", reason: "second correction", lines: [
            { product_id: "P1", pack_variant_id: "V1", units_per_pack: 1, packs: 1, purchase_price_per_pack: 1 }
          ]
        }, {
          status: "READY",
          source_map: { source_lines: [{ movement_id: "SOURCE-MOVEMENT" }] }
        }, "OP-2");
      }, /Повторная коррекция пока заблокирована до реализации выбора текущих эффективных строк/);
    } finally {
      di3GetSupplyById_ = originals.getSupply;
      di3NormalizeSupplyStatus_ = originals.normalizeStatus;
      di3AssertNoOrderReturnsForSupplyCorrectionSourceLots_ = originals.returnGuard;
      di3GetSupplyReceiptOperation_ = originals.getReceipt;
      di3FindRowByFirstColumn_ = originals.findPayload;
      di3BuildOperationPayloadHash_ = originals.payloadHash;
      di3ReadRowsByColumnValue_ = originals.readByColumn;
    }
  });


  test("period close blocks PREPARED, RETRYABLE and QUARANTINED supply corrections", function () {
    var types = di3GetPeriodCloseBlockingOperationTypes_();
    if (types.indexOf("SUPPLY_CORRECTION") === -1) throw new Error("SUPPLY_CORRECTION is missing from period-close blockers.");
    var originalRead = di3ReadTableValues_;
    try {
      di3ReadTableValues_ = function (table) {
        equal(table, "Operations");
        return [
          ["OP-P", "", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED"],
          ["OP-R", "", "SUPPLY_CORRECTION", "SUPPLY", "SUP-2", "RETRYABLE"],
          ["OP-Q", "", "SUPPLY_CORRECTION", "SUPPLY", "SUP-3", "QUARANTINED"]
        ];
      };
      throws(function () { di3AssertNoPendingOperationsBeforePeriodClose_(); }, /есть незавершённые складские операции/);
    } finally { di3ReadTableValues_ = originalRead; }
  });

  test("supply correction delegates its historical receipt date to PeriodGuard", function () {
    var original = di3AssertPeriodOpen_;
    var captured = null;
    try {
      di3AssertPeriodOpen_ = function (dateValue, label) {
        captured = { date: new Date(dateValue).toISOString(), label: label };
        return { allowed: true };
      };
      di3AssertSupplyCorrectionPeriodOpen_({ received_at: date });
      equal(captured.date, date);
      equal(captured.label, "Исправление поставки");
      throws(function () { di3AssertSupplyCorrectionPeriodOpen_({ received_at: "invalid" }); }, /received_at отсутствует или некорректен/);
    } finally { di3AssertPeriodOpen_ = original; }
  });

  test("correction preview distinguishes resumable and terminal operation states", function () {
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_("COMMITTED"), "ALREADY_COMMITTED");
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_("PREPARED"), "RESUME_AVAILABLE");
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_("RETRYABLE"), "RESUME_AVAILABLE");
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_("REJECTED"), "REJECTED");
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_("QUARANTINED"), "QUARANTINED");
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_("UNKNOWN"), "BLOCKED");
    equal(di3ResolveSupplyCorrectionPreviewOperationStatus_(""), "BLOCKED");
  });

  test("operation status transitions require complete read-back and remain retryable after a lost write", function () {
    var originalGetSheet = di3GetSheetOrThrow_;
    var stored = ["PREPARED", "HASH-1", new Date("2026-11-30T10:00:00.000Z"), "", "", "actor@example.test"];
    var persistWrites = false;
    var fakeSheet = {
      getRange: function (row, column, rows, columns) {
        equal(row, 2); equal(column, 6); equal(rows, 1); equal(columns, 6);
        return {
          getValues: function () { return [stored.slice()]; },
          setValues: function (values) {
            if (persistWrites) stored = values[0].slice();
          }
        };
      }
    };
    try {
      di3GetSheetOrThrow_ = function (name) {
        equal(name, "Operations");
        return fakeSheet;
      };
      var committedAt = new Date("2026-11-30T10:05:00.000Z");
      throws(function () {
        di3SetOperationStatus_(2, "COMMITTED", committedAt, "");
      }, /не удалось подтвердить сохранение status envelope/);
      equal(stored[0], "PREPARED", "lost write must not advance durable status");

      persistWrites = true;
      di3SetOperationStatus_(2, "COMMITTED", committedAt, "");
      equal(stored[0], "COMMITTED");
      equal(stored[1], "HASH-1", "payload hash must be preserved");
      equal(stored[2].toISOString(), "2026-11-30T10:00:00.000Z", "started_at must be preserved");
      equal(stored[3].toISOString(), committedAt.toISOString());
      equal(stored[4], "");
      equal(stored[5], "actor@example.test", "initiator must be preserved");
    } finally {
      di3GetSheetOrThrow_ = originalGetSheet;
    }
  });

  test("correction effective-map fingerprint must be persisted before operation completion", function () {
    var originalSet = di3SetAppMetaValue_;
    var originalGet = di3GetAppMetaValue_;
    var persisted = "";
    var shouldPersist = false;
    try {
      di3SetAppMetaValue_ = function (key, value) {
        equal(key, "fifo_supply_correction_fingerprint");
        if (shouldPersist) persisted = String(value);
      };
      di3GetAppMetaValue_ = function (key) {
        equal(key, "fifo_supply_correction_fingerprint");
        return persisted;
      };
      throws(function () {
        di3SetSupplyCorrectionEffectiveMapFingerprint_("FP-1");
      }, /не удалось подтвердить сохранение effective movement map fingerprint/);
      shouldPersist = true;
      equal(di3SetSupplyCorrectionEffectiveMapFingerprint_("FP-1"), "FP-1");
      throws(function () {
        di3SetSupplyCorrectionEffectiveMapFingerprint_("");
      }, /fingerprint is empty/);
    } finally {
      di3SetAppMetaValue_ = originalSet;
      di3GetAppMetaValue_ = originalGet;
    }
  });

  test("committed correction replay selection rejects duplicate run and replay identities", function () {
    function run(runId, status, replayId) {
      var row = [];
      row[0] = runId; row[2] = status; row[10] = "OP-1"; row[11] = replayId;
      row[12] = "FULL"; row[13] = "FULL"; row[14] = "INPUT-FP";
      return row;
    }
    function event(replayId, sequence, eventType, runId) {
      var row = [];
      row[1] = replayId; row[2] = sequence; row[3] = eventType;
      row[4] = runId; row[5] = "OP-1"; row[6] = "FULL"; row[7] = "FULL";
      row[8] = "INPUT-FP"; row[10] = "ALLOC-FP"; row[12] = "LOT-FP";
      return row;
    }
    equal(di3BuildCommittedSupplyCorrectionFifoRunSelection_([], [], "OP-1"), null);
    var committed = run("RUN-1", "COMMITTED", "REPLAY-1");
    var selected = di3BuildCommittedSupplyCorrectionFifoRunSelection_(
      [committed],
      [event("REPLAY-1", 1, "PREPARED", "RUN-1"), event("REPLAY-1", 2, "COMMITTED", "RUN-1")],
      "OP-1"
    );
    equal(selected.run[0], "RUN-1");
    equal(selected.replay_event[2], 2);
    throws(function () {
      di3BuildCommittedSupplyCorrectionFifoRunSelection_(
        [committed, run("RUN-2", "FAILED", "REPLAY-2")],
        [event("REPLAY-1", 1, "COMMITTED", "RUN-1")],
        "OP-1"
      );
    }, /несколько FIFO run records/);
    throws(function () {
      di3BuildCommittedSupplyCorrectionFifoRunSelection_(
        [committed],
        [event("REPLAY-1", 1, "COMMITTED", "RUN-1"), event("ORPHAN-REPLAY", 1, "PREPARED", "RUN-OLD")],
        "OP-1"
      );
    }, /orphan или повторный replay_id/);
  });

  test("operation registration never publishes PREPARED before immutable payload read-back", function () {
    var originals = {
      findByKey: di3FindRowByColumnValue_,
      readRows: di3ReadRowsByColumnValues_,
      append: di3AppendTableRows_,
      uuid: di3MakeUuid_,
      actor: di3GetActorEmail_,
      moneyReady: di3AssertMoneyMinorUnitsReady_
    };
    var payloadRows = [], operationRows = [], appendOperations = 0, uuid = 0;
    var persistPayload = false, persistOperation = true;
    try {
      di3FindRowByColumnValue_ = function () { return null; };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        var source = table === "OperationPayloads" ? payloadRows : operationRows;
        return source.filter(function (entry) { return keys.indexOf(String(entry.values[column])) >= 0; });
      };
      di3AppendTableRows_ = function (table, rows) {
        if (table === "OperationPayloads") {
          if (persistPayload) rows.forEach(function (row, index) {
            payloadRows.push({ row_number: payloadRows.length + index + 2, values: row.slice() });
          });
          return;
        }
        if (table === "Operations") {
          appendOperations++;
          if (persistOperation) rows.forEach(function (row, index) {
            operationRows.push({ row_number: operationRows.length + index + 2, values: row.slice() });
          });
        }
      };
      di3MakeUuid_ = function () { uuid++; return "OP-REGISTER-" + uuid; };
      di3GetActorEmail_ = function () { return "actor@example.test"; };
      di3AssertMoneyMinorUnitsReady_ = function () { return true; };
      var spec = {
        idempotency_key: "IDEMP-1", operation_type: "SUPPLY_CORRECTION",
        document_type: "SUPPLY", document_id: "SUP-1",
        payload: { schema_version: 1, correction_id: "CORR-1" }
      };
      throws(function () { di3RegisterPreparedOperation_(spec); }, /immutable payload/);
      equal(appendOperations, 0, "PREPARED row must not be appended if payload read-back is absent");
      equal(operationRows.length, 0);

      persistPayload = true;
      persistOperation = false;
      throws(function () { di3RegisterPreparedOperation_(spec); }, /Не удалось однозначно подтвердить создание записи Operations/);
      equal(payloadRows.length, 1);
      equal(operationRows.length, 0, "lost operation-row write must not be reported as registered");

      persistOperation = true;
      var registered = di3RegisterPreparedOperation_(spec);
      equal(registered.values[0], "OP-REGISTER-3");
      equal(registered.values[5], "PREPARED");
      equal(operationRows.length, 1);
      equal(payloadRows.length, 2, "the orphan payload and the new operation payload are both retained");
    } finally {
      di3FindRowByColumnValue_ = originals.findByKey;
      di3ReadRowsByColumnValues_ = originals.readRows;
      di3AppendTableRows_ = originals.append;
      di3MakeUuid_ = originals.uuid;
      di3GetActorEmail_ = originals.actor;
      di3AssertMoneyMinorUnitsReady_ = originals.moneyReady;
    }
  });

  test("operation attempt start and finish verify complete journal rows", function () {
    var originals = {
      attempts: di3GetOperationAttemptExecutionRows_,
      attemptRows: di3GetOperationAttemptRows_,
      readRows: di3ReadRowsByColumnValues_,
      append: di3AppendTableRows_,
      uuid: di3MakeUuid_,
      actor: di3GetActorEmail_,
      sheet: di3GetSheetOrThrow_
    };
    var stored = [], persistStart = false, persistFinish = false;
    var rowNumber = 2;
    var fakeSheet = {
      getRange: function () {
        return {
          setValues: function (rows) { if (persistFinish) stored = rows[0].slice(); },
          getValues: function () { return [stored.slice()]; }
        };
      }
    };
    try {
      di3GetOperationAttemptRows_ = function () { return []; };
      di3GetOperationAttemptExecutionRows_ = function () { return []; };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "OperationAttempts"); equal(column, 0);
        return stored.length && keys.indexOf(String(stored[0])) >= 0
          ? [{ row_number: rowNumber, values: stored.slice() }] : [];
      };
      di3AppendTableRows_ = function (table, rows) {
        equal(table, "OperationAttempts");
        if (persistStart) stored = rows[0].slice();
      };
      di3MakeUuid_ = function () { return "ATTEMPT-1"; };
      di3GetActorEmail_ = function () { return "actor@example.test"; };
      di3GetSheetOrThrow_ = function (name) { equal(name, "OperationAttempts"); return fakeSheet; };
      var operation = { values: ["OP-1", "", "SUPPLY_CORRECTION", "", "", "PREPARED"] };
      throws(function () { di3StartOperationAttempt_(operation); }, /Не удалось однозначно подтвердить запись попытки/);
      equal(stored.length, 0, "missing attempt append must be detected before handler execution");

      persistStart = true;
      var attempt = di3StartOperationAttempt_(operation);
      equal(attempt.values[0], "ATTEMPT-1");
      equal(attempt.values[8], "STARTED");
      throws(function () { di3FinishOperationAttempt_(attempt, "COMMITTED", null); }, /persisted journal envelope/);
      persistFinish = true;
      var finished = di3FinishOperationAttempt_(attempt, "COMMITTED", null);
      equal(finished.result_status, "COMMITTED");
      equal(stored[8], "COMMITTED");
    } finally {
      di3GetOperationAttemptExecutionRows_ = originals.attempts;
      di3GetOperationAttemptRows_ = originals.attemptRows;
      di3ReadRowsByColumnValues_ = originals.readRows;
      di3AppendTableRows_ = originals.append;
      di3MakeUuid_ = originals.uuid;
      di3GetActorEmail_ = originals.actor;
      di3GetSheetOrThrow_ = originals.sheet;
    }
  });


  test("operation registration rejects duplicate idempotency keys instead of selecting the first row", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var originalHash = di3BuildOperationPayloadHash_;
    try {
      di3BuildOperationPayloadHash_ = function () { return "HASH-1"; };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "Operations"); equal(column, 1); equal(keys[0], "IDEMP-DUP");
        return [
          { row_number: 2, values: ["OP-1", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] },
          { row_number: 3, values: ["OP-2", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] }
        ];
      };
      throws(function () {
        di3RegisterPreparedOperation_({
          idempotency_key: "IDEMP-DUP", operation_type: "SUPPLY_CORRECTION",
          document_type: "SUPPLY", document_id: "SUP-1", payload: { correction_id: "C-1" }
        });
      }, /встречается в нескольких строках Operations/);
    } finally {
      di3ReadRowsByColumnValues_ = originalRead;
      di3BuildOperationPayloadHash_ = originalHash;
    }
  });

  test("verified operation payload rejects duplicate immutable payload rows", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var originalQuarantine = di3QuarantineOperation_;
    var quarantineMessage = "";
    try {
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "OperationPayloads"); equal(column, 0); equal(keys[0], "OP-DUP-PAYLOAD");
        return [
          { row_number: 2, values: ["OP-DUP-PAYLOAD", "{}", date] },
          { row_number: 3, values: ["OP-DUP-PAYLOAD", "{}", date] }
        ];
      };
      di3QuarantineOperation_ = function (operation, reason) {
        equal(operation.values[0], "OP-DUP-PAYLOAD");
        quarantineMessage = reason;
        throw new Error(reason);
      };
      throws(function () {
        di3ReadVerifiedOperationPayload_({
          row_number: 2,
          values: ["OP-DUP-PAYLOAD", "IDEMP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"]
        });
      }, /не удалось однозначно найти immutable payload/i);
      equal(quarantineMessage.indexOf("найдено строк: 2") >= 0, true);
    } finally {
      di3ReadRowsByColumnValues_ = originalRead;
      di3QuarantineOperation_ = originalQuarantine;
    }
  });

  test("stale recovery refuses duplicate operation identities and multiple incomplete attempts", function () {
    var originals = {
      read: di3ReadTableValues_,
      policy: di3GetOperationRecoveryPolicy_,
      finish: di3FinishOperationAttempt_,
      setStatus: di3SetOperationStatus_
    };
    var operationRows = [], attemptRows = [], finishCalls = 0, statusCalls = 0;
    try {
      di3ReadTableValues_ = function (table) {
        return table === "Operations" ? operationRows : attemptRows;
      };
      di3GetOperationRecoveryPolicy_ = function () {
        return { max_attempts: 5, retry_base_delay_ms: 1000, retry_max_delay_ms: 10000, stale_attempt_ms: 1000 };
      };
      di3FinishOperationAttempt_ = function () { finishCalls++; };
      di3SetOperationStatus_ = function () { statusCalls++; };
      var old = new Date("2026-11-30T09:00:00.000Z");
      var now = new Date("2026-11-30T10:00:00.000Z");
      var operation = ["OP-1", "IDEMP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED"];
      var attempt = function (id, number) {
        return [id, "OP-1", number, "SUPPLY_CORRECTION", "PREPARED", number === 1 ? "INITIAL" : "RECOVERY", old, "", "STARTED", "", "", "actor"];
      };

      operationRows = [operation.slice(), operation.slice()];
      attemptRows = [attempt("ATT-1", 1)];
      var duplicateOperation = di3ResolveStaleOperationAttempts_(null, now);
      equal(duplicateOperation.resolved.length, 0);
      equal(duplicateOperation.waiting[0].reason, "DUPLICATE_OPERATION_ID");

      operationRows = [
        operation.slice(),
        ["OP-2", "IDEMP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-2", "PREPARED"]
      ];
      attemptRows = [attempt("ATT-1", 1)];
      var duplicateIdempotency = di3ResolveStaleOperationAttempts_(null, now);
      equal(duplicateIdempotency.resolved.length, 0);
      equal(duplicateIdempotency.waiting[0].reason, "DUPLICATE_IDEMPOTENCY_KEY");

      operationRows = [operation.slice()];
      attemptRows = [attempt("ATT-1", 1), attempt("ATT-2", 2)];
      var multipleAttempts = di3ResolveStaleOperationAttempts_(null, now);
      equal(multipleAttempts.resolved.length, 0);
      equal(multipleAttempts.waiting[0].reason, "MULTIPLE_INCOMPLETE_ATTEMPTS");

      attemptRows = [attempt("ATT-DUP", 1), attempt("ATT-DUP", 2)];
      var duplicateAttempt = di3ResolveStaleOperationAttempts_(null, now);
      equal(duplicateAttempt.resolved.length, 0);
      equal(duplicateAttempt.waiting[0].reason, "DUPLICATE_ATTEMPT_ID");
      equal(finishCalls, 0, "ambiguous attempts must never be auto-finished");
      equal(statusCalls, 0, "ambiguous operation state must never be transitioned");
    } finally {
      di3ReadTableValues_ = originals.read;
      di3GetOperationRecoveryPolicy_ = originals.policy;
      di3FinishOperationAttempt_ = originals.finish;
      di3SetOperationStatus_ = originals.setStatus;
    }
  });


  test("manual quarantine release rejects duplicate operation identities", function () {
    var originals = {
      lock: di3WithLock_,
      normalize: di3NormalizeText_,
      read: di3ReadRowsByColumnValues_,
      append: di3AppendTableRows_,
      setStatus: di3SetOperationStatus_
    };
    var writes = 0;
    try {
      di3WithLock_ = function (callback) { return callback(); };
      di3NormalizeText_ = function (value) { return String(value || ""); };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "Operations"); equal(column, 0); equal(keys[0], "OP-DUP");
        return [
          { row_number: 2, values: ["OP-DUP", "IDEMP-1", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "QUARANTINED"] },
          { row_number: 3, values: ["OP-DUP", "IDEMP-2", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "QUARANTINED"] }
        ];
      };
      di3AppendTableRows_ = function () { writes++; };
      di3SetOperationStatus_ = function () { writes++; };
      throws(function () {
        di3RequeueQuarantinedOperation("OP-DUP", "RESUME_AFTER_RECONCILIATION",
          "Manual review completed for duplicated operation record.");
      }, /найдено строк Operations: 2/);
      equal(writes, 0, "ambiguous operation identity must not append audit or change status");
    } finally {
      di3WithLock_ = originals.lock;
      di3NormalizeText_ = originals.normalize;
      di3ReadRowsByColumnValues_ = originals.read;
      di3AppendTableRows_ = originals.append;
      di3SetOperationStatus_ = originals.setStatus;
    }
  });

  test("manual quarantine release verifies its audit row before changing operation status", function () {
    var originals = {
      lock: di3WithLock_,
      normalize: di3NormalizeText_,
      read: di3ReadRowsByColumnValues_,
      attempts: di3GetOperationAttemptRows_,
      registry: di3GetOperationHandlerRegistry_,
      verifyPayload: di3ReadVerifiedOperationPayload_,
      actor: di3SettingsActor_,
      uuid: di3MakeUuid_,
      append: di3AppendTableRows_,
      setStatus: di3SetOperationStatus_
    };
    var storedReview = [], persistReview = false, statusCalls = 0;
    try {
      di3WithLock_ = function (callback) { return callback(); };
      di3NormalizeText_ = function (value) { return String(value || ""); };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        if (table === "Operations") {
          equal(column, 0); equal(keys[0], "OP-1");
          return [{ row_number: 2, values: ["OP-1", "IDEMP-1", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "QUARANTINED", "HASH-1"] }];
        }
        equal(table, "OperationAttempts"); equal(column, 0);
        return storedReview.length && keys.indexOf(String(storedReview[0][0])) >= 0
          ? [{ row_number: 2, values: storedReview[0].slice() }] : [];
      };
      di3GetOperationAttemptRows_ = function () { return []; };
      di3GetOperationHandlerRegistry_ = function () { return { SUPPLY_CORRECTION: function () {} }; };
      di3ReadVerifiedOperationPayload_ = function () { return { correction_id: "CORR-1" }; };
      di3SettingsActor_ = function () { return "actor@example.test"; };
      di3MakeUuid_ = function () { return "REVIEW-1"; };
      di3AppendTableRows_ = function (table, rows) {
        equal(table, "OperationAttempts");
        if (persistReview) storedReview.push(rows[0].slice());
      };
      di3SetOperationStatus_ = function () { statusCalls++; };

      throws(function () {
        di3RequeueQuarantinedOperation("OP-1", "RESUME_AFTER_RECONCILIATION",
          "Verified ledger, details, lots, allocations and source document.");
      }, /Не удалось однозначно подтвердить запись ручной сверки/);
      equal(statusCalls, 0, "status must remain quarantined if the review row is not durable");

      persistReview = true;
      var result = di3RequeueQuarantinedOperation("OP-1", "RESUME_AFTER_RECONCILIATION",
        "Verified ledger, details, lots, allocations and source document.");
      equal(result.status, "REQUEUED");
      equal(result.review_id, "REVIEW-1");
      equal(statusCalls, 1);
      equal(storedReview.length, 1);
      equal(storedReview[0][5], "MANUAL_REOPEN");
      equal(storedReview[0][8], "REQUEUE_REQUESTED");
    } finally {
      di3WithLock_ = originals.lock;
      di3NormalizeText_ = originals.normalize;
      di3ReadRowsByColumnValues_ = originals.read;
      di3GetOperationAttemptRows_ = originals.attempts;
      di3GetOperationHandlerRegistry_ = originals.registry;
      di3ReadVerifiedOperationPayload_ = originals.verifyPayload;
      di3SettingsActor_ = originals.actor;
      di3MakeUuid_ = originals.uuid;
      di3AppendTableRows_ = originals.append;
      di3SetOperationStatus_ = originals.setStatus;
    }
  });

  test("operation executor locks and reloads the unique durable row instead of trusting a stale caller snapshot", function () {
    var originals = {
      lock: di3WithLock_,
      read: di3ReadRowsByColumnValues_
    };
    var lockCalls = 0;
    try {
      di3WithLock_ = function (callback) { lockCalls++; return callback(); };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "Operations");
        if (column === 0) return [{
          row_number: 2,
          values: ["OP-STALE", "IDEMP-STALE", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "COMMITTED", "HASH-1"]
        }];
        equal(column, 1); equal(keys[0], "IDEMP-STALE");
        return [{
          row_number: 2,
          values: ["OP-STALE", "IDEMP-STALE", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "COMMITTED", "HASH-1"]
        }];
      };
      var result = di3ExecutePreparedOperation_({
        row_number: 99,
        values: ["OP-STALE", "IDEMP-STALE", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-OLD"]
      });
      equal(lockCalls, 1, "executor must enter the ScriptLock boundary");
      equal(result.status, "ALREADY_COMMITTED", "executor must use the current persisted status");
    } finally {
      di3WithLock_ = originals.lock;
      di3ReadRowsByColumnValues_ = originals.read;
    }
  });

  test("operation executor blocks duplicate operation IDs and idempotency keys before invoking a handler", function () {
    var originals = {
      lock: di3WithLock_,
      read: di3ReadRowsByColumnValues_
    };
    var readMode = "duplicate_id";
    var handlerCalls = 0;
    try {
      di3WithLock_ = function (callback) { return callback(); };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "Operations");
        if (column === 0) {
          if (readMode === "duplicate_id") return [
            { row_number: 2, values: ["OP-DUP", "IDEMP-1", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] },
            { row_number: 3, values: ["OP-DUP", "IDEMP-2", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] }
          ];
          return [{ row_number: 2, values: ["OP-1", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] }];
        }
        equal(column, 1);
        return [
          { row_number: 2, values: ["OP-1", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] },
          { row_number: 3, values: ["OP-2", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-2", "PREPARED", "HASH-2"] }
        ];
      };
      throws(function () {
        di3ExecutePreparedOperation_({ row_number: 2, values: ["OP-DUP", "IDEMP-1", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] });
      }, /найдено строк Operations: 2/);
      readMode = "duplicate_key";
      throws(function () {
        di3ExecutePreparedOperation_({ row_number: 2, values: ["OP-1", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"] });
      }, /idempotency_key.*не уникален/);
      equal(handlerCalls, 0, "identity ambiguity must block before any operation handler");
    } finally {
      di3WithLock_ = originals.lock;
      di3ReadRowsByColumnValues_ = originals.read;
    }
  });

  test("operation recovery blocks duplicate IDs and duplicate idempotency keys even without incomplete attempts", function () {
    var originals = {
      lock: di3WithLock_,
      read: di3ReadTableValues_,
      stale: di3ResolveStaleOperationAttempts_,
      stats: di3GetOperationAttemptStats_,
      execute: di3ExecutePreparedOperation_
    };
    var rows = [], executeCalls = 0;
    try {
      di3WithLock_ = function (callback) { return callback(); };
      di3ReadTableValues_ = function (table) {
        equal(table, "Operations");
        return rows;
      };
      di3ResolveStaleOperationAttempts_ = function () {
        return { resolved: [], waiting: [], counts: { resolved: 0, waiting: 0 } };
      };
      di3GetOperationAttemptStats_ = function () { return { incomplete: [] }; };
      di3ExecutePreparedOperation_ = function () { executeCalls++; return { status: "COMMITTED" }; };

      rows = [
        ["OP-DUP", "IDEMP-1", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"],
        ["OP-DUP", "IDEMP-2", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-2"]
      ];
      var duplicateIds = di3RecoverPreparedOperations_(["SUPPLY_CORRECTION"]);
      equal(duplicateIds.results.length, 2);
      equal(duplicateIds.results[0].reason, "DUPLICATE_OPERATION_ID");
      equal(duplicateIds.results[1].reason, "DUPLICATE_OPERATION_ID");
      equal(executeCalls, 0);

      rows = [
        ["OP-1", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-1", "PREPARED", "HASH-1"],
        ["OP-2", "IDEMP-DUP", "SUPPLY_CORRECTION", "SUPPLY", "SUP-2", "PREPARED", "HASH-2"]
      ];
      var duplicateKeys = di3RecoverPreparedOperations_(["SUPPLY_CORRECTION"]);
      equal(duplicateKeys.results.length, 2);
      equal(duplicateKeys.results[0].reason, "DUPLICATE_IDEMPOTENCY_KEY");
      equal(duplicateKeys.results[1].reason, "DUPLICATE_IDEMPOTENCY_KEY");
      equal(executeCalls, 0, "recovery must not execute either ambiguous operation");
    } finally {
      di3WithLock_ = originals.lock;
      di3ReadTableValues_ = originals.read;
      di3ResolveStaleOperationAttempts_ = originals.stale;
      di3GetOperationAttemptStats_ = originals.stats;
      di3ExecutePreparedOperation_ = originals.execute;
    }
  });


  test("runtime prerequisite audit permits only the exact unprocessed replacement tail for pending correction recovery", function () {
    var names = DI3_CORE_TABLE_NAMES.slice();
    var headers = Object.create(null);
    names.forEach(function (name) { headers[name] = DI3_TABLE_SCHEMAS[name].slice(); });
    var meta = {
      fifo_state_version: DI3_FIFO_STATE_VERSION,
      fifo_ledger_sequence_cursor: 100
    };
    var index = {
      max_sequence: 102,
      rows: [
        { movement_id: "MOVE-A", product_id: "P1", sequence: 101 },
        { movement_id: "MOVE-B", product_id: "P2", sequence: 102 }
      ]
    };
    var expected = [
      { movement_id: "MOVE-A", product_id: "P1", ledger_sequence: 101 },
      { movement_id: "MOVE-B", product_id: "P2", ledger_sequence: 102 }
    ];
    var normal = di3BuildSupplyCorrectionPrerequisiteAudit_(names, headers, meta, index);
    equal(normal.status, "BLOCKED", "ordinary preflight must reject a lagging FIFO cursor");
    var recovery = di3BuildSupplyCorrectionPrerequisiteAudit_(names, headers, meta, index, {
      allow_pending_fifo_tail: true, expected_tail_movements: expected
    });
    equal(recovery.status, "READY", "exact immutable replacement tail may be resumed");
    var partialTail = di3BuildSupplyCorrectionPrerequisiteAudit_(names, headers, meta, {
      max_sequence: 101,
      rows: [{ movement_id: "MOVE-A", product_id: "P1", sequence: 101 }]
    }, { allow_pending_fifo_tail: true, expected_tail_movements: expected });
    equal(partialTail.status, "READY", "partial append of an expected replacement batch may be resumed");
    var foreignTail = di3BuildSupplyCorrectionPrerequisiteAudit_(names, headers, meta, {
      max_sequence: 102,
      rows: [
        { movement_id: "MOVE-A", product_id: "P1", sequence: 101 },
        { movement_id: "FOREIGN", product_id: "P2", sequence: 102 }
      ]
    }, { allow_pending_fifo_tail: true, expected_tail_movements: expected });
    equal(foreignTail.status, "BLOCKED", "foreign tail event must remain blocked");
    var wrongSequence = di3BuildSupplyCorrectionPrerequisiteAudit_(names, headers, meta, index, {
      allow_pending_fifo_tail: true,
      expected_tail_movements: [
        { movement_id: "MOVE-A", product_id: "P1", ledger_sequence: 101 },
        { movement_id: "MOVE-B", product_id: "P2", ledger_sequence: 999 }
      ]
    });
    equal(wrongSequence.status, "BLOCKED", "payload sequence mismatch must remain blocked");
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Supply correction execution core tests failed: " + JSON.stringify(failed));
  return report;
}
