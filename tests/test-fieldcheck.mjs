// Help for a hunter who shoots now and then: the break since the app was last used, and wind by feel.
import { BREAK_MS, breakText, SHOULDER, WIND_FEEL, windFeel, takeAdvice, speedFit, newPelletSpeed } from '../js/fieldcheck.js';
import { check, near, summary } from './harness.mjs';

const H = 3600000, D = 24 * H;
check('a break is 8 hours', BREAK_MS === 8 * H);
check('hours under a day', breakText(8 * H) === '8 hours' && breakText(1 * H) === '1 hour' && breakText(20 * 60000) === '1 hour');
check('days under two weeks', breakText(30 * H) === '1 day' && breakText(3 * D) === '3 days' && breakText(13 * D) === '13 days');
check('weeks under two months', breakText(14 * D) === '2 weeks' && breakText(45 * D) === '6 weeks');
check('months after that', breakText(70 * D) === '2 months' && breakText(200 * D) === '7 months');

// Wind by feel: the Beaufort bands (10 m: <0.3, 0.3-1.5, 1.6-3.3, 3.4-5.4, 5.5-7.9, 8.0-10.7 m/s)
// at shoulder height, two-thirds of that.
near('shoulder height is two-thirds of the 10 m wind', SHOULDER, 2 / 3, 1e-12);
const tops10 = [0.3, 1.5, 3.3, 5.4, 7.9, 10.7];
WIND_FEEL.forEach((f, i) => near(`${f.name}: the band top is the Beaufort top at shoulder height`, f.hi, tops10[i] * SHOULDER, 0.08, ' m/s'));
check('six feels, calm to strong', WIND_FEEL.length === 6 && WIND_FEEL[0].id === 'calm' && WIND_FEEL[5].id === 'strong');
check('each feel picks a speed inside its own band', WIND_FEEL.every((f, i) => f.ms < f.hi && (i === 0 || f.ms >= WIND_FEEL[i - 1].hi)));
check('each feel reads back as itself', WIND_FEEL.every(f => windFeel(f.ms).id === f.id));
check('the speeds rise with the feel', WIND_FEEL.every((f, i) => i === 0 || f.ms > WIND_FEEL[i - 1].ms));
check('band edges: 2.2 m/s is a breeze, 2.1 a light breeze', windFeel(2.2).id === 'breeze' && windFeel(2.1).id === 'light');
check('past strong it is too windy', windFeel(8).id === 'gale');
check('every feel has a sign to look for', WIND_FEEL.every(f => f.cue.length > 5));

// What to do about a Pass
const sp = { head: { first: 3, last: 22 }, heart: { first: 3, last: 42 } };
check('too far for both: get within for the zone, or within for the other', takeAdvice(sp, 'head', 52) === 'Get within 22 m for the head, or within 42 m for heart-lung.');
check('too far for the head, heart-lung a take: switch', takeAdvice(sp, 'head', 30) === 'Get within 22 m for the head, or switch to heart-lung, which is a take here.');
check('heart-lung chosen and too far for both', takeAdvice(sp, 'heart', 50) === 'Get within 42 m for heart-lung, or within 22 m for the head.');
check('no range works for the zone', takeAdvice({ head: null, heart: { first: 5, last: 30 } }, 'head', 40) === 'No range works for the head, or within 30 m for heart-lung.');
check('too close', takeAdvice({ head: { first: 8, last: 20 }, heart: null }, 'head', 5) === 'Step back to 8 m or more for the head.');
check('neither zone anywhere', takeAdvice({ head: null, heart: null }, 'heart', 30) === 'No range works for heart-lung.');
const same = { head: { first: 3, last: 27 }, heart: { first: 3, last: 27 } };
check('both zones end at the same distance: one clause, not the same number twice', takeAdvice(same, 'head', 80) === 'Get within 27 m for the head or heart-lung.' && takeAdvice(same, 'heart', 80) === 'Get within 27 m for heart-lung or the head.');
check('the same, too close', takeAdvice({ head: { first: 8, last: 27 }, heart: { first: 8, last: 27 } }, 'head', 5) === 'Step back to 8 m or more for the head or heart-lung.');

// A speed that does not suit the pellet. E = m v^2 / 2 with 1 gr = 64.79891 mg.
const monster = speedFit({ v0: 275, gr: 25.39, ratedJ: 40, trued: false });
check('275 m/s with a 25.39 gr pellet in a 40 J rifle: too fast', !!monster && monster.fast);
near('its energy is about 62 J', monster.e, 0.5 * 25.39 * 64.79891e-6 * 275 * 275, 1e-9, ' J');
near('the rated 40 J gives that pellet about 220.5 m/s', monster.v, 220.5, 0.05, ' m/s');
check('275 m/s with the 15.89 gr pellet fits a 40 J rifle', speedFit({ v0: 275, gr: 15.89, ratedJ: 40 }) === null);
check('a heavier 18.13 gr pellet at 275 m/s is still inside a quarter', speedFit({ v0: 275, gr: 18.13, ratedJ: 40 }) === null);
const light = speedFit({ v0: 200, gr: 11.73, ratedJ: 40 });
check('a light pellet left at a slow speed: too slow', !!light && !light.fast && light.v > 300);
check('a measured or trued speed is never questioned', speedFit({ v0: 275, gr: 25.39, ratedJ: 40, trued: true }) === null);
check('no rated energy, no check', speedFit({ v0: 275, gr: 25.39, ratedJ: 0 }) === null && speedFit({ v0: 275, gr: 25.39 }) === null);
check('the band edges: just inside a quarter fits, just outside does not',
  speedFit({ v0: Math.sqrt(2 * 49.9 / (25.39 * 64.79891e-6)), gr: 25.39, ratedJ: 40 }) === null &&
  !!speedFit({ v0: Math.sqrt(2 * 50.1 / (25.39 * 64.79891e-6)), gr: 25.39, ratedJ: 40 }));
// A new pellet keeps the energy, unless the old speed did not suit its own pellet either
const np = (v0, grFrom, grTo, trued = false, ratedJ = 40) => newPelletSpeed({ v0, grFrom, grTo, ratedJ, trued });
const n1 = np(275, 15.89, 25.39);
check('15.89 gr at 275 m/s to 25.39 gr: the energy carries over', n1.basis === 'energy');
near('which is about 217.6 m/s', n1.v, 217.6, 0.05, ' m/s');
near('the energy is kept', 25.39 * n1.v * n1.v, 15.89 * 275 * 275, 15.89 * 275 * 275 * 0.001);
near('and back again, within the 0.1 m/s rounding of each step', np(n1.v, 25.39, 15.89).v, 275, 0.15, ' m/s');
const n2 = np(275, 25.39, 15.89);
check('25.39 gr left at 275 m/s (62 J) to 15.89 gr: starts from the rating, not the 62 J', n2.basis === 'rating');
near('which is the 40 J speed for 15.89 gr, about 278.7 m/s', n2.v, Math.sqrt(80 / (15.89 * 64.79891e-6)), 0.05, ' m/s');
check('a measured speed carries its energy even when it is high', np(275, 25.39, 15.89, true).basis === 'energy' && np(275, 25.39, 15.89, true).v > 340);
check('no rating: the energy carries over', np(275, 25.39, 15.89, false, 0).basis === 'energy');
check('the same weight keeps the speed exactly', np(274.32, 15.89, 15.89).v === 274.32 && np(274.32, 15.89, 15.89).basis === null);
check('a missing weight keeps the speed', np(275, 0, 25.39).v === 275 && np(275, 15.89, undefined).v === 275);

export default summary('Back after a break, wind by feel, what to do about a pass, a speed that suits the pellet');
