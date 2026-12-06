# FIFO domain

Доменные правила FIFO-оценки складских движений и партий.

## Назначение

- Стабильный порядок FIFO-событий и партий.
- Детерминированное воспроизведение ledger/detail/lot snapshots.
- Расчёт распределений потребления партий и стоимости без доступа к хранилищу.
- Построение fingerprint для результата replay через переданный контракт хеширования.

## Границы

- Здесь находится чистая доменная логика FIFO.
- Чтение таблиц, подготовка snapshot, коррекции, блокировки, запись allocations и orchestration остаются в соответствующих application/infrastructure модулях.
- Не добавлять сюда SpreadsheetApp, DriveApp, LockService, UI или сетевые вызовы.
- Публичные facade-функции сохраняют текущие имена; внутренние underscore-функции остаются локальными реализациями и тестовыми seams.

## Подсистемы

- [replay/README.md](replay/README.md) — детерминированный replay planner и FIFO fingerprint.

## Проверки

- Профильный runner: `node tools/run_fifo_replay_tests.js`.
- Полный набор доменных проверок: `node tools/run_core_domain_tests.js` (если он включён в текущем checkout).
- Production bundle строится по упорядоченному `tools/build/source-manifest.json`; физическая вложенность не задаёт runtime-порядок.
