# Application / Catalog

Use cases и обслуживание каталога товаров, не относящиеся к обычному repository read/write mapping.

## Подсистемы

- [maintenance/README.md](maintenance/README.md) — отдельные ручные maintenance-команды каталога.

## Границы

- Чистая нормализация и identity rules находятся в Core Identity.
- Чтение и проекция записей находятся в Infrastructure / Repositories / Products.
- UI и пользовательские entrypoints остаются в Presentation/Entrypoints.
- Maintenance-команды не должны запускаться неявно из обычного workflow.
