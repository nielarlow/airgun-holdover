// Zero and switch: shots on paper to clicks, each ammo's zero on the turret, and the switch between them.
// Cross-checked against the reference numbers in the "Coyote zero & switch" handover (a simpler model).
import { shortName, groupOf, correction, predictZero, clicksTo, dialWords, reindexZeros } from '../js/zeroswitch.js';
import { PROJECTILES } from '../js/data.js';
import * as B from '../js/ballistics.js';
import { check, near, summary } from './harness.mjs';

const pr = id => PROJECTILES.find(p => p.id === id);
check('short names', shortName(pr('jsb-ej-1589')) === 'JSB 15.89' && shortName(pr('jsb-ejm-2539')) === 'Monster 25.39' && shortName(pr('hn-slug23')) === 'H&N slug 23');

// The handover's 3-shot example: (1, -2), (1.5, -2.5), (0.5, -1.5) cm at 30 m
const shots = [{ x: 1, y: -2 }, { x: 1.5, y: -2.5 }, { x: 0.5, y: -1.5 }];
const g = groupOf(shots);
near('middle of the group: 2.0 cm low', g.my, -2, 1e-9, ' cm');
near('and 1.0 cm right', g.mx, 1, 1e-9, ' cm');
near('group 1.4 cm (the widest pair)', g.es, Math.SQRT2, 1e-9, ' cm');
const MOA4 = 0.25 * 1000 / 3437.747; // 1/4 MOA in mrad
const c4 = correction(shots, 30, MOA4);
check('1/4 MOA clicks: 9 up and 5 left, as in the handover', c4.up === 9 && c4.right === -5);
near('one 1/4 MOA click at 30 m is 2.2 mm', c4.cmPerClick * 10, 2.18, 0.01, ' mm');
near('the group is 1.6 MOA', c4.esMrad * 3.437747, 1.62, 0.01, ' MOA');
const c1 = correction(shots, 30, 0.1);
check('his 0.1 mrad clicks: 7 up and 3 left (3 mm a click at 30 m)', c1.up === 7 && c1.right === -3 && Math.abs(c1.cmPerClick - 0.3) < 1e-9);
check('on the bull: nothing to dial', correction([{ x: 0.1, y: -0.1 }, { x: -0.1, y: 0.1 }, { x: 0, y: 0 }], 20, 0.1).up === 0);
check('no shots, no correction', correction([], 30, 0.1) === null && groupOf([]) === null);

// Saving the zero: the turret moves by the clicks and so does the zero, so what to hold does not change
const zero = { up: 4, right: -1 }, caps = 4, capsW = -1;
const zNew = { up: zero.up + c1.up, right: zero.right + c1.right }, capsNew = caps + c1.up, capsWNew = capsW + c1.right;
check('after dialling, the turret sits on the new zero', clicksTo(zNew, capsNew, capsWNew).up === 0 && clicksTo(zNew, capsNew, capsWNew).right === 0);

// Switching: a zero predicted from another ammo's zero by the bore angles at the zero distance.
// Handover inputs: 1/4 MOA, scope 4.5 cm, zero 30 m, JSB 906 fps BC 0.033, H&N slug 753 fps BC 0.085 (G1).
const base = { sightHeight: 0.045, zeroRange: 30, atmo: B.STANDARD_ATMO, windSpeed: 0 };
const jsb = { ...base, v0: B.fpsToMs(906), bc: 0.033, model: 'G1', weightGr: 15.89 };
const hn = { ...base, v0: B.fpsToMs(753), bc: 0.085, model: 'G1', weightGr: 23 };
const z = predictZero({ up: 0, right: -5 }, B.solveBoreAngle(hn) * 1000, B.solveBoreAngle(jsb) * 1000, MOA4);
check('switching JSB to the H&N slug: 10 up, as in the handover; windage kept', z.up === 10 && z.right === -5, `got ${z.up} up`);
const D = [10, 20, 40, 50];
const clicksFrom = cfg => B.solve(cfg, D).rows.map(r => Math.round(r.holdMrad / MOA4));
const near2 = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
check('JSB clicks from its zero within 2 of the handover (20 up, 1 down, 7 up, 17 up)', near2(clicksFrom(jsb), [20, -1, 7, 17]), clicksFrom(jsb).join(', '));
check('H&N clicks from its zero within 2 of the handover (14 up, 4 down, 9 up, 21 up)', near2(clicksFrom(hn), [14, -4, 9, 21]), clicksFrom(hn).join(', '));

check('what to dial between zeros', clicksTo({ up: 10, right: -5 }, 3, -2).up === 7 && clicksTo({ up: 10, right: -5 }, 3, -2).right === -3);
check('the words', dialWords(9, -2) === '9 up and 2 left' && dialWords(-3, 0) === '3 down' && dialWords(0, 0) === '' && dialWords(1, 0, true) === '1 click up');
const re = reindexZeros([{ id: 'a', zero: { up: 9, right: -2 } }, { id: 'b', zero: null }, { id: 'c', zero: { up: 0, right: 0 } }], 9, -2);
check('caps set to zero on a zero: that zero becomes 0, the others move with it', re[0].zero.up === 0 && re[0].zero.right === 0 && re[1].zero === null && re[2].zero.up === -9 && re[2].zero.right === 2);

export default summary('Zero and switch: shots to clicks, each ammo\'s zero, the switch');
