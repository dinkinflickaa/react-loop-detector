/**
 * Tests for LoopBreaker
 *
 * Run with: npx ts-node test/loopbreaker.test.ts
 */

import {
  initLoopBreaker,
  stopLoopBreaker,
  recordRender,
  isLoopDetected,
  resetLoopState,
} from '../src/LoopBreaker';

// Mock browser APIs for Node.js
declare const global: typeof globalThis;

if (typeof performance === 'undefined') {
  (global as any).performance = { now: () => Date.now() };
}

if (typeof requestAnimationFrame === 'undefined') {
  (global as any).requestAnimationFrame = (cb: () => void) => setTimeout(cb, 16);
  (global as any).cancelAnimationFrame = (id: number) => clearTimeout(id);
}

if (typeof MessageChannel === 'undefined') {
  (global as any).MessageChannel = class {
    port1 = { onmessage: null as (() => void) | null };
    port2 = {
      postMessage: () => {
        if (this.port1.onmessage) setTimeout(this.port1.onmessage, 0);
      },
    };
  };
}

async function runTests() {
  console.log('=== LoopBreaker Tests ===\n');

  // Test 1: Basic initialization
  console.log('Test 1: Initialization');
  const cleanup = initLoopBreaker({ debug: false });
  console.log('  ✓ initLoopBreaker() returns cleanup function');

  // Test 2: Record renders without triggering detection
  console.log('\nTest 2: Normal render tracking');
  for (let i = 0; i < 10; i++) {
    recordRender();
  }
  console.log(`  ✓ 10 renders recorded, loop detected: ${isLoopDetected()}`);
  if (isLoopDetected()) {
    console.log('  ✗ FAIL: Loop should not be detected for 10 renders');
    process.exit(1);
  }

  // Test 3: Trigger loop detection
  console.log('\nTest 3: Loop detection');
  let loopCallbackCalled = false;
  stopLoopBreaker();

  initLoopBreaker({
    maxRenders: 20,
    windowMs: 1000,
    debug: false,
    autoRecover: true,
    onLoopDetected: (info) => {
      loopCallbackCalled = true;
      console.log(`  ✓ onLoopDetected called with ${info.renderCount} renders`);
    },
  });

  // Simulate rapid renders
  for (let i = 0; i < 25; i++) {
    recordRender();
  }

  if (!loopCallbackCalled) {
    console.log('  ✗ FAIL: onLoopDetected should have been called');
    process.exit(1);
  }

  if (!isLoopDetected()) {
    console.log('  ✗ FAIL: isLoopDetected() should return true');
    process.exit(1);
  }
  console.log(`  ✓ isLoopDetected() returns true`);

  // Test 4: Reset state
  console.log('\nTest 4: Reset state');
  resetLoopState();
  if (isLoopDetected()) {
    console.log('  ✗ FAIL: isLoopDetected() should return false after reset');
    process.exit(1);
  }
  console.log('  ✓ resetLoopState() clears detection');

  // Test 5: Stop and cleanup
  console.log('\nTest 5: Cleanup');
  stopLoopBreaker();
  console.log('  ✓ stopLoopBreaker() completes without error');

  // Test 6: Throw on detection
  console.log('\nTest 6: Throw on detection');
  initLoopBreaker({
    maxRenders: 10,
    windowMs: 1000,
    throwOnDetection: true,
    autoRecover: false,
  });

  let errorThrown = false;
  try {
    for (let i = 0; i < 15; i++) {
      recordRender();
    }
  } catch (e) {
    errorThrown = true;
    console.log(`  ✓ Error thrown: ${(e as Error).message.substring(0, 50)}...`);
  }

  if (!errorThrown) {
    console.log('  ✗ FAIL: Should have thrown an error');
    process.exit(1);
  }

  stopLoopBreaker();

  console.log('\n=== All Tests Passed ===\n');
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
