// 截图和首页动图：preview/web_*.jpg、docs/previews/harmonic.webp。依赖 playwright 和 ffmpeg；没显卡也能录，就是慢
//   node preview.mjs stills | anim     （playwright 装在别处时用环境变量 PLAYWRIGHT 指过去）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), at = (p) => fileURLToPath(new URL(p, import.meta.url));
const anim = process.argv[2] === 'anim', W = anim ? 720 : 1200, H = anim ? 450 : 700;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: W, height: H } });
await pg.goto(new URL('../index.html?still=1', import.meta.url).href);
await pg.waitForFunction('window.__ready');
await pg.addStyleTag({ content: `.bench{height:${H}px!important;min-height:0!important}` });
await pg.evaluate(() => {
  window.grab = () => {                          // 三维画布是透明底，补上页面的深色渐变
    const s = document.querySelector('#gl'), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = s.width; c.height = s.height;
    const r = g.createRadialGradient(c.width / 2, c.height * .4, 0, c.width / 2, c.height * .4, c.width * .7);
    r.addColorStop(0, '#46515E'); r.addColorStop(.62, '#20272F'); r.addColorStop(1, '#14191F');
    g.fillStyle = r; g.fillRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0);
    return c.toDataURL('image/jpeg', .9).split(',')[1];
  };
});
const save = async (f, js) => { writeFileSync(f, Buffer.from(await pg.evaluate(`(()=>{${js};return grab()})()`), 'base64')); console.log(f); };
if (!anim) {
  mkdirSync(at('../preview'), { recursive: true });
  for (const v of ['teeth', 'explode', 'cut', 'zoom']) await save(at(`../preview/web_${v}.jpg`), `__hd.go('${v}');__hd.set(.06);__hd.run(0)`);
} else {
  const FPS = 8, tmp = mkdtempSync(join(tmpdir(), 'hd-')), story = { 0: "__hd.go('trio')", 10: "__hd.go('teeth',false)", 26: "__hd.go('zoom',false)", 50: "__hd.go('trio',false)" };
  for (let i = 0; i < 62; i++) await save(join(tmp, `f${String(i).padStart(3, '0')}.jpg`), `${story[i] || ''};__hd.set(${i / 62 * 1.5});__hd.run(${1 / FPS})`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', join(tmp, 'f%03d.jpg'), '-vf', 'scale=440:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-q:v', '70', '-compression_level', '6', '-loop', '0', at('../../docs/previews/harmonic.webp')]);
  rmSync(tmp, { recursive: true });
}
await b.close();
