# 002 — Slide bottom sheets up instead of popping them in

- **Status**: DONE (v2.0.0): the data-open fallback path is used everywhere (js/app.js openSheet/closeSheet), 280 ms open on --ease-drawer, 200 ms close, backdrop fade; reduced motion fades instead.
- **Commit**: 813a79a
- **Severity**: MEDIUM
- **Category**: Missed opportunity (spatial origin), Interruptibility
- **Estimated scope**: css/app.css about 25 lines, js/app.js about 15 lines

## Problem

```js
// js/app.js:606 — current
function openSheet(html) { $('sheetBody').innerHTML = html; const d = $('sheet'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
```

The keypad, magnification and profile sheets appear centred, instantly, with no motion explaining where they came from; closing teleports them away.

## Target

The dialog is a bottom sheet anchored to the bottom edge.

```css
:root { --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1); }
dialog.sheet { margin: auto 0 0; width: 100%; max-width: 640px; transform: translateY(100%);
  transition: transform 280ms var(--ease-drawer), overlay 280ms allow-discrete, display 280ms allow-discrete; }
dialog.sheet[open] { transform: translateY(0); }
@starting-style { dialog.sheet[open] { transform: translateY(100%); } }
dialog.sheet::backdrop { background: rgb(20 28 22 / 0); transition: background-color 200ms var(--ease-out), overlay 200ms allow-discrete, display 200ms allow-discrete; }
dialog.sheet[open]::backdrop { background: rgb(20 28 22 / .45); }
@starting-style { dialog.sheet[open]::backdrop { background: rgb(20 28 22 / 0); } }
```

Closing: 200 ms (exit faster than entry). Fallback for WebViews without `@starting-style`: add a `data-open` attribute one animation frame after `showModal()` and drive the transform from it; on close, remove `data-open`, wait for `transitionend` (max 250 ms), then `close()`.

## Steps

1. Add `--ease-drawer` to `:root`; give the dialog the class `sheet`.
2. Add the CSS above.
3. In `openSheet`, after `showModal()`, `requestAnimationFrame(() => d.dataset.open = '1')`; in `closeSheet`, delete `data-open`, then close after `transitionend` or 250 ms.
4. Reduced motion: no translate; opacity 0 to 1 over 160 ms instead.

## Boundaries

- Keep the dialog element and its focus handling. No new dependencies.

## Verification

- **Feel check**: open the range keypad: it rises from the bottom edge in under 0.3 s and the backdrop dims; tapping the backdrop or Done drops it faster than it came. Spam open and close: no restart from zero, no stuck backdrop.
- **Done when**: all three sheets slide, reduced motion fades only.
