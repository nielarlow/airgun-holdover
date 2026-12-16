// Reticle wording and the sign conventions that put the target on the correct side of the reticle.
import { describeVertical, describeHorizontal } from '../js/reticle.js';
import * as B from '../js/ballistics.js';
import { check, summary } from './harness.mjs';

const dv = describeVertical;
check('0.1 below = centre, nothing to adjust', dv(0.1).point === 'Centre' && dv(0.1).fine === '');
check('0.2 below = centre, 0.2 lower', dv(0.2).point === 'Centre' && dv(0.2).fine === '0.2 lower');
check('0.3 below = ½ bar, 0.2 higher', dv(0.3).point === '½ bar' && dv(0.3).fine === '0.2 higher');
check('0.5 below = ½ bar', dv(0.5).point === '½ bar' && dv(0.5).fine === '');
check('1.0 below = 1st dot', dv(1.0).point === '1st dot' && dv(1.0).fine === '');
check('1.6 below = 1½ bar (0.1 is under a dot width)', dv(1.6).point === '1½ bar' && dv(1.6).fine === '');
check('1.7 below = 1½ bar, 0.2 lower', dv(1.7).point === '1½ bar' && dv(1.7).fine === '0.2 lower');
check('2.3 below = 2½ bar, 0.2 higher', dv(2.3).point === '2½ bar' && dv(2.3).fine === '0.2 higher');
check('4.5 below = 4½ bar', dv(4.5).point === '4½ bar');
check('5 below = top of the lower post', dv(5).point === 'Lower post top');
check('7.3 below = post line 7, 0.3 lower', dv(7.3).point === 'Post line 7' && dv(7.3).fine === '0.3 lower');
check('10 below = end of the lower post', dv(10).point === 'Lower post end');
check('11 below is off the reticle', dv(11).point === 'Off the reticle');
check('0.4 above = centre, 0.4 higher', dv(-0.4).point === 'Centre' && dv(-0.4).fine === '0.4 higher');
check('0.7 above = 1st dot up, 0.3 lower', dv(-0.7).point === '1st dot up' && dv(-0.7).fine === '0.3 lower');
check('4.8 below = top of the lower post, 0.2 higher', dv(4.8).point === 'Lower post top' && dv(4.8).fine === '0.2 higher');
check('6 above = post line 6 up, on the upper post', dv(-6).point === 'Post line 6 up');
check('8.2 above = post line 8 up, 0.2 higher', dv(-8.2).point === 'Post line 8 up' && dv(-8.2).fine === '0.2 higher');
check('below the centre the posts keep their short name', dv(6).point === 'Post line 6' && dv(9).point === 'Post line 9');
check('2 above = 2nd dot up', dv(-2).point === '2nd dot up' && dv(-2).fine === '');
check('1.2 above = 1st dot up, 0.2 higher', dv(-1.2).point === '1st dot up' && dv(-1.2).fine === '0.2 higher');
check('main line names the marks and side', dv(2.4).main === '2.4 marks below centre' && dv(-1).main === '1.0 mark above centre');
check('horizontal: + means the target sits left', describeHorizontal(0.8).main === '0.8 marks left of centre');
check('horizontal: - means the target sits right', describeHorizontal(-1).main === '1.0 mark right of centre');
check('horizontal: tiny values mean no wind hold', describeHorizontal(0.02).main === 'No wind hold');

// End-to-end sign chain used by the Shoot screen: wind from the right -> pellet drifts left ->
// hold right -> the target is drawn LEFT of centre (aimX < 0); a long shot -> target BELOW centre (aimY > 0).
const cfg = { v0: 275, bc: 0.03, model: 'GA', weightGr: 15.89, sightHeight: 0.05, zeroRange: 20, atmo: B.STANDARD_ATMO, windSpeed: 4, windClock: 3 };
const r = B.solveOne(cfg, 50);
const m = B.mradPerMark({ calMag: 10, unitMrad: 1 }, 10);
const aimX = -(r.windMrad / m), aimY = r.holdMrad / m;
check('wind from the right puts the target left of centre', aimX < 0);
check('a 50 m shot puts the target below centre', aimY > 0);
check('at 20x the same hold needs twice the marks of 10x', Math.abs(r.holdMrad / B.mradPerMark({ calMag: 10 }, 20) - 2 * aimY) < 1e-9);
// Close in, the pellet is still climbing to the line of sight: hold over, target below centre.
// Between the 20 m zero and the far zero it flies above the line: hold under, target above centre.
check('an 8 m shot (pellet still below the line) puts the target below centre', B.solveOne(cfg, 8).holdMrad / m > 0);
check('a 25 m shot (between the zeros) puts the target above centre', B.solveOne(cfg, 25).holdMrad / m < 0);
export default summary('Reticle wording and signs');
