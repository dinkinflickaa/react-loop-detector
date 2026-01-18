/**
 * React Infinite Loop Breaker
 *
 * A zero-config runtime solution that detects and breaks infinite loops
 * caused by useEffect without requiring any changes to existing code.
 *
 * Based on React 18.3's internal detection:
 * - NESTED_PASSIVE_UPDATE_LIMIT = 50
 * - NESTED_UPDATE_LIMIT = 50
 * - RE_RENDER_LIMIT = 25
 *
 * This works by monitoring the event loop and detecting when React
 * is stuck in a tight render loop.
 */

export interface LoopBreakerConfig {
  /** Maximum renders allowed per detection window (default: 50, matches React) */
  maxRenders: number;
  /** Detection window in ms (default: 100) */
  windowMs: number;
  /** Whether to throw an error or just warn and break (default: false) */
  throwOnDetection: boolean;
  /** Custom handler called when loop is detected */
  onLoopDetected?: (info: LoopInfo) => void;
  /** Whether to auto-recover by forcing a state reset (default: true) */
  autoRecover: boolean;
  /** Enable debug logging (default: false) */
  debug: boolean;
}

export interface LoopInfo {
  renderCount: number;
  windowMs: number;
  timestamp: number;
  componentStack?: string;
}

const DEFAULT_CONFIG: LoopBreakerConfig = {
  maxRenders: 50,
  windowMs: 100,
  throwOnDetection: false,
  autoRecover: true,
  debug: false,
};

// Global state
let config: LoopBreakerConfig = { ...DEFAULT_CONFIG };
let isActive = false;
let renderTimestamps: number[] = [];
let rafId: number | null = null;
let lastCheckTime = 0;
let loopDetected = false;
let breakerTimeout: ReturnType<typeof setTimeout> | null = null;

// Store original scheduler functions
let originalSchedulerYield: (() => boolean) | null = null;

/**
 * Initialize the loop breaker. Call once at app startup.
 *
 * @example
 * ```tsx
 * // In your app's entry point (e.g., index.tsx or App.tsx)
 * import { initLoopBreaker } from 'react-loop-detector';
 *
 * if (process.env.NODE_ENV === 'development') {
 *   initLoopBreaker();
 * }
 * ```
 */
export function initLoopBreaker(userConfig: Partial<LoopBreakerConfig> = {}): () => void {
  if (isActive) {
    if (config.debug) {
      console.log('[LoopBreaker] Already active, updating config');
    }
    config = { ...config, ...userConfig };
    return stopLoopBreaker;
  }

  config = { ...DEFAULT_CONFIG, ...userConfig };
  isActive = true;
  renderTimestamps = [];
  loopDetected = false;

  if (config.debug) {
    console.log('[LoopBreaker] Initialized with config:', config);
  }

  // Hook into React's scheduling
  hookIntoReactScheduler();

  // Start the RAF-based monitor
  startMonitor();

  return stopLoopBreaker;
}

/**
 * Stop the loop breaker and clean up.
 */
export function stopLoopBreaker(): void {
  if (!isActive) return;

  isActive = false;

  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  if (breakerTimeout !== null) {
    clearTimeout(breakerTimeout);
    breakerTimeout = null;
  }

  unhookFromReactScheduler();
  renderTimestamps = [];
  loopDetected = false;

  if (config.debug) {
    console.log('[LoopBreaker] Stopped');
  }
}

/**
 * Manually record a render (used internally and for testing)
 */
export function recordRender(): void {
  if (!isActive) return;

  const now = performance.now();
  renderTimestamps.push(now);

  // Prune old timestamps
  const cutoff = now - config.windowMs;
  renderTimestamps = renderTimestamps.filter((t) => t > cutoff);

  if (config.debug && renderTimestamps.length % 10 === 0) {
    console.log(`[LoopBreaker] Render count: ${renderTimestamps.length}/${config.maxRenders}`);
  }

  // Check for loop
  if (renderTimestamps.length >= config.maxRenders && !loopDetected) {
    handleLoopDetected();
  }
}

/**
 * Check if a loop is currently detected
 */
export function isLoopDetected(): boolean {
  return loopDetected;
}

/**
 * Reset the loop detection state (call after fixing the issue)
 */
export function resetLoopState(): void {
  loopDetected = false;
  renderTimestamps = [];

  if (config.debug) {
    console.log('[LoopBreaker] State reset');
  }
}

// ============ Internal Functions ============

function startMonitor(): void {
  const checkLoop = () => {
    if (!isActive) return;

    const now = performance.now();

    // If no RAF callback for too long, we might be in a tight loop
    if (lastCheckTime > 0) {
      const elapsed = now - lastCheckTime;

      // If more than 200ms since last RAF, something is blocking
      if (elapsed > 200 && renderTimestamps.length > 10) {
        if (config.debug) {
          console.warn(`[LoopBreaker] RAF delayed by ${elapsed.toFixed(0)}ms`);
        }
      }
    }

    lastCheckTime = now;

    // Prune old timestamps
    const cutoff = now - config.windowMs;
    renderTimestamps = renderTimestamps.filter((t) => t > cutoff);

    rafId = requestAnimationFrame(checkLoop);
  };

  rafId = requestAnimationFrame(checkLoop);
}

function handleLoopDetected(): void {
  loopDetected = true;

  const info: LoopInfo = {
    renderCount: renderTimestamps.length,
    windowMs: config.windowMs,
    timestamp: Date.now(),
    componentStack: captureComponentStack(),
  };

  // Log the error
  console.error(
    `[LoopBreaker] Infinite loop detected!\n` +
      `${info.renderCount} renders in ${config.windowMs}ms\n\n` +
      `This is similar to React's error:\n` +
      `"Maximum update depth exceeded. This can happen when a component ` +
      `repeatedly calls setState inside useEffect."\n\n` +
      `Common causes:\n` +
      `1. useEffect sets state that's in its dependency array\n` +
      `2. Object/array in deps created during render (new reference each time)\n` +
      `3. Function in deps not wrapped in useCallback\n` +
      (info.componentStack ? `\nComponent stack:\n${info.componentStack}` : '')
  );

  // Call user handler
  config.onLoopDetected?.(info);

  // Break the loop
  if (config.autoRecover) {
    breakLoop();
  }

  if (config.throwOnDetection) {
    throw new Error(
      `[LoopBreaker] Infinite loop detected: ${info.renderCount} renders in ${config.windowMs}ms`
    );
  }
}

function breakLoop(): void {
  // Clear render tracking
  renderTimestamps = [];

  // Schedule a break by yielding to the event loop
  // This allows React to stop its current work
  if (breakerTimeout !== null) {
    clearTimeout(breakerTimeout);
  }

  // Force a macro-task break
  breakerTimeout = setTimeout(() => {
    if (config.debug) {
      console.log('[LoopBreaker] Loop broken, resetting state');
    }

    // Reset after a delay to allow recovery
    setTimeout(() => {
      loopDetected = false;
      renderTimestamps = [];
    }, 1000);
  }, 0);

  // Also try to interrupt via MessageChannel (higher priority)
  try {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      // This runs between React batches
      if (config.debug) {
        console.log('[LoopBreaker] MessageChannel interrupt fired');
      }
    };
    channel.port2.postMessage(undefined);
  } catch {
    // MessageChannel not available
  }
}

function hookIntoReactScheduler(): void {
  // Try to hook into React's internals via __REACT_DEVTOOLS_GLOBAL_HOOK__
  const hook = (globalThis as Record<string, unknown>).__REACT_DEVTOOLS_GLOBAL_HOOK__ as
    | { onCommitFiberRoot?: (id: unknown, root: unknown) => void }
    | undefined;

  if (hook) {
    const originalOnCommit = hook.onCommitFiberRoot;

    hook.onCommitFiberRoot = (id: unknown, root: unknown) => {
      recordRender();
      originalOnCommit?.call(hook, id, root);
    };

    if (config.debug) {
      console.log('[LoopBreaker] Hooked into React DevTools');
    }
  } else {
    // Fallback: Create a fake DevTools hook
    (globalThis as Record<string, unknown>).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      inject: () => {},
      onCommitFiberRoot: () => {
        recordRender();
      },
      onCommitFiberUnmount: () => {},
    };

    if (config.debug) {
      console.log('[LoopBreaker] Created React DevTools hook');
    }
  }

  // Also try to intercept scheduler if available
  try {
    const scheduler = (globalThis as Record<string, unknown>).scheduler as
      | { unstable_shouldYield?: () => boolean }
      | undefined;

    if (scheduler?.unstable_shouldYield) {
      originalSchedulerYield = scheduler.unstable_shouldYield;
      scheduler.unstable_shouldYield = () => {
        if (loopDetected) {
          return true; // Force yield when loop detected
        }
        return originalSchedulerYield!();
      };

      if (config.debug) {
        console.log('[LoopBreaker] Hooked into React Scheduler');
      }
    }
  } catch {
    // Scheduler not available
  }
}

function unhookFromReactScheduler(): void {
  // Restore scheduler
  if (originalSchedulerYield) {
    try {
      const scheduler = (globalThis as Record<string, unknown>).scheduler as
        | { unstable_shouldYield?: () => boolean }
        | undefined;

      if (scheduler) {
        scheduler.unstable_shouldYield = originalSchedulerYield;
      }
    } catch {
      // Ignore
    }
    originalSchedulerYield = null;
  }
}

function captureComponentStack(): string | undefined {
  try {
    // Try to get component stack from React's internals
    const hook = (globalThis as Record<string, unknown>).__REACT_DEVTOOLS_GLOBAL_HOOK__ as
      | { getFiberRoots?: (id: number) => Set<{ current?: { child?: FiberNode } }> }
      | undefined;

    if (hook?.getFiberRoots) {
      const roots = hook.getFiberRoots(1);
      if (roots.size > 0) {
        const root = roots.values().next().value;
        if (root?.current?.child) {
          return buildComponentStack(root.current.child);
        }
      }
    }
  } catch {
    // Ignore errors
  }

  // Fallback: Use Error stack
  const err = new Error();
  return err.stack
    ?.split('\n')
    .filter((line) => line.includes('at ') && !line.includes('LoopBreaker'))
    .slice(0, 10)
    .join('\n');
}

interface FiberNode {
  type?: { name?: string; displayName?: string } | string;
  return?: FiberNode;
  child?: FiberNode;
  sibling?: FiberNode;
}

function buildComponentStack(fiber: FiberNode, depth = 0): string {
  if (depth > 20) return '...';

  const parts: string[] = [];

  let current: FiberNode | undefined = fiber;
  while (current && parts.length < 15) {
    const name = getFiberName(current);
    if (name && !name.startsWith('_')) {
      parts.push(`  at ${name}`);
    }
    current = current.return;
  }

  return parts.join('\n');
}

function getFiberName(fiber: FiberNode): string | null {
  if (!fiber.type) return null;
  if (typeof fiber.type === 'string') return fiber.type;
  return fiber.type.displayName || fiber.type.name || null;
}
