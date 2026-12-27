// 网页检查：node test_viewer.mjs [截图目录] [pc|phone] [只查哪几组，逗号分隔]
// 组：base（结构 / 模型）、check（数据流路线有没有穿过零件）、l0～l7（原理八步）、c（显存对比七步 + 数字和显隐）。不写就全查。
// 没显卡时一帧要几秒，可以分组同时开两个进程跑。原理里有数据流的每一段截起点、中途、到站三张。
// 每张都查：横向溢出、卡片重叠、卡片出画面、手机上正文是不是不用滚动、页面报错。
// playwright 不在本目录时用 PLAYWRIGHT 指过去；FULL=1 连阴影一起画（慢）；PAGE=网页 换成查别的文件（比如离线合集里的）。
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [out = '.build/shots', dev = 'pc', only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const groups = only ? only.split(',') : ['base', 'check', 'l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'c'], has = g => groups.includes(g);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: dev === 'pc' ? { width: 1280, height: 720 } : { width: 390, height: 780 } }); pg.setDefaultTimeout(90000);
const bad = [];
pg.on('pageerror', e => bad.push('报错 ' + e.message));
pg.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|ERR_|Failed to load resource/.test(m.text())) bad.push('console ' + m.text().slice(0, 200)); });
await pg.route(/fonts\.g/, r => r.abort());
await pg.goto(new URL((process.env.PAGE || '../index.html') + '?still=1' + (process.env.FULL ? '' : '&lite=1'), import.meta.url).href);
await pg.waitForFunction('document.querySelector("#loading").hidden');
const E = js => pg.evaluate(js), tab = m => E(`document.querySelector('[data-mode="${m}"]').click()`);
const eq = (a, x, w) => { if (JSON.stringify(a) !== JSON.stringify(x)) bad.push(`${w}: ${JSON.stringify(a)} 应为 ${JSON.stringify(x)}`); };
async function shot(n, lesson) {
  const t = Date.now(); await E('__viewer.draw()');
  const r = await pg.evaluate(lesson => {
    const o = [...document.querySelectorAll('.side *, .bar *, .tb *')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => '溢出 ' + e.tagName + '#' + e.id + '.' + e.className);
    if (document.documentElement.scrollWidth > innerWidth) o.push('整页溢出');
    if (!lesson) return o;
    const R = [...document.querySelectorAll('.dc:not([hidden])')].map(e => ({ t: e.textContent, r: e.getBoundingClientRect() })), pan = document.querySelector('.side:not([hidden])').getBoundingClientRect(), now = document.querySelector('#now span').getBoundingClientRect();
    const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
    R.forEach((a, i) => { R.slice(i + 1).forEach(b => { if (hit(a.r, b.r)) o.push(`卡片重叠 ${a.t} / ${b.t}`); }); if (hit(a.r, pan) || hit(a.r, now) || a.r.left < 0 || a.r.right > innerWidth) o.push('卡片被挡住 ' + a.t); });
    if (R.filter(a => !document.querySelector('.dc.nm') || a.r.height > 22).length > 9) o.push('卡片太多 ' + R.length);
    const sc = document.querySelector('.side:not([hidden]) .scroll'); if (sc.scrollHeight > sc.clientHeight + 1) o.push(`正文要滚动 ${sc.scrollHeight} > ${sc.clientHeight}`);
    return o;
  }, lesson);
  r.forEach(x => bad.push(n + ' ' + x)); await pg.screenshot({ path: `${out}/${dev}-${n}.jpg`, type: 'jpeg', quality: 85 }); console.log(n, Date.now() - t, 'ms');
}
if (has('base')) {
  for (const m of ['struct', 'model']) { await tab(m); await shot(m); }
  // 切回结构以后，原理里剪掉、藏起来的零件要还原
  await tab('principle'); await tab('struct'); if (!await E(`__viewer.items.every(i => i.obj.visible && i.meshes.every(m => [].concat(m.material).every(t => t.opacity === t.userData.op0 || !t.transparent) && [].concat(m.material).every(t => !t.clippingPlanes.length)))`)) bad.push('离开原理后零件没还原');
}
if (has('check')) { const hit = await E('__viewer.LS.check()'); hit.forEach(h => bad.push('路线穿模 ' + h)); console.log('路线查完'); }
for (let k = 0; k < 8; k++) if (has('l' + k)) {
  const st = await pg.evaluate(k => { const v = __viewer; if (v.st.mode !== 'principle') v.setMode('principle'); v.LS.go(k); return v.STEPS[k].stages.map(s => !!s.runs); }, k);
  for (let i = 0; i < st.length; i++) for (const u of st[i] ? [16, 45, 98] : k === 7 ? [5, 30, 98] : [60]) {
    await pg.evaluate(([k, i, u]) => { const v = __viewer, L = v.LS, S = v.PROJ().state, s = v.STEPS[k]; S.t = s.stages.slice(0, i).reduce((a, g) => a + g.d, 0) + s.stages[i].d * u / 100; L.update(0); L.fit(true); }, [k, i, u]);
    await shot(`l${k}-${i}-${u}`, true);
  }
}
if (has('l7')) eq(await E(`document.querySelector('#n-sum').textContent.replace(/\\s+/g,' ')`), '猜对 8 / 8 1 号猜“好” 82% 旋钮 63', '练 20 遍的读数');
if (has('l0')) {                                               // 不会自己翻页；重播从头开始
  eq(await E(`(()=>{const v=__viewer,S=v.PROJ().state;v.LS.go(0);for(let i=0;i<900;i++)v.LS.update(1/30);const k=S.k;document.querySelector('#b-again').click();const t=S.t;document.querySelector('#b-next').click();return [k,t,S.k]})()`), [0, 0, 1], '翻页 / 重播');
}
if (has('c')) {
  await tab('compare'); await pg.waitForFunction('__viewer.CMP.ready');
  const go = (i, race = 0) => pg.evaluate(([i, race]) => { const C = __viewer.CMP; C.go(i - 1); C.now.cool = C.s.cool; C.now.lay = C.s.lay; C.tick(.001); C.fit(true); C.race = race; C.tick(.001); }, [i, race]);
  for (let i = 1; i <= 7; i++) for (const t of i === 2 ? [.4, 2, 10] : i === 5 ? [2] : [0]) { await go(i, t); await shot(`c${i}${i === 2 ? '-' + t : ''}`, true); }
  await go(4); await E(`document.querySelector('[data-v=gddr]').click();__viewer.CMP.fit(true);__viewer.CMP.tick(.001)`); await shot('c4gddr');
  await go(2, 3);
  const r = await pg.evaluate(() => {
    const C = __viewer.CMP, res = { lanes: [C.dots.a.lanes.count, C.dots.b.lanes.count] }, vis = n => C.nodes.find(x => x.name === n).n.visible;
    res.got = [C.dots.a.got, C.dots.b.got]; res.ms = document.querySelector('#cbody').textContent.match(/约 (\d+) 毫秒/g).join();
    res.closed = [vis('B_HBM_4'), vis('B_S_D4')]; C.s.cut = true; C.apply(); res.open = [vis('B_HBM_4'), vis('B_S_D4')]; return res;
  });
  eq(r.lanes, [16, 192], '数据线条数（每条 32 根）'); eq(r.closed, [true, false], '合上时'); eq(r.open, [false, true], '剖开时');
  eq(r.got, [10, 28], '第 3 秒（6 ms）各到了几张 1 GB 卡片'); eq(r.ms, '约 18 毫秒,约 7 毫秒', '读 32 GB 用时');
  await go(5); const bw = await E(`document.querySelector('.big').textContent`); if (!/1792 GB\/s/.test(bw) || !/4800 GB\/s/.test(bw)) bad.push('带宽数字不对 ' + bw);
  // 点一颗显存，要弹出说明；切走以后说明要关掉
  await go(3);
  const at = await E(`(()=>{const v=__viewer,C=v.CMP,[x,y]=C.spec.mem[2];v.draw();const p=v.camera.position.clone().set(x/1000,.0015,-y/1000).project(v.camera),r=document.querySelector('#c').getBoundingClientRect();return [r.left+(p.x+1)/2*r.width,r.top+(1-p.y)/2*r.height]})()`);
  await pg.mouse.click(at[0], at[1]); eq(await E(`document.querySelector('#info').hidden ? '' : document.querySelector('#i-cn').textContent`), 'GDDR7 显存颗粒', '点显存弹出的说明');
  await tab('struct'); if (!await E(`document.querySelector('#info').hidden`)) bad.push('切回结构后说明没关');
  if (await E('__viewer.CMP.group.visible')) bad.push('离开对比后模型没隐藏');
}
console.log(bad.length ? [...new Set(bad)].join('\n') : '没有报错，没有溢出和重叠，数字和显隐都对');
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(bad.length ? 1 : 0);
