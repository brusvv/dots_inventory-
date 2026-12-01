# Одноразовый GitHub Bootstrap

## Назначение

Временный однофайловый установщик GitHub Updater для уже существующего spreadsheet-bound Dots Inventory Apps Script-проекта. Это не установщик всего приложения и не мигратор данных.

## Установка

1. Убедись, что проект Apps Script связан с нужной Google-таблицей и содержит основное приложение.
2. В Google Cloud project включи Google Apps Script API.
3. В фактический appsscript.json добавь OAuth scopes:
   - https://www.googleapis.com/auth/script.projects
   - https://www.googleapis.com/auth/script.external_request
   - https://www.googleapis.com/auth/script.storage
   - https://www.googleapis.com/auth/drive (DriveApp.createFile требует именно этот scope).
   - https://www.googleapis.com/auth/spreadsheets.currentonly (или spreadsheets, если он уже используется).
4. Сохрани manifest. Не заменяй его файлом из репозитория.
5. Создай в Apps Script файл с точным именем 00_DI3_GitHubBootstrap.gs.
6. Скопируй в него полный текст tools/bootstrap/00_DI3_GitHubBootstrap.gs из доверенной ветки.
7. Открой целевую таблицу → **Расширения → Apps Script** и запусти di3GitHubBootstrap() из редактора связанного проекта. При первом запуске выдай Google-разрешения. Не запускай Bootstrap из триггера/API/web app/standalone-контекста: там недоступен SpreadsheetApp.getUi().
8. В prompt введи GitHub PAT. Для публичного репозитория поле можно оставить пустым; для приватного нужен Contents: Read.

Ввод токена выполняется стандартным Google prompt и не маскируется. Не вставляй токен в код или таблицу.

## Что делает Bootstrap

- Разрешает ветку в полный commit SHA и скачивает файлы только по этому commit.
- Проверяет Git tree и Git blob SHA-1 каждого файла.
- Использует bootstrapModules из tools/build/source-manifest.json.
- Проверяет фактический appsscript.json, OAuth scopes и зависимости.
- Не заменяет существующий AppConfig, чтобы не потерять пользовательские настройки; проверяет наличие GITHUB_RELEASE. Аналогично не перезаписывает существующее меню, если в нём отсутствуют пункты updater.
- Создаёт Drive backup исходников, перечитывает его и сверяет точное содержимое.
- После отдельного YES устанавливает модули, сверяет весь проект через read-back, затем отдельной записью удаляет только временный Bootstrap и повторяет проверку.
- Сохраняет введённый токен в Script Properties только после успешной установки.

Если проверка до записи не пройдена, исходники не меняются. При неопределённом результате записи не запускай Bootstrap повторно до проверки проекта и backup.

## Ограничения

- Проект должен быть привязан к Google Sheets.
- OAuth scopes добавляются вручную заранее: .gs-файл не может безопасно расширить appsscript.json до авторизации.
- Bootstrap меняет только Apps Script source files из bootstrapModules. Он не меняет данные таблицы, формулы, schema, FIFO, остатки, заказы, поставки, триггеры или deployments.
- Backup содержит исходники проекта, но не данные таблицы, Script Properties, триггеры или deployments.
- После Bootstrap проверь Dev → Обновление скриптов на отдельной восстановленной тестовой таблице.
