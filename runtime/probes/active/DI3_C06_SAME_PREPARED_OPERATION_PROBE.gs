/**
 * C-06 same-PREPARED operation concurrency probe.
 *
 * SAFETY: synthetic C06_TEST_NOOP operation only. The temporary handler writes
 * Script Properties and sleeps; it does not touch Products, stock, FIFO, orders,
 * supplies or business documents. Journal writes are limited to Operations,
 * OperationPayloads and OperationAttempts in a disposable spreadsheet.
 *
 * Runtime probe only: never load this file as a business module or run in production.
 * Copy it into a restored disposable test project with the required operation sheets.
 */
var DI3_TMP_C06_SAME_PREPARED_PREFIX = "DI3_TMP_C06_SAME_PREPARED_";
var DI3_TMP_C06_SAME_PREPARED_TYPE = "C06_TEST_NOOP";

function di3TmpC06SamePreparedCreate(confirmation) {
  if (String(confirmation || "") !== "CREATE_C06_NOOP_TEST_OPERATION") {
    throw new Error("Для создания тестовой операции передай CREATE_C06_NOOP_TEST_OPERATION.");
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ["Operations", "OperationPayloads", "OperationAttempts"].forEach(function (name) {
    if (!ss.getSheetByName(name)) throw new Error("Нет системного листа " + name + ". Ничего не создано.");
  });

  var props = PropertiesService.getScriptProperties();
  var existingId = props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "OPERATION_ID");
  if (existingId) throw new Error("Тестовая операция уже зарегистрирована: " + existingId + ". Сначала выполни di3TmpC06SamePreparedResetForNextRun.");

  var probeId = di3MakeUuid_();
  var runId = di3MakeUuid_();
  var spec = {
    idempotency_key: "C06_NOOP_" + probeId,
    operation_type: DI3_TMP_C06_SAME_PREPARED_TYPE,
    document_type: "C06_PROBE",
    document_id: probeId,
    payload: { probe_id: probeId, run_id: runId, purpose: "same_prepared_concurrency_no_business_side_effects" }
  };
  var record = di3RegisterPreparedOperation_(spec);
  if (String(record.values[5] || "") !== "PREPARED") {
    throw new Error("Операция создана, но не находится в PREPARED: " + record.values[5]);
  }
  props.setProperties({
    DI3_TMP_C06_SAME_PREPARED_OPERATION_ID: String(record.values[0]),
    DI3_TMP_C06_SAME_PREPARED_PROBE_ID: probeId,
    DI3_TMP_C06_SAME_PREPARED_RUN_ID: runId,
    DI3_TMP_C06_SAME_PREPARED_HANDLER_CALLS: "0",
    DI3_TMP_C06_SAME_PREPARED_HANDLER_STARTED: "",
    DI3_TMP_C06_SAME_PREPARED_HANDLER_FINISHED_AT: "",
    DI3_TMP_C06_SAME_PREPARED_RESULT_A: "",
    DI3_TMP_C06_SAME_PREPARED_RESULT_B: ""
  });
  return {
    status: "PREPARED_CREATED",
    operation_id: String(record.values[0]),
    run_id: runId,
    operation_type: DI3_TMP_C06_SAME_PREPARED_TYPE,
    document_type: "C06_PROBE",
    business_data_touched: false
  };
}

/** Clear only this probe's Script Properties after the previous test is terminal.
 * Journal rows are retained as audit history; no business data is touched.
 */
function di3TmpC06SamePreparedResetForNextRun() {
  var props = PropertiesService.getScriptProperties();
  var operationId = props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "OPERATION_ID");
  if (operationId) {
    var rows = di3ReadRowsByColumnValues_("Operations", 0, [operationId]);
    if (!rows || rows.length !== 1) throw new Error("Нельзя сбросить probe: операция не найдена однозначно.");
    var values = rows[0].values || rows[0];
    var status = String(values[5] || "");
    if (["COMMITTED", "REJECTED", "QUARANTINED"].indexOf(status) === -1) {
      throw new Error("Нельзя сбросить probe: предыдущая операция не terminal (" + status + ").");
    }
  }
  var all = props.getProperties();
  Object.keys(all).forEach(function (key) {
    if (key.indexOf(DI3_TMP_C06_SAME_PREPARED_PREFIX) === 0) props.deleteProperty(key);
  });
  var result = { status: "PROBE_PROPERTIES_CLEARED", previous_operation_id: operationId || null,
    journal_rows_preserved: true, business_data_touched: false };
  Logger.log("C06 RESET: " + JSON.stringify(result));
  return result;
}

/** Editor-friendly entry points: select these function names in Apps Script. */
function di3TmpC06SamePreparedCreateTestOperation() {
  return di3TmpC06SamePreparedCreate("CREATE_C06_NOOP_TEST_OPERATION");
}

function di3TmpC06SamePreparedRunA() {
  return di3TmpC06SamePreparedRun("A", "RUN_C06_NOOP_TEST");
}

function di3TmpC06SamePreparedRunB() {
  return di3TmpC06SamePreparedRun("B", "RUN_C06_NOOP_TEST");
}

/**
 * Run role A or B in two separate Apps Script executions.
 * B captures the PREPARED snapshot first, waits for A's handler-start marker,
 * then calls the real executor with that deliberately stale snapshot.
 */
function di3TmpC06SamePreparedRun(role, confirmation) {
  if (String(confirmation || "") !== "RUN_C06_NOOP_TEST") {
    throw new Error("Для запуска передай RUN_C06_NOOP_TEST.");
  }
  role = String(role || "").toUpperCase();
  if (role !== "A" && role !== "B") throw new Error("Роль должна быть A или B.");

  var props = PropertiesService.getScriptProperties();
  var operationId = props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "OPERATION_ID");
  if (!operationId) throw new Error("Сначала создай тестовую PREPARED операцию.");
  var matches = di3ReadRowsByColumnValues_("Operations", 0, [operationId]);
  if (!matches || matches.length !== 1) throw new Error("Для тестовой операции найдено строк: " + (matches ? matches.length : 0));
  var snapshot = di3BuildOperationRecord_(matches[0].row_number, matches[0].values || matches[0]);
  if (String(snapshot.values[5] || "") !== "PREPARED") {
    throw new Error("Снимок должен быть PREPARED до начала обеих сессий; найдено: " + snapshot.values[5]);
  }

  if (role === "B") {
    var deadline = Date.now() + 20000;
    var runId = props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RUN_ID");
    while (props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_STARTED") !== runId &&
           Date.now() < deadline) {
      Utilities.sleep(200);
    }
    if (props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_STARTED") !== runId) {
      throw new Error("Сессия B не увидела старт обработчика A за 20 секунд; executor не вызван.");
    }
  }

  // Apps Script executions have isolated globals. Override only this execution's
  // registry function and restore it in finally; production handler map is unchanged.
  var originalRegistry = di3GetOperationHandlerRegistry_;
  var handler = function (operationRecord, payload) {
    if (String(operationRecord.values[0] || "") !== operationId ||
        String(payload.probe_id || "") !== props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "PROBE_ID") ||
        String(payload.run_id || "") !== props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RUN_ID")) {
      throw new Error("C06 NOOP handler received an unexpected operation or payload.");
    }
    var calls = Number(props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_CALLS") || "0") + 1;
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_CALLS", String(calls));
    var eventId = di3MakeUuid_();
    var event = { event_id: eventId, role: role, run_id: props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RUN_ID"),
      operation_id: operationId, handler_call_number: calls, started_at: new Date().toISOString() };
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_EVENT_" + eventId, JSON.stringify(event));
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_STARTED", event.run_id);
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_STARTED_AT", event.started_at);
    Utilities.sleep(12000);
    event.finished_at = new Date().toISOString();
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_EVENT_" + eventId, JSON.stringify(event));
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_FINISHED_AT", event.finished_at);
    return { status: "C06_NOOP_HANDLER_EXECUTED", handler_call_count: calls, handler_event_id: eventId };
  };

  try {
    di3GetOperationHandlerRegistry_ = function () {
      var registry = originalRegistry();
      registry[DI3_TMP_C06_SAME_PREPARED_TYPE] = handler;
      return registry;
    };
    var result = di3ExecutePreparedOperation_(snapshot);
    var runReport = {
      role: role,
      result: result,
      operation_id: operationId,
      supplied_snapshot_status: String(snapshot.values[5] || ""),
      business_data_touched: false
    };
    props.setProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RESULT_" + role, JSON.stringify(runReport));
    Logger.log("C06 role " + role + ": " + JSON.stringify(runReport));
    return runReport;
  } finally {
    di3GetOperationHandlerRegistry_ = originalRegistry;
  }
}

/** Read-only final report for this isolated probe. */
function di3TmpC06SamePreparedReport() {
  var props = PropertiesService.getScriptProperties();
  var operationId = props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "OPERATION_ID");
  if (!operationId) throw new Error("Тестовая операция не зарегистрирована.");
  var operations = di3ReadRowsByColumnValues_("Operations", 0, [operationId]);
  var payloads = di3ReadRowsByColumnValues_("OperationPayloads", 0, [operationId]);
  var attempts = di3ReadRowsByColumnValues_("OperationAttempts", 1, [operationId]);
  var row = operations && operations.length === 1 ? (operations[0].values || operations[0]) : null;
  function readRoleResult_(role) {
    var raw = props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RESULT_" + role);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return { parse_error: String(e), raw: raw }; }
  }
  var report = {
    operation_id: operationId,
    operation_rows_found: operations ? operations.length : 0,
    operation_status: row ? String(row[5] || "") : null,
    payload_rows_found: payloads ? payloads.length : 0,
    attempt_count: attempts ? attempts.length : 0,
    attempts: (attempts || []).map(function (item) {
      var v = item.values || item;
      return { attempt_id: v[0], attempt_number: v[2], execution_mode: v[5],
        started_at: v[6] instanceof Date ? v[6].toISOString() : String(v[6] || ""),
        finished_at: v[7] instanceof Date ? v[7].toISOString() : String(v[7] || ""),
        result_status: v[8], error_class: v[9], error_message: v[10],
        finished_at_present: !!v[7] };
    }),
    handler_call_count: Number(props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_CALLS") || "0"),
    handler_started: props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_STARTED") ===
      props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RUN_ID"),
    handler_finished: !!props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_FINISHED_AT"),
    run_id: props.getProperty(DI3_TMP_C06_SAME_PREPARED_PREFIX + "RUN_ID"),
    role_a: readRoleResult_("A"),
    role_b: readRoleResult_("B"),
    handler_events: Object.keys(props.getProperties()).filter(function (key) {
      return key.indexOf(DI3_TMP_C06_SAME_PREPARED_PREFIX + "HANDLER_EVENT_") === 0;
    }).map(function (key) {
      try { return JSON.parse(props.getProperty(key)); } catch (e) { return { parse_error: String(e), raw: props.getProperty(key) }; }
    }),
    business_data_touched: false,
    expected: {
      operation_status: "COMMITTED",
      attempt_count: 1,
      handler_call_count: 1,
      role_a_result_status: "C06_NOOP_HANDLER_EXECUTED",
      role_b_result_status: "ALREADY_COMMITTED"
    }
  };
  report.passed = report.operation_rows_found === 1 &&
    report.operation_status === "COMMITTED" &&
    report.payload_rows_found === 1 &&
    report.attempt_count === 1 &&
    report.handler_call_count === 1 &&
    report.handler_started && report.handler_finished &&
    !!report.role_a && !!report.role_a.result &&
    report.role_a.result.status === "C06_NOOP_HANDLER_EXECUTED" &&
    !!report.role_b && !!report.role_b.result &&
    report.role_b.result.status === "ALREADY_COMMITTED" &&
    report.business_data_touched === false;
  Logger.log("C06 SAME-PREPARED REPORT: " + JSON.stringify(report, null, 2));
  return report;
}
