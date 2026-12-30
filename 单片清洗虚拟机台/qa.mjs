// 截图 + 真点一遍。用法：PLAYWRIGHT=…/playwright-core CHROME=浏览器路径 node qa.mjs [截图输出文件夹]
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core'), out = process.argv[2], url = pathToFileURL(fileURLToPath(new URL('index.html', import.meta.url))).href;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }); let bad = 0; const ok = (c, s) => { console.log(c ? '✓' : '✗', s); if (!c) bad++; };
await Promise.all([['phone', 390, 780], ['pc', 1280, 800]].map(async ([name, w, h]) => {      // 手机和电脑两种宽度同时跑
  const pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'pc' ? 1 : 2 }), err = []; pg.setDefaultTimeout(8000); pg.on('pageerror', (e) => err.push(e.message)); pg.on('console', (m) => m.type() === 'error' && err.push(m.text()));
  const shot = (n, o = {}) => out && pg.screenshot({ path: `${out}/${name}-${n}.png`, timeout: 30000, ...o }), wide = () => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  for (const c of ['1', '2', '3', '4']) { await pg.goto(`${url}?still=1#${c}`); await pg.reload(); ok(await wide(), `${name} 第 ${c} 章没有左右溢出`); ok(!(await pg.evaluate(() => document.body.innerText)).match(/\{\{|undefined|NaN/), `${name} 第 ${c} 章没有没填上的数`); await shot('c' + c, { fullPage: true }); }
  if (out) { await pg.goto(`${url}?still=1#2`); await pg.reload(); for (const [k, t, z] of [['sc1', 25, 0], ['rinse1head', 41, 1], ['change', 43.4, 1], ['dhf', 75, 0], ['ipa', 114, 0], ['dry', 129, 0]]) { await pg.evaluate(([t, z]) => __spm.snap(t, 3, z), [t, z]); await shot('t-' + k); } }
  // 真点一遍
  await pg.goto(`${url}#2`); await pg.reload(); const E = (f, x) => pg.evaluate(f, x), clock = () => E(() => parseFloat(document.querySelector('#clock').textContent)), wait = (ms) => pg.waitForTimeout(ms);
  await wait(200); const c0 = await clock(); await pg.click('#play'); await wait(1200); ok(await clock() > c0 + 2, `${name} 播放会走`); await pg.click('#play'); await wait(100); const c1 = await clock(); await wait(400); ok(await clock() === c1, `${name} 暂停会停`);
  await pg.click('#next'); await wait(100); ok((await E(() => document.querySelector('#card h2').textContent)) !== '', `${name} 下一步有字`);
  await pg.locator('#chips button', { hasText: '水洗 1 头段' }).click(); await wait(150); ok((await E(() => document.querySelector('#card h2').textContent)) === '水洗 1 头段', `${name} 点步骤能跳过去`);
  await pg.locator('#lanes').scrollIntoViewIfNeeded(); const r = await pg.locator('#lanes').boundingBox(); await pg.mouse.move(r.x + r.width * .8, r.y + 60); await pg.mouse.down(); await pg.mouse.up(); await wait(100); ok(await clock() > 110, `${name} 时序图能拖`);
  await E(() => { const e = document.querySelector('#r-sec'); e.value = 0; e.dispatchEvent(new Event('input')); }); await wait(150); ok(!(await E(() => __spm.checks['REQ-004'].ok || __spm.checks['REQ-003'].ok)) && await E(() => !document.querySelector('#edited').hidden), `${name} 头段调成 0 秒会标红`); if (out) await pg.locator('#c2 .try').screenshot({ path: `${out}/${name}-try.png` });
  await pg.click('#tabs a:nth-child(3)'); await wait(150); ok((await E(() => document.querySelector('#score').textContent)).includes('没做到'), `${name} 要求表跟着变红`); await pg.click('#reset'); await wait(150); ok((await E(() => document.querySelector('#score').textContent)).includes('全部做到'), `${name} 能恢复原样`);
  // 第 4 章
  await pg.click('#tabs a:nth-child(4)'); await wait(200); const ac = () => E(() => parseFloat(document.querySelector('#a-clock').textContent)), txt = (q) => E((q) => document.querySelector(q).textContent, q);
  ok((await txt('#a-match')).includes('都和预期一致'), `${name} 场景表全部符合预期`); await pg.click('#a-play'); await wait(900); ok(await ac() > 2.2, `${name} 第 4 章播放会走`); await pg.click('#a-play');
  await pg.locator('#a-chips button', { hasText: '阀卡住，程序又不看到位' }).click(); await wait(200); ok((await txt('#a-sum')).includes('标红 3 条') && (await txt('#a-play')).includes('暂停'), `${name} 点场景会换、会播`);
  await pg.locator('#a-judge .jump').first().click(); await wait(150); ok(Math.abs(await ac() - 3.8) < .1, `${name} 点秒数能跳过去`); await pg.selectOption('#a-opts select[data-k=order]', 'gate'); await wait(150); ok((await txt('#a-sum')).includes('没有标红') && (await txt('#a-see')).includes('TST-002'), `${name} 改时序马上重算`);
  await pg.selectOption('#a-fault', 'none'); await E(() => { const e = document.querySelector('#a-head'); e.value = 0; e.dispatchEvent(new Event('input')); }); await wait(150); ok((await txt('#a-sum')).includes('标红 2 条'), `${name} 头段调成 0 秒会标红`);
  await pg.click('#a-next'); await wait(120); const k0 = await ac(); await pg.click('#a-next'); await wait(120); ok(await ac() > k0, `${name} 能一件一件往下看`); await pg.locator('#a-lanes').scrollIntoViewIfNeeded(); const q = await pg.locator('#a-lanes').boundingBox(); await pg.mouse.click(q.x + q.width * .9, q.y + 60); await wait(100); ok(await ac() > 6, `${name} 第 4 章时序图能拖`);
  await pg.locator('#a-all a', { hasText: '酸环卡住' }).click(); await wait(200); ok((await txt('#a-see')).includes('TST-016'), `${name} 从表里能打开场景`);
  await pg.click('#tabs a:nth-child(3)'); await wait(100); ok(!(await txt('#reqs')).includes('没有场景能证明'), `${name} 要求表连上了故障场景`);
  await pg.click('#filter button:nth-child(3)'); ok(await E(() => document.querySelectorAll('.req').length) < 27, `${name} 能按类筛选`); ok(!err.length, `${name} 没有报错 ${err.join('；')}`); await pg.close();
}));
await b.close(); process.exit(bad ? 1 : 0);
