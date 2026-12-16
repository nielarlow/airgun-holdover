// Reticle wording and the sign conventions that put the target on the correct side of the reticle.
import { describeVertical, describeHorizontal, markTagSpot } from '../js/reticle.js';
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

// Where the named feature is, for its label on the plate (marks, + below centre) and half its width
check('1.3 below names the 1½ bar, 1 mark wide, at 1.5', dv(1.3).at === 1.5 && dv(1.3).half === 0.5);
check('the ½ bar is a third of a mark wide', dv(0.6).at === 0.5 && Math.abs(dv(0.6).half - 0.165) < 1e-9);
check('dots: at their mark, about a dot wide', dv(2).at === 2 && dv(2).half > 0.1 && dv(2).half < 0.2 && dv(-1).at === -1);
check('post lines below and above', dv(7.3).at === 7 && dv(-6.2).at === -6 && Math.abs(dv(7.3).half - 0.235) < 1e-9);
check('the centre and off the reticle name nothing on the plate', dv(0.1).at === 0 && dv(11).at === null);
// The label goes just past the feature, away from the target, inside the glass
const s1 = markTagSpot(dv(1.3), 2.915, -0.9, 1.4, 0.36);
check('rabbit at 52 m, zoomed: label right of the 1½ bar', s1 && s1.side === 1 && Math.abs(s1.x - 0.55) < 1e-9 && s1.y === 1.5);
const s2 = markTagSpot(dv(1.3), 2.915, 0.8, 1.4, 0.36);
check('target right of centre: label on the left', s2 && s2.side === -1 && s2.x < 0);
check('no room on either side: no label', markTagSpot(dv(2.4), 2.915, 0, 1.4, 0.36) === null);
check('nothing to name at the centre', markTagSpot(dv(0.1), 15.2, 0, 2, 1) === null);
check('whole reticle: a post line label fits', !!markTagSpot(dv(7.3), 15.2, 0, 2.5, 1.9));
check('the label\'s height counts: a tall label near the edge does not fit', !!markTagSpot(dv(1.3), 2.915, -0.9, 1.4, 0.15, 0) && !markTagSpot(dv(1.3), 2.915, -0.9, 1.4, 0.15, 0.9));
// It never covers the kill zone, and keeps off the shot ring when there is room (post line 7 for a hold of 7.3)
const ring = { cx: 0, cy: 7.3, rx: 2.2, ry: 1.2 }, zone = { cx: 0, cy: 7.3, r: 0.6 };
const k1 = markTagSpot(dv(7.3), 15.2, 0, 5, 0.5, 0.6, 0.5, { zone, ring });
check('room: the label starts just past the shot ring', k1 && k1.side === 1 && Math.abs(k1.x - 2.25) < 1e-9 && k1.y === 7);
const k2 = markTagSpot(dv(7.3), 15.2, 0, 10.8, 0.5, 0.6, 0.5, { zone, ring });
check('no room past the ring: the label still clears the kill zone', k2 && Math.abs(k2.x - 0.65) < 1e-9);
const k3 = markTagSpot(dv(7.3), 15.2, 1.5, 5, 0.5, 0.6, 0.5, { zone: { ...zone, cx: 1.5 }, ring: { ...ring, cx: 1.5 } });
check('wind puts the target right: the label goes left, past the ring', k3 && k3.side === -1 && Math.abs(k3.x + 0.75) < 1e-9);
check('a kill zone on the other side does not move the label', Math.abs(markTagSpot(dv(1.3), 2.915, -0.9, 1.4, 0.36, 0, 0, { zone: { cx: -0.9, cy: 1.3, r: 1 } }).x - 0.55) < 1e-9);
check('never over the kill zone: no room beside it, no label', markTagSpot(dv(1.3), 2.915, 0, 1.4, 0.36, 0, 0, { zone: { cx: 0, cy: 1.5, r: 1 } }) === null);
const k5 = markTagSpot(dv(7.3), 15.2, 0, 5, 0.5, 0.6, 0.5, { ring: { cx: 0, cy: 9, rx: 3, ry: 1 } });
check('a ring above or below the label\'s height does not push it', k5 && Math.abs(k5.x - 0.285) < 1e-9);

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
