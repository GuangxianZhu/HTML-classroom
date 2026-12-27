// 逐页截图 + 真点一遍：node qa.mjs 输出目录 pc|phone [只查哪几张]。playwright 不在本目录时用 PLAYWRIGHT 指过去
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [out = 'qa', dev = 'pc', only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: dev === 'pc' ? { width: 1280, height: 720 } : { width: 375, height: 740 }, hasTouch: dev !== 'pc' }); pg.setDefaultTimeout(120000);
const bad = []; pg.on('pageerror', (e) => bad.push('报错 ' + e.message)); pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) bad.push('console ' + m.text().slice(0, 300)); });
await pg.goto(new URL('../index.html?still=1' + (process.env.FULL ? '' : '&lite=1'), import.meta.url).href); await pg.waitForFunction('window.__ready');
const K = (id, k) => `document.querySelector('#${id} [data-k="${k}"]').click()`, V = (id, v) => `{const e=document.querySelector('#${id}');e.value=${v};e.oninput()}`;
const shots = [['0', 0], ['0open', 0, "document.querySelector('#open').click()", 3], ['0vac', 0, "document.querySelector('[data-b=vac]').click()", 3], ['0ctl', 0, "document.querySelector('[data-b=ctl]').click()", 3], ['0tour', 0, "document.querySelector('#tour').click()", 14], ['0tour2', 0, "document.querySelector('#tour').click()", 30], ['1', 1], ['1pre', 1, K('tin', '.41')], ['1flat', 1, K('tin', '.585')], ['1main', 1, K('tin', '.64')], ['2', 2], ['2off', 2, V('off', 3)], ['3', 3], ['3quad', 3, K('sh', 'quad')], ['3dipole', 3, K('sh', 'dipole')], ['3f', 3, K('shv', 'f'), 2], ['3p', 3, K('sh', 'quad') + ';' + K('shv', 'p'), 2], ['4', 4, '', 1.5], ['5', 5], ['5low', 5, V('re', 62)], ['6', 6, '', 3], ['6fast', 6, K('sc', 'fast'), 5], ['6swap', 6, K('sc', 'swap'), 1.6], ['6swapped', 6, K('sc', 'swap'), 6], ['7', 7, '', 7], ['7on', 7, K('hz', 'on'), 2], ['8', 8], ['8h2', 8, K('gas', 'h2') + ';' + V('pa', .7)], ['9', 9], ['9pick', 9, "document.querySelector('[data-p=pupil]').click()", 3]];
for (const [n, i, js, run] of shots) {
  if (only && !only.split(',').includes(n)) continue; const t = Date.now();
  await pg.evaluate(([i, js, run]) => { __euv.S.k.swap = __euv.S.to.swap = 0; __euv.go(i); (0, eval)(js || ''); __euv.run(run || .1); }, [i, js, run]);
  const o = await pg.evaluate(() => [...document.querySelectorAll('#body, #body *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.tagName + '#' + e.id + ' ' + e.scrollWidth + '>' + e.clientWidth).concat(document.documentElement.scrollWidth > innerWidth ? ['整页溢出'] : [])); if (o.length) bad.push(n + ' 溢出 ' + o.join('; '));
  await pg.screenshot({ path: `${out}/${dev}-${n}.jpg`, type: 'jpeg', quality: 82 }); console.log(n, Date.now() - t, 'ms', await pg.evaluate(() => { const i = __euv.S.r.info.render; return i.calls + ' calls ' + i.triangles + ' tris'; }));
}
console.log(bad.length ? [...new Set(bad)].join('\n') : '没有报错，没有溢出'); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
