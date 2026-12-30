---
"@aiszlab/relax": minor
---

Add the `animate` DOM utility to `@aiszlab/relax/dom`: plays keyframes with the Web Animations API (keyframe styles use kebab-case CSS property names, e.g. `background-color`), commits the final keyframe styles to inline style to avoid end-frame flicker, falls back to directly applying final styles when `element.animate` is unavailable, and resolves even if the animation is cancelled.
