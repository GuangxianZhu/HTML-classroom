// 舞台课截图：node qa.mjs 输出目录 pc|phone [flat|-] [只截哪几张，如 1a,3b]。每段停在几个时刻各截一张，顺便查报错和横向溢出。
// 不在本目录装 playwright 时用 PLAYWRIGHT 指过去，浏览器路径用 CHROME。
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core');
const [, , out = 'shots', dev = 'pc', flat = '', only = ''] = process.argv; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage(dev === 'phone' ? { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1360, height: 850 } });
const bad = []; pg.on('pageerror', (e) => bad.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_/.test(m.text())) bad.push(m.text()); });
await pg.route(/^https?:/, (r) => r.abort()); await pg.goto(new URL(`../lessons/k12.html?still=1${flat === 'flat' ? '&flat=1' : ''}`, import.meta.url).href, { waitUntil: 'load' }); await pg.waitForFunction('window.__lab', null, { timeout: 60000 });
const shot = async (sec, name, f) => {
  if (only && !only.split(',').includes(name)) return;
  await pg.evaluate((id) => { const e = document.getElementById(id), top = innerWidth <= 960 ? document.getElementById('stagebox').offsetHeight + 12 : 20; scrollTo(0, e.getBoundingClientRect().top + scrollY - top); }, sec); await pg.waitForTimeout(250);
  await pg.evaluate(f); await pg.waitForTimeout(120); await pg.screenshot({ path: `${out}/${dev}-${name}.png` });
  const w = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) bad.push(`${name} 横向溢出 ${w}px`);
};
await shot('b1', '1a', '__lab.lab.show(__lab.look), __lab.lab.seek(1.2)');
await shot('b1', '1c', '__lab.lab.show(__lab.look), __lab.lab.seek(-0.9)');
await shot('b1', '1b', '__lab.lab.seek(9)');
await shot('b2', '2a', '__lab.lab.show(__lab.why), __lab.lab.seek(6.2)');
await shot('b2', '2b', '__lab.lab.seek(99)');
await shot('b3', '3a', '(()=>{const L=__lab,R=L.run3(25,"wet");const s=L.wallScene(R);L.lab.show(s);L.lab.seek(R.stop.t+.1)})()');
await shot('b3', '3b', '(()=>{const L=__lab,R=L.run3(20,"wet");const s=L.wallScene(R);L.lab.show(s);L.lab.seek(99)})()');
await shot('b3', '3c', '(()=>{const L=__lab,R=L.run3(10,"ice");const s=L.wallScene(R);L.lab.show(s);L.lab.seek(6)})()');
await shot('b3', '3d', '(()=>{const L=__lab,R=L.run3(25,"dry");const s=L.wallScene(R);L.lab.show(s);L.lab.seek(2.4)})()');
await shot('b4', '4a', '__lab.lab.show(__lab.drive0)');
await shot('b4', '4b', '(()=>{const L=__lab,R=L.go({v:20,react:.6,brake:12000,lead:1.5});L.lab.show(L.drive(R));L.lab.seek(1.5)})()');
await shot('b5', '5a', '__lab.lab.seek(99), document.getElementById("abc").click()');
await shot('b6', '6a', '__lab.put(40)');
await shot('b6', '6b', '__lab.put(__lab.q.ans), document.getElementById("go6").click(), __lab.lab.seek(99)');
await b.close(); console.log(bad.length ? bad.join('\n') : `${dev}：没有报错，没有横向溢出`); process.exit(bad.length ? 1 : 0);
