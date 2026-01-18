/**
 * Test actual Babel transformation
 */

const babel = require('@babel/core');
const loopProtect = require('../dist/babel-plugin').default;

console.log('=== Babel Transform Tests ===\n');

// Test 1: While loop transformation
console.log('Test 1: While loop transformation');
{
  const input = `
    while (true) {
      doSomething();
    }
  `;

  const result = babel.transformSync(input, {
    plugins: [[loopProtect, { timeout: 100 }]],
    configFile: false,
  });

  const output = result.code;
  console.log('  Input:', input.trim());
  console.log('  Output:', output);

  if (!output.includes('Date.now()')) {
    console.log('  ✗ FAIL: Should include Date.now() check');
    process.exit(1);
  }
  if (!output.includes('break')) {
    console.log('  ✗ FAIL: Should include break statement');
    process.exit(1);
  }
  console.log('  ✓ While loop transformed correctly\n');
}

// Test 2: For loop transformation
console.log('Test 2: For loop transformation');
{
  const input = `
    for (let i = 0; i < 100; i++) {
      process(i);
    }
  `;

  const result = babel.transformSync(input, {
    plugins: [[loopProtect, { timeout: 50 }]],
    configFile: false,
  });

  const output = result.code;
  console.log('  Input:', input.trim());
  console.log('  Output:', output);

  if (!output.includes('Date.now()')) {
    console.log('  ✗ FAIL: Should include Date.now() check');
    process.exit(1);
  }
  console.log('  ✓ For loop transformed correctly\n');
}

// Test 3: Max iterations mode
console.log('Test 3: Max iterations mode');
{
  const input = `
    while (condition) {
      tick();
    }
  `;

  const result = babel.transformSync(input, {
    plugins: [[loopProtect, { maxIterations: 10000 }]],
    configFile: false,
  });

  const output = result.code;
  console.log('  Input:', input.trim());
  console.log('  Output:', output);

  if (!output.includes('10000')) {
    console.log('  ✗ FAIL: Should include max iterations check');
    process.exit(1);
  }
  if (!output.includes('++')) {
    console.log('  ✗ FAIL: Should include counter increment');
    process.exit(1);
  }
  console.log('  ✓ Max iterations mode works correctly\n');
}

// Test 4: Execute transformed code
console.log('Test 4: Execute transformed infinite loop');
{
  const input = `
    let count = 0;
    while (true) {
      count++;
    }
    count;
  `;

  const result = babel.transformSync(input, {
    plugins: [[loopProtect, { timeout: 50 }]],
    configFile: false,
  });

  // Suppress console.error for this test
  const originalError = console.error;
  console.error = () => {};

  const start = Date.now();
  const count = eval(result.code);
  const elapsed = Date.now() - start;

  console.error = originalError;

  console.log(`  ✓ Infinite loop broke after ${count} iterations (${elapsed}ms)`);

  if (elapsed > 200) {
    console.log('  ✗ FAIL: Loop should have broken within ~50ms');
    process.exit(1);
  }
  console.log('  ✓ Transformed code executes safely\n');
}

// Test 5: Nested loops
console.log('Test 5: Nested loops');
{
  const input = `
    while (outer) {
      while (inner) {
        process();
      }
    }
  `;

  const result = babel.transformSync(input, {
    plugins: [[loopProtect, { timeout: 100 }]],
    configFile: false,
  });

  const output = result.code;
  const dateNowCount = (output.match(/Date\.now\(\)/g) || []).length;

  console.log('  Input:', input.trim());
  console.log(`  Date.now() occurrences: ${dateNowCount}`);

  if (dateNowCount < 4) { // 2 for init, 2 for checks
    console.log('  ✗ FAIL: Both loops should be protected');
    process.exit(1);
  }
  console.log('  ✓ Both nested loops protected\n');
}

console.log('=== All Babel Transform Tests Passed ===\n');
