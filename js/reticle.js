// Draws the Hawke AMX reticle (geometry from Hawke's AMX booklet) as SVG, in reticle units
// (1 unit = the gap between dots), with a marker where the target should sit.
import { AMX } from './data.js';

const f = n => (Math.round(n * 1000) / 1000).toString();

export function reticleSVG({ aimX = null, aimY = null, zoom = false, illum = true } = {}) {
  const R = zoom ? 6.2 : 15.2;
  const ink = '#141414';
  const red = illum ? '#d81f26' : ink;
  const parts = [];
  // glass
  parts.push(`<rect x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}" fill="#0b0d0c"/>`);
  parts.push(`<circle r="${zoom ? R * 1.5 : 14.6}" fill="url(#glass)"/>`);
  // fine crosshair (illuminated in the IR version)
  const L = AMX.lineEnd;
  parts.push(`<g stroke="${red}" stroke-width="1.3" vector-effect="non-scaling-stroke" fill="none">` +
    `<line x1="${-L}" y1="0" x2="${L}" y2="0" vector-effect="non-scaling-stroke"/>` +
    `<line x1="0" y1="${-L}" x2="0" y2="${L}" vector-effect="non-scaling-stroke"/>` +
    AMX.bars.map(([y, w]) => `<line x1="${f(-w / 2)}" y1="${y}" x2="${f(w / 2)}" y2="${y}" vector-effect="non-scaling-stroke"/>`).join('') +
    `</g>`);
  // dots
  const rDot = Math.max(AMX.dotDia / 2, zoom ? 0.11 : 0.16);
  const dots = [];
  for (const d of AMX.dots) for (const [x, y] of [[d, 0], [-d, 0], [0, d], [0, -d]]) dots.push(`<circle cx="${x}" cy="${y}" r="${rDot}"/>`);
  parts.push(`<g fill="${red}">${dots.join('')}</g>`);
  // hollow posts, segmented every unit
  const w = AMX.postWidth / 2, a = AMX.postStart, b = AMX.postEnd;
  const post = [];
  const seg = [];
  post.push(`<rect x="${a}" y="${-w}" width="${b - a}" height="${2 * w}"/>`, `<rect x="${-b}" y="${-w}" width="${b - a}" height="${2 * w}"/>`);
  post.push(`<rect x="${-w}" y="${a}" width="${2 * w}" height="${b - a}"/>`, `<rect x="${-w}" y="${-b}" width="${2 * w}" height="${b - a}"/>`);
  for (let k = a + 1; k < b; k++) {
    seg.push(`<line x1="${k}" y1="${-w}" x2="${k}" y2="${w}"/>`, `<line x1="${-k}" y1="${-w}" x2="${-k}" y2="${w}"/>`);
    seg.push(`<line x1="${-w}" y1="${k}" x2="${w}" y2="${k}"/>`, `<line x1="${-w}" y1="${-k}" x2="${w}" y2="${-k}"/>`);
  }
  parts.push(`<g stroke="${ink}" stroke-width="1.3" fill="none">${post.map(p => p.replace('/>', ' vector-effect="non-scaling-stroke"/>')).join('')}${seg.map(p => p.replace('/>', ' vector-effect="non-scaling-stroke"/>')).join('')}</g>`);
  // aim marker: where the TARGET should sit in the reticle
  if (aimX !== null && aimY !== null && Number.isFinite(aimX) && Number.isFinite(aimY)) {
    const lim = R - 0.9;
    const off = Math.abs(aimX) > lim || Math.abs(aimY) > lim;
    const cx = Math.max(-lim, Math.min(lim, aimX)), cy = Math.max(-lim, Math.min(lim, aimY));
    const rr = zoom ? 0.32 : 0.55;
    parts.push(`<g class="aim" stroke="#00b3ff" fill="none" stroke-width="2.4">` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${rr}" vector-effect="non-scaling-stroke"/>` +
      `<circle cx="${f(cx)}" cy="${f(cy)}" r="${rr * 2.1}" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` +
      `</g>`);
    if (off) parts.push(`<text x="${f(cx)}" y="${f(cy - rr * 2.6)}" fill="#00b3ff" font-size="${zoom ? 0.55 : 1.1}" text-anchor="middle" font-family="system-ui">off reticle</text>`);
  }
  return `<svg viewBox="${-R} ${-R} ${2 * R} ${2 * R}" role="img" aria-label="Hawke AMX reticle with the aim point marked" preserveAspectRatio="xMidYMid meet">` +
    `<defs><radialGradient id="glass"><stop offset="0" stop-color="#f4f1e7"/><stop offset="0.78" stop-color="#e7e2d2"/><stop offset="1" stop-color="#b9b3a2"/></radialGradient></defs>` +
    parts.join('') + `</svg>`;
}

// Name the AMX aim point for a hold. m = units BELOW centre (+) or ABOVE (-).
export function describeVertical(m) {
  const a = Math.abs(m);
  if (a < 0.05) return { main: 'Centre crosshair', hint: 'Dead on' };
  const where = m > 0 ? 'below' : 'above';
  const main = `${a.toFixed(1)} ${a < 1.05 && a > 0.95 ? 'mark' : 'marks'} ${where} centre`;
  if (a < 0.25) return { main, hint: m > 0 ? 'A hair below centre' : 'A hair above centre' };
  if (m < 0 && a < 0.75) return { main, hint: `${a.toFixed(1)} of the way up to the 1st dot` };
  let target, name;
  if (m > 0 && a <= 4.75) {
    target = Math.round(a * 2) / 2;
    if (target === 0) target = 0.5;
    name = { 0.5: '½ bar', 1: '1st dot', 1.5: '1½ bar', 2: '2nd dot', 2.5: '2½ bar', 3: '3rd dot', 3.5: '3½ bar', 4: '4th dot', 4.5: '4½ bar' }[target];
  } else if (a <= 10.4) {
    target = Math.max(1, Math.round(a));
    if (target <= 4) name = `${ordinal(target)} dot ${where}`;
    else if (target === 5) name = m > 0 ? 'top of the lower post' : 'bottom of the upper post';
    else if (target === 10) name = m > 0 ? 'bottom end of the lower post' : 'top end of the upper post';
    else name = `line ${target} on the ${m > 0 ? 'lower' : 'upper'} post`;
  } else {
    return { main, hint: 'Beyond the reticle: lower the magnification or dial' };
  }
  const d = a - target;
  const fine = Math.abs(d) < 0.05 ? '' : (d > 0 ? (m > 0 ? `, ${Math.abs(d).toFixed(1)} lower` : `, ${Math.abs(d).toFixed(1)} higher`)
    : (m > 0 ? `, ${Math.abs(d).toFixed(1)} higher` : `, ${Math.abs(d).toFixed(1)} lower`));
  return { main, hint: name + fine };
}

// m = units LEFT of centre (+) or RIGHT (-) where the target sits.
export function describeHorizontal(m) {
  const a = Math.abs(m);
  if (a < 0.05) return { main: 'No wind hold', hint: '' };
  const side = m > 0 ? 'left' : 'right';
  return { main: `${a.toFixed(1)} ${a < 1.05 && a > 0.95 ? 'mark' : 'marks'} ${side} of centre`, hint: '' };
}

function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
