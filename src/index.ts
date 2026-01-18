/**
 * React Loop Detector
 *
 * Two approaches for infinite loop protection:
 *
 * 1. **Babel Plugin (Recommended)** - Transforms loops at compile time
 *    to inject timeout checks. Zero runtime overhead, catches all loops.
 *
 * 2. **Runtime Monitor** - Uses Web Worker to detect when main thread
 *    is blocked. Works without build changes but can only detect, not prevent.
 *
 * @example
 * ```tsx
 * // Option 1: Babel plugin (in babel.config.js)
 * module.exports = {
 *   plugins: [
 *     ['react-loop-detector/babel', { timeout: 100 }]
 *   ]
 * };
 *
 * // Option 2: Runtime monitor (in app entry)
 * import { initLoopBreaker } from 'react-loop-detector';
 * initLoopBreaker({ onBlocked: console.error });
 * ```
 */

// Runtime monitor
export {
  initLoopBreaker,
  stopLoopBreaker,
  isBlocked,
  createLoopGuard,
  createIterationGuard,
  guard,
  type LoopBreakerConfig,
  type BlockedInfo,
} from './LoopBreaker';

// Babel plugin
export { default as babelPlugin } from './babel-plugin';
export type { LoopProtectOptions } from './babel-plugin';
