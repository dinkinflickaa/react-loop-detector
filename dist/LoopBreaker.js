"use strict";
/**
 * Runtime Infinite Loop Breaker
 *
 * A lightweight runtime monitor that detects when the main thread is blocked
 * by an infinite loop and provides recovery mechanisms.
 *
 * This works by using a heartbeat mechanism - if the heartbeat stops,
 * the main thread is blocked.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.initLoopBreaker = initLoopBreaker;
exports.stopLoopBreaker = stopLoopBreaker;
exports.isBlocked = isBlocked;
exports.createLoopGuard = createLoopGuard;
exports.guard = createLoopGuard;
exports.createIterationGuard = createIterationGuard;
const DEFAULT_CONFIG = {
    heartbeatMs: 50,
    blockedThresholdMs: 200,
    onBlocked: () => { },
    debug: false,
};
let config = { ...DEFAULT_CONFIG };
let isActive = false;
let heartbeatInterval = null;
let lastHeartbeat = 0;
let workerUrl = null;
let worker = null;
/**
 * Initialize the loop breaker with a Web Worker monitor.
 *
 * The Web Worker runs independently of the main thread, so it can
 * detect when the main thread is blocked by an infinite loop.
 *
 * @example
 * ```tsx
 * import { initLoopBreaker } from 'react-loop-detector';
 *
 * initLoopBreaker({
 *   onBlocked: (info) => {
 *     console.error(`Main thread blocked for ${info.blockedForMs}ms!`);
 *   },
 * });
 * ```
 */
function initLoopBreaker(userConfig = {}) {
    if (typeof window === 'undefined') {
        console.warn('[LoopBreaker] Not in browser environment');
        return () => { };
    }
    if (isActive) {
        config = { ...config, ...userConfig };
        return stopLoopBreaker;
    }
    config = { ...DEFAULT_CONFIG, ...userConfig };
    isActive = true;
    lastHeartbeat = Date.now();
    if (config.debug) {
        console.log('[LoopBreaker] Initialized with config:', config);
    }
    // Start heartbeat on main thread
    heartbeatInterval = setInterval(() => {
        lastHeartbeat = Date.now();
    }, config.heartbeatMs);
    // Create Web Worker to monitor main thread
    try {
        const workerCode = createWorkerCode();
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        workerUrl = URL.createObjectURL(blob);
        worker = new Worker(workerUrl);
        worker.onmessage = (e) => {
            if (e.data.type === 'blocked') {
                handleBlocked(e.data.blockedForMs);
            }
        };
        worker.postMessage({
            type: 'start',
            heartbeatMs: config.heartbeatMs,
            blockedThresholdMs: config.blockedThresholdMs,
        });
        // Heartbeat to worker
        setInterval(() => {
            worker?.postMessage({ type: 'heartbeat', timestamp: Date.now() });
        }, config.heartbeatMs);
    }
    catch (e) {
        if (config.debug) {
            console.warn('[LoopBreaker] Web Worker not available, using fallback');
        }
        // Fallback: use rAF-based detection (less reliable when blocked)
        startRAFMonitor();
    }
    return stopLoopBreaker;
}
/**
 * Stop the loop breaker and clean up resources.
 */
function stopLoopBreaker() {
    if (!isActive)
        return;
    isActive = false;
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
    }
    if (worker) {
        worker.terminate();
        worker = null;
    }
    if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
        workerUrl = null;
    }
    if (config.debug) {
        console.log('[LoopBreaker] Stopped');
    }
}
/**
 * Check if the main thread is currently detected as blocked.
 */
function isBlocked() {
    return Date.now() - lastHeartbeat > config.blockedThresholdMs;
}
// ============ Internal Functions ============
function createWorkerCode() {
    return `
    let lastHeartbeat = Date.now();
    let heartbeatMs = 50;
    let blockedThresholdMs = 200;
    let checkInterval = null;

    self.onmessage = function(e) {
      if (e.data.type === 'start') {
        heartbeatMs = e.data.heartbeatMs || 50;
        blockedThresholdMs = e.data.blockedThresholdMs || 200;

        checkInterval = setInterval(function() {
          const now = Date.now();
          const elapsed = now - lastHeartbeat;

          if (elapsed > blockedThresholdMs) {
            self.postMessage({ type: 'blocked', blockedForMs: elapsed });
          }
        }, heartbeatMs);
      } else if (e.data.type === 'heartbeat') {
        lastHeartbeat = e.data.timestamp;
      } else if (e.data.type === 'stop') {
        if (checkInterval) clearInterval(checkInterval);
      }
    };
  `;
}
function startRAFMonitor() {
    let lastRAF = performance.now();
    function check() {
        if (!isActive)
            return;
        const now = performance.now();
        const elapsed = now - lastRAF;
        // If RAF callback is significantly delayed, main thread might be blocked
        if (elapsed > config.blockedThresholdMs) {
            handleBlocked(elapsed);
        }
        lastRAF = now;
        requestAnimationFrame(check);
    }
    requestAnimationFrame(check);
}
function handleBlocked(blockedForMs) {
    const info = {
        blockedForMs,
        timestamp: Date.now(),
    };
    if (config.debug) {
        console.warn(`[LoopBreaker] Main thread blocked for ${blockedForMs}ms`);
    }
    config.onBlocked(info);
}
// ============ Loop Guard Function ============
/**
 * A guard function to be called inside loops.
 * Breaks the loop if it runs too long.
 *
 * @example
 * ```js
 * const guard = createLoopGuard(100); // 100ms timeout
 * while (condition) {
 *   if (guard()) break;
 *   // ... loop body
 * }
 * ```
 */
function createLoopGuard(timeoutMs = 100) {
    const startTime = Date.now();
    return function shouldBreak() {
        if (Date.now() - startTime > timeoutMs) {
            console.error(`[LoopGuard] Loop exceeded ${timeoutMs}ms timeout`);
            return true;
        }
        return false;
    };
}
/**
 * A guard function that limits iterations.
 *
 * @example
 * ```js
 * const guard = createIterationGuard(10000);
 * while (condition) {
 *   if (guard()) break;
 *   // ... loop body
 * }
 * ```
 */
function createIterationGuard(maxIterations = 10000) {
    let count = 0;
    return function shouldBreak() {
        count++;
        if (count > maxIterations) {
            console.error(`[LoopGuard] Loop exceeded ${maxIterations} iterations`);
            return true;
        }
        return false;
    };
}
//# sourceMappingURL=LoopBreaker.js.map