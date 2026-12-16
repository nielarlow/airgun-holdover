// The air in an unregulated PCP: how much is left, how many steady shots that is, and what a fill costs the
// tank. Nothing regulates the Coyote's valve, so the speed follows the pressure: a touch slow straight after a
// full fill, steady through the middle of the string, then falling with every shot. Holdover's holds are for
// the steady middle.
//
// Defaults for the Gamo Coyote .22 (sources in the README):
//  - maximum fill 232 bar; filling past it lowers the power (Gamo's manual)
//  - about 25 shots a fill in .22 at its 40 J (Gamo's manual)
//  - about 30 steady shots from 232 bar but 20 from 207 bar (Airgun Depot), so about 2.5 bar a shot with the
//    steady shots ending near 155 bar; still at full power at 166 bar (Hard Air Magazine)
//  - reservoir 153 cc (retail specifications)
export const COYOTE_AIR = { max: 232, cc: 153, bps: 2.5, refill: 150, fullAbove: 215, hoseCc: 10 };

// The log is a list of events, oldest first: { t (ms), k: 'fill' | 'gauge' | 'shots' | 'tank', bar, n }.
// fill: filled to bar; gauge: the rifle's gauge read bar; shots: n shots fired; tank: the tank filled to bar.
const DAY = 864e5;
const last = (log, test) => { for (let i = log.length - 1; i >= 0; i--) if (test(log[i])) return i; return -1; };

// The pressure now: the last fill or gauge reading, less the shots fired since and the seepage since.
export function airNow(air = {}, now = Date.now()) {
  const log = air.log || [];
  const bps = air.bps > 0 ? air.bps : COYOTE_AIR.bps, seep = air.seep > 0 ? air.seep : 0;
  const ai = last(log, e => e.k === 'fill' || e.k === 'gauge');
  if (ai < 0) return { known: false, bar: null, shots: 0, days: 0, bps, seep };
  const a = log[ai];
  let shots = 0;
  for (let i = ai + 1; i < log.length; i++) if (log[i].k === 'shots') shots += log[i].n || 0;
  const days = Math.max(0, (now - a.t) / DAY);
  return { known: true, bar: Math.max(0, a.bar - shots * bps - seep * days), anchor: a, shots, days, bps, seep };
}

// Where that is in the shot string. unknown: nothing logged yet; refill: at or below the refill pressure, the
// speed is falling; full: above about 215 bar the first shots run a little slow; check: the last reading is
// three weeks old, so read the gauge; steady: the middle of the string, where the holds are right.
export function airStatus(est, air = {}) {
  if (!est.known) return 'unknown';
  if (est.bar <= refillOf(air)) return 'refill';
  if (est.days > 21) return 'check';
  if (est.bar > COYOTE_AIR.fullAbove) return 'full';
  return 'steady';
}
export const refillOf = air => air.refill > 0 ? air.refill : COYOTE_AIR.refill;

// Steady shots left before the refill pressure.
export function shotsLeft(est, air = {}) {
  if (!est.known) return null;
  return Math.max(0, Math.floor((est.bar - refillOf(air)) / est.bps + 1e-9));
}

const add = (air, e, keep = 120) => ({ ...air, log: [...(air.log || []), e].slice(-keep) });

// Shots fired. Taps close together (within 6 hours) are counted as one event.
export function logShots(air = {}, n, now = Date.now()) {
  const log = air.log || [], e = log[log.length - 1];
  if (e && e.k === 'shots' && now - e.t < 6 * 3600e3) return { ...air, log: [...log.slice(0, -1), { ...e, n: Math.max(0, (e.n || 0) + n) }] };
  return n > 0 ? add(air, { t: now, k: 'shots', n }) : air;
}

// A fill. With a tank, the tank loses what the rifle gained (pressure x volume) plus the hose bled after it.
export function logFill(air = {}, bar, now = Date.now()) {
  const est = airNow(air, now);
  let out = add(air, { t: now, k: 'fill', bar });
  if (air.tankL > 0 && air.tankBar > 0) {
    const from = est.known ? Math.min(est.bar, bar) : refillOf(air);
    const drop = (COYOTE_AIR.cc * Math.max(0, bar - from) + COYOTE_AIR.hoseCc * bar) / (air.tankL * 1000);
    out = { ...out, tankBar: Math.max(0, Math.round((air.tankBar - drop) * 10) / 10) };
  }
  return out;
}

// A gauge reading. It also teaches the app: the bar a shot when 10 or more shots were fired since the last
// fill or reading within a month (the gauge's slack of a few bar matters less over many shots), and the
// seepage when no shots were fired over a week or more.
export function logGauge(air = {}, bar, now = Date.now()) {
  const est = airNow(air, now);
  let out = add(air, { t: now, k: 'gauge', bar });
  if (!est.known) return out;
  const r2 = v => Math.round(v * 100) / 100;
  if (est.shots >= 10 && est.days <= 30) {
    const obs = (est.anchor.bar - bar - est.seep * est.days) / est.shots;
    if (obs > 0.5 && obs < 10) out = { ...out, bps: r2(air.bps > 0 ? (air.bps + obs) / 2 : obs) };
  } else if (est.shots === 0 && est.days >= 7) {
    const obs = (est.anchor.bar - bar) / est.days;
    if (obs >= 0 && obs < 5) out = { ...out, seep: r2(air.seep > 0 ? (air.seep + obs) / 2 : obs) };
  }
  return out;
}

// The tank filled (or a new tank).
export const logTank = (air = {}, bar, now = Date.now()) => ({ ...add(air, { t: now, k: 'tank', bar }), tankBar: bar });

// Undo the last event (a wrong tap).
export const undoLast = (air = {}) => ({ ...air, log: (air.log || []).slice(0, -1) });

// Fills left in the tank: each takes the rifle from the refill pressure to the fill pressure, and the tank can
// only fill to a pressure below its own.
export function fillsLeft(air = {}, fill) {
  if (!(air.tankL > 0) || !(air.tankBar > 0) || !(fill > 0)) return null;
  if (air.tankBar <= fill) return 0;
  const per = (COYOTE_AIR.cc * Math.max(1, fill - refillOf(air)) + COYOTE_AIR.hoseCc * fill) / (air.tankL * 1000);
  return Math.floor((air.tankBar - fill) / per + 1e-9);
}

// The fills in the log, newest first, each with the shots fired on it: { t, bar, shots }.
export function fills(air = {}) {
  const out = [];
  for (const e of air.log || []) {
    if (e.k === 'fill') out.push({ t: e.t, bar: e.bar, shots: 0 });
    else if (e.k === 'shots' && out.length) out[out.length - 1].shots += e.n || 0;
  }
  return out.reverse();
}

// The usual fill: the last one logged, else the maximum.
export function usualFill(air = {}) {
  const f = fills(air)[0];
  return f ? f.bar : COYOTE_AIR.max;
}
