# D-09 — GitHub branch selector runtime acceptance

Статус: **PARTIAL — runtime acceptance не завершена**. Документ описывает runtime-проверку выбора ветки GitHub в отдельном Apps Script проекте. Успешные Node/CI тесты не являются доказательством работы Google Apps Script, Script Properties, Drive backup или Apps Script API.

## 1. Безопасная тестовая среда

- Использовать только disposable-копию Google Sheets, восстановленную из проверенной резервной копии.
- У копии должен быть отдельный Apps Script Script ID. Записать spreadsheet ID и Script ID в протокол.
- Не использовать RC8 production workbook, production Apps Script project или production deployment.
- Перед тестом зафиксировать project file inventory/fingerprint, фактический appsscript.json, scopes, triggers, deployments, Script Properties key names (без значений), schema version, timezone и контрольные агрегаты бизнес-таблиц.
- Проверить, что в тестовой таблице _AppMeta.schema_version, DI3_SCHEMA_VERSION и timezone согласованы с выбранной веткой. Для текущего Dots Inventory baseline ожидаются schema v4 и Europe/Moscow; фактические значения тестовой копии нужно прочитать, а не предполагать.
- Включить Apps Script API в связанном Google Cloud project и проверить scopes, необходимые для GitHub fetch, чтения/записи проекта и Drive backup. Сохранять все существующие scopes; не подменять фактический appsscript.json файлом из репозитория.

## 2. Однократный bootstrap updater

Выбор ветки доступен только после установки branch-selector-aware updater в тестовый Apps Script project.

1. В редакторе Apps Script тестового проекта вручную обновить модуль меню 22_DI3_MenuAndFilterUtils.gs (в нём зарегистрированы команды выбора/сброса ветки) и updater-модули 43_DI3_GitHubDeploymentManager.gs, 44_DI3_GitHubInstallPreview.gs, 45_DI3_GitHubConfirmedInstaller.gs и 46_DI3_GitHubCodeRollback.gs из одного и того же проверенного commit ветки feature/github-preview-releases.
2. Не заменять и не удалять фактический appsscript.json, HTML/JSON-файлы или другие локальные модули.
3. Сохранить проект, авторизовать требуемые scopes и перезагрузить связанную Google Sheet.
4. Убедиться, что в меню Система → GitHub и обновления появились команды выбора и сброса ветки.

Если bootstrap не завершился однозначно, остановиться и сравнить полный список файлов проекта. Не запускать установщик повторно вслепую.

## 3. Выбор и закрепление ветки

Селектор читает список GitHub branches постранично (до 1 000 веток); если репозиторий превышает этот предел, он должен остановиться, а не показать неполный список.

1. Открыть Система → GitHub и обновления → Выбрать ветку GitHub для обновления….
2. Выбрать ветку со слешем, например feature/github-branch-selector. Ввести точное имя из списка.
3. Записать выбранное имя и полный 40-символьный commit SHA из диалога.
4. Повторно открыть проверку источника. Убедиться, что источник обозначен как **BRANCH**, а не Stable или Preview, и commit SHA совпадает с записанным.
5. Выполнить read-only preview. Проверить, что все source URLs закреплены за тем же commit, Git tree прошёл preflight, файлы проверены по Git blob SHA-1, SHA-256 и размеру.
6. Проверить compatibility gate: схема таблицы, схема текущего кода, схема ветки, конфигурационный timezone, фактический manifest timezone, runtime timezone и timezone Google Sheets должны совпадать. При любом несовпадении установка должна блокироваться до Drive backup и project write.

Ожидаемый результат: ветка сохранена в Script Properties вместе с полным SHA; preview использует именно этот SHA. Выбор ветки не создаёт GitHub Release и не означает, что сама ветка прошла CI.

## 4. Проверка неизменности закреплённого commit

Проводить только на отдельной временной тестовой ветке, не переписывая рабочие ветки проекта.

1. Создать временную ветку с допустимым именем, например test/d09-pinning-20261128, и выбрать её в тестовом Apps Script project.
2. Записать commit SHA, сохранённый updater-ом.
3. Добавить новый безопасный документационный commit в эту временную ветку, чтобы её HEAD изменился.
4. Повторить read-only preview без повторного выбора ветки. Ожидается прежний SHA и прежний source snapshot.
5. Повторно выбрать ту же ветку. Ожидается новый SHA, совпадающий с её текущим HEAD.
6. Сбросить выбор ветки и убедиться, что updater возвращается к настроенному Stable/Preview channel.

После проверки удалить временную ветку можно только отдельным осознанным действием владельца; этот runbook не требует автоматического удаления.

## 5. Совместимость со старыми ветками

1. Выбор ветки не должен блокироваться только из-за более старой или неизвестной версии GitHub Updater: branch name и commit SHA сохраняются, а предупреждение показывается после выбора.
2. При Preview ветка с branch-selector-aware updater, версия которого старее установленной или не распознана, должна быть заблокирована с объяснением причины и инструкции обновить updater отдельно. До этой проверки не создаётся backup и не выполняется project write.
3. Проверить preview ветки, которая заведомо предшествует branch-selector-aware updater: updater-модули 43–46 из текущего тестового проекта должны сохраняться как локальные дополнительные файлы, а не заменяться более старой реализацией.
4. Убедиться, что ветка с branch-selector-aware manager, но без полного согласованного набора модулей 43–46, блокируется до скачивания/установки неполного updater набора.
5. Проверить, что более старая или неизвестная версия updater не может заменить установленную более новую версию.

## 6. Preview, backup, install и read-back

1. Запустить read-only check и записать источник BRANCH, branch name, commit SHA, schema/timezone и diff.
2. Собрать preview и проверить количество добавленных/изменённых/неизменённых файлов, preserved local files и нулевое число удалений.
3. Запустить confirmed installer и выбрать NO. Сравнить полный project file inventory/fingerprint до и после. Исходники проекта не должны измениться; созданный и проверенный Drive backup допустим.
4. Повторить подготовку и confirmed install на disposable project, выбрать YES только после проверки branch/commit, состава файлов, compatibility gate и ссылки на VERIFIED backup.
5. Дождаться INSTALLED_AND_VERIFIED. Сравнить полный список файлов (name/type/source) с подготовленным preview.
6. Убедиться, что не менялись spreadsheet data, schema, FIFO, stock, triggers, versioned deployments и deployment pointers. Code installation не запускает setup, schema migration, FIFO rebuild или складские операции.
7. При отдельной проверке D-06 использовать только backup этого же Script ID и выполнить точную проверку rollback. Не смешивать проверку D-09 с восстановлением данных таблицы.


## 6A. Проверка создания, обновления и отмены (D-09 probe)

В релиз добавлен безопасный read-only файл `47_DI3_GitHubInstallLifecycleProbe.gs`. Он возвращает установленную ревизию и Script ID; сам ничего не записывает.

Проверка выполняется только в disposable Apps Script project:

1. Убедиться, что файла `47_DI3_GitHubInstallLifecycleProbe.gs` ещё нет. Сделать preview и выбрать YES. Ожидается `INSTALLED_AND_VERIFIED`; файл должен появиться. Запустить `di3RunGitHubInstallLifecycleProbe()`: ожидается `PROBE_OK`, ревизия `D09-PROBE-V1` и тот же тестовый Script ID.
2. В отдельном безопасном commit тестовой ветки изменить только константу `DI3_GITHUB_INSTALL_LIFECYCLE_PROBE_REVISION` на `D09-PROBE-V2`. Повторно выбрать эту ветку, выполнить preview и запустить установку, затем нажать NO. Ожидается `CANCELLED` и `write_performed: false`. Повторный запуск probe должен по-прежнему вернуть `D09-PROBE-V1`; fingerprint и исходник файла должны совпасть с состоянием до отмены.
3. Повторить preview для того же commit V2 и подтвердить YES. Ожидается `INSTALLED_AND_VERIFIED`; probe должен вернуть `D09-PROBE-V2`. Файл должен остаться единственным, без дублей.
4. Сохранить результаты трёх запусков, fingerprints до/после отмены и после подтверждённой установки.

Критерии: первый YES создаёт файл; NO не создаёт/не обновляет файлы и не меняет fingerprint; следующий YES обновляет существующий файл до V2. Не редактировать production и не использовать тестовый probe как механизм очистки.

## 7. Негативные сценарии

| ID | Сценарий | Ожидаемое поведение |
|---|---|---|
| D09-N01 | Ввести ветку, отсутствующую в списке GitHub | Отказ до сохранения выбора |
| D09-N02 | Небезопасное имя ветки (.., пустой сегмент, .hidden, .lock) | Fail closed |
| D09-N03 | В Script Properties есть branch, но отсутствует/повреждён commit SHA | Fail closed; предложить сбросить и выбрать ветку заново |
| D09-N04 | Git tree truncated, symlink/non-regular blob, дубликат имени или превышен лимит | Отказ до загрузки исходников |
| D09-N05 | Размер, Git blob SHA-1 или SHA-256 не совпадает | Отказ до preview/install |
| D09-N06 | Нет canonical schema/timezone declarations | Отказ до установки |
| D09-N07 | Schema/timezone compatibility mismatch | Отказ до Drive backup и project write |
| D09-N08 | Branch-selector-aware manager поставляется без полного набора модулей 43–46 | Отказ до установки |
| D09-N09 | Выбранная ветка продвинулась после выбора | Сохранённый snapshot остаётся на старом commit до повторного выбора |
| D09-N10 | Пользователь отменяет выбор или выбирает NO при установке | Project content не меняется |


## 7A. D-09-N04 — Git tree preflight fixture / CI evidence

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

Изолированный набор `tools/test_github_branch_tree_preflight.js` запускает реальные функции из `43_DI3_GitHubDeploymentManager.gs` в Node VM с подменёнными GitHub API и raw-fetch адаптерами. Он не обращается к настоящему GitHub API, Apps Script API, Drive, Properties или Sheets.

Проверки на commit `5a25f8c41d4623e8023d19b8f4128ed7885fc14e`:
- truncated recursive tree — отказ до raw download, `rawFetchCount = 0`;
- дублирующиеся имена без учёта регистра — отказ до raw download, `rawFetchCount = 0`;
- symlink mode `120000` — отказ до raw download, `rawFetchCount = 0`;
- 201 Apps Script .gs файла — отказ до raw download, `rawFetchCount = 0`;
- корректное дерево из трёх файлов — `READY`, ровно три raw download.

GitHub Actions run #67: **success**.
- Syntax check: 56 .gs files — PASS.
- Existing GitHub deployment-manager regression suite: 72 tests — PASS.
- New Git tree preflight fixtures: 5 tests — PASS.
- Run: https://github.com/brusvv/dots_inventory-/actions/runs/46177293879

Этот результат подтверждает unit/CI-поведение preflight, но не заменяет runtime-проверку N04 в disposable Apps Script project и не меняет общий статус D-09 runtime acceptance.

## 8. Критерии завершения

D-09 runtime acceptance = PASS только после фактического выполнения на disposable project:
- выбор ветки со слешем и фиксация точного commit SHA;
- BRANCH preview и успешный compatibility gate;
- verified Drive source backup;
- NO без изменения project content;
- YES с точным post-write read-back;
- branch movement test (старый snapshot остаётся закреплённым; повторный выбор получает новый SHA);
- reset возвращает configured Stable/Preview channel;
- старые/неполные updater ветки обрабатываются fail-closed;
- spreadsheet data, schema, FIFO, stock, triggers и deployments остаются неизменными.

До этого статус D-09: **SOURCE/CI PASS; RUNTIME ACCEPTANCE NOT RUN**.

## 9. Журнал

Сохранять дату/время с timezone, spreadsheet ID, Script ID, branch, old/new commit SHA, execution IDs, backup file ID/URL/SHA-256, before/after project fingerprint, file counts, triggers/deployments inventory и ожидаемый/фактический результат. Не прикладывать OAuth token, GitHub token или Script Properties values.

## 7B. D-09-N05 — source integrity fixture / CI evidence

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

Изолированный набор `tools/test_github_branch_tree_preflight.js` проверяет интеграцию Git tree metadata с фактически загруженным source:

- размер raw source отличается от `size` в Git tree — manifest не собирается;
- Git blob SHA-1 отличается от SHA скачанного source — manifest не собирается;
- SHA-256 в branch manifest совпадает с SHA-256, вычисленным из того же проверенного source;
- предыдущие пять Git tree preflight fixtures продолжают проходить.

GitHub Actions run #68: **success**.
- Apps Script syntax check — PASS.
- GitHub deployment-manager regression suite: 72 tests — PASS.
- Git tree preflight/integrity fixtures: 8 tests — PASS.
- Commit: `a45d5cee2d89559389d205b4e432d4c50db69acb`.
- Run: https://github.com/brusvv/dots_inventory-/actions/runs/46177983252

Ограничение SHA-256: Git Trees API предоставляет SHA-1 Git blob и размер, но не отдельный SHA-256 каждого raw-файла. Поэтому branch flow вычисляет SHA-256 локально из скачанного source и включает его в manifest; тест подтверждает именно это поведение. Он не заявляет о сравнении с независимым SHA-256, полученным от GitHub. Для release assets отдельная проверка SHA-256 manifest asset уже покрыта regression suite.

Эти тесты выполняются в Node VM с mock GitHub API/raw fetch. Они не являются Apps Script runtime acceptance и не меняют общий статус D-09 runtime.

## 7C. D-09-N06 — canonical schema/timezone declarations

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

В `tools/test_github_branch_tree_preflight.js` добавлен негативный fixture: branch manifest builder получает source без корректного `DI3_APP_CONFIG.TIME_ZONE` либо без числового `DI3_SCHEMA_VERSION` и завершает сборку ошибкой. Оба варианта проверены.

GitHub Actions run #69: **success**; Git tree preflight/integrity fixtures: 9 tests — PASS. Commit: `b50075026d8e1ef02b699a8bcfeb6610e33accd7`.
- Run: https://github.com/brusvv/dots_inventory-/actions/runs/46178046087

## 7D. D-09-N07 — schema/timezone compatibility gate

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

Существующий GitHub deployment-manager regression suite проверяет baseline READY и BLOCKED при несовпадении schema version, config timezone, manifest timezone, Apps Script runtime timezone и spreadsheet timezone. Также проверяется BLOCKED при неизвестной schema или отсутствующей timezone declaration.

В run #69: 72 GitHub deployment-manager tests — PASS. Это подтверждает unit/CI-поведение compatibility gate, но не заменяет чтение фактических значений в disposable Apps Script project.

## 7E. D-09-N08 — incomplete updater module set

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

В regression suite есть тест `branch-selector-capable source cannot replace only part of the updater module set`: если исходник 43_DI3_GitHubDeploymentManager.gs объявляет branch-selector capability, но в tree отсутствует один из модулей 43–46, сборка branch manifest завершается ошибкой. Fixture намеренно не содержит 46_DI3_GitHubCodeRollback.gs; ожидается отказ с сообщением о неполном согласованном наборе. Тест входит в 72 passing deployment-manager tests run #69.

Ограничение: это проверка source/manifest builder. Она не является runtime-проверкой старой/неполной ветки через Apps Script UI.

## 7F. D-09-N09 — immutable commit pinning

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

Тест `a pinned branch snapshot never follows a later moving branch HEAD` задаёт сохранённый commit SHA и другой, более новый HEAD ветки. Manifest builder получает commit/tree по сохранённому SHA; тест проверяет, что результат содержит pinned SHA и что запрос `/branches/` не выполняется. Тест входит в 72 passing deployment-manager tests run #69.

Ограничение: тест подтверждает использование сохранённого SHA при построении snapshot. Полный runtime-сценарий «выбрать ветку → продвинуть HEAD → повторный preview без повторного выбора → повторно выбрать ветку → получить новый SHA → сбросить выбор» на disposable Apps Script project ещё не выполнен.

## 7G. D-09-N10 — отмена установки

Статус: **UNIT/CI PASS; APPS SCRIPT RUNTIME PASS for the previously recorded D-09 probe cancellation; full installer cancellation runtime NOT RUN**.

Тест `installer NO cancellation preserves verified backup and never calls updateContent` использует installer harness: при ответе NO результат имеет статус CANCELLED и `write_performed: false`, возвращается verified backup, вызов `updateContent` равен нулю, а проект читается только один раз. Тест входит в 72 passing deployment-manager tests run #69.

Отдельно ранее проведённый D-09 lifecycle probe в disposable Apps Script project подтвердил отмену обновления V2: после NO probe оставался на V1 и не менял исходный файл. Это runtime-доказательство именно probe-сценария; оно не подменяет полную runtime-проверку installer NO с проверкой project fingerprint.

## 7I. D-09-N11 — сериализация установки и отката

Статус: **IMPLEMENTED; UNIT/CI PASS (run #83); APPS SCRIPT RUNTIME NOT RUN**.

После явного YES установщик и откат получают один и тот же `LockService.getScriptLock()` с ограниченным ожиданием 1000 мс. Блокировка удерживается на протяжении последней проверки fingerprint/совместимости, повторной проверки backup для отката, `projects.updateContent`, post-write read-back и фиксации результата. Она освобождается через `finally`, включая ветки с неопределённым результатом записи и ошибками read-back.

Если lock занят, операция возвращает `LOCK_NOT_ACQUIRED`, сохраняет сведения о проверенных backup и не вызывает `projects.updateContent`. При NO lock не запрашивается. Общий ScriptLock предотвращает взаимное наложение подтверждённой установки и подтверждённого отката в пределах одного Apps Script project.

Добавлены regression fixtures:
- обе операции используют `tryLock(1000)`; timeout проверяется assertions;
- lock занят при установке — запись не выполняется;
- lock занят при откате — запись не выполняется;
- успешная установка — lock освобождён после read-back;
- успешный откат — lock освобождён после read-back;
- неопределённый результат update — lock освобождён, повторной записи нет;
- недоступен post-write read-back — lock также освобождён;
- неопределённый update и недоступный read-back при откате — lock освобождён в обоих случаях.

Ограничение: ScriptLock сериализует исполнения этого Apps Script project, использующие тот же lock. Он не является распределённой блокировкой между разными Script ID и не защищает сторонние скрипты, которые не используют этот lock. Runtime-поведение ещё нужно проверить в disposable project.

## 7H. Сводка N04–N10

| Сценарий | Unit/CI | Apps Script runtime |
|---|---|---|
| N04 Git tree preflight | PASS | Не выполнялся как отдельный N04 runtime test |
| N05 source size / blob SHA-1 / SHA-256 manifest | PASS | Не выполнялся |
| N06 canonical schema/timezone declarations | PASS | Не выполнялся |
| N07 schema/timezone compatibility gate | PASS | Фактические значения в runtime не сверялись для N07 |
| N08 incomplete updater module set | PASS | Не выполнялся |
| N09 immutable commit pinning | PASS | Полный branch-movement workflow не выполнялся |
| N10 installer NO cancellation | PASS | Probe cancellation подтверждён; полный installer NO fingerprint test не выполнялся |

Все перечисленные CI-тесты подтверждены run #69: https://github.com/brusvv/dots_inventory-/actions/runs/46178046087. Общий D-09 runtime acceptance остаётся незавершённым до выполнения оставшихся сценариев в disposable Apps Script project.


Проверка CI после исправления installer harness: run #83 — PASS (syntax check 56 `.gs`, deployment-manager regression suite, Git tree preflight fixtures). В harness mock теперь имитирует успешный `projects.updateContent`, заменяя содержимое тестового проекта перед post-write read-back. Это устранило ложный `POST_WRITE_VERIFICATION_FAILED`; production-код установщика для исправления теста не менялся. Run: https://github.com/brusvv/dots_inventory-/actions/runs/46181968966. Runtime concurrency test в disposable Apps Script project остаётся невыполненным.

### N11 runtime procedure

Подробная пошаговая инструкция для проверки блокировки в реальном Apps Script runtime, включая временный lock-holder helper, N11-A (installer), N11-B (rollback), N11-C (проверка освобождения), cleanup и критерии PASS: [GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md](GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md).

Статус остаётся **RUNTIME NOT RUN** до фактического выполнения инструкции в изолированном disposable project и сохранения execution logs/fingerprints.

### Combined installer performance + N11 runtime procedure

Подробный единый сценарий для проверки оптимизации модулей 43–45, runtime-блокировки N11 и сбора `DI3_INSTALL_TIMING`: [GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md](GITHUB_INSTALLER_PERFORMANCE_N11_RUNTIME_TEST.md). Он отдельно подчёркивает, что bootstrap-установка не проверяет N11: проверка блокировки выполняется только повторным запуском уже обновлённого установщика.


## Runtime progress — 2026-11-29

Статус: **PARTIAL / NOT ACCEPTED**. Эта запись уточняет более ранние отметки `NOT RUN`; CI и отдельные runtime-пробы не следует считать полной приёмкой D-09.

### Выбор ветки

- В тестовом проекте выбрана `feature/github-branch-selector`.
- Зафиксированный commit SHA: `fdcf8b61c9b15f30295bf5e2b63c699e21fb2c90`.
- Прочитанные значения совместимости: schema v4, timezone `Europe/Moscow`.
- Последний записанный результат формирования branch manifest: около 20.373 s, 48 файлов, около 1.27 MB.
- Это подтверждает выполнение выбора источника и построения manifest, но не подтверждает всю цепочку preview/backup/install/read-back.

### N11 runtime

В `Dots beta 4` был добавлен временный helper `98_DI3_N11_RuntimeLockTest.gs`. В нём используются `di3N11HoldScriptLockForRuntimeTest()` и `di3N11ProbeScriptLockAvailability()`.

| Сценарий | Последнее известное свидетельство | Статус |
|---|---|---|
| N11-A — installer contention | Получено сообщение/диагностика `LOCK_NOT_ACQUIRED`, `write_performed:false`, backup сохранён; в более позднем наблюдении возникло сомнение, не обновился ли всё же проект | **INCONCLUSIVE** — сверить before/after fingerprint и execution result |
| N11-B — rollback contention | Выполнение не подтверждено | **NOT RUN** |
| N11-C — helper lock release | Probe отдельно показал `LOCK_ACQUIRED` и `LOCK_RELEASED` после работы helper | **PARTIAL** — подтверждает освобождение lock самим helper, но не завершает N11-A/B |

Не отмечать N11-A как PASS по одному alert или log message. PASS требует подтверждённого результата установщика и совпадающих fingerprint до/после. Не запускать повторно, пока не сверены доступные прежние execution logs и fingerprints.

### Следующие действия

1. Сначала сверить существующие execution logs и fingerprints N11-A; если доказательств нет — повторить A по процедуре ниже на том же disposable Script ID.
2. Выполнить N11-B с helper lock-holder и verified backup того же Script ID.
3. Завершить N11-C и cleanup helper только после сохранения доказательств.
4. Отдельно пройти оставшиеся D-09 runtime-сценарии: branch movement/pinning, reset к Stable/Preview, старые/неполные updater ветки, полный Preview → verified backup → NO/YES → exact read-back.

Production RC8, production Apps Script и рабочие данные не использовать. PR #10 закрыт без merge (проверено 2026-11-30); его описание содержит устаревшую формулировку Draft/open. Закрытие PR не означает завершение runtime acceptance: D-09 остаётся PARTIAL / NOT ACCEPTED.

## 7K. D-09-N12 — raw source credential and redirect isolation

Статус: **SOURCE/UNIT TEST ADDED; CI PENDING; APPS SCRIPT RUNTIME NOT RUN**.

В `tools/test_github_branch_tree_preflight.js` добавлены две проверки транспортной границы raw source:

- каждый запрос к `raw.githubusercontent.com` использует только `Accept: text/plain` и `followRedirects: false`; заголовок `Authorization` отсутствует;
- HTTP 3xx от raw source приводит к fail-closed ошибке, без перехода на Location.

Это проверяет, что optional GitHub Contents token, используемый для API, не переносится на raw-content host, а redirect не может увести запрос к другому домену. Git tree truncated, SHA-1/size, SHA-256 derivation, invalid modes, duplicates и source-count limits уже проверяются отдельными fixtures; эта запись не дублирует их.

Проверки работают на mock UrlFetchApp и не обращаются к реальной сети, Apps Script API, Drive или таблице. Даже после CI PASS это останется source-level доказательством, не runtime-проверкой авторизации Apps Script.

## 7L. D-09-N13 — confirmed installer UX and metadata diagnostics

Статус: **SOURCE/UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

В модулях 43 и 45 выполнены небольшие изменения без изменения safety sequence установки:

- Installer передаёт `{ suppressUi: true }` в verified source backup, поэтому вместо двух последовательных alert (backup и confirmation) остаётся один понятный install confirmation. Ручной пункт создания backup по-прежнему показывает свой VERIFIED alert.
- В списке изменяемых файлов показываются первые 30 имён и явное количество оставшихся.
- Длительность неуспешного `projects.updateContent` также попадает в `timings_ms.projects_update_content` и возвращается в `UPDATE_RESULT_UNCERTAIN`.
- Три metadata Script Properties записываются одним `setProperties`. Если metadata запись не удалась, это возвращается как `metadata_persisted: false` и `metadata_warning`, но не маскирует уже подтверждённую точную запись исходников и не меняет `INSTALLED_AND_VERIFIED`.

Добавлены regression assertions для quiet backup options, metadata persistence failure и failed-update timing. Полный deployment-manager suite: **84 tests PASS**; Git tree preflight suite: **11 tests PASS**. GitHub Actions на source/test HEAD `02f4c7f74aac56ffca078bba87b1bf0e5a70ae74`:
- Branch Selector: https://github.com/brusvv/dots_inventory-/actions/runs/46218547703 — PASS.
- Release Pipeline: https://github.com/brusvv/dots_inventory-/actions/runs/46218543200 — PASS.

Ограничение: это source/CI доказательства. Поведение alert в Apps Script UI, фактическая запись Script Properties и полный install/rollback lifecycle в disposable Apps Script runtime отдельно не принимались. Runtime D-09 остаётся **PARTIAL / NOT ACCEPTED**.


## 7M. D-09-N14 — suppress redundant Preview modal in confirmed install

Status: **SOURCE CHANGE + REGRESSION TEST ADDED; APPS SCRIPT RUNTIME TIMING PENDING**.

The confirmed installer now calls `di3PrepareGitHubInstallPreview({ suppressUi: true })`.
The preview routine retains its informational alert for standalone Preview menu use,
but suppresses that intermediate blocking dialog when called internally by the
confirmed installer. The installer still displays its single comprehensive
YES/NO confirmation after the source backup has been created and re-verified.

This addresses a measured UX wait, not a slow computation: the reported outer
`preview` stage was 90,676 ms while its internal `preview_detail.total` was
approximately 8,661 ms. The difference is consistent with time spent waiting
for the standalone Preview alert to be dismissed. Network resolution, source
integrity checks, compatibility checks, project fingerprinting, backup
verification, final pre-write guard, explicit confirmation, and post-write
read-back remain intact.

Regression coverage verifies that internal Preview suppression emits no alert,
standalone Preview still emits its alert, and the confirmed installer requests
suppression. Runtime timing must be re-measured in the disposable Apps Script
project before claiming a measured performance improvement.


## 7N. D-09-N15 — reuse verified source digests during branch Preview

Status: **SOURCE CHANGE + REGRESSION TESTS PASS; RUNTIME TIMING PENDING**.

The branch resolver already validates every downloaded source against Git tree byte
size and Git blob SHA-1, then calculates SHA-256 while building the pinned manifest.
Previously, the exact same source strings were measured/hashed again while assembling
`source_files` and once more in the Preview builder.

The resolver now reuses the manifest's already verified `size_bytes` and `sha256`
when building `source_files`. It marks this in-memory result as integrity-verified;
the Preview builder checks that the carried metadata matches the manifest instead
of hashing the same source strings again. The ordinary/unverified Preview path still
calculates byte size and SHA-256 itself, and tests continue to reject tampered source.

This removes redundant CPU work without skipping the initial Git tree size/blob SHA-1
check or the SHA-256 calculation. No cache, persistent state, weaker validation,
or mutable-branch lookup was introduced.

Validation on latest source/test HEAD:
- Apps Script syntax: **57 files PASS**.
- Deployment Manager regression: **86/86 PASS**.
- Git Tree Preflight: **11/11 PASS**.
- Branch Selector workflow: [46219554512](https://github.com/brusvv/dots_inventory-/actions/runs/46219554512) — PASS.
- Release Pipeline: [46219554529](https://github.com/brusvv/dots_inventory-/actions/runs/46219554529) — source/test suites PASS; workflow completion pending at documentation time.

The supplied runtime measurement remains the baseline; the optimization has not yet
been installed into Apps Script and timed. Expected benefit is limited to the repeated
hash/byte-count work; network fetch and the Apps Script project read remain separate
costs. Do not claim a measured end-to-end speedup until a fresh runtime log is captured.


## 7O. D-09-N16 — refresh branch HEAD on update check and install

Статус: **SOURCE/REGRESSION TEST PASS; CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

Пункты «Проверить обновления» и Preview/Install больше не используют commit SHA,
сохранённый при первоначальном выборе ветки, как неизменяемый источник следующей
проверки. При каждом новом действии updater заново получает текущий
`/branches/{branch}` HEAD, строит полный manifest по этому SHA, проверяет Git tree,
размеры, Git blob SHA-1 и SHA-256, а затем сохраняет новый проверенный SHA выбора.
Все raw source URL остаются закреплены за этим конкретным commit.

Дополнительная защита установщика: после резервного копирования и явного YES,
под ScriptLock, непосредственно перед `projects.updateContent`, он повторно
сверяет текущий HEAD ветки с commit из Preview. Если ветка продвинулась или
пользователь сменил выбранную ветку во время диалога, запись блокируется;
необходимо повторить проверку/установку. Stable/Preview release flow не меняется.

Сохранены immutable SHA-пути загрузки, Git tree preflight, SHA-1/SHA-256,
совместимость schema/timezone, verified backup, ScriptLock, YES/NO confirmation
и post-write read-back.

CI на source/test HEAD `a7b30134d1e55cf195c9d7bc228d6396a4534de6`:
- Apps Script syntax: **57 files PASS**.
- Deployment Manager regression: **87/87 PASS**.
- Git Tree Preflight: **11/11 PASS**.
- Branch Selector: [46226250491](https://github.com/brusvv/dots_inventory-/actions/runs/46226250491) — PASS.
- Release Pipeline: [46226250429](https://github.com/brusvv/dots_inventory-/actions/runs/46226250429) — PASS.
- PR validation на documentation/source head `a2a8c0aed5540f1f838c4609a139471857137227`: [46226254121](https://github.com/brusvv/dots_inventory-/actions/runs/46226254121) — PASS.

Runtime acceptance в disposable Apps Script project не выполнялась.


## 7P. D-09-N17 — lightweight branch update check

Статус: **SOURCE + REGRESSION + CI PASS; APPS SCRIPT RUNTIME TIMING PENDING**.

Для выбранной GitHub-ветки команда «Проверить релиз / выбранную ветку и сравнить код» больше не загружает все Apps Script исходники и не строит полный SHA-256 manifest.

Новый быстрый путь:
- Повторно разрешает актуальный branch HEAD.
- Получает commit и recursive Git tree.
- Проверяет полноту tree, допустимые пути/режимы файлов, лимиты количества и размера.
- Загружает только три небольших metadata-файла: AppConfig, SchemaVersioning и GitHub Deployment Manager; проверяет их размер и Git blob SHA-1, а также согласованность updater-модулей и версию updater.
- Читает текущий Apps Script проект и сравнивает локальные исходники с Git tree по byte size и Git blob SHA-1.
- Сохраняет новый выбранный commit только после успешной проверки metadata/tree.

Полная загрузка всех исходников, SHA-256 manifest и повторная проверка целостности остаются в Preview/Install. Финальная проверка live HEAD непосредственно перед projects.updateContent сохранена. Stable/Preview release path не менялся.

Таким образом, быстрый режим сокращает число удалённых raw source загрузок с полного набора (около 55 файлов) до трёх metadata-файлов. Он по-прежнему читает Apps Script project content для сравнения; это ограничение текущей архитектуры и измерять реальный выигрыш нужно в Apps Script runtime.

Регрессии:
- Tree diff различает added/changed/unchanged и сохраняет локальные дополнительные .gs.
- Сравнение использует Git blob SHA-1 и размер; полные remote source manifest/raw downloads не вызываются.
- Update-check использует lightweight metadata/tree resolver, обновляет выбранный SHA и не вызывает полный resolver.
- Deployment Manager: **89/89 PASS**.
- Git Tree Preflight: **11/11 PASS**.
- Apps Script syntax: **57 files PASS**.
- Branch Selector: [46228420633](https://github.com/brusvv/dots_inventory-/actions/runs/46228420633) — PASS.
- PR validation: [46228424789](https://github.com/brusvv/dots_inventory-/actions/runs/46228424789) — PASS.
- Release Pipeline: [46228420689](https://github.com/brusvv/dots_inventory-/actions/runs/46228420689) — PASS.

Runtime timing и фактическое сравнение времени до/после остаются pending. Обновлённый код пока не следует считать установленным в Apps Script только на основании CI.


### Additional N11-A observation — 2026-11-29

A subsequent user-reported installer attempt returned:

```text
GitHub · установка заблокирована
Другой процесс установки уже выполняется.
Запись исходников не производилась.
Повтори preview после его завершения.
```

Record this as a **real lock-contention refusal observed in Apps Script UI**, but not as a completed N11-A run. The message supports that the installer refused the write because a competing process held the lock and reported that no source write occurred. The supplied evidence does not identify the lock owner, show the controlled helper's `LOCK_ACQUIRED` execution log, provide the structured installer result/execution ID, or include before/after project fingerprints. Therefore N11-A remains **INCONCLUSIVE / PARTIAL**, not PASS.

Next: let the competing execution finish; then rerun read-only Preview. For formal N11-A acceptance, correlate the holder and installer execution logs/timestamps and compare the project inventory/fingerprint before and after. Do not launch a second installer while the lock is busy. Production RC8 remains out of scope.


## N11-A controlled lock-contention execution — 2026-11-29

The user supplied correlated Apps Script execution logs from the disposable project:

- Controlled helper `di3N11HoldScriptLockForRuntimeTest`: started 08:19:13; `LOCK_ACQUIRED` at 08:19:15; `LOCK_RELEASED` at 08:20:45.
- Installer `di3InstallLatestGitHubReleaseFromMenu`: started 08:19:19; completed 08:19:49.
- Installer returned `status: LOCK_NOT_ACQUIRED`, `write_performed: false`; lock wait was 1,091 ms.
- Alert result: `LOCK_NOT_ACQUIRED`, `shown: true`, `error: null`, `write_performed: false`.
- The installer completed its refusal while the controlled helper still held the ScriptLock (helper released it at 08:20:45).

This upgrades N11-A from generic observation to **controlled lock-contention PASS / no-write result PASS**. The remaining formal acceptance item is an independent before/after Apps Script project inventory/fingerprint comparison, excluding the recorded temporary helper. The supplied log table does not include those fingerprints or an explicit `projects.updateContent` call trace, so do not mark the full N11-A acceptance row closed yet.

N11-B rollback contention remains **NOT RUN**. N11-C post-holder lock-availability probe remains **PARTIAL / pending explicit probe evidence**. Keep the temporary helper until evidence capture and cleanup are complete. Production RC8 remains out of scope.


## N11-B / N11-C runtime update — 2026-11-29

Additional correlated disposable Apps Script evidence:

- **N11-B:** the controlled helper started at 09:01:55 and acquired ScriptLock at 09:01:56. The rollback attempt returned `LOCK_NOT_ACQUIRED`, `write_performed:false` at approximately 09:02:16. The helper did not release the lock until 09:03:26. This establishes controlled contention during rollback. The rollback had validated the selected backup, built its preview, and created/verified a current-state protective backup before refusing the write.
- **N11-C:** after the holder exited, `di3N11ProbeScriptLockAvailability` logged `LOCK_ACQUIRED` and `LOCK_RELEASED` at 19:55:09 and completed successfully.

Classification: N11-B is **PASS for controlled contention refusal/no-write result**; N11-C is **PASS**. N11-A remains **PASS for controlled contention refusal/no-write result**. For both N11-A and N11-B, independent before/after Apps Script project inventory/fingerprint comparison is still outstanding. The final helper cleanup inventory is also outstanding.

Therefore overall N11 remains **PARTIAL / NOT CLOSED**; do not promote the entire N11 acceptance to PASS until the fingerprint and cleanup evidence rows are satisfied. The temporary helper remains in the disposable project pending those captures. Production RC8 remains out of scope.

## D-09-N18 — branch selection independent of updater compatibility

Статус: **SOURCE + UNIT/CI PASS; APPS SCRIPT RUNTIME NOT RUN**.

Branch selection and updater compatibility are separate stages:

- A branch with an older updater version can be selected and its exact branch/commit SHA are persisted. The selector displays a warning.
- A branch with a missing or malformed updater version is classified as `UNKNOWN`; selection remains possible and displays a warning.
- A branch without branch-selector support is classified as `LEGACY_PRESERVED`; current updater modules remain protected from replacement.
- Preview remains the strict compatibility gate. Older, missing or malformed branch-selector-aware updater versions must not reach backup or project write.

Implementation:
- `di3ClassifyGitHubUpdaterCompatibility_()` classifies `LEGACY_PRESERVED`, `UNKNOWN`, `OLDER`, `CURRENT` and `NEWER`.
- Malformed semantic versions are treated as unknown during selection rather than throwing before the branch can be saved.
- The Preview manifest builder retains strict semantic-version validation and fails closed.

Regression coverage:
- All five compatibility classifications.
- Selection and persistence of an older updater branch with a warning.
- Selection and persistence of an unknown-version branch with a warning.
- Existing branch reset behavior remains covered.

Exact test HEAD: `4f8b6be9b240b5786ffe29c2808c24cbe6afd296`.
- GitHub branch selector checks, run 189: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46628963959).
- Apps Script quality gates, run 1170: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46628964039).
- Release pipeline checks, run 1307: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46628963940).
- Package installation, run 1209: [PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46628963987).

These are Node/CI results. They do not prove the interactive prompt, Script Properties persistence or Preview refusal in a live Apps Script project. D-09 runtime acceptance remains open.
