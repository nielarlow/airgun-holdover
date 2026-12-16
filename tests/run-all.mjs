const files = ['./test-physics.mjs', './test-reference-pybc.mjs', './test-hawke-amx-chart.mjs', './test-reticle-text.mjs', './test-pelletarc.mjs', './test-targets.mjs', './test-scopeset.mjs', './test-fieldcheck.mjs', './test-zeroswitch.mjs', './test-air.mjs'];
let failed = 0, passed = 0;
for (const f of files) { const r = (await import(f)).default; failed += r.failed; passed += r.passed; }
console.log(`\nTOTAL: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
