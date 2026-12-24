// Plays the whole page in a real browser at laptop and phone size. Needs Playwright.
// PLAYWRIGHT=/path/to/playwright SIGNATURE=/path/to/signature.js node tools/play.mjs
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright'), root = new URL('..', import.meta.url).pathname, T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] ?? 'text/plain' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/play.html`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function play(name, opt, touch) {
  const c = await b.newContext(opt), p = await c.newPage(), bad = [], ok = (v, w) => { assert.ok(v, `${name}: ${w}`); console.log('ok', name, w); }; p.setDefaultTimeout(60000);
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) bad.push(m.text()); });
  if (process.env.SIGNATURE) await p.route('https://amogh-code.github.io/signature.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.SIGNATURE) }));
  const open = async h => { await p.goto('about:blank'); await p.goto(base + '?hold&m=32' + h); await p.waitForFunction(() => window.UT); };
  const step = async (n, dt = 0.05) => { for (let k = 0; k < n; k += 10) await p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) UT.step(dt); UT.draw(); const g = UT.sim.gl; g.finish(); }, [Math.min(10, n - k), dt]); };
  const word = () => p.textContent('#yes'), why = () => p.textContent('#why');
  await open(''); await step(20); ok(await p.isVisible('#invite'), 'opens on one sentence');
  if (touch) { const r = await p.locator('#tape').boundingBox(), y = r.y + r.height * 0.7; await p.mouse.move(300, y); await p.mouse.down(); for (let x = 300; x > 90; x -= 15) await p.mouse.move(x, y); await p.mouse.up(); }
  else { const r = await p.locator('.band canvas').first().boundingBox(), y = r.y + r.height / 2; await p.mouse.move(r.x + r.width * 0.4, y); await p.mouse.down(); await p.mouse.move(r.x + r.width * 0.6, y, { steps: 6 }); await p.mouse.up(); }
  await step(30); ok(await p.evaluate(() => UT.u.d.gravity) > 5, 'dragging turns gravity up'); ok(/Stars\./.test(await word()) && await p.evaluate(() => UT.scene) === 'star', 'and shows the star it changes');
  await p.waitForFunction(() => location.hash.includes('gravity')); const link = await p.evaluate(() => location.hash), life = await why(); await open(link); ok(await why() === life, `a shared link opens the same universe (${life})`);
  await p.evaluate(() => { UT.set('electron', 4); UT.settle(); }); await step(20); ok(/No stars/.test(await word()) && /atom/.test(await why()), 'a heavy electron ends the atoms');
  await p.click('#ours'); ok(/billion/.test(await why()), 'Ours brings our universe back');
  await p.click('#views >> text=Map'); await step(20); await p.waitForFunction(() => { UT.draw(); return /\d+%/.test(document.querySelector('#share-lit').textContent); }); const r = await p.locator('#map').boundingBox(); await p.mouse.click(r.x + r.width * 0.9, r.y + r.height * 0.55); ok(/No stars/.test(await word()), 'a dark spot on the map has no stars'); await p.mouse.click(r.x + r.width * 0.5, r.y + r.height * 0.4); ok(/^Stars/.test(await word()), 'a lit spot has them');
  await p.click('#play'); await step(5); ok(/blue/.test(await p.textContent('#say')), 'puzzles start'); await p.evaluate(() => UT.set('gravity', 200)); await p.waitForSelector('#next'); ok(true, 'a solved puzzle says so'); await p.click('#next'); ok(/out/.test(await p.textContent('#say')), 'and moves on');
  await p.evaluate(() => UT.mission(5)); await p.waitForTimeout(200);
  const drag = async sel => { const r = await p.locator(sel).boundingBox(), y = r.y + r.height * 0.6; await p.mouse.move(r.x + r.width * 0.6, y); await p.mouse.down(); await p.mouse.move(r.x + r.width * 0.3, y, { steps: 6 }); await p.mouse.up(); }, dark0 = await p.evaluate(() => UT.u.d.darkEnergy), grav0 = await p.evaluate(() => UT.u.d.gravity);
  if (touch) await p.evaluate(() => UT.pick('darkEnergy')); await drag(touch ? '#tape' : '.band:nth-child(6) canvas'); ok(dark0 === 2e4 && await p.evaluate(() => UT.u.d.darkEnergy) === dark0, 'a locked dial stays put');
  if (touch) await p.evaluate(() => UT.pick('gravity')); await drag(touch ? '#tape' : '.band:nth-child(1) canvas'); ok(await p.evaluate(() => UT.u.d.gravity) !== grav0, 'while the others still turn'); await p.click('#quit'); await p.click('#dice'); await p.waitForTimeout(1500); ok(/tars\./.test(await word()), 'random works');
  if (!touch) { await p.focus('.band'); const g = await p.evaluate(() => UT.u.d.gravity); await p.keyboard.press('ArrowRight'); ok(await p.evaluate(() => UT.u.d.gravity) > g, 'arrow keys turn a dial'); }
  await p.click('#demo'); let seen = new Set(), dark = 0; for (let i = 0; i < 80 && await p.evaluate(() => document.querySelector('#demo').textContent) === 'Stop'; i++) { await step(20, 0.05); seen.add(await p.evaluate(() => UT.scene)); if (/No/.test(await word())) dark++; } ok(seen.size === 4 && dark > 1, 'the one-click tour visits every view and loses the stars'); ok(await p.textContent('#demo') === 'Watch', 'and ends by itself');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing runs off the side'); assert.deepEqual(bad, [], name); await c.close();
}
const run = await Promise.allSettled([play('laptop', { viewport: { width: 1280, height: 720 } }), play('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, true)]);
await b.close(); srv.close(); for (const r of run) if (r.status === 'rejected') { console.error(r.reason.message); process.exitCode = 1; }
