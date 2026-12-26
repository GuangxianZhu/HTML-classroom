// 真点一遍：node qa_play.mjs [k12|calm]。k12 = 舞台课从头玩到尾（用平面画法跑，快，也顺便查了没有三维时能不能玩；要用三维跑加 GL=1）；calm = 系统开着“减少动画”时，以前会卡住的几课能不能过关。
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core'), what = process.argv[2] || 'k12';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), bad = [], say = [];
const open = async (n, o = {}) => { const p = await b.newPage({ viewport: { width: 360, height: 640 }, ...o }); p.on('pageerror', (e) => bad.push(`${n} ${e.message}`)); await p.goto(process.env.PAGE || new URL(`../lessons/${n}.html${n === 'k12' && !process.env.GL ? '?flat=1' : ''}`, import.meta.url).href, { waitUntil: 'load' }); return p; };
const ok = (n, c, d = '') => { say.push(`${c ? 'ok  ' : 'FAIL'} ${n} ${d}`); if (!c) bad.push(n); };
if (what === 'k12') {
  const p = await open('k12', { reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' }), tx = (id) => p.evaluate((i) => document.getElementById(i).textContent, id); await p.waitForFunction('window.__lab', null, { timeout: 60000 });
  const to = (id) => p.evaluate((i) => { const e = document.getElementById(i), h = innerWidth <= 960 ? document.getElementById('stagebox').offsetHeight + 8 : 10; scrollTo(0, e.getBoundingClientRect().top + scrollY - h); }, id).then(() => p.waitForFunction((i) => document.getElementById(i).classList.contains('now'), id));
  const jump = () => p.evaluate(() => __lab.lab.seek(1e9));
  await to('b3');
  for (const [r, v] of [['dry', 25], ['wet', 20], ['ice', 10]]) { await p.evaluate(([a, c]) => { document.querySelector(`#road3 [data-v=${a}]`).click(); const s = document.getElementById('s3'); s.value = c; s.dispatchEvent(new Event('input')); document.getElementById('go3').click(); }, [r, v]); await p.waitForTimeout(400); await jump(); await p.waitForTimeout(100); }
  ok('第一关三种路都找到', (await tx('say3')).includes('三种路都找到了'), await tx('chips3'));
  await to('b4'); await p.evaluate(() => document.getElementById('go4').click()); await p.waitForFunction(() => __lab.lab.f.view.ball, null, { timeout: 60000 });
  await p.evaluate(() => { const e = document.getElementById('pedal'), r = e.getBoundingClientRect(); e.setPointerCapture = () => {}; e.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + 20, clientY: r.bottom - 5, pointerId: 1, bubbles: true })); });
  await p.waitForFunction(() => /你反应用了/.test(document.getElementById('say4').textContent), null, { timeout: 60000 }); ok('第二关自己踩停', true, await tx('say4'));
  const db = +(await p.evaluate(() => document.querySelectorAll('#k4 b')[2].textContent)); ok('踩到底的刹车距离是 25 米', Math.abs(db - 25) < .2, `${db}`);
  await to('b6'); for (let i = 0; i < 4; i++) { await p.evaluate(() => { __lab.put(__lab.q.ans + (__lab.q.kind === 'speed' ? (__lab.q.ans > 5 ? -5 : 5) : 6)); document.getElementById('go6').click(); }); await p.waitForTimeout(150); await jump(); const w = await tx('say6'); await p.evaluate(() => { __lab.put(__lab.q.ans); document.getElementById('go6').click(); }); await p.waitForTimeout(150); await jump(); const g = await tx('say6'); ok(`练习 ${i + 1}：错的判错，对的判对`, /改一改/.test(w) && /停准了/.test(g), g); if (i < 3) await p.evaluate(() => document.getElementById('next6').click()); }
  ok('做完存了进度', await p.evaluate(() => JSON.parse(localStorage.getItem('mech-course-v1')).k12.done));
  await p.evaluate(() => { document.getElementById('go1').click(); }); await p.waitForTimeout(1500); const t = await p.evaluate(() => __lab.lab.t); ok('时间轴在走', t > -1.1, t.toFixed(2)); await p.evaluate(() => __lab.lab.seek(1)); const x1 = await p.evaluate(() => __lab.lab.f && __lab.look.frame(1).view.cars[1].s.x); ok('倒回第 1 秒，蓝车在 17.5 米', Math.abs(x1 - 17.5) < .02, x1.toFixed(3));
} else {
  await Promise.all([['k13', '#go1'], ['k14', '#pick1 button'], ['k32', '#pick1 button'], ['k31', '#go1']].map(async ([n, sel]) => {
    const p = await open(n, { reducedMotion: 'reduce' }); await p.click('#b1 .guess .btn').catch(() => {}); const go1 = p.locator('#b1 .go'); if (await go1.isVisible()) await go1.click();
    const k = await p.locator(`#b2 ${sel}`).count(); for (let i = 0; i < k; i++) { await p.locator(`#b2 ${sel}`).nth(i).click(); await p.waitForTimeout(k > 1 ? 7500 : 11500); }
    ok(`${n} 开着“减少动画”也能过第 2 步`, await p.locator('#b2 .go').isVisible());
  }));
}
console.log(say.join('\n')); if (bad.length) console.log('问题：' + bad.join(' | ')); await b.close(); process.exit(bad.length ? 1 : 0);
