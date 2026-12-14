// Tiny test harness (no dependencies).
let passed = 0, failed = 0;
const fails = [];
export function check(name, ok, detail = '') {
  if (ok) passed++; else { failed++; fails.push(name + (detail ? ' — ' + detail : '')); }
}
export function near(name, actual, expected, tol, unit = '') {
  const ok = Number.isFinite(actual) && Math.abs(actual - expected) <= tol;
  check(name, ok, `got ${Number(actual).toFixed(4)}${unit}, expected ${Number(expected).toFixed(4)}${unit} ± ${tol}`);
  return ok;
}
export function summary(label) {
  console.log(`${label}: ${passed} passed, ${failed} failed`);
  for (const f of fails) console.log('  FAIL ' + f);
  const r = { passed, failed };
  passed = 0; failed = 0; fails.length = 0;
  return r;
}
