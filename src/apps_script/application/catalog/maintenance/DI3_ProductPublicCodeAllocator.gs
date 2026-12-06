/**
 * Application workflow for durable product display-code allocation.
 *
 * Owns the serialized allocation transaction. Repository methods only read/write
 * the relevant rows; this workflow preserves the existing ScriptLock boundary.
 */
function di3EnsureProductPublicCodesWorkflow() {
  return di3WithLock(function () {
    var snapshot = di3LoadProductPublicCodeAllocationData();
    if (!snapshot || snapshot.ready !== true) return { added: 0 };

    var products = snapshot.productRows || [];
    var codes = snapshot.codeRows || [];
    var byProduct = {};
    var usedCodes = {};
    var maxSequence = 0;

    codes.forEach(function (row, index) {
      var productId = String(row[0] || "");
      var code = String(row[1] || "");
      if (!productId || !code) throw new Error("ProductPublicCodes: пустой product_id или display_code в строке " + (index + 2) + ".");
      if (byProduct[productId]) throw new Error("ProductPublicCodes: повторяется product_id " + productId + ".");
      if (usedCodes[code]) throw new Error("ProductPublicCodes: повторяется display_code " + code + ".");
      byProduct[productId] = true;
      usedCodes[code] = true;
      var match = code.match(/^PRD-(\\d+)$/);
      if (match) maxSequence = Math.max(maxSequence, Number(match[1]));
    });

    var rows = [];
    products.forEach(function (row) {
      var productId = String(row[0] || "");
      if (!productId || byProduct[productId]) return;
      maxSequence++;
      var code = "PRD-" + String(maxSequence).padStart(4, "0");
      if (usedCodes[code]) throw new Error("Не удалось выделить уникальный код товара " + code + ".");
      rows.push([productId, code, new Date()]);
      byProduct[productId] = true;
      usedCodes[code] = true;
    });

    di3AppendProductPublicCodeRows(rows);
    return { added: rows.length };
  });
}
