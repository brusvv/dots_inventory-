# Правила Preview: состав, ветки, публикация и приёмка

## 1. Что такое Preview

Preview — предварительная публикация конкретного неизменяемого commit SHA для проверки кандидата до Stable-релиза. Это отдельный GitHub Release с prerelease-флагом и тегом вида:

```text
dots-inventory-vX.Y.Z-preview.N
```

Preview — **канал публикации**, а не постоянная ветка Git и не синоним `feature/github-preview-releases`. В Apps Script канал выбирается явно через `DI3_APP_CONFIG.GITHUB_RELEASE.RELEASE_CHANNEL`.

Preview предназначен для тестовой среды с отдельным Apps Script Script ID и восстановленной disposable Google Sheets таблицей. Preview нельзя устанавливать в production.

## 2. Какие изменения подходят для Preview

В Preview можно включать:

- новые функции, которые уже собраны в целостный кандидат и готовы к проверке;
- исправления ошибок, включая изменения с ещё не закрытой runtime-приёмкой, если цель Preview — именно эта приёмка;
- изменения схемы, FIFO, финансов, поставок, заказов и updater только вместе с тест-планом, миграционными ограничениями и явным перечнем рисков;
- UX/UI изменения, требующие проверки на реальном Google Sheets интерфейсе;
- release candidate, объединяющий несколько уже интегрированных задач из `dev`.

Preview может содержать известные ограничения и незакрытые проверки, но они должны быть перечислены в release notes и acceptance checklist. Preview не должен маскировать неизвестные риски.

## 3. Что нельзя включать даже в Preview

Не включать без специального обоснования и отдельного тестового назначения:

- секреты, токены, персональные данные, реальные Script ID и приватные данные таблиц;
- случайные файлы, локальные конфиги, резервные копии и выгрузки production;
- незадокументированные изменения схемы или разрушительные миграции;
- автоматическое выполнение Clean Start, setup, restore, FIFO rebuild/replay, складских операций или иных бизнес-операций при установке кода;
- диагностические probes как обычные Apps Script source modules;
- код из `retired/` или `legacy/` без отдельной проверки и объяснения;
- содержимое `staging/` как готовый production source без переноса, ревью и включения в тесты;
- временные debug hooks, обходы блокировок и тестовые меню, не являющиеся частью целевого сценария Preview.

Runtime probes могут поставляться отдельно как QA-материалы, но не должны автоматически загружаться в Apps Script проект или исполняться при установке.

## 4. Откуда создавать Preview-кандидат

Штатная схема разработки:

```text
feature/*, fix/*, test/*, docs/*
               │ PR
               ▼
              dev
               │
               ├── release/<version>  → интегрированный Preview
               │
               └── PR → main          → Stable после всех ворот
```

Правила:

1. Все обычные задачи создаются от актуального `dev` и возвращаются в `dev` через PR.
2. Для проверки отдельной незавершённой функции допускается Preview из её `feature/*` ветки. Такой Preview считается изолированным и не доказывает совместимость со всем интеграционным набором.
3. Для проверки полного продукта создаётся `release/<version>` от актуального `dev`. Именно этот вариант предпочтителен для release candidate.
4. Перед Preview фиксируются HEAD SHA `dev`, SHA release-ветки, включённые PR и список исключённых задач.
5. Ветка `feature/github-preview-releases` не является специальной постоянной Preview-веткой. Её имя историческое; не направлять на неё новые PR и не использовать её как актуальный источник только из-за названия.

## 5. Проверки до публикации

- [ ] Ветка существует на origin и содержит точный tagged commit.
- [ ] Tag аннотированный, имя соответствует `-preview.N`.
- [ ] В аннотации есть ровно одна строка `source-branch: <branch>`.
- [ ] Apps Script syntax checks PASS.
- [ ] Затронутые regression suites PASS.
- [ ] Release manifest, checksum и package tests PASS.
- [ ] Проверен полный состав Apps Script source; probes, staging и исторические файлы не попали в production payload.
- [ ] Roadmap, ограничения и acceptance checklist обновлены.
- [ ] Известные дефекты и runtime проверки явно перечислены.
- [ ] Указаны disposable Script ID/project и тестовая таблица; production не используется.

Текущий `tools/validate_release_tag.sh` принимает Preview source branch только с префиксом `feature/`, `release/` или `hotfix/`, проверяет наличие ветки на origin и достижимость tagged commit из неё. Тег должен быть аннотирован. Не создавать Preview tag с source-branch `dev`: это не разрешено текущим валидатором. Для интегрированного кандидата используйте `release/<version>`, созданную от актуального `dev`.

## 6. Публикация Preview

Пример для интегрированного кандидата:

```bash
git fetch origin --prune
git switch dev
git pull --ff-only origin dev
git switch -c release/v4.1.0
git push -u origin release/v4.1.0

# После тестов на точном commit:
git tag -a dots-inventory-v4.1.0-preview.1 \
  -m "Dots Inventory v4.1.0 Preview 1" \
  -m "source-branch: release/v4.1.0"
git push origin dots-inventory-v4.1.0-preview.1
```

После публикации нельзя передвигать тег на другой коммит. Для следующего кандидата выпускается новый номер: `preview.2`, `preview.3` и т.д.

## 7. Runtime-приёмка Preview

1. Подготовить восстановленную disposable таблицу и отдельный Apps Script project/Script ID.
2. Проверить фактический `appsscript.json`, scopes, timezone и schema version; не синтезировать manifest.
3. Создать и проверить резервную копию тестового окружения.
4. Установить Preview только после отдельного разрешения на конкретную операцию.
5. Проверить read-only startup, Preview diff, backup/read-back и все сценарии acceptance, относящиеся к релизу.
6. Для write/rollback проверить before/after fingerprints, точный commit, backup identity и post-write read-back.
7. Записать execution IDs, timestamps, результаты и дефекты в acceptance-документ.
8. При неопределённом результате записи не повторять установку вслепую; сначала классифицировать фактическое состояние проекта.

Preview не запускает автоматически миграцию схемы, setup, FIFO rebuild, restore или складские операции. Каждая такая операция — отдельное действие с отдельным подтверждением и тест-планом.

## 8. Переход Preview → Stable

Preview не становится Stable автоматически. После завершения приёмки:

1. Зафиксировать, какие Preview-дефекты исправлены, какие приняты как ограничения, а какие блокируют релиз.
2. Перенести исправления в `dev` через обычные PR, если они ещё не интегрированы.
3. Повторно прогнать необходимые проверки на актуальном release candidate.
4. Создать PR `dev → main` и пройти все ворота из [MAIN_BRANCH_ADMISSION_POLICY.md](MAIN_BRANCH_ADMISSION_POLICY.md).
5. Только после merge в `main` создать Stable tag `dots-inventory-vX.Y.Z`.
6. Не переиспользовать Preview tag и не менять его задним числом.

## 9. После Preview

- Сохранить Preview tag, release notes, CI run IDs и acceptance evidence.
- После завершения тестирования удалить временную release-ветку можно только после проверки, что тег и все необходимые коммиты/артефакты сохранены.
- Feature-ветки удалять после merge и проверки; незавершённые или неслитые ветки не удалять автоматически.
- Вернуть Apps Script config на `RELEASE_CHANNEL: "stable"` после тестирования, если тестовый проект больше не должен получать Preview.
- Не считать успешный CI доказательством успешной runtime-приёмки.

Связанные документы: [Main admission policy](MAIN_BRANCH_ADMISSION_POLICY.md), [Git branch workflow](GIT_BRANCH_WORKFLOW.md), [Release pipeline](github_updater/GITHUB_RELEASE_PIPELINE.md), [Runtime acceptance](runtime/INSTALLATION_AND_RUNTIME_ACCEPTANCE.md), [Runtime probes](runtime/RUNTIME_PROBES.md).
