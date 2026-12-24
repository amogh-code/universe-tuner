import { DIALS, OURS, tune } from './engine.js';
import { lumps } from './cosmos.js';
import { glow, bytes, css } from './colour.js';
import { context } from './gl.js';
import { Gravity } from './gravity.js';
import { View } from './view.js';
import { Dial } from './dial.js';
import { MISSIONS } from './missions.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), root = $('radio'), win = $('window'), calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width:820px)'), hold = /[?&]hold/.test(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const byId = Object.fromEntries(DIALS.map(d => [d.id, d])), toT = (id, v) => Math.log(v / byId[id].lo) / Math.log(byId[id].hi / byId[id].lo), toV = (id, t) => byId[id].lo * (byId[id].hi / byId[id].lo) ** t;

// ---------- words for numbers ----------
const trim = (v, n = 2) => (v >= 100 && n < 4 ? Math.round(v) : +v.toPrecision(n)).toLocaleString('en');
export function span(y, n) {
  if (y == null || !isFinite(y)) return ''; const s = y * 3.156e7;
  if (y >= 1e15) return trim(y / 1e15, n) + ' million billion years'; if (y >= 1e12) return trim(y / 1e12, n) + ' trillion years'; if (y >= 1e9) return trim(y / 1e9, n) + ' billion years'; if (y >= 1e6) return trim(y / 1e6, n) + ' million years';
  const q = y >= 0.95 ? [y, 'year'] : s > 86400 * 45 ? [y * 12, 'month'] : s > 86400 ? [s / 86400, 'day'] : s > 3600 ? [s / 3600, 'hour'] : s > 60 ? [s / 60, 'minute'] : [s, 'second'], N = trim(y >= 1e3 ? +y.toPrecision(2) : q[0]); return `${N} ${q[1]}${N === '1' ? '' : 's'}`;
}
const times = v => { if (Math.abs(Math.log10(v)) < 0.008) return 'ours'; const a = v > 1 ? v : 1 / v, s = a >= 9.95e8 ? trim(a / 1e9) + ' billion' : a >= 9.95e5 ? trim(a / 1e6) + ' million' : a < 10 ? a.toFixed(a < 1.1 ? 3 : 2) : trim(+a.toPrecision(3), 3); return v > 1 ? s + '×' : '1/' + s; };
const tall = m => m >= 1000 ? trim(m / 1000) + ' km' : m >= 1 ? trim(m) + ' m' : m >= 0.01 ? trim(m * 100) + ' cm' : trim(m * 1000) + ' mm';
const WHY = { neutrons: 'Every atom fell in on itself.', burned: 'The Big Bang burned all the fuel.', 'no nuclei': 'Nothing can stick together, so nothing burns.', torn: 'Space tore apart before anything could gather.', smooth: 'Nothing ever clumped together.', hot: 'The gas never cooled enough to fall together.', holes: 'It all fell into giant black holes.', thin: 'The gas is spread too thin to break into stars.', crowded: 'Nothing gets hot enough to light.', 'too hot': 'Nothing holds together at the heat it would take.', closed: 'Nothing gets hot enough to light.' };

// ---------- state ----------
let dials = { ...OURS }, U = tune(dials, true), scene = 'cosmos', active = 'gravity', touched = false, only = null, locked = [], mission = -1, tour = null;
const now = { R: 0, T: Math.log(U.sun.T), power: 0, dark: 0, hole: 0, grain: 3, boil: 1, gone: 0 };
const run = { on: false, t: 0, end: 0.75, prog: 0, steps: 60, quick: false, tear: 0, flash: 9 };
const cam = { yaw: 0.5, pitch: 0.32, zoom: 1, vy: 0.03 }; let cut = 1, cutTo = null;

// ---------- the bands ----------
const bandBox = $('bands'), names = $('names'), rows = {}, tape = new Dial($('tape').querySelector('canvas'), DIALS[0], true);
for (const d of DIALS) {
  const el = document.createElement('div'); el.className = 'band'; el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', d.name); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 1000); el.innerHTML = `<b>${d.name}</b><canvas></canvas><output></output>`; bandBox.append(el);
  const b = document.createElement('button'); b.textContent = d.name; b.dataset.id = d.id; names.append(b); b.onclick = () => { pick(d.id); touch(); };
  const row = rows[d.id] = { el, b, dial: new Dial(el.querySelector('canvas'), d), out: el.querySelector('output') };
  const move = e => { const r = row.dial.c.getBoundingClientRect(); set(d.id, clamp((e.clientX - r.left - 10) / (r.width - 20), 0, 1), true); };
  el.onpointerdown = e => { if (row.off) return; stopTour(); el.setPointerCapture(e.pointerId); pick(d.id); move(e); el.onpointermove = move; }; el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; settle(); };
  el.onfocus = () => pick(d.id); el.ondblclick = () => { set(d.id, toT(d.id, 1), true); settle(); };
  el.onkeydown = e => { const s = e.shiftKey ? 0.001 : 0.01, k = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: 0.1, PageDown: -0.1 }[e.key]; if (e.key === 'Home') set(d.id, 0, true); else if (e.key === 'End') set(d.id, 1, true); else if (k) set(d.id, clamp(row.dial.t + k, 0, 1), true); else return; e.preventDefault(); stopTour(); settle(); };
  for (const s of [$('ax'), $('ay')]) s.add(new Option(d.name, d.id));
}
$('ax').value = 'gravity'; $('ay').value = 'electric';
function pick(id) { active = id; for (const k in rows) { rows[k].el.classList.toggle('on', k === id); rows[k].b.classList.toggle('on', k === id); } tape.set(byId[id]); tape.s = rows[id].dial.s; tape.size(); $('tape').classList.toggle('locked', !!rows[id].off); if (small.matches) names.scrollTo({ left: rows[id].b.offsetLeft - 90, behavior: calm.matches ? 'auto' : 'smooth' }); paint(); }
function paint() {
  for (const k in rows) { const r = rows[k], t = toT(k, dials[k]); r.dial.t = t; if (!small.matches) r.dial.draw(k === active); const s = times(dials[k]), moved = s !== 'ours'; r.out.textContent = s; r.el.classList.toggle('moved', moved); r.b.classList.toggle('moved', moved); r.el.setAttribute('aria-valuenow', Math.round(t * 1000)); r.el.setAttribute('aria-valuetext', s); }
  if (small.matches) { tape.t = toT(active, dials[active]); tape.draw(); } $('tval').textContent = times(dials[active]);
  $('knob').style.setProperty('--turn', toT(active, dials[active]) * 3600 + 'deg');
}
let fling = 0;
{ // the phone's tape: slides under your thumb and keeps rolling
  const el = $('tape'); let x = 0, v = 0, last = 0, down = false;
  el.onpointerdown = e => { if (rows[active].off) return; stopTour(); down = true; x = e.clientX; v = 0; fling = 0; last = e.timeStamp; el.setPointerCapture(e.pointerId); touch(); };
  el.onpointermove = e => { if (!down) return; const dx = e.clientX - x, dt = Math.max(1, e.timeStamp - last); x = e.clientX; last = e.timeStamp; v = mix(v, dx / dt, 0.5); set(active, clamp(tape.t - dx / tape.len, 0, 1), true); };
  el.onpointerup = el.onpointercancel = e => { if (!down) return; down = false; if (e.timeStamp - last < 80 && Math.abs(v) > 0.15 && !calm.matches) fling = v; else settle(); };
}
{ // the knob
  const k = $('knob'); let a = 0; const ang = e => { const r = k.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  const turn = d => { if (!rows[active].off) { stopTour(); set(active, clamp(toT(active, dials[active]) + d, 0, 1), true); settle(); } };
  k.onpointerdown = e => { k.setPointerCapture(e.pointerId); a = ang(e); k.onpointermove = e => { const b = ang(e); let d = b - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; a = b; turn(d / (2 * Math.PI) / 10); }; }; k.onpointerup = k.onpointercancel = () => { k.onpointermove = null; };
  for (const el of [k, $('glass')]) el.addEventListener('wheel', e => { if (small.matches || Math.abs(e.deltaX) + Math.abs(e.deltaY) < 1) return; e.preventDefault(); turn(clamp(-(e.deltaY || -e.deltaX) / 9000, -0.01, 0.01)); }, { passive: false });
}

const SKYSIDE = ['darkEnergy', 'darkMatter', 'ripples']; let growWas = ''; const PICT = 0.95, GROWN = 0.715 * PICT;   // the film stops at our own present day, or the same stage elsewhere
const growKey = () => [clamp(U.space.late * GROWN, 0.02, 1.7).toFixed(2), dials.darkMatter.toPrecision(2)].join();
function touch() { if (!touched) { touched = true; root.classList.add('touched'); } if (window.Amogh) Amogh.tuck(small.matches); }
function set(id, t, byHand) {
  if (only && !only.includes(id)) return; touch(); if (Math.abs(t - toT(id, 1)) < 0.004) t = toT(id, 1);
  dials[id] = toV(id, t); update(); if (byHand && scene !== 'map') go(SKYSIDE.includes(id) || (!U.steps[1] || !U.steps[2]) ? 'cosmos' : 'star', true); later();
}
let was = true, settled = 0;
function update() {
  U = tune(dials, true); const s = U.stars; $('yes').textContent = s ? 'Stars.' : 'No stars.'; root.classList.toggle('dark', !s);
  $('why').textContent = s ? `Their sun lasts ${span(U.sun.life)}.` : WHY[U.why] || ''; if (s) root.style.setProperty('--sun', css(clamp(U.sun.T, 2200, 40000)));
  let dead = false;[...$('chain').children].forEach((li, i) => { li.className = dead ? 'skip' : U.steps[i] ? '' : 'no'; if (!U.steps[i]) dead = true; });
  $('life').innerHTML = s ? `<div><dt>A year</dt><dd>${span(U.year)}</dd></div><div><dt>You’d be</dt><dd>${tall(1.7 * U.height)}</dd></div>` : '';
  if (s && !was) { now.flash = 1; sound.ping(); } was = s; sound.tuneTo(s ? U.sun.T : 0); paint(); cross(); tryMission();
}
let timer = 0; function later() { clearTimeout(timer); timer = setTimeout(settle, 260); }
function settle() {
  clearTimeout(timer); const k = JSON.stringify(dials); if (k === settled) return; settled = k; askBands(); if (scene === 'map') askMap();
  if (growKey() !== growWas && sim) begin(true);
  const h = DIALS.filter(d => dials[d.id] !== 1).map(d => d.id + '=' + +dials[d.id].toPrecision(4)).join('&'); try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* sandboxed */ }
}

// ---------- background search ----------
const crew = Array.from({ length: clamp((navigator.hardwareConcurrency || 4) - 1, 2, 6) }, () => { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onmessage = hear; return w; }); let job = 0, mapJob = 0;
function askBands() { job++; const order = [active, ...DIALS.map(d => d.id).filter(i => i !== active)]; crew.forEach((w, i) => w.postMessage({ kind: 'bands', job, dials, ids: order.filter((_, k) => k % crew.length === i) })); }
const MW = 144, MH = 90, field = { T: new Float32Array(MW * MH), L: new Float32Array(MW * MH) }; let mapDirty = false;
function askMap() { mapJob++; const x = $('ax').value, y = $('ay').value; crew.forEach((w, part) => w.postMessage({ kind: 'map', job: mapJob, dials, x, y, w: MW, h: MH, part, parts: crew.length })); cross(); }
function hear({ data: m }) {
  if (m.kind === 'bands') { if (m.job !== job) return; rows[m.id].dial.s = m.s; if (m.id === active) tape.s = m.s; paint(); return; }
  if (m.job !== mapJob) return; for (let i = 0, x = 0; x < MW; x += m.step, i += 2) if (m.row[i] >= 0) for (let b = 0; b < m.step; b++) for (let a = 0; a < m.step; a++) { const q = (m.y + b) * MW + x + a; if (m.y + b < MH && x + a < MW) { field.T[q] = m.row[i]; field.L[q] = m.row[i + 1]; } } mapDirty = true;
}
function drawMap() {
  mapDirty = false; const c = $('map'); if (c.width !== MW) { c.width = MW; c.height = MH; } const g = c.getContext('2d'), im = g.createImageData(MW, MH); let lit = 0;
  const near = [], calmT = i => { const T = field.T[i], x = i % MW; if (!T || !x || x === MW - 1 || i < MW || i >= MW * (MH - 1)) return T; near.length = 0; for (const o of [0, -1, 1, -MW, MW, -MW - 1, 1 - MW, MW - 1, MW + 1]) if (field.T[i + o]) near.push(field.T[i + o]); return near.sort((p, q) => p - q)[near.length >> 1]; };   // the colour of the middle neighbour hides single-point wobbles; lit or dark is never changed
  for (let i = 0; i < MW * MH; i++) { const T = calmT(i), c3 = T ? bytes(clamp(T, 1100, 60000), clamp((T - 150) / 2600, 0.16, 1) * clamp(0.5 + field.L[i] / 22, 0.4, 1)) : [9, 14, 16]; if (T) lit++; im.data.set([...c3, 255], i * 4); } g.putImageData(im, 0, 0);
  $('share-lit').textContent = `${Math.round(lit / MW / MH * 100)}% of this map has stars`;
}
function cross() { if (scene !== 'map') return; const c = $('cross'); c.style.left = toT($('ax').value, dials[$('ax').value]) * 100 + '%'; c.style.top = `calc(var(--high, 0px) + (100% - var(--high, 0px) - var(--low, 0px)) * ${1 - toT($('ay').value, dials[$('ay').value])})`; }
{ const c = $('map'), mv = e => { const r = c.getBoundingClientRect(), a = $('ax').value, b = $('ay').value; if (a === b) return; dials[a] = toV(a, clamp((e.clientX - r.left) / r.width, 0, 1)); dials[b] = toV(b, clamp(1 - (e.clientY - r.top) / r.height, 0, 1)); touch(); update(); }; c.onpointerdown = e => { stopTour(); if (only || locked.length) return; c.setPointerCapture(e.pointerId); mv(e); c.onpointermove = mv; }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; settle(); }; }
for (const s of ['ax', 'ay']) $(s).onchange = () => { if ($('ax').value === $('ay').value) $(s === 'ax' ? 'ay' : 'ax').value = DIALS.find(d => d.id !== $(s).value).id; askMap(); };

// ---------- the window ----------
const sky = $('sky'), gl = context(sky); let sim = null, view = null, pace = 3, W = 1, H = 1, K = 1;
if (gl) try { const strong = !small.matches && !/SwiftShader|llvmpipe|Software/i.test((() => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()); sim = new Gravity(gl, /[?&]m=(32|64|128)/.test(location.search) ? +RegExp.$1 : strong ? 128 : 64); view = new View(gl, sim); } catch (e) { console.error(e); sim = null; }
sky.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
function fit() { const r = win.getBoundingClientRect(); K = Math.min(devicePixelRatio || 1, small.matches ? 2 : 1.6, 1900 / r.width); W = Math.round(r.width * K); H = Math.round(r.height * K); sky.width = W; sky.height = H; view?.size(W, H); $('rings').setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); for (const k in rows) rows[k].dial.size(); tape.size(); paint(); }
new ResizeObserver(fit).observe(win); document.fonts?.ready.then(fit);

function begin(quick) {
  if (!sim) return; growWas = growKey(); const L = 140, f = lumps(dials), q = dials.ripples, end = clamp(U.space.late * GROWN, 0.02, 1.7), s0 = Math.min(0.05, end / 6);
  sim.cosmos(11, l => f(2 * Math.PI * l / L) / L ** 1.5, s0 / 1); void q;
  Object.assign(run, { on: true, kind: 'cosmos', quick, end, s0, i: 0, steps: quick ? 34 : 64, tear: 0, flash: quick ? 9 : 0, t: 0 });
}
function hatch() { const gas = U.steps[1] && U.steps[2]; run.fate = U.fam.ok && U.steps[0] ? 1 : 0; sim.cloud(5, { stir: gas ? 0.8 : 1.4, grav: gas ? 2.6 : 0.1, cs2: gas ? 0.006 : 0.25, stiff: 0.0005, light: gas ? 55 : 1e9, chance: 0.0035, stick: 0.12 }); Object.assign(run, { on: true, kind: 'cloud', i: 0, steps: 62, t: 0, flash: 9 }); growWas = ''; }
function go(to, auto) {
  if (to === scene || cutTo === to) return; if (auto && scene === 'cloud' && to === 'star') { /* a dial was turned: show the star it changes */ }
  cutTo = to; for (const b of $('views').children) b.classList.toggle('on', b.dataset.view === to);
}
function arrive() {
  scene = cutTo; cutTo = null; win.dataset.view = scene; const m = scene === 'map'; $('map').hidden = $('axes').hidden = $('cross').hidden = !m; $('life').hidden = scene !== 'star'; $('clock').hidden = scene !== 'cosmos'; $('chain').hidden = m; $('rings').style.display = scene === 'star' ? '' : 'none';
  if (m) askMap(); if (scene === 'cloud' && sim) hatch(); if (scene === 'cosmos' && growKey() !== growWas) begin(true); if (scene === 'star') { now.flash = 1; }
}
for (const b of $('views').children) b.onclick = () => { stopTour(); touch(); if (b.dataset.view === scene && scene === 'cloud') hatch(); else go(b.dataset.view); };
{ let x = 0, y = 0; sky.onpointerdown = e => { sky.setPointerCapture(e.pointerId); x = e.clientX; y = e.clientY; sky.onpointermove = e => { cam.vy = (e.clientX - x) * 0.25; cam.yaw += (e.clientX - x) * 0.005; cam.pitch = clamp(cam.pitch + (e.clientY - y) * 0.004, -1.2, 1.2); x = e.clientX; y = e.clientY; }; }; sky.onpointerup = sky.onpointercancel = () => { sky.onpointermove = null; }; }

// Things to compare a star with, in km across half their width.
const THINGS = [['Jupiter’s orbit', 7.78e8], ['Earth’s orbit', 1.496e8], ['our Sun', 695700], ['Jupiter', 69911], ['Earth', 6371], ['the Moon', 1737], ['Bengaluru', 16], ['a hill', 0.3]];
const rings = $('rings'); rings.innerHTML = THINGS.map(([n], i) => `<circle/><path id="rp${i}" fill="none" stroke="none"/><text>${n}</text>`).join('');
function starAt() { const w = W / K, h = H / K; return { x: w * (small.matches ? 0.5 : 0.52), y: h * (small.matches ? 0.5 : 0.5), base: Math.min(w * 0.3, h * 0.27) }; }
function drawRings(R, r, a) {
  const { x, y } = a, w = W / K, h = H / K; THINGS.forEach(([, km], i) => {
    const q = km / (R * 695700) * r, c = rings.children[i * 3], t = rings.children[i * 3 + 2], ok = U.stars && q > 12 && q < w * 3, o = ok ? smooth(12, 20, q) * (1 - smooth(w * 1.2, w * 3, q)) : 0; c.style.opacity = o; if (ok) { c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', q); }
    // the label sits where its ring meets a clear part of the window
    const inside = q < r, px = 0.78, py = 0.625; let tx = x + q * px + 7, ty = y - q * py - 5, show = ok && Math.abs(q - r) > 4; if (inside) { tx = x + q + 6; ty = y + 4; }
    if (tx > w - 84) { tx = Math.min(w - 100, x + q * 0.6); const dx = tx - x; ty = y + Math.sqrt(Math.max(0, q * q - dx * dx)) + 18; if (ty > h - 70) show = false; } if (ty < 26) show = false;
    t.style.opacity = show ? o : 0; t.setAttribute('x', tx); t.setAttribute('y', ty);
  });
}
let clockT = 0, T0 = 0;
function step(dt) {
  T0 += dt; const kill = 1 - Math.exp(-dt * 9);
  if (cutTo) { cut -= dt * 4.5; if (cut <= 0) { cut = 0; arrive(); } } else cut = Math.min(1, cut + dt * 2.6);
  if (fling) { set(active, clamp(tape.t - fling * dt * 1000 / tape.len, 0, 1), true); fling *= Math.exp(-dt * 3.4); if (Math.abs(fling) < 0.02 || tape.t <= 0 || tape.t >= 1) { fling = 0; settle(); } }
  cam.vy = mix(cam.vy, calm.matches ? 0 : 1.6, 1 - Math.exp(-dt * 2)); cam.yaw += cam.vy * dt * 0.03;
  // star, easing towards what the dials say
  const s = U.sun, body = !U.steps[0] || (U.steps[1] && U.steps[2]); if (s) { now.R = mix(now.R, Math.log(s.R), kill); now.T = mix(now.T, Math.log(s.T), kill); now.boil = mix(now.boil, s.boil, kill); }
  now.power = mix(now.power, U.stars ? 1 : 0, 1 - Math.exp(-dt * (U.stars ? 7 : 3))); now.dark = mix(now.dark, !U.stars && body ? 1 : 0, kill); now.hole = U.why === 'holes' ? 1 : 0; now.gone = mix(now.gone, U.stars || body || now.hole ? 0 : 1, kill); now.flash = Math.max(0, (now.flash || 0) - dt * 1.6);
  if (tour) tour(dt);
  // simulation, a few slices a frame
  if (run.on && sim) {
    run.flash += dt; const cosmos = run.kind === 'cosmos', wait = cosmos && !run.quick ? 0.095 : cosmos ? 0.03 : 0.085; run.t += dt;
    if (!sim.busy && run.t >= wait) { if (run.i >= run.steps) { run.on = false; } else { run.i++; run.t = 0; if (cosmos) { const e = run.s0 * (run.end / run.s0) ** (run.i / run.steps); sim.step(e - sim.s); } else { if (run.i > 36 && run.fate) { sim.o.cs2 = 0.006 + (run.i - 36) * 0.004; } sim.step(0.0135); } } }
    if (hold) sim.finish(); else sim.work(Math.floor(pace));
  }
  if (run.kind === 'cosmos') { run.prog = run.i / run.steps; if (!run.on && U.why === 'torn') run.tear = Math.min(6, run.tear + dt * (0.12 + run.tear * 0.7)); }
}
function timeNow() { const sp = U.space, D = sim ? sim.s / PICT : 1, st = sp.steps; if (D < st[0].D) return st[0].t; for (let i = 1; i < st.length; i++) if (st[i].D >= D) { const a = st[i - 1], b = st[i], f = (D - a.D) / Math.max(1e-12, b.D - a.D); return a.t * (b.t / a.t) ** f; } return st.at(-1).t; }
const lamp = { starA: glow(3600), starB: glow(5700), starC: glow(12000) }; let lampT = 0;
function draw() {
  if (mapDirty) drawMap(); if (scene === 'map') return; if (!view) return;
  const T = Math.exp(now.T); if (Math.abs(T / lampT - 1) > 0.01) { lampT = T; lamp.starA = glow(T * 0.66).map(v => v * v ** 0.3); lamp.starB = glow(T); lamp.starC = glow(T * 2.1); }
  const base = { yaw: cam.yaw, pitch: cam.pitch, eye: [0.5, 0.5, 0.5], cold: [0.13, 0.33, 0.62], warm: [0.85, 0.42, 0.26], ...lamp, mixin: cut * cut, now: sim.age, size: 1.7 * K * Math.max(0.62, Math.min(1.25, W / K / 1100)) }, frac = run.on ? clamp((run.t) / (run.kind === 'cosmos' && !run.quick ? 0.095 : 0.085), 0, 1) : 1;
  if (scene === 'cosmos') {
    const lit = smooth(0.42, 0.95, run.prog) * now.power, hot = run.flash < 6 ? smooth(4, 1.5, run.flash) * Math.exp(-run.flash * 1.7) : 0, f = hot > 0.004 ? glow(700 + 9000 * hot * hot).map(v => v * 1.2 * hot ** 1.5) : [0, 0, 0];
    view.draw({ kind: 'cosmos', ...base, zoom: 2.8 - 0.35 * cut, dt: sim.last * frac * 0.0 + (run.on ? 0 : 0), fine: sim.M === 128 ? 9 : 17, lit, bright: 1.7 * (1 + 0.6 * run.tear) / (1 + run.tear * run.tear * 0.8), tear: run.tear, spread: 0, fate: 1, fog: f, expo: 1.25 });
    clockT -= 1; if (clockT < 0) { clockT = 4; const t = timeNow(); $('clock').textContent = run.tear > 0 ? '' : span(t / 3.15576e7, 3); }
  } else if (scene === 'cloud') view.draw({ kind: 'cloud', ...base, zoom: 2.6 - 0.3 * cut, dt: 0, fine: sim.M === 128 ? 8 : 15, lit: 1, bright: 1, tear: 0, spread: run.fate ? smooth(40, 62, run.i) * 0.85 : 0, fate: run.fate, expo: 1 });
  else {
    const a = starAt(), R = Math.exp(now.R), r = clamp(a.base * R ** 0.085, 14, a.base * 1.75) * (U.stars ? 1 : now.hole ? 0.62 : mix(1, 0.55, now.dark)) * (1 - now.gone), dimv = T < 1100 ? 0.35 : 1, col = glow(clamp(T, 1300, 45000)), ember = [0.5, 0.2, 0.13];
    view.draw({ kind: 'star', at: [a.x * K, H - a.y * K], R: Math.max(1, r * K), t: T0 * (calm.matches ? 0.2 : 1), grain: mix(16, 34, clamp(-now.R / 14 + 0.3, 0, 1)), boil: now.boil, power: now.power * (1 + 2.2 * now.flash) * dimv * (now.gone > 0.98 ? 0 : 1), churn: 1, hole: now.hole, cool: now.gone > 0.9 ? 0 : 1 - now.power, col: now.hole ? [1, 0.62, 0.36] : col.map((v, i) => mix(ember[i], v, now.power)), mixin: cut * cut, bloom: 0.5, expo: 1.05 }); drawRings(R, r, a);
  }
}
let last = 0, slow = 0, stuck = 0, odd = 0;
function ease() { sim.free(); sim = new Gravity(gl, 64); view = new View(gl, sim); view.size(W, H); stuck = 0; pace = 3; if (scene === 'cloud') hatch(); else begin(true); }   // this graphics chip is struggling: fewer particles
function frame(t) { requestAnimationFrame(frame); if (document.hidden) { last = t; return; } const dt = Math.min(0.05, (t - last) / 1000 || 0.016), raw = t - last; last = t; if (run.on) { slow = mix(slow, raw, 0.15); if (slow > 24 && pace > 1) pace--; else if (slow < 18.5 && pace < 12) pace += 0.34; stuck = slow > 38 && pace < 2 ? stuck + 1 : 0; if (stuck > 45 && sim.M === 128) ease(); } const box = win.getBoundingClientRect(); step(dt); odd ^= 1; if (box.bottom > 0 && (run.on || odd || scene === 'star' || cut < 1 || raw > 20)) draw(); }

// ---------- watch, puzzles, random ----------
function glide(id, to, secs) { let k = 0; const from = toT(id, dials[id]), end = toT(id, to); return dt => { k = Math.min(1, k + dt / secs); set(id, mix(from, end, k * k * (3 - 2 * k)), true); return k >= 1; }; }
const wait = s => () => { let k = 0; return dt => (k += dt) >= s; };
function stopTour() { if (tour) { tour = null; $('demo').textContent = 'Watch'; } }
function watch() {
  if (tour) return stopTour(); leave(); fling = 0; dials = { ...OURS }; touch(); update(); growWas = ''; if (scene !== 'cosmos') go('cosmos'); $('demo').textContent = 'Stop'; if (sim) begin(false);
  const acts = [wait(8.5), () => { go('cloud'); return () => true; }, wait(7.5), () => { go('star'); return () => true; }, wait(3), () => { pick('gravity'); return glide('gravity', 1e6, 6); }, wait(3), () => glide('gravity', 1, 1.4), wait(0.8), () => { pick('electron'); return glide('electron', 3.4, 3.5); }, wait(2.6), () => glide('electron', 1, 1.2), () => { pick('darkEnergy'); return glide('darkEnergy', 8e4, 2.5); }, wait(5.5), () => glide('darkEnergy', 1, 1), wait(3), () => { go('map'); return () => true; }, wait(5), () => { go('star'); pick('gravity'); return () => true; }];
  let i = 0, act = null; tour = dt => { act ||= acts[i](); if (act(dt)) { act = null; settle(); if (++i >= acts.length) stopTour(); } };
}
$('demo').onclick = watch;
$('ours').onclick = () => { stopTour(); if (mission >= 0) return mission_(mission); dials = { ...OURS }; update(); settle(); if (scene === 'star') now.flash = 1; };
$('dice').onclick = () => { stopTour(); leave(); touch(); let n = 0; const roll = () => { for (const d of DIALS) { const s = 0.5 * (Math.random() + Math.random() + Math.random() - 1.5); dials[d.id] = toV(d.id, clamp(toT(d.id, 1) + s, 0, 1)); } update(); if (scene !== 'map') go(U.steps[1] && U.steps[2] ? 'star' : 'cosmos', true); if (++n < (calm.matches ? 1 : 9)) setTimeout(roll, 40 + n * 14); else settle(); }; roll(); };
$('noise').onclick = () => { $('noise').setAttribute('aria-pressed', sound.toggle()); sound.tuneTo(U.stars ? U.sun.T : 0); };
$('send').onclick = async () => { settle(); const url = location.href, text = U.stars ? `I made a universe where the sun lasts ${span(U.sun.life)}.` : `I made a universe with no stars. ${WHY[U.why]}`; try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); $('why').textContent = 'Link copied.'; } } catch { /* closed */ } };

let solved = new Set(); try { solved = new Set(JSON.parse(localStorage.universeTuner || '[]')); } catch { /* private window */ }
function mission_(i) {
  stopTour(); fling = 0; mission = i; const m = MISSIONS[i]; dials = { ...OURS, ...m.set }; only = m.only || null; locked = m.lock || []; for (const k in rows) { rows[k].off = (only && !only.includes(k)) || locked.includes(k); rows[k].el.classList.toggle('locked', rows[k].off); rows[k].b.classList.toggle('locked', !!only && rows[k].off); }
  $('card').hidden = false; root.classList.add('puzzling'); $('card').classList.remove('won'); $('say').textContent = m.say; $('next').hidden = true; dots(); touch(); pick(only ? only[0] : rows[active].off ? 'ripples' : active); update(); settle(); if (scene === 'map') go('star');
}
const dots = () => { $('dots').innerHTML = MISSIONS.map((_, i) => `<b class="${i === mission ? 'at' : solved.has(i) ? 'done' : ''}"></b>`).join(''); };
let hot = 0; function tryMission() { if (mission < 0 || $('card').classList.contains('won')) return; clearTimeout(hot); if (MISSIONS[mission].test(U)) hot = setTimeout(() => { if (mission < 0 || !MISSIONS[mission].test(U)) return; const m = MISSIONS[mission]; solved.add(mission); try { localStorage.universeTuner = JSON.stringify([...solved]); } catch { /* fine */ } $('card').classList.add('won'); $('say').textContent = m.won; $('next').hidden = false; $('next').textContent = mission + 1 < MISSIONS.length ? 'Next' : 'Finish'; dots(); sound.ping(); }, 450); }
function leave() { mission = -1; only = null; locked = []; $('card').hidden = true; root.classList.remove('puzzling'); for (const k in rows) { rows[k].off = false; rows[k].el.classList.remove('locked'); rows[k].b.classList.remove('locked'); } $('tape').classList.remove('locked'); }
$('play').onclick = () => { if (mission >= 0) return leave(); const i = MISSIONS.findIndex((_, i) => !solved.has(i)); mission_(i < 0 ? 0 : i); };
$('next').onclick = () => { if (mission + 1 < MISSIONS.length) mission_(mission + 1); else { leave(); document.querySelector('.after').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } }; $('quit').onclick = leave;
addEventListener('keydown', e => { if (e.target.matches?.('select,summary')) return; if (e.key === 'Escape') { stopTour(); if (mission >= 0) leave(); } const v = { 1: 'cosmos', 2: 'cloud', 3: 'star', 4: 'map' }[e.key]; if (v) { stopTour(); touch(); go(v); } });

for (const p of new URLSearchParams(location.hash.slice(1))) if (byId[p[0]] && +p[1] > 0) dials[p[0]] = clamp(+p[1], byId[p[0]].lo, byId[p[0]].hi);
$('life').hidden = true; rings.style.display = 'none'; $('views').firstElementChild.classList.add('on'); if (!sim) { win.classList.add('flat'); $('views').children[0].hidden = $('views').children[1].hidden = $('views').children[2].hidden = true; }
fit(); pick(active); update(); if (location.hash.length > 2) { touch(); settled = 0; } settle(); if (sim) begin(false); else go('map');
window.UT = { step, draw, go, watch, set: (id, v) => set(id, toT(id, v), true), settle, pick, mission: mission_, get u() { return U; }, get scene() { return scene; }, get mission_() { return mission; }, get run() { return run; }, get sim() { return sim; }, now, cam };
if (!hold) requestAnimationFrame(frame);
