// Point-mass (3-DOF) exterior ballistics for airgun pellets and slugs.
// SI units inside: metres, seconds, kilograms, kelvin, pascals.
// Ballistic coefficients are in lb/in² (the usual published unit) and are only
// meaningful with the drag table they were measured in (GA, G1, G7, RA4 or a custom table).

import { G1, G7, RA4, GA } from './drag-tables.js';

export const GRAIN_KG = 0.00006479891;          // 1 grain in kg
export const LBIN2_KGM2 = 703.0695796391;       // 1 lb/in² in kg/m²
export const GRAVITY = 9.80665;                 // m/s²
export const FTLB_J = 1.3558179483;             // 1 ft-lb in joules
export const FPS_MS = 0.3048;                   // 1 ft/s in m/s
const RD = 287.05;                              // gas constant, dry air, J/(kg·K)
const RV = 461.495;                             // gas constant, water vapour, J/(kg·K)

export const TABLES = { GA, G1, G7, RA4 };
export const MODEL_INFO = {
  GA: 'ChairGun GA: round-head diabolo pellets',
  G1: 'G1: flat-base bullet; most published slug and some pellet BCs',
  G7: 'G7: boat-tail bullet; long boat-tail slugs',
  RA4: 'RA4: .22 LR rimfire shape; some slug BCs are quoted in it',
  CUSTOM: 'Your own drag table (Mach, Cd pairs)'
};

// ---------- atmosphere ----------

// Saturation vapour pressure over water, Pa (Arden Buck 1996).
export function satVapourPa(tC) {
  return 611.21 * Math.exp((18.678 - tC / 234.5) * (tC / (257.14 + tC)));
}

// Moist-air density, kg/m³. pPa is the ABSOLUTE (station) pressure.
export function airDensity({ tC, pPa, rh = 0 }) {
  const T = tC + 273.15;
  const pv = Math.max(0, Math.min(100, rh)) / 100 * satVapourPa(tC);
  return (pPa - pv) / (RD * T) + pv / (RV * T);
}

// Speed of sound in dry air, m/s (340.29 m/s at 15 °C).
export function speedOfSound(tC) {
  return Math.sqrt(1.4 * RD * (tC + 273.15));
}

// Station (absolute) pressure from altitude using the ICAO standard atmosphere,
// optionally anchored to a sea-level (QNH / MSL) reading.
export function stationPressure(altM, seaLevelPa = 101325) {
  return seaLevelPa * Math.pow(1 - 2.25577e-5 * altM, 5.25588);
}

// Inverse: altitude implied by a station pressure (standard atmosphere).
export function pressureAltitude(pPa, seaLevelPa = 101325) {
  return (1 - Math.pow(pPa / seaLevelPa, 1 / 5.25588)) / 2.25577e-5;
}

export const STANDARD_ATMO = { tC: 15, pPa: 101325, rh: 0 };

// ---------- drag ----------

// Monotone piecewise-cubic (Fritsch-Carlson / PCHIP) interpolation through the table points.
// It passes through every published point and does not overshoot, which matters on the
// steep transonic rise of the coarse 0.1-Mach GA table.
export function makeInterpolator(table, method = 'pchip') {
  const n = table.length;
  const x = table.map(p => p[0]);
  const y = table.map(p => p[1]);
  if (n < 2) return () => y[0] || 0;
  const h = [], del = [];
  for (let i = 0; i < n - 1; i++) { h[i] = x[i + 1] - x[i]; del[i] = (y[i + 1] - y[i]) / h[i]; }
  const m = new Array(n).fill(0);
  if (method === 'pchip') {
    for (let i = 1; i < n - 1; i++) {
      if (del[i - 1] * del[i] > 0) {
        const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / del[i - 1] + w2 / del[i]);
      }
    }
    const end = (h0, h1, d0, d1) => {
      let d = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(d) !== Math.sign(d0)) d = 0;
      else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(d) > Math.abs(3 * d0)) d = 3 * d0;
      return d;
    };
    m[0] = n > 2 ? end(h[0], h[1], del[0], del[1]) : del[0];
    m[n - 1] = n > 2 ? end(h[n - 2], h[n - 3], del[n - 2], del[n - 3]) : del[n - 2];
  }
  let last = 0;
  return function (xq) {
    if (xq <= x[0]) return y[0];
    if (xq >= x[n - 1]) return y[n - 1];
    let i = last;
    if (!(xq >= x[i] && xq < x[i + 1])) {
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (x[mid] <= xq) lo = mid; else hi = mid; }
      i = lo; last = i;
    }
    const t = (xq - x[i]) / h[i];
    if (method !== 'pchip') return y[i] + t * (y[i + 1] - y[i]);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h[i] * m[i]
      + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

const interpCache = new Map();
export function dragFunction(model, custom, method = 'pchip') {
  if (model === 'CUSTOM') {
    if (!custom || custom.length < 2) throw new Error('Custom drag table needs at least two Mach/Cd rows');
    return makeInterpolator([...custom].sort((a, b) => a[0] - b[0]), method);
  }
  const key = model + '|' + method;
  if (!interpCache.has(key)) {
    const t = TABLES[model];
    if (!t) throw new Error('Unknown drag model ' + model);
    interpCache.set(key, makeInterpolator(t, method));
  }
  return interpCache.get(key);
}

// Parse a pasted drag table: one "mach cd" (or "cd mach") pair per line.
export function parseDragTable(text) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    const nums = line.replace(/,/g, ' ').trim().split(/\s+/).map(Number).filter(v => Number.isFinite(v));
    if (nums.length >= 2) rows.push([nums[0], nums[1]]);
  }
  if (rows.length < 2) return null;
  // Mach rises down the table; if the first column does not, the columns are Cd, Mach.
  const firstRises = rows.every((r, i) => i === 0 || r[0] > rows[i - 1][0]);
  const secondRises = rows.every((r, i) => i === 0 || r[1] > rows[i - 1][1]);
  if (!firstRises && secondRises) return rows.map(r => [r[1], r[0]]);
  return firstRises ? rows : null;
}

// ---------- trajectory ----------

/*
 Geometry: muzzle at the origin, x downrange (horizontal), y up, z to the right.
 The scope's optical axis is `sightHeight` above the bore, measured square to the line of sight.
 The line of sight (LOS) is inclined by `losRad` (+ uphill). The bore is raised by `boreRad`
 relative to horizontal. The output is measured in the LOS frame: s = distance along the LOS
 from the scope (what a rangefinder reads), d = offset square to the LOS (+ above), z = lateral (+ right).
*/
function fly(o) {
  const { v0, kBase, cd, rho, c, h, losRad, boreRad, wx = 0, wz = 0, ranges, dt = 0.0002 } = o;
  const k0 = rho * Math.PI / (8 * kBase);   // multiply by Cd(M) to get the drag factor in 1/m
  const cosL = Math.cos(losRad), sinL = Math.sin(losRad);
  const Sx = -h * sinL, Sy = h * cosL;
  const maxS = ranges[ranges.length - 1];
  let x = 0, y = 0, z = 0;
  let vx = v0 * Math.cos(boreRad), vy = v0 * Math.sin(boreRad), vz = 0;
  let t = 0;
  const acc = (vx, vy, vz) => {
    const rx = vx - wx, ry = vy, rz = vz - wz;
    const vr = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const k = k0 * cd(vr / c) * vr;
    return [-k * rx, -k * ry - GRAVITY, -k * rz];
  };
  const out = new Array(ranges.length).fill(null);
  let ri = 0;
  let sPrev = 0, dPrev = -h, zPrev = 0, vPrev = v0, tPrev = 0;
  while (ri < ranges.length && t < 6) {
    // RK4 step
    const a1 = acc(vx, vy, vz);
    const v2x = vx + a1[0] * dt / 2, v2y = vy + a1[1] * dt / 2, v2z = vz + a1[2] * dt / 2;
    const a2 = acc(v2x, v2y, v2z);
    const v3x = vx + a2[0] * dt / 2, v3y = vy + a2[1] * dt / 2, v3z = vz + a2[2] * dt / 2;
    const a3 = acc(v3x, v3y, v3z);
    const v4x = vx + a3[0] * dt, v4y = vy + a3[1] * dt, v4z = vz + a3[2] * dt;
    const a4 = acc(v4x, v4y, v4z);
    x += dt * (vx + 2 * v2x + 2 * v3x + v4x) / 6;
    y += dt * (vy + 2 * v2y + 2 * v3y + v4y) / 6;
    z += dt * (vz + 2 * v2z + 2 * v3z + v4z) / 6;
    vx += dt * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]) / 6;
    vy += dt * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]) / 6;
    vz += dt * (a1[2] + 2 * a2[2] + 2 * a3[2] + a4[2]) / 6;
    t += dt;
    const px = x - Sx, py = y - Sy;
    const s = px * cosL + py * sinL;
    const d = -px * sinL + py * cosL;
    const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
    while (ri < ranges.length && s >= ranges[ri]) {
      const R = ranges[ri];
      const f = s === sPrev ? 1 : (R - sPrev) / (s - sPrev);
      out[ri] = {
        range: R,
        d: dPrev + f * (d - dPrev),
        z: zPrev + f * (z - zPrev),
        v: vPrev + f * (v - vPrev),
        t: tPrev + f * (t - tPrev)
      };
      ri++;
    }
    sPrev = s; dPrev = d; zPrev = z; vPrev = v; tPrev = t;
    if (v < 15 || s > maxS + 5 || d < -200) break;
  }
  return out;
}

function prepare(cfg) {
  const bc = Number(cfg.bc);
  if (!(bc > 0)) throw new Error('BC must be above zero');
  const v0 = Number(cfg.v0);
  if (!(v0 > 10)) throw new Error('Muzzle speed must be above 10 m/s');
  return {
    v0, kBase: bc * LBIN2_KGM2,
    cd: dragFunction(cfg.model || 'GA', cfg.custom, cfg.interp || 'pchip'),
    h: Number(cfg.sightHeight) || 0
  };
}

// Bore angle (rad, relative to the line of sight) that puts the projectile on the
// line of sight at the zero range, fired level, in the zeroing atmosphere, no wind.
export function solveBoreAngle(cfg) {
  const p = prepare(cfg);
  const atmo = cfg.zeroAtmo || cfg.atmo || STANDARD_ATMO;
  const rho = airDensity(atmo), c = speedOfSound(atmo.tC);
  const R = Number(cfg.zeroRange);
  if (!(R > 0.5)) throw new Error('Zero range must be above 0.5 m');
  let a = Math.atan(p.h / R) + 0.5 * GRAVITY * (R / p.v0) ** 2 / R;
  for (let i = 0; i < 30; i++) {
    const r = fly({ ...p, rho, c, losRad: 0, boreRad: a, ranges: [R] })[0];
    if (!r) throw new Error('Projectile does not reach the zero range');
    if (Math.abs(r.d) < 1e-8) break;
    a -= r.d / R;
  }
  return a;
}

// Wind given as speed (m/s) and the clock position it blows FROM (12 = from the target, 3 = from the right).
export function windVector(speed = 0, clock = 3) {
  const phi = (Number(clock) % 12) * Math.PI / 6;
  return { wx: -speed * Math.cos(phi), wz: -speed * Math.sin(phi) };
}

/*
 Full solution at the given line-of-sight ranges (metres).
 cfg: { v0, bc, model, custom, weightGr, sightHeight, zeroRange, atmo, zeroAtmo, windSpeed, windClock, angleDeg }
 Returns rows with:
   dropCm     impact relative to the line of sight (cm, negative = below the aim point)
   holdMrad   hold needed (mrad, positive = hold over / aim higher)
   driftCm    wind drift (cm, positive = right), windMrad hold (positive = hold right)
   v, energyJ, tof, mach
*/
export function solve(cfg, ranges) {
  const p = prepare(cfg);
  const atmo = cfg.atmo || STANDARD_ATMO;
  const rho = airDensity(atmo), c = speedOfSound(atmo.tC);
  const boreAngle = solveBoreAngle(cfg);
  const losRad = (Number(cfg.angleDeg) || 0) * Math.PI / 180;
  const { wx, wz } = windVector(Number(cfg.windSpeed) || 0, cfg.windClock ?? 3);
  const sorted = [...ranges].filter(r => r > 0).sort((a, b) => a - b);
  const raw = fly({ ...p, rho, c, losRad, boreRad: losRad + boreAngle, wx, wz, ranges: sorted });
  const massKg = (Number(cfg.weightGr) || 0) * GRAIN_KG;
  const rows = sorted.map((R, i) => {
    const r = raw[i];
    if (!r) return { range: R, reached: false };
    const holdMrad = -Math.atan2(r.d, R) * 1000;
    const windMrad = -Math.atan2(r.z, R) * 1000;
    return {
      range: R, reached: true,
      dropCm: r.d * 100, holdMrad, holdCm: -r.d * 100,
      driftCm: r.z * 100, windMrad,
      v: r.v, energyJ: 0.5 * massKg * r.v * r.v, tof: r.t, mach: r.v / c
    };
  });
  return { rows, boreAngle, rho, c, muzzleEnergyJ: 0.5 * massKg * p.v0 * p.v0 };
}

export function solveOne(cfg, range) {
  return solve(cfg, [range]).rows[0];
}

// Ranges (m) where the hold equals each target hold (mrad), scanning outward from the muzzle.
// Returns, per target, every crossing: [{ range, rising }], rising = hold increasing through it.
export function rangesForHolds(cfg, holdsMrad, maxRange = 120, step = 0.25) {
  const ranges = [];
  for (let r = step; r <= maxRange + 1e-9; r += step) ranges.push(Math.round(r * 1000) / 1000);
  const { rows } = solve({ ...cfg, windSpeed: 0 }, ranges);
  const ok = rows.filter(r => r.reached);
  return holdsMrad.map(target => {
    const hits = [];
    for (let i = 1; i < ok.length; i++) {
      const a = ok[i - 1].holdMrad - target, b = ok[i].holdMrad - target;
      if (a === 0) hits.push({ range: ok[i - 1].range, rising: b > 0 });
      else if (a * b < 0) {
        const f = a / (a - b);
        hits.push({ range: ok[i - 1].range + f * (ok[i].range - ok[i - 1].range), rising: b > a });
      }
    }
    return hits;
  });
}

// Truing: find the muzzle speed (or BC) that reproduces an observed impact.
// observedCm: group centre relative to the point of aim (+ above, - below) when holding
// `heldMrad` (positive = held over; 0 = crosshair centre on the bull) at line-of-sight range R.
function bisect(fn, lo, hi, iters = 80) {
  let flo = fn(lo), fhi = fn(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < iters; i++) {
    const mid = (lo + hi) / 2, fm = fn(mid);
    if (!Number.isFinite(fm)) return null;
    if (flo * fm <= 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

export function predictedImpactCm(cfg, R, heldMrad = 0) {
  const r = solveOne(cfg, R);
  if (!r.reached) return NaN;
  return r.dropCm + heldMrad * R / 10;
}

export function trueVelocity(cfg, R, observedCm, heldMrad = 0) {
  return bisect(v => predictedImpactCm({ ...cfg, v0: v }, R, heldMrad) - observedCm, 40, 450);
}

export function trueBC(cfg, R, observedCm, heldMrad = 0) {
  const lg = bisect(l => predictedImpactCm({ ...cfg, bc: Math.exp(l) }, R, heldMrad) - observedCm,
    Math.log(0.004), Math.log(1.0));
  return lg == null ? null : Math.exp(lg);
}

// ---------- reticle ----------

// Angular size (mrad) of one reticle unit at a magnification.
// Second-focal-plane reticles are true only at calMag; first-focal-plane ones at every power.
export function mradPerMark(scope, mag, measured) {
  if (measured && measured > 0) return measured;
  const unit = scope.unitMrad || 1;
  if (scope.ffp) return unit;
  return unit * (scope.calMag || 10) / mag;
}

// Unit helpers
export const msToFps = v => v / FPS_MS;
export const fpsToMs = v => v * FPS_MS;
export const jToFtlb = e => e / FTLB_J;
export const ftlbToJ = e => e * FTLB_J;
export const grToG = w => w * GRAIN_KG * 1000;
