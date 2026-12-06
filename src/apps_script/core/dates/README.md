# Core / Dates

Чистые преобразования и нормализация дат/времени, общие для доменных и прикладных сценариев.

## Состав

| Файл | Ответственность |
|---|---|
| `00_DI3_DateCore.gs` | Преобразование входных значений в Date и получение миллисекундного timestamp. |

## API и ограничения

- `di3ToDate(value)` — публичный фасад преобразования значения в дату.
- `di3ToMillis(value)` — публичный фасад получения timestamp.
- Внутренние реализации `di3ToDate_` и `di3ToMillis_` остаются деталями модуля.
- Модуль не должен читать/записывать Google Sheets, использовать Drive, UI, PropertiesService или LockService.
- Снабжение/поставка может иметь дополнительные правила валидации дат; они принадлежат соответствующему домену, а не Core.

## Зависимости и загрузка

Модуль использует только встроенные JavaScript-типы. Его production-позиция фиксируется в `tools/build/source-manifest.json`; он должен загружаться до потребителей date helpers.

## Проверки

Профильные проверки выполняются через:
- `node tools/run_core_domain_tests.js`
- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`

Node-тесты не подтверждают поведение Google Apps Script runtime.
