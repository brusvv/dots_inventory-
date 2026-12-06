/** Products repository for the clean-start v3 application. */
/** Public cross-module facade for the Products repository index. */
function di3LoadProductsIndex() {
  return di3LoadProductsIndex_();
}

function di3LoadProductsIndex_() {
  var rows = di3ReadTableValues("Products");
  var schema = DI3_TABLE_SCHEMAS.Products;
  var byIdentity = {};
  var byId = {};
  rows.forEach(function (row, offset) {
    var record = {};
    schema.forEach(function (header, i) { record[header] = row[i]; });
    var identity = String(record.identity_key || "");
    var productId = String(record.product_id || "");
    if (!identity || !productId) {
      throw new Error('Products: строка ' + (offset + 2) + ' не содержит product_id или identity_key.');
    }
    if (Object.prototype.hasOwnProperty.call(byIdentity, identity)) {
      throw new Error('Products: повторяется identity_key в строках ' + byIdentity[identity].row_number + ' и ' + (offset + 2) + '.');
    }
    if (Object.prototype.hasOwnProperty.call(byId, productId)) {
      throw new Error('Products: повторяется product_id "' + productId + '".');
    }
    record.row_number = offset + 2;
    byIdentity[identity] = record;
    byId[productId] = record;
  });
  return { byIdentity: byIdentity, byId: byId };
}

/** Public cross-module facade for product lookup by canonical identity key. */
function di3LoadProductByIdentity(identityKey) {
  return di3LoadProductByIdentity_(identityKey);
}

function di3LoadProductByIdentity_(identityKey) {
  var index = di3LoadProductsIndex_();
  return index.byIdentity[String(identityKey)] || null;
}

/** Public cross-module facade for product lookup by immutable product_id. */
function di3LoadProductById(productId) {
  return di3LoadProductById_(productId);
}

function di3LoadProductById_(productId) {
  var index = di3LoadProductsIndex_();
  return index.byId[String(productId)] || null;
}

/** Public cross-module facade for product-row projection before repository writes. */
function di3ProductToRow(product, productId, timestamp, stored) {
  return di3ProductToRow_(product, productId, timestamp, stored);
}

function di3ProductToRow_(product, productId, timestamp, stored) {
  var createdAt = stored && stored.created_at ? stored.created_at : timestamp;
  var active = stored ? stored.active : true;
  return [
    productId,
    product.identity_key,
    product.brand,
    product.model || "",
    product.diameter || "",
    product.category || "",
    product.shape || "",
    product.material || "",
    product.thickness || "",
    product.foam || "",
    product.current_sale_price === "" || product.current_sale_price == null ? "" : product.current_sale_price,
    active,
    createdAt,
    timestamp,
    timestamp
  ];
}
