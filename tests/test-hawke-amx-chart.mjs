// Published airgun trajectory tables: Hawke's AMX reticle booklet (supplied with the
// Airmax 30 SF Compact 6-24x50, model 13220), pages 15-16. Each chart lists the range at
// which every AMX aim point (centre, 0.5 ... 4.5 bars/dots, post marks 5-10) is on, at 10x.
// The booklet does not print the scope height or atmosphere, so the test lets the scope
// height float within 40-65 mm (standard atmosphere) and requires the whole chart to match
// within its 1 m / 1 yd rounding. It also checks that G1 cannot match as well (the charts are GA).
import * as B from '../js/ballistics.js';
import { check, summary } from './harness.mjs';

const YD = 0.9144;
const MARKS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
export const HAWKE_CHARTS = [
  { id: '.22 16 J (metric)', v0: 171, bc: 0.0183, zero: 30, unit: 1, d: [30, 33, 35, 38, 40, 43, 45, 47, 49, 51, 53, 57, 60, 64, 67, 70] },
  { id: '.22 12 ft-lb (imperial)', v0: 560 * 0.3048, bc: 0.0183, zero: 25 * YD, unit: YD, d: [25, 30, 33, 37, 40, 42, 45, 47, 50, 52, 54, 59, 63, 67, 70, 74] },
  { id: '.177 16 J (metric)', v0: 240, bc: 0.0193, zero: 25, unit: 1, d: [25, 34, 40, 45, 50, 54, 58, 61, 65, 68, 71, 78, 83, 89, 94, 99] },
  { id: '.177 12 ft-lb (imperial)', v0: 786 * 0.3048, bc: 0.0193, zero: 30 * YD, unit: YD, d: [30, 39, 45, 50, 55, 60, 64, 68, 72, 75, 79, 86, 92, 98, 103, 109] }
];

export function chartFit(ch, model, hmm) {
  const cfg = { v0: ch.v0, bc: ch.bc, model, sightHeight: hmm / 1000, zeroRange: ch.zero, atmo: B.STANDARD_ATMO, weightGr: 16 };
  const hits = B.rangesForHolds(cfg, MARKS, 130, 0.05);
  const got = hits.map(h => (h.length ? h[h.length - 1].range : NaN) / ch.unit);
  const err = got.map((g, i) => g - ch.d[i]);
  return { got, rms: Math.sqrt(err.reduce((s, e) => s + e * e, 0) / err.length), max: Math.max(...err.map(Math.abs)) };
}

const lines = [];
for (const ch of HAWKE_CHARTS) {
  let bestGA = null, bestG1 = null;
  for (let h = 40; h <= 65; h += 0.5) {
    const a = chartFit(ch, 'GA', h); if (!bestGA || a.rms < bestGA.rms) bestGA = { ...a, h };
    const b = chartFit(ch, 'G1', h); if (!bestG1 || b.rms < bestG1.rms) bestG1 = { ...b, h };
  }
  check(`${ch.id}: GA matches within rounding (rms ${bestGA.rms.toFixed(2)}, max ${bestGA.max.toFixed(2)} at h=${bestGA.h} mm)`,
    bestGA.rms <= 0.36 && bestGA.max <= 0.65);
  check(`${ch.id}: GA fits better than G1 (G1 best rms ${bestG1.rms.toFixed(2)})`, bestGA.rms < bestG1.rms);
  lines.push(`${ch.id}  [GA, scope ${bestGA.h} mm, rms ${bestGA.rms.toFixed(2)}]\n    Hawke : ${ch.d.join(' ')}\n    Engine: ${bestGA.got.map(x => x.toFixed(1)).join(' ')}`);
}
if (process.argv[1] && process.argv[1].endsWith('test-hawke-amx-chart.mjs')) console.log(lines.join('\n'));
export default summary('Published chart: Hawke AMX booklet');
