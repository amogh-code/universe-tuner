// Stars made from first principles, then pinned to the Sun.
// A ball of gas shrinks under its own weight. Either its core gets hot enough to pay for the light
// it loses (a star), or crowded electrons stop it first (a dud). Adams 2008, Barnes 2015.
import { C, E_np, phase } from './constants.js';

// Lane-Emden numbers for the two kinds of interior: n = 3 (light carries the heat), n = 1.5 (gas boils).
function polytrope(n) {
  let x = 1e-4, y = 1 - x * x / 6, v = -x / 3; const h = 2e-3, X = [], Y = [];
  const f = (x, y, v) => [v, -Math.pow(Math.max(y, 0), n) - 2 * v / x];
  while (y > 0) {
    X.push(x); Y.push(y);
    const a = f(x, y, v), b = f(x + h / 2, y + h / 2 * a[0], v + h / 2 * a[1]), c = f(x + h / 2, y + h / 2 * b[0], v + h / 2 * b[1]), d = f(x + h, y + h * c[0], v + h * c[1]);
    const ny = y + h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
    if (ny <= 0) { x += h * y / (y - ny); break; }
    y = ny; v += h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]); x += h;
  }
  const m = -x * x * v;                       // dimensionless mass
  const p = { n, xi: x, m, heat: x / ((n + 1) * m), rho: x ** 3 / (3 * m), press: 1 / (4 * Math.PI * (n + 1) * (m / x / x) ** 2) };
  // Share of the core's fierceness felt by the whole star, against tau (how steeply burning falls with cooling).
  p.J = Array.from({ length: 81 }, (_, i) => {
    const tau = Math.exp(i / 80 * Math.log(400)); let s = 0;
    for (let k = 0; k < X.length; k += 4) s += X[k] ** 2 * Y[k] ** (2 * n - 2 / 3) * Math.exp(-tau * (Y[k] ** (-1 / 3) - 1)) * h * 4;
    return Math.log(s / m);                   // divided by dimensionless mass: L = M * eps_core * J
  });
  p.share = tau => { const u = Math.max(0, Math.min(79.999, Math.log(Math.max(tau, 1)) / Math.log(400) * 80)), i = u | 0; return Math.exp(p.J[i] + (u - i) * (p.J[i + 1] - p.J[i])); };
  return p;
}
export const RAD = polytrope(3), BOIL = polytrope(1.5);

const KRAMERS = 7e23, SKIN = 3150, MCH = 5.836;   // pinned to the Sun and to a 0.3 solar-mass red dwarf

// Everything about burning and glowing that does not depend on the star's mass.
export function recipe(d, X, metals = true) {
  const Y = 1 - X - C.Z, G = C.G * d.gravity, me = C.me * d.electron, al = C.alpha * d.electric;
  const mu = 1 / (2 * X + 0.75 * Y + C.Z / 2), ions = X + Y / 4, elec = (1 + X) / 2;
  const M0 = (C.hbar * C.c / G) ** 1.5 / C.mp ** 2;
  const eg = (Math.PI * al) ** 2 * 2 * C.mp * C.c ** 2;
  const E0 = C.Bd(d.strong) - C.split(d.electric), m = C.meMeV * d.electron;
  const nuclei = d.strong > 0.25 * Math.sqrt(d.electric), deuteron = d.strong >= C.noDeuteron, diproton = d.strong > C.diproton;
  let Spp = 0, Spep = 0;
  if (nuclei && deuteron) {
    Spp = C.Spp * d.electric * d.weak ** 2 * phase(E0, m) / phase(E_np, C.meMeV);
    if (E0 + m > 0) Spep = C.Spp * d.electric ** 2 * d.weak ** 2 * Math.sqrt(d.electron) * ((E0 + m) / (E_np + C.meMeV)) ** 2;
  }
  if (nuclei && diproton) Spp += C.Spp * 1e18 * d.electric;
  const eff = 0.00717 * Math.max(0.2, 1 + 0.9 * (d.strong - 1));
  return {
    d, X, Y, G, me, al, mu, ions, elec, M0, eff, Spp, Spep, route: diproton ? 'diproton' : Spp > Spep * 1e-3 ? 'pp' : Spep ? 'pep' : 'cno',
    egpp: eg / 2, egcn: eg * 49 * 14 / 15, Scn: nuclei && metals ? C.Scno * d.electric : 0, hotcap: 4.6e15 * C.XCNO * d.weak ** 2,
    ppk: X * X / (2 * C.mp ** 2) * Math.sqrt(4 / C.mp) * eff * 2 * C.mp * C.c ** 2,
    cnk: X * C.XCNO / (14 * C.mp ** 2) * Math.sqrt(2 / (C.mp * 14 / 15)) * eff * 4 * C.mp * C.c ** 2 * 0.94,
    heA: nuclei ? 5.09e11 * Y ** 3 : 0,                                   // three heliums making carbon (Kippenhahn & Weigert)
    kes: 0.2 * (1 + X) * (d.electric / d.electron) ** 2,
    kkr: KRAMERS * (1 + X) / 1.71 * d.electric ** 3 * d.electron ** -1.5,
    Kdeg: (3 * Math.PI ** 2) ** (2 / 3) * C.hbar ** 2 / (5 * me * C.mp ** (5 / 3)), Krel: (3 * Math.PI ** 2) ** (1 / 3) * C.hbar * C.c / (4 * C.mp ** (4 / 3)),
    skin: SKIN * d.electric ** 1.68 * d.electron ** 1.02, hot: 0.25 * me * C.c ** 2 / C.k,
    Medd: 4 * RAD.m / Math.sqrt(Math.PI) * Math.sqrt(45) / Math.PI * M0 / mu ** 2,
  };
}
// <sigma v> S e^-tau, for Gamow energy eg at temperature T
function tunnel(eg, S, kT) { const E = Math.cbrt(eg * kT * kT / 4), tau = 3 * E / kT; return [2.3094 * Math.sqrt(E * kT) / kT ** 1.5 * S * Math.exp(-tau), tau]; }

// The state of a ball of mass M squeezed to radius R.
export function squeeze(r, M, R, beta) {
  const out = {}, g = r.G * M / (R * R);
  for (const p of [RAD, BOIL]) {
    const rho = p.rho * 3 * M / (4 * Math.PI * R ** 3), P = p.press * r.G * M * M / R ** 4 * (p === RAD ? beta : 1);
    const x = rho * r.elec, a = r.Kdeg * x ** (5 / 3), b = r.Krel * x ** (4 / 3), Pd = 1 / Math.sqrt(1 / a / a + 1 / b / b);
    // P = ions + sqrt(electrons^2 + crowding^2), solved for y = rho k T / m_p
    const A = r.ions, B = r.elec; let y;
    if (P <= Pd) y = 0; else { const q = A * A - B * B, h = A * P, s = P * P - Pd * Pd; y = Math.abs(q) < 1e-9 ? s / (2 * h) : (h - Math.sqrt(Math.max(0, h * h - q * s))) / q; }
    const T = y * C.mp / (rho * C.k), kT = C.k * T; let L = 0, he = 0;
    if (T > 0) {
      const [e1, t1] = tunnel(r.egpp, r.Spp, kT); L += M * r.ppk * rho * e1 * p.share(t1);
      if (r.Spep) { const [e, t] = tunnel(r.egpp, r.Spep * 1.1e-4 * rho * (1 + r.X) / 2 / Math.sqrt(T / 1e6), kT); L += M * r.ppk * rho * e * p.share(t); }
      if (r.Scn) { const [e2, t2] = tunnel(r.egcn, r.Scn, kT); const e = r.cnk * rho * e2; L += M * e * p.share(t2) / (1 + e / r.hotcap); }
      if (r.heA && T > 3e7) { const t8 = T / 1e8, h = M * r.heA * rho * rho / t8 ** 3 * Math.exp(-44.027 / t8) * p.share(Math.min(399, 132 / t8)); L += h; he = h / L; }
    }
    out[p.n] = { T, rho, L, he };
  }
  const c = out[3], kap = r.kes * (1 + 1.6 * beta ** 4) + r.kkr * c.rho * Math.max(c.T, 1) ** -3.5;
  const Lrad = 4 * Math.PI * C.c * r.G * M * (1 - beta) / kap;
  const gg = g / 4.05e4 / (r.d.electric ** 4 * r.d.electron ** 2), kk = r.d.gravity * Math.cbrt(M / C.Msun / 0.3) * (R / C.Rsun / 0.29) * r.d.electron;
  const Tskin = r.skin * Math.max(gg, 1e-30) ** 0.08 * kk ** 0.18, Lboil = 4 * Math.PI * R * R * C.sigma * Tskin ** 4;
  const w = 1 / (1 + (Lrad / Lboil) ** 3);           // 1 = boiling right through, 0 = calm inside
  return { T: w * out[1.5].T + (1 - w) * c.T, rho: w * out[1.5].rho + (1 - w) * c.rho, made: Math.exp(w * Math.log(out[1.5].L + 1e-300) + (1 - w) * Math.log(c.L + 1e-300)), lost: Math.cbrt(Lrad ** 3 + Lboil ** 3), boil: w, he: w * out[1.5].he + (1 - w) * c.he, R };
}
export function gasShare(r, M) { const q = (M / r.Medd) ** 2; let b = 1; for (let i = 0; i < 40; i++) { const n = b - (q * b ** 4 + b - 1) / (4 * q * b ** 3 + 1); if (Math.abs(n - b) < 1e-10) break; b = n; } return b; }

// Let a ball shrink until it lights or stops.
export function star(r, M, path) {
  const beta = gasShare(r, M), Rof = T => RAD.heat * beta * r.G * M * r.mu * C.mp / (C.k * T);
  const lo = 3e-5 * r.egpp / C.k; let T = Math.min(lo, r.hot / 10), prev = null, hi = 0;
  const f = R => { const s = squeeze(r, M, R, beta); if (path) path.push(s); return s; };
  for (; ; T *= 1.4) {
    const last = T >= r.hot, s = f(Rof(Math.min(T, r.hot)));
    if (s.made > s.lost && s.T > 0) {
      let a = prev ? prev.R : s.R * 1.4, b = s.R, m = s;
      for (let i = 0; i < 12; i++) { m = squeeze(r, M, Math.sqrt(a * b), beta); if (m.made > m.lost) b = m.R; else a = m.R; }
      const conv = m.boil, core = 0.1 + 0.6 * (1 - beta) + 0.75 * conv ** 2;
      const Teff = (m.lost / (4 * Math.PI * m.R ** 2 * C.sigma)) ** 0.25;
      return { ok: true, M, R: m.R, L: m.lost, T: m.T, Teff, boil: conv, beta, helium: m.he, life: core * M * ((1 - m.he) * r.X * r.eff * C.c ** 2 + m.he * r.Y * 5.8e17) / m.lost };
    }
    if (s.T < hi * 0.97) return { ok: false, why: 'crowded', M, R: s.R, T: hi, beta };
    hi = Math.max(hi, s.T); prev = s;
    if (last) return { ok: false, why: 'too hot', M, R: s.R, T: s.T, beta };
  }
}

export const SUNLIKE = 0.3256;                         // where the Sun sits between the lightest and heaviest star
export function family(r) {
  const top = 27.51 * r.M0 / r.mu ** 2, bottom = 2e-4 * r.M0, N = 14, at = i => bottom * (top / bottom) ** (i / N);
  let first = -1, end = -1, sum = '';
  for (let i = N; i >= 0; i--) { const s = star(r, at(i)); if (s.ok) { if (end < 0) end = i; first = i; } else { sum ||= s.why; if (end >= 0) break; } }
  if (end < 0) return { ok: false, why: sum };
  const edge = (good, bad) => { for (let k = 0; k < 6; k++) { const m = Math.sqrt(good * bad); if (star(r, m).ok) good = m; else bad = m; } return good; };
  const Mmin = first ? edge(at(first), at(first - 1)) : at(0), Mmax = end < N ? edge(at(end), at(end + 1)) : top;
  if (Mmax / Mmin < 1.15) return { ok: false, why: 'closed' };
  return { ok: true, Mmin, Mmax, sun: star(r, Mmin ** (1 - SUNLIKE) * Mmax ** SUNLIKE) };
}
