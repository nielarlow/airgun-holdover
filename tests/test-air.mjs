// The air in the unregulated Coyote: pressure now, steady shots left, learning from the gauge, the tank.
import { COYOTE_AIR, airNow, airStatus, shotsLeft, logShots, logFill, logGauge, logTank, undoLast, fillsLeft, fills, usualFill } from '../js/air.js';
import { check, near, summary } from './harness.mjs';

const T0 = Date.UTC(2026, 11, 1), H = 3600e3, D = 24 * H;
check('the Coyote: 232 bar, 153 cc', COYOTE_AIR.max === 232 && COYOTE_AIR.cc === 153);
check('nothing logged: unknown', airStatus(airNow({}, T0)) === 'unknown' && shotsLeft(airNow({}, T0)) === null);

// A full fill and 20 shots
let a = logFill({}, 232, T0);
a = logShots(a, 10, T0 + H); a = logShots(a, 10, T0 + 2 * H);
let e = airNow(a, T0 + 3 * H);
near('232 bar less 20 shots at 2.5 bar: 182 bar', e.bar, 182, 1e-9, ' bar');
check('taps within six hours are one event', a.log.length === 2 && a.log[1].n === 20);
check('182 bar is steady, 12 shots before 150 bar', airStatus(e, a) === 'steady' && shotsLeft(e, a) === 12);
check('a full fill: the first shots run a little slow', airStatus(airNow(logFill({}, 232, T0), T0), {}) === 'full');
check('150 bar: refill', airStatus(airNow(logFill({}, 150, T0), T0), {}) === 'refill');
check('three weeks without a reading: check the gauge', airStatus(airNow(logFill({}, 200, T0), T0 + 22 * D), {}) === 'check');
// Owner reports: about 30 steady shots from 232 bar, 20 from 207 bar
check('steady shots from 232 bar: about 30', Math.abs(shotsLeft(airNow(logFill({}, 232, T0), T0), {}) - 30) <= 3);
check('steady shots from 207 bar: about 20', Math.abs(shotsLeft(airNow(logFill({}, 207, T0), T0), {}) - 20) <= 3);

// The gauge teaches the bar a shot (10 or more shots) ...
let b = logShots(logFill({}, 232, T0), 20, T0 + H);
b = logGauge(b, 180, T0 + 2 * H);
near('20 shots took 232 to 180 bar: 2.6 bar a shot', b.bps, 2.6, 1e-9);
b = logShots(b, 20, T0 + 10 * H); b = logGauge(b, 132, T0 + 11 * H);
near('a second string at 2.4 averages to 2.5', b.bps, 2.5, 1e-9);
check('a few shots teach nothing (the gauge is too coarse)', logGauge(logShots(logFill({}, 232, T0), 3, T0 + H), 220, T0 + 2 * H).bps === undefined);
// ... and the seepage over a week or more with no shots
let s = logGauge(logFill({}, 180, T0), 150, T0 + 32 * D);
near('180 to 150 bar in 32 days: about 0.94 bar a day', s.seep, 30 / 32, 0.005, ' bar/day');
near('then it counts the seepage: 10 days later about 140.6 bar', airNow(s, T0 + 42 * D).bar, 150 - 10 * s.seep, 1e-6, ' bar');

// The tank: 3 L at 300 bar, the rifle 150 to 200 bar
let t = logTank({ tankL: 3 }, 300, T0);
t = logGauge(t, 150, T0 + H);
t = logFill(t, 200, T0 + 2 * H);
near('the tank drops (153 cc x 50 bar + 10 cc hose x 200 bar) / 3 L = 3.2 bar', t.tankBar, 296.8, 0.05, ' bar');
check('about 30 fills of 150 to 200 bar left', fillsLeft(t, 200) === 30);
check('a tank below the fill pressure fills nothing', fillsLeft({ tankL: 3, tankBar: 190 }, 200) === 0 && fillsLeft({}, 200) === null);

// History, the usual fill, undo
let h = logShots(logFill({}, 200, T0), 28, T0 + H);
h = logShots(logFill(h, 220, T0 + 5 * D), 12, T0 + 5 * D + H);
const fl = fills(h);
check('fills newest first, with their shots', fl.length === 2 && fl[0].bar === 220 && fl[0].shots === 12 && fl[1].shots === 28);
check('the usual fill is the last one; with none, the maximum', usualFill(h) === 220 && usualFill({}) === 232);
check('undo takes back the last tap', airNow(undoLast(h), T0 + 6 * D).shots === 0 && undoLast(h).log.length === h.log.length - 1);

export default summary('Air in the unregulated Coyote: pressure, steady shots, the gauge, the tank');
