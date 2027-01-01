#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const STANDARD_GLOBAL_CALL_NAMES = new Set([
  "Boolean",
  "Error",
  "Number",
  "String",
  "encodeURIComponent",
  "isNaN"
]);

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
        symbols.push({
          name: declaration.name.text,
          kind,
          declarationKind: (statement.declarationList.flags & ts.NodeFlags.Const) ? "const" : ((statement.declarationList.flags & ts.NodeFlags.Let) ? "let" : "var"),
          line: lineOf(sourceFile, declaration),
          node: declaration
        });
      }
    }
  }
  return symbols.map(item => ({ ...item, file: filePath }));
}

function stronglyConnectedComponents(nodes, edges) {
  const adjacency = new Map(nodes.map(node => [node, []]));
  for (const edge of edges) {
    if (adjacency.has(edge.from) && adjacency.has(edge.to)) adjacency.get(edge.from).push(edge.to);
  }
  let index = 0;
  const stack = [];
  const onStack = new Set();
  const indices = new Map();
  const lowLinks = new Map();
  const components = [];

  function connect(node) {
    indices.set(node, index);
    lowLinks.set(node, index);
    index++;
    stack.push(node);
    onStack.add(node);

    for (const next of adjacency.get(node) || []) {
      if (!indices.has(next)) {
        connect(next);
        lowLinks.set(node, Math.min(lowLinks.get(node), lowLinks.get(next)));
      } else if (onStack.has(next)) {
        lowLinks.set(node, Math.min(lowLinks.get(node), indices.get(next)));
      }
    }

    if (lowLinks.get(node) === indices.get(node)) {
      const component = [];
      let current;
      do {
        current = stack.pop();
        onStack.delete(current);
        component.push(current);
      } while (current !== node);
      components.push(component.sort());
    }
  }

  for (const node of nodes) if (!indices.has(node)) connect(node);
  return components;
}

function findShortestCycle(component, edges) {
  const members = new Set(component);
  const adjacency = new Map(component.map(node => [node, []]));
  for (const edge of edges) {
    if (members.has(edge.from) && members.has(edge.to)) adjacency.get(edge.from).push(edge.to);
  }
  let best = null;

  for (const edge of edges) {
    if (!members.has(edge.from) || !members.has(edge.to)) continue;
    if (edge.from === edge.to) return [edge.from, edge.from];
    const queue = [edge.to];
    const previous = new Map([[edge.to, null]]);
    let found = false;
    for (let cursor = 0; cursor < queue.length && !found; cursor++) {
      const current = queue[cursor];
      for (const next of adjacency.get(current) || []) {
        if (previous.has(next)) continue;
        previous.set(next, current);
        if (next === edge.from) {
          found = true;
          break;
        }
        queue.push(next);
      }
    }
    if (!found) continue;
    const path = [];
    let current = edge.from;
    while (current !== null) {
      path.push(current);
      current = previous.get(current);
    }
    path.reverse();
    const cycle = [edge.from, ...path];
    if (!best || cycle.length < best.length) best = cycle;
  }
  return best;
}

function analyzeSources(inputs, runnerInputs = []) {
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
  const globalWrites = [];
  const memberCalls = [];
  const dynamicDispatch = [];
  const operationHandlers = [];
  const htmlRpcCalls = [];
  const globalVariableKinds = [];
  const globalDeclarations = [];

  for (const [name, declarations] of globalSymbols) {
    for (const declaration of declarations) {
      globalDeclarations.push({
        name,
        file: declaration.file,
        line: declaration.line,
        kind: declaration.kind,
        declarationKind: declaration.declarationKind || null
      });
      if (declaration.kind === "variable" || declaration.kind === "function-expression") {
        globalVariableKinds.push({
          name,
          file: declaration.file,
          line: declaration.line,
          declarationKind: declaration.declarationKind || null,
          initializerKind: declaration.kind
        });
      }
    }
  }

  function isTestSource(filePath) {
    return /(?:Tests|Test)\.gs$/i.test(filePath);
  }

  function sourceKindForFile(filePath) {
    if (isTestSource(filePath)) return "test";
    if (/47_DI3_GitHubInstallLifecycleProbe\.gs$/i.test(filePath)) return "probe";
    return "application";
  }

  function rootIdentifier(node) {
    let current = node;
    while (current && (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current))) {
      current = current.expression;
    }
    return current && ts.isIdentifier(current) ? current.text : null;
  }

  function collectBindingNames(node, output = new Set()) {
    if (!node) return output;
    if (ts.isIdentifier(node)) output.add(node.text);
    else if (ts.isObjectBindingPattern(node) || ts.isArrayBindingPattern(node)) {
      for (const element of node.elements) {
        if (ts.isBindingElement(element)) collectBindingNames(element.name, output);
      }
    }
    return output;
  }

  const functionLocalNames = new WeakMap();
  function getFunctionLocalNames(fnNode) {
    if (functionLocalNames.has(fnNode)) return functionLocalNames.get(fnNode);
    const names = new Set();
    if (fnNode.name && ts.isIdentifier(fnNode.name)) names.add(fnNode.name.text);
    for (const parameter of fnNode.parameters || []) collectBindingNames(parameter.name, names);
    const scan = child => {
      if (child !== fnNode.body && (
        ts.isFunctionDeclaration(child) ||
        ts.isFunctionExpression(child) ||
        ts.isArrowFunction(child) ||
        ts.isMethodDeclaration(child)
      )) {
        if (ts.isFunctionDeclaration(child) && child.name) names.add(child.name.text);
        return;
      }
      if (ts.isVariableDeclaration(child)) collectBindingNames(child.name, names);
      if (ts.isClassDeclaration(child) && child.name) names.add(child.name.text);
      if (ts.isCatchClause(child) && child.variableDeclaration) collectBindingNames(child.variableDeclaration.name, names);
      ts.forEachChild(child, scan);
    };
    if (fnNode.body) scan(fnNode.body);
    functionLocalNames.set(fnNode, names);
    return names;
  }

  function isFunctionLikeNode(node) {
    return ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node) ||
      ts.isMethodDeclaration(node);
  }

  function isPotentialCallableInitializer(node) {
    if (!node) return false;
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return true;
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) return true;
    if (ts.isIdentifier(node)) {
      return globalNames.has(node.text) || STANDARD_GLOBAL_CALL_NAMES.has(node.text);
    }
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node)) {
      return isPotentialCallableInitializer(node.expression);
    }
    if (ts.isBinaryExpression(node) && [
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.QuestionQuestionToken,
      ts.SyntaxKind.AmpersandAmpersandToken
    ].includes(node.operatorToken.kind)) {
      return isPotentialCallableInitializer(node.left) || isPotentialCallableInitializer(node.right);
    }
    if (ts.isConditionalExpression(node)) {
      return isPotentialCallableInitializer(node.whenTrue) || isPotentialCallableInitializer(node.whenFalse);
    }
    return false;
  }

  function hasFunctionScopedVarCallable(functionNode, name) {
    let found = false;
    const scan = child => {
      if (found) return;
      if (child !== functionNode.body && isFunctionLikeNode(child)) return;
      if (
        ts.isVariableDeclaration(child) &&
        ts.isIdentifier(child.name) &&
        child.name.text === name &&
        isPotentialCallableInitializer(child.initializer) &&
        ts.isVariableDeclarationList(child.parent) &&
        (child.parent.flags & ts.NodeFlags.Var)
      ) {
        found = true;
        return;
      }
      ts.forEachChild(child, scan);
    };
    if (functionNode.body) scan(functionNode.body);
    return found;
  }

  function isLocalCallableBinding(callNode, name) {
    let current = callNode.parent;
    while (current) {
      if (ts.isBlock(current)) {
        for (const statement of current.statements) {
          if (ts.isFunctionDeclaration(statement) && statement.name && statement.name.text === name) return true;
          if (!ts.isVariableStatement(statement)) continue;
          for (const declaration of statement.declarationList.declarations) {
            if (
              ts.isIdentifier(declaration.name) &&
              declaration.name.text === name &&
              isPotentialCallableInitializer(declaration.initializer)
            ) return true;
          }
        }
      }
      if (ts.isCatchClause(current) && current.variableDeclaration) {
        const catchNames = collectBindingNames(current.variableDeclaration.name);
        if (catchNames.has(name)) return true;
      }
      if (isFunctionLikeNode(current)) {
        if (current.name && ts.isIdentifier(current.name) && current.name.text === name) return true;
        for (const parameter of current.parameters || []) {
          if (collectBindingNames(parameter.name).has(name)) return true;
        }
        if (hasFunctionScopedVarCallable(current, name)) return true;
      }
      current = current.parent;
    }
    return false;
  }

  function getDynamicCallableAlias(callNode, name) {
    let current = callNode.parent;
    while (current) {
      if (ts.isBlock(current)) {
        for (const statement of current.statements) {
          if (!ts.isVariableStatement(statement)) continue;
          for (const declaration of statement.declarationList.declarations) {
            if (
              ts.isIdentifier(declaration.name) &&
              declaration.name.text === name &&
              declaration.initializer &&
              isPotentialCallableInitializer(declaration.initializer) &&
              !ts.isArrowFunction(declaration.initializer) &&
              !ts.isFunctionExpression(declaration.initializer)
            ) {
              return { initializer: declaration.initializer };
            }
          }
        }
      }
      current = current.parent;
    }
    return null;
  }

  function classifyDynamicCallableAlias(owner, name) {
    if (owner === "di3ExecutePreparedOperationLocked_" && name === "handler") return "operation-handler-registry";
    if (
      owner === "di3EnsureInitialSupplyDraftStatusHistory_" &&
      ["readHistory", "verifyHistoryId", "ensureEvent"].includes(name)
    ) return "dependency-injected-callback";
    return "dynamic-local-callable-alias";
  }

  function recordDynamicCallableAlias(callNode, name, alias, owner, filePath, sourceFile) {
    dynamicDispatch.push({
      kind: "local-callable-alias",
      classification: classifyDynamicCallableAlias(owner, name),
      bindingName: name,
      targetExpression: alias.initializer.getText(sourceFile),
      file: filePath,
      line: lineOf(sourceFile, callNode),
      owner,
      sourceKind: sourceKindForFile(filePath)
    });
  }

  function getDynamicCallableAlias(callNode, name) {
    let current = callNode.parent;
    while (current) {
      if (ts.isBlock(current)) {
        for (const statement of current.statements) {
          if (!ts.isVariableStatement(statement)) continue;
          for (const declaration of statement.declarationList.declarations) {
            if (
              ts.isIdentifier(declaration.name) &&
              declaration.name.text === name &&
              declaration.initializer &&
              isPotentialCallableInitializer(declaration.initializer) &&
              !ts.isArrowFunction(declaration.initializer) &&
              !ts.isFunctionExpression(declaration.initializer)
            ) {
              return { initializer: declaration.initializer };
            }
          }
        }
      }
      current = current.parent;
    }
    return null;
  }

  function classifyDynamicCallableAlias(owner, name) {
    if (owner === "di3ExecutePreparedOperationLocked_" && name === "handler") return "operation-handler-registry";
    if (
      owner === "di3EnsureInitialSupplyDraftStatusHistory_" &&
      ["readHistory", "verifyHistoryId", "ensureEvent"].includes(name)
    ) return "dependency-injected-callback";
    return "dynamic-local-callable-alias";
  }

  function recordDynamicCallableAlias(callNode, name, alias, owner) {
    dynamicDispatch.push({
      kind: "local-callable-alias",
      classification: classifyDynamicCallableAlias(owner, name),
      bindingName: name,
      targetExpression: alias.initializer.getText(file.sourceFile),
      file: file.path,
      line: lineOf(file.sourceFile, callNode),
      owner,
      sourceKind: sourceKindForFile(file.path)
    });
  }

  function hasFunctionScopedVarBinding(functionNode, name) {
    let found = false;
    const scan = child => {
      if (found) return;
      if (child !== functionNode.body && isFunctionLikeNode(child)) return;
      if (
        ts.isVariableDeclaration(child) &&
        ts.isVariableDeclarationList(child.parent) &&
        (child.parent.flags & ts.NodeFlags.Var) &&
        collectBindingNames(child.name).has(name)
      ) {
        found = true;
        return;
      }
      ts.forEachChild(child, scan);
    };
    if (functionNode.body) scan(functionNode.body);
    return found;
  }

  function isLocalBindingInLexicalScope(node, name) {
    let current = node.parent;
    while (current) {
      if (ts.isBlock(current)) {
        for (const statement of current.statements) {
          if (ts.isFunctionDeclaration(statement) && statement.name && statement.name.text === name) return true;
          if (ts.isClassDeclaration(statement) && statement.name && statement.name.text === name) return true;
          if (ts.isVariableStatement(statement)) {
            for (const declaration of statement.declarationList.declarations) {
              if (collectBindingNames(declaration.name).has(name)) return true;
            }
          }
        }
      }
      if (ts.isForStatement(current) && current.initializer && ts.isVariableDeclarationList(current.initializer)) {
        for (const declaration of current.initializer.declarations) {
          if (collectBindingNames(declaration.name).has(name)) return true;
        }
      }
      if (ts.isCatchClause(current) && current.variableDeclaration && collectBindingNames(current.variableDeclaration.name).has(name)) return true;
      if (isFunctionLikeNode(current)) {
        if (current.name && ts.isIdentifier(current.name) && current.name.text === name) return true;
        for (const parameter of current.parameters || []) {
          if (collectBindingNames(parameter.name).has(name)) return true;
        }
        if (hasFunctionScopedVarBinding(current, name)) return true;
      }
      current = current.parent;
    }
    return false;
  }

  function isShadowedByLocal(node, name) {
    let current = node.parent;
    while (current) {
      if (isFunctionLikeNode(current)) {
        if (getFunctionLocalNames(current).has(name)) return true;
      }
      current = current.parent;
    }
    return false;
  }

  function isKnownStandardGlobalCall(node, name) {
    return STANDARD_GLOBAL_CALL_NAMES.has(name) && !isLocalBindingInLexicalScope(node, name);
  }

  function assignmentTargets(node, output = []) {
    if (!node) return output;
    if (ts.isIdentifier(node)) output.push({ name: node.text, member: false });
    else if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const root = rootIdentifier(node);
      if (root) output.push({ name: root, member: true });
    } else if (ts.isArrayLiteralExpression(node) || ts.isObjectLiteralExpression(node)) {
      for (const element of node.elements || node.properties || []) {
        if (ts.isShorthandPropertyAssignment(element)) output.push({ name: element.name.text, member: false });
        else if (ts.isPropertyAssignment(element)) assignmentTargets(element.initializer, output);
        else if (element.name && ts.isComputedPropertyName(element.name)) assignmentTargets(element.name.expression, output);
        else if (element.expression) assignmentTargets(element.expression, output);
        else assignmentTargets(element, output);
      }
    }
    return output;
  }

  for (const file of files) {
    const inspectSpecialForms = (node, owner = "<top-level>") => {
      let currentOwner = owner;
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
        currentOwner = node.name && ts.isIdentifier(node.name) ? node.name.text : "<anonymous>";
      }
      if (ts.isObjectLiteralExpression(node) && /registry/i.test(currentOwner)) {
        for (const property of node.properties) {
          if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.initializer)) continue;
          const key = propertyName(property.name);
          const handler = property.initializer.text;
          operationHandlers.push({
            registry: currentOwner,
            operationType: key,
            handler,
            file: file.path,
            line: lineOf(file.sourceFile, property),
            resolved: globalNames.has(handler)
          });
        }
      }
      if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isStringLiteral(node)) {
        const raw = node.text;
        if (raw.includes("google.script.run")) {
          const scriptBlocks = [...raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
          for (let scriptIndex = 0; scriptIndex < scriptBlocks.length; scriptIndex++) {
            const scriptSource = ts.createSourceFile(
              file.path + "#inline-script-" + scriptIndex,
              scriptBlocks[scriptIndex][1],
              ts.ScriptTarget.Latest,
              true,
              ts.ScriptKind.JS
            );
            const hasGoogleScriptRun = expression => {
              if (ts.isCallExpression(expression)) return hasGoogleScriptRun(expression.expression);
              if (!ts.isPropertyAccessExpression(expression)) return false;
              if (
                expression.name.text === "run" &&
                ts.isPropertyAccessExpression(expression.expression) &&
                expression.expression.name.text === "script" &&
                ts.isIdentifier(expression.expression.expression) &&
                expression.expression.expression.text === "google"
              ) return true;
              return hasGoogleScriptRun(expression.expression);
            };
            const visitScript = child => {
              if (ts.isCallExpression(child) && ts.isPropertyAccessExpression(child.expression) && hasGoogleScriptRun(child.expression.expression)) {
                const method = child.expression.name.text;
                if (!["withSuccessHandler", "withFailureHandler", "withUserObject"].includes(method)) {
                  htmlRpcCalls.push({
                    method,
                    file: file.path,
                    line: lineOf(file.sourceFile, node),
                    resolved: globalNames.has(method)
                  });
                }
              }
              ts.forEachChild(child, visitScript);
            };
            visitScript(scriptSource);
          }
        }
      }
      ts.forEachChild(node, child => inspectSpecialForms(child, currentOwner));
    };
    inspectSpecialForms(file.sourceFile);
  }

  for (const file of files) {
    const visit = (node, owner = "<top-level>") => {
      let currentOwner = owner;
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) {
        const name = node.name && ts.isIdentifier(node.name) ? node.name.text : "<anonymous>";
        currentOwner = name + "@" + lineOf(file.sourceFile, node);
      }

      let writeOperator = null;
      let targetNode = null;
      if (ts.isBinaryExpression(node) && ts.isAssignmentOperator(node.operatorToken.kind)) {
        writeOperator = node.operatorToken.getText(file.sourceFile);
        targetNode = node.left;
      } else if (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) {
        if (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken) {
          writeOperator = node.operator === ts.SyntaxKind.PlusPlusToken ? "++" : "--";
          targetNode = node.operand;
        }
      } else if ((ts.isForInStatement(node) || ts.isForOfStatement(node)) && (ts.isIdentifier(node.initializer) || ts.isVariableDeclaration(node.initializer))) {
        targetNode = ts.isVariableDeclaration(node.initializer) ? node.initializer.name : node.initializer;
        writeOperator = ts.isForInStatement(node) ? "for-in" : "for-of";
      }

      if (targetNode) {
        for (const target of assignmentTargets(targetNode)) {
          if (!globalNames.has(target.name) || isShadowedByLocal(node, target.name)) continue;
          globalWrites.push({
            name: target.name,
            file: file.path,
            line: lineOf(file.sourceFile, node),
            owner: currentOwner,
            operator: writeOperator,
            writeKind: target.member ? "global-object-member-mutation" : "global-binding-write",
            sourceKind: sourceKindForFile(file.path)
          });
        }
      }

      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const expression = node.expression;
        if (ts.isPropertyAccessExpression(expression)) {
          const receiver = rootIdentifier(expression.expression);
          if (receiver && globalNames.has(receiver)) {
            memberCalls.push({
              receiver,
              method: expression.name.text,
              file: file.path,
              line: lineOf(file.sourceFile, node),
              owner: currentOwner
            });
          }
          if (["call", "apply", "bind"].includes(expression.name.text)) {
            const targetExpression = expression.expression.getText(file.sourceFile);
            const classification = expression.name.text === "call" && targetExpression === "Object.prototype.hasOwnProperty"
              ? "own-property-check"
              : targetExpression.endsWith(".push")
                ? "array-push"
                : "generic-function-method";
            dynamicDispatch.push({
              kind: "function-" + expression.name.text,
              classification,
              targetExpression,
              file: file.path,
              line: lineOf(file.sourceFile, node),
              owner: currentOwner,
              sourceKind: sourceKindForFile(file.path)
            });
          }
        } else if (ts.isElementAccessExpression(expression)) {
          const receiver = rootIdentifier(expression.expression);
          dynamicDispatch.push({
            kind: "computed-call",
            classification: ["DI3_FIFO_REPLAY_PROJECTION_HOOKS_", "DI3_ORDER_WORKSPACE_PROJECTION_HOOKS_"].includes(receiver)
              ? "projection-hook-registry"
              : "computed-call",
            file: file.path,
            line: lineOf(file.sourceFile, node),
            owner: currentOwner,
            receiver,
            property: expression.argumentExpression && ts.isStringLiteral(expression.argumentExpression) ? expression.argumentExpression.text : "<computed>",
            sourceKind: sourceKindForFile(file.path)
          });
        } else if (ts.isIdentifier(expression) && ["eval", "Function"].includes(expression.text)) {
          dynamicDispatch.push({
            kind: expression.text,
            classification: "dynamic-code-evaluation",
            file: file.path,
            line: lineOf(file.sourceFile, node),
            owner: currentOwner,
            sourceKind: sourceKindForFile(file.path)
          });
        }
      }

      ts.forEachChild(node, child => visit(child, currentOwner));
    };
    visit(file.sourceFile);
  }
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
              const alias = getDynamicCallableAlias(child, target);
              if (alias) recordDynamicCallableAlias(child, target, alias, nestedName, fn.file, fn.sourceFile);
              else if (isLocalCallableBinding(child, target)) {
                // Local function declarations, parameters and function-valued bindings shadow globals.
              } else if (isLocalBindingInLexicalScope(child, target)) {
                addUnresolved(target, fn.file, line);
              } else if (globalNames.has(target)) {
                callEdges.push({ from: nestedId, to: target, file: fn.file, line, crossFile: globalSymbols.get(target).some(x => x.file !== fn.file) });
              } else if (!isKnownStandardGlobalCall(child, target)) {
                addUnresolved(target, fn.file, line);
              }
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
          const alias = getDynamicCallableAlias(node, target);
          if (alias) recordDynamicCallableAlias(node, target, alias, fn.name, fn.file, fn.sourceFile);
          else if (isLocalCallableBinding(node, target)) {
            // Local function declarations, parameters and function-valued bindings shadow globals.
          } else if (isLocalBindingInLexicalScope(node, target)) {
            addUnresolved(target, fn.file, line);
          } else if (globalNames.has(target)) {
            callEdges.push({ from: fnId, to: target, file: fn.file, line, crossFile: globalSymbols.get(target).some(x => x.file !== fn.file) });
          } else if (!isKnownStandardGlobalCall(node, target)) {
            addUnresolved(target, fn.file, line);
          }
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
  const crossModulePrivateCalls = edges.flatMap(edge => {
    if (!edge.crossFile || !edge.to.endsWith("_") || sourceKindForFile(edge.file) !== "application") return [];
    const target = globalSymbols.get(edge.to)?.find(entry =>
      entry.file !== edge.file && sourceKindForFile(entry.file) === "application"
    );
    if (!target) return [];
    return [{
      from: edge.from,
      to: edge.to,
      fromFile: edge.file,
      toFile: target.file,
      line: edge.line
    }];
  }).sort((left, right) =>
    left.fromFile.localeCompare(right.fromFile) ||
    left.toFile.localeCompare(right.toFile) ||
    left.to.localeCompare(right.to) ||
    left.line - right.line
  );

  const privateTargetCounts = new Map();
  const privatePairCounts = new Map();
  const privateCallerFiles = new Set();
  for (const item of crossModulePrivateCalls) {
    privateTargetCounts.set(item.to, (privateTargetCounts.get(item.to) || 0) + 1);
    const pair = item.fromFile + " -> " + item.toFile;
    privatePairCounts.set(pair, (privatePairCounts.get(pair) || 0) + 1);
    privateCallerFiles.add(item.fromFile);
  }
  const crossModulePrivateCallSummary = {
    uniqueTargetFunctions: privateTargetCounts.size,
    uniqueCallerFiles: privateCallerFiles.size,
    uniqueFilePairs: privatePairCounts.size,
    topTargets: [...privateTargetCounts.entries()]
      .map(([name, calls]) => ({ name, calls }))
      .sort((left, right) => right.calls - left.calls || left.name.localeCompare(right.name)),
    topFilePairs: [...privatePairCounts.entries()]
      .map(([pair, calls]) => ({ pair, calls }))
      .sort((left, right) => right.calls - left.calls || left.pair.localeCompare(right.pair))
  };
  const fileEdgesMap = new Map();
  const dependencyEdgeCounts = new Map();
  for (const edge of edges.filter(x => x.crossFile)) {
    const fromFile = edge.file;
    const toFile = globalSymbols.get(edge.to).find(x => x.file !== fromFile)?.file;
    if (!toFile) continue;
    const key = fromFile + " -> " + toFile;
    fileEdgesMap.set(key, (fileEdgesMap.get(key) || 0) + 1);
    const value = dependencyEdgeCounts.get(key) || {
      from: fromFile,
      to: toFile,
      calls: 0,
      fromKind: sourceKindForFile(fromFile),
      toKind: sourceKindForFile(toFile)
    };
    value.calls++;
    dependencyEdgeCounts.set(key, value);
  }

  const dependencyEdges = [...dependencyEdgeCounts.values()];
  const applicationFiles = files.map(file => file.path).filter(file => sourceKindForFile(file) === "application");
  const testFiles = files.map(file => file.path).filter(isTestSource);
  const probeFiles = files.map(file => file.path).filter(file => sourceKindForFile(file) === "probe");
  const applicationFileEdges = dependencyEdges.filter(edge => edge.fromKind === "application" && edge.toKind === "application");
  const testToApplicationEdges = dependencyEdges.filter(edge => edge.fromKind === "test" && edge.toKind === "application");
  const applicationToTestEdges = dependencyEdges.filter(edge => edge.fromKind === "application" && edge.toKind === "test");
  const testToTestEdges = dependencyEdges.filter(edge => edge.fromKind === "test" && edge.toKind === "test");
  const probeToApplicationEdges = dependencyEdges.filter(edge => edge.fromKind === "probe" && edge.toKind === "application");
  const applicationToProbeEdges = dependencyEdges.filter(edge => edge.fromKind === "application" && edge.toKind === "probe");
  const probeToTestEdges = dependencyEdges.filter(edge => edge.fromKind === "probe" && edge.toKind === "test");
  const productionComponents = stronglyConnectedComponents(applicationFiles, applicationFileEdges.map(edge => ({ from: edge.from, to: edge.to })));
  const productionStronglyConnectedComponents = productionComponents.filter(component =>
    component.length > 1 || applicationFileEdges.some(edge => edge.from === component[0] && edge.to === component[0])
  );
  const representativeProductionCycles = productionStronglyConnectedComponents.map(component => ({
    component,
    path: findShortestCycle(component, applicationFileEdges)
  }));

  const sheetRangeBindings = [];
  const rangeOperationCalls = [];

  function resolveSheetReference(expression, sheetAliases, sourceFile) {
    if (!expression) return null;
    if (ts.isIdentifier(expression) && sheetAliases.has(expression.text)) return sheetAliases.get(expression.text);
    if (ts.isCallExpression(expression) && ts.isPropertyAccessExpression(expression.expression) && expression.expression.name.text === "getSheetByName") {
      const arg = expression.arguments[0];
      return arg ? literalOrExpression(arg, sourceFile) : null;
    }
    if (ts.isCallExpression(expression) && ts.isIdentifier(expression.expression) && expression.expression.text === "di3GetSheetOrThrow_") {
      const arg = expression.arguments[0];
      return arg ? literalOrExpression(arg, sourceFile) : null;
    }
    return null;
  }

  function resolveRangeReference(expression, sheetAliases, rangeAliases, sourceFile) {
    if (!expression) return null;
    if (ts.isIdentifier(expression) && rangeAliases.has(expression.text)) return rangeAliases.get(expression.text);
    if (ts.isCallExpression(expression) && ts.isPropertyAccessExpression(expression.expression) && expression.expression.name.text === "getRange") {
      const sheetTarget = resolveSheetReference(expression.expression.expression, sheetAliases, sourceFile);
      if (sheetTarget === null) return null;
      const args = expression.arguments.map(arg => literalOrExpression(arg, sourceFile));
      return {
        sheetTarget,
        rangeA1: expression.arguments[0] && ts.isStringLiteral(expression.arguments[0]) ? expression.arguments[0].text : null,
        rangeArguments: args
      };
    }
    return null;
  }

  const schemaTables = new Set();
  const tableHelperCalls = [];
  const sheetLookupCalls = [];
  const rangeCalls = [];
  const sheetMethodCalls = [];
  const serviceCalls = [];
  const serviceRoots = new Set([
    "SpreadsheetApp", "Sheets", "DriveApp", "PropertiesService", "LockService",
    "ScriptApp", "HtmlService", "UrlFetchApp", "Utilities", "Session",
    "CacheService", "ContentService", "FormApp", "GmailApp", "MailApp"
  ]);
  const sheetReadMethods = new Set([
    "getValue", "getValues", "getDisplayValue", "getDisplayValues", "getDataRange",
    "getLastRow", "getLastColumn", "getMaxRows", "getMaxColumns", "getSheetValues"
  ]);
  const sheetWriteMethods = new Set([
    "setValue", "setValues", "appendRow", "clear", "clearContent", "clearFormats",
    "clearDataValidations", "deleteRows", "insertRowsAfter", "insertRowsBefore",
    "deleteColumns", "insertColumnsAfter", "setNumberFormat", "setDataValidation",
    "setNote", "setNotes", "setBackground", "setFontWeight", "setFontColor",
    "setFontSize", "merge", "breakApart", "setFrozenRows", "setFrozenColumns",
    "hideSheet", "showSheet", "copyTo"
  ]);
  const tableHelperPattern = /^di3(?:GetSheetOrThrow|ReadTable|ReadRows|ReadRow|ReadTaggedRows|ReadLedger|AppendTableRows|ApplyContiguousRowUpdates|FindRow|GetHeaderMap|GetAppMeta|SetAppMeta)/i;

  function literalOrExpression(node, sourceFile) {
    if (!node) return null;
    if (ts.isStringLiteral(node) || ts.isNumericLiteral(node)) return node.text;
    return node.getText(sourceFile);
  }

  for (const file of files) {
    const scanFunctionForSheetAliases = (functionNode, functionOwner) => {
      const sheetAliases = new Map();
      const rangeAliases = new Map();
      const visitFunction = node => {
        if (node !== functionNode && (
          ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isArrowFunction(node) ||
          ts.isMethodDeclaration(node)
        )) return;

        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
          const sheetTarget = resolveSheetReference(node.initializer, sheetAliases, file.sourceFile);
          if (sheetTarget !== null) sheetAliases.set(node.name.text, sheetTarget);
          else sheetAliases.delete(node.name.text);
          const rangeTarget = resolveRangeReference(node.initializer, sheetAliases, rangeAliases, file.sourceFile);
          if (rangeTarget) rangeAliases.set(node.name.text, rangeTarget);
          else rangeAliases.delete(node.name.text);
        }

        if (ts.isBinaryExpression(node) && ts.isAssignmentOperator(node.operatorToken.kind) && ts.isIdentifier(node.left)) {
          const sheetTarget = resolveSheetReference(node.right, sheetAliases, file.sourceFile);
          if (sheetTarget !== null) sheetAliases.set(node.left.text, sheetTarget);
          else sheetAliases.delete(node.left.text);
          const rangeTarget = resolveRangeReference(node.right, sheetAliases, rangeAliases, file.sourceFile);
          if (rangeTarget) rangeAliases.set(node.left.text, rangeTarget);
          else rangeAliases.delete(node.left.text);
        }

        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
          const method = node.expression.name.text;
          if (method === "getRange") {
            const sheetTarget = resolveSheetReference(node.expression.expression, sheetAliases, file.sourceFile);
            if (sheetTarget !== null) {
              const args = node.arguments.map(arg => literalOrExpression(arg, file.sourceFile));
              sheetRangeBindings.push({
                sheetTarget,
                rangeA1: node.arguments[0] && ts.isStringLiteral(node.arguments[0]) ? node.arguments[0].text : null,
                rangeArguments: args,
                file: file.path,
                line: lineOf(file.sourceFile, node),
                owner: functionOwner
              });
            }
          } else if (sheetReadMethods.has(method) || sheetWriteMethods.has(method)) {
            const rangeTarget = resolveRangeReference(node.expression.expression, sheetAliases, rangeAliases, file.sourceFile);
            if (rangeTarget) {
              rangeOperationCalls.push({
                ...rangeTarget,
                method,
                operation: sheetReadMethods.has(method) ? "read" : "write-or-format",
                file: file.path,
                line: lineOf(file.sourceFile, node),
                owner: functionOwner
              });
            }
          }
        }
        ts.forEachChild(node, visitFunction);
      };
      if (functionNode.body) visitFunction(functionNode.body);
    };

    const discoverFunctions = node => {
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) {
        const owner = node.name && ts.isIdentifier(node.name) ? node.name.text : "<anonymous>";
        scanFunctionForSheetAliases(node, owner);
        return;
      }
      ts.forEachChild(node, discoverFunctions);
    };
    discoverFunctions(file.sourceFile);

    const visit = (node, owner = "<top-level>") => {
      let currentOwner = owner;
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) {
        currentOwner = node.name && ts.isIdentifier(node.name) ? node.name.text : "<anonymous>";
      }

      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "DI3_TABLE_SCHEMAS" && node.initializer) {
        const scan = child => {
          if (ts.isObjectLiteralExpression(child)) {
            for (const property of child.properties) {
              if (ts.isPropertyAssignment(property)) {
                const key = propertyName(property.name);
                if (key) schemaTables.add(key);
              }
            }
            return;
          }
          ts.forEachChild(child, scan);
        };
        scan(node.initializer);
      }

      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const expression = node.expression;
        if (ts.isIdentifier(expression) && tableHelperPattern.test(expression.text)) {
          const tableArg = node.arguments[0];
          tableHelperCalls.push({
            helper: expression.text,
            table: tableArg && ts.isStringLiteral(tableArg) ? tableArg.text : null,
            tableExpression: literalOrExpression(tableArg, file.sourceFile),
            file: file.path,
            line: lineOf(file.sourceFile, node),
            owner: currentOwner,
            sourceKind: sourceKindForFile(file.path),
            operation: /^(?:di3Read|di3Find|di3GetSheet|di3GetHeader)/i.test(expression.text) ? "read-or-lookup" :
              /^(?:di3Append|di3Apply|di3Set)/i.test(expression.text) ? "write-or-update" : "unknown"
          });
        }

        if (ts.isPropertyAccessExpression(expression)) {
          const method = expression.name.text;
          const receiver = rootIdentifier(expression.expression);
          if (method === "getSheetByName") {
            sheetLookupCalls.push({
              sheet: node.arguments[0] && ts.isStringLiteral(node.arguments[0]) ? node.arguments[0].text : null,
              sheetExpression: literalOrExpression(node.arguments[0], file.sourceFile),
              file: file.path,
              line: lineOf(file.sourceFile, node),
              owner: currentOwner,
              sourceKind: sourceKindForFile(file.path)
            });
          }
          if (method === "getRange") {
            const args = node.arguments.map(arg => literalOrExpression(arg, file.sourceFile));
            rangeCalls.push({
              rangeA1: node.arguments[0] && ts.isStringLiteral(node.arguments[0]) ? node.arguments[0].text : null,
              argumentCount: node.arguments.length,
              arguments: args,
              file: file.path,
              line: lineOf(file.sourceFile, node),
              owner: currentOwner,
              sourceKind: sourceKindForFile(file.path)
            });
          }
          if (sheetReadMethods.has(method) || sheetWriteMethods.has(method)) {
            sheetMethodCalls.push({
              method,
              operation: sheetReadMethods.has(method) ? "read" : "write-or-format",
              receiver,
              file: file.path,
              line: lineOf(file.sourceFile, node),
              owner: currentOwner,
              sourceKind: sourceKindForFile(file.path)
            });
          }
          if (receiver && serviceRoots.has(receiver)) {
            serviceCalls.push({
              service: receiver,
              method,
              file: file.path,
              line: lineOf(file.sourceFile, node),
              owner: currentOwner,
              sourceKind: sourceKindForFile(file.path)
            });
          }
        }
      }
      ts.forEachChild(node, child => visit(child, currentOwner));
    };
    visit(file.sourceFile);
  }

  const tableUsageCounts = new Map();
  const testTableUsageCounts = new Map();
  const probeTableUsageCounts = new Map();
  for (const item of tableHelperCalls) {
    if (!item.table || !schemaTables.has(item.table)) continue;
    const target = item.sourceKind === "test" ? testTableUsageCounts : item.sourceKind === "probe" ? probeTableUsageCounts : tableUsageCounts;
    const value = target.get(item.table) || { table: item.table, readsOrLookups: 0, writesOrUpdates: 0, calls: 0 };
    value.calls++;
    if (item.operation === "read-or-lookup") value.readsOrLookups++;
    if (item.operation === "write-or-update") value.writesOrUpdates++;
    target.set(item.table, value);
  }
  const serviceUsageCounts = new Map();
  const testServiceUsageCounts = new Map();
  const probeServiceUsageCounts = new Map();
  for (const item of serviceCalls) {
    const target = item.sourceKind === "test" ? testServiceUsageCounts : item.sourceKind === "probe" ? probeServiceUsageCounts : serviceUsageCounts;
    target.set(item.service, (target.get(item.service) || 0) + 1);
  }
  const rangeOperationsBySheet = new Map();
  for (const item of rangeOperationCalls) {
    const key = item.sheetTarget;
    const value = rangeOperationsBySheet.get(key) || { sheetTarget: key, reads: 0, writesOrFormats: 0, calls: 0 };
    value.calls++;
    if (item.operation === "read") value.reads++;
    else value.writesOrFormats++;
    rangeOperationsBySheet.set(key, value);
  }

  const topLevelInitializers = [];
  const topLevelInitializerReferences = [];
  const topLevelInitializerEdgeCounts = new Map();

  function isDeclarationNameIdentifier(node) {
    const parent = node.parent;
    if (!parent) return false;
    if (
      (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
      (ts.isPropertyAssignment(parent) && parent.name === node) ||
      (ts.isMethodDeclaration(parent) && parent.name === node) ||
      (ts.isPropertyDeclaration(parent) && parent.name === node) ||
      (ts.isVariableDeclaration(parent) && parent.name === node) ||
      (ts.isFunctionDeclaration(parent) && parent.name === node) ||
      (ts.isClassDeclaration(parent) && parent.name === node) ||
      (ts.isParameter(parent) && parent.name === node) ||
      (ts.isBindingElement(parent) && parent.name === node)
    ) return true;
    return false;
  }

  function isReviewedPureInitializerCall(node) {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false;
    const receiver = node.expression.expression;
    return ts.isIdentifier(receiver) &&
      receiver.text === "Object" &&
      ["create", "freeze", "keys"].includes(node.expression.name.text);
  }

  function hasInitializerSideEffects(root) {
    let found = false;
    const visit = node => {
      if (found) return;
      if (
        ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) || ts.isMethodDeclaration(node) ||
        ts.isClassDeclaration(node) || ts.isClassExpression(node)
      ) return;
      if (
        (ts.isCallExpression(node) && !isReviewedPureInitializerCall(node)) ||
        ts.isNewExpression(node) ||
        (ts.isBinaryExpression(node) && ts.isAssignmentOperator(node.operatorToken.kind)) ||
        (ts.isPrefixUnaryExpression(node) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken, ts.SyntaxKind.DeleteKeyword].includes(node.operator)) ||
        (ts.isPostfixUnaryExpression(node) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator))
      ) {
        found = true;
        return;
      }
      // Continue through reviewed wrappers: nested calls/assignments must still be inspected.
      ts.forEachChild(node, visit);
    };
    visit(root);
    return found;
  }

  function recordTopLevelInitializer(file, initializerKind, label, node, scanRoot = node) {
    const item = {
      variable: label,
      kind: initializerKind,
      file: file.path,
      line: lineOf(file.sourceFile, node),
      nodeType: ts.SyntaxKind[node.kind] || "Unknown",
      sideEffectful: hasInitializerSideEffects(scanRoot),
      initializerCalls: []
    };
    topLevelInitializers.push(item);
    const visitInitializer = current => {
      if (ts.isFunctionDeclaration(current) || ts.isFunctionExpression(current) || ts.isArrowFunction(current) || ts.isMethodDeclaration(current)) return;
      if (ts.isCallExpression(current)) {
        item.initializerCalls.push({ kind: "call", expression: current.expression.getText(file.sourceFile) });
      } else if (ts.isNewExpression(current)) {
        item.initializerCalls.push({ kind: "new", expression: current.expression.getText(file.sourceFile) });
      }
      if (ts.isIdentifier(current) && !isDeclarationNameIdentifier(current) && globalSymbols.has(current.text)) {
        const target = globalSymbols.get(current.text).find(entry => entry.file !== file.path);
        if (target) {
          const parent = current.parent;
          const kind = (
            (ts.isCallExpression(parent) && parent.expression === current) ||
            (ts.isNewExpression(parent) && parent.expression === current)
          ) ? "direct-call" : "symbol-reference";
          topLevelInitializerReferences.push({
            variable: label,
            initializerKind,
            symbol: current.text,
            kind,
            fromFile: file.path,
            toFile: target.file,
            line: lineOf(file.sourceFile, current),
            sourceKind: sourceKindForFile(file.path)
          });
          const key = file.path + " -> " + target.file;
          topLevelInitializerEdgeCounts.set(key, (topLevelInitializerEdgeCounts.get(key) || 0) + 1);
        }
      }
      ts.forEachChild(current, visitInitializer);
    };
    visitInitializer(scanRoot);
  }

  function recordClassStaticInitializers(file, classNode, ownerName) {
    const className = classNode.name && ts.isIdentifier(classNode.name) ? classNode.name.text : ownerName;
    for (const member of classNode.members) {
      if (ts.isPropertyDeclaration(member) && member.initializer && member.modifiers && member.modifiers.some(modifier => modifier.kind === ts.SyntaxKind.StaticKeyword)) {
        const name = member.name ? member.name.getText(file.sourceFile) : "<computed-static-field>";
        recordTopLevelInitializer(file, "class-static-field", className + "." + name, member, member.initializer);
      } else if (ts.isClassStaticBlockDeclaration && ts.isClassStaticBlockDeclaration(member)) {
        recordTopLevelInitializer(file, "class-static-block", className + ".<static-block>", member, member);
      }
    }
  }

  function visitTopLevelClassExpressions(file, root, ownerName) {
    const visit = node => {
      if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)) return;
      if (ts.isClassExpression(node)) {
        recordClassStaticInitializers(file, node, node.name && node.name.text ? node.name.text : ownerName);
        return;
      }
      ts.forEachChild(node, visit);
    };
    visit(root);
  }

  for (const file of files) {
    let expressionIndex = 0;
    for (const statement of file.sourceFile.statements) {
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (!declaration.initializer) continue;
          const variableName = ts.isIdentifier(declaration.name) ? declaration.name.text : "<destructured>";
          recordTopLevelInitializer(file, "variable", variableName, declaration, declaration.initializer);
          visitTopLevelClassExpressions(file, declaration.initializer, variableName);
        }
      } else if (ts.isExpressionStatement(statement)) {
        expressionIndex++;
        recordTopLevelInitializer(file, "expression-statement", "<expression-" + expressionIndex + ">", statement, statement.expression);
        visitTopLevelClassExpressions(file, statement.expression, "<expression-" + expressionIndex + ">");
      } else if (ts.isClassDeclaration(statement)) {
        recordClassStaticInitializers(file, statement, statement.name ? statement.name.text : "<anonymous-class>");
      }
    }
  }

  const topLevelVariableInitializers = topLevelInitializers.filter(item => item.kind === "variable");
  const topLevelExecutableInitializers = topLevelInitializers.filter(item => item.kind !== "variable");
  const topLevelInitializerEdges = [...topLevelInitializerEdgeCounts.entries()].map(([edge, references]) => ({ edge, references }));
  const topLevelInitializerApplicationEdges = topLevelInitializerReferences.filter(x => x.sourceKind === "application" && sourceKindForFile(x.toFile) === "application");
  const topLevelInitializerApplicationFiles = files.map(file => file.path).filter(file => sourceKindForFile(file) === "application");
  const topLevelInitializerComponents = stronglyConnectedComponents(
    topLevelInitializerApplicationFiles,
    topLevelInitializerApplicationEdges.map(item => ({ from: item.fromFile, to: item.toFile }))
  );
  const topLevelInitializerCycles = topLevelInitializerComponents.filter(component =>
    component.length > 1 || topLevelInitializerApplicationEdges.some(edge => edge.fromFile === component[0] && edge.toFile === component[0])
  );

  const runnerAnalysis = analyzeRunnerSources(runnerInputs);
  return {
    format: "dots-inventory-apps-script-ast-audit/v3",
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
      crossModulePrivateCallEdges: crossModulePrivateCalls.length,
      crossModulePrivateHelperTargets: crossModulePrivateCallSummary.uniqueTargetFunctions,
      crossModulePrivateCallerFiles: crossModulePrivateCallSummary.uniqueCallerFiles,
      crossModulePrivateFilePairs: crossModulePrivateCallSummary.uniqueFilePairs,
      callbackReferences: callbackReferences.length,
      unresolvedCallbackReferences: callbackReferences.filter(x => !x.resolved).length,
      parseErrors: parseErrors.length,
      globalDeclarations: globalDeclarations.length,
      mutableGlobalBindings: globalVariableKinds.filter(x => x.declarationKind !== "const").length,
      applicationMutableGlobalBindings: globalVariableKinds.filter(x => x.declarationKind !== "const" && sourceKindForFile(x.file) === "application").length,
      testMutableGlobalBindings: globalVariableKinds.filter(x => x.declarationKind !== "const" && sourceKindForFile(x.file) === "test").length,
      probeMutableGlobalBindings: globalVariableKinds.filter(x => x.declarationKind !== "const" && sourceKindForFile(x.file) === "probe").length,
      globalBindingWrites: globalWrites.filter(x => x.writeKind === "global-binding-write").length,
      applicationGlobalBindingWrites: globalWrites.filter(x => x.writeKind === "global-binding-write" && x.sourceKind === "application").length,
      testGlobalBindingWrites: globalWrites.filter(x => x.writeKind === "global-binding-write" && x.sourceKind === "test").length,
      probeGlobalBindingWrites: globalWrites.filter(x => x.writeKind === "global-binding-write" && x.sourceKind === "probe").length,
      globalObjectMemberMutations: globalWrites.filter(x => x.writeKind === "global-object-member-mutation").length,
      memberCallsOnGlobalObjects: memberCalls.length,
      dynamicDispatchSites: dynamicDispatch.length,
      operationRegistryHandlers: operationHandlers.length,
      unresolvedOperationRegistryHandlers: operationHandlers.filter(x => !x.resolved).length,
      htmlRpcCalls: htmlRpcCalls.length,
      unresolvedHtmlRpcCalls: htmlRpcCalls.filter(x => !x.resolved).length,
      runnerParseErrors: runnerAnalysis.parseErrors.length,
      topLevelVariableInitializers: topLevelVariableInitializers.length,
      topLevelExecutableInitializers: topLevelExecutableInitializers.length,
      topLevelSideEffectfulInitializers: topLevelInitializers.filter(x => x.sideEffectful).length,
      crossFileTopLevelInitializerReferences: topLevelInitializerReferences.length,
      crossFileTopLevelInitializerEdges: topLevelInitializerEdges.length,
      topLevelInitializerCycles: topLevelInitializerCycles.length,
      applicationSourceFiles: applicationFiles.length,
      testSourceFiles: testFiles.length,
      probeSourceFiles: probeFiles.length,
      applicationFileDependencyEdges: applicationFileEdges.length,
      testToApplicationFileEdges: testToApplicationEdges.length,
      applicationToTestFileEdges: applicationToTestEdges.length,
      testToTestFileEdges: testToTestEdges.length,
      probeToApplicationFileEdges: probeToApplicationEdges.length,
      applicationToProbeFileEdges: applicationToProbeEdges.length,
      probeToTestFileEdges: probeToTestEdges.length,
      productionStronglyConnectedComponents: productionStronglyConnectedComponents.length,
      schemaTableCount: schemaTables.size,
      tableHelperCalls: tableHelperCalls.length,
      applicationTableHelperCalls: tableHelperCalls.filter(x => x.sourceKind === "application").length,
      testTableHelperCalls: tableHelperCalls.filter(x => x.sourceKind === "test").length,
      probeTableHelperCalls: tableHelperCalls.filter(x => x.sourceKind === "probe").length,
      sheetLookups: sheetLookupCalls.length,
      applicationSheetLookups: sheetLookupCalls.filter(x => x.sourceKind === "application").length,
      testSheetLookups: sheetLookupCalls.filter(x => x.sourceKind === "test").length,
      probeSheetLookups: sheetLookupCalls.filter(x => x.sourceKind === "probe").length,
      getRangeCalls: rangeCalls.length,
      applicationGetRangeCalls: rangeCalls.filter(x => x.sourceKind === "application").length,
      testGetRangeCalls: rangeCalls.filter(x => x.sourceKind === "test").length,
      probeGetRangeCalls: rangeCalls.filter(x => x.sourceKind === "probe").length,
      sheetReadWriteMethodCalls: sheetMethodCalls.length,
      applicationSheetReadWriteMethodCalls: sheetMethodCalls.filter(x => x.sourceKind === "application").length,
      testSheetReadWriteMethodCalls: sheetMethodCalls.filter(x => x.sourceKind === "test").length,
      probeSheetReadWriteMethodCalls: sheetMethodCalls.filter(x => x.sourceKind === "probe").length,
      sheetReadCalls: sheetMethodCalls.filter(x => x.operation === "read").length,
      sheetWriteOrFormatCalls: sheetMethodCalls.filter(x => x.operation === "write-or-format").length,
      staticA1RangeCalls: rangeCalls.filter(x => x.rangeA1 !== null).length,
      numericRangeCalls: rangeCalls.filter(x => x.rangeA1 === null && x.argumentCount > 1).length,
      serviceCalls: serviceCalls.length,
      resolvedSheetRangeBindings: sheetRangeBindings.length,
      resolvedRangeOperations: rangeOperationCalls.length,
      applicationServiceCalls: serviceCalls.filter(x => x.sourceKind === "application").length,
      testServiceCalls: serviceCalls.filter(x => x.sourceKind === "test").length,
      probeServiceCalls: serviceCalls.filter(x => x.sourceKind === "probe").length
    },
    duplicateGlobals,
    globalDeclarations,
    globalVariableKinds,
    globalWrites,
    memberCalls,
    dynamicDispatch,
    operationHandlers,
    htmlRpcCalls,
    topLevelInitialization: {
      initializers: topLevelInitializers,
      references: topLevelInitializerReferences,
      fileEdges: topLevelInitializerEdges,
      applicationFileEdges: topLevelInitializerApplicationEdges,
      stronglyConnectedComponents: topLevelInitializerCycles
    },
    spreadsheetAccess: {
      schemaTables: [...schemaTables].sort(),
      tableHelperCalls,
      tableUsage: [...tableUsageCounts.values()].sort((a,b) => b.calls-a.calls),
      testTableUsage: [...testTableUsageCounts.values()].sort((a,b) => b.calls-a.calls),
      probeTableUsage: [...probeTableUsageCounts.values()].sort((a,b) => b.calls-a.calls),
      sheetLookupCalls,
      rangeCalls,
      sheetMethodCalls,
      serviceCalls,
      serviceUsage: [...serviceUsageCounts.entries()].map(([service,calls]) => ({ service, calls })).sort((a,b) => b.calls-a.calls),
      sheetRangeBindings,
      rangeOperationCalls,
      rangeOperationsBySheet: [...rangeOperationsBySheet.values()].sort((a,b) => b.calls-a.calls),
      testServiceUsage: [...testServiceUsageCounts.entries()].map(([service,calls]) => ({ service, calls })).sort((a,b) => b.calls-a.calls),
      probeServiceUsage: [...probeServiceUsageCounts.entries()].map(([service,calls]) => ({ service, calls })).sort((a,b) => b.calls-a.calls)
    },
    functionInventory,
    callEdges: edges,
    crossModulePrivateCalls,
    crossModulePrivateCallSummary,
    fileDependencies: [...fileEdgesMap.entries()].map(([edge, calls]) => ({ edge, calls })).sort((a,b) => b.calls-a.calls),
    dependencyGraph: {
      applicationFiles,
      testFiles,
      probeFiles,
      dependencyEdges,
      applicationFileEdges,
      testToApplicationEdges,
      applicationToTestEdges,
      testToTestEdges,
      probeToApplicationEdges,
      applicationToProbeEdges,
      probeToTestEdges,
      productionStronglyConnectedComponents,
      representativeProductionCycles
    },
    callbackReferences,
    unresolvedDirectCalls: [...unresolvedCalls.values()].sort((a,b) => b.count-a.count),
    parseErrors,
    runnerAnalysis
  };
}

function analyzeRunnerSources(inputs) {
  const runners = [];
  const parseErrors = [];
  for (const input of inputs) {
    const filePath = input.path.replace(/\\\\/g, "/");
    const sourceFile = ts.createSourceFile(filePath, input.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    for (const diagnostic of sourceFile.parseDiagnostics || []) {
      const lc = sourceFile.getLineAndCharacterOfPosition(diagnostic.start || 0);
      parseErrors.push({ file: filePath, line: lc.line + 1, message: ts.flattenDiagnosticMessageText(diagnostic.messageText, " ") });
    }
    const explicitLists = [];
    const dynamicScans = [];
    const readCalls = [];
    const variableInitializers = new Map();
    const collectInitializers = node => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        variableInitializers.set(node.name.text, node.initializer);
      }
      ts.forEachChild(node, collectInitializers);
    };
    collectInitializers(sourceFile);
    const visit = node => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isArrayLiteralExpression(node.initializer)) {
        const entries = [];
        for (const element of node.initializer.elements) {
          const scan = child => {
            if (ts.isStringLiteral(child) && child.text.endsWith(".gs")) entries.push(child.text);
            ts.forEachChild(child, scan);
          };
          scan(element);
        }
        if (entries.length) explicitLists.push({ variable: node.name.text, files: [...new Set(entries)], line: lineOf(sourceFile, node), source: "array-variable" });
      }
      if (ts.isForOfStatement(node) && ts.isArrayLiteralExpression(node.expression)) {
        const entries = [];
        for (const element of node.expression.elements) {
          const scan = child => {
            if (ts.isStringLiteral(child) && child.text.endsWith(".gs")) entries.push(child.text);
            ts.forEachChild(child, scan);
          };
          scan(element);
        }
        if (entries.length) explicitLists.push({ variable: "<for-of>", files: [...new Set(entries)], line: lineOf(sourceFile, node), source: "inline-for-of" });
      }
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
        const method = node.expression.name.text;
        if (method === "readFileSync") {
          const arg = node.arguments[0];
          const literals = [];
          const scan = child => {
            if (ts.isStringLiteral(child)) literals.push(child.text);
            ts.forEachChild(child, scan);
          };
          if (arg) scan(arg);
          readCalls.push({
            line: lineOf(sourceFile, node),
            pathLiterals: [...new Set(literals)],
            dynamic: !literals.some(x => x.endsWith(".gs")),
            sourceVariables: ts.isIdentifier(arg) ? [arg.text] : []
          });
        }
        if (method === "readdirSync") {
          let hasGsFilter = false;
          const parentText = node.parent && node.parent.parent ? node.parent.parent.getText(sourceFile) : "";
          if (parentText.includes('endsWith(".gs")') || parentText.includes("endsWith('.gs')")) hasGsFilter = true;
          if (!hasGsFilter) {
            const nearby = node.parent && node.parent.parent && node.parent.parent.parent ? node.parent.parent.parent.getText(sourceFile) : "";
            hasGsFilter = nearby.includes('endsWith(".gs")') || nearby.includes("endsWith('.gs')");
          }
          if (hasGsFilter) {
            const arg = node.arguments[0];
            const dirLiterals = [];
            if (arg) {
              const scan = child => {
                if (ts.isStringLiteral(child)) dirLiterals.push(child.text);
                ts.forEachChild(child, scan);
              };
              scan(arg);
              if (ts.isIdentifier(arg) && variableInitializers.has(arg.text)) scan(variableInitializers.get(arg.text));
            }
            dynamicScans.push({ line: lineOf(sourceFile, node), directoryLiterals: [...new Set(dirLiterals)], pattern: "*.gs" });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
    runners.push({
      file: filePath,
      explicitLists,
      dynamicScans,
      readFileCalls: readCalls,
      staticGsPathLiterals: [...new Set(explicitLists.flatMap(x => x.files).concat(readCalls.flatMap(x => x.pathLiterals)))]
    });
  }
  return {
    runnerCount: runners.length,
    explicitFileLists: runners.reduce((n, r) => n + r.explicitLists.length, 0),
    dynamicDirectoryScans: runners.reduce((n, r) => n + r.dynamicScans.length, 0),
    parseErrors,
    runners
  };
}

function walkRunnerFiles(dir) {
  const result = [];
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walkRunnerFiles(full));
    else if (entry.isFile() && /^run_.*\.js$/.test(entry.name)) result.push(full);
  }
  return result;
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
  const args = { sourceDir: "src/apps_script", runnerDir: "tools", format: "summary" };
  for (let i=0;i<argv.length;i++) {
    if (argv[i] === "--source-dir") args.sourceDir = argv[++i];
    else if (argv[i] === "--runner-dir") args.runnerDir = argv[++i];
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
    process.stdout.write("Usage: node tools/research/analyze_apps_script_ast.js [--source-dir src/apps_script] [--runner-dir tools] [--format summary|json] [--out report.json]\n");
    return;
  }
  const sourceDir = path.resolve(args.sourceDir);
  const inputs = walkGs(sourceDir).map(file => ({ path: path.relative(process.cwd(), file), content: fs.readFileSync(file, "utf8") }));
  const runnerInputs = walkRunnerFiles(path.resolve(args.runnerDir)).map(file => ({ path: path.relative(process.cwd(), file), content: fs.readFileSync(file, "utf8") }));
  const report = analyzeSources(inputs, runnerInputs);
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
      "Cross-module private-helper call edges: " + report.totals.crossModulePrivateCallEdges,
      "Cross-module private-helper targets / caller files / file pairs: " + report.totals.crossModulePrivateHelperTargets + "/" + report.totals.crossModulePrivateCallerFiles + "/" + report.totals.crossModulePrivateFilePairs,
      "Top private-helper target functions:",
      ...report.crossModulePrivateCallSummary.topTargets.slice(0, 20).map(item => "  " + item.name + ": " + item.calls),
      "Top private-helper caller/callee file pairs:",
      ...report.crossModulePrivateCallSummary.topFilePairs.slice(0, 20).map(item => "  " + item.pair + ": " + item.calls),
      "Duplicate global names: " + report.totals.duplicateGlobalNames,
      "Callback references: " + report.totals.callbackReferences,
      "Unresolved callback references: " + report.totals.unresolvedCallbackReferences,
      "Unresolved direct call names: " + report.unresolvedDirectCalls.length,
      "Parse errors: " + report.totals.parseErrors,
      "Global binding writes: " + report.totals.globalBindingWrites,
      "Global object member mutations: " + report.totals.globalObjectMemberMutations,
      "Dynamic dispatch sites: " + report.totals.dynamicDispatchSites,
      "Member calls on global objects: " + report.totals.memberCallsOnGlobalObjects,
      "Test runners inspected: " + report.runnerAnalysis.runnerCount,
      "Static .gs arrays/lists detected (may include fixtures): " + report.runnerAnalysis.explicitFileLists,
      "Dynamic *.gs directory scans: " + report.runnerAnalysis.dynamicDirectoryScans,
      "Application/test/probe source files: " + report.totals.applicationSourceFiles + "/" + report.totals.testSourceFiles + "/" + report.totals.probeSourceFiles,
      "Production file dependency edges: " + report.totals.applicationFileDependencyEdges,
      "Test -> application file edges: " + report.totals.testToApplicationFileEdges,
      "Application -> test file edges: " + report.totals.applicationToTestFileEdges,
      "Test -> test file edges: " + report.totals.testToTestFileEdges,
      "Probe -> application / application -> probe / probe -> test edges: " + report.totals.probeToApplicationFileEdges + "/" + report.totals.applicationToProbeFileEdges + "/" + report.totals.probeToTestFileEdges,
      "Top-level variable initializers: " + report.totals.topLevelVariableInitializers,
      "Cross-file top-level initializer references/edges: " + report.totals.crossFileTopLevelInitializerReferences + "/" + report.totals.crossFileTopLevelInitializerEdges,
      "Top-level initializer SCCs: " + report.totals.topLevelInitializerCycles,
      ...report.topLevelInitialization.stronglyConnectedComponents.map((component, index) => "  Init SCC " + (index + 1) + ": " + component.join(", ")),
      ...report.topLevelInitialization.references.map(item => "  Init ref " + item.fromFile + ":" + item.line + " " + item.variable + " -> " + item.symbol + " (" + item.kind + ") -> " + item.toFile),
      ...report.topLevelInitialization.fileEdges.slice(0,20).map(edge => "  Init edge " + edge.edge + ": " + edge.references),
      "Production strongly connected components (size > 1): " + report.totals.productionStronglyConnectedComponents,
      ...report.dependencyGraph.productionStronglyConnectedComponents.map((component, index) => "  SCC " + (index + 1) + " (" + component.length + " files): " + component.join(", ")),
      "Representative shortest production cycles:",
      ...report.dependencyGraph.representativeProductionCycles.map((item, index) => "  SCC " + (index + 1) + ": " + (item.path || []).join(" -> ")),
      "Top edges internal to production SCCs:",
      ...report.dependencyGraph.productionStronglyConnectedComponents.flatMap((component, index) => {
        const members = new Set(component);
        return report.dependencyGraph.applicationFileEdges
          .filter(edge => members.has(edge.from) && members.has(edge.to))
          .sort((a,b) => b.calls-a.calls)
          .slice(0,20)
          .map(edge => "  SCC " + (index + 1) + ": " + edge.from + " -> " + edge.to + " (" + edge.calls + ")");
      }),
      "Top production file dependencies:",
      ...report.dependencyGraph.applicationFileEdges.slice().sort((a,b) => b.calls-a.calls).slice(0,20).map(edge => "  " + edge.from + " -> " + edge.to + ": " + edge.calls),
      "Mutable global bindings (var/let/function-expression): " + report.totals.mutableGlobalBindings,
      "Application mutable global bindings: " + report.totals.applicationMutableGlobalBindings,
      "Test-file mutable global bindings: " + report.totals.testMutableGlobalBindings,
      "Probe mutable global bindings: " + report.totals.probeMutableGlobalBindings,
      "Application global binding writes: " + report.totals.applicationGlobalBindingWrites,
      "Test-file global binding writes: " + report.totals.testGlobalBindingWrites,
      "Probe global binding writes: " + report.totals.probeGlobalBindingWrites,
      "Operation registry handlers: " + report.totals.operationRegistryHandlers,
      "Unresolved operation registry handlers: " + report.totals.unresolvedOperationRegistryHandlers,
      "Embedded google.script.run calls: " + report.totals.htmlRpcCalls,
      "Unresolved embedded RPC calls: " + report.totals.unresolvedHtmlRpcCalls,
      "Runner parse errors: " + report.totals.runnerParseErrors,
      "",
      "Most frequently written global bindings:",
      ...(() => {
        const counts = new Map();
        for (const write of report.globalWrites.filter(x => x.writeKind === "global-binding-write" && x.sourceKind === "application")) counts.set(write.name, (counts.get(write.name) || 0) + 1);
        return [...counts.entries()].sort((a,b) => b[1]-a[1]).slice(0,20).map(([name,count]) => "  " + name + ": " + count);
      })(),
      "",
      "Test runner loading strategy:",
      ...report.runnerAnalysis.runners.map(r => {
        const explicit = r.explicitLists.reduce((n,x) => n + x.files.length, 0);
        const dynamic = r.dynamicScans.map(x => x.directoryLiterals.join("/")).join(", ");
        return "  " + r.file + ": literal .gs array entries=" + explicit + ", dynamic scan=" + (dynamic || "none");
      }),
      "",
      "Operation handler registry entries:",
      ...report.operationHandlers.map(x => "  " + x.operationType + " -> " + x.handler + " (" + (x.resolved ? "resolved" : "UNRESOLVED") + ")"),
      "",
      "Embedded HtmlService RPCs:",
      ...report.htmlRpcCalls.map(x => "  " + x.method + " (" + (x.resolved ? "resolved" : "UNRESOLVED") + ") @ " + x.file + ":" + x.line),
      "",
      "Dynamic dispatch kinds:",
      ...(() => {
        const counts = new Map();
        for (const item of report.dynamicDispatch) counts.set(item.kind, (counts.get(item.kind) || 0) + 1);
        return [...counts.entries()].sort((a,b) => b[1]-a[1]).map(([kind,count]) => "  " + kind + ": " + count);
      })(),
      "Dynamic dispatch sites:",
      ...report.dynamicDispatch.map(item => "  " + item.file + ":" + item.line + " " + item.kind + " target=" + (item.targetExpression || (item.receiver ? item.receiver + "[" + item.property + "]" : "<n/a>")) + " owner=" + item.owner),
      "",
      "Most common global-object member receivers:",
      ...(() => {
        const counts = new Map();
        for (const item of report.memberCalls) counts.set(item.receiver, (counts.get(item.receiver) || 0) + 1);
        return [...counts.entries()].sort((a,b) => b[1]-a[1]).slice(0,20).map(([name,count]) => "  " + name + ": " + count);
      })(),
      "",
      "Spreadsheet/table access inventory:",
      "  Schema tables: " + report.spreadsheetAccess.schemaTables.length,
      "  Recognized table-helper calls: " + report.spreadsheetAccess.tableHelperCalls.length + " (application=" + report.totals.applicationTableHelperCalls + ", test=" + report.totals.testTableHelperCalls + ")",
      "  getSheetByName calls: " + report.spreadsheetAccess.sheetLookupCalls.length + " (application=" + report.totals.applicationSheetLookups + ", test=" + report.totals.testSheetLookups + ")",
      "  Schema table names: " + report.spreadsheetAccess.schemaTables.join(", "),
      "  getRange calls: " + report.spreadsheetAccess.rangeCalls.length + " (application=" + report.totals.applicationGetRangeCalls + ", test=" + report.totals.testGetRangeCalls + ", A1 literals=" + report.totals.staticA1RangeCalls + ", numeric=" + report.totals.numericRangeCalls + ")",
      "  Sheet read/write/format methods: " + report.spreadsheetAccess.sheetMethodCalls.length + " (application=" + report.totals.applicationSheetReadWriteMethodCalls + ", test=" + report.totals.testSheetReadWriteMethodCalls + ", reads=" + report.totals.sheetReadCalls + ", writes/formats=" + report.totals.sheetWriteOrFormatCalls + ")",
      "  Apps Script service calls: " + report.spreadsheetAccess.serviceCalls.length + " (application=" + report.totals.applicationServiceCalls + ", test=" + report.totals.testServiceCalls + ")",
      "  Resolved sheet-to-range bindings: " + report.totals.resolvedSheetRangeBindings,
      "  Resolved range read/write operations: " + report.totals.resolvedRangeOperations,
      "  Range operations by resolved sheet:",
      ...report.spreadsheetAccess.rangeOperationsBySheet.slice(0,30).map(x => "  " + x.sheetTarget + ": " + x.calls + " (reads=" + x.reads + ", writes/formats=" + x.writesOrFormats + ")"),
      "  Top schema-table helper targets:",
      ...report.spreadsheetAccess.tableUsage.slice(0,25).map(x => "  " + x.table + ": " + x.calls + " (read/lookup=" + x.readsOrLookups + ", write/update=" + x.writesOrUpdates + ")"),
      "  Sheet lookup targets:",
      ...(() => {
        const counts = new Map();
        for (const item of report.spreadsheetAccess.sheetLookupCalls.filter(x => x.sourceKind === "application")) counts.set(item.sheetExpression, (counts.get(item.sheetExpression) || 0) + 1);
        return [...counts.entries()].sort((a,b) => b[1]-a[1]).slice(0,25).map(([name,count]) => "  " + name + ": " + count);
      })(),
      "  Service usage:",
      ...report.spreadsheetAccess.serviceUsage.map(x => "  " + x.service + ": " + x.calls),
      "",
      "Top cross-file dependencies:",
      ...(report.fileDependencies.slice(0, 15).map(item => "  " + item.edge + ": " + item.calls)),
      "",
      "Cross-module private-helper call sites (first 30):",
      ...report.crossModulePrivateCalls.slice(0, 30).map(item =>
        "  " + item.fromFile + ":" + item.line + " " + item.from + " -> " + item.to + " in " + item.toFile
      ),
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
