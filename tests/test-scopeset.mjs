// Turret clicks and the side-focus (parallax) setting for a distance.
import { dialClicks, focusSetting, parseFocusMarks } from '../js/scopeset.js';
import { check, summary } from './harness.mjs';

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
export default summary('Clicks and side focus');
