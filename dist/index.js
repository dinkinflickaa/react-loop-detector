"use strict";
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.babelPlugin = exports.guard = exports.createIterationGuard = exports.createLoopGuard = exports.isBlocked = exports.stopLoopBreaker = exports.initLoopBreaker = void 0;
// Runtime monitor
var LoopBreaker_1 = require("./LoopBreaker");
Object.defineProperty(exports, "initLoopBreaker", { enumerable: true, get: function () { return LoopBreaker_1.initLoopBreaker; } });
Object.defineProperty(exports, "stopLoopBreaker", { enumerable: true, get: function () { return LoopBreaker_1.stopLoopBreaker; } });
Object.defineProperty(exports, "isBlocked", { enumerable: true, get: function () { return LoopBreaker_1.isBlocked; } });
Object.defineProperty(exports, "createLoopGuard", { enumerable: true, get: function () { return LoopBreaker_1.createLoopGuard; } });
Object.defineProperty(exports, "createIterationGuard", { enumerable: true, get: function () { return LoopBreaker_1.createIterationGuard; } });
Object.defineProperty(exports, "guard", { enumerable: true, get: function () { return LoopBreaker_1.guard; } });
// Babel plugin
var babel_plugin_1 = require("./babel-plugin");
Object.defineProperty(exports, "babelPlugin", { enumerable: true, get: function () { return __importDefault(babel_plugin_1).default; } });
//# sourceMappingURL=index.js.map