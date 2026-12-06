# Infrastructure

Infrastructure реализует технические адаптеры и доступ к внешнему состоянию приложения: Google Sheets repositories, schema, locks, settings и backup. Здесь не размещаются пользовательские формы и бизнес-политика.

## Структура

- [repositories/README.md](repositories/README.md) — адаптеры чтения/записи доменных таблиц.
- [time/README.md](time/README.md) — Apps Script timezone-aware date/time adapters.
- [crypto/README.md](crypto/README.md) — Apps Script Utilities SHA-256 service adapter.
- [schema/README.md](schema/README.md) — static table and persistence-schema definitions.
- [triggers/README.md](triggers/README.md) — managed installable edit-trigger lifecycle.
- Другие подкаталоги создаются только вместе с реальными модулями и отдельным README.

## Правила

- Repository отвечает за отображение строк/записей и ограниченные операции хранения; workflow и пользовательские решения принадлежат Application/Presentation.
- Схемы и заголовки берутся из централизованных schema contracts.
- Не обходить append-only/FIFO/operation contracts прямой записью в таблицы.
- Не выполнять миграции и бизнес-операции на верхнем уровне файла.
- Production load order задаётся explicit source manifest.

## Проверки

Запускай профильные Node runners и Quality Gates для затронутого домена. Node/CI не заменяют runtime acceptance на disposable Apps Script project.
