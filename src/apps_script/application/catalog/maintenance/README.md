# Product Catalog Maintenance

Содержит отдельные ручные repair/maintenance use cases для каталога. Это не обычные операции чтения/сохранения товара.

## Состав

| Файл | Ответственность |
|---|---|
| `DI3_ProductDiameterRepair.gs` | Одноразовое исправление диаметра товара, который Google Sheets ранее автоматически сохранил как дату. |\n| `DI3_ProductPublicCodeAllocator.gs` | Lock-bound workflow валидации и последовательного выделения durable `PRD-####` кодов. |

## Публичная точка входа

- `di3RepairDateCoercedProductDiameters()` — сканирует Products и исправляет только те значения Date, у которых день/месяц независимо подтверждаются диаметром в identity_key. Неоднозначные строки остаются без изменений и возвращаются в unresolved.\n- `di3EnsureProductPublicCodesWorkflow()` — под ScriptLock проверяет существующие регистрации и добавляет отсутствующие последовательные `PRD-####` коды; публичная совместимость для вызывающих модулей сохраняется через StockCore facade.

## Побочные эффекты и безопасность

- Repair функция захватывает ScriptLock и изменяет формат/ячейки Products.\n- Allocator workflow захватывает тот же nested-safe ScriptLock, проверяет дубликаты `product_id`/`display_code`, продолжает последовательность от максимального существующего `PRD-####` и добавляет только отсутствующие регистрации.
- Изменяет формат колонки диаметра и отдельные ячейки листа Products.
- Это mutating maintenance action. Не запускать автоматически и не выполнять на production без отдельного разрешения, проверенного backup и заранее определённого тестового сценария.
- Исправляет только точные совпадения; не переписывает исторические identity keys и не угадывает неоднозначные даты.

## Зависимости и проверки

Использует Spreadsheet/Sheet/Lock adapters, Products table reader, Utilities timezone formatting и Core Identity normalizers. Проверки источника выполняются общими Core Domain и System Safety suites; поведение записи требует отдельного disposable Apps Script/workbook acceptance.
