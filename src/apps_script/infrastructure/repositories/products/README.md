# Products Repository

Repository adapter для чтения индекса товаров и построения строковой проекции перед сохранением. Ручные maintenance actions вынесены в Application.

## Состав

| Файл | Ответственность |
|---|---|
| `02_DI3_ProductsRepository.gs` | Индекс товаров по identity_key/product_id, lookup по ключам и построение row projection. |
| `DI3_ProductPublicCodesRepository.gs` | Read-only map `product_id → display_code` для зарегистрированных кодов товара. |

## Публичный API

- `di3LoadProductsIndex()` — строит индексы byIdentity/byId; отклоняет отсутствующие и дублирующиеся ключи.
- `di3LoadProductByIdentity(identityKey)` — lookup по канонической identity.
- `di3LoadProductById(productId)` — lookup по immutable product_id.
- `di3ProductToRow(product, productId, timestamp, stored)` — строит row array, сохраняя created_at/active при обновлении.
- `di3LoadProductPublicCodeMap()` — возвращает карту только из полных строк `ProductPublicCodes`; если лист отсутствует, возвращает пустую карту.

## Зависимости и ограничения

- Schema: `DI3_TABLE_SCHEMAS.Products`.
- Табличное чтение: `di3ReadTableValues("Products")`.
- Каноническая идентичность приходит из Core Identity.
- Модуль не выполняет ручное восстановление дат и не показывает UI.
- `ProductPublicCodes` reader не создаёт лист, не изменяет данные, не назначает коды и не берёт lock.
- Запись должна выполняться вызывающим Application workflow через утверждённые операции; repository не владеет бизнес-переходами.

## Проверки

- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`
- `node tools/run_core_domain_tests.js`
- `bash tools/check_syntax.sh`

Node-тесты не заменяют Apps Script runtime acceptance.
