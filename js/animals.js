// Animal targets: sizes, kill zones and minimum energy, plus the drawings used on the reticle.
// Sizes are typical adults (field-guide lengths); kill zones and energies are cautious defaults.
// Every value can be edited in Setup, so the user can match his own quarry.
import { SILHOUETTES } from './silhouettes.js';

export const GROUPS = [
  { id: 'doves', name: 'Doves and pigeons' },
  { id: 'small', name: 'Small birds' },
  { id: 'hares', name: 'Hares and rabbits' },
  { id: 'rodents', name: 'Rats and squirrels' },
  { id: 'primates', name: 'Monkeys' }
];

// len: the reference length in cm (beak tip to tail tip for birds, nose to rump for mammals).
// head / heart: kill-zone diameters in cm (brain; heart and lungs). ftlb: minimum energy at the target.
export const ANIMALS = [
  { id: 'laughing-dove', name: 'Laughing dove', group: 'doves', sil: 'dove', front: 'bird', len: 25, head: 1.4, heart: 3.0, ftlb: 7, mass: '100 g' },
  { id: 'turtle-dove', name: 'Cape turtle dove', group: 'doves', sil: 'dove', front: 'bird', len: 27, head: 1.5, heart: 3.2, ftlb: 7, mass: '150 g' },
  { id: 'pigeon', name: 'Rock or speckled pigeon', group: 'doves', sil: 'pigeon', front: 'bird', len: 33, head: 1.9, heart: 4.0, ftlb: 8, mass: '330 g' },
  { id: 'myna', name: 'Common myna', group: 'small', sil: 'mynah', front: 'bird', len: 24, head: 1.4, heart: 2.8, ftlb: 5, mass: '115 g' },
  { id: 'starling', name: 'Starling', group: 'small', sil: 'starling', front: 'bird', len: 21, head: 1.3, heart: 2.5, ftlb: 5, mass: '80 g' },
  { id: 'sparrow', name: 'House sparrow', group: 'small', sil: 'sparrow', front: 'bird', len: 15, head: 1.0, heart: 1.8, ftlb: 5, mass: '28 g' },
  { id: 'scrub-hare', name: 'Scrub hare', group: 'hares', sil: 'hare', front: 'hare', len: 50, head: 3.0, heart: 7.0, ftlb: 10, mass: '2.5 kg' },
  { id: 'cape-hare', name: 'Cape hare', group: 'hares', sil: 'hare', front: 'hare', len: 46, head: 2.8, heart: 6.5, ftlb: 10, mass: '2 kg' },
  { id: 'rabbit', name: 'Rabbit', group: 'hares', sil: 'rabbit', front: 'hare', len: 40, head: 2.5, heart: 6.0, ftlb: 10, mass: '1.8 kg' },
  { id: 'rat', name: 'Brown rat', group: 'rodents', sil: 'rat', front: 'rodent', len: 22, head: 1.5, heart: 3.0, ftlb: 7, mass: '350 g' },
  { id: 'squirrel', name: 'Squirrel', group: 'rodents', sil: 'squirrel', front: 'squirrel', len: 25, head: 2.0, heart: 4.0, ftlb: 9, mass: '550 g' },
  { id: 'vervet', name: 'Vervet monkey', group: 'primates', sil: 'vervet', front: 'monkey', len: 48, head: 4.0, heart: 9.0, ftlb: 25, mass: '4 to 6 kg',
    note: 'Protected wildlife in South Africa: killing a damage-causing vervet needs a permit from your provincial conservation authority, which can also set the method. Check before you shoot.' }
];

export const ENERGY_SOURCES = {
  small: 'Airgun Depot hunting guidelines: small birds 5 ft-lb.',
  doves: 'Airgun Depot: medium birds 7 ft-lb; Pyramyd AIR game guide: quarry under 2 lb 8 ft-lb.',
  hares: 'Pyramyd AIR game guide: 2 to 20 lb small game 10 ft-lb (Airgun Depot: rabbit 9).',
  rodents: 'Airgun Depot: squirrel-sized 9 ft-lb; rats set by size, as medium birds (7).',
  primates: 'Airgun Depot: raccoon and possum class (4 to 9 kg) 25 ft-lb, the nearest listed size class.'
};

// Front views are built from simple shapes in centimetres for a base length, then scaled.
// Each returns { w, h, markup, head:[x,y], heart:[x,y], dims } with the origin at the bbox top-left.
const FRONT = {
  bird: { base: 25, parts: [['e', 0, 0, 4.0, 6.0], ['c', 0, -7.4, 1.9], ['p', 'M-0.45 -7.0 L0 -6.0 L0.45 -7.0 Z'], ['r', -1.6, 5.6, 0.5, 1.9], ['r', 1.1, 5.6, 0.5, 1.9]], head: [0, -7.4], heart: [0, -1.6], box: [-4.0, -9.3, 4.0, 7.5] },
  hare: { base: 50, parts: [['e', 0, 4, 7.2, 12], ['e', 0, -10.2, 4.3, 4.8], ['e', -2.4, -19.5, 1.7, 6.6, -9], ['e', 2.4, -19.5, 1.7, 6.6, 9], ['e', -2.8, 14.5, 1.5, 2.6], ['e', 2.8, 14.5, 1.5, 2.6]], head: [0, -10.6], heart: [0, -0.5], box: [-7.2, -26.1, 7.2, 17.1] },
  rodent: { base: 22, parts: [['e', 0, 2.2, 3.3, 4.7], ['e', 0, -3.6, 2.5, 2.7], ['c', -2.0, -5.7, 1.05], ['c', 2.0, -5.7, 1.05]], head: [0, -3.8], heart: [0, 0.8], box: [-3.3, -6.75, 3.3, 6.9] },
  squirrel: { base: 25, parts: [['e', 4.2, -2.0, 3.4, 7.6, 12], ['e', 0, 2.4, 3.6, 5.2], ['e', 0, -4.0, 2.7, 2.9], ['e', -2.0, -6.5, 0.9, 1.3], ['e', 2.0, -6.5, 0.9, 1.3]], head: [0, -4.2], heart: [0, 0.8], box: [-3.6, -9.8, 7.9, 7.6] },
  monkey: { base: 48, parts: [['e', 0, 5, 8.2, 13], ['e', -9.2, 4.5, 2.2, 9.5, 8], ['e', 9.2, 4.5, 2.2, 9.5, -8], ['c', 0, -12.6, 5.1], ['c', -5.2, -12.6, 1.5], ['c', 5.2, -12.6, 1.5]], head: [0, -13.0], heart: [0, -1.5], box: [-11.6, -17.7, 11.6, 18] }
};

function frontShape(type, len) {
  const f = FRONT[type];
  const k = len / f.base;
  const [bx0, by0, bx1, by1] = f.box;
  const sx = x => ((x - bx0) * k).toFixed(3), sy = y => ((y - by0) * k).toFixed(3);
  const out = f.parts.map(p => {
    if (p[0] === 'e') return `<ellipse cx="${sx(p[1])}" cy="${sy(p[2])}" rx="${(p[3] * k).toFixed(3)}" ry="${(p[4] * k).toFixed(3)}"${p[5] ? ` transform="rotate(${p[5]} ${sx(p[1])} ${sy(p[2])})"` : ''}/>`;
    if (p[0] === 'c') return `<circle cx="${sx(p[1])}" cy="${sy(p[2])}" r="${(p[3] * k).toFixed(3)}"/>`;
    if (p[0] === 'r') return `<rect x="${sx(p[1])}" y="${sy(p[2])}" width="${(p[3] * k).toFixed(3)}" height="${(p[4] * k).toFixed(3)}" rx="${(p[3] * k / 2).toFixed(3)}"/>`;
    // path in cm around the base: shift and scale
    return `<path transform="translate(${(-bx0 * k).toFixed(3)} ${(-by0 * k).toFixed(3)}) scale(${k.toFixed(4)})" d="${p[1]}"/>`;
  }).join('');
  const w = (bx1 - bx0) * k, h = (by1 - by0) * k;
  return { w, h, markup: out, head: [(f.head[0] - bx0) * k, (f.head[1] - by0) * k], heart: [(f.heart[0] - bx0) * k, (f.heart[1] - by0) * k],
           dims: { height: h, width: w } };
}

// Geometry of the drawing in centimetres: everything the reticle overlay and range-by-size need.
// pose: 'side' | 'front'. Returns { w, h, markup, unitScale, viewBox, head, heart, dims } where
// markup is drawn in its own units; unitScale converts those units to cm; head/heart are in cm from the bbox top-left.
export function animalGeometry(a, pose = 'side') {
  if (pose === 'front') {
    const f = frontShape(a.front, a.len);
    return { ...f, unitScale: 1, origin: [0, 0], kind: 'front' };
  }
  const s = SILHOUETTES[a.sil];
  const cmPerUnit = a.len / s.refLen;
  const [x0, y0, x1, y1] = s.bbox;
  return {
    kind: 'side', markup: s.inner, unitScale: cmPerUnit, origin: [x0, y0],
    w: (x1 - x0) * cmPerUnit, h: (y1 - y0) * cmPerUnit,
    head: [(s.head[0] - x0) * cmPerUnit, (s.head[1] - y0) * cmPerUnit],
    heart: [(s.heart[0] - x0) * cmPerUnit, (s.heart[1] - y0) * cmPerUnit],
    dims: { length: a.len, height: (y1 - y0) * cmPerUnit },
    credit: s.credit
  };
}

export function silhouetteThumb(a, cls = 'thumb') {
  const s = SILHOUETTES[a.sil];
  const [x0, y0, x1, y1] = s.bbox;
  const pad = Math.max(x1 - x0, y1 - y0) * 0.04;
  return `<svg class="${cls}" viewBox="${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}" aria-hidden="true">${s.inner}</svg>`;
}

export function creditsList() {
  const seen = new Set(), out = [];
  for (const a of ANIMALS) {
    const s = SILHOUETTES[a.sil];
    if (seen.has(a.sil)) continue;
    seen.add(a.sil);
    out.push({ taxon: s.credit.taxon, by: s.credit.by, license: s.credit.license, page: s.credit.page });
  }
  return out;
}
