// Take it / pass: the share of shots expected inside the kill zone, and range by size.
// Shots are modelled as a 2-D normal spread around the aim point: the shooter's own spread
// (both axes), wind uncertainty (sideways), and range and muzzle-speed uncertainty (up and down).

export function erf(x) {
  // Abramowitz and Stegun 7.1.26, |error| < 1.5e-7
  const s = Math.sign(x), a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}
export const normCdf = z => 0.5 * (1 + erf(z / Math.SQRT2));

// P(inside a circle of radius r centred on the aim point) for independent normal errors sx, sy (same units as r).
export function hitProbability(r, sx, sy) {
  if (!(r > 0)) return 0;
  sx = Math.abs(sx); sy = Math.abs(sy);
  if (sx < 1e-9 && sy < 1e-9) return 1;
  // integrate over the axis with the wider spread so the integrand is smooth
  if (sx < sy) [sx, sy] = [sy, sx];
  sy = Math.max(sy, 1e-12);
  const n = 400, a = -r, h = 2 * r / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const x = a + i * h;
    const half = Math.sqrt(Math.max(0, r * r - x * x));
    const inner = 2 * normCdf(half / sy) - 1;
    const pdf = Math.exp(-0.5 * (x / sx) ** 2) / (sx * Math.sqrt(2 * Math.PI));
    sum += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * pdf * inner;
  }
  return Math.max(0, Math.min(1, sum * h / 3));
}

// Radius factor of the ellipse that holds share p of shots: k = sqrt(-2 ln(1 - p)).
export const ellipseK = p => Math.sqrt(-2 * Math.log(1 - Math.min(0.999, Math.max(0.01, p))));

/*
 Spread at range R (cm), from:
   sigmaMrad   shooter's own spread, 1 sigma per axis, mrad
   windSd      wind uncertainty, m/s;   driftPer1   cm of drift per 1 m/s crosswind at R
   rangeSd     range uncertainty, m;    dropPerM    cm the impact moves per metre of range error
   speedSd     muzzle-speed spread, m/s; dropPerMs  cm the impact moves per 1 m/s of muzzle speed
*/
export function spreadAt(R, { sigmaMrad, windSd, driftPer1, rangeSd, dropPerM, speedSd, dropPerMs }) {
  const s = sigmaMrad * R / 10; // 1 mrad at R metres = R/10 cm
  const sx = Math.hypot(s, windSd * driftPer1);
  const sy = Math.hypot(s, rangeSd * dropPerM, speedSd * dropPerMs);
  return { sx, sy, shooter: s };
}

export function verdict({ p, threshold, energyJ, minJ, offReticle }) {
  if (offReticle) return { ok: false, reason: 'Hold is off the reticle' };
  if (energyJ < minJ) return { ok: false, reason: 'Too little energy' };
  if (p < threshold) return { ok: false, reason: 'Kill zone too small for the spread' };
  return { ok: true, reason: '' };
}

// Range from an object of known size spanning `marks` reticle units of `mradPerMark` each.
export function rangeFromSize(sizeCm, marks, mradPerMark) {
  if (!(sizeCm > 0) || !(marks > 0) || !(mradPerMark > 0)) return NaN;
  return sizeCm * 10 / (marks * mradPerMark);
}
