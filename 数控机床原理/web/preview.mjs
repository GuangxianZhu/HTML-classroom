// 截图和首页动图：preview/*.jpg、docs/previews/cnc.webp。依赖 playwright（PLAYWRIGHT 指路径）和 ffmpeg；没显卡也能录，就是慢
//   node preview.mjs stills | anim
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), at = (p) => fileURLToPath(new URL(p, import.meta.url));
const anim = process.argv[2] === 'anim', W = anim ? 560 : 1000, H = anim ? 350 : 620;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: W, height: H } });
await pg.addInitScript(() => { addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'header,#panel,#hint,.labels{display:none!important}#stage{flex:1!important}'; document.head.append(s); }); });
await pg.goto(new URL('../index.html?still=1', import.meta.url).href, { timeout: 180000 }); await pg.waitForFunction('window.__ready', null, { timeout: 180000 });
const save = async (f, js) => { const d = await pg.evaluate(`(()=>{const S=__cnc.S;const $=(q)=>document.querySelector(q);const slide=(q,v)=>{const e=$(q);e.value=v;e.oninput()};${js};if(S.want)S.view(...S.want,true);S.shell(S.shellTo>.5,S.doorTo,true);__cnc.run(.05,.05);return S.cv.toDataURL('image/jpeg',.88).split(',')[1]})()`); writeFileSync(f, Buffer.from(d, 'base64')); console.log(f); };
if (!anim) {
  mkdirSync(at('../preview'), { recursive: true });
  { const p = await b.newPage({ viewport: { width: 1180, height: 680 } }); await p.goto(new URL('../index.html?still=1', import.meta.url).href, { timeout: 180000 }); await p.waitForFunction('window.__ready', null, { timeout: 180000 }); await p.evaluate(() => { __cnc.go(7, 's10'); const h = __cnc.STEPS[6].panel.h; while (!h.s.cutting || h.s.ovr < 100) { h.auto(); h.tick(.2); } h.tick(8); __cnc.run(.2, .05); __cnc.S.view(...__cnc.S.want, true); __cnc.run(.05, .05); }); await p.screenshot({ path: at('../preview/panel.jpg'), type: 'jpeg', quality: 86 }); console.log('panel'); await p.close(); }
  for (const [n, js] of [['outside', '__cnc.go(1)'], ['cutting', "__cnc.go(4);slide('#pos',72)"], ['five', "__cnc.go(6,'5');slide('#sp',45)"], ['part', "__cnc.go(4);slide('#pos',100);S.want=[[.16,1.3,.32],[0,1.005,0]]"]]) await save(at(`../preview/${n}.jpg`), js);
} else {
  const FPS = 6, tmp = mkdtempSync(join(tmpdir(), 'cnc-')), N = 34;
  for (let i = 0; i < N; i++) await save(join(tmp, `f${String(i).padStart(3, '0')}.jpg`), i < 4 ? (i ? '' : '__cnc.go(1)') : i < 8 ? (i === 4 ? "__cnc.go(1);$('[data-k=off]').click()" : '') : i < 23 ? `${i === 8 ? '__cnc.go(4)' : ''};slide('#pos',${24 + (i - 8) * 5.2})` : `${i === 23 ? "__cnc.go(6,'5')" : ''};slide('#sp',${(i - 23) * 9})`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', join(tmp, 'f%03d.jpg'), '-vf', 'scale=440:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '70', '-compression_level', '6', '-loop', '0', at('../../docs/previews/cnc.webp')]); rmSync(tmp, { recursive: true });
}
await b.close();
