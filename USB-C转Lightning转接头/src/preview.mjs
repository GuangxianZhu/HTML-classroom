// 出首页动图：node src/preview.mjs frames 目录 [第几份 共几份]（可以同时开几份，已有的帧跳过），再 node src/preview.mjs webp 目录
// 要 ffmpeg；playwright 用环境变量 PLAYWRIGHT 指过去
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [mode, dir, part = 0, of = 1] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
if (mode === 'webp') { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '4', '-i', join(dir, 'f%03d.jpg'), '-c:v', 'libwebp_anim', '-q:v', '66', '-compression_level', '6', '-loop', '0', at('../../docs/previews/usbc-lightning.webp')]); process.exit(); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 440, height: 330 } });
await pg.addInitScript(() => { window.__hold = true; addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#side,#dock,#hint{display:none!important}body{grid-template:"stage" 1fr / 1fr!important}'; document.head.append(s); }); });
await pg.goto(new URL('../index.html', import.meta.url).href, { waitUntil: 'commit' }); await pg.waitForFunction('window.__demo', null, { timeout: 90000 });
const ease = (x) => x * x * (3 - 2 * x), F = [];
for (let i = 0; i < 16; i++) F.push(['open', ease(Math.min(1, i / 12))]);
for (let i = 0; i < 22; i++) F.push(['power', 1.4 + i * .98]);
let now = 'open';
for (const [i, [m, v]] of F.entries()) {
  const out = join(dir, 'f' + String(i).padStart(3, '0') + '.jpg'); if (i % of !== +part || existsSync(out)) continue;
  await pg.evaluate(([m, v, sw]) => { const d = __demo; if (sw) { d.setMode('power'); d.setCase(0, false); } if (m === 'open') d.setE(v); else d.seek(v); for (let k = 0; k < (sw ? 60 : 14); k++) { if (m === 'power') d.seek(v); d.update(.05); } d.render(); }, [m, v, m !== now]);
  now = m; await pg.screenshot({ path: out, type: 'jpeg', quality: 88 });
}
await b.close();
