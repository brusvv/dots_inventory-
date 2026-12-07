/** Pure tests for supply transition and receipt planning invariants. */
function di3RunSupplyReceivingUnitTests() {
  var passed = 0;
  var failed = [];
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

  test("status history idempotency is scoped to the exact transition event", function () {
    var firstAt = new Date("2026-11-01T10:00:00.000Z");
    var retryAt = new Date("2026-11-01T10:00:00.000Z");
    var laterAt = new Date("2026-11-03T12:30:00.000Z");
    var row = ["H1", "SUPPLY", "S1", DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.SENT,
      firstAt, "actor@example.test", "", "sent"];
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", DI3_SUPPLY_STATUS.CREATED,
      DI3_SUPPLY_STATUS.SENT, retryAt, ""), true);
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", DI3_SUPPLY_STATUS.CREATED,
      DI3_SUPPLY_STATUS.SENT, laterAt, ""), false,
      "a later transition to the same status must be recorded after a rollback");
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", DI3_SUPPLY_STATUS.AWAITING,
      DI3_SUPPLY_STATUS.SENT, retryAt, ""), false);
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", DI3_SUPPLY_STATUS.CREATED,
      DI3_SUPPLY_STATUS.SENT, retryAt, "different-operation"), false);
  });

  test("status history persistence rejects missing or reused history_id on retry", function () {
    var originalRead = di3ReadRowsByColumnValue;
    var originalAppend = di3AppendTableRows;
    var originalUuid = di3MakeUuid;
    var originalActor = di3GetActorEmail;
    var rows = [];
    var at = new Date("2026-11-20T10:00:00.000Z");
    var event = ["", "SUPPLY", "S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING,
      at, "actor@example.test", "", "Комментарий"];
    try {
      di3ReadRowsByColumnValue = function (table, column, value) {
        return rows.map(function (row, index) { return { row_number: index + 2, values: row }; })
          .filter(function (match) { return String(match.values[column]) === String(value); });
      };
      di3AppendTableRows = function () {};
      di3MakeUuid = function () { return "NEW-HISTORY-ID"; };
      di3GetActorEmail = function () { return "actor@example.test"; };
      rows = [event];
      throws(function () {
        di3EnsureSupplyStatusHistory_("S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "", "Комментарий");
      }, /отсутствует постоянный history_id/);
      rows = [
        ["DUPLICATE-ID", "SUPPLY", "S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "actor@example.test", "", "Комментарий"],
        ["DUPLICATE-ID", "SUPPLY", "S2", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "actor@example.test", "", "Комментарий"]
      ];
      throws(function () {
        di3EnsureSupplyStatusHistory_("S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "", "Комментарий");
      }, /используется более чем одной записью/);
    } finally {
      di3ReadRowsByColumnValue = originalRead;
      di3AppendTableRows = originalAppend;
      di3MakeUuid = originalUuid;
      di3GetActorEmail = originalActor;
    }
  });

  test("status history append is reconciled after an uncertain acknowledgement", function () {
    var originalRead = di3ReadRowsByColumnValue;
    var originalAppend = di3AppendTableRows;
    var originalUuid = di3MakeUuid;
    var originalActor = di3GetActorEmail;
    var rows = [];
    var at = new Date("2026-11-20T10:00:00.000Z");
    var appendCalls = 0;
    try {
      di3ReadRowsByColumnValue = function (table, column, value) {
        return rows.map(function (row, index) { return { row_number: index + 2, values: row }; })
          .filter(function (match) { return String(match.values[column]) === String(value); });
      };
      di3AppendTableRows = function (table, newRows) {
        appendCalls++;
        rows.push(newRows[0]);
        throw new Error("write acknowledgement lost");
      };
      di3MakeUuid = function () { return "RECOVERABLE-HISTORY-ID"; };
      di3GetActorEmail = function () { return "actor@example.test"; };
      equal(di3EnsureSupplyStatusHistory_("S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "", "Комментарий"), true);
      equal(appendCalls, 1);
      equal(rows.length, 1);
      equal(rows[0][0], "RECOVERABLE-HISTORY-ID");
    } finally {
      di3ReadRowsByColumnValue = originalRead;
      di3AppendTableRows = originalAppend;
      di3MakeUuid = originalUuid;
      di3GetActorEmail = originalActor;
    }
  });

  test("status history append fails closed when read-back is absent or ambiguous", function () {
    var originalRead = di3ReadRowsByColumnValue;
    var originalAppend = di3AppendTableRows;
    var originalUuid = di3MakeUuid;
    var originalActor = di3GetActorEmail;
    var rows = [];
    var at = new Date("2026-11-20T10:00:00.000Z");
    try {
      di3ReadRowsByColumnValue = function (table, column, value) {
        return rows.map(function (row, index) { return { row_number: index + 2, values: row }; })
          .filter(function (match) { return String(match.values[column]) === String(value); });
      };
      di3AppendTableRows = function () { throw new Error("write failed before persistence"); };
      di3MakeUuid = function () { return "NOT-WRITTEN"; };
      di3GetActorEmail = function () { return "actor@example.test"; };
      throws(function () {
        di3EnsureSupplyStatusHistory_("S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "", "Комментарий");
      }, /write failed before persistence/);
      di3AppendTableRows = function (table, newRows) {
        rows.push(newRows[0]);
        rows.push(newRows[0].slice());
      };
      throws(function () {
        di3EnsureSupplyStatusHistory_("S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING, at, "", "Комментарий");
      }, /обнаружены дубли событий перехода/);
    } finally {
      di3ReadRowsByColumnValue = originalRead;
      di3AppendTableRows = originalAppend;
      di3MakeUuid = originalUuid;
      di3GetActorEmail = originalActor;
    }
  });

  test("status history event identity and comment must match exactly", function () {
    var at = new Date("2026-11-20T10:00:00.000Z");
    var row = ["H1", "SUPPLY", "S1", "Ожидает получения", "Получена", at,
      "actor@example.test", "OP1", "Фактическая приёмка; FIFO"];
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", "Ожидает получения", "Получена", at, "OP1"), true);
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", "Ожидает получения", "Получена", at, "OP1", "Фактическая приёмка; FIFO"), true);
    equal(di3SupplyStatusHistoryEventMatches_(row, "S1", "Ожидает получения", "Получена", at, "OP1", "different comment"), false);
  });

  test("cancellation history retry reuses the original event and recovers its predecessor", function () {
    var originalRead = di3ReadRowsByColumnValue;
    var originalVerifyId = di3VerifySupplyStatusHistoryRecordId_;
    var sentAt = new Date("2026-11-19T10:00:00.000Z");
    var cancelledAt = new Date("2026-11-20T10:00:00.000Z");
    var rows = [
      ["H1", "SUPPLY", "S1", DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.SENT, sentAt, "actor@example.test", "", "Изменение статуса поставки"],
      ["H2", "SUPPLY", "S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.CANCELLED, cancelledAt, "actor@example.test", "", "Причина пользователя"]
    ];
    try {
      di3ReadRowsByColumnValue = function (table, column, value) {
        return rows.map(function (row, index) { return { row_number: index + 2, values: row }; })
          .filter(function (match) { return String(match.values[column]) === String(value); });
      };
      di3VerifySupplyStatusHistoryRecordId_ = function (match) { return String(match.values[0]); };
      var existing = di3GetSupplyCancellationHistoryContext_("S1", cancelledAt, "", "Новый комментарий");
      equal(existing.old_status, DI3_SUPPLY_STATUS.SENT);
      equal(existing.comment, "Причина пользователя");
      rows.pop();
      var recovered = di3GetSupplyCancellationHistoryContext_("S1", cancelledAt, "", "");
      equal(recovered.old_status, DI3_SUPPLY_STATUS.SENT);
      equal(recovered.comment, "Восстановление истории отмены поставки");
      rows.push(["H3", "SUPPLY", "S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.CANCELLED, cancelledAt, "actor@example.test", "", "Причина пользователя"]);
      rows.push(["H4", "SUPPLY", "S1", DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.CANCELLED, cancelledAt, "actor@example.test", "", "Причина пользователя"]);
      throws(function () { di3GetSupplyCancellationHistoryContext_("S1", cancelledAt, "", ""); }, /повторяется событие отмены/);
      rows = [];
      throws(function () { di3GetSupplyCancellationHistoryContext_("S1", cancelledAt, "", ""); }, /не удалось восстановить предыдущий статус/);
    } finally {
      di3ReadRowsByColumnValue = originalRead;
      di3VerifySupplyStatusHistoryRecordId_ = originalVerifyId;
    }
  });

  test("supply status projection requires status, effective date and updated_at read-back", function () {
    var at = new Date("2026-11-20T10:00:00.000Z");
    var updated = new Date("2026-11-20T10:01:00.000Z");
    var values = ["Получена", "other", at, updated];
    equal(di3VerifySupplyStatusProjection_(values, "Получена", at, updated, 2, 3), true);
    var wrongStatus = values.slice(); wrongStatus[0] = "Ожидает получения";
    throws(function () { di3VerifySupplyStatusProjection_(wrongStatus, "Получена", at, updated, 2, 3); }, /не подтверждён статус/);
    var wrongDate = values.slice(); wrongDate[2] = new Date("2026-11-19T10:00:00.000Z");
    throws(function () { di3VerifySupplyStatusProjection_(wrongDate, "Получена", at, updated, 2, 3); }, /не подтверждена дата этапа/);
    var wrongUpdated = values.slice(); wrongUpdated[3] = new Date("2026-11-19T10:00:00.000Z");
    throws(function () { di3VerifySupplyStatusProjection_(wrongUpdated, "Получена", at, updated, 2, 3); }, /не подтверждён updated_at/);
  });

  test("supply cancellation projection requires cancelled status and exact updated_at read-back", function () {
    var cancelledAt = new Date("2026-11-20T10:01:00.000Z");
    var values = [DI3_SUPPLY_STATUS.CANCELLED, "other", cancelledAt];
    equal(di3VerifySupplyCancelledProjection_(values, cancelledAt, 2), true);
    var wrongStatus = values.slice(); wrongStatus[0] = "Ожидает получения";
    throws(function () { di3VerifySupplyCancelledProjection_(wrongStatus, cancelledAt, 2); }, /не подтверждён статус отмены/);
    var wrongUpdated = values.slice(); wrongUpdated[2] = new Date("2026-11-19T10:01:00.000Z");
    throws(function () { di3VerifySupplyCancelledProjection_(wrongUpdated, cancelledAt, 2); }, /не подтверждён updated_at отмены/);
  });

  test("receipt boundary revalidates unique product/pack pairs and integer pack counts", function () {
    equal(di3ValidateSupplyReceiptLineIdentities_([
      { supply_item_id: "I1", product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 3 },
      { supply_item_id: "I2", product_id: "P1", pack_variant_id: "V40", units_per_pack: 40, packs: 2 }
    ]), true);
    throws(function () {
      di3ValidateSupplyReceiptLineIdentities_([
        { supply_item_id: "I1", product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 3 },
        { supply_item_id: "I2", product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 2 }
      ]);
    }, /повторяют товар и фасовку/);
    throws(function () {
      di3ValidateSupplyReceiptLineIdentities_([
        { supply_item_id: "I1", product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 1.5 }
      ]);
    }, /количество упаковок должно быть положительным целым числом/);
    throws(function () {
      di3ValidateSupplyReceiptLineIdentities_([
        { supply_item_id: "I1", product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 1 },
        { supply_item_id: "I1", product_id: "P2", pack_variant_id: "V20", units_per_pack: 20, packs: 1 }
      ]);
    }, /supply_item_id/);
  });

  test("supply state machine only permits the next transition", function () {
    equal(DI3_SUPPLY_STATUS_TRANSITIONS[DI3_SUPPLY_STATUS.CREATED], DI3_SUPPLY_STATUS.SENT);
    equal(DI3_SUPPLY_STATUS_TRANSITIONS[DI3_SUPPLY_STATUS.SENT], DI3_SUPPLY_STATUS.AWAITING);
    equal(DI3_SUPPLY_STATUS_TRANSITIONS[DI3_SUPPLY_STATUS.AWAITING], DI3_SUPPLY_STATUS.RECEIVED);
    equal(DI3_SUPPLY_STATUS_TRANSITIONS[DI3_SUPPLY_STATUS.RECEIVED], undefined);
  });

  test("retry of an already-applied intermediate status preserves the original history transition", function () {
    equal(di3GetPreviousSupplyStatus_(DI3_SUPPLY_STATUS.SENT), DI3_SUPPLY_STATUS.CREATED);
    equal(di3GetPreviousSupplyStatus_(DI3_SUPPLY_STATUS.AWAITING), DI3_SUPPLY_STATUS.SENT);
    var source = di3AdvanceSupplyStatus.toString();
    equal(source.indexOf("var previousStatus = di3GetPreviousSupplyStatus_(nextStatus)") >= 0, true);
    equal(source.indexOf('di3EnsureSupplyStatusHistory_(supply.supply_id, previousStatus, nextStatus, alreadyDate, "", "Изменение статуса поставки")') >= 0, true);
    throws(function () { di3GetPreviousSupplyStatus_(DI3_SUPPLY_STATUS.CREATED); }, /Не удалось однозначно определить предыдущий статус/);
  });
  test("skipping a supply stage is rejected", function () {
    throws(function () { di3ValidateSupplyStatusTransition_(DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.AWAITING); }, /Недопустимый переход/);
  });
  test("cancelled supply is terminal and has a normalized user-facing label", function () {
    equal(DI3_SUPPLY_STATUS_TRANSITIONS[DI3_SUPPLY_STATUS.CANCELLED], undefined);
    equal(di3GetSupplyStatusLabel_(DI3_SUPPLY_STATUS.CANCELLED), "Отменена");
  });
  test("draft, sent and awaiting supplies may be cancelled before receipt", function () {
    [DI3_SUPPLY_STATUS.CREATED, DI3_SUPPLY_STATUS.SENT, DI3_SUPPLY_STATUS.AWAITING].forEach(function (status) {
      equal(di3ValidateSupplyCancellation_({ supply_id: "S1", status: status }, null, 0).already_cancelled, false);
    });
  });
  test("received supply cannot be cancelled", function () {
    throws(function () { di3ValidateSupplyCancellation_({ supply_id: "S1", status: DI3_SUPPLY_STATUS.RECEIVED }, null, 0); }, /Полученную поставку отменить нельзя/);
  });
  test("cancellation is blocked when receipt operation or stock movement exists", function () {
    throws(function () { di3ValidateSupplyCancellation_({ supply_id: "S1", status: DI3_SUPPLY_STATUS.AWAITING }, { values: ["OP", "KEY", "SUPPLY_RECEIVE", "SUPPLY", "S1", "PREPARED"] }, 0); }, /операция приёмки/);
    throws(function () { di3ValidateSupplyCancellation_({ supply_id: "S1", status: DI3_SUPPLY_STATUS.AWAITING }, null, 1); }, /складские движения/);
  });
  test("repeated cancellation is identified as already cancelled", function () {
    equal(di3ValidateSupplyCancellation_({ supply_id: "S1", status: DI3_SUPPLY_STATUS.CANCELLED }, null, 0).already_cancelled, true);
  });
  test("supply status and receipt paths do not rebuild unchanged product/money validations", function () {
    var transition = di3AdvanceSupplyStatus.toString();
    var receipt = di3CompleteSupplyReceipt_.toString();
    equal(transition.indexOf("di3RefreshSupplyFormValidations()"), -1);
    equal(receipt.indexOf("di3RefreshSupplyFormValidations()"), -1);
  });
  test("register transition clears the refreshed row by supply_id and avoids a second full refresh", function () {
    var source = di3TransitionSelectedSupply_.toString();
    equal(source.indexOf('register.getRange(4, 12') >= 0, true);
    equal(source.indexOf("selected.row_number, 13"), -1);
    equal(source.indexOf('if (String(result.status) === "ALREADY_RECEIVED") di3RefreshSupplyRegister()') >= 0, true);
  });
  test("form stage action does not refresh the date panel a second time after a successful transition", function () {
    var source = di3ApplyNextSupplyStageFromForm.toString();
    equal(source.indexOf('["ALREADY_IN_STATUS", "ALREADY_RECEIVED"]') >= 0, true);
    equal(source.indexOf("di3RefreshSupplyDatePanel(updatedSupply);") > source.indexOf("ALREADY_IN_STATUS"), true);
  });
  test("receipt date parser accepts Russian date and time", function () {
    var date = di3ParseSupplyEffectiveDate_("20.11.2026 14:35", null);
    equal(date.getFullYear(), 2026);
    equal(date.getMonth(), 10);
    equal(date.getDate(), 20);
    equal(date.getHours(), 14);
    equal(date.getMinutes(), 35);
  });
  test("invalid receipt date is rejected", function () {
    throws(function () { di3ParseSupplyEffectiveDate_("not-a-date", null); }, /Не удалось распознать дату/);
  });
  test("missing supply stage date is rejected instead of silently using today", function () {
    throws(function () { di3ParseSupplyEffectiveDate_("", null); }, /Текущая дата автоматически не подставляется/);
    throws(function () { di3ParseSupplyEffectiveDate_(null, null); }, /Текущая дата автоматически не подставляется/);
  });
  test("invalid Russian calendar dates and times are rejected", function () {
    throws(function () { di3ParseSupplyEffectiveDate_("31.02.2026 12:00", null); }, /календарной даты не существует/);
    throws(function () { di3ParseSupplyEffectiveDate_("20.11.2026 25:00", null); }, /Некорректное время/);
  });
  test("display status labels normalize to the same next-stage inputs as stored statuses", function () {
    equal(di3NormalizeSupplyStatus_("Оформлена"), DI3_SUPPLY_STATUS.CREATED);
    equal(di3NormalizeSupplyStatus_("Создана"), DI3_SUPPLY_STATUS.CREATED);
    equal(di3NormalizeSupplyStatus_("Отправлена"), DI3_SUPPLY_STATUS.SENT);
    equal(di3NormalizeSupplyStatus_("Получена"), DI3_SUPPLY_STATUS.RECEIVED);
    equal(di3GetNextSupplyStageConfig_("Оформлена").input_cell, "G5");
    equal(di3GetNextSupplyStageConfig_("Отправлена").input_cell, "G6");
    equal(di3GetNextSupplyStageConfig_("Ожидает получения").input_cell, "G7");
  });
  test("form stage input follows the supply state machine in order", function () {
    var sent = di3GetNextSupplyStageConfig_(DI3_SUPPLY_STATUS.CREATED);
    equal(sent.input_cell, "G5");
    equal(sent.date_field, "sent_at");
    equal(sent.next_status, DI3_SUPPLY_STATUS.SENT);
    var awaiting = di3GetNextSupplyStageConfig_(DI3_SUPPLY_STATUS.SENT);
    equal(awaiting.input_cell, "G6");
    equal(awaiting.date_field, "awaiting_at");
    equal(awaiting.next_status, DI3_SUPPLY_STATUS.AWAITING);
    var received = di3GetNextSupplyStageConfig_(DI3_SUPPLY_STATUS.AWAITING);
    equal(received.input_cell, "G7");
    equal(received.date_field, "received_at");
    equal(received.next_status, DI3_SUPPLY_STATUS.RECEIVED);
    equal(received.requires_receipt_confirmation, true);
    equal(di3GetNextSupplyStageConfig_(DI3_SUPPLY_STATUS.RECEIVED), null);
    equal(di3GetNextSupplyStageConfig_(DI3_SUPPLY_STATUS.CANCELLED), null);
  });
  test("first supply stage is bounded by the store order date, not the later system-created timestamp", function () {
    var supply = {
      supplier_order_date: new Date(2026, 10, 20, 12, 0, 0),
      created_at: new Date(2026, 10, 23, 15, 0, 0)
    };
    var boundary = di3GetSupplyPreviousDate_(supply, DI3_SUPPLY_STATUS.SENT);
    equal(boundary.getFullYear(), 2026);
    equal(boundary.getMonth(), 10);
    equal(boundary.getDate(), 20);
    equal(boundary.getHours(), 0, "same-day morning dispatch must be allowed");
  });
  test("legacy supply without a store order date falls back to the system-created timestamp", function () {
    var createdAt = new Date(2026, 10, 23, 15, 0, 0);
    equal(di3GetSupplyPreviousDate_({ created_at: createdAt }, DI3_SUPPLY_STATUS.SENT).getTime(), createdAt.getTime());
  });
  test("unknown or empty line cost is not silently treated as free", function () {
    var supply = { supply_id: "S1", supply_number: "26NR201" };
    var items = [{ supply_item_id: "I1", product_id: "P1", pack_variant_id: "V1", received_units: 10,
      packs: 1, units_per_pack: 10, unit_cost: "", final_pack_cost: 0 }];
    throws(function () { di3BuildSupplyReceiptPayload_(supply, items, new Date("2026-11-20T10:00:00Z"), new Date()); }, /себестоимость не рассчитана/);
  });
  test("receipt partial retries verify exact immutable ledger, detail and lot rows", function () {
    var expected = [
      ["M1", "OP1", "EV1", "P1", "SUPPLY", "S1", 10, new Date("2026-11-20T10:00:00.000Z"), "", "", "", "receipt", 7]
    ];
    var matching = [
      ["M1", "OP1", "EV1", "P1", "SUPPLY", "S1", 10, new Date("2026-11-20T10:00:00.000Z"), "", "", "", "receipt", 7]
    ];
    var partial = di3IndexVerifiedSupplyReceiptRows_(expected, [], 2, "StockLedger", false);
    equal(Object.keys(partial).length, 0);
    var indexed = di3IndexVerifiedSupplyReceiptRows_(expected, matching, 2, "StockLedger", false);
    equal(Object.prototype.hasOwnProperty.call(indexed, "EV1"), true);
    equal(di3IndexVerifiedSupplyReceiptRows_(expected, matching, 2, "StockLedger", true).EV1.length, expected[0].length);
    throws(function () {
      di3IndexVerifiedSupplyReceiptRows_(expected, [], 2, "StockLedger", true);
    }, /persisted receipt row is missing/);
    var changed = matching[0].slice();
    changed[6] = 11;
    throws(function () {
      di3IndexVerifiedSupplyReceiptRows_(expected, [changed], 2, "StockLedger", false);
    }, /does not match the immutable receipt payload/);
    throws(function () {
      di3IndexVerifiedSupplyReceiptRows_(expected, [matching[0], matching[0].slice()], 2, "StockLedger", false);
    }, /duplicate persisted identity/);
    var unexpected = matching[0].slice();
    unexpected[2] = "OTHER";
    throws(function () {
      di3IndexVerifiedSupplyReceiptRows_(expected, [unexpected], 2, "StockLedger", false);
    }, /unexpected or missing identity/);
  });

  test("cost history retry verifies complete business row, not source_key presence", function () {
    var expected = [[
      "NEW-ID", "P1", "V1", 25, 2.5, "RUB", "SUPPLY_RECEIPT", "SUPPLY_RECEIPT:S1:I1",
      new Date("2026-11-20T10:00:00.000Z"), new Date("2026-11-20T11:00:00.000Z"), "Фактическая приёмка поставки 26NR201"
    ]];
    var existing = expected[0].slice();
    existing[0] = "PERSISTED-ID";
    var partial = di3IndexVerifiedSupplyCostHistoryRows_(expected, [], false);
    equal(Object.keys(partial).length, 0);
    equal(di3IndexVerifiedSupplyCostHistoryRows_(expected, [existing], false)[expected[0][7]][0], "PERSISTED-ID");
    throws(function () { di3IndexVerifiedSupplyCostHistoryRows_(expected, [], true); }, /persisted receipt row is missing/);
    var changed = existing.slice();
    changed[4] = 9.99;
    throws(function () { di3IndexVerifiedSupplyCostHistoryRows_(expected, [changed], false); }, /differs from immutable receipt payload/);
    throws(function () { di3IndexVerifiedSupplyCostHistoryRows_(expected, [existing, existing.slice()], false); }, /duplicate source_key/);
    var missingId = existing.slice();
    missingId[0] = "";
    throws(function () { di3IndexVerifiedSupplyCostHistoryRows_(expected, [missingId], false); }, /cost_history_id is missing/);
  });

  test("receipt pack variant projection verifies exactly one current variant and update timestamp", function () {
    var latest = { P1: { pack_variant_id: "V2" } };
    var variants = { byId: {
      V1: { product_id: "P1", is_current: false, updated_at: new Date("2026-11-01T00:00:00.000Z") },
      V2: { product_id: "P1", is_current: true, updated_at: new Date("2026-11-20T10:00:00.000Z") }
    } };
    var updated = { V2: true };
    equal(di3VerifyCurrentPackVariantProjection_(latest, variants, updated, new Date("2026-11-20T10:00:00.000Z")), true);
    variants.byId.V1.is_current = true;
    throws(function () {
      di3VerifyCurrentPackVariantProjection_(latest, variants, updated, new Date("2026-11-20T10:00:00.000Z"));
    }, /не подтверждён current-флаг фасовки/);
    variants.byId.V1.is_current = false;
    variants.byId.V2.updated_at = new Date("2026-11-19T10:00:00.000Z");
    throws(function () {
      di3VerifyCurrentPackVariantProjection_(latest, variants, updated, new Date("2026-11-20T10:00:00.000Z"));
    }, /не подтверждён updated_at фасовки/);
    throws(function () {
      di3VerifyCurrentPackVariantProjection_({ P1: { pack_variant_id: "MISSING" } }, variants, {}, new Date("2026-11-20T10:00:00.000Z"));
    }, /целевой вариант фасовки не найден/);
  });

  test("free supply line creates a FREE cost layer", function () {
    var supply = { supply_id: "S1", supply_number: "26NR201" };
    var items = [{ supply_item_id: "I1", product_id: "P1", pack_variant_id: "V1", received_units: 10,
      packs: 1, units_per_pack: 10, unit_cost: 0, final_pack_cost: 0 }];
    // Isolate code-generation dependency for a pure unit test.
    var oldCode = di3NextMovementDisplayCode_;
    di3NextMovementDisplayCode_ = function () { return "MOV-000001"; };
    try {
      var payload = di3BuildSupplyReceiptPayload_(supply, items, new Date("2026-11-20T10:00:00Z"), new Date("2026-11-20T11:00:00Z"));
      equal(payload.lines[0].cost_status, "FREE");
      equal(payload.lines[0].quantity, 10);
      equal(payload.lines[0].display_code, "MOV-000001");
    } finally { di3NextMovementDisplayCode_ = oldCode; }
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  if (failed.length) throw new Error("Supply receiving tests failed: " + JSON.stringify(failed));
  return report;
}
