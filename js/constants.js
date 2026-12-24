// CODATA 2022 and Planck 2018, in cgs.
export const C = {
  hbar: 1.054571817e-27, c: 2.99792458e10, G: 6.6743e-8, k: 1.380649e-16, mp: 1.67262192595e-24, me: 9.1093837139e-28,
  alpha: 7.2973525643e-3, sigma: 5.670374419e-5, arad: 7.565733e-15, sigT: 6.6524587051e-25, Msun: 1.98841e33, Lsun: 3.828e33, Rsun: 6.957e10, yr: 3.15576e7, Mpc: 3.0856775814914e24, au: 1.495978707e13,
  meMeV: 0.51099895, Z: 0.015, XCNO: 0.0095,
  Spp: 4.09e-22 * 1.602176634e-9 * 1e-24, Scno: 1.66 * 1.602176634e-9 * 1e-24,   // erg cm^2
  // Neutron minus proton, MeV. The electric part is -1.00, the quark part is the rest (Borsanyi et al. 2015).
  split: e => 2.2933 - 1.0 * e,
  // Strong force: +6% ties two protons together, -4% unties the deuteron (Barnes 2015, Adams 2019).
  diproton: 1.06, noDeuteron: 0.96, Bd: s => 2.2246 * (s > 1 ? 1 + 18 * (s - 1) : Math.max(0, (s - 0.96) / 0.04) ** 2),
  h: 0.6766, Ob: 0.04897, Oc: 0.26069, OL: 0.6889, Or: 9.18e-5, ns: 0.9665, sigma8: 0.8102,
};
export const E_np = C.Bd(1) - C.split(1);             // energy for the positron when two protons fuse, 0.931 MeV
export function phase(E, m) { if (E <= m) return 0; let s = 0; const n = 24, h = (E - m) / n; for (let i = 0; i < n; i++) { const e = m + (i + 0.5) * h; s += e * Math.sqrt(e * e - m * m) * (E - e) ** 2; } return s * h; }
