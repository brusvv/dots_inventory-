# Order register input

## Модуль

- `DI3_OrderRegisterDateTimeInput.gs` — преобразует сохранённое legacy значение даты следующего этапа заказа в пару `{ date, time }` для регистра/формы.

## Контракт

- Пустое значение возвращает `{ date: "", time: "" }`.
- Валидный Date преобразуется через публичный `di3SplitEffectiveDateTime()` из Infrastructure/Time.
- Время `00:00` трактуется как legacy date-only значение и возвращается пустым.
- Любое другое значение, не являющееся валидным Date или пустым, приводит к прежней диагностической ошибке о некорректной дате следующего этапа.
- Публичная функция `di3SplitRegisterEffectiveInput()` и private test seam `di3SplitRegisterEffectiveInput_()` сохранены.

## Зависимости и тесты

Зависимость направлена Application → Infrastructure public contract. Межмодульный вызов не использует underscore helper. Manifest размещает модуль перед OrderWorkspace. Проверки: `node tools/run_catalog_order_ux_tests.js`, `node tools/run_system_safety_ux_tests.js` и Core Foundation.
