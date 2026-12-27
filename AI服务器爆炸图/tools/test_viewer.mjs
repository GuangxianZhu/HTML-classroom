// 网页检查：node test_viewer.mjs [截图目录] [pc|phone] [只查哪几张，逗号分隔]
// 四个模式和对比六步逐个点一遍并截图，再核对带宽数字、剖开显隐、光点数量比、横向溢出、页面报错。
// playwright 不在本目录时用 PLAYWRIGHT 指过去；FULL=1 连阴影一起画（慢）；PAGE=网页 换成查别的文件（比如离线合集里的）。
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [out = '.build/shots', dev = 'pc', only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: dev === 'pc' ? { width: 1280, height: 720 } : { width: 390, height: 780 } }); pg.setDefaultTimeout(60000);
const bad = [];
pg.on('pageerror', e => bad.push('报错 ' + e.message));
pg.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|ERR_|Failed to load resource/.test(m.text())) bad.push('console ' + m.text().slice(0, 200)); });
await pg.route(/fonts\.g/, r => r.abort());
await pg.goto(new URL((process.env.PAGE || '../index.html') + '?still=1' + (process.env.FULL ? '' : '&lite=1'), import.meta.url).href);
await pg.waitForFunction('document.querySelector("#loading").hidden');
const tab = m => pg.evaluate(m => document.querySelector(`[data-mode="${m}"]`).click(), m);
// 软件渲染很慢：动画直接推到终点再截图
const settle = (run = 0) => pg.evaluate(run => { const C = __viewer.CMP; C.now.cool = C.s.cool; C.now.lay = C.s.lay; C.tick(.001); C.fit(true); for (let i = 0; i < run * 30; i++) C.tick(1 / 30); }, run);
const E = js => pg.evaluate(js);
const shots = {
  struct: async () => { await tab('struct'); }, principle: async () => { await tab('principle'); await E(`document.querySelectorAll('#steps li')[2].click()`); }, model: async () => { await tab('model'); },
};
for (let i = 1; i <= 6; i++) shots['cmp' + i] = async () => { await cmp(i); };
shots.cmp1side = async () => { await cmp(1); await E(`(()=>{const v=__viewer;v.st.moved=true;v.camera.position.set(-.45,.2,.42)})()`); };
shots.cmp3closed = async () => { await cmp(3); await E(`document.querySelector('[data-l]').click()`); await settle(); };
shots.cmp3gddr = async () => { await cmp(3); await E(`document.querySelector('[data-v=gddr]').click()`); await settle(); };
shots.cmp4hbm = async () => { await cmp(4); await E(`(()=>{const v=document.querySelector('#c-view');v.value='hbm';v.dispatchEvent(new Event('change'))})()`); await settle(); };
async function cmp(i) { await tab('compare'); await pg.waitForFunction('__viewer.CMP.ready'); await E(`document.querySelectorAll('#cstep button')[${i - 1}].click()`); await settle(i === 4 ? 2 : 0); }
for (const [n, f] of Object.entries(shots)) {
  if (only && !only.split(',').includes(n)) continue;
  const t = Date.now(); await f(); await E('__viewer.draw()');
  const o = await pg.evaluate(() => [...document.querySelectorAll('.side *, .bar *, .tb *')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.tagName + '#' + e.id + '.' + e.className));
  if (o.length || await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(n + ' 溢出 ' + o.join(' '));
  await pg.screenshot({ path: `${out}/${dev}-${n}.jpg`, type: 'jpeg', quality: 85 }); console.log(n, Date.now() - t, 'ms');
}
// 数字和显隐
await cmp(4);
const r = await pg.evaluate(() => {
  const C = __viewer.CMP, thru = k => C.dots[k].list.reduce((s, d) => s + 1 / d.len, 0), res = {};
  res.lanes = [C.dots.a.lanes.count, C.dots.b.lanes.count];
  res.text = document.querySelector('.big').textContent;
  const vis = n => C.nodes.find(x => x.name === n).n.visible;
  res.closed = [vis('B_HBM_4'), vis('B_S_D4')]; C.s.cut = true; C.apply(); res.open = [vis('B_HBM_4'), vis('B_S_D4')]; return res;
});
const eq = (a, x, w) => { if (JSON.stringify(a) !== JSON.stringify(x)) bad.push(`${w}: ${JSON.stringify(a)} 应为 ${JSON.stringify(x)}`); };
eq(r.lanes, [16, 192], '数据线条数（每条 32 根）'); eq(r.closed, [true, false], '合上时'); eq(r.open, [false, true], '剖开时');
if (!/1792 GB\/s/.test(r.text) || !/4800 GB\/s/.test(r.text)) bad.push('带宽数字不对 ' + r.text);
// 点一颗显存，要弹出说明；切走以后说明要关掉
await cmp(2);
const at = await E(`(()=>{const v=__viewer,C=v.CMP,[x,y]=C.spec.mem[2];v.draw();const p=v.camera.position.clone().set(x/1000,.0015,-y/1000).project(v.camera),r=document.querySelector('#c').getBoundingClientRect();return [r.left+(p.x+1)/2*r.width,r.top+(1-p.y)/2*r.height]})()`);
await pg.mouse.click(at[0], at[1]); const card = await E(`document.querySelector('#info').hidden ? '' : document.querySelector('#i-cn').textContent`);
eq(card, 'GDDR7 显存颗粒', '点显存弹出的说明');
await tab('struct'); if (!await E(`document.querySelector('#info').hidden`)) bad.push('切回结构后说明没关');
if (await E('__viewer.CMP.group.visible')) bad.push('离开对比后模型没隐藏');
console.log(bad.length ? [...new Set(bad)].join('\n') : '没有报错，没有溢出，数字和显隐都对');
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
