// Off until asked for. Hiss when no stars can form, a chord when they can. Hotter light, higher chord.
let ctx, hiss, chord, osc = [], out; export let on = false;
export function toggle() {
  on = !on;
  if (on && !ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = b; n.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.5; hiss = ctx.createGain(); hiss.gain.value = 0; n.connect(f).connect(hiss).connect(out); n.start();
    chord = ctx.createGain(); chord.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.frequency.value = 1400; chord.connect(lp).connect(out);
    osc = [1, 1.5, 2, 2.52].map((r, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.detune.value = i * 3 - 4; g.gain.value = 0.25 / (i + 1); o.connect(g).connect(chord); o.start(); o.r = r; return o; });
  }
  if (ctx) { ctx.resume(); out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.1); } return on;
}
export function tuneTo(T) { if (!ctx) return; const t = ctx.currentTime; hiss.gain.setTargetAtTime(T ? 0.004 : 0.14, t, 0.12); chord.gain.setTargetAtTime(T ? 0.22 : 0, t, 0.25); if (T) { const f = 110 * 2 ** (Math.max(-1.2, Math.min(2.4, Math.log2(T / 5400) * 0.5))); osc.forEach(o => o.frequency.setTargetAtTime(f * o.r, t, 0.08)); } }
export function ping() { if (!on) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.frequency.value = 660; o.frequency.setTargetAtTime(990, t + 0.09, 0.01); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); o.connect(g).connect(out); o.start(); o.stop(t + 0.7); }
