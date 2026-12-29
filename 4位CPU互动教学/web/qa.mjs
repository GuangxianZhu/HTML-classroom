// 真点一遍前 15 课：node qa.mjs 输出目录 phone|pc。每课按 PLAY 点按钮，查动手清单能不能全部打勾、有没有报错和横向溢出，并逐课截图。
// 不在本目录装 playwright 时用 PLAYWRIGHT 指过去，浏览器路径用 CHROME。
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core');
const [, , out = 'shots', dev = 'phone'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const x = (k, n) => Array(n).fill(k);
export const PLAY = {
  wire: ['a', 'a'], bits: ['b0', 'b1', 'b1', 'v=15'], gate: ['a', 'b', 'a', 'b', 'a'], half: ['b'],
  add: [...x('next', 4), 'a2', 'a3', ...x('next', 4)], sub: x('b+', 4), mux: ['s', 's=0'], clock: ['clk', 'we', 'clk', 'x+'],
  addr: ['A0', 'B1'], hand: ['pre0', 'clk', 'pre1', 'clk', 'pre2', 'clk'], instr: ['r2', 'i15'],
  ld: [...x('next', 5), 'c1', ...x('next', 5)], addi: [...x('next', 5), 'c1', ...x('next', 5), 'c2', ...x('next', 5)],
  disp: [...x('next', 5), 'c1', ...x('next', 5)], pc: x('next', 25),
};
const b = await chromium.launch({ executablePath: process.env.CHROME });
const pg = await b.newPage(dev === 'phone' ? { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true } : { viewport: { width: 1360, height: 850 } });
const bad = [];
pg.on('pageerror', (e) => bad.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
await pg.emulateMedia({ reducedMotion: 'reduce' });
await pg.goto(new URL('../index.html', import.meta.url).href);
const n = await pg.evaluate(() => CPU4.COURSE.length);
for (let i = 0; i < n; i++) {
  await pg.evaluate((k) => { CPU4.showChapter(k); scrollTo(0, 0); }, i);
  const { key, part } = await pg.evaluate((k) => ({ key: CPU4.COURSE[k].lesson.key, part: CPU4.COURSE[k].part }), i);
  const id = `${dev}-${String(i + 1).padStart(2, '0')}-${key}`;
  if (part < 2) {
    await pg.screenshot({ path: `${out}/${id}-0.png` });
    let j = 0;
    for (const k of PLAY[key]) {
      await pg.locator(`#stage [data-k="${k}"]`).first().click(); j++;
      if (part === 1 && key !== 'pc' && j <= 5) await pg.locator('#stage').screenshot({ path: `${out}/${id}-s${j}.png` });
      if (key === 'pc' && j % 5 === 0) await pg.locator('#stage').screenshot({ path: `${out}/${id}-s${j / 5}.png` });
    }
    const left = await pg.locator('#tries li:not(.ok)').allTextContents();
    if (left.length) bad.push(`${key} 清单没打勾：${left.join('；')}`);
  } else await pg.locator('#bStep').click();
  await pg.screenshot({ path: `${out}/${id}-end.png`, fullPage: true });
  const w = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (w > 0) bad.push(`${key} 横向溢出 ${w}px`);
}
// 从第一课一路点“下一课”到底
await pg.evaluate(() => CPU4.showChapter(0));
for (let i = 1; i < n; i++) await pg.locator('#goNext').click();
if (await pg.evaluate(() => CPU4.S.chapter) !== n - 1) bad.push('“下一课”没走到最后');
await b.close();
console.log(bad.length ? bad.join('\n') : `${dev}：${n} 课都点过，清单全打勾，没有报错和横向溢出`);
process.exit(bad.length ? 1 : 0);
