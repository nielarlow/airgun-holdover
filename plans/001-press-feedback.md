# 001 — Give every pressable a 160 ms press-in

- **Status**: DONE (v2.0.0): css/app.css "press feedback, plan 001"; the range button uses scale(0.98); reduced motion drops the scale.
- **Commit**: 813a79a
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 1 file (css/app.css), about 15 lines

## Problem

Press feedback snaps with no transition, and most tappable controls have none at all.

```css
/* css/app.css:67 — current */
.step:active, .mini:active, .btn:active, .key:active { transform: scale(0.97); }
```

No transition is declared for `transform`, so the scale jumps in and out. Tab bar buttons, quick-range chips, clock buttons, segmented buttons, the range number and the condition strip have no `:active` state. On a one-handed phone tool, a tap with no physical response reads as a missed tap.

## Target

```css
:root { --ease-out: cubic-bezier(0.23, 1, 0.32, 1); }
button, [role=button], .chip { transition: transform 160ms var(--ease-out), background-color 160ms ease, color 160ms ease; }
button:active, [role=button]:active, .chip:active { transform: scale(0.97); }
```

Keep the scale between 0.95 and 0.98. Large targets (the range number, cards) use `scale(0.98)`.

## Repo conventions to follow

- Motion tokens live at the top of `css/app.css` in `:root` next to the colour tokens.
- No hover motion: this is a touch app (`@media (hover: hover) and (pointer: fine)` only if a hover state is ever added).

## Steps

1. Add `--ease-out` to `:root`.
2. Replace the selector at css/app.css:67 with the generic button rule above.
3. Make sure no other rule sets `transition: all` on these elements.

## Boundaries

- Do NOT animate layout properties. Do NOT add hover motion.
- If the selectors no longer match the code (the redesign replaces app.css), apply the same rule to the new button and chip classes and note it.

## Verification

- **Mechanical**: `npm test` still passes (no JS touched).
- **Feel check**: tap the range +/- buttons, tabs, chips: each visibly presses in and springs back; slow motion (DevTools Animations at 10 %) shows a 160 ms ease-out, no snap.
- **Done when**: every tappable element has the press state and a transform transition.
