// 启 32 · 撞在一起：追尾一次 → 放慢看互相推的一瞬间 → 装货 → 迎面撞正好停住 → 起名字 → 练习
import { open, sections, practice, chips, $, one, Moves, P, T, RED } from './lab.js';
import { TASKS, judge, say } from './k32.tasks.js';
import { L } from './k32.letters.js';
const lab = open(32, L), { runCrash } = Moves, X0 = 40, A = '#1c4f9e', B = '#dfe3e4', LEN = P.CAR.len, truckLen = (m) => (m < 2000 ? 0 : 5.2 + Math.min(4, (m - 2000) / 1800)), GREY = '#7b8790';
/** 图：横着是时间，竖着是质量 × 速度；两条线一条掉一条涨，加起来的虚线是平的。碰上的一瞬间单独拉宽 */
const chart = (R, t) => {
  const W = R.dt, x = (q) => (q < 0 ? Math.max(-1, q / .4) : q < W ? q / W * 2 : 2 + Math.min(1.4, (q - W) / .5)), at = R.f.filter((q) => q.t <= t).concat(R.at(t)), pa = R.m1 * R.v1, pb = R.m2 * R.v2, all = pa + pb, hi = Math.max(pa, all, R.m2 * R.u, 5000), lo = Math.min(0, pb, all, R.m1 * R.u), st = hi - lo > 24000 ? 10000 : 5000, top = (Math.ceil(hi / st) + 1) * st, side = x(t) > 2.7 ? { a: 'right', dx: -6 } : { dx: 8 }, line = (k) => at.map((q) => [x(q.t), k(q)]), s = R.at(t);
  return { xy: true, left: 54, x0: -1, x1: 3.4, xs: 1, xf: (q) => (q === 0 ? '碰上' : q === 2 ? '粘住' : ''), y0: Math.floor(lo / st) * st, y1: top, ys: st, note: lab.abc ? '↑ p = mv' : '↑ 质量 × 速度', nc: T.p, bands: [{ y: all, c: T.p, s: `加起来：一直是 ${Math.abs(all)}${all < 0 ? '，往左' : ''}` }], fills: [{ p: [[0, Math.floor(lo / st) * st], [2, Math.floor(lo / st) * st], [2, top], [0, top]], c: '#f0a89a', a: .18 }], lines: [{ p: line((q) => R.m1 * q.va), c: A }, { p: line((q) => R.m2 * q.vb), c: GREY }], dots: [{ x: x(t), y: R.m1 * s.va, c: A }, { x: x(t), y: R.m2 * s.vb, c: GREY }], texts: [{ x: x(t), y: R.m1 * s.va, ...side, dy: R.m1 * s.va >= R.m2 * s.vb && Math.abs(R.m1 * s.va - all) > st * .6 ? -9 : 17, s: '蓝车', c: '#4a86d8' }, { x: x(t), y: R.m2 * s.vb, ...side, dy: R.m2 * s.vb < 0 || (R.m1 * s.va >= R.m2 * s.vb && R.m2 * s.vb > st * .4) ? 17 : -9, s: R.v2 < 0 ? '对面的车' : '前车', c: GREY }] };
};
/** 一次相撞。slow：碰上的一瞬间放多慢 */
const crash = (R, { slow = 1 / 80, rate = .5, line = false, goal = null, T1 = 2 } = {}) => ({
  t0: -1, T: T1, rate, step: .01, fmt: (t) => (t < 0 ? '还没碰上' : t <= R.dt ? `碰上 ${(t * 1000).toFixed(0)} 毫秒` : `${t.toFixed(1)} 秒`), rateAt: (t) => (t >= -.004 && t < R.dt ? slow / rate : 1),
  frame(t) {
    const s = R.at(t), head = R.v2 < 0, tr = truckLen(R.m2), touch = t >= 0 && t < R.dt, both = head && !tr, xa = X0 + s.xa, xb = X0 + s.xb, d = s.dent, sa = { x: xa, wheel: s.xa / .298, pitch: 0, crush: both ? d / 2 : d }, len = tr || LEN;
    const other = tr ? { s: { x: xb, wheel: s.xb / .42 }, lane: 0, color: '#c0392b', truck: tr, dir: head ? -1 : 1 } : { s: { x: head ? xb : xb + LEN, wheel: s.xb / .298, pitch: 0, crush: both ? d / 2 : 0 }, lane: 0, color: B, dir: head ? -1 : 1 }, z = 1.85 + 1.35, labels = [], mid = (xa + xb) / 2;
    if (t < 0) { labels.push({ x: xa - 2.3, y: 2, lane: 0, text: `每秒 ${one(R.v1)} 米`, cls: 'blue' }, { x: xb + len / 2, y: tr ? 3.5 : 2, lane: 0, text: `${R.m2} 千克，${R.v2 ? `每秒 ${one(-R.v2)} 米` : '停着'}` }); } else if (touch) labels.push({ x: xa - 2.6, y: 2.1, lane: 0, text: '互相推，力一样大', cls: 'bad' }); else labels.push({ x: mid, y: tr ? 3.7 : 2.3, lane: 0, text: R.u === 0 ? '停在原地' : `一起每秒 ${one(Math.abs(R.u))} 米`, cls: goal == null || Math.abs(R.u - goal) < .04 ? 'good' : 'bad' });
    if (line) labels.push({ x: X0, y: 0, z: 5.6, text: '白线' });
    const arrows = touch ? [{ at: [mid, .95, z], dir: [-1, 0, 0], len: 2.4, c: RED, w: .1, front: true }, { at: [mid, .95, z], dir: [1, 0, 0], len: 2.4, c: RED, w: .1, front: true }] : [];
    return { view: { road: 'ice', cars: [{ s: sa, lane: 0, color: A }, other], strips: line ? [{ a: X0 - .15, b: X0 + .15, lane: 0, c: '#ffffff', w: 3.6, op: 1, thin: true }, { a: X0 - .45, b: X0 - .15, lane: 0, c: '#20262c', w: 3.6, op: .8, thin: true }] : [], arrows, cam: { mode: 'follow', x: (t < 0 ? X0 + (s.xb + s.xa) * .35 : mid) + 1.6 + (tr ? 1.4 : .4), w: Math.max(13, Math.min(26, 11 + tr * .8 + (t < 0 ? (s.xb - s.xa) * 1.1 : 0))) , yaw: -.12 }, labels }, chart: chart(R, t), read: t < 0 ? '还没碰上' : touch ? `压瘪了 ${Math.round(d * 100)} 厘米` : say(R.u) };
  },
});
const base = runCrash({ m1: 1000, v1: 10, m2: 1000 }), look = crash(base), why = { ...crash(base, { slow: 1 / 250, rate: .2, T1: .25 }), t0: -.12 };
$('go1').addEventListener('click', () => lab.show(look, { play: true })); $('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 第一关：装货
const GOAL = [5, 2, 1], got = new Set(), s3 = $('s3'), s4 = $('s4'), chip3 = () => chips('chips3', GOAL.map((u) => [`每秒 ${u} 米`, got.has(u)])); let sc3 = null, sc4 = null;
const still = (R, o) => ({ ...crash(R, o), T: -1 });
const run3 = (m) => { const R = runCrash({ m1: 1000, v1: 10, m2: m }); $('say3').textContent = '放行！'; sc3 = { ...crash(R), onEnd: () => { const hit = GOAL.find((u) => Math.abs(u - R.u) < .01); if (hit) got.add(hit); chip3(); $('say3').textContent = `10000 ÷ ${1000 + m} = 每秒 ${one(R.u)} 米。${got.size === 3 ? '三个都撞出来了！越重，撞完越慢。' : hit ? '正好是要的一个。' : '不是要的那几个，再调调货。'}`; } }; lab.show(sc3, { play: true }); };
const ready3 = () => { $('s3o').textContent = `${s3.value} 千克`; sc3 = still(runCrash({ m1: 1000, v1: 10, m2: +s3.value })); lab.show(sc3); }; s3.addEventListener('input', ready3); $('s3o').textContent = '3000 千克'; chip3(); $('go3').addEventListener('click', () => run3(+s3.value));
// ---------------------------------------------------------------- 第二关：迎面撞
const head = (v) => runCrash({ m1: 1000, v1: v, m2: 3000, v2: -5 });
const run4 = (v) => { const R = head(v); $('say4').textContent = '放行！'; sc4 = { ...crash(R, { line: true, goal: 0 }), onEnd: () => { $('say4').textContent = `往右 1000 × ${v} = ${1000 * v}，往左 3000 × 5 = 15000。${R.u === 0 ? '正好抵掉，停在白线上！' : `${say(R.u)}。`}`; } }; lab.show(sc4, { play: true }); };
const ready4 = () => { $('s4o').textContent = `每秒 ${s4.value} 米`; sc4 = still(head(+s4.value), { line: true }); lab.show(sc4); }; s4.addEventListener('input', ready4); $('s4o').textContent = '每秒 5 米'; $('go4').addEventListener('click', () => run4(+s4.value));

const recOf = (q, x) => runCrash({ m1: q.m1, v1: q.kind === 'speed' ? x : q.v1, m2: q.kind === 'load' ? x : q.m2, v2: q.v2 });
const prac = practice(32, lab, { TASKS, judge, scene: (q, x, J) => (J ? crash(J.rec, { goal: q.u, line: q.u === 0 }) : still(recOf(q, x), { line: q.u === 0 })) });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => sc4 && lab.scene === sc4, ready4], b5: [() => false, () => lab.show(look, { play: true })], b6: [prac.mine, prac.enter] });
window.__lab = { lab, prac, run3, run4, sc: { look, why } };
