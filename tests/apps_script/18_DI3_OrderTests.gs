/** Pure order-domain tests. Safe to run in Apps Script; does not create or modify sheets. */
function di3RunOrderDomainUnitTests() {
  var passed = 0;
  var failures = [];
  function test(name, callback) {
    try { callback(); passed++; }
    catch (error) { failures.push({ name: name, error: error.message || String(error) }); }
  }
  function equal(actual, expected, message) {
    if (actual !== expected) throw new Error((message || "Values differ") + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
  function close(actual, expected, epsilon, message) {
    if (Math.abs(Number(actual) - Number(expected)) > (epsilon || 0.000001)) {
      throw new Error((message || "Values are not close") + ": expected " + expected + ", got " + actual);
    }
  }
  function throws(callback, pattern) {
    var error = null;
    try { callback(); } catch (caught) { error = caught; }
    if (!error) throw new Error("Expected an error matching " + pattern + ".");
    if (pattern && !pattern.test(String(error.message || error))) {
      throw new Error("Expected error matching " + pattern + ", got: " + String(error.message || error));
    }
  }

  test("money minor-unit conversion rounds half-up for binary decimal edge cases", function () {
    equal(di3MoneyToMinorUnits_(10.075, "test", true), 1008);
    equal(di3MoneyToMinorUnits_(1.005, "test", true), 101);
    equal(di3MoneyToMinorUnits_(1234.565, "test", true), 123457);
    equal(di3MoneyToMinorUnits_(100.125, "test", true), 10013);
    equal(di3MoneyToMinorUnits_(-10.075, "test", true), -1008);
    equal(di3MoneyToMinorUnits_(-1.005, "test", true), -101);
  });

  test("goods, commission, discount and payable total calculate in kopeks", function () {
    var plan = di3BuildOrderFinancialPlan_({
      commission_enabled: true, commission_rate: 0.05,
      discount_enabled: true, discount_rate: 0.10,
      lines: [
        { product_id: "P1", product_label: "Product 1", quantity: 2, sale_unit_price: 100, estimated_unit_cost: 20 },
        { product_id: "P2", product_label: "Product 2", quantity: 1, sale_unit_price: 100, estimated_unit_cost: 10 }
      ]
    });
    equal(plan.goods_amount, 300);
    equal(plan.commission_amount, 15);
    equal(plan.discount_amount, 30);
    equal(plan.payable_total, 285);
    equal(plan.estimated_fifo_cost_total, 50);
    equal(plan.seller_revenue_estimate, 270);
    equal(plan.platform_commission_quote, 15);
    equal(plan.estimated_profit, 220);
  });
  test("10% commission is 30 rubles on 300 rubles when buyer pays", function () {
    var plan = di3BuildOrderFinancialPlan_({
      commission_paid_by_buyer: true, commission_rate: 0.10,
      lines: [{ product_id: "BUYER-FEE", quantity: 10, sale_unit_price: 30, estimated_unit_cost: 10.5 }]
    });
    equal(plan.commission_amount, 30);
    equal(plan.commission_payer, "BUYER");
    equal(plan.payable_total, 330);
    equal(plan.seller_revenue_estimate, 300);
    equal(plan.estimated_profit, 195);
  });
  test("10% commission is deducted from seller proceeds when seller pays", function () {
    var plan = di3BuildOrderFinancialPlan_({
      commission_paid_by_buyer: false, commission_rate: 0.10,
      lines: [{ product_id: "SELLER-FEE", quantity: 10, sale_unit_price: 30, estimated_unit_cost: 10.5 }]
    });
    equal(plan.commission_amount, 30);
    equal(plan.commission_payer, "SELLER");
    equal(plan.payable_total, 300);
    equal(plan.seller_revenue_estimate, 270);
    equal(plan.estimated_profit, 165);
  });
  test("commission percent parser supports native and literal percent cell formats", function () {
    equal(di3NormalizeOrderPercentInput_(0.1, "0.00%", "Комиссия"), 0.1);
    equal(di3NormalizeOrderPercentInput_(10, '0.00"%"', "Комиссия"), 0.1);
    equal(di3NormalizeOrderPercentInput_(9, '0.00"%"', "Комиссия"), 0.09);
  });
  test("seller-paid commission is deducted after seller discount while fee base stays gross", function () {
    var plan = di3BuildOrderFinancialPlan_({
      commission_paid_by_buyer: false, commission_rate: 0.10,
      discount_enabled: true, discount_rate: 0.10,
      lines: [{ product_id: "SELLER-DISCOUNT", quantity: 10, sale_unit_price: 30, estimated_unit_cost: 10.5 }]
    });
    equal(plan.goods_amount, 300);
    equal(plan.commission_amount, 30);
    equal(plan.discount_amount, 30);
    equal(plan.payable_total, 270);
    equal(plan.seller_revenue_estimate, 240);
    equal(plan.estimated_profit, 135);
  });

  test("duplicate product lines are rejected", function () {
    throws(function () {
      di3BuildOrderFinancialPlan_({ lines: [
        { product_id: "P1", quantity: 1, sale_unit_price: 10 },
        { product_id: "P1", quantity: 2, sale_unit_price: 10 }
      ] });
    }, /повторяется в заказе/);
  });
  test("quantity must be a positive integer", function () {
    throws(function () {
      di3BuildOrderFinancialPlan_({ lines: [{ product_id: "P1", quantity: 1.5, sale_unit_price: 10 }] });
    }, /положительным целым числом/);
  });
  test("explicit zero price is allowed", function () {
    var plan = di3BuildOrderFinancialPlan_({ lines: [{ product_id: "P1", quantity: 1, sale_unit_price: 0 }] });
    equal(plan.goods_amount, 0);
    equal(plan.payable_total, 0);
  });
  test("commission and discount rates outside zero to one are rejected", function () {
    throws(function () {
      di3BuildOrderFinancialPlan_({ commission_enabled: true, commission_rate: 1.01,
        lines: [{ product_id: "P1", quantity: 1, sale_unit_price: 10 }] });
    }, /от 0% до 100%/);
  });
  test("unknown FIFO estimate remains unvalued, not zero", function () {
    var plan = di3BuildOrderFinancialPlan_({ lines: [{
      product_id: "P1", quantity: 3, sale_unit_price: 50,
      estimated_unit_cost: null, estimated_cost_status: "UNKNOWN"
    }] });
    equal(plan.estimated_fifo_cost_total, "");
    equal(plan.estimated_fifo_cost_status, "UNKNOWN");
    equal(plan.estimated_profit, "");
  });
  test("allowed order transitions follow the agreed workflow", function () {
    equal(DI3_ORDER_ALLOWED_TRANSITIONS[DI3_ORDER_STATUS.NEW].join("|"), "В пути|Отменен");
    equal(DI3_ORDER_ALLOWED_TRANSITIONS[DI3_ORDER_STATUS.IN_TRANSIT].join("|"), "Завершен|Возвращается");
    equal(DI3_ORDER_ALLOWED_TRANSITIONS[DI3_ORDER_STATUS.RETURNING].join("|"), "Возврат");
    equal(DI3_ORDER_ALLOWED_TRANSITIONS[DI3_ORDER_STATUS.COMPLETED].length, 0);
    equal(DI3_ORDER_ALLOWED_TRANSITIONS[DI3_ORDER_STATUS.RETURNED].length, 0);
    equal(DI3_ORDER_ALLOWED_TRANSITIONS[DI3_ORDER_STATUS.CANCELLED].length, 0);
  });

  test("order return selects dispatch allocations even when a later unrelated FIFO run exists", function () {
    // StockAllocations is a compact active projection. Incremental runs can
    // leave the original dispatch allocation tagged with an older run_id.
    var allocationRows = [
      ["ALLOC-A", "RUN-OLD-A", "DISPATCH-A", "LOT-A1", "PRODUCT-A", "CONSUME", 2, 10, "KNOWN", 20],
      ["ALLOC-A-EXTRA", "RUN-OLD-A", "DISPATCH-A", "LOT-A2", "PRODUCT-A", "CONSUME", 1, 12, "KNOWN", 12],
      ["ALLOC-B", "RUN-LATEST", "UNRELATED-DISPATCH-B", "LOT-B", "PRODUCT-B", "CONSUME", 5, 7, "KNOWN", 35],
      ["ALLOC-A-RESTORE", "RUN-LATEST", "DISPATCH-A", "LOT-A1", "PRODUCT-A", "RESTORE", 1, 10, "KNOWN", 10]
    ];
    var selected = di3SelectOrderDispatchConsumeAllocations_(allocationRows, ["DISPATCH-A"]);
    equal(selected.length, 2);
    equal(selected[0][1], "RUN-OLD-A");
    equal(selected[1][1], "RUN-OLD-A");
    equal(selected.every(function (row) { return String(row[2]) === "DISPATCH-A" && String(row[5]) === "CONSUME"; }), true);
    var itemAllocations = di3GetOrderItemReturnAllocations_(selected, {
      dispatch_movement_id: "DISPATCH-A", quantity: 3, product_label_snapshot: "Product A"
    });
    equal(itemAllocations.length, 2);
  });

  test("order return still rejects partial or inconsistent dispatch allocation quantity", function () {
    var allocationRows = [
      ["ALLOC-A", "RUN-OLD", "DISPATCH-A", "LOT-A", "PRODUCT-A", "CONSUME", 2, 10, "KNOWN", 20]
    ];
    var selected = di3SelectOrderDispatchConsumeAllocations_(allocationRows, ["DISPATCH-A"]);
    throws(function () {
      di3GetOrderItemReturnAllocations_(selected, {
        dispatch_movement_id: "DISPATCH-A", quantity: 3, product_label_snapshot: "Product A"
      });
    }, /FIFO-распределение позиции.*не совпадает/);
  });

  test("order return payload is built from original dispatch allocations after an unrelated later FIFO run", function () {
    var originalReadRows = di3ReadRowsByColumnValues_;
    var originalGetLatestRun = di3GetLatestFifoAllocationRun_;
    var originalGetSequence = di3GetNextMovementDisplayCodeSequence_;
    var originalMakeUuid = di3MakeUuid_;
    var latestRunLookups = 0;
    var uuidSequence = 0;
    var allocations = [
      ["ALLOC-A1", "RUN-OLD-A", "DISPATCH-A", "LOT-A1", "PRODUCT-A", "CONSUME", 2, 10, "KNOWN", 20, new Date("2026-01-01T00:00:00Z"), new Date("2026-01-01T00:00:00Z"), "", 2000],
      ["ALLOC-A2", "RUN-OLD-A", "DISPATCH-A", "LOT-A2", "PRODUCT-A", "CONSUME", 1, 12, "KNOWN", 12, new Date("2026-01-01T00:00:00Z"), new Date("2026-01-01T00:00:00Z"), "", 1200],
      ["ALLOC-B", "RUN-LATEST", "UNRELATED-DISPATCH-B", "LOT-B", "PRODUCT-B", "CONSUME", 5, 7, "KNOWN", 35, new Date("2026-01-02T00:00:00Z"), new Date("2026-01-02T00:00:00Z"), "", 3500],
      ["ALLOC-A-RESTORE", "RUN-LATEST", "DISPATCH-A", "LOT-A1", "PRODUCT-A", "RESTORE", 1, 10, "KNOWN", 10, new Date("2026-01-02T00:00:00Z"), new Date("2026-01-02T00:00:00Z"), "ALLOC-A1", 1000]
    ];
    var lotsById = {
      "LOT-A1": ["LOT-A1", "PRODUCT-A", "RECEIPT-A1", "SUPPLY_RECEIVE", "SUPPLY-A", "PACK-A", new Date("2025-12-01T00:00:00Z"), new Date("2025-12-01T00:00:00Z"), 10, 10, "KNOWN", "RUB", "", 8, 10000],
      "LOT-A2": ["LOT-A2", "PRODUCT-A", "RECEIPT-A2", "SUPPLY_RECEIVE", "SUPPLY-A", "PACK-A", new Date("2025-12-02T00:00:00Z"), new Date("2025-12-02T00:00:00Z"), 10, 12, "KNOWN", "RUB", "", 9, 12000]
    };
    try {
      di3ReadRowsByColumnValues_ = function (sheetName, columnIndex, values) {
        if (sheetName === "StockAllocations" && columnIndex === 2) {
          return allocations.filter(function (row) { return values.indexOf(String(row[2])) >= 0; })
            .map(function (row, index) { return { values: row, row_number: index + 2 }; });
        }
        if (sheetName === "StockLots" && columnIndex === 0) {
          return values.filter(function (lotId) { return !!lotsById[String(lotId)]; })
            .map(function (lotId, index) { return { values: lotsById[String(lotId)], row_number: index + 2 }; });
        }
        throw new Error("Unexpected test read: " + sheetName + "/" + columnIndex);
      };
      di3GetLatestFifoAllocationRun_ = function () {
        latestRunLookups++;
        return { run_id: "RUN-LATEST", run_sequence: 99 };
      };
      di3GetNextMovementDisplayCodeSequence_ = function () { return 100; };
      di3MakeUuid_ = function () { uuidSequence++; return "TEST-UUID-" + uuidSequence; };

      var payload = di3BuildOrderReturnPayload_({ order_id: "ORDER-A", order_number: "A-001" }, [{
        order_item_id: "ITEM-A", product_id: "PRODUCT-A", product_label_snapshot: "Product A",
        quantity: 3, dispatch_movement_id: "DISPATCH-A"
      }], new Date("2026-01-03T00:00:00Z"));

      equal(latestRunLookups, 0, "Return payload must not depend on the globally latest FIFO run");
      equal(payload.lines.length, 2);
      equal(payload.lines.reduce(function (sum, line) { return sum + line.quantity; }, 0), 3);
      equal(payload.source_fifo_run_id, "RUN-OLD-A");
      equal(payload.source_fifo_run_ids.join("|"), "RUN-OLD-A");
      equal(payload.lines[0].source_lot_id, "LOT-A1");
      equal(payload.lines[1].source_lot_id, "LOT-A2");
      equal(payload.lines.every(function (line) { return line.original_dispatch_movement_id === "DISPATCH-A"; }), true);
    } finally {
      di3ReadRowsByColumnValues_ = originalReadRows;
      di3GetLatestFifoAllocationRun_ = originalGetLatestRun;
      di3GetNextMovementDisplayCodeSequence_ = originalGetSequence;
      di3MakeUuid_ = originalMakeUuid;
    }
  });

  test("common platform surcharge rates 5, 9 and 10 percent are calculated on gross goods", function () {
    [5, 9, 10].forEach(function (rate) {
      var plan = di3BuildOrderFinancialPlan_({
        commission_enabled: true, commission_rate: rate / 100,
        lines: [{ product_id: "P" + rate, quantity: 1, sale_unit_price: 100 }]
      });
      equal(plan.commission_amount, rate);
      equal(plan.payable_total, 100 + rate);
      equal(plan.seller_revenue_estimate, 100);
      equal(plan.estimated_profit, "");
    });
  });

  test("platform surcharge increases buyer quote but is excluded from seller profit", function () {
    var plan = di3BuildOrderFinancialPlan_({
      commission_enabled: true, commission_rate: 0.09,
      discount_enabled: true, discount_rate: 0.05,
      lines: [{ product_id: "P1", quantity: 10, sale_unit_price: 100, estimated_unit_cost: 60 }]
    });
    equal(plan.goods_amount, 1000);
    equal(plan.commission_amount, 90);
    equal(plan.discount_amount, 50);
    equal(plan.payable_total, 1040);
    equal(plan.seller_revenue_estimate, 950);
    equal(plan.estimated_profit, 350);
  });
  test("shared event date-time parser requires strict HH:mm and normalizes seconds", function () {
    var originalUtilities = globalThis.Utilities;
    var originalTimezone = typeof globalThis.di3GetConfiguredTimeZone === "function" ? globalThis.di3GetConfiguredTimeZone : null;
    try {
      di3GetConfiguredTimeZone = function () { return "Test/Zone"; };
      globalThis.Utilities = {
        formatDate: function (date, timezone, pattern) {
          if (pattern === "yyyy-MM-dd") return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-" + String(date.getUTCDate()).padStart(2, "0");
          if (pattern === "yyyy-MM-dd HH:mm") return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-" + String(date.getUTCDate()).padStart(2, "0") + " " + String(date.getUTCHours()).padStart(2, "0") + ":" + String(date.getUTCMinutes()).padStart(2, "0");
          return "";
        },
        parseDate: function (value) {
          var match = String(value).match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/);
          if (!match) return new Date(NaN);
          if (String(value) === "2026-03-29 02:30") return new Date(Date.UTC(2026, 2, 29, 3, 30, 0, 0));
          return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), 0, 0));
        }
      };
      var sourceDate = new Date(Date.UTC(2026, 10, 26, 18, 22, 43, 900));
      var result = di3BuildEffectiveDateTime_(sourceDate, "09:45", "Тест");
      equal(result.toISOString(), "2026-11-26T09:45:00.000Z");
      throws(function () { di3BuildEffectiveDateTime_(sourceDate, "", "Тест"); }, /HH:mm/);
      throws(function () { di3BuildEffectiveDateTime_(sourceDate, "9:45", "Тест"); }, /HH:mm/);
      throws(function () { di3BuildEffectiveDateTime_(sourceDate, "24:00", "Тест"); }, /HH:mm/);
      throws(function () {
        di3BuildEffectiveDateTime_(new Date(Date.UTC(2026, 2, 29, 12, 0, 0)), "02:30", "DST");
      }, /не существует/);
    } finally {
      globalThis.Utilities = originalUtilities;
      if (originalTimezone) globalThis.di3GetConfiguredTimeZone = originalTimezone;
      else delete globalThis.di3GetConfiguredTimeZone;
    }
  });

  test("historical sale request hash binds business date and both historical event timestamps", function () {
    var originalHash = di3BuildManualOperationPayloadHash_;
    var originalBusinessDate = di3FormatBusinessDate_;
    var originalToDate = di3ToDate_;
    try {
      di3BuildManualOperationPayloadHash_ = function (value) { return JSON.stringify(value); };
      di3FormatBusinessDate_ = function (value) { return String(value); };
      di3ToDate_ = function (value) { return value instanceof Date ? value : new Date(value); };
      var base = {
        request_token: "HIST-1", business_date: "2026-01-02", historical_mode: true,
        historical_dispatched_at: "2026-01-02T12:00:00.000Z",
        historical_completed_at: "2026-01-03T09:00:00.000Z",
        lines: [{ product_id: "P1", quantity: 1, sale_unit_price: 100 }]
      };
      var original = di3BuildOrderRequestHash_(base);
      var changedBusinessDate = Object.assign({}, base, { business_date: "2026-01-01" });
      var changedDispatch = Object.assign({}, base, { historical_dispatched_at: "2026-01-02T12:01:00.000Z" });
      var changedCompletion = Object.assign({}, base, { historical_completed_at: "2026-01-03T09:01:00.000Z" });
      equal(di3BuildOrderRequestHash_(changedBusinessDate) === original, false);
      equal(di3BuildOrderRequestHash_(changedDispatch) === original, false);
      equal(di3BuildOrderRequestHash_(changedCompletion) === original, false);
      equal(di3BuildOrderRequestHash_(base), original);
    } finally {
      di3BuildManualOperationPayloadHash_ = originalHash;
      di3FormatBusinessDate_ = originalBusinessDate;
      di3ToDate_ = originalToDate;
    }
  });

  test("historical mode bypasses only the created_at lower bound for dispatch", function () {
    var originalMillis = di3ToMillis_;
    var originalItems = di3GetOrderItems_;
    var eventAt = new Date("2026-01-02T10:00:00.000Z");
    var order = { order_id: "HIST-ORDER", order_number: "H-1", status: DI3_ORDER_STATUS.NEW,
      created_at: new Date("2026-01-03T10:00:00.000Z") };
    try {
      di3ToMillis_ = function (value) { return new Date(value).getTime(); };
      di3GetOrderItems_ = function () { return []; };
      throws(function () { di3DispatchOrder_(order, eventAt); }, /раньше создания заказа/);
      throws(function () { di3DispatchOrder_(order, eventAt, { allowHistoricalBackdate: true }); }, /нет товарных позиций/);
    } finally {
      di3ToMillis_ = originalMillis;
      di3GetOrderItems_ = originalItems;
    }
  });

  test("prepared dispatch retry rejects a changed immutable timestamp", function () {
    var originals = {
      millis: di3ToMillis_, items: di3GetOrderItems_,
      pending: typeof globalThis.di3AssertNoOtherPendingStockOperations_ === "function" ? globalThis.di3AssertNoOtherPendingStockOperations_ : null,
      getOperation: di3GetOrderOperationByKey_,
      readPayload: typeof globalThis.di3ReadVerifiedOperationPayload === "function" ? globalThis.di3ReadVerifiedOperationPayload : null,
      complete: di3CompleteOrderDispatch_
    };
    var savedAt = "2026-01-02T10:00:00.000Z";
    var order = { order_id: "RETRY-ORDER", order_number: "R-1", status: DI3_ORDER_STATUS.NEW,
      created_at: new Date("2026-01-01T10:00:00.000Z") };
    try {
      di3ToMillis_ = function (value) { return new Date(value).getTime(); };
      di3GetOrderItems_ = function () { return [{ order_item_id: "I1", product_id: "P1", quantity: 1 }]; };
      globalThis.di3AssertNoOtherPendingStockOperations_ = function () { return true; };
      di3GetOrderOperationByKey_ = function () { return { values: ["OP-1", "KEY", "ORDER_DISPATCH", "ORDER", "RETRY-ORDER", "PREPARED"] }; };
      globalThis.di3ReadVerifiedOperationPayload = function () { return { dispatched_at: savedAt, historical_mode: false }; };
      di3CompleteOrderDispatch_ = function () { return { status: "COMMITTED" }; };
      throws(function () { di3DispatchOrder_(order, new Date("2026-01-02T10:01:00.000Z")); }, /другим временем/);
    } finally {
      di3ToMillis_ = originals.millis;
      di3GetOrderItems_ = originals.items;
      if (originals.pending) globalThis.di3AssertNoOtherPendingStockOperations_ = originals.pending;
      else delete globalThis.di3AssertNoOtherPendingStockOperations_;
      di3GetOrderOperationByKey_ = originals.getOperation;
      if (originals.readPayload) globalThis.di3ReadVerifiedOperationPayload = originals.readPayload;
      else delete globalThis.di3ReadVerifiedOperationPayload;
      di3CompleteOrderDispatch_ = originals.complete;
    }
  });

  test("in-transit order resumes a prepared dispatch operation before historical completion", function () {
    var originals = {
      millis: di3ToMillis_,
      getOperation: di3GetOrderOperationByKey_,
      readPayload: typeof globalThis.di3ReadVerifiedOperationPayload === "function" ? globalThis.di3ReadVerifiedOperationPayload : null,
      pending: typeof globalThis.di3AssertNoOtherPendingStockOperations_ === "function" ? globalThis.di3AssertNoOtherPendingStockOperations_ : null,
      complete: di3CompleteOrderDispatch_
    };
    var savedAt = "2026-01-02T10:00:00.000Z";
    var completed = 0;
    var order = {
      order_id: "HIST-RECOVERY",
      order_number: "H-R1",
      status: DI3_ORDER_STATUS.IN_TRANSIT,
      dispatched_at: new Date(savedAt),
      created_at: new Date("2026-01-03T10:00:00.000Z")
    };
    try {
      di3ToMillis_ = function (value) { return new Date(value).getTime(); };
      globalThis.di3AssertNoOtherPendingStockOperations_ = function () { return true; };
      di3GetOrderOperationByKey_ = function () {
        return { values: ["OP-HIST", "ORDER_DISPATCH:HIST-RECOVERY", "ORDER_DISPATCH", "ORDER", "HIST-RECOVERY", "PREPARED"] };
      };
      globalThis.di3ReadVerifiedOperationPayload = function () {
        return { dispatched_at: savedAt, historical_mode: true };
      };
      di3CompleteOrderDispatch_ = function () { completed++; return { status: "COMMITTED" }; };

      var result = di3DispatchOrder_(order, new Date(savedAt), { allowHistoricalBackdate: true });
      equal(result.status, "COMMITTED");
      equal(completed, 1);

      globalThis.di3ReadVerifiedOperationPayload = function () {
        return { dispatched_at: savedAt, historical_mode: false };
      };
      throws(function () {
        di3DispatchOrder_(order, new Date(savedAt), { allowHistoricalBackdate: true });
      }, /Режим повторной отправки не совпадает/);
      equal(completed, 1);
    } finally {
      di3ToMillis_ = originals.millis;
      di3GetOrderOperationByKey_ = originals.getOperation;
      if (originals.readPayload) globalThis.di3ReadVerifiedOperationPayload = originals.readPayload;
      else delete globalThis.di3ReadVerifiedOperationPayload;
      if (originals.pending) globalThis.di3AssertNoOtherPendingStockOperations_ = originals.pending;
      else delete globalThis.di3AssertNoOtherPendingStockOperations_;
      di3CompleteOrderDispatch_ = originals.complete;
    }
  });


  test("stored unit price and line revenue use the same cent-rounded unit price", function () {
    var plan = di3BuildOrderFinancialPlan_({
      commission_paid_by_buyer: true,
      commission_rate: 0,
      lines: [{ product_id: "ROUND-UNIT", quantity: 3, sale_unit_price: 0.005 }]
    });
    equal(plan.lines[0].sale_unit_price, 0.01);
    equal(plan.lines[0].line_revenue, 0.03);
    equal(plan.goods_amount, 0.03);
  });

  test("order FIFO projection read-back rejects missing, duplicate and altered rows", function () {
    var originalRead = di3ReadRowsByColumnValues_;
    var expected = [
      { values: ["I-1", "O-1", "P1", 100, "COMPLETE"] },
      { values: ["I-2", "O-1", "P2", 200, "COMPLETE"] }
    ];
    try {
      di3ReadRowsByColumnValues_ = function () { return expected.map(function (entry) { return { values: entry.values.slice() }; }); };
      equal(di3AssertOrderProjectionRowsPersisted_("OrderCostSnapshots", 0, expected, "test"), 2);

      di3ReadRowsByColumnValues_ = function () { return [{ values: expected[0].values.slice() }]; };
      throws(function () { di3AssertOrderProjectionRowsPersisted_("OrderCostSnapshots", 0, expected, "test"); }, /не подтверждена сохранённая строка I-2/);

      di3ReadRowsByColumnValues_ = function () { return [
        { values: expected[0].values.slice() }, { values: expected[0].values.slice() },
        { values: expected[1].values.slice() }
      ]; };
      throws(function () { di3AssertOrderProjectionRowsPersisted_("OrderCostSnapshots", 0, expected, "test"); }, /повторная или пустая строка/);

      di3ReadRowsByColumnValues_ = function () { return [
        { values: expected[0].values.slice() }, { values: ["I-2", "O-1", "P2", 999, "COMPLETE"] }
      ]; };
      throws(function () { di3AssertOrderProjectionRowsPersisted_("OrderCostSnapshots", 0, expected, "test"); }, /не подтверждена сохранённая строка I-2/);
    } finally { di3ReadRowsByColumnValues_ = originalRead; }
  });

  test("order FIFO snapshot remains pending when only part of the order has dispatch links", function () {
    equal(di3ResolveOrderFifoSnapshotStatus_({
      count: 2, dispatched: 1, complete: 1, partial: false, unknown: false
    }), "PENDING");
    equal(di3ResolveOrderFifoSnapshotStatus_({
      count: 2, dispatched: 2, complete: 2, partial: false, unknown: false
    }), "COMPLETE");
    equal(di3ResolveOrderFifoSnapshotStatus_({
      count: 2, dispatched: 2, complete: 1, partial: false, unknown: true
    }), "PARTIAL");
    equal(di3ResolveOrderFifoSnapshotStatus_({
      count: 2, dispatched: 0, complete: 0, partial: false, unknown: false
    }), "NOT_DISPATCHED");
  });

  test("order create recovery compares immutable fields and tolerates mutable lifecycle fields", function () {
    var expected = ["I1", "O1", 1, "P1", "Label", 2, 10, 20, 4, 8, "COMPLETE", "", "", "NOT_DISPATCHED"];
    var actual = expected.slice();
    actual[11] = "DISPATCH-MOVEMENT";
    actual[13] = "DISPATCHED";
    equal(di3OrderCreateCellEquals_(100, 100), true);
    equal(di3OrderCreateCellEquals_(new Date("2026-01-01T00:00:00.000Z"), new Date("2026-01-01T00:00:00.000Z")), true);
    di3AssertOrderCreateImmutableRow_(actual, expected, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "позиции заказа");
    actual[5] = 3;
    throws(function () {
      di3AssertOrderCreateImmutableRow_(actual, expected, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "позиции заказа");
    }, /не совпадает с неизменяемым payload/);
  });

  test("order draft payload caches FIFO valuation by product", function () {
    var source = di3BuildOrderDraftPayload_.toString();
    equal(source.indexOf("var valuationByProductId = Object.create(null)") >= 0, true);
    equal(source.indexOf("var valuation = valuationByProductId[productId]") >= 0, true);
    equal(source.indexOf("var valuation = di3GetProductFifoValuation(productId)", source.indexOf("Object.keys(quantitiesByProduct)")) === -1, true);
  });


  test("order FIFO snapshots register through the decoupled replay projection hook", function () {
    var hooks = DI3_FIFO_REPLAY_PROJECTION_HOOKS_;
    var original = hooks.ORDER_FIFO_SNAPSHOTS;
    equal(typeof original, "function");
    var received = null;
    try {
      hooks.ORDER_FIFO_SNAPSHOTS = function (context) { received = context; };
      var result = di3RunFifoReplayProjectionHooks({
        reason: "TEST_REPLAY",
        run_id: "FIFO-TEST-1",
        product_ids: ["P-1", "P-2"]
      });
      equal(result.executed, 1);
      equal(result.hook_keys[0], "ORDER_FIFO_SNAPSHOTS");
      equal(received.reason, "TEST_REPLAY");
      equal(received.run_id, "FIFO-TEST-1");
      equal(received.product_ids.join(","), "P-1,P-2");
    } finally {
      hooks.ORDER_FIFO_SNAPSHOTS = original;
    }
  });

  test("Order Workspace refresh uses the public workflow facade", function () {
    var original = di3RefreshAllOrderFifoSnapshots_;
    var calls = 0;
    try {
      di3RefreshAllOrderFifoSnapshots_ = function () { calls++; return { orders: 1, items: 2, snapshots: 3 }; };
      var result = di3RefreshOrderFifoSnapshots();
      equal(calls, 1);
      equal(result.orders, 1);
      equal(result.items, 2);
      equal(result.snapshots, 3);
    } finally {
      di3RefreshAllOrderFifoSnapshots_ = original;
    }
  });

  function withOrderHistoryStore(callback) {
    var originals = {
      read: di3ReadRowsByColumnValue,
      append: di3AppendTableRows,
      makeUuid: di3MakeUuid,
      toMillis: di3ToMillis,
      actor: di3GetActorEmail
    };
    var rows = [];
    var uuidSequence = 0;
    var appendBehavior = "PERSIST";
    di3ReadRowsByColumnValue = function (tableName, columnIndex, value) {
      if (tableName !== "DocumentStatusHistory") throw new Error("Unexpected table read: " + tableName);
      return rows.map(function (row, index) {
        return { values: row, row_number: index + 2 };
      }).filter(function (match) {
        return String(match.values[columnIndex] || "") === String(value || "");
      });
    };
    di3AppendTableRows = function (tableName, batch) {
      if (tableName !== "DocumentStatusHistory") throw new Error("Unexpected table append: " + tableName);
      if (appendBehavior === "THROW_BEFORE") throw new Error("append failed before persistence");
      batch.forEach(function (row) { rows.push(row.slice()); });
      if (appendBehavior === "THROW_AFTER") throw new Error("append acknowledgement lost");
    };
    di3MakeUuid = function () { uuidSequence++; return "ORDER-HISTORY-" + uuidSequence; };
    di3ToMillis = function (value) { return new Date(value).getTime(); };
    di3GetActorEmail = function () { return "order-history-test@example.com"; };
    try {
      callback({
        rows: rows,
        setAppendBehavior: function (value) { appendBehavior = value; }
      });
    } finally {
      di3ReadRowsByColumnValue = originals.read;
      di3AppendTableRows = originals.append;
      di3MakeUuid = originals.makeUuid;
      di3ToMillis = originals.toMillis;
      di3GetActorEmail = originals.actor;
    }
  }

  test("order status history verifies the complete identity of an existing event", function () {
    withOrderHistoryStore(function (store) {
      var at = new Date("2026-01-02T10:00:00.000Z");
      store.rows.push(["H-1", "ORDER", "ORDER-1", "Новый", "В пути", at, "actor", "OP-1", "Склад списан по FIFO при отправке заказа"]);
      equal(di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути", at, "OP-1",
        "Склад списан по FIFO при отправке заказа"), false);
      equal(store.rows.length, 1);
    });
  });

  test("order status history fails closed when the same target status has a mismatched event identity", function () {
    withOrderHistoryStore(function (store) {
      var at = new Date("2026-01-02T10:00:00.000Z");
      store.rows.push(["H-1", "ORDER", "ORDER-1", "", "В пути", at, "actor", "", "legacy"]);
      throws(function () {
        di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути", at, "OP-1",
          "Склад списан по FIFO при отправке заказа");
      }, /не совпадает с ожидаемым переходом/);
      equal(store.rows.length, 1);
    });
  });

  test("order status history recovers a lost append acknowledgement by exact read-back", function () {
    withOrderHistoryStore(function (store) {
      var at = new Date("2026-01-02T10:00:00.000Z");
      store.setAppendBehavior("THROW_AFTER");
      equal(di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути", at, "",
        "Склад списан по FIFO при отправке заказа"), true);
      equal(store.rows.length, 1);
      equal(di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути", at, "",
        "Склад списан по FIFO при отправке заказа"), false);
      equal(store.rows.length, 1);
    });
  });

  test("order status history rejects a duplicated history_id during read-back", function () {
    withOrderHistoryStore(function (store) {
      var at = new Date("2026-01-02T10:00:00.000Z");
      store.rows.push(["H-DUP", "ORDER", "ORDER-1", "Новый", "В пути", at, "actor", "", "comment"]);
      store.rows.push(["H-DUP", "SUPPLY", "SUPPLY-1", "", "Создана", at, "actor", "", "comment"]);
      throws(function () {
        di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути", at, "", "comment");
      }, /history_id/);
      equal(store.rows.length, 2);
    });
  });

  test("order status history propagates an append failure when no event was persisted", function () {
    withOrderHistoryStore(function (store) {
      store.setAppendBehavior("THROW_BEFORE");
      throws(function () {
        di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути",
          new Date("2026-01-02T10:00:00.000Z"), "", "comment");
      }, /append failed before persistence/);
      equal(store.rows.length, 0);
    });
  });

  test("order status recovery rebuilds dispatch identity from the unique committed immutable payload", function () {
    var originalReadRows = di3ReadRowsByColumnValues;
    var originalReadPayload = typeof globalThis.di3ReadVerifiedOperationPayload === "function" ? globalThis.di3ReadVerifiedOperationPayload : null;
    var originalEnsure = di3EnsureOrderStatusHistory_;
    var captured = null;
    var at = new Date("2026-01-02T10:00:00.000Z");
    try {
      di3ReadRowsByColumnValues = function (table, column, keys) {
        equal(table, "Operations");
        equal(column, 1);
        equal(keys[0], "ORDER_DISPATCH:ORDER-1");
        return [{ row_number: 7, values: ["OP-1", "ORDER_DISPATCH:ORDER-1", "ORDER_DISPATCH", "ORDER", "ORDER-1", "COMMITTED", "hash"] }];
      };
      globalThis.di3ReadVerifiedOperationPayload = function () {
        return { order_id: "ORDER-1", dispatched_at: at.toISOString() };
      };
      di3EnsureOrderStatusHistory_ = function (orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
        captured = [orderId, oldStatus, newStatus, effectiveAt, operationId, comment];
        return true;
      };
      di3EnsureOrderStatusHistoryForCurrentState_({
        order_id: "ORDER-1", status: DI3_ORDER_STATUS.IN_TRANSIT, dispatched_at: at
      }, DI3_ORDER_STATUS.IN_TRANSIT);
      equal(captured[0], "ORDER-1");
      equal(captured[1], DI3_ORDER_STATUS.NEW);
      equal(captured[2], DI3_ORDER_STATUS.IN_TRANSIT);
      equal(captured[4], "OP-1");
      equal(captured[5], "Склад списан по FIFO при отправке заказа");
    } finally {
      di3ReadRowsByColumnValues = originalReadRows;
      if (originalReadPayload) globalThis.di3ReadVerifiedOperationPayload = originalReadPayload;
      else delete globalThis.di3ReadVerifiedOperationPayload;
      di3EnsureOrderStatusHistory_ = originalEnsure;
    }
  });

  test("order status recovery fails closed when the dispatch operation is missing", function () {
    var originalReadRows = di3ReadRowsByColumnValues;
    try {
      di3ReadRowsByColumnValues = function () { return []; };
      throws(function () {
        di3EnsureOrderStatusHistoryForCurrentState_({
          order_id: "ORDER-MISSING", status: DI3_ORDER_STATUS.IN_TRANSIT,
          dispatched_at: new Date("2026-01-02T10:00:00.000Z")
        }, DI3_ORDER_STATUS.IN_TRANSIT);
      }, /требуется ровно одна операция/);
    } finally {
      di3ReadRowsByColumnValues = originalReadRows;
    }
  });

  test("order status recovery fails closed when duplicate dispatch operation keys exist", function () {
    var originalReadRows = di3ReadRowsByColumnValues;
    var row = ["OP-1", "ORDER_DISPATCH:ORDER-DUP", "ORDER_DISPATCH", "ORDER", "ORDER-DUP", "COMMITTED", "hash"];
    try {
      di3ReadRowsByColumnValues = function () { return [
        { row_number: 7, values: row.slice() },
        { row_number: 8, values: row.slice() }
      ]; };
      throws(function () {
        di3EnsureOrderStatusHistoryForCurrentState_({
          order_id: "ORDER-DUP", status: DI3_ORDER_STATUS.IN_TRANSIT,
          dispatched_at: new Date("2026-01-02T10:00:00.000Z")
        }, DI3_ORDER_STATUS.IN_TRANSIT);
      }, /требуется ровно одна операция/);
    } finally {
      di3ReadRowsByColumnValues = originalReadRows;
    }
  });

  test("order status recovery derives non-stock predecessor without inventing an operation id", function () {
    var originalEnsure = di3EnsureOrderStatusHistory_;
    var captured = null;
    var at = new Date("2026-01-02T10:00:00.000Z");
    try {
      di3EnsureOrderStatusHistory_ = function (orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
        captured = [orderId, oldStatus, newStatus, effectiveAt, operationId, comment];
        return true;
      };
      di3EnsureOrderStatusHistoryForCurrentState_({
        order_id: "ORDER-2", status: DI3_ORDER_STATUS.RETURNING, returning_at: at
      }, DI3_ORDER_STATUS.RETURNING);
      equal(captured[1], DI3_ORDER_STATUS.IN_TRANSIT);
      equal(captured[2], DI3_ORDER_STATUS.RETURNING);
      equal(captured[4], "");
      equal(captured[5], "Изменение статуса заказа");
    } finally {
      di3EnsureOrderStatusHistory_ = originalEnsure;
    }
  });

  test("order status history accepts a known prior recovery comment only with exact transition identity", function () {
    withOrderHistoryStore(function (store) {
      var at = new Date("2026-01-02T10:00:00.000Z");
      store.rows.push(["H-LEGACY", "ORDER", "ORDER-1", "Новый", "В пути", at, "actor", "OP-1", "Восстановление истории отправки заказа"]);
      equal(di3EnsureOrderStatusHistory_("ORDER-1", "Новый", "В пути", at, "OP-1",
        "Склад списан по FIFO при отправке заказа"), false);
      equal(store.rows.length, 1);
    });
  });

  test("same-status retry for a new order does not invent a predecessor event", function () {
    equal(di3EnsureOrderStatusHistoryForCurrentState_({
      order_id: "ORDER-NEW", status: DI3_ORDER_STATUS.NEW
    }, DI3_ORDER_STATUS.NEW), false);
  });

  test("same-status order recovery resumes PREPARED and RETRYABLE stock operations", function () {
    equal(di3IsOrderOperationPending_({ values: ["OP-1", "", "", "", "", "PREPARED"] }), true);
    equal(di3IsOrderOperationPending_({ values: ["OP-2", "", "", "", "", "RETRYABLE"] }), true);
    equal(di3IsOrderOperationPending_({ values: ["OP-3", "", "", "", "", "COMMITTED"] }), false);
    equal(di3IsOrderOperationPending_({ values: ["OP-4", "", "", "", "", "QUARANTINED"] }), false);
    equal(di3IsOrderOperationPending_(null), false);
  });

  test("order status recovery rejects a dispatch operation with mismatched document metadata", function () {
    var originalReadRows = di3ReadRowsByColumnValues;
    try {
      di3ReadRowsByColumnValues = function () {
        return [{ row_number: 7, values: ["OP-1", "ORDER_DISPATCH:ORDER-1", "ORDER_RETURN", "ORDER", "ORDER-1", "COMMITTED", "hash"] }];
      };
      throws(function () {
        di3EnsureOrderStatusHistoryForCurrentState_({
          order_id: "ORDER-1", status: DI3_ORDER_STATUS.IN_TRANSIT,
          dispatched_at: new Date("2026-01-02T10:00:00.000Z")
        }, DI3_ORDER_STATUS.IN_TRANSIT);
      }, /не совпадает с ожидаемым типом и документом/);
    } finally {
      di3ReadRowsByColumnValues = originalReadRows;
    }
  });

  test("order return history recovery requires the unique committed return payload", function () {
    var originalReadRows = di3ReadRowsByColumnValues;
    var originalReadPayload = typeof globalThis.di3ReadVerifiedOperationPayload === "function" ? globalThis.di3ReadVerifiedOperationPayload : null;
    var originalEnsure = di3EnsureOrderStatusHistory_;
    var captured = null;
    var at = new Date("2026-01-02T10:00:00.000Z");
    try {
      di3ReadRowsByColumnValues = function (table, column, keys) {
        equal(table, "Operations");
        equal(column, 1);
        equal(keys[0], "ORDER_RETURN:ORDER-RETURN-1");
        return [{ row_number: 9, values: ["OP-RETURN-1", "ORDER_RETURN:ORDER-RETURN-1", "ORDER_RETURN", "ORDER", "ORDER-RETURN-1", "COMMITTED", "hash"] }];
      };
      globalThis.di3ReadVerifiedOperationPayload = function () {
        return { order_id: "ORDER-RETURN-1", returned_at: at.toISOString() };
      };
      di3EnsureOrderStatusHistory_ = function (orderId, oldStatus, newStatus, effectiveAt, operationId, comment) {
        captured = [orderId, oldStatus, newStatus, effectiveAt, operationId, comment];
        return true;
      };
      di3EnsureOrderStatusHistoryForCurrentState_({
        order_id: "ORDER-RETURN-1", status: DI3_ORDER_STATUS.RETURNED, returned_at: at
      }, DI3_ORDER_STATUS.RETURNED);
      equal(captured[1], DI3_ORDER_STATUS.RETURNING);
      equal(captured[2], DI3_ORDER_STATUS.RETURNED);
      equal(captured[4], "OP-RETURN-1");
      equal(captured[5], "Товар физически вернулся; восстановлены исходные FIFO-слои");
    } finally {
      di3ReadRowsByColumnValues = originalReadRows;
      if (originalReadPayload) globalThis.di3ReadVerifiedOperationPayload = originalReadPayload;
      else delete globalThis.di3ReadVerifiedOperationPayload;
      di3EnsureOrderStatusHistory_ = originalEnsure;
    }
  });

  var report = { passed: passed, failed: failures.length, failures: failures };
  if (failures.length) throw new Error("Order-domain tests failed: " + JSON.stringify(failures));
  return report;
}
