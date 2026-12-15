import * as B from './ballistics.js';
import { SCOPES, PROJECTILES, QUARRY, DEFAULT_PROFILE, CHART_DEFAULT } from './data.js';
import { reticleSVG, describeVertical, describeHorizontal } from './reticle.js';

const VERSION = '1.2.0';
// Inside the Android app (APK) the page runs in a WebView that exposes this bridge.
const APP = (typeof window !== 'undefined' && window.AndroidHost) ? window.AndroidHost : null;
const KEY = 'holdover.v1';
const $ = id => document.getElementById(id);
const num = v => { const n = parseFloat(String(v ?? '').trim().replace(',', '.').replace('−', '-')); return Number.isFinite(n) ? n : NaN; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (n, d = 1) => Number.isFinite(n) ? (Math.abs(n) < 0.5 * 10 ** -d ? (0).toFixed(d) : n.toFixed(d)) : '–';
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = o => JSON.parse(JSON.stringify(o));

// ---------------- state ----------------
function defaultState() {
  const p = { ...clone(DEFAULT_PROFILE), id: uid() };
  return {
    v: 1, profiles: [p], activeId: p.id, myProjectiles: [],
    cond: { tC: 20, rh: 40, pMode: 'alt', pPa: 101325, seaPa: 101325, altM: 0, source: 'manual', fetchedAt: null,
            windSpeed: 0, windClock: 3, angleDeg: 0, wx: null, shootDir: null },
    range: 30, chart: { ...CHART_DEFAULT }, units: { v: 'ms', e: 'J', wind: 'ms' },
    theme: 'auto', tvMode: 'v', zoom: false
  };
}
function migrate(s) {
  const d = defaultState();
  const out = { ...d, ...s, cond: { ...d.cond, ...(s.cond || {}) }, chart: { ...d.chart, ...(s.chart || {}) }, units: { ...d.units, ...(s.units || {}) } };
  if (!Array.isArray(out.profiles) || !out.profiles.length) { out.profiles = d.profiles; out.activeId = d.activeId; }
  out.profiles = out.profiles.map(p => ({ ...clone(DEFAULT_PROFILE), ...p, subtension: p.subtension || {} }));
  if (!Array.isArray(out.myProjectiles)) out.myProjectiles = [];
  if (!out.profiles.find(p => p.id === out.activeId)) out.activeId = out.profiles[0].id;
  return out;
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { /* private mode */ }
  return defaultState();
}
let S = load();
let saveTimer;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }, 120); }

const P = () => S.profiles.find(p => p.id === S.activeId) || S.profiles[0];
const allProjectiles = () => [...S.myProjectiles, ...PROJECTILES];
const projOf = p => allProjectiles().find(x => x.id === p.projectileId) || PROJECTILES[0];
function scopeOf(p) {
  const sc = SCOPES.find(s => s.id === p.scopeId) || SCOPES[0];
  const cal = num(p.calMag);
  return { ...sc, calMag: Number.isFinite(cal) && cal > 0 ? cal : sc.calMag, unitMrad: 1 };
}
function quarryOf(p) { return QUARRY.find(q => q.id === p.quarryId); }
function minJ(p) { const v = num(p.minJ); if (Number.isFinite(v) && v > 0) return v; const q = quarryOf(p); return q ? B.ftlbToJ(q.ftlb) : B.ftlbToJ(10); }
function mpm(p, mag) { const meas = p.subtension && num(p.subtension[String(mag)]); return B.mradPerMark(scopeOf(p), mag, Number.isFinite(meas) ? meas : null); }
function measuredAt(p, mag) { return p.subtension && Number.isFinite(num(p.subtension[String(mag)])); }

function atmoNow() {
  const c = S.cond;
  let pPa;
  if (c.pMode === 'station') pPa = c.pPa;
  else if (c.pMode === 'sea') pPa = B.stationPressure(num(c.altM) || 0, c.seaPa);
  else pPa = B.stationPressure(num(c.altM) || 0);
  return { tC: c.tC, pPa, rh: c.rh };
}
function condProblem() {
  const a = atmoNow();
  if (!Number.isFinite(a.tC) || a.tC < -40 || a.tC > 60) return 'Temperature looks wrong';
  if (!Number.isFinite(a.pPa) || a.pPa < 50000 || a.pPa > 110000) return 'Pressure looks wrong';
  if (!Number.isFinite(a.rh) || a.rh < 0 || a.rh > 100) return 'Humidity must be 0–100 %';
  return null;
}
function cfgFor(p, extra = {}) {
  const pr = projOf(p);
  return {
    v0: p.v0, bc: pr.bc, model: pr.model, custom: pr.table, weightGr: pr.gr,
    sightHeight: p.sightHeightCm / 100, zeroRange: p.zeroM, atmo: atmoNow(),
    zeroAtmo: p.zeroAtmo && Number.isFinite(p.zeroAtmo.tC) && Number.isFinite(p.zeroAtmo.pPa) ? { tC: p.zeroAtmo.tC, pPa: p.zeroAtmo.pPa, rh: p.zeroAtmo.rh || 0 } : null,
    windSpeed: S.cond.windSpeed || 0, windClock: S.cond.windClock, angleDeg: S.cond.angleDeg || 0, ...extra
  };
}
function setupProblem(p) {
  if (!(p.v0 > 20 && p.v0 < 600)) return 'Muzzle speed looks wrong (Setup → Rifle)';
  if (!(p.sightHeightCm >= 0 && p.sightHeightCm < 20)) return 'Scope height looks wrong (Setup → Scope)';
  if (!(p.zeroM >= 2 && p.zeroM < 300)) return 'Zero distance looks wrong (Setup → Scope)';
  const pr = projOf(p);
  if (!(pr.bc > 0) || !(pr.gr > 0)) return 'Projectile needs a weight and BC (Setup)';
  return null;
}
const eStr = j => S.units.e === 'ftlb' ? `${fx(B.jToFtlb(j), 1)} ft-lb` : `${fx(j, 1)} J`;
const eAlt = j => S.units.e === 'ftlb' ? `${fx(j, 1)} J` : `${fx(B.jToFtlb(j), 1)} ft-lb`;
const vStr = v => S.units.v === 'fps' ? `${fx(B.msToFps(v), 0)} fps` : `${fx(v, 0)} m/s`;
const clockName = c => `${c === 0 ? 12 : c} o'clock`;
function crossFraction(c) { const s = Math.abs(Math.sin(c * Math.PI / 6)); return s > 0.99 ? 'full value' : s > 0.8 ? '0.87 value' : s > 0.4 ? 'half value' : 'no crosswind'; }

// energy limit: furthest range where energy stays above the minimum
function energyLimit(p) {
  const ranges = []; for (let r = 5; r <= 400; r += 5) ranges.push(r);
  try {
    const { rows } = B.solve(cfgFor(p, { windSpeed: 0 }), ranges);
    const lim = minJ(p);
    let last = 0;
    for (const r of rows) { if (!r.reached || r.energyJ < lim) break; last = r.range; }
    if (last >= 400) return { range: Infinity };
    // refine within the 5 m step
    const fine = []; for (let r = last; r <= last + 5; r += 0.5) fine.push(r);
    const fr = B.solve(cfgFor(p, { windSpeed: 0 }), fine.filter(x => x > 0)).rows;
    for (const r of fr) { if (!r.reached || r.energyJ < lim) break; last = r.range; }
    return { range: last };
  } catch (e) { return { range: NaN }; }
}

// ---------------- theme & tabs ----------------
function applyTheme() {
  const t = S.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || t === 'night' || (t === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const bar = t === 'night' ? '#000000' : dark ? '#0e1511' : '#f3f2ec';
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', bar);
  if (APP && APP.setBars) { try { APP.setBars(bar, !dark); } catch (e) { /* old app */ } }
}
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onScheme = () => { if (S.theme === 'auto') applyTheme(); };
  if (mq.addEventListener) mq.addEventListener('change', onScheme); else if (mq.addListener) mq.addListener(onScheme);
}
const VIEWS = ['shoot', 'chart', 'weather', 'setup', 'check'];
let tab = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shoot';
// Tabs go into the browser history so the Android back button steps back through them.
function showTab(t, push = true) {
  tab = t;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'v-' + t));
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  if (push && location.hash !== '#' + t) history.pushState({ tab: t }, '', '#' + t);
  render();
  window.scrollTo({ top: 0 });
}
window.addEventListener('popstate', () => { const t = location.hash.slice(1); showTab(VIEWS.includes(t) ? t : 'shoot', false); });

// ---------------- install (Android Chrome prompt, iPhone instructions) ----------------
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => !!APP || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installHowTo = () => IS_ANDROID ? 'in Chrome tap ⋮ (top right) → Install app (or Add to Home screen)'
  : IS_IOS ? 'in Safari tap Share → Add to Home Screen' : "use your browser's Install or Add to Home Screen option";
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstallBar(); });
window.addEventListener('appinstalled', () => { installEvt = null; renderInstallBar(); });
function renderInstallBar() {
  const bar = $('installBar');
  if (!bar) return;
  if (isStandalone() || S.installDismissed || location.protocol !== 'https:') { bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = installEvt
    ? `<b>Install Holdover on this phone</b> so it opens with no signal.<div class="btnrow"><button class="btn primary" type="button" id="installBtn">Install</button><button class="btn" type="button" id="installLater">Not now</button></div>`
    : `<b>Put Holdover on your home screen</b> so it opens with no signal: ${installHowTo()}.<div class="btnrow"><button class="btn" type="button" id="installLater">Got it</button></div>`;
}
async function doInstall() {
  if (!installEvt) return;
  installEvt.prompt();
  try { await installEvt.userChoice; } catch (e) { /* ignore */ }
  installEvt = null; renderInstallBar();
}

// ---------------- header ----------------
function renderHeader() {
  const p = P();
  $('profileName').textContent = p.name || 'Profile';
  $('magVal').textContent = fx(p.mag, p.mag % 1 ? 1 : 0);
}
function magList(p) {
  const sc = scopeOf(p); const out = [];
  for (let m = sc.min; m <= sc.max + 1e-9; m += 1) out.push(m);
  return out;
}
function stepMag(dir) {
  const p = P(); const sc = scopeOf(p);
  let m = Math.round(p.mag) + dir;
  p.mag = Math.max(sc.min, Math.min(sc.max, m));
  save(); render();
}

// ---------------- shoot ----------------
function condText() {
  const c = S.cond, a = atmoNow();
  const parts = [];
  parts.push(`<b>${fx(c.tC, 0)} °C</b>`, `<b>${fx(a.pPa / 100, 0)} hPa</b>`, `${fx(c.rh, 0)} %`);
  const ws = c.windSpeed || 0;
  parts.push(ws > 0 ? `wind <b>${windDisp(ws)}</b> from ${clockName(c.windClock)}` : 'no wind');
  const ang = c.angleDeg || 0;
  if (Math.abs(ang) >= 0.5) parts.push(`${ang > 0 ? 'uphill' : 'downhill'} <b>${fx(Math.abs(ang), 0)}°</b>`);
  let src = { weather: 'weather', edited: 'edited weather', gps: 'GPS altitude' }[c.source] || 'manual';
  if (c.fetchedAt && c.source !== 'manual') {
    const age = (Date.now() - c.fetchedAt) / 3600000;
    const t = new Date(c.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    src += ` ${t}`;
    if (age > 3) src = `<span class="warnc">${src} (old)</span>`;
  }
  parts.push(src);
  return parts.join(' · ');
}
function windDisp(ms) {
  const u = S.units.wind;
  if (u === 'kmh') return `${fx(ms * 3.6, 0)} km/h`;
  if (u === 'mph') return `${fx(ms * 2.23694, 0)} mph`;
  return `${fx(ms, 1)} m/s`;
}

function renderQuick() {
  const q = [10, 15, 20, 25, 30, 40, 50, 60];
  $('quick').innerHTML = q.map(r => `<button type="button" data-r="${r}" class="${Math.abs(S.range - r) < 0.01 ? 'on' : ''}">${r}</button>`).join('');
}

function renderShoot() {
  renderHeader();
  $('condStrip').innerHTML = condText();
  $('rangeNum').textContent = fx(S.range, S.range % 1 ? 1 : 0);
  $('rangeSlider').value = Math.max(3, Math.min(100, Math.round(S.range)));
  renderQuick();
  const out = $('result');
  const p = P();
  const prob = setupProblem(p) || condProblem();
  if (prob) { out.innerHTML = `<div class="banner warn">${esc(prob)}</div>`; return; }
  const R = S.range;
  if (!(R > 0.5 && R <= 400)) { out.innerHTML = `<div class="banner warn">Enter a distance between 1 and 400 m.</div>`; return; }
  let sol, r;
  try { sol = B.solve(cfgFor(p), [R]); r = sol.rows[0]; } catch (e) { out.innerHTML = `<div class="banner warn">${esc(e.message)}</div>`; return; }
  if (!r.reached) { out.innerHTML = `<div class="banner warn">The projectile does not reach ${fx(R, 0)} m.</div>`; return; }
  const sc = scopeOf(p);
  const m = mpm(p, p.mag);
  const vMarks = r.holdMrad / m;           // + : target sits below centre (hold over)
  const hMarks = r.windMrad / m;           // + : hold right, so the target sits LEFT of centre
  const dv = Math.abs(vMarks) < 0.15 ? { main: 'Centre crosshair', hint: '' } : describeVertical(vMarks);
  const dh = describeHorizontal(hMarks);
  const holdCm = r.holdCm, drift = r.driftCm;
  const cmLine = Math.abs(holdCm) < 0.05 ? 'Aim <b>dead on</b>' : `Aim <b>${fx(Math.abs(holdCm), 1)} cm ${holdCm > 0 ? 'high' : 'low'}</b>`;
  let windLine = '';
  if (Math.abs(drift) >= 0.05) {
    windLine = `<div class="windline">Wind: <b>${dh.main}</b> · it drifts ${fx(Math.abs(drift), 1)} cm ${drift < 0 ? 'left' : 'right'}, so aim <b>${fx(Math.abs(drift), 1)} cm ${drift < 0 ? 'right' : 'left'}</b></div>`;
  }
  const clicksUp = r.holdMrad / sc.clickMrad, clicksR = r.windMrad / sc.clickMrad;
  const lim = minJ(p);
  const q = quarryOf(p);
  const limit = energyLimit(p);
  const unit = sc.ffp ? 'mrad (FFP)' : `at ${fx(p.mag, 0)}×`;
  const meas = measuredAt(p, p.mag) ? 'measured' : (sc.ffp || Math.abs(p.mag - sc.calMag) < 0.01 ? 'Hawke spec' : 'nominal');
  const dead = dv.main === 'Centre crosshair';
  let html = `<div class="holdhead"><div><div class="holdlbl">${dead ? 'Dead on' : vMarks > 0 ? 'Hold over' : 'Hold under'}</div>` +
    `<div class="holdbig">${dead ? 'Centre' : `${fx(Math.abs(vMarks), 1)} ${Math.abs(vMarks) > 0.95 && Math.abs(vMarks) < 1.05 ? 'mark' : 'marks'}`}</div>` +
    `<div class="holdhint">${esc(dead ? 'Centre crosshair on the target' : dv.hint)}</div></div></div>`;
  html += `<div class="holdcm">${cmLine}</div><div class="holdmr">${fx(Math.abs(r.holdMrad), 2)} mrad · 1 mark = ${fx(m, 3)} mrad ${esc(unit)} (${meas})</div>`;
  html += windLine;
  html += `<div class="reticle" id="reticleBox">${reticleSVG({ aimX: -hMarks, aimY: vMarks, zoom: S.zoom })}</div>`;
  html += `<button class="zoombtn" id="zoomBtn" type="button">${S.zoom ? 'Show the whole reticle' : 'Zoom in on the centre'}</button>`;
  html += `<div class="stats">` +
    `<div class="stat"><div class="k">Energy at target</div><div class="v">${eStr(r.energyJ)} <small>${eAlt(r.energyJ)}</small></div></div>` +
    `<div class="stat"><div class="k">Speed at target</div><div class="v">${vStr(r.v)} <small>${fx(r.tof * 1000, 0)} ms flight</small></div></div>` +
    `<div class="stat"><div class="k">Or dial (${sc.clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA'} clicks)</div><div class="v">${fx(Math.abs(clicksUp), 0)} ${clicksUp >= 0 ? 'up' : 'down'}${Math.abs(clicksR) >= 0.5 ? ` · ${fx(Math.abs(clicksR), 0)} ${clicksR > 0 ? 'R' : 'L'}` : ''}</div></div>` +
    `<div class="stat"><div class="k">Wind error ±1 m/s</div><div class="v">±${fx(Math.abs(windPer1(p, R)), 1)} <small>cm here</small></div></div>` +
    `</div>`;
  if (r.energyJ < lim) {
    html += `<div class="banner warn"><b>Too little energy for a humane kill</b> on ${esc(q ? q.name.toLowerCase() : 'this quarry')}: ${eStr(r.energyJ)} here, needs ${eStr(lim)}. ${Number.isFinite(limit.range) ? `Stay inside ${fx(limit.range, 0)} m.` : ''}</div>`;
  } else if (Number.isFinite(limit.range) && limit.range - R < 10) {
    html += `<div class="banner info">Energy limit for ${esc(q ? q.name.toLowerCase() : 'this quarry')} is ${fx(limit.range, 0)} m.</div>`;
  }
  if (Math.abs(vMarks) > 10.2) {
    const fit = magList(p).filter(mg => Math.abs(r.holdMrad / mpm(p, mg)) <= 10);
    html += `<div class="banner warn"><b>Off the reticle at ${fx(p.mag, 0)}×.</b> ${fit.length ? `Turn down to ${fit[fit.length - 1]}× or lower, ` : ''}or dial ${fx(Math.abs(clicksUp), 0)} clicks up.</div>`;
  }
  const mags = [...new Set([sc.min, 8, 10, 12, 16, 20, sc.max].filter(x => x >= sc.min && x <= sc.max))].sort((a, b) => a - b);
  if (!sc.ffp && sc.min !== sc.max) {
    html += `<div class="magrow">Hold at other powers: ${mags.map(mg => `<span class="${Math.abs(mg - p.mag) < 0.01 ? 'cur' : ''}">${mg}× ${fx(r.holdMrad / mpm(p, mg), 1)}</span>`).join('')}</div>`;
  }
  const c0 = S.cond;
  if (c0.source === 'manual' && c0.pMode === 'alt' && !(num(c0.altM) > 0)) {
    html = `<div class="banner warn"><b>Using sea-level air.</b> Get today's weather, or enter your altitude: at 1,400 m the air is about 15 % thinner, which changes long holds.<br><button class="btn" type="button" data-go="weather">Weather and altitude</button></div>` + html;
  }
  const notes = [];
  if (!p.speedTrued) notes.push(`Speed ${vStr(p.v0)} is an <b>estimate</b>: past about 30 m the holds can be several cm out until you true it on paper.`);
  if (!p.scopeHeightMeasured) notes.push(`Scope height ${fx(p.sightHeightCm, 1)} cm is a <b>guess</b>: measure it (it sets most of the hold inside 20 m).`);
  if (notes.length) html += `<div class="banner info">${notes.join('<br>')}<br><button class="btn" type="button" data-go="check">How to check on paper</button></div>`;
  out.innerHTML = html;
}
function windPer1(p, R) {
  try { return B.solveOne(cfgFor(p, { windSpeed: 1, windClock: 3 }), R).driftCm; } catch (e) { return NaN; }
}

// ---------------- chart ----------------
const MARK_ROWS = [[-1, '1st dot above centre'], [0, 'Centre crosshair'], [0.5, '½ bar'], [1, '1st dot'], [1.5, '1½ bar'], [2, '2nd dot'], [2.5, '2½ bar'], [3, '3rd dot'],
  [3.5, '3½ bar'], [4, '4th dot'], [4.5, '4½ bar'], [5, 'Top of lower post'], [6, 'Post line 6'], [7, 'Post line 7'], [8, 'Post line 8'], [9, 'Post line 9'], [10, 'End of post']];
function renderChart() {
  renderHeader();
  const p = P(); const c = S.chart;
  $('chFrom').value = c.from; $('chTo').value = c.to; $('chStep').value = c.step;
  const prob = setupProblem(p) || condProblem();
  if (prob) { $('chartTable').innerHTML = `<tr><td>${esc(prob)}</td></tr>`; return; }
  const ranges = [];
  const from = Math.max(1, num(c.from) || 10), to = Math.min(400, num(c.to) || 60), step = Math.max(0.5, num(c.step) || 5);
  for (let r = from; r <= to + 1e-9 && ranges.length < 200; r += step) ranges.push(Math.round(r * 100) / 100);
  const m = mpm(p, p.mag), lim = minJ(p);
  const pr = projOf(p), sc = scopeOf(p);
  let rows;
  try { rows = B.solve(cfgFor(p), ranges).rows; } catch (e) { $('chartTable').innerHTML = `<tr><td>${esc(e.message)}</td></tr>`; return; }
  const ws = S.cond.windSpeed || 0;
  $('chartSub').innerHTML = `${esc(p.name)} · ${esc(pr.name)} · ${vStr(p.v0)} · zero ${fx(p.zeroM, 0)} m · scope ${fx(p.sightHeightCm, 1)} cm · <b>${fx(p.mag, 0)}×</b> (1 mark = ${fx(m, 3)} mrad) · ${condText()}`;
  const showW = ws > 0;
  let h = `<thead><tr><th>m</th><th>Hold</th><th>cm</th>${showW ? '<th>Wind</th><th>cm</th>' : ''}<th>${S.units.v === 'fps' ? 'fps' : 'm/s'}</th><th>${S.units.e === 'ftlb' ? 'ft-lb' : 'J'}</th></tr></thead><tbody>`;
  for (const r of rows) {
    if (!r.reached) { h += `<tr><td>${fx(r.range, 0)}</td><td colspan="${showW ? 6 : 4}">not reached</td></tr>`; continue; }
    const vm = r.holdMrad / m, wm = r.windMrad / m;
    const cls = [r.energyJ < lim ? 'low' : '', Math.abs(r.range - S.range) < 0.01 ? 'cur' : ''].join(' ').trim();
    h += `<tr class="${cls}"><td>${fx(r.range, r.range % 1 ? 1 : 0)}</td><td class="big">${Math.abs(vm) < 0.05 ? '0' : (vm > 0 ? '↓' : '↑') + fx(Math.abs(vm), 1)}</td>` +
      `<td>${Math.abs(r.holdCm) < 0.05 ? '0' : (r.holdCm > 0 ? '+' : '−') + fx(Math.abs(r.holdCm), 1)}</td>` +
      (showW ? `<td>${Math.abs(wm) < 0.05 ? '0' : (wm > 0 ? '←' : '→') + fx(Math.abs(wm), 1)}</td>` +
      `<td>${Math.abs(r.driftCm) < 0.05 ? '0' : fx(Math.abs(r.driftCm), 1) + (r.driftCm < 0 ? 'L' : 'R')}</td>` : '') +
      `<td>${S.units.v === 'fps' ? fx(B.msToFps(r.v), 0) : fx(r.v, 0)}</td><td>${S.units.e === 'ftlb' ? fx(B.jToFtlb(r.energyJ), 1) : fx(r.energyJ, 1)}</td></tr>`;
  }
  h += '</tbody>';
  $('chartTable').innerHTML = h;
  // where each mark is on
  try {
    const limit = energyLimit(p);
    const hits = B.rangesForHolds(cfgFor(p, { windSpeed: 0 }), MARK_ROWS.map(([mk]) => mk * m), Math.min(160, Math.max(100, to)), 0.1);
    $('marksSub').innerHTML = `At ${fx(p.mag, 0)}×, no wind, today's weather. Energy limit for ${esc((quarryOf(p) || { name: 'your quarry' }).name.toLowerCase())}: <b>${Number.isFinite(limit.range) ? fx(limit.range, 0) + ' m' : 'beyond 400 m'}</b> (distances past it are marked ⚠).`;
    let t = '<thead><tr><th>Reticle point</th><th>On at</th></tr></thead><tbody>';
    MARK_ROWS.forEach(([mk, name], i) => {
      const hs = hits[i];
      if (!hs.length && mk < 0) return;
      t += `<tr><td>${esc(name)}</td><td>${hs.length ? hs.map(x => `${fx(x.range, 0)} m${Number.isFinite(limit.range) && x.range > limit.range ? ' ⚠' : ''}`).join(' and ') : '—'}</td></tr>`;
    });
    $('marksTable').innerHTML = t + '</tbody>';
  } catch (e) { $('marksTable').innerHTML = ''; }
}

// ---------------- weather ----------------
function renderWeather() {
  renderHeader();
  const c = S.cond;
  setVal('tC', fx(c.tC, 1)); setVal('rh', fx(c.rh, 0));
  document.querySelectorAll('[data-pmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pmode === c.pMode)));
  const showP = c.pMode !== 'alt', showAlt = c.pMode !== 'station';
  $('pLbl').hidden = !showP; $('altLbl').hidden = !showAlt;
  $('pLbl').firstChild.textContent = c.pMode === 'sea' ? 'Sea-level pressure (hPa)' : 'Station pressure (hPa)';
  setVal('pIn', fx((c.pMode === 'sea' ? c.seaPa : c.pPa) / 100, 1)); setVal('altIn', fx(num(c.altM), 0));
  const a = atmoNow();
  const prob = condProblem();
  $('densityNote').innerHTML = prob ? `<span class="warnc">${esc(prob)}</span>` :
    `Air density ${fx(B.airDensity(a), 3)} kg/m³ (${fx(B.airDensity(a) / 1.225 * 100, 0)} % of sea-level standard) · pressure used ${fx(a.pPa / 100, 1)} hPa · speed of sound ${fx(B.speedOfSound(a.tC), 0)} m/s.`;
  setVal('windSpd', fx(S.units.wind === 'kmh' ? c.windSpeed * 3.6 : S.units.wind === 'mph' ? c.windSpeed * 2.23694 : c.windSpeed, 1));
  $('windUnit').value = S.units.wind;
  renderClock();
  setVal('angle', fx(c.angleDeg || 0, 0));
  renderWxWind();
  if (c.fetchedAt && c.source === 'weather' && !$('wxStatus').dataset.busy) {
    $('wxStatus').textContent = `Weather from Open-Meteo, ${new Date(c.fetchedAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}${c.wx && Number.isFinite(c.wx.elev) ? `, ground ${fx(c.wx.elev, 0)} m above sea level` : ''}. Values below are station (actual) pressure.`;
  }
}
function setVal(id, v) { const el = $(id); if (document.activeElement !== el) el.value = v; }
function renderClock() {
  const box = $('clock'); const c = S.cond.windClock % 12;
  let h = '';
  for (let k = 1; k <= 12; k++) {
    const ang = (k % 12) * Math.PI / 6, rad = 104;
    const x = 130 + rad * Math.sin(ang), y = 130 - rad * Math.cos(ang);
    h += `<button type="button" role="radio" data-clock="${k % 12}" aria-checked="${(k % 12) === c}" style="left:${x}px;top:${y}px" aria-label="Wind from ${k} o'clock">${k}</button>`;
  }
  const ang = c * 30;
  h += `<svg class="arrow" viewBox="0 0 260 260" aria-hidden="true"><g transform="rotate(${ang} 130 130)"><line x1="130" y1="50" x2="130" y2="70" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/><path d="M130 84 l-9 -15 h18 z" fill="var(--accent)"/></g></svg>`;
  h += `<div class="ctr">from<b>${clockName(c)}</b>${crossFraction(c)}</div>`;
  box.innerHTML = h;
}
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function renderWxWind() {
  const wx = S.cond.wx;
  const el = $('wxWind');
  if (!wx || !Number.isFinite(wx.windSpeed)) { el.innerHTML = 'Get the weather to see the forecast wind. Wind in the open at shoulder height is usually lower than the 10 m figure.'; return; }
  const from = wx.windFromDeg, dirName = DIRS[Math.round(from / 45) % 8];
  let html = `Weather: <b>${windDisp(wx.windSpeed)}</b> from <b>${dirName}</b> (${fx(from, 0)}°), gusts ${windDisp(wx.gust || 0)}, measured 10 m up. ` +
    `<button class="btn" type="button" id="useWxWind">Use ${windDisp(wx.windSpeed)}</button>` +
    `<label>I'm shooting towards<select id="shootDir"><option value="">choose…</option>${DIRS.map((d, i) => `<option value="${i * 45}" ${S.cond.shootDir === i * 45 ? 'selected' : ''}>${d}</option>`).join('')}</select></label>`;
  el.innerHTML = html;
}

async function getPosition(opts) {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) { rej(new Error('This browser has no location access')); return; }
    navigator.geolocation.getCurrentPosition(res, rej, opts);
  });
}
async function fetchWeather() {
  const st = $('wxStatus'); st.dataset.busy = '1';
  st.textContent = 'Finding your location…';
  try {
    const pos = await getPosition({ enableHighAccuracy: false, timeout: 20000, maximumAge: 10 * 60000 });
    const lat = pos.coords.latitude.toFixed(2), lon = pos.coords.longitude.toFixed(2);
    st.textContent = 'Downloading the current weather…';
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,surface_pressure,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=ms&timezone=auto`;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
    const resp = await fetch(url, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(tm);
    if (!resp.ok) throw new Error('Weather service error ' + resp.status);
    const j = await resp.json();
    const cu = j.current || {};
    if (!Number.isFinite(cu.surface_pressure)) throw new Error('No pressure in the weather data');
    Object.assign(S.cond, {
      tC: cu.temperature_2m, rh: cu.relative_humidity_2m, pMode: 'station', pPa: cu.surface_pressure * 100,
      seaPa: Number.isFinite(cu.pressure_msl) ? cu.pressure_msl * 100 : S.cond.seaPa, altM: Number.isFinite(j.elevation) ? j.elevation : S.cond.altM,
      source: 'weather', fetchedAt: Date.now(),
      wx: { windSpeed: cu.wind_speed_10m, windFromDeg: cu.wind_direction_10m, gust: cu.wind_gusts_10m, elev: j.elevation }
    });
    save();
    delete st.dataset.busy;
    st.textContent = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}: ${fx(cu.temperature_2m, 1)} °C, station pressure ${fx(cu.surface_pressure, 1)} hPa, humidity ${fx(cu.relative_humidity_2m, 0)} %. Weather data: Open-Meteo.`;
    render();
  } catch (e) {
    delete st.dataset.busy;
    st.textContent = (e && e.code === 1) ? "Location permission was refused. Allow location for this app (or your browser) in the phone's settings, or type the values in." :
      `No weather (${e.message || 'offline'}). Use "No signal: GPS altitude", or type the values in.`;
  }
}
async function gpsAltitude() {
  const st = $('wxStatus'); st.dataset.busy = '1';
  st.textContent = 'Reading GPS altitude (works without signal, needs open sky)…';
  try {
    const pos = await getPosition({ enableHighAccuracy: true, timeout: 30000, maximumAge: 0 });
    const alt = pos.coords.altitude;
    if (!Number.isFinite(alt)) throw new Error('this phone gave no altitude');
    Object.assign(S.cond, { pMode: 'alt', altM: Math.round(alt), source: 'gps', fetchedAt: Date.now() });
    save(); delete st.dataset.busy;
    st.textContent = `GPS altitude ${fx(alt, 0)} m (±${fx(pos.coords.altitudeAccuracy || 0, 0)} m). Pressure estimated from altitude. Type in the temperature.`;
    render();
  } catch (e) {
    delete st.dataset.busy;
    st.textContent = `No GPS altitude (${e.message || 'error'}). Type your altitude in.`;
  }
}

async function measureTilt() {
  const st = $('tiltStatus');
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') throw new Error('motion access was refused');
    }
    if (typeof DeviceOrientationEvent === 'undefined') throw new Error('no tilt sensor');
    st.textContent = 'Hold still… measuring for 2 seconds';
    const vals = [];
    const h = e => { if (Number.isFinite(e.beta)) vals.push(e.beta); };
    window.addEventListener('deviceorientation', h);
    await new Promise(r => setTimeout(r, 2000));
    window.removeEventListener('deviceorientation', h);
    if (vals.length < 3) throw new Error('no readings (the sensor needs the app opened over https)');
    vals.sort((a, b) => a - b);
    const mid = vals.slice(Math.floor(vals.length * 0.2), Math.ceil(vals.length * 0.8));
    const ang = mid.reduce((s, v) => s + v, 0) / mid.length;
    S.cond.angleDeg = Math.round(ang);
    save(); render();
    st.textContent = `Measured ${fx(ang, 1)}° (${ang >= 0 ? 'uphill' : 'downhill'}). Phone flat on the scope, top edge toward the target. Re-measure if the phone wasn't aligned.`;
  } catch (e) {
    st.textContent = `Couldn't read the tilt: ${e.message}. Type the angle from your rangefinder instead.`;
  }
}

// ---------------- setup ----------------
function renderSetup() {
  renderHeader();
  const p = P();
  $('profSel').innerHTML = S.profiles.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  setVal('profName', p.name);
  setVal('rifleName', p.rifle || '');
  $('vUnit').value = S.units.v;
  setVal('v0', S.units.v === 'fps' ? fx(B.msToFps(p.v0), 0) : fx(p.v0, 1));
  setVal('rifleJ', fx(p.rifleEnergyJ, 0));
  $('v0Trued').checked = !!p.speedTrued;
  const pr = projOf(p);
  const e0 = 0.5 * pr.gr * B.GRAIN_KG * p.v0 * p.v0;
  $('v0Hint').innerHTML = `Muzzle energy with ${esc(pr.name)}: <b>${eStr(e0)}</b> (${eAlt(e0)}). Gamo's manual rates the .22 Coyote at 40 J / 30 ft-lb; real speed depends on the pellet and fill pressure.`;
  $('scopeSel').innerHTML = SCOPES.map(s => `<option value="${s.id}" ${s.id === p.scopeId ? 'selected' : ''}>Hawke ${esc(s.name)} (${s.code})</option>`).join('');
  const sc = scopeOf(p);
  setVal('magIn', fx(p.mag, 0));
  setVal('calMag', fx(sc.calMag, 0));
  $('calMag').disabled = !!sc.ffp;
  setVal('sh', fx(p.sightHeightCm, 1)); setVal('zero', fx(p.zeroM, 0));
  $('shMeasured').checked = !!p.scopeHeightMeasured;
  const base = SCOPES.find(s => s.id === p.scopeId) || SCOPES[0];
  $('scopeNote').innerHTML = sc.ffp ? 'First focal plane: the AMX marks are 1 mrad at every magnification.' :
    `Second focal plane: Hawke's AMX booklet says the dots are 1 mrad apart <b>at 10×</b>; at ${fx(p.mag, 0)}× one mark is ${fx(mpm(p, p.mag), 3)} mrad. Range ${base.min}–${base.max}×, clicks ${base.clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA'}.` +
    (base.verified ? ' Checked against the booklet for this model.' : ' Calibration power assumed from the AMX booklet; check it on paper.');
  const za = p.zeroAtmo;
  $('zaOn').checked = !!za;
  setVal('zaT', za ? fx(za.tC, 0) : ''); setVal('zaP', za ? fx(za.pPa / 100, 0) : ''); setVal('zaRH', za ? fx(za.rh, 0) : '');
  // projectiles
  const mine = S.myProjectiles, pel = PROJECTILES.filter(x => x.kind === 'pellet'), slg = PROJECTILES.filter(x => x.kind === 'slug');
  const opt = x => `<option value="${esc(x.id)}" ${x.id === p.projectileId ? 'selected' : ''}>${esc(x.name)}</option>`;
  $('projSel').innerHTML = (mine.length ? `<optgroup label="My library">${mine.map(opt).join('')}</optgroup>` : '') +
    `<optgroup label="Pellets (.22)">${pel.map(opt).join('')}</optgroup><optgroup label="Slugs (.22)">${slg.map(opt).join('')}</optgroup>`;
  $('projInfo').innerHTML = `BC <b>${fx(pr.bc, 4)}</b> ${esc(pr.model)} · <b>${fx(pr.gr, 2)}</b> gr (${fx(B.grToG(pr.gr), 3)} g) · ${fx(pr.diaMm, 2)} mm · ${esc(pr.kind)}<br><span class="sub">${esc(B.MODEL_INFO[pr.model] || '')}. ${esc(pr.src || 'Your entry.')}</span>`;
  $('pnDel').hidden = !mine.find(x => x.id === p.projectileId);
  $('pnTableLbl').hidden = $('pnModel').value !== 'CUSTOM';
  // quarry
  $('quarrySel').innerHTML = QUARRY.map(q => `<option value="${q.id}" ${q.id === p.quarryId ? 'selected' : ''}>${esc(q.name)} — ${q.ftlb} ft-lb (${fx(B.ftlbToJ(q.ftlb), 1)} J)</option>`).join('') +
    `<option value="custom" ${!quarryOf(p) ? 'selected' : ''}>My own minimum</option>`;
  setVal('minJ', fx(minJ(p), 1));
  const q = quarryOf(p), lim = energyLimit(p);
  $('quarryNote').innerHTML = `${q ? esc(q.src) + ' ' : ''}Applied as energy <b>at the target</b>, which is the cautious reading. With this setup the limit is <b>${Number.isFinite(lim.range) ? fx(lim.range, 0) + ' m' : 'beyond 400 m'}</b>. Head shots only; accuracy and wind usually set a shorter limit than energy.`;
  $('themeSel').value = S.theme; $('eUnit').value = S.units.e;
  $('verNote').textContent = `Version ${VERSION}${APP ? ' (Android app)' : ''}. ` + (APP ? 'Everything except "Get weather here" works with no signal.' : isStandalone() ? 'Installed: it works with no signal.' : `To use it with no signal, install it: ${installHowTo()}.`) +
    (IS_IOS ? ' On iPhone the installed app keeps its own data, separate from Safari.' : '');
}

// ---------------- check ----------------
const STEPS = [
  '<b>Measure the scope height</b> (tool below). Inside 20 m it decides most of the hold: 5 mm wrong moves the 10 m hold by about 2.5 mm.',
  '<b>Fill to your hunting pressure</b> (the Coyote is unregulated, max 232 bar) and do all paper work inside the pressure band you hunt with; speed changes as the pressure drops.',
  '<b>Set the side focus to each distance</b>, keep the reticle level (a canted scope throws long shots sideways) and shoot off a solid rest, 5 shots per group, calm air.',
  '<b>Confirm the 20 m zero</b> with the crosshair centre. One click (0.1 mrad) moves the impact 2 mm at 20 m.',
  '<b>Check the reticle at the power you hunt with</b> (tool below). The AMX dots are 1 mrad apart only at exactly 10×; the ring numbers are approximate.',
  '<b>True the trajectory</b> at your longest hunting distance (45–55 m): crosshair centre on the bull, measure the group, enter it below. With no chronograph, let it adjust the speed.',
  '<b>Prove the holds</b> at 10, 30, 40 m and your longest distance using the app\'s marks at your hunting power. Groups should centre within about 1 cm. Near misses (10 m) point to scope height; far misses to speed/BC.',
  '<b>Save the chart</b> (Chart tab → Print or save as PDF, or a screenshot). Re-check after a new tin or batch of pellets, a knock to the scope, or a big change in temperature or altitude.',
  '<b>Hunt inside what you proved.</b> Head shots on small game (ShootingUK uses a 30 mm kill zone as a rule of thumb). Pass the shot if the energy warning shows or the wind is gusting more than you can hold.'
];
function renderCheck() {
  renderHeader();
  $('checkSteps').innerHTML = STEPS.map(s => `<li>${s}</li>`).join('');
  document.querySelectorAll('[data-tvmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.tvmode === S.tvMode)));
  if (!$('rcMag').value) $('rcMag').value = fx(P().mag, 0);
  $('tvHold').previousSibling.textContent = `Held (marks below centre at ${fx(P().mag, 0)}×)`;
  renderTrue(); renderRc(); renderSh();
}
function renderTrue() {
  const p = P(); const out = $('tvOut');
  const R = num($('tvR').value), cm = num($('tvCm').value), held = num($('tvHold').value) || 0, dir = num($('tvDir').value);
  if (!(R > 0)) { out.innerHTML = ''; return; }
  const heldMrad = held * mpm(p, p.mag);
  let pred;
  try { pred = B.predictedImpactCm(cfgFor(p, { windSpeed: 0, angleDeg: 0 }), R, heldMrad); } catch (e) { out.innerHTML = ''; return; }
  let html = `<p class="sub">With the current settings the app expects the group <b>${fx(Math.abs(pred), 1)} cm ${pred < 0 ? 'below' : 'above'}</b> the bull at ${fx(R, 0)} m (level, no wind, today's weather).</p>`;
  if (!Number.isFinite(cm)) { out.innerHTML = html + '<p class="sub">Enter the measured group to true it.</p>'; return; }
  const obs = cm * dir;
  if (R < Math.max(30, 1.5 * p.zeroM)) html += `<div class="banner info">True at 30 m or more (well beyond the ${fx(p.zeroM, 0)} m zero); closer groups barely depend on speed.</div>`;
  const cfg = cfgFor(p, { windSpeed: 0, angleDeg: 0 });
  if (S.tvMode === 'v') {
    const v = B.trueVelocity(cfg, R, obs, heldMrad);
    if (v == null) html += `<div class="banner warn">No sensible speed matches that group. Check the distance, the hold and the direction.</div>`;
    else {
      const pr = projOf(p);
      html += `<div class="banner ok">Speed that matches: <b>${fx(v, 1)} m/s (${fx(B.msToFps(v), 0)} fps)</b>, was ${fx(p.v0, 1)} m/s. Energy ${eStr(0.5 * pr.gr * B.GRAIN_KG * v * v)}.<br><button class="btn primary" type="button" id="tvApply" data-v="${v}">Use this speed</button></div>`;
    }
  } else {
    const bc = B.trueBC(cfg, R, obs, heldMrad);
    if (bc == null) html += `<div class="banner warn">No sensible BC matches that group. Check the inputs, or true the speed instead.</div>`;
    else html += `<div class="banner ok">BC that matches: <b>${fx(bc, 4)}</b> (${esc(projOf(p).model)}), was ${fx(projOf(p).bc, 4)}.<br><button class="btn primary" type="button" id="tvApply" data-bc="${bc}">Save as a trued copy and use it</button></div>`;
  }
  out.innerHTML = html;
}
function renderRc() {
  const p = P(); const out = $('rcOut');
  const R = num($('rcR').value), mag = num($('rcMag').value), marks = num($('rcMarks').value), cm = num($('rcCm').value);
  let html = '';
  const saved = Object.entries(p.subtension || {});
  if (R > 0 && mag > 0 && marks > 0 && cm > 0) {
    const meas = (cm / marks) / (R / 10);
    const nominal = B.mradPerMark({ ...scopeOf(p), unitMrad: 1 }, mag);
    const trueMag = scopeOf(p).calMag * (1 / meas);
    html += `<div class="banner ok">1 mark = <b>${fx(meas, 3)} mrad</b> at the ${fx(mag, 0)}× setting (Hawke nominal ${fx(nominal, 3)}; ${fx((meas / nominal - 1) * 100, 1)} %). ${scopeOf(p).ffp ? '' : `That ring setting is really about ${fx(trueMag, 1)}×.`}<br><button class="btn primary" type="button" id="rcSave" data-mag="${mag}" data-v="${meas}">Use this for ${fx(mag, 0)}×</button></div>`;
  } else html += `<p class="sub">At 20 m, 1 mrad is 2.0 cm. At exactly 10× four marks should cover 8.0 cm.</p>`;
  if (saved.length) html += `<p class="sub">Measured: ${saved.map(([k, v]) => `${k}× = ${fx(num(v), 3)} mrad <button class="btn" type="button" data-rcdel="${esc(k)}">remove</button>`).join(' ')}</p>`;
  out.innerHTML = html;
}
function renderSh() {
  const out = $('shOut');
  const tot = num($('shTotal').value), tube = num($('shTube').value), bar = num($('shBarrel').value);
  if (!(tot > 0 && tube > 0 && bar > 0)) { out.innerHTML = '<p class="sub">Measure with calipers or a steel rule at the front scope ring, rifle level.</p>'; return; }
  const h = (tot - tube / 2 - bar / 2) / 10;
  out.innerHTML = h > 0 && h < 20 ? `<div class="banner ok">Scope height <b>${fx(h, 2)} cm</b><br><button class="btn primary" type="button" id="shApply" data-v="${h}">Use this scope height</button></div>` : `<div class="banner warn">That gives ${fx(h, 1)} cm, which can't be right.</div>`;
}

// ---------------- render dispatch ----------------
let kp = '';
function openKeypad() {
  kp = '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];
  openSheet(`<h2>Rangefinder distance</h2><div class="kpdisp" id="kpDisp">${fx(S.range, S.range % 1 ? 1 : 0)}<span>m</span></div>` +
    `<div class="keypad">${keys.map(k => `<button class="key" type="button" data-key="${k}">${k}</button>`).join('')}</div>` +
    `<button class="key ok" type="button" data-key="ok" style="width:100%">Use this distance</button>`);
}
function keypadPress(k) {
  if (k === 'ok') { const v = num(kp); if (v > 0) setRange(v); closeSheet(); return; }
  if (k === '⌫') kp = kp.slice(0, -1);
  else if (k === '.') { if (!kp.includes('.')) kp = (kp || '0') + '.'; }
  else if (kp.replace('.', '').length < 4) kp += k;
  $('kpDisp').innerHTML = `${kp || '0'}<span>m</span>`;
}
function render() {
  document.body.classList.toggle('shoot', tab === 'shoot');
  renderInstallBar();
  if (tab === 'shoot') renderShoot();
  else if (tab === 'chart') renderChart();
  else if (tab === 'weather') renderWeather();
  else if (tab === 'setup') renderSetup();
  else if (tab === 'check') renderCheck();
}

// ---------------- sheet ----------------
function openSheet(html) { $('sheetBody').innerHTML = html; const d = $('sheet'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
function closeSheet() { const d = $('sheet'); if (d.close) d.close(); else d.removeAttribute('open'); }

// ---------------- events ----------------
function setRange(r) { if (Number.isFinite(r)) { S.range = Math.max(1, Math.min(400, Math.round(r * 10) / 10)); save(); renderShoot(); } }
function bind() {
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('magDown').addEventListener('click', () => stepMag(-1));
  $('magUp').addEventListener('click', () => stepMag(1));
  $('magBtn').addEventListener('click', () => {
    const p = P();
    openSheet(`<h2>Magnification</h2><p class="sub">Set it to the number on the zoom ring.</p><div class="quick">${magList(p).map(m => `<button type="button" data-mag="${m}" class="${m === p.mag ? 'on' : ''}">${m}×</button>`).join('')}</div>`);
  });
  $('profileBtn').addEventListener('click', () => {
    openSheet(`<h2>Profiles</h2><div class="list">${S.profiles.map(x => `<button class="btn" type="button" data-prof="${esc(x.id)}">${x.id === S.activeId ? '● ' : ''}${esc(x.name)}</button>`).join('')}</div><button class="btn" type="button" data-go="setup">Manage profiles</button>`);
  });
  $('sheetBody').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.key) { keypadPress(t.dataset.key); return; }
    if (t.dataset.mag) { P().mag = num(t.dataset.mag); save(); closeSheet(); render(); }
    else if (t.dataset.prof) { S.activeId = t.dataset.prof; save(); closeSheet(); render(); }
    else if (t.dataset.go) { closeSheet(); showTab(t.dataset.go); }
  });
  $('condStrip').addEventListener('click', () => showTab('weather'));
  $('installBar').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'installBtn') doInstall();
    else if (t.id === 'installLater') { S.installDismissed = true; save(); renderInstallBar(); }
  });
  // range
  $('rangeBtn').addEventListener('click', openKeypad);
  $('rangeSlider').addEventListener('input', e => setRange(num(e.target.value)));
  document.querySelectorAll('.step').forEach(b => b.addEventListener('click', () => setRange(Math.round(S.range) + num(b.dataset.step))));
  $('quick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setRange(num(b.dataset.r)); });
  $('result').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'zoomBtn') { S.zoom = !S.zoom; save(); renderShoot(); }
    else if (t.dataset.go) showTab(t.dataset.go);
  });
  // chart
  for (const [id, k] of [['chFrom', 'from'], ['chTo', 'to'], ['chStep', 'step']]) {
    $(id).addEventListener('change', () => { const v = num($(id).value); if (v > 0) { S.chart[k] = v; save(); renderChart(); } });
  }
  $('printBtn').addEventListener('click', () => { if (APP && APP.print) APP.print(); else window.print(); });
  // weather
  $('wxFetch').addEventListener('click', fetchWeather);
  $('wxGps').addEventListener('click', gpsAltitude);
  const condNum = (id, fn) => $(id).addEventListener('input', () => { const v = num($(id).value); if (Number.isFinite(v)) { fn(v); if (S.cond.source === 'weather' || S.cond.source === 'gps') S.cond.source = 'edited'; save(); renderWeatherLight(); } });
  condNum('tC', v => S.cond.tC = v);
  condNum('rh', v => S.cond.rh = v);
  condNum('pIn', v => { if (S.cond.pMode === 'sea') S.cond.seaPa = v * 100; else S.cond.pPa = v * 100; });
  condNum('altIn', v => S.cond.altM = v);
  document.querySelectorAll('[data-pmode]').forEach(b => b.addEventListener('click', () => {
    const c = S.cond, a = atmoNow();
    c.pMode = b.dataset.pmode;
    if (c.pMode === 'station') c.pPa = a.pPa;
    save(); renderWeather();
  }));
  $('windSpd').addEventListener('input', () => {
    const v = num($('windSpd').value); if (!(v >= 0)) return;
    S.cond.windSpeed = S.units.wind === 'kmh' ? v / 3.6 : S.units.wind === 'mph' ? v / 2.23694 : v; save();
  });
  $('windUnit').addEventListener('change', () => { S.units.wind = $('windUnit').value; save(); renderWeather(); });
  $('clock').addEventListener('click', e => { const b = e.target.closest('button[data-clock]'); if (b) { S.cond.windClock = num(b.dataset.clock); save(); renderClock(); } });
  $('wxWind').addEventListener('click', e => {
    if (e.target.id === 'useWxWind' && S.cond.wx) { S.cond.windSpeed = S.cond.wx.windSpeed; save(); renderWeather(); }
  });
  $('wxWind').addEventListener('change', e => {
    if (e.target.id === 'shootDir' && S.cond.wx) {
      const d = num(e.target.value); if (!Number.isFinite(d)) return;
      S.cond.shootDir = d;
      const rel = ((S.cond.wx.windFromDeg - d) % 360 + 360) % 360;
      S.cond.windClock = Math.round(rel / 30) % 12;
      save(); renderWeather();
    }
  });
  $('angle').addEventListener('input', () => { const v = num($('angle').value); if (Number.isFinite(v) && Math.abs(v) <= 60) { S.cond.angleDeg = v; save(); } });
  $('tiltBtn').addEventListener('click', measureTilt);
  document.querySelectorAll('.sign').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.sign, el = $(id), v = num(el.value);
    if (!Number.isFinite(v)) return;
    el.value = fx(-v, id === 'angle' ? 0 : 1);
    el.dispatchEvent(new Event('input'));
  }));
  // setup
  const pNum = (id, fn, after) => $(id).addEventListener('input', () => { const v = num($(id).value); if (Number.isFinite(v)) { fn(P(), v); save(); if (after) after(); } });
  $('profSel').addEventListener('change', () => { S.activeId = $('profSel').value; save(); renderSetup(); });
  $('profName').addEventListener('input', () => { P().name = $('profName').value.slice(0, 40) || 'Profile'; save(); renderHeader(); });
  $('profNew').addEventListener('click', () => { const p = { ...clone(DEFAULT_PROFILE), id: uid(), name: 'New profile' }; S.profiles.push(p); S.activeId = p.id; save(); renderSetup(); });
  $('profDup').addEventListener('click', () => { const p = { ...clone(P()), id: uid() }; p.name = (p.name + ' copy').slice(0, 40); S.profiles.push(p); S.activeId = p.id; save(); renderSetup(); });
  $('profDel').addEventListener('click', () => {
    if (S.profiles.length < 2) { alert('Keep at least one profile.'); return; }
    if (!confirm(`Delete the profile "${P().name}"? This can't be undone.`)) return;
    S.profiles = S.profiles.filter(x => x.id !== S.activeId); S.activeId = S.profiles[0].id; save(); renderSetup();
  });
  $('rifleName').addEventListener('input', () => { P().rifle = $('rifleName').value.slice(0, 80); save(); });
  pNum('v0', (p, v) => { const ms = S.units.v === 'fps' ? B.fpsToMs(v) : v; if (ms > 20 && ms < 600) p.v0 = ms; }, () => renderSetupLight());
  $('vUnit').addEventListener('change', () => { S.units.v = $('vUnit').value; save(); renderSetup(); });
  pNum('rifleJ', (p, v) => { if (v > 0) p.rifleEnergyJ = v; });
  $('v0Trued').addEventListener('change', () => { P().speedTrued = $('v0Trued').checked; save(); });
  $('v0FromJ').addEventListener('click', () => {
    const p = P(), pr = projOf(p);
    if (!(p.rifleEnergyJ > 0)) return;
    p.v0 = Math.round(Math.sqrt(2 * p.rifleEnergyJ / (pr.gr * B.GRAIN_KG)) * 10) / 10; p.speedTrued = false; save(); renderSetup();
  });
  $('scopeSel').addEventListener('change', () => {
    const p = P(); p.scopeId = $('scopeSel').value; p.calMag = null;
    const sc = scopeOf(p); p.mag = Math.max(sc.min, Math.min(sc.max, p.mag)); save(); renderSetup();
  });
  pNum('magIn', (p, v) => { const sc = scopeOf(p); if (v >= sc.min && v <= sc.max) p.mag = v; }, () => renderHeader());
  pNum('calMag', (p, v) => { if (v > 0 && v <= 60) p.calMag = v; });
  pNum('sh', (p, v) => { if (v >= 0 && v < 20) p.sightHeightCm = v; });
  pNum('zero', (p, v) => { if (v >= 2 && v < 300) p.zeroM = v; });
  $('shMeasured').addEventListener('change', () => { P().scopeHeightMeasured = $('shMeasured').checked; save(); });
  const zaRead = () => {
    const p = P();
    if (!$('zaOn').checked) { p.zeroAtmo = null; save(); return; }
    const t = num($('zaT').value), pr = num($('zaP').value), rh = num($('zaRH').value);
    const a = atmoNow();
    p.zeroAtmo = { tC: Number.isFinite(t) ? t : a.tC, pPa: Number.isFinite(pr) ? pr * 100 : a.pPa, rh: Number.isFinite(rh) ? rh : a.rh };
    save();
  };
  ['zaOn', 'zaT', 'zaP', 'zaRH'].forEach(id => $(id).addEventListener(id === 'zaOn' ? 'change' : 'input', () => { zaRead(); if (id === 'zaOn') renderSetup(); }));
  $('projSel').addEventListener('change', () => { P().projectileId = $('projSel').value; P().speedTrued = false; save(); renderSetup(); });
  $('pnModel').addEventListener('change', () => { $('pnTableLbl').hidden = $('pnModel').value !== 'CUSTOM'; });
  $('pnSave').addEventListener('click', () => {
    const name = $('pnName').value.trim(), gr = num($('pnGr').value), dia = num($('pnDia').value), bc = num($('pnBC').value), model = $('pnModel').value;
    const msg = $('pnMsg');
    if (!name || !(gr > 0) || !(bc > 0 && bc < 2)) { msg.textContent = 'Give it a name, a weight in grains and a BC (e.g. 0.030).'; return; }
    let table;
    if (model === 'CUSTOM') { table = B.parseDragTable($('pnTable').value); if (!table) { msg.textContent = 'The drag table needs at least two lines of "Mach Cd", with Mach rising.'; return; } }
    const x = { id: 'my-' + uid(), name: name.slice(0, 60), kind: $('pnKind').value, diaMm: Number.isFinite(dia) ? dia : 5.5, gr, bc, model, table, src: 'Your entry.' };
    S.myProjectiles.unshift(x); P().projectileId = x.id; save();
    msg.textContent = `Saved "${x.name}" and selected it.`;
    ['pnName', 'pnGr', 'pnDia', 'pnBC', 'pnTable'].forEach(id => $(id).value = '');
    renderSetup();
  });
  $('pnDel').addEventListener('click', () => {
    const p = P(); const x = S.myProjectiles.find(y => y.id === p.projectileId); if (!x) return;
    if (!confirm(`Delete "${x.name}" from your library?`)) return;
    S.myProjectiles = S.myProjectiles.filter(y => y.id !== x.id);
    S.profiles.forEach(pp => { if (pp.projectileId === x.id) pp.projectileId = PROJECTILES[0].id; });
    save(); renderSetup();
  });
  $('quarrySel').addEventListener('change', () => { const p = P(); const v = $('quarrySel').value; if (v === 'custom') { p.quarryId = 'custom'; p.minJ = minJ(p); } else { p.quarryId = v; p.minJ = null; } save(); renderSetup(); });
  $('minJ').addEventListener('change', () => { const v = num($('minJ').value); if (v > 0) { const p = P(); p.minJ = v; p.quarryId = 'custom'; save(); renderSetup(); } });
  $('themeSel').addEventListener('change', () => { S.theme = $('themeSel').value; save(); applyTheme(); });
  $('eUnit').addEventListener('change', () => { S.units.e = $('eUnit').value; save(); renderSetup(); });
  $('expCopy').addEventListener('click', async () => {
    if (APP && APP.copy) { APP.copy(JSON.stringify(S)); $('bkMsg').textContent = 'Backup copied. Paste it into a note or a message to yourself.'; return; }
    try { await navigator.clipboard.writeText(JSON.stringify(S)); $('bkMsg').textContent = 'Backup copied. Paste it into Notes or a message to yourself.'; }
    catch (e) { $('impText').value = JSON.stringify(S); $('bkMsg').textContent = 'Copying was blocked; the backup is in the box above, select and copy it.'; }
  });
  $('expShare').addEventListener('click', async () => {
    const text = JSON.stringify(S);
    if (APP && APP.share) { APP.share(text); return; }
    if (navigator.share) { try { await navigator.share({ title: 'Holdover backup', text }); } catch (e) { /* cancelled */ } }
    else { $('impText').value = text; $('bkMsg').textContent = 'Sharing is not available; the backup is in the box above.'; }
  });
  $('impBtn').addEventListener('click', () => {
    try {
      const s = JSON.parse($('impText').value);
      if (!s || !Array.isArray(s.profiles)) throw new Error('not a backup');
      if (!confirm('Replace your current profiles and library with this backup?')) return;
      S = migrate(s); save(); applyTheme(); $('bkMsg').textContent = 'Restored.'; renderSetup();
    } catch (e) { $('bkMsg').textContent = 'That text is not a Holdover backup.'; }
  });
  // check tools
  ['tvR', 'tvCm', 'tvHold', 'tvDir'].forEach(id => $(id).addEventListener(id === 'tvDir' ? 'change' : 'input', renderTrue));
  document.querySelectorAll('[data-tvmode]').forEach(b => b.addEventListener('click', () => { S.tvMode = b.dataset.tvmode; save(); renderCheck(); }));
  $('tvOut').addEventListener('click', e => {
    const t = e.target.closest('#tvApply'); if (!t) return;
    const p = P();
    if (t.dataset.v) { p.v0 = Math.round(num(t.dataset.v) * 10) / 10; p.speedTrued = true; }
    else if (t.dataset.bc) {
      const pr = projOf(p), bc = Math.round(num(t.dataset.bc) * 10000) / 10000;
      const x = { ...clone(pr), id: 'my-' + uid(), name: `${pr.name.replace(/ \(trued.*\)$/, '')} (trued ${new Date().toLocaleDateString()})`, bc, src: `Trued on paper from ${pr.bc} ${pr.model}.` };
      S.myProjectiles.unshift(x); p.projectileId = x.id; p.speedTrued = true;
    }
    save(); $('tvCm').value = ''; renderCheck();
  });
  ['rcR', 'rcMag', 'rcMarks', 'rcCm'].forEach(id => $(id).addEventListener('input', renderRc));
  $('rcOut').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const p = P();
    if (t.id === 'rcSave') { p.subtension[String(num(t.dataset.mag))] = num(t.dataset.v); save(); renderRc(); }
    else if (t.dataset.rcdel) { delete p.subtension[t.dataset.rcdel]; save(); renderRc(); }
  });
  ['shTotal', 'shTube', 'shBarrel'].forEach(id => $(id).addEventListener('input', renderSh));
  $('shOut').addEventListener('click', e => {
    const t = e.target.closest('#shApply'); if (!t) return;
    const p = P(); p.sightHeightCm = Math.round(num(t.dataset.v) * 100) / 100; p.scopeHeightMeasured = true; save();
    $('shOut').innerHTML = `<div class="banner ok">Scope height set to ${fx(p.sightHeightCm, 2)} cm.</div>`;
  });
}
function renderWeatherLight() {
  const a = atmoNow(); const prob = condProblem();
  $('densityNote').innerHTML = prob ? `<span class="warnc">${esc(prob)}</span>` :
    `Air density ${fx(B.airDensity(a), 3)} kg/m³ (${fx(B.airDensity(a) / 1.225 * 100, 0)} % of sea-level standard) · pressure used ${fx(a.pPa / 100, 1)} hPa · speed of sound ${fx(B.speedOfSound(a.tC), 0)} m/s.`;
}
function renderSetupLight() {
  const p = P(), pr = projOf(p);
  const e0 = 0.5 * pr.gr * B.GRAIN_KG * p.v0 * p.v0;
  $('v0Hint').innerHTML = `Muzzle energy with ${esc(pr.name)}: <b>${eStr(e0)}</b> (${eAlt(e0)}). Gamo's manual rates the .22 Coyote at 40 J / 30 ft-lb; real speed depends on the pellet and fill pressure.`;
}

// ---------------- start ----------------
applyTheme();
bind();
showTab(tab, false);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* not granted */ });
if (!APP && 'serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline install not available */ });
}
window.__holdover = { get state() { return S; }, B };
