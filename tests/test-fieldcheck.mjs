// Help for a hunter who shoots now and then: the break since the app was last used, and wind by feel.
import { BREAK_MS, breakText, SHOULDER, WIND_FEEL, windFeel } from '../js/fieldcheck.js';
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

export default summary('Back after a break, wind by feel');
