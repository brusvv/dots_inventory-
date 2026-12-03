# Актуальное состояние проекта — 03.12.2026

> Этот блок является актуальной сводкой именно для рабочей ветки ниже. Более ранние записи и аудиты сохранены как история; их даты, HEAD и статусы не должны переопределять текущий блок.

## Рабочая ветка и интеграционный статус — 03.12.2026

- **Рабочая ветка:** `feature/supply-correction-dev-port`.
- **Точный source baseline для предстоящей runtime-приёмки:** `1d82d0564ec981c172bef3b6b9ed0fdf244c04a9`. Последующие коммиты этой синхронизации меняют только документацию; Apps Script source snapshot не менялся.
- Эта ветка является текущей рабочей основой для C-06 и runtime-приёмки Supply Correction. Это не означает, что она слита в `dev` или готова к релизу.
- В последнем зафиксированном сравнении интеграционная ветка `dev` была на `12016de2f07441b12ce06df4fc88e1512602e92e`, а `main` — на `5db36940454b7eb33e120c7d55b3d5c2ee266f2e`. Эти SHA — снимок аудита, а не обещание, что refs не изменились после него.
- PR #17 (`feature/supply-correction-dev-port` → `dev`) в последнем зафиксированном аудите оставался OPEN / DRAFT и не был признан готовым к merge. Не выполнять merge, release, deployment или production update без отдельного решения и прохождения runtime gates.
- Выборочное сохранение C-06 probe выполнено через PR #19; merge commit: `527faa987d38edd3a8741165721a0427b5744624`. Полное слияние diverged preview-ветки не выполнялось.

## Текущая очередь runtime-приёмки

1. **C-06 — same-PREPARED idempotency:** повторить двухсессионный probe на свежей восстановленной disposable workbook, установив код из source baseline `1d82d0564ec981c172bef3b6b9ed0fdf244c04a9` (последующие коммиты синхронизации — только документационные). Ожидание: один вызов handler, одна попытка, второе исполнение получает `ALREADY_COMMITTED`. При провале сначала трассировать Operation Executor.
2. **Supply Correction — SC-01–SC-04:** после C-06 провести отдельную runtime-приёмку source audit, relation journal, candidate FIFO preview и staged correction operation; проверить восстановление после прерываний/частичных записей и финансовые результаты.
3. Mutating SC-04/failure-injection тесты требуют отдельного явного разрешения и свежей проверенной disposable restore. Production не использовать.
4. CI и изолированные Node/regression runners подтверждают source-level поведение, но не заменяют Apps Script/Sheets runtime evidence.
5. **N-02 fault injection остаётся отложенным** и не возвращается в текущую очередь без отдельного решения владельца.

## C-06 — same-PREPARED operation idempotency

**Status: HISTORICAL RUNTIME FAILURE PRESERVED / CURRENT TARGET BRANCH NOT YET RETESTED.** The previous disposable-copy test from the compare-preview workstream showed duplicate sequential handler execution for one synthetic PREPARED operation. Both roles returned `C06_NOOP_HANDLER_EXECUTED`; two attempts and two handler calls were recorded, while role B was expected to return `ALREADY_COMMITTED`. The handler bodies did not overlap and no business data was touched.

- Operation ID: `04ab59cc-4104-47f3-ada7-7d10567a7ada`.
- Run ID: `ebc7e0f0-4f3d-4167-b8f4-0cfc639f12fa`.
- The historical record does not identify the exact tested source SHA. It must not be treated as proof of a defect in the current `feature/supply-correction-dev-port` HEAD, whose executor/recovery code differs.
- The isolated probe is preserved at `runtime/probes/active/DI3_C06_SAME_PREPARED_OPERATION_PROBE.gs`. It is restricted to a restored disposable workbook: synthetic `C06_TEST_NOOP`, temporary Script Properties, and the three operation journal sheets only.
- Required next evidence: rerun on a fresh disposable workbook using the exact target-branch SHA; expect one attempt/handler call and `ALREADY_COMMITTED` from role B. If it fails, trace the executor boundary before changing business logic.

Do not treat the separate ScriptLock contention PASS as closure of same-PREPARED idempotency. Do not run this probe against production.

## GitHub updater — итоговый source-аудит 29.11.2026

- Проверенный source/test snapshot: `d90f88c324b68e96844556868af61d2b9b5b3b37` (исторический аудит 29.11; не считать текущим HEAD `dev`).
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
- PR #7 и PR #10 закрыты без merge; их исторический draft-флаг не означает, что PR всё ещё открыт. Runtime acceptance остаётся незакрытым P0 gate. Не выполнять merge, tag/release, Preview/Stable publication или production update без отдельного разрешения.

## GitHub / Release Pipeline

- Integration branch: `dev`; Stable branch: `main`. Preview публикуется отдельным annotated prerelease tag с declared source branch.
- `feature/github-preview-releases` — устаревший branch pointer, отстающий от `dev`; не использовать его как актуальный источник разработки или как постоянную Preview-ветку.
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