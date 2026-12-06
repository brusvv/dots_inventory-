# Application / Orders

Application-level use cases и преобразования входных данных, принадлежащие сценариям заказов.

## Подсистемы

- [register/README.md](register/README.md) — преобразование сохранённых значений регистра заказов для миграции/построения формы.
- [projections/README.md](projections/README.md) — registry and dispatch for order-workspace projection hooks.

## Границы

- Не смешивать входную адаптацию регистра с общим timezone adapter (Infrastructure/Time).
- Доменные расчёты и правила заказа принадлежат OrderDomain/Domain; таблицы и сохранение — Infrastructure/Repositories; UI остаётся в OrderWorkspace.
- Общие публичные функции остаются доступны из других модулей; физическое расположение не должно менять глобальный Apps Script contract.
