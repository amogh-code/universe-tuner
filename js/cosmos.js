// From the Big Bang to clouds of gas: how much hydrogen is left, how fast matter clumps, and whether the clumps can cool.
import { C, phase, E_np } from './constants.js';

const Q0 = C.split(1), DECAY0 = phase(Q0, C.meMeV);

// Hydrogen left after the first minutes. Neutrons and protons swap until space thins out, then helium locks the neutrons up.
export function hydrogen(d) {
  const Q = C.split(d.electric), me = C.meMeV * d.electron;
  if (Q <= me) return { X: 0, why: 'neutrons' };                        // hydrogen atoms fall in on themselves
  if (d.strong <= 0.25 * Math.sqrt(d.electric)) return { X: 1, why: 'no nuclei' };
  const rate = 255 / 878.4 / Q0 ** 5 * d.weak ** 2, H = 1.13 / Q0 ** 2 * Math.sqrt(d.gravity);
  // dXn/dlnT = -(rates)/H, Bernstein, Brown & Feinberg 1989
  let Xn = 0.5, T = Q * 40; const f = (T, X) => { const x = Q / T, l = rate * T ** 5 * (12 + 6 * x + x * x); return -(l / (H * T * T)) * (Math.exp(-x) * (1 - X) - X); };
  let l = Math.log(T); const end = Math.log(Q / 60), n = 160, h = (end - l) / n; Xn = 1 / (1 + Math.exp(1 / 40));
  for (let i = 0; i < n; i++, l += h) {                                  // implicit step: stiff while the swap is fast
    const T = Math.exp(l + h), x = Q / T, k = rate * T ** 5 * (12 + 6 * x + x * x) / (H * T * T) * -h;
    Xn = (Xn + k * Math.exp(-x)) / (1 + k * (1 + Math.exp(-x)));
  }
  if (d.strong < C.noDeuteron) return { X: 1 - 1e-9, Xn };                // nothing sticks, stray neutrons decay
  const tau = 878.4 / d.weak ** 2 * DECAY0 / Math.max(phase(Q, me), 1e-9), Tn = 0.0775 * C.Bd(d.strong) / 2.2246, t = 132 * (0.1 / Tn) ** 2 / Math.sqrt(d.gravity);
  Xn *= Math.exp(-t / tau);
  // Around +50% the strong force lets protons pair up directly and nothing is left (MacDonald & Mullan 2009).
  const s = Math.max(0, Math.min(1, (d.strong - 1.3) / 0.25)), left = 1 - s * s * (3 - 2 * s), X = (1 - 2 * Xn) * left;
  return X < 1e-3 ? { X: 0, why: 'burned' } : { X, Xn };
}

// ---------- clumping ----------
const om = (C.Ob + C.Oc) * C.h ** 2, ob = C.Ob * C.h ** 2, aeq0 = C.Or / (C.Ob + C.Oc);
const rhom0 = 1.878e-29 * om;                                             // matter density when space is as cool as our sky now
export const MASS0 = rhom0 * 4 / 3 * Math.PI * C.Mpc ** 3;               // g in a sphere of 1 Mpc
function shape(dm, arec) {                                               // Eisenstein & Hu 1998, no-wiggle, plus damping of ordinary matter
  const wc = om - ob, wb = ob, w = wc * dm + wb, fb = wb / w, fc = 1 - fb, th = 2.7255 / 2.7;
  const s = 44.5 * Math.log(9.83 / w) / Math.sqrt(1 + 10 * wb ** 0.75), sh = s > 5 ? s : 5;
  const ag = 1 - 0.328 * Math.log(431 * w) * fb + 0.38 * Math.log(22.3 * w) * fb * fb, a = Math.max(0.05, ag);
  const aeq = aeq0 * om / w, p = (Math.sqrt(1 + 24 * fc) - 1) / 4, slow = arec > aeq ? (arec / aeq) ** (p - 1) : 1;
  const ks = 1.6 * wb ** 0.52 * w ** 0.73 * (1 + (10.4 * w) ** -0.95);
  return { w, fb, aeq, T(k) { const G = w * (a + (1 - a) / (1 + (0.43 * k * sh) ** 4)), q = k * th * th / G, L = Math.log(2 * Math.E + 1.8 * q); return L / (L + (14.2 + 731 / (1 + 62.5 * q)) * q * q) * (fc * slow + fb * Math.exp(-((k / ks) ** 1.4))); } };
}
const top = x => x < 0.02 ? 1 - x * x / 10 : 3 * (Math.sin(x) - x * Math.cos(x)) / x ** 3;
const cache = new Map(); let norm = 0;
export const MGRID = Array.from({ length: 34 }, (_, i) => 10 ** (4 + i / 33 * 13));   // solar masses, at our gravity
function spectrum(dm, arec) {                                            // rms lumpiness by mass, for growth D = a
  const key = dm.toPrecision(3) + '/' + arec.toPrecision(2); let r = cache.get(key); if (r) return r;
  const S = shape(dm, arec), rho = rhom0 * S.w / om, n = 180, l0 = Math.log(1e-4), h = (Math.log(3e3) - l0) / n, ks = [], P = [];
  for (let i = 0; i <= n; i++) { const k = Math.exp(l0 + i * h); ks.push(k); P.push((k / 0.05) ** (C.ns - 1) * k ** 4 / S.w ** 2 * S.T(k) ** 2 * h); }
  const sig = R => { let s = 0; for (let i = 0; i <= n; i++) s += P[i] * top(ks[i] * R) ** 2; return Math.sqrt(s); };
  if (!norm) { if (dm === 1) norm = C.sigma8 / (sig(8 / C.h) * 0.787); else { spectrum(1, 1 / 1090); } }
  r = { S, rho, sigma: MGRID.map(M => norm * sig(Math.cbrt(M * C.Msun / (rho * 4 / 3 * Math.PI)) / C.Mpc)) }; cache.set(key, r); return r;
}
spectrum(1, 1 / 1090);

// Growth in a universe with dark energy: G(x), x = dark energy over matter. Tends to 1.437.
const GX = Array.from({ length: 161 }, (_, i) => { const x = 10 ** (-4 + i / 20); let s = 0; const n = 300, u = Math.pow(x, 1 / 6), h = u / n; for (let j = 0; j < n; j++) { const v = (j + 0.5) * h, y = v ** 6; s += 6 * v ** 5 / v / (1 + y) ** 1.5 * h; } return 5 / 6 * Math.sqrt(1 + 1 / x) * s; });
export const growth = x => { if (x <= 1e-4) return Math.cbrt(x); const u = Math.min(159.999, (Math.log10(x) + 4) * 20), i = u | 0; return GX[i] + (u - i) * (GX[i + 1] - GX[i]); };

function erfc(x) { if (x > 9) return 0; const t = 1 / (1 + 0.5 * x); return t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); }

// Cooling of plain hydrogen and helium gas, erg cm^3/s per n_H^2 (rates from Katz, Weinberg & Hernquist 1996).
// In atomic units the whole curve slides as alpha^4 / m_e, with temperature as alpha^2 m_e.
export function cooling(T, X = 0.75) {
  const y = (1 - X) / (4 * X), t5 = 1 + Math.sqrt(T / 1e5), s = Math.sqrt(T), e = x => Math.exp(-x / T);
  const aH = 8.4e-11 / s * (T / 1e3) ** -0.2 / (1 + (T / 1e6) ** 0.7), aHe = 1.5e-10 * T ** -0.6353, ad = 1.9e-3 * T ** -1.5 * e(470000) * (1 + 0.3 * e(94000)), aHe2 = 4 * aH;
  const gH = 5.85e-11 * s * e(157809.1) / t5, gHe = 2.38e-11 * s * e(285335.4) / t5, gHe2 = 5.68e-12 * s * e(631515) / t5;
  const H0 = aH / (aH + gH), Hp = 1 - H0, Hep = y / (1 + (aHe + ad) / gHe + gHe2 / aHe2), He0 = Hep * (aHe + ad) / gHe, Hepp = Hep * gHe2 / aHe2, ne = Hp + Hep + 2 * Hepp;
  const L = 7.5e-19 * e(118348) / t5 * H0 + 5.54e-17 * T ** -0.397 * e(473638) / t5 * Hep + 1.27e-21 * s * e(157809.1) / t5 * H0 + 9.38e-22 * s * e(285335.4) / t5 * He0 + 4.95e-22 * s * e(631515) / t5 * Hep
    + 8.7e-27 * s * (T / 1e3) ** -0.2 / (1 + (T / 1e6) ** 0.7) * Hp + 1.55e-26 * T ** 0.3647 * Hep + 1.24e-13 * T ** -1.5 * e(470000) * (1 + 0.3 * e(94000)) * Hep + 3.48e-26 * s * (T / 1e3) ** -0.2 / (1 + (T / 1e6) ** 0.7) * Hepp
    + 1.42e-27 * 1.3 * s * (Hp + Hep + 4 * Hepp);
  return { L: L * ne, ne };
}
const LC = Array.from({ length: 101 }, (_, i) => { const c = cooling(10 ** (4 + i * 0.05)); return [Math.log(c.L), c.ne]; });

const NA = 110, L0 = Math.log(3e-5), L1 = Math.log(3e3), DL = (L1 - L0) / NA;
export function structure(d) {
  const at = d.electric ** 2 * d.electron, arec = Math.min(0.5, 1 / 1090 / at), dm = d.darkMatter;
  const P = spectrum(dm, Math.max(1e-5, arec)), g15 = d.gravity ** -1.5, w = P.S.w, Om = w / C.h ** 2, OL = C.OL * d.darkEnergy, q = d.ripples, H0 = C.h * 3.24078e-18 * Math.sqrt(d.gravity);
  const lin = (lm) => { const u = Math.max(0, Math.min(32.999, (lm - 4) / 13 * 33)), i = u | 0; return P.sigma[i] + (u - i) * (P.sigma[i + 1] - P.sigma[i]); };
  const hT = 1e4 * at, cT = 2000 * at * Math.sqrt(d.electron), steps = []; let t = 0, best = Infinity, F = 0, first = null, gas = 0, coldest = 0;
  const xl = OL / Om, late = xl > 0 ? 1.43728 / Math.cbrt(xl) : 1e9;
  for (let i = 0; i <= NA; i++) {
    const a = Math.exp(L0 + i * DL), rate = a => H0 * Math.sqrt(C.Or / a ** 4 + Om / a ** 3 + OL), H = rate(a); t += i ? DL / rate(a * Math.exp(-DL / 2)) : 0.5 / H;
    const x = xl * a ** 3, D = (x > 0 ? growth(x) / Math.cbrt(xl) : a) + 2 / 3 * P.S.aeq;
    const rm = P.rho / a ** 3, rL = xl * P.rho, rv = 178 * rm * (1 + (rL > 0 ? (x * 8 / (9 * Math.PI ** 2)) ** 0.535 : 0)) ** (200 / 107);
    // a halo of mass M (our-gravity units) has virial temperature V * M^(2/3); g cancels because M scales as G^-1.5
    const V = 0.5 * 0.6 * C.mp / C.k * C.G * C.Msun ** (2 / 3) * (4 * Math.PI * rv / 3) ** (1 / 3);
    const Mc = 1.5 * Math.log10(cT / V), Mh = 1.5 * Math.log10(hT / V), frac = m => erfc(1.68 / (Math.SQRT2 * Math.max(1e-9, lin(m) * D * q)));
    const fc = a > arec ? frac(Mc) : 0, fh = a > arec ? frac(Mh) : 0;
    // time for gas in a typical cooling cloud to lose its heat: by its own light, or by the glow of the young universe
    let tc = Infinity;
    for (const k of [0.3, 1, 1.7]) { const T = hT * 10 ** k, u = Math.max(0, Math.min(99.99, k * 20)), j = u | 0, L = Math.exp(LC[j][0]) * d.electric ** 4 / d.electron, ne = LC[j][1], n = P.S.fb * rv * 0.75 / C.mp; const line = 1.5 * 2.2 * C.k * T / (n * L), comp = 3 * C.me * d.electron * C.c / (8 * C.sigT * (d.electric / d.electron) ** 2 * C.arad * (2.7255 / a) ** 4) * 2.2 / ne; tc = Math.min(tc, 1 / (1 / line + 1 / comp)); }
    const tH = 1 / H; if (fh > 1e-3) best = Math.min(best, tc / tH);
    if (!first && fc > 3e-5) first = { t: t + tH * 0.3, a };
    F = Math.max(F, fc); if (tc < tH) gas = Math.max(gas, fh); coldest = Math.max(coldest, fh);
    steps.push({ a, t, D: D * q, f: fc });
  }
  const early = lin(9) * q * arec > 1.68, thin = (1 - P.S.fb) / P.S.fb > 300;
  let why = null; const flat = () => d.darkEnergy > 1 && !structure({ ...d, darkEnergy: 1 }).why ? 'torn' : 'smooth';
  if (F < 0.01) why = flat();
  else if (early) why = 'holes'; else if (thin) why = 'thin'; else if (gas < 0.01) why = coldest > 0.01 ? 'hot' : flat();
  return { why, F, gas, first, best, steps, late: late * q, fb: P.S.fb, arec, sigma: lin(8) * q };
}

// Lumpiness by wavenumber, for seeding the live simulation. k in 1/Mpc, growth 1.
export function lumps(d) { const P = spectrum(d.darkMatter, Math.max(1e-5, Math.min(0.5, 1 / 1090 / (d.electric ** 2 * d.electron)))); return k => norm * Math.sqrt(2 * Math.PI ** 2 * (k / 0.05) ** (C.ns - 1) * k * P.S.T(k) ** 2) / P.S.w; }
