---
name: Holdover
description: A field-guide plate for one air rifle and its AMX reticle, read at a glance in sun or dusk.
colors:
  forest: "#34483A"
  sage: "#526B50"
  moss: "#87927B"
  sand: "#D6C8A9"
  ivory: "#F5F3EB"
  paper-raised: "#FBFAF6"
  tint: "#ECE5D4"
  tint-deep: "#E3D9C1"
  ink: "#2C3D31"
  ink-soft: "#4E654C"
  hairline: "#DAD5C6"
  pass-brick: "#8B3A2B"
  pass-wash: "#F3E0D8"
  on-pass: "#FBF3EF"
  scope-field: "#1C2620"
  reticle-ink: "#161B17"
  reticle-illumination: "#C3262A"
  night-ground: "#161F19"
  night-raised: "#1D2822"
  night-tint: "#26342B"
  night-pass: "#E39A84"
typography:
  display:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "clamp(38px, 11.6vw, 46px)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  numeral:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "36px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "tnum, lnum"
  headline:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "20px"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum, lnum"
  label:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.2
  caption:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.2
rounded:
  sm: "12px"
  md: "16px"
  plate: "22px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  gutter: "14px"
  card: "16px"
components:
  button-primary:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
    height: "48px"
  chip-species:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.sm}"
    padding: "4px 12px 4px 8px"
    height: "44px"
  chip-species-selected:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.ivory}"
  toggle-segment:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.sm}"
    height: "40px"
  toggle-segment-selected:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
  verdict-take:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  verdict-pass:
    backgroundColor: "{colors.pass-brick}"
    textColor: "{colors.on-pass}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  plate:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.ink}"
    rounded: "{rounded.plate}"
    padding: "8px"
  range-value:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.ivory}"
    typography: "{typography.numeral}"
    rounded: "14px"
    height: "50px"
  card:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "16px"
  input:
    backgroundColor: "{colors.ivory}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    height: "48px"
---

# Design System: Holdover

## Overview

**Creative North Star: "The Field-Guide Plate"**

Holdover reads like a plate from a naturalist's field guide that happens to sit inside a riflescope: ivory paper, forest ink, a sand-coloured mount, and on it the real animal at its true size, placed on the hunter's own Hawke AMX reticle exactly where the hold puts it. Every number on the screen is a measurement a plate would carry: a kill-zone diameter, a scale bar, a share of shots, a distance.

It is a working instrument used one-handed in bright sun and at dusk, so density stays moderate and type stays large: one heavy answer at the top, the plate in the middle, the range control docked under the thumb. Colour is quiet everywhere except where it carries meaning: forest for the chosen and the safe, brick only for Pass.

The world refuses the category defaults of a hunting app: no dark tactical HUD, no neon numerals, no camouflage, no military stencils, no slow or showy motion. Motion is small and physical: presses give, sheets slide, the aim glides to a new hold.

**Key Characteristics:**
- Ivory plate paper under forest ink; sand as the mount and the selection.
- True-size public-domain silhouettes on the real AMX geometry, never icons standing in for animals.
- One workhorse grotesque (Libre Franklin) with tabular, lining figures for every measurement.
- Flat, tonal layering; one soft shadow for things that slide over the page.
- Phone-first: the whole answer, the plate and the range control fit a 360 x 720 screen.
- Forest night: the same palette inverted for low light, sand becoming the accent.

## Colors

A natural, low-chroma palette of forest greens on warm paper, with one warm sand for mounting and selection and a single brick red that means Pass.

### Primary
- **Forest Ink** (forest): the selected species chip, the range value, primary buttons, the Take it pill, the aim ring and the zoom button when zoomed. The colour of "chosen" and "safe".

### Secondary
- **Sage Spread** (sage): the dashed ring that holds the chosen share of shots, the secondary green of the system and the Take it pill in Forest night.

### Tertiary
- **Warm Sand Mount** (sand): the plate mount behind the scope, the kill-zone fill, text selection; the accent and primary-button colour in Forest night.

### Neutral
- **Ivory Plate Paper** (ivory): the page ground and input fields.
- **Raised Paper** (paper-raised): cards, chips, buttons, sheets.
- **Linen Tint** and **Deep Linen** (tint, tint-deep): segmented-control tracks, notes, the active tab's icon pill.
- **Field Ink** and **Soft Field Ink** (ink, ink-soft): text; soft ink for labels and secondary lines (5.8:1 on ivory).
- **Moss Rule** and **Hairline** (moss, hairline): input borders and dividers.
- **Scope Field**, **Reticle Ink**, **Illuminated Centre Red**: only inside the reticle circle.
- **Forest Night** ground, raised and tint: the dark theme's surfaces, with ivory text and sand accents.

### Error
- **Pass Brick** with **On Pass** text (7.0:1), and **Pass Wash** for the Pass reason banner; **Forest Night Pass** in the dark theme.

### Named Rules
**The Red Means Pass Rule.** Brick red (pass-brick) is spent only on the Pass verdict and the banner that explains it. Setup notices, estimates and warnings about missing data use the sand-and-ink note style. If red appears anywhere else, the hunter learns to ignore it.

**The Glass Belongs To The Scope Rule.** Inside the reticle circle, colours are the scope's, not the brand's: reticle ink for the posts, illuminated-centre red for the fine lines and dots, a pale glass field. Brand colours enter the glass only as the animal, its kill zone and the sage shot-spread ring.

## Typography

**Display Font:** Libre Franklin (with -apple-system, Segoe UI, Roboto, sans-serif), self-hosted, variable 400 to 800
**Body Font:** Libre Franklin
**Label/Mono Font:** Libre Franklin with tabular, lining figures

**Character:** a sturdy American grotesque with open counters that stays legible in sun glare; heavy weights give the aim point and the range their authority without a second face.

### Hierarchy
- **Display** (800, clamp(38px, 11.6vw, 46px), 1.02): the named aim point ("2nd dot"); long names drop to clamp(30px, 8.6vw, 34px).
- **Numeral** (800, 36px, 1): the range in the docked range panel.
- **Headline** (750, 20px, 1.2): card and sheet titles.
- **Body** (400, 17px, 1.45): running text; the hold line is 16px and the dial and side-focus line 15px.
- **Label** (700, 14px): chips, segmented controls, field labels (600).
- **Caption** (400 to 800, 12 to 13px): plate corner labels, pill sub-lines, tab labels. Never smaller than 12px.

### Named Rules
**The One Face Rule.** Libre Franklin carries everything, from the 46 px aim point to the 12 px plate captions. Hierarchy comes from weight (400 to 800) and size, never from a second family.

**The Measurement Voice Rule.** Labels name the quantity and the unit ("Head 1.4 cm", "80 % of shots", "Side focus 40 yd"). No eyebrows, no decorative kickers, no numbering for its own sake.

## Layout

Phone-first, one column, content at most 640px wide with a 14px gutter. Two shooting views share one docked range panel: Hunt, for instant answers in the field, and Target, a calmer scrolling page for paper at known distances. Hunt is a fixed first-viewport composition: a slim top bar (profile left, magnification stepper right), the species index strip (one-line chips that always leave a partial chip peeking), the kill-zone and pose switches side by side, the answer (aim point with the verdict pill beside it, the hold line, the dial and side-focus line), then the plate. The range panel and the five-tab bar (Hunt, Target, Chart, Weather, Setup) are fixed to the bottom; on Hunt the panel's second row is three quick-adjust tiles, on Target it is eight quick distances. The scope circle is sized to the viewport height (100svh minus 462px, between 220 and 360px), so the whole plate shows above the range panel on his OPPO's 360 x 720 app area. Other tabs stack cards with 12px between them; forms use two- or three-column grids whose fields align at the bottom. On narrow phones the chart drops its centimetre and energy columns.

## Elevation & Depth

Flat and tonal. Depth comes from paper layers (ivory ground, raised paper, linen tint) and 1px hairlines. The plate has an inset hairline frame 5px inside its edge, like a printed plate. Only things that slide over the page lift.

### Shadow Vocabulary
- **Sheet lift** (`box-shadow: 0 1px 2px rgb(52 72 58 / .10), 0 6px 20px rgb(52 72 58 / .10)`): bottom sheets and the magnifier loupe. Forest night uses a darker version.

### Named Rules
**The Flat Paper Rule.** Surfaces sit flat on the ivory ground, separated by tint and hairlines. Only bottom sheets and the magnifier loupe lift, with the single soft shadow token.

## Shapes

Soft, consistent corners: 12px for controls, 16px for cards, 22px for the plate and the top of sheets, full pills for the verdict. The scope is the one true circle in the system, with a thick dark field-stop ring; the zoom button and the magnifier loupe are the only other circles. Animals are organic silhouettes, never assembled from primitives.

## Components

### Buttons
- **Shape:** gently rounded (12px), at least 48px tall.
- **Primary:** forest with ivory text, 10px 16px padding.
- **Secondary:** raised paper with ink text and a moss border.
- **Press:** scale 0.97 over 160ms on cubic-bezier(0.23, 1, 0.32, 1); focus shows a 2.5px forest outline.

### Chips
- **Species index:** raised paper, 44px tall, a 34 x 22px silhouette thumb and a one-line 14px name; selected chips turn forest with ivory text and thumb.
- **Quick distances:** eight equal chips in the range panel; the current one is forest.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** raised paper with a hairline border.
- **Shadow Strategy:** none (see Elevation).
- **Internal Padding:** 16px.

### Inputs / Fields
- **Style:** ivory fill, moss 1px border, 12px corners, 48px tall, 17px text; labels sit above in 14px soft ink.
- **Focus:** 2.5px forest outline, 2px offset.

### Navigation
- Five tabs fixed to the bottom with 22px Phosphor icons and 12px labels; the active tab gets ink text and a deep-linen pill behind its icon. The Android back button steps back through tabs.

### The Plate (signature)
The scope view mounted on sand: the AMX reticle drawn from Hawke's geometry (posts in reticle ink, illuminated centre lines and dots in red), the animal silhouette at true size, its kill zone in sand with a forest ring, the shot spread as a dashed sage ellipse, and corner labels for the zone, the spread share, zoom and a live scale bar. Small kill zones zoom the centre to 2.5x automatically, labelled "Centre x2.5". The overlay glides 180ms to a new hold.

### Quick-Adjust Tiles
Three equal tiles under the range on Hunt: Side focus, Wind and Slope, each an icon, a 12px label and a 15px value, 44px tall on the background paper. A tap opens a bottom sheet that changes the value at once (steppers, presets, a wind clock, a keypad that teaches the side-focus wheel).

### Shot Steps (Target)
A numbered list on a card: power, side focus, elevation, wind, shoot. Each row has a linen number disc, a 13px label, a 19px value with a 14px explanation, and its adjust control on the right.

### Verdict Pill
Take it in forest, Pass in brick, with the share of shots inside and, on a Pass, the distance it becomes fine ("OK to 12 m"). It rises 200ms into view only when the verdict changes.

### Bottom Sheets
Keypad, magnification, field guide, range by size and profiles slide up over 280ms on cubic-bezier(0.32, 0.72, 0, 1) and leave in 200ms, over a forest-tinted backdrop.

## Do's and Don'ts

### Do:
- **Do** keep the aim point (display, clamp 38 to 46 px, weight 800) and the verdict pill in the first glance, above the plate.
- **Do** size the plate to the viewport height so the whole circle shows above the docked range panel on a 360 x 720 phone.
- **Do** label the plate in its four corners: kill zone with its diameter (top left), the shot-spread share (top right), zoom (bottom left), scale bar (bottom right).
- **Do** give every pressable a 160 ms press-in (scale 0.97; 0.98 for large targets) on the ease-out curve.
- **Do** keep touch targets at 44 px or more for anything used in the field (chips, toggles, steppers, keypad keys).
- **Do** write the hold as the reticle feature first ("2nd dot", "1½ bar") and the offset second ("0.2 higher").

### Don't:
- **Don't** use a dark tactical HUD, neon numerals, camouflage or military stencil type; the user rejected tactical and military looks.
- **Don't** use red for anything but Pass, and don't fill warnings with the Pass wash.
- **Don't** use text glyphs as icons (plus-minus signs, arrows, ticks); use Phosphor icons or words.
- **Don't** draw animals from stacked geometric primitives; use the silhouettes or a single organic outline.
- **Don't** let the plate's labels or the scale bar run over the scope ring; keep them inside the mount's corners.
- **Don't** add slow, bouncy or decorative motion; nothing on the Shoot tab moves except in answer to the hunter's input.
