/**
 * React Loop Detector
 *
 * A lightweight runtime solution for detecting and breaking infinite loops
 * in React applications caused by incorrect useEffect usage.
 *
 * No code changes required - just initialize once at app startup.
 *
 * Based on React 18.3's internal detection mechanisms:
 * - NESTED_PASSIVE_UPDATE_LIMIT = 50 (for useEffect)
 * - NESTED_UPDATE_LIMIT = 50 (for useLayoutEffect)
 * - RE_RENDER_LIMIT = 25 (for render-phase setState)
 *
 * @example
 * ```tsx
 * // In your app's entry point
 * import { initLoopBreaker } from 'react-loop-detector';
 *
 * if (process.env.NODE_ENV === 'development') {
 *   initLoopBreaker({
 *     onLoopDetected: (info) => {
 *       // Custom handling, e.g., send to error tracking
 *       console.error('Loop detected!', info);
 *     },
 *   });
 * }
 * ```
 */

export {
  initLoopBreaker,
  stopLoopBreaker,
  recordRender,
  isLoopDetected,
  resetLoopState,
  type LoopBreakerConfig,
  type LoopInfo,
} from './LoopBreaker';
