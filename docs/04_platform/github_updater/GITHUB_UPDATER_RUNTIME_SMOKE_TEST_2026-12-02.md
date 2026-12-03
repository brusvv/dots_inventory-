# GitHub Updater — focused runtime test plan (2026-12-02)

Дата: 2026-12-02  
Проверяемая ветка: `feature/github-updater-menu-folder`  
Исходный HEAD аудита: `22dda5bb5a1c58a4c93db5addd3a037d7c59bd4b`  
Статус: **IN PROGRESS — RT-01…RT-08 PASS с указанными evidence caveats; RT-09 automated harness PASS / live runtime OPEN; RT-10 automated harness PASS / live runtime OPEN; RT-11 automated harness PASS / live runtime OPEN; RT-12 automated harness PASS / live runtime OPEN**  
Связанный основной протокол: [GITHUB_RUNTIME_ACCEPTANCE.md](GITHUB_RUNTIME_ACCEPTANCE.md)

## RT-09 — API write failure (automated harness PASS; live runtime acceptance open)

### Изменённый execution path

- Source: `src/apps_script/github_updater/45_DI3_GitHubConfirmedInstaller.gs`
- Test harness: `tools/run_github_deployment_manager_tests.js`
- Основной entry point теста: `di3InstallLatestGitHubReleaseWithConfirmation()`.
- Реальный код `di3UpdateAppsScriptProjectContent()` вызывается из VM; только внешние `ScriptApp.getOAuthToken()` и `UrlFetchApp.fetch()` заменены контролируемыми stub-ами. Ни один запрос к Apps Script API не отправляется.

Последовательность сквозного теста:
1. Harness подготавливает подтверждённый Preview, verified backup, тестовый project snapshot и ScriptLock.
2. Installer проходит pre-write guards и получает ScriptLock.
3. Installer вызывает API wrapper.
4. Wrapper либо получает HTTP 500, либо transport exception, либо не может получить OAuth token до fetch.
5. Installer возвращает классифицированный результат; проверяются backup reference, число fetch/read, уведомление и освобождение lock.

### Source changes

Commit `9d102861755aeb161b66fd13c5d0f867531c7d47`:
- Ошибка `ScriptApp.getOAuthToken()` и пустой токен помечаются `di3WritePerformed = false`.
- Ошибка до отправки запроса возвращает `UPDATE_FAILED_BEFORE_WRITE` и `write_performed: false`.
- Ошибка после начала вызова `UrlFetchApp.fetch()` сохраняет консервативную классификацию `UPDATE_RESULT_UNCERTAIN` / `write_performed: "UNKNOWN"`.
- Retry не добавлялся.

Test harness commits:
- `0f0ba4cef26af670b496592efc926e0bf272a1c2` — три end-to-end сценария.
- `9c7ead7c38468c08027e2301cf03735fcb5d2031` — диагностическое сообщение при недостижении fetch.
- `3707ec8af29720de6165b4be663d6a0b51dbb5eb` — получение wrapper из VM global context.

### Runtime test output (GitHub Actions)

На exact commit `3707ec8af29720de6165b4be663d6a0b51dbb5eb` job `branch-selector` завершился success. В логах:
- `PASS installer end-to-end classifies HTTP 500 as uncertain, preserves backup and releases lock`
- `PASS installer end-to-end classifies transport timeout as uncertain without retry`
- `PASS installer marks OAuth token failure as definitely not written`
- `101 GitHub deployment-manager tests passed.`
- `15 Git tree preflight fixture tests passed.`

Дополнительные workflow:
- [GitHub branch selector checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46864480063).
- [Release pipeline checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46864480091).
- [Package Dots Inventory v4 — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46864480234).
- [Apps Script quality gates — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46864480094).

### Проверенные ожидания

- HTTP 500: `UPDATE_RESULT_UNCERTAIN`, `write_performed: "UNKNOWN"`, один fetch, нет retry и post-write read-back; backup ID/URL присутствуют; ScriptLock освобождён; отображается предупреждение о необходимости проверить проект до повторной установки.
- Transport timeout: тот же неопределённый статус; ровно один fetch; backup reference сохранён; ScriptLock освобождён.
- OAuth token failure до fetch: `UPDATE_FAILED_BEFORE_WRITE`, `write_performed: false`, ноль fetch; backup reference сохранён; ScriptLock освобождён; отображается отдельное уведомление, что запись не начиналась.

Статус RT-09: **AUTOMATED HARNESS PASS**. Живой fault-injection в Apps Script намеренно не выполнялся: неопределённый ответ реального `projects.updateContent` может означать, что запись уже применена. Поэтому live runtime acceptance остаётся OPEN. При неопределённом результате не повторять установку до проверки текущего содержимого проекта.

## RT-10 — post-write read-back failure/mismatch (automated harness PASS; live runtime acceptance open)

### Execution path

Проверки выполняются через `di3InstallLatestGitHubReleaseWithConfirmation()` в `tools/run_github_deployment_manager_tests.js`. Установщик и API-write orchestration остаются реальными для VM harness; тестовый write stub моделирует принятую запись, после чего управляемый `di3GetAppsScriptProjectContent()` имитирует сбой чтения или возвращает отличающийся набор файлов. Реальные Apps Script / Drive API не вызываются.

### Проверенные сценарии

- Read-back unavailable: первая project read используется для pre-write guard, updateContent вызывается один раз, вторая read (post-write) выбрасывает ошибку. Ожидается `POST_WRITE_VERIFICATION_UNAVAILABLE`, `write_performed: true`.
- Read-back mismatch: updateContent вызывается один раз, post-write read возвращает неправильный source; fingerprint verification возвращает `POST_WRITE_VERIFICATION_FAILED`, `write_performed: true`.

Оба сценария дополнительно подтверждают:
- backup ID и URL остаются в результате;
- нет повторного update и автоматического rollback;
- успешные install metadata не записываются;
- ScriptLock освобождается;
- показывается соответствующее предупреждение оператору.

Test-only change: commit `da6062d88614375e791c298a1a9c5638fa71d068` усилил assertions; commit `67ed9a43d12934bb100cfc257bff0f201363777c` добавил счётчик попыток записи Script Properties в harness.

GitHub Actions на exact commit `67ed9a43d12934bb100cfc257bff0f201363777c`:
- [GitHub branch selector checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865288541). В job log: `PASS installer releases script lock when post-write read-back is unavailable`; `PASS installer distinguishes accepted write with unavailable post-write read-back`; `PASS installer distinguishes accepted write with mismatched post-write files`; `101 GitHub deployment-manager tests passed.`
- [Release pipeline checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865288459).
- [Package Dots Inventory v4 — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865288507).
- [Apps Script quality gates — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865288483).

Статус RT-10: **AUTOMATED HARNESS PASS**. Живой runtime fault-injection не выполнялся. После подтверждённой API-записи, но без успешного read-back, не следует запускать установку повторно или делать автоматический rollback: сначала требуется вручную выяснить фактическое состояние проекта и при необходимости восстановить его из verified backup.

## RT-11 — сохранение unmanaged files (automated harness PASS; live runtime acceptance open)

### Что проверяется

Два слоя проверок связаны в CI:
1. Реальный `di3BuildGitHubInstallPreview_` формирует полный target set из release-managed файлов и исходного проекта. Существующие regression tests проверяют сохранение локального unmanaged `SERVER_JS`, фактического `appsscript.json` и файлов других типов; удаления не планируются.
2. Сквозной installer harness вызывает `di3InstallLatestGitHubReleaseWithConfirmation()` с готовым PREVIEW_READY target set, содержащим обновлённый managed `Code`, локальный `LocalOnly.gs`, локальный `Index.html` и `appsscript.json`. Write stub моделирует принятие полного набора; post-write read-back возвращает записанные файлы, после чего выполняется fingerprint verification.

Важно: во втором слое PREVIEW_READY является контролируемой фикстурой, а не результатом вызова реального GitHub/Preview pipeline. Поэтому этот тест доказывает, что installer передаёт и записывает весь предоставленный ему target set без потери extras; формирование target set отдельно покрыто реальными preview-builder regression tests.

### Assertions и результат

На commit `7ca89a1ce4edaf213229252065fd9e193280a641`:
- `INSTALLED_AND_VERIFIED`, `write_performed: true`, итоговая проверка содержит 4 файла;
- `projects.updateContent` вызван ровно один раз; до и после записи выполнены две project reads;
- `Code` обновлён до release source;
- `LocalOnly` сохранён с исходным source и типом `SERVER_JS`;
- `Index` сохранён с исходным HTML source и типом `HTML`;
- фактический `appsscript.json` сохранён;
- ScriptLock захвачен и освобождён; install metadata записаны только после успешной проверки.

CI log:
- [GitHub branch selector checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865698925): `PASS installer end-to-end preserves unmanaged local modules and non-server files in the complete write set`; `102 GitHub deployment-manager tests passed.`
- [Apps Script quality gates — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865699114).
- [Release pipeline checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865698828).
- [Package Dots Inventory v4 — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865698915).

Статус RT-11: **AUTOMATED HARNESS PASS**. Живой runtime acceptance остаётся OPEN: фактический Apps Script проект не обновлялся в рамках этой проверки. Никакие production/Google Sheets изменения не выполнялись.

## RT-12 — backup изменён или недоступен перед rollback write (automated harness PASS; live runtime acceptance open)

### Execution path

Проверяется `di3RollbackAppsScriptCodeWithConfirmation()` в `src/apps_script/github_updater/46_DI3_GitHubCodeRollback.gs`. Сценарий проходит первичное чтение проекта и выбранного backup, формирует rollback preview, создаёт и проверяет protective backup текущего состояния, показывает YES/NO confirmation, получает ScriptLock, затем повторно открывает выбранный backup перед финальной проверкой проекта и `projects.updateContent`.

Harness подменяет Drive read результат для второго открытия выбранного backup. Реальные Drive и Apps Script API не вызываются.

### Сценарии

- Backup unavailable after YES: повторное открытие выбранного файла завершается ошибкой; операция fail-closed.
- Backup changed after YES: повторное открытие возвращает тот же file ID/name/Script ID, но другой payload SHA-256; `di3AssertRollbackBackupUnchanged_` останавливает rollback до updateContent.

Для обоих сценариев проверяется:
- выбранный backup читается дважды;
- `projects.updateContent` не вызывается;
- ScriptLock освобождается, в том числе при исключении из post-confirmation backup recheck.

Harness test commit: `78df82edbf5047c654d346927f3b5c1397b6e071`.

GitHub Actions на exact commit:
- [GitHub branch selector checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865987719): `PASS rollback fails closed if selected backup changes after YES and before updateContent`; `PASS rollback fails closed if selected backup becomes unavailable after YES`; `103 GitHub deployment-manager tests passed.`
- [Apps Script quality gates — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865986158).
- [Release pipeline checks — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865986366).
- [Package Dots Inventory v4 — PASS](https://github.com/brusvv/dots_inventory-/actions/runs/46865986157).

Статус RT-12: **AUTOMATED HARNESS PASS**. Live runtime acceptance остаётся OPEN. Тест не менял реальные Drive backups или Apps Script project.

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

### RT-02 — backup create + read-back

**Результат 2026-12-02: PASS.** Backup `1aA5y7werVsxnJVtF-R43SZakp3Lhg02H` создан и повторно прочитан; UI сообщил `backup VERIFIED`. 81 файл, 1,860,912 байт, `appsscript.json` включён; SHA-256 `619557c0a1bcd675110bcc06db12d8c0568939112da2c7f5b7d80d1f8445c891`. Внутренний backup timing: 3.615 s; Apps Script execution: 10.616 s. Независимый before/after project fingerprint в логе не представлен.

### RT-03 — Preview и NO

**Результат 2026-12-02: PASS по подтверждённому оператором сценарию отмены; доказательства write-call представлены косвенно.** Самостоятельный Preview завершился без `projects.updateContent`: 81 target files, 0 added/changed, 50 unchanged, 30 локальных `SERVER_JS` сохранено, 1 non-server file сохранён, 0 deletions. Затем оператор запустил `di3InstallLatestGitHubReleaseFromMenu` и отменил подтверждение. Присланный execution завершился за 14.065 s; видны preview (5.269 s), backup create/self-verify (3.591 s) и backup reopen/verify (1.147 s), но нет стадий lock/final read/`projects.updateContent` и нет отдельной машинной строки `CANCELLED`. Backup до отмены создан — ожидаемое поведение. Для строгого аудита отсутствие write подтверждено отсутствием write-stage в присланном журнале, но не отдельным счётчиком API-вызовов.

### RT-04 — confirmed install: новый и существующий файл

**Результат 2026-12-02: PASS WITH EVIDENCE CAVEAT.** Первый прогон изменил `47_DI3_GitHubInstallLifecycleProbe.gs` с `D09-PROBE-V2` на `D09-PROBE-V3`; итог `INSTALLED_AND_VERIFIED`, `write_performed:true`, `file_count:81`. Второй прогон добавил новый `48_DI3_GitHubInstallNewFileProbe.gs`; Preview показал 1 new, 0 changed, а установка завершилась `INSTALLED_AND_VERIFIED`, `write_performed:true`, `file_count:82`. Оператор подтвердил создание и успешный запуск функции без ошибки; точный возвращаемый объект не приложен. Независимая проверка отсутствия побочных изменений остаётся открытой.

### RT-05 — rollback

**Результат 2026-12-02: PASS — `ROLLED_BACK_AND_VERIFIED`.** Код Apps Script восстановлен из backup; итоговый набор повторно прочитан и fingerprint сверён. Оператор подтвердил: 81 файл, текущий `appsscript.json` сохранён, новая probe `48_DI3_GitHubInstallNewFileProbe.gs` удалена. Таблица и deployments не затронуты. Независимая сверка triggers и немаркерных Script Properties с baseline остаётся открытой.

## 4. P1 — защитные сценарии

Каждый сценарий проводить на отдельном disposable baseline либо после восстановления проверенного backup.

| ID | Проверка | Действие | Ожидаемый результат |
|---|---|---|---|
| RT-06 | Project changed after Preview | Изменить тестовый source до YES | Installer прекращает работу по fingerprint mismatch; updateContent не вызывается |

**RT-06: PASS.** Полный execution log подтвердил отказ с сообщением «Установка отменена: Apps Script проект изменился после подтверждения резервной копии. Повтори preview и подтверждение». Финальное чтение проекта выявило fingerprint mismatch; стадии compatibility/branch checks и `projects.updateContent` отсутствовали. Тестовый комментарий впоследствии удалён оператором.

| RT-07 | Branch HEAD moved | Продвинуть тестовую ветку после Preview, до install | Installer блокирует запись по HEAD mismatch; не устанавливает устаревший Preview |

**RT-07: PASS.** Полный текст runtime-ошибки содержит Preview commit `a6e500021a708961d97a32e90ab9def564c96bb2`, текущий HEAD `89b2625696052af8046d84f6ddd904873140208c` и явное подтверждение, что установка не выполнялась. Защитный сценарий успешно пройден.
| RT-08 | Lock contention | Удерживать ScriptLock в контролируемой второй сессии | `LOCK_NOT_ACQUIRED`, `write_performed:false`; после holder lock доступен |

**RT-08: PASS.** Контролируемый holder удерживал `LockService.getScriptLock()` во время подтверждения установки. Установщик вывел уведомление «Другой процесс установки уже выполняется. Запись исходников не производилась. Повтори preview после его завершения». Лог: `lock_wait: 1077 ms`, `status: LOCK_NOT_ACQUIRED`, `write_performed:false`, `total_before_exit:30150 ms`. Стадии `projects.updateContent` нет. Отдельный post-holder availability probe log не представлен. `finally` release подтверждается source review и regression tests, но отдельное runtime подтверждение остаётся evidence caveat.
| RT-09 | API write failure | На тестовом проекте вызвать контролируемый отказ до изменения удалённого project content либо использовать fault-injection harness | Нет ложного success; если результат неоднозначен — статус uncertain, никаких blind retry |
| RT-10 | Post-write read-back unavailable/mismatch | Использовать изолированный fault-injection harness или специально контролируемую тестовую среду | Отдельный статус verification unavailable/mismatch; backup link сохранён; автоматического retry/rollback нет |
| RT-11 | Unmanaged file preservation | Добавить локальный unmanaged `SERVER_JS` и non-server file | Preview/install сохраняют их; никаких автоматических удалений |
| RT-12 | Backup changed/unavailable before rollback write | Изменить/переместить тестовый backup после выбора, до подтверждения | Rollback повторно проверяет backup и прекращает операцию без updateContent |

### RT-07 — контролируемое продвижение HEAD

**Результат 2026-12-02: PASS.** Preview был закреплён за commit `a6e500021a708961d97a32e90ab9def564c96bb2`. После его открытия HEAD ветки был продвинут двумя документационными коммитами; актуальный HEAD на момент подтверждения — `89b2625696052af8046d84f6ddd904873140208c`. Оператор подтвердил установку и получил точное сообщение о несовпадении проверенного commit и текущего HEAD. Сообщение явно указывает: «Установка не выполнялась». Следовательно, устаревший Preview был отклонён до записи. Изменялись только документы smoke-test; Apps Script source, `main`, `dev` и production не затрагивались.

Для RT-09/RT-10 предпочтителен mock/fault-injection harness. Не провоцировать сетевую неопределённость на живом проекте, если невозможно однозначно определить, применился ли write.

## 5. P2 — интерфейс, retention и производительность

- [ ] Проверить реальные menu/dialog labels, последовательность действий, NO/cancel и сообщения об ошибках.
- [ ] Проверить non-blocking success toast и наличие `DI3_INSTALL_SUCCESS` в логах.
- [ ] На отдельной тестовой backup-папке проверить keep_last, равные timestamps, manual/rollback-protection backups, corrupt/unknown metadata и Drive trash errors.
- [ ] Снять повторяемые timings для update check, Preview, backup, confirmation wait, final read, `projects.updateContent`, post-write read-back и retention.
- [ ] После RT-12 провести отдельный Performance Audit Updater: повторяемые замеры, разложение сетевых/Drive/API/CPU затрат, поиск безопасных оптимизаций; не менять код до фиксации baseline и не ослаблять проверки целостности, backup, fingerprint/HEAD guards или post-write verification.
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

- Перед RT-07 branch HEAD: `a6e500021a708961d97a32e90ab9def564c96bb2`.
- Последний source audit не выявил критического дефекта, требующего остановки ветки.
- CI для предыдущего проверенного HEAD: Apps Script quality gates, GitHub branch selector checks, installation package и release pipeline — PASS.
- Runtime acceptance: RT-01…RT-08 пройдены с указанными evidence caveats; RT-09…RT-12 имеют AUTOMATED HARNESS PASS, но live runtime acceptance OPEN. После RT-12 запланирован отдельный Performance Audit Updater; до него оптимизационные изменения не вносить.

## 8. Критерий закрытия

Runtime acceptance можно закрыть только после PASS всех обязательных P0 сценариев и применимых P1 проверок, с сохранёнными доказательствами. Непройденный или неоднозначный сценарий остаётся FAIL/OPEN; отсутствие среды или опубликованного release — BLOCKED, а не PASS. CI не заменяет live runtime evidence.
