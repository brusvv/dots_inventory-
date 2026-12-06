# GitHub Updater

> Модули этой подсистемы подчиняются общим [стандартам Apps Script: имена файлов, функции, глобальные символы и точки входа](../../../docs/04_platform/APPS_SCRIPT_MODULE_STANDARDS.md).

Подсистема GitHub Updater отвечает за получение проверенного исходного кода Dots Inventory из GitHub, предварительное сравнение с целевым Apps Script-проектом, резервное копирование исходников, подтверждённую установку и откат кода.

Одноразовый первоначальный Bootstrap описан в [tools/bootstrap/README.md](../../../tools/bootstrap/README.md) и [GITHUB_BOOTSTRAP.md](../../../docs/04_platform/github_updater/GITHUB_BOOTSTRAP.md). Он не является частью обычного release payload.

## Состав модулей

| Файл | Ответственность |
|---|---|
| 00_DI3_GitHubStartup.gs | Read-only стартовая диагностика уже установленного updater. Не является первоначальным установщиком. |
| 43_DI3_GitHubApiClient.gs | Общий GitHub API transport, manifest validation, version/hash и безопасная валидация branch/source paths. |
| 43_DI3_GitHubDeploymentManager.gs | Release inspection, compatibility и чтение Apps Script project content. |
| 43_DI3_GitHubBranchSelector.gs | Выбор ветки и commit pinning, tree preflight, проверка branch metadata и построение branch manifest/diff. |
| 43_DI3_GitHubSourceBackup.gs | Формирование, сохранение, read-back verification, retention и управление резервными копиями исходников Apps Script. |
| 43_DI3_GitHubSourceFingerprint.gs | SHA-256 / Git blob fingerprint и сравнение содержимого Apps Script-проекта. |
| 44_DI3_GitHubInstallPreview.gs | Проверка и пакетная загрузка закреплённых исходников (fetchAll, ограниченные batch), построение read-only Preview и diff. |
| 45_DI3_GitHubConfirmedInstaller.gs | Отдельное подтверждение, финальные guards, запись через Apps Script API и read-back verification. |
| 46_DI3_GitHubCodeRollback.gs | Проверенный откат кода из резервной копии. |
| 47_DI3_GitHubTokenSettings.gs | Добавление, проверка, просмотр статуса и удаление GitHub token в Script Properties. |
| 48_DI3_GitHubDiagnostics.gs | Диагностика доступа к Apps Script API и состояния updater. |

Фактический набор и порядок production-файлов задаются [tools/build/source-manifest.json](../../../tools/build/source-manifest.json), а не этой таблицей. Вложенная папка содержит поддерживаемые production-модули; README не включается в Apps Script payload. Runtime acceptance fixtures хранятся отдельно от production inventory под `runtime/probes/`. Текущий D-09 installer lifecycle fixture находится в `runtime/probes/installer-fixtures/` и включается в пакет только в `Runtime_Probes/Installer_Fixtures/`.

## Публичный межмодульный API

Внутренние функции с суффиксом `_` вызываются только внутри своего файла. Для взаимодействия модулей используются следующие фасады:

- GitHub API Client: `di3GetGitHubDeploymentConfig()`, `di3GetGitHubSha256Hex(value)`, `di3FetchGitHubJson(url)`, `di3FetchGitHubRawBatch(requests)`, `di3CompareUpdaterVersions(left, right)`, `di3ValidateGitHubReleaseManifest(manifest, tag)`, `di3NormalizeAppsScriptApiFileName(file)`, `di3FetchGitHubAsset(asset, expectedName)`, `di3ValidateGitHubBranchName(branch)`, `di3EncodeGitHubSourcePath(path)`, `di3IsSafeGitHubSourcePath(path)`.
- Deployment Manager: `di3GetGitHubInstallCompatibilityReport(manifest, files)`, `di3GetLatestGitHubReleaseManifest()`, `di3GetAppsScriptProjectContent()`, and read-only release inspection.
- Branch Selector: `di3SelectGitHubSourceBranch()`, `di3ClearGitHubSourceBranchSelection()`, `di3GetSelectedGitHubBranchSelection()`, `di3GetSelectedGitHubBranch()`, `di3GetGitHubSourceLabel(channel)`, `di3AssertGitHubBranchHeadUnchanged(branch, commit)`, `di3GetGitHubBranchMetadata(branch)`, `di3GetGitHubBranchManifest(branch, commit)`, `di3BuildGitHubBranchTreeDiff(tree, files)`.
- Source Backup: `di3VerifyAppsScriptSourceBackupEnvelope(envelope)`, `di3CreateAppsScriptSourceBackup(snapshot, options)`, `di3MarkSourceBackupInstallSucceeded(backup)`, `di3PruneSuccessfulInstallSourceBackups()`, `di3ShowSourceBackupManagement()`.
- Source Fingerprint: `di3AppsScriptFilesFingerprint(files)`.
- Confirmed Installer: `di3ReadAndVerifyInstallBackup(backup, scriptId, fingerprint)`, `di3AssertAppsScriptContentMatches(expected, actual)`, `di3UpdateAppsScriptProjectContent(scriptId, files)`.

Фасады намеренно имеют явные имена и узкие сигнатуры. Не вызывай helper с завершающим подчёркиванием из соседнего модуля; если нужен новый сценарий, добавь публичный фасад у владельца или перенеси функцию к правильному владельцу.

## Зависимости

### Внешние модули приложения

- 00_DI3_AppConfig.gs — DI3_APP_CONFIG, репозиторий, канал Stable/Preview, ключ Script Properties, параметры резервных копий и стабильные public timezone facades.
- infrastructure/time/DI3_ConfiguredTimeZoneProvider.gs — Apps Script Utilities/Session timezone implementation. Bootstrap preserves an installed AppConfig and installs this uniquely named provider; normal source updates can replace AppConfig with the new compatibility wrappers.
- 22_DI3_MenuAndFilterUtils.gs — подключение команд updater к меню Dev.
- Доменные и платформенные функции приложения, используемые при проверке совместимости и резервном копировании: схема, часовой пояс, активная таблица и Drive backup infrastructure.

### Внутренние зависимости модулей

- GitHub API Client — leaf/shared module; it does not depend on Branch Selector or Deployment Manager.
- Branch Selector → GitHub API Client.
- Deployment Manager → GitHub API Client + Branch Selector.
- Source Backup, Source Fingerprint, Preview, Confirmed Installer, Rollback and Token Settings use the API Client's public facades.

### Сервисы Google Apps Script

- Apps Script API: projects.getContent и, только при подтверждённой установке, projects.updateContent.
- UrlFetchApp: GitHub API и immutable raw source URLs.
- PropertiesService: токен и выбранная ветка/commit.
- DriveApp: резервные копии исходников.
- LockService: сериализация подтверждённой установки.
- SpreadsheetApp, Session, Utilities: UI, контекст таблицы, часовой пояс и контрольные суммы.

Необходимые API и OAuth scopes описаны в [GITHUB_RELEASE_PIPELINE.md](../../../docs/04_platform/github_updater/GITHUB_RELEASE_PIPELINE.md). Реальный appsscript.json целевого проекта сохраняется; репозиторий не подменяет его шаблоном.

## Основной рабочий поток

1. Startup — di3GitHubStartup() проверяет наличие updater и связь с таблицей. Только чтение.
2. Выбор источника — di3SelectGitHubSourceBranch() закрепляет ветку на полном commit SHA либо updater использует настроенный Stable/Preview release channel.
3. Preview — загружает и проверяет метаданные/исходники, сравнивает целевой проект и показывает изменения. Записи в проект нет.
4. Backup — создаёт резервную копию полного Apps Script content и проверяет её повторным чтением и SHA-256.
5. Install — только отдельная команда и явный YES. Непосредственно перед записью повторно проверяются fingerprint проекта, совместимость схемы/часовых поясов и неизменность выбранного commit.
6. Read-back — результат считается успешным только после повторного чтения проекта и точного сравнения файлов.
7. Rollback — отдельная операция восстановления исходников. Это не откат данных таблицы, Script Properties, триггеров или deployments.

Подробные правила и статусы: [GITHUB_RELEASE_PIPELINE.md](../../../docs/04_platform/github_updater/GITHUB_RELEASE_PIPELINE.md), [GITHUB_UPDATER_STARTUP.md](../../../docs/04_platform/github_updater/GITHUB_UPDATER_STARTUP.md) и остальные документы в docs/04_platform/github_updater/.

## Безопасность и ограничения

- Токен хранится только в Script Properties под ключом DI3_GITHUB_READ_TOKEN; не записывается в исходники, листы, логи и source backup. Script Properties общие для Apps Script-проекта, а не персональные для каждого редактора.
- Для приватного репозитория нужен GitHub token с минимальным Contents: Read. Для публичного репозитория токен необязателен.
- GitHub release URLs закреплены за полным commit SHA; размеры и SHA-256 сверяются до установки.
- appsscript.json целевого проекта и все unmanaged/non-server файлы сохраняются.
- Установка кода не запускает setup, миграции схемы, перестройку FIFO, складские операции и изменение данных таблицы.
- Код rollback не является data rollback. Версионные deployments не переключаются автоматически.
- Не запускай Preview/Install в production как замену runtime acceptance. Сначала используй отдельный восстановленный тестовый проект и отдельный Script ID.
- di3GitHubStartup() — не bootstrap. Для первоначального подключения используй отдельную инструкцию Bootstrap после её runtime-приёмки.

## Проверки при изменении

Из корня репозитория:

    node tools/test_release_manifest.js
    node tools/run_github_deployment_manager_tests.js
    bash tools/check_syntax.sh

Если изменяется меню, запускай соответствующие Dev Menu / menu integration tests. Если меняется API-запись, backup или rollback — обновляй отдельные runtime acceptance сценарии. Node/CI тесты не доказывают работу Apps Script API, Drive, LockService или UI в реальном Google-проекте.

## Тестовые и временные файлы

Не помещай runtime acceptance probes в `modules[]` и не считай их production-модулями. Храни их под `runtime/probes/`; не добавляй временные probes в `src/apps_script/`. Путь, lifecycle, назначение и условия запуска фиксируй в `docs/05_quality/TEST_LIFECYCLE_AND_STATUS.md` или в runtime runbook. `exclusions.runtimeProbeFiles` остаётся fail-closed механизмом для legacy fixtures, временно оказавшихся в source root, но в текущем production inventory список пуст.

## Как добавлять модуль в эту папку

1. Создай файл с уникальным basename.
2. Определи его публичные функции и зависимости; не создавай циклическую зависимость между модулями.
3. Добавь путь в modules[] в source manifest в требуемой последовательности.
4. Если модуль нужен первоначальному Bootstrap, добавь его в bootstrapModules[] и проверь, что его зависимости также входят в этот набор или уже существуют в целевом проекте.
5. Обнови эту таблицу и тесты.
6. Проверь сборку release manifest и фактический список файлов в ZIP.

**Обязательное правило сопровождения:** любое добавление, удаление, переименование или разделение (`split`) `.gs`-файла требует обновить этот README в том же PR/изменении. Сверь таблицу состава модулей, публичный межмодульный API, зависимости и основной рабочий поток с фактическим кодом. При удалении убери запись и устаревшие API/зависимости; при создании или split добавь все новые файлы и распределение ответственности. Одновременно обнови `tools/build/source-manifest.json`, тесты и bootstrap inventory, если они затронуты. Изменение не считается завершённым, пока README не отражает итоговую структуру.
