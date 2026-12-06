# Apps Script — исходники приложения

Эта папка содержит production-исходники Dots Inventory для Google Apps Script. Файлы организуются по функциональным областям; по мере переноса групп скриптов в отдельные подпапки для каждой такой папки создаётся собственный README.

## Структура

- `00_DI3_AppConfig.gs` остаётся в корне как стабильный user-configuration/Bootstrap seam; переносить его можно только отдельной миграцией.
- Остальные файлы в корне src/apps_script/ — ещё не распределённые по функциональным областям production-модули.
- [domain/README.md](domain/README.md) — бизнес-доменные модели и детерминированные правила предметной области.
- [core/README.md](core/README.md) — чистые общие примитивы; README каждого подкаталога описывает конкретную подсистему.
- [infrastructure/README.md](infrastructure/README.md) — repository adapters и инфраструктурные сервисы; каждый функциональный подкаталог имеет собственный README.
- [infrastructure/crypto/README.md](infrastructure/crypto/README.md) — Apps Script Utilities SHA-256 adapter.
- [infrastructure/schema/README.md](infrastructure/schema/README.md) — static persistence-schema contracts.
- [infrastructure/triggers/README.md](infrastructure/triggers/README.md) — managed Apps Script trigger lifecycle.
- [application/orders/README.md](application/orders/README.md) — application-level order register input and workflows.
- [application/fifo/README.md](application/fifo/README.md) — FIFO application and projection coordination.
- [application/orders/projections/README.md](application/orders/projections/README.md) — order workspace projection hook registry and dispatch contract.
- [application/events/README.md](application/events/README.md) — installable edit-event routing and handler dispatch.
- [application/diagnostics/README.md](application/diagnostics/README.md) — read-only application timezone preflight.
- [presentation/README.md](presentation/README.md) — user-facing presentation adapters.
- [presentation/fifo/README.md](presentation/fifo/README.md) — FIFO history spreadsheet workspace.
- [presentation/supplies/README.md](presentation/supplies/README.md) — supply-form edit event adapter and UI coordination.
- [presentation/diagnostics/README.md](presentation/diagnostics/README.md) — timezone diagnostic toast view.
- [application/README.md](application/README.md) — use cases и ручные maintenance-команды.
- [github_updater/README.md](github_updater/README.md) — отдельная подсистема GitHub Updater: состав модулей, связи, порядок работы, установка и правила изменения.
- QA-only Apps Script tests are stored in [tests/apps_script/](../../tests/apps_script/), outside the production source root; their entry points are loaded only by Node test runners.
- Этот README описывает структуру; он не является Apps Script-файлом и не загружается в проект.

## Единый список production-файлов

Источник истины для состава production-модулей — [tools/build/source-manifest.json](../../tools/build/source-manifest.json).

- modules[] задаёт точные пути и порядок модулей, включаемых в release payload.
- expectedModuleCount защищает от незамеченного изменения состава.
- bootstrapModules[] перечисляет минимальный набор зависимостей для одноразового GitHub Bootstrap.
- Release manifest формируется из этого списка, содержит закреплённые commit URL, размер и SHA-256 каждого файла.
- CI проверяет, что все .gs внутри src/apps_script/ учтены в source manifest. Исключения должны быть явно описаны в exclusions.
- При упаковке вложенные .gs переносятся в плоский набор Apps_Script/ по basename. Поэтому одинаковые имена файлов в разных подпапках запрещены.

README, тесты из tests/apps_script/, документация и вспомогательные файлы не входят в modules[] и не устанавливаются в Apps Script.

## Обязательный стандарт модулей и функций

Подробные правила именования .gs, публичных и внутренних функций, глобальных символов, триггеров, зависимостей и безопасного верхнего уровня собраны в [Apps Script Module Standards](../../docs/04_platform/APPS_SCRIPT_MODULE_STANDARDS.md). Этот документ обязателен для новых модулей и переносов существующего кода.

## Правила организации модулей

1. Переноси функционально связанные скрипты в отдельную подпапку, не меняя публичные имена функций без проверки всех вызовов.
2. Добавляй в папку README.md с назначением, перечнем файлов, зависимостями, порядком инициализации, точками входа, тестами и ограничениями безопасности.
3. Обновляй tools/build/source-manifest.json: точный путь каждого production .gs, expectedModuleCount и, если нужно, bootstrapModules.
4. Проверяй уникальность basename: Google Apps Script получает плоский список файлов, структура папок в проекте не сохраняется.
5. Обновляй build/test scripts и release packaging так, чтобы вложенные файлы включались по манифесту, а не отдельными ручными cp для каждой папки.
6. Запускай синтаксические и профильные regression tests. После изменений в updater дополнительно запускай node tools/test_release_manifest.js и node tools/run_github_deployment_manager_tests.js.
7. Не включай runtime probes, staging или исторические файлы в production без отдельного решения и явного изменения манифеста.

## Текущая граница

В отдельные папки вынесены GitHub Updater, Core primitives (dates, money, identity), Domain FIFO replay, Infrastructure repositories/time-provider и Application catalog/orders/events/diagnostics and Presentation diagnostics. Следующие функциональные переносы должны повторять структуру и уровень документации соответствующих README, адаптируя содержание под свою подсистему.


## FIFO replay

Детерминированное воспроизведение FIFO вынесено в [domain/fifo/replay/](domain/fifo/replay/). Перенос меняет только расположение исходника: порядок подключения по-прежнему задаёт source manifest, а Apps Script bundle остаётся плоским.


## Date/time responsibilities

- [infrastructure/time/](infrastructure/time/) содержит timezone adapter, зависящий от Apps Script Utilities и AppConfig.
- [application/orders/register/](application/orders/register/) содержит parser сохранённого legacy значения регистра заказа. Он обращается к timezone adapter через публичный контракт.
