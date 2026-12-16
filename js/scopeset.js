// What to set on the scope for a distance: turret clicks (elevation and windage) and the side-focus wheel.
// The side focus is also what removes parallax: set it right and the reticle stays put on the target
// when the eye moves behind the scope.

export const YARD_M = 0.9144;
export const CLOSEST_FOCUS_M = 9.144; // Hawke Airmax 30 SF: side focus from 10 yd (9 m) to infinity

// Clicks from the zero: positive up / right. clickMrad: 0.1 for 1/10 mrad turrets.
export function dialClicks(holdMrad, windMrad, clickMrad) {
  const r = v => Math.sign(v) * Math.round(Math.abs(v)) || 0; // same rounding up and down, left and right
  const up = r(holdMrad / clickMrad), right = r(windMrad / clickMrad);
  const parts = [];
  if (up) parts.push(`${Math.abs(up)} ${up > 0 ? 'up' : 'down'}`);
  if (right) parts.push(`${Math.abs(right)} ${right > 0 ? 'right' : 'left'}`);
  return { up, right, text: parts.join(', ') };
}

// The elevation turret, counted in clicks up from the zero (negative = down). Once it is off zero,
// every hold on the reticle counts from where it is set, not from the zero.
export function turretText(t) { return t === 0 ? 'zero' : `${Math.abs(t)} ${t > 0 ? 'up' : 'down'}`; }
// The same in a sentence, with the unit: "zero", "1 click up", "31 clicks up".
const clickWord = n => (Math.abs(n) === 1 ? 'click' : 'clicks');
export function clicksText(t) { return t === 0 ? 'zero' : `${Math.abs(t)} ${clickWord(t)} ${t > 0 ? 'up' : 'down'}`; }

// What to do with the turret, now on t clicks, to hold the crosshair centre (need clicks from the zero).
export function turretMove(t, need) {
  const d = need - t;
  if (d === 0) return '';
  if (t === 0) return `dial ${clicksText(need)}`;
  if (need === 0) return 'back to zero';
  const more = Math.sign(d) === Math.sign(t) ? 'more ' : '';
  return `dial ${Math.abs(d)} ${more}${clickWord(d)} ${d > 0 ? 'up' : 'down'}`;
}

// One answer for the turret on every screen. A hold left over that is under 0.15 of a mark (smaller
// than a dot) counts as dead on, so there is nothing to dial. state: 'none' (on zero, nothing to do),
// 'right' (dialled and right), 'dial' (move it: see move).
export function dialAdvice(holdMrad, turret, clickMrad, mradPerMark) {
  const need = dialClicks(holdMrad, 0, clickMrad).up;
  const dead = Math.abs((holdMrad - turret * clickMrad) / mradPerMark) < 0.15;
  const state = dead || need === turret ? (turret === 0 ? 'none' : 'right') : 'dial';
  return { need, turret, dead, state, move: state === 'dial' ? turretMove(turret, need) : '' };
}

// The hold left after the turret: in mrad, and in cm at R metres (positive = aim higher).
export function holdAfterTurret(holdMrad, turretClicks, clickMrad, R) {
  const mrad = holdMrad - turretClicks * clickMrad;
  return { mrad, cm: 100 * R * Math.tan(mrad / 1000) };
}

// The user's own wheel marks, one per line: "distance in metres = what the wheel reads", e.g. "30 = 33".
// Any two numbers on a line work ("30 33", "30: 33", "30m -> 33").
export function parseFocusMarks(text) {
  const pts = [];
  for (const line of String(text || '').split(/[\n;]/)) {
    const nums = [...line.matchAll(/-?\d+(?:[.,]\d+)?/g)].map(x => parseFloat(x[0].replace(',', '.')));
    if (nums.length < 2) continue;
    const [d, r] = nums;
    if (d > 0 && Number.isFinite(r)) pts.push({ d, inv: 1 / d, reading: r });
  }
  pts.sort((a, b) => a.inv - b.inv);
  return pts.filter((p, i) => i === 0 || p.inv !== pts[i - 1].inv);
}

const round1 = v => Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);

// Where to set the side-focus wheel for R metres.
// With two or more of the user's marks, interpolate between them in 1/distance (focus is close to
// linear in 1/distance); otherwise the wheel's printed distances, in yards or metres.
export function focusSetting(R, { unit = 'yd', marks = '' } = {}) {
  const pts = parseFocusMarks(marks);
  const closest = R < CLOSEST_FOCUS_M - 0.05;
  if (pts.length >= 2) {
    const x = 1 / R;
    let k = 0;
    while (k < pts.length - 2 && x > pts[k + 1].inv) k++;
    const a = pts[k], b = pts[k + 1];
    const reading = a.reading + (x - a.inv) * (b.reading - a.reading) / (b.inv - a.inv);
    const s = round1(reading);
    return { main: s, short: s, unit: '', calibrated: true, closest };
  }
  if (unit === 'm') {
    const v = Math.max(9, Math.round(R));
    return { main: `${v} m`, short: String(v), unit: 'm', calibrated: false, closest };
  }
  const v = Math.max(10, Math.round(R / YARD_M));
  return { main: `${v} yd`, short: String(v), unit: 'yd', calibrated: false, closest };
}
