"use strict";
/**
 * Babel Plugin for Infinite Loop Protection
 *
 * Transforms loops (while, for, do-while) to include timeout checks.
 * Based on the approach used by CodeSandbox and JS Bin's loop-protect.
 *
 * Example transformation:
 *
 * Input:
 *   while (condition) {
 *     doSomething();
 *   }
 *
 * Output:
 *   var _loopStart = Date.now();
 *   while (condition) {
 *     if (Date.now() - _loopStart > 100) {
 *       console.error("Infinite loop detected");
 *       break;
 *     }
 *     doSomething();
 *   }
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = loopProtectPlugin;
function loopProtectPlugin({ types: t }, options = {}) {
    const { timeout = 100, maxIterations, onLoop = 'console.error("Potential infinite loop detected at line " + LINE)', throwOnLoop = false, } = options;
    let uid = 0;
    function generateUid(prefix) {
        return `_${prefix}${uid++}`;
    }
    function buildTimeCheck(t, startTimeId, line, column) {
        // Build: if (Date.now() - _loopStart > timeout) { ... break/throw }
        const condition = t.binaryExpression('>', t.binaryExpression('-', t.callExpression(t.memberExpression(t.identifier('Date'), t.identifier('now')), []), t.identifier(startTimeId)), t.numericLiteral(timeout));
        const errorMessage = onLoop
            .replace('LINE', String(line))
            .replace('COLUMN', String(column));
        const statements = [];
        // Add error logging/callback
        if (errorMessage.startsWith('console.')) {
            statements.push(t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('console'), t.identifier('error')), [t.stringLiteral(errorMessage.replace('console.error(', '').replace(')', ''))])));
        }
        else {
            statements.push(t.expressionStatement(t.callExpression(t.identifier(errorMessage), [
                t.numericLiteral(line),
                t.numericLiteral(column),
            ])));
        }
        // Add break or throw
        if (throwOnLoop) {
            statements.push(t.throwStatement(t.newExpression(t.identifier('Error'), [
                t.stringLiteral(`Infinite loop detected at line ${line}`),
            ])));
        }
        else {
            statements.push(t.breakStatement());
        }
        return t.ifStatement(condition, t.blockStatement(statements));
    }
    function buildIterationCheck(t, counterId, maxIter, line) {
        // Build: if (++_loopCount > maxIterations) { ... break/throw }
        const condition = t.binaryExpression('>', t.updateExpression('++', t.identifier(counterId), true), t.numericLiteral(maxIter));
        const statements = [
            t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('console'), t.identifier('error')), [t.stringLiteral(`Loop exceeded ${maxIter} iterations at line ${line}`)])),
        ];
        if (throwOnLoop) {
            statements.push(t.throwStatement(t.newExpression(t.identifier('Error'), [
                t.stringLiteral(`Loop exceeded ${maxIter} iterations at line ${line}`),
            ])));
        }
        else {
            statements.push(t.breakStatement());
        }
        return t.ifStatement(condition, t.blockStatement(statements));
    }
    function protectLoop(path, t) {
        const node = path.node;
        const line = node.loc?.start.line ?? 0;
        const column = node.loc?.start.column ?? 0;
        // Skip if already protected (check for our marker comment)
        const leadingComments = node.leadingComments;
        if (leadingComments?.some((c) => c.value.includes('loop-protect'))) {
            return;
        }
        // Ensure body is a block statement
        if (!t.isBlockStatement(node.body)) {
            node.body = t.blockStatement([node.body]);
        }
        let guardVar;
        let guardInit;
        let guardCheck;
        if (maxIterations !== undefined) {
            // Use iteration counting
            guardVar = generateUid('loopCount');
            guardInit = t.variableDeclaration('var', [
                t.variableDeclarator(t.identifier(guardVar), t.numericLiteral(0)),
            ]);
            guardCheck = buildIterationCheck(t, guardVar, maxIterations, line);
        }
        else {
            // Use time-based checking
            guardVar = generateUid('loopStart');
            guardInit = t.variableDeclaration('var', [
                t.variableDeclarator(t.identifier(guardVar), t.callExpression(t.memberExpression(t.identifier('Date'), t.identifier('now')), [])),
            ]);
            guardCheck = buildTimeCheck(t, guardVar, line, column);
        }
        // Add marker comment
        t.addComment(guardInit, 'leading', ' loop-protect ');
        // Insert guard variable before the loop
        path.insertBefore(guardInit);
        // Insert check at the start of the loop body
        node.body.body.unshift(guardCheck);
    }
    return {
        name: 'loop-protect',
        visitor: {
            WhileStatement(path) {
                protectLoop(path, t);
            },
            ForStatement(path) {
                protectLoop(path, t);
            },
            DoWhileStatement(path) {
                protectLoop(path, t);
            },
        },
    };
}
//# sourceMappingURL=babel-plugin.js.map