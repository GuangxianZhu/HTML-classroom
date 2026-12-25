// 预览图：用打包好的网页按默认机位截图，存成 ../blender/out/view_*.jpg
// 用法：先 node build.mjs，再 node snapshot.mjs [P1 P2 ... family]
// 需要 playwright（npm i playwright && npx playwright install chromium）；没装在本目录时用 PLAYWRIGHT 指定它的路径
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const want = process.argv.slice(2);
const jobs = [];
for (const p of ['P1', 'P2', 'P3', 'P4', 'P5']) {
  if (want.length && !want.includes(p)) continue;
  jobs.push([`view_${p}`, { pump: p, view: 'home' }, 1000, 620], [`view_${p}_cut`, { pump: p, view: 'long', cut: 'long' }, 1000, 620]);
}
if (!want.length || want.includes('family')) jobs.push(['view_family', { pump: 'all', fov: 18 }, 1400, 560]);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 620 } });
page.setDefaultTimeout(280000);
let bad = 0;
page.on('pageerror', (e) => { bad++; console.log('有报错', e.message); });
await page.route(/^https?:/, (r) => r.abort());                                   // 字体不用等
await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });       // 只在要截图时画
await page.goto(new URL('../index.html', import.meta.url).href, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__ready, null, { polling: 200 });
await page.evaluate(() => { const c = document.getElementById('c'); document.body.appendChild(c); c.style.cssText = 'position:fixed;left:0;top:0;z-index:99'; });
for (const [name, view, w, h] of jobs) {
  const url = await page.evaluate(([v, w, h]) => {
    const s = window.__stage, c = s.canvas, R = s.renderer.render;
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    s.resize(); s.setFlows([]); s.applyView(v, true);
    s.renderer.render = () => {};
    for (let i = 0; i < 6; i++) { s.settle(); s.frame(.05); }
    s.renderer.render = R;
    s.renderer.shadowMap.needsUpdate = true; s.renderer.render(s.scene, s.camera);
    const o = document.createElement('canvas'); o.width = w; o.height = h;
    const g = o.getContext('2d'), gr = g.createRadialGradient(w * .46, h * .42, 0, w * .46, h * .42, w * .7);
    gr.addColorStop(0, '#13284a'); gr.addColorStop(1, '#08111f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.drawImage(c, 0, 0, w, h);
    return o.toDataURL('image/jpeg', .87);
  }, [view, w, h]);
  fs.writeFileSync(new URL(`../blender/out/${name}.jpg`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
  console.log(name);
}
await browser.close();
process.exit(bad ? 1 : 0);
