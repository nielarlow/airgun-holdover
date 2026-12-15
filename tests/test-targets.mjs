// Animal targets, take it / pass probability, range by size, and group-measurement geometry.
import { erf, hitProbability, ellipseK, spreadAt, verdict, rangeFromSize } from '../js/shotcheck.js';
import { homography, applyH, invert3, photoToTarget, groupStats, pooledSigma } from '../js/groupmath.js';
import { ANIMALS, animalGeometry } from '../js/animals.js';
import { check, near, summary } from './harness.mjs';

near('erf(0.5)', erf(0.5), 0.5204999, 2e-7);
near('erf(1)', erf(1), 0.8427008, 2e-7);
near('erf(-2)', erf(-2), -0.9953223, 2e-7);

// Circular normal: P(r < k sigma) = 1 - exp(-k^2 / 2)
for (const k of [0.5, 1, 1.794, 2, 3]) near(`circle k=${k}`, hitProbability(k, 1, 1), 1 - Math.exp(-k * k / 2), 2e-4);
near('80 % ellipse factor', ellipseK(0.8), 1.7941, 1e-4);
check('tiny spread is a sure hit', hitProbability(1, 1e-6, 1e-6) > 0.9999);
check('zero kill zone never hits', hitProbability(0, 1, 1) === 0);

// Elliptical spread vs a seeded Monte Carlo
{
  // mulberry32: a 32-bit generator that stays exact in JavaScript numbers
  let seed = 12345;
  const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  for (const [r, sx, sy] of [[2, 1, 2], [1.5, 0.4, 1.3], [3, 2.5, 0.6]]) {
    let hit = 0; const N = 200000;
    for (let i = 0; i < N; i++) { const x = gauss() * sx, y = gauss() * sy; if (x * x + y * y <= r * r) hit++; }
    near(`ellipse r=${r} sx=${sx} sy=${sy} vs Monte Carlo`, hitProbability(r, sx, sy), hit / N, 0.006);
  }
}

// Spread model
{
  const s = spreadAt(40, { sigmaMrad: 0.3, windSd: 1, driftPer1: 1.2, rangeSd: 0.5, dropPerM: 0.4, speedSd: 4, dropPerMs: 0.05 });
  near('shooter part at 40 m', s.shooter, 1.2, 1e-9, ' cm');
  near('sideways spread', s.sx, Math.hypot(1.2, 1.2), 1e-9, ' cm');
  near('vertical spread', s.sy, Math.hypot(1.2, 0.2, 0.2), 1e-9, ' cm');
  check('verdict passes when inside and enough energy', verdict({ p: 0.85, threshold: 0.8, energyJ: 20, minJ: 13 }).ok);
  check('verdict fails on energy first', verdict({ p: 0.99, threshold: 0.8, energyJ: 10, minJ: 13 }).reason === 'Too little energy');
  check('verdict fails on spread', !verdict({ p: 0.7, threshold: 0.8, energyJ: 20, minJ: 13 }).ok);
}

// Range by size: 25 cm spanning 1 mark at 10x (1 mrad) is 250 m; 2.5 marks at 24x is 240 m
near('range by size at 10x', rangeFromSize(25, 1, 1), 250, 1e-9, ' m');
near('range by size at 24x', rangeFromSize(25, 2.5, 10 / 24), 240, 1e-9, ' m');
check('range by size rejects nonsense', Number.isNaN(rangeFromSize(25, 0, 1)));

// Homography: map a skewed photo quadrilateral back to the square
{
  const sq = [[-80, 80], [80, 80], [80, -80], [-80, -80]];
  const Htrue = [1.9, 0.12, 610, -0.08, -2.05, 820, 0.0004, -0.0002, 1];
  const photo = sq.map(([x, y]) => applyH(Htrue, x, y));
  const H = photoToTarget(photo, 160);
  photo.forEach((p, i) => { const [x, y] = applyH(H, p[0], p[1]); near(`corner ${i + 1} maps back x`, x, sq[i][0], 1e-6); near(`corner ${i + 1} maps back y`, y, sq[i][1], 1e-6); });
  const c = applyH(Htrue, 12.5, -7.25); const back = applyH(H, c[0], c[1]);
  near('interior point x', back[0], 12.5, 1e-6, ' mm'); near('interior point y', back[1], -7.25, 1e-6, ' mm');
  const Hi = invert3(H); const fwd = applyH(Hi, 12.5, -7.25);
  near('inverse homography x', fwd[0], c[0], 1e-6); near('inverse homography y', fwd[1], c[1], 1e-6);
  check('degenerate corners give no homography', homography([[0, 0], [0, 0], [0, 0], [0, 0]], sq) === null);
}

// Group statistics
{
  const g = groupStats([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }]);
  near('group centre x', g.cx, 5, 1e-12); near('group centre y', g.cy, 5, 1e-12);
  near('extreme spread', g.es, Math.hypot(10, 10), 1e-12, ' mm');
  near('mean radius', g.mr, Math.hypot(5, 5), 1e-12, ' mm');
  near('sigma estimate', g.sigma, Math.sqrt(200 / 6), 1e-12, ' mm'); // sum of squares 4 x 50 = 200, n - 1 = 3
  near('pooled sigma', pooledSigma([{ n: 5, sigmaMrad: 0.3 }, { n: 3, sigmaMrad: 0.5 }]), Math.sqrt((4 * 0.09 + 2 * 0.25) / 6), 1e-12, ' mrad');
}

// Animal drawings: scale and kill zones land inside the drawing
for (const a of ANIMALS) {
  for (const pose of ['side', 'front']) {
    const g = animalGeometry(a, pose);
    const inside = p => p[0] >= 0 && p[0] <= g.w && p[1] >= 0 && p[1] <= g.h;
    check(`${a.name} ${pose}: head zone inside the drawing`, inside(g.head));
    check(`${a.name} ${pose}: heart zone inside the drawing`, inside(g.heart));
    check(`${a.name} ${pose}: head is above the heart`, g.head[1] < g.heart[1]);
    check(`${a.name} ${pose}: plausible size`, pose === 'side' ? (g.w > a.len * 0.3 && g.w < a.len * 2.2 && g.h > 1)
      : (g.h > a.len * 0.4 && g.h < a.len * 1.5 && g.w > 1));
  }
}
export default summary('Animal targets, shot check and group geometry');
