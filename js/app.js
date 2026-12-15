import * as B from './ballistics.js';
import { SCOPES, PROJECTILES, DEFAULT_PROFILE, CHART_DEFAULT } from './data.js';
import { ReticleView, describeVertical, describeHorizontal } from './reticle.js';
import { ANIMALS, GROUPS, ENERGY_SOURCES, animalGeometry, silhouetteThumb, creditsList } from './animals.js';
import { hitProbability, ellipseK, spreadAt, verdict, rangeFromSize } from './shotcheck.js';
import { pooledSigma } from './groupmath.js';
import { openMeasure } from './measure.js';
import { icon } from './icons.js';
import { dialClicks, focusSetting, parseFocusMarks } from './scopeset.js';
import { FACES, faceGeometry, faceThumb } from './targets.js';

const VERSION = '2.1.0';
// Inside the Android app (APK) the page runs in a WebView that exposes this bridge.
const APP = (typeof window !== 'undefined' && window.AndroidHost) ? window.AndroidHost : null;
const KEY = 'holdover.v1';
const $ = id => document.getElementById(id);
const num = v => { const n = parseFloat(String(v ?? '').trim().replace(',', '.').replace('−', '-')); return Number.isFinite(n) ? n : NaN; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (n, d = 1) => Number.isFinite(n) ? (Math.abs(n) < 0.5 * 10 ** -d ? (0).toFixed(d) : n.toFixed(d)) : '-';
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = o => JSON.parse(JSON.stringify(o));
const DEFAULT_SIGMA = 0.28; // mrad, about a 2.5 cm five-shot group at 30 m: an estimate until groups are measured

// ---------------- state ----------------
function defaultState() {
  const p = { ...clone(DEFAULT_PROFILE), id: uid(), groups: [] };
  return {
    v: 2, profiles: [p], activeId: p.id, myProjectiles: [],
    cond: { tC: 20, rh: 40, pMode: 'alt', pPa: 101325, seaPa: 101325, altM: 0, source: 'manual', fetchedAt: null,
            windSpeed: 0, windClock: 3, angleDeg: 0, slopeDir: 1, wx: null, shootDir: null },
    range: 30, rangeSource: 'rf', chart: { ...CHART_DEFAULT }, units: { v: 'ms', e: 'J', wind: 'ms' },
    theme: 'auto', tvMode: 'v', zoomPref: null, tface: 'holdover', aimMode: 'dial', tZoomPref: null,
    target: { animalId: 'laughing-dove', zone: 'head', pose: 'side' },
    animalOverrides: {},
    shotCheck: { threshold: 0.8, windSd: 1.0, rangeSd: 0.5, speedSd: 4, sigmaMrad: null, minNoneFtlb: 10 },
    installDismissed: false
  };
}
function migrate(s) {
  const d = defaultState();
  const out = { ...d, ...s, cond: { ...d.cond, ...(s.cond || {}) }, chart: { ...d.chart, ...(s.chart || {}) }, units: { ...d.units, ...(s.units || {}) },
    target: { ...d.target, ...(s.target || {}) }, shotCheck: { ...d.shotCheck, ...(s.shotCheck || {}) }, animalOverrides: { ...(s.animalOverrides || {}) } };
  if (!Array.isArray(out.profiles) || !out.profiles.length) { out.profiles = d.profiles; out.activeId = d.activeId; }
  out.profiles = out.profiles.map(p => ({ ...clone(DEFAULT_PROFILE), ...p, subtension: p.subtension || {}, groups: Array.isArray(p.groups) ? p.groups : [] }));
  if (!Array.isArray(out.myProjectiles)) out.myProjectiles = [];
  if (!out.profiles.find(p => p.id === out.activeId)) out.activeId = out.profiles[0].id;
  if (out.theme === 'night') out.theme = 'dark';
  if (out.target.animalId && out.target.animalId !== 'none' && !ANIMALS.find(a => a.id === out.target.animalId)) out.target.animalId = d.target.animalId;
  out.v = 2;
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
const focusOf = (p, R) => focusSetting(R, { unit: p.sfUnit, marks: p.sfMarks });
function mpm(p, mag) { const meas = p.subtension && num(p.subtension[String(mag)]); return B.mradPerMark(scopeOf(p), mag, Number.isFinite(meas) ? meas : null); }

// animals with the user's edits applied
function animalById(id) {
  const a = ANIMALS.find(x => x.id === id);
  if (!a) return null;
  const o = S.animalOverrides[id] || {};
  return { ...a, ...Object.fromEntries(Object.entries(o).filter(([, v]) => Number.isFinite(v) && v > 0)) };
}
const curAnimal = () => S.target.animalId === 'none' ? null : animalById(S.target.animalId);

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
  if (!Number.isFinite(a.tC) || a.tC < -40 || a.tC > 60) return 'Temperature looks wrong (Weather tab)';
  if (!Number.isFinite(a.pPa) || a.pPa < 50000 || a.pPa > 110000) return 'Pressure looks wrong (Weather tab)';
  if (!Number.isFinite(a.rh) || a.rh < 0 || a.rh > 100) return 'Humidity must be 0 to 100 % (Weather tab)';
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
  if (!(p.v0 > 20 && p.v0 < 600)) return 'Muzzle speed looks wrong (Setup, Rifle)';
  if (!(p.sightHeightCm >= 0 && p.sightHeightCm < 20)) return 'Scope height looks wrong (Setup, Scope)';
  if (!(p.zeroM >= 2 && p.zeroM < 300)) return 'Zero distance looks wrong (Setup, Scope)';
  const pr = projOf(p);
  if (!(pr.bc > 0) || !(pr.gr > 0)) return 'The projectile needs a weight and BC (Setup)';
  return null;
}
const eStr = j => S.units.e === 'ftlb' ? `${fx(B.jToFtlb(j), 1)} ft-lb` : `${fx(j, 1)} J`;
const eAlt = j => S.units.e === 'ftlb' ? `${fx(j, 1)} J` : `${fx(B.jToFtlb(j), 1)} ft-lb`;
const vStr = v => S.units.v === 'fps' ? `${fx(B.msToFps(v), 0)} fps` : `${fx(v, 0)} m/s`;
const clockName = c => `${c === 0 ? 12 : c} o'clock`;
function crossFraction(c) { const s = Math.abs(Math.sin(c * Math.PI / 6)); return s > 0.99 ? 'full value' : s > 0.8 ? '0.87 value' : s > 0.4 ? 'half value' : 'no crosswind'; }

// ---------------- spread and shot check ----------------
function spreadSigma(p) {
  const manual = num(S.shotCheck.sigmaMrad);
  if (manual > 0) return { v: manual, src: 'yours (typed in Setup)' };
  const pooled = pooledSigma(p.groups || []);
  if (pooled > 0) { const n = p.groups.length; return { v: pooled, src: `measured from ${n} ${n === 1 ? 'group' : 'groups'}` }; }
  return { v: DEFAULT_SIGMA, src: 'an estimate until you measure a group' };
}
// Shot check for a set of ranges: sensitivities from extra solves, then the hit probability per range.
function shotRows(p, ranges, a, zone) {
  const sorted = [...new Set(ranges.filter(r => r > 1))].sort((x, y) => x - y);
  const around = [...new Set(sorted.flatMap(r => [r - 1, r, r + 1]).filter(r => r > 0.5))].sort((x, y) => x - y);
  const base = B.solve(cfgFor(p), around).rows;
  const at = R => base.find(r => Math.abs(r.range - R) < 1e-9);
  const vUp = B.solve(cfgFor(p, { v0: p.v0 + 1 }), sorted).rows, vDn = B.solve(cfgFor(p, { v0: p.v0 - 1 }), sorted).rows;
  const wind = B.solve(cfgFor(p, { windSpeed: 1, windClock: 3 }), sorted).rows;
  const sc = S.shotCheck, sig = spreadSigma(p).v;
  const kz = a ? (zone === 'heart' ? a.heart : a.head) : null;
  const minJ = B.ftlbToJ(a ? a.ftlb : sc.minNoneFtlb);
  return sorted.map((R, i) => {
    const r0 = at(R), rm = at(R - 1), rp = at(R + 1);
    if (!r0 || !r0.reached) return { range: R, reached: false };
    const slope = rm && rp && rm.reached && rp.reached ? (rp.dropCm - rm.dropCm) / 2 : 0;
    const dropPerM = Math.abs(slope - r0.dropCm / R);
    const dropPerMs = vUp[i].reached && vDn[i].reached ? Math.abs((vUp[i].dropCm - vDn[i].dropCm) / 2) : 0;
    const driftPer1 = wind[i].reached ? Math.abs(wind[i].driftCm) : 0;
    const rangeSd = S.rangeSource === 'size' && Math.abs(R - S.range) < 0.01 ? 0.12 * R : sc.rangeSd;
    const sp = spreadAt(R, { sigmaMrad: sig, windSd: sc.windSd, driftPer1, rangeSd, dropPerM, speedSd: sc.speedSd, dropPerMs });
    const pHit = kz ? hitProbability(kz / 2, sp.sx, sp.sy) : null;
    const v = kz ? verdict({ p: pHit, threshold: sc.threshold, energyJ: r0.energyJ, minJ, offReticle: false })
      : { ok: r0.energyJ >= minJ, reason: r0.energyJ >= minJ ? '' : 'Too little energy' };
    return { range: R, reached: true, row: r0, sp, p: pHit, driftPer1, ...v, minJ };
  });
}
function takeItRange(p, a, zone) {
  const ranges = []; for (let r = 3; r <= 150; r += 1) ranges.push(r);
  try {
    let first = null, last = null;
    for (const r of shotRows(p, ranges, a, zone)) if (r.reached && r.ok) { if (first === null) first = r.range; last = r.range; }
    return first === null ? null : { first, last };
  } catch (e) { return null; }
}
const takeItLimit = (p, a, zone) => { const t = takeItRange(p, a, zone); return t ? t.last : null; };

// ---------------- theme, icons, tabs ----------------
function applyTheme() {
  const t = S.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const bar = dark ? '#161F19' : '#F5F3EB';
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', bar);
  if (APP && APP.setBars) { try { APP.setBars(bar, !dark); } catch (e) { /* old app */ } }
}
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onScheme = () => { if (S.theme === 'auto') applyTheme(); };
  if (mq.addEventListener) mq.addEventListener('change', onScheme); else if (mq.addListener) mq.addListener(onScheme);
}
function hydrateIcons(root = document) {
  root.querySelectorAll('i[data-icon]').forEach(i => { i.outerHTML = icon(i.dataset.icon); });
}
const VIEWS = ['shoot', 'chart', 'weather', 'setup', 'check'];
let tab = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shoot';
// Tabs go into the history so the Android back button steps back through them.
function showTab(t, push = true) {
  tab = t;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'v-' + t));
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('active', b.dataset.tab === t); b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'); });
  if (push && location.hash !== '#' + t) history.pushState({ tab: t }, '', '#' + t);
  render();
  window.scrollTo({ top: 0 });
}
window.addEventListener('popstate', () => { const t = location.hash.slice(1); showTab(VIEWS.includes(t) ? t : 'shoot', false); });

// ---------------- install (Android Chrome prompt, iPhone instructions) ----------------
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => !!APP || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installHowTo = () => IS_ANDROID ? 'in Chrome tap the menu (top right), then Install app' : IS_IOS ? 'in Safari tap Share, then Add to Home Screen' : "use your browser's Install option";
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
function magList(p) { const sc = scopeOf(p); const out = []; for (let m = sc.min; m <= sc.max + 1e-9; m += 1) out.push(m); return out; }
function stepMag(dir) {
  const p = P(); const sc = scopeOf(p);
  p.mag = Math.max(sc.min, Math.min(sc.max, Math.round(p.mag) + dir));
  save(); render();
}

// ---------------- shoot ----------------
let reticle = null;
let lastVerdictKey = '';
let lastZoom = false;
function renderStrip() {
  const t = S.target;
  const chips = [`<button type="button" class="chip sp" role="radio" data-animal="none" aria-checked="${t.animalId === 'none'}">${icon('crosshair-simple')}<span>Aim ring only</span></button>`]
    .concat(ANIMALS.map(a => `<button type="button" class="chip sp" role="radio" data-animal="${a.id}" aria-checked="${t.animalId === a.id}">${silhouetteThumb(a)}<span>${esc(a.name.replace('Rock or speckled pigeon', 'Pigeon'))}</span></button>`))
    .concat([`<button type="button" class="chip sp" data-act="guide">${icon('info')}<span>Field guide</span></button>`]);
  $('strip').innerHTML = chips.join('');
  const sel = $('strip').querySelector('[aria-checked=true]');
  if (sel) { const s = $('strip'); s.scrollLeft = Math.max(0, sel.offsetLeft - s.clientWidth / 2 + sel.clientWidth / 2); }
}
function renderToggles() {
  const t = S.target, noAnimal = t.animalId === 'none';
  document.querySelectorAll('[data-zone]').forEach(b => { b.setAttribute('aria-checked', String(b.dataset.zone === t.zone)); b.disabled = noAnimal; });
  document.querySelectorAll('[data-pose]').forEach(b => { b.setAttribute('aria-checked', String(b.dataset.pose === t.pose)); b.disabled = noAnimal; });
}
function condText() {
  const c = S.cond, a = atmoNow();
  const parts = [`<b>${fx(c.tC, 0)} °C</b>`, `<b>${fx(a.pPa / 100, 0)} hPa</b>`, `${fx(c.rh, 0)} %`];
  const ws = c.windSpeed || 0;
  parts.push(ws > 0 ? `wind <b>${windDisp(ws)}</b> from ${clockName(c.windClock)}` : 'no wind');
  const ang = c.angleDeg || 0;
  if (Math.abs(ang) >= 0.5) parts.push(`${ang > 0 ? 'uphill' : 'downhill'} <b>${fx(Math.abs(ang), 0)}°</b>`);
  let src = { weather: 'weather', edited: 'edited weather', gps: 'GPS altitude' }[c.source] || 'typed in';
  if (c.fetchedAt && c.source !== 'manual') {
    const age = (Date.now() - c.fetchedAt) / 3600000;
    src += ' ' + new Date(c.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (age > 3) src = `<span class="warnc">${src}, old</span>`;
  }
  parts.push(src);
  return parts.join(', ');
}
function windDisp(ms) {
  const u = S.units.wind;
  if (u === 'kmh') return `${fx(ms * 3.6, 0)} km/h`;
  if (u === 'mph') return `${fx(ms * 2.23694, 0)} mph`;
  return `${fx(ms, 1)} m/s`;
}
function renderQuick() {
  const q = [10, 15, 20, 25, 30, 40, 50, 60];
  $('quick').innerHTML = q.map(r => `<button type="button" data-r="${r}" class="${Math.abs(S.range - r) < 0.01 ? 'on' : ''}" aria-label="${r} metres">${r}</button>`).join('');
}
// the longest round length that still fits the plate corner (60 px)
function niceBar(pxPerCm) {
  let best = 1;
  for (const L of [1, 2, 5, 10, 20, 50, 100]) if (L * pxPerCm <= 60) best = L;
  return best;
}

function renderShoot() {
  renderHeader();
  renderToggles();
  if (!reticle) reticle = new ReticleView($('reticleBox'));
  const ans = $('answer'), det = $('details');
  const p = P();
  const prob = setupProblem(p) || condProblem();
  if (prob) { ans.innerHTML = `<div class="holdline">${esc(prob)}</div>`; det.innerHTML = ''; return; }
  const R = S.range;
  let sc;
  const a = curAnimal(), zone = S.target.zone;
  try { sc = shotRows(p, [R], a, zone)[0]; } catch (e) { ans.innerHTML = `<div class="holdline">${esc(e.message)}</div>`; return; }
  if (!sc || !sc.reached) { ans.innerHTML = `<div class="holdline">The pellet does not reach ${fx(R, 0)} m.</div>`; det.innerHTML = ''; return; }
  const row = sc.row;
  const scope = scopeOf(p);
  const m = mpm(p, p.mag);
  const vMarks = row.holdMrad / m;     // + : target sits below centre (hold over)
  const hMarks = row.windMrad / m;     // + : hold right, the target sits LEFT of centre
  const dv = describeVertical(vMarks);
  const off = Math.abs(vMarks) > 10.2;
  const v = a ? verdict({ p: sc.p, threshold: S.shotCheck.threshold, energyJ: row.energyJ, minJ: sc.minJ, offReticle: off })
    : { ok: row.energyJ >= sc.minJ, reason: row.energyJ >= sc.minJ ? '' : 'Too little energy' };

  // the answer
  const verdictKey = a ? (v.ok ? 'take' : 'pass') : 'none';
  const animate = verdictKey !== lastVerdictKey;
  lastVerdictKey = verdictKey;
  const pct = sc.p > 0.995 ? 'over 99' : Math.round(sc.p * 100);
  const why = v.ok || v.reason === 'Kill zone too small for the spread' ? `${pct} % inside`
    : v.reason === 'Too little energy' ? 'too little energy' : 'off the reticle';
  const span = a && !v.ok ? takeItRange(p, a, zone) : null;
  const fix = !span ? (a && !v.ok && v.reason !== 'Hold is off the reticle' ? 'at no distance' : '')
    : R > span.last ? `OK to ${span.last} m` : R < span.first ? `OK from ${span.first} m` : '';
  const vp = a ? `<div class="verdict ${v.ok ? 'take' : 'pass'}${animate ? ' verdict-enter' : ''}" role="status">${v.ok ? 'Take it' : 'Pass'}<small>${why}</small>${fix ? `<small>${fix}</small>` : ''}</div>`
    : `<div class="verdict none">No animal<small>aim ring</small></div>`;
  const plural = x => Math.abs(x) > 0.95 && Math.abs(x) < 1.05 ? 'mark' : 'marks';
  const windy = Math.abs(row.driftCm) >= 0.05;
  const elev = Math.abs(vMarks) < 0.15 ? 'Hold dead on' : `Hold <b>${fx(Math.abs(vMarks), 1)} ${windy ? '' : plural(vMarks) + ' '}${vMarks > 0 ? 'over' : 'under'}</b>`;
  const hl = !windy ? elev + (Math.abs(row.holdCm) < 0.05 ? '' : `, ${fx(Math.abs(row.holdCm), 1)} cm ${row.holdCm > 0 ? 'high' : 'low'}`)
    : elev + (Math.abs(row.holdCm) < 0.05 || Math.abs(vMarks) < 0.15 ? '' : ` (${fx(Math.abs(row.holdCm), 1)} cm)`) +
      `, <b>${fx(Math.abs(hMarks), 1)} ${hMarks > 0 ? 'right' : 'left'}</b> (${fx(Math.abs(row.driftCm), 1)} cm)`;
  const dial = dialClicks(row.holdMrad, row.windMrad, scope.clickMrad), sf = focusOf(p, R);
  ans.innerHTML = `<div class="point${dv.point.length > 11 ? ' long' : ''}">${esc(dv.point)}${dv.fine ? `<small>${esc(dv.fine)}</small>` : ''}</div>${vp}` +
    `<div class="holdline">${hl}</div>` +
    `<div class="dialrow"><span>${dial.text ? `Or dial <b>${dial.text}</b> clicks` : 'Nothing to dial'}</span></div>`;

  // the plate
  const k = 10 / (R * m); // reticle marks per cm at this range and power
  const kzCm = a ? (zone === 'heart' ? a.heart : a.head) : 0;
  const boxW = $('reticleBox').getBoundingClientRect().width || 300;
  // Small kill zones zoom the centre until the zone is about 24 px across (at least 2.5x), keeping the aim point in view.
  const FULL = 15.2, kzPx = kzCm * k * boxW / (2 * FULL);
  const aimMax = Math.max(Math.abs(vMarks), Math.abs(hMarks));
  const want = S.zoomPref == null ? !!a && kzPx < 24 : S.zoomPref;
  const viewR = Math.max(FULL / Math.max(2.5, kzPx > 0 ? 24 / kzPx : 2.5), aimMax + 1.6, 2.4);
  const zoom = want && viewR < FULL * 0.8;
  const factor = Math.round(FULL / viewR * 2) / 2;
  lastZoom = zoom;
  reticle.setZoom(zoom ? viewR : false);
  const zb = $('zoomBtn');
  zb.setAttribute('aria-pressed', String(zoom));
  zb.setAttribute('aria-label', zoom ? `Zoomed ${fx(factor, 1)} times on the centre; show the whole reticle` : 'Zoom in on the centre');
  zb.innerHTML = zoom ? `<span>×${factor % 1 ? fx(factor, 1) : factor}</span>` : icon('magnifying-glass-plus');
  zb.hidden = !zoom && aimMax + 1.6 >= FULL * 0.8;
  $('zoomTag').hidden = true;
  let animal = null, spread = null;
  if (a) {
    const geo = animalGeometry(a, S.target.pose);
    animal = { geo, zone, killCm: zone === 'heart' ? a.heart : a.head, key: a.id + S.target.pose + a.len };
    const kk = ellipseK(S.shotCheck.threshold);
    spread = { rx: kk * sc.sp.sx, ry: kk * sc.sp.sy };
  }
  reticle.update({ aimX: -hMarks, aimY: vMarks, cmToMarks: k, animal, spread });
  const pxPerCm = k * boxW / (2 * reticle.R);
  const L = niceBar(pxPerCm);
  $('plZone').innerHTML = a ? `<b>${zone === 'heart' ? 'Heart-lung' : 'Head'}</b><i class="kzsw" aria-hidden="true"></i>${fx(kzCm, 1)} cm` : '<b>Aim ring</b>';
  $('plSpread').innerHTML = a ? `<b><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9"/></svg>${Math.round(S.shotCheck.threshold * 100)} %</b>of shots` : '';
  $('plScale').innerHTML = `<i style="width:${fx(L * pxPerCm, 1)}px"></i>${L} cm`;
  $('plScale').setAttribute('aria-label', `Scale bar: ${L} centimetres at ${fx(R, 0)} m`);

  // details
  const clicksUp = row.holdMrad / scope.clickMrad, clicksR = row.windMrad / scope.clickMrad;
  let html = `<dl class="facts">` +
    `<div><dt>Energy at target</dt><dd>${eStr(row.energyJ)} <small>${eAlt(row.energyJ)}</small></dd></div>` +
    `<div><dt>Speed at target</dt><dd>${vStr(row.v)} <small>${fx(row.tof * 1000, 0)} ms</small></dd></div>` +
    `<div><dt>Side focus${sf.calibrated ? ', your marks' : ''}</dt><dd>${esc(sf.main)} <small>${sf.calibrated ? `for ${fx(R, 0)} m` : sf.unit === 'yd' ? `${fx(R, 0)} m` : `${fx(R / 0.9144, 0)} yd`}${sf.closest ? ', its closest' : ''}</small></dd></div>` +
    `<div><dt>1 m/s wind error moves it</dt><dd>${fx(sc.driftPer1, 1)} <small>cm here</small></dd></div>` +
    `<div class="wide"><dt>Dial instead of holding, ${scope.clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA'} clicks from your ${fx(p.zeroM, 0)} m zero</dt><dd>${dial.text || 'nothing to dial'}</dd></div>` +
    `</dl>` +
    (sf.calibrated ? '' : `<p class="sub factnote">Side-focus marks are a guide. Turn until the target is sharp and the reticle stays put on it when you move your head; note where that is on the wheel in Setup, Scope.</p>`);
  if (!scope.ffp && scope.min !== scope.max) {
    const mags = [...new Set([scope.min, 8, 10, 12, 16, 20, scope.max].filter(x => x >= scope.min && x <= scope.max))].sort((x, y) => x - y);
    html += `<div class="powers">Hold at other powers: ${mags.map(mg => `<span class="${Math.abs(mg - p.mag) < 0.01 ? 'cur' : ''}">${mg}× ${fx(row.holdMrad / mpm(p, mg), 1).replace('-', '−')}</span>`).join('')}</div>`;
  }
  if (a && !v.ok) {
    const why = v.reason === 'Too little energy' ? `only ${eStr(row.energyJ)} here, and a ${esc(a.name.toLowerCase())} needs ${eStr(sc.minJ)}`
      : v.reason === 'Hold is off the reticle' ? 'the hold is off the reticle; lower the power or dial'
      : `only ${Math.round(sc.p * 100)} % of shots would land in the ${fx(zone === 'heart' ? a.heart : a.head, 1)} cm ${zone === 'heart' ? 'heart-lung zone' : 'head zone'}; you set ${Math.round(S.shotCheck.threshold * 100)} %`;
    const lim = takeItLimit(p, a, zone);
    html += `<div class="banner warn"><b>Pass:</b> ${why}.${lim ? ` Take it out to ${lim} m with this zone.` : ''}</div>`;
  } else if (!a && !v.ok) {
    html += `<div class="banner warn"><b>Too little energy:</b> ${eStr(row.energyJ)} here; you set ${fx(S.shotCheck.minNoneFtlb, 0)} ft-lb.</div>`;
  }
  if (off) {
    const fit = magList(p).filter(mg => Math.abs(row.holdMrad / mpm(p, mg)) <= 10);
    html += `<div class="banner warn"><b>Off the reticle at ${fx(p.mag, 0)}×.</b> ${fit.length ? `Turn down to ${fit[fit.length - 1]}× or lower, ` : ''}or dial ${fx(Math.abs(clicksUp), 0)} clicks up.</div>`;
  }
  if (a && a.note) html += `<div class="banner info">${esc(a.note)}</div>`;
  const c0 = S.cond;
  if (c0.source === 'manual' && c0.pMode === 'alt' && !(num(c0.altM) > 0)) {
    html += `<div class="banner note"><b>Using sea-level air.</b> Get today's weather or enter your altitude: at 1,400 m the air is about 15 % thinner, which changes long holds.<br><button class="btn" type="button" data-go="weather">Weather and altitude</button></div>`;
  }
  const notes = [];
  if (!p.speedTrued) notes.push(`Speed ${vStr(p.v0)} is an estimate: past about 30 m the holds can be several cm out until you true it.`);
  if (!p.scopeHeightMeasured) notes.push(`Scope height ${fx(p.sightHeightCm, 1)} cm is a guess: measure it.`);
  if (a && spreadSigma(p).src.startsWith('an estimate')) notes.push('Your spread is an estimate: measure a group so take it or pass uses your real accuracy.');
  if (notes.length) html += `<div class="banner info">${notes.join('<br>')}<br><button class="btn" type="button" data-go="check">Check on paper</button></div>`;
  det.innerHTML = html;
}

// ---------------- sheets (plan 002) ----------------
function openSheet(html) {
  const d = $('sheet');
  $('sheetBody').innerHTML = html;
  hydrateIcons($('sheetBody'));
  if (!d.open) {
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    requestAnimationFrame(() => requestAnimationFrame(() => d.setAttribute('data-open', '')));
  }
}
function closeSheet() {
  const d = $('sheet');
  if (!d.open) return;
  d.removeAttribute('data-open');
  let done = false;
  const fin = () => { if (done) return; done = true; d.removeEventListener('transitionend', fin); if (d.close) d.close(); else d.removeAttribute('open'); };
  d.addEventListener('transitionend', fin);
  setTimeout(fin, 260);
}

let kp = '';
function openKeypad() {
  kp = '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];
  openSheet(`<div class="sheethead"><h2>Rangefinder distance</h2></div><div class="kpdisp" id="kpDisp">${fx(S.range, S.range % 1 ? 1 : 0)}<span>m</span></div>` +
    `<div class="keypad">${keys.map(k => `<button class="key" type="button" data-key="${k}" aria-label="${k === 'back' ? 'Delete' : k}">${k === 'back' ? icon('backspace') : k}</button>`).join('')}</div>` +
    `<button class="key ok" type="button" data-key="ok">Use this distance</button>`);
}
function keypadPress(k) {
  if (k === 'ok') { const v = num(kp); if (v > 0) setRange(v, 'rf'); closeSheet(); return; }
  if (k === 'back') kp = kp.slice(0, -1);
  else if (k === '.') { if (!kp.includes('.')) kp = (kp || '0') + '.'; }
  else if (kp.replace('.', '').length < 4) kp += k;
  $('kpDisp').innerHTML = `${kp || '0'}<span>m</span>`;
}

function openGuide() {
  const t = S.target;
  let h = `<div class="sheethead"><h2>Field guide</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div>` +
    `<p class="sub">Typical adults. Change sizes, kill zones and minimum energy in Setup, Animals.</p><div class="guide">`;
  for (const g of GROUPS) {
    const list = ANIMALS.filter(a => a.group === g.id).map(a => animalById(a.id));
    if (!list.length) continue;
    h += `<h3>${esc(g.name)}</h3>`;
    for (const a of list) {
      h += `<button type="button" class="species" role="radio" aria-checked="${t.animalId === a.id}" data-animal="${a.id}">${silhouetteThumb(a)}` +
        `<b>${esc(a.name)}</b><span>${fx(a.len, 0)} cm, ${esc(a.mass)}. Head ${fx(a.head, 1)} cm, heart-lung ${fx(a.heart, 1)} cm. Needs ${fx(a.ftlb, 0)} ft-lb.</span>` +
        `<i class="tick">${t.animalId === a.id ? icon('check') : ''}</i></button>`;
    }
  }
  openSheet(h + `</div>`);
}

let sizeMarks = 2.0, sizeDim = 'length';
function bySizeDims(a) {
  const g = animalGeometry(a, S.target.pose);
  return S.target.pose === 'front' ? [['height', 'Height', g.dims.height], ['width', 'Width', g.dims.width]]
    : [['length', 'Length', g.dims.length], ['height', 'Height', g.dims.height]];
}
function bySizeResult(a) {
  const dims = bySizeDims(a);
  if (!dims.find(d => d[0] === sizeDim)) sizeDim = dims[0][0];
  const p = P();
  return { dims, R: rangeFromSize(dims.find(d => d[0] === sizeDim)[2], sizeMarks, mpm(p, p.mag)) };
}
function openBySize() {
  const a = curAnimal();
  if (!a) { openSheet(`<div class="sheethead"><h2>Range by size</h2></div><p class="sub">Pick an animal first, in the strip at the top of the Shoot tab.</p><div class="btnrow"><button class="btn primary" type="button" data-close>OK</button></div>`); return; }
  const p = P(), { dims, R } = bySizeResult(a);
  openSheet(`<div class="sheethead"><h2>Range by size</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div>` +
    `<p class="sub">At ${fx(p.mag, 0)}×, count how many reticle marks the ${esc(a.name.toLowerCase())}'s ${sizeDim} covers in the scope.</p>` +
    `<div class="segline" role="radiogroup" aria-label="Which size">${dims.map(d => `<button type="button" role="radio" data-dim="${d[0]}" aria-checked="${d[0] === sizeDim}">${d[1]} ${fx(d[2], 0)} cm</button>`).join('')}</div>` +
    `<div class="sizebig"><button class="step" type="button" data-sz="-0.1" aria-label="A tenth of a mark less">${icon('minus')}</button>` +
    `<output id="szOut">${fx(sizeMarks, 1)}<small>marks</small></output><button class="step" type="button" data-sz="0.1" aria-label="A tenth of a mark more">${icon('plus')}</button></div>` +
    `<input type="range" id="szSlider" min="0.2" max="12" step="0.1" value="${sizeMarks}" aria-label="Marks covered">` +
    `<div class="sizeresult" id="szRes"></div>` +
    `<button class="btn primary" type="button" data-usesize="" style="width:100%">Use it</button>`);
  refreshBySize();
}
function refreshBySize() {
  const a = curAnimal(); if (!a || !$('szOut')) return;
  const { R } = bySizeResult(a);
  $('szOut').innerHTML = `${fx(sizeMarks, 1)}<small>marks</small>`;
  $('szSlider').value = sizeMarks;
  $('szRes').innerHTML = Number.isFinite(R) ? `About <b>${fx(R, 0)} m</b><br><span class="sub">give or take ${fx(0.12 * R, 0)} m: animals vary about 12 % in size</span>` : '';
  const btn = document.querySelector('[data-usesize]');
  if (btn) { btn.dataset.usesize = Number.isFinite(R) ? R.toFixed(1) : ''; btn.textContent = Number.isFinite(R) ? `Use ${fx(R, 0)} m` : 'Use it'; }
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
  const from = Math.max(2, num(c.from) || 10), to = Math.min(400, num(c.to) || 60), step = Math.max(0.5, num(c.step) || 5);
  for (let r = from; r <= to + 1e-9 && ranges.length < 200; r += step) ranges.push(Math.round(r * 100) / 100);
  const m = mpm(p, p.mag), pr = projOf(p), a = curAnimal(), zone = S.target.zone;
  let rows;
  try { rows = shotRows(p, ranges, a, zone); } catch (e) { $('chartTable').innerHTML = `<tr><td>${esc(e.message)}</td></tr>`; return; }
  const showW = (S.cond.windSpeed || 0) > 0;
  const lim = a ? takeItLimit(p, a, zone) : null;
  const sf0 = focusOf(p, ranges[0] || 20), clickMrad = scopeOf(p).clickMrad;
  $('chartSub').innerHTML = `${esc(p.name)}, ${esc(pr.name)}, ${vStr(p.v0)}, zero ${fx(p.zeroM, 0)} m, <b>${fx(p.mag, 0)}×</b> (1 mark = ${fx(m, 3)} mrad). ` +
    `Dial: ${scopeOf(p).clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA'} clicks from the zero. Focus: side-focus wheel${sf0.calibrated ? ', from your marks' : ''}.` +
    (a ? ` ${esc(a.name)}, ${zone === 'heart' ? 'heart-lung' : 'head'}: <b>${lim ? `take it out to ${lim} m` : 'pass at every distance'}</b>.` : '');
  let h = `<thead><tr><th>m</th><th>Hold</th><th>Dial</th><th>Focus${sf0.unit ? `<small class="u"> ${sf0.unit}</small>` : ''}</th><th class="c-cm">cm</th>${showW ? '<th>Wind</th>' : ''}<th class="c-j">${S.units.e === 'ftlb' ? 'ft-lb' : 'J'}</th>${a ? '<th>Shot</th>' : ''}</tr></thead><tbody>`;
  for (const r of rows) {
    if (!r.reached) { h += `<tr><td>${fx(r.range, 0)}</td><td colspan="5">not reached</td></tr>`; continue; }
    const row = r.row, vm = row.holdMrad / m, wm = row.windMrad / m;
    const cls = [row.energyJ < r.minJ ? 'low' : '', Math.abs(r.range - S.range) < 0.01 ? 'cur' : ''].join(' ').trim();
    const dc = dialClicks(row.holdMrad, showW ? row.windMrad : 0, clickMrad);
    h += `<tr class="${cls}"><td>${fx(r.range, r.range % 1 ? 1 : 0)}</td><td class="big">${Math.abs(vm) < 0.05 ? '0' : fx(Math.abs(vm), 1) + (vm > 0 ? ' over' : ' under')}</td>` +
      `<td>${dc.up ? `${Math.abs(dc.up)} ${dc.up > 0 ? 'up' : 'dn'}` : '0'}</td><td>${esc(focusOf(p, r.range).short)}</td>` +
      `<td class="c-cm">${Math.abs(row.holdCm) < 0.05 ? '0' : (row.holdCm > 0 ? '+' : '−') + fx(Math.abs(row.holdCm), 1)}</td>` +
      (showW ? `<td>${Math.abs(wm) < 0.05 ? '0' : fx(Math.abs(wm), 1) + (wm > 0 ? ' R' : ' L')}</td>` : '') +
      `<td class="c-j">${S.units.e === 'ftlb' ? fx(B.jToFtlb(row.energyJ), 1) : fx(row.energyJ, 1)}</td>` +
      (a ? `<td class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'Take' : 'Pass'}<span class="pct"> ${Math.round(r.p * 100)}%</span></td>` : '') + `</tr>`;
  }
  $('chartTable').innerHTML = h + '</tbody>';
  try {
    const hits = B.rangesForHolds(cfgFor(p, { windSpeed: 0 }), MARK_ROWS.map(([mk]) => mk * m), Math.min(160, Math.max(100, to)), 0.1);
    $('marksSub').textContent = `At ${fx(p.mag, 0)}×, no wind, today's weather.`;
    let t = '<thead><tr><th>Reticle point</th><th>On at</th></tr></thead><tbody>';
    MARK_ROWS.forEach(([mk, name], i) => {
      const hs = hits[i];
      if (!hs.length && mk < 0) return;
      t += `<tr><td>${esc(name)}</td><td>${hs.length ? hs.map(x => `${fx(x.range, 0)} m`).join(' and ') : 'not used'}</td></tr>`;
    });
    $('marksTable').innerHTML = t + '</tbody>';
  } catch (e) { $('marksTable').innerHTML = ''; }
}

// ---------------- weather ----------------
let clockAngle = null;
function renderWeather() {
  renderHeader();
  $('condStrip').innerHTML = condText();
  const c = S.cond;
  setVal('tC', fx(Math.abs(c.tC), 1)); setVal('rh', fx(c.rh, 0));
  if (c.tC !== 0) $('tBelow').setAttribute('aria-pressed', String(c.tC < 0));
  document.querySelectorAll('[data-pmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pmode === c.pMode)));
  $('pLbl').hidden = c.pMode === 'alt'; $('altLbl').hidden = c.pMode === 'station';
  $('pLbl').firstChild.textContent = c.pMode === 'sea' ? 'Sea-level pressure (hPa)' : 'Station pressure (hPa)';
  setVal('pIn', fx((c.pMode === 'sea' ? c.seaPa : c.pPa) / 100, 1)); setVal('altIn', fx(num(c.altM), 0));
  renderWeatherLight();
  setVal('windSpd', fx(S.units.wind === 'kmh' ? c.windSpeed * 3.6 : S.units.wind === 'mph' ? c.windSpeed * 2.23694 : c.windSpeed, 1));
  $('windUnit').value = S.units.wind;
  renderClock();
  setVal('angle', fx(Math.abs(c.angleDeg || 0), 0));
  const dir = (c.angleDeg || 0) < 0 ? -1 : (c.angleDeg || 0) > 0 ? 1 : (c.slopeDir || 1);
  document.querySelectorAll('[data-slope]').forEach(b => b.setAttribute('aria-checked', String(num(b.dataset.slope) === dir)));
  renderWxWind();
  if (c.fetchedAt && c.source === 'weather' && !$('wxStatus').dataset.busy) {
    $('wxStatus').textContent = `Weather from Open-Meteo, ${new Date(c.fetchedAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}${c.wx && Number.isFinite(c.wx.elev) ? `, ground ${fx(c.wx.elev, 0)} m above sea level` : ''}. The pressure shown is the actual (station) pressure.`;
  }
}
function setVal(id, v) { const el = $(id); if (document.activeElement !== el) el.value = v; }
function renderWeatherLight() {
  const a = atmoNow(); const prob = condProblem();
  $('densityNote').innerHTML = prob ? `<span class="warnc">${esc(prob)}</span>` :
    `Air density ${fx(B.airDensity(a), 3)} kg/m³ (${fx(B.airDensity(a) / 1.225 * 100, 0)} % of sea level), pressure used ${fx(a.pPa / 100, 1)} hPa, speed of sound ${fx(B.speedOfSound(a.tC), 0)} m/s.`;
}
function renderClock() {
  const box = $('clock'); const c = S.cond.windClock % 12;
  if (!box.dataset.built) {
    let h = '';
    for (let k = 1; k <= 12; k++) {
      const ang = (k % 12) * Math.PI / 6, rad = 106;
      h += `<button type="button" role="radio" data-clock="${k % 12}" style="left:${132 + rad * Math.sin(ang)}px;top:${132 - rad * Math.cos(ang)}px" aria-label="Wind from ${k} o'clock">${k}</button>`;
    }
    h += `<svg class="arrow" viewBox="0 0 264 264" aria-hidden="true"><g><line x1="132" y1="52" x2="132" y2="72" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/><path d="M132 86 l-9 -15 h18 z" fill="var(--accent)"/></g></svg>`;
    h += `<div class="ctr"><span>from</span><b id="clockName"></b><span id="clockFrac"></span></div>`;
    box.innerHTML = h; box.dataset.built = '1';
  }
  box.querySelectorAll('button[data-clock]').forEach(b => b.setAttribute('aria-checked', String(num(b.dataset.clock) === c)));
  let target = c * 30;
  if (clockAngle !== null) { while (target - clockAngle > 180) target -= 360; while (clockAngle - target > 180) target += 360; }
  clockAngle = target;
  box.querySelector('svg.arrow g').style.transform = `rotate(${target}deg)`;
  $('clockName').textContent = clockName(c);
  $('clockFrac').textContent = crossFraction(c);
}
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function renderWxWind() {
  const wx = S.cond.wx, el = $('wxWind');
  if (!wx || !Number.isFinite(wx.windSpeed)) { el.textContent = 'Get the weather to see the forecast wind. Wind at shoulder height is usually lower than the 10 m figure.'; return; }
  const from = wx.windFromDeg, dirName = DIRS[Math.round(from / 45) % 8];
  el.innerHTML = `Forecast: <b>${windDisp(wx.windSpeed)}</b> from <b>${dirName}</b> (${fx(from, 0)}°), gusts ${windDisp(wx.gust || 0)}, measured 10 m up.` +
    `<div class="btnrow"><button class="btn" type="button" id="useWxWind">Use ${windDisp(wx.windSpeed)}</button></div>` +
    `<label>I'm shooting towards<select id="shootDir"><option value="">choose</option>${DIRS.map((d, i) => `<option value="${i * 45}" ${S.cond.shootDir === i * 45 ? 'selected' : ''}>${d}</option>`).join('')}</select></label>`;
}
async function getPosition(opts) {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) { rej(new Error('this browser has no location access')); return; }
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
    if (!resp.ok) throw new Error('weather service error ' + resp.status);
    const j = await resp.json();
    const cu = j.current || {};
    if (!Number.isFinite(cu.surface_pressure)) throw new Error('no pressure in the weather data');
    Object.assign(S.cond, {
      tC: cu.temperature_2m, rh: cu.relative_humidity_2m, pMode: 'station', pPa: cu.surface_pressure * 100,
      seaPa: Number.isFinite(cu.pressure_msl) ? cu.pressure_msl * 100 : S.cond.seaPa, altM: Number.isFinite(j.elevation) ? j.elevation : S.cond.altM,
      source: 'weather', fetchedAt: Date.now(),
      wx: { windSpeed: cu.wind_speed_10m, windFromDeg: cu.wind_direction_10m, gust: cu.wind_gusts_10m, elev: j.elevation }
    });
    save(); delete st.dataset.busy; render();
  } catch (e) {
    delete st.dataset.busy;
    st.textContent = (e && e.code === 1) ? "Location permission was refused. Allow location for this app in the phone's settings, or type the values in."
      : `No weather (${e.message || 'offline'}). Use "No signal: GPS altitude", or type the values in.`;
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
    st.textContent = `GPS altitude ${fx(alt, 0)} m (give or take ${fx(pos.coords.altitudeAccuracy || 0, 0)} m). Pressure estimated from altitude. Type in the temperature.`;
    render();
  } catch (e) {
    delete st.dataset.busy;
    st.textContent = `No GPS altitude (${e.message || 'error'}). Type your altitude in.`;
  }
}
async function measureTilt(statusId = 'tiltStatus') {
  const st = $(statusId) || $('tiltStatus');
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') throw new Error('motion access was refused');
    }
    if (typeof DeviceOrientationEvent === 'undefined') throw new Error('no tilt sensor');
    st.textContent = 'Hold still, measuring for 2 seconds…';
    const vals = [];
    const h = e => { if (Number.isFinite(e.beta)) vals.push(e.beta); };
    window.addEventListener('deviceorientation', h);
    await new Promise(r => setTimeout(r, 2000));
    window.removeEventListener('deviceorientation', h);
    if (vals.length < 3) throw new Error('no readings from the sensor');
    vals.sort((x, y) => x - y);
    const mid = vals.slice(Math.floor(vals.length * 0.2), Math.ceil(vals.length * 0.8));
    const ang = mid.reduce((s, v) => s + v, 0) / mid.length;
    S.cond.angleDeg = Math.round(ang); S.cond.slopeDir = ang < 0 ? -1 : 1;
    save(); render();
    st.textContent = `Measured ${fx(ang, 1)}° ${ang >= 0 ? 'uphill' : 'downhill'}, phone flat on the scope, top edge toward the target.`;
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
  renderSetupLight();
  $('scopeSel').innerHTML = SCOPES.map(s => `<option value="${s.id}" ${s.id === p.scopeId ? 'selected' : ''}>Hawke ${esc(s.name)} (${s.code})</option>`).join('');
  const sc = scopeOf(p);
  setVal('magIn', fx(p.mag, 0)); setVal('calMag', fx(sc.calMag, 0));
  $('calMag').disabled = !!sc.ffp;
  setVal('sh', fx(p.sightHeightCm, 1)); setVal('zero', fx(p.zeroM, 0));
  $('shMeasured').checked = !!p.scopeHeightMeasured;
  $('sfUnit').value = p.sfUnit === 'm' ? 'm' : 'yd';
  setVal('sfMarks', p.sfMarks || '');
  renderSfNote();
  const base = SCOPES.find(s => s.id === p.scopeId) || SCOPES[0];
  $('scopeNote').innerHTML = sc.ffp ? 'First focal plane: the AMX marks are 1 mrad at every power.' :
    `Second focal plane: Hawke's AMX booklet puts the dots 1 mrad apart at 10×; at ${fx(p.mag, 0)}× one mark is ${fx(mpm(p, p.mag), 3)} mrad. Range ${base.min} to ${base.max}×, clicks ${base.clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA'}.` +
    (base.verified ? ' Checked against the booklet for this model.' : ' Calibration power assumed from the AMX booklet; check it on paper.');
  const za = p.zeroAtmo;
  $('zaOn').checked = !!za;
  setVal('zaT', za ? fx(za.tC, 0) : ''); setVal('zaP', za ? fx(za.pPa / 100, 0) : ''); setVal('zaRH', za ? fx(za.rh, 0) : '');
  const mine = S.myProjectiles, pel = PROJECTILES.filter(x => x.kind === 'pellet'), slg = PROJECTILES.filter(x => x.kind === 'slug');
  const opt = x => `<option value="${esc(x.id)}" ${x.id === p.projectileId ? 'selected' : ''}>${esc(x.name)}</option>`;
  $('projSel').innerHTML = (mine.length ? `<optgroup label="My library">${mine.map(opt).join('')}</optgroup>` : '') +
    `<optgroup label="Pellets (.22)">${pel.map(opt).join('')}</optgroup><optgroup label="Slugs (.22)">${slg.map(opt).join('')}</optgroup>`;
  const pr = projOf(p);
  $('projInfo').innerHTML = `BC <b>${fx(pr.bc, 4)}</b> ${esc(pr.model)}, <b>${fx(pr.gr, 2)}</b> gr (${fx(B.grToG(pr.gr), 3)} g), ${fx(pr.diaMm, 2)} mm, ${esc(pr.kind)}<br><span class="sub">${esc(B.MODEL_INFO[pr.model] || '')}. ${esc(pr.src || 'Your entry.')}</span>`;
  $('pnDel').hidden = !mine.find(x => x.id === p.projectileId);
  $('pnTableLbl').hidden = $('pnModel').value !== 'CUSTOM';
  const s = S.shotCheck, sg = spreadSigma(p);
  setVal('scThr', fx(s.threshold * 100, 0)); setVal('scWind', fx(s.windSd, 1)); setVal('scRange', fx(s.rangeSd, 1));
  setVal('scSpeed', fx(s.speedSd, 1)); setVal('scSigma', num(s.sigmaMrad) > 0 ? fx(num(s.sigmaMrad), 3) : ''); setVal('scMinNone', fx(s.minNoneFtlb, 0));
  $('scSigma').placeholder = `${fx(sg.v, 3)}, ${sg.src.startsWith('measured') ? 'measured' : 'estimate'}`;
  $('spreadNote').innerHTML = `Take it needs ${Math.round(s.threshold * 100)} % of shots inside the kill zone. Your spread is <b>${fx(sg.v, 3)} mrad</b>, ${esc(sg.src)}. Leave "Your spread" empty to use your measured groups.`;
  if (!$('anSel').options.length) $('anSel').innerHTML = ANIMALS.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('');
  if (!$('anSel').dataset.touched && S.target.animalId !== 'none') $('anSel').value = S.target.animalId;
  renderAnimalEditor();
  $('themeSel').value = S.theme; $('eUnit').value = S.units.e;
  $('verNote').textContent = `Version ${VERSION}${APP ? ' (Android app)' : ''}. ` + (APP ? 'Everything except "Get weather here" works with no signal.' : isStandalone() ? 'Installed: it works with no signal.' : `To use it with no signal, install it: ${installHowTo()}.`);
  $('credits').innerHTML = 'Animal silhouettes from PhyloPic, public domain: ' + creditsList().map(c => `${esc(c.taxon)} by ${esc(c.by)}`).join('; ') +
    '. Icons: Phosphor Icons (MIT). Typeface: Libre Franklin (SIL Open Font License). Weather: Open-Meteo.';
}
function renderAnimalEditor() {
  const id = $('anSel').value || ANIMALS[0].id;
  const a = animalById(id), base = ANIMALS.find(x => x.id === id);
  setVal('anLen', fx(a.len, 0)); setVal('anFtlb', fx(a.ftlb, 0)); setVal('anHead', fx(a.head, 1)); setVal('anHeart', fx(a.heart, 1));
  $('anLenLbl').firstChild.textContent = ['doves', 'small'].includes(a.group) ? 'Length, beak to tail (cm)' : 'Length, nose to rump (cm)';
  const edited = !!S.animalOverrides[id] && Object.keys(S.animalOverrides[id]).length;
  $('anNote').innerHTML = `${esc(ENERGY_SOURCES[base.group] || '')} Kill zones are cautious averages for adults; measure your own quarry if you can.${edited ? ' <b>Edited by you.</b>' : ''}`;
}
function renderSfNote() {
  const p = P(), cal = focusOf(p, 30).calibrated;
  const n = (p.sfMarks || '').split(/[\n;]/).filter(l => /\d\D+\d/.test(l)).length;
  $('sfNote').textContent = cal ? `Using your ${n} marks: for 30 m set the wheel to ${focusOf(p, 30).main}.`
    : n === 1 ? 'Add at least one more mark; until then the wheel\'s printed distances are used.'
    : 'Optional. Focus on a target at a measured distance until it is sharp and the reticle stays put when you move your head, then write the distance and what the wheel reads. Two or more marks are enough.';
}
function renderSetupLight() {
  const p = P(), pr = projOf(p);
  const e0 = 0.5 * pr.gr * B.GRAIN_KG * p.v0 * p.v0;
  $('v0Hint').innerHTML = `Muzzle energy with ${esc(pr.name)}: <b>${eStr(e0)}</b> (${eAlt(e0)}). Gamo's manual rates the .22 Coyote at 40 J (30 ft-lb); real speed depends on the pellet and the fill pressure.`;
}

// ---------------- check ----------------
const STEPS = [
  '<b>Measure the scope height</b> (tool below). Inside 20 m it decides most of the hold: 5 mm wrong moves the 10 m hold by about 2.5 mm.',
  '<b>Fill to your hunting pressure</b>. The Coyote is unregulated (max 232 bar), so do the paper work inside the pressure band you hunt with.',
  '<b>Set the side focus to each distance</b>, keep the reticle level and shoot off a solid rest, 5 shots a group, calm air.',
  '<b>Confirm the 20 m zero</b> with the crosshair centre. One click (0.1 mrad) moves the impact 2 mm at 20 m.',
  '<b>Measure your groups</b> with the printed target (above): they set how strict take it or pass is.',
  '<b>Check the reticle at the power you hunt with</b> (tool below): the AMX dots are 1 mrad apart only at exactly 10×.',
  '<b>True the trajectory</b> at your longest distance (45 to 55 m), crosshair centre on the bull. With no chronograph, let it adjust the speed.',
  '<b>Prove the holds</b> at 10, 30, 40 m and your longest distance at your hunting power. Near misses point to scope height; far misses to speed or BC.',
  '<b>Hunt inside what you proved</b>, and pass when the app says pass.'
];
function renderCheck() {
  renderHeader();
  $('checkSteps').innerHTML = STEPS.map(s => `<li>${s}</li>`).join('');
  document.querySelectorAll('[data-tvmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.tvmode === S.tvMode)));
  if (!$('rcMag').value) $('rcMag').value = fx(P().mag, 0);
  $('tvHoldLbl').firstChild.textContent = `Held (marks below centre at ${fx(P().mag, 0)}×)`;
  renderGroups(); renderTrue(); renderRc(); renderSh();
}
function renderGroups() {
  const p = P(), gs = p.groups || [];
  const sg = spreadSigma(p);
  let h = `<p class="sub">Spread used for take it or pass: <b>${fx(sg.v, 3)} mrad</b>, ${esc(sg.src)}.</p>`;
  if (gs.length) {
    h += '<ol class="groups">' + gs.map((g, i) => `<li>${new Date(g.when).toLocaleDateString()} at ${fx(g.R, 0)} m: ${g.n} shots, ${fx(g.esMm, 1)} mm group (${fx(g.esMm / g.R, 2)} mrad), spread ${fx(g.sigmaMrad, 3)} mrad ` +
      `<button class="btn" type="button" data-gdel="${i}" style="min-height:36px;padding:4px 10px">Remove</button></li>`).join('') + '</ol>';
  }
  $('groupsList').innerHTML = h;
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
  if (R < Math.max(30, 1.5 * p.zeroM)) html += `<div class="banner info">True at 30 m or more, well past the ${fx(p.zeroM, 0)} m zero; closer groups barely depend on speed.</div>`;
  const cfg = cfgFor(p, { windSpeed: 0, angleDeg: 0 });
  if (S.tvMode === 'v') {
    const v = B.trueVelocity(cfg, R, obs, heldMrad);
    if (v == null) html += `<div class="banner warn">No sensible speed matches that group. Check the distance, the hold and the direction.</div>`;
    else { const pr = projOf(p); html += `<div class="banner info">Speed that matches: <b>${fx(v, 1)} m/s (${fx(B.msToFps(v), 0)} fps)</b>, was ${fx(p.v0, 1)} m/s. Energy ${eStr(0.5 * pr.gr * B.GRAIN_KG * v * v)}.<br><button class="btn primary" type="button" id="tvApply" data-v="${v}">Use this speed</button></div>`; }
  } else {
    const bc = B.trueBC(cfg, R, obs, heldMrad);
    if (bc == null) html += `<div class="banner warn">No sensible BC matches that group. Check the inputs, or true the speed instead.</div>`;
    else html += `<div class="banner info">BC that matches: <b>${fx(bc, 4)}</b> (${esc(projOf(p).model)}), was ${fx(projOf(p).bc, 4)}.<br><button class="btn primary" type="button" id="tvApply" data-bc="${bc}">Save as a trued copy and use it</button></div>`;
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
    html += `<div class="banner info">1 mark = <b>${fx(meas, 3)} mrad</b> at the ${fx(mag, 0)}× setting (Hawke nominal ${fx(nominal, 3)}, ${fx((meas / nominal - 1) * 100, 1)} %). ${scopeOf(p).ffp ? '' : `That ring setting is really about ${fx(scopeOf(p).calMag / meas, 1)}×.`}<br><button class="btn primary" type="button" id="rcSave" data-mag="${mag}" data-v="${meas}">Use this for ${fx(mag, 0)}×</button></div>`;
  } else html += `<p class="sub">At 20 m, 1 mrad is 2.0 cm: at exactly 10× four marks cover 8.0 cm.</p>`;
  if (saved.length) html += `<p class="sub">Measured: ${saved.map(([k, v]) => `${k}× = ${fx(num(v), 3)} mrad <button class="btn" type="button" data-rcdel="${esc(k)}" style="min-height:36px;padding:4px 10px">Remove</button>`).join(' ')}</p>`;
  out.innerHTML = html;
}
function renderSh() {
  const out = $('shOut');
  const tot = num($('shTotal').value), tube = num($('shTube').value), bar = num($('shBarrel').value);
  if (!(tot > 0 && tube > 0 && bar > 0)) { out.innerHTML = '<p class="sub">Measure with calipers or a steel rule at the front scope ring, rifle level.</p>'; return; }
  const h = (tot - tube / 2 - bar / 2) / 10;
  out.innerHTML = h > 0 && h < 20 ? `<div class="banner info">Scope height <b>${fx(h, 2)} cm</b><br><button class="btn primary" type="button" id="shApply" data-v="${h}">Use this scope height</button></div>` : `<div class="banner warn">That gives ${fx(h, 1)} cm, which can't be right.</div>`;
}
function startMeasure() {
  const p = P(), pr = projOf(p);
  openMeasure({
    distance: S.range >= 10 ? Math.round(S.range) : 30, side: 160, calibre: pr.diaMm || 5.5, mag: fx(p.mag, 0), heldMarks: 0,
    onSave: g => { p.groups = [...(p.groups || []), g]; save(); render(); },
    onTrue: g => {
      showTab('check');
      $('tvR').value = fx(g.R, 0); $('tvCm').value = fx(Math.abs(g.cyMm) / 10, 1); $('tvDir').value = g.cyMm >= 0 ? '1' : '-1'; $('tvHold').value = fx(g.held, 1);
      renderTrue(); $('trueCard').scrollIntoView({ block: 'start' });
    }
  });
}

// ---------------- quick adjust: side focus, wind, slope ----------------
function renderAdjRow() {
  const p = P(), R = S.range, sf = focusOf(p, R), c = S.cond, ws = c.windSpeed || 0, ang = c.angleDeg || 0;
  const arrow = ws > 0 ? `<i class="windarrow" style="transform:rotate(${(c.windClock % 12) * 30 + 180}deg)">${icon('arrow-up')}</i>` : icon('wind');
  $('adjRow').innerHTML =
    `<button class="adj" type="button" data-adj="focus">${icon('eye')}<span>Side focus<b>${esc(sf.main)}</b></span></button>` +
    `<button class="adj" type="button" data-adj="wind">${arrow}<span>Wind<b>${ws > 0 ? windDisp(ws) : 'none'}</b></span></button>` +
    `<button class="adj" type="button" data-adj="slope">${icon('mountains')}<span>${Math.abs(ang) < 0.5 ? 'Slope' : ang > 0 ? 'Uphill' : 'Downhill'}<b>${Math.abs(ang) < 0.5 ? 'level' : `${fx(Math.abs(ang), 0)}°`}</b></span></button>`;
}
const keypadHTML = attr => ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back']
  .map(k => `<button class="key" type="button" ${attr}="${k}" aria-label="${k === 'back' ? 'Delete' : k}">${k === 'back' ? icon('backspace') : k}</button>`).join('');

let fk = '';
function openFocusSheet() { fk = ''; renderFocusSheet(); }
function renderFocusSheet() {
  const p = P(), R = S.range, sf = focusOf(p, R), marks = parseFocusMarks(p.sfMarks);
  const r0 = fx(R, R % 1 ? 1 : 0);
  openSheet(`<div class="sheethead"><h2>Side focus for ${r0} m</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div>` +
    `<div class="sfbig">${esc(sf.main)}<small>${sf.calibrated ? `from your ${marks.length} wheel marks` : `the printed ${sf.unit === 'm' ? 'metre' : 'yard'} mark for ${r0} m`}${sf.closest ? ', its closest focus' : ''}</small></div>` +
    `<h3>Teach it your wheel</h3>` +
    `<p class="sub">Focus on something at exactly ${r0} m until it is sharp and the reticle stays put on it when you move your head. Then type what the wheel reads and save.</p>` +
    `<div class="kpdisp" id="fkDisp">${fk || '0'}<span>on the wheel</span></div>` +
    `<div class="keypad">${keypadHTML('data-fkey')}</div>` +
    `<button class="key ok" type="button" data-fsave>Save for ${r0} m</button>` +
    (marks.length ? `<h3>Your wheel marks</h3><div class="marklist">${marks.map(mk => `<div><span><b>${fx(mk.d, mk.d % 1 ? 1 : 0)} m</b> reads ${fx(mk.reading, mk.reading % 1 ? 1 : 0)}</span><button class="btn" type="button" data-fdel="${mk.d}">Remove</button></div>`).join('')}</div>` +
      (marks.length < 2 ? '<p class="sub">Save one more distance and the app works out every distance in between.</p>' : '<p class="sub">Two near and one far mark cover the whole wheel best, for example 12, 25 and 50 m.</p>') : ''));
}
function focusKey(k) {
  if (k === 'back') fk = fk.slice(0, -1);
  else if (k === '.') { if (!fk.includes('.')) fk = (fk || '0') + '.'; }
  else if (fk.replace('.', '').length < 4) fk += k;
  const d = $('fkDisp'); if (d) d.innerHTML = `${fk || '0'}<span>on the wheel</span>`;
}
function setFocusMarks(list) {
  P().sfMarks = list.map(x => `${fx(x.d, x.d % 1 ? 1 : 0)} = ${fx(x.reading, x.reading % 1 ? 1 : 0)}`).join('\n');
  save();
}
function focusSave() {
  const v = num(fk); if (!Number.isFinite(v)) return;
  const R = Math.round(S.range * 2) / 2;
  setFocusMarks([...parseFocusMarks(P().sfMarks).filter(x => Math.abs(x.d - R) > 0.25), { d: R, reading: v }].sort((a, b) => a.d - b.d));
  fk = ''; render(); renderFocusSheet();
}
function focusDelete(d) {
  setFocusMarks(parseFocusMarks(P().sfMarks).filter(x => Math.abs(x.d - d) > 0.01).sort((a, b) => a.d - b.d));
  render(); renderFocusSheet();
}

const WIND_UNITS = { ms: { k: 1, step: 0.5, pre: [0, 1, 2, 3, 4, 5, 6, 8], label: 'm/s' }, kmh: { k: 3.6, step: 1, pre: [0, 5, 10, 15, 20, 25, 30], label: 'km/h' }, mph: { k: 2.23694, step: 1, pre: [0, 2, 4, 6, 8, 10, 15], label: 'mph' } };
function clockHTML(cur, attr, size = 200, rad = 78) {
  let h = '';
  for (let k = 1; k <= 12; k++) {
    const ang = (k % 12) * Math.PI / 6, c = size / 2;
    h += `<button type="button" role="radio" ${attr}="${k % 12}" aria-checked="${(k % 12) === cur}" style="left:${c + rad * Math.sin(ang)}px;top:${c - rad * Math.cos(ang)}px" aria-label="From ${k} o'clock">${k}</button>`;
  }
  return h;
}
function openWindSheet() { renderWindSheet(); }
function renderWindSheet() {
  const c = S.cond, u = WIND_UNITS[S.units.wind] || WIND_UNITS.ms, ws = c.windSpeed || 0, shown = ws * u.k, cl = c.windClock % 12;
  openSheet(`<div class="sheethead"><h2>Wind</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div>` +
    `<div class="sizebig"><button class="step" type="button" data-wstep="-1" aria-label="Less wind">${icon('minus')}</button><output>${fx(shown, u.step < 1 ? 1 : 0)}<small>${u.label}</small></output><button class="step" type="button" data-wstep="1" aria-label="More wind">${icon('plus')}</button></div>` +
    `<div class="quick presets">${u.pre.map(v => `<button type="button" data-wpre="${v / u.k}" class="${Math.abs(shown - v) < 0.01 ? 'on' : ''}">${v}</button>`).join('')}</div>` +
    `<p class="sub">It comes from: 12 is from the target, 3 from your right.</p>` +
    `<div class="clock mini" role="radiogroup" aria-label="Wind direction">${clockHTML(cl, 'data-wclock')}<div class="ctr"><span>from</span><b>${clockName(cl)}</b><span>${crossFraction(cl)}</span></div></div>` +
    `<button class="btn primary" type="button" data-close style="width:100%">Done</button>`);
}
function windSet(ms) { S.cond.windSpeed = Math.max(0, Math.min(30, Math.round(ms * 100) / 100)); save(); render(); renderWindSheet(); }
function windStep(dir) { const u = WIND_UNITS[S.units.wind] || WIND_UNITS.ms; windSet(((S.cond.windSpeed || 0) * u.k + dir * u.step) / u.k); }

function openSlopeSheet() { renderSlopeSheet(); }
function renderSlopeSheet() {
  const ang = S.cond.angleDeg || 0, dir = ang < 0 ? -1 : ang > 0 ? 1 : (S.cond.slopeDir || 1);
  openSheet(`<div class="sheethead"><h2>Uphill or downhill</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div>` +
    `<div class="sizebig"><button class="step" type="button" data-sstep="-1" aria-label="One degree less">${icon('minus')}</button><output>${fx(Math.abs(ang), 0)}°<small>${Math.abs(ang) < 0.5 ? 'level' : ang > 0 ? 'uphill' : 'downhill'}</small></output><button class="step" type="button" data-sstep="1" aria-label="One degree more">${icon('plus')}</button></div>` +
    `<div class="segline" role="radiogroup" aria-label="Uphill or downhill"><button type="button" role="radio" data-sdir="1" aria-checked="${dir > 0}">Uphill</button><button type="button" role="radio" data-sdir="-1" aria-checked="${dir < 0}">Downhill</button></div>` +
    `<div class="quick presets">${[0, 5, 10, 15, 20, 25, 30].map(v => `<button type="button" data-spre="${v}" class="${Math.abs(Math.abs(ang) - v) < 0.5 ? 'on' : ''}">${v}°</button>`).join('')}</div>` +
    `<button class="btn" type="button" data-tilt style="width:100%;margin-top:12px">${icon('mountains')}Measure with the phone on the scope</button>` +
    `<p class="sub" id="tiltStatus2">Use the angle your rangefinder shows, and the distance along the line of sight.</p>` +
    `<button class="btn primary" type="button" data-close style="width:100%;margin-top:6px">Done</button>`);
}
function slopeSet(a) { S.cond.angleDeg = Math.max(-60, Math.min(60, Math.round(a))); if (S.cond.angleDeg) S.cond.slopeDir = S.cond.angleDeg < 0 ? -1 : 1; save(); render(); renderSlopeSheet(); }

// ---------------- target view ----------------
let tReticle = null, tLastZoom = false;
function renderTarget() {
  renderHeader();
  const p = P(), R = S.range, face = FACES.find(f => f.id === S.tface) || FACES[0];
  $('faces').innerHTML = FACES.map(f => `<button type="button" class="chip sp" role="radio" data-face="${f.id}" aria-checked="${f.id === face.id}">${faceThumb(f)}<span>${esc(f.name)}</span></button>`).join('');
  document.querySelectorAll('[data-aimmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.aimmode === S.aimMode)));
  if (!tReticle) tReticle = new ReticleView($('tReticleBox'));
  const ans = $('tAnswer'), steps = $('tSteps');
  const prob = setupProblem(p) || condProblem();
  if (prob) { ans.innerHTML = `<div class="holdline">${esc(prob)}</div>`; steps.innerHTML = ''; return; }
  let sc;
  try { sc = shotRows(p, [R], { head: face.bullCm, heart: face.bullCm, ftlb: 0 }, 'head')[0]; } catch (e) { ans.innerHTML = `<div class="holdline">${esc(e.message)}</div>`; return; }
  if (!sc || !sc.reached) { ans.innerHTML = `<div class="holdline">The pellet does not reach ${fx(R, 0)} m.</div>`; steps.innerHTML = ''; return; }
  const row = sc.row, scope = scopeOf(p), m = mpm(p, p.mag);
  const vMarks = row.holdMrad / m, hMarks = row.windMrad / m, dv = describeVertical(vMarks);
  const dial = dialClicks(row.holdMrad, row.windMrad, scope.clickMrad), sf = focusOf(p, R);
  const dialMode = S.aimMode === 'dial', windy = Math.abs(row.driftCm) >= 0.05;
  const kk = ellipseK(S.shotCheck.threshold), groupCm = 2 * kk * Math.max(sc.sp.sx, sc.sp.sy);
  const pct = sc.p > 0.995 ? 'over 99' : Math.round(sc.p * 100);
  const thr = Math.round(S.shotCheck.threshold * 100);
  const upTxt = dial.up ? `${Math.abs(dial.up)} ${dial.up > 0 ? 'up' : 'down'}` : '';
  const windTxt = windy ? `${fx(Math.abs(hMarks), 1)} ${Math.abs(hMarks) > 0.95 && Math.abs(hMarks) < 1.05 ? 'mark' : 'marks'} ${hMarks > 0 ? 'right' : 'left'}` : '';
  const big = dialMode ? (upTxt ? `Dial ${upTxt}` : 'No dialling') : dv.point;
  const small = dialMode ? (upTxt ? 'clicks' : '') : dv.fine;
  ans.innerHTML = `<div class="point long">${esc(big)}${small ? `<small>${esc(small)}</small>` : ''}</div>` +
    `<div class="verdict none" role="status">${pct} %<small>in the bull</small></div>` +
    `<div class="holdline">${dialMode ? `Then the crosshair centre on the bull${windy ? `, held <b>${windTxt}</b> for wind` : ''}`
      : `${Math.abs(vMarks) < 0.15 ? 'Hold dead on' : `Hold <b>${fx(Math.abs(vMarks), 1)} ${vMarks > 0 ? 'over' : 'under'}</b>${Math.abs(row.holdCm) >= 0.05 ? ` (${fx(Math.abs(row.holdCm), 1)} cm)` : ''}`}${windy ? `, <b>${windTxt}</b>` : ''}`}</div>` +
    `<div class="dialrow"><span>${thr} % of shots inside <b>${fx(groupCm, 1)} cm</b></span><span>Side focus <b>${esc(sf.main)}</b></span></div>`;

  // the plate: the paper at the hold (or centred when the elevation is dialled)
  const k = 10 / (R * m), aimY = dialMode ? 0 : vMarks, aimX = -hMarks;
  const boxW = $('tReticleBox').getBoundingClientRect().width || 300;
  const FULL = 15.2, kzPx = face.bullCm * k * boxW / (2 * FULL), aimMax = Math.max(Math.abs(aimY), Math.abs(aimX));
  const want = S.tZoomPref == null ? kzPx < 24 : S.tZoomPref;
  const viewR = Math.max(FULL / Math.max(2.5, kzPx > 0 ? 24 / kzPx : 2.5), aimMax + 1.6, 2.4);
  const zoom = want && viewR < FULL * 0.8, factor = Math.round(FULL / viewR * 2) / 2;
  tLastZoom = zoom;
  tReticle.setZoom(zoom ? viewR : false);
  const zb = $('tZoomBtn');
  zb.setAttribute('aria-pressed', String(zoom));
  zb.setAttribute('aria-label', zoom ? `Zoomed ${fx(factor, 1)} times on the centre; show the whole reticle` : 'Zoom in on the centre');
  zb.innerHTML = zoom ? `<span>×${factor % 1 ? fx(factor, 1) : factor}</span>` : icon('magnifying-glass-plus');
  zb.hidden = !zoom && aimMax + 1.6 >= FULL * 0.8;
  const geo = faceGeometry(face);
  tReticle.update({ aimX, aimY, cmToMarks: k, animal: { geo, zone: 'head', killCm: face.bullCm, key: face.id, hideZone: true }, spread: { rx: kk * sc.sp.sx, ry: kk * sc.sp.sy } });
  const pxPerCm = k * boxW / (2 * tReticle.R), L = niceBar(pxPerCm);
  $('tZone').innerHTML = `<b>Bull</b>${fx(face.bullCm * 10, 0)} mm`;
  $('tSpread').innerHTML = `<b><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9"/></svg>${thr} %</b>of shots`;
  $('tScale').innerHTML = `<i style="width:${fx(L * pxPerCm, 1)}px"></i>${L} cm`;

  // the shot, step by step
  const list = [
    { t: 'Power', v: `${fx(p.mag, 0)}×`, s: scope.ffp ? '' : Math.abs(p.mag - scope.calMag) < 0.01 ? 'the marks are 1 mrad at this power' : `one mark is ${fx(m, 3)} mrad at this power`,
      a: `<button class="iconbtn" type="button" data-act="magdn" aria-label="Lower the power">${icon('minus')}</button><button class="iconbtn" type="button" data-act="magup" aria-label="Raise the power">${icon('plus')}</button>` },
    { t: 'Side focus', v: sf.main, s: sf.calibrated ? 'from your wheel marks' : 'printed mark; teach it your wheel for an exact setting', a: `<button class="btn" type="button" data-act="focus">Teach</button>` },
    dialMode ? { t: 'Elevation', v: upTxt ? `Dial ${upTxt}` : 'No clicks', s: `from your ${fx(p.zeroM, 0)} m zero (${fx(Math.abs(row.holdMrad), 2)} mrad); back to zero afterwards` }
      : { t: 'Elevation', v: dv.point + (dv.fine ? `, ${dv.fine}` : ''), s: `${fx(Math.abs(vMarks), 1)} marks ${vMarks >= 0 ? 'over' : 'under'}, ${fx(Math.abs(row.holdCm), 1)} cm ${row.holdCm >= 0 ? 'high' : 'low'}` },
    { t: 'Wind', v: windy ? `Hold ${windTxt}` : 'None set', s: windy ? `${fx(Math.abs(row.driftCm), 1)} cm, or dial ${Math.abs(dial.right)} ${dial.right > 0 ? 'right' : 'left'}` : 'set it when the grass or flags move', a: `<button class="btn" type="button" data-act="wind">Wind</button>` },
    { t: 'Shoot', v: dialMode ? 'Crosshair centre on the bull' : `${dv.point} on the bull`, s: `${thr} % of shots should land inside ${fx(groupCm, 1)} cm, ${pct} % in the ${fx(face.bullCm * 10, 0)} mm bull. Then measure the group below.` }
  ];
  steps.innerHTML = list.map(st => `<li><span class="st-t">${st.t}</span><span class="st-v">${esc(st.v)}${st.s ? `<small>${esc(st.s)}</small>` : ''}</span>${st.a ? `<span class="st-a">${st.a}</span>` : ''}</li>`).join('');
}

// ---------------- render dispatch ----------------
function renderDock() {
  const d = $('rangeDock'), on = tab === 'shoot' || tab === 'check';
  d.hidden = !on;
  document.body.classList.toggle('docked', on);
  if (!on) return;
  d.classList.toggle('hunt', tab === 'shoot');
  d.classList.toggle('target', tab === 'check');
  $('rangeNum').textContent = fx(S.range, S.range % 1 ? 1 : 0);
  $('rangeSrc').textContent = S.rangeSource === 'size' ? 'By size' : 'Range';
  if (tab === 'shoot') renderAdjRow(); else renderQuick();
}
function render() {
  document.body.classList.toggle('shoot', tab === 'shoot');
  renderDock();
  renderInstallBar();
  if (tab === 'shoot') renderShoot();
  else if (tab === 'chart') renderChart();
  else if (tab === 'weather') renderWeather();
  else if (tab === 'setup') renderSetup();
  else if (tab === 'check') { renderTarget(); renderCheck(); }
}

// ---------------- events ----------------
function setRange(r, src) {
  if (!Number.isFinite(r)) return;
  S.range = Math.max(1, Math.min(400, Math.round(r * 10) / 10));
  if (src) S.rangeSource = src;
  save(); render();
}
function bind() {
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('magDown').addEventListener('click', () => stepMag(-1));
  $('magUp').addEventListener('click', () => stepMag(1));
  $('magBtn').addEventListener('click', () => {
    const p = P();
    openSheet(`<div class="sheethead"><h2>Magnification</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div><p class="sub">Set it to the number on the zoom ring.</p>` +
      `<div class="maggrid">${magList(p).map(m => `<button type="button" data-mag="${m}" class="${m === p.mag ? 'on' : ''}">${m}×</button>`).join('')}</div>`);
  });
  $('profileBtn').addEventListener('click', () => {
    openSheet(`<div class="sheethead"><h2>Profiles</h2><button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button></div><div class="list">` +
      S.profiles.map(x => `<button class="btn" type="button" data-prof="${esc(x.id)}">${x.id === S.activeId ? icon('check') : ''}${esc(x.name)}</button>`).join('') +
      `</div><button class="btn" type="button" data-go="setup">Manage profiles</button>`);
  });
  const sheet = $('sheet');
  sheet.addEventListener('click', e => {
    if (e.target === sheet) { closeSheet(); return; }
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.key) { keypadPress(t.dataset.key); return; }
    if (t.dataset.fkey) { focusKey(t.dataset.fkey); return; }
    if ('fsave' in t.dataset) { focusSave(); return; }
    if (t.dataset.fdel) { focusDelete(num(t.dataset.fdel)); return; }
    if (t.dataset.wstep) { windStep(num(t.dataset.wstep)); return; }
    if (t.dataset.wpre) { windSet(num(t.dataset.wpre)); return; }
    if (t.dataset.wclock) { S.cond.windClock = num(t.dataset.wclock); save(); render(); renderWindSheet(); return; }
    if (t.dataset.sstep) { slopeSet((S.cond.angleDeg || 0) + num(t.dataset.sstep) * (S.cond.slopeDir || 1)); return; }
    if (t.dataset.spre) { slopeSet(num(t.dataset.spre) * (S.cond.slopeDir || 1)); return; }
    if (t.dataset.sdir) { S.cond.slopeDir = num(t.dataset.sdir); slopeSet(S.cond.slopeDir * Math.abs(S.cond.angleDeg || 0)); return; }
    if ('tilt' in t.dataset) { measureTilt('tiltStatus2').then(() => { if ($('sheet').open && $('tiltStatus2')) renderSlopeSheet(); }); return; }
    if ('close' in t.dataset) { closeSheet(); return; }
    if (t.dataset.mag) { P().mag = num(t.dataset.mag); save(); closeSheet(); render(); }
    else if (t.dataset.prof) { S.activeId = t.dataset.prof; save(); closeSheet(); render(); }
    else if (t.dataset.go) { closeSheet(); showTab(t.dataset.go); }
    else if (t.dataset.animal) { S.target.animalId = t.dataset.animal; save(); closeSheet(); renderStrip(); renderShoot(); }
    else if (t.dataset.dim) { sizeDim = t.dataset.dim; openBySize(); }
    else if (t.dataset.sz) { sizeMarks = Math.max(0.2, Math.min(12, Math.round((sizeMarks + num(t.dataset.sz)) * 10) / 10)); refreshBySize(); }
    else if ('usesize' in t.dataset && t.dataset.usesize) { setRange(num(t.dataset.usesize), 'size'); closeSheet(); }
  });
  sheet.addEventListener('input', e => { if (e.target.id === 'szSlider') { sizeMarks = num(e.target.value); refreshBySize(); } });
  sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
  $('strip').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'guide') { openGuide(); return; }
    S.target.animalId = b.dataset.animal; S.zoomPref = null; save(); renderStrip(); renderShoot();
  });
  document.querySelectorAll('[data-zone]').forEach(b => b.addEventListener('click', () => { S.target.zone = b.dataset.zone; S.zoomPref = null; save(); renderShoot(); }));
  document.querySelectorAll('[data-pose]').forEach(b => b.addEventListener('click', () => { S.target.pose = b.dataset.pose; save(); renderShoot(); }));
  $('rangeBtn').addEventListener('click', openKeypad);
  $('bySizeBtn').addEventListener('click', openBySize);
  $('adjRow').addEventListener('click', e => {
    const b = e.target.closest('[data-adj]'); if (!b) return;
    if (b.dataset.adj === 'focus') openFocusSheet(); else if (b.dataset.adj === 'wind') openWindSheet(); else openSlopeSheet();
  });
  $('faces').addEventListener('click', e => { const b = e.target.closest('[data-face]'); if (!b) return; S.tface = b.dataset.face; S.tZoomPref = null; save(); render(); });
  document.querySelectorAll('[data-aimmode]').forEach(b => b.addEventListener('click', () => { S.aimMode = b.dataset.aimmode; save(); render(); }));
  $('tZoomBtn').addEventListener('click', () => { S.tZoomPref = !tLastZoom; save(); render(); });
  $('tSteps').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'magdn') stepMag(-1); else if (a === 'magup') stepMag(1); else if (a === 'focus') openFocusSheet(); else if (a === 'wind') openWindSheet();
  });
  document.querySelectorAll('.step[data-step]').forEach(b => b.addEventListener('click', () => setRange(Math.round(S.range) + num(b.dataset.step), 'rf')));
  $('quick').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'bysize') { openBySize(); return; }
    setRange(num(b.dataset.r), 'rf');
  });
  $('zoomBtn').addEventListener('click', () => { S.zoomPref = !lastZoom; save(); renderShoot(); });
  $('details').addEventListener('click', e => { const t = e.target.closest('button'); if (t && t.dataset.go) showTab(t.dataset.go); });
  $('installBar').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'installBtn') doInstall();
    else if (t.id === 'installLater') { S.installDismissed = true; save(); renderInstallBar(); }
  });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (tab === 'shoot') renderShoot(); }, 120); });
  for (const [id, k] of [['chFrom', 'from'], ['chTo', 'to'], ['chStep', 'step']]) {
    $(id).addEventListener('change', () => { const v = num($(id).value); if (v > 0) { S.chart[k] = v; save(); renderChart(); } });
  }
  $('printBtn').addEventListener('click', () => { if (APP && APP.print) APP.print(); else window.print(); });
  $('wxFetch').addEventListener('click', fetchWeather);
  $('wxGps').addEventListener('click', gpsAltitude);
  const condNum = (id, fn) => $(id).addEventListener('input', () => {
    const v = num($(id).value);
    if (Number.isFinite(v)) { fn(v); if (S.cond.source === 'weather' || S.cond.source === 'gps') S.cond.source = 'edited'; save(); renderWeatherLight(); $('condStrip').innerHTML = condText(); }
  });
  condNum('tC', v => { S.cond.tC = v < 0 ? v : ($('tBelow').getAttribute('aria-pressed') === 'true' ? -v : v); });
  $('tBelow').addEventListener('click', () => {
    const neg = $('tBelow').getAttribute('aria-pressed') !== 'true';
    $('tBelow').setAttribute('aria-pressed', String(neg));
    S.cond.tC = neg ? -Math.abs(S.cond.tC) : Math.abs(S.cond.tC);
    if (S.cond.source === 'weather' || S.cond.source === 'gps') S.cond.source = 'edited';
    save(); renderWeatherLight(); $('condStrip').innerHTML = condText();
  });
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
    S.cond.windSpeed = S.units.wind === 'kmh' ? v / 3.6 : S.units.wind === 'mph' ? v / 2.23694 : v; save(); $('condStrip').innerHTML = condText();
  });
  $('windUnit').addEventListener('change', () => { S.units.wind = $('windUnit').value; save(); renderWeather(); });
  $('clock').addEventListener('click', e => { const b = e.target.closest('button[data-clock]'); if (b) { S.cond.windClock = num(b.dataset.clock); save(); renderClock(); $('condStrip').innerHTML = condText(); } });
  $('wxWind').addEventListener('click', e => { if (e.target.id === 'useWxWind' && S.cond.wx) { S.cond.windSpeed = S.cond.wx.windSpeed; save(); renderWeather(); } });
  $('wxWind').addEventListener('change', e => {
    if (e.target.id === 'shootDir' && S.cond.wx) {
      const d = num(e.target.value); if (!Number.isFinite(d)) return;
      S.cond.shootDir = d;
      const rel = ((S.cond.wx.windFromDeg - d) % 360 + 360) % 360;
      S.cond.windClock = Math.round(rel / 30) % 12;
      save(); renderWeather();
    }
  });
  $('angle').addEventListener('input', () => {
    const v = num($('angle').value);
    if (!Number.isFinite(v) || Math.abs(v) > 60) return;
    if (v < 0) S.cond.slopeDir = -1;
    S.cond.angleDeg = (S.cond.slopeDir || 1) * Math.abs(v); save(); $('condStrip').innerHTML = condText();
  });
  document.querySelectorAll('[data-slope]').forEach(b => b.addEventListener('click', () => {
    S.cond.slopeDir = num(b.dataset.slope); S.cond.angleDeg = S.cond.slopeDir * Math.abs(S.cond.angleDeg || 0); save(); renderWeather();
  }));
  $('tiltBtn').addEventListener('click', () => measureTilt());
  const pNum = (id, fn, after) => $(id).addEventListener('input', () => { const v = num($(id).value); if (Number.isFinite(v)) { fn(P(), v); save(); if (after) after(); } });
  $('profSel').addEventListener('change', () => { S.activeId = $('profSel').value; save(); renderSetup(); });
  $('profName').addEventListener('input', () => { P().name = $('profName').value.slice(0, 40) || 'Profile'; save(); renderHeader(); });
  $('profNew').addEventListener('click', () => { const p = { ...clone(DEFAULT_PROFILE), id: uid(), name: 'New profile', groups: [] }; S.profiles.push(p); S.activeId = p.id; save(); renderSetup(); });
  $('profDup').addEventListener('click', () => { const p = { ...clone(P()), id: uid() }; p.name = (p.name + ' copy').slice(0, 40); S.profiles.push(p); S.activeId = p.id; save(); renderSetup(); });
  $('profDel').addEventListener('click', () => {
    if (S.profiles.length < 2) { alert('Keep at least one profile.'); return; }
    if (!confirm(`Delete the profile "${P().name}"? This can't be undone.`)) return;
    S.profiles = S.profiles.filter(x => x.id !== S.activeId); S.activeId = S.profiles[0].id; save(); renderSetup();
  });
  $('rifleName').addEventListener('input', () => { P().rifle = $('rifleName').value.slice(0, 80); save(); });
  pNum('v0', (p, v) => { const ms = S.units.v === 'fps' ? B.fpsToMs(v) : v; if (ms > 20 && ms < 600) p.v0 = ms; }, renderSetupLight);
  $('vUnit').addEventListener('change', () => { S.units.v = $('vUnit').value; save(); renderSetup(); });
  pNum('rifleJ', (p, v) => { if (v > 0) p.rifleEnergyJ = v; });
  $('v0Trued').addEventListener('change', () => { P().speedTrued = $('v0Trued').checked; save(); });
  $('v0FromJ').addEventListener('click', () => {
    const p = P(), pr = projOf(p);
    if (!(p.rifleEnergyJ > 0)) return;
    p.v0 = Math.round(Math.sqrt(2 * p.rifleEnergyJ / (pr.gr * B.GRAIN_KG)) * 10) / 10; p.speedTrued = false; save(); renderSetup();
  });
  $('scopeSel').addEventListener('change', () => { const p = P(); p.scopeId = $('scopeSel').value; p.calMag = null; const sc = scopeOf(p); p.mag = Math.max(sc.min, Math.min(sc.max, p.mag)); save(); renderSetup(); });
  pNum('magIn', (p, v) => { const sc = scopeOf(p); if (v >= sc.min && v <= sc.max) p.mag = v; }, renderHeader);
  pNum('calMag', (p, v) => { if (v > 0 && v <= 60) p.calMag = v; });
  pNum('sh', (p, v) => { if (v >= 0 && v < 20) p.sightHeightCm = v; });
  pNum('zero', (p, v) => { if (v >= 2 && v < 300) p.zeroM = v; });
  $('shMeasured').addEventListener('change', () => { P().scopeHeightMeasured = $('shMeasured').checked; save(); });
  $('sfUnit').addEventListener('change', () => { P().sfUnit = $('sfUnit').value; save(); renderSfNote(); });
  $('sfMarks').addEventListener('input', () => { P().sfMarks = $('sfMarks').value.slice(0, 600); save(); renderSfNote(); });
  const zaRead = () => {
    const p = P();
    if (!$('zaOn').checked) { p.zeroAtmo = null; save(); return; }
    const t = num($('zaT').value), pr = num($('zaP').value), rh = num($('zaRH').value), a = atmoNow();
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
  const scNum = (id, fn) => $(id).addEventListener('change', () => { fn(num($(id).value)); save(); renderSetup(); });
  scNum('scThr', v => { if (v >= 50 && v <= 99) S.shotCheck.threshold = v / 100; });
  scNum('scWind', v => { if (v >= 0 && v <= 10) S.shotCheck.windSd = v; });
  scNum('scRange', v => { if (v >= 0 && v <= 20) S.shotCheck.rangeSd = v; });
  scNum('scSpeed', v => { if (v >= 0 && v <= 30) S.shotCheck.speedSd = v; });
  scNum('scSigma', v => { S.shotCheck.sigmaMrad = v > 0 && v < 5 ? v : null; });
  scNum('scMinNone', v => { if (v >= 0 && v <= 100) S.shotCheck.minNoneFtlb = v; });
  $('anSel').addEventListener('change', () => { $('anSel').dataset.touched = '1'; renderAnimalEditor(); });
  const anNum = (id, key, min, max) => $(id).addEventListener('change', () => {
    const v = num($(id).value), aid = $('anSel').value;
    if (v >= min && v <= max) { S.animalOverrides[aid] = { ...(S.animalOverrides[aid] || {}), [key]: v }; save(); }
    renderAnimalEditor();
  });
  anNum('anLen', 'len', 5, 150); anNum('anFtlb', 'ftlb', 1, 200); anNum('anHead', 'head', 0.3, 20); anNum('anHeart', 'heart', 0.5, 40);
  $('anReset').addEventListener('click', () => { delete S.animalOverrides[$('anSel').value]; save(); renderAnimalEditor(); });
  $('themeSel').addEventListener('change', () => { S.theme = $('themeSel').value; save(); applyTheme(); });
  $('eUnit').addEventListener('change', () => { S.units.e = $('eUnit').value; save(); renderSetup(); });
  $('expCopy').addEventListener('click', async () => {
    if (APP && APP.copy) { APP.copy(JSON.stringify(S)); $('bkMsg').textContent = 'Backup copied. Paste it into a note or a message to yourself.'; return; }
    try { await navigator.clipboard.writeText(JSON.stringify(S)); $('bkMsg').textContent = 'Backup copied. Paste it into a note or a message to yourself.'; }
    catch (e) { $('impText').value = JSON.stringify(S); $('bkMsg').textContent = 'Copying was blocked; the backup is in the box above, select and copy it.'; }
  });
  $('expShare').addEventListener('click', async () => {
    const text = JSON.stringify(S);
    if (APP && APP.share) { APP.share(text); return; }
    if (navigator.share) { try { await navigator.share({ title: 'Holdover backup', text }); } catch (e) { /* cancelled */ } }
    else { $('impText').value = text; $('bkMsg').textContent = 'Sharing is not available here; the backup is in the box above.'; }
  });
  $('impBtn').addEventListener('click', () => {
    try {
      const s = JSON.parse($('impText').value);
      if (!s || !Array.isArray(s.profiles)) throw new Error('not a backup');
      if (!confirm('Replace your current profiles, animals and groups with this backup?')) return;
      S = migrate(s); save(); applyTheme(); $('bkMsg').textContent = 'Restored.'; renderSetup();
    } catch (e) { $('bkMsg').textContent = 'That text is not a Holdover backup.'; }
  });
  $('printTarget').addEventListener('click', () => { location.href = 'target.html'; });
  $('measureBtn').addEventListener('click', startMeasure);
  $('groupsList').addEventListener('click', e => {
    const t = e.target.closest('[data-gdel]'); if (!t) return;
    const p = P(); p.groups.splice(num(t.dataset.gdel), 1); save(); renderCheck();
  });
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
    $('shOut').innerHTML = `<div class="banner info">Scope height set to ${fx(p.sightHeightCm, 2)} cm.</div>`;
  });
}

// ---------------- start ----------------
applyTheme();
hydrateIcons();
bind();
renderStrip();
showTab(tab, false);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* not granted */ });
if (!APP && 'serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline install not available */ });
}
window.__holdover = { get state() { return S; }, B };
