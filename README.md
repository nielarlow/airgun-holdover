# Holdover: AMX airgun holds

An offline phone app (Android APK, or a web app on Android and iPhone) that turns a rangefinder distance into
the hold on a **Hawke AMX reticle** at your magnification, plus centimetres, energy, wind and slope corrections.
Version 2 draws the animal you are after on the reticle at its true size, says **take it or pass** for its
head or heart-lung zone, can estimate the range from the animal's size in the scope, and measures your
groups from a photo of a printed target. Version 2.2 reads from the top down, in the order you set up a
shot, and has a quick turret setting: dial 10 clicks up, set the turret to 10, and every hold counts from
there. Version 2.3 is made for someone who shoots now and then: after a break it clears last time's wind
and slope and asks you to check the turret and the power, the wind can be set by feel, the wording is
plainer, and there is a short "How to use it" inside the app. Version 2.4 names the AMX mark you aim
with on the reticle picture. It shows on one distance scale where the animal is a take, for the head and
for heart-lung, and a pass says what to do. The paper checks for the season are now one list, and it
works out how many clicks move the zero. Setup fits on one screen, and the Chart prints a pocket card
of clicks and holds. Version 2.4.1 keeps the speed and the pellet together. A new pellet keeps the
rifle's energy, not the old speed, and a speed that does not suit the pellet brings up a
**Check the speed** card with a one-tap fix. Version 2.5 is made for switching ammo and for an
unregulated rifle:
- **Each pellet or slug keeps its own zero and speed.** Switching says what to dial, and you tap where
  3 shots hit to turn them into clicks.
- **It tracks the air.** It logs fills, shots and gauge readings, and shows how many steady shots are
  left before the refill pressure.

Set up for a **Gamo Coyote Whisper .22** (Gamo manual: 40 J / 30 ft-lb, 232 bar) with a
**Hawke Airmax 30 SF Compact 6-24x50 AMX IR** (Hawke model 13220, second focal plane,
0.1 MRAD clicks). Everything is editable and kept in profiles.

## Install on the phone

**Android app (APK):** install `Holdover-<version>.apk` (allow "install unknown apps" for the app you
open it from). Everything is inside the APK, so it never needs a browser or a cache; only "Get weather
here" uses the internet. Build it with `android\gradlew.bat assembleRelease` (JDK 21); the web files
are copied in on every build. Updates must be signed with the same key (`android/keystore/`, kept off
GitHub) or they won't install over the old app. Version 2 installs over 1.2 and keeps your profiles.
When you measure a group, the app offers the camera or the gallery; a photo taken from the app is saved
in Pictures/Holdover. The app asks for no camera permission: your camera app takes the picture.

**Android (e.g. OPPO), in Chrome:**
1. Open the site in **Chrome** while you have signal (the phone's own browser may not install apps).
2. Tap **Install** on the banner, or ⋮ (top right) → **Install app** / **Add to Home screen**.
3. Open it from the home screen or app drawer once. From then on it works with no signal.
   Anything you set up in Chrome before installing carries over.

**iPhone, in Safari:**
1. Open the site in **Safari** while you have signal.
2. Share → **Add to Home Screen**. Open it from the home screen once.
3. Set up your profile **inside the installed app**: iOS keeps home-screen apps' data separate from Safari.

Either way: Setup → Back up now and then. Only "Get weather here" needs the internet;
"No signal: GPS altitude" and manual entry work offline.

## Using it

Every view reads from the top down, in the order you set up a shot: the animal, the distance and side
focus, power and turret, wind and slope, then the answer and the picture. Only the tabs stay fixed on
the screen. The steps are also inside the app: **How to use it**, at the bottom of Hunt.

- **Back after a break** (8 hours or more since the app was last in use): a **Before you shoot** card
  opens Hunt and Target. Last time's wind and slope are cleared (they belonged to that day), and it asks
  you to check what the app cannot see: is the turret still where the app thinks (tap **On zero** if you
  turned it back), and is the scope's zoom ring on the power shown (**Change** it to what the scope is
  on). Tap **Ready** and it is gone.

- **Hunt** (quick answers in the field): pick the animal in the strip (or "Aim ring only"), the kill zone
  (head or heart-lung) and how it stands (side-on or facing). Then the inputs, each with − and + for a
  quick change and a tap on the value for more: the **distance** (tap it for a keypad; with no reading,
  *range it by size*: count how many marks the animal covers) with the **side focus** setting beside it,
  **power** and **turret**, **wind** (by feel, from calm to strong, or as a speed; and where it comes
  from on a clock face) and **slope** (rangefinder angle or the phone's tilt). Straight under them, the big words are the AMX point to put on the kill zone, then the
  hold in marks and centimetres, then the turret line ("Or dial 6 up" with a **Dialled** button). The pill
  says **Take it** or **Pass** with the share of shots that would land in the kill zone and, on a pass,
  the distance it becomes fine. The picture is your AMX reticle at that power, with the animal to scale
  where the hold puts it and the mark you aim with named beside it on the glass; small kill zones zoom
  the centre automatically. Straight under the picture, two bars show where the animal is a take, for
  the head and for heart-lung, on one distance scale with a line where you are now (tap a bar to switch
  to that zone). On a pass the words say what to do, such as "Get within 22 m for the head, or within
  42 m for heart-lung". Below that: energy, speed, holds at other powers, and the profile and weather
  the answer was worked out for.
- **Quick turret adjustment**: when you dial clicks on the turret (say 10 up), set the **Turret** input
  to the same: − and +, presets from 5 to 40 clicks, or **Dialled** for exactly the clicks this distance
  needs. From then on every hold, the picture, the chart, the target view and truing count from where the
  turret is, and the turret value turns sand so you can't forget it. Tap **Back to zero** when you turn
  the turret back.
- **Side focus**: the wheel setting for this distance. *Teach it your wheel*: focus on something at the
  set distance and save what the wheel reads; two or more saved distances give an exact setting for every
  distance.
- **Target** (calm paper shooting at known distances): pick the paper (the printable Holdover target, or
  a 25, 50 or 100 mm bull), then the same inputs with eight quick distances, then the set-up list:
  turret (on zero, or the clicks for a centre hold), where to aim, wind, and how big your group should
  be. The paper is drawn on your reticle true size, with the ring that holds 80 % of your shots.
- **Ammo and its zero** (top of Target, and the turret sheet on Hunt): a chip for each pellet or slug you
  shoot. Each keeps its own speed and its own zero, a turret position on the caps (up and right).
  Switching never moves the turret: the Turret row on Target and the turret line on Hunt say what to dial
  ("Dial 6 clicks up"), windage included. An ammo not yet shot is predicted from another's zero by the
  bore angle each needs at the zero distance, and is labelled predicted until 3 shots confirm it.
  The turret sheet also tracks the windage and has **I set the caps to zero here**, which moves every
  zero with the caps.
- **Mark your shots** (Target, under the picture): a 16 cm paper of 1 cm squares around the bull, like
  the printed target. Shoot 3 aimed as the list says, tap where each hit, and it gives the clicks
  ("Dial 3 clicks up and 2 clicks left", 3 mm a click at 30 m) and the group size. **I dialled it: save
  the zero** moves this ammo's zero with the turret, so what to hold stays right. Undo puts it back.
- **Air**: the Coyote is unregulated, so the speed follows the air. A touch slow just after a full fill,
  steady through the middle, then falling with every shot. The **Air** row on Target and Hunt opens the
  air sheet:
  - Log shots (+1, or +10 for a magazine), a fill (180 to 232 bar), or what the rifle's gauge reads.
  - It shows about how much is left and how many steady shots before the refill pressure (150 bar to
    start).
  - From your gauge readings it learns the bar a shot and how fast the rifle seeps.
  - When the air is down to the refill pressure, Hunt says so under the answer: shots land low and hit
    softer.
  - With a fill tank set in Setup → Air, it counts what each fill takes from the tank and how many fills
    are left.
- **Ready for the season** (in Target, under the paper): the five paper checks in the order you do
  them. Each gets a tick and its date once done, and each opens its own tool under its row:
  - **Scope height**: measure it.
  - **Zero**: shoot five at the zero distance with the turret on zero. From that group the app says how
    many clicks to dial, up or down and left or right, to move the zero.
  - **Your groups**: measure a group from a photo (drag the four dots onto the corner markers, tap each
    hole; the app straightens the photo so the group comes out in real millimetres).
  - **Reticle at your power**: check it.
  - **Speed**: true the trajectory from a group (tell it how many clicks the turret was on).

  The measuring target prints from the same card.
- **Chart**: holds, clicks and side-focus settings for set distances (counted from the turret when it is
  off zero), and the distance at which each AMX mark is on (like Hawke's booklet charts, but for your
  rifle). Then a **pocket card** about 7 by 10 cm. It holds clicks, holds at your power and the side
  focus for the chart's first 11 distances, with no wind and the turret on zero. **Print the pocket
  card** prints it alone on A4 (print at 100 %), ready to cut out and carry or tape to the stock.
- **Weather**: GPS + Open-Meteo for temperature, station pressure, humidity and a wind forecast you can
  use for the shot (taken down to shoulder height, about two-thirds of the forecast's 10 m wind); or GPS
  altitude with no signal; or type it in. Wind direction is a clock face (12 = from the target).
- **Setup** fits on one screen in two short lists:
  - *Your rifle and scope*: profile, rifle speed, pellet or slug, and the scope (zero, scope height,
    side-focus wheel).
  - *Shooting and the app*: how strict take it or pass is; every animal's size, kill zones and minimum
    energy; the display; and backup.

  Each row shows what is set now. A sand tag marks what is still a guess (the speed, the scope height,
  the spread). Tap a row to open it.

## Before trusting it on game

Four inputs are estimates until you check them. All four are on Target → **Ready for the season**,
which ticks each one off as it is done:

1. **Muzzle speed** (275 m/s with JSB Exact Jumbo 15.89 gr ≈ Gamo's 40 J rating). Without a
   chronograph, shoot a group at 45-55 m and let **Speed → True it** set the speed. The speed belongs
   to the pellet: a 25.39 gr pellet leaves the same rifle at about 220 m/s, not 275.
   - **Changing the pellet** in Setup keeps the muzzle energy and changes the speed to match, and
     says so. If the old speed did not suit the old pellet either, it starts from the rifle's rating.
   - **A speed that does not suit the pellet**, giving more than a quarter more or less energy than
     the rifle's rating, brings up a **Check the speed** card on Hunt and Target. It says which way
     the holds would be wrong and offers the speed the rating gives that pellet in one tap. A speed
     ticked as measured or trued is never questioned.
2. **Scope height** (5.0 cm default). Measure it.
3. **Reticle at your magnification**: the AMX dots are 1 mrad apart only at exactly 10×. Check the
   power you hunt at.
4. **Your spread** (0.28 mrad, about a 2.5 cm five-shot group at 30 m from a field position). Measure a
   few groups; take it or pass also allows for ±1 m/s of wind you misjudged, ±0.5 m of range
   (12 % when ranged by size) and ±4 m/s of shot-to-shot speed, all editable in Setup.

**Vervet monkeys** are protected wildlife in South Africa: killing a damage-causing vervet needs a permit
from the provincial conservation authority, which can also set the method. Check before you shoot.

## How it calculates

- Point-mass (3-DOF) trajectory, 4th-order Runge-Kutta, 0.2 ms steps.
- Drag: ChairGun **GA** (diabolo pellets), **G1**, **G7**, **RA4**, or your own Mach/Cd table.
  A BC is only valid with the table it was measured in, so every library entry carries both.
  Tables use monotone cubic interpolation.
- Air: moist-air density from temperature, **station** pressure and humidity; speed of sound from
  temperature. Sea-level (QNH) pressure is converted with the ICAO standard atmosphere.
- Zero: the bore angle that puts the pellet on the line of sight at the zero distance, in today's
  conditions or your zeroing conditions if set.
- Slope: the whole trajectory is flown at the slope angle; the scope height stays square to the bore.
- Wind: full 3D wind vector (head/tail components change the drop too).
- Reticle: second-focal-plane subtension = 1 mrad × 10 / magnification (Hawke AMX booklet), or your
  measured value.
- Not modelled (all under 1 mm inside 100 m for airguns): spin drift, Coriolis, aerodynamic jump.

## Validation (`npm test`, 1088 checks)

| Check | Result |
|---|---|
| Exact vacuum solution (closed form) | bore angle and drop match to 1e-9 |
| py-ballisticcalc 3.1.1 (open-source solver, RK4), 8 cases: GA, G1, G7, RA4, humid air, wind, ±20-30° slopes, to 150 m | drop within 0.015 cm, speed within 0.03 m/s, time within 0.5 ms |
| Hawke AMX reticle booklet (13220), 4 published holdover charts (.22 and .177, 16 J and 12 ft-lb) | every AMX aim-point distance within the charts' 1 m / 1 yd rounding with GA (G1 cannot match) |
| PelletArc web calculator (GA), its default example to 35 m | drop within 0.05 cm, hold within 0.01 mil; its speeds run 0.5-1.5 m/s lower |
| Truing round trips, wind symmetry, lag rule, reticle maths, wording and signs | pass |
| Turret: holds after dialling, clicks to centre, one answer on every screen, wording, solver end-to-end at 10-60 m | pass |
| Back after a break and wind by feel: the break wording, the Beaufort bands at shoulder height | pass |
| Take it or pass: hit probability against Monte Carlo, ellipse sizes, spread model, range by size | pass |
| Mark names on the picture: the label beside each AMX dot, bar and post, never past the glass, never over the kill zone, past the shot ring when there is room; what a pass says to do, in every case | pass |
| Speed and pellet: the energy check against the rating, the speed the rating gives, a new pellet keeping the energy (or starting from the rating when the old speed did not fit) | pass |
| Zero and switch against the reference numbers of the "Coyote zero & switch" prototype: 3 shots to clicks (9 up and 5 left in ¼ MOA, 7 up and 3 left in 0.1 mrad), the JSB-to-slug switch (10 up), clicks by distance (within 2 clicks of its simpler model); saving a zero keeps the hold; the caps set to zero | pass |
| Air: pressure from fills, shots and gauge readings, steady shots left (about 30 from 232 bar and 20 from 207, as owners report), learning the bar a shot and the seepage, the tank | pass |
| Group measuring: homography round trips, straightening, group size and spread | pass; an end-to-end run on a synthetic, perspective-warped photo put every hole within 0.15 mm |

Notes: JBM's online calculators have been retired, so py-ballisticcalc (validated against JBM by
its authors) stands in. On slopes py-ballisticcalc places the scope vertically above the bore;
this app keeps it square to the bore as on the rifle. The test maps that known h·(1 − cos θ) offset.

Regenerate the reference data with `tools/pybc_ref.py` (needs `pip install py-ballisticcalc`).

## Sources

- Gamo Coyote PCP owner's manual (gamo.com): .22 = 30 ft-lb (40 J), 25 shots at 232 bar, 10.8 mm dovetail.
- Hawke Airmax 30 SF Compact 6-24x50 AMX IR product page and AMX reticle booklet (hawkeoptics.com):
  dots 1 MRAD apart at 10×, bars at 0.5-4.5 MRAD (0.33/1/2/3/4 MRAD wide), dots 0.22 MRAD,
  hollow posts from 5 to 10 MRAD.
- GA drag table: ChairGun "GA retardation table for Diabolo Airgun Pellet", exported from Strelok
  Pro and posted on AirgunNation (2019). G1/G7/RA4: standard BRL/JBM tables as shipped with
  py-ballisticcalc.
- Pellet and slug BCs: H&N product pages (H&N does not state the drag model); JSB values are
  starting estimates to true on paper.
- Energy minimums: Pyramyd AIR game guide (8 ft-lb under 2 lb, 10 ft-lb for 2-20 lb game) and
  Airgun Depot hunting guidelines; applied at the target, which is the cautious reading.
- Animals: typical adult field-guide lengths; kill zones are cautious averages (head and heart-lung
  diameters), all editable. Silhouettes from PhyloPic, public domain (CC0 or Public Domain Mark):
  Streptopelia decaocto, Columba livia, Acridotheres fuscus, starling and sparrow by Andy Wilson;
  Lepus saxatilis by Margot Michaud; rabbit by Ferran Sayol; rat by Arcadia Science; squirrel by
  Anthony Caravaggi; Chlorocebus sabaeus by T. Michael Keesey. Facing views are drawn from simple shapes.
- Icons: Phosphor Icons (MIT, licence in `tools/phosphor-LICENSE.txt`). Typeface: Libre Franklin
  (SIL Open Font License).
- Air (Gamo Coyote .22, unregulated): Gamo's manual gives a 232 bar maximum fill ("doing so will reduce the
  power") and about 25 shots a fill in .22 at 40 J. Airgun Depot's guide confirms there is no regulator and
  gives about 30 level shots from 232 bar, 20 from 207 bar (about 2.5 bar a shot, the level shots ending
  near 155 bar). Hard Air Magazine measured full power at 166 bar, half way on the gauge. Pyramyd AIR lists
  a 153 cc reservoir. The refill pressure, the bar a shot and the seepage are starting values that the app
  replaces with your own as you log the gauge.
- Zero and switch: the prototype "Coyote zero & switch" (tap 3 shots, get clicks; switch loads by clicks),
  its maths replaced here by Holdover's solver and your scope's 0.1 mrad clicks.
- Wind by feel: the Beaufort scale's signs on land (WMO / Met Office), forces 0 to 5, with the speeds taken
  to shoulder height (two-thirds of the 10 m speeds, from the log wind profile over open, bushy ground).
- Weather: Open-Meteo (free, no key). The phone's position is rounded to about 1 km before it is
  sent; nothing else leaves the phone.
