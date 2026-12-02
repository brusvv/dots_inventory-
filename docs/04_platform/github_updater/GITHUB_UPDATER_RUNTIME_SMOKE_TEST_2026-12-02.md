# GitHub Updater — focused runtime test plan (2026-12-02)

Дата: 2026-12-02  
Проверяемая ветка: `feature/github-updater-menu-folder`  
Исходный HEAD аудита: `22dda5bb5a1c58a4c93db5addd3a037d7c59bd4b`  
Статус: **IN PROGRESS — RT-01…RT-06 PASS (RT-06 с ограничением по полноте execution log)**  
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

**Результат 2026-12-02: PASS (операционный результат).** `di3CheckGitHubRelease` вернул `UP_TO_DATE` для `feature/github-updater-menu-folder@5aad148e1cb1`; 57 remote files, 80 local files, 0 added/changed, 57 unchanged, 23 unmanaged local `.gs` preserved, `appsscript.json` обнаружен. Apps Script execution: 10.931 s; внутренний total: 9.666 s, включая 5.432 s ожидания result dialog. `persist_selected_commit` — ожидаемая запись служебного маркера. Полный before/after fingerprint и sheet aggregates в присланном логе отсутствуют, поэтому эти отдельные критерии не считаются независимо доказанными.
- [ ] Открыть меню updater; проверить статус/диагностику startup.
- [ ] Запустить проверку обновлений.
- [ ] Зафиксировать release/branch, commit, file counts и статус.
- [ ] Сравнить fingerprint, список файлов, triggers, deployments и контрольные агрегаты с baseline.
- [ ] Убедиться, что source project и spreadsheet data не изменились. Отдельно отметить ожидаемые Script Properties изменения, если выбранный branch resolver обновил commit marker.

PASS: проверка завершилась ожидаемым статусом; нет project content writes и изменений данных таблицы.

### RT-02 — backup create + read-back

**Результат 2026-12-02: PASS.** Backup `1aA5y7werVsxnJVtF-R43SZakp3Lhg02H` создан и повторно прочитан; UI сообщил `backup VERIFIED`. 81 файл, 1,860,912 байт, `appsscript.json` включён; SHA-256 `619557c0a1bcd675110bcc06db12d8c0568939112da2c7f5b7d80d1f8445c891`. Внутренний backup timing: 3.615 s; Apps Script execution: 10.616 s. Независимый before/after project fingerprint в логе не представлен.
- [ ] Создать source backup из меню.
- [ ] Записать Drive file ID/URL, Script ID, file count, payload SHA-256 и размер.
- [ ] Повторно открыть JSON из тестовой папки.
- [ ] Проверить VERIFIED metadata, folder membership, Script ID и checksum.
- [ ] Сверить project fingerprint до/после.

PASS: backup VERIFIED и читается обратно; Apps Script project и таблица не изменены.

### RT-03 — Preview и NO

**Результат 2026-12-02: PASS по подтверждённому оператором сценарию отмены; доказательства write-call представлены косвенно.** Самостоятельный Preview завершился без `projects.updateContent`: 81 target files, 0 added/changed, 50 unchanged, 30 локальных `SERVER_JS` сохранено, 1 non-server file сохранён, 0 deletions. Затем оператор запустил `di3InstallLatestGitHubReleaseFromMenu` и отменил подтверждение. Присланный execution завершился за 14.065 s; видны preview (5.269 s), backup create/self-verify (3.591 s) и backup reopen/verify (1.147 s), но нет стадий lock/final read/`projects.updateContent` и нет отдельной машинной строки `CANCELLED`. Backup до отмены создан — ожидаемое поведение. Для строгого аудита отсутствие write подтверждено отсутствием write-stage в присланном журнале, но не отдельным счётчиком API-вызовов.
- [ ] Собрать Preview.
- [ ] Проверить commit pinning, added/changed/unchanged/preserved counts и нулевое число удалений.
- [ ] Проверить сохранение фактического `appsscript.json`, non-`SERVER_JS` и unmanaged local `SERVER_JS`.
- [ ] Запустить confirmed install и выбрать NO.
- [ ] Сверить fingerprint и file set с baseline; записать оставшийся backup, если он создавался.

PASS: `CANCELLED`, ноль `projects.updateContent` calls, project content не изменён. Создание backup в Drive допустимо и должно быть отдельно отражено.

### RT-04 — confirmed install: новый и существующий файл
Выполнять только на disposable project после отдельной проверки Script ID и явного YES.

**Результат 2026-12-02: PARTIAL PASS — live-установка существующего и создание нового файла подтверждены; отдельный вызов новой probe-функции ещё не представлен.** Первый прогон на коммите `36c79f50046f88d388e18626eff06529f72e1466` изменил `47_DI3_GitHubInstallLifecycleProbe.gs` с `D09-PROBE-V2` на `D09-PROBE-V3`; Preview показал 1 changed, 0 added, а оператор подтвердил YES. Итог: `DI3_INSTALL_SUCCESS`, `verification: VERIFIED`, `write_performed:true`, `file_count:81`, `metadata_persisted:true`; `projects.updateContent` — 6.129 s, post-write read — 1.274 s, fingerprint verify — 117 ms. Backup: `14wXO87FPQUODq-t_1CskovBIEpMD4o4Y`.

Второй прогон на коммите `10996c2d84f941273bdd38152e08e16a3e8f5683` проверил добавление нового файла `48_DI3_GitHubInstallNewFileProbe.gs`. Перед YES Preview показал 82 файла в полном наборе, **1 new, 0 changed, 50 unchanged**, 30 локальных модулей и 1 файл другого типа сохранены, удалений 0. Script ID подтверждён оператором как тестовый проект. Установщик завершился за 29.46 s с `DI3_INSTALL_SUCCESS`, `verification: VERIFIED`, `write_performed:true`, `file_count:82`, `metadata_persisted:true`; `projects.updateContent` — 3.032 s, post-write project read — 539 ms, fingerprint verify — 66 ms. Backup: `1mFBfpffjNu-jOvSImW_6_CGHvFKEMNxj`. Retention завершился успешно: scanned 15, eligible 11, trashed 1, protected 4, errors 0, kept 10.

Оператор отдельно подтвердил: «файл создался». Это подтверждает live-создание нового `SERVER_JS` и полный post-write fingerprint/read-back на уровне установщика. Оператор дополнительно сообщил, что файл успешно выполнился. Это подтверждает, что новая функция распознана Apps Script и запуск не завершился ошибкой. Возвращаемый объект/значение (`PROBE_OK`, revision, Script ID) в сообщении не приведены, поэтому точные поля результата не считаются независимо проверенными.

- [x] Подготовить отдельный новый runtime probe и исключить его из production bundle через `runtimeProbeFiles`.
- [x] Выполнить Preview и убедиться, что новый файл показан как added, изменённых файлов нет.
- [x] Проверить Script ID тестового проекта и подтвердить установку.
- [x] Получить `INSTALLED_AND_VERIFIED`, успешный post-write read-back/fingerprint и backup.
- [x] Оператор подтвердил успешное выполнение новой probe-функции без ошибки.
- [ ] Сохранить возвращаемый объект/значение (`PROBE_OK`, revision и Script ID), если интерфейс его показывает.
- [ ] Сверить triggers, deployments и контрольные агрегаты таблицы с baseline; отдельные независимые before/after evidence пока не представлены.

PASS: новый модуль создан, существующий модуль в предыдущем прогоне изменён на ожидаемый source, полный post-write fingerprint совпал с Preview. Для полного закрытия runtime-проверки нового файла дополнительно требуется успешный самостоятельный вызов probe и подтверждение отсутствия побочных изменений.

### RT-05 — rollback

**Результат 2026-12-02: PASS — `ROLLED_BACK_AND_VERIFIED`.** Код Apps Script восстановлен из backup, созданного до RT-04; итоговый набор повторно прочитан и fingerprint сверён. Оператор подтвердил: 81 файл, текущий `appsscript.json` сохранён, новая probe `48_DI3_GitHubInstallNewFileProbe.gs` удалена. Таблица и deployments не затронуты.

Выбранный backup: `DotsInventory_AppsScript_Source_20261202_061626_899e4238.json` (81 файл в восстановленном наборе; из backup восстановлено 80 файлов, текущий manifest сохранён). Перед откатом создан и read-back-verified protective backup текущего состояния: 82 файла, 1,861,938 байт, `appsscript.json` включён; SHA-256 `81bcca3fd56d6ef98da2da7f2875ca80b2b5704debaa074b9d17b92af50f97f8`; [Drive backup](https://drive.google.com/file/d/1hOvNIu_U4DGyPGiEvWYC2OIYBPFYFlqo/view?usp=drivesdk).

Execution `di3RollbackAppsScriptCodeFromMenu`: 67.522 s. Внутренний `total_before_release`: 57.064 s; baseline read 663 ms, selected backup read/verify 1.663 s, preview build 624 ms, protective backup create/verify 12.840 s, confirmation wait 31.132 s, lock wait 62 ms, post-confirmation backup recheck 1.755 s, pre-write project recheck 583 ms, `projects.updateContent` 3.566 s, post-write read 646 ms, fingerprint verify 56 ms. Итоговый лог: `status: ROLLED_BACK_AND_VERIFIED`, `write_performed: true`.

- [x] Выбрать backup, созданный до RT-04, и проверить тот же Script ID.
- [x] Перед подтверждением создать и проверить protective backup текущего состояния.
- [x] Сверить имя/дату/количество файлов; подтвердить rollback.
- [x] Дождаться `ROLLED_BACK_AND_VERIFIED`.
- [x] Подтвердить восстановление 81 файла, read-back/fingerprint verification и сохранение текущего `appsscript.json`.
- [x] Подтвердить удаление нового RT-04 probe-файла.
- [x] Оператор подтвердил, что данные таблицы и deployments не затронуты.
- [ ] Независимо сверить triggers и Script Properties (кроме release marker properties, которые rollback должен очистить) с baseline; отдельные before/after inventory в присланном логе отсутствуют.

PASS: код Apps Script восстановлен и повторно сверен; protective backup VERIFIED; новая probe удалена; данные таблицы и deployments по подтверждению оператора не затронуты. Независимая сверка triggers/прочих Script Properties остаётся отдельным evidence item.

## 4. P1 — защитные сценарии

Каждый сценарий проводить на отдельном disposable baseline либо после восстановления проверенного backup.

| ID | Проверка | Действие | Ожидаемый результат |
|---|---|---|---|
| RT-06 | Project changed after Preview | Изменить тестовый source до YES | Installer прекращает работу по fingerprint mismatch; updateContent не вызывается |

**Результат 2026-12-02: PASS по наблюдаемому защитному отказу; отсутствие write-stage пока не подтверждено полным execution log.** Оператор получил точное сообщение: «Установка отменена: Apps Script проект изменился после подтверждения резервной копии. Повтори preview и подтверждение». Это соответствует ветке fingerprint guard после финального чтения проекта. Перед нажатием YES был подготовлен Preview для тестового Script ID `1s44OyDq47zv2YzhIk1ITyETOHpfJeRQ-P07mqgpIr5GPHSw-3_0uZmch`, branch `feature/github-updater-menu-folder`, commit `f3f3622e18702ebf3863349745e023fc635133e8`; Preview показывал 82 файла, 1 new, 1 changed, 49 unchanged, 30 локальных модулей и 1 non-server file preserved, 0 deletions. Backup был повторно проверен; Drive file ID `1gNbeglK5hKLJ_XDobmWPEcrJMnv5gE2l`. После подготовки Preview оператор изменил исходник тестового проекта и подтвердил установку; установщик выдал ожидаемую ошибку fingerprint mismatch.

- [x] Получить Preview и проверить Script ID, branch/commit, file counts и отсутствие удалений.
- [x] Создать безвредное изменение исходника тестового проекта после Preview, но до YES.
- [x] Подтвердить установку и получить отказ fingerprint guard.
- [ ] Сохранить полный execution log: подтвердить, что `final_project_read` — последняя стадия перед отказом и отсутствуют `final_compatibility_check`, `final_branch_head_check`, `projects.updateContent` и `DI3_INSTALL_SUCCESS`.
- [ ] Восстановить изменённый тестовый файл до исходного состояния и read-only проверить project fingerprint.

PASS: защитный отказ на изменение проекта после Preview фактически получен. Для строгого закрытия нужны полный execution log и подтверждение восстановления тестового файла; до этого RT-06 остаётся PASS WITH EVIDENCE CAVEAT.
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

- Проверяемый branch HEAD: `10996c2d84f941273bdd38152e08e16a3e8f5683`.
- Последний source audit не выявил критического дефекта, требующего остановки ветки.
- CI для указанного HEAD: Apps Script quality gates, GitHub branch selector checks, installation package и release pipeline — PASS.
- Regression test на installer подтверждает добавление нового `SERVER_JS` файла через `projects.updateContent` и post-write read-back, но это mock/Node evidence, не live Apps Script acceptance.
- Измеренный успешный install: 29.144 s; отдельная update check: 7.426 s. Это наблюдения конкретного прогона, не SLA.
- Runtime acceptance начата 2026-12-02: RT-01 PASS (с оговоркой по отсутствию независимого before/after fingerprint), RT-02 PASS (backup VERIFIED/readback), RT-03 PASS по подтверждённой отмене (в логе нет write-stage), RT-04 PASS WITH EVIDENCE CAVEAT (изменение существующего SERVER_JS и live-создание нового SERVER_JS установлены; оба post-write read-back/fingerprint VERIFIED; оператор подтвердил успешный запуск новой probe-функции без ошибки, но возвращаемый объект не приложен; независимая проверка отсутствия побочных изменений ожидается). RT-05 PASS (rollback/read-back; triggers and non-marker Script Properties independent comparison still open); RT-06 PASS WITH EVIDENCE CAVEAT (live fingerprint guard вернул ожидаемый отказ после изменения source между Preview и YES; полный execution log и восстановление тестового файла ещё не приложены); RT-07…RT-12 — NOT RUN.

## 8. Критерий закрытия

Runtime acceptance можно закрыть только после PASS всех обязательных P0 сценариев и применимых P1 проверок, с сохранёнными доказательствами. Непройденный или неоднозначный сценарий остаётся FAIL/OPEN; отсутствие среды или опубликованного release — BLOCKED, а не PASS. CI не заменяет live runtime evidence.
