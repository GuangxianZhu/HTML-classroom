// 第 2 批舞台课真点一遍：node qa_labplay.mjs [k23,k24,…]。默认平面画法（快，顺便查没有三维时能不能玩），GL=1 用三维，CALM=1 开着“减少动画”。环境变量同 qa.mjs。
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core'), which = (process.argv[2] || 'k23,k24,k25,k26,k32,k33').split(',');
const start = () => chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), bad = [], log = [];
const play = async (n) => {
  const b = await start(); try { await run(b, n); } catch (e) { bad.push(`${n} ${e.message.split('\n')[0]}`); } finally { await b.close(); }
};
const run = async (b, n) => {
  const p = await b.newPage({ viewport: { width: 360, height: 640 }, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' }); p.on('pageerror', (e) => { bad.push(`${n} ${e.message}`); }); const ok = (s, c, d = '') => { log.push(`${c ? 'ok  ' : 'FAIL'} ${n} ${s} ${d}`); if (!c) bad.push(`${n} ${s}`); };
  await p.route(/^https?:/, (r) => r.abort()); await p.goto(new URL(`../lessons/${n}.html${process.env.GL ? '' : '?flat=1'}`, import.meta.url).href, { waitUntil: 'load' }); await p.waitForFunction('window.__lab', null, { timeout: 60000 });
  const tx = (id) => p.evaluate((i) => document.getElementById(i).textContent, id), click = (s) => p.evaluate((q) => { const e = document.querySelector(q); if (!e || e.disabled || e.hidden) throw Error(`按不了 ${q}`); e.click(); }, s), jump = async () => { await p.evaluate(() => __lab.lab.seek(1e9)); await p.waitForTimeout(40); }, set = (id, v) => p.evaluate(([i, x]) => { const e = document.getElementById(i); e.value = x; e.dispatchEvent(new Event('input')); }, [id, v]);
  const to = async (id) => { await p.evaluate((i) => { scrollTo(0, document.getElementById(i).getBoundingClientRect().top + scrollY - document.getElementById('stagebox').offsetHeight - 8); }, id); await p.waitForFunction((i) => document.getElementById(i).classList.contains('now'), id, { timeout: 8000 }); };
  await to('b1'); await click('#go1'); const t0 = await p.evaluate(() => __lab.lab.t); await p.waitForTimeout(1300); ok('按了播放，时间在走', (await p.evaluate(() => __lab.lab.t)) > t0); await jump(); await to('b2'); await click('#go2'); await jump();
  if (n === 'k23') {
    await to('b3'); await set('s3', 90); await click('#go3'); await jump(); ok('在靶子正上方松手会飞过', /飞过了 60 米/.test(await tx('say3'))); await set('s3', 30); await click('#go3'); await jump(); ok('第 30 米松手正中', /正中/.test(await tx('say3')));
    await to('b4'); await click('#go4'); await p.waitForFunction(() => __lab.run4?.x >= 29, null, { timeout: 20000, polling: 5 }); await click('#drop4'); await p.waitForFunction(() => /第 30 米/.test(document.getElementById('say4').textContent), null, { timeout: 20000 }); ok('自己按松手', true, await tx('say4'));
  } else if (n === 'k24') {
    await to('b3'); for (const [i, g] of [15, 35, 50].entries()) { await set('s3', (g + 30) % 60); await click('#go3'); await jump(); const w = await tx('say3'); await set('s3', g); await click('#go3'); await jump(); ok(`绿圈 ${i + 1}`, /差 \d+ 米/.test(w) && /进去了/.test(await tx('say3'))); if (i < 2) await click('#go3'); } await to('b4'); await click('#go4'); await jump();
  } else if (n === 'k25') {
    await to('b3'); for (const [r, v] of [['dry', 30], ['dry', 25], ['wet', 20], ['ice', 10]]) { await click(`#road3 [data-v=${r}]`); await set('s3', v); await click('#go3'); await jump(); if (v === 30) ok('干路每秒 30 米冲出去', /前轮抓不住/.test(await tx('say3'))); } ok('三种路都找到', /三种路都找到/.test(await tx('say3')));
    await to('b4'); const drive = async (goal) => { await click('#go4'); await p.evaluate(() => { const e = document.getElementById('pedal'); e.setPointerCapture = () => {}; e.dispatchEvent(new PointerEvent('pointerdown', { clientX: 9, clientY: 9, pointerId: 1, bubbles: true })); }); await p.waitForFunction((g) => !__lab.run4 || __lab.run4.s.v >= g, goal, { timeout: 30000, polling: 30 }); await p.evaluate(() => document.getElementById('pedal').dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }))); await p.waitForFunction(() => !__lab.run4, null, { timeout: 60000 }); return tx('say4'); };
    const a = await drive(17); ok('踩到每秒 17 米左右松开，过得去', /过去了|漂亮/.test(a), a); const c = await drive(24); ok('一直踩会抓不住', /抓不住/.test(c), c);
  } else if (n === 'k26') {
    await to('b3'); for (const v of [6, 8, 9, 12]) { await set('s3', v); await click('#go3'); await jump(); } ok('四种结局', /四种结局都齐了/.test(await tx('say3'))); await to('b4'); await p.waitForTimeout(700); await click('#go4'); await jump(); ok('关掉重力直直飞', /直直飞走/.test(await tx('say4'))); await click('#re4');
  } else if (n === 'k32') {
    await to('b3'); for (const m of [1000, 4000, 9000]) { await set('s3', m); await click('#go3'); await jump(); } ok('装货三档', /三个都撞出来/.test(await tx('say3'))); await to('b4'); await set('s4', 10); await click('#go4'); await jump(); const w = await tx('say4'); await set('s4', 15); await click('#go4'); await jump(); ok('迎面撞停在白线', /往左/.test(w) && /停在白线/.test(await tx('say4')), w);
  } else if (n === 'k33') {
    await to('b3'); await set('s3', 16); await click('#go3'); await jump(); const w = await tx('say3'); await set('s3', 10); await click('#go3'); await jump(); ok('太软压到底，0.1 秒正好', /压到底，人/.test(w) && /正好用满/.test(await tx('say3')), w); await to('b4'); for (const [v, k] of [[5, 20], [10, 10], [20, 5]]) { await click(`#v4 [data-v="${v}"]`); await set('s4', k); await click('#go4'); await jump(); } ok('三种车速都齐了', /三种车速都齐了/.test(await tx('say4')), await tx('chips4'));
  }
  await to('b5'); await click('#abc'); ok('显示字母', (await tx('abct')).length > 30); await to('b6');
  for (let i = 0; i < 4; i++) { await p.evaluate(() => { __lab.prac.put(__lab.prac.q.x0); document.getElementById('go6').click(); }); await jump(); const w = await tx('say6'); await p.evaluate(() => { __lab.prac.put(__lab.prac.q.ans); document.getElementById('go6').click(); }); await jump(); const g = await tx('say6'); ok(`练习 ${i + 1}：错的判错，对的判对`, /改一改/.test(w) && /^对了/.test(g), `${w} → ${g}`); if (i < 3) await click('#next6'); }
  ok('做完存了进度', await p.evaluate((k) => JSON.parse(localStorage.getItem('mech-course-v1'))[k].done, n)); await p.close();
};
// 一课一个浏览器，两课一起跑：几课挤在一个浏览器里，后台页面的动画会被拖慢，会误报
const next = async () => { while (which.length) await play(which.shift()); }; await Promise.all([next(), next()]);
console.log(log.join('\n')); if (bad.length) console.log('问题：' + bad.join(' | ')); process.exit(bad.length ? 1 : 0);
