/** Pure regression tests for the append-only supply correction relation journal. */
function di3RunSupplyCorrectionRelationUnitTests() {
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
    if (pattern && !pattern.test(String(error.message || error))) {
      throw new Error("Expected error matching " + pattern + ", got: " + String(error.message || error));
    }
  }
  function operation(id, status) {
    return [id, "SUPPLY_CORRECTION:" + id, "SUPPLY_CORRECTION", "SUPPLY", "S1",
      status, "HASH", new Date("2026-11-28T00:00:00Z"), "", "", "actor@example.test"];
  }
  function event(seq, relationId, eventType, relationType, source, replacement, sourceProduct, replacementProduct, opId) {
    return [
      "EVENT-" + seq, relationId, "CORR-" + opId, opId || "OP-1", "S1", seq,
      eventType, relationType, source || "", replacement || "", sourceProduct || "",
      replacementProduct || "", source ? "ITEM-" + source : "",
      replacement ? "ITEM-" + replacement : "", new Date("2026-11-20T10:00:00Z"),
      new Date("2026-11-28T00:00:00Z"), "{}"
    ];
  }
  function resolve(events, operations, options) {
    return di3BuildSupplyCorrectionEffectiveMovementMap_(events, operations, options);
  }

  test("public relation metadata validator returns normalized copy without mutating input", function () {
    var metadata = {
      relation_id: "REL-1", correction_id: "CORR-1", operation_id: "OP-1", supply_id: "SUP-1",
      relation_type: "REPLACE", source_movement_id: "MOVE-OLD", replacement_movement_id: "MOVE-NEW",
      source_product_id: "P1", replacement_product_id: "P1",
      source_supply_item_id: "ITEM-OLD", replacement_supply_item_id: "ITEM-NEW",
      effective_at: "2026-11-28T12:00:00+02:00"
    };
    var before = JSON.stringify(metadata);
    var normalized = di3ValidateSupplyCorrectionRelationMetadata(metadata);
    equal(normalized === metadata, false);
    equal(metadata.effective_at, "2026-11-28T12:00:00+02:00");
    equal(normalized.effective_at, "2026-11-28T10:00:00.000Z");
    equal(JSON.stringify(metadata), before);
  });

  test("committed REPLACE supersedes source and exposes replacement", function () {
    var result = resolve([
      event(1, "REL-1", "PREPARED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1"),
      event(2, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1")
    ], [operation("OP-1", "COMMITTED")]);
    equal(result.superseded_movement_ids.join(","), "MOVE-A");
    equal(result.active_replacement_movement_ids.join(","), "MOVE-B");
    equal(result.relations.length, 1);
  });
  test("normal replay excludes PREPARED relation until its operation commits", function () {
    var rows = [event(1, "REL-1", "PREPARED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1")];
    var ops = [operation("OP-1", "PREPARED")];
    equal(resolve(rows, ops).relations.length, 0);
    var candidate = resolve(rows, ops, { include_operation_id: "OP-1" });
    equal(candidate.superseded_movement_ids.join(","), "MOVE-A");
    equal(candidate.active_replacement_movement_ids.join(","), "MOVE-B");
  });
  test("COMMITTED relation event remains candidate-visible until its operation commits", function () {
    var rows = [event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1")];
    var ops = [operation("OP-1", "PREPARED")];
    equal(resolve(rows, ops).relations.length, 0);
    var candidate = resolve(rows, ops, { include_operation_id: "OP-1" });
    equal(candidate.superseded_movement_ids.join(","), "MOVE-A");
    equal(candidate.active_replacement_movement_ids.join(","), "MOVE-B");
  });
  test("pending relation cannot be included for a different operation", function () {
    var rows = [event(1, "REL-1", "PREPARED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1")];
    equal(resolve(rows, [operation("OP-1", "PREPARED")], { include_operation_id: "OP-OTHER" }).relations.length, 0);
  });
  test("correction chain resolves to final replacement without resurrecting original source", function () {
    var result = resolve([
      event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1"),
      event(2, "REL-2", "COMMITTED", "REPLACE", "MOVE-B", "MOVE-C", "P1", "P1", "OP-2")
    ], [operation("OP-1", "COMMITTED"), operation("OP-2", "COMMITTED")]);
    equal(result.superseded_movement_ids.join(","), "MOVE-A,MOVE-B");
    equal(result.active_replacement_movement_ids.join(","), "MOVE-C");
  });
  test("REMOVE and ADD are represented independently", function () {
    var result = resolve([
      event(1, "REL-REMOVE", "COMMITTED", "REMOVE", "MOVE-OLD", "", "P1", "", "OP-1"),
      event(2, "REL-ADD", "COMMITTED", "ADD", "", "MOVE-NEW", "", "P2", "OP-2")
    ], [operation("OP-1", "COMMITTED"), operation("OP-2", "COMMITTED")]);
    equal(result.superseded_movement_ids.join(","), "MOVE-OLD");
    equal(result.removed_movement_ids.join(","), "MOVE-OLD");
    equal(result.active_replacement_movement_ids.join(","), "MOVE-NEW");
  });
  test("ABORTED relation is inactive", function () {
    var result = resolve([
      event(1, "REL-1", "PREPARED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1"),
      event(2, "REL-1", "ABORTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1")
    ], [operation("OP-1", "REJECTED")]);
    equal(result.relations.length, 0);
    equal(result.superseded_movement_ids.length, 0);
  });
  test("QUARANTINED relation fails closed", function () {
    throws(function () {
      resolve([event(1, "REL-1", "QUARANTINED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1")],
        [operation("OP-1", "QUARANTINED")]);
    }, /карантине/);
  });
  test("committed or quarantined relation cannot be silently deactivated", function () {
    throws(function () {
      resolve([
        event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1"),
        event(2, "REL-1", "ABORTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1")
      ], [operation("OP-1", "COMMITTED")]);
    }, /нельзя отменить задним числом/);
    throws(function () {
      resolve([
        event(1, "REL-1", "QUARANTINED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1"),
        event(2, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1")
      ], [operation("OP-1", "COMMITTED")]);
    }, /событие после QUARANTINED/);
  });
  test("relation and operation final states must agree", function () {
    throws(function () {
      resolve([event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1")],
        [operation("OP-1", "REJECTED")]);
    }, /связанная Operations operation не имеет статуса COMMITTED/);
    throws(function () {
      resolve([event(1, "REL-1", "PREPARED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1")],
        [operation("OP-1", "COMMITTED")]);
    }, /остался PREPARED при финальном статусе Operations/);
  });
  test("cycle in correction chain is rejected", function () {
    throws(function () {
      resolve([
        event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1"),
        event(2, "REL-2", "COMMITTED", "REPLACE", "MOVE-B", "MOVE-A", "P1", "P1", "OP-2")
      ], [operation("OP-1", "COMMITTED"), operation("OP-2", "COMMITTED")]);
    }, /цикл/);
  });
  test("multiple active supersessions of one source are rejected", function () {
    throws(function () {
      resolve([
        event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-1"),
        event(2, "REL-2", "COMMITTED", "REMOVE", "MOVE-A", "", "P1", "", "OP-2")
      ], [operation("OP-1", "COMMITTED"), operation("OP-2", "COMMITTED")]);
    }, /несколько активных supersession/);
  });
  test("replacement movement cannot be claimed by two relations", function () {
    throws(function () {
      resolve([
        event(1, "REL-1", "COMMITTED", "ADD", "", "MOVE-X", "", "P1", "OP-1"),
        event(2, "REL-2", "COMMITTED", "ADD", "", "MOVE-X", "", "P1", "OP-2")
      ], [operation("OP-1", "COMMITTED"), operation("OP-2", "COMMITTED")]);
    }, /используется несколькими/);
  });
  test("REPLACE cannot cross product identity", function () {
    throws(function () {
      resolve([event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P2")],
        [operation("OP-1", "COMMITTED")]);
    }, /одного product_id/);
  });
  test("duplicate event sequence and unknown operation are rejected", function () {
    var first = event(1, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1");
    var second = event(1, "REL-2", "COMMITTED", "ADD", "", "MOVE-C", "", "P1", "OP-1");
    second[0] = "EVENT-2"; // Keep the event ID unique so this specifically exercises sequence validation.
    throws(function () { resolve([first, second], [operation("OP-1", "COMMITTED")]); }, /повторяется event_sequence/);
    throws(function () { resolve([event(2, "REL-1", "COMMITTED", "REPLACE", "MOVE-A", "MOVE-B", "P1", "P1", "OP-MISSING")], []); }, /не найдена операция/);
  });

  test("relation journal partial append is detected and retry appends only missing events", function () {
    var originalLock = di3WithLock_;
    var originalSpreadsheet = di3GetSpreadsheet_;
    var originalRead = di3ReadRowsByColumnValues_;
    var originalSequences = di3ReadTableColumnValues_;
    var originalAppend = di3AppendTableRows_;
    var originalUuid = di3MakeUuid_;
    var store = [], appendCalls = 0, uuid = 0;
    var relations = ["REL-A", "REL-B"].map(function (id, index) {
      return {
        relation_id: id, correction_id: "CORR-1", operation_id: "OP-1",
        supply_id: "SUP-1", relation_type: "REPLACE",
        source_movement_id: "SRC-" + index, replacement_movement_id: "NEW-" + index,
        source_product_id: "P1", replacement_product_id: "P1",
        source_supply_item_id: "SI-SRC-" + index,
        replacement_supply_item_id: "SI-NEW-" + index,
        effective_at: "2026-11-20T10:00:00.000Z",
        details: { line: index + 1 }
      };
    });
    try {
      di3WithLock_ = function (callback) { return callback(); };
      di3GetSpreadsheet_ = function () { return { getSheetByName: function (name) {
        equal(name, "SupplyCorrectionEvents");
        return {};
      } }; };
      di3ReadRowsByColumnValues_ = function (table, column, keys) {
        equal(table, "SupplyCorrectionEvents");
        equal(column, 1);
        return store.filter(function (row) { return keys.indexOf(String(row[1])) >= 0; })
          .map(function (values) { return { values: values.slice() }; });
      };
      di3ReadTableColumnValues_ = function (table, column) {
        equal(table, "SupplyCorrectionEvents");
        equal(column, 5);
        return store.map(function (row) { return row[5]; });
      };
      di3AppendTableRows_ = function (table, rows) {
        equal(table, "SupplyCorrectionEvents");
        appendCalls++;
        store = store.concat((appendCalls === 1 ? rows.slice(0, 1) : rows).map(function (row) { return row.slice(); }));
        return rows.length;
      };
      di3MakeUuid_ = function () { uuid++; return "EVENT-" + uuid; };
      throws(function () {
        di3AppendSupplyCorrectionRelationEvents_(relations, "PREPARED", "OP-1");
      }, /не подтверждена запись/);
      equal(store.length, 1);
      var retry = di3AppendSupplyCorrectionRelationEvents_(relations, "PREPARED", "OP-1");
      equal(retry.appended, 1);
      equal(retry.skipped_existing, 1);
      equal(store.length, 2);
      equal(appendCalls, 2);
      equal(di3AppendSupplyCorrectionRelationEvents_(relations, "PREPARED", "OP-1").appended, 0);
      equal(store.length, 2);
    } finally {
      di3WithLock_ = originalLock;
      di3GetSpreadsheet_ = originalSpreadsheet;
      di3ReadRowsByColumnValues_ = originalRead;
      di3ReadTableColumnValues_ = originalSequences;
      di3AppendTableRows_ = originalAppend;
      di3MakeUuid_ = originalUuid;
    }
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Supply correction relation tests failed: " + JSON.stringify(failed));
  return report;
}
