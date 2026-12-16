// Zero and switch: each ammo has its own zero, kept as a turret position on the caps (clicks from the
// caps' zero mark, + up and + right). A zero is measured from shots on paper, or predicted from another
// ammo's zero by the bore angle each needs to hit the aim point at the zero distance. Switching ammo
// never moves the turret: the app works out what to dial.

// A short name for chips and sentences: "JSB 15.89", "Monster 25.39", "H&N slug 23".
export function shortName(pr) {
  const name = String((pr && pr.name) || 'Ammo');
  const gr = pr && pr.gr > 0 ? String(Math.round(pr.gr * 100) / 100) : '';
  const brand = name.split(/\s+/)[0];
  if (/monster/i.test(name)) return `Monster${gr ? ' ' + gr : ''}`;
  if (pr && pr.kind === 'slug') return `${brand} slug${gr ? ' ' + gr : ''}`;
  return gr ? `${brand} ${gr}` : name;
}

// Shots on the paper, in cm from the aim point (x right, y up): the middle of the group and its size
// (the widest distance between two shots).
export function groupOf(shots) {
  const n = shots.length;
  if (!n) return null;
  let mx = 0, my = 0;
  for (const s of shots) { mx += s.x; my += s.y; }
  mx /= n; my /= n;
  let es = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) es = Math.max(es, Math.hypot(shots[i].x - shots[j].x, shots[i].y - shots[j].y));
  return { n, mx, my, es };
}

// The same rounding up and down, left and right.
const whole = v => Math.sign(v) * Math.round(Math.abs(v)) || 0;

// The clicks that move the middle of the group onto the aim point at R metres (+ up, + right), with the
// group's size as an angle. One click of clickMrad moves the shot clickMrad x R mm at R metres.
export function correction(shots, R, clickMrad) {
  const g = groupOf(shots);
  if (!g || !(R > 0) || !(clickMrad > 0)) return null;
  const cmPerClick = clickMrad * R / 10;
  const upExact = -g.my / cmPerClick, rightExact = -g.mx / cmPerClick;
  return { ...g, cmPerClick, upExact, rightExact, up: whole(upExact), right: whole(rightExact), esMrad: g.es * 10 / R };
}

// The zero of an ammo with none of its own: a known zero moved by the difference in the bore angle the two
// need at the zero distance (mrad). Windage cannot be predicted: it stays where the known zero has it.
export function predictZero(refZero, boreMrad, refBoreMrad, clickMrad) {
  return { up: (refZero.up || 0) + whole((boreMrad - refBoreMrad) / clickMrad), right: refZero.right || 0 };
}

// The clicks to dial from where the turret is (caps, capsW) to a zero.
export function clicksTo(zero, caps, capsW) {
  return { up: (zero.up || 0) - (caps || 0), right: (zero.right || 0) - (capsW || 0) };
}

// "9 up and 2 left", "3 clicks down", "" for nothing to dial.
export function dialWords(up, right, clicks = false) {
  const w = n => `${Math.abs(n)}${clicks ? Math.abs(n) === 1 ? ' click' : ' clicks' : ''}`;
  const parts = [];
  if (up) parts.push(`${w(up)} ${up > 0 ? 'up' : 'down'}`);
  if (right) parts.push(`${w(right)} ${right > 0 ? 'right' : 'left'}`);
  return parts.join(' and ');
}

// The caps set back to zero where the turret is now: every stored zero moves with them.
export function reindexZeros(loads, caps, capsW) {
  return loads.map(l => l.zero ? { ...l, zero: { ...l.zero, up: l.zero.up - (caps || 0), right: l.zero.right - (capsW || 0) } } : l);
}
