# FIFO replay

## Модуль

- `06_DI3_FifoReplayCore.gs` — детерминированная сортировка FIFO-событий и партий, построение replay plan, расчёт allocations/cost status и fingerprint.

## Контракт

- Вход: переданные вызывающим кодом массивы ledger rows, movement detail rows и lot rows, а также необязательный cutoff.
- Выход: план allocations, costs по движениям, остатки партий, счётчики и cutoff.
- Модуль не читает и не изменяет Google Sheets/Drive и не берёт блокировки.
- Валидация некорректных связей, партий, количеств, типов движения и себестоимости выполняется до/во время построения плана с fail-closed ошибками.
- Для денежных расчётов использует общие MoneyMathCore функции; для дат — DateCore; fingerprint делегирует публичному контракту OperationState.

## Порядок загрузки

Порядок задаётся `tools/build/source-manifest.json`, а не расположением файла. FIFO replay должен загружаться после своих date/schema/identity/money/operation-state зависимостей и до StockCore, FIFO hooks и IncrementalFifo.

## Тесты

- `node tools/run_fifo_replay_tests.js` — focused runner, явно загружает зависимости и этот модуль.
- `tests/apps_script/09_DI3_StockCoreTests.gs` — основной набор FIFO/StockCore regression assertions.

Изменение пути не меняет публичные имена функций или runtime-порядок. При изменении зависимостей обновляйте manifest и focused runner вместе.
