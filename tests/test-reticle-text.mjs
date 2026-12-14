// Reticle wording and the sign conventions that put the marker on the correct side.
import { describeVertical, describeHorizontal, reticleSVG } from '../js/reticle.js';
import * as B from '../js/ballistics.js';
import { check, summary } from './harness.mjs';

check('0.5 below = ½ bar', describeVertical(0.5).hint === '½ bar');
check('1.0 below = 1st dot', describeVertical(1.0).hint === '1st dot');
check('1.6 below = 1½ bar, 0.1 lower', describeVertical(1.6).hint === '1½ bar, 0.1 lower');
check('2.4 below = 2½ bar, 0.1 higher', describeVertical(2.4).hint === '2½ bar, 0.1 higher');
check('5 below = top of the lower post', describeVertical(5).hint === 'top of the lower post');
check('7.3 below = line 7 on the lower post, 0.3 lower', describeVertical(7.3).hint === 'line 7 on the lower post, 0.3 lower');
check('11 below is off the reticle', /Beyond the reticle/.test(describeVertical(11).hint));
check('2 above = 2nd dot above', describeVertical(-2).hint === '2nd dot above');
check('0.4 above = partway up to the 1st dot', /of the way up to the 1st dot/.test(describeVertical(-0.4).hint));
check('0.1 below = a hair below centre', describeVertical(0.1).hint === 'A hair below centre');
check('horizontal: + means the target sits left', describeHorizontal(0.8).main === '0.8 marks left of centre');
check('reticle SVG has 16 dots and a marker', (reticleSVG({ aimX: -1, aimY: 2 }).match(/<circle cx=/g) || []).length >= 16 + 2);

// End-to-end sign chain used by the Shoot screen: wind from the right -> pellet drifts left ->
// hold right -> the target is drawn LEFT of centre (aimX < 0); a long shot -> target BELOW centre (aimY > 0).
const cfg = { v0: 275, bc: 0.03, model: 'GA', weightGr: 15.89, sightHeight: 0.05, zeroRange: 20, atmo: B.STANDARD_ATMO, windSpeed: 4, windClock: 3 };
const r = B.solveOne(cfg, 50);
const m = B.mradPerMark({ calMag: 10, unitMrad: 1 }, 10);
const aimX = -(r.windMrad / m), aimY = r.holdMrad / m;
check('wind from the right puts the aim marker left of centre', aimX < 0);
check('a 50 m shot puts the aim marker below centre', aimY > 0);
check('at 20x the same hold needs twice the marks of 10x', Math.abs(r.holdMrad / B.mradPerMark({ calMag: 10 }, 20) - 2 * aimY) < 1e-9);
export default summary('Reticle wording and signs');
