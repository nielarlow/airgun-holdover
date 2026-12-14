// Spot check against a second airgun calculator: PelletArc's free web solver (GA model),
// its default example as shown on https://pelletarc.com/calculator on 15 Dec 2026:
// GA BC 0.031, 8.44 gr, 240 m/s, zero 25 m, sight height 40 mm, 15 °C, 1013 hPa, no wind.
// Values are as displayed (drop 0.1 cm, hold 0.01 mil, speed whole m/s). PelletArc's speeds run
// 0.5-1.5 m/s lower than ours and Hawke's (ChairGun) charts, so speed gets a looser tolerance.
import * as B from '../js/ballistics.js';
import { near, summary } from './harness.mjs';

const PA = [[3.5, 2.7, 7.83, 236], [7, 1.7, 2.42, 232], [10.5, 0.9, 0.83, 229], [14, 0.3, 0.20, 225], [17.5, -0.1, -0.04, 221],
  [21, -0.2, -0.09, 218], [24.5, -0.0, -0.02, 215], [28, 0.4, 0.13, 211], [31.5, 1.0, 0.33, 208], [35, 2.0, 0.57, 205]];
const cfg = { v0: 240, bc: 0.031, model: 'GA', weightGr: 8.44, sightHeight: 0.040, zeroRange: 25, atmo: { tC: 15, pPa: 101300, rh: 0 } };
const rows = B.solve(cfg, PA.map(x => x[0])).rows;
PA.forEach(([R, drop, hold, v], i) => {
  near(`PelletArc R${R} drop`, -rows[i].dropCm, drop, 0.06, ' cm');
  near(`PelletArc R${R} hold`, rows[i].holdMrad, hold, 0.016, ' mrad');
  near(`PelletArc R${R} speed`, rows[i].v, v, 2.0, ' m/s');
});
export default summary('Spot check: PelletArc web (GA)');
