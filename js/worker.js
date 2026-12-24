// Tries thousands of other universes in the background, for the lit bands and the map.
import { DIALS, tune } from './engine.js';
const range = Object.fromEntries(DIALS.map(d => [d.id, d])), val = (id, t) => range[id].lo * (range[id].hi / range[id].lo) ** t;
let current = {};
const pause = () => new Promise(r => setTimeout(r));
self.onmessage = async ({ data: m }) => {
  current[m.kind] = m.job;
  if (m.kind === 'bands') for (const id of m.ids) {
    const at = t => { const u = tune({ ...m.dials, [id]: val(id, t) }); return u.stars ? u.sun.T : 0; }, n = 44, s = []; let last = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, T = at(t);
      if (last && !last[1] !== !T) { let a = last[0], b = t; for (let k = 0; k < 6; k++) { const c = (a + b) / 2; if (!at(c) === !last[1]) a = c; else b = c; } const e = (a + b) / 2; s.push([e, last[1] ? at(a) : 0], [e, T ? at(b) : 0]); }
      s.push(last = [t, T]);
      if (i % 11 === 10) { await pause(); if (current.bands !== m.job) return; }
    }
    postMessage({ kind: 'bands', job: m.job, id, s });
  } else for (const step of [8, 4, 2, 1]) {
    for (let y = m.part * step; y < m.h; y += step * m.parts) {
      const row = new Float32Array(Math.ceil(m.w / step) * 2);
      for (let x = 0, i = 0; x < m.w; x += step, i += 2) {
        if (step < 8 && x % (step * 2) === 0 && y % (step * 2) === 0) { row[i] = -1; continue; }
        const u = tune({ ...m.dials, [m.x]: val(m.x, (x + 0.5) / m.w), [m.y]: val(m.y, 1 - (y + 0.5) / m.h) });
        row[i] = u.stars ? u.sun.T : 0; row[i + 1] = u.stars ? Math.log10(u.sun.life) : 0;
      }
      postMessage({ kind: 'map', job: m.job, y, step, row }); await pause(); if (current.map !== m.job) return;
    }
  }
};
