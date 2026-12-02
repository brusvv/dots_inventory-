# GitHub Updater — focused runtime test plan (2026-12-02)

Дата: 2026-12-02  
Проверяемая ветка: `feature/github-updater-menu-folder`  
Исходный HEAD аудита: `22dda5bb5a1c58a4c93db5addd3a037d7c59bd4b`  
Статус: **PLANNED / NOT RUN**  
Связанный основной протокол: [GITHUB_RUNTIME_ACCEPTANCE.md](GITHUB_RUNTIME_ACCEPTANCE.md)

## 1. Цель и границы

Провести фактическую runtime-проверку GitHub Updater в отдельном disposable Apps Script project, не связанном с production RC8. Проверить поведение меню, Preview, Drive source backup, confirmed install, read-back, rollback и защитных условий на живых Apps Script / Drive API.

Этот план дополняет D-03–D-07, а не заменяет их. Успешные Node tests и GitHub Actions подтверждают только source/CI-поведение и не закрывают runtime acceptance.

**Запрещено в рамках этого плана без отдельного согласования:**
- менять production spreadsheet / bound Apps Script project;
- менять `main` или `dev`, выполнять merge, создавать tag или публиковать Release;
- проводить тесты на единственной рабочей копии;
- имитировать неопределённый ответ `projects.updateContent` на живом проекте без отдельного recovery-плана и проверенного backup;
- выполнять повторную установку после неопределённого результата до read-only классификации фактического состояния.

Любая операция, реально меняющая код тестового Apps Script project, выполняется только после проверки Script ID и явного подтверждения оператора непосредственно перед YES.

## 2. Предварительные условия — Gate 0

- [ ] Выделена disposable-копия Google Sheets через Restore-as-new.
- [ ] У копии отдельный bound Apps Script Script ID; записаны Spreadsheet ID и Script ID.
- [ ] Подтверждено, что это не production RC8 и не production deployment.
- [ ] Включён Apps Script API; подтверждены read/write scopes и Drive scopes.
- [ ] Зафиксированы фактический `appsscript.json`, timezone, triggers, deployments и список Script Properties key names (без значений секретов).
- [ ] Сняты исходные project fingerprint, список файлов (name/type/source), file count и контрольные агрегаты листов.
- [ ] Указана тестовая backup-папка; проверены доступ и отсутствие риска затронуть production backups.
- [ ] Подготовлен опубликованный GitHub Release/prerelease выбранного канала с manifest и assets, соответствующими проверяемому commit. Если релиза нет — **BLOCKED: RELEASE_NOT_PUBLISHED**; не подменять его веткой или Actions ZIP.
- [ ] Сохранены timestamp, timezone, execution ID и ссылки на исходный протокол.

Gate 0 не пройден — никаких записей в Apps Script project.

## 3. P0 — основной happy path и безопасность записи

### RT-01 — startup и read-only update check
- [ ] Открыть меню updater; проверить статус/диагностику startup.
- [ ] Запустить проверку обновлений.
- [ ] Зафиксировать release/branch, commit, file counts и статус.
- [ ] Сравнить fingerprint, список файлов, triggers, deployments и контрольные агрегаты с baseline.
- [ ] Убедиться, что source project и spreadsheet data не изменились. Отдельно отметить ожидаемые Script Properties изменения, если выбранный branch resolver обновил commit marker.

PASS: проверка завершилась ожидаемым статусом; нет project content writes и изменений данных таблицы.

### RT-02 — backup create + read-back
- [ ] Создать source backup из меню.
- [ ] Записать Drive file ID/URL, Script ID, file count, payload SHA-256 и размер.
- [ ] Повторно открыть JSON из тестовой папки.
- [ ] Проверить VERIFIED metadata, folder membership, Script ID и checksum.
- [ ] Сверить project fingerprint до/после.

PASS: backup VERIFIED и читается обратно; Apps Script project и таблица не изменены.

### RT-03 — Preview и NO
- [ ] Собрать Preview.
- [ ] Проверить commit pinning, added/changed/unchanged/preserved counts и нулевое число удалений.
- [ ] Проверить сохранение фактического `appsscript.json`, non-`SERVER_JS` и unmanaged local `SERVER_JS`.
- [ ] Запустить confirmed install и выбрать NO.
- [ ] Сверить fingerprint и file set с baseline; записать оставшийся backup, если он создавался.

PASS: `CANCELLED`, ноль `projects.updateContent` calls, project content не изменён. Создание backup в Drive допустимо и должно быть отдельно отражено.

### RT-04 — confirmed install: новый и существующий файл
Выполнять только на disposable project после отдельной проверки Script ID и явного YES.

- [ ] Подготовить релизный commit, в котором один модуль добавлен, а один существующий модуль изменён; manifest и assets должны соответствовать этому commit.
- [ ] До запуска записать точный ожидаемый target file set и hashes.
- [ ] Выполнить Preview и проверить, что новый файл показан как added, изменённый — как changed.
- [ ] Выполнить install с YES.
- [ ] Зафиксировать `INSTALLED_AND_VERIFIED`, execution ID, backup ID и timing log.
- [ ] Независимо прочитать проект после установки и сравнить полный file set (name/type/source) с target.
- [ ] Проверить, что фактический `appsscript.json`, unmanaged/non-server files и нецелевые настройки сохранены.
- [ ] Проверить, что spreadsheet data, schema, FIFO/stock, triggers и deployments не изменились; release metadata properties отметить отдельно.

PASS: новый модуль реально появился, существующий изменился на ожидаемый source, полный post-write fingerprint совпал с target; побочных изменений нет.

Если нет подходящего опубликованного release с новым и изменённым файлом, RT-04 остаётся BLOCKED. Не менять production или вручную подменять release manifest.

### RT-05 — rollback
- [ ] Выбрать backup, созданный до RT-04, и проверить тот же Script ID.
- [ ] Перед подтверждением убедиться, что создаётся и проверяется protective backup текущего состояния.
- [ ] Подтвердить rollback только после сверки имени, даты, Script ID и file count.
- [ ] Дождаться `ROLLED_BACK_AND_VERIFIED`.
- [ ] Сравнить восстановленный source с исходным backup; проверить сохранение текущего `appsscript.json`.
- [ ] Проверить release marker properties, triggers, deployments и данные таблицы согласно основному runbook.

PASS: исходный source восстановлен и read-back fingerprint совпал; spreadsheet data не затронуты.

## 4. P1 — защитные сценарии

Каждый сценарий проводить на отдельном disposable baseline либо после восстановления проверенного backup.

| ID | Проверка | Действие | Ожидаемый результат |
|---|---|---|---|
| RT-06 | Project changed after Preview | Изменить тестовый source до YES | Installer прекращает работу по fingerprint mismatch; updateContent не вызывается |
| RT-07 | Branch HEAD moved | Продвинуть тестовую ветку после Preview, до install | Installer блокирует запись по HEAD mismatch; не устанавливает устаревший Preview |
| RT-08 | Lock contention | Удерживать ScriptLock в контролируемой второй сессии | `LOCK_NOT_ACQUIRED`, `write_performed:false`; после holder lock доступен |
| RT-09 | API write failure | На тестовом проекте вызвать контролируемый отказ до изменения удалённого project content либо использовать fault-injection harness | Нет ложного success; если результат неоднозначен — статус uncertain, никаких blind retry |
| RT-10 | Post-write read-back unavailable/mismatch | Использовать изолированный fault-injection harness или специально контролируемую тестовую среду | Отдельный статус verification unavailable/mismatch; backup link сохранён; автоматического retry/rollback нет |
| RT-11 | Unmanaged file preservation | Добавить локальный unmanaged `SERVER_JS` и non-server file | Preview/install сохраняют их; никаких автоматических удалений |
| RT-12 | Backup changed/unavailable before rollback write | Изменить/переместить тестовый backup после выбора, до подтверждения | Rollback повторно проверяет backup и прекращает операцию без updateContent |

Для RT-09/RT-10 предпочтителен mock/fault-injection harness. Не провоцировать сетевую неопределённость на живом проекте, если невозможно однозначно определить, применился ли write.

## 5. P2 — интерфейс, retention и производительность

- [ ] Проверить реальные menu/dialog labels, последовательность действий, NO/cancel и сообщения об ошибках.
- [ ] Проверить non-blocking success toast и наличие `DI3_INSTALL_SUCCESS` в логах.
- [ ] На отдельной тестовой backup-папке проверить keep_last, равные timestamps, manual/rollback-protection backups, corrupt/unknown metadata и Drive trash errors.
- [ ] Снять повторяемые timings для update check, Preview, backup, confirmation wait, final read, `projects.updateContent`, post-write read-back и retention.
- [ ] Сравнивать только сопоставимые прогоны; не оптимизировать за счёт удаления backup, fingerprint/HEAD guards или post-write verification.

## 6. Результаты и журнал

Для каждого сценария фиксировать:
- ID сценария и ожидаемый результат;
- дату/время с timezone;
- Spreadsheet ID / Script ID;
- release tag / commit SHA;
- Apps Script execution ID и фактический статус;
- backup file ID / URL / payload SHA-256;
- before/after project fingerprint и file inventory;
- before/after triggers, deployments и контрольные агрегаты листов;
- timing events и полное сообщение об ошибке без секретов;
- PASS / FAIL / BLOCKED и краткое обоснование.

Не сохранять OAuth/GitHub tokens, полные Script Properties, персональные данные покупателей или иные секреты.

## 7. Текущая исходная точка (2026-12-02)

- Проверяемый branch HEAD: `22dda5bb5a1c58a4c93db5addd3a037d7c59bd4b`.
- Последний source audit не выявил критического дефекта, требующего остановки ветки.
- CI для указанного HEAD: Apps Script quality gates, GitHub branch selector checks, installation package и release pipeline — PASS.
- Regression test на installer подтверждает добавление нового `SERVER_JS` файла через `projects.updateContent` и post-write read-back, но это mock/Node evidence, не live Apps Script acceptance.
- Измеренный успешный install: 29.144 s; отдельная update check: 7.426 s. Это наблюдения конкретного прогона, не SLA.
- Runtime acceptance по этому плану ещё не выполнялась. Все RT-01…RT-12 остаются NOT RUN до получения фактических логов и fingerprints.

## 8. Критерий закрытия

Runtime acceptance можно закрыть только после PASS всех обязательных P0 сценариев и применимых P1 проверок, с сохранёнными доказательствами. Непройденный или неоднозначный сценарий остаётся FAIL/OPEN; отсутствие среды или опубликованного release — BLOCKED, а не PASS. CI не заменяет live runtime evidence.
