/**
 * Data-driven tests for di3GetFinanceDashboardData (RC9 WP-1).
 * Node only: run tools/run_finance_dashboard_tests.js, which provides di3TestHost.
 * Expected money values are literal kopecks; formulas are not re-implemented here.
 */
function di3RunFinanceDashboardDataTests() {
  if (typeof di3TestHost === "undefined") {
    throw new Error("Эти тесты запускаются только через tools/run_finance_dashboard_tests.js.");
  }
  var passed = 0;
  var failed = [];

  function test(name, callback) {
    try { di3TestHost.setScriptTimeZone("Europe/Moscow"); callback(); passed++; }
    catch (error) { failed.push({ name: name, error: error.message || String(error) }); }
  }
  function equal(actual, expected, message) {
    if (actual !== expected) throw new Error((message || "Values differ") + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
  function fields(actual, expected, label) {
    Object.keys(expected).forEach(function (key) { equal(actual[key], expected[key], (label || "metrics") + "." + key); });
  }
  function hasWarning(data, fragment) {
    equal(data.warnings.some(function (w) { return w.indexOf(fragment) !== -1; }), true, "Warning containing «" + fragment + "», got " + JSON.stringify(data.warnings));
  }
  var at = di3TestHost.date;

  function row(table, values) {
    var schema = DI3_TABLE_SCHEMAS[table];
    Object.keys(values).forEach(function (key) {
      if (schema.indexOf(key) === -1) throw new Error("Fixture: " + table + " has no column " + key);
    });
    return schema.map(function (column) { return values[column] === undefined ? "" : values[column]; });
  }
  function product(id) {
    return row("Products", { product_id: id, identity_key: "key-" + id, brand: "Brand", model: id, active: true });
  }
  function order(id, overrides) {
    var values = {
      order_id: id, order_number: id, status: DI3_ORDER_STATUS.COMPLETED, completed_at: at("2026-03-10T12:00:00+03:00"),
      commission_amount: 30, discount_amount: 0, seller_revenue: 300, platform_commission_realized: 30,
      buyer_paid_total: 330, commission_payer: "BUYER"
    };
    Object.keys(overrides || {}).forEach(function (key) { values[key] = overrides[key]; });
    return row("V3_Orders", values);
  }
  function item(id, orderId, overrides) {
    var values = { order_item_id: id, order_id: orderId, line_no: 1, product_id: "P1", quantity: 10, sale_unit_price: 30, line_revenue: 300 };
    Object.keys(overrides || {}).forEach(function (key) { values[key] = overrides[key]; });
    return row("V3_OrderItems", values);
  }
  function snapshot(itemId, minor, overrides) {
    var values = { snapshot_id: "S-" + itemId, order_item_id: itemId, calculation_version: 1, cost_amount_minor: minor, cost_status: "COMPLETE" };
    Object.keys(overrides || {}).forEach(function (key) { values[key] = overrides[key]; });
    return row("OrderCostSnapshots", values);
  }
  function load(tables) {
    var all = { Products: [product("P1"), product("P2"), product("P3")], V3_Orders: [], V3_OrderItems: [], OrderCostSnapshots: [], V3_Supplies: [], V3_SupplyItems: [] };
    Object.keys(tables || {}).forEach(function (key) { all[key] = tables[key]; });
    di3TestHost.setTables(all);
  }
  /** One completed order, one line of 10 × 30, FIFO cost 105. */
  function loadSingle(orderValues, itemValues, snapshots) {
    load({ V3_Orders: [order("O1", orderValues)], V3_OrderItems: [item("I1", "O1", itemValues)], OrderCostSnapshots: snapshots || [snapshot("I1", 10500)] });
  }
  function report(filters) {
    var query = { start_date: at("2026-03-01T00:00:00+03:00"), end_date: at("2026-03-31T00:00:00+03:00") };
    Object.keys(filters || {}).forEach(function (key) { query[key] = filters[key]; });
    return di3GetFinanceDashboardData(query);
  }

  var variants = [
    { name: "BUYER without discount", payer: "BUYER", discount: 0, paid: 330, revenue: 300, expected: { buyer_paid_minor: 33000, commission_minor: 3000, commission_buyer_paid_minor: 3000, commission_seller_paid_minor: 0, discount_minor: 0, seller_revenue_minor: 30000, known_cogs_minor: 10500, profit_minor: 19500, margin: 0.65 } },
    { name: "SELLER without discount", payer: "SELLER", discount: 0, paid: 300, revenue: 270, expected: { buyer_paid_minor: 30000, commission_minor: 3000, commission_buyer_paid_minor: 0, commission_seller_paid_minor: 3000, discount_minor: 0, seller_revenue_minor: 27000, known_cogs_minor: 10500, profit_minor: 16500 } },
    { name: "BUYER with 10% seller discount", payer: "BUYER", discount: 30, paid: 300, revenue: 270, expected: { buyer_paid_minor: 30000, commission_minor: 3000, commission_buyer_paid_minor: 3000, commission_seller_paid_minor: 0, discount_minor: 3000, seller_revenue_minor: 27000, known_cogs_minor: 10500, profit_minor: 16500 } },
    { name: "SELLER with 10% seller discount", payer: "SELLER", discount: 30, paid: 270, revenue: 240, expected: { buyer_paid_minor: 27000, commission_minor: 3000, commission_buyer_paid_minor: 0, commission_seller_paid_minor: 3000, discount_minor: 3000, seller_revenue_minor: 24000, known_cogs_minor: 10500, profit_minor: 13500 } }
  ];

  variants.forEach(function (variant) {
    test(variant.name + ": stored settlement", function () {
      loadSingle({ commission_payer: variant.payer, discount_amount: variant.discount, seller_revenue: variant.revenue, buyer_paid_total: variant.paid });
      var data = report();
      fields(data.metrics, variant.expected);
      fields(data.metrics, { order_count: 1, item_count: 1, unknown_cost_lines: 0 });
      fields(data.monthly[0], { month: "2026-03", order_count: 1, commission_buyer_paid_minor: variant.payer === "BUYER" ? 3000 : 0, commission_seller_paid_minor: variant.payer === "SELLER" ? 3000 : 0, profit_minor: variant.expected.profit_minor, seller_revenue_minor: variant.expected.seller_revenue_minor }, "monthly");
      equal(data.warnings.length, 0, "warnings " + JSON.stringify(data.warnings));
    });

    test(variant.name + ": order plan from OrderDomain reconciles with Dashboard", function () {
      var plan = di3BuildOrderFinancialPlan_({
        lines: [{ product_id: "P1", quantity: 10, sale_unit_price: 30, current_sale_price: 30, estimated_unit_cost: 10.5, estimated_line_cost: 105, estimated_cost_status: "COMPLETE" }],
        commission_paid_by_buyer: variant.payer === "BUYER", commission_rate: 0.1,
        discount_enabled: variant.discount > 0, discount_rate: variant.discount > 0 ? 0.1 : 0
      });
      // Commission base is the goods amount BEFORE the seller discount.
      fields(plan, { goods_amount: 300, commission_amount: 30, discount_amount: variant.discount, commission_payer: variant.payer, payable_total: variant.paid, seller_revenue_estimate: variant.revenue }, "plan");
      loadSingle({ commission_payer: plan.commission_payer, commission_amount: plan.commission_amount, platform_commission_realized: plan.commission_amount, discount_amount: plan.discount_amount, buyer_paid_total: plan.payable_total, seller_revenue: plan.seller_revenue_estimate });
      var data = report();
      fields(data.metrics, variant.expected);
      equal(data.warnings.length, 0, "warnings " + JSON.stringify(data.warnings));
    });
  });

  test("BUYER and SELLER orders aggregate without double commission", function () {
    load({
      V3_Orders: [order("O1"), order("O2", { commission_payer: "SELLER", seller_revenue: 270, buyer_paid_total: 300 })],
      V3_OrderItems: [item("I1", "O1"), item("I2", "O2")],
      OrderCostSnapshots: [snapshot("I1", 10500), snapshot("I2", 10500)]
    });
    fields(report().metrics, { order_count: 2, buyer_paid_minor: 63000, commission_minor: 6000, commission_buyer_paid_minor: 3000, commission_seller_paid_minor: 3000, seller_revenue_minor: 57000, known_cogs_minor: 21000, profit_minor: 36000 });
  });

  ["NEW", "IN_TRANSIT", "RETURNING", "RETURNED", "CANCELLED"].forEach(function (status) {
    test("status " + status + " is not recognized even with a completion date", function () {
      loadSingle({ status: DI3_ORDER_STATUS[status] });
      var data = report();
      fields(data.metrics, { order_count: 0, item_count: 0, buyer_paid_minor: 0, commission_minor: 0, seller_revenue_minor: 0, known_cogs_minor: 0, profit_minor: 0 });
      equal(data.monthly.length, 0);
    });
  });

  test("blank payer is treated as BUYER", function () {
    loadSingle({ commission_payer: "" });
    fields(report().metrics, { buyer_paid_minor: 33000, seller_revenue_minor: 30000 });
  });

  test("unknown payer value falls back to BUYER", function () {
    loadSingle({ commission_payer: "OTHER" });
    fields(report().metrics, { buyer_paid_minor: 33000, seller_revenue_minor: 30000 });
  });

  test("kopeck remainders are allocated once across lines", function () {
    var line = { quantity: 1, sale_unit_price: 10, line_revenue: 10 };
    load({
      V3_Orders: [order("O1", { commission_amount: 1, platform_commission_realized: 1, discount_amount: 0.01, seller_revenue: 29.99, buyer_paid_total: 30.99 })],
      V3_OrderItems: ["P1", "P2", "P3"].map(function (id, i) {
        return item("I" + (i + 1), "O1", { line_no: i + 1, product_id: id, quantity: line.quantity, sale_unit_price: line.sale_unit_price, line_revenue: line.line_revenue });
      }),
      OrderCostSnapshots: [snapshot("I1", 100), snapshot("I2", 100), snapshot("I3", 100)]
    });
    fields(report().metrics, { buyer_paid_minor: 3099, commission_minor: 100, discount_minor: 1, seller_revenue_minor: 2999 });
    fields(report({ product_id: "P1" }).metrics, { buyer_paid_minor: 1033, commission_minor: 34, discount_minor: 1, seller_revenue_minor: 999 });
    fields(report({ product_id: "P2" }).metrics, { buyer_paid_minor: 1033, commission_minor: 33, discount_minor: 0, seller_revenue_minor: 1000 });
    fields(report({ product_id: "P3" }).metrics, { buyer_paid_minor: 1033, commission_minor: 33, discount_minor: 0, seller_revenue_minor: 1000 });
  });

  test("product filter takes only the matching line and its commission share", function () {
    load({
      V3_Orders: [order("O1", { commission_amount: 40, platform_commission_realized: 40, commission_payer: "SELLER", seller_revenue: 360, buyer_paid_total: 400 })],
      V3_OrderItems: [item("I1", "O1"), item("I2", "O1", { line_no: 2, product_id: "P2", quantity: 5, sale_unit_price: 20, line_revenue: 100 })],
      OrderCostSnapshots: [snapshot("I1", 10500), snapshot("I2", 4000)]
    });
    fields(report().metrics, { item_count: 2, seller_revenue_minor: 36000, commission_minor: 4000, commission_buyer_paid_minor: 0, commission_seller_paid_minor: 4000, profit_minor: 21500 });
    fields(report({ product_id: "P2" }).metrics, { order_count: 1, item_count: 1, buyer_paid_minor: 10000, commission_minor: 1000, commission_buyer_paid_minor: 0, commission_seller_paid_minor: 1000, seller_revenue_minor: 9000, known_cogs_minor: 4000, profit_minor: 5000 });
    fields(report({ product_id: "P3" }).metrics, { order_count: 0, item_count: 0, seller_revenue_minor: 0 });
  });

  function loadBoundaryOrders() {
    var times = ["2026-02-28T23:59:59.999+03:00", "2026-03-01T00:00:00.000+03:00", "2026-03-31T23:59:59.999+03:00", "2026-04-01T00:00:00.000+03:00"];
    load({
      V3_Orders: times.map(function (time, i) { return order("O" + (i + 1), { completed_at: at(time) }); }),
      V3_OrderItems: times.map(function (time, i) { return item("I" + (i + 1), "O" + (i + 1)); }),
      OrderCostSnapshots: times.map(function (time, i) { return snapshot("I" + (i + 1), 10500); })
    });
  }

  test("period includes both Moscow day boundaries and nothing outside them", function () {
    loadBoundaryOrders();
    var data = report();
    fields(data.metrics, { order_count: 2, seller_revenue_minor: 60000 });
    equal(data.monthly.map(function (m) { return m.month + ":" + m.order_count; }).join(","), "2026-03:2");
  });

  test("months are grouped by Moscow calendar date", function () {
    loadBoundaryOrders();
    var data = report({ start_date: at("2026-02-01T00:00:00+03:00"), end_date: at("2026-04-30T00:00:00+03:00") });
    equal(data.monthly.map(function (m) { return m.month + ":" + m.order_count; }).join(","), "2026-02:1,2026-03:2,2026-04:1");
  });

  test("start after end is rejected", function () {
    load();
    var message = "";
    try { report({ start_date: at("2026-04-01T00:00:00+03:00") }); } catch (error) { message = error.message; }
    equal(message.indexOf("позже") !== -1, true, "error message: " + message);
  });

  test("installation preflight accepts only the business script time zone (A-11 guard)", function () {
    load();
    equal(di3PreflightTimeZoneConfig().status, "READY");
    di3TestHost.setScriptTimeZone("UTC");
    equal(di3PreflightTimeZoneConfig().status, "BLOCKED");
  });

  test("settlement date is used when completion date is blank", function () {
    loadSingle({ completed_at: "", settlement_finalized_at: at("2026-03-12T10:00:00+03:00") });
    fields(report().metrics, { order_count: 1, seller_revenue_minor: 30000 });
  });

  test("completed order without any date is excluded with a warning", function () {
    loadSingle({ completed_at: "", settlement_finalized_at: "" });
    var data = report();
    equal(data.metrics.order_count, 0);
    hasWarning(data, "отсутствует дата завершения");
  });

  test("latest cost snapshot version wins regardless of row order", function () {
    loadSingle({}, {}, [snapshot("I1", 12000, { calculation_version: 2 }), snapshot("I1", 10500, { calculation_version: 1 })]);
    fields(report().metrics, { known_cogs_minor: 12000, profit_minor: 18000 });
    loadSingle({}, {}, [snapshot("I1", 10500, { calculation_version: 1 }), snapshot("I1", 12000, { calculation_version: 2 })]);
    fields(report().metrics, { known_cogs_minor: 12000, profit_minor: 18000 });
  });

  test("UNKNOWN cost blocks profit and margin but keeps revenue and known cost", function () {
    load({
      V3_Orders: [order("O1"), order("O2")],
      V3_OrderItems: [item("I1", "O1"), item("I2", "O2")],
      OrderCostSnapshots: [snapshot("I1", 10500), snapshot("I2", "", { cost_status: "UNKNOWN" })]
    });
    var data = report();
    fields(data.metrics, { seller_revenue_minor: 60000, known_cogs_minor: 10500, unknown_cost_lines: 1, profit_minor: null, margin: null });
    fields(data.monthly[0], { profit_minor: null, margin: null }, "monthly");
    hasWarning(data, "Неполная FIFO-себестоимость");
  });

  test("FREE (zero) cost is known and gives profit equal to revenue", function () {
    loadSingle({}, {}, [snapshot("I1", 0)]);
    fields(report().metrics, { known_cogs_minor: 0, unknown_cost_lines: 0, profit_minor: 30000, margin: 1 });
  });

  test("completed legacy item cost is used when there is no snapshot", function () {
    loadSingle({}, { actual_fifo_cost: 105, actual_fifo_cost_status: "COMPLETE" }, []);
    fields(report().metrics, { known_cogs_minor: 10500, profit_minor: 19500 });
  });

  test("incomplete snapshot is not replaced by the item cost", function () {
    loadSingle({}, { actual_fifo_cost: 105, actual_fifo_cost_status: "COMPLETE" }, [snapshot("I1", "", { cost_status: "UNKNOWN" })]);
    fields(report().metrics, { unknown_cost_lines: 1, profit_minor: null });
  });

  test("missing realized commission uses the document amount and warns", function () {
    loadSingle({ platform_commission_realized: "" });
    var data = report();
    fields(data.metrics, { commission_minor: 3000, buyer_paid_minor: 33000 });
    hasWarning(data, "фактическая комиссия не зафиксирована");
  });

  test("stored totals that disagree with lines are reported, not trusted", function () {
    loadSingle({ seller_revenue: 299, buyer_paid_total: 331 });
    var data = report();
    fields(data.metrics, { seller_revenue_minor: 30000, buyer_paid_minor: 33000 });
    hasWarning(data, "выручка продавца в документе не совпадает");
    hasWarning(data, "сумма оплаты покупателя не совпадает");
  });

  test("purchases and delivery time include only supplies received in the period", function () {
    function supply(id, status, sent, received) {
      return row("V3_Supplies", { supply_id: id, supply_number: id, supplier: "Sup", status: status, sent_at: sent, received_at: received });
    }
    function line(id, supplyId, productId, units, amount, unitCost) {
      return row("V3_SupplyItems", { supply_item_id: id, supply_id: supplyId, product_id: productId, received_units: units, final_line_amount: amount, unit_cost: unitCost });
    }
    load({
      V3_Supplies: [
        supply("A", DI3_SUPPLY_STATUS.RECEIVED, at("2026-03-01T10:00:00+03:00"), at("2026-03-05T10:00:00+03:00")),
        supply("B", DI3_SUPPLY_STATUS.SENT, at("2026-03-01T10:00:00+03:00"), ""),
        supply("C", DI3_SUPPLY_STATUS.RECEIVED, at("2026-02-01T10:00:00+03:00"), at("2026-02-05T10:00:00+03:00"))
      ],
      V3_SupplyItems: [line("A1", "A", "P1", 5, 50, 10), line("A2", "A", "P2", 5, "", 11), line("B1", "B", "P1", 5, 99, 19.8), line("C1", "C", "P1", 5, 77, 15.4)]
    });
    var data = report();
    fields(data.metrics, { purchases_minor: 10500, purchase_units: 10, purchase_lines: 2, delivered_supply_count: 1, average_delivery_days: 4 });
    fields(data.monthly[0], { month: "2026-03", purchase_minor: 10500, purchase_units: 10 }, "monthly");
    fields(report({ product_id: "P1" }).metrics, { purchases_minor: 5000, purchase_units: 5, purchase_lines: 1 });
  });

  return { passed: passed, failed: failed };
}