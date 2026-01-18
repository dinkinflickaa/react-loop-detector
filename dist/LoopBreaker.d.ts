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
export declare function initLoopBreaker(userConfig?: LoopBreakerConfig): () => void;
/**
 * Stop the loop breaker and clean up resources.
 */
export declare function stopLoopBreaker(): void;
/**
 * Check if the main thread is currently detected as blocked.
 */
export declare function isBlocked(): boolean;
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
export declare function createLoopGuard(timeoutMs?: number): () => boolean;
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
export declare function createIterationGuard(maxIterations?: number): () => boolean;
export { createLoopGuard as guard };
//# sourceMappingURL=LoopBreaker.d.ts.map