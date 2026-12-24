// The lit scales. A row shows the whole band with a moving needle; a tape slides under a fixed one.
import { css } from './colour.js';
const WORDS = [[9, 'a billion'], [6, 'a million'], [3, '1,000'], [2, '100'], [1, '10'], [0, 'ours'], [-1, '1/10'], [-2, '1/100'], [-3, '1/1,000'], [-6, 'a millionth']];
export class Dial {
  constructor(canvas, d, tape) { this.c = canvas; this.d = d; this.tape = tape; this.span = Math.log10(d.hi / d.lo); this.lo = Math.log10(d.lo); this.s = null; this.t = -this.lo / this.span; this.goal = null; }
  size() { const r = this.c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.k = k; this.c.width = Math.round(r.width * k); this.c.height = Math.round(r.height * k); this.len = this.tape ? Math.max(this.w * 1.15, Math.min(this.span * 150, 1500), 560) : this.w - 20; }
  x(t) { return this.tape ? this.w / 2 + (t - this.t) * this.len : 10 + t * this.len; }
  set(d) { this.d = d; this.span = Math.log10(d.hi / d.lo); this.lo = Math.log10(d.lo); }
  draw(on) {
    if (!this.w) this.size(); if (!this.w) return;
    const g = this.c.getContext('2d'), { w, h, tape } = this; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, w, h);
    const top = tape ? h * 0.36 : h * 0.5 - 6, tall = tape ? h * 0.30 : 12, x0 = this.x(0), x1 = this.x(1);
    g.fillStyle = '#24302f'; g.fillRect(x0, top, x1 - x0, tall);
    if (this.s) { let run = []; const flush = () => { if (run.length > 1) { const a = this.x(run[0][0]), b = this.x(run.at(-1)[0]), f = g.createLinearGradient(a, 0, b + 0.01, 0); for (const [t, T] of run) f.addColorStop(Math.max(0, Math.min(1, (this.x(t) - a) / (b - a + 0.01))), css(Math.max(T, 1100), Math.max(0.16, Math.min(1, (T - 150) / 2600)))); g.fillStyle = f; g.fillRect(a, top, b - a, tall); } run = []; }; for (const p of this.s) p[1] ? run.push(p) : flush(); flush(); }
    g.font = `${tape ? 500 : 450} ${tape ? 14 : 11}px Radio, sans-serif`; g.textAlign = 'center'; g.fillStyle = '#e9ead9';
    const minor = this.span < 5; let used = [];
    for (let e = Math.ceil(this.lo); e <= this.lo + this.span + 1e-6; e++) for (let m = 1; m < (minor ? 10 : 2); m++) {
      const l = e + Math.log10(m); if (l > this.lo + this.span + 1e-6) break; const x = this.x((l - this.lo) / this.span); if (x < -60 || x > w + 60) continue;
      if (tape) { g.globalAlpha = m === 1 ? 1 : 0.4; g.fillRect(x - 0.75, top + tall + 6, 1.5, m === 1 ? 14 : 8); } else { g.globalAlpha = m === 1 ? 0.9 : 0.35; g.fillRect(x - 0.5, top - (m === 1 ? 5 : 3), 1, m === 1 ? 5 : 3); }
      if (tape && m === 1) { const word = WORDS.find(q => q[0] === e); if (word) { g.fillText(e > 0 ? word[1] + '×' : word[1], x, top + tall + 32); } }
      g.globalAlpha = 1;
    }
    const us = this.x(-this.lo / this.span); g.fillStyle = '#e9ead9'; g.beginPath(); if (tape) { g.moveTo(us - 6, top - 12); g.lineTo(us + 6, top - 12); g.lineTo(us, top - 3); } else { g.moveTo(us - 4, top + tall + 7); g.lineTo(us + 4, top + tall + 7); g.lineTo(us, top + tall + 1.5); } g.fill();
    if (this.goal) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([3, 3]); g.strokeRect(this.x(this.goal[0]), top - 3, this.x(this.goal[1]) - this.x(this.goal[0]), tall + 6); g.setLineDash([]); }
    if (!tape) { const x = this.x(this.t); g.fillStyle = '#0e1716'; g.fillRect(x - 3.5, top - 8, 7, tall + 16); g.fillStyle = '#ff2f55'; g.fillRect(x - 1.75, top - 9, 3.5, tall + 18); if (on) { g.beginPath(); g.arc(x, top - 9, 5, 0, 7); g.fill(); } }
  }
}
