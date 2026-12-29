// 截图和首页动图：preview/*.jpg、docs/previews/vim-furnace.webp。依赖 playwright（PLAYWRIGHT 指路径）和 ffmpeg；没显卡也能录
//   node preview.mjs stills [cut,pour]    只出指定的几张
//   node preview.mjs frames 目录 0 2      录动图的帧，分两份同时跑就再开一个 1 2（第三个数是录到第几帧为止）；都录完再 node preview.mjs webp 目录
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [mode = 'stills', arg, k = 0, n = 1, last = 999] = process.argv.slice(2), anim = mode === 'frames';
if (mode === 'webp') { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '6', '-i', arg + '/f%03d.jpg', '-vf', 'scale=440:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '68', '-compression_level', '6', '-loop', '0', at('../../docs/previews/vim-furnace.webp')]); process.exit(); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), [W, H] = anim ? [640, 400] : [1000, 620];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: W, height: H } }); pg.setDefaultTimeout(180000);
await pg.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'header,#panel,#dock,.labels,#cap,#tip,#gauge{display:none!important}#stage{flex:1!important;height:auto!important}'; document.head.append(s); }));
await pg.goto(new URL('../index.html?still=1' + (anim ? '&lite=1&dpr=.92' : ''), import.meta.url).href); await pg.waitForFunction('window.__ready');
const save = async (f, js) => { const d = await pg.evaluate((js) => { (0, eval)(js); return __vim.S.cv.toDataURL('image/jpeg', .88).split(',')[1]; }, js); writeFileSync(f, Buffer.from(d, 'base64')); console.log(f); };
if (!anim) { mkdirSync(at('../preview'), { recursive: true }); for (const [name, js] of [['cut', '__vim.snap(0,135,"body")'], ['pour', '__vim.snap(7,222.2)'], ['pumps', '__vim.snap(3,19)'], ['melt', '__vim.snap(4,64)']]) if (!arg || arg.split(',').includes(name)) await save(at(`../preview/${name}.jpg`), js); } else {
  mkdirSync(arg, { recursive: true }); const F = []; // [页, 分钟, 机位]
  for (let i = 0; i < 4; i++) F.push([3, 14 + i * 1.5, 'pumps']); for (let i = 0; i < 6; i++) F.push([4, 42 + i * 5.6, 'crucible']); for (let i = 0; i < 8; i++) F.push([4, 72.8 + i * .6, 'top']); for (let i = 0; i < 3; i++) F.push([5, 135 + i * 8, 'mouth']); for (let i = 0; i < 14; i++) F.push([7, 219.9 + i * .38, 'pour']); for (let i = 0; i < 6; i++) F.push([8, 240 + i * .95, 'mould']);
  for (let i = +k; i < Math.min(F.length, +last); i += +n) await save(`${arg}/f${String(i).padStart(3, '0')}.jpg`, `__vim.go(${F[i][0]});__vim.seek(${F[i][1]});__vim.S.goal=null;__vim.S.view(__vim.VW.${F[i][2]},true);__vim.S.clock=${i / 6};__vim.S.sa=${i};__vim.S.ra=${i * .7};__vim.S.tick(.01)`);
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 2000))]); process.exit();
