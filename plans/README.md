# Animation plans

From the improve-animations audit (15 Dec 2026). Selected by the user: all four.

| # | Plan | Severity | Status |
|---|---|---|---|
| 001 | Press feedback on every pressable | MEDIUM | DONE |
| 002 | Bottom sheets slide up | MEDIUM | DONE |
| 003 | Aim marker glides | MEDIUM | DONE |
| 004 | Calm extras + reduced motion | MEDIUM / LOW | DONE |

Order: 001 (tokens it adds are reused) → 004 → 002 → 003. 003 depends on the reticle being split into a static layer and an overlay, which the redesign does anyway.

Audit note not planned separately: the three fixed layers use backdrop blur (css/app.css:41, 61, 168), which repaints during scroll on mid-range Android WebViews; the redesign uses solid surfaces instead.
