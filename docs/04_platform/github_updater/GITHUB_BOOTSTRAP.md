# GitHub Updater — первоначальная установка (Bootstrap)

## Цель и границы

Одноразовый Bootstrap подключает GitHub Updater к уже существующему spreadsheet-bound Dots Inventory Apps Script-проекту. Он не устанавливает всё приложение и не выполняет миграции.

## Предварительные требования

1. Целевой Apps Script привязан к Google Sheets и содержит основное приложение.
2. В Google Cloud project включён Google Apps Script API.
3. В фактическом appsscript.json присутствуют scopes:
   - https://www.googleapis.com/auth/script.projects
   - https://www.googleapis.com/auth/script.external_request
   - https://www.googleapis.com/auth/script.storage
   - https://www.googleapis.com/auth/drive (DriveApp.createFile требует именно этот scope)
   - https://www.googleapis.com/auth/spreadsheets.currentonly или https://www.googleapis.com/auth/spreadsheets
4. Реальный appsscript.json сохраняется и не заменяется репозиторным файлом.
5. Для приватного репозитория нужен fine-grained GitHub PAT с Contents: Read.

Scopes добавляются вручную до запуска: .gs-файл не может расширить собственный manifest до авторизации. При выключенном API или недостающих scopes Bootstrap остановится до записи исходников.

## Порядок запуска

1. Открой tools/bootstrap/00_DI3_GitHubBootstrap.gs в доверенной ветке.
2. В существующем Apps Script-проекте создай файл с точным именем 00_DI3_GitHubBootstrap.gs и вставь полный исходник.
3. Открой целевую таблицу → **Расширения → Apps Script**, затем запусти di3GitHubBootstrap() из редактора именно связанного проекта. Запуск из триггера, Apps Script API, веб-приложения или standalone-проекта не поддерживает интерактивный prompt/UI; Bootstrap остановится до записи исходников.
4. Введи PAT. Для публичного репозитория можно оставить поле пустым. Google prompt не маскирует ввод.
5. Проверь ветку, commit SHA, состав модулей и Drive backup в окне подтверждения.
6. Подтверди установку только для ожидаемого Script ID и проверенной резервной копии.
7. После BOOTSTRAPPED_AND_VERIFIED обнови таблицу и проверь Dev → Обновление скриптов.

## Защита от неполной установки

- Source manifest и Git tree читаются из выбранной ветки; загрузка идёт по immutable commit SHA.
- Каждый файл сверяется с Git blob SHA-1.
- Перед записью создаётся и перечитывается Drive backup.
- Перед записью повторно проверяется fingerprint проекта.
- Установка модулей и удаление временного файла — две отдельные записи с read-back после каждой.
- Если ветка изменилась до записи, Bootstrap прекращает работу.
- При неопределённом результате записи не повторяй запуск до проверки проекта и backup.

## После Bootstrap

Bootstrap удаляет только собственный файл. Штатный di3GitHubStartup() остаётся и проверяет наличие updater; он не является установщиком. Далее используется обычный поток: выбор источника → Preview → verified backup → отдельное подтверждение Install.

Bootstrap не запускает setup, миграции схемы, FIFO rebuild, импорт, складские операции, изменения таблицы или переключение versioned deployments. Runtime acceptance проводится отдельно на восстановленной тестовой таблице и отдельном Script ID.
