// 出图：node preview.mjs stills | frames 目录 第几份 共几份 | webp 目录（把帧合成首页动图 docs/previews/beam-column.webp）。PLAYWRIGHT 指路径，合成要 ffmpeg
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [mode, dir, part = 0, of = 1] = process.argv.slice(2);
if (mode === 'webp') { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '5', '-i', join(dir, 'f%03d.jpg'), '-vf', 'scale=440:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '68', '-compression_level', '6', '-loop', '0', at('../../docs/previews/beam-column.webp')]); process.exit(); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), still = mode === 'stills', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: still ? { width: 900, height: 540 } : { width: 460, height: 290 } });
if (!still) await pg.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'header,#panel,#br,#tl,#home,.labels{display:none!important}main{flex-direction:row!important}'; document.head.append(s); }));
await pg.goto(new URL('../index.html?still=1', import.meta.url).href); await pg.waitForFunction('window.__ready', null, { timeout: 90000 });
const F = [['1', null, 3, .5], ['1', null, 3, 1], ['1', null, 4, .5], ['1', null, 4, 1], ['1', null, 7, .6], ['1', null, 7, 1], ['1', 'slip', 2, .4], ['1', 'slip', 2, .55], ['1', 'slip', 2, .7], ['1', 'slip', 2, 1], ['4', null, 0, .8], ['4', null, 1, .5], ['4', null, 1, 1], ['4', null, 3, 1], ['4', null, 5, .3], ['4', null, 5, .6], ['4', null, 5, .9], ['4', null, 7, .5], ['4', null, 9, 1], ['4', null, 10, .6], ['4', null, 10, 1], ['4', 'short', 2, .2], ['4', 'short', 2, .36], ['4', 'short', 2, .5], ['4', 'short', 2, 1]];
const list = still ? [['rope', '1', null, 4, 1], ['path', '1', null, 7, 1], ['rebar', '4', null, 3, 1], ['inside', '4', null, 9, 1], ['fall', '4', 'short', 2, 1], ['compare', 'cmp', null, 2, 1]] : F.map((f, i) => ['f' + String(i).padStart(3, '0'), ...f]); mkdirSync(still ? at('../preview') : dir, { recursive: true });
for (const [i, [n, ...a]] of list.entries()) { if (i % +of !== +part || (!still && existsSync(join(dir, n + '.jpg')))) continue;   // 帧可以分几次出，已有的跳过
  await pg.evaluate((a) => __beam.snap(...a), a); await pg.screenshot({ path: still ? at(`../preview/${n}.jpg`) : join(dir, n + '.jpg'), type: 'jpeg', quality: 86 }); console.log(n); }
await b.close();
