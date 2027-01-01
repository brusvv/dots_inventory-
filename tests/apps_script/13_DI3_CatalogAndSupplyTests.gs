/** Unit tests for product/supply domain calculations. No SpreadsheetApp required. */
function di3RunCatalogAndSupplyUnitTests() {
  var initialLockDepth = DI3_SCRIPT_LOCK_DEPTH_;
  DI3_SCRIPT_LOCK_DEPTH_ = 1;
  var passed = 0;
  var failures = [];
  function test(name, fn) {
    try { fn(); passed++; }
    catch (error) { failures.push({ name: name, error: error.message || String(error) }); }
  }
  function equal(actual, expected, message) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error((message || "Values differ") + ": " + JSON.stringify(actual) + " !== " + JSON.stringify(expected));
    }
  }
  function includes(source, expected) {
    if (String(source).indexOf(expected) === -1) throw new Error("Expected source to contain: " + expected);
  }
  function close(actual, expected, epsilon) {
    if (Math.abs(Number(actual) - Number(expected)) > (epsilon || 0.000001)) {
      throw new Error(String(actual) + " is not close to " + String(expected));
    }
  }

  test("largest remainder allocates all kopeks", function () {
    equal(di3AllocateSupplyAmount_(10, [1, 1, 1]), [3.34, 3.33, 3.33]);
  });
  test("allocation is proportional", function () {
    equal(di3AllocateSupplyAmount_(90, [500, 400]), [50, 40]);
  });
  test("empty weights cannot distribute positive amount", function () {
    var thrown = false;
    try { di3AllocateSupplyAmount_(1, []); } catch (e) { thrown = true; }
    equal(thrown, true);
  });
  test("batch pack variant resolver appends missing variants in one write and reuses IDs", function () {
    var originalAppend = di3AppendTableRows_;
    var writes = [];
    try {
      di3AppendTableRows_ = function (sheetName, rows) { writes.push({ sheet: sheetName, rows: rows }); };
      var products = {
        P1: { product_id: "P1", active: true },
        P2: { product_id: "P2", active: true }
      };
      var variants = { byProductAndUnits: Object.create(null), byId: Object.create(null) };
      var result = di3GetOrCreatePackVariantsUnderLock([
        { product_id: "P1", units_per_pack: 20 },
        { product_id: "P2", units_per_pack: 40 },
        { product_id: "P1", units_per_pack: 20 }
      ], "SUPPLY_DRAFT", products, variants);
      equal(writes.length, 1);
      equal(writes[0].sheet, "PackVariants");
      equal(writes[0].rows.length, 2);
      equal(result.length, 3);
      equal(result[0].created, true);
      equal(result[1].created, true);
      equal(result[2].created, false);
      equal(result[0].pack_variant_id, result[2].pack_variant_id);
    } finally {
      di3AppendTableRows_ = originalAppend;
    }
  });
  test("PackVariants single-item under-lock helper rejects calls without ScriptLock", function () {
    var originalDepth = DI3_SCRIPT_LOCK_DEPTH_;
    var originalLoadProduct = di3LoadProductById;
    var called = false;
    try {
      DI3_SCRIPT_LOCK_DEPTH_ = 0;
      di3LoadProductById = function () { called = true; throw new Error("must reject before repository access"); };
      var rejected = false;
      try { di3GetOrCreatePackVariantUnderLock("P1", 20, "TEST"); }
      catch (error) { rejected = /requires ScriptLock/.test(error.message); }
      equal(rejected, true);
      equal(called, false);
    } finally {
      DI3_SCRIPT_LOCK_DEPTH_ = originalDepth;
      di3LoadProductById = originalLoadProduct;
    }
  });

  test("PackVariants batch under-lock helper rejects calls without ScriptLock", function () {
    var originalDepth = DI3_SCRIPT_LOCK_DEPTH_;
    var originalLoadProducts = di3LoadProductsIndex;
    var called = false;
    try {
      DI3_SCRIPT_LOCK_DEPTH_ = 0;
      di3LoadProductsIndex = function () { called = true; throw new Error("must reject before repository access"); };
      var rejected = false;
      try { di3GetOrCreatePackVariantsUnderLock([], "TEST"); }
      catch (error) { rejected = /active ScriptLock/.test(error.message); }
      equal(rejected, true);
      equal(called, false);
    } finally {
      DI3_SCRIPT_LOCK_DEPTH_ = originalDepth;
      di3LoadProductsIndex = originalLoadProducts;
    }
  });

  test("batch pack variant resolver preserves full input ordering for existing and duplicate requests", function () {
    var originalAppend = di3AppendTableRows_;
    var writes = [];
    var existingKey = di3BuildPackVariantKey_("P2", 40);
    var variants = {
      byProductAndUnits: Object.create(null),
      byId: Object.create(null)
    };
    var existing = { pack_variant_id: "PV-EXISTING", product_id: "P2", units_per_pack: 40, active: true };
    variants.byProductAndUnits[existingKey] = existing;
    variants.byId[existing.pack_variant_id] = existing;
    try {
      di3AppendTableRows_ = function (sheetName, rows) { writes.push({ sheet: sheetName, rows: rows }); };
      var result = di3GetOrCreatePackVariantsUnderLock([
        { product_id: "P1", units_per_pack: 20 },
        { product_id: "P2", units_per_pack: 40 },
        { product_id: "P1", units_per_pack: 20 },
        { product_id: "P3", units_per_pack: 60 }
      ], "ORDER_TEST", {
        P1: { product_id: "P1", active: true },
        P2: { product_id: "P2", active: true },
        P3: { product_id: "P3", active: true }
      }, variants);
      equal(result.length, 4);
      equal(result.map(function (item) { return item.product_id; }), ["P1", "P2", "P1", "P3"]);
      equal(result.map(function (item) { return item.created; }), [true, false, false, true]);
      equal(result[1].pack_variant_id, "PV-EXISTING");
      equal(result[0].pack_variant_id, result[2].pack_variant_id);
      equal(writes.length, 1);
      equal(writes[0].rows.length, 2);
    } finally {
      di3AppendTableRows_ = originalAppend;
    }
  });

  test("batch pack variant resolver performs no append when all requested variants already exist", function () {
    var originalAppend = di3AppendTableRows_;
    var writes = 0;
    var variants = {
      byProductAndUnits: Object.create(null),
      byId: Object.create(null)
    };
    var record = { pack_variant_id: "PV-20", product_id: "P1", units_per_pack: 20, active: true };
    variants.byProductAndUnits[di3BuildPackVariantKey_("P1", 20)] = record;
    variants.byId[record.pack_variant_id] = record;
    try {
      di3AppendTableRows_ = function () { writes++; };
      var result = di3GetOrCreatePackVariantsUnderLock([
        { product_id: "P1", units_per_pack: 20 },
        { product_id: "P1", units_per_pack: 20 }
      ], "TEST_EXISTING", { P1: { product_id: "P1", active: true } }, variants);
      equal(result.map(function (item) { return item.created; }), [false, false]);
      equal(result[0].pack_variant_id, "PV-20");
      equal(result[1].pack_variant_id, "PV-20");
      equal(writes, 0);
    } finally {
      di3AppendTableRows_ = originalAppend;
    }
  });

  test("batch pack variant validation failure does not publish phantom snapshot entries", function () {
    var originalAppend = di3AppendTableRows_;
    var originalUuid = di3MakeUuid;
    var writes = 0;
    var ids = ["PV-STAGED", "PV-RETRY"];
    var variants = {
      byProductAndUnits: Object.create(null),
      byId: Object.create(null)
    };
    var initialKeys = Object.keys(variants.byProductAndUnits);
    var initialIds = Object.keys(variants.byId);
    try {
      di3MakeUuid = function () { return ids.shift(); };
      di3AppendTableRows_ = function () { writes++; };
      var failed = false;
      try {
        di3GetOrCreatePackVariantsUnderLock([
          { product_id: "P1", units_per_pack: 20 },
          { product_id: "MISSING", units_per_pack: 40 }
        ], "TEST_ATOMICITY", {
          P1: { product_id: "P1", active: true }
        }, variants);
      } catch (error) { failed = /не найден товар/.test(error.message); }
      equal(failed, true);
      equal(writes, 0);
      equal(Object.keys(variants.byProductAndUnits), initialKeys);
      equal(Object.keys(variants.byId), initialIds);

      var retry = di3GetOrCreatePackVariantsUnderLock([
        { product_id: "P1", units_per_pack: 20 }
      ], "TEST_RETRY", {
        P1: { product_id: "P1", active: true }
      }, variants);
      equal(retry.length, 1);
      equal(retry[0].created, true);
      equal(retry[0].pack_variant_id, "PV-RETRY");
      equal(writes, 1);
    } finally {
      di3AppendTableRows_ = originalAppend;
      di3MakeUuid = originalUuid;
    }
  });

  test("batch resolver publishes snapshot entries only after the single append succeeds", function () {
    var originalAppend = di3AppendTableRows_;
    var originalUuid = di3MakeUuid;
    var writes = 0;
    var variants = {
      byProductAndUnits: Object.create(null),
      byId: Object.create(null)
    };
    var products = {
      P1: { product_id: "P1", active: true },
      P2: { product_id: "P2", active: true }
    };
    var uuid = 0;
    try {
      di3MakeUuid = function () { return "PV-COMMIT-" + (++uuid); };
      di3AppendTableRows_ = function (sheetName, rows) {
        writes++;
        equal(sheetName, "PackVariants");
        equal(rows.length, 2);
      };
      var result = di3GetOrCreatePackVariantsUnderLock([
        { product_id: "P1", units_per_pack: 20 },
        { product_id: "P2", units_per_pack: 40 }
      ], "TEST_COMMIT", products, variants);
      equal(writes, 1);
      equal(result.map(function (item) { return item.created; }), [true, true]);
      equal(Object.keys(variants.byProductAndUnits).length, 2);
      equal(Object.keys(variants.byId).length, 2);
      equal(variants.byId[result[0].pack_variant_id], variants.byProductAndUnits[di3BuildPackVariantKey_("P1", 20)]);
    } finally {
      di3AppendTableRows_ = originalAppend;
      di3MakeUuid = originalUuid;
    }
  });

  test("single-item under-lock helper reuses active variant without append", function () {
    var originals = {
      loadProduct: di3LoadProductById,
      loadIndex: di3LoadPackVariantIndex_,
      append: di3AppendTableRows_
    };
    var writes = 0;
    try {
      di3LoadProductById = function (productId) {
        equal(productId, "P1");
        return { product_id: "P1", active: true };
      };
      di3LoadPackVariantIndex_ = function () {
        var record = { pack_variant_id: "PV-REUSE", product_id: "P1", units_per_pack: 20, active: true };
        return { byProductAndUnits: { [di3BuildPackVariantKey_("P1", 20)]: record }, byId: { "PV-REUSE": record } };
      };
      di3AppendTableRows_ = function () { writes++; };
      var result = di3GetOrCreatePackVariantUnderLock("P1", 20, "TEST_REUSE");
      equal(result, { created: false, pack_variant_id: "PV-REUSE", product_id: "P1", units_per_pack: 20 });
      equal(writes, 0);
    } finally {
      di3LoadProductById = originals.loadProduct;
      di3LoadPackVariantIndex_ = originals.loadIndex;
      di3AppendTableRows_ = originals.append;
    }
  });

  test("single-item under-lock helper rejects inactive existing variant without append", function () {
    var originals = {
      loadProduct: di3LoadProductById,
      loadIndex: di3LoadPackVariantIndex_,
      append: di3AppendTableRows_
    };
    var writes = 0;
    try {
      di3LoadProductById = function () { return { product_id: "P1", active: true }; };
      di3LoadPackVariantIndex_ = function () {
        var record = { pack_variant_id: "PV-INACTIVE", product_id: "P1", units_per_pack: 20, active: false };
        return { byProductAndUnits: { [di3BuildPackVariantKey_("P1", 20)]: record }, byId: { "PV-INACTIVE": record } };
      };
      di3AppendTableRows_ = function () { writes++; };
      var rejected = false;
      try { di3GetOrCreatePackVariantUnderLock("P1", 20, "TEST_INACTIVE"); }
      catch (error) { rejected = /Вариант упаковки 20 шт\\. отключён/.test(error.message); }
      equal(rejected, true);
      equal(writes, 0);
    } finally {
      di3LoadProductById = originals.loadProduct;
      di3LoadPackVariantIndex_ = originals.loadIndex;
      di3AppendTableRows_ = originals.append;
    }
  });

  test("single-item under-lock helper creates exactly one row with requested source", function () {
    var originals = {
      loadProduct: di3LoadProductById,
      loadIndex: di3LoadPackVariantIndex_,
      append: di3AppendTableRows_,
      uuid: di3MakeUuid
    };
    var writes = [];
    try {
      di3LoadProductById = function () { return { product_id: "P1", active: true }; };
      di3LoadPackVariantIndex_ = function () {
        return { byProductAndUnits: Object.create(null), byId: Object.create(null) };
      };
      di3MakeUuid = function () { return "PV-CREATE"; };
      di3AppendTableRows_ = function (sheetName, rows) { writes.push({ sheet: sheetName, rows: rows }); };
      var result = di3GetOrCreatePackVariantUnderLock("P1", 20, "TEST_SOURCE");
      equal(result, { created: true, pack_variant_id: "PV-CREATE", product_id: "P1", units_per_pack: 20 });
      equal(writes.length, 1);
      equal(writes[0].sheet, "PackVariants");
      equal(writes[0].rows.length, 1);
      equal(writes[0].rows[0][6], "TEST_SOURCE");
    } finally {
      di3LoadProductById = originals.loadProduct;
      di3LoadPackVariantIndex_ = originals.loadIndex;
      di3AppendTableRows_ = originals.append;
      di3MakeUuid = originals.uuid;
    }
  });

  test("batch append acknowledgement loss is reconciled from persisted repository state", function () {
    var originals = {
      read: di3ReadTableValues,
      append: di3AppendTableRows,
      uuid: di3MakeUuid
    };
    var persistedRows = [];
    var appendCalls = 0;
    try {
      di3MakeUuid = function () { return "PV-ACK"; };
      di3ReadTableValues = function (sheetName) {
        equal(sheetName, "PackVariants");
        return persistedRows.map(function (row) { return row.slice(); });
      };
      di3AppendTableRows = function (sheetName, rows) {
        appendCalls++;
        rows.forEach(function (row) { persistedRows.push(row.slice()); });
        throw new Error("append acknowledgement lost");
      };
      var products = { P1: { product_id: "P1", active: true } };
      var initialSnapshot = di3LoadPackVariantIndex_();
      var failed = false;
      try {
        di3GetOrCreatePackVariantsUnderLock([{ product_id: "P1", units_per_pack: 20 }], "TEST_ACK", products, initialSnapshot);
      } catch (error) { failed = /acknowledgement lost/.test(error.message); }
      equal(failed, true);
      // The write committed even though its acknowledgement was lost. Retry
      // must resolve from durable state and must not append a second row.
      var retrySnapshot = di3LoadPackVariantIndex_();
      var retry = di3GetOrCreatePackVariantsUnderLock([{ product_id: "P1", units_per_pack: 20 }], "TEST_ACK", products, retrySnapshot);
      equal(retry[0].created, false);
      equal(retry[0].pack_variant_id, "PV-ACK");
      equal(appendCalls, 1);
      equal(persistedRows.length, 1);
    } finally {
      di3ReadTableValues = originals.read;
      di3AppendTableRows = originals.append;
      di3MakeUuid = originals.uuid;
    }
  });

  test("single-item append acknowledgement loss is reconciled by a repository reload on retry", function () {
    var originals = {
      loadProduct: di3LoadProductById,
      loadIndex: di3LoadPackVariantIndex_,
      append: di3AppendTableRows,
      uuid: di3MakeUuid
    };
    var persistedRows = [];
    var appendCalls = 0;
    try {
      di3LoadProductById = function () { return { product_id: "P1", active: true }; };
      di3LoadPackVariantIndex_ = function () {
        var index = Object.create(null);
        var byId = Object.create(null);
        persistedRows.forEach(function (row) {
          var record = {
            pack_variant_id: row[0],
            product_id: row[1],
            units_per_pack: row[2],
            active: row[5]
          };
          index[di3BuildPackVariantKey_(record.product_id, record.units_per_pack)] = record;
          byId[record.pack_variant_id] = record;
        });
        return { byProductAndUnits: index, byId: byId };
      };
      di3AppendTableRows = function (sheetName, rows) {
        appendCalls++;
        rows.forEach(function (row) { persistedRows.push(row.slice()); });
        throw new Error("single append acknowledgement lost");
      };
      di3MakeUuid = function () { return "PV-SINGLE-ACK"; };
      var firstFailed = false;
      try { di3GetOrCreatePackVariantUnderLock("P1", 30, "SINGLE_ACK"); }
      catch (error) { firstFailed = /single append acknowledgement lost/.test(error.message); }
      equal(firstFailed, true);
      var retry = di3GetOrCreatePackVariantUnderLock("P1", 30, "SINGLE_ACK");
      equal(retry.created, false);
      equal(retry.pack_variant_id, "PV-SINGLE-ACK");
      equal(appendCalls, 1);
      equal(persistedRows.length, 1);
    } finally {
      di3LoadProductById = originals.loadProduct;
      di3LoadPackVariantIndex_ = originals.loadIndex;
      di3AppendTableRows = originals.append;
      di3MakeUuid = originals.uuid;
    }
  });

  test("PackVariants public single-item facade owns lock and delegates exact arguments", function () {
    var originalWithLock = di3WithLock_;
    var originalResolver = di3GetOrCreatePackVariantUnderLock;
    var lockCalls = 0;
    var received = null;
    var expected = { created: false, pack_variant_id: "PV-1", product_id: "P1", units_per_pack: 20 };
    try {
      di3WithLock_ = function (callback) {
        lockCalls++;
        return callback();
      };
      di3GetOrCreatePackVariantUnderLock = function (productId, unitsPerPack, source) {
        received = [productId, unitsPerPack, source];
        return expected;
      };
      equal(di3GetOrCreatePackVariant("P1", 20, "TEST"), expected);
      equal(lockCalls, 1, "public facade must enter the lock boundary exactly once");
      equal(received, ["P1", 20, "TEST"]);
    } finally {
      di3WithLock_ = originalWithLock;
      di3GetOrCreatePackVariantUnderLock = originalResolver;
    }
  });

  test("batch pack variant resolver honors supplied operation snapshots without reloading repositories", function () {
    var originalLoadProducts = di3LoadProductsIndex;
    var originalLoadVariants = di3LoadPackVariantIndex_;
    var originalAppend = di3AppendTableRows_;
    var writes = [];
    try {
      di3LoadProductsIndex = function () { throw new Error("unexpected product snapshot reload"); };
      di3LoadPackVariantIndex_ = function () { throw new Error("unexpected variant snapshot reload"); };
      di3AppendTableRows_ = function (sheetName, rows) { writes.push({ sheet: sheetName, rows: rows }); };
      var products = { P1: { product_id: "P1", active: true } };
      var variants = { byProductAndUnits: Object.create(null), byId: Object.create(null) };
      var result = di3GetOrCreatePackVariantsUnderLock([{ product_id: "P1", units_per_pack: 12 }], "TEST_BATCH", products, variants);
      equal(result.length, 1);
      equal(result[0].created, true);
      equal(writes.length, 1);
      equal(writes[0].sheet, "PackVariants");
      equal(writes[0].rows.length, 1);
      equal(writes[0].rows[0][6], "TEST_BATCH");
      equal(variants.byProductAndUnits[di3BuildPackVariantKey_("P1", 12)].pack_variant_id, result[0].pack_variant_id);
    } finally {
      di3LoadProductsIndex = originalLoadProducts;
      di3LoadPackVariantIndex_ = originalLoadVariants;
      di3AppendTableRows_ = originalAppend;
    }
  });

  test("batch pack variant resolver rejects inactive products and variants", function () {
    var products = {
      P1: { product_id: "P1", active: false },
      P2: { product_id: "P2", active: true }
    };
    var variants = { byProductAndUnits: Object.create(null), byId: Object.create(null) };
    variants.byProductAndUnits[di3BuildPackVariantKey_("P2", 40)] = {
      pack_variant_id: "V2", product_id: "P2", units_per_pack: 40, active: false
    };
    var inactiveProductRejected = false, inactiveVariantRejected = false;
    try { di3GetOrCreatePackVariantsUnderLock([{ product_id: "P1", units_per_pack: 20 }], "SUPPLY_DRAFT", products, variants); }
    catch (error) { inactiveProductRejected = /товар отключён/.test(error.message); }
    try { di3GetOrCreatePackVariantsUnderLock([{ product_id: "P2", units_per_pack: 40 }], "SUPPLY_DRAFT", products, variants); }
    catch (error) { inactiveVariantRejected = /вариант упаковки 40 шт. отключён/.test(error.message); }
    equal(inactiveProductRejected, true);
    equal(inactiveVariantRejected, true);
  });

  test("two pack variants for one product are allowed", function () {
    var plan = di3BuildSupplyFinancialPlan_({ lines: [
      { product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 2, purchase_price_per_pack: 100 },
      { product_id: "P1", pack_variant_id: "V40", units_per_pack: 40, packs: 1, purchase_price_per_pack: 180 }
    ] });
    equal(plan.lines.length, 2);
    equal(plan.lines[0].received_units, 40);
    equal(plan.lines[1].received_units, 40);
  });
  test("duplicate product and pack variant is rejected", function () {
    var thrown = false;
    try {
      di3BuildSupplyFinancialPlan_({ lines: [
        { product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 1, purchase_price_per_pack: 10 },
        { product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 2, purchase_price_per_pack: 10 }
      ] });
    } catch (e) { thrown = true; }
    equal(thrown, true);
  });
  test("goods, discounts, shipping and final amount calculate", function () {
    var plan = di3BuildSupplyFinancialPlan_({
      seller_discount_amount: 90, partner_discount_amount: 45, shipping_amount: 90,
      lines: [
        { product_id: "P1", pack_variant_id: "V20", units_per_pack: 20, packs: 5, purchase_price_per_pack: 100 },
        { product_id: "P2", pack_variant_id: "V10", units_per_pack: 10, packs: 2, purchase_price_per_pack: 200 }
      ]
    });
    equal(plan.goods_amount, 900);
    equal(plan.discount_total, 135);
    equal(plan.shipping_amount, 90);
    equal(plan.final_amount, 855);
    equal(plan.lines[0].allocated_seller_discount, 50);
    equal(plan.lines[1].allocated_partner_discount, 20);
    close(plan.lines[0].final_pack_cost, 95);
    close(plan.lines[1].unit_cost, 19);
  });
  test("rounding residual is not lost", function () {
    var plan = di3BuildSupplyFinancialPlan_({
      shipping_amount: 0.05,
      lines: [
        { product_id: "P1", pack_variant_id: "V1", units_per_pack: 1, packs: 1, purchase_price_per_pack: 0.01 },
        { product_id: "P2", pack_variant_id: "V2", units_per_pack: 1, packs: 1, purchase_price_per_pack: 0.01 },
        { product_id: "P3", pack_variant_id: "V3", units_per_pack: 1, packs: 1, purchase_price_per_pack: 0.01 }
      ]
    });
    var allocated = plan.lines.reduce(function (sum, line) { return sum + line.allocated_shipping; }, 0);
    close(allocated, 0.05, 0.000001);
    close(plan.final_amount, 0.08, 0.000001);
  });
  test("discounts cannot exceed goods total", function () {
    var thrown = false;
    try {
      di3BuildSupplyFinancialPlan_({ seller_discount_amount: 11, lines: [
        { product_id: "P1", pack_variant_id: "V1", units_per_pack: 1, packs: 1, purchase_price_per_pack: 10 }
      ] });
    } catch (e) { thrown = true; }
    equal(thrown, true);
  });
  test("shipping distributes by received quantity for zero-cost goods", function () {
    var plan = di3BuildSupplyFinancialPlan_({ shipping_amount: 3, lines: [
      { product_id: "P1", pack_variant_id: "V1", units_per_pack: 2, packs: 1, purchase_price_per_pack: 0 },
      { product_id: "P2", pack_variant_id: "V2", units_per_pack: 1, packs: 1, purchase_price_per_pack: 0 }
    ] });
    equal(plan.lines[0].allocated_shipping, 2);
    equal(plan.lines[1].allocated_shipping, 1);
  });
  test("negative purchase price is rejected", function () {
    var thrown = false;
    try {
      di3BuildSupplyFinancialPlan_({ lines: [
        { product_id: "P1", pack_variant_id: "V1", units_per_pack: 1, packs: 1, purchase_price_per_pack: -1 }
      ] });
    } catch (e) { thrown = true; }
    equal(thrown, true);
  });
  test("fractional pack count is rejected", function () {
    var thrown = false;
    try {
      di3BuildSupplyFinancialPlan_({ lines: [
        { product_id: "P1", pack_variant_id: "V1", units_per_pack: 1, packs: 1.5, purchase_price_per_pack: 1 }
      ] });
    } catch (e) { thrown = true; }
    equal(thrown, true);
  });
  test("empty supply is rejected", function () {
    var thrown = false;
    try { di3BuildSupplyFinancialPlan_({ lines: [] }); } catch (e) { thrown = true; }
    equal(thrown, true);
  });

  test("read-only product option index does not allocate public product codes", function () {
    var originals = {
      ensure: di3EnsureProductPublicCodes,
      list: di3ListAllProductsForWarehouse_,
      codes: di3GetProductPublicCodeMap_,
      label: di3GetProductOptionLabelWithMap_
    };
    var ensureCalls = 0;
    try {
      di3EnsureProductPublicCodes = function () { ensureCalls++; };
      di3ListAllProductsForWarehouse_ = function () {
        return [{ product_id: "P1", brand: "Brand", model: "Model", diameter: "6,5", active: true }];
      };
      di3GetProductPublicCodeMap_ = function () { return {}; };
      di3GetProductOptionLabelWithMap_ = function (product) { return product.product_id; };

      var readOnlyIndex = di3GetProductFormOptionIndex_(true);
      equal(readOnlyIndex.byId.P1.product_id, "P1");
      equal(ensureCalls, 0, "read-only lookup must not allocate persistent public codes");

      di3GetProductFormOptionIndex_();
      equal(ensureCalls, 1, "ordinary catalogue lookup must preserve its existing ensure behavior");
    } finally {
      di3EnsureProductPublicCodes = originals.ensure;
      di3ListAllProductsForWarehouse_ = originals.list;
      di3GetProductPublicCodeMap_ = originals.codes;
      di3GetProductOptionLabelWithMap_ = originals.label;
    }
  });

  test("ordinary supply financial preview resolves catalogue in read-only mode", function () {
    var originals = {
      getSheet: di3GetSheetOrThrow_,
      resolve: di3ResolveSupplyFormLines_,
      build: di3BuildSupplyFinancialPlan_,
      render: di3RenderSupplyFinancialPreview_
    };
    var resolveArgs = null;
    var plan = {
      lines: [{ product_id: "P1" }],
      goods_amount: 100, discount_total: 0, shipping_amount: 0, final_amount: 100
    };
    try {
      di3GetSheetOrThrow_ = function () {
        return { getRange: function () { return { getValues: function () { return [[0], [0], [0]]; } }; } };
      };
      di3ResolveSupplyFormLines_ = function (createVariants, readOnlyCatalog) {
        resolveArgs = [createVariants, readOnlyCatalog];
        return [{ product_id: "P1", pack_variant_id: "V1", units_per_pack: 1, packs: 1, purchase_price_per_pack: 100 }];
      };
      di3BuildSupplyFinancialPlan_ = function () { return plan; };
      di3RenderSupplyFinancialPreview_ = function () {};
      var result = di3PreviewSupplyForm();
      equal(resolveArgs, [false, true]);
      equal(result.final_amount, 100);
    } finally {
      di3GetSheetOrThrow_ = originals.getSheet;
      di3ResolveSupplyFormLines_ = originals.resolve;
      di3BuildSupplyFinancialPlan_ = originals.build;
      di3RenderSupplyFinancialPreview_ = originals.render;
    }
  });

  test("supply selector summary uses one multi-key status lookup and de-duplicates IDs", function () {
    var original = di3ReadRowsByColumnValues_;
    var calls = [];
    function supplyRow(id, number, status, createdAt, orderDate) {
      var row = [];
      row[0] = id; row[1] = number; row[2] = "Supplier"; row[3] = status;
      row[4] = createdAt; row[17] = orderDate;
      return row;
    }
    try {
      di3ReadRowsByColumnValues_ = function (sheetName, column, values) {
        calls.push({ sheet: sheetName, column: column, values: values.slice() });
        return [
          { row_number: 2, values: supplyRow("S1", "26NR001", DI3_SUPPLY_STATUS.CREATED, new Date(2026, 10, 1), new Date(2026, 9, 30)) },
          { row_number: 3, values: supplyRow("S1", "26NR001", "Оформлена", new Date(2026, 10, 1), new Date(2026, 9, 30)) },
          { row_number: 4, values: supplyRow("S2", "26NR002", DI3_SUPPLY_STATUS.RECEIVED, new Date(2026, 10, 2), new Date(2026, 10, 1)) }
        ];
      };
      var result = di3GetSupplyFormLoadSummary_();
      equal(calls.length, 1);
      equal(calls[0].sheet, "V3_Supplies");
      equal(calls[0].column, 3);
      equal(calls[0].values.length, 11);
      equal(result.length, 2);
      equal(result[0].supply_id, "S2");
      equal(result[1].supply_id, "S1");
    } finally {
      di3ReadRowsByColumnValues_ = original;
    }
  });

  test("draft supply summary uses one multi-key status lookup and keeps canonical labels", function () {
    var original = di3ReadRowsByColumnValues_;
    var calls = [];
    function row(id, status) {
      var values = [];
      values[0] = id; values[1] = "26NR001"; values[2] = "Supplier"; values[3] = status;
      values[4] = new Date(2026, 10, 1); values[13] = 100; values[17] = new Date(2026, 9, 30);
      return values;
    }
    try {
      di3ReadRowsByColumnValues_ = function (sheetName, column, values) {
        calls.push({ sheet: sheetName, column: column, values: values.slice() });
        return [
          { row_number: 2, values: row("S1", DI3_SUPPLY_STATUS.CREATED) },
          { row_number: 3, values: row("S1", "Оформлена") }
        ];
      };
      var result = di3GetSupplyDraftSummary();
      equal(calls.length, 1);
      equal(calls[0].values, [DI3_SUPPLY_STATUS.CREATED, "Создана", "Оформлена"]);
      equal(result.length, 1);
      equal(result[0].status, "Оформлена");
    } finally {
      di3ReadRowsByColumnValues_ = original;
    }
  });

  test("supply validation refresh reuses the supplied product index and one supply summary", function () {
    var source = di3RefreshSupplyFormValidations.toString();
    includes(source, "options.productIndex || di3GetProductFormOptionIndex_(true)");
    includes(source, "options.supplySummary");
    includes(source, 'di3SetSupplySelectorValidation_(sheet, "", selectableSupplies)');
    equal(source.indexOf("di3GetSupplyDraftSummary()"), -1);
  });
  test("draft item append partial failure retries from persisted rows without duplicate item IDs", function () {
    var state = [];
    var lines = [
      { product_id: "P1", pack_variant_id: "V1", product_label_snapshot: "One", units_per_pack: 1, packs: 1, purchase_price_per_pack: 10 },
      { product_id: "P2", pack_variant_id: "V2", product_label_snapshot: "Two", units_per_pack: 2, packs: 1, purchase_price_per_pack: 20 }
    ];
    var first = di3BuildSupplyDraftItemReconciliationPlan_("S1", lines, state);
    var firstRow = first.appends[0];
    var appendFailed = false;
    try {
      di3ApplySupplyDraftItemReconciliationPlan_(first, {
        updateRows: function () {},
        appendRows: function (rows) { state.push({ supply_item_id: rows[0][0], supply_id: rows[0][1], product_id: rows[0][3], pack_variant_id: rows[0][5], row_number: 2 }); throw new Error("partial append"); },
        deleteRow: function () {}
      });
    } catch (error) { appendFailed = /partial append/.test(error.message); }
    equal(appendFailed, true);
    var persisted = state.map(function (item) { return Object.assign({}, item); });
    var retry = di3BuildSupplyDraftItemReconciliationPlan_("S1", lines, persisted);
    equal(retry.appends.length, 1);
    equal(retry.updates.length, 1);
    equal(retry.updates[0].values[0], firstRow[0]);
    di3ApplySupplyDraftItemReconciliationPlan_(retry, {
      updateRows: function (updates) { updates.forEach(function (u) { var row = state.find(function (x) { return x.supply_item_id === u.values[0]; }); row.line_no = u.values[2]; }); },
      appendRows: function (rows) { rows.forEach(function (r) { state.push({ supply_item_id: r[0], supply_id: r[1], product_id: r[3], pack_variant_id: r[5], row_number: state.length + 2 }); }); },
      deleteRow: function () {}
    });
    equal(state.length, 2);
    equal(new Set(state.map(function (x) { return x.supply_item_id; })).size, 2);
    equal(state.every(function (x) { return x.supply_id === "S1"; }), true);
  });

  test("draft item updates retry all target rows after partial update acknowledgement loss", function () {
    var existing = [
      { supply_item_id: "I1", supply_id: "S1", product_id: "P1", pack_variant_id: "V1", row_number: 2, created_at: new Date(2026, 0, 1) },
      { supply_item_id: "I2", supply_id: "S1", product_id: "P2", pack_variant_id: "V2", row_number: 3, created_at: new Date(2026, 0, 1) }
    ];
    var state = existing.map(function (x) { return Object.assign({}, x); });
    var lines = [
      { product_id: "P1", pack_variant_id: "V1", product_label_snapshot: "One", units_per_pack: 1, packs: 2, purchase_price_per_pack: 15 },
      { product_id: "P2", pack_variant_id: "V2", product_label_snapshot: "Two", units_per_pack: 2, packs: 2, purchase_price_per_pack: 25 }
    ];
    var first = di3BuildSupplyDraftItemReconciliationPlan_("S1", lines, state);
    var failed = false;
    try {
      di3ApplySupplyDraftItemReconciliationPlan_(first, {
        updateRows: function (updates) { state[0].packs = updates[0].values[7]; throw new Error("lost update ack"); },
        appendRows: function () {}, deleteRow: function () {}
      });
    } catch (error) { failed = /lost update ack/.test(error.message); }
    equal(failed, true);
    var retry = di3BuildSupplyDraftItemReconciliationPlan_("S1", lines, state);
    equal(retry.updates.length, 2);
    equal(retry.appends.length, 0);
    di3ApplySupplyDraftItemReconciliationPlan_(retry, {
      updateRows: function (updates) { updates.forEach(function (u) { var row = state.find(function (x) { return x.supply_item_id === u.values[0]; }); row.packs = u.values[7]; }); },
      appendRows: function () {}, deleteRow: function () {}
    });
    equal(state.map(function (x) { return x.packs; }), [2, 2]);
    equal(state.map(function (x) { return x.supply_item_id; }), ["I1", "I2"]);
  });

  test("draft item deletion retries remaining rows after descending partial deletion", function () {
    var state = [
      { supply_item_id: "KEEP", supply_id: "S1", product_id: "P1", pack_variant_id: "V1", row_number: 2 },
      { supply_item_id: "DEL1", supply_id: "S1", product_id: "P2", pack_variant_id: "V2", row_number: 3 },
      { supply_item_id: "DEL2", supply_id: "S1", product_id: "P3", pack_variant_id: "V3", row_number: 4 }
    ];
    var target = [{ product_id: "P1", pack_variant_id: "V1", product_label_snapshot: "One", units_per_pack: 1, packs: 1, purchase_price_per_pack: 10 }];
    var first = di3BuildSupplyDraftItemReconciliationPlan_("S1", target, state);
    equal(first.removals.map(function (x) { return x.supply_item_id; }), ["DEL2", "DEL1"]);
    var deleted = 0, failed = false;
    try {
      di3ApplySupplyDraftItemReconciliationPlan_(first, {
        updateRows: function () {}, appendRows: function () {},
        deleteRow: function (rowNumber) { state = state.filter(function (x) { return x.row_number !== rowNumber; }); deleted++; if (deleted === 1) throw new Error("delete ack lost"); }
      });
    } catch (error) { failed = /delete ack lost/.test(error.message); }
    equal(failed, true);
    state.forEach(function (item, index) { item.row_number = index + 2; });
    var retry = di3BuildSupplyDraftItemReconciliationPlan_("S1", target, state);
    equal(retry.removals.map(function (x) { return x.supply_item_id; }), ["DEL1"]);
    di3ApplySupplyDraftItemReconciliationPlan_(retry, {
      updateRows: function () {}, appendRows: function () {},
      deleteRow: function (rowNumber) { state = state.filter(function (x) { return x.row_number !== rowNumber; }); }
    });
    equal(state.map(function (x) { return x.supply_item_id; }), ["KEEP"]);
  });

  test("draft item reconciliation rejects duplicate IDs, duplicate identities and foreign supply rows", function () {
    var base = { supply_item_id: "I1", supply_id: "S1", product_id: "P1", pack_variant_id: "V1", row_number: 2 };
    var duplicateId = false, duplicateIdentity = false, foreign = false;
    try { di3BuildSupplyDraftItemReconciliationPlan_("S1", [], [base, Object.assign({}, base, { product_id: "P2", pack_variant_id: "V2", row_number: 3 })]); } catch (e) { duplicateId = /повторяющийся supply_item_id/.test(e.message); }
    try { di3BuildSupplyDraftItemReconciliationPlan_("S1", [], [base, Object.assign({}, base, { supply_item_id: "I2", row_number: 3 })]); } catch (e) { duplicateIdentity = /повторяющиеся/.test(e.message); }
    try { di3BuildSupplyDraftItemReconciliationPlan_("S1", [], [Object.assign({}, base, { supply_id: "S2" })]); } catch (e) { foreign = /другой поставки/.test(e.message); }
    equal(duplicateId, true);
    equal(duplicateIdentity, true);
    equal(foreign, true);
  });

  test("draft save finalization retries each post-history UI step and advances baseline last", function () {
    ["updateEditContext", "renderFinancialPreview", "refreshDatePanel", "setFormBaseline"].forEach(function (failedStep) {
      var calls = [];
      var failedOnce = false;
      var baselineCommits = 0;
      function action(name) {
        return function () {
          calls.push(name);
          if (name === failedStep && !failedOnce) {
            failedOnce = true;
            throw new Error("injected " + name + " failure");
          }
          if (name === "setFormBaseline") baselineCommits++;
        };
      }
      var operations = {
        updateEditContext: action("updateEditContext"),
        renderFinancialPreview: action("renderFinancialPreview"),
        refreshDatePanel: action("refreshDatePanel"),
        setFormBaseline: action("setFormBaseline")
      };
      var firstFailed = false;
      try { di3FinalizeSupplyDraftSave_(operations); }
      catch (error) { firstFailed = error.message === "injected " + failedStep + " failure"; }
      equal(firstFailed, true, "first attempt must stop at " + failedStep);
      equal(calls[calls.length - 1], failedStep);
      equal(baselineCommits, 0);
      var beforeRetry = calls.length;
      di3FinalizeSupplyDraftSave_(operations);
      equal(calls.length > beforeRetry, true);
      equal(calls[calls.length - 1], "setFormBaseline");
      equal(baselineCommits, 1);
    });
  });

  test("draft save runs initial history before retryable UI finalization and baseline is the final step", function () {
    var source = di3SaveSupplyDraft.toString();
    var history = source.indexOf("di3EnsureInitialSupplyDraftStatusHistory_(supplyId, supplyRecord.created_at)");
    var finalize = source.indexOf("di3FinalizeSupplyDraftSave_({");
    var baseline = source.indexOf("setFormBaseline: function () { di3SetSupplyFormStateBaseline_(sheet); }");
    equal(history >= 0 && history < finalize && finalize < baseline, true);
    equal(source.indexOf("di3SetSupplyFormStateBaseline_(sheet)") > baseline, true);
    var baselineCall = "di3SetSupplyFormStateBaseline_(sheet)";
    equal(source.indexOf(baselineCall, source.indexOf(baselineCall) + baselineCall.length), -1);
  });

  test("draft save delegates item writes to a fresh-state reconciliation planner", function () {
    var source = di3SaveSupplyDraft.toString();
    includes(source, "di3BuildSupplyDraftItemReconciliationPlan_(\n      supplyId, plan.lines, oldItems");
    includes(source, "di3ApplySupplyDraftItemReconciliationPlan_(itemReconciliationPlan");
    includes(source, "di3UpdateSupplyDraftParentWithRecovery_({");

    includes(source, "di3GetSupplyItems_(supplyId)");
    equal(source.indexOf("oldItemsByKey"), -1);
  });

  test("new draft parent append recovers only an exact single persisted row after lost acknowledgement", function () {
    var expected = ["S-NEW", "26NR001", "Supplier", "CREATED", new Date(2026, 11, 7), "", "", "", 100];
    var state = [];
    var result = di3AppendNewSupplyDraftParentWithRecovery_({
      supplyId: "S-NEW",
      expectedRow: expected,
      appendParent: function () {
        state = [{ row_number: 2, values: expected.slice() }];
        throw new Error("lost acknowledgement");
      },
      readParent: function () { return state; },
      clearContext: function () { throw new Error("must preserve context after committed write"); }
    });
    equal(result.status, "RECOVERED");
    equal(result.parent_match.row_number, 2);
  });

  test("new draft parent append clears stale edit context only when read-back proves no write", function () {
    var cleared = 0;
    var original = new Error("write rejected");
    var thrown = false;
    try {
      di3AppendNewSupplyDraftParentWithRecovery_({
        supplyId: "S-NONE", expectedRow: ["S-NONE"],
        appendParent: function () { throw original; },
        readParent: function () { return []; },
        clearContext: function () { cleared++; }
      });
    } catch (error) { thrown = error === original; }
    equal(thrown, true);
    equal(cleared, 1);
  });

  test("new draft parent append fails closed on duplicate or mismatched read-back", function () {
    var expected = ["S-DUP", "26NR001"];
    var exact = { row_number: 2, values: expected.slice() };
    var duplicateRejected = false, mismatchRejected = false, cleared = 0;
    try {
      di3AppendNewSupplyDraftParentWithRecovery_({
        supplyId: "S-DUP", expectedRow: expected,
        appendParent: function () { throw new Error("lost ack"); },
        readParent: function () { return [exact, { row_number: 3, values: expected.slice() }]; },
        clearContext: function () { cleared++; }
      });
    } catch (error) { duplicateRejected = /ровно одна/.test(error.message); }
    try {
      di3AppendNewSupplyDraftParentWithRecovery_({
        supplyId: "S-DUP", expectedRow: expected,
        appendParent: function () { throw new Error("lost ack"); },
        readParent: function () { return [{ row_number: 2, values: ["S-DUP", "WRONG"] }]; },
        clearContext: function () { cleared++; }
      });
    } catch (error) { mismatchRejected = /не совпадает/.test(error.message); }
    equal(duplicateRejected, true);
    equal(mismatchRejected, true);
    equal(cleared, 0);
  });

  test("new draft parent append preserves edit context when reconciliation read-back fails", function () {
    var cleared = 0, rejected = false;
    try {
      di3AppendNewSupplyDraftParentWithRecovery_({
        supplyId: "S-UNKNOWN", expectedRow: ["S-UNKNOWN"],
        appendParent: function () { throw new Error("lost ack"); },
        readParent: function () { throw new Error("temporary read failure"); },
        clearContext: function () { cleared++; }
      });
    } catch (error) { rejected = /Контекст редактирования сохранён/.test(error.message); }
    equal(rejected, true);
    equal(cleared, 0);
  });

  test("new draft save stores identity before parent append and verifies exact append recovery", function () {
    var source = di3SaveSupplyDraft.toString();
    var context = source.indexOf("di3SetSupplyDraftEditContext_(sheet, supplyNumber, supplyId)");
    var append = source.indexOf("di3AppendNewSupplyDraftParentWithRecovery_");
    var items = source.indexOf("var oldItems = existing ? di3GetSupplyItems_(supplyId) : []");
    var verify = source.indexOf("di3AssertSupplyDocumentProjection(");
    equal(context >= 0 && context < append && append < items && append < verify, true);
    includes(source, "if (parentAppendResult.status === \"RECOVERED\")");
  });

  test("existing draft parent update recovers after lost acknowledgement when exact row persisted", function () {
    var expected = ["S1", "SUP-1", "Поставщик", DI3_SUPPLY_STATUS.CREATED];
    var persisted = null, calls = 0;
    var result = di3UpdateSupplyDraftParentWithRecovery_({
      supplyId: "S1", expectedRow: expected,
      updateParent: function () { calls++; persisted = expected.slice(); throw new Error("parent update acknowledgement lost"); },
      readParent: function () { return persisted ? [{ row_number: 2, values: persisted.slice() }] : []; }
    });
    equal(result.status, "RECOVERED");
    equal(calls, 1);
  });

  test("existing draft parent update fails closed when row was not persisted or read-back is unavailable", function () {
    var expected = ["S1", "SUP-1", "Поставщик", DI3_SUPPLY_STATUS.CREATED];
    var noWrite = false, unreadable = false;
    try {
      di3UpdateSupplyDraftParentWithRecovery_({
        supplyId: "S1", expectedRow: expected,
        updateParent: function () { throw new Error("write failed before persistence"); },
        readParent: function () { return []; }
      });
    } catch (error) { noWrite = /ожидалась ровно одна родительская строка/.test(error.message); }
    try {
      di3UpdateSupplyDraftParentWithRecovery_({
        supplyId: "S1", expectedRow: expected,
        updateParent: function () { throw new Error("write acknowledgement lost"); },
        readParent: function () { throw new Error("read unavailable"); }
      });
    } catch (error) { unreadable = /результат обновления черновика поставки неизвестен/i.test(error.message); }
    equal(noWrite, true);
    equal(unreadable, true);
  });

  test("existing draft parent update rejects a persisted row with mismatched contents", function () {
    var expected = ["S1", "SUP-1", "Поставщик", DI3_SUPPLY_STATUS.CREATED];
    var failed = false;
    try {
      di3UpdateSupplyDraftParentWithRecovery_({
        supplyId: "S1", expectedRow: expected,
        updateParent: function () { throw new Error("write acknowledgement lost"); },
        readParent: function () { return [{ row_number: 2, values: ["S1", "SUP-1", "Другой поставщик", DI3_SUPPLY_STATUS.CREATED] }]; }
      });
    } catch (error) { failed = /не удалось подтвердить обновление черновика поставки/i.test(error.message); }
    equal(failed, true);
  });

  test("initial draft history uses stable created_at and recovers after lost append acknowledgement", function () {
    var at = new Date("2026-12-07T10:00:00.000Z");
    var rows = [];
    var ensureCalls = 0, verifyCalls = 0;
    var ops = {
      readHistory: function () { return rows.map(function (row, index) { return { row_number: index + 2, values: row }; }); },
      verifyHistoryId: function (match) { verifyCalls++; if (!match.values[0]) throw new Error("missing history id"); },
      ensureEvent: function (supplyId, oldStatus, newStatus, effectiveAt, operationId, comment) {
        ensureCalls++;
        rows.push(["H-INITIAL", "SUPPLY", supplyId, oldStatus, newStatus, effectiveAt, "actor", operationId, comment]);
        throw new Error("append acknowledgement lost");
      }
    };
    var failed = false;
    try { di3EnsureInitialSupplyDraftStatusHistory_("S1", at, ops); }
    catch (error) { failed = /acknowledgement lost/.test(error.message); }
    equal(failed, true);
    equal(ensureCalls, 1);
    equal(rows.length, 1);
    equal(rows[0][5].getTime(), at.getTime());
    equal(di3EnsureInitialSupplyDraftStatusHistory_("S1", new Date("2026-12-07T11:00:00.000Z"), ops), false);
    equal(ensureCalls, 1);
    equal(verifyCalls, 1);
  });

  test("initial draft history integrates with verified append recovery and does not duplicate on retry", function () {
    var originals = {
      read: di3ReadRowsByColumnValue,
      append: di3AppendTableRows,
      uuid: di3MakeUuid,
      actor: di3GetActorEmail
    };
    var rows = [], appendCalls = 0;
    var at = new Date("2026-12-07T10:00:00.000Z");
    try {
      di3ReadRowsByColumnValue = function (table, column, value) {
        if (table !== "DocumentStatusHistory") throw new Error("unexpected table " + table);
        return rows.map(function (row, index) { return { row_number: index + 2, values: row }; })
          .filter(function (match) { return String(match.values[column]) === String(value); });
      };
      di3AppendTableRows = function (table, newRows) {
        if (table !== "DocumentStatusHistory") throw new Error("unexpected table " + table);
        appendCalls++;
        rows.push(newRows[0].slice());
        throw new Error("append acknowledgement lost");
      };
      di3MakeUuid = function () { return "H-INITIAL-INTEGRATION"; };
      di3GetActorEmail = function () { return "actor@example.test"; };
      equal(di3EnsureInitialSupplyDraftStatusHistory_("S1", at), true);
      equal(rows.length, 1);
      equal(rows[0][5].getTime(), at.getTime());
      equal(rows[0][4], DI3_SUPPLY_STATUS.CREATED);
      equal(di3EnsureInitialSupplyDraftStatusHistory_("S1", new Date("2026-12-07T11:00:00.000Z")), false);
      equal(appendCalls, 1);
      equal(rows.length, 1);
    } finally {
      di3ReadRowsByColumnValue = originals.read;
      di3AppendTableRows = originals.append;
      di3MakeUuid = originals.uuid;
      di3GetActorEmail = originals.actor;
    }
  });

  test("initial draft history rejects duplicate or malformed CREATED events", function () {
    var at = new Date("2026-12-07T10:00:00.000Z");
    function row(id) { return [id, "SUPPLY", "S1", "", DI3_SUPPLY_STATUS.CREATED, at, "actor", "", "Создание черновика поставки"]; }
    var duplicate = false, missingId = false, unexpectedTransition = false;
    try {
      di3EnsureInitialSupplyDraftStatusHistory_("S1", at, {
        readHistory: function () { return [{ values: row("H1") }, { values: row("H2") }]; },
        verifyHistoryId: function () {}, ensureEvent: function () { throw new Error("must not append"); }
      });
    } catch (error) { duplicate = /несколько начальных событий/.test(error.message); }
    try {
      di3EnsureInitialSupplyDraftStatusHistory_("S1", at, {
        readHistory: function () { return [{ values: row("") }]; },
        verifyHistoryId: function () { throw new Error("missing history id"); }, ensureEvent: function () {}
      });
    } catch (error) { missingId = /missing history id/.test(error.message); }
    try {
      di3EnsureInitialSupplyDraftStatusHistory_("S1", at, {
        readHistory: function () { var r = row("H1"); r[3] = DI3_SUPPLY_STATUS.SENT; return [{ values: r }]; },
        verifyHistoryId: function () {}, ensureEvent: function () {}
      });
    } catch (error) { unexpectedTransition = /неожиданный предыдущий статус/.test(error.message); }
    equal(duplicate, true);
    equal(missingId, true);
    equal(unexpectedTransition, true);
  });

  test("initial draft history fails closed when created_at is missing", function () {
    var called = false, failed = false;
    try {
      di3EnsureInitialSupplyDraftStatusHistory_("S1", "", {
        readHistory: function () { return []; }, verifyHistoryId: function () {},
        ensureEvent: function () { called = true; }
      });
    } catch (error) { failed = /корректная дата created_at/.test(error.message); }
    equal(failed, true);
    equal(called, false);
  });

  test("ordinary draft save verifies exact parent and item projections before history and UI baseline", function () {
    var source = di3SaveSupplyDraft.toString();
    var verify = source.indexOf("di3AssertSupplyDocumentProjection(");
    var history = source.indexOf("di3EnsureInitialSupplyDraftStatusHistory_(supplyId, supplyRecord.created_at)");
    var baseline = source.indexOf("di3SetSupplyFormStateBaseline_(sheet)");
    includes(source, "di3BuildSupplyDraftItemReconciliationPlan_(");
    includes(source, "di3ApplySupplyDraftItemReconciliationPlan_(itemReconciliationPlan");
    includes(source, "var targetItemRows = di3ApplySupplyDraftItemReconciliationPlan_");
    includes(source, 'di3ReadRowsByColumnValue("V3_Supplies", 0, supplyId)');
    includes(source, 'di3ReadRowsByColumnValue("V3_SupplyItems", 1, supplyId)');
    equal(source.indexOf('di3AppendTableRows("DocumentStatusHistory"'), -1);

    equal(verify >= 0 && verify < history && verify < baseline, true);
  });

  test("draft save does not rebuild unchanged product and numeric validations", function () {
    var source = di3SaveSupplyDraft.toString();
    equal(source.indexOf("di3RefreshSupplyFormValidations()"), -1);
    includes(source, "skipSelectorValidation: !numberRecalculated");
    includes(source, "di3RefreshSupplyDatePanel_(supplyRecord");
  });
  test("supply form line snapshot is reused across validation and pack materialization", function () {
    var originals = {
      getSheet: di3GetSheetOrThrow_,
      getOptions: di3GetProductFormOptionIndex_,
      loadVariants: di3LoadPackVariantIndex_,
      label: di3GetProductLabel_,
      createVariants: di3GetOrCreatePackVariantsUnderLock
    };
    var sheetReads = 0, productReads = 0, variantReads = 0, createCalls = 0;
    var values = Array.from({ length: DI3_SUPPLY_FORM.lineCount }, function () { return ["", "", "", ""]; });
    values[0] = ["Product 1", 10, 2, 100];
    var product = { product_id: "P1", active: true };
    var snapshot = null;
    try {
      di3GetSheetOrThrow_ = function () {
        return { getRange: function () { return { getValues: function () { sheetReads++; return values; } }; } };
      };
      di3GetProductFormOptionIndex_ = function () {
        productReads++;
        return { byLabel: { "Product 1": product }, byId: { P1: product } };
      };
      di3LoadPackVariantIndex_ = function () {
        variantReads++;
        return { byProductAndUnits: Object.create(null), byId: Object.create(null) };
      };
      di3GetProductLabel_ = function () { return "Product 1"; };
      di3GetOrCreatePackVariantsUnderLock = function (lines) {
        createCalls++;
        return lines.map(function () { return { pack_variant_id: "V10" }; });
      };

      snapshot = di3LoadSupplyFormLineSnapshot_(true);
      var validated = di3ResolveSupplyFormLines_(false, true, snapshot);
      equal(validated.length, 1);
      equal(validated[0].pack_variant_id.indexOf("PREVIEW:"), 0);
      var materialized = di3ResolveSupplyFormLines_(true, true, snapshot);
      equal(materialized[0].pack_variant_id, "V10");
      equal(sheetReads, 1);
      equal(productReads, 1);
      equal(variantReads, 1);
      equal(createCalls, 1);
    } finally {
      di3GetSheetOrThrow_ = originals.getSheet;
      di3GetProductFormOptionIndex_ = originals.getOptions;
      di3LoadPackVariantIndex_ = originals.loadVariants;
      di3GetProductLabel_ = originals.label;
      di3GetOrCreatePackVariantsUnderLock = originals.createVariants;
    }
  });


  test("supply lifecycle stage policy belongs to SupplyDomain and supply lookup is a shared repository read", function () {
    var stage = di3GetNextSupplyStageConfig_.toString();
    includes(stage, "DI3_SUPPLY_STATUS.CREATED");
    includes(stage, "DI3_SUPPLY_STATUS.SENT");
    includes(stage, "DI3_SUPPLY_STATUS.AWAITING");
    var lookup = di3GetSupplyById_.toString();
    includes(lookup, 'di3FindRowByColumnValue("V3_Supplies", 0, supplyId)');
    includes(lookup, "DI3_TABLE_SCHEMAS.V3_Supplies");
  });

  DI3_SCRIPT_LOCK_DEPTH_ = initialLockDepth;
  var report = { passed: passed, failed: failures.length, failures: failures };
  if (failures.length) throw new Error("Catalog and supply tests failed: " + JSON.stringify(failures));
  return report;
}
