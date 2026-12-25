// 用无头浏览器把三种玩法都点一遍，有报错或横向溢出就返回 1：node qa.mjs [截图文件夹]
// 页面的时钟由脚本拨：中间那些帧只算不画，截图前才真画一帧，所以没有显卡也不慢。可以分段同时跑：PART=drive|take|take2|fit|fit2|fit3|susp|learn|steps|ev|url，ONLY=pc|phone
// 需要 playwright；没装在这个文件夹里时用环境变量 PLAYWRIGHT 指它的路径。
import { createRequire } from 'node:module';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const page0 = process.env.PAGE || path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html');
const URL0 = pathToFileURL(page0).href, shots = process.argv[2], only = process.env.ONLY, part = process.env.PART;
const run = (x) => !part || part === x;
if (shots) fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas'] });
// 接管时钟和 requestAnimationFrame：pump(秒) 一口气走完这么多时间，只画最后一帧
const CLOCK = () => {
  let now = 1000, q = [], id = 0;
  performance.now = () => now;
  window.requestAnimationFrame = (f) => { q.push([++id, f]); return id; };
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
  window.__pump = (sec) => {
    const r = window.__sim.stage.renderer, draw = r.render;
    for (let i = Math.max(1, Math.round(sec / .1)); i > 0; i--) {
      r.render = i > 1 ? () => {} : draw; if (window.__sim.susp) window.__sim.susp.dirty = true; if (r.getPixelRatio() > .7) { r.setPixelRatio(.7); dispatchEvent(new Event('resize')); }
      now += 100; const l = q; q = []; for (const [, f] of l) f(now);
    }
  };
};
let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${more}`}`); if (!ok) bad++; };

if (part !== 'url') for (const [size, w, h] of [['pc', 1100, 680], ['phone', 390, 780]]) {
  if (only && only !== size) continue;
  const p = await browser.newPage({ viewport: { width: w, height: h } }), err = [], asked = [];
  p.setDefaultTimeout(150000); await p.addInitScript(CLOCK);
  p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
  p.on('request', (r) => { const m = /models\/(\w+)\.js/.exec(r.url()); if (m) asked.push(m[1]); });
  const click = (s) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`没有 ${q}`); e.click(); }, s);
  const at = (g) => p.waitForFunction((x) => window.__sim.view === x && document.getElementById('loading').hidden, g, { polling: 100 });
  const snap = async (name, ms = 1500) => {
    await p.evaluate((x) => window.__pump(x), ms / 1000);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth + [...document.querySelectorAll('.side')].reduce((a, e) => a + (e.offsetParent ? Math.max(0, e.scrollWidth - e.clientWidth) : 0), 0));
    check(`${size} ${name}`, !err.length && over <= 0, `${err.join(' | ')} 溢出 ${over}`); err.length = 0;
    if (shots) await p.screenshot({ path: path.join(shots, `${size}-${name}.png`) });
  };
  await p.goto(URL0); await p.waitForFunction(() => window.__ready, null, { polling: 100 });
  if (!process.env.PAGE) check(`${size} 打开时只取车，不取混动`, asked.join() === 'car', asked.join());
  if (run('drive')) {
    await snap('开-透视');
    await p.evaluate(() => { const s = window.__sim; s.setGear('D'); s.setThr(.4); s.advance(8); });
    check(`${size} 燃油版能开`, await p.evaluate(() => window.__sim.o.kmh > 30));
    await click('[data-mode="drive"]'); await snap('开-驾驶位');
    await p.evaluate(() => window.__sim.go('learn/drive')); await p.evaluate(() => window.__pump(.5));
    await click('#learnSide .lead a'); await at('drive');
    await p.evaluate(() => { const s = window.__sim; s.setMode('xray'); s.setGear('D'); s.setThr(.3); s.advance(12); });
    check(`${size} 混动能开`, await p.evaluate(() => window.__sim.pt === 'ehev' && window.__sim.o.kmh > 30));
    await snap('开-混动');
  }
  if (run('take')) {
    await click('#tabs [data-go="take"]'); await at('take'); await snap('拆-燃油', 6000);
    await click('[data-part="pri"]'); await snap('拆-燃油-主动轮', 800);
    await click('#pcOnly'); await snap('拆-燃油-只看它', 4000);
    await click('#pcOnly'); await click('#tkBody'); await snap('拆-燃油-连车身', 5000);
    await click('#tkBody'); await click('#tkSpin'); await click('#tkClear'); await snap('拆-燃油-透明转');
  }
  if (run('take2')) {
    await click('#tabs [data-go="take"]'); await at('take');
    await click('#pts [data-pt="ehev"]'); await p.waitForFunction(() => window.__sim.pt === 'ehev', null, { polling: 100 });
    await snap('拆-混动', 5000);
    await click('[data-part="clutch"]'); await snap('拆-混动-离合器', 800);
    await click('#partCard [data-go^="learn"]'); await at('learn'); await snap('学-从零件跳来', 3000);
    check(`${size} 从离合器跳到讲它的那一章`, p.url().endsWith('#learn/ecvt'), p.url());
  }
  if (run('fit')) {                                       // 精细台架：每一块都看一遍，再把外壳、单看、装车版切一遍
    await p.evaluate(() => window.__sim.go('take/ehev')); await p.evaluate(() => window.__pump(.5));
    const miss = await p.evaluate(() => { const f = window.__sim.fit, ids = new Set(f.takeParts().map((x) => x.id)); return [...new Set(f.items.map((i) => i.part))].filter((x) => x !== 'burn' && !ids.has(x)); });
    check(`${size} 台架上每个件都有说明`, !miss.length, miss.join());
    for (const v of ['core', 'ice', 'timing', 'dual', 'gear', 'lock', 'diff', 'pcu', 'ipu', 'wheel', 'layout']) {
      await click(`#fitViews [data-view="${v}"]`); await snap(`台架-${v}`, 1500);
      const out = await p.evaluate(() => {               // 看得见的件都要在画面里
        const f = window.__sim.fit; let m = 0; f.root.updateMatrixWorld(true); f.camera.updateMatrixWorld(true);
        for (const i of f.items) if (i.show && i.cover !== 3) for (const o of i.meshes) { const b = o.geometry.boundingBox, c = b.min.clone().add(b.max).multiplyScalar(.5).applyMatrix4(o.matrixWorld).project(f.camera); m = Math.max(m, Math.abs(c.x), Math.abs(c.y)); }
        return m;
      });
      check(`${size} 台架-${v} 都在画面里`, out < 1, out.toFixed(2));
    }
  }
  if (run('fit2')) {
    await p.evaluate(() => window.__sim.go('take/ehev')); await p.evaluate(() => window.__pump(.5));
    for (const c of ['idle', 'ev', 'hyb', 'boost', 'direct', 'regen']) { await click(`#conds [data-cond="${c}"]`); await snap(`台架-工况-${c}`, 1500); }
    const w = await p.evaluate(() => { const c = window.__sim.conds; return [c.hyb.gen / c.hyb.n, c.direct.clutch, c.hyb.clutch, c.ev.n, c.regen.Pbat < 0, c.boost.Pbat > 0]; });
    check(`${size} 工况的数字说得通`, Math.abs(w[0] - 2) < 1e-6 && w[1] && !w[2] && w[3] === 0 && w[4] && w[5], w.join());
    await click('#tkCover'); await snap('台架-合上外壳'); await click('#tkCover');
    await click('[data-part="gen_rotor"]'); await click('#pcOnly'); await snap('台架-只看发电机转子');
    await click('#tkSrc [data-src="car"]'); await snap('装车版', 2500); check(`${size} 能换到装车版`, await p.evaluate(() => !window.__sim.fit));
    await click('#tkSrc [data-src="fit"]'); await p.evaluate(() => window.__pump(.3)); check(`${size} 能换回台架`, await p.evaluate(() => !!window.__sim.fit));
    await click('#pts [data-pt="cvt"]'); await p.waitForFunction(() => window.__sim.pt === 'cvt', null, { polling: 100 }); await snap('台架-换到燃油');
    await p.evaluate(() => window.__sim.go('learn/highway')); await p.evaluate(() => window.__pump(.5)); await click('#learnSide [data-go^="take"]'); await at('take'); await snap('从学跳到台架');
    check(`${size} 从第 5 章跳到直驱齿轮`, await p.evaluate(() => window.__sim.fit.take.sel === 'edrive' && window.__sim.fit.cond.id === 'direct'));
    await p.evaluate(() => { const s = window.__sim; return s.go('drive/ehev/xray').then(() => { s.setGear('D'); s.setThr(.16); s.advance(40); }); }); await p.evaluate(() => window.__pump(.5));
    await click('#nowTake'); await at('take'); await snap('从开跳到台架'); check(`${size} 从开车跳到零件`, await p.evaluate(() => !!window.__sim.fit.take.sel));
  }
  if (run('learn')) {
    for (const id of ['overview', 'modes', 'ecvt', 'engmap', 'highway', 'buffer', 'drive', 'compare']) {
      await p.evaluate((x) => window.__sim.go(`learn/${x}`), id); await snap(`学-${id}`, 2600);
    }
  }
  if (run('steps')) {
    for (let i = 0; i < 6; i++) { if (!i) await p.evaluate(() => window.__sim.go('learn/ecvt')); await click(`#s3-${i}`); await snap(`学-ecvt-${i + 1}`, 700); }
    check(`${size} 没有选择题`, await p.evaluate(() => !document.querySelector('.quiz') && !document.body.innerText.includes('猜')));
  }
  if (run('fit3')) {                                      // 剖切、盘车、检索
    await p.evaluate(() => window.__sim.go('take/ehev')); await p.evaluate(() => window.__pump(.5)); await p.evaluate(() => { const e = document.getElementById('exp'); e.value = 0; e.dispatchEvent(new Event('input')); }); await p.evaluate(() => window.__pump(1));
    for (const a of ['x', 'y', 'z']) { await click(`#cutAxis [data-axis="${a}"]`); await snap(`剖切-${a}`, 800); }
    await click('#cutFlip'); await snap('剖切-另一半', 500);
    check(`${size} 剖切面生效`, await p.evaluate(() => window.__sim.stage.renderer.clippingPlanes.length === 1));
    await p.evaluate(() => window.__sim.go('drive/ehev/xray')); await p.evaluate(() => window.__pump(.5));
    check(`${size} 离开台架后不再剖切`, await p.evaluate(() => window.__sim.stage.renderer.clippingPlanes.length === 0));
    await p.evaluate(() => window.__sim.go('take/ehev')); await p.evaluate(() => window.__pump(.5)); await click('#cutAxis [data-axis=""]');
    await click('#fitViews [data-view="ice"]'); await click('#conds [data-cond="hyb"]');
    for (const d of [90, 400, 719]) { await p.evaluate((x) => { const e = document.getElementById('turn'); e.value = x; e.dispatchEvent(new Event('input')); }, d); check(`${size} 盘车到 ${d}°`, await p.evaluate((x) => Math.abs(window.__sim.fit.deg() - x) < .1, d)); }
    await p.evaluate(() => window.__pump(1)); check(`${size} 盘车后停在原处`, await p.evaluate(() => Math.abs(window.__sim.fit.deg() - 719) < .1)); await snap('盘车', 300);
    await click('#conds [data-cond="ev"]'); check(`${size} 纯电时盘的是车轮`, await p.evaluate(() => document.getElementById('turn').max === '360'));
    const find = (q) => p.evaluate((x) => { const e = document.getElementById('find'); e.value = x; e.dispatchEvent(new Event('input')); return document.querySelectorAll('#found button').length; }, q);
    check(`${size} 检索“活塞”有结果`, await find('活塞') > 0); check(`${size} 检索不存在的词`, await find('没有这个') === 0);
    const all = await p.evaluate(() => { const f = window.__sim.fit; return f.find('').map((i) => i.name); });
    const lost = await p.evaluate((l) => { const f = window.__sim.fit; return l.filter((n) => { const it = f.pickItem(n); return !it.show; }); }, all);
    check(`${size} 检索到的 ${all.length} 个件点了都看得见`, !lost.length, lost.join()); await find('轴承'); await click('#found button'); await snap('检索-轴承', 1500);
    await click('#pcOnly'); await snap('检索-只看它', 1500);
  }
  if (run('susp')) {
    await click('#tabs [data-go="take"]'); await at('take'); await click('#pts [data-pt="susp"]'); await p.waitForFunction(() => window.__sim.susp && document.getElementById('loading').hidden, null, { polling: 100 });
    await snap('悬架-内侧'); check(`${size} 悬架网址`, p.url().endsWith('#take/susp'), p.url());
    // 车轮中心和车架上的铰点都要落在画面里（镜头没摆好时画面是空的，别的检查看不出来）
    const inView = (n) => p.evaluate(() => { const s = window.__sim.susp, c = s.camera; c.updateMatrixWorld(); return s.mid.map((m) => { const q = m.clone().applyMatrix4(s.root.matrixWorld).project(c); return [q.x, q.y, q.z].map((v) => +v.toFixed(2)); }); }).then((l) => check(`${size} ${n}：六根杆都在画面里`, l.every((q) => Math.abs(q[0]) < .95 && Math.abs(q[1]) < .95 && q[2] < 1), JSON.stringify(l)));
    await inView('内侧'); for (const v of ['out', 'front', 'in']) { await click(`[data-sv="${v}"]`); await inView(v); }
    for (const t of [80, -80]) { await p.evaluate((x) => { const e = document.getElementById('trav'); e.value = x; e.dispatchEvent(new Event('input')); }, t); await snap(`悬架-跳动${t}`, 300); }
    check(`${size} 杆长不变`, await p.evaluate(() => { const s = window.__sim.susp; let m = 0; for (let t = -80; t <= 80; t += 5) { s.setTravel(t); for (const [, d] of s.rods()) m = Math.max(m, Math.abs(d)); } s.setTravel(0); return m < .001; }));
    await click('#suspLines'); await click('#suspWheel'); await snap('悬架-杆长', 300); await click('#suspWheel'); await click('[data-sv="front"]'); await snap('悬架-正前', 300); await click('#suspWheel');
    await click('[data-sp="damper"]'); await click('[data-sv="out"]'); await snap('悬架-外侧', 300);
    await p.evaluate(() => { const e = document.getElementById('suspExp'); e.value = 100; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }); await click('[data-sv="in"]'); await snap('悬架-拆开', 2000);
    await click('#suspPlay'); await p.evaluate(() => window.__pump(1.5)); check(`${size} 能连续跳动`, await p.evaluate(() => Math.abs(window.__sim.susp.travel) > 1 && window.__sim.susp.ex === 0));
    await click('#pts [data-pt="cvt"]'); await p.waitForFunction(() => !window.__sim.susp, null, { polling: 100 }); await snap('悬架-回到燃油', 2500);
    await click('#pts [data-pt="susp"]'); await p.waitForFunction(() => window.__sim.susp, null, { polling: 100 }); await click('#tabs [data-go="drive"]'); await at('drive'); await snap('悬架-回到开');
  }
  if (run('ev')) {
    await click('#tabs [data-go="learn"]'); await at('learn'); await click('#courses [data-course="ev"]'); await p.waitForFunction(() => document.querySelectorAll('#nav .nv').length === 10, null, { polling: 100 });
    for (const id of ['overview', 'field', 'torque', 'speed', 'inverter', 'foc', 'weakening', 'regen', 'routes', 'drive']) {
      await p.evaluate((x) => window.__sim.go(`learn/ev/${x}`), id); await snap(`电机-${id}`, 2600);
      check(`${size} 电机-${id} 网址`, p.url().endsWith(`#learn/ev/${id}`), p.url());
    }
    await click('#courses [data-course="ehev"]'); await p.waitForFunction(() => document.querySelectorAll('#nav .nv').length === 8, null, { polling: 100 }); await snap('电机-换回混动课', 2000);
    await click('#tabs [data-go="drive"]'); await at('drive'); await snap('电机-回到开');
  }
  check(`${size} 混动模型只取一次`, ['pt_ehev', 'pt_fit', 'susp', 'ev_drive'].every((m) => asked.filter((x) => x === m).length <= 1), asked.join());
  await p.close();
}
// 直接用网址进
if (!part && !only || part === 'url') for (const [q, view, pt] of [['?pt=ehev', 'drive', 'ehev'], ['?pt=ehev#take', 'take', 'ehev'], ['#learn/highway', 'learn', 'cvt'], ['#take/susp', 'take', 'cvt'], ['#learn/ev/foc', 'learn', 'cvt']]) {
  const p = await browser.newPage(); await p.addInitScript(CLOCK); await p.goto(URL0 + q); await p.waitForFunction(() => window.__ready, null, { polling: 100, timeout: 120000 });
  const r = await p.evaluate(() => [window.__sim.view, window.__sim.pt, location.search + location.hash]);
  check(`网址 ${q}`, r[0] === view && r[1] === pt && r[2] === q, r.join()); await p.close();
}
await browser.close();
console.log(bad ? `${bad} 项没过` : '全部通过'); process.exit(bad ? 1 : 0);
