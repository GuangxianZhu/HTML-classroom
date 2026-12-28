// 出图：node preview.mjs stills | frames 目录 第几份 共几份 | webp 目录（合成首页动图 docs/previews/baggage-scanner.webp，要 ffmpeg）。playwright 用 PLAYWRIGHT 指过去
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [mode, dir, part = 0, of = 1] = process.argv.slice(2);
if (mode === 'webp') { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '4', '-i', join(dir, 'f%03d.jpg'), '-vf', 'scale=440:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '66', '-compression_level', '6', '-loop', '0', at('../../docs/previews/baggage-scanner.webp')]); process.exit(); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), still = mode === 'stills', pg = await b.newPage({ viewport: still ? { width: 900, height: 540 } : { width: 460, height: 460 } });
await pg.addInitScript((still) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'header,#br,#read,.tool,#body,#ctl{display:none!important}' + (still ? '#panel{width:380px!important}#panel:has(#screen[hidden]){display:none}#screen{height:100%!important}' : '#screen{height:170px!important}'); document.head.append(s); }), still);
await pg.goto(new URL('../index.html?still=1&dpr=' + (still ? 1 : .75), import.meta.url).href, { timeout: 90000 }); await pg.waitForFunction('window.__ready', null, { timeout: 90000 });
const F = [[0, .4], [0, 1], [1, .3], [1, 1], [2, .7], [3, .3], [3, .7], [3, 1], [4, .15], [4, .3], [4, .45], [4, .6], [4, .8], [4, 1], [5, .2], [5, .5], [5, 1], [6, .2], [6, .35], [6, .5], [6, 1, { sel: 'scissors' }], [7, .25], [7, .6], [8, .25], [8, .48], [8, .75], [8, 1], [9, .2], [9, .5], [9, 1], [10, .3], [10, .5]], L = still ? [['machine', 0, 1], ['inside', 1, 1], ['fan', 3, 1], ['grow', 4, .5], ['layers', 5, .5], ['color', 6, 1, { sel: 'scissors' }], ['laptop', 7, .6], ['check', 9, 1], ['ct', 10, .3]] : F.map((f, i) => ['f' + String(i).padStart(3, '0'), ...f]), out = still ? at('../preview') : dir; mkdirSync(out, { recursive: true });
for (const [i, [n, ...a]] of L.entries()) { if (i % +of !== +part || (!still && existsSync(join(out, n + '.jpg')))) continue;   // 帧可以分几次出，已有的跳过
  await pg.evaluate((a) => __scan.snap(...a), a); await pg.screenshot({ path: join(out, n + '.jpg'), type: 'jpeg', quality: 84 }); } await b.close();
