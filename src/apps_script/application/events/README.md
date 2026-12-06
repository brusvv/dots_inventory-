# Application / Events

Модуль маршрутизации installable edit events. Папка относится к Application, потому что её задача — направить событие в соответствующий application/workspace handler, а не реализовать саму бизнес-операцию или управлять жизненным циклом триггеров.

## Модули

- `26_DI3_EventDispatcher.gs` — стабильная точка входа `di3UnifiedOnEdit(e)`; маршрутизирует событие по имени листа к специализированным обработчикам настроек, финансов, склада, каталога и поставок.

## Границы и зависимости

- Сохраняет существующее публичное имя `di3UnifiedOnEdit`: оно зарегистрировано как installable edit-trigger handler.
- Не создаёт, не удаляет и не переустанавливает триггеры. Их lifecycle остаётся в `25_DI3_TriggerLifecycle.gs`.
- Не переносит в себя бизнес-правила специализированных обработчиков; только выбирает нужный handler и выполняет уже существующее обновление dashboard для настроек.
- Использует sheet-name constants, Workspace handlers, `di3RefreshWarehouseDashboard()`, `di3RefreshSettingsWorkspace()` и `di3GetSpreadsheet()`.
- Порядок production-загрузки задаётся `tools/build/source-manifest.json`; физический перенос не меняет manifest position и Apps Script runtime contract.

## Проверки

- `node tools/run_system_safety_ux_tests.js`
- GitHub Actions Quality Gates и Package Build.

Node/CI tests не заменяют проверку installable trigger в disposable Apps Script project.
