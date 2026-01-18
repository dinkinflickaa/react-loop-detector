# react-loop-detector

Zero-config runtime detection and breaking of infinite loops in React applications.

## The Problem

Incorrect `useEffect` usage can cause infinite re-render loops that freeze your browser:

```tsx
// This causes an infinite loop!
function Counter() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(count + 1); // Sets state that triggers the effect again
  }, [count]);

  return <div>{count}</div>;
}
```

React 18.3 has internal limits (from source code):
- `RE_RENDER_LIMIT = 25` - for setState during render
- `NESTED_UPDATE_LIMIT = 50` - for useLayoutEffect loops
- `NESTED_PASSIVE_UPDATE_LIMIT = 50` - for useEffect loops

But by the time React throws, your browser tab is often already frozen.

## The Solution

This package detects loops **before** they freeze your browser and breaks them automatically.

## Installation

```bash
npm install react-loop-detector
```

## Usage

Add one line to your app's entry point:

```tsx
// index.tsx or App.tsx
import { initLoopBreaker } from 'react-loop-detector';

// Initialize in development only
if (process.env.NODE_ENV === 'development') {
  initLoopBreaker();
}
```

That's it. No changes to your existing `useEffect` calls required.

## How It Works

1. Hooks into React DevTools' fiber commit events
2. Tracks render frequency across your entire app
3. When renders exceed threshold (50 in 100ms by default), it:
   - Logs detailed error with component stack
   - Forces React to yield via scheduler hooks
   - Breaks the loop using MessageChannel/setTimeout interrupts
   - Auto-recovers after 1 second

## Configuration

```tsx
initLoopBreaker({
  // Maximum renders before detection (default: 50, matches React)
  maxRenders: 50,

  // Time window in ms (default: 100)
  windowMs: 100,

  // Throw error instead of just warning (default: false)
  throwOnDetection: false,

  // Auto-recover by breaking the loop (default: true)
  autoRecover: true,

  // Enable debug logging (default: false)
  debug: false,

  // Custom handler
  onLoopDetected: (info) => {
    // Send to error tracking service
    errorTracker.captureException(new Error('Infinite loop'), {
      extra: info,
    });
  },
});
```

## API

### `initLoopBreaker(config?)`

Initialize the loop breaker. Returns a cleanup function.

### `stopLoopBreaker()`

Stop monitoring and clean up.

### `isLoopDetected()`

Check if a loop is currently detected.

### `resetLoopState()`

Manually reset the detection state after fixing an issue.

## Common Infinite Loop Causes

### 1. State in dependency array that's set in effect

```tsx
// BAD
useEffect(() => {
  setCount(count + 1);
}, [count]);

// GOOD - use functional update
useEffect(() => {
  setCount(c => c + 1);
}, []); // No dependency on count
```

### 2. Object/array created during render

```tsx
// BAD - new object reference every render
useEffect(() => {
  fetchData(options);
}, [{ page: 1 }]); // New object every time!

// GOOD - memoize the object
const options = useMemo(() => ({ page: 1 }), []);
useEffect(() => {
  fetchData(options);
}, [options]);
```

### 3. Function not wrapped in useCallback

```tsx
// BAD - new function reference every render
useEffect(() => {
  onUpdate(data);
}, [onUpdate]); // onUpdate changes every render

// GOOD - stable function reference
const stableOnUpdate = useCallback((d) => {
  console.log(d);
}, []);
useEffect(() => {
  stableOnUpdate(data);
}, [stableOnUpdate, data]);
```

## Performance

- **Zero overhead** when no loop is occurring
- Uses `requestAnimationFrame` for non-blocking monitoring
- Hooks into existing React DevTools infrastructure
- Only active in development by default

## License

MIT
