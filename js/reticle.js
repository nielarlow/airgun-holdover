// The Hawke AMX reticle (geometry from Hawke's AMX booklet) drawn in reticle units
// (1 unit = the gap between dots), with an overlay that places the animal, its kill zone and the
// shot spread where the hold puts them. The reticle is built once; the overlay moves by transform
// so it can glide between holds (plan 003) and track the finger exactly while dragging.
import { AMX } from './data.js';

const NS = 'http://www.w3.org/2000/svg';
const f = n => (Math.round(n * 1000) / 1000).toString();
const el = (tag, attrs = {}, html = '') => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
};

function reticleMarkup() {
  const L = AMX.lineEnd;
  const ns = ' vector-effect="non-scaling-stroke"';
  const lines = `<line x1="${-L}" y1="0" x2="${L}" y2="0"${ns}/><line x1="0" y1="${-L}" x2="0" y2="${L}"${ns}/>` +
    AMX.bars.map(([y, w]) => `<line x1="${f(-w / 2)}" y1="${y}" x2="${f(w / 2)}" y2="${y}"${ns}/>`).join('');
  const dots = [];
  for (const d of AMX.dots) for (const [x, y] of [[d, 0], [-d, 0], [0, d], [0, -d]]) dots.push(`<circle cx="${x}" cy="${y}" r="0.15"/>`);
  const w = AMX.postWidth / 2, a = AMX.postStart, b = AMX.postEnd;
  const posts = [`<rect x="${a}" y="${-w}" width="${b - a}" height="${2 * w}"${ns}/>`, `<rect x="${-b}" y="${-w}" width="${b - a}" height="${2 * w}"${ns}/>`,
    `<rect x="${-w}" y="${a}" width="${2 * w}" height="${b - a}"${ns}/>`, `<rect x="${-w}" y="${-b}" width="${2 * w}" height="${b - a}"${ns}/>`];
  for (let k = a + 1; k < b; k++) {
    posts.push(`<line x1="${k}" y1="${-w}" x2="${k}" y2="${w}"${ns}/>`, `<line x1="${-k}" y1="${-w}" x2="${-k}" y2="${w}"${ns}/>`,
      `<line x1="${-w}" y1="${k}" x2="${w}" y2="${k}"${ns}/>`, `<line x1="${-w}" y1="${-k}" x2="${w}" y2="${-k}"${ns}/>`);
  }
  return `<g class="ret-ir">${lines}</g><g class="ret-dots">${dots.join('')}</g><g class="ret-posts">${posts.join('')}</g>`;
}

// Where the label that names the aim point goes on the plate, in marks: just past the feature's end,
// on the side away from the target (left when the target sits right of centre, aimX > 0.3), inside the
// glass by edge marks: its far corner (halfHeight from its middle, rounded by corner) must stay inside.
// It never covers keep.zone (the kill zone or aim ring: { cx, cy, r }) and keeps off keep.ring (the shot
// ellipse: { cx, cy, rx, ry }) when there is room, on either side. Null when nothing fits or there is
// nothing to name.
export function markTagSpot(dv, R, aimX, labelMarks, edgeMarks = 0, halfHeight = 0, corner = 0, keep = {}) {
  if (!dv || dv.at == null || dv.at === 0) return null;
  const glass = Math.min(R, 14.6) - edgeMarks, gap = 0.05, yo = Math.abs(dv.at) + halfHeight;
  // how far out from the vertical line the label must start, on one side, to pass an ellipse at its height
  const past = (e, side) => {
    if (!e || !(e.rx > 0) || !(e.ry > 0)) return 0;
    const dy = Math.max(0, Math.abs(e.cy - dv.at) - halfHeight);
    return dy >= e.ry ? 0 : side * e.cx + e.rx * Math.sqrt(1 - (dy / e.ry) ** 2) + gap;
  };
  const zone = keep.zone ? { cx: keep.zone.cx, cy: keep.zone.cy, rx: keep.zone.r, ry: keep.zone.r } : null;
  const first = aimX > 0.3 ? -1 : 1;
  for (const ring of [keep.ring, null]) {
    for (const side of [first, -first]) {
      const start = Math.max(dv.half + gap, past(zone, side), past(ring, side));
      const xo = start + labelMarks;
      if (Math.hypot(Math.max(0, xo - corner), Math.max(0, yo - corner)) + corner <= glass) return { x: side * start, y: dv.at, side };
    }
    if (!keep.ring) break;
  }
  return null;
}

export class ReticleView {
  static count = 0;
  constructor(host) {
    this.host = host;
    this.zoom = false;
    const svg = el('svg', { class: 'reticle-svg', role: 'img', 'aria-label': 'Your AMX reticle with the target placed where the hold puts it' });
    const n = ++ReticleView.count; // each plate gets its own ids: a second reticle (Target view) must not borrow the first one's defs
    svg.innerHTML = `<defs><radialGradient id="glass${n}" cx="50%" cy="46%" r="54%"><stop offset="0" class="g0"/><stop offset="0.72" class="g1"/><stop offset="1" class="g2"/></radialGradient>
      <clipPath id="view${n}"><circle r="14.6"/></clipPath></defs>
      <rect class="ret-bg" x="-40" y="-40" width="80" height="80"/>
      <circle class="ret-glass" r="14.6" fill="url(#glass${n})"/>`;
    this.svg = svg;
    const clip = el('g', { 'clip-path': `url(#view${n})` });
    this.aim = el('g', { class: 'aimgroup' });
    this.animal = el('g', { class: 'animal' });
    this.animalInner = el('g', { class: 'animal-shape' });
    this.animal.appendChild(this.animalInner);
    this.spread = el('ellipse', { class: 'spread', rx: 1, ry: 1, 'vector-effect': 'non-scaling-stroke' });
    this.kz = el('circle', { class: 'killzone', r: 1, 'vector-effect': 'non-scaling-stroke' });
    this.ring = el('g', { class: 'aimring' }, '<circle r="0.5" vector-effect="non-scaling-stroke"/><circle r="0.09" class="aimdot"/>');
    this.aim.append(this.animal, this.kz, this.spread, this.ring);
    clip.appendChild(this.aim);
    this.ret = el('g', { class: 'reticle-lines' }, reticleMarkup());
    clip.appendChild(this.ret);
    svg.appendChild(clip);
    this.off = el('text', { class: 'offlabel', 'text-anchor': 'middle' });
    svg.appendChild(this.off);
    host.appendChild(svg);
    this.tag = document.createElement('div');
    this.tag.className = 'marktag';
    this.tag.hidden = true;
    this.tag.setAttribute('aria-hidden', 'true');
    host.appendChild(this.tag);
    this.setZoom(false);
    this.lastAnimalKey = '';
  }

  // z: false for the whole reticle, true for the classic 2.5x centre, or the half-width to show in reticle marks
  setZoom(z) {
    const R = typeof z === 'number' ? Math.max(1.6, Math.min(15.2, z)) : z ? 6.2 : 15.2;
    this.zoom = R < 15.2;
    this.R = R;
    this.svg.setAttribute('viewBox', `${-R} ${-R} ${2 * R} ${2 * R}`);
  }

  setDragging(d) { this.host.classList.toggle('dragging', !!d); }

  // Name the aim point's feature on the plate (dv from describeVertical); nothing for the centre.
  // keep: what the label must not cover (see markTagSpot).
  setTag(dv, aimX, keep = {}) {
    const t = this.tag, w = this.host.getBoundingClientRect().width;
    if (!dv || !dv.at || !w) { t.hidden = true; return; }
    t.textContent = dv.point;
    t.hidden = false;
    const pxPerMark = w / (2 * this.R);
    const spot = markTagSpot(dv, this.R, aimX, (t.offsetWidth + 5) / pxPerMark, 4 / pxPerMark, t.offsetHeight / 2 / pxPerMark, 8 / pxPerMark, keep);
    if (!spot) { t.hidden = true; return; }
    // placed by transform from the top left corner: right of the feature, or left of it
    const x = (spot.x + this.R) * pxPerMark, y = (spot.y + this.R) * pxPerMark;
    t.style.transform = `translate(${f(x)}px, ${f(y)}px) ${spot.side < 0 ? 'translate(calc(-100% - 5px), -50%)' : 'translate(5px, -50%)'}`;
    t.classList.toggle('left', spot.side < 0);
  }

  /*
   aimX, aimY: where the target sits, in reticle marks (x right, y down).
   cmToMarks:  marks per centimetre at this range and magnification.
   animal:     null, or { geo, zone: 'head'|'heart', killCm, key }
   spread:     null, or { rx, ry } in cm (the threshold ellipse semi-axes)
  */
  update({ aimX, aimY, cmToMarks, animal, spread }) {
    const lim = this.R - 0.8;
    const off = Math.abs(aimX) > lim || Math.abs(aimY) > lim;
    const cx = Math.max(-lim, Math.min(lim, aimX)), cy = Math.max(-lim, Math.min(lim, aimY));
    this.aim.style.transform = `translate(${f(cx)}px, ${f(cy)}px)`;
    this.off.textContent = off ? 'off the reticle' : '';
    this.off.setAttribute('x', f(cx));
    this.off.setAttribute('y', f(cy - this.R * 0.105));
    this.off.setAttribute('font-size', f(this.R / 15.2));

    const k = cmToMarks;
    const hasAnimal = !!(animal && animal.geo && k > 0);
    this.animal.style.display = hasAnimal ? '' : 'none';
    this.kz.style.display = hasAnimal && !animal.hideZone ? '' : 'none';
    this.ring.style.display = hasAnimal ? 'none' : '';
    if (hasAnimal) {
      const g = animal.geo;
      if (animal.key !== this.lastAnimalKey) {
        const [ox, oy] = g.origin;
        this.animalInner.innerHTML = g.kind === 'side'
          ? `<g transform="scale(${g.unitScale}) translate(${-ox} ${-oy})">${g.markup}</g>`
          : g.markup;
        this.lastAnimalKey = animal.key;
      }
      const z = animal.zone === 'heart' ? g.heart : g.head;
      this.animal.style.transform = `scale(${f(k * 1000) / 1000}) translate(${f(-z[0])}px, ${f(-z[1])}px)`;
      const r = Math.max(0.03, animal.killCm / 2 * k);
      this.kz.style.transform = `scale(${f(r * 1000) / 1000})`;
    }
    if (spread && k > 0 && spread.rx > 0) {
      this.spread.style.display = '';
      this.spread.style.transform = `scale(${f(Math.max(0.02, spread.rx * k))}, ${f(Math.max(0.02, spread.ry * k))})`;
    } else this.spread.style.display = 'none';
  }
}

// Name the AMX aim point for a hold. m = units BELOW centre (+) or ABOVE (-).
// The point is always a real reticle feature (centre, a dot, a half bar, a post line), with how far to
// aim higher or lower than it, so the words match what is in the glass.
const BELOW = { 0.5: '½ bar', 1: '1st dot', 1.5: '1½ bar', 2: '2nd dot', 2.5: '2½ bar', 3: '3rd dot', 3.5: '3½ bar', 4: '4th dot', 4.5: '4½ bar' };
export function describeVertical(m) {
  const a = Math.abs(m), below = m > 0;
  const main = a < 0.05 ? 'Centre crosshair' : `${a.toFixed(1)} ${a > 0.95 && a < 1.05 ? 'mark' : 'marks'} ${below ? 'below' : 'above'} centre`;
  if (a > 10.4) return { point: 'Off the reticle', fine: 'lower the power or dial', main, at: null, half: 0 };
  const target = below && a <= 4.75 ? Math.round(a * 2) / 2 : Math.round(a);
  let point;
  if (target === 0) point = 'Centre';
  else if (below && target <= 4.5) point = BELOW[target];
  else if (target <= 4) point = `${ordinal(target)} dot up`;
  else if (target === 5) point = below ? 'Lower post top' : 'Upper post base';
  else if (target === 10) point = below ? 'Lower post end' : 'Upper post end';
  else point = below ? `Post line ${target}` : `Post line ${target} up`; // the upper post, when the turret is dialled past the hold
  const d = a - target;
  const lower = below ? d > 0 : d < 0;
  // offsets under 0.15 of a mark are smaller than a dot (0.22): name the feature alone
  const fine = Math.abs(d) < 0.15 ? '' : `${Math.abs(d).toFixed(1)} ${lower ? 'lower' : 'higher'}`;
  // the named feature: where it sits (marks, + below centre) and half its width, for the label on the plate
  const bar = below && target % 1 ? AMX.bars.find(([y]) => y === target) : null;
  const half = target === 0 ? 0 : bar ? bar[1] / 2 : target >= AMX.postStart ? AMX.postWidth / 2 : AMX.dotDia / 2 + 0.04;
  return { point, fine, main, at: target === 0 ? 0 : below ? target : -target, half };
}

// m = units LEFT of centre (+) or RIGHT (-) where the target sits.
export function describeHorizontal(m) {
  const a = Math.abs(m);
  if (a < 0.05) return { main: 'No wind hold' };
  return { main: `${a.toFixed(1)} ${a < 1.05 && a > 0.95 ? 'mark' : 'marks'} ${m > 0 ? 'left' : 'right'} of centre` };
}

function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
