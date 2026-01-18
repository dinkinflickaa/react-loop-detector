/**
 * Tests for Loop Protection
 */

// Test 1: Loop Guard functions
console.log('=== Loop Guard Tests ===\n');

const { createLoopGuard, createIterationGuard } = require('../dist/index.js');

// Test time-based guard
console.log('Test 1: Time-based guard');
{
  const guard = createLoopGuard(50); // 50ms timeout
  let iterations = 0;
  const start = Date.now();

  while (true) {
    if (guard()) break;
    iterations++;
    // Simulate some work
    for (let i = 0; i < 1000; i++) Math.random();
  }

  const elapsed = Date.now() - start;
  console.log(`  ✓ Loop broke after ${iterations} iterations (${elapsed}ms)`);
  if (elapsed < 40) {
    console.log('  ✗ FAIL: Should have run for at least 40ms');
    process.exit(1);
  }
}

// Test iteration-based guard
console.log('\nTest 2: Iteration-based guard');
{
  const guard = createIterationGuard(1000);
  let iterations = 0;

  while (true) {
    if (guard()) break;
    iterations++;
  }

  console.log(`  ✓ Loop broke after ${iterations} iterations`);
  if (iterations !== 1000) {
    console.log(`  ✗ FAIL: Should have run exactly 1000 iterations, got ${iterations}`);
    process.exit(1);
  }
}

// Test 3: Babel plugin output verification
console.log('\nTest 3: Babel plugin exports');
{
  const { babelPlugin } = require('../dist/index.js');
  if (typeof babelPlugin !== 'function') {
    console.log('  ✗ FAIL: babelPlugin should be a function');
    process.exit(1);
  }
  console.log('  ✓ babelPlugin is exported as a function');

  // Test that it returns a valid Babel plugin shape
  const mockTypes = {
    binaryExpression: () => ({}),
    callExpression: () => ({}),
    memberExpression: () => ({}),
    identifier: () => ({}),
    numericLiteral: () => ({}),
    stringLiteral: () => ({}),
    variableDeclaration: () => ({}),
    variableDeclarator: () => ({}),
    ifStatement: () => ({}),
    blockStatement: () => ({}),
    expressionStatement: () => ({}),
    throwStatement: () => ({}),
    breakStatement: () => ({}),
    newExpression: () => ({}),
    updateExpression: () => ({}),
    addComment: () => {},
    isBlockStatement: () => false,
  };

  const plugin = babelPlugin({ types: mockTypes }, { timeout: 100 });
  if (!plugin.visitor || !plugin.visitor.WhileStatement) {
    console.log('  ✗ FAIL: Plugin should have WhileStatement visitor');
    process.exit(1);
  }
  console.log('  ✓ Plugin has correct visitor structure');
}

console.log('\n=== All Tests Passed ===\n');
