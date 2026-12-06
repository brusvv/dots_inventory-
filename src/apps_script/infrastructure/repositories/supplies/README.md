# Supply Repository

Узкий read-only repository adapter для поиска записи поставки в таблице V3_Supplies.

## Состав

| Файл | Ответственность |
|---|---|
| `02_DI3_SupplyRepository.gs` | Поиск поставки по ID и отображение schema columns в объект записи с физическим номером строки. |

## Публичный API

- `di3GetSupplyById(supplyId)` — возвращает запись поставки с полями из DI3_TABLE_SCHEMAS.V3_Supplies и row_number; при отсутствии возвращает null.

## Зависимости и ограничения

- Schema contract: `DI3_TABLE_SCHEMAS.V3_Supplies`.
- Табличный lookup: `di3FindRowByColumnValue("V3_Supplies", 0, supplyId)`.
- Модуль выполняет чтение; он не создаёт, не принимает, не отменяет и не редактирует поставки.
- Workflow и lifecycle остаются в SupplyDomain/SupplyReceiving/HistoricalSupply и других application modules.
- Не добавлять сюда Spreadsheet UI, меню, бизнес-переходы статусов или обходные записи в ledger/stock.

## Проверки

- `node tools/run_supply_workspace_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
- `bash tools/check_syntax.sh` и Apps Script Quality Gates

Node-тесты не заменяют Apps Script runtime acceptance.
