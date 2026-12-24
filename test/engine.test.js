import test from 'node:test'; import assert from 'node:assert/strict';
import { tune, DIALS, OURS } from '../js/engine.js'; import { recipe, star, family } from '../js/stars.js'; import { C } from '../js/constants.js'; import { hydrogen, growth, cooling } from '../js/cosmos.js'; import { MISSIONS } from '../js/missions.js'; import { glow } from '../js/colour.js';
const near = (a, b, f, what) => assert.ok(a / b < f && b / a < f, `${what}: ${a} against ${b}`);

test('our own stars come out right, from red dwarfs to giants', () => {
  const r = recipe(OURS, 0.71);
  // mass, light, radius, surface heat: measured or detailed-model values for newborn stars, solar units and kelvin
  for (const [m, L, R, T] of [[0.1, 9e-4, 0.12, 2800], [0.3, 0.0115, 0.3, 3400], [0.5, 0.038, 0.46, 3700], [1, 0.7, 0.89, 5620], [2, 16.4, 1.6, 8600], [5, 550, 2.65, 17100], [10, 5700, 3.94, 25200], [20, 43600, 6, 34000], [50, 362000, 10.1, 44500], [100, 1.29e6, 15, 50000]]) {
    const s = star(r, m * C.Msun); assert.ok(s.ok, `${m} lights`); near(s.L / C.Lsun, L, 1.35, `light of ${m}`); near(s.R / C.Rsun, R, 1.4, `size of ${m}`); near(s.Teff, T, 1.28, `heat of ${m}`);
  }
  near(star(r, C.Msun).life / C.yr, 1e10, 1.35, 'life of the Sun'); assert.ok(!star(r, 0.07 * C.Msun).ok, 'a brown dwarf never lights');
  const f = family(r); near(f.Mmin / C.Msun, 0.08, 1.25, 'lightest star'); near(f.Mmax / C.Msun, 130, 1.2, 'heaviest star');
});
test('the Big Bang leaves the right mix', () => { near(1 - hydrogen(OURS).X, 0.247, 1.1, 'helium'); assert.equal(hydrogen({ ...OURS, electron: 2.6 }).why, 'neutrons'); assert.equal(hydrogen({ ...OURS, electric: 1.85 }).why, 'neutrons'); });
test('gravity a million times stronger gives the small, brief suns Martin Rees described', () => {
  // Just Six Numbers, 1999: a billion times less matter in a star, and about 10,000 years of life, with the same mix of gas
  const r = recipe({ ...OURS, gravity: 1e6 }, 0.71); near(family(recipe(OURS, 0.71)).Mmax / family(r).Mmax, 1e9, 1.3, 'heaviest star');
  const s = star(r, C.Msun / 1e9); assert.ok(s.ok, 'a billionth of the Sun lights'); near(s.life / C.yr, 1e4, 1.35, 'life');
});
test('limits sit where the papers put them', () => {
  const edge = (id, a, b) => { for (let i = 0; i < 24; i++) { const m = Math.sqrt(a * b); if (tune({ [id]: m }).stars) a = m; else b = m; } return a; };
  near(edge('electron', 1, 9), 2.53, 1.03, 'electron'); near(edge('electric', 1, 9), 1.78, 1.03, 'electric');
  const e = edge('darkEnergy', 1, 1e6); assert.ok(e > 100 && e < 5000, `dark energy ${e}`); near(edge('strong', 1.1, 1.99), 1.5, 1.08, 'strong');
  let a = 1, b = 1e10; for (let i = 0; i < 24; i++) { const m = Math.sqrt(a * b), r = recipe({ ...OURS, gravity: m }, hydrogen({ ...OURS, gravity: m }).X, false); r.heA = 0; if (family(r).ok) a = m; else b = m; } assert.ok(a > 2e5 && a < 1e7, `hydrogen-only gravity limit ${a}`);
  assert.ok(tune({ strong: 1.1 }).stars && tune({ strong: 0.9 }).stars, 'paired protons and missing deuterium do not end stars');
});
test('growth and cooling match known values', () => { near(growth(1e6), 1.43728, 1.01, 'growth'); near(growth(0.6889 / 0.3111) / Math.cbrt(0.6889 / 0.3111), 0.787, 1.01, 'growth today'); near(cooling(2e4).L, 5e-23 * 3, 6, 'cooling'); const u = tune({}, true); const n = u.space.steps.findIndex(s => s.a >= 1), p = u.space.steps[n - 1], q = u.space.steps[n]; near((p.t + (q.t - p.t) * (1 - p.a) / (q.a - p.a)) / 3.156e16, 13.8, 1.02, 'age'); assert.ok(u.first > 1e8 && u.first < 4e8, 'first stars'); });
test('every puzzle starts unsolved and has an answer', () => {
  const answers = [{ gravity: 100 }, { ripples: 3000 }, { gravity: 2e7 }, { gravity: 0.01 }, { electron: 3 }, { darkEnergy: 2e4, ripples: 12 }, { darkMatter: 0.01, ripples: 40 }, { weak: 1e-3 }, { electric: 1.6 }];
  MISSIONS.forEach((m, i) => { assert.ok(!m.test(tune({ ...OURS, ...m.set })), m.say); assert.ok(m.test(tune(answers[i])), `answer to ${m.say}`); });
});
test('no combination of dials breaks it', () => { let x = 7; const r = () => (x = x * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { const u = tune(Object.fromEntries(DIALS.map(d => [d.id, d.lo * (d.hi / d.lo) ** r()]))); if (u.stars) for (const v of [u.sun.T, u.sun.R, u.sun.L, u.sun.life, u.year]) assert.ok(v > 0 && isFinite(v)); else assert.ok(typeof u.why === 'string'); } });
test('hot things have the right colour', () => { const [r, , b] = glow(3000), [R, , B] = glow(15000); assert.ok(r > b * 3 && B > R); });
