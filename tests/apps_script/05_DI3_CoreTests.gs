/** Lightweight self-tests that can also be executed inside Apps Script. */
function di3RunCoreFoundationUnitTests() {
  var passed = 0;
  var failed = [];
  function test(name, callback) {
    try {
      callback();
      passed++;
    } catch (error) {
      failed.push({ name: name, error: error.message || String(error) });
    }
  }
  function equal(actual, expected, message) {
    if (actual !== expected) {
      throw new Error((message || "Values differ") + ': expected ' + JSON.stringify(expected) +
        ', received ' + JSON.stringify(actual));
    }
  }
  function truthy(value, message) {
    if (!value) throw new Error(message || "Expected truthy value");
  }

  test("OperationState public payload hash facade delegates without changing payload", function () {
    var original = di3BuildManualOperationPayloadHash_;
    var payload = { kind: "TEST_PAYLOAD", amount: 125 };
    var calls = 0;
    try {
      di3BuildManualOperationPayloadHash_ = function (value) {
        calls++;
        equal(value, payload);
        return "sha256-test";
      };
      equal(di3BuildManualOperationPayloadHash(payload), "sha256-test");
      equal(calls, 1);
    } finally {
      di3BuildManualOperationPayloadHash_ = original;
    }
  });

  test("BackupRestore public existing-workbook check delegates to read-only implementation", function () {
    var original = di3WorkbookHasExistingContent_;
    var calls = 0;
    try {
      di3WorkbookHasExistingContent_ = function () { calls++; return true; };
      equal(di3WorkbookHasExistingContent(), true);
      equal(calls, 1);
    } finally {
      di3WorkbookHasExistingContent_ = original;
    }
  });

  test("SupplyReceiving public recovery confirmation formatter delegates report and result", function () {
    var original = di3BuildRecoverPendingOperationsConfirmationText_;
    var report = { recoverable: [{ operation_type: "ORDER_CREATE", handler_available: true, retry_ready: true }] };
    var received = null;
    try {
      di3BuildRecoverPendingOperationsConfirmationText_ = function (value) { received = value; return "CONFIRMATION"; };
      equal(di3BuildRecoverPendingOperationsConfirmationText(report), "CONFIRMATION");
      equal(received, report);
    } finally {
      di3BuildRecoverPendingOperationsConfirmationText_ = original;
    }
  });

  test("identity normalizes decimal comma and point", function () {
    equal(di3BuildIdentityKey_("X-Raypad", "Jade", "6,5"),
      di3BuildIdentityKey_("x-raypad", " Jade ", "6.5 мм"));
  });
  test("empty diameter is a separate identity", function () {
    truthy(di3BuildIdentityKey_("Brand", "Model", "") !==
      di3BuildIdentityKey_("Brand", "Model", "6.5"));
  });
  test("brand-only product identity is valid", function () {
    equal(di3BuildIdentityKey_("Aglow X WestLab", "", ""),
      JSON.stringify(["aglow x westlab", "", ""]));
  });
  test("model without brand is not a valid identity", function () {
    var threw = false;
    try { di3BuildIdentityKey_("", "Model", ""); } catch (error) { threw = true; }
    equal(threw, true);
  });
  test("brand-only product label has no trailing blank model", function () {
    equal(di3CreateProductLabel_("Aglow X WestLab", "", ""), "Aglow X WestLab");
  });
  test("text normalization collapses whitespace and case", function () {
    equal(di3NormalizeIdentityPart_("  Pure   AIM "), "pure aim");
  });
  test("date object is not a diameter", function () {
    var result = di3NormalizeDiameter_(new Date("2026-05-06T00:00:00Z"), "");
    equal(result.value, "");
    equal(result.invalidDate, true);
  });
  test("date-like text is not a diameter", function () {
    var result = di3NormalizeDiameter_("Wed May 06 2026 00:00:00 GMT+0300", "Wed May 06 2026 00:00:00 GMT+0300");
    equal(result.value, "");
    equal(result.invalidDate, true);
  });
  test("pack variants distinguish different pack sizes", function () {
    truthy(di3BuildPackVariantKey_("p-1", 20) !== di3BuildPackVariantKey_("p-1", 40));
  });
  test("same product with different variants is allowed in a supply", function () {
    var result = di3ValidateSupplyPackLines_([
      { product_id: "p-1", pack_variant_id: "v-20" },
      { product_id: "p-1", pack_variant_id: "v-40" }
    ]);
    equal(result.valid, true);
  });
  test("same product and same variant is rejected in a supply", function () {
    var result = di3ValidateSupplyPackLines_([
      { product_id: "p-1", pack_variant_id: "v-20" },
      { product_id: "p-1", pack_variant_id: "v-20" }
    ]);
    equal(result.valid, false);
  });
  test("product labels support a brand-only product", function () {
    equal(di3CreateProductLabel_("Aglow X WestLab", "", ""), "Aglow X WestLab");
  });
  test("application metadata uses a neutral key-value table and core repository helpers", function () {
    equal(DI3_TABLE_SCHEMAS._AppMeta[0], "key");
    equal(DI3_TABLE_SCHEMAS._AppMeta[1], "value");
    equal(DI3_TABLE_SCHEMAS._AppMeta[2], "updated_at");
    truthy(typeof di3GetAppMetaValue_ === "function", "di3GetAppMetaValue_ must be loaded with SchemaRegistry");
    truthy(typeof di3SetAppMetaValue_ === "function", "di3SetAppMetaValue_ must be loaded with SchemaRegistry");
  });


  test("schema definitions remain a pure, internally consistent registry", function () {
    var names = Object.keys(DI3_TABLE_SCHEMAS);
    equal(DI3_CORE_TABLE_NAMES.length, names.length);
    equal(DI3_CORE_TABLE_NAMES.join("|"), names.join("|"));
    names.forEach(function (name) {
      var columns = DI3_TABLE_SCHEMAS[name];
      truthy(Array.isArray(columns) && columns.length > 0, "Missing schema columns for " + name);
      equal(columns.some(function (column) { return !String(column || "").trim(); }), false);
      equal(new Set(columns).size, columns.length, "Duplicate column in " + name);
    });
    equal(DI3_TABLE_SCHEMAS.StockLedger.length, 13);
    equal(DI3_TABLE_SCHEMAS.StockLedger[12], "ledger_sequence");
    equal(DI3_TABLE_SCHEMAS.StockLots.length, 15);
    equal(DI3_TABLE_SCHEMAS.StockLots[14], "total_cost_minor");
    equal(DI3_TABLE_SCHEMAS.StockAllocations.length, 14);
    equal(DI3_TABLE_SCHEMAS.StockAllocations[13], "allocated_cost_minor");
    equal(DI3_TABLE_MIN_ROWS.V3_DeliveryMethods, 11);
    equal(DI3_TABLE_MIN_ROWS.Settings, 5);
  });


  test("Apps Script runtime adapters and lock lifecycle are available as a separate platform module", function () {
    truthy(typeof di3GetSpreadsheet_ === "function");
    truthy(typeof di3GetSheetOrThrow_ === "function");
    truthy(typeof di3DocumentProperties_ === "function");
    truthy(typeof di3WithLock_ === "function");
    equal(DI3_SCRIPT_LOCK_DEPTH_, 0);
  });


  test("RuntimeServices public lock facade delegates to the legacy lock lifecycle", function () {
    var original = di3WithLock_;
    var calls = 0;
    try {
      di3WithLock_ = function (callback) { calls++; return callback(); };
      equal(di3WithLock(function () { return "LOCKED"; }), "LOCKED");
      equal(calls, 1);
    } finally {
      di3WithLock_ = original;
    }
  });

  test("RuntimeServices public sheet facade delegates and preserves the legacy missing-sheet contract", function () {
    var original = di3GetSheetOrThrow_;
    var expected = { marker: "sheet" };
    try {
      di3GetSheetOrThrow_ = function (name) { equal(name, "StockLedger"); return expected; };
      equal(di3GetSheetOrThrow("StockLedger"), expected);
    } finally {
      di3GetSheetOrThrow_ = original;
    }
  });

  test("RuntimeServices public spreadsheet facade delegates to the legacy adapter", function () {
    var original = di3GetSpreadsheet_;
    var expected = { marker: "spreadsheet" };
    try {
      di3GetSpreadsheet_ = function () { return expected; };
      equal(di3GetSpreadsheet(), expected);
    } finally {
      di3GetSpreadsheet_ = original;
    }
  });

  test("RuntimeServices public UUID facade delegates to the legacy adapter", function () {
    var original = di3MakeUuid_;
    var calls = 0;
    try {
      di3MakeUuid_ = function () { calls++; return "TEST-UUID"; };
      equal(di3MakeUuid(), "TEST-UUID");
      equal(calls, 1);
    } finally {
      di3MakeUuid_ = original;
    }
  });
































  test("StockCore public manual movement command facade delegates the exact command and result", function () {
    var original = di3BuildManualMovementCommand_;
    var command = { direction: "OUT", product_id: "PRODUCT-1", quantity: 2, request_token: "TOKEN-1" };
    var expected = { direction: "OUT", product_id: "PRODUCT-1", quantity: 2, request_token: "TOKEN-1", normalized: true };
    var received = null;
    try {
      di3BuildManualMovementCommand_ = function (value) { received = value; return expected; };
      equal(di3BuildManualMovementCommand(command), expected);
      equal(received, command);
    } finally {
      di3BuildManualMovementCommand_ = original;
    }
  });

  test("StockCore public short product-code facade delegates the product ID and result", function () {
    var original = di3GetShortProductCode_;
    var received = null;
    try {
      di3GetShortProductCode_ = function (productId) { received = productId; return "PRD-0007"; };
      equal(di3GetShortProductCode("PRODUCT-7"), "PRD-0007");
      equal(received, "PRODUCT-7");
    } finally {
      di3GetShortProductCode_ = original;
    }
  });

  test("OrderDomain public monetary-rounding facade delegates value and result", function () {
    var original = di3OrderRoundMoney_;
    var seen = [];
    try {
      di3OrderRoundMoney_ = function (value) { seen.push(value); return 12.34; };
      equal(di3OrderRoundMoney(12.345), 12.34);
      equal(seen.length, 1);
      equal(seen[0], 12.345);
    } finally {
      di3OrderRoundMoney_ = original;
    }
  });

  test("StockCore public product-label facades delegate arguments and results", function () {
    var originalLabel = di3GetProductLabel_;
    var originalOption = di3GetProductOptionLabel_;
    var product = { product_id: "PRODUCT-1", brand: "Brand", model: "Model", diameter: "6,5" };
    var calls = [];
    try {
      di3GetProductLabel_ = function (value) { calls.push(["label", value]); return "Brand Model 6,5"; };
      di3GetProductOptionLabel_ = function (value) { calls.push(["option", value]); return "PRD-0001 | Brand Model 6,5"; };
      equal(di3GetProductLabel(product), "Brand Model 6,5");
      equal(di3GetProductOptionLabel(product), "PRD-0001 | Brand Model 6,5");
      equal(calls.length, 2);
      equal(calls[0][0], "label"); equal(calls[0][1], product);
      equal(calls[1][0], "option"); equal(calls[1][1], product);
    } finally {
      di3GetProductLabel_ = originalLabel;
      di3GetProductOptionLabel_ = originalOption;
    }
  });

  test("StockCore public latest FIFO allocation run facade delegates to legacy implementation", function () {
    var original = di3GetLatestFifoAllocationRun_;
    var expected = { run_id: "RUN-42", run_sequence: 42, row_number: 9 };
    var calls = 0;
    try {
      di3GetLatestFifoAllocationRun_ = function () { calls++; return expected; };
      equal(di3GetLatestFifoAllocationRun(), expected);
      equal(calls, 1);
    } finally {
      di3GetLatestFifoAllocationRun_ = original;
    }
  });

  test("StockCore public all-products list facade delegates result", function () {
    var original = di3ListAllProductsForWarehouse_;
    var expected = [{ product_id: "PRODUCT-1", active: false }];
    var calls = 0;
    try {
      di3ListAllProductsForWarehouse_ = function () { calls++; return expected; };
      equal(di3ListAllProductsForWarehouse(), expected);
      equal(calls, 1);
    } finally {
      di3ListAllProductsForWarehouse_ = original;
    }
  });

  test("StockCore public product option-label facade delegates product, map and result", function () {
    var original = di3GetProductOptionLabelWithMap_;
    var product = { product_id: "PRODUCT-1", brand: "Brand", model: "Model", diameter: "6,5" };
    var codeMap = { "PRODUCT-1": "PRD-0001" };
    var calls = 0;
    try {
      di3GetProductOptionLabelWithMap_ = function (value, map) {
        calls++;
        equal(value, product);
        equal(map, codeMap);
        return "PRD-0001 | Brand Model";
      };
      equal(di3GetProductOptionLabelWithMap(product, codeMap), "PRD-0001 | Brand Model");
      equal(calls, 1);
    } finally {
      di3GetProductOptionLabelWithMap_ = original;
    }
  });

  test("PeriodGuard public period-open facade delegates date, label and result", function () {
    var original = di3AssertPeriodOpen_;
    var date = new Date("2026-01-02T00:00:00Z");
    var expected = { allowed: true, period_key: "2026-01", locked_through: null };
    var calls = 0;
    try {
      di3AssertPeriodOpen_ = function (value, label) { calls++; equal(value, date); equal(label, "Ручное складское движение"); return expected; };
      equal(di3AssertPeriodOpen(date, "Ручное складское движение"), expected);
      equal(calls, 1);
    } finally {
      di3AssertPeriodOpen_ = original;
    }
  });

  test("StockCore public product-code map facade delegates result", function () {
    var original = di3GetProductPublicCodeMap_;
    var expected = { "PRODUCT-1": "PRD-0001" };
    var calls = 0;
    try {
      di3GetProductPublicCodeMap_ = function () { calls++; return expected; };
      equal(di3GetProductPublicCodeMap(), expected);
      equal(calls, 1);
    } finally {
      di3GetProductPublicCodeMap_ = original;
    }
  });

  test("ProductIdentity public short display code facade delegates exact ID and result", function () {
    var original = di3FormatProductDisplayCode_;
    var received = null;
    try {
      di3FormatProductDisplayCode_ = function (productId) { received = productId; return "PRD-TEST"; };
      equal(di3FormatProductDisplayCode("PRODUCT-7"), "PRD-TEST");
      equal(received, "PRODUCT-7");
    } finally { di3FormatProductDisplayCode_ = original; }
  });

  test("ProductIdentity short display code fallback preserves legacy sanitization and truncation", function () {
    equal(di3FormatProductDisplayCode("50f4cef3-3dbc-460d-9c83-0d6f2dc5f8df"), "PRD-50F4CEF3");
    equal(di3FormatProductDisplayCode("xYz_123"), "PRD-XYZ123");
    equal(di3FormatProductDisplayCode(""), "PRD-UNKNOWN");
    equal(di3FormatProductDisplayCode(null), "PRD-UNKNOWN");
  });

  test("ProductIdentity public text normalization facade delegates value and result", function () {
    var original = di3NormalizeText_;
    var calls = 0;
    try {
      di3NormalizeText_ = function (value) { calls++; equal(value, "  Ａ  B  "); return "A B"; };
      equal(di3NormalizeText("  Ａ  B  "), "A B");
      equal(calls, 1);
    } finally {
      di3NormalizeText_ = original;
    }
  });

  test("FifoReplayCore public fingerprint facade delegates value and result", function () {
    var original = di3BuildFifoFingerprint_;
    var input = { lots: [["LOT-1", 5]], events: ["E1"] };
    var calls = 0;
    try {
      di3BuildFifoFingerprint_ = function (value) { calls++; equal(value, input); return "fingerprint-1"; };
      equal(di3BuildFifoFingerprint(input), "fingerprint-1");
      equal(calls, 1);
    } finally {
      di3BuildFifoFingerprint_ = original;
    }
  });

  test("SupplyDomain public cents facade delegates value and field label", function () {
    var original = di3ToCents_;
    var calls = 0;
    try {
      di3ToCents_ = function (value, fieldName) {
        calls++;
        equal(value, 10.075);
        equal(fieldName, "Закупочная цена");
        return 1008;
      };
      equal(di3ToCents(10.075, "Закупочная цена"), 1008);
      equal(calls, 1);
    } finally {
      di3ToCents_ = original;
    }
  });

  test("SupplyDomain public supply-number preview facade delegates the exact date and result", function () {
    var original = di3PeekSupplyNumberForDate_;
    var date = new Date("2026-12-06T09:30:00.000Z");
    var received = null;
    try {
      di3PeekSupplyNumberForDate_ = function (value) { received = value; return "26DE06001"; };
      equal(di3PeekSupplyNumberForDate(date), "26DE06001");
      equal(received, date);
    } finally {
      di3PeekSupplyNumberForDate_ = original;
    }
  });

  test("SupplyDomain public next-stage resolver facade delegates status and result", function () {
    var original = di3GetNextSupplyStageConfig_;
    var expected = { input_cell: "G7", date_field: "received_at", next_status: DI3_SUPPLY_STATUS.RECEIVED, label: "Получена", requires_receipt_confirmation: true };
    var received = null;
    try {
      di3GetNextSupplyStageConfig_ = function (status) { received = status; return expected; };
      equal(di3GetNextSupplyStageConfig("Ожидает получения"), expected);
      equal(received, "Ожидает получения");
    } finally {
      di3GetNextSupplyStageConfig_ = original;
    }
  });

  test("SupplyDomain public status facades delegate arguments and results", function () {
    var originalLabel = di3GetSupplyStatusLabel_;
    var originalNormalize = di3NormalizeSupplyStatus_;
    var calls = [];
    try {
      di3GetSupplyStatusLabel_ = function (status) { calls.push(["label", status]); return "Получена"; };
      di3NormalizeSupplyStatus_ = function (status) { calls.push(["normalize", status]); return DI3_SUPPLY_STATUS.RECEIVED; };
      equal(di3GetSupplyStatusLabel("Доставлен"), "Получена");
      equal(di3NormalizeSupplyStatus("Получена"), DI3_SUPPLY_STATUS.RECEIVED);
      equal(calls.length, 2);
      equal(calls[0].join("|"), "label|Доставлен");
      equal(calls[1].join("|"), "normalize|Получена");
    } finally {
      di3GetSupplyStatusLabel_ = originalLabel;
      di3NormalizeSupplyStatus_ = originalNormalize;
    }
  });

  test("SupplyRepository public supply lookup facade delegates ID and result", function () {
    var original = di3GetSupplyById_;
    var expected = { supply_id: "SUPPLY-1", row_number: 4 };
    var calls = 0;
    try {
      di3GetSupplyById_ = function (id) { calls++; equal(id, "SUPPLY-1"); return expected; };
      equal(di3GetSupplyById("SUPPLY-1"), expected);
      equal(calls, 1);
    } finally {
      di3GetSupplyById_ = original;
    }
  });

  test("MoneyMathCore public FIFO arithmetic facades delegate arguments and results", function () {
    var originals = [di3MoneyRound_, di3MoneyRoundRatioToInteger_, di3MoneyAllocateLotCostMinor_, di3MoneyGetLotRemainingCostMinor_];
    var calls = [];
    var lot = ["LOT-2"];
    try {
      di3MoneyRound_ = function (value) { calls.push(["round", value]); return "rounded"; };
      di3MoneyRoundRatioToInteger_ = function (total, numerator, denominator) { calls.push(["ratio", total, numerator, denominator]); return 67; };
      di3MoneyAllocateLotCostMinor_ = function (total, initial, consumed, take) { calls.push(["allocate", total, initial, consumed, take]); return 333; };
      di3MoneyGetLotRemainingCostMinor_ = function (row, remaining) { calls.push(["remaining", row, remaining]); return null; };
      equal(di3MoneyRound(10.075), "rounded");
      equal(di3MoneyRoundRatioToInteger(100, 2, 3), 67);
      equal(di3MoneyAllocateLotCostMinor(1000, 3, 1, 1), 333);
      equal(di3MoneyGetLotRemainingCostMinor(lot, 2), null);
      equal(calls.length, 4);
      equal(calls[0].join("|"), "round|10.075");
      equal(calls[1].join("|"), "ratio|100|2|3");
      equal(calls[2].join("|"), "allocate|1000|3|1|1");
      equal(calls[3][0], "remaining"); equal(calls[3][1], lot); equal(calls[3][2], 2);
    } finally {
      di3MoneyRound_ = originals[0];
      di3MoneyRoundRatioToInteger_ = originals[1];
      di3MoneyAllocateLotCostMinor_ = originals[2];
      di3MoneyGetLotRemainingCostMinor_ = originals[3];
    }
  });

  test("MoneyMathCore public FIFO allocation-cost facade delegates argument and result", function () {
    var original = di3MoneyGetAllocationCostMinor_;
    var allocation = ["ALLOC-1"];
    var calls = 0;
    try {
      di3MoneyGetAllocationCostMinor_ = function (row) { calls++; equal(row, allocation); return null; };
      equal(di3MoneyGetAllocationCostMinor(allocation), null);
      equal(calls, 1);
    } finally {
      di3MoneyGetAllocationCostMinor_ = original;
    }
  });

  test("MoneyMathCore public FIFO lot total-cost facade delegates argument and result", function () {
    var original = di3MoneyGetLotTotalCostMinor_;
    var lot = ["LOT-1"];
    var calls = 0;
    try {
      di3MoneyGetLotTotalCostMinor_ = function (row) { calls++; equal(row, lot); return 25000; };
      equal(di3MoneyGetLotTotalCostMinor(lot), 25000);
      equal(calls, 1);
    } finally {
      di3MoneyGetLotTotalCostMinor_ = original;
    }
  });

  test("MoneyMathCore public decimal-to-minor-unit facade delegates all arguments and result", function () {
    var original = di3MoneyToMinorUnits_;
    var calls = 0;
    try {
      di3MoneyToMinorUnits_ = function (value, fieldName, allowNegative) {
        calls++;
        equal(value, -10.075);
        equal(fieldName, "Корректировка");
        equal(allowNegative, true);
        return -1008;
      };
      equal(di3MoneyToMinorUnits(-10.075, "Корректировка", true), -1008);
      equal(calls, 1);
    } finally {
      di3MoneyToMinorUnits_ = original;
    }
  });

  test("MoneyMathCore public minor-unit conversion facade delegates to the legacy converter", function () {
    var original = di3MoneyFromMinorUnits_;
    var calls = 0;
    try {
      di3MoneyFromMinorUnits_ = function (minorUnits) { calls++; equal(minorUnits, 12345); return 123.45; };
      equal(di3MoneyFromMinorUnits(12345), 123.45);
      equal(calls, 1);
    } finally {
      di3MoneyFromMinorUnits_ = original;
    }
  });

  test("AppConfig public script timezone facade delegates to the legacy accessor", function () {
    var original = di3GetScriptTimeZone_;
    var calls = 0;
    try {
      di3GetScriptTimeZone_ = function () { calls++; return "Europe/Helsinki"; };
      equal(di3GetScriptTimeZone(), "Europe/Helsinki");
      equal(calls, 1);
    } finally {
      di3GetScriptTimeZone_ = original;
    }
  });

  test("AppConfig public configured timezone facade delegates to the legacy accessor", function () {
    var original = di3GetConfiguredTimeZone_;
    var calls = 0;
    try {
      di3GetConfiguredTimeZone_ = function () { calls++; return "Europe/Moscow"; };
      equal(di3GetConfiguredTimeZone(), "Europe/Moscow");
      equal(calls, 1);
    } finally {
      di3GetConfiguredTimeZone_ = original;
    }
  });

  test("ConfiguredTimeZoneProvider public facades delegate to platform accessors", function () {
    var originalConfigured = di3ResolveConfiguredTimeZone_;
    var originalScript = di3ResolveScriptTimeZone_;
    try {
      di3ResolveConfiguredTimeZone_ = function () { return "Europe/Moscow"; };
      di3ResolveScriptTimeZone_ = function () { return "Europe/Helsinki"; };
      equal(di3ResolveConfiguredTimeZone(), "Europe/Moscow");
      equal(di3ResolveScriptTimeZone(), "Europe/Helsinki");
    } finally {
      di3ResolveConfiguredTimeZone_ = originalConfigured;
      di3ResolveScriptTimeZone_ = originalScript;
    }
  });

  test("AppConfig compatibility timezone adapters delegate to Infrastructure public facades", function () {
    var originalConfigured = di3ResolveConfiguredTimeZone;
    var originalScript = di3ResolveScriptTimeZone;
    try {
      di3ResolveConfiguredTimeZone = function () { return "Europe/Moscow"; };
      di3ResolveScriptTimeZone = function () { return "Europe/Helsinki"; };
      equal(di3GetConfiguredTimeZone_(), "Europe/Moscow");
      equal(di3GetScriptTimeZone_(), "Europe/Helsinki");
    } finally {
      di3ResolveConfiguredTimeZone = originalConfigured;
      di3ResolveScriptTimeZone = originalScript;
    }
  });

  test("SchemaRegistry public form-token lifecycle facades delegate to legacy helpers", function () {
    var originals = [di3GetFormRequestToken_, di3RotateFormRequestToken_, di3AdoptLegacyFormRequestToken_];
    var sheet = { marker: "legacy-form" };
    var calls = [];
    try {
      di3GetFormRequestToken_ = function (key) { calls.push(["get", key]); return "token-current"; };
      di3RotateFormRequestToken_ = function (key) { calls.push(["rotate", key]); return "token-rotated"; };
      di3AdoptLegacyFormRequestToken_ = function (key, actualSheet, cell) {
        calls.push(["adopt", key, actualSheet, cell]); return "token-adopted";
      };
      equal(di3GetFormRequestToken("ORDER"), "token-current");
      equal(di3RotateFormRequestToken("WAREHOUSE"), "token-rotated");
      equal(di3AdoptLegacyFormRequestToken("ORDER", sheet, "AA2"), "token-adopted");
      equal(calls.length, 3);
      equal(calls[0].join("|"), "get|ORDER");
      equal(calls[1].join("|"), "rotate|WAREHOUSE");
      equal(calls[2][0], "adopt"); equal(calls[2][1], "ORDER"); equal(calls[2][2], sheet); equal(calls[2][3], "AA2");
    } finally {
      di3GetFormRequestToken_ = originals[0];
      di3RotateFormRequestToken_ = originals[1];
      di3AdoptLegacyFormRequestToken_ = originals[2];
    }
  });

  test("SchemaRegistry public header normalization facade delegates to the legacy normalizer", function () {
    var original = di3NormalizeHeader_;
    var calls = 0;
    try {
      di3NormalizeHeader_ = function (value) { calls++; equal(value, "  header  "); return "header"; };
      equal(di3NormalizeHeader("  header  "), "header");
      equal(calls, 1);
    } finally {
      di3NormalizeHeader_ = original;
    }
  });

  test("SchemaRegistry public preflight body-values facade delegates to the legacy checker", function () {
    var original = di3PreflightHasBodyValues_;
    var sheet = { marker: "preflight-sheet" };
    var calls = 0;
    try {
      di3PreflightHasBodyValues_ = function (actualSheet, startColumn, width) {
        calls++;
        equal(actualSheet, sheet);
        equal(startColumn, 30);
        equal(width, 1);
        return true;
      };
      equal(di3PreflightHasBodyValues(sheet, 30, 1), true);
      equal(calls, 1);
    } finally {
      di3PreflightHasBodyValues_ = original;
    }
  });

  test("SchemaRegistry public contiguous row update facade delegates to the legacy writer", function () {
    var original = di3ApplyContiguousRowUpdates_;
    var updates = [{ row_number: 4, values: ["product-4"] }];
    var calls = 0;
    try {
      di3ApplyContiguousRowUpdates_ = function (name, rows) {
        calls++;
        equal(name, "Products");
        equal(rows, updates);
        return 1;
      };
      equal(di3ApplyContiguousRowUpdates("Products", updates), 1);
      equal(calls, 1);
    } finally {
      di3ApplyContiguousRowUpdates_ = original;
    }
  });

  test("SchemaRegistry public first-column lookup facade delegates to the legacy helper", function () {
    var original = di3FindRowByFirstColumn_;
    var expected = { row_number: 7, values: ["operation-7"] };
    var calls = 0;
    try {
      di3FindRowByFirstColumn_ = function (name, key) {
        calls++;
        equal(name, "Operations");
        equal(key, "operation-7");
        return expected;
      };
      equal(di3FindRowByFirstColumn("Operations", "operation-7"), expected);
      equal(calls, 1);
    } finally {
      di3FindRowByFirstColumn_ = original;
    }
  });

  test("SchemaRegistry public core schema ensure facade preserves migration authorization", function () {
    var original = di3EnsureCoreFoundationSchemas_;
    var expected = ["Products", "V3_Orders"];
    var calls = [];
    try {
      di3EnsureCoreFoundationSchemas_ = function (allowPlannedSchemaMigrations) {
        calls.push(allowPlannedSchemaMigrations);
        return expected;
      };
      equal(di3EnsureCoreFoundationSchemas(true), expected);
      equal(di3EnsureCoreFoundationSchemas(), expected);
      equal(calls.length, 2);
      equal(calls[0], true);
      equal(calls[1], undefined);
    } finally {
      di3EnsureCoreFoundationSchemas_ = original;
    }
  });









  test("Menu utilities public required-positive-integer validation facade delegates arguments and result", function () {
    var original = di3BuildPositiveIntegerValidation_;
    var expected = { marker: "validation-rule" };
    var received = null;
    try {
      di3BuildPositiveIntegerValidation_ = function (cell, maxValue) { received = [cell, maxValue]; return expected; };
      equal(di3BuildPositiveIntegerValidation("B7", 5000), expected);
      equal(received[0], "B7");
      equal(received[1], 5000);
    } finally {
      di3BuildPositiveIntegerValidation_ = original;
    }
  });

  test("Menu utilities public row-banding facade delegates to the legacy formatter", function () {
    var original = di3ApplyLightBandingWithDarkText_;
    var expected = { status: "READY", font_color: "#202124" };
    var calls = [];
    try {
      di3ApplyLightBandingWithDarkText_ = function (range) { calls.push(range); return expected; };
      var range = { marker: "range" };
      equal(di3ApplyLightBandingWithDarkText(range), expected);
      equal(calls.length, 1);
      equal(calls[0], range);
    } finally {
      di3ApplyLightBandingWithDarkText_ = original;
    }
  });

  test("SettingsRepository public base-currency facade delegates to the legacy validator", function () {
    var original = di3GetBaseCurrency_;
    var calls = 0;
    try {
      di3GetBaseCurrency_ = function () { calls++; return "RUB"; };
      equal(di3GetBaseCurrency(), "RUB");
      equal(calls, 1);
    } finally {
      di3GetBaseCurrency_ = original;
    }
  });

  test("OperationExecutor public verified-payload facade delegates to the legacy verifier", function () {
    var original = di3ReadVerifiedOperationPayload_;
    var expected = { order_id: "order-1", lines: [] };
    var calls = [];
    try {
      di3ReadVerifiedOperationPayload_ = function (record) {
        calls.push(record);
        return expected;
      };
      var record = { values: ["OP-1"] };
      equal(di3ReadVerifiedOperationPayload(record), expected);
      equal(calls.length, 1);
      equal(calls[0], record);
    } finally {
      di3ReadVerifiedOperationPayload_ = original;
    }
  });

  test("Supply Correction public read-only product form index facade delegates and preserves the snapshot", function () {
    var original = di3GetProductFormOptionIndexReadOnly_;
    var expected = { products: [], byId: { "P-1": { product_id: "P-1", active: false } }, codes: {}, byLabel: {}, options: [] };
    var calls = 0;
    try {
      di3GetProductFormOptionIndexReadOnly_ = function () { calls++; return expected; };
      equal(di3GetProductFormOptionIndexReadOnly(), expected);
      equal(calls, 1);
    } finally {
      di3GetProductFormOptionIndexReadOnly_ = original;
    }
  });

  test("Supply Correction public return-lot valuation facade delegates to the legacy overlay", function () {
    var original = di3ApplySupplyCorrectionReturnLotValuations_;
    var expected = [{ lot_id: "return-lot", total_cost_minor: 700 }];
    var calls = [];
    try {
      di3ApplySupplyCorrectionReturnLotValuations_ = function (lots, records) {
        calls.push([lots, records]);
        return expected;
      };
      var lots = [{ lot_id: "return-lot" }];
      var records = [{ return_lot_id: "return-lot" }];
      equal(di3ApplySupplyCorrectionReturnLotValuations(lots, records), expected);
      equal(calls.length, 1);
      equal(calls[0][0], lots);
      equal(calls[0][1], records);
    } finally {
      di3ApplySupplyCorrectionReturnLotValuations_ = original;
    }
  });

  test("Supply Correction public effective movement-map facade delegates to the legacy reader", function () {
    var original = di3ReadSupplyCorrectionEffectiveMovementMap_;
    var expected = { fingerprint: "fifo-fingerprint", relations: [] };
    var calls = [];
    try {
      di3ReadSupplyCorrectionEffectiveMovementMap_ = function (operationId) {
        calls.push(operationId);
        return expected;
      };
      equal(di3ReadSupplyCorrectionEffectiveMovementMap("OP-CORRECTION-1"), expected);
      equal(calls.length, 1);
      equal(calls[0], "OP-CORRECTION-1");
    } finally {
      di3ReadSupplyCorrectionEffectiveMovementMap_ = original;
    }
  });

  test("OperationExecutor public operation-payload hash facade delegates with exact type and payload", function () {
    var original = di3BuildOperationPayloadHash_;
    var payload = { order_id: "ORDER-1", amount: 125 };
    var expected = "0123456789abcdef";
    var received = null;
    try {
      di3BuildOperationPayloadHash_ = function (type, value) { received = [type, value]; return expected; };
      equal(di3BuildOperationPayloadHash("SUPPLY_RECEIVE", payload), expected);
      equal(received[0], "SUPPLY_RECEIVE");
      equal(received[1], payload);
    } finally { di3BuildOperationPayloadHash_ = original; }
  });

  test("SupplyDomain public date-panel refresh facade delegates with the exact projection inputs", function () {
    var original = di3RefreshSupplyDatePanel_;
    var supply = { supply_id: "SUP-1", status: "AWAITING" };
    var options = { preservePendingInput: true };
    var expected = { refreshed: true, supply_number: "SUP-1" };
    var received = null;
    try {
      di3RefreshSupplyDatePanel_ = function (record, opts) { received = [record, opts]; return expected; };
      equal(di3RefreshSupplyDatePanel(supply, options), expected);
      equal(received[0], supply);
      equal(received[1], options);
    } finally { di3RefreshSupplyDatePanel_ = original; }
  });

  test("IncrementalFifo public rebuild facade delegates without changing caller-owned lock arguments", function () {
    var original = di3RebuildFifoAllocations_;
    var affected = ["PRODUCT-1", "PRODUCT-2"];
    var options = { operation_id: "OP-FIFO", scope_type: "PRODUCT_SET" };
    var received = null;
    var expected = { status: "REBUILT", run_id: "FIFO-RUN-1" };
    try {
      di3RebuildFifoAllocations_ = function (reason, productIds, opts) { received = [reason, productIds, opts]; return expected; };
      equal(di3RebuildFifoAllocations("SUPPLY_RECEIPT", affected, options), expected);
      equal(received[0], "SUPPLY_RECEIPT");
      equal(received[1], affected);
      equal(received[2], options);
    } finally { di3RebuildFifoAllocations_ = original; }
  });

  test("SupplyDomain public stage date/time reader delegates with all input arguments", function () {
    var original = di3ReadSupplyStageDateTime_;
    var sheet = { marker: "form" }, expected = new Date(2026, 11, 6, 9, 15, 0, 0), received = null;
    try {
      di3ReadSupplyStageDateTime_ = function (a, b, c, d) { received = [a, b, c, d]; return expected; };
      equal(di3ReadSupplyStageDateTime(sheet, "G5", "Дата отправки", true), expected);
      equal(received[0], sheet);
      equal(received[1], "G5");
      equal(received[2], "Дата отправки");
      equal(received[3], true);
    } finally { di3ReadSupplyStageDateTime_ = original; }
  });

  test("SchemaRegistry public single-column reader facade delegates exact table and zero-based index", function () {
    var original = di3ReadTableColumnValues_;
    var sheetName = "V3_Supplies";
    var columnIndex = 1;
    var expected = ["SUP-001", "SUP-002"];
    var received = null;
    try {
      di3ReadTableColumnValues_ = function (table, index) { received = [table, index]; return expected; };
      equal(di3ReadTableColumnValues(sheetName, columnIndex), expected);
      equal(received[0], sheetName);
      equal(received[1], columnIndex);
    } finally { di3ReadTableColumnValues_ = original; }
  });

  test("IncrementalFifo public scoped preflight facade delegates all four inputs", function () {
    var original = di3PreflightFifoForProductsScoped_;
    var ledger = [["MOVE-1", "", "", "P-1"]];
    var details = [["MOVE-1"]];
    var lots = [["LOT-1"]];
    var products = ["P-1"];
    var expected = { products_checked: 1, tail_movements_checked: 1 };
    var received = null;
    try {
      di3PreflightFifoForProductsScoped_ = function (a, b, c, d) { received = [a, b, c, d]; return expected; };
      equal(di3PreflightFifoForProductsScoped(ledger, details, lots, products), expected);
      equal(received[0], ledger);
      equal(received[1], details);
      equal(received[2], lots);
      equal(received[3], products);
    } finally { di3PreflightFifoForProductsScoped_ = original; }
  });

  test("StockCore public active-products facade delegates and preserves the ordered list", function () {
    var original = di3ListActiveProductsForWarehouse_;
    var expected = [{ product_id: "P-1" }, { product_id: "P-2" }];
    var calls = 0;
    try {
      di3ListActiveProductsForWarehouse_ = function () { calls++; return expected; };
      equal(di3ListActiveProductsForWarehouse(), expected);
      equal(calls, 1);
    } finally { di3ListActiveProductsForWarehouse_ = original; }
  });

  test("StockCore public product-code ensure facade delegates and preserves the result", function () {
    var original = di3EnsureProductPublicCodes_;
    var expected = { added: 3 };
    var calls = 0;
    try {
      di3EnsureProductPublicCodes_ = function () { calls++; return expected; };
      equal(di3EnsureProductPublicCodes(), expected);
      equal(calls, 1);
    } finally { di3EnsureProductPublicCodes_ = original; }
  });

  test("SupplyDomain public financial plan facade delegates the exact normalized draft", function () {
    var original = di3BuildSupplyFinancialPlan_;
    var input = { lines: [{ product_id: "P-1", pack_variant_id: "PV-1", units_per_pack: 20, packs: 2, purchase_price_per_pack: 100 }], seller_discount_amount: 5 };
    var expected = { lines: [], goods_amount: 200, discount_total: 5, final_amount: 195, currency: "RUB" };
    var received = null;
    try {
      di3BuildSupplyFinancialPlan_ = function (draft) { received = draft; return expected; };
      equal(di3BuildSupplyFinancialPlan(input), expected);
      equal(received, input);
    } finally { di3BuildSupplyFinancialPlan_ = original; }
  });

  test("MenuAndFilterUtils public optional positive-integer validation facade delegates both arguments", function () {
    var original = di3BuildOptionalPositiveIntegerValidation_;
    var cellA1 = " B12 ";
    var maxValue = 480;
    var expected = { rule: "positive-integer", cell: "B12", maximum: maxValue };
    var received = null;
    try {
      di3BuildOptionalPositiveIntegerValidation_ = function (cell, limit) { received = [cell, limit]; return expected; };
      equal(di3BuildOptionalPositiveIntegerValidation(cellA1, maxValue), expected);
      equal(received[0], cellA1);
      equal(received[1], maxValue);
    } finally { di3BuildOptionalPositiveIntegerValidation_ = original; }
  });

  test("MenuAndFilterUtils public optional nonnegative validation facade delegates with the exact maximum", function () {
    var original = di3BuildOptionalNonnegativeNumberValidation_;
    var maxValue = 250000;
    var expected = { rule: "nonnegative", maximum: maxValue };
    var received = null;
    try {
      di3BuildOptionalNonnegativeNumberValidation_ = function (limit) { received = limit; return expected; };
      equal(di3BuildOptionalNonnegativeNumberValidation(maxValue), expected);
      equal(received, maxValue);
    } finally { di3BuildOptionalNonnegativeNumberValidation_ = original; }
  });

  test("FifoReplayCore public planner facade delegates with all replay inputs", function () {
    var original = di3BuildFifoReplayPlan_;
    var ledger = [["MOVE-1"]], details = [["MOVE-1", "OUT"]], lots = [["LOT-1"]];
    var cutoff = new Date(2026, 11, 6, 12, 0, 0, 0);
    var expected = { allocations: [{ movement_id: "MOVE-1" }], remaining_lots: [] };
    var received = null;
    try {
      di3BuildFifoReplayPlan_ = function (a, b, c, d) { received = [a, b, c, d]; return expected; };
      equal(di3BuildFifoReplayPlan(ledger, details, lots, cutoff), expected);
      equal(received[0], ledger);
      equal(received[1], details);
      equal(received[2], lots);
      equal(received[3], cutoff);
    } finally { di3BuildFifoReplayPlan_ = original; }
  });

  test("SupplyCorrectionFifoIntegration public projection guard delegates with the exact map", function () {
    var original = di3AssertSupplyCorrectionFifoProjectionCurrent_;
    var effectiveMap = { fingerprint: "FINGERPRINT-1", relations: [{ relation_id: "REL-1" }] };
    var received = null;
    try {
      di3AssertSupplyCorrectionFifoProjectionCurrent_ = function (map) { received = map; return true; };
      equal(di3AssertSupplyCorrectionFifoProjectionCurrent(effectiveMap), true);
      equal(received, effectiveMap);
    } finally { di3AssertSupplyCorrectionFifoProjectionCurrent_ = original; }
  });

  test("SchemaRegistry public effective date-time builder delegates with exact inputs", function () {
    var original = di3BuildEffectiveDateTime_;
    var dateValue = new Date(2026, 2, 29, 0, 0, 0, 0);
    var timeValue = "03:30";
    var label = "Этап поставки";
    var expected = new Date(2026, 2, 29, 0, 30, 0, 0);
    var received = null;
    try {
      di3BuildEffectiveDateTime_ = function (date, time, fieldLabel) { received = [date, time, fieldLabel]; return expected; };
      equal(di3BuildEffectiveDateTime(dateValue, timeValue, label), expected);
      equal(received[0], dateValue);
      equal(received[1], timeValue);
      equal(received[2], label);
    } finally { di3BuildEffectiveDateTime_ = original; }
  });

  test("OperationState public status writer delegates with the exact envelope arguments", function () {
    var original = di3SetOperationStatus_;
    var rowNumber = 17;
    var status = "RETRYABLE";
    var committedAt = "";
    var errorText = "temporary interruption";
    var received = null;
    try {
      di3SetOperationStatus_ = function (row, nextStatus, committed, error) {
        received = [row, nextStatus, committed, error];
        return "persisted";
      };
      equal(di3SetOperationStatus(rowNumber, status, committedAt, errorText), "persisted");
      equal(received[0], rowNumber);
      equal(received[1], status);
      equal(received[2], committedAt);
      equal(received[3], errorText);
    } finally { di3SetOperationStatus_ = original; }
  });

  test("OperationExecutor public prepared-operation registration facade delegates with the exact specification", function () {
    var original = di3RegisterPreparedOperation_;
    var spec = { idempotency_key: "IDEMP-FACADE", operation_type: "SUPPLY_RECEIVE", payload: { supply_id: "SUP-1" } };
    var received = null;
    var expected = { values: ["OP-FACADE", "IDEMP-FACADE", "SUPPLY_RECEIVE"] };
    try {
      di3RegisterPreparedOperation_ = function (actualSpec) { received = actualSpec; return expected; };
      equal(di3RegisterPreparedOperation(spec), expected);
      equal(received, spec);
    } finally { di3RegisterPreparedOperation_ = original; }
  });

  test("ProductIdentity public diameter normalizer delegates with both original inputs", function () {
    var original = di3NormalizeDiameter_;
    var value = "6,5 мм";
    var displayValue = "6,50";
    var expected = { value: "6.5", invalidDate: false };
    var received = null;
    try {
      di3NormalizeDiameter_ = function (actualValue, actualDisplay) { received = [actualValue, actualDisplay]; return expected; };
      equal(di3NormalizeDiameter(value, displayValue), expected);
      equal(received[0], value);
      equal(received[1], displayValue);
    } finally { di3NormalizeDiameter_ = original; }
  });

  test("SettingsRepository public target-margin facade delegates and preserves the configured value", function () {
    var original = di3GetTargetGrossMargin_;
    var expected = 0.375;
    var calls = 0;
    try {
      di3GetTargetGrossMargin_ = function () { calls++; return expected; };
      equal(di3GetTargetGrossMargin(), expected);
      equal(calls, 1);
    } finally { di3GetTargetGrossMargin_ = original; }
  });

  test("OperationState public pending-operation reader delegates and preserves the returned projection", function () {
    var original = di3GetPendingStockOperations_;
    var expected = [{ operation_id: "OP-1", operation_type: "SUPPLY_RECEIVE", status: "PREPARED" }];
    var calls = 0;
    try {
      di3GetPendingStockOperations_ = function () { calls++; return expected; };
      equal(di3GetPendingStockOperations(), expected);
      equal(calls, 1);
    } finally { di3GetPendingStockOperations_ = original; }
  });

  test("SupplyDomain public supply-number lookup facade delegates with the exact key", function () {
    var original = di3FindSupplyByNumber_;
    var expected = { supply_id: "SUP-1", supply_number: "2026-001", row_number: 9 };
    var received = null;
    try {
      di3FindSupplyByNumber_ = function (supplyNumber) { received = supplyNumber; return expected; };
      equal(di3FindSupplyByNumber(" 2026-001 "), expected);
      equal(received, " 2026-001 ");
    } finally { di3FindSupplyByNumber_ = original; }
  });

  test("MenuAndFilterUtils public filter-range facade delegates exact sheet and range", function () {
    var original = di3SetFilterRangePreservingCriteria_;
    var sheet = { name: "Products" };
    var range = { row: 1, column: 1, rows: 10, columns: 8 };
    var expected = { changed: true, criteria_preserved: 2, criteria_restore_errors: [] };
    var received = null;
    try {
      di3SetFilterRangePreservingCriteria_ = function (targetSheet, targetRange) { received = [targetSheet, targetRange]; return expected; };
      equal(di3SetFilterRangePreservingCriteria(sheet, range), expected);
      equal(received[0], sheet);
      equal(received[1], range);
    } finally { di3SetFilterRangePreservingCriteria_ = original; }
  });

  test("SupplyDomain public form-baseline setter delegates the exact sheet and return hash", function () {
    var original = di3SetSupplyFormStateBaseline_;
    var sheet = { name: "Поставка" };
    var expected = "HASH-BASELINE";
    var received = null;
    try {
      di3SetSupplyFormStateBaseline_ = function (value) { received = value; return expected; };
      equal(di3SetSupplyFormStateBaseline(sheet), expected);
      equal(received, sheet);
    } finally { di3SetSupplyFormStateBaseline_ = original; }
  });

  test("SupplyDomain public unsaved-form detector delegates the exact sheet", function () {
    var original = di3HasUnsavedSupplyFormChanges_;
    var sheet = { name: "Поставка" };
    var calls = 0;
    try {
      di3HasUnsavedSupplyFormChanges_ = function (value) { calls++; equal(value, sheet); return true; };
      equal(di3HasUnsavedSupplyFormChanges(sheet), true);
      equal(calls, 1);
    } finally { di3HasUnsavedSupplyFormChanges_ = original; }
  });

  test("SupplyDomain public planning-date validator delegates exact date arguments", function () {
    var original = di3ValidateSupplyPlanningDates_;
    var orderDate = new Date(2026, 11, 5, 12, 0, 0, 0);
    var expectedDate = new Date(2026, 11, 10, 12, 0, 0, 0);
    var received = null;
    try {
      di3ValidateSupplyPlanningDates_ = function (order, arrival) { received = [order, arrival]; return true; };
      equal(di3ValidateSupplyPlanningDates(orderDate, expectedDate), true);
      equal(received[0], orderDate);
      equal(received[1], expectedDate);
    } finally { di3ValidateSupplyPlanningDates_ = original; }
  });

  test("OperationExecutor public recovery report facade delegates without changing the report", function () {
    var original = di3GetOperationRecoveryReport_;
    var expected = { recoverable: [], quarantined: [], rejected: [], unsupported: [], other_nonterminal: [], incomplete_attempts: [], manual_reviews: [], counts: {} };
    var calls = 0;
    try {
      di3GetOperationRecoveryReport_ = function () { calls++; return expected; };
      equal(di3GetOperationRecoveryReport(), expected);
      equal(calls, 1);
    } finally { di3GetOperationRecoveryReport_ = original; }
  });

  test("DateTimeCore public register effective-input parser delegates the exact saved value", function () {
    var original = di3SplitRegisterEffectiveInput_;
    var input = new Date("2026-12-06T09:15:00Z");
    var expected = { date: "2026-12-06", time: "09:15" };
    var received = null;
    try {
      di3SplitRegisterEffectiveInput_ = function (value) { received = value; return expected; };
      equal(di3SplitRegisterEffectiveInput(input), expected);
      equal(received, input);
    } finally { di3SplitRegisterEffectiveInput_ = original; }
  });

  test("SupplyDomain public supply-line identity key facade delegates the exact line", function () {
    var original = di3SupplyLineIdentityKey_;
    var line = { product_id: "P-1", pack_variant_id: "PV-2" };
    var expected = "P-1\u001fPV-2";
    var received = null;
    try {
      di3SupplyLineIdentityKey_ = function (value) { received = value; return expected; };
      equal(di3SupplyLineIdentityKey(line), expected);
      equal(received, line);
    } finally { di3SupplyLineIdentityKey_ = original; }
  });

  test("OrderDomain public minor-unit converter delegates exact value and field label", function () {
    var original = di3OrderToCents_;
    var expected = 12345;
    var received = null;
    try {
      di3OrderToCents_ = function (value, fieldName) { received = [value, fieldName]; return expected; };
      equal(di3OrderToCents(123.45, "Комиссия"), expected);
      equal(received[0], 123.45);
      equal(received[1], "Комиссия");
    } finally { di3OrderToCents_ = original; }
  });

  test("ProductsRepository public product-row projection facade delegates all inputs and result", function () {
    var original = di3ProductToRow_;
    var product = { identity_key: "IDENTITY-1", brand: "Brand", model: "Model", diameter: "6,5" };
    var productId = "PRODUCT-1";
    var timestamp = new Date("2026-12-06T12:00:00.000Z");
    var stored = { created_at: new Date("2026-01-01T00:00:00.000Z"), active: false };
    var expected = [productId, "IDENTITY-1", "Brand", "Model", "6,5"];
    var received = null;
    try {
      di3ProductToRow_ = function (p, id, at, previous) { received = [p, id, at, previous]; return expected; };
      equal(di3ProductToRow(product, productId, timestamp, stored), expected);
      equal(received[0], product);
      equal(received[1], productId);
      equal(received[2], timestamp);
      equal(received[3], stored);
    } finally {
      di3ProductToRow_ = original;
    }
  });

  test("ProductsRepository public product-by-identity facade delegates the canonical identity key", function () {
    var original = di3LoadProductByIdentity_;
    var identityKey = '["brand","model","6.5"]';
    var expected = { product_id: "P-1", identity_key: identityKey, row_number: 4 };
    var received = null;
    try {
      di3LoadProductByIdentity_ = function (key) { received = key; return expected; };
      equal(di3LoadProductByIdentity(identityKey), expected);
      equal(received, identityKey);
    } finally {
      di3LoadProductByIdentity_ = original;
    }
  });

  test("ProductsRepository public product-by-ID facade delegates the exact product ID", function () {
    var original = di3LoadProductById_;
    var expected = { product_id: "P-1", identity_key: "[\"brand\",\"model\",\"6.5\"]", row_number: 4 };
    var received = null;
    try {
      di3LoadProductById_ = function (productId) { received = productId; return expected; };
      equal(di3LoadProductById("P-1"), expected);
      equal(received, "P-1");
    } finally { di3LoadProductById_ = original; }
  });

  test("OrderDomain public order-number lookup facade delegates the exact order number", function () {
    var original = di3FindOrderByNumber_;
    var input = "26A06001";
    var expected = { order_id: "ORDER-1", order_number: input, row_number: 9 };
    var received = null;
    try {
      di3FindOrderByNumber_ = function (orderNumber) { received = orderNumber; return expected; };
      equal(di3FindOrderByNumber(input), expected);
      equal(received, input);
    } finally { di3FindOrderByNumber_ = original; }
  });

  test("SupplyCorrectionFifoIntegration public superseded-lot filter delegates exact inputs", function () {
    var original = di3FilterSupplyCorrectionSupersededLotRows_;
    var rows = [["LOT-1", "P1", "MOVE-1"]];
    var map = { superseded_movement_ids: ["MOVE-1"] };
    var expected = [];
    var received = null;
    try {
      di3FilterSupplyCorrectionSupersededLotRows_ = function (lotRows, effectiveMap) { received = [lotRows, effectiveMap]; return expected; };
      equal(di3FilterSupplyCorrectionSupersededLotRows(rows, map), expected);
      equal(received[0], rows);
      equal(received[1], map);
    } finally { di3FilterSupplyCorrectionSupersededLotRows_ = original; }
  });

  test("OrderDomain public delivery-method lookup facade delegates to the legacy reader", function () {
    var original = di3GetDeliveryMethodNames_;
    var expected = ["Курьер", "Самовывоз"];
    var calls = 0;
    try {
      di3GetDeliveryMethodNames_ = function () { calls++; return expected; };
      equal(di3GetDeliveryMethodNames(), expected);
      equal(calls, 1);
    } finally { di3GetDeliveryMethodNames_ = original; }
  });

  test("OrderDomain public business-date formatter delegates the exact input", function () {
    var original = di3FormatBusinessDate_;
    var input = new Date("2026-12-06T00:00:00Z");
    var expected = "2026-12-06";
    var received = null;
    try {
      di3FormatBusinessDate_ = function (value) { received = value; return expected; };
      equal(di3FormatBusinessDate(input), expected);
      equal(received, input);
    } finally { di3FormatBusinessDate_ = original; }
  });

  test("FifoReplayCore public event comparator delegates exact event objects", function () {
    var original = di3FifoEventCompare_;
    var a = { movement_id: "M-1", effective_at: 1 };
    var b = { movement_id: "M-2", effective_at: 2 };
    var received = null;
    try {
      di3FifoEventCompare_ = function (left, right) { received = [left, right]; return -1; };
      equal(di3FifoEventCompare(a, b), -1);
      equal(received[0], a);
      equal(received[1], b);
    } finally { di3FifoEventCompare_ = original; }
  });

  test("IncrementalFifo public product event facade delegates exact arguments", function () {
    var original = di3GetFifoEventsForProduct_;
    var args = null;
    var expected = [{ movement_id: "M-1", movement_type: "IN", quantity: 1 }];
    var ledger = [{ movement_id: "M-1" }], details = [{ movement_id: "M-1" }], lots = [{ lot_id: "L-1" }];
    try {
      di3GetFifoEventsForProduct_ = function (productId, ledgerRows, detailRows, lotRows) {
        args = [productId, ledgerRows, detailRows, lotRows];
        return expected;
      };
      equal(di3BuildFifoEventsForProduct("P-1", ledger, details, lots), expected);
      equal(args[0], "P-1");
      equal(args[1], ledger);
      equal(args[2], details);
      equal(args[3], lots);
    } finally { di3GetFifoEventsForProduct_ = original; }
  });

  test("IncrementalFifo public ledger sequence index facade delegates to the read-only scanner", function () {
    var original = di3ReadLedgerSequenceIndex_;
    var expected = { max_sequence: 12, rows: [], movement_count: 3 };
    var calls = 0;
    try {
      di3ReadLedgerSequenceIndex_ = function () { calls++; return expected; };
      equal(di3GetLedgerSequenceIndex(), expected);
      equal(calls, 1);
    } finally { di3ReadLedgerSequenceIndex_ = original; }
  });

  test("OrderDomain public commission split facade delegates exact monetary inputs and payer", function () {
    var original = di3CalculateOrderCommissionSplit_;
    var expected = { commission_payer: "SELLER", buyer_paid_cents: 9500, seller_revenue_cents: 9000 };
    var received = null;
    try {
      di3CalculateOrderCommissionSplit_ = function (goods, discount, commission, payer) { received = [goods, discount, commission, payer]; return expected; };
      equal(di3CalculateOrderCommissionSplit(10000, 1000, 500, "SELLER"), expected);
      equal(received[0], 10000);
      equal(received[1], 1000);
      equal(received[2], 500);
      equal(received[3], "SELLER");
    } finally { di3CalculateOrderCommissionSplit_ = original; }
  });

  test("SupplyCorrectionRelations public effective movement map facade delegates exact inputs", function () {
    var original = di3BuildSupplyCorrectionEffectiveMovementMap_;
    var relations = [{ event_id: "EVT-1" }];
    var operations = [{ operation_id: "OP-1" }];
    var options = { include_operation_id: "OP-1" };
    var expected = { relations: [], superseded_movement_ids: [], active_replacement_movement_ids: [], removed_movement_ids: [], fingerprint: "FP-1" };
    var received = null;
    try {
      di3BuildSupplyCorrectionEffectiveMovementMap_ = function (a, b, c) { received = [a, b, c]; return expected; };
      equal(di3BuildSupplyCorrectionEffectiveMovementMap(relations, operations, options), expected);
      equal(received[0], relations);
      equal(received[1], operations);
      equal(received[2], options);
    } finally { di3BuildSupplyCorrectionEffectiveMovementMap_ = original; }
  });

  test("ProductIdentity public key builder delegates exact identity fields", function () {
    var original = di3BuildIdentityKey_;
    var expected = "[\"x-raypad\",\"jade\",\"6.5\"]";
    var received = null;
    try {
      di3BuildIdentityKey_ = function (brand, model, diameter) { received = [brand, model, diameter]; return expected; };
      equal(di3BuildIdentityKey("X-Raypad", " Jade ", "6.5"), expected);
      equal(received[0], "X-Raypad");
      equal(received[1], " Jade ");
      equal(received[2], "6.5");
    } finally { di3BuildIdentityKey_ = original; }
  });

  test("SupplyDomain public supply-line resolver delegates all exact options and snapshot", function () {
    var original = di3ResolveSupplyFormLines_;
    var snapshot = { values: [["Product A", 5, 2, 100]], products: {}, variants: {} };
    var expected = [{ product_id: "P-1", pack_variant_id: "PV-1", units_per_pack: 5 }];
    var received = null;
    try {
      di3ResolveSupplyFormLines_ = function (createVariants, readOnlyCatalog, lineSnapshot) { received = [createVariants, readOnlyCatalog, lineSnapshot]; return expected; };
      equal(di3ResolveSupplyFormLines(true, false, snapshot), expected);
      equal(received[0], true);
      equal(received[1], false);
      equal(received[2], snapshot);
    } finally { di3ResolveSupplyFormLines_ = original; }
  });

  test("OrderDomain public percentage normalizer delegates all exact arguments", function () {
    var original = di3NormalizeOrderPercentInput_;
    var expected = 0.095;
    var received = null;
    try {
      di3NormalizeOrderPercentInput_ = function (value, numberFormat, fieldName) { received = [value, numberFormat, fieldName]; return expected; };
      equal(di3NormalizeOrderPercentInput(9.5, '0.00"%"', "Комиссия"), expected);
      equal(received[0], 9.5);
      equal(received[1], '0.00"%"');
      equal(received[2], "Комиссия");
    } finally { di3NormalizeOrderPercentInput_ = original; }
  });

  test("TriggerLifecycle public unified edit-trigger facade delegates to the legacy installer", function () {
    var original = di3InstallUnifiedEditTrigger_;
    var calls = 0;
    try {
      di3InstallUnifiedEditTrigger_ = function () { calls++; return true; };
      equal(di3InstallUnifiedEditTrigger(), true);
      equal(calls, 1);
    } finally { di3InstallUnifiedEditTrigger_ = original; }
  });

  test("SupplyFullEdit public row hydrator facade delegates exact row and kind", function () {
    var original = di3HydrateSupplyFullEditRow_;
    var row = ["SUP-1", "SUP-001", "Supplier", "SENT"];
    var expected = row.slice();
    var received = null;
    try {
      di3HydrateSupplyFullEditRow_ = function (input, kind) { received = [input, kind]; return expected; };
      equal(di3HydrateSupplyFullEditRow(row, "SUPPLY"), expected);
      equal(received[0], row);
      equal(received[1], "SUPPLY");
    } finally { di3HydrateSupplyFullEditRow_ = original; }
  });

  test("SupplyCorrectionFifoIntegration public target lot remaining map facade delegates all exact inputs", function () {
    var original = di3BuildSupplyCorrectionTargetLotRemainingMap_;
    var candidate = [{ lot_id: "LOT-1", remaining_quantity: 3 }];
    var allLots = [["LOT-1", "P-1", "MOVE-1"]];
    var superseded = ["MOVE-0"];
    var expected = Object.create(null); expected["LOT-1"] = 3;
    var received = null;
    try {
      di3BuildSupplyCorrectionTargetLotRemainingMap_ = function (a, b, c) { received = [a, b, c]; return expected; };
      equal(di3BuildSupplyCorrectionTargetLotRemainingMap(candidate, allLots, superseded), expected);
      equal(received[0], candidate);
      equal(received[1], allLots);
      equal(received[2], superseded);
    } finally { di3BuildSupplyCorrectionTargetLotRemainingMap_ = original; }
  });

  test("OrderDomain public order-items facade delegates the exact order ID", function () {
    var original = di3GetOrderItems_;
    var expected = [{ order_item_id: "ITEM-1", order_id: "ORDER-1", line_no: 1, row_number: 4 }];
    var received = null;
    try {
      di3GetOrderItems_ = function (orderId) { received = orderId; return expected; };
      equal(di3GetOrderItems("ORDER-1"), expected);
      equal(received, "ORDER-1");
    } finally { di3GetOrderItems_ = original; }
  });

  test("IncrementalFifo public ledger-sequence assignment facade delegates the exact lines array", function () {
    var original = di3AssignLedgerSequencesToLines_;
    var lines = [{ movement_id: "MOVE-1" }, { movement_id: "MOVE-2" }];
    var expected = [17, 18];
    var received = null;
    try {
      di3AssignLedgerSequencesToLines_ = function (input) { received = input; return expected; };
      equal(di3AssignLedgerSequencesToLines(lines), expected);
      equal(received, lines);
    } finally { di3AssignLedgerSequencesToLines_ = original; }
  });

  test("StockCore public returned-order chronology guard delegates all exact arguments", function () {
    var original = di3AssertNoBackdatedMovementBeforeReturnedOrder_;
    var effectiveAt = new Date(2026, 11, 6, 12, 0, 0, 0);
    var expected = true;
    var received = null;
    try {
      di3AssertNoBackdatedMovementBeforeReturnedOrder_ = function (productId, date, label) { received = [productId, date, label]; return expected; };
      equal(di3AssertNoBackdatedMovementBeforeReturnedOrder("P-42", effectiveAt, "приёмка поставки"), expected);
      equal(received[0], "P-42");
      equal(received[1], effectiveAt);
      equal(received[2], "приёмка поставки");
    } finally { di3AssertNoBackdatedMovementBeforeReturnedOrder_ = original; }
  });

  test("CryptoServices public JSON SHA-256 facade delegates the exact payload", function () {
    var original = di3Sha256JsonHex_;
    var payload = { order_id: "ORDER-42", rows: [{ amount: 125 }] };
    var expected = "0123456789abcdef";
    var received = null;
    try {
      di3Sha256JsonHex_ = function (value) { received = value; return expected; };
      equal(di3Sha256JsonHex(payload), expected);
      equal(received, payload);
    } finally { di3Sha256JsonHex_ = original; }
  });

  test("IncrementalFifo public ledger-sequence validator delegates exact value and movement ID", function () {
    var original = di3RequireLedgerSequence_;
    var expected = 42;
    var received = null;
    try {
      di3RequireLedgerSequence_ = function (value, movementId) { received = [value, movementId]; return expected; };
      equal(di3RequireLedgerSequence("42", "MOVE-42"), expected);
      equal(received[0], "42");
      equal(received[1], "MOVE-42");
    } finally { di3RequireLedgerSequence_ = original; }
  });

  test("WarehouseViews public post-commit refresh facade delegates with the exact source label", function () {
    var original = di3RefreshWarehouseViewsAfterCommit_;
    var expected = { refreshed: false, error: "VIEW_REFRESH_FAILED" };
    var received = null;
    try {
      di3RefreshWarehouseViewsAfterCommit_ = function (sourceLabel) { received = sourceLabel; return expected; };
      equal(di3RefreshWarehouseViewsAfterCommit("Поставка SUP-42"), expected);
      equal(received, "Поставка SUP-42");
    } finally { di3RefreshWarehouseViewsAfterCommit_ = original; }
  });

  test("OrderWorkspaceHooks public projection dispatcher delegates with the exact context", function () {
    var original = di3RefreshOrderWorkspaceProjections_;
    var context = { options: { refreshFifoSnapshots: false }, operation_id: "OP-1" };
    var expected = { executed: 2, hook_keys: ["ORDER_REGISTER", "WAREHOUSE"] };
    var received = null;
    try {
      di3RefreshOrderWorkspaceProjections_ = function (input) { received = input; return expected; };
      equal(di3RefreshOrderWorkspaceProjections(context), expected);
      equal(received, context);
    } finally { di3RefreshOrderWorkspaceProjections_ = original; }
  });

  test("FifoReplayHooks dispatches registered callbacks in stable key order with exact context", function () {
    var originalRegistry = DI3_FIFO_REPLAY_PROJECTION_HOOKS_;
    var calls = [];
    var context = { reason: "TEST_REPLAY", run_id: "RUN-1", product_ids: ["P-1"] };
    try {
      DI3_FIFO_REPLAY_PROJECTION_HOOKS_ = Object.create(null);
      di3RegisterFifoReplayProjectionHook_("Z_LAST", function (value) { calls.push(["Z_LAST", value]); });
      di3RegisterFifoReplayProjectionHook_("A_FIRST", function (value) { calls.push(["A_FIRST", value]); });
      var result = di3RunFifoReplayProjectionHooks_(context);
      equal(calls.length, 2);
      equal(calls[0][0], "A_FIRST");
      equal(calls[1][0], "Z_LAST");
      equal(calls[0][1], context);
      equal(calls[1][1], context);
      equal(result.executed, 2);
      equal(result.hook_keys.join(","), "A_FIRST,Z_LAST");
    } finally {
      DI3_FIFO_REPLAY_PROJECTION_HOOKS_ = originalRegistry;
    }
  });

  test("FifoReplayHooks rejects invalid registrations and propagates callback failure", function () {
    var originalRegistry = DI3_FIFO_REPLAY_PROJECTION_HOOKS_;
    var laterHookCalled = false;
    var callbackError = new Error("expected FIFO projection failure");
    try {
      DI3_FIFO_REPLAY_PROJECTION_HOOKS_ = Object.create(null);
      var emptyKeyRejected = false;
      var invalidCallbackRejected = false;
      try { di3RegisterFifoReplayProjectionHook_("  ", function () {}); }
      catch (error) { emptyKeyRejected = /stable key/.test(String(error)); }
      try { di3RegisterFifoReplayProjectionHook_("INVALID", null); }
      catch (error) { invalidCallbackRejected = /must be a function/.test(String(error)); }
      truthy(emptyKeyRejected);
      truthy(invalidCallbackRejected);

      di3RegisterFifoReplayProjectionHook_("A_FAIL", function () { throw callbackError; });
      di3RegisterFifoReplayProjectionHook_("Z_LATER", function () { laterHookCalled = true; });
      var caught = null;
      try { di3RunFifoReplayProjectionHooks_({ run_id: "RUN-FAIL" }); }
      catch (error) { caught = error; }
      equal(caught, callbackError);
      equal(laterHookCalled, false, "dispatch must stop at the first failing hook");
    } finally {
      DI3_FIFO_REPLAY_PROJECTION_HOOKS_ = originalRegistry;
    }
  });

  test("OrderWorkspaceHooks dispatches in stable key order and propagates callback failure", function () {
    var originalRegistry = DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_;
    var calls = [];
    var callbackError = new Error("expected order projection failure");
    try {
      DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_ = Object.create(null);
      di3RegisterOrderWorkspaceProjectionHook_("Z_LAST", function () { calls.push("Z_LAST"); });
      di3RegisterOrderWorkspaceProjectionHook_("A_FIRST", function () { calls.push("A_FIRST"); });
      var result = di3RefreshOrderWorkspaceProjections_({ operation_id: "OP-HOOK-1" });
      equal(calls.join(","), "A_FIRST,Z_LAST");
      equal(result.executed, 2);
      equal(result.hook_keys.join(","), "A_FIRST,Z_LAST");

      DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_ = Object.create(null);
      var laterHookCalled = false;
      di3RegisterOrderWorkspaceProjectionHook_("A_FAIL", function () { throw callbackError; });
      di3RegisterOrderWorkspaceProjectionHook_("Z_LATER", function () { laterHookCalled = true; });
      var caught = null;
      try { di3RefreshOrderWorkspaceProjections_({ operation_id: "OP-HOOK-FAIL" }); }
      catch (error) { caught = error; }
      equal(caught, callbackError);
      equal(laterHookCalled, false);
    } finally {
      DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_ = originalRegistry;
    }
  });

  test("DateTimeCore public effective date/time splitter delegates with exact value and label", function () {
    var original = di3SplitEffectiveDateTime_;
    var value = new Date(2026, 11, 6, 14, 35, 0, 0);
    var expected = { date: new Date(2026, 11, 6, 12, 0, 0, 0), time: "14:35" };
    var received = null;
    try {
      di3SplitEffectiveDateTime_ = function (input, label) { received = [input, label]; return expected; };
      equal(di3SplitEffectiveDateTime(value, "Дата отправки"), expected);
      equal(received[0], value);
      equal(received[1], "Дата отправки");
    } finally { di3SplitEffectiveDateTime_ = original; }
  });

  test("SupplyDomain public supply-items facade delegates with the exact supply ID", function () {
    var original = di3GetSupplyItems_;
    var expected = [{ supply_item_id: "ITEM-1", supply_id: "SUP-1", line_no: 1, row_number: 4 }];
    var received = null;
    try {
      di3GetSupplyItems_ = function (supplyId) { received = supplyId; return expected; };
      equal(di3GetSupplyItems("SUP-1"), expected);
      equal(received, "SUP-1");
    } finally { di3GetSupplyItems_ = original; }
  });

  test("SupplyCorrectionFifoIntegration public effective snapshot facade delegates with all snapshot inputs", function () {
    var original = di3BuildSupplyCorrectionEffectiveFifoSnapshot_;
    var ledger = [["MOVE-1"]], details = [["MOVE-1", "CODE"]], lots = [["LOT-1"]], effectiveMap = { relations: [] };
    var expected = { ledger_rows: ledger, detail_rows: details, lot_rows: lots };
    var received = null;
    try {
      di3BuildSupplyCorrectionEffectiveFifoSnapshot_ = function (a, b, c, d) { received = [a, b, c, d]; return expected; };
      equal(di3BuildSupplyCorrectionEffectiveFifoSnapshot(ledger, details, lots, effectiveMap), expected);
      equal(received[0], ledger);
      equal(received[1], details);
      equal(received[2], lots);
      equal(received[3], effectiveMap);
    } finally { di3BuildSupplyCorrectionEffectiveFifoSnapshot_ = original; }
  });

  test("IncrementalFifo public correction snapshot facades delegate all exact inputs", function () {
    var originalAllocation = di3BuildFifoAllocationSnapshotFingerprint_;
    var originalLots = di3BuildFifoLotCacheSnapshot_;
    var allocations = [["A1", "RUN-1", "P1"]];
    var lotRows = [["LOT-1", "P1", 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5]];
    var remaining = { "LOT-1": 3 };
    var allocationResult = "fingerprint-1";
    var lotResult = [["LOT-1", "P1", 3]];
    var allocationReceived = null, lotReceived = null;
    try {
      di3BuildFifoAllocationSnapshotFingerprint_ = function (rows) { allocationReceived = rows; return allocationResult; };
      di3BuildFifoLotCacheSnapshot_ = function (rows, map, productId) { lotReceived = [rows, map, productId]; return lotResult; };
      equal(di3BuildFifoAllocationSnapshotFingerprint(allocations), allocationResult);
      equal(allocationReceived, allocations);
      equal(di3BuildFifoLotCacheSnapshot(lotRows, remaining, "P1"), lotResult);
      equal(lotReceived[0], lotRows);
      equal(lotReceived[1], remaining);
      equal(lotReceived[2], "P1");
    } finally {
      di3BuildFifoAllocationSnapshotFingerprint_ = originalAllocation;
      di3BuildFifoLotCacheSnapshot_ = originalLots;
    }
  });

  test("ProductIdentity public product label facade delegates all exact display fields", function () {
    var original = di3CreateProductLabel_;
    var values = ["X-Raypad", "Jade", "6.5"];
    var expected = "X-Raypad Jade, 6,5 мм";
    var received = null;
    try {
      di3CreateProductLabel_ = function (brand, model, diameter) { received = [brand, model, diameter]; return expected; };
      equal(di3CreateProductLabel(values[0], values[1], values[2]), expected);
      equal(received[0], values[0]);
      equal(received[1], values[1]);
      equal(received[2], values[2]);
    } finally { di3CreateProductLabel_ = original; }
  });

  test("PackVariants public key builder delegates exact product and pack-size inputs", function () {
    var original = di3BuildPackVariantKey_;
    var productId = "PRODUCT-7";
    var units = 40;
    var expected = "PRODUCT-7\u001f40";
    var received = null;
    try {
      di3BuildPackVariantKey_ = function (id, count) { received = [id, count]; return expected; };
      equal(di3BuildPackVariantKey(productId, units), expected);
      equal(received[0], productId);
      equal(received[1], units);
    } finally { di3BuildPackVariantKey_ = original; }
  });

  test("SupplyDomain public chronology comparator delegates all six exact values", function () {
    var original = di3CompareSupplyOrderChronology_;
    var values = [new Date(2026, 10, 5), new Date(2026, 10, 6), "SUP-5", new Date(2026, 10, 4), new Date(2026, 10, 6), "SUP-4"];
    var received = null;
    var expected = -86400000;
    try {
      di3CompareSupplyOrderChronology_ = function () { received = Array.prototype.slice.call(arguments); return expected; };
      equal(di3CompareSupplyOrderChronology.apply(null, values), expected);
      equal(received.length, 6);
      for (var i = 0; i < values.length; i++) equal(received[i], values[i]);
    } finally { di3CompareSupplyOrderChronology_ = original; }
  });

  test("SchemaRegistry public existing-core-schema validator delegates and preserves issues", function () {
    var original = di3ValidateExistingCoreSchemas_;
    var expected = ["Products: несовместимый заголовок."];
    var calls = 0;
    try {
      di3ValidateExistingCoreSchemas_ = function () { calls++; return expected; };
      equal(di3ValidateExistingCoreSchemas(), expected);
      equal(calls, 1);
    } finally { di3ValidateExistingCoreSchemas_ = original; }
  });

  test("StockCore public movement display-code facade delegates the optional existing rows", function () {
    var original = di3NextMovementDisplayCode_;
    var rows = [["ID-1", "MOV-000007"], ["ID-2", "MOV-000009"]];
    var expected = "MOV-000010";
    var received = null;
    try {
      di3NextMovementDisplayCode_ = function (value) { received = value; return expected; };
      equal(di3NextMovementDisplayCode(rows), expected);
      equal(received, rows);
    } finally { di3NextMovementDisplayCode_ = original; }
  });

  test("SettingsRepository public document month-code getter delegates and returns the original result", function () {
    var original = di3GetDocumentMonthCodes_;
    var expected = ["JAN", "FEB", "MAR"];
    var calls = 0;
    try {
      di3GetDocumentMonthCodes_ = function () { calls++; return expected; };
      equal(di3GetDocumentMonthCodes(), expected);
      equal(calls, 1);
    } finally { di3GetDocumentMonthCodes_ = original; }
  });

  test("SupplyDomain public current form selector facade delegates with the exact sheet", function () {
    var original = di3GetCurrentSupplyFormSelector_;
    var sheet = { name: "Поставка v3" };
    var expected = "SUP-2026-001";
    var received = null;
    try {
      di3GetCurrentSupplyFormSelector_ = function (value) { received = value; return expected; };
      equal(di3GetCurrentSupplyFormSelector(sheet), expected);
      equal(received, sheet);
    } finally { di3GetCurrentSupplyFormSelector_ = original; }
  });

  test("SchemaVersioning public report facade delegates to the existing report builder", function () {
    var original = di3GetSchemaVersioningReport_;
    var expected = { status: "READY", current_version: 12, target_version: 12, issues: [], warnings: [], planned_changes: [] };
    var calls = 0;
    try {
      di3GetSchemaVersioningReport_ = function () { calls++; return expected; };
      equal(di3GetSchemaVersioningReport(), expected);
      equal(calls, 1);
    } finally { di3GetSchemaVersioningReport_ = original; }
  });

  test("SupplyReceiving public status transition validator delegates exact statuses", function () {
    var original = di3ValidateSupplyStatusTransition_;
    var current = "SENT";
    var next = "AWAITING";
    var expected = true;
    var received = null;
    try {
      di3ValidateSupplyStatusTransition_ = function (from, to) { received = [from, to]; return expected; };
      equal(di3ValidateSupplyStatusTransition(current, next), expected);
      equal(received[0], current);
      equal(received[1], next);
    } finally { di3ValidateSupplyStatusTransition_ = original; }
  });

  test("BackupRestore public internal backup facade delegates the exact reason", function () {
    var original = di3CreateSpreadsheetBackupInternal_;
    var reason = "MANUAL_FULL_FIFO_REBUILD";
    var expected = { backup_file_id: "backup-1", verification_status: "VERIFIED" };
    var received = null;
    try {
      di3CreateSpreadsheetBackupInternal_ = function (value) { received = value; return expected; };
      equal(di3CreateSpreadsheetBackupInternal(reason), expected);
      equal(received, reason);
    } finally { di3CreateSpreadsheetBackupInternal_ = original; }
  });

  test("OperationExecutor public recovery facade delegates with the exact operation-type filter", function () {
    var original = di3RecoverPreparedOperations_;
    var types = ["SUPPLY_RECEIVE", "ORDER_DISPATCH"];
    var expected = { recovered: 2, results: [] };
    var received = null;
    try {
      di3RecoverPreparedOperations_ = function (operationTypes) { received = operationTypes; return expected; };
      equal(di3RecoverPreparedOperations(types), expected);
      equal(received, types);
    } finally { di3RecoverPreparedOperations_ = original; }
  });

  test("OperationExecutor public handler capability facade delegates the exact operation type", function () {
    var original = di3HasOperationHandler_;
    var received = null;
    try {
      di3HasOperationHandler_ = function (operationType) { received = operationType; return operationType === "SUPPLY_RECEIVE"; };
      equal(di3HasOperationHandler("SUPPLY_RECEIVE"), true);
      equal(received, "SUPPLY_RECEIVE");
      equal(di3HasOperationHandler("UNKNOWN"), false);
      equal(received, "UNKNOWN");
    } finally { di3HasOperationHandler_ = original; }
  });

  test("OperationExecutor public attempt-journal facade delegates the exact operation id", function () {
    var original = di3GetOperationAttemptRows_;
    var operationId = "OP-ATTEMPT-FACADE";
    var expected = [{ row_number: 2, values: ["ATTEMPT-1", operationId] }];
    var received = null;
    try {
      di3GetOperationAttemptRows_ = function (id) { received = id; return expected; };
      equal(di3GetOperationAttemptRows(operationId), expected);
      equal(received, operationId);
    } finally { di3GetOperationAttemptRows_ = original; }
  });

  test("OperationExecutor public error-disposition facade delegates exact error and disposition", function () {
    var original = di3MarkOperationErrorDisposition_;
    var error = new Error("preflight rejected");
    var expected = new Error("marked");
    var received = null;
    try {
      di3MarkOperationErrorDisposition_ = function (value, disposition) {
        received = [value, disposition];
        return expected;
      };
      equal(di3MarkOperationErrorDisposition(error, "REJECTED"), expected);
      equal(received[0], error);
      equal(received[1], "REJECTED");
    } finally { di3MarkOperationErrorDisposition_ = original; }
  });

  test("MoneyCore public minor-unit readiness facade delegates to the private guard", function () {
    var original = di3AssertMoneyMinorUnitsReady_;
    var calls = 0;
    try {
      di3AssertMoneyMinorUnitsReady_ = function () { calls++; return true; };
      equal(di3AssertMoneyMinorUnitsReady(), true);
      equal(calls, 1);
    } finally { di3AssertMoneyMinorUnitsReady_ = original; }
  });

  test("SupplyReceiving public effective date parser facade delegates with exact value and fallback", function () {
    var original = di3ParseSupplyEffectiveDate_;
    var value = "20.11.2026 14:35";
    var fallback = new Date(2026, 10, 20, 14, 30, 0, 0);
    var expected = new Date(2026, 10, 20, 14, 35, 0, 0);
    var received = null;
    try {
      di3ParseSupplyEffectiveDate_ = function (input, defaultValue) { received = [input, defaultValue]; return expected; };
      equal(di3ParseSupplyEffectiveDate(value, fallback), expected);
      equal(received[0], value);
      equal(received[1], fallback);
    } finally { di3ParseSupplyEffectiveDate_ = original; }
  });

  test("SupplyDomain public calendar-date parser facade delegates with the exact input", function () {
    var original = di3ParseSupplyCalendarDate_;
    var input = "31.12.2026";
    var expected = new Date(2026, 11, 31, 12, 0, 0, 0);
    var received = null;
    try {
      di3ParseSupplyCalendarDate_ = function (value, fieldName) { received = [value, fieldName]; return expected; };
      equal(di3ParseSupplyCalendarDate(input, "Дата заказа"), expected);
      equal(received[0], input);
      equal(received[1], "Дата заказа");
    } finally { di3ParseSupplyCalendarDate_ = original; }
  });

  test("PackVariants public index facade delegates to the legacy loader", function () {
    var original = di3LoadPackVariantIndex_;
    var expected = { byProductAndUnits: { "P1\u001f5": { pack_variant_id: "PV-1" } }, byId: { "PV-1": { product_id: "P1" } } };
    var calls = 0;
    try {
      di3LoadPackVariantIndex_ = function () { calls++; return expected; };
      equal(di3LoadPackVariantIndex(), expected);
      equal(calls, 1);
    } finally { di3LoadPackVariantIndex_ = original; }
  });

  test("SupplyReceiving public receipt-operation lookup facade delegates with the exact supply ID", function () {
    var original = di3GetSupplyReceiptOperation_;
    var expected = { row_number: 8, values: ["OP-RECEIPT", "SUPPLY_RECEIVE:SUP-1"] };
    var received = null;
    try {
      di3GetSupplyReceiptOperation_ = function (supplyId) { received = supplyId; return expected; };
      equal(di3GetSupplyReceiptOperation("SUP-1"), expected);
      equal(received, "SUP-1");
    } finally { di3GetSupplyReceiptOperation_ = original; }
  });

  test("OrderDomain public order lookup facade delegates with the exact order ID", function () {
    var original = di3GetOrderById_;
    var expected = { order_id: "ORDER-1", row_number: 12 };
    var received = null;
    try {
      di3GetOrderById_ = function (orderId) { received = orderId; return expected; };
      equal(di3GetOrderById("ORDER-1"), expected);
      equal(received, "ORDER-1");
    } finally { di3GetOrderById_ = original; }
  });

  test("StockCore public active-run allocation facade delegates to the legacy snapshot loader", function () {
    var original = di3GetActiveRunAllocations_;
    var expected = { run: { run_id: "RUN-1", run_sequence: 4 }, rows: [["ALLOC-1", "RUN-1"]] };
    var calls = 0;
    try {
      di3GetActiveRunAllocations_ = function () { calls++; return expected; };
      equal(di3GetActiveRunAllocations(), expected);
      equal(calls, 1);
    } finally { di3GetActiveRunAllocations_ = original; }
  });

  test("IncrementalFifo public integrity diagnostics facade delegates to the read-only report", function () {
    var original = di3GetFifoIntegrityDiagnostics_;
    var expected = { ok: false, errors: ["inconsistent"], warnings: ["bootstrap"], summary: { ledger_movements: 3 } };
    var calls = 0;
    try {
      di3GetFifoIntegrityDiagnostics_ = function () { calls++; return expected; };
      equal(di3GetFifoIntegrityDiagnostics(), expected);
      equal(calls, 1);
    } finally { di3GetFifoIntegrityDiagnostics_ = original; }
  });

  test("SupplyCorrectionRelations public event-append facade delegates with all arguments", function () {
    var original = di3AppendSupplyCorrectionRelationEvents_;
    var relations = [{ relation_id: "REL-1" }];
    var details = { "REL-1": { reason: "test" } };
    var expected = { appended: 1, skipped_existing: 0 };
    var received = null;
    try {
      di3AppendSupplyCorrectionRelationEvents_ = function (a, b, c, d) { received = [a, b, c, d]; return expected; };
      equal(di3AppendSupplyCorrectionRelationEvents(relations, "PREPARED", "OP-1", details), expected);
      equal(received[0], relations);
      equal(received[1], "PREPARED");
      equal(received[2], "OP-1");
      equal(received[3], details);
    } finally { di3AppendSupplyCorrectionRelationEvents_ = original; }
  });

  test("SupplyCorrectionFifoIntegration public return-lot revaluation facade delegates with all inputs", function () {
    var original = di3BuildSupplyCorrectionReturnLotRevaluations_;
    var returns = [{ movement_id: "RETURN-1" }], returnLots = [["LOT-RETURN"]];
    var allocations = [{ movement_id: "DISPATCH-1" }], effectiveLots = [["LOT-SOURCE"]];
    var expected = { records: [{ return_lot_id: "LOT-RETURN" }], fingerprint: "hash" };
    var received = null;
    try {
      di3BuildSupplyCorrectionReturnLotRevaluations_ = function (a, b, c, d) { received = [a, b, c, d]; return expected; };
      equal(di3BuildSupplyCorrectionReturnLotRevaluations(returns, returnLots, allocations, effectiveLots), expected);
      equal(received[0], returns);
      equal(received[1], returnLots);
      equal(received[2], allocations);
      equal(received[3], effectiveLots);
    } finally { di3BuildSupplyCorrectionReturnLotRevaluations_ = original; }
  });

  test("SupplyCorrection public allocation-audit facade delegates with both evidence inputs", function () {
    var original = di3BuildSupplyCorrectionAllocationAudit_;
    var sourceLines = [{ lot_id: "LOT-1", remaining_quantity: 2 }];
    var allocationMatches = [{ values: ["ALLOC-1"] }];
    var expected = { allocation_count: 1, allocations: [["ALLOC-1"]], fingerprint: "hash" };
    var received = null;
    try {
      di3BuildSupplyCorrectionAllocationAudit_ = function (lines, matches) { received = [lines, matches]; return expected; };
      equal(di3BuildSupplyCorrectionAllocationAudit(sourceLines, allocationMatches), expected);
      equal(received[0], sourceLines);
      equal(received[1], allocationMatches);
    } finally { di3BuildSupplyCorrectionAllocationAudit_ = original; }
  });

  test("SupplyCorrectionExecutionCore public receipt-row builder delegates with the exact payload", function () {
    var original = di3BuildSupplyCorrectionReceiptRows_;
    var payload = { supply_id: "SUP-1", replacement_lines: [{ movement_id: "MOVE-1" }] };
    var expected = { ledger: [["MOVE-1"]], details: [["MOVE-1"]], lots: [["LOT-1"]] };
    var received = null;
    try {
      di3BuildSupplyCorrectionReceiptRows_ = function (operationId, value) { received = [operationId, value]; return expected; };
      equal(di3BuildSupplyCorrectionReceiptRows("OP-CORR", payload), expected);
      equal(received[0], "OP-CORR");
      equal(received[1], payload);
    } finally { di3BuildSupplyCorrectionReceiptRows_ = original; }
  });

  test("SupplyDomain public supply-item row mapper delegates with all arguments", function () {
    var original = di3SupplyItemToRow_;
    var line = { product_id: "P-1", pack_variant_id: "PV-1", packs: 2 };
    var existing = { supply_item_id: "ITEM-1", created_at: "created" };
    var expected = ["ITEM-1", "SUP-1", 3];
    var received = null;
    try {
      di3SupplyItemToRow_ = function (supplyId, value, lineNo, oldItem) { received = [supplyId, value, lineNo, oldItem]; return expected; };
      equal(di3SupplyItemToRow("SUP-1", line, 3, existing), expected);
      equal(received[0], "SUP-1");
      equal(received[1], line);
      equal(received[2], 3);
      equal(received[3], existing);
    } finally { di3SupplyItemToRow_ = original; }
  });

  test("ProductIdentity public identity-part normalizer delegates with the exact value", function () {
    var original = di3NormalizeIdentityPart_;
    var input = "  Pure   AIM ";
    var expected = "pure aim";
    var received = null;
    try {
      di3NormalizeIdentityPart_ = function (value) { received = value; return expected; };
      equal(di3NormalizeIdentityPart(input), expected);
      equal(received, input);
    } finally { di3NormalizeIdentityPart_ = original; }
  });

  test("SupplyDomain public form-line snapshot facade delegates with the exact catalogue mode", function () {
    var original = di3LoadSupplyFormLineSnapshot_;
    var expected = { values: [["Product A", 1, 2, 10]], products: { byId: { P1: {} } }, variants: { byId: { V1: {} } } };
    var received = null;
    try {
      di3LoadSupplyFormLineSnapshot_ = function (readOnlyCatalog) { received = readOnlyCatalog; return expected; };
      equal(di3LoadSupplyFormLineSnapshot(true), expected);
      equal(received, true);
      received = null;
      equal(di3LoadSupplyFormLineSnapshot(false), expected);
      equal(received, false);
    } finally { di3LoadSupplyFormLineSnapshot_ = original; }
  });

  test("SupplyReceiving public status-history facade delegates with all event fields", function () {
    var original = di3EnsureSupplyStatusHistory_;
    var effectiveAt = new Date(2026, 11, 6, 12, 0, 0, 0);
    var expected = true;
    var received = null;
    try {
      di3EnsureSupplyStatusHistory_ = function (supplyId, oldStatus, newStatus, at, operationId, comment) {
        received = [supplyId, oldStatus, newStatus, at, operationId, comment];
        return expected;
      };
      equal(di3EnsureSupplyStatusHistory("SUP-1", "CREATED", "SENT", effectiveAt, "OP-1", "historical"), expected);
      equal(received[0], "SUP-1");
      equal(received[1], "CREATED");
      equal(received[2], "SENT");
      equal(received[3], effectiveAt);
      equal(received[4], "OP-1");
      equal(received[5], "historical");
    } finally { di3EnsureSupplyStatusHistory_ = original; }
  });

  test("OrderDomain public financial-plan facade delegates with the exact input", function () {
    var original = di3BuildOrderFinancialPlan_;
    var input = { lines: [{ product_id: "P-FACADE", quantity: 2, sale_unit_price: 12.5 }], commission_rate: 0.05, commission_paid_by_buyer: true };
    var expected = { goods_amount: 25, commission_amount: 1.25, payable_total: 26.25 };
    var received = null;
    try {
      di3BuildOrderFinancialPlan_ = function (value) { received = value; return expected; };
      equal(di3BuildOrderFinancialPlan(input), expected);
      equal(received, input);
    } finally { di3BuildOrderFinancialPlan_ = original; }
  });

  test("OperationExecutor public initiator accessor delegates to the legacy actor resolver", function () {
    var original = di3GetOperationInitiatorActor_;
    var expected = "initiator@example.test";
    var received = null;
    try {
      di3GetOperationInitiatorActor_ = function (operationId) { received = operationId; return expected; };
      equal(di3GetOperationInitiatorActor("OP-ACTOR"), expected);
      equal(received, "OP-ACTOR");
    } finally { di3GetOperationInitiatorActor_ = original; }
  });

  test("SchemaRegistry public column-value lookup facade delegates with exact lookup arguments", function () {
    var original = di3FindRowByColumnValue_;
    var expected = { row_number: 17, values: ["ROW-17", "KEY-1"] };
    var received = null;
    try {
      di3FindRowByColumnValue_ = function (sheetName, columnIndex, value) { received = [sheetName, columnIndex, value]; return expected; };
      equal(di3FindRowByColumnValue("Operations", 1, "KEY-1"), expected);
      equal(received[0], "Operations");
      equal(received[1], 1);
      equal(received[2], "KEY-1");
    } finally { di3FindRowByColumnValue_ = original; }
  });

  test("SupplyCorrectionFifoIntegration public FIFO-order alias facade delegates without changing snapshots", function () {
    var original = di3ApplySupplyCorrectionFifoOrderAliases_;
    var ledger = [["MOVE-1"]], lots = [["LOT-1"]], effectiveMap = { relations: [] }, sourceLots = [["LOT-SOURCE"]];
    var expected = { ledger_rows: ledger, lot_rows: lots };
    var received = null;
    try {
      di3ApplySupplyCorrectionFifoOrderAliases_ = function (a, b, c, d) {
        received = [a, b, c, d];
        return expected;
      };
      equal(di3ApplySupplyCorrectionFifoOrderAliases(ledger, lots, effectiveMap, sourceLots), expected);
      equal(received[0], ledger);
      equal(received[1], lots);
      equal(received[2], effectiveMap);
      equal(received[3], sourceLots);
    } finally {
      di3ApplySupplyCorrectionFifoOrderAliases_ = original;
    }
  });

  test("OperationExecutor public execution facade delegates to the locked legacy executor", function () {
    var original = di3ExecutePreparedOperation_;
    var operation = { row_number: 4, values: ["OP-FACADE", "IDEMP-FACADE", "MANUAL_STOCK_MOVEMENT", "PRODUCT", "P-1", "PREPARED", "HASH"] };
    var expected = { status: "COMMITTED", operation_id: "OP-FACADE" };
    var received = null;
    try {
      di3ExecutePreparedOperation_ = function (value) { received = value; return expected; };
      equal(di3ExecutePreparedOperation(operation), expected);
      equal(received, operation);
    } finally {
      di3ExecutePreparedOperation_ = original;
    }
  });

  test("ProductsRepository public product-index facade delegates to the legacy loader", function () {
    var original = di3LoadProductsIndex_;
    var expected = { byIdentity: { identity: { product_id: "product-1" } }, byId: { "product-1": { identity_key: "identity" } } };
    var calls = 0;
    try {
      di3LoadProductsIndex_ = function () { calls++; return expected; };
      equal(di3LoadProductsIndex(), expected);
      equal(calls, 1);
    } finally {
      di3LoadProductsIndex_ = original;
    }
  });

  test("OperationState public pending-operation guard facade propagates the legacy guard failure", function () {
    var original = di3AssertNoPendingStockOperations_;
    var calls = 0;
    try {
      di3AssertNoPendingStockOperations_ = function () {
        calls++;
        throw new Error("pending-operation-guard-sentinel");
      };
      var error = null;
      try { di3AssertNoPendingStockOperations(); } catch (caught) { error = caught; }
      truthy(error, "Expected the pending-operation guard to fail closed.");
      equal(error.message, "pending-operation-guard-sentinel");
      equal(calls, 1);
    } finally {
      di3AssertNoPendingStockOperations_ = original;
    }
  });

  test("StockCore public pending-operation guard facade delegates to the legacy guard", function () {
    var original = di3AssertNoOtherPendingStockOperations_;
    var expected = { allowed: true };
    var calls = [];
    try {
      di3AssertNoOtherPendingStockOperations_ = function (key) { calls.push(key); return expected; };
      equal(di3AssertNoOtherPendingStockOperations("ORDER_DISPATCH:order-1"), expected);
      equal(calls.length, 1);
      equal(calls[0], "ORDER_DISPATCH:order-1");
    } finally {
      di3AssertNoOtherPendingStockOperations_ = original;
    }
  });

  test("StockCore public schema ensure facade delegates to the legacy orchestrator", function () {
    var original = di3EnsureStockCoreSchemas_;
    var expected = ["Products", "StockLedger"];
    var calls = 0;
    try {
      di3EnsureStockCoreSchemas_ = function () { calls++; return expected; };
      equal(di3EnsureStockCoreSchemas(), expected);
      equal(calls, 1);
    } finally {
      di3EnsureStockCoreSchemas_ = original;
    }
  });

  test("SchemaRegistry public AppMeta read/write facades delegate to legacy helpers", function () {
    var originalGet = di3GetAppMetaValue_;
    var originalSet = di3SetAppMetaValue_;
    var calls = [];
    try {
      di3GetAppMetaValue_ = function (key) { calls.push(["get", key]); return "meta-value"; };
      di3SetAppMetaValue_ = function (key, value) { calls.push(["set", key, value]); return 12; };
      equal(di3GetAppMetaValue("schema_version"), "meta-value");
      equal(di3SetAppMetaValue("schema_version", 4), 12);
      equal(calls.length, 2);
      equal(calls[0].join("|"), "get|schema_version");
      equal(calls[1].join("|"), "set|schema_version|4");
    } finally {
      di3GetAppMetaValue_ = originalGet;
      di3SetAppMetaValue_ = originalSet;
    }
  });

  test("SchemaRegistry public append facade delegates to the legacy writer", function () {
    var original = di3AppendTableRows_;
    var calls = 0;
    try {
      di3AppendTableRows_ = function (name, rows) {
        calls++;
        equal(name, "DocumentStatusHistory");
        equal(rows.length, 1);
        equal(rows[0][0], "history-1");
        return 1;
      };
      equal(di3AppendTableRows("DocumentStatusHistory", [["history-1"]]), 1);
      equal(calls, 1);
    } finally {
      di3AppendTableRows_ = original;
    }
  });

  test("SchemaRegistry public single-key row read facade delegates to the legacy reader", function () {
    var original = di3ReadRowsByColumnValue_;
    var expected = [{ row_number: 5, values: ["supply-1"] }];
    var calls = 0;
    try {
      di3ReadRowsByColumnValue_ = function (name, column, value) {
        calls++;
        equal(name, "V3_Supplies");
        equal(column, 0);
        equal(value, "supply-1");
        return expected;
      };
      equal(di3ReadRowsByColumnValue("V3_Supplies", 0, "supply-1"), expected);
      equal(calls, 1);
    } finally {
      di3ReadRowsByColumnValue_ = original;
    }
  });

  test("SchemaRegistry public multi-key row read facade delegates to the legacy reader", function () {
    var original = di3ReadRowsByColumnValues_;
    var expected = [{ row_number: 4, values: ["row-4"] }];
    var calls = 0;
    try {
      di3ReadRowsByColumnValues_ = function (name, column, values) {
        calls++;
        equal(name, "StockLedger");
        equal(column, 2);
        equal(values.join("|"), "event-1|event-2");
        return expected;
      };
      equal(di3ReadRowsByColumnValues("StockLedger", 2, ["event-1", "event-2"]), expected);
      equal(calls, 1);
    } finally {
      di3ReadRowsByColumnValues_ = original;
    }
  });

  test("SettingsRepository public read-only preflight facade delegates the report", function () {
    var original = di3PreflightSettingsRepository_;
    var expected = { issues: [], warnings: ["missing defaults will be seeded by setup"] };
    var calls = 0;
    try {
      di3PreflightSettingsRepository_ = function () { calls++; return expected; };
      equal(di3PreflightSettingsRepository(), expected);
      equal(calls, 1);
    } finally {
      di3PreflightSettingsRepository_ = original;
    }
  });

  test("SettingsRepository public validation facade delegates the complete report", function () {
    var original = di3ValidateSettingsRepository_;
    var expected = { issues: [], settings_count: 7, target_gross_margin: 0.35, currency: "RUB", time_zone: "Europe/Moscow" };
    var calls = 0;
    try {
      di3ValidateSettingsRepository_ = function () { calls++; return expected; };
      equal(di3ValidateSettingsRepository(), expected);
      equal(calls, 1);
    } finally {
      di3ValidateSettingsRepository_ = original;
    }
  });

  test("InstallationDiagnostics view delegates to the public report facade and preserves toast output", function () {
    var originalReport = di3BuildInstallationDiagnosticsReport;
    var originalGetSpreadsheet = di3GetSpreadsheet;
    var expected = { status: "READY", errors: [], warnings: [], sheet_grids: [] };
    var toastCalls = [];
    try {
      di3BuildInstallationDiagnosticsReport = function () { return expected; };
      di3GetSpreadsheet = function () {
        return { toast: function (message, title, seconds) { toastCalls.push([message, title, seconds]); } };
      };
      equal(di3RunInstallationDiagnostics(), expected);
      equal(toastCalls.length, 1);
      equal(toastCalls[0][0], "Критических проблем не найдено.");
      equal(toastCalls[0][1], "Диагностика · READY");
      equal(toastCalls[0][2], 8);
    } finally {
      di3BuildInstallationDiagnosticsReport = originalReport;
      di3GetSpreadsheet = originalGetSpreadsheet;
    }
  });

  test("TimeZoneDiagnosticView delegates to the public preflight facade and preserves toast output", function () {
    var originalPreflight = di3PreflightTimeZoneConfig;
    var originalGetSpreadsheet = di3GetSpreadsheet;
    var expected = {
      status: "BLOCKED",
      configured_time_zone: "Europe/Moscow",
      script_time_zone: "Europe/Helsinki",
      spreadsheet_time_zone: "Europe/Moscow",
      issues: ["timezone mismatch"],
      warnings: [],
      planned_changes: []
    };
    var toastCalls = [];
    try {
      di3PreflightTimeZoneConfig = function () { return expected; };
      di3GetSpreadsheet = function () {
        return { toast: function (message, title, seconds) { toastCalls.push([message, title, seconds]); } };
      };
      equal(di3ShowTimeZoneConfiguration(), expected);
      equal(toastCalls.length, 1);
      equal(toastCalls[0][1], "Часовой пояс");
      equal(toastCalls[0][2], 10);
      truthy(toastCalls[0][0].indexOf("BLOCKED: timezone mismatch") >= 0);
    } finally {
      di3PreflightTimeZoneConfig = originalPreflight;
      di3GetSpreadsheet = originalGetSpreadsheet;
    }
  });

  test("TimeZoneDiagnostics public preflight facade delegates the complete report", function () {
    var original = di3PreflightTimeZoneConfig_;
    var expected = { status: "READY", configured_time_zone: "Europe/Moscow", script_time_zone: "Europe/Moscow", spreadsheet_time_zone: "Europe/Moscow", issues: [], warnings: [], planned_changes: [] };
    var calls = 0;
    try {
      di3PreflightTimeZoneConfig_ = function () { calls++; return expected; };
      equal(di3PreflightTimeZoneConfig(), expected);
      equal(calls, 1);
    } finally {
      di3PreflightTimeZoneConfig_ = original;
    }
  });

  test("FifoReplay public archive snapshot facade enforces ScriptLock and delegates replay ID", function () {
    var original = di3ReadFifoReplayArchiveSnapshots_;
    var oldDepth = DI3_SCRIPT_LOCK_DEPTH_;
    var expected = { allocation_rows: [], allocation_archive_rows: [], lot_archive_rows: [] };
    var received = null;
    try {
      DI3_SCRIPT_LOCK_DEPTH_ = 0;
      var blockedWithoutLock = false;
      try { di3ReadFifoReplayArchiveSnapshots("RUN-1"); }
      catch (error) { blockedWithoutLock = /ScriptLock/.test(String(error && error.message || error)); }
      truthy(blockedWithoutLock, "archive snapshot reader must reject calls without ScriptLock");
      DI3_SCRIPT_LOCK_DEPTH_ = 1;
      di3ReadFifoReplayArchiveSnapshots_ = function (id) { received = id; return expected; };
      equal(di3ReadFifoReplayArchiveSnapshots("RUN-1"), expected);
      equal(received, "RUN-1");
    } finally {
      di3ReadFifoReplayArchiveSnapshots_ = original;
      DI3_SCRIPT_LOCK_DEPTH_ = oldDepth;
    }
  });

  test("SchemaRegistry public exact-key reader delegates the physical-row query contract", function () {
    var original = di3ReadRowsByColumnValuesViaTextFinder_;
    var expected = [{ row_number: 7, values: ["OP-1", "KEY-1", "MANUAL_STOCK_MOVEMENT", "STOCK", "DOC-1", "PREPARED"] }];
    var received = null;
    try {
      di3ReadRowsByColumnValuesViaTextFinder_ = function (sheet, column, values) {
        received = [sheet, column, values];
        return expected;
      };
      var keys = ["PREPARED", "RETRYABLE", "QUARANTINED"];
      equal(di3ReadRowsByColumnValuesExact("Operations", 5, keys), expected);
      equal(received[0], "Operations");
      equal(received[1], 5);
      equal(received[2], keys);
    } finally {
      di3ReadRowsByColumnValuesViaTextFinder_ = original;
    }
  });

  test("SchemaRegistry exact-key query preserves bounded TextFinder and fallback contract", function () {
    var source = di3ReadRowsByColumnValuesViaTextFinder_.toString();
    [
      "keys.length <= 25",
      "matchCase(true)",
      "matchEntireCell(true)",
      "matchFormulaText(false)",
      "di3ReadRowsByColumnValues_(sheetName, columnIndex, keys)",
      "row_number: start + offset",
      "hasOwnProperty.call(targets, String(row[columnIndex]))"
    ].forEach(function (contract) {
      truthy(source.indexOf(contract) >= 0, "missing exact-key query contract: " + contract);
    });
  });

  test("SchemaRegistry exact-key query escapes small key sets and revalidates physical rows", function () {
    var originalGetSheet = di3GetSheetOrThrow;
    var schema = DI3_TABLE_SCHEMAS.Operations;
    var finderCalls = [];
    var blockReads = [];
    function makeRow(id, status) {
      var row = [];
      for (var i = 0; i < schema.length; i++) row.push("");
      row[0] = id;
      row[5] = status;
      return row;
    }
    var data = {
      2: makeRow("OP-2", "PREPARED"),
      3: makeRow("OP-3", "A.*"),
      4: makeRow("OP-4", "x|y"),
      5: makeRow("OP-5", "NOT_A_MATCH"),
      6: makeRow("OP-6", "COMMITTED")
    };
    var sheet = {
      getLastRow: function () { return 6; },
      getRange: function (row, column, rowCount, columnCount) {
        if (row === 2 && column === 6 && rowCount === 5 && columnCount === 1) {
          return {
            createTextFinder: function (pattern) {
              var call = { pattern: pattern, options: [] };
              finderCalls.push(call);
              return {
                matchCase: function (value) { call.options.push(["matchCase", value]); return this; },
                matchEntireCell: function (value) { call.options.push(["matchEntireCell", value]); return this; },
                matchFormulaText: function (value) { call.options.push(["matchFormulaText", value]); return this; },
                useRegularExpression: function (value) { call.options.push(["useRegularExpression", value]); return this; },
                findAll: function () {
                  return [5, 2, 4, 4, 999].map(function (rowNumber) {
                    return { getRow: function () { return rowNumber; } };
                  });
                }
              };
            }
          };
        }
        blockReads.push([row, column, rowCount, columnCount]);
        return {
          getValues: function () {
            var result = [];
            for (var offset = 0; offset < rowCount; offset++) result.push(data[row + offset].slice());
            return result;
          }
        };
      }
    };
    try {
      di3GetSheetOrThrow = function (name) { equal(name, "Operations"); return sheet; };
      var result = di3ReadRowsByColumnValuesViaTextFinder_(
        "Operations", 5, ["PREPARED", "A.*", "x|y", "PREPARED", null, ""]
      );
      equal(finderCalls.length, 1);
      equal(finderCalls[0].pattern, "^(?:PREPARED|A\\.\\*|x\\|y)$");
      equal(JSON.stringify(finderCalls[0].options), JSON.stringify([
        ["matchCase", true], ["matchEntireCell", true],
        ["matchFormulaText", false], ["useRegularExpression", true]
      ]));
      equal(blockReads.length, 2);
      equal(JSON.stringify(blockReads), JSON.stringify([[2, 1, 1, schema.length], [4, 1, 2, schema.length]]));
      equal(result.length, 2);
      equal(result[0].row_number, 2);
      equal(result[0].values[0], "OP-2");
      equal(result[1].row_number, 4);
      equal(result[1].values[0], "OP-4");
    } finally {
      di3GetSheetOrThrow = originalGetSheet;
    }
  });

  test("SchemaRegistry exact-key query switches to individual literal searches above 25 keys", function () {
    var originalGetSheet = di3GetSheetOrThrow;
    var schema = DI3_TABLE_SCHEMAS.Operations;
    var finderCalls = [];
    function makeRow(id, status) {
      var row = [];
      for (var i = 0; i < schema.length; i++) row.push("");
      row[0] = id;
      row[5] = status;
      return row;
    }
    var sheet = {
      getLastRow: function () { return 3; },
      getRange: function (row, column, rowCount, columnCount) {
        if (row === 2 && column === 6 && rowCount === 2 && columnCount === 1) {
          return {
            createTextFinder: function (pattern) {
              var call = { pattern: pattern, regex: null };
              finderCalls.push(call);
              return {
                matchCase: function () { return this; },
                matchEntireCell: function () { return this; },
                matchFormulaText: function () { return this; },
                useRegularExpression: function (value) { call.regex = value; return this; },
                findAll: function () {
                  return [{ getRow: function () { return 2; } }, { getRow: function () { return 3; } }];
                }
              };
            }
          };
        }
        return {
          getValues: function () { return [makeRow("OP-2", "K00"), makeRow("OP-3", "K01")]; }
        };
      }
    };
    try {
      di3GetSheetOrThrow = function () { return sheet; };
      var keys = [];
      for (var i = 0; i < 26; i++) keys.push("K" + (i < 10 ? "0" : "") + i);
      var result = di3ReadRowsByColumnValuesViaTextFinder_("Operations", 5, keys);
      equal(finderCalls.length, 26);
      equal(finderCalls[0].pattern, "K00");
      equal(finderCalls[25].pattern, "K25");
      equal(finderCalls.every(function (call) { return call.regex === false; }), true);
      equal(result.length, 2);
      equal(result[0].row_number, 2);
      equal(result[1].row_number, 3);
    } finally {
      di3GetSheetOrThrow = originalGetSheet;
    }
  });

  test("SchemaRegistry exact-key query uses the legacy exact-row fallback when TextFinder is unavailable", function () {
    var originalGetSheet = di3GetSheetOrThrow;
    var originalFallback = di3ReadRowsByColumnValues_;
    var expected = [{ row_number: 8, values: ["OP-8"] }];
    var received = null;
    try {
      di3GetSheetOrThrow = function () {
        return {
          getLastRow: function () { return 8; },
          getRange: function () { return {}; }
        };
      };
      di3ReadRowsByColumnValues_ = function (sheet, column, keys) {
        received = [sheet, column, keys];
        return expected;
      };
      equal(di3ReadRowsByColumnValuesViaTextFinder_("Operations", 5, ["A", "B", "A", null]), expected);
      equal(received[0], "Operations");
      equal(received[1], 5);
      equal(JSON.stringify(received[2]), JSON.stringify(["A", "B"]));
    } finally {
      di3GetSheetOrThrow = originalGetSheet;
      di3ReadRowsByColumnValues_ = originalFallback;
    }
  });

  test("SchemaRegistry public table read facade delegates to the legacy reader", function () {
    var original = di3ReadTableValues_;
    var expected = [["product-1", "Brand"]];
    var calls = 0;
    try {
      di3ReadTableValues_ = function (name) { calls++; equal(name, "Products"); return expected; };
      equal(di3ReadTableValues("Products"), expected);
      equal(calls, 1);
    } finally {
      di3ReadTableValues_ = original;
    }
  });

  test("RuntimeServices public DocumentProperties facade delegates to the legacy adapter", function () {
    var original = di3DocumentProperties_;
    var expected = { marker: "document-properties" };
    var calls = 0;
    try {
      di3DocumentProperties_ = function () { calls++; return expected; };
      equal(di3DocumentProperties(), expected);
      equal(calls, 1);
    } finally {
      di3DocumentProperties_ = original;
    }
  });

  test("RuntimeServices public actor identity facade delegates to the legacy accessor", function () {
    var original = di3GetActorEmail_;
    var calls = 0;
    try {
      di3GetActorEmail_ = function () { calls++; return "actor@example.test"; };
      equal(di3GetActorEmail(), "actor@example.test");
      equal(calls, 1);
    } finally {
      di3GetActorEmail_ = original;
    }
  });

  test("RuntimeServices public sheet layout facades delegate to legacy helpers", function () {
    var originals = [di3CompactSheet_, di3EnsureSheetCapacity_, di3SetFrozenRowsSafely_, di3PrepareNewSheet_];
    var calls = [];
    var expected = [{ compact: true }, { capacity: true }, { frozen: true }, { prepared: true }];
    try {
      di3CompactSheet_ = function (sheet, rows, columns) { calls.push(["compact", sheet, rows, columns]); return expected[0]; };
      di3EnsureSheetCapacity_ = function (sheet, rows, columns) { calls.push(["capacity", sheet, rows, columns]); return expected[1]; };
      di3SetFrozenRowsSafely_ = function (sheet, rows) { calls.push(["frozen", sheet, rows]); return expected[2]; };
      di3PrepareNewSheet_ = function (sheet, rows, columns) { calls.push(["prepared", sheet, rows, columns]); return expected[3]; };
      var sheet = { marker: "sheet" };
      equal(di3CompactSheet(sheet, 7, 4), expected[0]);
      equal(di3EnsureSheetCapacity(sheet, 8, 5), expected[1]);
      equal(di3SetFrozenRowsSafely(sheet, 3), expected[2]);
      equal(di3PrepareNewSheet(sheet, 9, 6), expected[3]);
      equal(calls.length, 4);
      equal(calls[0][0], "compact"); equal(calls[0][1], sheet); equal(calls[0][2], 7); equal(calls[0][3], 4);
      equal(calls[1][0], "capacity"); equal(calls[1][1], sheet); equal(calls[1][2], 8); equal(calls[1][3], 5);
      equal(calls[2][0], "frozen"); equal(calls[2][1], sheet); equal(calls[2][2], 3);
      equal(calls[3][0], "prepared"); equal(calls[3][1], sheet); equal(calls[3][2], 9); equal(calls[3][3], 6);
    } finally {
      di3CompactSheet_ = originals[0];
      di3EnsureSheetCapacity_ = originals[1];
      di3SetFrozenRowsSafely_ = originals[2];
      di3PrepareNewSheet_ = originals[3];
    }
  });

  test("DateCore public facades preserve strict and tolerant conversion contracts", function () {
    var source = new Date("2026-01-02T03:04:05.000Z");
    var converted = di3ToDate(source, "Дата");
    equal(converted.getTime(), source.getTime());
    truthy(converted !== source, "Date conversion must return a defensive copy");
    equal(di3ToMillis(source), source.getTime());
    equal(di3ToMillis("not-a-date"), 0);
    var invalidDateRejected = false;
    try {
      di3ToDate("not-a-date", "Дата");
    } catch (error) {
      invalidDateRejected = /некорректная дата/.test(String(error));
    }
    truthy(invalidDateRejected, "di3ToDate must reject invalid input");
  });

  test("DateCore public facades delegate to legacy helpers for compatibility", function () {
    var originalDate = di3ToDate_;
    var originalMillis = di3ToMillis_;
    var seen = [];
    try {
      di3ToDate_ = function (value, label) { seen.push(["date", value, label]); return "DATE"; };
      di3ToMillis_ = function (value) { seen.push(["millis", value]); return 123; };
      equal(di3ToDate("input", "Label"), "DATE");
      equal(di3ToMillis("input"), 123);
      equal(seen.length, 2);
      equal(seen[0][0], "date");
      equal(seen[0][1], "input");
      equal(seen[0][2], "Label");
      equal(seen[1][0], "millis");
      equal(seen[1][1], "input");
    } finally {
      di3ToDate_ = originalDate;
      di3ToMillis_ = originalMillis;
    }
  });

  test("existing-workbook schema migrations require the explicit setup coordinator", function () {
    var calls = [];
    var originalOrder = di3UpgradeOrderSettlementSchema_;
    var originalStock = di3UpgradeStockLotsSchema_;
    var originalStockMoney = di3UpgradeStockLotsMoneySchema_;
    var originalAllocationsMoney = di3UpgradeStockAllocationsMoneySchema_;
    var originalSupplyDates = di3UpgradeSupplyPlanningDatesSchema_;
    try {
      di3UpgradeOrderSettlementSchema_ = function () { calls.push("order"); return "order"; };
      di3UpgradeStockLotsSchema_ = function () { calls.push("stock_lots"); return "stock_lots"; };
      di3UpgradeStockLotsMoneySchema_ = function () { calls.push("stock_lots_money"); return "stock_lots_money"; };
      di3UpgradeStockAllocationsMoneySchema_ = function () { calls.push("stock_allocations_money"); return "stock_allocations_money"; };
      di3UpgradeSupplyPlanningDatesSchema_ = function () { calls.push("supply_planning_dates"); return "supply_planning_dates"; };

      var skipped = di3RunCoreSchemaMigrations_(false);
      equal(skipped.status, "SKIPPED");
      equal(skipped.migrations.length, 0);
      equal(calls.length, 0);

      var result = di3RunCoreSchemaMigrations_(true);
      equal(result.status, "COMPLETED");
      equal(result.migrations.length, 5);
      equal(calls.join(","), "order,stock_lots,stock_lots_money,stock_allocations_money,supply_planning_dates");
    } finally {
      di3UpgradeOrderSettlementSchema_ = originalOrder;
      di3UpgradeStockLotsSchema_ = originalStock;
      di3UpgradeStockLotsMoneySchema_ = originalStockMoney;
      di3UpgradeStockAllocationsMoneySchema_ = originalAllocationsMoney;
      di3UpgradeSupplyPlanningDatesSchema_ = originalSupplyDates;
    }
  });


  test("IncrementalFifo public product preflight facade delegates all candidate identities and result", function () {
    var original = di3PreflightFifoForProductScoped_;
    var ledger = ["movement", "operation", "event", "product"];
    var detail = ["movement", "code", "IN"];
    var lot = ["lot", "product", "movement"];
    var existing = { row_number: 7, values: ["persisted"] };
    var expected = { status: "READY", mode: "INCREMENTAL_TAIL", product_id: "product" };
    var received = null;
    try {
      di3PreflightFifoForProductScoped_ = function (productId, ledgerRow, detailRow, lotRow, existingMatch) {
        received = [productId, ledgerRow, detailRow, lotRow, existingMatch];
        return expected;
      };
      equal(di3PreflightFifoForProductScoped("product", ledger, detail, lot, existing), expected);
      equal(received[0], "product");
      equal(received[1], ledger);
      equal(received[2], detail);
      equal(received[3], lot);
      equal(received[4], existing);
    } finally {
      di3PreflightFifoForProductScoped_ = original;
    }
  });

  var report = { passed: passed, failed: failed.length, failures: failed };
  console.log(JSON.stringify(report, null, 2));
  if (failed.length) throw new Error('Core Foundation tests failed: ' + failed.length + '/' + (passed + failed.length));
  return report;
}
