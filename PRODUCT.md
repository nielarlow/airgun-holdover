# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Ships as an Android APK that shows the bundled web app in a WebView, and as an installable web app. The design language is the app's own, not Material or iOS.)

## Users

One owner-user: an air-rifle hunter doing small-game and pest control with a .22 PCP (Gamo Coyote Whisper), a Hawke Airmax 30 SF Compact 6-24x50 scope with the AMX reticle (second focal plane), and a laser rangefinder. He carries an Android phone (OPPO) in the field, and he shoots now and then, every few weeks, so nothing should depend on remembering last time.

Jobs, in the order they happen:
1. Before the hunt (home or vehicle): set up the profile, fetch weather, check holds on paper, measure his groups.
2. At the shot: read the rangefinder, enter the distance, and in about one second know where to put the target on the reticle at his current magnification, and whether the shot is worth taking.

## Product Purpose

Turn a rangefinder distance into the exact AMX reticle hold at the chosen magnification, with centimetres, wind, slope, energy, and a take it / pass verdict for the animal in front of him. Success: he trusts the hold enough to take clean shots and pass on the ones he shouldn't.

## Positioning

The answer is drawn on his own reticle at his own magnification, with the actual animal at true size sitting where the hold puts it, from a solver validated against published tables (1088 automated checks). Generic airgun calculators give a number; this shows the shot.

## Operating Context

- Read in bright sun, one hand on the phone, rifle in the other, a quick glance before the shot.
- Setup, weather, paper checks and group measuring happen before the hunt.
- Often no signal: everything except the weather download works offline.
- Paper checking: printed targets carrying measurement markers, photographed with the phone; shots tapped and sized on the photo.

## Capabilities and Constraints

- Point-mass trajectory solver (GA, G1, G7, RA4, custom drag tables), moist air, station pressure, wind, slope, zero conditions; truing from observed groups; reticle subtension check; scope-height helper.
- Animal targets: doves and pigeons, small birds (mynah, starling, sparrow), hares and rabbits, rats and squirrels, vervet monkeys. Outline plus kill zone, drawn true-size at the aim point; head (brain) or heart-lung zone chosen per shot; side-on or facing chosen per shot.
- Take it / pass: share of shots expected inside the kill zone after his own spread, wind and range error and speed spread, plus a minimum energy per animal. His threshold: 80 % inside.
- Turret and side focus: he can dial instead of holding; the clicks on the turret are an input, and every hold, the chart, the target view and truing count from there. The side-focus mark for each distance is taught from his own wheel.
- Occasional use: after a break of 8 hours or more the app clears last time's wind and slope and opens with a Before-you-shoot check of the turret and the zoom ring; wind can be set by feel (Beaufort signs, speeds at shoulder height); a How to use it guide sits at the foot of Hunt.
- Reading the answer: the AMX mark to aim with is named on the reticle picture. One distance scale shows where the animal is a take, for the head and for heart-lung, with a line where he stands. A pass says what to do: get closer, step back, or switch zones.
- Ready for the season (Target): the five paper checks in order (scope height, zero, groups, reticle at his power, speed), each ticked with its date. A group shot at the zero distance gives the clicks that move the zero.
- Setup on one screen: two short lists of rows. Each row shows what is set now and tags what is still a guess; one row opens at a time.
- Pocket card (Chart): a printable card about 7 by 10 cm with clicks, holds and side focus for 11 distances, with no wind and the turret on zero.
- Speed and pellet kept together: a new pellet keeps the rifle's energy, not the old speed. An estimated speed more than a quarter off the rifle's rated energy brings up a Check the speed card on Hunt and Target with the one-tap fix. The case it catches: a 25.39 gr pellet left at the 15.89 gr pellet's 275 m/s is about 62 J from a 40 J rifle, and every hold past the zero comes out low.
- Zero and switch: he switches between pellets and slugs (JSB Exact Jumbo, JSB Monster, H&N Slug HP). Each ammo keeps its own speed and its own zero, a turret position on the caps. Switching never moves the turret; the app says what to dial. A zero not yet shot is predicted from another by the bore angles and labelled predicted. Three shots tapped on a 1 cm grid give the clicks, which save as that ammo's zero.
- Air: the Coyote is unregulated, so its speed follows the air. The app keeps a log of fills, shots and gauge readings, and shows the pressure, the steady shots left and when to refill. It learns the bar a shot and the seepage from his gauge readings, and can count a fill tank's fills. Low air shows on Hunt, because the shots land low and hit softer.
- Range by size: estimate distance from how many reticle marks an animal spans, when the rangefinder cannot read it.
- Group measuring: photo of a printed target with measurement markers, perspective-corrected; tap shots, adjust their size; gives group size and centre, feeds the take it / pass spread and truing.
- Undecided: his real group size (measured when the rifle is back), real muzzle speed (no chronograph yet), measured scope height.
- Technical: vanilla HTML/CSS/JS ES modules, no build step; WebView APK (Java, no AndroidX); offline by design; signing key exists only on his PC.

## Brand Commitments

- Palette pinned by the owner, "Forest & Sand: natural, premium, outdoors": primary deep forest green #34483A, secondary sage #526B50, #87927B, accent warm sand #D6C8A9, background soft ivory #F5F3EB. A forest-dark theme for low light (follows the phone or manual switch).
- Must not feel cluttered, use small text, look tactical or military (no camo, stencil type, gun-shop styling), or use slow or showy motion.
- App name: Holdover.

## Evidence on Hand

- Hawke AMX reticle booklet for model 13220 (geometry and published holdover charts), Gamo Coyote owner's manual (40 J), H&N published BCs, ChairGun GA table; validation results in README.md and tests/.
- No testimonials, users, or performance claims beyond the test results. Animal sizes and kill zones are researched averages, editable, never presented as exact.

## Product Principles

1. The hold must be readable in one glance in full sun; everything else is secondary on the shot screen.
2. Never overstate certainty: estimates are labelled until he measures them, and the app says pass when the numbers say pass.
3. Humane first: energy and kill-zone checks exist to prevent wounding.
4. Works with no signal, always.
5. One stack, read once from the top in the order a shot is set up (animal, distance and side focus, power and turret, wind and slope, then the answer and the picture). He rejected inputs scattered across a top bar, a bottom dock and pop-ups.
6. Plain words for someone who shoots now and then: clicks in millimetres at this distance, wind by what it moves, a Pass with its fix. Nothing from last time is applied without saying so.
7. The answer keeps up with his thumb: every tap redraws at once. Slow work waits until the taps stop and says "working it out" in the meantime.
8. The rifle is the truth: the turret stays where he put it and the gauge says what is in the rifle. The app tracks them and says what to dial or when to refill; it never moves the turret or the air in its own count without his tap.

## Accessibility & Inclusion

High contrast for sunlight, large type, touch targets of 40 px or more for one-handed use (44 px+ wherever the 360 x 720 screen allows), motion that never delays the answer, reduced-motion respected.
