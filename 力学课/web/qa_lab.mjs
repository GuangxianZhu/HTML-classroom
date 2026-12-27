// 舞台课截图：node qa_lab.mjs 输出目录 k23,k24 pc|phone [flat|-] [只截哪几张]。环境变量同 qa.mjs。W=1000 H=600 把窗口缩小（没显卡时三维快很多）。每张 = [段, 名字, 先在页面里跑一句]，顺便查报错和横向溢出。
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core');
const [, , out = 'shots', which = 'k23,k24,k25,k26,k32,k33', dev = 'pc', flat = '-', only = ''] = process.argv; fs.mkdirSync(out, { recursive: true });
const go = (id, t) => `document.getElementById('${id}').click(),__lab.lab.seek(${t})`, right = "__lab.prac.put(__lab.prac.q.ans),document.getElementById('go6').click(),__lab.lab.seek(1e9)";
const SHOTS = {
  k13: [['b1', '1a', go('go1', 2.3)], ['b2', '2a', go('go2', 99)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 99)], ['b4', '4a', go('go4', 2)], ['b5', '5a', '0'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k14: [['b1', '1a', go('go1', 2)], ['b2', '2a', go('go2', 12)], ['b3', '3a', '__lab.pick.splice(0,3,"ice","ice","sand"),__lab.ready3()'], ['b3', '3b', go('go3', 2.6)], ['b4', '4a', '0'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k15: [['b1', '1a', go('go1', 1)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 2.9)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 99)], ['b4', '4a', '0'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k16: [['b1', '1a', go('go1', 1)], ['b2', '2a', go('go2', 3.6)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 99)], ['b4', '4a', go('go4', 3)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k17: [['b1', '1a', go('go1', 2)], ['b2', '2a', go('go2', 1.6)], ['b3', '3a', '0'], ['b4', '4a', go('go4', 60)], ['b4', '4b', '__lab.lab.seek(1e9)'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k18: [['b1', '1a', go('go1', 5.6)], ['b2', '2a', go('go2', .6)], ['b3', '3a', '0'], ['b3', '3b', "document.querySelector('#m3 [data-v=m6]').click()"], ['b4', '4a', "document.querySelector('#p4 [data-v=moon]').click(),document.getElementById('go4').click(),__lab.lab.seek(1)"], ['b6', '6a', '0'], ['b6', '6b', right]],
  k19: [['b1', '1a', go('go1', 3)], ['b2', '2a', go('go2', 1)], ['b2', '2b', '__lab.lab.seek(4)'], ['b3', '3a', '0'], ['b3', '3b', go('go3', 2)], ['b4', '4a', '0'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k20: [['b1', '1a', go('go1', 3.3)], ['b2', '2a', go('go2', 2.2)], ['b2', '2b', '__lab.lab.seek(99)'], ['b3', '3a', '0'], ['b3', '3b', go('go3', 99)], ['b4', '4a', go('go4', 99)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k21: [['b1', '1a', go('go1', .2)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 2.6)], ['b2', '2b', '__lab.lab.seek(5)'], ['b3', '3a', go('go3', 99)], ['b4', '4a', "document.getElementById('s4').value=7000,document.getElementById('s4').dispatchEvent(new Event('input')),document.getElementById('go4').click(),__lab.lab.seek(1.6)"], ['b6', '6a', '0'], ['b6', '6b', right]],
  k22: [['b1', '1a', go('go1', 1.2)], ['b1', '1b', '__lab.lab.seek(6.5)'], ['b2', '2a', go('go2', 3.5)], ['b3', '3a', '0'], ['b3', '3b', "(e=>{e.value=10;e.dispatchEvent(new Event('input'))})(document.getElementById('s3')),document.getElementById('go3').click(),__lab.lab.seek(1.2)"], ['b4', '4a', '0'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k23: [['b1', '1a', go('go1', 2)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 2)], ['b3', '3a', '__lab.put3(60)'], ['b3', '3b', `${go('go3', 1.6)}`], ['b6', '6a', '0'], ['b6', '6b', right]],
  k24: [['b1', '1a', go('go1', 4)], ['b2', '2a', go('go2', 3)], ['b3', '3a', '__lab.put3(10)'], ['b3', '3b', go('go3', 1e9)], ['b4', '4a', go('go4', 3)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k25: [['b1', '1a', go('go1', 5)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 99)], ['b3', '3a', "__lab.run3(25,'wet'),__lab.lab.seek(5)"], ['b3', '3b', '__lab.lab.seek(99)'], ['b4', '4a', '0'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k26: [['b1', '1a', go('go1', 1000)], ['b1', '1b', '__lab.lab.seek(1e9)'], ['b2', '2a', go('go2', 1600)], ['b3', '3a', '__lab.run3(9),__lab.lab.seek(6000)'], ['b4', '4a', go('go4', 1e9)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k27: [['b1', '1a', go('go1', .8)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 3)], ['b2', '2b', '__lab.lab.seek(99)'], ['b3', '3a', '0'], ['b3', '3b', go('go3', 99)], ['b4', '4a', '0'], ['b4', '4b', "document.getElementById('s4').value=5,document.getElementById('s4').dispatchEvent(new Event('input')),document.getElementById('go4').click(),__lab.lab.seek(1.4)"], ['b6', '6a', '0'], ['b6', '6b', right]],
  k28: [['b1', '1a', go('go1', 4)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 99)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 1.2)], ['b4', '4a', go('go4', 2)], ['b4', '4b', '__lab.lab.seek(99)'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k29: [['b1', '1a', go('go1', 2.6)], ['b1', '1b', '__lab.lab.seek(99)'], ['b2', '2a', go('go2', 3)], ['b3', '3a', '0'], ['b3', '3b', "document.querySelector('#shape3 [data-v=c]').click(),document.getElementById('go3').click(),__lab.lab.seek(99)"], ['b4', '4a', '0'], ['b4', '4b', go('go4', 99)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k30: [['b1', '1a', go('go1', 3)], ['b1', '1b', '__lab.lab.seek(8.4)'], ['b2', '2a', go('go2', 3)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 4.6)], ['b4', '4a', go('go4', 2)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k31: [['b1', '1a', go('go1', 6)], ['b2', '2a', go('go2', 9.5)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 99)], ['b4', '4a', go('go4', 4)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k34: [['b1', '1a', go('go1', 3)], ['b2', '2a', go('go2', 7)], ['b3', '3a', "document.getElementById('s3').value=20,document.getElementById('s3').dispatchEvent(new Event('input'))"], ['b3', '3b', "document.getElementById('go3').click()"], ['b4', '4a', go('go4', 99)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k35: [['b1', '1a', go('go1', 12)], ['b1', '1b', '__lab.lab.seek(1e9)'], ['b2', '2a', go('go2', 99)], ['b3', '3a', '0'], ['b3', '3b', go('go3', 1e9)], ['b4', '4a', go('go4', 1e9)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k36: [['b1', '1a', go('go1', 1.15)], ['b1', '1b', '__lab.lab.seek(3.3)'], ['b2', '2a', go('go2', .02)], ['b2', '2b', '__lab.lab.seek(.75)'], ['b3', '3a', go('go3', .45)], ['b3', '3b', '__lab.lab.seek(99)'], ['b4', '4a', go('go4', 3)], ['b6', '6a', '0'], ['b6', '6b', right]],
  k32: [['b1', '1a', go('go1', -0.4)], ['b1', '1b', '__lab.lab.seek(.4)'], ['b2', '2a', go('go2', 0.012)], ['b3', '3a', '__lab.run3(4000),__lab.lab.seek(.5)'], ['b4', '4a', '__lab.run4(15),__lab.lab.seek(-.3)'], ['b4', '4b', '__lab.lab.seek(1)'], ['b6', '6a', '0'], ['b6', '6b', right]],
  k33: [['b1', '1a', go('go1', 0.112)], ['b1', '1b', '__lab.lab.seek(1e9)'], ['b2', '2a', go('go2', 2)], ['b3', '3a', '__lab.run3(10),__lab.lab.seek(.1)'], ['b3', '3b', '__lab.run3(16),__lab.lab.seek(1e9)'], ['b6', '6a', '0'], ['b6', '6b', right]],
};
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), bad = [];
for (const n of which.split(',')) {
  const pg = await b.newPage(dev === 'phone' ? { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: +(process.env.W || 1360), height: +(process.env.H || 850) } });
  await pg.route(/^https?:/, (r) => r.abort());                  // 网上的字体不等，页面自己有备用字体
  pg.on('pageerror', (e) => bad.push(`${n} ${e.message}`)); pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_/.test(m.text())) bad.push(`${n} ${m.text().slice(0, 300)}`); });
  await pg.goto(new URL(`../lessons/${n}.html?still=1${flat === 'flat' ? '&flat=1' : ''}`, import.meta.url).href, { waitUntil: 'load', timeout: 100000 }); await pg.waitForFunction('window.__lab', null, { timeout: 60000 }).catch(() => bad.push(`${n} 没起来`));
  for (const [sec, name, f] of SHOTS[n]) {
    if (only && !only.split(',').includes(name)) continue;
    await pg.evaluate((id) => { const e = document.getElementById(id), top = innerWidth <= 960 ? document.getElementById('stagebox').offsetHeight + 12 : 20; scrollTo(0, e.getBoundingClientRect().top + scrollY - top); }, sec); await pg.waitForTimeout(200);
    await pg.evaluate(f).catch((e) => bad.push(`${n} ${name} ${e.message.split('\n')[0]}`)); await pg.waitForTimeout(120); await pg.screenshot({ path: `${out}/${n}-${dev}${flat === 'flat' ? '-flat' : ''}-${name}.jpg`, type: 'jpeg', quality: 80 });
    const w = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) bad.push(`${n} ${name} 横向溢出 ${w}px`);
  }
  await pg.close();
}
await b.close(); console.log(bad.length ? [...new Set(bad)].join('\n') : `${which} ${dev}：没有报错，没有横向溢出`); process.exit(bad.length ? 1 : 0);
