// Geometry for measuring a group from a photo of the printed target.
// The four corner markers are the corners of a square of known side; a homography maps the photo
// onto the target plane in millimetres, centred on the bull, x to the right and y UP.

// Solve A x = b by Gaussian elimination with partial pivoting.
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

// Homography H (3x3, row-major array of 9) mapping src points to dst points (4 pairs).
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i], [x, y] = dst[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  const h = solve(A, b);
  return h ? [...h, 1] : null;
}

export function applyH(H, u, v) {
  const w = H[6] * u + H[7] * v + H[8];
  return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w];
}

export function invert3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-15) return null;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
          B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
          C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}

// Photo corners in order 1 top-left, 2 top-right, 3 bottom-right, 4 bottom-left (as printed),
// square side s mm. Returns H: photo px -> target mm (y up).
export function photoToTarget(corners, sideMm) {
  const h = sideMm / 2;
  return homography(corners, [[-h, h], [h, h], [h, -h], [-h, -h]]);
}

/*
 Group statistics from shot centres in mm (x right, y up).
 Returns centre, extreme spread (largest centre-to-centre distance), mean radius,
 and sigma: the per-axis standard deviation estimate sqrt(sum(dx^2 + dy^2) / (2 (n - 1))).
*/
export function groupStats(shots) {
  const n = shots.length;
  if (n === 0) return null;
  const cx = shots.reduce((s, p) => s + p.x, 0) / n, cy = shots.reduce((s, p) => s + p.y, 0) / n;
  let es = 0, mr = 0, ss = 0;
  for (let i = 0; i < n; i++) {
    const dx = shots[i].x - cx, dy = shots[i].y - cy;
    mr += Math.hypot(dx, dy); ss += dx * dx + dy * dy;
    for (let j = i + 1; j < n; j++) es = Math.max(es, Math.hypot(shots[i].x - shots[j].x, shots[i].y - shots[j].y));
  }
  return { n, cx, cy, es, mr: mr / n, sigma: n > 1 ? Math.sqrt(ss / (2 * (n - 1))) : NaN };
}

// Pool several groups' per-axis sigma (in mrad) weighted by degrees of freedom.
export function pooledSigma(groups) {
  let num = 0, den = 0;
  for (const g of groups) {
    if (!(g.n > 1) || !(g.sigmaMrad > 0)) continue;
    num += (g.n - 1) * g.sigmaMrad ** 2; den += g.n - 1;
  }
  return den ? Math.sqrt(num / den) : NaN;
}
