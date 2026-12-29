// 抽屉自检：在仓库根目录跑 node 手机抽屉/check.mjs [演示文件夹 …]，不写就查全部。只查界面，不画三维（云主机没显卡也快）
// playwright 不在仓库里：PLAYWRIGHT 指向它的安装位置，浏览器路径可以用 CHROME
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), root = fileURLToPath(new URL('../', import.meta.url));
export const PAGES = ['EUV光刻机拆解#1', '数控机床原理#1', '安检机#1', '梁怎么放到柱子上#1-1', 'H200显卡拆解', 'USB-C转Lightning转接头', 'HBM芯片制造', '半导体湿法设备的泵', '软件定义汽车', '踏板摩托车动力系统', '车钻铣三合一机床', '汽车模拟器', '现代建筑工地', '立体车库原理', '蒸汽机'];
const want = process.argv.slice(2), list = want.length ? PAGES.filter((p) => want.includes(p.split('#')[0])) : PAGES;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] }); let bad = 0;
for (const it of list) {
  const [d, h] = it.split('#'), pg = await b.newPage({ viewport: { width: 430, height: 739 } }), err = []; pg.setDefaultTimeout(40000); pg.on('pageerror', (e) => err.push('报错 ' + e.message.slice(0, 120)));
  await pg.addInitScript(() => { for (const G of [WebGL2RenderingContext, WebGLRenderingContext]) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[k]) G.prototype[k] = () => {}; const r = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => r(f), 60); Object.defineProperty(window, 'devicePixelRatio', { get: () => .2 }); });
  const E = (f, a) => pg.evaluate(f, a), ok = (c, s) => { if (!c) err.push(s); }, wait = () => pg.waitForTimeout(420), is = async (k) => { for (let i = 0; i < 40; i++) { if (await E(() => __sheet.on ? __sheet.at : 'off') === k) { await wait(); return true; } await pg.waitForTimeout(250); } return false; };   // 云主机慢，等到有反应为止，最多 10 秒
  try {
    await pg.goto(pathToFileURL(root + d + '/index.html').href + (h ? '#' + h : '')); await pg.waitForFunction('window.__sheet && window.__sheet.on'); await pg.waitForTimeout(1500); await E(() => __sheet.set('mid')); await wait();
    const big = () => E(() => Math.max(...[...document.querySelectorAll('canvas')].filter((c) => !c.closest('.ps-grab')).map((c) => { const r = c.getBoundingClientRect(); return r.width > 420 ? r.height : 0; })));
    const drag = async (dy) => { const r = await pg.locator('.ps-grab').boundingBox(), x = r.x + r.width / 2, y = r.y + 14; await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x, y + dy / 2); await pg.waitForTimeout(300); await pg.mouse.move(x, y + dy); await pg.waitForTimeout(300); await pg.mouse.move(x, y + dy + 1); await pg.mouse.up(); await wait(); }, at = () => E(() => __sheet.at);
    const m = await big(), H = await E(() => __sheet.h); await drag(H); ok(await is('low'), '往下拖没收起，停在 ' + await at()); const l = await big(); ok(l > m + 60, `收起后画面没变大 ${m} → ${l}`);
    await pg.click('.ps-l'); await wait(); ok(await is('mid'), '点标题没展开'); ok(Math.abs(await big() - m) < 30, `展开后画面没回去 ${m} → ${await big()}`);
    await drag(-600); ok(await is('high'), '往上拖没铺满，停在 ' + await at()); await pg.click('.ps-r'); await wait(); ok(await is('mid'), '回到模型没反应'); await pg.click('.ps-l'); await wait(); ok(await is('high'), '展开全文没反应'); await pg.click('.ps-r'); await is('mid'); await pg.click('.ps-r'); await wait(); ok(await is('low'), '只看模型没反应');
    ok(await E(() => document.documentElement.scrollWidth <= innerWidth), '左右溢出'); ok(await E(() => document.documentElement.scrollHeight <= innerHeight + 1), '整页还能上下滚');
    await pg.setViewportSize({ width: 1280, height: 720 }); await wait(); ok(await is('off') && await E(() => !document.querySelector('.ps-grab').getClientRects().length), '电脑宽度还留着抽屉'); await pg.setViewportSize({ width: 430, height: 739 }); await wait(); ok(await is('low'), '变回竖屏没换布局');
    console.log(err.length ? '✗' : '✓', d, `画面 ${m} → ${l}`, err.join('；'));
  } catch (e) { err.push(e.message.slice(0, 160)); console.log('✗', d, err.join('；')); }
  if (err.length) bad++; await pg.close();
}
await b.close(); process.exit(bad ? 1 : 0);
