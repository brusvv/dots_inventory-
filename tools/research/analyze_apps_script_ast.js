#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function propertyName(node) {
  if (!node) return null;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return node.text;
  return null;
}

function collectTopLevelSymbols(sourceFile, filePath) {
  const symbols = [];
  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      symbols.push({ name: statement.name.text, kind: "function", line: lineOf(sourceFile, statement), node: statement });
    } else if (ts.isClassDeclaration(statement) && statement.name) {
      symbols.push({ name: statement.name.text, kind: "class", line: lineOf(sourceFile, statement), node: statement });
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue;
        let kind = "variable";
        if (declaration.initializer && (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))) {
          kind = "function-expression";
        }
        symbols.push({ name: declaration.name.text, kind, line: lineOf(sourceFile, declaration), node: declaration });
      }
    }
  }
  return symbols.map(item => ({ ...item, file: filePath }));
}

function analyzeSources(inputs) {
  const files = [];
  const globalSymbols = new Map();
  const duplicateGlobals = [];
  const functionNodes = [];
  const parseErrors = [];

  for (const input of inputs) {
    const filePath = input.path.replace(/\\/g, "/");
    const sourceFile = ts.createSourceFile(filePath, input.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    files.push({ path: filePath, bytes: Buffer.byteLength(input.content, "utf8"), sourceFile });
    for (const diagnostic of sourceFile.parseDiagnostics || []) {
      const pos = diagnostic.start == null ? 0 : diagnostic.start;
      const lc = sourceFile.getLineAndCharacterOfPosition(pos);
      parseErrors.push({
        file: filePath,
        line: lc.line + 1,
        message: ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")
      });
    }
    const symbols = collectTopLevelSymbols(sourceFile, filePath);
    for (const symbol of symbols) {
      const entries = globalSymbols.get(symbol.name) || [];
      entries.push(symbol);
      globalSymbols.set(symbol.name, entries);
      if (symbol.kind === "function" || symbol.kind === "function-expression") {
        const node = symbol.kind === "function" ? symbol.node : symbol.node.initializer;
        functionNodes.push({ sourceFile, file: filePath, name: symbol.name, line: symbol.line, node, global: true });
      }
    }
    // Preserve only public metadata; sourceFile stays internal to the analysis.
    files[files.length - 1].symbols = symbols;
  }

  for (const [name, entries] of globalSymbols) {
    if (entries.length > 1) duplicateGlobals.push({ name, declarations: entries.map(({ node, ...item }) => item) });
  }

  const globalNames = new Set(globalSymbols.keys());
  const callEdges = [];
  const unresolvedCalls = new Map();
  const callbackReferences = [];
  const triggerCandidates = new Set(["onOpen", "onEdit", "onInstall", "doGet", "doPost"]);
  const functionInventory = [];

  function addUnresolved(name, file, line) {
    const key = name;
    const value = unresolvedCalls.get(key) || { name, count: 0, sites: [] };
    value.count++;
    if (value.sites.length < 8) value.sites.push({ file, line });
    unresolvedCalls.set(key, value);
  }

  for (const file of files) {
    for (const symbol of file.symbols) {
      if (triggerCandidates.has(symbol.name) && (symbol.kind === "function" || symbol.kind === "function-expression")) {
        triggerCandidates.add(symbol.name);
      }
    }
  }

  for (const fn of functionNodes) {
    const fnId = fn.file + "::" + fn.name + "@" + fn.line;
    functionInventory.push({ id: fnId, name: fn.name, file: fn.file, line: fn.line });
    const localFunctionNames = new Set();
    const collectLocalFunctions = (node) => {
      if (node !== fn.node && ts.isFunctionDeclaration(node) && node.name) localFunctionNames.add(node.name.text);
      ts.forEachChild(node, collectLocalFunctions);
    };
    if (fn.node.body) collectLocalFunctions(fn.node.body);
    const visit = (node) => {
      if (node !== fn.node && (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node))) {
        // Nested functions are traversed independently only when they are assigned a stable local name.
        const nestedName = ts.isFunctionDeclaration(node) && node.name ? node.name.text : null;
        if (nestedName) {
          const nestedId = fn.file + "::" + fn.name + "/" + nestedName + "@" + lineOf(fn.sourceFile, node);
          functionInventory.push({ id: nestedId, name: nestedName, file: fn.file, line: lineOf(fn.sourceFile, node), local: true });
          const nestedVisit = (child) => {
            if (child !== node && (ts.isFunctionDeclaration(child) || ts.isFunctionExpression(child) || ts.isArrowFunction(child))) return;
            if (ts.isCallExpression(child) && ts.isIdentifier(child.expression)) {
              const target = child.expression.text;
              const line = lineOf(fn.sourceFile, child);
              if (globalNames.has(target)) {
                callEdges.push({ from: nestedId, to: target, file: fn.file, line, crossFile: globalSymbols.get(target).some(x => x.file !== fn.file) });
              } else if (!localFunctionNames.has(target)) addUnresolved(target, fn.file, line);
            }
            ts.forEachChild(child, nestedVisit);
          };
          if (node.body) nestedVisit(node.body);
          return;
        }
      }
      if (ts.isCallExpression(node)) {
        const line = lineOf(fn.sourceFile, node);
        if (ts.isIdentifier(node.expression)) {
          const target = node.expression.text;
          if (globalNames.has(target)) {
            callEdges.push({ from: fnId, to: target, file: fn.file, line, crossFile: globalSymbols.get(target).some(x => x.file !== fn.file) });
          } else if (!localFunctionNames.has(target)) addUnresolved(target, fn.file, line);
        }

        const expr = node.expression;
        const method = ts.isPropertyAccessExpression(expr) ? expr.name.text : null;
        let handlerArg = null;
        let handlerType = null;
        if (method === "addItem" && node.arguments.length >= 2 && ts.isStringLiteral(node.arguments[1])) {
          handlerArg = node.arguments[1].text;
          handlerType = "menu-handler";
        } else if (method === "newTrigger" && node.arguments.length >= 1 && ts.isStringLiteral(node.arguments[0])) {
          handlerArg = node.arguments[0].text;
          handlerType = "trigger-handler";
        } else if (method === "setHandlerFunction" && node.arguments.length >= 1 && ts.isStringLiteral(node.arguments[0])) {
          handlerArg = node.arguments[0].text;
          handlerType = "registered-handler";
        }
        if (handlerArg) {
          callbackReferences.push({
            type: handlerType,
            name: handlerArg,
            file: fn.file,
            line,
            resolved: globalNames.has(handlerArg)
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    if (fn.node.body) visit(fn.node.body);
  }

  for (const file of files) {
    for (const symbol of file.symbols) {
      if (triggerCandidates.has(symbol.name)) {
        callbackReferences.push({ type: "conventional-trigger", name: symbol.name, file: symbol.file, line: symbol.line, resolved: true });
      }
    }
  }

  const symbolList = [...globalSymbols.entries()].flatMap(([name, declarations]) =>
    declarations.map(({ node, ...declaration }) => ({ name, ...declaration }))
  );
  const uniqueEdges = new Map();
  for (const edge of callEdges) {
    const key = [edge.from, edge.to, edge.file, edge.line].join("|");
    uniqueEdges.set(key, edge);
  }
  const edges = [...uniqueEdges.values()];
  const fileEdgesMap = new Map();
  for (const edge of edges.filter(x => x.crossFile)) {
    const fromFile = edge.from.split("::")[0];
    const toFile = globalSymbols.get(edge.to).find(x => x.file !== fromFile)?.file;
    if (!toFile) continue;
    const key = fromFile + " -> " + toFile;
    fileEdgesMap.set(key, (fileEdgesMap.get(key) || 0) + 1);
  }

  return {
    format: "dots-inventory-apps-script-ast-audit/v1",
    parser: "TypeScript compiler API",
    files: files.map(file => ({ path: file.path, bytes: file.bytes, topLevelSymbols: file.symbols.length, symbols: file.symbols.map(({ node, ...item }) => item) })),
    totals: {
      files: files.length,
      topLevelSymbols: symbolList.length,
      uniqueGlobalNames: globalSymbols.size,
      functionDeclarations: symbolList.filter(x => x.kind === "function" || x.kind === "function-expression").length,
      duplicateGlobalNames: duplicateGlobals.length,
      functionCallEdges: edges.length,
      crossFileCallEdges: edges.filter(x => x.crossFile).length,
      callbackReferences: callbackReferences.length,
      unresolvedCallbackReferences: callbackReferences.filter(x => !x.resolved).length,
      parseErrors: parseErrors.length
    },
    duplicateGlobals,
    functionInventory,
    callEdges: edges,
    fileDependencies: [...fileEdgesMap.entries()].map(([edge, calls]) => ({ edge, calls })).sort((a,b) => b.calls-a.calls),
    callbackReferences,
    unresolvedDirectCalls: [...unresolvedCalls.values()].sort((a,b) => b.count-a.count),
    parseErrors
  };
}

function walkGs(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walkGs(full));
    else if (entry.isFile() && entry.name.endsWith(".gs")) result.push(full);
  }
  return result;
}

function parseArgs(argv) {
  const args = { sourceDir: "src/apps_script", format: "summary" };
  for (let i=0;i<argv.length;i++) {
    if (argv[i] === "--source-dir") args.sourceDir = argv[++i];
    else if (argv[i] === "--format") args.format = argv[++i];
    else if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--help") args.help = true;
    else throw new Error("Unknown argument: " + argv[i]);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write("Usage: node tools/research/analyze_apps_script_ast.js [--source-dir src/apps_script] [--format summary|json] [--out report.json]\n");
    return;
  }
  const sourceDir = path.resolve(args.sourceDir);
  const inputs = walkGs(sourceDir).map(file => ({ path: path.relative(process.cwd(), file), content: fs.readFileSync(file, "utf8") }));
  const report = analyzeSources(inputs);
  if (args.out) fs.writeFileSync(args.out, JSON.stringify(report, null, 2) + "\n");
  if (args.format === "json") process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  else if (args.format === "summary") {
    process.stdout.write([
      "Apps Script AST audit",
      "Files: " + report.totals.files,
      "Top-level symbols: " + report.totals.topLevelSymbols,
      "Unique global names: " + report.totals.uniqueGlobalNames,
      "Function call edges: " + report.totals.functionCallEdges,
      "Cross-file call edges: " + report.totals.crossFileCallEdges,
      "Duplicate global names: " + report.totals.duplicateGlobalNames,
      "Callback references: " + report.totals.callbackReferences,
      "Unresolved callback references: " + report.totals.unresolvedCallbackReferences,
      "Unresolved direct call names: " + report.unresolvedDirectCalls.length,
      "Parse errors: " + report.totals.parseErrors,
      "",
      "Top cross-file dependencies:",
      ...(report.fileDependencies.slice(0, 15).map(item => "  " + item.edge + ": " + item.calls)),
      "",
      "Most frequent unresolved direct calls (often platform APIs or dynamic/local calls; manual classification required):",
      ...(report.unresolvedDirectCalls.slice(0, 15).map(item => "  " + item.name + ": " + item.count))
    ].join("\n") + "\n");
  } else throw new Error("Unsupported format: " + args.format);
  if (report.totals.parseErrors) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); } catch (error) {
    process.stderr.write(String(error.stack || error) + "\n");
    process.exitCode = 1;
  }
}

module.exports = { analyzeSources };
