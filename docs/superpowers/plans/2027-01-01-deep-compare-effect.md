# `useDeepCompareEffect` & `isEqual` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `useDeepCompareEffect` and a self-implemented `isEqual` utility to `@aiszlab/relax`, and replace `useMediaQuery`'s `JSON.stringify(query)` dependency with the hook.

**Architecture:** `isEqual` in `src/utils/is-equal.ts` is a recursive deep-equality check (Object.is leaves, prototype check, Date/RegExp/Array/Map/Set branches, cycle guard, React element `_owner` skip, no dependency). `useDeepCompareEffect` in `src/hooks/use-deep-compare-effect.ts` follows ahooks' signal-counter pattern using `isEqual`. `useMediaQuery` swaps its `useEffect` for `useDeepCompareEffect` with `[queries]`.

**Tech Stack:** TypeScript, React 19, Vitest, `@testing-library/react`

**Spec:** `docs/superpowers/specs/2027-01-01-deep-compare-effect-design.md`

## Global Constraints

- No new runtime dependency.
- Use `void 0`, never the `undefined` identifier; use existing guards from `src/is/` (`isUndefined`, `isArray`, `isObject`, `isFunction`, `isMap`, `isSet`).
- Hook files follow relax conventions: `/** @author murukal */` + `@description` JSDoc, thenable effects wrapped with `effect()` from `src/utils/effect.ts`.
- No `git commit` without explicit user permission.
- Tests in `packages/relax/__test__/` mirroring `src/` (`vitest`, jsdom environment, globals enabled); run with `cd packages/relax && npx vitest run <file>`.

## Review Focus

- `NaN` and `+0`/`-0` in deps: `isEqual` must match `Object.is` leaf semantics (`NaN` equal, `+0` ≠ `-0`).
- Deps with circular references: must terminate and report equal for structurally equal cycles.
- `deps` omitted (`undefined`): must behave like native `useEffect` and run every render.
- Effect callback changing while deps stay deeply equal: must not rerun, but a later deps change must invoke the latest callback (no stale closure).
- `Set` of object literals / different class prototypes: must not be treated as equal.

---

### Task 1: `isEqual` utility

**Files:**
- Create: `packages/relax/src/utils/is-equal.ts`
- Modify: `packages/relax/src/index.ts` (utils section)
- Test: `packages/relax/__test__/utils/is-equal.test.ts`

**Interfaces:**
- Produces: `isEqual(a: unknown, b: unknown): boolean`

- [ ] **Step 1: Write the failing test** — `packages/relax/__test__/utils/is-equal.test.ts`

```ts
import { isEqual } from "../../src";

describe("`isEqual` util", () => {
  it("compares primitives with Object.is semantics", () => {
    expect(isEqual(1, 1)).toBe(true);
    expect(isEqual("a", "a")).toBe(true);
    expect(isEqual(1, "1")).toBe(false);
    expect(isEqual(null, void 0)).toBe(false);
    expect(isEqual(NaN, NaN)).toBe(true);
    expect(isEqual(+0, -0)).toBe(false);
  });

  it("compares arrays and nested objects", () => {
    expect(isEqual([1, { a: [2, 3] }], [1, { a: [2, 3] }])).toBe(true);
    expect(isEqual([1, 2], [1, 2, 3])).toBe(false);
    expect(isEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(isEqual({ a: 1 }, { a: 1, b: void 0 })).toBe(false);
    expect(isEqual({ a: 1 }, { a: 2 })).toBe(false);
  });

  it("compares functions by reference only", () => {
    const fn = () => {};
    expect(isEqual(fn, fn)).toBe(true);
    expect(isEqual(() => {}, () => {})).toBe(false);
  });

  it("compares Date and RegExp by value", () => {
    expect(isEqual(new Date(1000), new Date(1000))).toBe(true);
    expect(isEqual(new Date(1000), new Date(2000))).toBe(false);
    expect(isEqual(/a/gi, /a/gi)).toBe(true);
    expect(isEqual(/a/g, /a/i)).toBe(false);
  });

  it("compares Map values deeply and Map/Set membership with SameValueZero", () => {
    expect(isEqual(new Map([["a", { x: 1 }]]), new Map([["a", { x: 1 }]]))).toBe(true);
    expect(isEqual(new Map([["a", 1]]), new Map([["a", 2]]))).toBe(false);
    expect(isEqual(new Map([["a", 1]]), new Map([["b", 1]]))).toBe(false);
    expect(isEqual(new Set([1, 2]), new Set([2, 1]))).toBe(true);
    expect(isEqual(new Set([1]), new Set([2]))).toBe(false);
    expect(isEqual(new Set([{ a: 1 }]), new Set([{ a: 1 }]))).toBe(false);
  });

  it("requires identical prototypes", () => {
    class Foo {
      value = 1;
    }
    class Bar {
      value = 1;
    }
    expect(isEqual(new Foo(), new Foo())).toBe(true);
    expect(isEqual(new Foo(), new Bar())).toBe(false);
    expect(isEqual(new Foo(), { value: 1 })).toBe(false);
  });

  it("handles circular references", () => {
    const a: Record<string, unknown> = { name: "a" };
    a.self = a;
    const b: Record<string, unknown> = { name: "a" };
    b.self = b;
    expect(isEqual(a, b)).toBe(true);
    expect(isEqual(a, { name: "a", self: { name: "b" } })).toBe(false);
  });

  it("ignores React element _owner", () => {
    const element = (owner: unknown) => ({
      $$typeof: Symbol.for("react.element"),
      type: "div",
      key: null,
      ref: null,
      props: { children: "hi" },
      _owner: owner,
    });
    expect(isEqual(element({ fiber: 1 }), element({ fiber: 2 }))).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/relax && npx vitest run __test__/utils/is-equal.test.ts`
Expected: FAIL — `isEqual` not exported / undefined.

- [ ] **Step 3: Implement `isEqual`** in `packages/relax/src/utils/is-equal.ts`

`Object.is` for equal leaves; reject non-objects and functions; track `(a, b)` pairs in a `WeakMap<object, WeakSet<object>>` for cycles; require equal prototypes; branch for `Date` (getTime via `Object.is`), `RegExp` (source + flags), `Array` (length + recursive items), `Map` (size + `b.has(key)` + recursive values), `Set` (size + `b.has(value)`); otherwise compare `Object.keys` length, `hasOwnProperty`, and recursive values, skipping `_owner` when `$$typeof` is present on `a`. Export `isEqual(a: unknown, b: unknown): boolean`.

- [ ] **Step 4: Export from barrel** — add `export { isEqual } from "./utils/is-equal";` to the utils section of `packages/relax/src/index.ts`.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd packages/relax && npx vitest run __test__/utils/is-equal.test.ts`
Expected: PASS.

---

### Task 2: `useDeepCompareEffect` hook

**Files:**
- Create: `packages/relax/src/hooks/use-deep-compare-effect.ts`
- Modify: `packages/relax/src/index.ts` (hooks section)
- Test: `packages/relax/__test__/hooks/use-deep-compare-effect.test.ts`

**Interfaces:**
- Consumes: `isEqual(a: unknown, b: unknown): boolean` (Task 1), `effect(callable: ThenableEffectCallback)` from `src/utils/effect.ts`, `isUndefined` from `src/is/is-undefined.ts`.
- Produces: `useDeepCompareEffect(callback: ThenableEffectCallback, deps?: DependencyList): void`

- [ ] **Step 1: Write the failing test** — `packages/relax/__test__/hooks/use-deep-compare-effect.test.ts`

```ts
import { renderHook } from "@testing-library/react";
import { useDeepCompareEffect } from "../../src";

describe("useDeepCompareEffect", () => {
  it("runs effect on mount", () => {
    const effect = vi.fn();
    renderHook(() => useDeepCompareEffect(effect, [{ a: 1 }]));
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("does not rerun when deps are newly allocated but deeply equal", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(
      ({ value }) => useDeepCompareEffect(effect, [[1, { a: value }]]),
      { initialProps: { value: 1 } },
    );
    expect(effect).toHaveBeenCalledTimes(1);

    rerender({ value: 1 });
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("reruns when deps deeply change", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(
      ({ value }) => useDeepCompareEffect(effect, [{ a: value }]),
      { initialProps: { value: 1 } },
    );
    expect(effect).toHaveBeenCalledTimes(1);

    rerender({ value: 2 });
    expect(effect).toHaveBeenCalledTimes(2);
  });

  it("runs every render when deps is omitted", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(() => useDeepCompareEffect(effect));
    expect(effect).toHaveBeenCalledTimes(1);

    rerender();
    expect(effect).toHaveBeenCalledTimes(2);
  });

  it("runs once when deps is empty", () => {
    const effect = vi.fn();
    const { rerender } = renderHook(() => useDeepCompareEffect(effect, []));
    rerender();
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("calls cleanup on unmount and before rerun", () => {
    const cleanup = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ value }) => useDeepCompareEffect(() => cleanup, [value]),
      { initialProps: { value: 1 } },
    );

    rerender({ value: 2 });
    expect(cleanup).toHaveBeenCalledTimes(1);

    unmount();
    expect(cleanup).toHaveBeenCalledTimes(2);
  });

  it("uses the latest callback when deps change", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ value, callback }) => useDeepCompareEffect(callback, [value]),
      { initialProps: { value: 1, callback: first } },
    );
    expect(first).toHaveBeenCalledTimes(1);

    rerender({ value: 1, callback: second });
    expect(second).not.toHaveBeenCalled();

    rerender({ value: 2, callback: second });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/relax && npx vitest run __test__/hooks/use-deep-compare-effect.test.ts`
Expected: FAIL — `useDeepCompareEffect` not exported / undefined.

- [ ] **Step 3: Implement `useDeepCompareEffect`** in `packages/relax/src/hooks/use-deep-compare-effect.ts`

Signal-counter pattern (ahooks):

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

- [ ] **Step 4: Export from barrel** — add `export { useDeepCompareEffect } from "./hooks/use-deep-compare-effect";` to the hooks section of `packages/relax/src/index.ts`.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd packages/relax && npx vitest run __test__/hooks/use-deep-compare-effect.test.ts`
Expected: PASS.

---

### Task 3: Use `useDeepCompareEffect` in `useMediaQuery`

**Files:**
- Modify: `packages/relax/src/hooks/use-media-query.ts`
- Test: `packages/relax/__test__/hooks/use-media-query.test.ts`

**Interfaces:**
- Consumes: `useDeepCompareEffect(callback: ThenableEffectCallback, deps?: DependencyList): void` (Task 2)

- [ ] **Step 1: Add failing tests** to `packages/relax/__test__/hooks/use-media-query.test.ts`

```ts
it("does not resubscribe when query switches between string and one-element array", () => {
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();
  globalThis.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener,
    removeEventListener,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })) as unknown as typeof globalThis.matchMedia;

  const { rerender } = renderHook(
    ({ query }) => useMediaQuery(query),
    { initialProps: { query: "(min-width: 768px)" as string | string[] } },
  );
  expect(addEventListener).toHaveBeenCalledTimes(1);

  rerender({ query: ["(min-width: 768px)"] });
  expect(addEventListener).toHaveBeenCalledTimes(1);
  expect(removeEventListener).not.toHaveBeenCalled();
});

it("does not resubscribe when a new array has the same queries", () => {
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();
  globalThis.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener,
    removeEventListener,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })) as unknown as typeof globalThis.matchMedia;

  const { rerender } = renderHook(
    ({ query }) => useMediaQuery(query),
    { initialProps: { query: ["(min-width: 768px)", "(max-width: 1024px)"] } },
  );
  expect(addEventListener).toHaveBeenCalledTimes(2);

  rerender({ query: ["(min-width: 768px)", "(max-width: 1024px)"] });
  expect(addEventListener).toHaveBeenCalledTimes(2);
  expect(removeEventListener).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run tests to verify the first fails**

Run: `cd packages/relax && npx vitest run __test__/hooks/use-media-query.test.ts`
Expected: FAIL on the string ↔ one-element array test (effect resubscribes because `JSON.stringify` differs).

- [ ] **Step 3: Update `useMediaQuery`**

Remove `const _query = useMemo(() => JSON.stringify(query), [query]);` and the `useEffect` import; import and use `useDeepCompareEffect` from `./use-deep-compare-effect` with `[queries]` as deps.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/relax && npx vitest run __test__/hooks/use-media-query.test.ts`
Expected: PASS.

- [ ] **Step 5: Run the full relax test suite**

Run: `cd packages/relax && npx vitest run`
Expected: all tests pass.
