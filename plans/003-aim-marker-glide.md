# 003 — Let the aim marker glide to its new hold

- **Status**: DONE (v2.0.0): js/reticle.js ReticleView keeps the overlay as one persistent group moved by transform; 180 ms --ease-out glide; .dragging turns it off while the range slider is held.
- **Commit**: 813a79a
- **Severity**: MEDIUM
- **Category**: Missed opportunity (state change), Performance
- **Estimated scope**: js/reticle.js and js/app.js, about 40 lines

## Problem

```js
// js/app.js — current: the whole reticle SVG is rebuilt on every change
html += \`<div class="reticle" id="reticleBox">\${reticleSVG({ aimX: -hMarks, aimY: vMarks, zoom: S.zoom })}</div>\`;
```

The marker teleports when the range changes by button, chip or keypad, so the eye loses where it moved from; rebuilding the SVG each time also makes any transition impossible.

## Target

- Build the reticle SVG once; keep the aim group (marker, animal, kill zone, spread ellipse) as a persistent `<g>` and move it by setting `style.transform = translate(x, y)` in reticle units.
- `.aimgroup { transition: transform 180ms var(--ease-out); }` with `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
- While the range slider is being dragged, add `.dragging` to the reticle so `transition: none`: direct manipulation follows the finger exactly.
- Reduced motion: `transition: none`.

## Steps

1. Split reticle drawing into a static layer (built once per zoom) and an overlay layer updated in place.
2. Update only the overlay's transform and sizes on each render.
3. Toggle `.dragging` on `pointerdown` / `pointerup` of the range slider.

## Boundaries

- Animate `transform` only. Do not rebuild the static reticle on range changes.

## Verification

- **Feel check**: tap 30 then 50: the marker glides down in about 0.18 s; drag the slider: the marker tracks with no lag. Interrupt a glide with another tap: it retargets from where it is.
- **Done when**: the marker never teleports on discrete changes and never lags on drags.
