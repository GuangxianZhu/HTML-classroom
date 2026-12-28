// 逐步截图，查报错、文字溢出、标签互相盖住。node qa.mjs 输出目录 phone|pc [只查哪几张，如 1-0,4-short]；playwright 用 PLAYWRIGHT 指过去
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), [out = 'qa', dev = 'phone', only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: dev === 'pc' ? { width: 1280, height: 760 } : { width: 390, height: 780 } }), bad = [];
pg.on('pageerror', (e) => bad.push('报错 ' + e.message)); pg.on('console', (m) => { if (m.type() === 'error') bad.push('console ' + m.text()); });
await pg.goto(new URL('../index.html?still=1' + (process.env.FULL ? '' : '&lite=1&dpr=' + (dev === 'pc' ? .45 : .8)), import.meta.url).href); await pg.waitForFunction('window.__ready', null, { timeout: 90000 });
const jobs = await pg.evaluate(() => __beam.PAGES.filter((a) => a.ready).flatMap((a) => [[a.id, null, a.steps], ...(a.faults || []).map((f) => [a.id, f.id, f.steps])]).flatMap(([id, f, L]) => L.flatMap((s, k) => [.55, 1].map((u) => [id, f, k, u]))));
if (!only) { await pg.screenshot({ path: `${out}/${dev}-home.jpg`, type: 'jpeg', quality: 80 }); }
for (const [id, f, k, u] of jobs) {
  const n = `${id}${f ? '-' + f : ''}-${k + 1}${u < 1 ? 'a' : 'b'}`; if (only && !only.split(',').some((o) => n.startsWith(o))) continue; const t = Date.now();
  await pg.evaluate((a) => __beam.snap(...a), [id, f, k, u]);
  const o = await pg.evaluate(() => { const r = [], B = document.querySelector('#body'); if (B.scrollHeight > B.clientHeight + 1) r.push(`正文要滚动 ${B.scrollHeight}>${B.clientHeight}`); if (document.documentElement.scrollWidth > innerWidth) r.push('整页横向溢出'); for (const e of document.querySelectorAll('#panel button')) if (e.offsetParent && !e.closest('#more') && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth)) r.push('按钮溢出 ' + e.textContent); const L = [...document.querySelectorAll('.labels span,#tl span,#br button,.cap')].filter((e) => e.offsetParent).map((e) => [e.textContent, e.getBoundingClientRect()]); L.forEach(([a, p], i) => L.slice(i + 1).forEach(([c, q]) => { if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) r.push(`重叠 ${a} / ${c}`); })); return r; });
  if (o.length) bad.push(n + ' ' + o.join('; ')); await pg.screenshot({ path: `${out}/${dev}-${n}.jpg`, type: 'jpeg', quality: 80 }); console.log(n, Date.now() - t, 'ms', await pg.evaluate(() => __beam.S.r.info.render.calls + ' calls ' + __beam.S.r.info.render.triangles));
}
console.log(bad.length ? bad.join('\n') : '没有报错、溢出、重叠'); await b.close(); process.exit(bad.length ? 1 : 0);
