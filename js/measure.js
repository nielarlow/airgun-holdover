// Measure a group from a photo of the printed target.
// 1 what you shot, 2 mark the four corner markers, 3 tap and size the shots on the straightened target.
import { photoToTarget, applyH, invert3, groupStats } from './groupmath.js';
import { icon } from './icons.js';

const PAD = 14;          // mm shown around the marker square in the straightened view
const N = 900;           // straightened view resolution (px)
const MOA_PER_MRAD = 3.43775;
const fx = (n, d = 1) => Number.isFinite(n) ? n.toFixed(d) : '-';

export function openMeasure(o) {
  const root = document.createElement('section');
  root.id = 'measure';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Measure a group');
  document.body.appendChild(root);
  const st = {
    step: 'setup', R: o.distance || 30, side: o.side || 160, held: o.heldMarks || 0, turret: o.turret || 0, cal: o.calibre || 5.5,
    photo: null, pix: null, corners: null, H: null, half: 0, mmpp: 0, rect: null,
    shots: [], sel: -1, zoom: 1, panX: 0, panY: 0
  };
  const q = s => root.querySelector(s);

  function close() { root.remove(); o.onClose && o.onClose(); }

  function head(title, sub) {
    return `<header class="mhead"><div><h2>${title}</h2><div class="sub" style="margin:0">${sub}</div></div>` +
      `<button class="iconbtn" type="button" data-act="close" aria-label="Close">${icon('x')}</button></header>`;
  }

  // ---------- step 1 ----------
  function showSetup(err = '') {
    st.step = 'setup';
    root.innerHTML = head('Measure a group', '1 of 3: what you shot') + `<div class="mbody">
      <div class="row2">
        <label>Distance (m)<input id="mDist" type="text" inputmode="decimal" value="${st.R}"></label>
        <label>Marker square (mm)<input id="mSide" type="text" inputmode="decimal" value="${st.side}"></label>
      </div>
      <div class="row2">
        <label>Held (marks below centre at ${o.mag}×)<input id="mHeld" type="text" inputmode="decimal" value="${st.held}"></label>
        <label>Turret (clicks up)<input id="mTurret" type="text" inputmode="text" value="${st.turret}"></label>
      </div>
      <p class="sub">Held 0 with the turret on 0 means the crosshair centre was on the bull from the zero. The square is 160 mm unless your print check bar was off.</p>
      <div class="btnrow"><label class="btn primary" style="margin:0">${icon('camera')}Take or choose the photo
        <input id="mFile" type="file" accept="image/*" hidden></label></div>
      <p class="sub" id="mErr" style="color:var(--pass)">${err}</p>
      <p class="sub">Photograph the target square on, in even light, with all four corner markers in the frame and the shots sharp.</p>
    </div>`;
    q('#mFile').addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      readSetup();
      q('#mErr').textContent = 'Loading the photo…';
      try { await loadPhoto(f); showCorners(); } catch (er) { showSetup('That photo could not be opened. Try another.'); }
    });
  }
  function readSetup() {
    const num = id => parseFloat(String(q(id)?.value || '').replace(',', '.'));
    const R = num('#mDist'), s = num('#mSide'), h = num('#mHeld'), t = num('#mTurret');
    if (R > 0) st.R = R; if (s > 20 && s < 400) st.side = s; if (Number.isFinite(h)) st.held = h; if (Number.isFinite(t)) st.turret = Math.round(t);
  }

  async function loadPhoto(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
    }
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
    const s = Math.min(1, 2200 / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * s); c.height = Math.round(h0 * s);
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(src, 0, 0, c.width, c.height);
    st.photo = c;
    st.pix = cx.getImageData(0, 0, c.width, c.height);
    const W = c.width, H = c.height;
    st.corners = [[0.22 * W, 0.22 * H], [0.78 * W, 0.22 * H], [0.78 * W, 0.78 * H], [0.22 * W, 0.78 * H]];
    st.shots = []; st.sel = -1;
  }

  // ---------- step 2 ----------
  function showCorners() {
    st.step = 'corners';
    root.innerHTML = head('Mark the corners', '2 of 3: drag each numbered dot onto the centre of its marker') + `<div class="mbody">
      <div class="mstage" id="mStage"><canvas id="mCanvas"></canvas><div class="loupe" id="mLoupe" hidden><canvas width="264" height="264"></canvas></div></div>
      <p class="sub">1 top left, 2 top right, 3 bottom right, 4 bottom left, as printed. A magnifier shows while you drag.</p>
      <div class="mactions"><div class="btnrow"><button class="btn" type="button" data-act="retake">Retake photo</button>
      <button class="btn primary" type="button" data-act="toShots">Next: tap the shots</button></div></div>
    </div>`;
    const cv = q('#mCanvas');
    cv.width = st.photo.width; cv.height = st.photo.height;
    const draw = () => {
      const g = cv.getContext('2d');
      g.drawImage(st.photo, 0, 0);
      const r = Math.max(cv.width, cv.height) / 55;
      g.lineWidth = r / 5; g.strokeStyle = '#D6C8A9';
      g.beginPath(); st.corners.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke();
      st.corners.forEach((p, i) => {
        g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2); g.fillStyle = 'rgba(52,72,58,.35)'; g.fill();
        g.lineWidth = r / 4; g.strokeStyle = '#F5F3EB'; g.stroke();
        g.beginPath(); g.arc(p[0], p[1], r / 7, 0, Math.PI * 2); g.fillStyle = '#F5F3EB'; g.fill();
        g.font = `800 ${r * 1.2}px 'Libre Franklin', sans-serif`; g.fillStyle = '#F5F3EB';
        g.fillText(String(i + 1), p[0] + r * 1.15, p[1] - r * 1.05);
      });
    };
    draw();
    dragHandles(cv, () => st.corners, (i, p) => { st.corners[i] = p; draw(); }, st.photo);
  }

  // pointer helpers shared by both stages
  function toCanvas(cv, e) {
    const b = cv.getBoundingClientRect();
    return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height, b];
  }
  // src: image to magnify; (sx, sy): point in src pixels; srcPerCss: src pixels per CSS pixel on screen
  function showLoupe(src, sx, sy, srcPerCss, stageW, fingerX, mag, drawExtra) {
    const lp = q('#mLoupe'); if (!lp) return;
    lp.hidden = false;
    lp.style.left = (fingerX > stageW / 2 ? 10 : stageW - 142) + 'px';
    lp.style.top = '10px';
    const lc = lp.querySelector('canvas'), g = lc.getContext('2d');
    const span = 132 * srcPerCss / mag;
    g.imageSmoothingEnabled = true;
    g.fillStyle = '#1C2620'; g.fillRect(0, 0, lc.width, lc.height);
    g.drawImage(src, sx - span / 2, sy - span / 2, span, span, 0, 0, lc.width, lc.height);
    if (drawExtra) drawExtra(g, lc.width / span, sx - span / 2, sy - span / 2);
    g.strokeStyle = '#C3262A'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(lc.width / 2, lc.height / 2 - 18); g.lineTo(lc.width / 2, lc.height / 2 + 18);
    g.moveTo(lc.width / 2 - 18, lc.height / 2); g.lineTo(lc.width / 2 + 18, lc.height / 2); g.stroke();
  }
  function hideLoupe() { const lp = q('#mLoupe'); if (lp) lp.hidden = true; }

  function dragHandles(cv, get, set, src) {
    let active = -1;
    cv.addEventListener('pointerdown', e => {
      const [x, y, b] = toCanvas(cv, e);
      const tol = 44 * cv.width / b.width;
      let best = -1, bd = Infinity;
      get().forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } });
      if (bd <= tol) { active = best; cv.setPointerCapture(e.pointerId); showLoupe(src, x, y, cv.width / b.width, b.width, e.clientX - b.left, 3); e.preventDefault(); }
    });
    cv.addEventListener('pointermove', e => {
      if (active < 0) return;
      const [x, y, b] = toCanvas(cv, e);
      const cx = Math.max(0, Math.min(cv.width, x)), cy = Math.max(0, Math.min(cv.height, y));
      set(active, [cx, cy]);
      showLoupe(src, cx, cy, cv.width / b.width, b.width, e.clientX - b.left, 3);
    });
    const end = () => { active = -1; hideLoupe(); };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }

  // ---------- step 3 ----------
  function straighten() {
    const H = photoToTarget(st.corners, st.side);
    const Hi = H && invert3(H);
    if (!Hi) return false;
    st.H = H;
    st.half = st.side / 2 + PAD;
    st.mmpp = 2 * st.half / N;
    const out = new ImageData(N, N), d = out.data, s = st.pix.data, W = st.pix.width, Hh = st.pix.height;
    for (let j = 0; j < N; j++) {
      const y = st.half - (j + 0.5) * st.mmpp;
      for (let i = 0; i < N; i++) {
        const x = -st.half + (i + 0.5) * st.mmpp;
        const w = Hi[6] * x + Hi[7] * y + Hi[8];
        const u = (Hi[0] * x + Hi[1] * y + Hi[2]) / w, v = (Hi[3] * x + Hi[4] * y + Hi[5]) / w;
        const o = (j * N + i) * 4;
        if (u < 0 || v < 0 || u >= W - 1 || v >= Hh - 1) { d[o] = 28; d[o + 1] = 38; d[o + 2] = 32; d[o + 3] = 255; continue; }
        const u0 = u | 0, v0 = v | 0, fu = u - u0, fv = v - v0;
        const p00 = (v0 * W + u0) * 4, p10 = p00 + 4, p01 = p00 + W * 4, p11 = p01 + 4;
        for (let c = 0; c < 3; c++) {
          d[o + c] = (s[p00 + c] * (1 - fu) + s[p10 + c] * fu) * (1 - fv) + (s[p01 + c] * (1 - fu) + s[p11 + c] * fu) * fv;
        }
        d[o + 3] = 255;
      }
    }
    const c = document.createElement('canvas'); c.width = N; c.height = N;
    c.getContext('2d').putImageData(out, 0, 0);
    st.rect = c;
    return true;
  }

  const mmToPx = (x, y) => [(x + st.half) / st.mmpp, (st.half - y) / st.mmpp];
  const pxToMm = (px, py) => [px * st.mmpp - st.half, st.half - py * st.mmpp];

  function showShots() {
    st.step = 'shots';
    root.innerHTML = head('Tap the shots', '3 of 3: tap each hole, drag to centre it, size it to the hole') + `<div class="mbody">
      <div class="mstage" id="mStage"><canvas id="mCanvas" width="${N}" height="${N}"></canvas><div class="loupe" id="mLoupe" hidden><canvas width="264" height="264"></canvas></div></div>
      <div class="mtools">
        <button class="iconbtn" type="button" data-act="zout" aria-label="Zoom out">${icon('magnifying-glass-minus')}</button>
        <button class="iconbtn" type="button" data-act="zin" aria-label="Zoom in">${icon('magnifying-glass-plus')}</button>
        <label style="margin:0;flex:1">Hole size <b id="mSizeVal">-</b><input id="mSize" type="range" min="3" max="12" step="0.1" value="${st.cal}"></label>
        <button class="iconbtn" type="button" data-act="del" aria-label="Remove the selected shot">${icon('trash')}</button>
      </div>
      <dl class="mstats" id="mStats"></dl>
      <div class="mactions"><p class="sub" id="mMsg" role="status"></p>
        <div class="btnrow"><button class="btn" type="button" data-act="back2">Back</button>
        <button class="btn" type="button" data-act="true">True the speed</button>
        <button class="btn primary" type="button" data-act="save">Save group</button></div></div>
    </div>`;
    const cv = q('#mCanvas');
    const g = cv.getContext('2d');
    const draw = () => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#1C2620'; g.fillRect(0, 0, N, N);
      g.setTransform(st.zoom, 0, 0, st.zoom, st.panX, st.panY);
      g.drawImage(st.rect, 0, 0);
      const lw = 1.6 / st.zoom * (N / (cv.getBoundingClientRect().width || N));
      // marker square and bull lines
      g.strokeStyle = 'rgba(214,200,169,.9)'; g.lineWidth = lw; g.setLineDash([6 / st.zoom, 5 / st.zoom]);
      const [a0, a1] = mmToPx(-st.side / 2, st.side / 2), [b0, b1] = mmToPx(st.side / 2, -st.side / 2);
      g.strokeRect(a0, a1, b0 - a0, b1 - a1);
      g.setLineDash([]);
      const [c0, c1] = mmToPx(0, 0);
      g.strokeStyle = 'rgba(195,38,42,.9)';
      g.beginPath(); g.moveTo(c0 - 12 / st.zoom, c1); g.lineTo(c0 + 12 / st.zoom, c1); g.moveTo(c0, c1 - 12 / st.zoom); g.lineTo(c0, c1 + 12 / st.zoom); g.stroke();
      st.shots.forEach((s, i) => {
        const [px, py] = mmToPx(s.x, s.y), r = s.d / 2 / st.mmpp;
        g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2);
        g.fillStyle = i === st.sel ? 'rgba(214,200,169,.45)' : 'rgba(214,200,169,.25)'; g.fill();
        g.lineWidth = (i === st.sel ? 2.6 : 1.8) * lw / 1.6; g.strokeStyle = i === st.sel ? '#F5F3EB' : '#D6C8A9'; g.stroke();
        g.beginPath(); g.arc(px, py, Math.max(1.2 / st.zoom, r / 8), 0, Math.PI * 2); g.fillStyle = '#F5F3EB'; g.fill();
      });
      const gs = groupStats(st.shots);
      if (gs && gs.n > 1) {
        const [gx, gy] = mmToPx(gs.cx, gs.cy);
        g.strokeStyle = '#F5F3EB'; g.lineWidth = 2 * lw / 1.6;
        g.beginPath(); g.moveTo(gx - 9 / st.zoom, gy - 9 / st.zoom); g.lineTo(gx + 9 / st.zoom, gy + 9 / st.zoom);
        g.moveTo(gx + 9 / st.zoom, gy - 9 / st.zoom); g.lineTo(gx - 9 / st.zoom, gy + 9 / st.zoom); g.stroke();
      }
      stats();
    };
    const view = (cx, cy) => [(cx - st.panX) / st.zoom, (cy - st.panY) / st.zoom];
    const clampPan = () => {
      const min = N - N * st.zoom;
      st.panX = Math.min(0, Math.max(min, st.panX)); st.panY = Math.min(0, Math.max(min, st.panY));
    };
    const zoomAt = (z, cx = N / 2, cy = N / 2) => {
      const [vx, vy] = view(cx, cy);
      st.zoom = Math.max(1, Math.min(8, z));
      st.panX = cx - vx * st.zoom; st.panY = cy - vy * st.zoom; clampPan(); draw();
    };
    const sizeIn = q('#mSize');
    const syncSize = () => {
      const s = st.shots[st.sel];
      sizeIn.disabled = !s;
      q('#mSizeVal').textContent = s ? `${s.d.toFixed(1)} mm` : '-';
      if (s) sizeIn.value = s.d;
    };
    sizeIn.addEventListener('input', () => { const s = st.shots[st.sel]; if (s) { s.d = parseFloat(sizeIn.value); syncSize(); draw(); } });

    // pointers: a tap adds a shot (or selects one when it lands inside its circle), a press and drag near a shot moves it
    // (keeping the grab offset, so it does not jump under the finger), a drag elsewhere pans, two fingers zoom.
    const ptrs = new Map();
    let mode = null, start = null, pinch = null;
    const loupeExtra = (gl, k, ox, oy) => {
      st.shots.forEach((s, i) => {
        const [px, py] = mmToPx(s.x, s.y);
        gl.beginPath(); gl.arc((px - ox) * k, (py - oy) * k, s.d / 2 / st.mmpp * k, 0, Math.PI * 2);
        gl.lineWidth = 2; gl.strokeStyle = i === st.sel ? '#F5F3EB' : '#D6C8A9'; gl.stroke();
      });
    };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) {
        const [p1, p2] = [...ptrs.values()];
        pinch = { d: Math.hypot(p1[0] - p2[0], p1[1] - p2[1]), z: st.zoom };
        mode = 'pinch'; hideLoupe(); return;
      }
      const [x, y, b] = toCanvas(cv, e);
      const [vx, vy] = view(x, y);
      const [mx, my] = pxToMm(vx, vy);
      const grabMm = 18 * (N / b.width) / st.zoom * st.mmpp;   // 18 screen px: easy to grab with a finger
      let cand = -1, cd = Infinity, inside = -1, id = Infinity;
      st.shots.forEach((s, i) => {
        const d = Math.hypot(s.x - mx, s.y - my);
        if (d <= Math.max(s.d / 2, grabMm) && d < cd) { cd = d; cand = i; }
        if (d <= s.d / 2 && d < id) { id = d; inside = i; }
      });
      start = { x: e.clientX, y: e.clientY, panX: st.panX, panY: st.panY, mx, my, cand, inside,
        offX: cand >= 0 ? st.shots[cand].x - mx : 0, offY: cand >= 0 ? st.shots[cand].y - my : 0 };
      mode = 'press';
    });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (mode === 'pinch' && ptrs.size === 2) {
        const [p1, p2] = [...ptrs.values()];
        const d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]);
        const b = cv.getBoundingClientRect();
        const cx = ((p1[0] + p2[0]) / 2 - b.left) * N / b.width, cy = ((p1[1] + p2[1]) / 2 - b.top) * N / b.height;
        zoomAt(pinch.z * d / pinch.d, cx, cy); return;
      }
      const [x, y, b] = toCanvas(cv, e);
      if (mode === 'press' && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
        if (start.cand >= 0) { mode = 'drag'; st.sel = start.cand; syncSize(); }
        else mode = st.zoom > 1 ? 'pan' : 'none';
      }
      if (mode === 'drag') {
        const [vx, vy] = view(x, y); const [mx, my] = pxToMm(vx, vy);
        const s = st.shots[st.sel]; s.x = mx + start.offX; s.y = my + start.offY; draw();
        const [sx, sy] = mmToPx(s.x, s.y);
        showLoupe(st.rect, sx, sy, N / b.width / st.zoom, b.width, e.clientX - b.left, 2.5, loupeExtra);
      } else if (mode === 'pan') {
        const k = N / b.width;
        st.panX = start.panX + (e.clientX - start.x) * k; st.panY = start.panY + (e.clientY - start.y) * k; clampPan(); draw();
      }
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      if (mode === 'press') {
        if (start.inside >= 0) st.sel = start.inside;
        else { st.shots.push({ x: start.mx, y: start.my, d: st.cal }); st.sel = st.shots.length - 1; }
        syncSize(); draw();
      }
      if (ptrs.size === 0) { mode = null; hideLoupe(); }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    st.ui = {
      zin: () => zoomAt(st.zoom * 1.6),
      zout: () => zoomAt(st.zoom / 1.6),
      del: () => { if (st.sel >= 0) { st.shots.splice(st.sel, 1); st.sel = st.shots.length - 1; syncSize(); draw(); } }
    };
    syncSize(); draw();
  }

  function stats() {
    const el = q('#mStats'); if (!el) return;
    const gs = groupStats(st.shots);
    if (!gs) { el.innerHTML = '<div><dt>Shots</dt><dd>0 <small>tap each hole</small></dd></div>'; return; }
    const mr = v => v / st.R; // mm at R metres to mrad
    const centre = gs.n ? `${fx(Math.abs(gs.cy), 0)} mm ${gs.cy >= 0 ? 'high' : 'low'}, ${fx(Math.abs(gs.cx), 0)} mm ${gs.cx >= 0 ? 'right' : 'left'}` : '-';
    el.innerHTML =
      `<div><dt>Shots</dt><dd>${gs.n}</dd></div>` +
      `<div><dt>Group size, centre to centre</dt><dd>${fx(gs.es, 1)} mm <small>${fx(mr(gs.es), 2)} mrad, ${fx(mr(gs.es) * MOA_PER_MRAD, 1)} MOA</small></dd></div>` +
      `<div><dt>Mean radius</dt><dd>${fx(gs.mr, 1)} mm</dd></div>` +
      `<div><dt>Spread, 1 sigma</dt><dd>${gs.n > 1 ? fx(mr(gs.sigma), 3) : '-'} <small>mrad</small></dd></div>` +
      `<div style="grid-column:1/-1"><dt>Group centre from the bull</dt><dd>${centre}</dd></div>`;
  }

  root.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if ((act === 'zin' || act === 'zout' || act === 'del') && st.step === 'shots' && st.ui) st.ui[act]();
    else if (act === 'close') close();
    else if (act === 'retake') showSetup();
    else if (act === 'back2') showCorners();
    else if (act === 'toShots') {
      const m = q('.mbody .sub');
      if (m) m.textContent = 'Straightening the target…';
      setTimeout(() => { if (straighten()) showShots(); else showCorners(); }, 30);
    } else if (act === 'save' || act === 'true') {
      const gs = groupStats(st.shots);
      const msg = q('#mMsg');
      if (!gs || gs.n < 3) { msg.textContent = 'Tap at least 3 shots first.'; return; }
      const g = { when: Date.now(), R: st.R, n: gs.n, esMm: gs.es, mrMm: gs.mr, sigmaMm: gs.sigma, sigmaMrad: gs.sigma / st.R, cxMm: gs.cx, cyMm: gs.cy, held: st.held, turret: st.turret };
      if (act === 'save') { o.onSave && o.onSave(g); close(); }
      else { o.onTrue && o.onTrue(g); close(); }
    }
  });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && document.body.contains(root)) { close(); document.removeEventListener('keydown', esc); } });
  showSetup();
  return { close };
}
