---
"@aiszlab/relax": minor
---

Add the `animate` DOM utility to `@aiszlab/relax/dom`: plays keyframes with the Web Animations API, commits the final keyframe styles to inline style to avoid end-frame flicker, falls back to directly applying final styles when `element.animate` is unavailable, and resolves even if the animation is cancelled.
