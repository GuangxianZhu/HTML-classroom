// 预览图：从网页查看器按默认机位截图，存成 blender/out/view_<名>.jpg（1280 × 720）
// 用法：先在 web/ 里 node build.mjs，再 node snapshot.mjs [bench us us:closed ...]（带 :closed 的合上外壳）
// 需要 playwright（npm i playwright && npx playwright install chromium）；没装在本目录时用 PLAYWRIGHT 指定它的路径
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const pick = process.argv.slice(2);
const out = process.env.OUT || path.join(here, 'blender/out');
const names = pick.length ? pick : ['bench', 'us', 'usc', 'vor', 'pad', 'flt', 'dp', 'thm', 'cor', 'mag'];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const [W, H] = (process.env.SIZE || '1280x720').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: W, height: H } });
const err = [];
page.on('pageerror', (e) => err.push(e.message));
page.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await page.goto(pathToFileURL(path.join(here, 'web/dist/snap.html')).href + '?still=1', { timeout: 400000 });
console.log('页面打开', `${Math.round(performance.now() / 1000)} s`);
await page.waitForFunction(() => window.__fm && window.__fm.state.ready, null, { polling: 200, timeout: 400000 });
for (const name of names) {
  const [n, closed] = name.split(':');
  const url = await page.evaluate(([k, c]) => { const stage = window.__fm; stage.setOpt({ cover: c }); return stage.snap(k); }, [n, !!closed]);
  fs.writeFileSync(path.join(out, `view_${n}${closed ? '_closed' : ''}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  console.log(n, `${Math.round(performance.now() / 1000)} s`);
}
await browser.close();
if (err.length) { console.error(err); process.exit(1); }
