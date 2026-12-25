// 真点一遍：每步每个分页截图，查报错和横向溢出。node qa.mjs 输出目录 pc|phone [只查哪几步，如 4,7b]；playwright 不在本目录时用 PLAYWRIGHT 指过去
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [out = 'qa', dev = 'pc', only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: dev === 'pc' ? { width: 1180, height: 680 } : { width: 375, height: 740 }, deviceScaleFactor: 1, hasTouch: dev !== 'pc' });
const bad = []; pg.on('pageerror', (e) => bad.push('报错 ' + e.message)); pg.on('console', (m) => { if (m.type() === 'error') bad.push('console ' + m.text()); });
await pg.goto(new URL('../index.html?still=1' + (process.env.FULL ? '' : '&lite=1'), import.meta.url).href); await pg.waitForFunction('window.__ready', null, { timeout: 60000 });
const shots = [['1', 1, null, ''], ['1open', 1, null, "document.querySelector('[data-k=open]').click()", 1], ['1off', 1, null, "document.querySelector('[data-k=off]').click()", 1], ...['bed', 'rail', 'screw', 'spindle', 'tool', 'all'].map((k) => ['2' + k, 2, k, '']), ['2x', 2, null, "document.querySelector('#ax [data-k=x]').click()", .8],
  ['3', 3, null, "{const e=document.querySelector('#turn');e.value=4.3;e.oninput()}"], ['4a', 4, null, '__cnc.S;document.querySelector("#play").click()', 6], ['4b', 4, null, "{const e=document.querySelector('#pos');e.value=66;e.oninput()}", .1], ['4change', 4, null, "{const e=document.querySelector('#pos');e.value=12.5;e.oninput();document.querySelector('#eye [data-k=all]').click()}", .1], ['4path', 4, null, "{const e=document.querySelector('#pos');e.value=100;e.oninput();document.querySelector('#eye [data-k=path]').click()}", .1],
  ['5force', 5, 'force', "{const e=document.querySelector('#N');e.value=2000;e.oninput()}"], ['5heat', 5, 'heat', "{const e=document.querySelector('#dT');e.value=15;e.oninput()}"], ['5shake', 5, 'shake', "{const e=document.querySelector('#dp');e.value=4;e.oninput()}", 4], ['5', 5, 'shake', '', 4],
  ['6', 6, '5', "{const e=document.querySelector('#sp');e.value=30;e.oninput()}"], ['6three', 6, '3', "{const e=document.querySelector('#sp');e.value=60;e.oninput()}"], ['7a', 7, 'a', '', 2], ['7bok', 7, 'b', '', 6], ['7blift', 7, 'b', "document.querySelector('[data-k=lift]').click()", 7], ['7bdepth', 7, 'b', "document.querySelector('[data-k=depth]').click()", 8], ['7c', 7, 'c', "{const e=document.querySelector('#ct');e.value=2.8;e.oninput()}"], ['7cbug', 7, 'c', "document.querySelector('[data-k=bug]').click();{const e=document.querySelector('#ct');e.value=2.8;e.oninput()}"], ['8', 8, null, '']];
for (const [n, s, k, js, run] of shots) {
  if (only && !only.split(',').includes(n)) continue; const t = Date.now();
  await pg.evaluate(([s, k, js, run]) => { __cnc.go(s, k); (0, eval)(js); if (__cnc.S.want) { __cnc.S.view(...__cnc.S.want, true); } __cnc.S.shell(__cnc.S.shellTo > .5, __cnc.S.doorTo, true); __cnc.run(run || .1, .05); }, [s, k, js, run]);
  const o = await pg.evaluate(() => [...document.querySelectorAll('#body, #body *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.closest('.code') && getComputedStyle(e).display !== 'inline').map((e) => e.tagName + '#' + e.id + ' ' + e.scrollWidth + '>' + e.clientWidth).concat(document.documentElement.scrollWidth > innerWidth ? ['整页溢出'] : [])); if (o.length) bad.push(n + ' 溢出 ' + o.join('; '));
  await pg.screenshot({ path: `${out}/${dev}-${n}.jpg`, type: 'jpeg', quality: 80 }); console.log(n, Date.now() - t, 'ms', await pg.evaluate(() => __cnc.S.r.info.render.calls + ' calls ' + __cnc.S.r.info.render.triangles + ' tris'));
}
console.log(bad.length ? bad.join('\n') : '没有报错，没有溢出'); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
