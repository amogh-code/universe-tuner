// The colour of anything hot, from Planck's law and the eye's response (Wyman, Sloan & Shirley 2013 fit).
const g = (x, m, a, b) => Math.exp(-0.5 * ((x - m) * (x < m ? a : b)) ** 2), memo = new Map();
export function glow(T) {
  T = Math.max(500, Math.min(1e6, T)); const key = Math.round(Math.log(T) * 60); let c = memo.get(key); if (c) return c;
  T = Math.exp(key / 60); let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 10) {
    const b = 1 / (l / 500) ** 5 / Math.expm1(1.438777e7 / (l * T));
    X += b * (0.362 * g(l, 442, 0.0624, 0.0374) + 1.056 * g(l, 599.8, 0.0264, 0.0323) - 0.065 * g(l, 501.1, 0.049, 0.0382));
    Y += b * (0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322)); Z += b * (1.217 * g(l, 437, 0.0845, 0.0278) + 0.681 * g(l, 459, 0.0385, 0.0725));
  }
  c = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map(v => Math.max(0, v)); const m = Math.max(...c);
  c = c.map(v => v / m); memo.set(key, c); return c;                    // linear light, brightest channel = 1
}
const enc = v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
export const css = (T, k = 1) => `rgb(${glow(T).map(v => enc(v * k)).join(' ')})`;
export const bytes = (T, k = 1) => glow(T).map(v => enc(Math.min(1, v * k)));
