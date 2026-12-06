/**
 * Pure fallback formatter for short product display codes.
 *
 * Persisted ProductPublicCodes entries are resolved by StockCore first.
 * This formatter is used only when no persisted display code exists.
 */
function di3FormatProductDisplayCode(productId) {
  return di3FormatProductDisplayCode_(productId);
}

function di3FormatProductDisplayCode_(productId) {
  var token = String(productId || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
  return token ? "PRD-" + token.substring(0, 8) : "PRD-UNKNOWN";
}
