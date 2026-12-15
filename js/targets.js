// Paper target faces for the Target view, drawn true size (centimetres) so they sit on the reticle
// exactly as the paper looks through the scope at the set distance.

export const FACES = [
  { id: 'holdover', name: 'Holdover target', bullCm: 2.6, kind: 'holdover' }, // the printable target.html
  { id: 'bull25', name: 'Bull 25 mm', bullCm: 2.5, kind: 'rings' },
  { id: 'bull50', name: 'Bull 50 mm', bullCm: 5.0, kind: 'rings' },
  { id: 'bull100', name: 'Bull 100 mm', bullCm: 10.0, kind: 'rings' }
];

const f = n => (Math.round(n * 1000) / 1000).toString();

// The printed Holdover target: A4 paper, bull Ø 26 mm with a 6 mm white centre at (10.5, 12) cm,
// a 160 mm square with a 1 cm grid, hairlines through the bull and the four corner markers.
function holdoverFace() {
  const W = 21, H = 29.7, cx = 10.5, cy = 12;
  let m = `<rect class="tf-paper" x="0" y="0" width="${W}" height="${H}"/>`;
  let grid = '';
  for (let i = 0; i <= 16; i++) {
    grid += `<line x1="${f(2.5 + i)}" y1="4" x2="${f(2.5 + i)}" y2="20"/><line x1="2.5" y1="${f(4 + i)}" x2="18.5" y2="${f(4 + i)}"/>`;
  }
  m += `<g class="tf-grid">${grid}</g>`;
  m += `<g class="tf-hair"><line x1="2.5" y1="${cy}" x2="18.5" y2="${cy}"/><line x1="${cx}" y1="4" x2="${cx}" y2="20"/></g>`;
  for (const [x, y] of [[2.5, 4], [18.5, 4], [18.5, 20], [2.5, 20]]) {
    m += `<rect class="tf-black" x="${f(x - 0.7)}" y="${f(y - 0.7)}" width="1.4" height="1.4"/><rect class="tf-white" x="${f(x - 0.35)}" y="${f(y - 0.35)}" width="0.7" height="0.7"/><circle class="tf-black" cx="${x}" cy="${y}" r="0.125"/>`;
  }
  m += `<circle class="tf-black" cx="${cx}" cy="${cy}" r="1.3"/><circle class="tf-white" cx="${cx}" cy="${cy}" r="0.3"/>`;
  return { markup: m, w: W, h: H, c: [cx, cy] };
}

// A plain bullseye of diameter D: five scoring rings, the inner three on the aiming black.
function ringsFace(D) {
  const S = D * 1.6, c = S / 2, R = D / 2;
  let m = `<rect class="tf-paper" x="0" y="0" width="${f(S)}" height="${f(S)}"/>`;
  m += `<circle class="tf-black" cx="${f(c)}" cy="${f(c)}" r="${f(R * 0.6)}"/>`;
  for (let k = 1; k <= 5; k++) {
    const r = R * k / 5;
    m += `<circle class="${k <= 3 ? 'tf-ring-light' : 'tf-ring'}" cx="${f(c)}" cy="${f(c)}" r="${f(r)}"/>`;
  }
  m += `<circle class="tf-white" cx="${f(c)}" cy="${f(c)}" r="${f(R * 0.04)}"/>`;
  return { markup: m, w: S, h: S, c: [c, c] };
}

// Same shape as animalGeometry(): drawn in cm from the top-left, with the aiming point as head and heart.
export function faceGeometry(face) {
  const g = face.kind === 'holdover' ? holdoverFace() : ringsFace(face.bullCm);
  return { kind: 'front', markup: g.markup, unitScale: 1, origin: [0, 0], w: g.w, h: g.h, head: g.c, heart: g.c,
           dims: { width: g.w, height: g.h } };
}

export function faceThumb(face, cls = 'thumb') {
  const ring = face.kind === 'holdover'
    ? '<rect x="2" y="2" width="20" height="20" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/>'
    : '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="5.6" fill="currentColor"/>';
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ring}</svg>`;
}
