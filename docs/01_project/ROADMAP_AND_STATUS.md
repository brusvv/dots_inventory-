# Актуальное состояние проекта — 28.11.2026

> Этот блок является единственной актуальной сводкой. Более ранние записи ниже — исторический журнал; их статусы и HEAD не должны переопределять этот блок.

## GitHub updater — итоговый source-аудит 29.11.2026

- Проверенная ветка: `feature/github-preview-releases`.
- Проверенный source/test HEAD: `d90f88c324b68e96844556868af61d2b9b5b3b37`.
- CI на этом exact commit: [Release pipeline checks](https://github.com/brusvv/dots_inventory-/actions/runs/46291346460) — PASS; [installation package](https://github.com/brusvv/dots_inventory-/actions/runs/46291346462) — PASS.
- Это source/Node CI и статический аудит. D-03–D-07 live Apps Script / Drive runtime acceptance остаётся OPEN; CI не закрывает runtime.
- Source audit охватил startup, branch selector/resolution, Git tree preflight, release manifest, update check, preview, confirmed install, backup/retention, rollback, menu wiring и lifecycle probe. Критических дефектов, требующих остановить ветку, не выявлено.

### Подтверждённое поведение

- Startup entry point read-only; проверяет привязку к Spreadsheet и наличие updater функций. Не является bootstrap/первой установкой.
- Branch selector проверяет безопасное имя, получает список веток с пагинацией, сохраняет выбранную ветку и commit; перед Preview/Install разрешает текущий HEAD заново.
- Branch source загружается по immutable commit SHA; Git tree проверяется на truncation, допустимые корневые .gs, обычные blob entries, уникальность имён, размеры и лимиты. Загруженные исходники сверяются с Git blob SHA-1 и SHA-256.
- Preview сохраняет фактический appsscript.json, non-SERVER_JS файлы и локальные unmanaged SERVER_JS; не планирует удалений и не вызывает projects.updateContent.
- Installer повторно сверяет полный fingerprint после Preview, после backup и непосредственно перед записью; для branch channel проверяет HEAD ещё раз.
- Backup перед install повторно открывается из Drive и сверяется по Script ID, payload/file hashes, метаданным, имени и папке.
- NO/cancel не вызывает updateContent. Installer и rollback используют общий ScriptLock; lock contention возвращает LOCK_NOT_ACQUIRED без записи.
- После записи выполняется read-back и полный fingerprint compare. Неопределённый результат API, недоступный read-back и несовпадение файлов получают отдельные статусы; автоматический retry/rollback не выполняется.
- Rollback повторно читает выбранный backup после YES, проверяет его неизменность, сохраняет текущий appsscript.json, создаёт защитный backup текущего состояния и проверяет итоговый набор файлов.
- Установщик не запускает deployment, setup, миграции схемы, FIFO rebuild или операции с данными таблицы.

### GitHub Branch Selector — уточнения аудита

- Выбор ветки — это сохранённый источник обновления, а не отдельный release channel: если он задан, updater использует ветку вместо Stable/Preview до явного сброса выбора.
- Список веток загружается с пагинацией; небезопасные имена отбрасываются, выбранное имя повторно валидируется.
- При выборе сохраняются branch name и commit SHA; при последующей проверке/Preview HEAD разрешается заново, исходники привязываются к immutable commit SHA, а перед записью HEAD проверяется ещё раз.
- Если ветка продвинулась после Preview или изменился сохранённый выбор, запись блокируется. Проверка/Preview обновляет сохранённый `DI3_GITHUB_SELECTED_COMMIT` на текущий HEAD; это изменение Script Properties, хотя содержимое Apps Script и таблицы остаётся read-only.
- Ветка должна содержать согласованный updater-набор и не более 200 допустимых корневых `.gs` файлов; проверяются Git tree, blob SHA-1, размер и SHA-256.
- Наблюдение: при выборе ветки из Preview сохраняются unmanaged локальные `SERVER_JS`, отсутствующие в manifest. Это безопасно для локальных дополнений, но устаревшие модули продукта могут пережить обновление. Нужен явный реестр управляемых файлов и отдельное подтверждение удаления; автоматическое удаление не вводить.

### Риски и улучшения, добавленные в backlog

1. **UPD-01 — Retention integrity gate (P1).** Перед перемещением старого INSTALL_SUCCESS backup в корзину повторно прочитать его содержимое и проверить envelope checksum, Script ID, payload SHA-256 и per-file hashes. При любой ошибке — оставить файл нетронутым, записать его в protected/errors и не удалять. Добавить тесты на подменённый payload, description и повреждённый backup.
2. **UPD-02 — Backup creation concurrency (P2).** Снизить число лишних INSTALL_PENDING / ROLLBACK_PROTECTION backup при параллельных подтверждениях. Не держать ScriptLock во время UI-диалога. Рассмотреть короткую сериализацию/дедупликацию создания backup и повторную проверку актуальности перед подтверждением; запись по-прежнему защищать общим lock и fingerprint guard.
3. **UPD-03 — Uncertain-write recovery runbook (P1).** Документировать read-only диагностику после UPDATE_RESULT_UNCERTAIN / POST_WRITE_VERIFICATION_UNAVAILABLE / POST_WRITE_VERIFICATION_FAILED и rollback-эквивалентов: сравнить фактический fingerprint с baseline и ожидаемым target; определить exact-target / exact-baseline / unknown-or-partial; запретить повторный install до классификации; восстановление из pre-operation backup выполнять только после отдельного YES.
4. **UPD-04 — Runtime acceptance evidence (P0 release gate).** На disposable Apps Script project пройти D-03/D-04/D-05/D-06: source inspection, Drive backup/read-back, Preview, NO, YES/install/read-back, ветка moved между Preview и YES, lock contention, rollback, отказ API и восстановление после неопределённого результата. Сохранить execution IDs, before/after fingerprints, backup IDs и timestamps; не использовать production RC8.
5. **UPD-05 — Runtime retention acceptance (P2).** Проверить реальное поведение retention на тестовой папке: keep_last, равные timestamps, повреждённые/неизвестные metadata, manual и rollback backup protection, ошибки Drive setTrashed. До проверки не менять retention policy и не выполнять ручную очистку.
6. **UPD-06 — Managed source-file lifecycle (P2).** Разделить управляемые продуктовые `SERVER_JS` и пользовательские unmanaged modules. Preview должен показывать устаревшие управляемые файлы, отсутствующие в новом manifest, отдельным списком; удаление — только после явного подтверждения. До появления надёжного реестра ничего автоматически не удалять.
7. **UPD-07 — Branch selection / Preview state (P2).** Разделить постоянный выбранный branch и временный commit конкретного Preview. Не перезаписывать `DI3_GITHUB_SELECTED_COMMIT` в read-only check/Preview; хранить resolved commit в объекте Preview, а перед Install сверять текущий выбор и HEAD. Сброс/смена ветки должны однозначно инвалидировать старый Preview.

### Текущие runtime свидетельства и границы

- N11-A installer lock contention: controlled holder overlap и структурированный LOCK_NOT_ACQUIRED / write_performed:false — подтверждены; независимая before/after fingerprint сверка и финальная очистка ещё не закрыты.
- N11-B rollback lock contention: controlled holder overlap и LOCK_NOT_ACQUIRED / write_performed:false — подтверждены; fingerprint сверка и финальная очистка ещё не закрыты.
- N11-C post-holder lock availability — PASS. Это не заменяет проверку собственных finally путей installer/rollback в runtime; они пока подтверждены regression tests.
- Итог N11: PARTIAL / NOT CLOSED. Не удалять временный helper до завершения fingerprint/cleanup evidence.
- PR #7 остаётся Draft; PR #10 остаётся Draft до runtime acceptance. Не выполнять merge, tag/release, Preview/Stable publication или production update без отдельного разрешения.

## GitHub / Release Pipeline

- Ветка: `feature/github-preview-releases`.
- Текущий branch HEAD может продвигаться документационными коммитами; проверяй его по [ветке GitHub](https://github.com/brusvv/dots_inventory-/tree/feature/github-preview-releases). Последний проверенный source/test commit указан ниже.
- Последний проверенный source/test commit: `05d0fafe634f7bb7086faa2c46df0082468bf085`.
- На source/test commit `05d0fafe` все три проверки прошли:
  - [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086131557) — PASS; GitHub Deployment Manager **57/57**.
  - [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46086131571) — PASS; snapshot auditor **8/8**.
  - [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086131632) — PASS.
- Последний source/test diff включает повторную проверку выбранного rollback backup после YES и fail-closed тест при исчезновении backup до записи.
- R0 probe теперь включает manifest/scopes, полный fingerprint, trigger/deployment inventory, Script Properties key names only, и проверку backup metadata/folder membership. OAuth API redirects отключены; probe tests 8/8.
- Документационный HEAD `e75ecf81` прошёл все три workflow: [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086182306), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46086182316), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086182302) — PASS. Следующий roadmap-only commit `bf25734` также прошёл [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086216437) и [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086216446). Последний проверенный HEAD `4aae90b` прошёл все три workflow: [Release Pipeline](https://github.com/brusvv/dots_inventory-/actions/runs/46086254111), [Apps Script quality gates](https://github.com/brusvv/dots_inventory-/actions/runs/46086254057), [Package build](https://github.com/brusvv/dots_inventory-/actions/runs/46086254100) — PASS; snapshot auditor 8/8.
- D-03–D-06: source review/regression coverage выполнены; live Apps Script / Drive runtime acceptance не выполнена и остаётся отдельным этапом.
- PR #7 остаётся Draft; merge, tags, Preview/Stable publication и production update не выполнялись.

## Приоритеты и ограничения

1. Завершать безопасный source-side аудит и поддерживать CI/docs в согласованном состоянии.
2. Получить read-only R0 evidence: точные расхождения source snapshot, manifest/scopes, deployments, trigger handlers, Script Properties key names/presence, project fingerprint и backup metadata. Секретные значения Script Properties не извлекать. Вставка/удаление временного probe-файла — отдельная запись исходников и требует отдельного подтверждения.
3. Затем — согласованная runtime-приёмка D-03–D-07 и функциональных направлений только на disposable project/workbook.
4. Supply Workspace, Dashboard, FIFO/returns и Finance остаются source-ready/partially accepted в соответствии с исполняемым чек-листом; runtime evidence не подменять CI.

**N-02 runtime fault-injection явно отложен владельцем. Не запускать, не добавлять в текущую очередь исполнения и не трактовать как текущий блокер до отдельного возобновления.**

Production RC8 и рабочую таблицу не использовать как тестовый полигон. Не выполнять Clean Start, schema migration, restore, FIFO rebuild/replay, складские операции, заказы/возвраты, release publication, PR merge или production deployment без отдельного явного разрешения.

Исполняемый чек-лист: [RC9_WORK_PLAN_CHECKLIST.md](RC9_WORK_PLAN_CHECKLIST.md).

---

# Обновление аудита Release Pipeline — 28.11.2026

> Эта запись новее предыдущего сводного статуса и отражает аудит после redirect hardening.

## Изменения и CI

- Текущий code/test commit: `1e5fa4181f106ba31560aa2578248599424abd4a`.
- Последние source commits:
  - `27303245f28af9e173dc76630b1b960f198cac9a` — отключены автоматические redirects для авторизованного `projects.getContent`.
  - `fd2f04e858128d1e7cb2250b14199ff3ca061a14` — отключены автоматические redirects для авторизованного `projects.updateContent`.
  - `1e5fa4181f106ba31560aa2578248599424abd4a` — добавлены два теста, подтверждающие fail-closed поведение обоих Apps Script API вызовов.
- GitHub Actions для commit `1e5fa418...`:
  - [Release pipeline checks #46082609384](https://github.com/brusvv/dots_inventory-/actions/runs/46082609384) — SUCCESS.
  - [Apps Script quality gates #46082609396](https://github.com/brusvv/dots_inventory-/actions/runs/46082609396) — SUCCESS.
  - [Package build #46082609330](https://github.com/brusvv/dots_inventory-/actions/runs/46082609330) — SUCCESS.
  - GitHub Deployment Manager runner: **40/40 tests passed**.
  - Syntax validation, release manifest contract, Stable/Preview tag policy, snapshot auditor and all existing regression suites passed.
- Это source/Node CI. Он не подтверждает runtime acceptance Apps Script, Drive или Google Sheets.

## Результат статического аудита installer / rollback

Подтверждено чтением исходников и существующими regression tests:

- Preview сохраняет фактический `appsscript.json`, non-`SERVER_JS` файлы и unmanaged local `SERVER_JS` модули; удалений не планирует.
- API имена `SERVER_JS` нормализуются с учётом суффикса `.gs`; новые файлы проверяются на конфликт с файлами другого типа.
- Источники проверяются по SHA-256 и размеру; дубликаты release names, неполные файлы, tampered source и лишние downloads блокируются.
- Fingerprint включает имя, тип и source каждого файла и сортирует набор детерминированно.
- Confirmed installer повторно сверяет fingerprint после preview, после создания backup и непосредственно перед записью.
- NO/cancel не вызывает `projects.updateContent`; verified backup остаётся в Drive.
- Неопределённый ответ update не вызывает автоматический retry; read-back unavailable и read-back mismatch имеют отдельные статусы.
- Rollback проверяет backup envelope, file hashes, Script ID, Drive folder/metadata; сохраняет текущий target manifest и проверяет полный результат записи.

## Оставшиеся пробелы аудита

- Добавить fault-injection tests для UI cancel/YES, uncertain update response и post-write read-back unavailable/mismatch.
- Проверить cross-type / case-normalized duplicate project identities во всех backup/preview/fingerprint путях.
- Продолжить проверку rollback boundary и поведения при изменении Drive backup metadata между выбором и записью.
- После закрытия source audit отдельно выполнить D-03–D-07 runtime acceptance на disposable Apps Script project; production и RC8 не использовать.

**N-02 runtime fault-injection остаётся отложенным по просьбе владельца.** Не запускать без отдельного возобновления.

Полный чек-лист и доказательства: [RC9_WORK_PLAN_CHECKLIST.md](RC9_WORK_PLAN_CHECKLIST.md).

---

# Актуальное обновление плана — 28.11.2026

> Этот блок — самая свежая запись и имеет приоритет над более ранними статусами ниже. Полный исполняемый чек-лист вынесен в [RC9_WORK_PLAN_CHECKLIST.md](RC9_WORK_PLAN_CHECKLIST.md).

## Текущая точка GitHub

- Рабочая ветка: `feature/github-preview-releases`.
- HEAD на момент обновления: `1e453927f60f6c4d3d8eb43fd8929f5496f248f6`.
- Последние два коммита:
  - `ad74660af06677fd3761e39e6d5135c7d8e73d57` — защита GitHub API и signed asset downloads от небезопасных redirect chains.
  - `1e453927f60f6c4d3d8eb43fd8929f5496f248f6` — regression tests на fail-closed redirect handling.
- Изменения только в исходниках updater и его Node test runner; live Apps Script, Google Sheets и Drive не затрагивались.
- После этих двух коммитов CI ещё не подтверждён: доступные проверки статуса не вернули workflow result. Не считать новые тесты прошедшими до появления результата GitHub Actions.
- PR #7 остаётся Draft и не объединён. Preview/Stable release, tags и production update не выполнялись.

## Что изменилось в плане

1. **N-02 runtime fault-injection отложен по просьбе владельца.** Не запускать сейчас; вернуться к нему после остальных доступных source-side работ.
2. Продолжается статический аудит GitHub Release Pipeline: installer preview, полный набор файлов, preservation unmanaged files, отмена установки, uncertain update response, post-write verification и rollback.
3. Security fix redirect handling уже внесён в ветку; остаётся подтвердить CI и продолжить аудит смежных границ.
4. Следующий безопасный приоритет — закончить source audit и checklist/CI, затем подготовить read-only R0 evidence. Runtime/write acceptance остаётся отдельным согласуемым этапом.

## Актуальные статусы направлений

| Направление | Текущий статус | Следующее доказательство |
|---|---|---|
| R0 — Dots beta 4 inventory | PARTIAL | manifest/scopes, deployments, Script Properties (только имена/наличие), полный fingerprint и backup metadata |
| N-03 — clean final schema v4 | Runtime pending | изолированный clean install, повторный запуск, interruption/recovery; destructive шаги только после отдельного подтверждения |
| N-02 — FIFO recovery | DEFERRED BY USER | fault injection и retry/quarantine lifecycle; не запускать до возобновления |
| Supply Workspace / UX | Partially accepted | оставшийся сценарий identity товара, UX-07–10 отказ через NO, статусы и полный lifecycle |
| W — Warehouse Dashboard | Geometry PASS; visual/data acceptance pending | подтвердить диаграмму и W-1–W-10 в живой таблице |
| F-01 — возвраты | Source ready; runtime pending | отправка A → другая складская операция → возврат A |
| F-02 — исторические продажи | Source ready; runtime pending | business date, FIFO chronology, PeriodGuard и миграция только в disposable copy |
| F-03–F-10, F-13–F-20 | Source status varies; runtime pending | см. отдельные пункты чек-листа; не считать source hardening runtime acceptance |
| Commission / Finance | Source ready; runtime pending | BUYER/SELLER cases, финансовая сверка и Finance Dashboard |
| Backup / Restore / Lock | Source implemented; runtime pending | Drive read-back, Restore-as-new, параллельные сессии, lock/fault tests |
| D-01–D-06 updater | Source implemented; runtime pending | isolated Apps Script project: inspect, backup, preview, confirm install, verify, rollback |
| D-07 release runtime acceptance | BLOCKED / NOT RUN | отдельный disposable Apps Script project + disposable workbook |
| D-08 browser bootstrap | Separate PR / runtime pending | отдельная проверка первоначальной установки; не смешивать с D-07 |
| Historical supplies import | NOT STARTED | закрыть недостающие источники/сверку, подготовить preview; не писать в склад напрямую |

## Правила выполнения

- Production RC8 и рабочая таблица не являются тестовым полигоном; тесты выполнять только на согласованной disposable/test copy.
- Read-only проверки можно готовить и анализировать без отдельного разрешения, если они действительно не меняют проект или данные.
- Clean Start, миграции, FIFO rebuild/replay, restore, приёмка поставок, заказы, ручные IN/OUT и любые операции записи требуют отдельного явного подтверждения.
- Отмена D-05 установки оставляет только созданный source backup; проект не меняется. При `UPDATE_RESULT_UNCERTAIN` не повторять установку до read-only проверки текущего проекта.
- Source/Node CI не является доказательством работы Apps Script runtime или Google Drive.
- Не объединять PR, не создавать tags/releases, не публиковать Preview/Stable и не обновлять production без отдельного разрешения.

---

# Актуальный сводный план проекта и приёмки — 28.11.2026

> Этот раздел — текущая точка отсчёта и имеет приоритет над датированными историческими записями ниже. Старые разделы сохранены как журнал решений и промежуточных результатов; их статусы не следует трактовать как актуальные без сверки с этим блоком.

## 1. Текущая точка GitHub

- Рабочая ветка: `feature/github-preview-releases`.
- План обновлён непосредственно в рабочей ветке; точный актуальный HEAD следует смотреть в GitHub, поскольку последующие правки самого плана создают новые documentation commits.
- Последний проверенный code/package HEAD: `f4b294eae28da6fdb8c1718ee032c938415cbaf6`.
- PR #7 — [D-02: Stable and feature-branch Preview release channels](https://github.com/brusvv/dots_inventory-/pull/7), Draft, открыт, не объединён; base: `feature/github-runtime-acceptance`.
- PR #8 — [D-08: Browser-only GitHub first-install bootstrap](https://github.com/brusvv/dots_inventory-/pull/8) — отдельная работа по первоначальной загрузке через браузер; не считать частью уже принятого D-07.
- PR #1 — N-03 clean final schema baseline; остаётся отдельным незавершённым review/merge item. PR #2–#6 формируют предшествующую цепочку release/runtime acceptance. PR #9 закрыт по просьбе автора и не является активной веткой работы.
- Не создано ни одного release tag или опубликованного GitHub Release. PR #7 не объединён. Stable/Preview runtime flow ещё не запускался.

## 1.1 R0 — предварительная инвентаризация Dots beta 4 — 28.11.2026

### Что подтверждено по журналу первоначальной загрузки

- Spreadsheet: `Dots beta 4`; Spreadsheet ID зафиксирован в протоколе владельца.
- Bound Apps Script Script ID отдельный; ID зафиксирован в протоколе владельца.
- Первоначальный Browser Bootstrap сообщил `INSTALLED_AND_VERIFIED`: 47/47 source modules, manifest и Bootstrap сохранены, исходный source backup создан и прочитан обратно.
- Backup: `DotsInventory_AppsScript_Source_20261126231507_BOOTSTRAP.json`.
- В журнале указано `Europe/Moscow`.
- Clean Start, schema migration, FIFO rebuild и складские операции не запускались.
- Это подтверждает первоначальную загрузку исходников на тот момент, но не подтверждает актуальность установленного кода, runtime-схему или готовность N-03.

### Сопоставление установленного снимка и последнего проверенного кода

- Bootstrap был закреплён на commit `39ae1b1af9753a31ab3c92175d5fe6d33ef92f16`.
- Последний проверенный code/package HEAD: `f4b294eae28da6fdb8c1718ee032c938415cbaf6`.
- GitHub compare показывает diverged history (45 commits ahead / 26 behind); это не линейное обновление.
- Подтверждены содержательные различия в `11_DI3_SupplyDomain.gs`, `19_DI3_WarehouseViews.gs`, `43_DI3_GitHubDeploymentManager.gs`, `44_DI3_GitHubInstallPreview.gs` и `45_DI3_GitHubConfirmedInstaller.gs`. В частности, последний проверенный код содержит дополнительные fail-closed compatibility gates по версии updater, схеме и timezone, которых нет в первоначальном Bootstrap-снимке.
- `00_DI3_AppConfig.gs` совпадает между этими снимками и содержит `Europe/Moscow`.

### Полученный read-only runtime отчёт — 27.11.2026

Пользователь запустил `di3RunInstallationDryRun()` и `di3RunInstallationDiagnostics()` в Dots beta 4. В Execution log получены полные JSON-результаты.

**Dry Run: READY**
- `read_only: true`; 27 системных таблиц проверены, 40 вкладок книги проверены, неожиданных заполненных вкладок нет.
- Schema v4 = target v4; путь `CLEAN_FINAL_BASELINE`; baseline migration `COMPLETED`; других миграций и `planned_changes` нет.
- Config / Script runtime / Spreadsheet timezone совпадают: `Europe/Moscow`.
- Issues и warnings пустые.

**Installation Diagnostics: ERROR, 16/17 checks passed**
- Все проверки схем, листов, schema journal, настроек, Money/FIFO, версии приложения, складских операций, карантина, OperationAttempts, FIFO integrity, timezone, PeriodGuard, последнего FIFO run, triggers и frozen panes прошли.
- Подтверждено: 65 товаров, 37 FIFO lots, 0 unknown-cost lots, 0 pending stock operations; последний FIFO run #11 — COMMITTED; ledger cursor = 37.
- Единственный failed check: `Компактные размеры листов`; «Склад» имеет 106×15, расчёт диагностики — 99×15, разница 7 строк.

### Разбор единственного failed check

В исходниках Dashboard резервирование строк диаграммы рассчитывается как `chartRows = Math.ceil(chartHeight / 21) + 2`; при высоте 480 px это 25 строк. Затем Dashboard вызывает `di3CompactSheet_(sheet, chartRow + chartRows, ...)`. Диагностика же ранее оценивала область любой диаграммы как `anchorRow + 18`. Это несогласованные алгоритмы: при 480 px оценка недосчитывает 7 строк — ровно разницу в runtime отчёте.

Та же логика размещения диаграммы присутствует в Bootstrap commit `39ae1b1...`, поэтому расхождение релевантно установленному снимку. Наиболее вероятно, что 7 строк зарезервированы под Dashboard chart, а не являются случайным избытком. Однако фактические anchor row и chart height из живого листа ещё не залогированы — до этой проверки строки не удалять.

Исправление внесено в source branch `feature/github-preview-releases`: диагностика теперь получает chart height через `EmbeddedChart.getOptions().get("height")` и использует ту же формулу, что Dashboard; добавлены два regression tests. Последний source CI прошёл: [Release Pipeline #46076200060](https://github.com/brusvv/dots_inventory-/actions/runs/46076200060), [Package build #46076200071](https://github.com/brusvv/dots_inventory-/actions/runs/46076200071). Warehouse Dashboard — 11/11, все восемь регрессионных suites — 189/189. Это исправление находится только в GitHub source branch и не установлено в Dots beta 4.

### Подтверждение геометрии диаграммы в живой таблице — 28.11.2026

Пользователь выполнил read-only snapshot диаграммы на листе «Склад». Получено:
- `last_row = 78`, `max_rows = 106`, `max_columns = 15`.
- Одна диаграмма; anchor row = 81, anchor column = 1; height = 480 px, width = 1120 px.
- Источник диаграммы: `N1:O21`; вспомогательные подписи и значения скрыты.
- В `N1:O21` — заголовок и 20 строк товарных значений.

Расчёт фактического резерва: `Math.ceil(480 / 21) + 2 = 25` строк; `anchor_row 81 + 25 = 106`. Следовательно, физическая сетка 106 строк корректна и полностью соответствует резерву диаграммы. Разница 7 строк в первоначальной диагностике — ложноположительный результат старого расчёта `anchorRow + 18`, а не лишние строки.

**Результат проверки grid sizing: PASS по фактической геометрии.** Не удалять строки 100–106. Исправленный расчёт уже находится в source branch и покрыт тестами; установленный в Dots beta 4 код пока не обновлялся.

**Статус R0: PARTIAL.** Runtime Dry Run, основные проверки Installation Diagnostics и геометрия Dashboard подтверждены. Grid sizing принят как PASS по фактической геометрии; единственный первоначальный ERROR классифицирован как ложноположительный результат старого расчёта. Осталось проверить `appsscript.json`, OAuth scopes, deployments, Script Properties, project file fingerprint и Drive backup metadata/content. Исправленный source-код диагностики не установлен в Dots beta 4; live workbook не изменялся.


### Проверка Backup и fingerprint установленного Apps Script — 28.11.2026

Пользователь запустил read-only аудит через Apps Script API и Google Drive.

**Bootstrap backup подтверждён:**
- В Drive найден ровно один файл `DotsInventory_AppsScript_Source_20261126231507_BOOTSTRAP.json`, размер 30 496 bytes.
- JSON читается; payload SHA-256 и SHA-256/размеры обоих вложенных файлов совпали.
- Script ID и Spreadsheet ID совпадают с целевым тестовым проектом.
- Drive description содержит `DI3_APPS_SCRIPT_SOURCE_BACKUP_V1`, status `VERIFIED`.
- Важно: backup содержит только pre-install `appsscript.json` и `DI3_GitHubBootstrap`, а не 47 установленных модулей и не Script Properties.

**Состав Apps Script проекта:**
- Всего 58 файлов, включая manifest; 56 SERVER_JS с учётом Bootstrap.
- 47 ожидаемых штатных модулей найдены.
- 9 дополнительных файлов пользователь попросил исключить из текущего аудита; не анализировать и не удалять без отдельного запроса.
- Runtime fingerprint всего проекта: `db44788e59b6186595a123b6b623b9cdc2de621e178cff58b202b076584b87d8`. Он включает дополнительные файлы и не является fingerprint только 47 модулей.

**Сверка 47 модулей с Bootstrap commit `39ae1b1af9753a31ab3c92175d5fe6d33ef92f16`:**
- 44/47 модулей совпали побайтно по Git blob SHA-1 и размеру.
- Три различия: `11_DI3_SupplyDomain`, `19_DI3_WarehouseViews`, `35_DI3_HistoricalSupplyTests`.
- Missing = 0; GitHub download errors = 0.
- Предварительные фрагменты показывают в SupplyDomain дополнительную очистку validations перед восстановлением дат, а в HistoricalSupplyTests — дополнительную проверку вызова locked worker ровно один раз. Но полный diff пока не получен: последний присланный журнал снова содержит label `DI3_THREE_FILE_DIFF_SUMMARY`, а не `DI3_MISMATCH_DETAILS`. Поэтому эти изменения не классифицировать как окончательно принятые и не перезаписывать.
- `19_DI3_WarehouseViews` требует отдельного полного сравнения; по одному совпадающему префиксу безопасность изменения не определяется.

**Повторяемая проверка добавлена в GitHub:**
- `runtime/probes/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs` — read-only экспорт компактного runtime snapshot: имена, Git blob SHA-1, размеры, метаданные и проверки backup; исходный код и секреты не экспортируются.
- `tools/audit_apps_script_snapshot.js` — локальное сравнение runtime snapshot с checkout `src/apps_script`; дополнительные файлы отображаются как `extra_ignored`, не ломая сравнение.
- `tools/tests/audit_apps_script_snapshot.test.js` — 6 unit tests: Git blob SHA-1, exact match, ignored extras, missing modules, content/size mismatch, invalid backup и format handling.
- `docs/INSTALLED_APPS_SCRIPT_AUDIT.md` — инструкция по запуску.
- Tests включены в Apps Script quality gates и Release pipeline checks. Installation package workflow исправлен для копирования вложенной папки `tools/tests`.

CI на commit `ce1a0b86ea791e2b70296990a6c0c37c41665688`:
- Apps Script quality gates #46080600097 — SUCCESS; snapshot auditor 6/6, syntax 55 .gs files, regression suites прошли.
- Release pipeline checks #46080600138 — SUCCESS.
- Package build #46080600028 — SUCCESS.
- CI проверяет сам audit tool, но не имеет доступа к приватному live Apps Script проекту; runtime snapshot нужно экспортировать отдельно.

**Следующий шаг:** добавить временный probe из `runtime/probes/DI3_APPS_SCRIPT_SOURCE_AUDIT_PROBE.gs` в тестовый bound project, запустить `di3AuditExportRuntimeSourceSnapshot()`, сохранить JSON из Execution log локально и выполнить `node tools/audit_apps_script_snapshot.js --snapshot runtime-snapshot.json` из checkout этой ветки. Затем отдельно получить корректный `DI3_MISMATCH_DETAILS` для трёх отличающихся модулей. Никаких установок, восстановлений или изменений данных не выполнять.

### Следующее безопасное действие в Dots beta 4

В Apps Script editor получить оба отчёта без записи в бизнес-таблицы. Чтобы вернуть значения в Execution log, временно добавить helper в тестовый проект, запустить и затем удалить его:

```javascript
function di3TmpR0ReadOnlySnapshot() {
  var dryRun = di3RunInstallationDryRun();
  Logger.log("R0_DRY_RUN_JSON=" + JSON.stringify(dryRun));
  var diagnostics = di3RunInstallationDiagnostics();
  Logger.log("R0_DIAGNOSTICS_JSON=" + JSON.stringify(diagnostics));
}
```

1. `di3RunInstallationDryRun()` — возвращает `read_only: true`, структуру схем, clean-baseline/legacy classification, unknown populated tabs, issues/warnings и `planned_changes`.
2. `di3RunInstallationDiagnostics()` — проверяет фактические листы и заголовки, schema version/journal, Settings, money/FIFO state, pending/quarantined operations, FIFO integrity, timezone, triggers и размеры workspace grids.

Helper временно меняет только исходный код тестового Apps Script-проекта, не бизнес-данные таблицы. После сохранения полного Execution log удали helper и сохрани проект. Не добавляй его в production и не используй для складских операций.

В дополнение вручную сверить в Project Settings фактический `appsscript.json.timeZone` и OAuth scopes; в Apps Script Deployments — deployment IDs/versions; в Triggers — handlers; в Script Properties — только имена ключей и наличие release markers (значения секретов не копировать). Сверить Drive backup по имени, размеру, Script ID и VERIFIED/hash metadata, не изменяя его.

Ожидаемое поведение: обе функции только читают данные (возможен краткий toast), не создают листы и не меняют схему, timezone, триггеры, Script Properties, FIFO или складские записи. `planned_changes` — только план, не выполненное изменение.

**Запрещено на этом этапе:** `setupDotsInventoryV3()`, Clean Start, миграции, `di3EnsureSchemaVersioning_()`, money/FIFO rebuild, восстановление операций, приёмка поставок, заказы, ручные IN/OUT, backup restore и любые команды с YES, запускающие запись.

Если Dry Run показывает BLOCKED или неизвестные заполненные листы, остановиться и передать полный JSON для анализа. Если показывает READY, это разрешает только следующий этап согласования N-03 — не автоматический запуск Setup.

## 2. Подтверждённые source/CI результаты

Последняя проверенная source ветка `feature/github-preview-releases`, HEAD `7537712c93d1e20209e0e3419a3c04a890780eb4`:

- [Release Pipeline CI #46076200060](https://github.com/brusvv/dots_inventory-/actions/runs/46076200060): success.
- [Package build #46076200071](https://github.com/brusvv/dots_inventory-/actions/runs/46076200071): success.
- Apps Script syntax: все модули прошли проверку.
- Release manifest tests: 15/15.
- Stable/Preview tag policy: 9/9.
- Регрессионные suites: FIFO 46/46; Order Domain 22/22; Supply Workspace UX 17/17; Catalog/Order UX 14/14; System Safety UX 39/39; Warehouse Dashboard 11/11; Finance schema 4/4; GitHub Deployment Manager 36/36.
- Всего по восьми регрессионным suites: **189/189**. Проверки манифеста, tag policy и синтаксиса считаются отдельно.
- Пакет [DotsInventory-v4-installation](https://github.com/brusvv/dots_inventory-/actions/runs/46073321723/artifacts/15233334353): 410,757 bytes; SHA-256 `6819ef1881bf22aa1958eedacc6a47d3a34c3cb6f4744b298cbd51d55d30e2f2`; срок хранения до 27.12.2026. Это source ZIP, не clasp-проект и не доказательство runtime-установки.

Эти результаты подтверждают качество исходников и сборки. Они **не** подтверждают работу Apps Script API, Drive backup, реальную миграцию, триггеры, FIFO в Sheets, конкурентность или восстановление.

## 3. Изменения и архитектурные решения, уже отражённые в исходниках

- F-01: возврат выбирает исходные `CONSUME`-аллокации по `dispatch_movement_id`, а не по глобально последнему FIFO run. Runtime-сценарий «отправка A → другая складская операция → возврат A» не принят.
- F-02: реализован workflow исторической продажи, date-only `business_date`, отдельные фактические дата/время отправки и завершения, миграция v3→v4 и retry guards. Runtime миграция и полный сценарий не приняты.
- F-03–F-07, F-09–F-10, F-13–F-16, F-18, F-20: соответствующая source-hardening реализация находится в ветке. Это не означает runtime acceptance. F-04 chunked payload storage не реализован: payload выше установленного лимита должен fail closed.
- F-08 и F-17 не закрыты. F-17/C-14 требуют фактического списка способов доставки от владельца; значения не выдумывать.
- F-19: pure-domain regression покрыт CI; Apps Script write-boundary fault injection и recovery остаются открытыми.
- N-02: реализованы PREPARED/QUARANTINED recovery semantics и owner-attested MANUALLY_RESOLVED workflow; runtime fault injection, archive verification и операторская приёмка не проведены.
- N-03: реализованы clean v4 baseline, preflight, interrupted-start recovery и защита заполненных рабочих областей. Не приняты runtime setup/rerun/interruption и v3→v4 migration.
- Dashboard: read-only diagnostics добавлены, но причина пустой диаграммы не установлена. Требуется проверить N1:O21 и фактические chart ranges в Google Sheets.
- Commission/Finance: buyer/seller payer logic и Finance schema mapping реализованы в исходниках; сверка реальных заказов и Finance Dashboard не проведена.
- Timezone приложения утверждён: `Europe/Moscow`. Код и release checks согласованы с ним. Фактические `appsscript.json.timeZone`, Apps Script runtime timezone и spreadsheet timezone целевого проекта должны уже совпадать; установщик их не переписывает.

## 4. Приоритетный план реализации и приёмки

### Этап A — подготовить и зафиксировать тестовые среды

1. Уточнить, что `Dots beta 4` — именно тестовая таблица, и записать её Spreadsheet ID и bound Apps Script Script ID.
2. Провести R0 read-only inventory: schema/version, timezone, листы и заголовки, контрольные агрегаты, меню, installable triggers, deployments, Script Properties (без вывода секретов).
3. Сохранить baseline для StockLedger, StockLots, StockAllocations, FifoProductState, Operations, V3_Orders, V3_Supplies и Settings.
4. Для N-03 использовать согласованную `Dots beta 4`, если она подтверждена как disposable/test-only. Не создавать новую среду без необходимости.
5. Для D-07 использовать отдельную восстановленную disposable-копию и отдельный bound Script ID; не считать N-03 тест и D-07 одним и тем же доказательством.

**Гейт:** никакого Clean Start, миграции, FIFO rebuild, записи кода или складской операции до завершения read-only preflight, проверенного backup и отдельного подтверждения конкретного действия.

### Этап B — N-03 / N-02 runtime

- N-03: пустой workbook preflight; Dry Run; защита populated/unknown tabs; подтверждённая чистая установка только на тестовой таблице; повторный запуск; прерывание и resume/recovery.
- N-03 schema: v3→v4 Dry Run, backup, миграция на disposable-копиях с данными и без данных; проверка заголовков, row IDs, timestamps, business_date и отсутствия изменения старого префикса.
- N-02: безопасно смоделировать transient service failure и integrity failure; проверить PREPARED retry и QUARANTINED resolution; проверить archived fingerprints, owner attestation, linked-operation requeue и то, что ручное разрешение само не меняет StockLedger/StockLots/StockAllocations/FifoProductState.
- Отдельно проверить legacy register/form upgrades и same-day date/time ordering, включая DST-invalid local time.

### Этап C — Supply Workspace и исторические поставки

- UX-01–06: повторно проверить только непокрытый duplicate-product-identity path и сохранность несохранённых полей.
- UX-07–10: реальные подтверждения, выбор NO, повторный запуск и отсутствие побочных записей.
- G5/G6/G7: проверить даты и переходы статусов, причём G7 — обычная приёмка, не Full Edit.
- Full Edit: before/after payload, неизменность supply ID/created_at, Operation COMMITTED, отсутствие stock writes; конкурирующие вкладки и PeriodGuard.
- Меню: доступность действий в каждом статусе; взаимоисключение «Новая поставка» / «Внести старую поставку» / Full Edit.
- Исторические поставки: сначала read-only сверка документов, затем штатный ввод и приёмка на тестовой копии; никаких прямых записей в StockLedger.

#### Подготовка исторического импорта — 11 документов

Источник данных: `Импорт старых поставок.txt`. Импорт ещё не выполнен. Перед Preview необходимо закрыть:
- №8 switheskeys Store: восстановить названия/варианты семи строк по исходным изображениям; не придумывать позиции.
- №11 Real Eagles: сверить общую сумму 3 701 ₽ с известными строками, распределить стоимость двух строк Jade Air только после подтверждения.
- №4 Mifuny: проверить точную дробную цену 1 579,15 ₽ на 2 упаковки, не округлять незаметно.
- №4 и №5: общую партнёрскую скидку 500 ₽ распределять между этими двумя поставками пропорционально товарам; NxGLOBAL №6 в неё не входит.
- №7, №10 и №11: отдельные скидки 500 ₽ по данным реестра.
- Проверить доставку, скидки, даты заказа/отправки/ожидания/получения и точность сумм всех 11 документов.
- После ввода выполнить сверку количества упаковок, точек в упаковке, себестоимости FIFO и общего складского остатка.

### Этап D — Warehouse Dashboard и финансовая логика

- Dashboard W-1–W-10: read-only диагностика N1:O21, chart ranges/type/anchor, refresh, скрытые колонки, фильтры и нулевой остаток; только после локализации причины менять код.
- Commission: контрольные заказы на 300 ₽ goods, 10% fee, FIFO cost 105 ₽ — плательщик BUYER и SELLER; сверить buyer payable, seller revenue, discount, platform fee, profit и persisted payer.
- C-15/C-16: реальные тестовые заказы, OrderCostSnapshots, UNKNOWN/FREE COGS, фильтры, периоды и Finance Dashboard.
- Проверить денежное округление half-up, включая 10,075 ₽, и сверку по minor units.

### Этап E — FIFO, OperationExecutor и надёжность

- F-01: dispatch A → unrelated stock movement / later FIFO run → return A; сверить source lots, allocated quantity/cost и новые return lots.
- F-02: историческая продажа с business_date, фактическими dispatch/completion timestamps, FIFO replay, PeriodGuard, retry/idempotency и признание выручки в completion period.
- F-03/F-05: lock boundaries, immutable payload fingerprint, повторные отправки и отказ на изменённом payload.
- F-04: проверить fail-closed поведение на payload limit; chunking не считать реализованным.
- F-06/F-07: interruption в точках до/после append, allocation archive integrity, deterministic IDs, ledger_sequence, cursor rebuild и replay.
- F-09/F-10: изоляция представлений, journal warning, close → reopen → re-close с сохранением append-only audit.
- F-13: Drive backup flush → snapshot → copy → read-back/hash; измерить elapsed, lock wait/held.
- F-14/C-06: две независимые GAS-сессии; receipt/cancel/dispatch races; доказать CONTENDED/ACQUIRED_AFTER_RELEASE и отсутствие OVERLAP.
- F-15: конфликт исторического режима и Full Edit; F-18 округление; F-19 fault/recovery на реальном Apps Script boundary.

### Этап F — полный тестовый цикл и матрица C-01–C-17

- C-01: GAS benchmark на 500/1 000/2 000 движениях; runtime, чтения/записи, replay и rebuild.
- C-02: PeriodGuard, historical profit, snapshots, close/reopen.
- C-03: частичные возвраты — только после отдельного утверждения бизнес-правил; вне обязательного RC9 scope, если не переоценено.
- C-04/C-05: fault injection, lost acknowledgement, retries, recovery.
- C-06: две независимые GAS-сессии / ScriptLock.
- C-07: unified onEdit, установленные триггеры и маршрутизация.
- C-08: TextFinder на 5/30 ключах, несколько раундов, row-set и median latency.
- C-09: следующая FIFO-себестоимость, несколько lots, UNKNOWN/FREE.
- C-10: Apps Script V8 и Money Core migration/rebuild.
- C-11: Installation Preflight.
- C-12: SettingsRepository и timezone.
- C-13: порядок листов.
- C-14: методы доставки — после получения реального каталога.
- C-15: buyer/seller commission reconciliation.
- C-16: Finance Dashboard.
- C-17: графики, formatting, filters, permissions/protection — после согласования role model.

### Этап G — Backup/Restore и Schema Versioning

- BM-01: Restore-as-new: spreadsheet, bound script, folders, triggers, data reconciliation.
- BM-02: масштабируемый backup catalog.
- BM-03: расписание daily/weekly.
- BM-04: retention Dry Run, защита последней валидной копии.
- BM-05: периодический isolated restore test.
- BM-06: release acceptance и runbook.
- Проверить schema migrations на disposable empty/non-empty copies. Обратные миграции не предполагаются; rollback — только через проверенный Backup/Restore.
- Selective document/ledger import-export оставить отдельным backlog, если не будет отдельно повышен приоритет.

### Этап H — GitHub Release Pipeline / D-07 / D-08

- D-01/D-02: source implementation и CI готовы; PR #7 всё ещё Draft и не объединён.
- D-03: read-only release discovery и manifest/source comparison — source implementation готова; runtime требует опубликованный Preview или Stable release.
- D-04: Drive source backup + read-back/hash — source implementation готова; требуется реальный тест с Drive.
- D-05: Preview, YES/NO, last-moment fingerprint, projects.updateContent и exact post-write verification — source implementation готова; runtime не проведён.
- D-06: verified code rollback с сохранением текущего appsscript.json — source implementation готова; runtime не проведён. Он не восстанавливает spreadsheet data, triggers, Script Properties или deployments.
- D-07: **BLOCKED / NOT RUN** до review/merge release chain, публикации намеренного Preview-релиза и подготовки отдельной disposable restored copy + Script ID. После Preview acceptance отдельно проверить Stable channel policy.
- D-08: browser-only first-install Bootstrap — отдельный PR #8; проверить его собственный bootstrap сценарий и runtime на новом пустом тестовом Apps Script project. Не смешивать первоначальную загрузку с обычным обновлением D-03–D-06.
- Проверить, что target manifest timezone, Apps Script runtime timezone и spreadsheet timezone уже равны `Europe/Moscow`; updater их не меняет.
- Не создавать release tags, не публиковать prerelease/stable, не переводить PR из Draft и не выполнять merge без отдельного решения владельца.

## 5. RC9 release gate

RC9 не готов, пока на disposable restored Google Sheets copy не доказаны:
1. полный цикл Supply → Receipt → FIFO → Order → Dispatch → Return → Finance;
2. F-01 и F-02, включая историческую хронологию и PeriodGuard;
3. повторные исполнения, fault recovery и FIFO archive integrity;
4. реальная конкурентность нескольких GAS-сессий;
5. commission, COGS и profit reconciliation;
6. Backup/Restore-as-new;
7. schema migration и clean install/rerun;
8. GitHub Preview install + exact verification + code rollback;
9. отсутствие неожиданных изменений triggers, deployments, Script Properties, spreadsheet data и stock;
10. итоговый UX/permissions review.

## 6. Вне RC9 / отдельные решения владельца

- `SUPPLY_CORRECTION`;
- partial returns C-03;
- duplicate historical-supply detection;
- cancelled-supply restoration F-08;
- selective document/ledger import-export;
- expanded backup scheduling/retention automation;
- delivery methods F-17/C-14 до получения реального списка;
- sheet protections C-17 до утверждения role model.

## 7. Правила фиксации результата

Каждая задача закрывается только при наличии четырёх отдельных доказательств:
1. source implementation / commit;
2. source CI;
3. Apps Script / Google Sheets runtime evidence (execution log, before/after data, screenshots where useful);
4. explicit PASS criteria and remaining-risk note.

Source CI никогда не заменяет runtime acceptance. Любой миграционный, Clean Start, FIFO rebuild, restore, stock write или release action — только на disposable/test copy, после backup/read-only preflight и отдельного подтверждения. Production RC8 остаётся нетронутой.

---

## D-07 runtime acceptance — runbook prepared, execution blocked — 26.11.2026

- Added [docs/../04_platform/github_updater/GITHUB_RUNTIME_ACCEPTANCE.md](../04_platform/github_updater/GITHUB_RUNTIME_ACCEPTANCE.md) with isolated-test-project prerequisites, D-03/D-04/D-05/D-06 happy path, negative/fault-injection scenarios, PASS/FAIL criteria and an evidence log template.
- The runbook explicitly requires a restored disposable Google Sheets copy and a separate bound Apps Script Script ID. Production RC8 and `main` remain out of scope.
- Current repository state has no published GitHub Releases, and PR #2–#5 remain unmerged. D-07 cannot execute its release-backed happy path until the release chain is separately reviewed/merged and an annotated stable tag is intentionally published.
- D-07 status remains **BLOCKED / NOT RUN**. Documentation is not runtime acceptance and does not change that gate.

---

## Consolidated status — 26.11.2026 (supersedes older point-in-time notes below)

Working branch: `feature/clean-final-baseline`; PR #1 remains Draft and unmerged. Target clean schema: v4. Existing RC8 workbook/deployment and `main` are not modified.

### Latest verified source CI
GitHub Actions run [45864704114](https://github.com/brusvv/dots_inventory-/actions/runs/45864704114), head `0257f3c9faef202bd8224e208e2adc1b5f83de9a`:
- Apps Script syntax: 50/50 `.gs` files.
- FIFO replay: 42/42.
- Order Domain: 22/22.
- Supply Workspace UX: 17/17.
- Catalog/Order UX: 14/14.
- System Safety UX: 39/39.
- Warehouse Dashboard: 9/9.
- Finance schema: 4/4.
- Total: **151/151**.

This is Node/source CI, not Google Apps Script runtime acceptance.

### Source implementation status
- **F-01:** fixed by selecting dispatch `CONSUME` allocations by original `dispatch_movement_id`; runtime return-after-later-FIFO-run scenario remains open.
- **F-02:** historical-sale workflow, date-only `business_date`, explicit dispatch/completion date-time, v3→v4 migration and retry guards implemented in PR source; runtime migration and end-to-end historical sale remain open.
- **F-03–F-07, F-09–F-10, F-13–F-16, F-18, F-20:** source hardening implemented as described in the dated sections below; runtime evidence remains outstanding. F-04 chunked payload storage is not included.
- **F-08, F-17:** not closed. F-17 requires the user's real delivery-method catalogue; do not invent options.
- **F-19:** pure-domain regression suite is executed by CI and passes 42/42. This does not replace Apps Script write-boundary fault injection.
- **N-03:** clean v4 baseline, preflight, interrupted-start recovery and populated-workspace guard are implemented in source. Empty-workbook setup/rerun/interruption and v3→v4 migration remain runtime gates.
- **N-02:** transient Sheets/service errors leave FIFO replay `PREPARED` for retry; immutable-input/integrity violations move it to `QUARANTINED`. Added `di3ResolveQuarantinedFifoReplay()` and a separate menu action. It verifies archived source fingerprints, requires explicit owner attestation and a detailed reason, appends immutable `MANUALLY_RESOLVED`, marks only the failed run as `MANUALLY_RESOLVED`, and requeues a linked quarantined operation into a new retry epoch. It does not edit StockLedger/StockLots/StockAllocations/FifoProductState or execute a stock operation. Source regression and diagnostics tests pass, including linked-operation requeue and damaged-archive fail-closed cases; runtime fault-injection and operator acceptance remain open.
- **Warehouse Dashboard:** chart source and diagnostics are implemented, but the user-reported blank chart still needs read-only inspection of N1:O21 and actual chart ranges in Sheets.
- **Commission/Finance:** buyer-vs-seller payer logic and Finance schema mapping are source-implemented; real migrated-order settlement and Finance Dashboard reconciliation remain open.

### Remaining work that cannot be truthfully closed by source CI
1. Restored-copy runtime acceptance: supply full edit/G6/G7/menu, F-01 return, historical sales, commission settlement, dashboard chart, PeriodGuard, same-day event order, manual IN/OUT, and all relevant UX confirmation-No paths.
2. FIFO/OperationExecutor: N-02 quarantined replay resolution design and acceptance; F-06 write-boundary interruption and archive recovery; C-04/C-05 retries and lost acknowledgements; C-06 two-session ScriptLock.
3. Runtime performance/finance: C-01 benchmarks, C-08 TextFinder, C-09 UNKNOWN/FREE, C-10 Money Core migration, C-15 commission reconciliation, C-16 Finance Dashboard.
4. Setup/UX: C-11 preflight, C-12 settings/timezone, C-13 tab order, C-14 delivery methods, C-17 visual/protection review.
5. Backup/release: BM-01 Restore-as-new and BM-02–BM-06 catalog/scheduling/retention/isolated restore/release runbooks.
6. Decisions needed before implementation: actual delivery-method options for F-17/C-14; business policy for partial returns C-03; a role model before enabling sheet protections in C-17.
7. Deferred beyond RC9 unless explicitly reprioritized: `SUPPLY_CORRECTION`, partial returns, duplicate historical-supply detection, cancelled-supply restoration, selective document/ledger import-export, expanded backup retention automation.

### Release gate
RC9 remains blocked until a restored disposable Google Sheets copy proves the end-to-end supply → receipt → FIFO → order → dispatch → return → finance flow, plus backup/restore, schema migration, recovery and concurrency. Do not merge PR #1 before those runtime gates pass.

---

# Roadmap and status — Dots Inventory v3 RC8

Дата актуализации: 26.11.2026. Старые блоки UX ниже сохраняют исторические результаты на момент соответствующего патча; актуальные суммарные результаты приведены в последнем разделе. Статусы ниже отражают фактическое содержимое предоставленного `40.rar` и runtime-сведения пользователя в текущем чате.

## Статусы Supply Workspace

| Направление | Состояние | Следующий критерий приёмки |
|---|---|---|
| Новая поставка / черновик | Код есть; ранняя acceptance ранее выполнялась | Пройти новый цикл после финального накопительного комплекта |
| Внести старую поставку | Код в `34_DI3_HistoricalSupply.gs`; пользователь сообщил, что одна поставка внесена и статус стал «Получена» | После ввода всех исторических поставок и продаж выполнить полную stock/FIFO/finance сверку |
| Полное редактирование Phase A/B | Код в `36_DI3_SupplyFullEdit.gs`, операция `SUPPLY_DOCUMENT_EDIT` в OperationExecutor | Подтвердить id/created_at, operation COMMITTED, before/after payload, отсутствие stock writes |
| Исправление G5 на `26JY021` | Визуально сохранено пользователем как 05.07.2026; статус остался «Отправлена» | Проверить backend evidence и unchanged stock/FIFO |
| Изменение G6 на отправленной поставке | Поддерживается кодом как изменение даты ожидания; целевой статус должен стать «Ожидает получения» | Runtime-тест на отдельной тестовой поставке, без G7 |
| G7 у ещё не полученной поставки | Не проводится через `SUPPLY_DOCUMENT_EDIT`; требуется обычный next-stage/receipt workflow | Отдельный runtime тест фактической приёмки |
| Полная корректировка полученной поставки | Не реализована; `SUPPLY_CORRECTION` отсутствует в operation registry | Phase C: immutable correction + candidate FIFO replay + COGS/history rebuild |
| Меню Supply Workspace | UX-01–UX-03 implemented in local patch: dirty-form fingerprint/confirm, safe B2 switch, separate read-only FIFO check and confirmed rebuild | Runtime UX acceptance in restored test copy; do not treat local tests as Sheets evidence |

## UX patch status — 25.11.2026

- **UX-01:** `Новая поставка` checks a SHA-256 fingerprint of editable form inputs and prompts before clearing a dirty form.
- **UX-02:** B2 switching is guarded. Dirty form state is retained; the attempted selector is staged in hidden N9 and restored to the previous value in B2. The user confirms via `Поставки → Выбор и просмотр → Загрузить выбранную поставку…`. FULL_EDIT blocks B2 switching.
- **UX-03:** `Проверить целостность FIFO (без изменений)` is a read-only menu path. `Перестроить FIFO полностью…` is a separate mutating command with an explicit confirmation before lock/backup/rebuild.
- Local checks: all 47 `.gs` syntax checks PASS; Supply Workspace UX tests 9/9 PASS; warehouse dashboard tests 5/5 PASS; TypeScript AST audit 532 top-level functions, 86 top-level variable declarations, no parse errors or duplicate names.
- Not runtime-accepted: dialogs, installable onEdit behavior, Apps Script hashing/Spreadsheet APIs and actual FIFO read-only behavior must be verified on a restored test spreadsheet. The blank Warehouse Dashboard chart remains an open issue.

## UX patch — product/order workspaces and navigation

- **UX-04:** protect `Новый заказ` with a dirty-form fingerprint and confirmation; successful order creation resets the form without a duplicate prompt.
- **UX-05:** protect the product card from clearing/replacing unsaved fields; selector changes are staged and require an explicit menu confirmation before loading another product.
- **UX-06:** group System commands into settings, diagnostics, accounting period, operations/FIFO and backups; order transition labels show allowed source/target states.
- Local tests are source/Node checks only. Real trigger prompts and menu behavior still require a restored Google Sheets test copy.

## UX patch — product/order workspaces and navigation (25.11.2026)

- **UX-04:** `Новый заказ` fingerprints B3:B8 and A12:C31 (excluding derived G4:G11) and prompts before clearing unsaved parameters/lines. After successful order creation, the form is reset without asking again.
- **UX-05:** `Новый товар` prompts before clearing B6:B15. When a different product is selected while dirty, the attempted option is staged in DocumentProperties and the previous selector restored. The explicit menu action asks before loading the new record. The duplicate-identity path also uses this confirmation and must not silently replace entered fields.
- **UX-06:** System navigation is grouped by task; order transition labels name expected source/target states. Menu labels are descriptive only—the domain functions remain the actual status guards.
- Local validation: syntax **48 `.gs` PASS**, Supply UX **9/9**, Catalog/Order UX **12/12**, Warehouse Dashboard **5/5**, TypeScript AST **546 functions / 87 top-level vars / no duplicates or parse errors**, menu reference audit **68 actions / 0 missing handlers**.
- These checks are source/Node-only. Real onEdit trigger behavior, toasts, confirmation dialogs and menus must be accepted in a restored Google Sheets copy before deployment.
- **UX-07:** batch recovery of pending operations now shows a read-only preflight summary and requires YES before entering the mutation lock; it distinguishes eligible, waiting, unsupported and quarantined operations.
- **UX-08:** Money minor-unit/FIFO migration now requires YES before Dry Run, backup and rebuild; the dialog states that rollback is by verified backup, not automatic.
- **UX-09:** reopening the latest accounting period now requires a second YES after the user enters a reason; the dialog explains that PeriodGuard will stop blocking backdated operations for that period.
- **UX-10:** manual warehouse IN/OUT now displays a command summary (product, reason, date, quantity, cost/price and FIFO effect) and requires YES before `di3PostManualStockMovement()` registers an operation.
- Local validation after UX-07–UX-10: syntax **49 `.gs` PASS**, Supply UX **9/9**, Catalog/Order UX **12/12**, System Safety UX **11/11**, Warehouse Dashboard **5/5**, TypeScript AST **549 functions / 87 top-level vars / no duplicates or parse errors**, menu reference audit **68 actions / 0 missing handlers**.

## Warehouse Dashboard

В текущем источнике `19_DI3_WarehouseViews.gs` уже содержит:
- paired chart source N:O (product label and value together);
- filter to positive fully-valued stock;
- descending inventory-value sort;
- Top 20 cap;
- hidden source dimensions explicitly included using `SHOW_BOTH`;
- bar-builder `reverseCategories()` called before `addRange()`;
- `setNumHeaders(1)` (not the unsupported `useFirstRowAsHeaders()` method);
- protection against clearing M25+ dashboard table cells during setup.

`38_DI3_WarehouseDashboardTests.gs`: seven pure tests passed locally on the current patched snapshot.

**Open:** actual rendering/refresh in Google Sheets. The user confirmed the chart remains blank in the live test copy. The latest local patch adds:
- `average_known_unit_cost` (known inventory value / known units), fixing the missing H11 KPI value;
- chart grid-row retention based on computed chart height (addresses D-1 clipping risk);
- read-only `di3DiagnoseWarehouseDashboardChart()` / `di3LogWarehouseDashboardChartDiagnostics()` to inspect N1:O21, hidden state, chart ranges/count/type/anchor.

The actual empty-chart cause is still unknown. Run the read-only diagnostics on a restored copy and inspect N1:O21 before changing the chart API code again. At the initial Dashboard patch stage the suite was 7/7; after adding view-refresh and journal-warning tests it is now 9/9. Neither result tests actual Sheets rendering.

## Cross-project remaining work

### FIFO / stock / sales
- C-01: benchmark in real GAS at 500/1,000/2,000 movements; measure runtime, Sheets reads/writes, TextFinder, quotas.
- C-02: runtime acceptance for PeriodGuard, historical profit and `OrderCostSnapshots`.
- **F-01:** return FIFO lookup is fixed in source and locally regression-tested; runtime scenario (dispatch A → later unrelated FIFO run → return A) remains pending on a restored copy.
- C-03: implement partial returns; agree policy first. This is separate from the full-return F-01 defect.
- C-04/C-05: real Apps Script fault/recovery acceptance for OperationExecutor flows.
- C-06: test LockService with two independent execution sessions, including receipt/cancel/dispatch races.
- C-07: verify installed unified onEdit triggers and routing.
- C-08: read-only TextFinder probe (`sample_keys: 5` and `30`, 3–5 rounds), exact row-set and median latency.
- C-09: runtime/UX validation of next FIFO unit cost including multiple lots and UNKNOWN/FREE.

### Finance
- C-10: Apps Script V8 probe, backup, Money Core migration/rebuild on non-empty test copy, per-lot/per-order reconciliation.
- C-15: reconcile buyer-paid platform fee, seller revenue, discounts and profit on real test orders.
- C-16: Finance Dashboard runtime/visual acceptance with real control orders, FIFO snapshots, UNKNOWN COGS, filters/charts and period boundaries.

### Setup / UX
- C-11: source hardening now inventories workbook tabs and blocks populated unknown tabs; verify read-only Dry Run behavior on a new empty workbook and a workbook with an unrelated populated tab.
- C-12: SettingsRepository runtime acceptance and timezone switch.
- C-13: verify sheet tab order.
- C-14: delivery-method add/select/order flow.
- C-17 phase 2: charts, conditional formatting, filters, tab order, permission/protection review.

### Backup / schema
- BM-01: restore-as-new runtime acceptance with manifest, bound script, folder rebind, trigger repair and data reconciliation.
- BM-02: scalable backup catalog.
- BM-03: scheduled daily/weekly backup.
- BM-04: retention with Dry Run and protection of last valid backup.
- BM-05: periodic isolated restore test.
- BM-06: release acceptance and documentation.
- Selective export/import for documents and ledger is a separate future feature.
- Schema Versioning: runtime acceptance for baseline and v1→v2 on empty/non-empty copies, plus the new v2→v3 `commission_payer` migration on restored empty/non-empty copies. Reverse migrations absent; rollback through verified backup/restore.

## RC9 readiness gate

Do not call RC9 ready until the real Google Sheets end-to-end cycle is verified: supply → receipt → FIFO → order → dispatch → return → finance, with backup/restore, idempotent recovery and concurrency acceptance. Local Node tests are not a substitute for Google Apps Script runtime evidence.


---

## Подробный журнал инженерных работ

Подробные записи о завершённых source-side изменениях, архитектурных решениях, аудитах и CI перенесены в [архив инженерных работ](../06_history/solved/ENGINEERING_WORK_LOG.md). Записи сохранены с техническими деталями и историческими результатами. Архив не означает, что все связанные runtime-проверки закрыты: актуальные статусы и оставшиеся критерии находятся в этом Roadmap и [RC9 checklist](RC9_WORK_PLAN_CHECKLIST.md).
