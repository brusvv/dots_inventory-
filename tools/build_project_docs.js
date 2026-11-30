#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DOCUMENTS = [
  {
    source: "03_workstreams/ux/MENU_STRUCTURE_CURRENT.md",
    target: "01_User_Guide/MENU_STRUCTURE_CURRENT.md",
    title: "Current application menu",
    audience: "Owner and operators",
    note: "Source-based menu inventory. Actual availability and behavior remain enforced by handlers; runtime UI acceptance is separate."
  },
  {
    source: "03_workstreams/supplies/SUPPLY_MENU_CURRENT.md",
    target: "01_User_Guide/SUPPLY_MENU_CURRENT.md",
    title: "Supply workspace menu",
    audience: "Owner and operators",
    note: "Describes supply workflows and form-protection behavior in source; does not prove installation in a live workbook."
  },
  {
    source: "02_architecture/SOURCE_MODULE_INDEX.md",
    target: "02_Engineering_Reference/SOURCE_MODULE_INDEX.md",
    title: "Apps Script module index",
    audience: "Maintainers",
    note: "Code map inferred from the repository source. Use it as navigation, not as a substitute for reading the current implementation."
  },
  {
    source: "04_platform/github_updater/GITHUB_RELEASE_PIPELINE.md",
    target: "03_Release_and_Operations/GITHUB_RELEASE_PIPELINE.md",
    title: "GitHub release and update pipeline",
    audience: "Maintainers",
    note: "Explains Stable/Preview, pinned manifests, installation safeguards and the separation between source installation and data migration. Recheck dated status statements against the selected release."
  },
  {
    source: "04_platform/github_updater/GITHUB_RUNTIME_ACCEPTANCE.md",
    target: "03_Release_and_Operations/GITHUB_RUNTIME_ACCEPTANCE.md",
    title: "Apps Script runtime acceptance runbook",
    audience: "Authorized maintainers",
    note: "A procedure, not proof of acceptance. Its status and PR/release references are historical snapshots and must be refreshed before execution."
  },
  {
    source: "05_quality/audits/INSTALLED_APPS_SCRIPT_AUDIT.md",
    target: "03_Release_and_Operations/INSTALLED_APPS_SCRIPT_AUDIT.md",
    title: "Installed Apps Script source audit",
    audience: "Authorized maintainers",
    note: "Contains operational safety guidance. Runtime snapshots and identifiers must remain private; temporary probe insertion requires explicit approval."
  },
  {
    source: "03_workstreams/orders_sales/F02_HISTORICAL_SALES_DESIGN.md",
    target: "04_Technical_Specifications/F02_HISTORICAL_SALES_DESIGN.md",
    title: "F-02 historical sales",
    audience: "Maintainers",
    note: "Design and implementation history. Source/CI status is not runtime acceptance."
  },
  {
    source: "02_architecture/CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md",
    target: "04_Technical_Specifications/CLEAN_BASELINE_SCHEMA_VERSIONING_DESIGN.md",
    title: "Clean baseline and schema versioning",
    audience: "Maintainers",
    note: "Design record with branch-specific progress notes. Verify current branch implementation and schema contract before using it to change a workbook."
  },
  {
    source: "03_workstreams/fifo/F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md",
    target: "04_Technical_Specifications/F06_FIFO_ALLOCATION_ARCHIVE_IMPLEMENTATION_SPEC.md",
    title: "F-06 FIFO allocation archive",
    audience: "Maintainers",
    note: "Implementation specification and progress history. Runtime fault-injection and workbook acceptance are distinct from source/CI results."
  },
  {
    source: "03_workstreams/fifo/F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md",
    target: "04_Technical_Specifications/F07_STABLE_LEDGER_SEQUENCE_IMPLEMENTATION_SPEC.md",
    title: "F-07 stable ledger sequence",
    audience: "Maintainers",
    note: "Implementation specification and progress history. Not a manual migration guide; its compatibility warnings must be observed."
  },
  {
    source: "03_workstreams/ux/OPERATION_DATE_TIME_UX_DESIGN.md",
    target: "04_Technical_Specifications/OPERATION_DATE_TIME_UX_DESIGN.md",
    title: "Operational date/time contract",
    audience: "Maintainers",
    note: "Describes the confirmed date/time input contract. Runtime acceptance remains a separate gate."
  },
  {
    source: "05_quality/test-plans/F19_FIFO_REPLAY_RECOVERY_TESTS.md",
    target: "05_Testing_and_Acceptance/F19_FIFO_REPLAY_RECOVERY_TESTS.md",
    title: "F-19 FIFO replay and recovery regression tests",
    audience: "Maintainers and testers",
    note: "Describes pure source-level tests and their limits; it does not simulate Google Sheets interruption or Apps Script runtime behavior."
  },
  {
    source: "06_history/audits/F20_OPERATION_IDENTITY_AUDIT.md",
    target: "05_Testing_and_Acceptance/F20_OPERATION_IDENTITY_AUDIT.md",
    title: "F-20 operation identity audit",
    audience: "Maintainers",
    note: "Audit findings and proposed contract. Treat recommendations as proposals unless confirmed by the current source."
  },
  {
    source: "05_quality/audits/C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md",
    target: "05_Testing_and_Acceptance/C01_F09_PERFORMANCE_AUDIT_AND_BENCHMARK_PLAN.md",
    title: "Performance audit and benchmark plan",
    audience: "Maintainers and testers",
    note: "Measurement plan and source observations, not measured runtime benchmarks."
  },
  {
    source: "04_platform/github_updater/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md",
    target: "05_Testing_and_Acceptance/GITHUB_BRANCH_SELECTOR_ACCEPTANCE.md",
    title: "GitHub branch selector acceptance",
    audience: "Authorized maintainers and testers",
    note: "Acceptance procedure and evidence boundary for branch selection, preview, backup, install and rollback; runtime acceptance must be checked against current evidence."
  },
  {
    source: "04_platform/github_updater/GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md",
    target: "05_Testing_and_Acceptance/GITHUB_BRANCH_SELECTOR_N11_RUNTIME_TEST.md",
    title: "N11 ScriptLock runtime test",
    audience: "Authorized maintainers and testers",
    note: "Disposable-project lock-contention test procedure and recorded observations; do not run against production."
  },
  {
    source: "04_platform/github_updater/GITHUB_SOURCE_BACKUP_RETENTION.md",
    target: "03_Release_and_Operations/GITHUB_SOURCE_BACKUP_RETENTION.md",
    title: "Apps Script source backup retention",
    audience: "Maintainers",
    note: "Explains backup purpose labels, retention policy and the strict conditions for moving excess successful-install backups to Drive trash."
  },
  {
    source: "04_platform/github_updater/GITHUB_UPDATER_STARTUP.md",
    target: "03_Release_and_Operations/GITHUB_UPDATER_STARTUP.md",
    title: "GitHub updater startup",
    audience: "Owners and operators",
    note: "Read-only startup check and safe sequence for branch selection, preview, verified backup and confirmed installation."
  }
];

const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function buildProjectDocs({ docsDir, outputDir }) {
  if (!fs.existsSync(docsDir) || !fs.statSync(docsDir).isDirectory()) {
    throw new Error("Каталог docs не найден: " + docsDir);
  }
  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const copied = [];
  const checksums = [];
  for (const item of DOCUMENTS) {
    const sourcePath = path.join(docsDir, item.source);
    if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isFile()) {
      throw new Error("Обязательный документ отсутствует: " + item.source);
    }
    const bytes = fs.readFileSync(sourcePath);
    if (bytes.includes(0)) throw new Error("NUL byte обнаружен в документе: " + item.source);
    const targetPath = path.join(outputDir, item.target);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, bytes);
    const digest = sha256(bytes);
    copied.push({ ...item, sha256: digest, size_bytes: bytes.length });
    checksums.push(digest + "  " + item.target);
  }

  const sections = [
    "# Project Docs — документация Preview-пакета",
    "",
    "Этот каталог содержит выбранную документацию проекта. Он справочный и не является частью Apps Script payload.",
    "",
    "- Source branch: `" + String(process.env.SOURCE_BRANCH || "unspecified") + "`",
    "- Source commit: `" + String(process.env.SOURCE_COMMIT || "unspecified") + "`",
    "- Build timestamp (UTC): `" + new Date().toISOString() + "`",
    "",
    "Эти значения фиксируют происхождение именно этого набора документов. Статусы и ссылки внутри отдельных design/audit документов могут описывать исторический этап; сверяйте их с текущим кодом и фактическим runtime evidence.",
    "",
    "## Важно о статусах",
    "",
    "- Наличие документа в ZIP не означает, что описанное поведение прошло runtime-приёмку.",
    "- Статусы SOURCE/CI и Apps Script runtime — разные уровни доказательств.",
    "- Документы с историей изменений могут содержать устаревшие даты, ветки, PR и промежуточные статусы; проверяйте их по текущему commit и live evidence.",
    "- Технические спецификации не являются инструкциями для ручного изменения таблиц или миграции рабочих данных.",
    "- Для установки кода используйте только Apps_Script/ и release-manifest.json через предусмотренный updater.",
    "",
    "## Состав",
    ""
  ];

  const groups = new Map();
  for (const item of copied) {
    const group = item.target.split("/")[0];
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(item);
  }
  for (const [group, items] of groups) {
    sections.push("### " + group.replace(/^\d+_/, "").replace(/_/g, " "), "");
    for (const item of items) {
      sections.push("- **" + item.title + "** — `" + item.target + "`. " + item.note);
      sections.push("  - Для кого: " + item.audience + ".");
    }
    sections.push("");
  }
  sections.push("## Что намеренно не включено", "");
  sections.push("- Накопительные roadmap/work-plan журналы и контекстные файлы для переноса чата: они содержат быстро устаревающие статусы и подробности конкретных рабочих сессий.");
  sections.push("- UX patch logs: это журнал разработки, а не самостоятельные пользовательские инструкции; актуальные сводки меню включены отдельно.");
  sections.push("- reports/: машинные результаты проверок, provenance и инвентаризации; часть данных может раскрывать внутренние метаданные.");
  sections.push("- runtime/probes/: исполняемые диагностические скрипты, включая контролируемые и мутационные тесты; они не являются документацией для обычного использования.");
  sections.push("- любые таблицы, выгрузки, реальные данные поставок, резервные копии и runtime snapshots.");
  sections.push("");
  sections.push("Полная инженерная история остаётся в исходном репозитории в каталоге docs/; этот набор ZIP намеренно ограничен.");
  sections.push("");

  fs.writeFileSync(path.join(outputDir, "INDEX_RU.md"), sections.join("\n"), "utf8");
  const indexBytes = fs.readFileSync(path.join(outputDir, "INDEX_RU.md"));
  checksums.push(sha256(indexBytes) + "  INDEX_RU.md");
  fs.writeFileSync(path.join(outputDir, "SHA256SUMS.txt"), checksums.join("\n") + "\n", "utf8");

  return { documents: copied.length, files: copied.map((x) => x.target), outputDir };
}

if (require.main === module) {
  try {
    const result = buildProjectDocs({
      docsDir: path.resolve(process.env.DOCS_SOURCE_DIR || "docs"),
      outputDir: path.resolve(process.env.OUTPUT_DIR || "dist/Project_Docs")
    });
    process.stdout.write("Project Docs ready: " + result.documents + " curated documents\n");
  } catch (error) {
    process.stderr.write((error && error.stack) || String(error));
    process.stderr.write("\n");
    process.exitCode = 1;
  }
}

module.exports = { buildProjectDocs, DOCUMENTS };
