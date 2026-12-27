// 启 13 · 东西掉下来有多快：崖顶松手 → 一秒一秒掉多少 → 定高度 → 往上扔够到崖顶 → 直尺量反应 → 练习
import { open, sections, practice, chips, slider, $, one, T, BLUE } from './lab.js';
import { Push, trace, ease, still } from './push.js';
import { TASKS, judge, run } from './k13.tasks.js';
import { L } from './k13.letters.js';
const lab = open(13, L), { runFall } = Push, X = 2.6, ZO = 2.4;
/** 图：竖着的速度。往上扔时先掉后涨，都按“多快”画 */
const chart = (R, t, o = {}) => { const k = Math.min(t, R.land.t), n = R.f.filter((q) => q.t <= k && q.t <= R.land.t).map((q) => ({ t: q.t, v: Math.abs(q.v) })), v = Math.abs(R.at(k - 1e-4).v); return { t1: o.t1 || 4, v1: o.v1 || 40, vs: 10, fills: o.fills, lines: [{ p: [...n, { t: k, v }], c: T.v }], dots: [{ t: k, v, c: T.v }], texts: [...(o.texts || []), { t: k, v, dx: 9, dy: 3, a: 'left', s: `每秒 ${one(v)} 米`, c: T.v }] }; };
const arrow = (x, y, v, z) => (Math.abs(v) < .5 ? [] : [{ at: [x, y + 1.25 + Math.sign(v) * 1.25, z], dir: [0, Math.sign(v), 0], len: Math.abs(v) * .34, c: T.v, w: .3, front: true }]);

// ---------------------------------------------------------------- 先看、为什么：从崖顶掉 3 秒
const R0 = runFall({ y: 45, settle: .8 }), CAM = { mode: 'all', yaw: .42, el: .08, c: [7, 22, 0], w: 44, h: 57 };
const look = { t0: 0, T: 3.8, rate: .5, frame(t) {
  const s = R0.at(t), done = [0, 1, 2, 3].filter((n) => t >= n - 1e-6);
  return { view: { world: 'cliff', cam: CAM, balls: [{ x: X, y: s.y, z: ZO, c: BLUE }], ghosts: done.filter((n) => n < 3).map((n) => ({ x: X, y: 45 - 5 * n * n, z: ZO, c: BLUE })), arrows: arrow(X, s.y, t < 3 ? s.v : 0, ZO), labels: done.map((n) => ({ x: X + 9, y: 46.4 - 5 * n * n, z: ZO, text: n ? `${n} 秒：每秒 ${10 * n} 米` : '松手', cls: n === 3 ? 'good' : '' })) }, chart: chart(R0, t), read: `过了 ${one(Math.min(t, 3))} 秒` };
} };
const why = { t0: 0, T: 3.8, rate: .5, frame(t) {
  const f = look.frame(t), k = Math.min(t, 3), C = ['#a9c8f6', '#6d9fee', '#2261d8'], done = [1, 2, 3].filter((n) => t >= n - 1e-6);
  f.view.labels = done.map((n) => ({ x: X + 9, y: 46 - 5 * (n - .5) ** 2 - 1.2, z: ZO, text: `第 ${n} 秒掉了 ${10 * n - 5} 米`, cls: 'blue' })); if (t >= 3) f.view.labels.push({ x: X + 11, y: -2, z: ZO, text: '一共 45 米', cls: 'good' });
  f.chart = chart(R0, t, { fills: [0, 1, 2].filter((n) => k > n).map((n) => { const b = Math.min(k, n + 1); return { p: [[n, 0], [b, 0], [b, 10 * b], [n, 10 * n]], c: C[n], a: .75, edge: true }; }), texts: done.map((n) => ({ t: n - .42, v: 10 * n - 5, dy: 14, s: `${10 * n - 5} 米`, c: n === 3 ? '#fff' : T.ink })) }); return f;
} };
$('go1').addEventListener('click', () => lab.show(look, { play: true })); $('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 无人机松手 / 从地上往上扔
/** kind = drop：无人机在 h 米高松开包裹；up：从地上往上扔。goal 是要够到的高度 */
const air = (R, { kind, h = 0, v = 0, goal, top = 80, cliff, say }) => ({ t0: 0, T: R ? R.T : 0, rate: .7, frame(t) {
  const s = R ? R.at(t) : { y: h, v }, up = kind === 'up', land = R && t >= R.land.t - 1e-6, x = up && cliff ? 4 : 0, labels = [], ghosts = [];
  if (R && t > 0) for (let n = 1; n <= Math.min(Math.floor(t + 1e-6), Math.ceil(R.land.t) - 1); n++) if (!up || n <= R.top.t) { const y = R.at(n).y; ghosts.push({ x, y, z: 0, c: up ? BLUE : '#b98a55' }); labels.push({ x: x + 8, y: y + 1.5, z: 0, text: `${n} 秒` }); }
  if (!up) { labels.push({ x: -9, y: h + 3, z: 0, text: `${h} 米高`, cls: 'flag' }); if (land) labels.push({ x: 9, y: 4, z: 0, text: say || `${one(R.land.t)} 秒落地`, cls: 'big' }); } else if (R && t >= R.top.t) labels.push({ x: x + 10, y: R.top.y + 2, z: 0, text: say || `最高 ${one(R.top.y)} 米`, cls: 'big' });
  if (goal && !cliff) labels.push({ x: -11, y: goal + 1.2, z: 0, text: `目标 ${goal} 米`, cls: 'flag' });
  const hh = top + 14; return { view: { world: 'cliff', open: !cliff, cam: { mode: 'air', yaw: cliff ? .3 : 0, el: .06, c: [cliff ? 4 : 0, hh / 2 - 5, 0], w: 44, h: hh }, drone: up ? null : { x: 0, y: h }, box: up ? null : { x: 0, y: s.y }, balls: up ? [{ x, y: s.y, z: 0, c: BLUE }] : [], ghosts, arrows: arrow(x, s.y, R ? (land ? 0 : s.v) : v, 0), labels }, chart: R ? chart(R, t, { t1: up ? 9 : 5, v1: 50 }) : { t1: up ? 9 : 5, v1: 50, vs: 10, lines: [], dots: [{ t: 0, v, c: T.v }] }, read: R ? (land ? '落地' : `离地 ${one(s.y)} 米`) : up ? `出手每秒 ${v} 米` : `挂在 ${h} 米高` };
} });
const got = new Map(), GOAL = { 20: 2, 45: 3, 80: 4 }; let sc3 = null, sc4 = null;
const s3 = slider('s3', (v) => `${v} 米`, () => ready3()), chip3 = () => chips('chips3', [2, 3, 4].map((n) => [got.has(n) ? `${n} 秒：${got.get(n)} 米` : `${n} 秒 还没找到`, got.has(n)]));
const drag = (put, step = 5, lo = 5, hi = 80) => ({ min: lo, max: hi, set: put, plane: 'z', map: (p) => Math.round(p.y / step) * step });
const ready3 = () => { sc3 = air(null, { kind: 'drop', h: s3.v }); lab.show(sc3); lab.placing(drag((v) => { s3.set(v); ready3(); })); };
chip3(); $('go3').addEventListener('click', () => { const h = s3.v, R = runFall({ y: h }); $('say3').textContent = '松手！'; sc3 = { ...air(R, { kind: 'drop', h }), onEnd: () => { const n = GOAL[h]; if (n) got.set(n, h); chip3(); $('say3').textContent = got.size === 3 ? '2 秒 20 米，3 秒 45 米，4 秒 80 米。时间翻倍，掉的路是 4 倍。' : `${h} 米高，${one(R.land.t)} 秒落地，那时每秒 ${one(R.land.v)} 米。${n ? '找到一个！' : '换个高度再试。'}`; } }; lab.show(sc3, { play: true }); lab.placing(drag((v) => { s3.set(v); ready3(); })); });
const s4 = slider('s4', (v) => `每秒 ${v} 米`, () => ready4()), ready4 = () => { sc4 = air(null, { kind: 'up', v: s4.v, cliff: true, goal: 45 }); lab.show(sc4); };
$('go4').addEventListener('click', () => { const v = s4.v, R = runFall({ v }); $('say4').textContent = '扔！'; sc4 = { ...air(R, { kind: 'up', v, cliff: true, goal: 45 }), onEnd: () => { const h = R.top.y; $('say4').textContent = h === 45 ? '刚好够到！3 秒掉光每秒 30 米，再用 3 秒掉回来，落地又是每秒 30 米。' : `${one(R.top.t)} 秒后停在最高点，${one(h)} 米。${h < 45 ? '不够高，再快一点。' : '飞过头了，慢一点。'}`; } }; lab.show(sc4, { play: true }); });

// ---------------------------------------------------------------- 直尺量反应：填自己量到的数
const s5 = slider('s5', (v) => `${v} 厘米`, () => tell5()), tell5 = () => { const t = Math.sqrt(2 * s5.v / 100 / 10); $('say5').textContent = `掉 ${s5.v} 厘米要 ${t.toFixed(2)} 秒，这就是你的反应时间。每秒 20 米的车，这段时间里已经开出去 ${one(20 * t)} 米。`; }; tell5();
const prac = practice(13, lab, { TASKS, judge, scene: (q, x, J) => { const up = q.kind === 'up', w = q.want; return air(J ? J.rec : null, { kind: q.kind, h: up ? 0 : x, v: up ? x : 0, goal: w.h, top: 90 }); }, place: (q, put) => (q.kind === 'drop' ? drag(put) : null) });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => sc4 && lab.scene === sc4, ready4], b5: [() => false, () => lab.show(look, { play: true })], b6: [prac.mine, prac.enter] });
window.__lab = { lab, prac, sc: { look, why } };
