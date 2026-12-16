// Help for a hunter who shoots now and then: how long the app has been away, and the wind by feel.

// After this long, the wind and slope from last time are cleared and the app asks for a quick check.
export const BREAK_MS = 8 * 3600 * 1000;

// "8 hours", "3 days", "2 weeks", "5 months"
export function breakText(ms) {
  const n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
  const h = ms / 3600000, d = h / 24;
  if (d < 1) return n(Math.max(1, Math.round(h)), 'hour');
  if (d < 14) return n(Math.round(d), 'day');
  if (d < 61) return n(Math.round(d / 7), 'week');
  return n(Math.max(2, Math.round(d / 30.44)), 'month');
}

// Wind is lower at shoulder height than at the 10 m height that the Beaufort scale and weather
// forecasts use: about two-thirds over open, bushy ground (the log wind profile).
export const SHOULDER = 2 / 3;

// Wind by feel: the Beaufort scale's signs on land (WMO / Met Office), forces 0 to 5, with each band's
// middle and top speed taken to shoulder height (m/s). hi: the band ends below this speed.
export const WIND_FEEL = [
  { id: 'calm', name: 'Calm', cue: 'nothing moves', ms: 0, hi: 0.2 },
  { id: 'air', name: 'Light air', cue: 'smoke drifts, you barely feel it', ms: 0.5, hi: 1.0 },
  { id: 'light', name: 'Light breeze', cue: 'felt on your face, leaves rustle', ms: 1.5, hi: 2.2 },
  { id: 'breeze', name: 'Breeze', cue: 'leaves and twigs keep moving', ms: 3, hi: 3.6 },
  { id: 'windy', name: 'Windy', cue: 'small branches move, dust lifts', ms: 4.5, hi: 5.3 },
  { id: 'strong', name: 'Strong', cue: 'small trees sway', ms: 6, hi: 7.1 }
];

// What to do about a Pass, from where each kill zone is a take (spans: { head, heart }, each null or
// { first, last } in metres) and the distance now.
export function takeAdvice(spans, zone, R) {
  const zn = z => z === 'heart' ? 'heart-lung' : 'the head';
  const s = spans[zone], other = zone === 'head' ? 'heart' : 'head', o = spans[other];
  let first;
  if (!s) first = `No range works for ${zn(zone)}`;
  else if (R > s.last) first = `Get within ${s.last} m for ${zn(zone)}`;
  else if (R < s.first) first = `Step back to ${s.first} m or more for ${zn(zone)}`;
  else first = '';
  let second = '';
  if (o) {
    if (R >= o.first && R <= o.last) second = `switch to ${zn(other)}, which is a take here`;
    else if (R > o.last) second = `within ${o.last} m for ${zn(other)}`;
    else second = `from ${o.first} m for ${zn(other)}`;
  }
  if (!first && !second) return '';
  const both = first && second ? `${first}, or ${second}` : first || second;
  return both[0].toUpperCase() + both.slice(1) + '.';
}

// The feel that matches a wind speed at shoulder height (m/s).
export function windFeel(ms) {
  for (const f of WIND_FEEL) if (ms < f.hi) return f;
  return { id: 'gale', name: 'Too windy', cue: 'whole trees move: wait for a calmer day', ms, hi: Infinity };
}
