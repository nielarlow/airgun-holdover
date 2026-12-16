// Built-in data: scopes, projectiles, quarry energy guidelines, default profile.

// Hawke Airmax scopes with the AMX / AMX IR reticle.
// AMX booklet (Hawke, supplied with model 13220): "When on 10x magnification, the gap between two
// Mil dots is equal to 1 Mil". Second-focal-plane (SFP) models are therefore true at 10x only;
// FFP models are true at every power. Clicks: 1/10 MRAD on 30 mm models, 1/4 MOA on 1-inch models.
export const SCOPES = [
  { id: 'h13220', name: 'Airmax 30 SF Compact 6-24x50 AMX IR', code: '13220', min: 6, max: 24, calMag: 10, ffp: false, clickMrad: 0.1, verified: true },
  { id: 'h13200', name: 'Airmax 30 SF Compact 3-12x40 AMX IR', code: '13200', min: 3, max: 12, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13210', name: 'Airmax 30 SF Compact 4-16x44 AMX IR', code: '13210', min: 4, max: 16, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13260', name: 'Airmax 30 Touch 3-12x32 AMX IR', code: '13260', min: 3, max: 12, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13305', name: 'Airmax 30 WA SF 10x44 AMX IR', code: '13305', min: 10, max: 10, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13311', name: 'Airmax 30 WA SF 4-16x50 AMX IR', code: '13311', min: 4, max: 16, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13321', name: 'Airmax 30 WA SF 6-24x50 AMX IR', code: '13321', min: 6, max: 24, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13341', name: 'Airmax 30 WA SF 8-32x50 AMX IR', code: '13341', min: 8, max: 32, calMag: 10, ffp: false, clickMrad: 0.1 },
  { id: 'h13350', name: 'Airmax 30 FFP SF 4-16x50 AMX IR', code: '13350', min: 4, max: 16, calMag: 10, ffp: true, clickMrad: 0.1 },
  { id: 'h13352', name: 'Airmax 30 FFP SF 6-24x50 AMX IR', code: '13352', min: 6, max: 24, calMag: 10, ffp: true, clickMrad: 0.1 },
  { id: 'h13100', name: 'Airmax 2-7x32 AO AMX', code: '13100', min: 2, max: 7, calMag: 10, ffp: false, clickMrad: 0.0727 },
  { id: 'h13110', name: 'Airmax 3-9x40 AO AMX', code: '13110', min: 3, max: 9, calMag: 10, ffp: false, clickMrad: 0.0727 },
  { id: 'h13130', name: 'Airmax 4-12x40 AO AMX', code: '13130', min: 4, max: 12, calMag: 10, ffp: false, clickMrad: 0.0727 },
  { id: 'h13140', name: 'Airmax 4-12x50 AO AMX', code: '13140', min: 4, max: 12, calMag: 10, ffp: false, clickMrad: 0.0727 }
];

// AMX geometry in reticle units (1 unit = the dot gap = 1 MRAD at 10x), from Hawke's AMX booklet.
export const AMX = {
  dots: [1, 2, 3, 4],                 // on all four arms
  dotDia: 0.22,
  bars: [[0.5, 0.33], [1.5, 1], [2.5, 2], [3.5, 3], [4.5, 4]], // [distance below centre, full width]
  postStart: 5, postEnd: 10, postWidth: 0.47,
  lineEnd: 4.88
};

// Projectile library (.22 / 5.5 mm). A BC is only valid with the drag model it was made for.
// src: where the number comes from. "est" values are starting points to true on paper.
export const PROJECTILES = [
  { id: 'jsb-ej-1589', name: 'JSB Exact Jumbo 15.89 gr', kind: 'pellet', diaMm: 5.52, gr: 15.89, bc: 0.030, model: 'GA',
    src: 'Starting estimate (GA). Matches H&N\'s published 0.029 for its 15.89 gr dome. True it on paper.' },
  { id: 'jsb-ejh-1813', name: 'JSB Exact Jumbo Heavy 18.13 gr', kind: 'pellet', diaMm: 5.52, gr: 18.13, bc: 0.033, model: 'GA',
    src: 'Starting estimate (GA). True it on paper.' },
  { id: 'jsb-ejm-2539', name: 'JSB Exact Jumbo Monster 25.39 gr', kind: 'pellet', diaMm: 5.52, gr: 25.39, bc: 0.042, model: 'GA',
    src: 'Starting estimate (GA). True it on paper.' },
  { id: 'aa-field-16', name: 'Air Arms Diabolo Field 16 gr', kind: 'pellet', diaMm: 5.52, gr: 16.0, bc: 0.030, model: 'GA',
    src: 'Starting estimate (GA); made by JSB, same shape as Exact Jumbo.' },
  { id: 'hn-bar15', name: 'H&N Baracuda 15 15.89 gr', kind: 'pellet', diaMm: 5.52, gr: 15.89, bc: 0.029, model: 'GA',
    src: 'H&N published BC 0.029 (H&N does not state the drag model; used with GA).' },
  { id: 'hn-bar18', name: 'H&N Baracuda 18 18.13 gr', kind: 'pellet', diaMm: 5.52, gr: 18.13, bc: 0.029, model: 'GA',
    src: 'H&N published BC 0.029 (model not stated; used with GA).' },
  { id: 'hn-barhunter', name: 'H&N Baracuda Hunter 18.21 gr', kind: 'pellet', diaMm: 5.5, gr: 18.21, bc: 0.026, model: 'GA',
    src: 'H&N published BC 0.026 (model not stated; used with GA).' },
  { id: 'hn-barhx', name: 'H&N Baracuda Hunter Extreme 18.52 gr', kind: 'pellet', diaMm: 5.5, gr: 18.52, bc: 0.027, model: 'GA',
    src: 'H&N published BC 0.027 (model not stated; used with GA).' },
  { id: 'hn-barmatch', name: 'H&N Baracuda Match 21.14 gr', kind: 'pellet', diaMm: 5.52, gr: 21.14, bc: 0.039, model: 'GA',
    src: 'H&N published BC 0.039 (model not stated; used with GA).' },
  { id: 'hn-ftt', name: 'H&N Field Target Trophy 14.66 gr', kind: 'pellet', diaMm: 5.53, gr: 14.66, bc: 0.019, model: 'GA',
    src: 'H&N published BC 0.019 (model not stated; used with GA). Looks low; true it.' },
  { id: 'hn-slug21', name: 'H&N Slug HP 21 gr', kind: 'slug', diaMm: 5.51, gr: 21, bc: 0.091, model: 'G1',
    src: 'H&N published BC 0.091 (model not stated; slug BCs are normally G1).' },
  { id: 'hn-slug23', name: 'H&N Slug HP 23 gr', kind: 'slug', diaMm: 5.51, gr: 23, bc: 0.094, model: 'G1',
    src: 'H&N published BC 0.094 (model not stated; used with G1).' },
  { id: 'hn-slug25', name: 'H&N Slug HP II 25 gr', kind: 'slug', diaMm: 5.51, gr: 25, bc: 0.100, model: 'G1',
    src: 'H&N published BC 0.1 (model not stated; used with G1).' },
  { id: 'hn-slug27', name: 'H&N Slug HP II 27 gr', kind: 'slug', diaMm: 5.51, gr: 27, bc: 0.095, model: 'G1',
    src: 'H&N published BC 0.095 (model not stated; used with G1).' },
  { id: 'hn-slug30', name: 'H&N Slug HP II 30 gr', kind: 'slug', diaMm: 5.51, gr: 30, bc: 0.106, model: 'G1',
    src: 'H&N published BC 0.106 (model not stated; used with G1).' },
  { id: 'hn-hslug34', name: 'H&N Heavy Slug 34 gr', kind: 'slug', diaMm: 5.51, gr: 34, bc: 0.108, model: 'G1',
    src: 'H&N published BC 0.108 (model not stated; used with G1). Needs a strong rifle.' },
  { id: 'hn-hslug36', name: 'H&N Heavy Slug 36 gr', kind: 'slug', diaMm: 5.51, gr: 36, bc: 0.109, model: 'G1',
    src: 'H&N published BC 0.109 (model not stated; used with G1).' },
  { id: 'hawke-generic', name: 'Generic .22 pellet (Hawke AMX booklet)', kind: 'pellet', diaMm: 5.5, gr: 16.9, bc: 0.0183, model: 'GA',
    src: 'Hawke AMX reticle booklet example: BC 0.0183. Conservative.' }
];

// Minimum energy at the target for a humane head shot, by quarry. The sources give these as the
// energy a rifle should deliver; applying them at impact (as here) is the cautious reading.
export const QUARRY = [
  { id: 'small-birds', name: 'Small birds (starling, mynah)', ftlb: 5,
    src: 'Airgun Depot hunting guidelines: small birds 5 ft-lb, kill zone ½ inch.' },
  { id: 'doves', name: 'Doves and pigeons', ftlb: 8,
    src: 'Pyramyd AIR game guide: quarry under 2 lb, at least 8 ft-lb (Airgun Depot: medium birds 7).' },
  { id: 'rabbit', name: 'Rabbit, hare, squirrel-sized', ftlb: 10,
    src: 'Pyramyd AIR game guide: 2-20 lb small game, at least 10 ft-lb, head shot (Airgun Depot: 9).' }
];

export const DEFAULT_PROFILE = {
  name: 'Coyote Whisper .22',
  rifle: 'Gamo Coyote Whisper 5.5 mm (Gamo manual: 40 J / 30 ft-lb)',
  rifleEnergyJ: 40,
  scopeId: 'h13220',
  mag: 10,
  sightHeightCm: 5.0,
  sfUnit: 'yd',        // the Airmax side-focus wheel is printed in yards
  sfMarks: '',         // the user's own wheel marks, 'metres = reading' per line
  zeroM: 20,
  turret: 0,           // elevation turret, clicks up from the zero (negative = down)
  v0: 275,
  projectileId: 'jsb-ej-1589',
  quarryId: 'rabbit',
  zeroAtmo: null,          // null = zeroed in today's conditions
  speedTrued: false,
  scopeHeightMeasured: false,
  subtension: {}           // measured mrad per mark, keyed by magnification
};

export const CHART_DEFAULT = { from: 10, to: 60, step: 5 };
