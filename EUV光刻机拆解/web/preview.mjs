// 截图和首页动图：preview/*.jpg、docs/previews/euv.webp。依赖 playwright（PLAYWRIGHT 指路径）和 ffmpeg；没显卡也能录
//   node preview.mjs stills | anim
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), at = (p) => fileURLToPath(new URL(p, import.meta.url)), anim = process.argv[2] === 'anim', W = anim ? 560 : 1000, H = anim ? 350 : 620;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: W, height: H } }); pg.setDefaultTimeout(180000);
await pg.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'header,#panel,#tools,.labels,#cap,#tip{display:none!important}#stage{flex:1!important;height:auto!important}'; document.head.append(s); }));
await pg.goto(new URL('../index.html?still=1' + (anim ? '&lite=1' : ''), import.meta.url).href); await pg.waitForFunction('window.__ready');
const save = async (f, js, run = .05) => { const d = await pg.evaluate(([js, run]) => { (0, eval)(js); __euv.run(run, run > 1 ? .2 : .05); return __euv.S.cv.toDataURL('image/jpeg', .88).split(',')[1]; }, [js, run]); writeFileSync(f, Buffer.from(d, 'base64')); console.log(f); }, C = (q) => `document.querySelector('${q}').click()`;
if (!anim) for (const [n, js, run] of [['cut', '__euv.go(0);' + C('#open') + ';__euv.S.view([1.7,2.5,9.4],[1.75,1.35,0],true)', 2], ['tin', '__euv.go(1);' + C('#tin [data-k=".64"]')], ['illum', '__euv.go(3);' + C('#sh [data-k=quad]')], ['explode', '__euv.go(9)']]) await save(at(`../preview/${n}.jpg`), js, run);
else {
  const tmp = mkdtempSync(join(tmpdir(), 'euv-')), N = 42; // 外观 → 脱罩 → 跟着光走
  for (let i = 0; i < N; i++) await save(join(tmp, `f${String(i).padStart(3, '0')}.jpg`), i === 0 ? '__euv.go(0)' : i === 4 ? C('#open') : i === 13 ? C('#tour') : '', i < 13 ? .2 : 1.2);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '6', '-i', join(tmp, 'f%03d.jpg'), '-vf', 'scale=440:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '70', '-compression_level', '6', '-loop', '0', at('../../docs/previews/euv.webp')]); rmSync(tmp, { recursive: true });
}
await b.close();
