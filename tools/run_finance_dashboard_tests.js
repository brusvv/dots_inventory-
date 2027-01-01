"use strict";

// Data-driven Finance Dashboard tests (RC9 WP-1).
// Every production module is loaded unchanged; only Apps Script services are replaced
// (SpreadsheetApp, Utilities, Session).
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { listAppsScriptFiles } = require("./test_support/gs_file_loader");

const root = path.resolve(__dirname, "..");
const BUSINESS_TIME_ZONE = "Europe/Moscow";

// Apps Script evaluates `new Date(y, m, d)` in the project time zone. The supported
// configuration (enforced by installation preflight) is the business time zone.
process.env.TZ = BUSINESS_TIME_ZONE;

function createHost() {
  const state = { tables: {}, scriptTimeZone: BUSINESS_TIME_ZONE };
  let context;

  function sheet(name) {
    if (!Object.prototype.hasOwnProperty.call(state.tables, name)) return null;
    const schema = context.DI3_TABLE_SCHEMAS[name];
    const rows = state.tables[name];
    return {
      getLastRow: () => rows.length + 1,
      getRange(row, column, numRows = 1, numColumns = 1) {
        if (row < 2 || column < 1 || column - 1 + numColumns > schema.length) {
          throw new Error(`Test sheet ${name}: range outside data area`);
        }
        return {
          getValues: () => rows.slice(row - 2, row - 2 + numRows)
            .map((values) => values.slice(column - 1, column - 1 + numColumns))
        };
      }
    };
  }

  context = vm.createContext({
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: sheet,
        getSpreadsheetTimeZone: () => BUSINESS_TIME_ZONE
      })
    },
    Session: { getScriptTimeZone: () => state.scriptTimeZone },
    Utilities: {
      formatDate(date, timeZone, pattern) {
        const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
          timeZone, year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
        }).formatToParts(date).map((part) => [part.type, part.value]));
        const formats = {
          "yyyy-MM": `${parts.year}-${parts.month}`,
          "yyyy-MM-dd HH:mm:ss": `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`
        };
        if (!formats[pattern]) throw new Error(`Test Utilities.formatDate: unsupported pattern ${pattern}`);
        return formats[pattern];
      }
    }
  });
  // Fixture dates must come from the sandbox realm so `instanceof Date` behaves as in GAS.
  context.di3TestHost = {
    date: (iso) => vm.runInContext(`new Date(${JSON.stringify(iso)})`, context),
    setTables: (tables) => { state.tables = tables; },
    setScriptTimeZone: (zone) => { state.scriptTimeZone = zone; }
  };
  return context;
}

const context = createHost();
const files = listAppsScriptFiles(root, ["src/apps_script"]);
files.push(path.join(root, "tests/apps_script/43_DI3_FinanceDashboardDataTests.gs"));
for (const file of files) {
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file, timeout: 5000 });
}
const result = vm.runInContext("di3RunFinanceDashboardDataTests()", context, { timeout: 30000 });
console.log(JSON.stringify(result, null, 2));
if (result.failed.length || !result.passed) process.exit(1);