# Infrastructure / Time

Платформенные адаптеры даты и времени, зависящие от Google Apps Script Utilities и конфигурации приложения.

## Модули

- `DI3_ConfiguredTimeZoneProvider.gs` — платформенный provider для configured IANA timezone и Apps Script project timezone; использует `Utilities.formatDate()` и `Session.getScriptTimeZone()`.
- `DI3_ConfiguredDateTimeAdapter.gs` — преобразует timestamp в бизнес-дату и время в настроенном IANA timezone; использует `Utilities.formatDate/parseDate`, `di3ToDate()` и AppConfig public facade `di3GetConfiguredTimeZone()`.

## Границы

- Это не чистый Core: provider зависит от Apps Script Utilities/Session и `DI3_APP_CONFIG`; DateTime adapter зависит от provider через AppConfig compatibility facade.
- Не размещать здесь UI, регистровые правила конкретного use case, чтение/запись таблиц или бизнес-политику.
- Публичные provider facades `di3ResolveConfiguredTimeZone()` и `di3ResolveScriptTimeZone()` вызываются только через AppConfig compatibility adapters; underscore implementations остаются локальными.
- Публичный контракт `di3SplitEffectiveDateTime(value, label)` предназначен для межмодульных вызовов; underscore implementation остаётся локальной реализацией.
- Дата и время возвращаются в прежнем формате: `{ date: Date-at-local-noon, time: "HH:mm" }`.

## Порядок и тесты

Provider стоит в source manifest сразу после AppConfig; DateTime adapter — после Core Date primitives. Оба входят в production manifest, а provider также включён в `bootstrapModules`. Его точное место загрузки определяется `tools/build/source-manifest.json`. Изменения проверяются Core Foundation, Supply Workspace UX, Catalog/Order UX и System Safety runners, а также Quality Gates и Package Build.
