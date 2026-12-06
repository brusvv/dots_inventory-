# Core / Money

Чистая целочисленная арифметика денежных сумм и распределение стоимости FIFO. Модуль не читает и не записывает таблицы и не содержит workflow.

## Состав

| Файл | Ответственность |
|---|---|
| `30_DI3_MoneyMathCore.gs` | Конвертация major/minor units, округление, безопасное целочисленное mul/div, пропорциональное распределение и расчёт остаточной стоимости FIFO-партии/аллокации. |

## Публичный API

- `di3MoneyToMinorUnits(value, fieldName, allowNegative)`
- `di3MoneyFromMinorUnits(minorUnits)`
- `di3MoneyRound(value)`
- `di3MoneyRoundRatioToInteger(totalMinor, numerator, denominator)`
- `di3MoneyAllocateLotCostMinor(totalMinor, initialQuantity, consumedBefore, takeQuantity)`
- `di3MoneyGetLotTotalCostMinor(lotRow)`
- `di3MoneyGetAllocationCostMinor(allocationRow)`
- `di3MoneyGetLotRemainingCostMinor(lotRow)`

Функции с завершающим подчёркиванием — внутренние реализации и не должны вызываться из других файлов.

## Зависимости и контракты

- Используются только встроенные JavaScript-типы и глобальная константа `DI3_MONEY_MINOR_UNIT_SCALE`.
- Денежные значения хранятся/передаются как безопасные целые minor units; масштаб равен 100.
- Округление — sign-aware half-up; FIFO allocation использует cumulative proportional rounding, чтобы сумма частей совпадала с полной стоимостью партии.
- Не добавлять сюда SpreadsheetApp, DriveApp, PropertiesService, UI, locks или чтение базовой валюты. Адаптеры и миграции находятся в отдельных модулях.

## Проверки

Модуль загружается явными списками в:
- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`
- `node tools/run_supply_workspace_ux_tests.js`
- `node tools/run_system_safety_ux_tests.js`
- `node tools/run_warehouse_dashboard_tests.js`

Дополнительно выполняются общий syntax check и CI Quality Gates. Node-тесты не являются runtime acceptance.
