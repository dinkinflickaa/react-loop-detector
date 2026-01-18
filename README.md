# react-loop-detector

Infinite loop protection for JavaScript applications.

Based on how [CodeSandbox](https://github.com/jsbin/loop-protect) and JS Bin handle this:

1. **Babel Plugin** - Transforms `while`/`for`/`do-while` loops at build time
2. **Runtime Guards** - Manual guards for specific loops

> **Note:** This protects against **synchronous loops** (`while`, `for`). It does NOT protect against React useEffect re-render loops - those are async and React handles them internally (throws after 50 nested updates).

## Installation

```bash
npm install react-loop-detector
```

## Approach 1: Babel Plugin (Recommended)

The Babel plugin automatically transforms all `while`, `for`, and `do-while` loops to include timeout checks. This is the same approach used by CodeSandbox.

### Setup

```js
// babel.config.js
module.exports = {
  plugins: [
    ['react-loop-detector/dist/babel-plugin', {
      timeout: 100,           // Break after 100ms (default)
      // OR use iteration limit:
      // maxIterations: 10000, // Break after 10000 iterations
    }]
  ]
};
```

### How It Works

Your code:
```js
while (true) {
  doSomething();
}
```

Gets transformed to:
```js
var _loopStart = Date.now();
while (true) {
  if (Date.now() - _loopStart > 100) {
    console.error("Potential infinite loop detected at line 1");
    break;
  }
  doSomething();
}
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `timeout` | number | 100 | Milliseconds before breaking loop |
| `maxIterations` | number | - | Max iterations (alternative to timeout) |
| `throwOnLoop` | boolean | false | Throw error instead of break |
| `onLoop` | string | console.error | Custom callback when loop detected |

## Approach 2: Runtime Guards

For cases where you can't use Babel or want fine-grained control:

```js
import { createLoopGuard, createIterationGuard } from 'react-loop-detector';

// Time-based guard (breaks after 100ms)
const guard = createLoopGuard(100);
while (someCondition) {
  if (guard()) break;
  // ... loop body
}

// Iteration-based guard (breaks after 10000 iterations)
const guard = createIterationGuard(10000);
while (someCondition) {
  if (guard()) break;
  // ... loop body
}
```

## Why Not Runtime Detection?

You might wonder: why can't we just detect infinite loops at runtime without modifying code?

The problem is **the main thread is blocked** during an infinite loop. JavaScript is single-threaded, so:

- `setTimeout`/`setInterval` callbacks can't fire
- `requestAnimationFrame` callbacks can't fire
- Even Web Workers can't interrupt the main thread

The only reliable solution is to inject checks **inside** the loop itself, which requires either:
1. Build-time transformation (Babel plugin)
2. Manual guards in your code

## React-Specific: useEffect Loops

Infinite loops from `useEffect` are different - they're not tight loops but rapid re-renders:

```jsx
// This causes infinite re-renders, not a tight loop
useEffect(() => {
  setCount(count + 1);
}, [count]);
```

React 18.3 has built-in limits for this:
- `RE_RENDER_LIMIT = 25` - render-phase setState
- `NESTED_PASSIVE_UPDATE_LIMIT = 50` - useEffect updates

The Babel plugin won't help with useEffect loops since those aren't `while`/`for` loops. For useEffect issues, fix the root cause:

```jsx
// Fix: use functional update
useEffect(() => {
  setCount(c => c + 1);
}, []); // No dependency on count

// Fix: memoize objects in deps
const options = useMemo(() => ({ page: 1 }), []);
useEffect(() => {
  fetchData(options);
}, [options]);
```

## References

- [JS Bin loop-protect](https://github.com/jsbin/loop-protect) - Original implementation
- [React source: ReactFiberHooks.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js) - RE_RENDER_LIMIT
- [React source: ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js) - NESTED_UPDATE_LIMIT

## License

MIT
