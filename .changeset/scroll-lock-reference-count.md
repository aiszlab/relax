---
"@aiszlab/relax": patch
---

Fix `useScrollLocker` to reference-count nested locks (an inner overlay closing or mounting with `isLock=false` no longer unlocks an outer modal), avoid CSS Typed OM so it works in jsdom, and detect body overflow on overlay-scrollbar platforms (iOS/Android/macOS) in `isOverflow`.
