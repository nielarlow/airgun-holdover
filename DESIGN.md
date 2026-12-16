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
    fontSize: "33px"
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
  fine:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: "tnum, lnum"
  value:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "19px"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontFeature: "tnum, lnum"
  body:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum, lnum"
  hold:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.25
    fontFeature: "tnum, lnum"
  control:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.2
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
  micro:
    fontFamily: "Libre Franklin, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  grab: "3px"
  tag: "8px"
  inner: "9px"
  chip: "10px"
  sm: "12px"
  key: "14px"
  md: "16px"
  frame: "18px"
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
    rounded: "{rounded.sm}"
    height: "50px"
  stepper:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    width: "48px"
    height: "50px"
  dial-value:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
    typography: "{typography.value}"
    rounded: "{rounded.sm}"
    height: "46px"
  dial-value-set:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.ink}"
  quick-distance:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.chip}"
    height: "40px"
  quick-distance-selected:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.ivory}"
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

It is a working instrument used one-handed in bright sun and at dusk, by someone who shoots now and then, so density stays moderate, type stays large and the words stay plain. Every view reads once, from top to bottom, in the order a shot is set up: the animal, the distance and side focus, power and turret, wind and slope, then the answer and the picture. After a break the first thing on the screen is a short check of what the app cannot see. Colour is quiet everywhere except where it carries meaning: forest for the chosen and the safe, sand for what needs a look (a dialled turret, an old forecast), brick only for Pass.

The world refuses the category defaults of a hunting app: no dark tactical HUD, no neon numerals, no camouflage, no military stencils, no slow or showy motion. Motion is small and physical: presses give, sheets slide, the aim glides to a new hold.

**Key Characteristics:**
- Ivory plate paper under forest ink; sand as the mount and the selection.
- True-size public-domain silhouettes on the real AMX geometry, never icons standing in for animals; the plate names the mark to use, in the same sand as the answer.
- One workhorse grotesque (Libre Franklin) with tabular, lining figures for every measurement.
- Flat, tonal layering; one soft shadow for things that slide over the page.
- Top to bottom: inputs first, the answer straight under them, the plate last; nothing docked over the content but the tab bar, all inside a 360 x 720 screen.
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
**The Red Means Pass Rule.** Brick red (pass-brick) is spent only on the Pass verdict and the banner that explains it. Setup notices, estimates, an old forecast and warnings about missing data use sand and ink. If red appears anywhere else, the hunter learns to ignore it.

**The Glass Belongs To The Scope Rule.** Inside the reticle circle, colours are the scope's, not the brand's: reticle ink for the posts, illuminated-centre red for the fine lines and dots, a pale glass field. Brand colours enter the glass only as the animal, its kill zone and the sage shot-spread ring.

## Typography

**Display Font:** Libre Franklin (with -apple-system, Segoe UI, Roboto, sans-serif), self-hosted, variable 400 to 800
**Body Font:** Libre Franklin
**Label/Mono Font:** Libre Franklin with tabular, lining figures

**Character:** a sturdy American grotesque with open counters that stays legible in sun glare; heavy weights give the aim point and the range their authority without a second face.

### Hierarchy
- **Display** (800, clamp(38px, 11.6vw, 46px), 1.02): the named aim point ("2nd dot"); long names drop to clamp(30px, 8.6vw, 34px).
- **Numeral** (800, 33px, 1): the range in the Shot Inputs; 31px on phones under 370px. Sheets show their big value at 40 to 46px in the same weight.
- **Headline** (750, 20px, 1.2): card and sheet titles.
- **Value** (800, 19px, 1.2): dial values, side-focus marks, the Set-up List values and the fine offset under the aim point; dial values longer than six characters drop to 16px.
- **Body** (400, 17px, 1.45): running text and fields.
- **Hold** (400, 16px, 1.25): the hold line and the turret line under the aim point.
- **Control** (700, 15px): button labels, quick distances, the profile and air rows.
- **Label** (700, 14px): chips, segmented controls, field labels (600).
- **Fine** (700 to 750, 18px): the fine offset under a long aim-point name, the wind clock's centre, the measured group's figures.
- **Caption** (400 to 800, 13px): plate corner labels, dial captions, the range source line.
- **Micro** (600 to 700, 12px): pill sub-lines and tab labels. Nothing is smaller than 12px.

### Named Rules
**The Plain Words Rule.** Write for someone who shoots every few weeks: clicks in clicks and millimetres at this distance ("One click moves the shot 4.5 mm at 45 m"), wind by what it moves, a verdict with its fix ("fine within 12 m"). mrad stays as the small print, never the headline.

**The One Face Rule.** Libre Franklin carries everything, from the 46 px aim point to the 12 px plate captions. Hierarchy comes from weight (400 to 800) and size, never from a second family.

**The Measurement Voice Rule.** Labels name the quantity and the unit ("Head 1.4 cm", "80 % of shots", "Side focus 40 yd"). No eyebrows, no decorative kickers, no numbering for its own sake.

## Layout

Phone-first, one column, content at most 640px wide with a 14px gutter. Only the five-tab bar (Hunt, Target, Chart, Weather, Setup) is fixed to the screen; everything else scrolls in one stack that reads once from the top, in the order a shot is set up, so the eye never jumps between a header, a footer and pop-ups.

After a break of 8 hours or more, a Before-you-shoot card sits at the very top of Hunt and Target until the hunter taps Ready; it pushes the stack down while it is there. Hunt, for instant answers in the field, is otherwise a fixed first-viewport composition: the species index strip (one-line chips that always leave a partial chip peeking), the kill-zone and pose switches side by side, the Shot Inputs (range with side focus, power with turret, wind with slope), the answer (aim point with the verdict pill beside it, the hold line, the turret line), then the plate. Below the fold, most important first: where it is a take (head and heart-lung bars on one distance scale), the Pass reason with what to do, energy and speed, holds at other powers, notes, the profile and air rows, then How to use it. Target, a calmer page for paper at known distances, opens with the target faces, the same Shot Inputs plus seven quick distances, the Set-up List and the target face on the reticle, then the Season Checklist (scope height, zero, groups, reticle at your power, speed), each check opening its tool under its row. Chart opens with its dial pairs above the table, then where each mark is on and the Pocket Card; Weather opens with the conditions line, then the weather card and the wind forecast; Setup is one screen of rows in two groups (profile, rifle, pellet, scope; shot check, animals, display, back up), each opening its fields in place.

The scope circle on Hunt is sized to the viewport height (100svh minus 493px, between 210 and 360px), so the whole plate shows above the tab bar on his OPPO's 360 x 720 app area, and the answer row keeps a 66px minimum so the plate does not jump when a fine offset appears. Other tabs stack cards with 12px between them; forms use two- or three-column grids whose fields align at the bottom. On narrow phones the chart drops its centimetre and energy columns.

## Elevation & Depth

Flat and tonal. Depth comes from paper layers (ivory ground, raised paper, linen tint) and 1px hairlines. The plate has an inset hairline frame 5px inside its edge, like a printed plate. Only things that slide over the page lift.

### Shadow Vocabulary
- **Sheet lift** (`box-shadow: 0 1px 2px rgb(52 72 58 / .10), 0 6px 20px rgb(52 72 58 / .10)`): bottom sheets and the magnifier loupe. Forest night uses a darker version.

### Named Rules
**The Flat Paper Rule.** Surfaces sit flat on the ivory ground, separated by tint and hairlines. Only bottom sheets and the magnifier loupe lift, with the single soft shadow token.

## Shapes

Soft, consistent corners: 12px for controls, 16px for cards, 22px for the plate and the top of sheets, full pills for the verdict. Nested corners stay concentric (outer radius minus the padding between): 9px for a segment inside a 12px track, 18px for the plate's printed frame 5px inside its 22px edge. Smaller pieces step down on the same scale: 14px keypad keys, 10px quick distances and the active tab's icon pill, 8px power tags and the focus ring, 3px for the sheet's grab handle. The scope is the one true circle in the system, with a thick dark field-stop ring; the zoom button and the magnifier loupe are the only other circles. Animals are organic silhouettes, never assembled from primitives.

## Components

### Buttons
- **Shape:** gently rounded (12px), at least 48px tall.
- **Primary:** forest with ivory text, 10px 16px padding.
- **Secondary:** raised paper with ink text and a moss border.
- **Press:** scale 0.97 over 160ms on cubic-bezier(0.23, 1, 0.32, 1); focus shows a 2.5px forest outline.

### Chips
- **Species index:** raised paper, 44px tall, a 34 x 22px silhouette thumb and a one-line 14px name; selected chips turn forest with ivory text and thumb.
- **Quick distances:** seven equal chips (about 43px wide, 40px tall) under the range on Target, the same size as the turret presets; the current one is forest.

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
The scope view mounted on sand: the AMX reticle drawn from Hawke's geometry (posts in reticle ink, illuminated centre lines and dots in red), the animal silhouette at true size, its kill zone in sand with a forest ring, the shot spread as a dashed sage ellipse, and corner labels for the zone, the spread share, zoom and a live scale bar. Small kill zones zoom the centre automatically until the zone reads at about 24px, and the round zoom button in the bottom-left corner shows the factor. The aim is the hold left after the turret, so a dialled turret moves the animal back towards the centre. The overlay glides 180ms to a new hold.

### Shot Inputs
The one input block at the top of Hunt, Target and Chart, read in the order a shot is set up. Row one: a 48px minus stepper, the range value (forest, a 13px source line, "Range" or "By size", over the 33px number), a plus stepper, and the side-focus tile showing the wheel mark for that distance. Rows two and three are dial pairs, power beside turret and wind beside slope: each dial is a 42px stepper either side of a linen value with a 13px caption over a 19px value; the wind caption carries a small arrow turned to the clock direction. A tap on a value opens its sheet; the steppers change it at once. A turret off zero turns its value sand, so a dialled elevation cannot be forgotten. Target adds a row of eight quick distances; Chart shows only the dial pairs.

### Turret Line
Under the hold line on Hunt, the other way to make the shot: "Or dial 6 up" with a Dialled button that sets the turret in one tap; once dialled, "Turret right for 45 m" with Back to zero; at a dead-on hold, "Nothing to dial". Every hold, the chart, the reticle plate and truing count from where the turret is.

### Set-up List (Target)
A definition list under the inputs, in the order the shot is set up: Turret, Aim, Wind, Group. Each row has a 14px label, a 19px value with a 14px explanation, and its action on the right (Dialled, Back to zero); dividers sit only between rows.

### Before-You-Shoot Card
After a break of 8 hours or more (counted from when the app was last in use or went to the background), a linen card with a moss inset line opens Hunt and Target: "Before you shoot", "Back after 6 weeks. Check the rifle matches the app.", then Set-up List rows for the turret (with On zero when it is off zero), the power (with Change, which opens the power sheet) and, when there were any, last time's wind and slope, already cleared. Ready (forest, full width) closes it; How to use it opens the guide at the foot of Hunt. It rises 200ms into view.

### Speed Check Card
The same linen card, under the Before-you-shoot card when both show, when an estimated speed gives the pellet more than a quarter more or less energy than the rifle's rating (most often a speed kept from another pellet): "Check the speed", then the speed, the pellet and its energy against the rating and which way the holds go wrong ("too small, and past 20 m shots land low"). Use 221 m/s (forest, full width: the speed the rating gives this pellet) fixes it in one tap; Setup opens the Rifle row. A measured or trued speed never raises it. In Setup the Rifle row's tag says "too fast for the pellet" until it is fixed, and a pellet change keeps the energy and says what the speed became.

### Ammo Chips
At the top of Target and in the turret sheet, a chip for each pellet or slug he shoots: a 14px name ("Monster 25.39", "H&N slug 23") over a 12px line. The chip in use is forest and says its zero ("zeroed 16 Dec", "zero predicted", "zero not checked"); the others say what to dial to switch to them from where the turret is ("dial 9 down and 2 right", ", predicted" when the zero is not shot yet). Add opens Setup's Ammo row. Switching never moves the turret: the Turret row and the turret line say what to dial, windage included.

### Mark Your Shots
A card under the Target picture: a 16 cm paper of 1 cm squares (heavier every 5 cm, darker centre lines) around the bull, drawn like the printed target, up to 340px square. A tap is a shot, drawn at the pellet's size and numbered; from two shots a red cross marks the middle of the group with a dashed line to the bull. From three: "Correction for the H&N slug 23 at 30 m" over a 28px/800 answer ("Dial 3 clicks up and 2 clicks left"), the offset and group size in one line, notes for a wide group, a distance away from the zero, or low air, then "I dialled it: save the zero" (forest). Saving moves that ammo's zero with the turret, so what to hold stays right; Undo sits in the confirmation.

### Air Bar
The rifle's air on a 10px pill from 100 to 240 bar, in the rifle gauge's own terms: refill (pass tint with a pass outline) up to the refill pressure, steady (sage) to 215 bar, full (sand) above, and a 3px ink line where the air is now. On Hunt it sits under the facts in a full-width Air row ("About 180 bar", "11 steady shots before 150 bar") that opens the air sheet; on Target it is the first row of the set-up list. In the sheet the bar gets 12px labels (refill, 150, steady, 215, full), then shots (+1, +10 a magazine), fills (180 to 232), a 5-bar stepper for the gauge, and what it has learned. Only low air reaches the Hunt answer: a pass-tinted line under the turret line.

### Wind By Feel
The wind sheet starts with "How strong is it?": six 58px tiles in two columns, Calm, Light air, Light breeze, Breeze, Windy and Strong, each a 16px name over a 13px sign to look for (the Beaufort land signs). A tile sets a shoulder-height speed (two-thirds of the scale's 10 m speed); the steppers, the unit switch and the clock for the direction follow.

### How To Use It
A collapsed card at the foot of Hunt with seven steps in screen order (animal, distance, side focus, power, turret, wind and slope, aim) and one line on the check after a break.

### Mark Label
On the plate, a sand label with a small diamond pointer names the feature the answer names ("1½ bar", "1st dot", "Post line 7 up") and points at its end, 13px/800, on the side away from the target, only where it fits inside the glass. It never covers the kill zone or the aim ring, and starts past the shot ring when there is room (on either side); with no room it hides. The name in the answer carries the same sand behind it.

### Take-It Bars
Under the plate when an animal is chosen: "Where it's a take for a rabbit" with "now 52 m", then a row per kill zone (14px name, 13px range) with a 14px pill track: the take range filled (forest for the chosen zone, faded sage for the other), a 2px ink line at the current distance, and an axis in four even steps to a little past where you are (60, 80, 100, 120 or 160 m), so the line never sits on the end of a bar and the last two numbers never touch. A tap on a row picks that zone. While an input is changing, the bars wait for the taps to stop.

### Season Checklist
On Target: "Ready for the season", how many of five checks are done, then a row per check: a 22px status disc (moss ring to do; forest with an ivory tick done), the check in 16px/800 with a 14px line of what is known, and a mini button (Measure, Check, True it) that opens the tool under the row and becomes Close. The zero check reads the last group at the zero distance and gives the clicks to move the zero.

### Setup Rows
Setup is two cards of rows under 20px headings: a 14px label column, the value in 16px with sand flags for estimates and guesses, and a caret that turns when the part opens in place under its row.

### Pocket Card
A printable A7 card (74 by 105 mm) on Chart: rifle, pellet and zero, the power, then clicks, hold and side focus by distance with the zero row tinted, and a dated footer. On screen it keeps the 12px floor; on paper it is set at 7.5 to 11pt with a dashed cut line, printed alone on A4.

### Context Rows
Under the details on Hunt, two full-width rows show the profile and the air the answer was worked out for; a tap goes to Setup or Weather. They replace the old top bar, so the answer still says what it assumed.

### Verdict Pill
Take it in forest, Pass in brick, with the share of shots inside and, on a Pass, the distance it becomes fine ("OK to 12 m"). It rises 200ms into view only when the verdict changes.

### Bottom Sheets
Keypad, power, turret (steppers, presets, Dialled for this distance, Back to zero), wind (clock, speed, unit), slope, field guide, range by size and profiles slide up over 280ms on cubic-bezier(0.32, 0.72, 0, 1) and leave in 200ms, over a forest-tinted backdrop.

## Do's and Don'ts

### Do:
- **Do** order every view as the shot is set up: animal, distance and side focus, power and turret, wind and slope, then the answer, then the plate.
- **Do** keep the aim point (display, clamp 38 to 46 px, weight 800) and the verdict pill straight under the inputs, above the plate.
- **Do** size the plate to the viewport height so the whole circle shows above the tab bar on a 360 x 720 phone, and keep the answer row at a fixed minimum height so the plate never jumps.
- **Do** count every hold, the chart and truing from where the turret is, show a turret off zero in sand, and offer the one-tap Dialled and Back to zero.
- **Do** give one turret answer on every screen: a hold left over under 0.15 of a mark is dead on, so Hunt, Target and the turret sheet all say there is nothing to dial.
- **Do** clear the wind and slope after a break of 8 hours or more and ask about the turret and the zoom ring at the top of Hunt and Target; never reset the turret silently, the rifle may still be dialled.
- **Do** label the plate in its four corners: kill zone with its diameter (top left), the shot-spread share (top right), zoom (bottom left), scale bar (bottom right).
- **Do** give every pressable a 160 ms press-in (scale 0.97; 0.98 for large targets) on the ease-out curve.
- **Do** keep field controls at least 40 px in both directions, and 44 px or more wherever the 360 x 720 budget allows (species chips, range steppers, keypad keys).
- **Do** write the hold as the reticle feature first ("2nd dot", "1½ bar") and the offset second ("0.2 higher"), and label that feature on the plate in the same sand as its name in the answer.
- **Do** show where a Pass becomes a take, for both kill zones, on one distance scale, and say what to do ("Get within 22 m for the head, or within 42 m for heart-lung").
- **Do** keep long tools and settings behind rows that show their state (done, estimate, guess); a row opens its part in place.
- **Do** keep each ammo's zero as a turret position and never move the turret when it switches: say what to dial, windage included, and label a predicted zero until 3 shots confirm it.
- **Do** show the air against the rifle gauge's own zones (refill, steady, full) and bring only low air to the Hunt answer.
- **Do** keep the speed and the pellet together: a new pellet keeps the rifle's energy (a heavier pellet is slower), and a speed that does not suit the pellet gets a check card at the top of Hunt and Target with the one-tap fix.

### Don't:
- **Don't** scatter inputs across a top bar, a bottom dock and pop-up tiles; one stack, read once from the top.
- **Don't** make the hunter turn what he sees into numbers first: wind starts from its feel (calm to strong), the exact speed comes second.
- **Don't** make the hunter wait on a tap: work out slow answers (where it is a take) after the taps stop, and keep the verdict instant.
- **Don't** use a dark tactical HUD, neon numerals, camouflage or military stencil type; the user rejected tactical and military looks.
- **Don't** use red for anything but Pass, and don't fill warnings with the Pass wash.
- **Don't** use text glyphs as icons (plus-minus signs, arrows, ticks); use Phosphor icons or words.
- **Don't** draw animals from stacked geometric primitives; use the silhouettes or a single organic outline.
- **Don't** let the plate's labels or the scale bar run over the scope ring; keep them inside the mount's corners.
- **Don't** add slow, bouncy or decorative motion; nothing on the Hunt view moves except in answer to the hunter's input.
