# Design: `useDeepCompareEffect` & `isEqual`

## Overview

Add a `useDeepCompareEffect` hook to `@aiszlab/relax`, modeled on ahooks' signal-counter design, backed by a self-implemented `isEqual` utility so no new runtime dependency is added. Use the hook in `useMediaQuery` to replace the `JSON.stringify(query)` dependency serialization.

## Goals

- `useDeepCompareEffect(callback, deps?)` behaves like `useEffect` but re-runs the effect only when `deps` change by deep equality.
- Export a reusable `isEqual(a, b)` deep-equality utility from relax.
- `useMediaQuery` stops serializing `query`; string and one-element array forms are treated as the same dependency.

## Non-goals

- No `createDeepCompareEffect` factory and no `useDeepCompareLayoutEffect` — relax has no layout effect hook, so the factory is premature abstraction.
- No new runtime dependency (no `react-fast-compare` / lodash).
- No deep matching of `Map` keys or `Set` members — they use SameValueZero (`b.has(key)`), same as `fast-deep-equal` / ahooks.

## Approaches considered

1. Keep `JSON.stringify(query)` in `useMediaQuery` only — minimal, but not reusable; still has key-order / cycle / string-vs-array issues.
2. ahooks design + `react-fast-compare` — battle-tested, but adds a runtime dependency.
3. **(chosen)** ahooks signal-counter design + own `isEqual` in `src/utils` — no dependency, reusable utility.

## Design

### `isEqual(a: unknown, b: unknown): boolean`

**File:** `packages/relax/src/utils/is-equal.ts` (exported from `src/index.ts`)

- Leaf comparison uses `Object.is` (so `NaN` equals `NaN`, `+0` does not equal `-0` — same semantics as React's dependency comparison).
- Functions compare by reference only.
- Objects require identical prototypes, then:
  - `Date` — `getTime()` compared with `Object.is`
  - `RegExp` — `source` and `flags`
  - `Array` — same length, element-wise recursive
  - `Map` — same size; each key exists in `b` (`b.has`), values recursive
  - `Set` — same size; each value exists in `b` (`b.has`)
  - other objects — same own enumerable string key count, `hasOwnProperty` check, values recursive; for React elements (`$$typeof` present) skip `_owner` (private circular owner reference)
- Circular references: `WeakMap<object, WeakSet<object>>` tracks `(a, b)` pairs being compared; encountering an in-progress pair returns `true`.

### `useDeepCompareEffect`

**File:** `packages/relax/src/hooks/use-deep-compare-effect.ts` (exported from `src/index.ts`)

```ts
export const useDeepCompareEffect = (callback: ThenableEffectCallback, deps?: DependencyList) => {
  const ref = useRef<DependencyList | undefined>(void 0);
  const signalRef = useRef(0);

  if (isUndefined(deps) || !isEqual(deps, ref.current)) {
    signalRef.current += 1;
  }
  ref.current = deps;

  useEffect(() => {
    return effect(callback);
  }, [signalRef.current]);
};
```

- `deps` omitted/`undefined` → signal increments every render → runs every render, like native `useEffect`.
- `deps` = `[]` → runs once on mount.
- Wrapping with `effect()` matches `useUpdateEffect` (thenable effects allowed; cleanup returned for normal callbacks).

### `useMediaQuery` changes

**File:** `packages/relax/src/hooks/use-media-query.ts`

- Remove `const _query = useMemo(() => JSON.stringify(query), [query]);`.
- Replace the `useEffect(..., [_query])` with `useDeepCompareEffect(..., [queries])`.
- `queries = useMemo(() => toArray(query), [query])` stays. Inline arrays create a fresh `queries` each render, but deep equality prevents effect re-runs. `"x"` and `["x"]` both normalize to `["x"]` → no listener teardown/rebuild.

## Testing

- `packages/relax/__test__/utils/is-equal.test.ts` — primitives & `Object.is` semantics, arrays/objects nesting, key count, `Date`/`RegExp`/`Map`/`Set`, cycles, functions, prototypes, React element `_owner` skip.
- `packages/relax/__test__/hooks/use-deep-compare-effect.test.ts` — runs on mount, no rerun on newly-allocated deeply-equal deps, rerun on deep change, undefined deps run every render, `[]` mount-only, cleanup on change/unmount, latest closure used.
- `packages/relax/__test__/hooks/use-media-query.test.ts` — string ↔ one-element array does not resubscribe; new deeply-equal array does not resubscribe; changed query does resubscribe.
