/** Dots Inventory — SHA-256 service adapter for canonical application payloads. */
/** Public cross-module facade for JSON.stringify-based SHA-256 fingerprints. */
function di3Sha256JsonHex(value) {
  return di3Sha256JsonHex_(value);
}

function di3Sha256JsonHex_(value) {
  var canonical = JSON.stringify(value);
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, canonical, Utilities.Charset.UTF_8);
  return bytes.map(function (byte) {
    return (byte < 0 ? byte + 256 : byte).toString(16).padStart(2, "0");
  }).join("");
}

/** @deprecated Compatibility alias for historical supply-correction callers. */
function di3SupplyFullEditHash_(value) {
  return di3Sha256JsonHex_(value);
}
