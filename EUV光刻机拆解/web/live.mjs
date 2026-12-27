// 不停表，把每一步的按钮、滑块、零件真点一遍：node live.mjs pc|phone [a|b|c]，a = 前五步，b = 后五步，c = 鼠标、换台子、导览；三段互不相干，可以同时跑
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), dev = process.argv[2] || 'pc', part = process.argv[3] || 'abc';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: dev === 'pc' ? { width: 840, height: 400 } : { width: 375, height: 640 } }); pg.setDefaultTimeout(60000);
const bad = []; let n = 0; const ok = (c, s) => { n++; if (!c) bad.push(s); }; pg.on('pageerror', (e) => bad.push('报错 ' + e.message));
await pg.goto(new URL('../index.html?lite=1', import.meta.url).href); await pg.waitForFunction('window.__ready'); const E = (f) => pg.evaluate(f);
for (let i = part.includes('a') ? 0 : 5; i < (part.includes('b') ? 10 : part.includes('a') ? 5 : 0); i++) { // 每一步：先看标题换了没有，再把控件都动一下
  await E(`document.querySelectorAll('#nav button')[${i}].click()`); ok(await E(`document.querySelector('#body h2').textContent === __euv.STEPS[${i}].title`), '第 ' + i + ' 步没打开');
  const c = await E(`document.querySelectorAll('#body button').length`); for (let k = 0; k < c; k++) { await E(`document.querySelectorAll('#body button')[${k}].click()`); n++; if (k % 6 === 0) await pg.waitForTimeout(60); }
  await E(`document.querySelectorAll('#body input').forEach((e) => { for (const v of [e.min, (+e.min + +e.max) / 2, e.max]) { e.value = v; e.oninput(); } })`);
  for (const t of ['cut', 'exp', 'exp', 'cut', 'skin', 'skin', 'tags', 'tags', 'home']) { await E(`document.querySelector('#tools [data-t=${t}]').click()`); n++; } await pg.waitForTimeout(120);
  ok(await E(`!/NaN|undefined|Infinity/.test(document.body.innerText)`), '第 ' + i + ' 步有坏数字');
}
// 真鼠标：拖一下、点画布中间的零件；换台子能换过去并接着曝光；导览能走能停；最后一步关掉重来
if (part.includes('c')) {
await E(`document.querySelectorAll('#nav button')[2].click()`); await E('__euv.run(3)'); const r = await pg.locator('#gl').boundingBox(), p0 = await E('__euv.S.cam.position.toArray()'); await pg.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await pg.mouse.down(); await pg.mouse.move(r.x + r.width / 2 + 60, r.y + r.height / 2 + 10, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(400); ok(JSON.stringify(p0) !== JSON.stringify(await E('__euv.S.cam.position.toArray()')), '拖不动');
let hit = 0; for (const [x, y] of [[.3, .5], [.35, .6], [.4, .45], [.45, .55], [.5, .4]]) { await pg.mouse.click(r.x + r.width * x, r.y + r.height * y); if (await E(`!document.querySelector('#tip').hidden`)) hit++; } ok(hit > 0, '点零件没有说明卡');
await E(`document.querySelectorAll('#nav button')[6].click()`); await E(`__euv.S.k.swap=__euv.S.to.swap=0;document.querySelector('#sc [data-k=swap]').click()`); await E('__euv.run(6)'); ok(await E('__euv.S.k.swap === 1 && __euv.S.scan.on && __euv.S.scan.t > .2 && __euv.S.scan.t < 3'), '换台子后没有接着曝光');
await E(`document.querySelector('#nav button').click();document.querySelector('#tour').click()`); await E('__euv.run(20)'); ok(await E('__euv.tour > 19 && __euv.S.head < 90 && !document.querySelector("#cap").hidden'), '导览没走'); await E(`document.querySelector('#tour').click()`); ok(await E('__euv.tour === null && document.querySelector("#cap").hidden && __euv.S.head === 99'), '导览停不下来');
}
console.log(bad.length ? [...new Set(bad)].join('\n') : `${dev} ${part}：${n} 项都过`); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
