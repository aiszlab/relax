---
"@aiszlab/relax": minor
---

Add `useDeepCompareEffect` and `isEqual`: `useDeepCompareEffect` behaves like `useEffect` but re-runs the effect only when deps change by deep equality; `isEqual` deeply compares arrays, objects, `Map`, `Set`, `Date`, `RegExp`, and handles circular references without adding a dependency. `useMediaQuery` now uses `useDeepCompareEffect` on normalized queries instead of `JSON.stringify(query)`, so switching between a string and a one-element array no longer resubscribes.
