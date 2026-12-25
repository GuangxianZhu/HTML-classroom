// 预览图：用网页查看器按默认机位截图，存成 site/img/<名>.png（透明底，1000 × 640）
// 用法：先 python build_offline.py，再 node snapshot.mjs [模型名 ...]
// 需要 playwright（npm i playwright && npx playwright install chromium）；没装在本目录时用 PLAYWRIGHT 指定它的路径
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath, pathToFileURL } from 'node:url'; import os from 'node:os';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), 'site'), read = f => fs.readFileSync(path.join(site, f));
const ALL = ['absorb', 'refract', 'toroid', 'ultra', 'density', 'titration', 'ozone', 'membrane', 'resist'];
const names = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snap-'));
let bad = 0;
for (const n of names) {
  // 只装查看器和这一个模型，不加载整页，快很多
  const file = path.join(dir, n + '.html'), glb = zlib.gzipSync(read(`models/${n}.glb`)).toString('base64');
  fs.writeFileSync(file, `<meta charset="utf-8"><style>.stage{width:1000px;height:640px}</style><div class="viewer"><div class="stage"><div class="tip"></div></div><div class="status"></div><div class="chips"></div></div>
<script>window.__GLB={"${n}":"${glb}"}</script><script>${read('lib/viewer.bundle.js')}</script><script>open3D(document.querySelector('.viewer'),'models/${n}.glb')</script>`);
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } }), err = [];
  page.on('pageerror', e => err.push(e.message)); page.on('console', m => m.type() === 'error' && err.push(m.text()));
  await page.goto(pathToFileURL(file) + '?still=1&snap=1');
  await page.waitForFunction(() => window.__viewer && window.__viewer.view, null, { polling: 100, timeout: 90000 });
  const url = await page.evaluate(() => window.__viewer.snap());
  fs.writeFileSync(path.join(site, 'img', n + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log(n, Math.round(performance.now() / 1000) + ' s', err.length ? '有报错 ' + JSON.stringify(err) : 'OK'); bad += err.length; await page.close();
}
await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
