# Core

Core содержит чистые и переиспользуемые примитивы приложения. Код этого слоя не должен зависеть от доменных сценариев, Google Sheets/Drive, UI, GitHub или orchestration.

## Подсистемы

- [dates/](dates/README.md) — преобразование дат и времени без доступа к таблицам.
- [identity/](identity/README.md) — нормализация текста и каноническая идентичность товара.
- [money/](money/README.md) — точная целочисленная арифметика денежных сумм и FIFO cost allocation.

## Правила

- Новая логика здесь должна быть детерминированной и по возможности чистой.
- Сервисные операции Google Apps Script остаются в Platform/Infrastructure.
- Доменная политика и workflow не должны переезжать сюда только ради повторного использования.
- Production load order задаётся [source manifest](../../../tools/build/source-manifest.json), а не алфавитом или порядком обхода каталогов.
- Каждый функциональный подкаталог обязан поддерживать собственный README и профильные тесты.

## Проверки

- `bash tools/check_syntax.sh`
- `node tools/run_core_domain_tests.js`
- `node tools/run_fifo_replay_tests.js`
- `node tools/run_order_domain_tests.js`

Тесты запускаются из корня репозитория. Они не заменяют Apps Script runtime acceptance.
