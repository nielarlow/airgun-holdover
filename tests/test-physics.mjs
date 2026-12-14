// Unit tests: atmosphere, exact vacuum solution, zeroing, wind, inclination, truing, reticle maths.
import * as B from '../js/ballistics.js';
import { check, near, summary } from './harness.mjs';

near('ICAO density 15 °C 1013.25 hPa', B.airDensity(B.STANDARD_ATMO), 1.2250, 0.0002, ' kg/m³');
near('speed of sound 15 °C', B.speedOfSound(15), 340.29, 0.02, ' m/s');
near('station pressure at 1400 m (ICAO)', B.stationPressure(1400) / 100, 856.0, 0.6, ' hPa');
near('pressure altitude round trip', B.pressureAltitude(B.stationPressure(1234)), 1234, 0.01, ' m');
check('humid air is lighter than dry air', B.airDensity({ tC: 25, pPa: 90000, rh: 80 }) < B.airDensity({ tC: 25, pPa: 90000, rh: 0 }));

// Vacuum: closed-form solution
{
  const v0 = 120, R0 = 40;
  const cfg = { v0, bc: 1e7, model: 'G1', sightHeight: 0, zeroRange: R0, atmo: B.STANDARD_ATMO };
  const aExact = 0.5 * Math.asin(B.GRAVITY * R0 / (v0 * v0));
  near('vacuum bore angle', B.solveBoreAngle(cfg), aExact, 1e-8, ' rad');
  const R = 90, y = R * Math.tan(aExact) - B.GRAVITY * R * R / (2 * v0 * v0 * Math.cos(aExact) ** 2);
  near('vacuum drop at 90 m', B.solveOne(cfg, R).dropCm, y * 100, 1e-4, ' cm');
  near('vacuum time of flight', B.solveOne(cfg, R).tof, R / (v0 * Math.cos(aExact)), 1e-6, ' s');
}

const base = { v0: 275, bc: 0.030, model: 'GA', weightGr: 15.89, sightHeight: 0.05, zeroRange: 20, atmo: { tC: 18, pPa: 86000, rh: 40 } };
near('impact at zero range is on the line of sight', B.solveOne(base, 20).dropCm, 0, 1e-4, ' cm');
near('muzzle: pellet is one scope height below the line of sight', B.solveOne(base, 0.01).dropCm, -5, 0.01, ' cm');
near('muzzle energy 15.89 gr at 275 m/s', B.solve(base, [10]).muzzleEnergyJ, 0.5 * 15.89 * B.GRAIN_KG * 275 * 275, 1e-9, ' J');

// Wind
{
  const r3 = B.solveOne({ ...base, windSpeed: 4, windClock: 3 }, 50);
  const r9 = B.solveOne({ ...base, windSpeed: 4, windClock: 9 }, 50);
  const r12 = B.solveOne({ ...base, windSpeed: 4, windClock: 12 }, 50);
  const r6 = B.solveOne({ ...base, windSpeed: 4, windClock: 6 }, 50);
  check('wind from 3 o\'clock pushes the pellet left', r3.driftCm < 0);
  near('3 and 9 o\'clock winds mirror each other', r3.driftCm, -r9.driftCm, 1e-9, ' cm');
  check('wind from 3 o\'clock needs a hold to the right', r3.windMrad > 0);
  near('headwind gives no drift', r12.driftCm, 0, 1e-9, ' cm');
  check('headwind drops more than tailwind', r12.dropCm < r6.dropCm);
  // Didion lag rule: drift = w (t - R/v0) for a pure crosswind
  const lag = 4 * (r3.tof - 50 / 275) * 100;
  near('crosswind drift follows the lag rule', -r3.driftCm, lag, 0.05 * lag, ' cm');
}

// Inclination
{
  const up = B.solveOne({ ...base, angleDeg: 30 }, 50), down = B.solveOne({ ...base, angleDeg: -30 }, 50), lvl = B.solveOne(base, 50);
  check('uphill and downhill both hit higher than level', up.dropCm > lvl.dropCm && down.dropCm > lvl.dropCm);
  near('uphill ≈ downhill (gravity is symmetric)', up.dropCm, down.dropCm, 0.15, ' cm');
  // gravity-only part scales with cos(angle): compare against level with the zero offset removed
  const g = x => x.dropCm + 5 - (B.solveBoreAngle(base) * 50 * 100); // remove sight height + bore line
  near('gravity drop on a 30° slope ≈ cos(30°) × level', g(up), g(lvl) * Math.cos(Math.PI / 6), 0.25, ' cm');
}

// Truing round trips
{
  const truth = { ...base, v0: 258 };
  const obs = B.predictedImpactCm(truth, 45, 0);
  near('true speed from an observed group at 45 m', B.trueVelocity(base, 45, obs, 0), 258, 0.05, ' m/s');
  const truthBC = { ...base, bc: 0.026 };
  const obs2 = B.predictedImpactCm(truthBC, 50, 1.5);
  near('true BC from an observed group at 50 m (held 1.5 mrad)', B.trueBC(base, 50, obs2, 1.5), 0.026, 0.0002, '');
  check('truing reports no solution when the observation is impossible', B.trueVelocity(base, 45, 500, 0) === null);
}

// Reticle subtension
{
  const amx = { calMag: 10, unitMrad: 1, ffp: false };
  near('AMX at 10x: 1 mark = 1 mrad', B.mradPerMark(amx, 10), 1, 1e-12);
  near('AMX at 20x: 1 mark = 0.5 mrad', B.mradPerMark(amx, 20), 0.5, 1e-12);
  near('AMX at 6x: 1 mark = 1.667 mrad', B.mradPerMark(amx, 6), 10 / 6, 1e-12);
  near('measured subtension overrides nominal', B.mradPerMark(amx, 16, 0.65), 0.65, 1e-12);
  near('FFP reticle is the same at every power', B.mradPerMark({ ...amx, ffp: true }, 24), 1, 1e-12);
}

// Drag tables
{
  const t1 = B.parseDragTable('0.0 0.250\n0.5 0.189\n1.0 0.488');
  const t2 = B.parseDragTable('0.250 0.000\n0.189 0.500\n0.488 1.000');
  check('parses Mach/Cd and Cd/Mach tables the same', JSON.stringify(t1) === JSON.stringify(t2));
  const f = B.makeInterpolator(B.TABLES.GA);
  check('GA interpolation passes through the table points', B.TABLES.GA.every(([m, c]) => Math.abs(f(m) - c) < 1e-12));
  let mono = true; for (let m = 0.6; m < 1.399; m += 0.001) if (f(m + 0.001) < f(m) - 1e-12) mono = false;
  check('GA interpolation is monotone through the transonic rise', mono);
  const custom = B.solveOne({ ...base, model: 'CUSTOM', custom: B.TABLES.GA }, 50).dropCm;
  near('custom table equal to GA gives the GA answer', custom, B.solveOne(base, 50).dropCm, 1e-9, ' cm');
}

// Holds for marks (Hawke-style aim-point list)
{
  const hits = B.rangesForHolds(base, [0], 100, 0.05)[0];
  check('a 20 m zero has a near and a far crossing', hits.length === 2 && Math.abs(hits[0].range - 20) < 0.06);
}
export default summary('Physics and maths');
