// Turret clicks and the side-focus (parallax) setting for a distance.
import { dialClicks, focusSetting, parseFocusMarks, turretText, turretMove, holdAfterTurret, clicksText, dialAdvice } from '../js/scopeset.js';
import * as B from '../js/ballistics.js';
import { check, near, summary } from './harness.mjs';

check('1.71 mrad with 0.1 mrad clicks = 17 up', dialClicks(1.71, 0, 0.1).text === '17 up');
check('hold under and wind: 1 down, 3 right', dialClicks(-0.12, 0.31, 0.1).text === '1 down, 3 right');
check('tiny holds need no clicks', dialClicks(0.02, -0.04, 0.1).text === '' && dialClicks(0.02, -0.04, 0.1).up === 0);
check('1 mrad with 1/4 MOA clicks = 14 up', dialClicks(1.0, 0, 0.0727).up === 14);
check('wind from the left: hold left = clicks left', dialClicks(0, -0.25, 0.1).text === '3 left');

check('37 m on a yard wheel = 40 yd', focusSetting(37, { unit: 'yd' }).main === '40 yd');
check('37 m on a metre wheel = 37 m', focusSetting(37, { unit: 'm' }).main === '37 m');
check('yards is the default (the Airmax wheel)', focusSetting(45.72).main === '50 yd');
check('5 m is inside the closest focus (10 yd)', focusSetting(5).main === '10 yd' && focusSetting(5).closest === true);
check('20 m is not at the closest focus', focusSetting(20).closest === false);

const marks = '15 = 17\n30 = 33\n50 = 55';
check('three marks parse', parseFocusMarks(marks).length === 3);
check('a marked distance reads its own mark', focusSetting(30, { marks }).main === '33' && focusSetting(15, { marks }).main === '17' && focusSetting(50, { marks }).main === '55');
check('between marks: linear in 1/distance (20 m = 25)', focusSetting(20, { marks }).main === '25');
check('past the far mark it carries on the last segment (100 m = 71.5)', focusSetting(100, { marks }).main === '71.5');
check('marks are used whatever the unit setting', focusSetting(30, { unit: 'm', marks }).calibrated === true);
check('other ways of writing a mark', parseFocusMarks('30m -> 33\n40: 44\n12,5 = 14\nnote without numbers').length === 3);
check('one mark is not enough to calibrate', focusSetting(30, { marks: '30 = 33' }).calibrated === false);
check('duplicate distances keep one', parseFocusMarks('30 = 33\n30 = 34\n50 = 55').length === 2);

// The turret: once it is off zero, every hold counts from where it is set.
check('turret text: zero, up and down', turretText(0) === 'zero' && turretText(10) === '10 up' && turretText(-3) === '3 down');
check('clicks in a sentence: zero, one click, clicks', clicksText(0) === 'zero' && clicksText(1) === '1 click up' && clicksText(31) === '31 clicks up' && clicksText(-2) === '2 clicks down' && clicksText(-1) === '1 click down');
check('from zero: dial what is needed', turretMove(0, 22) === 'dial 22 clicks up' && turretMove(0, -2) === 'dial 2 clicks down' && turretMove(0, 1) === 'dial 1 click up');
check('already right: nothing to do', turretMove(12, 12) === '');
check('further the same way says "more"', turretMove(10, 22) === 'dial 12 more clicks up' && turretMove(-2, -5) === 'dial 3 more clicks down' && turretMove(10, 11) === 'dial 1 more click up');
check('back the other way has no "more"', turretMove(10, 7) === 'dial 3 clicks down' && turretMove(6, -1) === 'dial 7 clicks down');
check('to the zero: back to zero', turretMove(10, 0) === 'back to zero' && turretMove(-4, 0) === 'back to zero');
const h = holdAfterTurret(2.0, 10, 0.1, 50);
near('2.0 mrad hold with 10 clicks up dialled leaves 1.0 mrad', h.mrad, 1.0, 1e-9, ' mrad');
near('...which is 5.0 cm at 50 m', h.cm, 5.0, 0.001, ' cm');
check('dialling past the hold turns it into a hold under', holdAfterTurret(0.5, 10, 0.1, 30).mrad < 0);
check('no clicks: the hold is untouched', holdAfterTurret(1.234, 0, 0.1, 40).mrad === 1.234);
// One answer for the turret on every screen (Hunt, Target and the turret sheet).
// 10x: one mark is 1 mrad; 24x: 0.417 mrad.
let ad = dialAdvice(0.07, 0, 0.1, 1);
check('a 0.07 mrad hold at 10x is dead on: nothing to dial, even though it rounds to 1 click', ad.state === 'none' && ad.dead && ad.need === 1);
ad = dialAdvice(0.07, 0, 0.1, 10 / 24);
check('the same hold at 24x is 0.17 of a mark: dial 1 click', ad.state === 'dial' && ad.need === 1 && ad.move === 'dial 1 click up');
ad = dialAdvice(3.06, 31, 0.1, 10 / 24);
check('dialled 31 up for a 3.06 mrad hold: right', ad.state === 'right' && !ad.move);
ad = dialAdvice(1.2, 31, 0.1, 1);
check('still on 31 up for a 1.2 mrad hold: dial 19 clicks down', ad.state === 'dial' && ad.need === 12 && ad.move === 'dial 19 clicks down');
ad = dialAdvice(0.02, 10, 0.1, 1);
check('turret on 10 up and nothing to hold: back to zero', ad.state === 'dial' && ad.need === 0 && ad.move === 'back to zero');
ad = dialAdvice(0.6, 6, 0.1, 1);
check('turret on 6 up, 0.6 mrad hold: right', ad.state === 'right');
ad = dialAdvice(-0.3, 0, 0.1, 1);
check('a hold under: dial 3 clicks down', ad.state === 'dial' && ad.need === -3 && ad.move === 'dial 3 clicks down');

// end to end with the solver: dial the suggested clicks and the group lands on the bull
const cfg = { v0: 275, bc: 0.030, model: 'GA', weightGr: 15.89, sightHeight: 0.05, zeroRange: 20, atmo: { tC: 20, pPa: 101325, rh: 40 } };
for (const R of [10, 30, 45, 60]) {
  const row = B.solve(cfg, [R]).rows[0];
  const need = dialClicks(row.holdMrad, 0, 0.1).up;
  const left = holdAfterTurret(row.holdMrad, need, 0.1, R);
  check(`${R} m: the suggested ${need} clicks leave under half a click to hold`, Math.abs(left.mrad) <= 0.05 + 1e-9);
  near(`${R} m: dialled, the group lands on the bull`, B.predictedImpactCm(cfg, R, need * 0.1), 0, 0.05 * R / 10 + 0.01, ' cm');
  near(`${R} m: the turret plus the hold left is the whole hold`, need * 0.1 + left.mrad, row.holdMrad, 1e-9, ' mrad');
  near(`${R} m: the cm left match the solver's cm with the turret on zero`, holdAfterTurret(row.holdMrad, 0, 0.1, R).cm, row.holdCm, 1e-6, ' cm');
}
export default summary('Clicks, turret and side focus');
