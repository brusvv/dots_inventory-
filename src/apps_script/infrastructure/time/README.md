# Infrastructure / Time

Платформенные адаптеры даты и времени, зависящие от Google Apps Script Utilities и конфигурации приложения.

## Модули

- `DI3_ConfiguredDateTimeAdapter.gs` — преобразует timestamp в бизнес-дату и время в настроенном IANA timezone; использует `Utilities.formatDate/parseDate`, `di3ToDate()` и `di3GetConfiguredTimeZone()`.

## Границы

- Это не чистый Core: модуль зависит от Apps Script Utilities и конфигурационного timezone provider.
- Не размещать здесь UI, регистровые правила конкретного use case, чтение/запись таблиц или бизнес-политику.
- Публичный контракт `di3SplitEffectiveDateTime(value, label)` предназначен для межмодульных вызовов; underscore implementation остаётся локальной реализацией.
- Дата и время возвращаются в прежнем формате: `{ date: Date-at-local-noon, time: "HH:mm" }`.

## Порядок и тесты

Модуль стоит в source manifest после AppConfig и Core Date primitives. Его точное место загрузки определяется `tools/build/source-manifest.json`. Изменения проверяются Core Foundation, Supply Workspace UX, Catalog/Order UX и System Safety runners, а также Quality Gates и Package Build.
