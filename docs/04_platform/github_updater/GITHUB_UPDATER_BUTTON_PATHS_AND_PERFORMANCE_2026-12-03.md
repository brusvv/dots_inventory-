# GitHub Updater — карта кнопок, execution paths и аудит производительности (2026-12-03)

## 1. Область и статус

Аудит зафиксирован для ветки `feature/github-updater-menu-folder`, HEAD на момент проверки: `82dc251177a1f86c1034e5cc2178b847aeb24991`.

Проверены исходники:
- `src/apps_script/22_DI3_MenuAndFilterUtils.gs`
- `src/apps_script/github_updater/00_DI3_GitHubStartup.gs`
- `src/apps_script/github_updater/43_DI3_GitHubDeploymentManager.gs`
- `src/apps_script/github_updater/43_DI3_GitHubBranchSelector.gs`
- `src/apps_script/github_updater/43_DI3_GitHubSourceBackup.gs`
- `src/apps_script/github_updater/44_DI3_GitHubInstallPreview.gs`
- `src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs`
- `src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs`

Это документационный аудит. Production-код не менялся. Измерения получены пользователем в реальном Apps Script 3 декабря 2026 года; это не mock/CI результаты.

## 2. Карта меню и пользовательских действий

В меню `Dev → Обновление скриптов` зарегистрированы следующие действия (источник: `22_DI3_MenuAndFilterUtils.gs:297-307`).

| Название в меню | Entry point | Модуль / путь |
|---|---|---|
| Проверить состояние updater | `di3GitHubStartup` | `00_DI3_GitHubStartup.gs` |
| Проверить обновления | `di3CheckGitHubRelease` | `43_DI3_GitHubDeploymentManager.gs` |
| Предварительный просмотр обновления | `di3PrepareGitHubInstallPreviewFromMenu` | `44_DI3_GitHubInstallPreview.gs` |
| Установить обновления | `di3InstallLatestGitHubReleaseFromMenu` | `45_DI3_GitHubConfirmedInstaller.gs` |
| Откатить скрипты из резервной копии… | `di3RollbackAppsScriptCodeFromMenu` | `46_DI3_GitHubCodeRollback.gs` |
| Создать резервную копию исходников | `di3CreateAppsScriptSourceBackupFromMenu` | `43_DI3_GitHubSourceBackup.gs` |
| Управление резервными копиями исходников | `di3ShowSourceBackupManagement` | `43_DI3_GitHubSourceBackup.gs` |

Соседнее меню `Dev → GitHub` управляет токеном и выбором источника/ветки:
- `di3SetGitHubTokenFromMenu`
- `di3ShowGitHubTokenStatusFromMenu`
- `di3CheckGitHubTokenAccessFromMenu`
- `di3DeleteGitHubTokenFromMenu`
- `di3SelectGitHubSourceBranch`
- `di3ClearGitHubSourceBranchSelection`

Диагностическая кнопка `Проверить доступ к Apps Script API` вызывает `di3CheckAppsScriptApiAccessFromMenu`.

## 3. Подробные execution paths

### 3.1. «Проверить обновления»

**Путь вызова**

`Dev → Обновление скриптов → Проверить обновления`
→ `di3CheckGitHubRelease()`
→ `di3GetSelectedGitHubBranchSelection()`
→ при выбранной ветке: `di3GetGitHubBranchMetadata(branch)`
→ GitHub branch API → commit API → recursive Git tree → 4 pinned metadata/source files через bounded `fetchAll`
→ сохранить `DI3_GITHUB_SELECTED_COMMIT`
→ `di3GetAppsScriptProjectContent_()` / Apps Script API `projects.getContent`
→ `di3BuildGitHubBranchTreeDiff(...)`
→ сформировать результат и диалог.

Код: `43_DI3_GitHubDeploymentManager.gs:516-600`; чтение проекта: `:396-454`; branch metadata: `43_DI3_GitHubBranchSelector.gs:270+`.

**Особенности**
- Для branch-режима используется облегчённая проверка: локальные файлы сравниваются с Git tree/blob SHA-1.
- Полный набор 58 исходников не скачивается для ответа «есть ли обновления».
- Операция не вызывает `projects.updateContent`, не создаёт source backup и не изменяет исходники проекта.
- Время ожидания UI-диалога входит в `DI3_GITHUB_CHECK_TIMING.result_dialog_wait`, поэтому полное время выполнения Apps Script и backend-время — разные величины.

### 3.2. «Предварительный просмотр обновления»

**Путь вызова**

`Dev → Обновление скриптов → Предварительный просмотр обновления`
→ `di3PrepareGitHubInstallPreviewFromMenu()`
→ `di3PrepareGitHubInstallPreview()`
→ `di3GetLatestGitHubReleaseManifest()`
→ для branch-режима `di3GetGitHubBranchManifest(selectedBranch.branch, null)`
→ разрешение branch HEAD, commit, tree; скачивание всех pinned source-файлов и проверка Git tree size/blob SHA-1; построение manifest
→ `di3GetAppsScriptProjectContent()`
→ `di3GetGitHubInstallCompatibilityReport(...)`
→ проверка/сопоставление source-файлов и построение target/diff
→ fingerprint текущего проекта
→ диалог «GitHub · предварительный просмотр готов».

Код: `44_DI3_GitHubInstallPreview.gs:204-276`; сборка target/diff: `:96-180`; branch manifest resolution: `43_DI3_GitHubDeploymentManager.gs` и `43_DI3_GitHubBranchSelector.gs`.

**Особенности**
- Это самостоятельная кнопка меню, отдельная от «Установить обновления».
- Не создаёт source backup.
- Не вызывает `projects.updateContent`.
- Для branch manifest загружает весь набор исходников (58 файлов в измеренном запуске), затем Preview использует эти же уже проверенные байты (`source_download_mode=branch_manifest_reuse`).
- Показывает сравнение, но не устанавливает код.

### 3.3. «Установить обновления» → пользователь нажал «Нет»

**Путь вызова**

`Dev → Обновление скриптов → Установить обновления`
→ `di3InstallLatestGitHubReleaseFromMenu()`
→ `di3InstallLatestGitHubReleaseWithConfirmation()`
→ `di3PrepareGitHubInstallPreview({suppressUi:true})`
→ создать source backup с назначением `INSTALL_PENDING`
→ выполнить read-back и self-verification backup
→ повторно открыть тот же backup через `di3ReadAndVerifyInstallBackup(...)`
→ показать единый диалог YES/NO с деталями Preview и ссылкой на уже проверенный backup
→ ответ не YES: вернуть `CANCELLED`, `write_performed:false`.

Код: `45_DI3_GitHubConfirmedInstaller.gs:156-229`; backup: `43_DI3_GitHubSourceBackup.gs:107-188`; повторная проверка backup: `45_DI3_GitHubConfirmedInstaller.gs:32-85`.

**Критически важное поведение**
- Нажатие «Нет» отменяет запись кода, но НЕ отменяет уже созданную резервную копию.
- Backup создаётся до показа YES/NO, потому что диалог показывает ссылку на уже VERIFIED backup.
- В этом пути не выполняются lock acquisition, финальный project read, branch HEAD guard и `projects.updateContent`.
- Это не полностью read-only сценарий: он создаёт файл в Drive и обновляет backup metadata/Script Properties.
- Поэтому тестирование «Нет» оставляет `INSTALL_PENDING` backup. Такие backup не являются `INSTALL_SUCCESS` и не должны удаляться retention-процедурой как успешные.

### 3.4. «Установить обновления» → пользователь нажал «Да»

Путь включает все шаги 3.3 до ответа YES, затем:

1. Получить ScriptLock (`tryLock(1000)`).
2. Свежим вызовом `projects.getContent` перечитать проект непосредственно перед записью.
3. Сравнить Script ID и fingerprint с baseline Preview.
4. Повторить compatibility check.
5. Для branch-релиза повторно проверить, что текущий HEAD ветки всё ещё равен Preview commit.
6. Вызвать единственную точку записи `di3UpdateAppsScriptProjectContent(...)` → Apps Script API `projects.updateContent`.
7. Повторно прочитать проект через `projects.getContent`.
8. Сверить полный набор файлов с target через `di3AssertAppsScriptContentMatches`.
9. Сохранить installed release tag/commit/branch в Script Properties.
10. Пометить backup как `INSTALL_SUCCESS` и выполнить retention.
11. Показать toast и записать `DI3_INSTALL_SUCCESS`.
12. Освободить ScriptLock в `finally`.

Код: `45_DI3_GitHubConfirmedInstaller.gs:231-435`; единственная write-функция: `:96-154`; retention: `43_DI3_GitHubSourceBackup.gs:216-261`.

**Защитные проверки, которые нельзя удалять ради скорости**
- backup read-back/self-verification;
- повторное открытие и полная проверка backup после пользовательского подтверждения;
- свежий project read + fingerprint перед записью;
- повторная compatibility check;
- live branch HEAD check;
- ScriptLock;
- post-write project read и проверка полного набора файлов;
- fail-closed поведение при неопределённом результате API.

## 4. Реальные замеры

### 4.1. Проверка обновлений — 5 запусков

Функция: `di3CheckGitHubRelease`. Во всех пяти случаях `status=UP_TO_DATE`, без записи.

| Метрика | Медиана | Диапазон |
|---|---:|---:|
| Полное выполнение | 6,892 с | 5,769–7,699 с |
| Внутренний total_ms | 4 939 мс | 4 438–5 689 мс |
| GitHub branch metadata/tree/metadata files | 1 210 мс | 1 176–1 353 мс |
| persist selected commit | 154 мс | 56–391 мс |
| Apps Script project read | 646 мс | 541–748 мс |
| local diff calculation | 908 мс | 451–1 875 мс |
| result dialog wait | 1 858 мс | 1 843–1 948 мс |

В `DI3_APPS_SCRIPT_GET_CONTENT_TIMING`: 82 локальных файла, 1 898 826 символов. HTTP request: 472–672 мс, медиана 597 мс.

### 4.2. Отдельная кнопка Preview — 5 запусков

Функция: `di3PrepareGitHubInstallPreviewFromMenu`. Это отдельная кнопка «Предварительный просмотр обновления», а не «Установить обновления».

| Метрика | Медиана | Диапазон |
|---|---:|---:|
| Полное выполнение | 14,812 с | 8,955–17,053 с |
| branch_manifest.total_ms | 6 179 мс | 4 375–10 313 мс |
| source_download_ms | 4 092 мс | 2 751–7 525 мс |
| project read | 665 мс | 543–1 436 мс |
| manifest_build_ms | 967 мс | 575–1 863 мс |

Загружено 58 source-файлов, 1 340 583 байта. Пакеты: 25 + 25 + 8 запросов. Полные integrity timing присутствовали в четырёх запусках; размер, Git blob SHA-1 и SHA-256 проверки выполнялись.

### 4.3. Кнопка «Установить обновления» → «Нет» — 2 запуска

| Этап | Запуск 1 | Запуск 2 |
|---|---:|---:|
| Полное выполнение | 17,414 с | 18,748 с |
| Preview | 6,902 с | 6,965 с |
| Создание и self-verify backup | 3,998 с | 4,804 с |
| Повторное открытие/проверка backup | 2,211 с | 1,880 с |
| Ожидание подтверждения | 1,986 с | 3,010 с |

В обоих случаях `source_download_mode=branch_manifest_reuse`: повторная загрузка файлов внутри Preview не выполнялась. При этом backup был создан до ответа «Нет». `projects.updateContent` не вызывался.

### 4.4. Кнопка «Установить обновления» → «Да» — 1 подтверждённая установка

| Этап | Время |
|---|---:|
| Preview | 12,104 с |
| Создание + self-verify backup | 4,228 с |
| Повторная проверка backup | 1,794 с |
| Ожидание YES/NO | 3,095 с |
| Lock wait | 165 мс |
| Финальное чтение проекта | 1,443 с |
| Финальная compatibility | 297 мс |
| Branch HEAD check | 588 мс |
| `projects.updateContent` | **7,536 с** |
| Post-write project read | 1,250 с |
| Post-write fingerprint verify | 83 мс |
| Metadata persist | 156 мс |
| Backup retention stage (installer) | **3,545 с** |
| Success notification | 128 мс |

Preview detail:
- release_resolution: 9,393 мс;
- project_read: 1,486 мс;
- compatibility: 1,169 мс;
- source_download: 0 мс, mode `branch_manifest_reuse`;
- preview_build: 2 мс;
- project_fingerprint: 54 мс.

`projects.updateContent`: HTTP request 7 203 мс из 7 535 мс; payload 1 855 932 байта; сериализация 14 мс, измерение размера 281 мс, response parse 37 мс.

Retention: просканировано 26 файлов, 11 eligible, 1 отправлен в корзину, 15 protected, ошибок нет. Внутренний `DI3_SOURCE_BACKUP_RETENTION.timings_ms.total_ms=2 274`; installer stage 3 545 мс включает также `di3MarkSourceBackupInstallSucceeded(verifiedBackup)` до вызова prune. Эти два числа не противоречат друг другу: у них разные границы измерения.

Итог:
- Apps Script execution duration: 38,763 с.
- `total_before_release`: 36,472 с.
- `unattributed_ms`: 60 мс внутри измеренного total_before_release.
- Разница между полным execution duration и total_before_release: около 2,291 с; требуется отдельная сверка границ таймеров.
- `DI3_INSTALL_SUCCESS`: `INSTALLED_AND_VERIFIED`, write_performed=true, 82 файла, commit `82dc251177a1f86c1034e5cc2178b847aeb24991`, verification `VERIFIED`, metadata_warning=null.

## 5. Анализ узких мест

### A. Branch release resolution / загрузка исходников — главный кандидат

При установке `release_resolution=9,393 мс`; отдельная кнопка Preview показала branch_manifest до 10,313 мс. В branch path последовательность включает branch lookup, commit lookup, recursive tree fetch, tree validation, source download и manifest build. Источники закрепляются за immutable commit, проверяются по Git tree size/blob SHA-1 и manifest SHA-256.

**Оптимизация-кандидат:** контролируемо сравнить размеры batch 10/15/20/25 и проверить сетевую вариативность. Сейчас 58 файлов загружаются тремя последовательными пакетами 25/25/8. Не повышать concurrency cap без отдельного теста. Проверить, нет ли повторных branch/commit/tree запросов в одном запуске. Не кэшировать HEAD между разными executions и не ослаблять pinning.

### B. `projects.updateContent` — крупный, но преимущественно внешний API этап

HTTP request занимает 7,203 из 7,535 мс. Локальная сериализация всего 14 мс; размер 1,86 МБ.

**Оптимизация-кандидат:** проверить допустимый payload и API latency в нескольких контролируемых установках. Не разбивать атомарную запись на несколько updateContent вызовов: это создаст риск частичного проекта. Не пытаться экономить миллисекунды на сериализации.

### C. Backup — значимый обязательный путь

Создание и self-verification около 4,2 с, повторная проверка после диалога около 1,8 с. Drive create и read-back/hash — главные компоненты.

**Оптимизация-кандидат:** профилировать Drive calls и CPU hash/serialization отдельно. Повторная проверка после диалога подтверждает именно сохранённый backup и должна оставаться независимым trust-boundary guard. Не заменять её cached digest.

### D. Retention — заметная задержка после успешной записи

Installer stage 3,545 с; сканирование 26 файлов — 480 мс, trash operations — 1,580 мс, внутренний retention total — 2,274 мс. Удалён только один eligible backup.

**Оптимизация-кандидат:** рассмотреть отложенную очистку или отдельную maintenance-команду, либо запускать retention по порогу/периодичности. Это уменьшит время интерактивного install, но временно увеличит количество backup. Любое изменение обязано сохранять защиту pending, legacy, malformed и чужих backup.

### E. Повторные чтения Apps Script project

В успешной установке было три полных чтения: Preview (1,486 мс), final pre-write guard (1,443 мс), post-write verification (1,250 мс).

Это не очевидное дублирование: первый snapshot нужен для Preview/backup, второй — чтобы не затереть изменения пользователя, внесённые пока открыт диалог, третий — чтобы подтвердить фактическую запись. Не удалять эти чтения. Возможна только оптимизация сетевой/API части или структуры логирования.

### F. Preview build / fingerprint / локальная сериализация

Само построение Preview — 2–4 мс; fingerprint — 54–77 мс. На фоне сетевых и Drive этапов это не приоритет. Статический кандидат `target.some(...)` для collision check при добавлении файлов имеет потенциально квадратичную сложность, но при 58 файлах не доказан как bottleneck.

## 6. Предлагаемый план оптимизации

| Приоритет | Изменение-кандидат | Ожидаемый эффект | Риск / обязательная проверка |
|---|---|---|---|
| P1 | Batch benchmark 10/15/20/25 для pinned source downloads | Потенциально снизить 3–7,5 с скачивания и вариативность | GitHub rate limits, частичные ответы; все size/blob/SHA проверки сохраняются |
| P1 | Проверить дублирующиеся GitHub branch/commit/tree запросы в одном execution | Сократить release_resolution | Повторно валидировать live HEAD перед write |
| P1 UX | Перенести создание backup после YES, если пользователь согласен изменить confirmation semantics | При нажатии «Нет» не создавать ненужный Drive backup; успешный install по времени почти не ускорится | Диалог больше не сможет показывать уже готовую ссылку на backup; после YES backup должен быть создан и полностью проверен до lock/write; при ошибке write запрещён |
| P2 | Отложить backup retention / вынести cleanup из критического пользовательского пути | Уменьшить задержку после установки примерно на часть 2–3,5 с | Временно больше backup; нужен гарантированный запуск cleanup и безопасная политика хранения |
| P2 | Drive backup call inventory и оптимизация метаданных | Потенциально уменьшить 4–6 с backup path | Не сокращать независимые read-back и full verification |
| P3 | Стабилизировать diff/indexing и измерить local diff на 100/200+ файлах | Улучшить масштабирование | На текущем размере выигрыш, вероятно, небольшой |
| P4 | Упростить serialization/preview loops | Низкий потенциальный выигрыш | Не приоритет при текущих данных |

## 7. Безусловно сохраняемые гарантии

Нельзя удалять или ослаблять:
- immutable commit pinning и live branch HEAD guard;
- Git tree/blob SHA-1, manifest SHA-256 и byte-size checks;
- проверку complete source set и сохранение unmanaged локальных модулей;
- backup self-verification и независимую проверку backup перед записью;
- final project read + fingerprint;
- ScriptLock и его scope вокруг final guard/write/readback;
- post-write `projects.getContent` и сравнение полного набора файлов;
- fail-closed поведение при неопределённом исходе API.

## 8. Следующие действия

1. Сохранить текущие замеры как baseline, не сравнивать один успешный install с медианой read-only проверок.
2. Добавить отдельную instrumentation для подсчёта количества GitHub API calls и точных стадий branch resolution.
3. На disposable Apps Script project сравнить batch sizes 10/15/20/25 на одном immutable commit; минимум по 5 прогонов на конфигурацию.
4. Проверить повторяемость install timing на disposable project, если потребуется оценить write latency.
5. Принять отдельное решение по UX backup-before-confirmation и retention; не смешивать эти изменения с транспортным benchmark.
6. Только после этого реализовывать отдельные оптимизации с регрессионными тестами и before/after замерами.

**Статус:** карта меню и execution paths сверена с кодом; runtime baseline собран по пользовательским журналам; оптимизации пока только предложены. Production-код не менялся.


## 9. Уточнение политики хранения двух типов backup

Проверен отдельный модуль `src/apps_script/32_DI3_BackupRestore.gs`.

### 9.1. Apps Script source backups (GitHub Updater)

Конфигурация `DI3_APP_CONFIG.GITHUB_RELEASE.SOURCE_BACKUP_RETENTION`:
- `ENABLED` по умолчанию true;
- `KEEP_LAST` по умолчанию 10.

Но это не общий лимит всех файлов в папке. `di3PruneSuccessfulInstallSourceBackups()` выбирает только VERIFIED-копии текущего Script ID с `purpose=INSTALL_SUCCESS`. Сортирует по `install_verified_at_utc` и отправляет в корзину элементы после первых N.

Ручные, rollback-protection, INSTALL_PENDING и legacy/unverified source backups сознательно защищены от автоматического удаления.

Это подтверждается runtime-логом успешной установки пользователя:
- scanned=26;
- eligible=11;
- trashed=1;
- protected=15;
- kept=10;
- errors=[].

Следовательно, на тот момент в папке было 26 source-backup файлов, но только 11 из них участвовали в лимите 10. Остальные 15 не являются eligible для retention.

### 9.2. Полные копии Google Sheets

Это другой механизм: `src/apps_script/32_DI3_BackupRestore.gs`, меню `Система → Резервное копирование`.

В конфиге `DI3_APP_CONFIG.BACKUP` нет параметра `KEEP_LAST` или retention policy. `di3ListSpreadsheetBackups_(limit)` лишь перечисляет и сортирует проверенные копии; `di3ShowSpreadsheetBackups()` и диалог восстановления вызывают её с `limit=10`. Это ограничивает число отображаемых записей, а не количество хранимых файлов.

В модуле создания spreadsheet backup (`di3CreateSpreadsheetBackupInternal_`) после создания и проверки копии нет вызова автоматической очистки. В проверенных участках модуля нет удаления старых backup через `setTrashed(true)`.

**Вывод:** если пользователь видит более 10 полных резервных копий таблицы в Google Drive, это ожидаемо при текущей реализации. Интерфейс показывает максимум 10, но старые копии не удаляет. Для source backups лимит 10 тоже не является общим лимитом: он относится только к успешным установкам.

### 9.3. Рекомендация по унификации retention

Не вводить немедленное удаление всех файлов сверх 10: это может уничтожить ручные точки восстановления и защитные копии.

Предлагается:
1. Для spreadsheet backups добавить отдельную конфигурацию, например `BACKUP.RETENTION.ENABLED` и `KEEP_LAST`, с безопасным default (пока disabled до согласования).
2. Удалять только полностью VERIFIED `DI3_SPREADSHEET_FULL_COPY` копии, принадлежащие текущему source spreadsheet ID и папке, учитывая связанные `.manifest.json` sidecar.
3. Отдельно решить судьбу `DI3_BACKUP_FAILED`, legacy backups и копий с неизвестным манифестом — по умолчанию защищать.
4. Не смешивать папки и счётчики spreadsheet backups и Apps Script source backups.
5. Перед включением автоматической очистки добавить dry-run отчёт: сколько eligible, сколько protected, какие именно файлы будут отправлены в корзину; затем проверить на тестовой папке.

## 10. Уточнение fetch batching

В `43_DI3_GitHubDeploymentManager.gs:157-187` обнаружен batch helper `di3FetchGitHubRawBatch_` с жёстко заданным `batchSize=25`. Он использует `UrlFetchApp.fetchAll` (fallback — последовательный fetch), а каждый пакет измеряет отдельно. При 58 файлах это даёт три последовательных волны 25/25/8.

Прежде чем менять batch size, нужно проверить все вызовы helper и второй pinned-source fetch path в Preview, чтобы не оптимизировать только один из двух транспортов. Текущий runtime baseline не позволяет заключить, что 25 — оптимальное значение: на замерах длительность скачивания сильно менялась, а размер пакета не варьировался.

**Следующий технический шаг:** вынести единый ограниченный batch-size параметр в config и обеспечить одинаковое применение к обоим transport paths, но сначала добавить unit tests на границы, количество пакетов, порядок ответов, неполные ответы и fallback. Значение по умолчанию оставить 25 до получения benchmark.


### 10.1. Уточнение двух batch transports

Проверка Preview-кода подтвердила, что это не один и тот же helper:
- branch manifest path использует `di3FetchGitHubRawBatch_` из `43_DI3_GitHubDeploymentManager.gs`, где `batchSize=25`;
- fallback pinned release path использует `di3FetchPinnedGitHubSources_` из `44_DI3_GitHubInstallPreview.gs`, где `options.batchSize` ограничен 1..25 и по умолчанию равен 20.

Измеренные запуски пользователя шли через branch manifest reuse, поэтому их 25/25/8 и 25-based timings относятся к первому helper. Значение 20 относится к альтернативному pinned release path и не объясняет эти логи.

При унификации нельзя менять семантику второго helper: raw URL allowlist, `followRedirects:false`, соответствие response ↔ manifest entry, HTTP 200, byte size и SHA-256 должны сохраниться. У первого helper также должны сохраниться полные проверки ответа и порядок соответствия запросов.


## 11. Реализация retention для полных копий Google Sheets

По согласованию с пользователем добавлена отдельная политика retention для `DI3_SPREADSHEET_FULL_COPY`:
- `DI3_APP_CONFIG.BACKUP.RETENTION.ENABLED = true`;
- `DI3_APP_CONFIG.BACKUP.RETENTION.KEEP_LAST = 10`.

После создания и проверки новой полной копии запускается `di3PruneSpreadsheetBackups_`. Она выбирает только файлы из управляемой backup-папки, с ожидаемым префиксом и Google Sheets MIME type, у которых манифест корректен, `backup_kind=DI3_SPREADSHEET_FULL_COPY`, `verification_status=VERIFIED`, совпадают file ID, source spreadsheet ID и backup folder ID, а дата создания валидна. Из них сохраняются 10 наиболее новых; более старые отправляются в корзину.

Защита:
- повреждённые/отсутствующие манифесты и неизвестные файлы пропускаются;
- backup другой исходной таблицы защищён;
- JSON sidecar удаляется только по ID из манифеста и после проверки точного имени, MIME type и принадлежности той же папке;
- ошибки retention не отменяют уже созданную и проверенную копию, а возвращаются как warnings.

Добавлен регрессионный тест: 12 проверенных копий текущей таблицы + 1 копия другой таблицы + 1 неизвестный файл; ожидается 10 сохранённых, 2 backup в корзине, sidecar старейшего backup в корзине, 2 защищённых объекта.

**Важно:** GitHub Actions должен подтвердить syntax/regression suite после коммитов. Реальная очистка файлов Google Drive ещё не проверена на пользовательской таблице; до установки обновления в Apps Script этот код не выполняется.
