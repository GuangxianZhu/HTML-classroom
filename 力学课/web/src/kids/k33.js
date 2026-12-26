// 启 33 · 安全气囊：硬撞和气囊各一次 → 橡皮泥拉宽就变矮 → 调软硬 → 换车速 → 同一招 → 练习
import { open, sections, practice, chips, $, press, Moves, T, RED } from './lab.js';
import { TASKS, judge, softest, sec } from './k33.tasks.js';
import { L } from './k33.letters.js';
const lab = open(33, L), { runHit } = Moves, kilo = (F) => `${Math.round(F / 10) * 10} 牛`, ms = (t) => (t < 0 ? '还没撞' : `${t.toFixed(3)} 秒`);
/** 图：长方形 = 力 × 时间。横轴从气囊（或方向盘）碰到人算起 */
const chart = ({ T: W, F, u = 1, x1 = .24, y1 = 30000, ghost, peak }) => ({ xy: true, left: 58, x1, xs: x1 / 6, xf: (x) => `${Math.round(x * 1000) / 1000}`, xl: '碰到以后几秒 →', y1, ys: y1 / 5, note: lab.abc ? '↑ F（N）' : '↑ 力（牛）', fills: [...(ghost ? [{ p: [[0, 0], [ghost[0], 0], [ghost[0], ghost[1]], [0, ghost[1]]], c: '#98a3ab', a: .45 }] : []), { p: [[0, 0], [W * u, 0], [W * u, F], [0, F]], c: RED, a: .6 }, ...(peak ? [{ p: [[peak[0], 0], [peak[0] + .01, 0], [peak[0] + .01, peak[1]], [peak[0], peak[1]]], c: '#7a1510', a: .9 }] : [])], texts: [...(u >= 1 && !peak ? [{ x: W, y: Math.min(F, y1 * .92), dx: 7, dy: 5, s: `${kilo(F)} × ${Math.round(W * 1000) / 1000} 秒`, c: T.F }] : []), ...(peak ? [{ x: peak[0] + .01, y: Math.min(peak[1], y1 * .85), dx: 6, dy: 4, s: '撞上方向盘', c: T.F }] : [])] });
/** 一次撞车的画面 */
const crash = (R, o = {}) => ({ t0: -.08, T: R.T, rate: .05, step: .005, fmt: ms, frame(t) {
  const s = R.at(t), W = (R.wheel && R.bag ? R.wheel.t : R.t2) - R.t1, k = Math.max(0, Math.min(1, (t - R.t1) / W)), d = s.xp - s.xc, cx = s.xc - 2.25 - .44 + d + .15, on = s.F > 0, big = R.wheel && t >= R.wheel.t && on, F0 = R.bag ? R.peakBag : R.peak, labels = [], hit = R.wheel && t >= R.wheel.t - 1e-4, seen = R.wheel && R.bag && t >= R.wheel.t ? [W, R.peak] : null;
  if (hit) labels.push({ x: cx + .25, y: 1.5, z: -.3, text: `撞上方向盘：${kilo(R.peak)}`, cls: 'bad' }); else if (t >= R.t2) labels.push({ x: cx, y: 1.55, z: -.3, text: `气囊接住了：${kilo(R.peak)}`, cls: 'good' }); else if (on) labels.push({ x: cx - .55, y: 1.3, z: -.3, text: kilo(s.F) });
  return { view: { world: 'cabin', hit: s, bag: R.bag, cam: { mode: 'cab', c: [-1.75, .88, -.3], w: 3.6, h: 1.75 }, arrows: on ? [{ at: [cx + .02, 1.02, .05], dir: [-1, 0, 0], len: Math.max(.12, s.F / 50000 * 1.7), c: RED, w: big || !R.bag ? .035 : .024, front: true }] : [], labels }, chart: chart({ T: W, F: F0, u: k, peak: seen, ...(o.axes || {}), ghost: o.ghost }), read: t < 0 ? `车每秒 ${R.v} 米` : s.vc > 0 ? '车头在压瘪，人还在往前' : s.vp > 0 ? (on ? '正在把人停下' : '车停了，人还在往前') : '人停住了' };
} });
// ---------------------------------------------------------------- 先看：先硬撞，再用气囊
const hard = runHit({ v: 10, bag: false }), soft = runHit({ v: 10, T: .1 }), AX = { x1: .12, y1: 50000 }, a = crash(hard, { axes: AX }), b = crash(soft, { axes: AX, ghost: [.01, 50000] }), SW = hard.T + .08;
const look = { t0: -.08, T: SW + soft.T, rate: .05, step: .005, fmt: (t) => ms(t < hard.T ? t : t - SW), frame(t) { const two = t >= hard.T + 1e-9, f = two ? b.frame(Math.max(-.08, t - SW)) : a.frame(t); f.read = `${two ? '有气囊' : '没有气囊'}：${f.read}`; return f; } };
$('go1').addEventListener('click', () => lab.show(look, { play: true }));
// ---------------------------------------------------------------- 为什么：长方形拉宽就变矮，车里同步换成那种软硬
const KS = Array.from({ length: 33 }, (_, i) => .02 + i * .0025), RS = KS.map((k) => runHit({ v: 10, T: k, settle: .02 }));
const why = { t0: 0, T: 5.5, frame(t) { const u = Math.max(0, Math.min(1, (t - .6) / 4)), i = Math.round(u * 32), R = RS[i], f = crash(R).frame(R.t2 - .001); f.view.labels = [{ x: -2.1, y: 1.55, z: -.3, text: kilo(R.peakBag) }]; f.chart = chart({ T: KS[i], F: 500 / KS[i], x1: .12, y1: 30000, ghost: [.02, 25000] }); f.chart.texts.push({ x: .118, y: 28000, a: 'right', s: '面积一直是 500', c: T.p, size: 14 }); f.read = `用 ${Math.round(KS[i] * 100) / 100} 秒停下`; return f; } };
$('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 调软硬
const BEST = { 5: softest(5), 10: softest(10), 20: softest(20) }, s3 = $('s3'), s4 = $('s4'), found = new Map(); let sc3 = null, sc4 = null, last3 = null, v4 = 5;
const axes = (v) => (v === 5 ? { x1: .24, y1: 10000 } : v === 10 ? { x1: .24, y1: 30000 } : { x1: .24, y1: 50000 }), still = (R, o) => ({ ...crash(R, o), T: -.08 });
const tell = (R, k, v) => (R.wheel ? `太软了，气囊压到底，人又撞上方向盘。那一下有 ${kilo(R.peak)}。` : k === BEST[v] ? `${kilo(R.peak)}，气囊正好用满。再软一点就压到底了。` : `${kilo(R.peak)}。气囊还有余地，再软一点，力还能更小。`);
const run3 = (k) => { const R = runHit({ v: 10, T: k / 100 }); $('say3').textContent = '放行！'; sc3 = { ...crash(R, { axes: axes(10), ghost: last3 }), onEnd: () => { last3 = [k / 100, R.peakBag]; $('say3').textContent = tell(R, k, 10); } }; lab.show(sc3, { play: true }); };
const ready3 = () => { $('s3o').textContent = sec(+s3.value); sc3 = still(runHit({ v: 10, T: s3.value / 100 }), { axes: axes(10) }); lab.show(sc3); }; s3.addEventListener('input', ready3); $('s3o').textContent = sec(4); $('go3').addEventListener('click', () => run3(+s3.value));
const chip4 = () => chips('chips4', [5, 10, 20].map((v) => [`每秒 ${v} 米${found.has(v) ? `：${found.get(v)}` : ' 还没找到'}`, found.has(v)]));
const run4 = (v, k) => { const R = runHit({ v, T: k / 100 }); $('say4').textContent = '放行！'; sc4 = { ...crash(R, { axes: axes(v) }), onEnd: () => { if (!R.wheel && k === BEST[v]) found.set(v, kilo(R.peak)); chip4(); $('say4').textContent = tell(R, k, v) + (found.size === 3 ? '三种车速都齐了，比比看：车速翻倍，力大约 4 倍。' : ''); } }; lab.show(sc4, { play: true }); };
const ready4 = () => { $('s4o').textContent = sec(+s4.value); sc4 = still(runHit({ v: v4, T: s4.value / 100 }), { axes: axes(v4) }); lab.show(sc4); }; s4.addEventListener('input', ready4); $('s4o').textContent = sec(10); chip4(); $('go4').addEventListener('click', () => run4(v4, +s4.value));
$('v4').querySelectorAll('button').forEach((q) => q.addEventListener('click', () => { v4 = +q.dataset.v; press($('v4'), q); ready4(); }));

const axQ = (q) => ({ x1: .24, y1: q.F > 12000 ? 50000 : 20000 }), recQ = (q, x) => runHit({ v: q.kind === 'speed' ? x : q.v, T: (q.kind === 'speed' ? q.k : x) / 100, m: q.m });
const prac = practice(33, lab, { TASKS, judge, scene: (q, x, J) => (J ? crash(J.rec, { axes: axQ(q) }) : still(recQ(q, x), { axes: axQ(q) })) });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => sc4 && lab.scene === sc4, ready4], b5: [() => false, () => lab.show(b, { play: true })], b6: [prac.mine, prac.enter] });
window.__lab = { lab, prac, run3, run4, BEST, sc: { look, why } };
