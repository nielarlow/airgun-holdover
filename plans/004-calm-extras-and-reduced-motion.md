# 004 — Fade in verdicts and warnings, turn the wind arrow, and keep gentle feedback under reduced motion

- **Status**: DONE (v2.0.0): the verdict re-animates only when take/pass changes; banners rise 200 ms; the wind-clock arrow is one persistent element turned the short way round; reduced-motion block in css/app.css.
- **Commit**: 813a79a
- **Severity**: MEDIUM (accessibility) + LOW (polish)
- **Category**: Accessibility, Missed opportunity
- **Estimated scope**: css/app.css about 25 lines, js/app.js about 10 lines

## Problem

```css
/* css/app.css:183 — current: removes ALL feedback, including opacity and colour */
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
```

Energy warnings and (new) take it / pass verdicts appear instantly, so a state change can go unnoticed; the wind arrow jumps between clock positions.

## Target

```css
:root { --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1); }
.banner, .verdict { animation: rise 200ms var(--ease-out); }
@keyframes rise { from { opacity: 0; transform: translateY(4px); } }
.clock .arrow g { transition: transform 250ms var(--ease-in-out); }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-property: opacity, color, background-color, border-color !important; }
  .banner, .verdict { animation: fade 160ms var(--ease-out); }
  @keyframes fade { from { opacity: 0; } }
}
```

Re-trigger the verdict entrance only when the verdict changes (take it to pass or back), not on every range step: key the element by its state.

## Steps

1. Replace the reduced-motion rule.
2. Add the entrance keyframes and the arrow transition; render the clock arrow as a persistent element rotated by `style.transform`.
3. Only replace the verdict element when its state changes.

## Boundaries

- No motion longer than 300 ms. Never delay the hold text.

## Verification

- **Feel check**: cross the energy limit or flip take it / pass: the panel rises 4 px and fades in once; stepping the range while the verdict stays the same causes no re-animation. Rotate the wind clock: the arrow turns.
- Toggle reduced motion in DevTools Rendering: movement is gone, fades remain.
