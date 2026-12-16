import * as B from './ballistics.js';
import { SCOPES, PROJECTILES, DEFAULT_PROFILE, CHART_DEFAULT } from './data.js';
import { ReticleView, describeVertical } from './reticle.js';
import { ANIMALS, GROUPS, ENERGY_SOURCES, animalGeometry, silhouetteThumb, creditsList } from './animals.js';
import { hitProbability, ellipseK, spreadAt, verdict, rangeFromSize } from './shotcheck.js';
import { pooledSigma } from './groupmath.js';
import { openMeasure } from './measure.js';
import { icon } from './icons.js';
import { dialClicks, focusSetting, parseFocusMarks, turretText, turretMove, holdAfterTurret, clicksText, dialAdvice } from './scopeset.js';
import { BREAK_MS, breakText, SHOULDER, WIND_FEEL, windFeel, takeAdvice, speedFit, newPelletSpeed } from './fieldcheck.js';
import { shortName, correction, predictZero, dialWords, reindexZeros } from './zeroswitch.js';
import { COYOTE_AIR, airNow, airStatus, shotsLeft, logShots, logFill, logGauge, logTank, undoLast, fillsLeft, fills, usualFill, refillOf } from './air.js';
import { FACES, faceGeometry, faceThumb } from './targets.js';

const VERSION = '2.5.0';
// Inside the Android app (APK) the page runs in a WebView that exposes this bridge.
const APP = (typeof window !== 'undefined' && window.AndroidHost) ? window.AndroidHost : null;
const KEY = 'holdover.v1';
const $ = id => document.getElementById(id);
const num = v => { const n = parseFloat(String(v ?? '').trim().replace(',', '.').replace('−', '-')); return Number.isFinite(n) ? n : NaN; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fx = (n, d = 1) => Number.isFinite(n) ? (Math.abs(n) < 0.5 * 10 ** -d ? (0).toFixed(d) : n.toFixed(d)) : '-';
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = o => JSON.parse(JSON.stringify(o));
const DEFAULT_SIGMA = 0.28; // mrad, about a 2.5 cm five-shot group at 30 m: an estimate until groups are measured

// ---------------- state ----------------
// Every profile carries its ammo (each with its own speed and its own zero, a turret position on the caps),
// where the caps really are (elevation and windage), and the air log. The ammo in use when this came in keeps
// the caps' zero: that is the zero the scope was set for.
function normProfile(p) {
  const q = { ...clone(DEFAULT_PROFILE), ...p, subtension: p.subtension || {}, groups: Array.isArray(p.groups) ? p.groups : [] };
  q.turret = Number.isFinite(p.turret) ? Math.round(p.turret) : 0;
  q.turretW = Number.isFinite(p.turretW) ? Math.round(p.turretW) : 0;
  const entry = zero => ({ id: q.projectileId, v0: q.v0, speedTrued: !!q.speedTrued, speedTruedAt: q.speedTruedAt || null, zero });
  q.loads = Array.isArray(q.loads) ? q.loads.filter(l => l && l.id) : [];
  if (!q.loads.length) q.loads = [entry({ up: 0, right: 0, src: q.zeroCheckedAt ? 'checked' : 'caps', at: q.zeroCheckedAt || null })];
  if (!q.loads.find(l => l.id === q.projectileId)) q.loads.unshift(entry(null));
  q.groups = q.groups.map(g => g.load ? g : { ...g, load: q.loads[0].id });
  q.air = { log: [], ...(p.air || {}) };
  return q;
}
function defaultState() {
  const p = normProfile({ ...clone(DEFAULT_PROFILE), id: uid(), groups: [] });
  return {
    v: 2, profiles: [p], activeId: p.id, myProjectiles: [],
    cond: { tC: 20, rh: 40, pMode: 'alt', pPa: 101325, seaPa: 101325, altM: 0, source: 'manual', fetchedAt: null,
            windSpeed: 0, windClock: 3, angleDeg: 0, slopeDir: 1, wx: null, shootDir: null },
    range: 30, rangeSource: 'rf', chart: { ...CHART_DEFAULT }, units: { v: 'ms', e: 'J', wind: 'ms' },
    theme: 'auto', tvMode: 'v', zoomPref: null, tface: 'holdover', tZoomPref: null,
    target: { animalId: 'laughing-dove', zone: 'head', pose: 'side' },
    animalOverrides: {},
    shotCheck: { threshold: 0.8, windSd: 1.0, rangeSd: 0.5, speedSd: 4, sigmaMrad: null, minNoneFtlb: 10 },
    installDismissed: false,
    lastSeen: null, backCheck: null // when the app was last in use; the check card after a break
  };
}
function migrate(s) {
  const d = defaultState();
  const out = { ...d, ...s, cond: { ...d.cond, ...(s.cond || {}) }, chart: { ...d.chart, ...(s.chart || {}) }, units: { ...d.units, ...(s.units || {}) },
    target: { ...d.target, ...(s.target || {}) }, shotCheck: { ...d.shotCheck, ...(s.shotCheck || {}) }, animalOverrides: { ...(s.animalOverrides || {}) } };
  if (!Array.isArray(out.profiles) || !out.profiles.length) { out.profiles = d.profiles; out.activeId = d.activeId; }
  out.profiles = out.profiles.map(normProfile);
  if (!Array.isArray(out.myProjectiles)) out.myProjectiles = [];
  if (!out.profiles.find(p => p.id === out.activeId)) out.activeId = out.profiles[0].id;
  if (out.theme === 'night') out.theme = 'dark';
  if (out.target.animalId && out.target.animalId !== 'none' && !ANIMALS.find(a => a.id === out.target.animalId)) out.target.animalId = d.target.animalId;
  delete out.aimMode; // v2.1's dial-or-hold switch: the turret control replaces it
  out.v = 2;
  return out;
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { /* private mode */ }
  return defaultState();
}
let S = load();
let saveTimer;
function save() { S.lastSeen = Date.now(); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 120); }
function saveNow() { clearTimeout(saveTimer); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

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
// ---------------- ammo: each with its own speed and its own zero ----------------
const loadsOf = p => p.loads || [];
const loadOf = (p, id = p.projectileId) => loadsOf(p).find(l => l.id === id);
const projById = id => allProjectiles().find(x => x.id === id);
const ammoName = (p, id = p.projectileId) => shortName(projById(id) || projOf(p));
function ensureLoad(p, id) {
  let l = loadOf(p, id);
  if (!l) { l = { id, v0: null, speedTrued: false, speedTruedAt: null, zero: null }; p.loads = [...loadsOf(p), l]; }
  return l;
}
// The speed for an ammo: the one in use now, its own saved speed, or an estimate that keeps the energy.
function loadSpeed(p, id) {
  if (id === p.projectileId) return p.v0;
  const l = loadOf(p, id); if (l && l.v0 > 0) return l.v0;
  return newPelletSpeed({ v0: p.v0, grFrom: projOf(p).gr, grTo: (projById(id) || projOf(p)).gr, ratedJ: num(p.rifleEnergyJ), trued: p.speedTrued }).v;
}
// The bore angle an ammo needs to hit the aim point at the zero distance (mrad), kept while nothing changes.
const boreCache = new Map();
function boreMrad(p, id) {
  const pr = projById(id) || projOf(p), cfg = { ...cfgFor(p), v0: loadSpeed(p, id), bc: pr.bc, model: pr.model, custom: pr.table, weightGr: pr.gr };
  const key = JSON.stringify([cfg.v0, cfg.bc, cfg.model, cfg.weightGr, cfg.custom || 0, cfg.sightHeight, cfg.zeroRange, cfg.zeroAtmo || cfg.atmo]);
  if (!boreCache.has(key)) {
    if (boreCache.size > 300) boreCache.clear();
    let v; try { v = B.solveBoreAngle(cfg) * 1000; } catch (e) { v = NaN; }
    boreCache.set(key, v);
  }
  return boreCache.get(key);
}
// An ammo's zero on the caps (whole clicks, + up, + right): its own (shot on paper, checked, or the caps'
// zero it came with), else predicted from the most recent zero of another ammo by the bore angles.
function zeroOf(p, id = p.projectileId) {
  const l = loadOf(p, id);
  if (l && l.zero) return { ...l.zero, predicted: false };
  const ref = loadsOf(p).filter(x => x.zero && x.id !== id).sort((a, b) => (b.zero.at || 0) - (a.zero.at || 0))[0];
  if (!ref) return { up: 0, right: 0, predicted: true, ref: null };
  const b = boreMrad(p, id), rb = boreMrad(p, ref.id);
  if (!Number.isFinite(b) || !Number.isFinite(rb)) return { up: ref.zero.up, right: ref.zero.right, predicted: true, ref: ref.id };
  return { ...predictZero(ref.zero, b, rb, scopeOf(p).clickMrad), predicted: true, ref: ref.id };
}
// The turret, counted in clicks from the current ammo's zero: every hold counts from where it is set.
// p.turret and p.turretW are where the caps really are (elevation and windage), so switching ammo never
// moves them; the clicks from the new ammo's zero change instead.
const capsUp = p => Number.isFinite(p.turret) ? Math.round(p.turret) : 0;
const capsRight = p => Number.isFinite(p.turretW) ? Math.round(p.turretW) : 0;
const turretOf = p => capsUp(p) - zeroOf(p).up;
const turretWOf = p => capsRight(p) - zeroOf(p).right;
const zeroWord = p => loadsOf(p).length > 1 ? `the ${ammoName(p)} zero` : 'zero';
const capsText = (up, right) => up || right ? dialWords(up, right) : 'zero';
const turretMrad = p => turretOf(p) * scopeOf(p).clickMrad;
const heldAfter = (p, row) => holdAfterTurret(row.holdMrad, turretOf(p), scopeOf(p).clickMrad, row.range);
// Sideways: the wind's hold less what the windage turret already moves the shot when it is off this ammo's
// zero (mrad, + = hold right), and where the shot goes without a hold (cm, + = right).
const sideAfter = (p, row) => { const w = turretWOf(p) * scopeOf(p).clickMrad; return { mrad: row.windMrad - w, cm: row.driftCm + w * row.range / 10 }; };
const adviceFor = (p, row) => dialAdvice(row.holdMrad, turretOf(p), scopeOf(p).clickMrad, mpm(p, p.mag));
// a hold in words: "dead on", "0.3 over", "1.2 under" (marks)
const holdWords = mk => Math.abs(mk) < 0.05 ? 'dead on' : `${fx(Math.abs(mk), 1)} ${mk > 0 ? 'over' : 'under'}`;
const marksWord = x => Math.abs(x) > 0.95 && Math.abs(x) < 1.05 ? 'mark' : 'marks';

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
const eWhole = j => S.units.e === 'ftlb' ? `${fx(B.jToFtlb(j), 0)} ft-lb` : `${fx(j, 0)} J`; // a rating, in whole units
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
// Where an animal is a take, for both kill zones at once: the spread at each distance does not depend on
// the zone, so one pass over 3 to 150 m serves both. The distance on Hunt does not change the answer
// (only the inputs below do), so it is kept: a tap on the range costs nothing.
const spanCache = new Map();
const spanKey = (p, a) => JSON.stringify([cfgFor(p), spreadSigma(p).v, S.shotCheck, a.id, a.head, a.heart, a.ftlb, S.rangeSource === 'size' ? S.range : 0]);
function takeSpans(p, a) {
  const key = spanKey(p, a);
  if (spanCache.has(key)) return spanCache.get(key);
  const ranges = []; for (let r = 3; r <= 150; r += 1) ranges.push(r);
  const out = { head: null, heart: null };
  try {
    const rows = shotRows(p, ranges, a, 'head');
    for (const z of ['head', 'heart']) {
      const kz = z === 'heart' ? a.heart : a.head;
      let first = null, last = null;
      for (const r of rows) {
        if (!r.reached) continue;
        const ok = verdict({ p: hitProbability(kz / 2, r.sp.sx, r.sp.sy), threshold: S.shotCheck.threshold, energyJ: r.row.energyJ, minJ: r.minJ, offReticle: false }).ok;
        if (ok) { if (first === null) first = r.range; last = r.range; }
      }
      out[z] = first === null ? null : { first, last };
    }
  } catch (e) { /* no answer: shown as no range */ }
  if (spanCache.size > 40) spanCache.clear();
  spanCache.set(key, out);
  return out;
}
const takeItLimit = (p, a, zone) => { const t = takeSpans(p, a)[zone]; return t ? t.last : null; };
// On Hunt the answer comes first: when the wind or another input has just changed, the take-it ranges are
// worked out a moment after the taps stop, then the page redraws with them.
let spanTimer = 0, spansWarm = false;
function takeSpansSoon(p, a) {
  if (spanCache.has(spanKey(p, a))) return spanCache.get(spanKey(p, a));
  if (!spansWarm) { spansWarm = true; return takeSpans(p, a); } // the first answer after opening: no waiting
  clearTimeout(spanTimer);
  spanTimer = setTimeout(() => { const a2 = curAnimal(); if (a2) takeSpans(P(), a2); if (tab === 'shoot') renderShoot(); }, 220);
  return null;
}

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
  if (t !== tab) { projNote = ''; $('projNote').hidden = true; }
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

// ---------------- the shot inputs ----------------
// One stack, read top to bottom, the same on Hunt, Target and the chart: the distance (with the side
// focus it needs beside it), then the power and the turret, then the wind and the slope.
// Each value has − and + for small changes and opens a sheet for big ones.
const DIALS = {
  mag: { less: 'Lower the power', more: 'Raise the power', open: 'Choose the power' },
  turret: { less: 'Turret one click down', more: 'Turret one click up', open: 'Set the turret' },
  wind: { less: 'Less wind', more: 'More wind', open: 'Wind speed and direction' },
  slope: { less: 'Less slope', more: 'More slope', open: 'Uphill or downhill' }
};
const QUICK = [10, 15, 20, 25, 30, 40, 50];
const WIND_UNITS = { ms: { k: 1, step: 0.5, pre: [0, 1, 2, 3, 4, 5, 6, 8], label: 'm/s' }, kmh: { k: 3.6, step: 1, pre: [0, 5, 10, 15, 20, 25, 30], label: 'km/h' }, mph: { k: 2.23694, step: 1, pre: [0, 2, 4, 6, 8, 10, 15], label: 'mph' } };
function dialHTML(id) {
  const d = DIALS[id];
  return `<div class="dial" data-dial="${id}">` +
    `<button type="button" class="dstep" data-dstep="-1" aria-label="${d.less}">${icon('minus')}</button>` +
    `<button type="button" class="dval" data-dopen="${id}" aria-label="${d.open}"><span class="dcap"></span><b class="dnum"></b></button>` +
    `<button type="button" class="dstep" data-dstep="1" aria-label="${d.more}">${icon('plus')}</button></div>`;
}
function buildInputs() {
  document.querySelectorAll('.inputs[data-kind]').forEach(box => {
    const kind = box.dataset.kind;
    let h = '';
    if (kind !== 'chart') {
      h += `<div class="rangerow">` +
        `<button class="step" type="button" data-rstep="-1" aria-label="One metre less">${icon('minus')}</button>` +
        `<button class="rangeval" type="button" data-ropen aria-label="Type the distance"><em class="rsrc">Range</em><span class="rv"><b class="rnum"></b><span>m</span></span></button>` +
        `<button class="step" type="button" data-rstep="1" aria-label="One metre more">${icon('plus')}</button>` +
        `<button class="sftile" type="button" data-act="focus"><span class="dcap">${icon('eye')}Side focus</span><b class="sfval"></b></button></div>`;
      if (kind === 'target') h += `<div class="quick" role="group" aria-label="Known distances">${QUICK.map(r => `<button type="button" data-r="${r}" aria-label="${r} metres">${r}</button>`).join('')}</div>`;
    }
    h += `<div class="dialpair">${dialHTML('mag')}${dialHTML('turret')}</div><div class="dialpair">${dialHTML('wind')}${dialHTML('slope')}</div>`;
    box.innerHTML = h;
  });
}
function updateInputs() {
  const p = P(), c = S.cond, t = turretOf(p), R = S.range, sf = focusOf(p, R);
  const r0 = fx(R, R % 1 ? 1 : 0);
  document.querySelectorAll('.rnum').forEach(e => { e.textContent = r0; });
  document.querySelectorAll('.rsrc').forEach(e => { e.textContent = S.rangeSource === 'size' ? 'By size' : 'Range'; });
  document.querySelectorAll('.sfval').forEach(e => { e.textContent = sf.main; });
  document.querySelectorAll('.sftile').forEach(e => e.setAttribute('aria-label', `Side focus ${sf.main}${sf.calibrated ? ', from your wheel marks' : ''}. Teach it your wheel`));
  document.querySelectorAll('.inputs .quick [data-r]').forEach(b => b.classList.toggle('on', Math.abs(R - num(b.dataset.r)) < 0.01));
  const set = (id, capHTML, valHTML, on, label) => document.querySelectorAll(`.dial[data-dial="${id}"]`).forEach(d => {
    const n = d.querySelector('.dnum');
    d.querySelector('.dcap').innerHTML = capHTML; n.innerHTML = valHTML; d.classList.toggle('set', !!on);
    n.classList.toggle('long', n.textContent.length > 6);
    d.querySelector('.dval').setAttribute('aria-label', label);
  });
  const mg = fx(p.mag, p.mag % 1 ? 1 : 0);
  set('mag', 'Power', `${mg}×`, false, `Power ${mg} times. Choose the power`);
  set('turret', 'Turret', turretText(t), t !== 0, `Turret ${t === 0 ? 'on zero' : turretText(t)}. Set the turret`);
  const ws = c.windSpeed || 0, u = WIND_UNITS[S.units.wind] || WIND_UNITS.ms, cl = c.windClock % 12;
  const wv = fx(ws * u.k, u.step < 1 ? 1 : 0);
  set('wind', ws > 0 ? `Wind<i class="windarrow" style="transform:rotate(${cl * 30 + 180}deg)">${icon('arrow-up')}</i>` : 'Wind',
    ws > 0 ? `${wv}<small>${u.label}</small>` : 'none', false, ws > 0 ? `Wind ${wv} ${u.label} from ${clockName(cl)}. Change the wind` : 'No wind. Set the wind');
  const ang = c.angleDeg || 0, lvl = Math.abs(ang) < 0.5;
  set('slope', lvl ? 'Slope' : ang > 0 ? 'Uphill' : 'Downhill', lvl ? 'level' : `${fx(Math.abs(ang), 0)}°`, false,
    lvl ? 'Level. Set uphill or downhill' : `${ang > 0 ? 'Uphill' : 'Downhill'} ${fx(Math.abs(ang), 0)} degrees. Change the slope`);
}
function dialStep(id, d) {
  if (id === 'mag') stepMag(d);
  else if (id === 'turret') setTurret(turretOf(P()) + d);
  else if (id === 'wind') windStep(d);
  else if (id === 'slope') slopeSet((S.cond.slopeDir || 1) * Math.max(0, Math.abs(S.cond.angleDeg || 0) + d));
}
function openDial(id) {
  if (id === 'mag') openMagSheet(); else if (id === 'turret') renderTurretSheet(); else if (id === 'wind') renderWindSheet(); else if (id === 'slope') renderSlopeSheet();
}
function magList(p) { const sc = scopeOf(p); const out = []; for (let m = sc.min; m <= sc.max + 1e-9; m += 1) out.push(m); return out; }
function stepMag(dir) {
  const p = P(); const sc = scopeOf(p);
  p.mag = Math.max(sc.min, Math.min(sc.max, Math.round(p.mag) + dir));
  save(); render();
}
// t: clicks from the current ammo's zero. wZero: the windage goes back to that zero too.
function setTurret(t, wZero = false) {
  const p = P(), z = zeroOf(p);
  p.turret = Math.max(-300, Math.min(300, Math.round(t))) + z.up;
  if (wZero) p.turretW = z.right;
  save(); render();
  if (sheetKind === 'turret') renderTurretSheet();
}
function setTurretW(w) {
  const p = P();
  p.turretW = Math.max(-200, Math.min(200, Math.round(w))) + zeroOf(p).right;
  save(); render();
  if (sheetKind === 'turret') renderTurretSheet();
}
// Switch ammo: the turret stays where it is; this ammo's own speed comes back, or one that keeps the energy.
function switchAmmo(id) {
  const p = P();
  if (!id || id === p.projectileId || !projById(id)) return;
  const cur = ensureLoad(p, p.projectileId), from = projOf(p), next = ensureLoad(p, id);
  Object.assign(cur, { v0: p.v0, speedTrued: !!p.speedTrued, speedTruedAt: p.speedTruedAt || null });
  p.projectileId = id;
  projNote = '';
  if (next.v0 > 0) Object.assign(p, { v0: next.v0, speedTrued: !!next.speedTrued, speedTruedAt: next.speedTruedAt || null });
  else {
    const rated = num(p.rifleEnergyJ), { v, basis } = newPelletSpeed({ v0: cur.v0, grFrom: from.gr, grTo: projOf(p).gr, ratedJ: rated, trued: cur.speedTrued });
    if (basis && v !== cur.v0) projNote = `Speed set to ${vStr(v)}, ${basis === 'rating' ? `what the rifle's ${eWhole(rated)} gives this ${projOf(p).kind}` : `the same energy as the ${ammoName(p, cur.id)}`}. True it on paper when you can.`;
    Object.assign(p, { v0: v, speedTrued: false, speedTruedAt: null });
  }
  markShots = []; markSaved = null;
  save(); render();
  if (sheetKind === 'turret') renderTurretSheet();
}

// ---------------- hunt ----------------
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
  parts.push(ws > 0 ? `wind <b>${windDisp(ws)}</b> (${windFeel(ws).name.toLowerCase()}) from ${clockName(c.windClock % 12)}` : 'no wind');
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
// the longest round length that still fits the plate corner (60 px)
function niceBar(pxPerCm) {
  let best = 1;
  for (const L of [1, 2, 5, 10, 20, 50, 100]) if (L * pxPerCm <= 60) best = L;
  return best;
}
// The turret line under the hold: what to dial for a centre hold, and a tap to say it is done.
// The windage is part of it when the turret is not on this ammo's windage zero (after a switch, say).
function turretLine(p, row) {
  const a = adviceFor(p, row), R = fx(row.range, 0), w = turretWOf(p), zw = zeroWord(p);
  if (!w && a.state === 'none') return `<span class="dialtxt">Nothing to dial at ${R} m</span>`;
  if (!w && a.state === 'right') return `<span class="dialtxt">Turret right for ${R} m</span><button class="btn mini" type="button" data-tset="0">Back to zero</button>`;
  let txt;
  if (a.state === 'dial' && !w) txt = a.need === 0 ? `Or turn the turret <b>back to ${zw}</b>` : a.turret === 0 ? `Or dial <b>${clicksText(a.need)}</b>` : `Or <b>${a.move}</b>`;
  else if (a.state === 'dial') txt = `Or dial <b>${dialWords(a.need - a.turret, -w)}</b>`;
  else txt = `Dial <b>${dialWords(0, -w)}</b> back to ${zw}`;
  const need = a.state === 'dial' ? a.need : a.turret, label = a.state === 'dial' && a.need !== 0 ? 'Dialled' : 'Done';
  return `<span class="dialtxt">${txt}</span><button class="btn mini" type="button" data-tset="${need}" data-wzero aria-label="Done: the turret is set">${icon('check')}${label}</button>`;
}

// Where the animal is a take, head and heart-lung, on one distance scale with where you are now.
// A tap on a zone's bar picks that zone.
function takeBarsHTML(a, spans, zone, R) {
  // the scale runs a little past where you are, so the "now" line never sits on the end of a bar; four
  // even steps, so the last two numbers never touch
  const need = Math.max(R + 8, spans.head ? spans.head.last : 0, spans.heart ? spans.heart.last : 0);
  const top = [60, 80, 100, 120, 160].find(t => t >= need) || 160;
  const pc = m => fx(Math.max(0, Math.min(100, m / top * 100)), 1);
  const row = z => {
    const sp = spans[z], name = z === 'heart' ? 'Heart-lung' : 'Head';
    const txt = sp ? `${sp.first} to ${sp.last} m` : spans.busy ? 'working it out' : 'not at any range';
    return `<button type="button" class="tbrow${z === zone ? ' on' : ''}" data-setzone="${z}" aria-pressed="${z === zone}" aria-label="${name}: a take ${sp ? `from ${txt}` : 'at no range'}; you are at ${fx(R, 0)} m">` +
      `<span class="tbl"><b>${name}</b><small>${txt}</small></span><span class="tbtrack" aria-hidden="true">` +
      (sp ? `<i class="tbfill" style="left:${pc(sp.first)}%;width:${fx(Math.max(0.8, (sp.last - sp.first) / top * 100), 1)}%"></i>` : '') +
      `<i class="tbnow" style="left:${pc(R)}%"></i></span></button>`;
  };
  const ticks = [0, 1, 2, 3, 4].map(i => top * i / 4);
  return `<div class="takebars"><div class="tbhead"><h3>Where it's a take for a ${esc(a.name.replace('Rock or speckled pigeon', 'pigeon').toLowerCase())}</h3><span>now ${fx(R, 0)} m</span></div>` +
    row('head') + row('heart') +
    `<div class="tbaxis" aria-hidden="true">${ticks.map((m, i) => `<span style="${i === ticks.length - 1 ? 'right:0' : `left:${pc(m)}%`}">${m}${i === ticks.length - 1 ? ' m' : ''}</span>`).join('')}</div></div>`;
}
function renderShoot() {
  renderToggles();
  if (!reticle) reticle = new ReticleView($('reticleBox'));
  const ans = $('answer'), det = $('details');
  const p = P();
  const prob = setupProblem(p) || condProblem();
  if (prob) { ans.innerHTML = `<div class="holdline">${esc(prob)}</div>`; det.innerHTML = contextRows(p); return; }
  const R = S.range;
  let sc;
  const a = curAnimal(), zone = S.target.zone;
  try { sc = shotRows(p, [R], a, zone)[0]; } catch (e) { ans.innerHTML = `<div class="holdline">${esc(e.message)}</div>`; det.innerHTML = contextRows(p); return; }
  if (!sc || !sc.reached) { ans.innerHTML = `<div class="holdline">The pellet does not reach ${fx(R, 0)} m.</div>`; det.innerHTML = contextRows(p); return; }
  const row = sc.row;
  const m = mpm(p, p.mag);
  const held = heldAfter(p, row);       // what is left to hold after the turret
  const vMarks = held.mrad / m;         // + : target sits below centre (hold over)
  const side = sideAfter(p, row);       // the wind, and the windage turret when it is off this ammo's zero
  const hMarks = side.mrad / m;         // + : hold right, the target sits LEFT of centre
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
  const spans = a ? takeSpansSoon(p, a) : null, span = a && !v.ok && spans ? spans[zone] : null;
  const fix = !span ? (a && !v.ok && spans && v.reason !== 'Hold is off the reticle' ? 'not at any range' : '')
    : R > span.last ? `fine within ${span.last} m` : R < span.first ? `fine from ${span.first} m` : '';
  const vp = a ? `<div class="verdict ${v.ok ? 'take' : 'pass'}${animate ? ' verdict-enter' : ''}" role="status">${v.ok ? 'Take it' : 'Pass'}<small>${why}</small>${fix ? `<small>${fix}</small>` : ''}</div>`
    : `<div class="verdict none">No animal<small>aim ring</small></div>`;
  const windy = Math.abs(side.cm) >= 0.05, dead = Math.abs(vMarks) < 0.15;
  const elev = dead ? 'Hold dead on' : `Hold <b>${fx(Math.abs(vMarks), 1)} ${windy ? '' : marksWord(vMarks) + ' '}${vMarks > 0 ? 'over' : 'under'}</b>`;
  const hl = !windy ? elev + (dead ? '' : `, ${fx(Math.abs(held.cm), 1)} cm ${held.cm > 0 ? 'high' : 'low'}`)
    : elev + (dead ? '' : ` (${fx(Math.abs(held.cm), 1)} cm)`) +
      `, <b>${fx(Math.abs(hMarks), 1)} ${hMarks > 0 ? 'right' : 'left'}</b> (${fx(Math.abs(side.cm), 1)} cm)`;
  ans.innerHTML = `<div class="point${dv.point.length > 11 ? ' long' : ''}">${dv.at ? `<span class="mk">${esc(dv.point)}</span>` : esc(dv.point)}${dv.fine ? `<small>${esc(dv.fine)}</small>` : ''}</div>${vp}` +
    `<div class="holdline">${hl}</div>` +
    `<div class="dialline">${turretLine(p, row)}</div>` + airLine(p);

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
  let animal = null, spread = null;
  if (a) {
    const geo = animalGeometry(a, S.target.pose);
    animal = { geo, zone, killCm: zone === 'heart' ? a.heart : a.head, key: a.id + S.target.pose + a.len };
    const kk = ellipseK(S.shotCheck.threshold);
    spread = { rx: kk * sc.sp.sx, ry: kk * sc.sp.sy };
  }
  reticle.update({ aimX: -hMarks, aimY: vMarks, cmToMarks: k, animal, spread });
  // the label names the mark but never covers the kill zone (or the aim ring), and keeps off the shot ring when there is room
  reticle.setTag(off ? null : dv, -hMarks, {
    zone: { cx: -hMarks, cy: vMarks, r: a ? Math.max(0.03, kzCm / 2 * k) : 0.5 },
    ring: spread ? { cx: -hMarks, cy: vMarks, rx: spread.rx * k, ry: spread.ry * k } : null
  });
  const pxPerCm = k * boxW / (2 * reticle.R);
  const L = niceBar(pxPerCm);
  $('plZone').innerHTML = a ? `<b>${zone === 'heart' ? 'Heart-lung' : 'Head'}</b><i class="kzsw" aria-hidden="true"></i>${fx(kzCm, 1)} cm` : '<b>Aim ring</b>';
  $('plSpread').innerHTML = a ? `<b><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9"/></svg>${Math.round(S.shotCheck.threshold * 100)} %</b>of shots` : '';
  $('plScale').innerHTML = `<i style="width:${fx(L * pxPerCm, 1)}px"></i>${L} cm`;
  $('plScale').setAttribute('aria-label', `Scale bar: ${L} centimetres at ${fx(R, 0)} m`);

  // details, most important first: why it is a pass, then the numbers, then what the answer rests on
  const scope = scopeOf(p), sf = focusOf(p, R), t = turretOf(p), adv = adviceFor(p, row);
  const zoneName = z => z === 'heart' ? 'heart-lung' : 'head';
  let html = a ? takeBarsHTML(a, spans || { head: null, heart: null, busy: true }, zone, R) : '';
  if (a && !v.ok) {
    const why2 = v.reason === 'Too little energy' ? `Only ${eStr(row.energyJ)} is left here, and a ${esc(a.name.toLowerCase())} needs ${eStr(sc.minJ)}.`
      : v.reason === 'Hold is off the reticle' ? 'The hold is off the reticle: lower the power or dial the turret.'
      : `Only ${Math.round(sc.p * 100)} % of shots would hit the ${fx(kzCm, 1)} cm ${zoneName(zone)}, and you want ${Math.round(S.shotCheck.threshold * 100)} %.`;
    html += `<div class="banner warn"><b>Pass at ${fx(R, 0)} m.</b> ${why2}${spans ? ` ${takeAdvice(spans, zone, R)}` : ''}</div>`;
  } else if (!a && !v.ok) {
    html += `<div class="banner warn"><b>Too little energy:</b> ${eStr(row.energyJ)} here; you set ${fx(S.shotCheck.minNoneFtlb, 0)} ft-lb.</div>`;
  }
  if (off) {
    const fit = magList(p).filter(mg => Math.abs(held.mrad / mpm(p, mg)) <= 10);
    html += `<div class="banner note"><b>Off the reticle at ${fx(p.mag, 0)}×.</b> ${fit.length ? `Turn down to ${fit[fit.length - 1]}× or lower, ` : ''}or ${turretMove(t, adv.need)} on the turret.</div>`;
  }
  html += `<dl class="facts">` +
    `<div><dt>Energy at target</dt><dd>${eStr(row.energyJ)} <small>${eAlt(row.energyJ)}</small></dd></div>` +
    `<div><dt>Speed at target</dt><dd>${vStr(row.v)} <small>${fx(row.tof * 1000, 0)} ms</small></dd></div>` +
    `<div><dt>If the wind is 1 m/s off</dt><dd>${fx(sc.driftPer1, 1)} <small>cm out here</small></dd></div>` +
    `<div><dt>Dial from the zero</dt><dd>${adv.dead || adv.need === 0 ? 'Not needed' : cap1(clicksText(adv.need))} <small>${fx(Math.abs(row.holdMrad), 2)} mrad</small></dd></div>` +
    `</dl>` + airRowHTML(p);
  if (!scope.ffp && scope.min !== scope.max) {
    const mags = [...new Set([scope.min, 8, 10, 12, 16, 20, scope.max].filter(x => x >= scope.min && x <= scope.max))].sort((x, y) => x - y);
    html += `<div class="powers">Hold at other powers${t ? ` (turret on ${clicksText(t)})` : ''}: ${mags.map(mg => `<span class="${Math.abs(mg - p.mag) < 0.01 ? 'cur' : ''}">${mg}× ${holdWords(held.mrad / mpm(p, mg))}</span>`).join('')}</div>`;
  }
  if (!sf.calibrated) html += `<p class="sub factnote">Side focus ${esc(sf.main)} is the wheel's printed mark. Tap Side focus and save what your wheel reads when the reticle stays put on the target; after two or three distances it is exact.</p>`;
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
  det.innerHTML = html + contextRows(p);
}
// What every answer rests on, at the foot of the page: the profile and the air. A tap goes to where it is set.
function contextRows(p) {
  const pr = projOf(p);
  return `<div class="ctx">` +
    `<button type="button" class="ctxrow" data-go="setup"><span><span class="ctt">${esc(p.name)}</span>${esc(pr.name)}, ${vStr(p.v0)}${p.speedTrued ? '' : ' (estimate)'}, zero ${fx(p.zeroM, 0)} m</span>${icon('caret-right')}</button>` +
    `<button type="button" class="ctxrow" data-go="weather"><span><span class="ctt">Air</span>${condText()}</span>${icon('caret-right')}</button></div>`;
}

// ---------------- sheets (plan 002) ----------------
let sheetKind = null; // which sheet is open, so a change made outside it can refresh it
function openSheet(html, kind = null) {
  const d = $('sheet');
  sheetKind = kind;
  $('sheetBody').innerHTML = html;
  hydrateIcons($('sheetBody'));
  if (!d.open) {
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    requestAnimationFrame(() => requestAnimationFrame(() => d.setAttribute('data-open', '')));
  }
}
function closeSheet() {
  const d = $('sheet');
  sheetKind = null;
  if (!d.open) return;
  d.removeAttribute('data-open');
  let done = false;
  const fin = () => { if (done) return; done = true; d.removeEventListener('transitionend', fin); if (d.close) d.close(); else d.removeAttribute('open'); };
  d.addEventListener('transitionend', fin);
  setTimeout(fin, 260);
}
const closeBtn = () => `<button class="iconbtn" type="button" data-close aria-label="Close">${icon('x')}</button>`;
const keypadHTML = attr => ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back']
  .map(k => `<button class="key" type="button" ${attr}="${k}" aria-label="${k === 'back' ? 'Delete' : k}">${k === 'back' ? icon('backspace') : k}</button>`).join('');

let kp = '';
function openKeypad() {
  kp = '';
  openSheet(`<div class="sheethead"><h2>Distance</h2>${closeBtn()}</div><div class="kpdisp" id="kpDisp">${fx(S.range, S.range % 1 ? 1 : 0)}<span>m</span></div>` +
    `<div class="keypad">${keypadHTML('data-key')}</div>` +
    `<button class="key ok" type="button" data-key="ok">Use this distance</button>` +
    `<button class="btn" type="button" data-bysize style="width:100%;margin-top:8px">${icon('ruler')}No reading? Range it by size</button>`, 'keypad');
}
function keypadPress(k) {
  if (k === 'ok') { const v = num(kp); if (v > 0) setRange(v, 'rf'); closeSheet(); return; }
  if (k === 'back') kp = kp.slice(0, -1);
  else if (k === '.') { if (!kp.includes('.')) kp = (kp || '0') + '.'; }
  else if (kp.replace('.', '').length < 4) kp += k;
  $('kpDisp').innerHTML = `${kp || '0'}<span>m</span>`;
}
function openMagSheet() {
  const p = P();
  openSheet(`<div class="sheethead"><h2>Power</h2>${closeBtn()}</div><p class="sub">Set it to the number on the zoom ring.</p>` +
    `<div class="maggrid">${magList(p).map(m => `<button type="button" data-mag="${m}" class="${m === p.mag ? 'on' : ''}">${m}×</button>`).join('')}</div>`, 'mag');
}

function openGuide() {
  const t = S.target;
  let h = `<div class="sheethead"><h2>Field guide</h2>${closeBtn()}</div>` +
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
  openSheet(h + `</div>`, 'guide');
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
  if (!a) { openSheet(`<div class="sheethead"><h2>Range by size</h2>${closeBtn()}</div><p class="sub">Pick an animal first, in the strip at the top of the Hunt screen.</p><div class="btnrow"><button class="btn primary" type="button" data-close>OK</button></div>`, 'bysize'); return; }
  const p = P(), { dims } = bySizeResult(a), dim = dims.find(d => d[0] === sizeDim) || dims[0];
  sizeMarks = Math.max(0.2, Math.min(12, Math.round(10 * dim[2] / (S.range * mpm(p, p.mag)) * 10) / 10));
  openSheet(`<div class="sheethead"><h2>Range by size</h2>${closeBtn()}</div>` +
    `<p class="sub">At ${fx(p.mag, 0)}×, count how many reticle marks the ${esc(a.name.toLowerCase())}'s ${sizeDim} covers in the scope.</p>` +
    `<div class="segline" role="radiogroup" aria-label="Which size">${dims.map(d => `<button type="button" role="radio" data-dim="${d[0]}" aria-checked="${d[0] === sizeDim}">${d[1]} ${fx(d[2], 0)} cm</button>`).join('')}</div>` +
    `<div class="sizebig"><button class="step" type="button" data-sz="-0.1" aria-label="A tenth of a mark less">${icon('minus')}</button>` +
    `<output id="szOut">${fx(sizeMarks, 1)}<small>marks</small></output><button class="step" type="button" data-sz="0.1" aria-label="A tenth of a mark more">${icon('plus')}</button></div>` +
    `<input type="range" id="szSlider" min="0.2" max="12" step="0.1" value="${sizeMarks}" aria-label="Marks covered">` +
    `<div class="sizeresult" id="szRes"></div>` +
    `<button class="btn primary" type="button" data-usesize="" style="width:100%">Use it</button>`, 'bysize');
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

// The ammo as chips: the one in use, its zero; the others, what to dial to switch to them (from where the
// turret is). Used on Target and in the turret sheet.
function ammoChipsHTML(p, withAdd = true) {
  const cur = p.projectileId, z = zeroOf(p);
  const chips = loadsOf(p).map(l => {
    const zl = l.id === cur ? z : zeroOf(p, l.id), on = l.id === cur;
    const d = { up: zl.up - capsUp(p), right: zl.right - capsRight(p) };
    const sub = on ? (zl.predicted ? 'zero predicted' : l.zero.src === 'measured' ? `zeroed ${shortDate(l.zero.at)}` : l.zero.src === 'checked' ? `zero checked ${shortDate(l.zero.at)}` : 'zero not checked')
      : `${d.up || d.right ? `dial ${dialWords(d.up, d.right)}` : 'turret on its zero'}${zl.predicted ? ', predicted' : ''}`;
    return `<button type="button" class="chip sp ammochip" role="radio" aria-checked="${on}" data-ammo="${esc(l.id)}"><span>${esc(ammoName(p, l.id))}<small>${esc(sub)}</small></span></button>`;
  }).join('');
  return chips + (withAdd ? `<button type="button" class="chip sp ammochip add" data-setupsec="pellet" aria-label="Add ammo in Setup">${icon('plus')}<span>Add</span></button>` : '');
}
function renderAmmoStrip() {
  const el = $('ammoStrip'); if (!el) return;
  const html = ammoChipsHTML(P());
  if (el.innerHTML !== html) { el.innerHTML = html; hydrateIcons(el); }
}

// The turret: set it to what was dialled, from a preset or a click at a time. Also the ammo switch, the windage,
// and the caps: where they really read, and setting them back to zero.
function renderTurretSheet() {
  const p = P(), t = turretOf(p), w = turretWOf(p), sc = scopeOf(p), R = S.range, z = zeroOf(p), many = loadsOf(p).length > 1;
  let adv = null;
  try { const r = B.solve(cfgFor(p), [R]).rows[0]; if (r && r.reached) adv = adviceFor(p, { ...r, range: R }); } catch (e) { /* shown elsewhere */ }
  const mm = sc.clickMrad * R; // one click at R metres, in mm
  const pre = [0, 5, 10, 15, 20, 30, 40];
  const zname = many ? `the ${ammoName(p)} zero` : `your ${fx(p.zeroM, 0)} m zero`;
  openSheet(`<div class="sheethead"><h2>Turret</h2>${closeBtn()}</div>` +
    (many ? `<div class="strip sheetstrip" role="radiogroup" aria-label="Ammo">${ammoChipsHTML(p, false)}</div>` : '') +
    `<div class="sizebig"><button class="step" type="button" data-tstep="-1" aria-label="One click down">${icon('minus')}</button>` +
    `<output>${t === 0 ? 'Zero' : cap1(turretText(t))}<small>clicks from ${esc(zname)}${z.predicted ? ' (predicted)' : ''}</small></output>` +
    `<button class="step" type="button" data-tstep="1" aria-label="One click up">${icon('plus')}</button></div>` +
    `<div class="quick presets" role="group" aria-label="Clicks up">${pre.map(v => `<button type="button" data-tpre="${v}" class="${t === v ? 'on' : ''}" aria-label="${v === 0 ? 'Zero' : `${v} clicks up`}">${v}</button>`).join('')}</div>` +
    (adv && adv.state === 'dial' && adv.need !== 0 ? `<button class="btn primary" type="button" data-tpre="${adv.need}" data-wzero data-tclose style="width:100%;margin-top:6px">${icon('check')}Dialled for ${fx(R, 0)} m: ${clicksText(adv.need)}${w ? `, windage on zero` : ''}</button>` : '') +
    (t !== 0 || w !== 0 ? `<button class="btn" type="button" data-tpre="0" data-wzero data-tclose style="width:100%;margin-top:8px">Back to zero</button>` : '') +
    `<div class="windrow"><span class="dcap">Windage</span><button class="step" type="button" data-wstepw="-1" aria-label="Windage one click left">${icon('minus')}</button>` +
    `<output>${w === 0 ? 'on its zero' : `${Math.abs(w)} ${w > 0 ? 'right' : 'left'}`}</output><button class="step" type="button" data-wstepw="1" aria-label="Windage one click right">${icon('plus')}</button></div>` +
    `<p class="sub">The caps read <b>${esc(capsText(capsUp(p), capsRight(p)))}</b>${many || z.up || z.right ? `; ${esc(zname)} is at ${esc(capsText(z.up, z.right))} on them` : ''}. One click moves the shot ${fx(mm, mm < 10 ? 1 : 0)} mm at ${fx(R, 0)} m. Set this to where the turret really is: every hold then counts from there. Wind stays a hold.</p>` +
    (capsUp(p) || capsRight(p) ? `<button class="btn" type="button" data-reindex style="width:100%;margin-top:4px">I set the caps to zero here</button>` : '') +
    `<button class="btn" type="button" data-close style="width:100%;margin-top:8px">Done</button>`, 'turret');
}
// The caps loosened and set to zero where the turret is: every ammo's zero moves with them.
function reindexCaps() {
  const p = P();
  if (!confirm(`Set the turret caps to zero here (${capsText(capsUp(p), capsRight(p))})? Every ammo's zero moves with them.`)) return;
  p.loads = reindexZeros(loadsOf(p), capsUp(p), capsRight(p));
  p.turret = 0; p.turretW = 0;
  save(); render();
  if (sheetKind === 'turret') renderTurretSheet();
}

// ---------------- air: the unregulated Coyote's speed follows it ----------------
function airInfo(p) {
  const air = p.air || {}, est = airNow(air), st = airStatus(est, air), left = shotsLeft(est, air), rf = refillOf(air);
  const head = est.known ? `About ${fx(est.bar, 0)} bar` : 'Not logged yet';
  const say = {
    unknown: 'Log a fill or what the gauge reads, and the app keeps count.',
    steady: `${left} steady ${left === 1 ? 'shot' : 'shots'} before ${rf} bar`,
    full: `Full: the first few shots run a touch slow. ${left} steady shots before ${rf} bar`,
    check: `Last logged ${Math.round(est.days)} days ago: check the gauge`,
    refill: `Refill: below ${rf} bar each shot is slower, so it lands low`
  }[st];
  return { est, st, left, rf, head, say };
}
// A bar from 100 to 240 bar with the rifle's zones: refill (red), steady (sage), full (sand), and where it is now.
function airGaugeHTML(p, est, labels = false) {
  const lo = 100, hi = 240, pc = b => fx(Math.max(0, Math.min(100, (b - lo) / (hi - lo) * 100)), 1), rf = refillOf(p.air || {}), top = COYOTE_AIR.fullAbove;
  return `<span class="airbar" aria-hidden="true"><i class="z lo" style="left:0;width:${pc(rf)}%"></i><i class="z ok" style="left:${pc(rf)}%;width:${fx(num(pc(top)) - num(pc(rf)), 1)}%"></i>` +
    `<i class="z hi" style="left:${pc(top)}%;width:${fx(100 - num(pc(top)), 1)}%"></i><i class="now" style="left:${pc(est.bar)}%"></i></span>` +
    (labels ? `<span class="airticks" aria-hidden="true"><em style="left:${pc(rf) / 2}%">refill</em><em style="left:${pc(rf)}%">${rf}</em><em style="left:${(num(pc(rf)) + num(pc(top))) / 2}%">steady</em><em style="left:${pc(top)}%">${top}</em><em style="right:0">full</em></span>` : '');
}
// On Hunt, only when it matters at the shot: the air is down to the refill pressure.
function airLine(p) {
  const i = airInfo(p);
  if (i.st !== 'refill') return '';
  return `<div class="airline">${icon('warning')}<span><b>Air about ${fx(i.est.bar, 0)} bar: refill.</b> Each shot is slower now, so it lands low and hits softer.</span><button class="btn mini" type="button" data-airopen="">Air</button></div>`;
}
function airRowHTML(p) {
  const i = airInfo(p);
  return `<button type="button" class="airrow st-${i.st}" data-airopen=""><span class="airrow-h">${icon('gauge')}Air</span><span class="airrow-v"><b>${esc(i.head)}</b>${esc(i.say)}</span>${i.est.known ? airGaugeHTML(p, i.est) : ''}</button>`;
}
let airVal = null; // the pressure on the sheet's stepper, for a gauge reading or an odd fill
function openAirSheet() { airVal = null; renderAirSheet(); }
function renderAirSheet() {
  const p = P(), air = p.air || {}, i = airInfo(p), fl = fills(air), usual = usualFill(air);
  if (airVal == null) airVal = i.est.known ? Math.max(0, Math.round(i.est.bar / 5) * 5) : usual;
  const pre = [...new Set([180, 200, 220, COYOTE_AIR.max, usual])].filter(b => b <= COYOTE_AIR.max).sort((a, b) => a - b);
  const cur = fl[0], prev = fl.slice(1, 4);
  const learned = air.bps > 0 ? `About ${fx(air.bps, 1)} bar a shot, from your gauge readings.` : `${fx(COYOTE_AIR.bps, 1)} bar a shot is an estimate: read the gauge after 10 or more shots and it learns yours.`;
  const seep = air.seep > 0 ? ` It seeps about ${fx(air.seep * 30, 0)} bar a month.` : '';
  const tank = air.tankL > 0 ? `<h3>Tank</h3><p class="sub">${air.tankBar > 0 ? `About <b>${fx(air.tankBar, 0)} bar</b> in the ${fx(air.tankL, air.tankL % 1 ? 1 : 0)} L tank: about ${fillsLeft(air, usual)} fills to ${usual} bar.` : `Set the tank's pressure when it is filled.`}</p>` +
    `<div class="btnrow"><button class="btn" type="button" data-airtank="300">Tank filled to 300 bar</button><button class="btn" type="button" data-airtank="200">to 200 bar</button></div>` : '';
  openSheet(`<div class="sheethead"><h2>Air</h2>${closeBtn()}</div>` +
    `<div class="airnow st-${i.st}"><b>${esc(i.head)}</b><span>${esc(i.say)}</span>${i.est.known ? airGaugeHTML(p, i.est, true) : ''}</div>` +
    `<h3>Shots fired</h3><div class="btnrow"><button class="btn" type="button" data-airshots="1">${icon('plus')}1 shot</button><button class="btn" type="button" data-airshots="10">${icon('plus')}10, a magazine</button></div>` +
    `<h3>Filled to</h3><div class="quick presets" role="group" aria-label="Filled to">${pre.map(b => `<button type="button" data-airfill="${b}" class="${b === usual ? 'on' : ''}" aria-label="Filled to ${b} bar">${b}</button>`).join('')}</div>` +
    `<h3>The rifle's gauge reads</h3><div class="sizebig"><button class="step" type="button" data-airstep="-5" aria-label="5 bar less">${icon('minus')}</button>` +
    `<output>${airVal} bar<small>${i.est.known ? 'set it to the gauge' : 'on the gauge'}</small></output><button class="step" type="button" data-airstep="5" aria-label="5 bar more">${icon('plus')}</button></div>` +
    `<div class="btnrow"><button class="btn primary" type="button" data-airgauge>${icon('check')}It reads ${airVal} bar</button><button class="btn" type="button" data-airfillv>Filled to ${airVal}</button></div>` +
    `<p class="sub">${cur ? `This fill: <b>${cur.bar} bar</b> on ${shortDate(cur.t)}, ${cur.shots} ${cur.shots === 1 ? 'shot' : 'shots'} logged since. ` : ''}${prev.length ? `Before: ${prev.map(f => `${shortDate(f.t)} ${f.bar} bar, ${f.shots} shots`).join('; ')}. ` : ''}${learned}${seep}</p>` +
    tank +
    `<p class="sub">The Coyote is unregulated, so its speed follows the air: a touch slow just after a full fill, steady through the middle, then falling. Gamo: fill to ${COYOTE_AIR.max} bar at most, about 25 shots a fill in .22. Zero and check on paper in the steady part.</p>` +
    `<div class="btnrow">${(air.log || []).length ? '<button class="btn" type="button" data-airundo>Undo the last entry</button>' : ''}<button class="btn" type="button" data-close>Done</button></div>`, 'air');
}
function airDo(fn) {
  const p = P();
  p.air = fn(p.air || {});
  airVal = null;
  save(); render();
  if (sheetKind === 'air') renderAirSheet();
}

// ---------------- chart ----------------
const MARK_ROWS = [[-1, '1st dot above centre'], [0, 'Centre crosshair'], [0.5, '½ bar'], [1, '1st dot'], [1.5, '1½ bar'], [2, '2nd dot'], [2.5, '2½ bar'], [3, '3rd dot'],
  [3.5, '3½ bar'], [4, '4th dot'], [4.5, '4½ bar'], [5, 'Top of lower post'], [6, 'Post line 6'], [7, 'Post line 7'], [8, 'Post line 8'], [9, 'Post line 9'], [10, 'End of post']];
function renderChart() {
  const p = P(); const c = S.chart;
  $('chFrom').value = c.from; $('chTo').value = c.to; $('chStep').value = c.step;
  const prob = setupProblem(p) || condProblem();
  if (prob) { $('chartTable').innerHTML = `<tr><td>${esc(prob)}</td></tr>`; return; }
  const ranges = [];
  const from = Math.max(2, num(c.from) || 10), to = Math.min(400, num(c.to) || 60), step = Math.max(0.5, num(c.step) || 5);
  for (let r = from; r <= to + 1e-9 && ranges.length < 200; r += step) ranges.push(Math.round(r * 100) / 100);
  const m = mpm(p, p.mag), pr = projOf(p), a = curAnimal(), zone = S.target.zone, t = turretOf(p), tM = turretMrad(p);
  let rows;
  try { rows = shotRows(p, ranges, a, zone); } catch (e) { $('chartTable').innerHTML = `<tr><td>${esc(e.message)}</td></tr>`; return; }
  const showW = (S.cond.windSpeed || 0) > 0;
  const lim = a ? takeItLimit(p, a, zone) : null;
  const sf0 = focusOf(p, ranges[0] || 20), clickMrad = scopeOf(p).clickMrad;
  $('chartSub').innerHTML = `${esc(p.name)}, ${esc(pr.name)}, ${vStr(p.v0)}, zero ${fx(p.zeroM, 0)} m.` +
    (a ? ` ${esc(a.name)}, ${zone === 'heart' ? 'heart-lung' : 'head'}: <b>${lim ? `take it out to ${lim} m` : 'pass at every distance'}</b>.` : '');
  $('chartNote').innerHTML = `Hold: AMX marks at ${fx(p.mag, 0)}× (1 mark = ${fx(m, 3)} mrad)${t ? `, <b>counted from the turret on ${turretText(t)}</b>` : ''}; under means the target sits above centre. ` +
    `Dial: ${clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA'} clicks from ${esc(zeroWord(p))} for a centre hold. Focus: the side-focus wheel${sf0.calibrated ? ', from your marks' : ''}. ` +
    `cm: how far to aim above (+) or below (−) the point you want to hit.${a ? ' Shot: take it or pass for the animal and zone picked on Hunt.' : ''}`;
  let h = `<thead><tr><th>m</th><th>Hold</th><th>Dial</th><th>Focus${sf0.unit ? `<small class="u"> ${sf0.unit}</small>` : ''}</th><th class="c-cm">cm</th>${showW ? '<th>Wind</th>' : ''}<th class="c-j">${S.units.e === 'ftlb' ? 'ft-lb' : 'J'}</th>${a ? '<th>Shot</th>' : ''}</tr></thead><tbody>`;
  for (const r of rows) {
    if (!r.reached) { h += `<tr><td>${fx(r.range, 0)}</td><td colspan="5">not reached</td></tr>`; continue; }
    const row = r.row, hd = heldAfter(p, row), vm = hd.mrad / m, wm = row.windMrad / m;
    const cls = [row.energyJ < r.minJ ? 'low' : '', Math.abs(r.range - S.range) < 0.01 ? 'cur' : ''].join(' ').trim();
    const dc = dialClicks(row.holdMrad, showW ? row.windMrad : 0, clickMrad);
    h += `<tr class="${cls}"><td>${fx(r.range, r.range % 1 ? 1 : 0)}</td><td class="big">${Math.abs(vm) < 0.05 ? '0' : fx(Math.abs(vm), 1) + (vm > 0 ? ' over' : ' under')}</td>` +
      `<td>${dc.up ? `${Math.abs(dc.up)} ${dc.up > 0 ? 'up' : 'dn'}` : '0'}</td><td>${esc(focusOf(p, r.range).short)}</td>` +
      `<td class="c-cm">${Math.abs(hd.cm) < 0.05 ? '0' : (hd.cm > 0 ? '+' : '−') + fx(Math.abs(hd.cm), 1)}</td>` +
      (showW ? `<td>${Math.abs(wm) < 0.05 ? '0' : fx(Math.abs(wm), 1) + (wm > 0 ? ' R' : ' L')}</td>` : '') +
      `<td class="c-j">${S.units.e === 'ftlb' ? fx(B.jToFtlb(row.energyJ), 1) : fx(row.energyJ, 1)}</td>` +
      (a ? `<td class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'Take' : 'Pass'}<span class="pct"> ${Math.round(r.p * 100)}%</span></td>` : '') + `</tr>`;
  }
  $('chartTable').innerHTML = h + '</tbody>';
  renderPocketCard(p, ranges);
  try {
    const hits = B.rangesForHolds(cfgFor(p, { windSpeed: 0 }), MARK_ROWS.map(([mk]) => mk * m + tM), Math.min(160, Math.max(100, to)), 0.1);
    $('marksSub').textContent = `At ${fx(p.mag, 0)}×${t ? `, turret on ${turretText(t)}` : ''}, no wind, today's weather.`;
    let tb = '<thead><tr><th>Reticle point</th><th>On at</th></tr></thead><tbody>';
    MARK_ROWS.forEach(([mk, name], i) => {
      const hs = hits[i];
      if (!hs.length && mk < 0) return;
      tb += `<tr><td>${esc(name)}</td><td>${hs.length ? hs.map(x => `${fx(x.range, 0)} m`).join(' and ') : 'not used'}</td></tr>`;
    });
    $('marksTable').innerHTML = tb + '</tbody>';
  } catch (e) { $('marksTable').innerHTML = ''; }
}

// A pocket card about 74 x 105 mm (A7): clicks and holds at this power for the chart's distances, no wind,
// turret on zero, with the side-focus setting. Printed on its own from Chart.
function renderPocketCard(p, ranges) {
  const box = $('pocketCard'); if (!box) return;
  const list = ranges.slice(0, 11), m = mpm(p, p.mag), click = scopeOf(p).clickMrad, pr = projOf(p);
  let rows;
  try { rows = B.solve(cfgFor(p, { windSpeed: 0, angleDeg: 0 }), list).rows; } catch (e) { box.innerHTML = ''; return; }
  const body = rows.map(r => {
    if (!r.reached) return `<tr><th scope="row">${fx(r.range, 0)}</th><td colspan="3">not reached</td></tr>`;
    const up = dialClicks(r.holdMrad, 0, click).up, sf = focusOf(p, r.range);
    return `<tr${Math.abs(r.range - p.zeroM) < 0.01 ? ' class="z"' : ''}><th scope="row">${fx(r.range, r.range % 1 ? 1 : 0)}</th><td>${up ? `${Math.abs(up)} ${up > 0 ? 'up' : 'down'}` : 'none'}</td><td>${holdWords(r.holdMrad / m)}</td><td>${esc(sf.short)}${sf.unit ? ` ${sf.unit}` : ''}</td></tr>`;
  }).join('');
  box.innerHTML = `<div class="pch"><b>${esc(p.name)}</b><span>${esc(pr.name)}, <span class="nw">zero ${fx(p.zeroM, 0)} m</span></span><span class="pcp">Holds at ${fx(p.mag, 0)}×, no wind, turret on ${esc(zeroWord(p))}${zeroOf(p).up || zeroOf(p).right ? ` (caps ${esc(capsText(zeroOf(p).up, zeroOf(p).right))})` : ''}</span></div>` +
    `<table class="pctab"><thead><tr><th scope="col">m</th><th scope="col">Clicks</th><th scope="col">Hold</th><th scope="col">Focus</th></tr></thead><tbody>${body}</tbody></table>` +
    `<p class="pcf">${p.speedTrued ? '' : `Speed ${vStr(p.v0)} is an estimate: true it on paper first. `}Holdover ${VERSION}, ${new Date().toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}.</p>`;
}

// ---------------- weather ----------------
function renderWeather() {
  $('condStrip').innerHTML = condText();
  const c = S.cond;
  setVal('tC', fx(Math.abs(c.tC), 1)); setVal('rh', fx(c.rh, 0));
  if (c.tC !== 0) $('tBelow').setAttribute('aria-pressed', String(c.tC < 0));
  document.querySelectorAll('[data-pmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pmode === c.pMode)));
  $('pLbl').hidden = c.pMode === 'alt'; $('altLbl').hidden = c.pMode === 'station';
  $('pLbl').firstChild.textContent = c.pMode === 'sea' ? 'Sea-level pressure (hPa)' : 'Station pressure (hPa)';
  setVal('pIn', fx((c.pMode === 'sea' ? c.seaPa : c.pPa) / 100, 1)); setVal('altIn', fx(num(c.altM), 0));
  renderWeatherLight();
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
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function renderWxWind() {
  const wx = S.cond.wx, el = $('wxWind'), ws = S.cond.windSpeed || 0;
  const now = `Set for the shot: <b>${ws > 0 ? `${windDisp(ws)} (${windFeel(ws).name.toLowerCase()}) from ${clockName(S.cond.windClock % 12)}` : 'no wind'}</b>. Change it with Wind on Hunt or Target.`;
  if (!wx || !Number.isFinite(wx.windSpeed)) { el.innerHTML = `${now}<br>Get the weather to see the forecast wind. Wind at shoulder height is usually lower than the 10 m figure.`; return; }
  const from = wx.windFromDeg, dirName = DIRS[Math.round(from / 45) % 8];
  const low = Math.round(wx.windSpeed * SHOULDER * 10) / 10;
  el.innerHTML = `Forecast: <b>${windDisp(wx.windSpeed)}</b> from <b>${dirName}</b> (${fx(from, 0)}°), gusts ${windDisp(wx.gust || 0)}, measured 10 m up. At shoulder height that is about <b>${windDisp(low)}</b> (${windFeel(low).name.toLowerCase()}).<br>${now}` +
    `<label>I'm shooting towards<select id="shootDir"><option value="">choose</option>${DIRS.map((d, i) => `<option value="${i * 45}" ${S.cond.shootDir === i * 45 ? 'selected' : ''}>${d}</option>`).join('')}</select></label>` +
    `<div class="btnrow"><button class="btn" type="button" id="useWxWind">Use ${windDisp(low)} for the shot</button></div>`;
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
// Lay the phone flat on the scope, top edge toward the target; reports progress through say().
async function measureTilt(say) {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') throw new Error('motion access was refused');
    }
    if (typeof DeviceOrientationEvent === 'undefined') throw new Error('no tilt sensor');
    say('Hold still, measuring for 2 seconds…');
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
    say(`Measured ${fx(ang, 1)}° ${ang >= 0 ? 'uphill' : 'downhill'}, phone flat on the scope, top edge toward the target.`);
  } catch (e) {
    say(`Couldn't read the tilt: ${e.message}. Type the angle from your rangefinder instead.`);
  }
}

// ---------------- setup ----------------
function renderSetup() {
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
  setVal('calMag', fx(sc.calMag, 0));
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
  $('projNote').hidden = !projNote; $('projNote').textContent = projNote;
  // the ammo you shoot: each with its speed and its zero; switch here, on Target, or in the turret sheet
  $('loadList').innerHTML = loadsOf(p).length < 2 ? `<p class="sub">Pick another pellet or slug above and it joins your ammo: the app keeps each one's speed and zero, and tells you what to dial to switch.</p>`
    : loadsOf(p).map(l => {
      const on = l.id === p.projectileId, z = zeroOf(p, l.id), v = on ? p.v0 : loadSpeed(p, l.id), trued = on ? p.speedTrued : l.speedTrued;
      const zt = z.predicted ? 'zero predicted' : l.zero.src === 'caps' ? 'zero not checked' : `zero ${l.zero.src === 'measured' ? 'shot' : 'checked'} ${shortDate(l.zero.at)}`;
      return `<div class="loadrow${on ? ' on' : ''}"><span><b>${esc(ammoName(p, l.id))}</b><small>${vStr(v)}${trued ? ', trued' : ''}; ${zt}${z.up || z.right ? `, ${esc(capsText(z.up, z.right))} on the caps` : ''}</small></span>` +
        (on ? '<em>in use</em>' : `<button class="btn mini" type="button" data-ammo="${esc(l.id)}">Use</button><button class="btn mini" type="button" data-loaddel="${esc(l.id)}" aria-label="Remove ${esc(ammoName(p, l.id))}">${icon('trash')}</button>`) + '</div>';
    }).join('');
  const air = p.air || {};
  setVal('airRefill', fx(refillOf(air), 0)); setVal('airBps', air.bps > 0 ? fx(air.bps, 1) : ''); setVal('airSeep', air.seep > 0 ? fx(air.seep * 30, 0) : ''); setVal('airTankL', air.tankL > 0 ? fx(air.tankL, air.tankL % 1 ? 1 : 0) : '');
  $('airNote').textContent = `${air.bps > 0 ? `${fx(air.bps, 1)} bar a shot is from your gauge readings.` : 'Leave Bar a shot empty and the app learns it when you read the gauge after 10 or more shots.'} ` +
    `${air.seep > 0 ? '' : 'Seepage is learned from two readings a week or more apart with no shots between. '}With a fill tank the app counts what each fill takes from it.`;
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
  renderSetupSummary();
  $('credits').innerHTML = 'Animal silhouettes from PhyloPic, public domain: ' + creditsList().map(c => `${esc(c.taxon)} by ${esc(c.by)}`).join('; ') +
    '. Icons: Phosphor Icons (MIT). Typeface: Libre Franklin (SIL Open Font License). Weather: Open-Meteo.';
}
let setupOpen = null, projNote = '';
const speedFitOf = p => speedFit({ v0: p.v0, gr: projOf(p).gr, ratedJ: num(p.rifleEnergyJ), trued: p.speedTrued });
const flag = t => ` <span class="flag">${t}</span>`;
function renderSetupSummary() {
  const p = P(), pr = projOf(p), sc = scopeOf(p), thr = Math.round(S.shotCheck.threshold * 100), fit = speedFitOf(p);
  const edited = Object.keys(S.animalOverrides).filter(k => Object.keys(S.animalOverrides[k] || {}).length).length;
  const sum = {
    profile: esc(p.name) + (S.profiles.length > 1 ? `, ${S.profiles.indexOf(p) + 1} of ${S.profiles.length}` : ''),
    rifle: vStr(p.v0) + (p.speedTrued ? ', trued' : flag(fit ? `too ${fit.fast ? 'fast' : 'slow'} for the pellet` : 'estimate')),
    pellet: esc(pr.name) + (loadsOf(p).length > 1 ? ` <span class="nw">+ ${loadsOf(p).length - 1} more</span>` : ''),
    air: (() => { const air = p.air || {}, i = airInfo(p); return `${i.est.known ? `${esc(i.head)}, ` : ''}refill at ${refillOf(air)} bar` + (air.bps > 0 ? '' : flag('estimate')); })(),
    // a model like 6-24x50 stays on one line
    scope: `${esc(sc.name.replace(' Compact', '').replace(' AMX IR', '').replace(' AMX', '')).replace(/\S+-\S+/g, w => `<span class="nw">${w}</span>`)}, zero ${fx(p.zeroM, 0)} m, height ${fx(p.sightHeightCm, 1)} cm` + (p.scopeHeightMeasured ? '' : flag('guess')),
    shot: `Take it at ${thr} % inside` + (spreadSigma(p).src.startsWith('an estimate') ? flag('spread estimate') : ''),
    animals: `${ANIMALS.length} kinds, ${edited ? `${edited} edited by you` : 'typical sizes'}`,
    display: `${{ auto: 'Follows the phone', light: 'Light', dark: 'Forest night' }[S.theme] || 'Follows the phone'}, energy in ${S.units.e === 'ftlb' ? 'ft-lb' : 'joules'}`,
    backup: 'Copy, share or restore'
  };
  for (const [k, v] of Object.entries(sum)) {
    $('sum-' + k).innerHTML = v;
    const open = setupOpen === k, row = document.querySelector(`.srow[data-sec="${k}"]`);
    row.setAttribute('aria-expanded', String(open));
    $('sec-' + k).hidden = !open;
  }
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
    : 'Optional, and quickest from Side focus on Hunt. Focus on a target at a measured distance until it is sharp and the reticle stays put when you move your head, then write the distance and what the wheel reads. Two or more marks are enough.';
}
function renderSetupLight() {
  const p = P(), pr = projOf(p);
  const e0 = 0.5 * pr.gr * B.GRAIN_KG * p.v0 * p.v0;
  $('v0Hint').innerHTML = `Muzzle energy with ${esc(pr.name)}: <b>${eStr(e0)}</b> (${eAlt(e0)}). Gamo's manual rates the .22 Coyote at 40 J (30 ft-lb); real speed depends on the pellet and the fill pressure.`;
}

// ---------------- target: the paper tools ----------------
const sessionSteps = p => [
  '<b>Measure the scope height</b> (tool above). Inside 20 m it decides most of the hold: 5 mm wrong moves the 10 m hold by about 2.5 mm.',
  '<b>Fill to your hunting pressure</b>. The Coyote is unregulated (max 232 bar), so do the paper work inside the pressure band you hunt with.',
  '<b>Set the side focus for each distance</b>, keep the reticle level and shoot off a solid rest, 5 shots a group, calm air.',
  `<b>Confirm the ${fx(p.zeroM, 0)} m zero</b> with the turret on zero and the crosshair centre. One click (0.1 mrad) moves the impact ${fx(p.zeroM / 10, 0)} mm at ${fx(p.zeroM, 0)} m.`,
  '<b>Measure your groups</b> with the printed target: they set how strict take it or pass is.',
  '<b>Check the reticle at the power you hunt with</b> (tool above): the AMX dots are 1 mrad apart only at exactly 10×.',
  '<b>True the trajectory</b> at your longest distance (45 to 55 m). With no chronograph, let it adjust the speed.',
  '<b>Prove the holds</b> at 10, 30, 40 m and your longest distance at your hunting power, then once with the turret dialled. Near misses point to scope height; far misses to speed or BC.',
  '<b>Hunt inside what you proved</b>, and pass when the app says pass.'
];
let tvTurretTouched = false;
function renderCheck() {
  const p = P();
  $('checkSteps').innerHTML = sessionSteps(p).map(s => `<li>${s}</li>`).join('');
  document.querySelectorAll('[data-tvmode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.tvmode === S.tvMode)));
  if (!$('rcMag').value) $('rcMag').value = fx(p.mag, 0);
  if (!tvTurretTouched) setVal('tvTurret', String(turretOf(p)));
  $('tvHoldLbl').firstChild.textContent = `Held (marks below centre at ${fx(p.mag, 0)}×)`;
  renderGroups(); renderTrue(); renderRc(); renderSh(); renderSeason();
}
// Ready for the season: five paper checks, in the order they are done, each with what is known now.
let openTool = null;
const shortDate = ts => new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short' });
const sideClicks = n => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'click' : 'clicks'} ${n > 0 ? 'right' : 'left'}`;
// The latest group with this ammo, shot at the zero distance with the turret on its zero and the centre held,
// since its zero was last set: where it landed, and the clicks that would put it on the bull.
function zeroGroup(p) {
  const l = loadOf(p), since = (l && l.zero && l.zero.at) || 0;
  const gs = (p.groups || []).filter(g => g.load === p.projectileId && g.when > since && Math.abs(g.R - p.zeroM) <= 1 && !num(g.held) && !num(g.turret)).sort((a, b) => b.when - a.when);
  const g = gs[0];
  if (!g) return null;
  const mmPerClick = p.zeroM * scopeOf(p).clickMrad; // one click at the zero distance, in mm
  return { g, up: Math.round(-g.cyMm / mmPerClick), right: Math.round(-g.cxMm / mmPerClick) };
}
// The photo group's fix, dialled: the zero moves with the turret, as with marked shots.
function applyPhotoZero() {
  const p = P(), zg = zeroGroup(p);
  if (!zg) return;
  const l = ensureLoad(p, p.projectileId), z = zeroOf(p);
  l.zero = { up: z.up + zg.up, right: z.right + zg.right, src: 'measured', at: Date.now(), R: zg.g.R, n: zg.g.n };
  p.turret = capsUp(p) + zg.up; p.turretW = capsRight(p) + zg.right;
  save(); render();
}
function seasonChecks(p) {
  const sc = scopeOf(p), mag = fx(p.mag, p.mag % 1 ? 1 : 0), zg = zeroGroup(p);
  const l = loadOf(p), zl = l && l.zero, z = zeroOf(p), many = loadsOf(p).length > 1;
  const zeroOn = zg && Math.abs(zg.up) <= 1 && Math.abs(zg.right) <= 1;
  const own = !!zl && (zl.src === 'measured' || zl.src === 'checked');
  const zeroDone = own || zeroOn;
  const sig = spreadSigma(p), meas = num((p.subtension || {})[String(p.mag)]);
  return {
    height: { done: !!p.scopeHeightMeasured, sub: p.scopeHeightMeasured ? `Measured: ${fx(p.sightHeightCm, 1)} cm${p.scopeHeightAt ? `, ${shortDate(p.scopeHeightAt)}` : ''}.` : `${fx(p.sightHeightCm, 1)} cm is a guess; it sets close holds.` },
    zero: { done: !!zeroDone, title: `Zero at ${fx(p.zeroM, 0)} m${many ? `, ${ammoName(p)}` : ''}`,
      sub: zeroOn ? `Group on the bull, ${shortDate(zg.g.when)}.`
        : own ? (zl.src === 'measured' ? `Zeroed from ${zl.n || 3} shots at ${fx(zl.R || p.zeroM, 0)} m, ${shortDate(zl.at)}.` : `Checked ${shortDate(zl.at)}.`)
        : zg ? `Last group ${fx(Math.hypot(zg.g.cxMm, zg.g.cyMm), 0)} mm off the bull: open for the fix.`
        : z.predicted ? `Predicted${z.ref ? ` from the ${ammoName(p, z.ref)} zero` : ''}: shoot 3 to confirm it.` : 'Not checked yet.' },
    groups: { done: (p.groups || []).length > 0 || num(S.shotCheck.sigmaMrad) > 0,
      sub: (p.groups || []).length ? `${p.groups.length} ${p.groups.length === 1 ? 'group' : 'groups'}, last ${shortDate(Math.max(...p.groups.map(g => g.when)))}: spread ${fx(sig.v, 2)} mrad.`
        : num(S.shotCheck.sigmaMrad) > 0 ? `Spread typed in Setup: ${fx(sig.v, 2)} mrad.` : 'None yet, so take it or pass uses an estimate.' },
    reticle: { done: !!sc.ffp || Number.isFinite(meas), title: `Reticle at ${mag}×`,
      sub: sc.ffp ? 'First focal plane: right at every power.' : Number.isFinite(meas) ? `Measured: 1 mark is ${fx(meas, 3)} mrad.` : `Not checked: the marks are exact only at ${fx(sc.calMag, 0)}×.` },
    speed: { done: !!p.speedTrued, sub: p.speedTrued ? `Trued: ${vStr(p.v0)}${p.speedTruedAt ? `, ${shortDate(p.speedTruedAt)}` : ''}.` : `${vStr(p.v0)} is an estimate.` }
  };
}
function renderSeason() {
  const p = P(), ck = seasonChecks(p), keys = Object.keys(ck), n = keys.filter(k => ck[k].done).length;
  $('seasonIntro').textContent = `Five checks on paper, before the season and after any knock. ${n === 0 ? 'None done yet.' : n === keys.length ? 'All done.' : `${n} of ${keys.length} done.`}`;
  for (const k of keys) {
    const row = $('chk-' + k), c = ck[k];
    row.classList.toggle('done', c.done);
    row.querySelector('.chkmark').innerHTML = c.done ? icon('check') : '';
    if (c.title) row.querySelector('b').textContent = c.title;
    row.querySelector('.chks').textContent = c.sub;
    const b = row.querySelector('[data-tool]'), open = openTool === k;
    b.setAttribute('aria-expanded', String(open));
    b.textContent = open ? 'Close' : b.dataset.label;
    $('tool-' + k).hidden = !open;
  }
  // the zero check: how to shoot it, and the fix when the last group at the zero distance missed
  const zg = zeroGroup(p), click = scopeOf(p).clickMrad === 0.1 ? '0.1 mrad' : '¼ MOA';
  const many = loadsOf(p).length > 1;
  $('zeroHow').textContent = `Shoot 3 to 5 shots${many ? ` with the ${ammoName(p)}` : ''} at ${fx(p.zeroM, 0)} m off a rest, turret on ${zeroWord(p)}, crosshair centre on the bull, in the steady part of the air. Mark them on the paper below the picture, or measure them from a photo. If the middle of the group is on the bull, the zero is good.`;
  if (!zg) $('zeroOut').innerHTML = '';
  else {
    const g = zg.g, on = Math.abs(zg.up) <= 1 && Math.abs(zg.right) <= 1;
    const where = `${fx(Math.abs(g.cyMm), 0)} mm ${g.cyMm < 0 ? 'low' : 'high'}, ${fx(Math.abs(g.cxMm), 0)} mm ${g.cxMm < 0 ? 'left' : 'right'}`;
    const fix = 'dial ' + [zg.up ? clicksText(zg.up) : '', zg.right ? sideClicks(zg.right) : ''].filter(Boolean).join(' and ');
    $('zeroOut').innerHTML = on ? `<div class="banner info">Last group at ${fx(g.R, 0)} m, ${shortDate(g.when)}: ${where}. That is on the bull.</div>`
      : `<div class="banner note"><b>Last group at ${fx(g.R, 0)} m, ${shortDate(g.when)}: ${where}.</b> To move the zero, ${fix} (${click} clicks), then save it, and shoot another group to confirm.<br><button class="btn primary" type="button" id="zeroApply">${icon('check')}I dialled it: save the zero</button></div>`;
  }
}
function toggleTool(k) {
  openTool = openTool === k ? null : k;
  renderSeason();
  if (openTool) $('chk-' + k).scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
  const tr = Math.round(num($('tvTurret').value) || 0);
  if (!(R > 0)) { out.innerHTML = ''; return; }
  // turret clicks up aim the barrel higher exactly like holding over by the same angle
  const heldMrad = held * mpm(p, p.mag) + tr * scopeOf(p).clickMrad;
  let pred;
  try { pred = B.predictedImpactCm(cfgFor(p, { windSpeed: 0, angleDeg: 0 }), R, heldMrad); } catch (e) { out.innerHTML = ''; return; }
  let html = `<p class="sub">With the current settings the app expects the group <b>${fx(Math.abs(pred), 1)} cm ${pred < 0 ? 'below' : 'above'}</b> the bull at ${fx(R, 0)} m (level, no wind, today's weather${tr ? `, turret ${turretText(tr)}` : ''}).</p>`;
  if (!Number.isFinite(cm)) { out.innerHTML = html + '<p class="sub">Enter the measured group to true it.</p>'; return; }
  const obs = cm * dir;
  if (R < Math.max(30, 1.5 * p.zeroM)) html += `<div class="banner info">True at 30 m or more, well past the ${fx(p.zeroM, 0)} m zero; closer groups barely depend on speed.</div>`;
  const cfg = cfgFor(p, { windSpeed: 0, angleDeg: 0 });
  if (S.tvMode === 'v') {
    const v = B.trueVelocity(cfg, R, obs, heldMrad);
    if (v == null) html += `<div class="banner warn">No sensible speed matches that group. Check the distance, the turret, the hold and the direction.</div>`;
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
function startMeasure(dist) {
  const p = P(), pr = projOf(p);
  openMeasure({
    distance: dist > 0 ? Math.round(dist) : S.range >= 10 ? Math.round(S.range) : 30, side: 160, calibre: pr.diaMm || 5.5, mag: fx(p.mag, 0), heldMarks: 0, turret: turretOf(p),
    onSave: g => { p.groups = [...(p.groups || []), { ...g, load: p.projectileId }]; save(); render(); },
    onTrue: g => {
      showTab('check');
      $('tvR').value = fx(g.R, 0); $('tvCm').value = fx(Math.abs(g.cyMm) / 10, 1); $('tvDir').value = g.cyMm >= 0 ? '1' : '-1'; $('tvHold').value = fx(g.held, 1);
      $('tvTurret').value = String(Math.round(g.turret || 0)); tvTurretTouched = true;
      openTool = 'speed'; renderTrue(); renderSeason(); $('chk-speed').scrollIntoView({ block: 'start' });
    }
  });
}

// ---------------- quick sheets: side focus, wind, slope ----------------
let fk = '';
function openFocusSheet() { fk = ''; renderFocusSheet(); }
function renderFocusSheet() {
  const p = P(), R = S.range, sf = focusOf(p, R), marks = parseFocusMarks(p.sfMarks);
  const r0 = fx(R, R % 1 ? 1 : 0);
  openSheet(`<div class="sheethead"><h2>Side focus for ${r0} m</h2>${closeBtn()}</div>` +
    `<div class="sfbig">${esc(sf.main)}<small>${sf.calibrated ? `from your ${marks.length} wheel marks` : `the printed ${sf.unit === 'm' ? 'metre' : 'yard'} mark for ${r0} m`}${sf.closest ? ', its closest focus' : ''}</small></div>` +
    `<h3>Teach it your wheel</h3>` +
    `<p class="sub">Focus on something at exactly ${r0} m until it is sharp and the reticle stays put on it when you move your head. Then type what the wheel reads and save.</p>` +
    `<div class="kpdisp" id="fkDisp">${fk || '0'}<span>on the wheel</span></div>` +
    `<div class="keypad">${keypadHTML('data-fkey')}</div>` +
    `<button class="key ok" type="button" data-fsave>Save for ${r0} m</button>` +
    (marks.length ? `<h3>Your wheel marks</h3><div class="marklist">${marks.map(mk => `<div><span><b>${fx(mk.d, mk.d % 1 ? 1 : 0)} m</b> reads ${fx(mk.reading, mk.reading % 1 ? 1 : 0)}</span><button class="btn" type="button" data-fdel="${mk.d}">Remove</button></div>`).join('')}</div>` +
      (marks.length < 2 ? '<p class="sub">Save one more distance and the app works out every distance in between.</p>' : '<p class="sub">Two near and one far mark cover the whole wheel best, for example 12, 25 and 50 m.</p>') : ''), 'focus');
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

function clockHTML(cur, attr, size = 200, rad = 78) {
  let h = '';
  for (let k = 1; k <= 12; k++) {
    const ang = (k % 12) * Math.PI / 6, c = size / 2;
    h += `<button type="button" role="radio" ${attr}="${k % 12}" aria-checked="${(k % 12) === cur}" style="left:${c + rad * Math.sin(ang)}px;top:${c - rad * Math.cos(ang)}px" aria-label="From ${k} o'clock">${k}</button>`;
  }
  return h;
}
function renderWindSheet() {
  const c = S.cond, u = WIND_UNITS[S.units.wind] || WIND_UNITS.ms, ws = c.windSpeed || 0, shown = ws * u.k, cl = c.windClock % 12, cur = windFeel(ws);
  const sp = v => `${fx(v * u.k, u.step < 1 ? 1 : 0)} ${u.label}`;
  openSheet(`<div class="sheethead"><h2>Wind</h2>${closeBtn()}</div>` +
    `<h3 class="sheeth">How strong is it?</h3>` +
    `<div class="feelgrid" role="radiogroup" aria-label="Wind by feel">${WIND_FEEL.map(f => `<button type="button" role="radio" data-wpre="${f.ms}" aria-checked="${cur.id === f.id}" aria-label="${f.name}: ${f.cue}, about ${sp(f.ms)}"><b>${f.name}</b><span>${f.cue}</span></button>`).join('')}</div>` +
    `<div class="sizebig"><button class="step" type="button" data-wstep="-1" aria-label="Less wind">${icon('minus')}</button><output>${fx(shown, u.step < 1 ? 1 : 0)}<small>${u.label}${cur.id === 'gale' ? ': too windy for an air rifle' : ''}</small></output><button class="step" type="button" data-wstep="1" aria-label="More wind">${icon('plus')}</button></div>` +
    `<div class="segline" role="radiogroup" aria-label="Wind unit">${Object.entries(WIND_UNITS).map(([k, x]) => `<button type="button" role="radio" data-wunit="${k}" aria-checked="${S.units.wind === k}">${x.label}</button>`).join('')}</div>` +
    `<p class="sub">The speeds are at shoulder height, where the pellet flies: about two-thirds of a forecast's 10 m wind.</p>` +
    `<h3 class="sheeth">Where does it come from?</h3>` +
    `<p class="sub">12 is from the target, 3 from your right.</p>` +
    `<div class="clock mini" role="radiogroup" aria-label="Wind direction">${clockHTML(cl, 'data-wclock')}<div class="ctr"><span>from</span><b>${clockName(cl)}</b><span>${crossFraction(cl)}</span></div></div>` +
    `<button class="btn primary" type="button" data-close style="width:100%">Done</button>`, 'wind');
}
function windSet(ms) { S.cond.windSpeed = Math.max(0, Math.min(30, Math.round(ms * 100) / 100)); save(); render(); if (sheetKind === 'wind') renderWindSheet(); }
function windStep(dir) { const u = WIND_UNITS[S.units.wind] || WIND_UNITS.ms; windSet(((S.cond.windSpeed || 0) * u.k + dir * u.step) / u.k); }

let tiltMsg = '';
function renderSlopeSheet() {
  const ang = S.cond.angleDeg || 0, dir = ang < 0 ? -1 : ang > 0 ? 1 : (S.cond.slopeDir || 1);
  openSheet(`<div class="sheethead"><h2>Uphill or downhill</h2>${closeBtn()}</div>` +
    `<div class="segline" role="radiogroup" aria-label="Uphill or downhill"><button type="button" role="radio" data-sdir="1" aria-checked="${dir > 0}">Uphill</button><button type="button" role="radio" data-sdir="-1" aria-checked="${dir < 0}">Downhill</button></div>` +
    `<div class="sizebig"><button class="step" type="button" data-sstep="-1" aria-label="One degree less">${icon('minus')}</button><output>${fx(Math.abs(ang), 0)}°<small>${Math.abs(ang) < 0.5 ? 'level' : ang > 0 ? 'uphill' : 'downhill'}</small></output><button class="step" type="button" data-sstep="1" aria-label="One degree more">${icon('plus')}</button></div>` +
    `<div class="quick presets">${[0, 5, 10, 15, 20, 25, 30].map(v => `<button type="button" data-spre="${v}" class="${Math.abs(Math.abs(ang) - v) < 0.5 ? 'on' : ''}">${v}°</button>`).join('')}</div>` +
    `<button class="btn" type="button" data-tilt style="width:100%;margin-top:12px">${icon('mountains')}Measure with the phone on the scope</button>` +
    `<p class="sub" id="tiltStatus">${esc(tiltMsg || 'Use the angle your rangefinder shows, and the distance along the line of sight.')}</p>` +
    `<button class="btn primary" type="button" data-close style="width:100%;margin-top:6px">Done</button>`, 'slope');
}
function slopeSet(a) {
  S.cond.angleDeg = Math.max(-60, Math.min(60, Math.round(a)));
  if (S.cond.angleDeg) S.cond.slopeDir = S.cond.angleDeg < 0 ? -1 : 1;
  save(); render();
  if (sheetKind === 'slope') renderSlopeSheet();
}

// ---------------- target view: paper at a known distance ----------------
let tReticle = null, tLastZoom = false;
function renderTarget() {
  const p = P(), R = S.range, face = FACES.find(f => f.id === S.tface) || FACES[0];
  renderAmmoStrip();
  renderMark();
  $('faces').innerHTML = FACES.map(f => `<button type="button" class="chip sp" role="radio" data-face="${f.id}" aria-checked="${f.id === face.id}">${faceThumb(f)}<span>${esc(f.name)}</span></button>`).join('');
  if (!tReticle) tReticle = new ReticleView($('tReticleBox'));
  const list = $('tSet');
  const fail = msg => { list.innerHTML = `<div><dt>Check</dt><dd>${esc(msg)}</dd></div>`; };
  const prob = setupProblem(p) || condProblem();
  if (prob) { fail(prob); return; }
  let sc;
  try { sc = shotRows(p, [R], { head: face.bullCm, heart: face.bullCm, ftlb: 0 }, 'head')[0]; } catch (e) { fail(e.message); return; }
  if (!sc || !sc.reached) { fail(`The pellet does not reach ${fx(R, 0)} m.`); return; }
  const row = sc.row, m = mpm(p, p.mag), t = turretOf(p), w = turretWOf(p), adv = adviceFor(p, row), z = zeroOf(p), zw = zeroWord(p);
  const held = heldAfter(p, row), side = sideAfter(p, row);
  const vMarks = held.mrad / m, hMarks = side.mrad / m, dv = describeVertical(vMarks);
  const windy = Math.abs(side.cm) >= 0.05, dead = Math.abs(vMarks) < 0.15;
  const kk = ellipseK(S.shotCheck.threshold), groupCm = 2 * kk * Math.max(sc.sp.sx, sc.sp.sy);
  const pct = sc.p > 0.995 ? 'over 99' : Math.round(sc.p * 100);
  const thr = Math.round(S.shotCheck.threshold * 100);

  // the shot, set up in the order it is done: the turret, the aim, the wind, what to expect
  const wFix = w ? dialWords(0, -w) : ''; // the windage back to this ammo's zero
  const tsub0 = adv.state === 'none' ? `nothing to dial at ${fx(R, 0)} m` : adv.state === 'right' ? `right for ${fx(R, 0)} m` : `${cap1(adv.move)} for a centre hold`;
  const tsub = (!wFix ? tsub0 : adv.state === 'dial' ? `${tsub0}, and ${wFix}` : `dial ${wFix} back to ${zw}`) +
    (z.predicted ? '. The zero is predicted: confirm it with 3 shots below' : '');
  const tact = adv.state === 'dial' ? `<button class="btn mini" type="button" data-tset="${adv.need}" data-wzero aria-label="Done: the turret is set">${icon('check')}${adv.need === 0 ? 'Done' : 'Dialled'}</button>`
    : w ? `<button class="btn mini" type="button" data-tset="${t}" data-wzero aria-label="Done: the windage is back on the zero">${icon('check')}Done</button>`
    : adv.state === 'right' ? `<button class="btn mini" type="button" data-tset="0">Back to zero</button>` : '';
  const ai = airInfo(p);
  const rows = [
    { t: 'Air', v: ai.head, s: ai.st === 'refill' ? `refill before you zero or check: low air throws shots low` : ai.say, a: `<button class="btn mini" type="button" data-airopen="">Log</button>` },
    { t: 'Turret', v: (t === 0 ? `On ${zw}` : `On ${clicksText(t)}`) + (w ? `, ${Math.abs(w)} ${w > 0 ? 'right' : 'left'}` : ''), s: tsub, a: tact },
    { t: 'Aim', v: dead ? 'Centre on the bull' : `${dv.point}${dv.fine ? `, ${dv.fine}` : ''}`,
      s: dead ? (t ? `the turret takes the whole hold` : `the zero takes care of it`) : `on the bull: ${fx(Math.abs(vMarks), 1)} ${marksWord(vMarks)} ${vMarks > 0 ? 'over' : 'under'}, ${fx(Math.abs(held.cm), 1)} cm ${held.cm > 0 ? 'high' : 'low'}` },
    { t: 'Wind', v: windy ? `${fx(Math.abs(hMarks), 1)} ${marksWord(hMarks)} ${hMarks > 0 ? 'right' : 'left'}` : 'None set',
      s: windy ? `${fx(Math.abs(side.cm), 1)} cm at ${fx(R, 0)} m` : 'set Wind above when the grass or flags move' },
    { t: 'Group', v: `${thr} % inside ${fx(groupCm, 1)} cm`, s: `${pct} % of shots in the ${fx(face.bullCm * 10, 0)} mm bull` }
  ];
  list.innerHTML = rows.map(r => `<div><dt>${r.t}</dt><dd>${esc(r.v)}${r.s ? `<small>${esc(r.s)}</small>` : ''}</dd>${r.a ? `<span class="act">${r.a}</span>` : ''}</div>`).join('');

  // the plate: the paper where the hold puts it
  const k = 10 / (R * m), aimY = vMarks, aimX = -hMarks;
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
  tReticle.update({ aimX, aimY, cmToMarks: k, animal: { geo: faceGeometry(face), zone: 'head', killCm: face.bullCm, key: face.id, hideZone: true }, spread: { rx: kk * sc.sp.sx, ry: kk * sc.sp.sy } });
  const pxPerCm = k * boxW / (2 * tReticle.R), L = niceBar(pxPerCm);
  $('tZone').innerHTML = `<b>Bull</b>${fx(face.bullCm * 10, 0)} mm`;
  $('tSpread').innerHTML = `<b><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9"/></svg>${thr} %</b>of shots`;
  $('tScale').innerHTML = `<i style="width:${fx(L * pxPerCm, 1)}px"></i>${L} cm`;
}

// ---------------- mark your shots: a group on paper to clicks, and this ammo's zero ----------------
// A 16 cm square of 1 cm squares, like the printed Holdover target, centred on the bull. Tap where each shot hit.
let markShots = [], markSaved = null;
const MARK_HALF = 8; // cm each side of the bull
function renderMark() {
  const p = P(), R = S.range, sc = scopeOf(p), face = FACES.find(f => f.id === S.tface) || FACES[0], name = ammoName(p);
  const mmClick = sc.clickMrad * R, ai = airInfo(p);
  $('markSub').innerHTML = `Shoot 3 with the <b>${esc(name)}</b> at ${fx(R, 0)} m, aimed as the list above says, then tap where each one hit. 1 square is 1 cm; one click moves the shot ${fx(mmClick, mmClick < 10 ? 1 : 0)} mm here.`;
  // the paper
  const H = MARK_HALF, lines = [];
  for (let i = -H; i <= H; i++) {
    const cls = i === 0 ? 'c' : i % 5 === 0 ? 'f' : '';
    lines.push(`<line class="${cls}" x1="${i}" y1="${-H}" x2="${i}" y2="${H}"/><line class="${cls}" x1="${-H}" y1="${i}" x2="${H}" y2="${i}"/>`);
  }
  const bull = Math.min(3, Math.max(0.6, face.bullCm / 2)), dot = (projOf(p).diaMm || 5.5) / 20;
  const c = markShots.length >= 2 ? correction(markShots, R, sc.clickMrad) : null;
  const shots = markShots.map((s, i) => `<circle class="hole" cx="${s.x}" cy="${-s.y}" r="${dot}"/><text x="${s.x + 0.45}" y="${-s.y - 0.4}">${i + 1}</text>`).join('');
  const mid = c ? `<line class="tomid" x1="${c.mx}" y1="${-c.my}" x2="0" y2="0"/><path class="mid" d="M${c.mx - 0.6} ${-c.my}H${c.mx + 0.6}M${c.mx} ${-c.my - 0.6}V${-c.my + 0.6}"/>` : '';
  $('markGrid').innerHTML = `<rect x="${-H}" y="${-H}" width="${2 * H}" height="${2 * H}" class="paper"/>${lines.join('')}<circle r="${bull}" class="bull"/><circle r="${Math.max(0.25, bull * 0.23)}" class="bullin"/>${mid}${shots}`;
  $('markUndo').disabled = !markShots.length; $('markClear').disabled = !markShots.length;
  // the answer
  const airNote = ai.st === 'refill' ? `<div class="banner warn"><b>Air about ${fx(ai.est.bar, 0)} bar.</b> Refill first: low air throws shots low, and the zero would follow it.</div>`
    : ai.st === 'full' ? `<p class="sub">Full fill: the first few shots can run a touch slow. Fire two or three before the group.</p>` : '';
  let out = '';
  if (markSaved && !markShots.length) {
    const l = loadOf(p, markSaved.id), zz = l && l.zero;
    out = `<div class="banner info"><b>Saved the ${esc(ammoName(p, markSaved.id))} zero</b>${zz ? `: ${esc(capsText(zz.up, zz.right))} on the caps` : ''}. Shoot 3 more to check it. <button class="btn mini" type="button" id="markUndoZero">Undo</button></div>`;
  } else if (markShots.length < 3) {
    out = `<p class="sub">${markShots.length} of 3 shots marked${markShots.length ? '' : ': tap the paper'}.</p>` + airNote;
  } else {
    const k = correction(markShots, R, sc.clickMrad), words = dialWords(k.up, k.right, true);
    const wide = k.esMrad > Math.max(0.9, 4 * spreadSigma(p).v), far = Math.abs(R - p.zeroM) > 10;
    out = `<div class="markfix"><span>Correction for the ${esc(name)} at ${fx(R, 0)} m</span><b>${words ? `Dial ${esc(words)}` : 'On the bull: nothing to dial'}</b></div>` +
      `<p class="sub">The middle of the group is ${fx(Math.abs(k.my), 1)} cm ${k.my < 0 ? 'low' : 'high'} and ${fx(Math.abs(k.mx), 1)} cm ${k.mx < 0 ? 'left' : 'right'}. Group ${fx(k.es, 1)} cm (${fx(k.esMrad, 2)} mrad).</p>` +
      (wide ? `<div class="banner note">That group is wide for ${fx(R, 0)} m. Check for a flyer, or shoot 3 more before you dial a big change.</div>` : '') +
      (far ? `<p class="sub">Away from the ${fx(p.zeroM, 0)} m zero a miss can also be the speed: zero at ${fx(p.zeroM, 0)} m, and true the speed in Ready for the season.</p>` : '') +
      airNote +
      `<div class="btnrow"><button class="btn primary" type="button" id="markSave">${icon('check')}${words ? 'I dialled it: save the zero' : 'Save as the zero'}</button></div>`;
  }
  $('markOut').innerHTML = out;
}
function saveMarkZero() {
  const p = P(), R = S.range, k = correction(markShots, R, scopeOf(p).clickMrad);
  if (!k || k.n < 3) return;
  const l = ensureLoad(p, p.projectileId), z = zeroOf(p);
  markSaved = { id: l.id, zero: l.zero ? { ...l.zero } : null, turret: capsUp(p), turretW: capsRight(p) };
  // the turret moves by the clicks and the zero with it, so what to hold here stays the same and now hits
  l.zero = { up: z.up + k.up, right: z.right + k.right, src: 'measured', at: Date.now(), R, n: k.n };
  p.turret = capsUp(p) + k.up; p.turretW = capsRight(p) + k.right;
  markShots = [];
  save(); render();
}
function undoMarkZero() {
  const p = P(), s = markSaved;
  if (!s) return;
  const l = loadOf(p, s.id);
  if (l) l.zero = s.zero;
  p.turret = s.turret; p.turretW = s.turretW;
  markSaved = null;
  save(); render();
}

// ---------------- back after a break ----------------
// Opened again after a break (8 hours or more): clear last time's wind and slope, which belong to that
// day, and ask for a quick check of what the app cannot see: the turret and the zoom ring.
function noteBreak(now = Date.now()) {
  const last = S.lastSeen;
  if (Number.isFinite(last) && now - last >= BREAK_MS) {
    const c = S.cond, was = { windSpeed: c.windSpeed || 0, windClock: c.windClock, angleDeg: c.angleDeg || 0 };
    const had = was.windSpeed > 0 || Math.abs(was.angleDeg) >= 0.5;
    S.backCheck = { gapMs: now - last, was: had ? was : (S.backCheck && S.backCheck.was) || null };
    c.windSpeed = 0; c.angleDeg = 0;
  }
  S.lastSeen = now;
}
function renderBackCard() {
  const bc = S.backCheck, boxes = document.querySelectorAll('.backcard');
  if (!bc) { boxes.forEach(el => { el.hidden = true; el.innerHTML = ''; }); return; }
  const p = P(), t = turretOf(p), mg = fx(p.mag, p.mag % 1 ? 1 : 0), many = loadsOf(p).length > 1, ai = airInfo(p), anc = ai.est.anchor;
  const rows = [
    ...(many ? [{ t: 'Ammo', v: ammoName(p), s: 'Is this what is in the magazine?', a: `<button class="btn mini" type="button" data-dopen="turret">Change</button>` }] : []),
    { t: 'Air', v: ai.est.known ? `${ai.head}?` : 'Not logged',
      s: ai.est.known ? `${anc.k === 'fill' ? `Filled to ${anc.bar} bar` : `The gauge read ${anc.bar} bar`} ${breakText(Date.now() - anc.t)} ago. Read the gauge.` : 'Read the gauge, and log fills from now on.',
      a: `<button class="btn mini" type="button" data-airopen="">Gauge</button>` },
    { t: 'Turret', v: t === 0 ? `On ${zeroWord(p)}` : cap1(clicksText(t)), s: t === 0 ? `Check the caps read ${capsText(capsUp(p), capsRight(p))}.` : 'Still dialled? If you turned it back, tap On zero.',
      a: t === 0 ? '' : `<button class="btn mini" type="button" data-tset="0">On zero</button>` },
    { t: 'Power', v: `${mg}×`, s: 'Set the zoom ring to this, or change it to what your scope is on.',
      a: `<button class="btn mini" type="button" data-dopen="mag">Change</button>` }
  ];
  if (bc.was) {
    const w = bc.was, parts = [];
    if (w.windSpeed > 0) parts.push(`${windDisp(w.windSpeed)} wind from ${clockName(w.windClock % 12)}`);
    if (Math.abs(w.angleDeg) >= 0.5) parts.push(`${fx(Math.abs(w.angleDeg), 0)}° ${w.angleDeg > 0 ? 'uphill' : 'downhill'}`);
    rows.push({ t: 'Last time', v: 'Cleared', s: `It was ${parts.join(' and ')}. Set today's below.` });
  }
  const html = `<h2>Before you shoot</h2><p class="sub">Back after ${breakText(bc.gapMs)}. Check the rifle matches the app.</p>` +
    `<dl class="setlist">${rows.map(r => `<div><dt>${r.t}</dt><dd>${esc(r.v)}<small>${esc(r.s)}</small></dd>${r.a ? `<span class="act">${r.a}</span>` : ''}</div>`).join('')}</dl>` +
    `<div class="btnrow"><button class="btn primary" type="button" data-ready>${icon('check')}Ready</button><button class="btn" type="button" data-howto>How to use it</button></div>`;
  boxes.forEach(el => { if (el.innerHTML !== html) el.innerHTML = html; el.hidden = false; });
}
// A speed that does not suit the pellet (most likely kept from another one) puts every hold past the zero
// out: say which way, and offer the speed the rifle's rating gives this pellet.
function renderSpeedCard() {
  const p = P(), pr = projOf(p), fit = speedFitOf(p), boxes = document.querySelectorAll('.speedcard');
  if (!fit) { boxes.forEach(el => { el.hidden = true; el.innerHTML = ''; }); return; }
  const rated = num(p.rifleEnergyJ), z = fx(p.zeroM, 0);
  const html = `<h2>Check the speed</h2><p class="sub">At ${vStr(p.v0)}, the ${esc(pr.name)} would carry ${eWhole(fit.e)}, ${fit.fast ? 'more' : 'less'} than the rifle's ${eWhole(rated)}, ` +
    `so the holds come out too ${fit.fast ? 'small' : 'big'} and past ${z} m shots land ${fit.fast ? 'low' : 'high'}.</p>` +
    `<div class="btnrow"><button class="btn primary" type="button" data-v0fix="${fit.v}">${icon('check')}Use ${vStr(fit.v)}</button><button class="btn" type="button" data-setupsec="rifle">Setup</button></div>` +
    `<p class="sub">${vStr(fit.v)} is what ${eWhole(rated)} gives this pellet: true it on paper when you can. If ${vStr(p.v0)} was measured, tick that in Setup instead.</p>`;
  boxes.forEach(el => { if (el.innerHTML !== html) el.innerHTML = html; el.hidden = false; });
}
function showHowTo() {
  const go = () => { const d = $('howto'); d.open = true; d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  if (tab !== 'shoot') { showTab('shoot'); requestAnimationFrame(go); } else go();
}

// ---------------- render dispatch ----------------
function render() {
  document.body.classList.toggle('shoot', tab === 'shoot');
  renderBackCard();
  renderSpeedCard();
  updateInputs();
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
  const nr = Math.max(1, Math.min(400, Math.round(r * 10) / 10));
  if (nr !== S.range && markShots.length) markShots = []; // marked shots belong to the distance they were shot at
  S.range = nr;
  if (src) S.rangeSource = src;
  save(); render();
}
function bind() {
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  // the shot inputs and the answers, on every view
  $('views').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const dial = b.closest('.dial');
    if (dial && b.dataset.dstep) { dialStep(dial.dataset.dial, num(b.dataset.dstep)); return; }
    if (b.dataset.dopen) { openDial(b.dataset.dopen); return; }
    if (b.dataset.rstep) { setRange(Math.round(S.range) + num(b.dataset.rstep), 'rf'); return; }
    if ('ropen' in b.dataset) { openKeypad(); return; }
    if (b.dataset.r && b.closest('.inputs')) { setRange(num(b.dataset.r), 'rf'); return; }
    if (b.dataset.act === 'focus') { openFocusSheet(); return; }
    if (b.dataset.tset !== undefined) { setTurret(num(b.dataset.tset), 'wzero' in b.dataset); return; }
    if (b.dataset.ammo) { switchAmmo(b.dataset.ammo); return; }
    if (b.dataset.airopen !== undefined) { openAirSheet(b.dataset.airopen); return; }
    if ('ready' in b.dataset) { S.backCheck = null; save(); render(); return; }
    if (b.dataset.v0fix) { const p = P(), v = num(b.dataset.v0fix); if (v > 20 && v < 600) { p.v0 = v; p.speedTrued = false; save(); render(); } return; }
    if (b.dataset.setupsec) { setupOpen = b.dataset.setupsec; showTab('setup'); return; }
    if (b.dataset.setzone) { S.target.zone = b.dataset.setzone; S.zoomPref = null; save(); render(); return; }
    if ('howto' in b.dataset) { showHowTo(); return; }
    if (b.dataset.go) { showTab(b.dataset.go); }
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
    if (t.dataset.wunit) { S.units.wind = t.dataset.wunit; save(); render(); renderWindSheet(); return; }
    if (t.dataset.wclock) { S.cond.windClock = num(t.dataset.wclock); save(); render(); renderWindSheet(); return; }
    if (t.dataset.sstep) { slopeSet((S.cond.slopeDir || 1) * Math.max(0, Math.abs(S.cond.angleDeg || 0) + num(t.dataset.sstep))); return; }
    if (t.dataset.spre) { slopeSet(num(t.dataset.spre) * (S.cond.slopeDir || 1)); return; }
    if (t.dataset.sdir) { S.cond.slopeDir = num(t.dataset.sdir); slopeSet(S.cond.slopeDir * Math.abs(S.cond.angleDeg || 0)); return; }
    if ('tilt' in t.dataset) { measureTilt(msg => { tiltMsg = msg; const s = $('tiltStatus'); if (s) s.textContent = msg; }).then(() => { if (sheetKind === 'slope') renderSlopeSheet(); }); return; }
    if (t.dataset.tstep) { setTurret(turretOf(P()) + num(t.dataset.tstep)); return; }
    if (t.dataset.tpre) { setTurret(num(t.dataset.tpre), 'wzero' in t.dataset); if ('tclose' in t.dataset) closeSheet(); return; }
    if (t.dataset.wstepw) { setTurretW(turretWOf(P()) + num(t.dataset.wstepw)); return; }
    if (t.dataset.ammo) { switchAmmo(t.dataset.ammo); return; }
    if ('reindex' in t.dataset) { reindexCaps(); return; }
    if (t.dataset.airshots) { airDo(a => logShots(a, num(t.dataset.airshots))); return; }
    if (t.dataset.airfill) { airDo(a => logFill(a, num(t.dataset.airfill))); return; }
    if (t.dataset.airstep) { airVal = Math.max(0, Math.min(COYOTE_AIR.max + 20, (airVal || 0) + num(t.dataset.airstep))); renderAirSheet(); return; }
    if ('airgauge' in t.dataset) { const v = airVal; airDo(a => logGauge(a, v)); return; }
    if ('airfillv' in t.dataset) { const v = airVal; airDo(a => logFill(a, v)); return; }
    if ('airundo' in t.dataset) { airDo(undoLast); return; }
    if (t.dataset.airtank) { airDo(a => logTank(a, num(t.dataset.airtank))); return; }
    if ('bysize' in t.dataset) { openBySize(); return; }
    if ('close' in t.dataset) { closeSheet(); return; }
    if (t.dataset.mag) { P().mag = num(t.dataset.mag); save(); closeSheet(); render(); }
    else if (t.dataset.animal) { S.target.animalId = t.dataset.animal; save(); closeSheet(); renderStrip(); render(); }
    else if (t.dataset.dim) { sizeDim = t.dataset.dim; openBySize(); }
    else if (t.dataset.sz) { sizeMarks = Math.max(0.2, Math.min(12, Math.round((sizeMarks + num(t.dataset.sz)) * 10) / 10)); refreshBySize(); }
    else if ('usesize' in t.dataset && t.dataset.usesize) { setRange(num(t.dataset.usesize), 'size'); closeSheet(); }
  });
  sheet.addEventListener('input', e => { if (e.target.id === 'szSlider') { sizeMarks = num(e.target.value); refreshBySize(); } });
  sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
  $('strip').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'guide') { openGuide(); return; }
    S.target.animalId = b.dataset.animal; S.zoomPref = null; save(); renderStrip(); render();
  });
  document.querySelectorAll('[data-zone]').forEach(b => b.addEventListener('click', () => { S.target.zone = b.dataset.zone; S.zoomPref = null; save(); render(); }));
  document.querySelectorAll('[data-pose]').forEach(b => b.addEventListener('click', () => { S.target.pose = b.dataset.pose; save(); render(); }));
  $('faces').addEventListener('click', e => { const b = e.target.closest('[data-face]'); if (!b) return; S.tface = b.dataset.face; S.tZoomPref = null; save(); render(); });
  $('tZoomBtn').addEventListener('click', () => { S.tZoomPref = !tLastZoom; save(); render(); });
  $('zoomBtn').addEventListener('click', () => { S.zoomPref = !lastZoom; save(); render(); });
  $('installBar').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'installBtn') doInstall();
    else if (t.id === 'installLater') { S.installDismissed = true; save(); renderInstallBar(); }
  });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (tab === 'shoot' || tab === 'check') render(); }, 120); });
  for (const [id, k] of [['chFrom', 'from'], ['chTo', 'to'], ['chStep', 'step']]) {
    $(id).addEventListener('change', () => { const v = num($(id).value); if (v > 0) { S.chart[k] = v; save(); renderChart(); } });
  }
  // the chart prints as a page; the pocket card prints alone, at its own size, to cut out
  const doPrint = card => { document.body.classList.toggle('print-card', card); if (APP && APP.print) APP.print(); else window.print(); };
  $('printBtn').addEventListener('click', () => doPrint(false));
  $('cardPrint').addEventListener('click', () => doPrint(true));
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
  $('wxWind').addEventListener('click', e => { if (e.target.id === 'useWxWind' && S.cond.wx) { S.cond.windSpeed = Math.round(S.cond.wx.windSpeed * SHOULDER * 10) / 10; save(); render(); } });
  $('wxWind').addEventListener('change', e => {
    if (e.target.id === 'shootDir' && S.cond.wx) {
      const d = num(e.target.value); if (!Number.isFinite(d)) return;
      S.cond.shootDir = d;
      const rel = ((S.cond.wx.windFromDeg - d) % 360 + 360) % 360;
      S.cond.windClock = Math.round(rel / 30) % 12;
      save(); render();
    }
  });
  const pNum = (id, fn, after) => $(id).addEventListener('input', () => { const v = num($(id).value); if (Number.isFinite(v)) { fn(P(), v); save(); renderSetupSummary(); if (after) after(); } });
  $('v-setup').addEventListener('click', e => {
    const b = e.target.closest('.srow'); if (!b) return;
    setupOpen = setupOpen === b.dataset.sec ? null : b.dataset.sec;
    renderSetupSummary();
    if (setupOpen) b.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  $('profSel').addEventListener('change', () => { S.activeId = $('profSel').value; save(); renderSetup(); });
  $('profName').addEventListener('input', () => { P().name = $('profName').value.slice(0, 40) || 'Profile'; save(); renderSetupSummary(); });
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
  $('v0Trued').addEventListener('change', () => { const p = P(); p.speedTrued = $('v0Trued').checked; if (p.speedTrued) p.speedTruedAt = Date.now(); save(); renderSetupSummary(); });
  $('v0FromJ').addEventListener('click', () => {
    const p = P(), pr = projOf(p);
    if (!(p.rifleEnergyJ > 0)) return;
    p.v0 = Math.round(Math.sqrt(2 * p.rifleEnergyJ / (pr.gr * B.GRAIN_KG)) * 10) / 10; p.speedTrued = false; save(); renderSetup();
  });
  $('scopeSel').addEventListener('change', () => { const p = P(); p.scopeId = $('scopeSel').value; p.calMag = null; const sc = scopeOf(p); p.mag = Math.max(sc.min, Math.min(sc.max, p.mag)); save(); renderSetup(); });
  pNum('calMag', (p, v) => { if (v > 0 && v <= 60) p.calMag = v; });
  pNum('sh', (p, v) => { if (v >= 0 && v < 20) p.sightHeightCm = v; });
  pNum('zero', (p, v) => { if (v >= 2 && v < 300) p.zeroM = v; });
  $('shMeasured').addEventListener('change', () => { const p = P(); p.scopeHeightMeasured = $('shMeasured').checked; if (p.scopeHeightMeasured) p.scopeHeightAt = Date.now(); save(); renderSetupSummary(); });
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
  // A new pellet keeps the energy, not the speed: a heavier pellet leaves the barrel slower. Say so.
  // A new pellet joins the ammo and keeps the energy, not the speed (a heavier pellet leaves the barrel slower);
  // one used before brings back its own speed. The turret stays put: the app says what to dial.
  $('projSel').addEventListener('change', () => switchAmmo($('projSel').value));
  $('loadList').addEventListener('click', e => {
    const b = e.target.closest('[data-loaddel]'); if (!b) return;
    const p = P(), id = b.dataset.loaddel;
    if (id === p.projectileId || !confirm(`Remove ${ammoName(p, id)} from your ammo? Its zero and speed go with it.`)) return;
    p.loads = loadsOf(p).filter(l => l.id !== id); save(); render();
  });
  const airNum = (id, fn) => $(id).addEventListener('change', () => { const p = P(); p.air = { ...(p.air || {}) }; fn(p.air, num($(id).value)); save(); render(); });
  airNum('airRefill', (a, v) => { if (v >= 50 && v <= 220) a.refill = v; });
  airNum('airBps', (a, v) => { a.bps = v > 0.3 && v < 15 ? v : null; });
  airNum('airSeep', (a, v) => { a.seep = v > 0 && v < 150 ? v / 30 : null; });
  airNum('airTankL', (a, v) => { a.tankL = v > 0 && v < 100 ? v : 0; });
  $('pnModel').addEventListener('change', () => { $('pnTableLbl').hidden = $('pnModel').value !== 'CUSTOM'; });
  $('pnSave').addEventListener('click', () => {
    const name = $('pnName').value.trim(), gr = num($('pnGr').value), dia = num($('pnDia').value), bc = num($('pnBC').value), model = $('pnModel').value;
    const msg = $('pnMsg');
    if (!name || !(gr > 0) || !(bc > 0 && bc < 2)) { msg.textContent = 'Give it a name, a weight in grains and a BC (e.g. 0.030).'; return; }
    let table;
    if (model === 'CUSTOM') { table = B.parseDragTable($('pnTable').value); if (!table) { msg.textContent = 'The drag table needs at least two lines of "Mach Cd", with Mach rising.'; return; } }
    const x = { id: 'my-' + uid(), name: name.slice(0, 60), kind: $('pnKind').value, diaMm: Number.isFinite(dia) ? dia : 5.5, gr, bc, model, table, src: 'Your entry.' };
    S.myProjectiles.unshift(x); switchAmmo(x.id);
    msg.textContent = `Saved "${x.name}" and selected it.`;
    ['pnName', 'pnGr', 'pnDia', 'pnBC', 'pnTable'].forEach(id => $(id).value = '');
    renderSetup();
  });
  $('pnDel').addEventListener('click', () => {
    const p = P(); const x = S.myProjectiles.find(y => y.id === p.projectileId); if (!x) return;
    if (!confirm(`Delete "${x.name}" from your library?`)) return;
    // the ammo it was goes too; a profile shooting it moves to its other ammo, or the first pellet
    const next = loadsOf(p).find(l => l.id !== x.id);
    if (p.projectileId === x.id) switchAmmo(next ? next.id : PROJECTILES[0].id);
    S.myProjectiles = S.myProjectiles.filter(y => y.id !== x.id);
    S.profiles.forEach(pp => {
      pp.loads = loadsOf(pp).filter(l => l.id !== x.id);
      if (pp.projectileId === x.id) { pp.projectileId = (pp.loads[0] || { id: PROJECTILES[0].id }).id; }
      if (!pp.loads.length) pp.loads = normProfile({ ...pp, loads: [] }).loads;
    });
    save(); render();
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
  $('themeSel').addEventListener('change', () => { S.theme = $('themeSel').value; save(); applyTheme(); renderSetupSummary(); });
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
  $('measureBtn').addEventListener('click', () => startMeasure());
  // mark your shots: a tap on the paper is a shot, in cm from the bull (x right, y up), to the nearest mm
  $('markGrid').addEventListener('click', e => {
    if (markShots.length >= 5) return;
    const m = $('markGrid').getScreenCTM(); if (!m) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const clamp = v => Math.round(Math.max(-MARK_HALF, Math.min(MARK_HALF, v)) * 10) / 10;
    markShots.push({ x: clamp(pt.x), y: clamp(-pt.y) }); markSaved = null; renderMark();
  });
  $('markUndo').addEventListener('click', () => { markShots.pop(); renderMark(); });
  $('markClear').addEventListener('click', () => { markShots = []; renderMark(); });
  $('markOut').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'markSave') saveMarkZero(); else if (b.id === 'markUndoZero') undoMarkZero(); });
  $('seasonCard').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) toggleTool(b.dataset.tool); });
  $('zeroGood').addEventListener('click', () => {
    const p = P(), l = ensureLoad(p, p.projectileId), z = zeroOf(p);
    l.zero = { up: z.up, right: z.right, src: 'checked', at: Date.now() }; // a predicted zero shot and found good becomes this ammo's own
    p.zeroCheckedAt = Date.now(); openTool = null; save(); render();
  });
  $('zeroMark').addEventListener('click', () => { openTool = null; renderSeason(); $('markCard').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  $('zeroOut').addEventListener('click', e => { const b = e.target.closest('#zeroApply'); if (b) applyPhotoZero(); });
  $('zeroMeasure').addEventListener('click', () => startMeasure(P().zeroM));
  $('groupsList').addEventListener('click', e => {
    const t = e.target.closest('[data-gdel]'); if (!t) return;
    const p = P(); p.groups.splice(num(t.dataset.gdel), 1); save(); renderCheck();
  });
  ['tvR', 'tvCm', 'tvHold', 'tvDir', 'tvTurret'].forEach(id => $(id).addEventListener(id === 'tvDir' ? 'change' : 'input', () => { if (id === 'tvTurret') tvTurretTouched = true; renderTrue(); }));
  document.querySelectorAll('[data-tvmode]').forEach(b => b.addEventListener('click', () => { S.tvMode = b.dataset.tvmode; save(); renderCheck(); }));
  $('tvOut').addEventListener('click', e => {
    const t = e.target.closest('#tvApply'); if (!t) return;
    const p = P();
    if (t.dataset.v) { p.v0 = Math.round(num(t.dataset.v) * 10) / 10; p.speedTrued = true; p.speedTruedAt = Date.now(); }
    else if (t.dataset.bc) {
      const pr = projOf(p), bc = Math.round(num(t.dataset.bc) * 10000) / 10000;
      const x = { ...clone(pr), id: 'my-' + uid(), name: `${pr.name.replace(/ \(trued.*\)$/, '')} (trued ${new Date().toLocaleDateString()})`, bc, src: `Trued on paper from ${pr.bc} ${pr.model}.` };
      // the trued copy is the same ammo: it keeps its zero
      const l = loadOf(p); if (l) l.id = x.id;
      S.myProjectiles.unshift(x); p.projectileId = x.id; p.speedTrued = true; p.speedTruedAt = Date.now();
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
    const p = P(); p.sightHeightCm = Math.round(num(t.dataset.v) * 100) / 100; p.scopeHeightMeasured = true; p.scopeHeightAt = Date.now(); save(); renderSeason();
    $('shOut').innerHTML = `<div class="banner info">Scope height set to ${fx(p.sightHeightCm, 2)} cm.</div>`;
  });
}

// ---------------- start ----------------
noteBreak(); saveNow();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { S.lastSeen = Date.now(); saveNow(); return; }
  const had = S.backCheck;
  noteBreak(); saveNow();
  if (S.backCheck !== had) render();
});
applyTheme();
hydrateIcons();
buildInputs();
bind();
renderStrip();
showTab(tab, false);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* not granted */ });
if (!APP && 'serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline install not available */ });
}
window.__holdover = { get state() { return S; }, B };
