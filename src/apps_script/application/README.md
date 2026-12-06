# Application

Application содержит use cases, команды и координацию сценариев. Здесь располагаются действия, которые связывают доменные правила, repository adapters и платформенные сервисы.

## Структура

- [catalog/README.md](catalog/README.md) — сценарии и обслуживание каталога товаров.
- [orders/README.md](orders/README.md) — application-level order input and register workflows.
- [fifo/README.md](fifo/README.md) — post-replay FIFO projection coordination.
- [events/README.md](events/README.md) — installable edit-event routing to specialized application handlers.
- [diagnostics/README.md](diagnostics/README.md) — read-only application preflight reports.

## Правила

- Сценарий должен иметь явную точку входа и понятные предусловия.
- Не дублируй доменные инварианты и не обходи repository/schema contracts.
- Операции, меняющие таблицы, должны быть явными, защищёнными lock/idempotency там, где это предусмотрено, и документированными.
- Не запускать mutating maintenance автоматически при открытии таблицы, загрузке модуля или обычном чтении.

## Проверки

Запускай профильные domain/UX/safety runners и Quality Gates. Для mutating сценариев CI не заменяет проверку на disposable workbook.
