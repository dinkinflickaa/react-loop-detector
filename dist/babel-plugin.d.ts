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
import type { PluginObj, types as t } from '@babel/core';
export interface LoopProtectOptions {
    /** Timeout in ms before breaking loop (default: 100) */
    timeout?: number;
    /** Max iterations before breaking (alternative to timeout) */
    maxIterations?: number;
    /** Custom error message or callback function name */
    onLoop?: string;
    /** Whether to throw instead of break (default: false) */
    throwOnLoop?: boolean;
}
type BabelTypes = typeof t;
export default function loopProtectPlugin({ types: t }: {
    types: BabelTypes;
}, options?: LoopProtectOptions): PluginObj;
export {};
//# sourceMappingURL=babel-plugin.d.ts.map