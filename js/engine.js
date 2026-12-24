// One universe in, one verdict out.
import { C } from './constants.js';
import { recipe, family, star, SUNLIKE } from './stars.js';
import { hydrogen, structure } from './cosmos.js';

export const DIALS = [
  { id: 'gravity', name: 'Gravity', lo: 1e-6, hi: 1e10 },
  { id: 'electric', name: 'Electric force', lo: 1e-2, hi: 10 },
  { id: 'strong', name: 'Strong force', lo: 0.2, hi: 2 },
  { id: 'weak', name: 'Weak force', lo: 1e-3, hi: 1e3 },
  { id: 'electron', name: 'Electron weight', lo: 1e-3, hi: 10 },
  { id: 'darkEnergy', name: 'Dark energy', lo: 1e-2, hi: 1e6 },
  { id: 'darkMatter', name: 'Dark matter', lo: 1e-2, hi: 1e3 },
  { id: 'ripples', name: 'Big Bang ripples', lo: 1e-3, hi: 1e4 },
];
export const OURS = Object.fromEntries(DIALS.map(d => [d.id, 1]));

// Each half depends on only some of the dials, so remember the last few answers.
const memo = (f, keys) => { const m = new Map(); return d => { const k = keys.map(x => d[x]).join(); let v = m.get(k); if (!v) { if (m.size > 400) m.clear(); m.set(k, v = f(d)); } return v; }; };
const bang = memo(hydrogen, ['gravity', 'electric', 'strong', 'weak', 'electron']), clump = memo(structure, ['gravity', 'electric', 'electron', 'darkEnergy', 'darkMatter', 'ripples']);
const born = memo(d => {
  const h = bang(d); if (!h.X || h.why === 'no nuclei') return { fam: { ok: false, why: h.why } };
  const r = recipe(d, h.X * 0.943), fam = family(r);
  // The very first stars have only hydrogen and helium to work with. If those can't light, none ever do.
  if (fam.ok && r.route !== 'cno') { const p = family(recipe(d, h.X, false)); if (!p.ok) return { r, fam: p }; }
  return { r, fam };
}, ['gravity', 'electric', 'strong', 'weak', 'electron']);

export function tune(dials, deep = false) {
  const d = { ...OURS, ...dials }, h = bang(d), out = { d, X: h.X, stars: false };
  const s = clump(d); out.space = deep ? s : null; out.gas = s.gas; out.first = s.first && s.first.t / C.yr;
  // In the order things happen: hydrogen, clumps, cooling, ignition.
  out.steps = [!(h.why === 'neutrons' || h.why === 'burned'), !['smooth', 'torn'].includes(s.why), !['hot', 'holes', 'thin'].includes(s.why), true];
  const { fam, r } = born(d);
  out.steps[3] = fam.ok; out.fam = fam;
  out.why = !out.steps[0] ? h.why : s.why || (fam.ok ? null : fam.why);
  out.stars = !out.why;
  if (fam.ok) {
    const S = fam.sun; Object.assign(out, { Mmin: fam.Mmin / C.Msun, Mmax: fam.Mmax / C.Msun, sun: { M: S.M / C.Msun, R: S.R / C.Rsun, L: S.L / C.Lsun, T: S.Teff, core: S.T, life: S.life / C.yr, boil: S.boil, helium: S.helium }, route: r.route });
    out.big = null; if (deep) { out.recipe = r; }
    // A planet at the right warmth. Chemistry's temperature follows the strength of atoms.
    const warm = 280 * d.electric ** 2 * d.electron, au = S.R * (S.Teff / warm) ** 2 / 2;
    out.year = 2 * Math.PI * Math.sqrt(au ** 3 / (r.G * S.M)) / C.yr; out.disc = S.R / au / (C.Rsun / C.au); out.au = au / C.au;
    // How tall something can stand without breaking when it falls (Press 1980)
    out.height = (d.electric / d.gravity) ** 0.25 / (d.electric * d.electron);
  }
  return out;
}
export { star, SUNLIKE };
