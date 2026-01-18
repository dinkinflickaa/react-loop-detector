/**
 * Runtime Infinite Loop Breaker
 *
 * A lightweight runtime monitor that detects when the main thread is blocked
 * by an infinite loop and provides recovery mechanisms.
 *
 * This works by using a heartbeat mechanism - if the heartbeat stops,
 * the main thread is blocked.
 */

export interface LoopBreakerConfig {
  /** Heartbeat interval in ms (default: 50) */
  heartbeatMs?: number;
  /** Time without heartbeat to consider blocked (default: 200) */
  blockedThresholdMs?: number;
  /** Callback when main thread appears blocked */
  onBlocked?: (info: BlockedInfo) => void;
  /** Enable debug logging (default: false) */
  debug?: boolean;
}

export interface BlockedInfo {
  blockedForMs: number;
  timestamp: number;
}

const DEFAULT_CONFIG: Required<LoopBreakerConfig> = {
  heartbeatMs: 50,
  blockedThresholdMs: 200,
  onBlocked: () => {},
  debug: false,
};

let config: Required<LoopBreakerConfig> = { ...DEFAULT_CONFIG };
let isActive = false;
let heartbeatInterval: ReturnType<typeof setInterval> | null = null;
let lastHeartbeat = 0;
let workerUrl: string | null = null;
let worker: Worker | null = null;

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
export function initLoopBreaker(userConfig: LoopBreakerConfig = {}): () => void {
  if (typeof window === 'undefined') {
    console.warn('[LoopBreaker] Not in browser environment');
    return () => {};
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
  } catch (e) {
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
export function stopLoopBreaker(): void {
  if (!isActive) return;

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
export function isBlocked(): boolean {
  return Date.now() - lastHeartbeat > config.blockedThresholdMs;
}

// ============ Internal Functions ============

function createWorkerCode(): string {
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

function startRAFMonitor(): void {
  let lastRAF = performance.now();

  function check() {
    if (!isActive) return;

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

function handleBlocked(blockedForMs: number): void {
  const info: BlockedInfo = {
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
export function createLoopGuard(timeoutMs = 100): () => boolean {
  const startTime = Date.now();

  return function shouldBreak(): boolean {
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
export function createIterationGuard(maxIterations = 10000): () => boolean {
  let count = 0;

  return function shouldBreak(): boolean {
    count++;
    if (count > maxIterations) {
      console.error(`[LoopGuard] Loop exceeded ${maxIterations} iterations`);
      return true;
    }
    return false;
  };
}

// ============ Re-exports for API compatibility ============

export { createLoopGuard as guard };
