# Infrastructure / Repositories

Слой repository адаптеров обеспечивает ограниченное чтение/запись табличных записей и преобразование строк в объекты. Доменные правила, workflow, формы и бизнес-решения остаются вне этого слоя.

## Подсистемы

- [supplies/README.md](supplies/README.md) — read adapter для поиска поставки по immutable supply ID.
- [products/README.md](products/README.md) — product index, lookup и row projection; maintenance workflow вынесен в Application.

## Контракт

- Каждый repository имеет явно ограниченный набор публичных операций.
- Внутренние функции с суффиксом _ остаются внутри файла.
- Возвращаемые записи должны сохранять физический row number там, где он нужен вызывающему workflow.
- Изменения таблиц должны проходить через утверждённые операции и их инварианты; не добавлять обходные write API.

## Зависимости и проверки

Repositories используют SchemaRegistry/table access и schema definitions. Проверяй соответствующие domain/integration runners и AST dependency graph.
