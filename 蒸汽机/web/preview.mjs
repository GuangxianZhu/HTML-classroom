// 出图：node preview.mjs stills（README 用的大图） | frames 目录 | webp 目录（合成首页动图，要 ffmpeg）
// playwright 用环境变量 PLAYWRIGHT 指过去；没显卡时第一次载入要一两分钟，已有的帧会跳过
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [mode, dir] = process.argv.slice(2), still = mode === 'stills';
if (mode === 'webp') { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '6', '-i', join(dir, 'f%03d.jpg'), '-c:v', 'libwebp_anim', '-q:v', '62', '-compression_level', '6', '-loop', '0', at('../../docs/previews/steam-engine.webp')]); process.exit(); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: still ? { width: 1200, height: 675 } : { width: 440, height: 330 } });
if (!still) await pg.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#panel,.cartouche,.hint,.credit{display:none!important}'; document.head.append(s); }));
await pg.goto(new URL('../index.html?still=1&dpr=1' + (still ? '' : '&off=ao'), import.meta.url).href, { waitUntil: 'commit' }); await pg.waitForFunction('window.__steam && __steam.parts.Crankshaft', null, { timeout: 300000 });
await pg.waitForTimeout(500);
const shot = async (path, view, sec, preset) => { await pg.evaluate(([v, s, p]) => { if (p) __steam.applyPreset(p); __steam.snap(v, s); }, [view, sec, preset]); await pg.screenshot({ path, type: 'jpeg', quality: 86, timeout: 120000 }); };
if (still) await shot(at('../preview/web.jpg'), 'hero', .4);
else {
  mkdirSync(dir, { recursive: true });
  // 每段 [视角, 灯光, 帧数]；48 转每分钟，一圈 1.25 秒，每帧走 1/12 圈
  let i = 0; for (const [v, p, n] of [['hero', 'dusk', 12], ['fly', 'dusk', 8], ['cyl', 'gallery', 8], ['boiler', 'gas', 6]]) for (let k = 0; k < n; k++) { const f = join(dir, 'f' + String(i++).padStart(3, '0') + '.jpg'); if (!existsSync(f)) await shot(f, v, 1.25 / 12, p); }
}
await b.close();
