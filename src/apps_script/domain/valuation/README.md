# Domain / Valuation

Детерминированные вычислительные модели оценки складского остатка по FIFO-партиям.

## Состав

| Файл | Ответственность |
|---|---|
| `DI3_ProductFifoValuation.gs` | Сводная оценка товара: остатки партий, известная/неизвестная себестоимость, следующий FIFO cost, средняя себестоимость и статус покрытия. |

## API

- `di3BuildProductValuation(productId, lotRows, allocationRows)` — строит valuation projection из переданных строк партий и FIFO-распределений.
- `di3BuildProductValuationDomain_` — private implementation seam; не использовать из других модулей.

## Границы

- Функция не читает Sheets и не владеет репозиториями, блокировками, UI или восстановлением.
- Все строки передаются вызывающим слоем; результат полностью вычисляется в памяти.
- Зависимости от дат и денежных величин идут через публичные Core API.
- StockCore сохраняет private compatibility helper `di3BuildProductValuation_`, но production-вызовы используют public Domain API.

## Проверки

- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`
- `node tools/run_core_domain_tests.js`

Node regression tests не заменяют Apps Script runtime acceptance.
