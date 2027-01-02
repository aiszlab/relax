---
"@aiszlab/relax": patch
---

Guard `useMediaQuery` when `matchMedia` is unavailable (e.g. jsdom): treat all queries as not matching and skip listener setup.
