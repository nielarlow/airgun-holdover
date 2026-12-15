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

// Front views: one continuous outline per body type, drawn in centimetres around the base length, then scaled.
// (PhyloPic has side views only.) Each type gives its outline path, the kill-zone centres and the bounding box.
const FRONT = {
  bird: { base: 25, box: [-4.0, -9.3, 4.0, 7.5], head: [0, -7.4], heart: [0, -1.6], parts: [
    ['p', 'M0 -9.3 C1.1 -9.3 1.9 -8.5 1.9 -7.4 C1.9 -6.6 1.5 -6.1 1.6 -5.6 C2.6 -5.2 4.0 -3.4 4.0 -0.6 C4.0 2.4 2.6 4.6 1.3 5.4 L1.5 6.9 L2.1 7.5 L0.9 7.5 L0.8 5.8 L0.35 6.5 L-0.35 6.5 L-0.8 5.8 L-0.9 7.5 L-2.1 7.5 L-1.5 6.9 L-1.3 5.4 C-2.6 4.6 -4.0 2.4 -4.0 -0.6 C-4.0 -3.4 -2.6 -5.2 -1.6 -5.6 C-1.5 -6.1 -1.9 -6.6 -1.9 -7.4 C-1.9 -8.5 -1.1 -9.3 0 -9.3 Z'],
    ['p', 'M-0.35 -7.0 L0 -6.1 L0.35 -7.0 Z', 'detail']] },
  hare: { base: 50, box: [-7.2, -26.6, 7.2, 17.3], head: [0, -10.6], heart: [0, -0.5], parts: [
    ['p', 'M0.6 -15.0 C0.9 -19.0 1.6 -24.5 2.9 -25.9 C3.8 -26.6 4.6 -25.8 4.6 -24.4 C4.5 -20.5 3.6 -16.8 3.0 -14.4 C4.2 -13.6 4.6 -11.2 4.2 -9.0 C3.9 -7.6 2.9 -6.6 2.4 -6.2 C5.4 -4.6 7.2 0.5 7.2 6.0 C7.2 11.5 6.2 15.2 4.6 16.4 C3.4 17.3 1.4 17.1 0.6 16.6 C0.3 16.4 -0.3 16.4 -0.6 16.6 C-1.4 17.1 -3.4 17.3 -4.6 16.4 C-6.2 15.2 -7.2 11.5 -7.2 6.0 C-7.2 0.5 -5.4 -4.6 -2.4 -6.2 C-2.9 -6.6 -3.9 -7.6 -4.2 -9.0 C-4.6 -11.2 -4.2 -13.6 -3.0 -14.4 C-3.6 -16.8 -4.5 -20.5 -4.6 -24.4 C-4.6 -25.8 -3.8 -26.6 -2.9 -25.9 C-1.6 -24.5 -0.9 -19.0 -0.6 -15.0 C-0.3 -15.2 0.3 -15.2 0.6 -15.0 Z']] },
  rodent: { base: 22, box: [-3.35, -7.0, 3.35, 6.95], head: [0, -3.8], heart: [0, 0.8], parts: [
    ['p', 'M0 -6.1 C0.8 -6.1 1.2 -5.9 1.3 -5.7 C1.2 -6.6 2.4 -7.0 2.9 -6.3 C3.3 -5.6 2.9 -4.8 2.2 -4.7 C2.6 -3.8 2.3 -2.3 1.6 -1.6 C3.0 -1.2 3.4 1.0 3.3 3.0 C3.2 5.0 2.4 6.6 1.2 6.9 C0.6 7.0 -0.6 7.0 -1.2 6.9 C-2.4 6.6 -3.2 5.0 -3.3 3.0 C-3.4 1.0 -3.0 -1.2 -1.6 -1.6 C-2.3 -2.3 -2.6 -3.8 -2.2 -4.7 C-2.9 -4.8 -3.3 -5.6 -2.9 -6.3 C-2.4 -7.0 -1.2 -6.6 -1.3 -5.7 C-1.2 -5.9 -0.8 -6.1 0 -6.1 Z']] },
  squirrel: { base: 25, box: [-3.7, -10.0, 8.2, 7.6], head: [0, -4.2], heart: [0, 0.8], parts: [
    ['p', 'M0 -6.9 C0.8 -6.9 1.3 -6.9 1.5 -6.6 C1.5 -7.4 2.0 -7.9 2.4 -7.6 C2.8 -7.2 2.7 -6.2 2.3 -5.6 C2.8 -4.6 2.6 -3.0 1.9 -2.2 C2.6 -1.8 3.2 -1.0 3.4 0.0 C4.0 -1.0 4.4 -4.5 4.6 -7.4 C4.8 -9.6 7.2 -10.2 7.8 -8.0 C8.3 -5.6 7.6 -1.5 6.8 2.0 C6.2 4.8 5.0 6.6 3.2 7.2 C2.0 7.7 -1.6 7.7 -2.4 7.0 C-3.4 6.0 -3.7 3.4 -3.6 1.4 C-3.5 -0.6 -2.8 -1.8 -1.9 -2.2 C-2.6 -3.0 -2.8 -4.6 -2.3 -5.6 C-2.7 -6.2 -2.8 -7.2 -2.4 -7.6 C-2.0 -7.9 -1.5 -7.4 -1.5 -6.6 C-1.3 -6.9 -0.8 -6.9 0 -6.9 Z']] },
  monkey: { base: 48, box: [-11.6, -17.7, 11.6, 18.2], head: [0, -13.0], heart: [0, -1.5], parts: [
    ['p', 'M0 -17.7 C2.9 -17.7 5.1 -15.6 5.1 -13.4 C5.8 -14.4 7.0 -13.9 6.9 -12.5 C6.8 -11.3 5.6 -10.9 4.8 -11.4 C4.4 -9.6 3.0 -8.0 1.6 -7.6 C4.6 -7.6 8.6 -6.4 9.8 -3.4 C10.8 -0.6 11.6 6.0 11.4 12.0 C11.3 14.6 10.4 15.6 9.2 15.2 C8.6 14.0 8.7 10.6 8.4 8.0 C8.6 10.5 8.9 13.6 8.2 16.0 C7.6 17.8 5.0 18.2 3.6 17.6 C2.0 17.2 -2.0 17.2 -3.6 17.6 C-5.0 18.2 -7.6 17.8 -8.2 16.0 C-8.9 13.6 -8.6 10.5 -8.4 8.0 C-8.7 10.6 -8.6 14.0 -9.2 15.2 C-10.4 15.6 -11.3 14.6 -11.4 12.0 C-11.6 6.0 -10.8 -0.6 -9.8 -3.4 C-8.6 -6.4 -4.6 -7.6 -1.6 -7.6 C-3.0 -8.0 -4.4 -9.6 -4.8 -11.4 C-5.6 -10.9 -6.8 -11.3 -6.9 -12.5 C-7.0 -13.9 -5.8 -14.4 -5.1 -13.4 C-5.1 -15.6 -2.9 -17.7 0 -17.7 Z']] }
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
    return `<path${p[2] ? ` class="${p[2]}"` : ''} transform="translate(${(-bx0 * k).toFixed(3)} ${(-by0 * k).toFixed(3)}) scale(${k.toFixed(4)})" d="${p[1]}"/>`;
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
