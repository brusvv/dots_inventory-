# Core / Identity

Чистые нормализация и построение канонической идентичности товара. Модуль не обращается к Google Apps Script services и не выполняет persistence.

## Состав

| Файл | Ответственность |
|---|---|
| `01_DI3_ProductIdentity.gs` | Нормализация Unicode/text, частей идентичности, диаметра и построение стабильного identity key/display label. |
| `DI3_ProductDisplayCode.gs` | Чистое формирование fallback-кода товара `PRD-XXXXXXXX` без чтения и записи таблиц. |

## Публичный API

- `di3NormalizeText(value)`
- `di3NormalizeIdentityPart(value)`
- `di3NormalizeDiameter(value, displayValue)`
- `di3BuildIdentityKey(brand, model, diameter)`
- `di3CreateProductLabel(brand, model, diameter)`
- `di3FormatProductDisplayCode(productId)`

Внутренние функции с завершающим подчёркиванием не вызываются из других файлов.

## Инварианты

- Нормализация текста использует Unicode NFKC, trim и схлопывание пробелов.
- Identity key строится из нормализованных brand/model/diameter; бренд обязателен, пустая модель остаётся отдельной частью ключа.
- Диаметр, распознанный как дата, считается некорректным и не превращается в идентификатор.
- Fallback display code очищает UUID/ID от не-алфавитно-цифровых символов, приводит к верхнему регистру и показывает не более первых восьми символов; пустой ID даёт `PRD-UNKNOWN`.
- Зарегистрированный код из `ProductPublicCodes` имеет приоритет; этот formatter применяется только при отсутствии записи в карте.
- Модуль не должен читать/записывать листы, обращаться к UI, Drive, PropertiesService или LockService.

## Зависимости и проверки

Только встроенные JavaScript-типы. Модуль включён в explicit production manifest и загружается до потребителей identity helpers.

Профильная проверка: `node tools/run_fifo_replay_tests.js` (включает зависимые pure domain helpers); дополнительно — общий Core Domain runner и CI Quality Gates. Node-тесты не заменяют Apps Script runtime acceptance.
