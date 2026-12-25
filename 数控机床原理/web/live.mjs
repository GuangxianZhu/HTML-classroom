// 只查逻辑，不画三维（画面由 qa.mjs 查）；DRAW=1 时照常画，没显卡会很慢。页面实时跑着真点一遍：每步每个按钮、每个滑块、点零件、词表跳转。node live.mjs pc|phone [a|b|c 只跑一段] [网址]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), [dev = 'pc', part = '', url] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: dev === 'pc' ? { width: 900, height: 560 } : { width: 360, height: 640 } });
const bad = []; pg.on('pageerror', (e) => bad.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
if (!process.env.DRAW) await pg.addInitScript(() => { let v; Object.defineProperty(window, '__cnc', { get: () => v, set(q) { v = q; q.S.r.render = (sc, cam) => { sc.updateMatrixWorld(); cam.updateMatrixWorld(); }; q.S.r.shadowMap.enabled = false; } }); });
await pg.goto((url || new URL('../index.html', import.meta.url).href) + '?lite=1'); await pg.waitForFunction('window.__ready', null, { timeout: 40000 }); let n = 0;
const frames = (k = 2) => pg.evaluate((k) => new Promise((r) => { const f = () => (k-- ? requestAnimationFrame(f) : r()); f(); }), k), click = (s, i = 0) => pg.evaluate(([s, i]) => document.querySelectorAll(s)[i].click(), [s, i]), text = (s) => pg.textContent(s);
const on = (k) => !part || part.includes(k), t0 = Date.now();
if (on('a')) { for (let s = 1; s <= 8; s++) {
  if (s > 1) await click('#next'); await frames(); assert.equal(await pg.getAttribute('#nav [aria-current=true]', 'data-i'), String(s));
  const ids = await pg.$$eval('#body .row[id]', (r) => r.map((e) => e.id)); for (const id of ids) { const c = await pg.$$eval(`#${id} button`, (q) => q.length); for (let i = 0; i < c; i++) { await click(`#${id} button`, i); await frames(1); n++; } }
  for (const id of await pg.$$eval('#body input[type=range]', (r) => r.map((e) => e.id))) for (const u of [1, .5]) { await pg.evaluate(([id, u]) => { const e = document.getElementById(id); e.value = +e.min + (e.max - e.min) * u; e.dispatchEvent(new Event('input')); }, [id, u]); await frames(1); n++; }
}
await click('#next'); assert.equal(await pg.evaluate('location.hash'), '#1'); } // 末步回到开头
if (on('b')) { await pg.evaluate(() => { location.hash = '#4'; }); await frames(); await click('#spd button', 2); const x0 = await text('#poso'); await frames(12); assert.notEqual(await text('#poso'), x0, '第 4 步没有自己播放');
await click('#play'); await frames(); const p = await text('#poso'); await frames(4); assert.equal(await text('#poso'), p, '暂停没停住');
await pg.evaluate(() => { location.hash = '#7b'; }); await frames(); await click('#bug button', 2); await pg.waitForFunction(() => document.querySelector('#bugT').textContent.includes('第 14 行撞了'), null, { timeout: 40000 }); await click('#bug button', 1); await pg.waitForFunction(() => document.querySelector('#bugT').textContent.includes('第 40 行过切'), null, { timeout: 40000 }); }
if (on('c')) { await click('#nav button', 7); await frames(); const L = await pg.$$eval('[data-go]', (e) => e.map((q) => [q.dataset.go, q.dataset.sub])); for (let i = 0; i < L.length; i++) { await click('#nav button', 7); await click('[data-go]', i); await frames(1); assert.equal(await pg.evaluate('location.hash'), '#' + L[i].join('')); if (L[i][1]) assert.ok(await pg.$(`#body [data-k="${L[i][1]}"][aria-pressed=true]`), '没跳到 ' + L[i]); n++; }
await click('#nav button', 0); await click('#sh button', 2); await pg.evaluate(() => { const S = __cnc.S; S.view(...S.want, true); S.shell(false, 0, true); }); await frames(3); const c = await pg.evaluate(() => { const S = __cnc.S, r = S.cv.getBoundingClientRect(), v = S.g.head.localToWorld(S.cam.position.clone().set(0, 320, 80)).project(S.cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }); await pg.mouse.click(...c); await frames(1); assert.equal(await pg.textContent('#tip b'), '主轴箱'); }
console.log(dev, part, n, '次操作', ((Date.now() - t0) / 1000).toFixed(0) + ' 秒', bad.length ? bad.join('\n') : '没有报错'); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
