/** Dots Inventory — user-facing product catalog save entrypoint and refresh orchestration. */
function di3SaveNewProductForm() {
  var sheet = di3GetSpreadsheet_().getSheetByName(DI3_PRODUCT_FORM_SHEET);
  if (!sheet) throw new Error('Лист «Карточка продукта» не найден.');
  var selected = String(sheet.getRange(DI3_PRODUCTS_UI_CELLS.selected).getValue() || "");
  if (selected) {
    var updated = di3SaveProductForm();
    if (typeof di3RefreshDependentCatalogViews_ === "function") di3RefreshDependentCatalogViews_();
    var message = "Карточка товара обновлена";
    if (updated.pack_variant) {
      message += updated.pack_variant.created
        ? ". Добавлена фасовка " + updated.pack_variant.units_per_pack + " шт."
        : ". Фасовка " + updated.pack_variant.units_per_pack + " шт. уже существует";
    }
    di3GetSpreadsheet_().toast(message, "Продукты", 6);
    return updated;
  }
  var form = sheet.getRange("B6:B15").getValues().map(function (r) { return r[0]; });
  var command = {
    brand: form[0], model: form[1], diameter: form[2], category: form[3], shape: form[4],
    material: form[5], thickness: form[6], foam: form[7], current_sale_price: form[8], units_per_pack: form[9]
  };
  var normalizedDiameter = di3NormalizeDiameter_(command.diameter, command.diameter);
  if (!di3NormalizeText_(command.brand)) throw new Error('Заполни обязательное поле «Бренд».');
  if (normalizedDiameter.invalidDate) throw new Error('Диаметр похож на дату. Укажи корректный диаметр или оставь поле пустым.');
  var identityKey = di3BuildIdentityKey_(command.brand, command.model, normalizedDiameter.value);
  var existing = di3LoadProductByIdentity_(identityKey);
  if (existing) {
    var existingOption = di3GetProductOptionLabel_(existing);
    sheet.getRange(DI3_PRODUCTS_UI_CELLS.selected).setValue(existingOption);
    var loadResult = di3LoadSelectedProductToForm({ requestedOption: existingOption });
    if (loadResult && loadResult.status === "CANCELLED_BY_USER") return loadResult;
    di3GetSpreadsheet_().toast(
      'Товар ' + existingOption + ' уже существует. Карточка загружена; для добавления фасовки укажи её размер в B15 и сохрани.',
      "Товар уже существует",
      8
    );
    return { created: false, existing: true, product_id: existing.product_id, display_code: di3GetShortProductCode_(existing.product_id), label: di3GetProductLabel_(existing) };
  }
  var result = di3CreateProduct(command);
  if (!result.created) {
    throw new Error(result.message || "Не удалось создать товар.");
  }
  di3RefreshProductsSheet();
  di3RefreshProductFormValidations();
  if (typeof di3RefreshDependentCatalogViews_ === "function") di3RefreshDependentCatalogViews_();
  sheet.getRange("B4:B15").clearContent();
  sheet.getRange("B16").setValue("Создано: " + result.display_code + ". Фасовки можно добавить при редактировании товара.");
  di3SetProductFormStateBaseline_(sheet);
  di3GetSpreadsheet_().toast(result.display_code + " · " + result.label, "Товар создан", 5);
  return result;
}
