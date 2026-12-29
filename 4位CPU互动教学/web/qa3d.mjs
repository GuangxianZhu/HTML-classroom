// 3D 部分真点一遍：node qa3d.mjs 输出目录 [chromium|webkit] [起始课 结束课]
// 每课把画布里能点的东西按屏幕坐标点一下，核对课程状态真的变了；再走完动手清单，看每个画面有没有报错。加 LOST=1 再掐断显卡资源，看画面能不能自己回来。
// 没显卡的机器很慢：分成几段跑，要截图再加 SHOT=1。PLAYWRIGHT / CHROME 同 qa.mjs；WebKit 用它自带的浏览器。
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { PLAY } from './qa-play.mjs';
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core');
const [, , out = 'shots3d', kind = 'chromium', from = 1, to = 15] = process.argv;
fs.mkdirSync(out, { recursive: true });
const b = await pw[kind].launch(kind === 'chromium' ? { executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
const cx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), pg = await cx.newPage(), bad = [];
pg.on('pageerror', (e) => bad.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' || /3D 打不开/.test(m.text())) bad.push(m.text()); });
await pg.addInitScript(() => localStorage.setItem('cpu4-3d', '1'));
await pg.goto(new URL('../index.html?still=1&lite=.5', import.meta.url).href);
let taps = 0, scenes = 0, most = 0;
for (let n = +from; n <= +to; n++) {
  const { key, views, hits } = await pg.evaluate((k) => { CPU4.showChapter(k - 1); const { cur, v3 } = CPU4.peek(); return { key: cur.key, views: v3.open ? Math.max(1, v3.st.tabs.children.length) : 0, hits: v3.open ? v3.st.hits.map((h) => h.userData.k) : [] }; }, n);
  if (!views) { if (key !== 'sub') bad.push(`第 ${n} 课 3D 没打开`); continue; }
  for (let v = 0; v < views; v++) {
    scenes++; if (v) await pg.locator('.v3t button').nth(v).click();
    for (const k of hits) {
      const [x, y, before] = await pg.evaluate((q) => { const { v3 } = CPU4.peek(); v3.st.pad.scrollIntoView({ block: 'center' }); const p = v3.st.where(q); return [...p, JSON.stringify(CPU4.peek().state)]; }, k);
      await pg.touchscreen.tap(x, y); taps++;
      if (await pg.evaluate(() => JSON.stringify(CPU4.peek().state)) === before) bad.push(`${key} 第 ${v + 1} 个场景点 ${k} 没反应`);
    }
  }
  await pg.evaluate((k) => CPU4.showChapter(k - 1), n);
  await pg.evaluate((ks) => ks.forEach((q) => CPU4.peek().act(q)), PLAY[key]);
  const left = await pg.locator('#tries li:not(.ok)').count(); if (left) bad.push(`${key} 清单没打勾`);
  const r = await pg.evaluate(async () => { const { st } = CPU4.peek().v3; await new Promise((f) => setTimeout(f, 120)); st.render(); return { calls: st.gl.info.render.calls, wide: document.documentElement.scrollWidth - innerWidth }; });
  most = Math.max(most, r.calls); if (r.wide > 0) bad.push(`${key} 横向溢出 ${r.wide}px`);
  if (process.env.SHOT) await pg.screenshot({ path: `${out}/${kind}-${String(n).padStart(2, '0')}-${key}.png` });
}
if (process.env.LOST) {
  // 掐断显卡资源，画面要自己回来；切回平面图、再切 3D 也要正常
  const lit = () => pg.evaluate(() => { const { st } = CPU4.peek().v3; st.render(); const g = st.gl.getContext(), p = new Uint8Array(4 * 400); g.readPixels(st.gl.domElement.width / 2, st.gl.domElement.height / 2, 20, 20, g.RGBA, g.UNSIGNED_BYTE, p); return new Set(p).size; });
  await pg.evaluate(() => { window.old3 = CPU4.peek().v3.st.gl; old3.getContext().getExtension('WEBGL_lose_context').loseContext(); });
  await pg.waitForFunction(() => { const { st } = CPU4.peek().v3; return st.gl && st.gl !== window.old3 && !st.lost; }, null, { timeout: 15000 }).catch(() => bad.push('掐断显卡资源后没有重建'));
  if (await lit() < 4) bad.push('重建以后画面是空的');
  await pg.locator('#tab2').click(); if (!(await pg.locator('#stage > svg').count())) bad.push('切不回平面图');
  await pg.locator('#tab3').click(); if (await lit() < 4) bad.push('再切 3D 画面是空的');
}
await b.close();
console.log(bad.length ? bad.join('\n') : `${kind} 第 ${from}～${to} 课：${scenes} 个场景，画布里点了 ${taps} 下都有反应，清单全打勾，${process.env.LOST ? '断线能恢复' : '没测断线（LOST=1 才测）'}；一帧最多 ${most} 次绘制`);
process.exit(bad.length ? 1 : 0);
