# Domain / Stock

Доменная политика ручных складских движений IN/OUT.

## Состав

| Файл | Ответственность |
|---|---|
| `DI3_ManualMovementPolicy.gs` | Список допустимых оснований, нормализация/проверка cost status и построение канонического payload ручного движения. |

## API

- `di3BuildManualMovementCommandPolicy(product, command, nowValue)` — проверяет уже загруженный продукт и нормализует команду IN/OUT. `nowValue` — необязательные часы для детерминированных тестов.
- `di3ValidateManualStockReason(movementType, reasonCode, note)` — проверяет соответствие основания типу движения и обязательность комментария для OTHER.
- `di3ValidateManualInboundCost(costStatus, unitCost)` — нормализует KNOWN/FREE/UNKNOWN и проверяет входящую себестоимость.
- `di3NormalizeManualStockCostStatus(value)` — нормализует статус себестоимости.

## Границы

- Домен получает product snapshot аргументом; сам не читает Products и не вызывает repository.
- Не регистрирует Operations, не пишет StockLedger/StockLots/StockMovementDetails, не запускает FIFO и не управляет ScriptLock.
- Существующие StockCore helpers сохранены как compatibility facades.
- Posting, immutable payload, idempotency, executor, recovery и FIFO commit остаются в прежнем production workflow.

## Проверки

- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`
- Apps Script Quality Gates и runtime acceptance.
