# GitHub updater — стартовая функция

## Назначение

`di3GitHubStartup()` — лёгкая стартовая точка для уже установленного Dots Inventory, когда оператор хочет перейти к обновлению исходников через GitHub.

Функция только выполняет предварительную проверку проекта и показывает следующий шаг. Она **не** является первоначальным установщиком и сама ничего не скачивает и не записывает.

## Использование

1. В проекте Apps Script должны быть установлены актуальные модули GitHub updater, включая Branch Selector (модули 43–46).
2. Запусти `di3GitHubStartup()` вручную из редактора Apps Script.
3. При статусе `READY` выбери источник штатной функцией `di3SelectGitHubSourceBranch()`.
4. Выполни стандартный Preview.
5. Установка допускается только штатным confirmed installer после verified backup и явного YES.

## Проверки

Стартовая функция проверяет Script ID, доступность активной связанной таблицы, наличие функций Branch Selector/Preview/Installer и наличие сохранённого выбора ветки/commit SHA.

Статусы:
- `READY` — updater обнаружен, можно перейти к выбору источника и Preview.
- `NOT_BOUND_TO_SPREADSHEET` — не найден активный связанный Spreadsheet.
- `UPDATER_MODULES_MISSING` — отсутствует один или несколько ожидаемых модулей.
- `PREFLIGHT_ERROR` — ошибка при чтении контекста проекта.

## Границы безопасности

- Не вызывает `projects.updateContent`.
- Не создаёт Drive backup и не требует GitHub token.
- Не меняет Script Properties.
- Не изменяет листы, данные, формулы или настройки таблицы.
- Не запускает setup, Clean Start, миграции, FIFO, импорт, rollback или складские операции.
- Не запускает старый browser Bootstrap.

Для первоначальной установки пустого проекта см. архивный материал `legacy/github-browser-bootstrap/BROWSER_ONLY_BOOTSTRAP.md`. Этот прежний Bootstrap привязан к старому commit и не является рекомендуемым способом установки текущего Branch Selector.
