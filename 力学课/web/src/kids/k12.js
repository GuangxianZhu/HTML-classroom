// 启 12 · 刹车要留多远（舞台版样板课）：两车并排刹 → 大三角形切成 4 块铺到路上 → 70 米外有路障 → 自己踩刹车 → 起名字 → 摆牌子练习
// 数字和画面都来自 world/（经 lessons/stage.js），这里只写摆什么、目标是什么、说什么。
import { KIDS, loadProgress, saveProgress } from '../course.js';
import { rng } from '../mech.js';
import { kidChrome } from '../kid.js';
import { TASKS, LINE, judge } from './k12.tasks.js';
import { L } from './k12.letters.js';

const { Lab, follow, hold, slider, COL, P, Sim, STILL } = window.MechStage, { runBrake, newCar, stepCar, Recorder, H } = Sim;
const $ = (id) => document.getElementById(id), one = (x) => (Math.round(x * 10) / 10).toString(), press = (box, b) => box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
kidChrome(12);
const lab = new Lab(); let abc = false;
const AX = .95;                          // 前轮在车头后面 0.95 米
/** 冲出去的两段路：反应（浅蓝）、刹车（深蓝），踩死时再加两条胎印 */
function trail(R, s, { lane = 0, off = 0, skid = true } = {}) {
  const x = s.x + off, b = R.xBrake + off, out = [{ a: off, b: Math.min(x, b), lane, c: COL.react, dz: 1.28, w: .5 }, { a: b, b: x, lane, c: COL.brake, dz: 1.28, w: .5 }].filter((k) => k.b > k.a + .01);
  if (skid && R.brakeN > P.ROADS[R.road].grip && s.x > R.xBrake) for (const dz of [-.72, .72]) out.push({ a: b - AX, b: x - AX, lane, c: COL.skid, dz, w: .17, op: R.road === 'ice' ? .15 : R.road === 'wet' ? .35 : .6, thin: true });
  return out;
}
/** 速度图：反应是长方形，刹车是三角形，画到 t 为止 */
function vt(R, t, { v0 = R.v0, d = R.dec, names = false } = {}) {
  const k = Math.min(Math.max(t, 0), R.stop.t), r = R.react, tr = Math.min(k, r), vk = R.at(k).v, fills = [], lines = [], texts = [], T1 = Math.max(8, Math.ceil(R.stop.t + 1));
  if (tr > 0) fills.push({ p: [[0, 0], [tr, 0], [tr, v0], [0, v0]], c: COL.react, a: .75 });
  if (k > r) fills.push({ p: [[r, 0], [k, 0], [k, vk], [r, v0]], c: COL.brake, a: .6 });
  lines.push({ p: [{ t: 0, v: v0 }, ...(k > r ? [{ t: r, v: v0 }] : []), { t: k, v: vk }] });
  if (t >= R.stop.t && !R.hit) {
    if (r > 0) texts.push({ t: r / 2, v: v0 / 2, s: `${one(R.xBrake)}`, size: 14 });
    texts.push({ t: r + (R.stop.t - r) / 3, v: v0 / 3.2, s: `${one(R.stop.x - R.xBrake)}`, size: 14 });
    if (names) { texts.push({ t: r + (R.stop.t - r) * .42, v: v0 * .82, s: abc ? L.brake(v0, d, one(R.stop.x - R.xBrake)) : '刹车距离', a: 'left', c: '#5b93ff' }, { t: .1, v: v0 * 1.22, s: abc ? L.react(v0, one(R.xBrake)) : '反应距离', a: 'left', c: COL.react }); }
  }
  return { t1: T1, v1: 40, vs: 10, ts: T1 > 16 ? 5 : 1, fills, lines, dots: [{ t: k, v: vk }], texts, note: abc ? L.note : undefined };
}
const go = (o) => { const R = runBrake({ settle: 1.7, ...o }); R.brakeN = o.brake; R.dec = Math.min(o.brake, P.ROADS[o.road || 'dry'].grip) / P.CAR.m; return R; };

// ---------------------------------------------------------------- 先看：两辆车并排刹
const A = go({ v: 10, brake: P.SOFT_BRAKE, lead: 1.2, settle: 4 }), Bq = go({ v: 20, brake: P.SOFT_BRAKE, lead: 1.2, settle: 1.8 });
const look = {
  t0: -1.2, T: Bq.stop.t + 1.8,
  frame(t) {
    const a = A.at(t), b = Bq.at(t), end = t > Bq.stop.t + .5, on = t >= 0, tri = (R, c, al) => { const k = Math.min(Math.max(t, 0), R.stop.t); return { p: [[0, 0], [k, 0], [k, R.at(k).v], [0, R.v0]], c, a: al }; };
    const labels = [], gap = Math.min(b.x - a.x, 15);   // 两辆车拉开以后，镜头先退一点，再跟着蓝车走
    if (t >= A.stop.t) labels.push({ x: 5, lane: 0, z: 3.2, text: `${one(A.stop.x)} 米`, cls: 'big' });
    if (t >= Bq.stop.t) labels.push({ x: 20, lane: 1, z: -.6, text: `${one(Bq.stop.x)} 米`, cls: 'big' });
    if (t > -1 && !end) labels.push({ x: a.x - 2.2, lane: 0, y: 1.75, text: `每秒 ${Math.round(a.v)} 米` }, { x: b.x - 2.2, lane: 1, y: 1.75, text: `每秒 ${Math.round(b.v)} 米`, cls: 'blue' });
    return {
      view: { cars: [{ s: a, lane: 0, color: COL.slow, brake: on }, { s: b, lane: 1, color: COL.fast, brake: on }], strips: [...trail(A, a), ...trail(Bq, b, { lane: 1 })], cam: { mode: end ? 'all' : 'follow', x: b.x - gap / 2 - .9, w: Math.max(13.5, 9.5 + Math.abs(gap)), a: -7, b: 44 }, labels },
      chart: { t1: 5, v1: 25, vs: 5, fills: [tri(Bq, COL.brake, .5), tri(A, COL.react, .95)], lines: [{ p: [{ t: 0, v: 20 }, { t: Math.min(Math.max(t, 0), 4), v: Bq.at(Math.max(t, 0)).v }] }, { p: [{ t: 0, v: 10 }, { t: Math.min(Math.max(t, 0), 2), v: A.at(Math.max(t, 0)).v }], w: 2.5 }], dots: [{ t: Math.min(Math.max(t, 0), 4), v: b.v }, { t: Math.min(Math.max(t, 0), 2), v: a.v }] },
      mini: { a: -10, b: 50 }, read: t < 0 ? '还没踩' : t < Bq.stop.t ? '刹车中' : '都停住了',
    };
  },
};

// ---------------------------------------------------------------- 为什么：切成 4 块，一块一块铺到路上
const CUT = [[[0, 20], [0, 20], [2, 10], [0, 10]], [[0, 10], [2, 10], [2, 0], [2, 0]], [[0, 10], [0, 10], [2, 0], [0, 0]], [[2, 10], [2, 10], [4, 0], [2, 0]]];
const TF = Bq.stop.t + .6, FLY = 1.1;
const why = {
  t0: 0, T: TF + 4 * FLY + 1,
  frame(t) {
    const b = Bq.at(Math.min(t, Bq.T)), k = Math.min(t, 4), cut = t >= TF - .3, u = CUT.map((_, i) => Math.max(0, Math.min(1, (t - TF - i * FLY) / (FLY * .92))));
    const down = u.filter((q) => q >= 1).length, z = [2.88, 3.4], lane = 0;
    return {
      view: { cars: [{ s: b, lane, color: COL.fast, brake: true }], strips: u.map((q, i) => ({ a: i * 10 + .12, b: i * 10 + 9.88, lane, c: i % 2 ? '#4a86f0' : COL.brake, dz: 1.28, w: .9, on: q >= 1 })).filter((s) => s.on), cam: { mode: t > 3.4 ? 'all' : 'follow', x: b.x, a: -6, b: 44 },
        labels: u.map((q, i) => ({ x: i * 10 + 5, z: 3.2, text: '10 米', cls: 'big', on: q >= 1 })).filter((s) => s.on) },
      chart: { t1: 5, v1: 25, vs: 5, fills: cut ? CUT.map((p, i) => ({ p, c: i % 2 ? '#4a86f0' : COL.brake, a: u[i] > 0 ? .12 : .8, edge: true })) : [{ p: [[0, 0], [k, 0], [k, 20 - 5 * k], [0, 20]], c: COL.brake, a: .6 }], lines: [{ p: [{ t: 0, v: 20 }, { t: k, v: 20 - 5 * k }] }], dots: cut ? [] : [{ t: k, v: 20 - 5 * k }], texts: cut ? [[.6, 13.2], [1.4, 6.6], [.6, 3], [2.6, 3]].map(([a, v], i) => ({ t: a, v, s: '10', a: 'center', c: u[i] > 0 ? '#8a97a2' : '#fff' })) : [] },
      mini: { a: -10, b: 50 }, read: down ? `铺了 ${down} 块，${down * 10} 米` : `每秒 ${Math.round(b.v)} 米`,
      fx: CUT.map((p, i) => ({ from: p, to: [[i * 10, z[0]], [i * 10 + 10, z[0]], [i * 10 + 10, z[1]], [i * 10, z[1]]], u: u[i], c: i % 2 ? '#4a86f0' : COL.brake, s: '10 米' })),
    };
  },
};

// ---------------------------------------------------------------- 第一关：70 米外有路障
const WALL = 70, best = (road) => { for (let v = 35; v >= 5; v -= 5) if (!go({ v, react: P.REACT, brake: P.FULL_BRAKE, road, wall: WALL }).hit) return v; return 0; };
const TOP = { dry: best('dry'), wet: best('wet'), ice: best('ice') }, got = new Set(); let road = 'wet';
const wallScene = (R, { names = false, onEnd } = {}) => ({
  t0: R.t0, T: R.T, onEnd,
  frame(t) {
    const s = R.at(t), stop = R.stop.t, end = t > stop + .5 && !R.hit, labels = [], b = R.xBrake;
    if (t >= stop && !R.hit) { labels.push({ x: b / 2, z: 3.2, text: names ? `反应距离 ${one(b)} 米` : `反应 ${one(b)} 米` }, { x: (b + R.stop.x) / 2, z: 3.2, text: names ? `刹车距离 ${one(R.stop.x - b)} 米` : `刹车 ${one(R.stop.x - b)} 米`, cls: 'big' }); }
    if (R.hit && t >= stop) labels.push({ x: WALL, lane: 0, y: 1.9, text: `撞上时每秒 ${one(R.hit)} 米`, cls: 'bad' });
    return { view: { road: R.road, wall: WALL, cars: [{ s, lane: 0, color: COL.fast, brake: t >= R.react }], strips: trail(R, s), cam: { mode: end ? 'all' : 'follow', x: Math.min(s.x, WALL), a: -7, b: 76 }, labels },
      chart: vt(R, t, { names }), mini: { a: -10, b: 80 }, read: t < 0 ? `每秒 ${R.v0} 米` : t < R.react ? '看见了，脚还没踩下' : t < stop ? `刹车中，每秒 ${Math.round(s.v)} 米` : R.hit ? '撞上了' : '停住了' };
  },
});
const s3 = slider('s3', (v) => `每秒 ${v} 米`, () => ready3());
let sc3;
const run3 = (v, r) => go({ v, react: P.REACT, brake: P.FULL_BRAKE, road: r, wall: WALL, lead: 1 });
const chips = () => { $('chips3').innerHTML = Object.keys(TOP).map((k) => `<span class="chip${got.has(k) ? ' on' : ''}">${P.ROADS[k].name}${got.has(k) ? ` 每秒 ${TOP[k]} 米` : ' 还没找到'}</span>`).join(''); };
function ready3() { sc3 = wallScene(run3(s3.v, road)); lab.show(sc3); $('say3').textContent = `${P.ROADS[road].name}，每秒 ${s3.v} 米，也就是表上的 ${Math.round(s3.v * 3.6)}。定好了就放行。`; }
function say3(R) {
  const b = R.xBrake, d = R.v0 * R.v0 / (2 * R.dec), all = b + d;
  if (R.hit) return `撞上了，撞的时候还有每秒 ${one(R.hit)} 米。要停住得有 ${one(all)} 米，差 ${one(all - WALL)} 米。拖时间轴倒回去看看。`;
  const left = WALL - all, tail = R.v0 === TOP[R.road] ? '再快一档就停不住了，这就是最快。' : '还有余地，加一档车速再来。';
  return `停住了：${one(b)} + ${one(d)} = ${one(all)} 米，${left < .05 ? '正好贴着路障' : `离路障还有 ${one(left)} 米`}。${tail}`;
}
$('road3').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { road = b.dataset.v; press($('road3'), b); ready3(); }));
$('go3').addEventListener('click', () => {
  const R = run3(s3.v, road);
  sc3 = wallScene(R, { onEnd: () => { $('say3').textContent = say3(R); if (!R.hit && R.v0 === TOP[R.road]) got.add(R.road); chips(); if (got.size === 3) $('say3').textContent = '三种路都找到了！路越滑，能开的车速越低。'; } });
  $('say3').textContent = '放行！'; lab.show(sc3, { play: true });
});
chips();

// ---------------------------------------------------------------- 第二关：自己踩
const V4 = 20, BALL = 45, tries = []; let run4 = null;
const ballAt = (t) => (t < 0 ? null : { x: BALL, z: Math.min(4.9, -5.6 + 3.3 * t), y: Math.abs(Math.sin(t * 5)) * .5 * Math.exp(-t * .8), r: 3.3 * Math.min(t, 3.2) / .4 });
const kp = (r) => { $('k4').innerHTML = [['你的反应', r ? one2(r.tr) : '？', '秒'], ['反应距离', r ? one(r.dr) : '？', '米'], ['刹车距离', r ? one(r.db) : '？', '米']].map(([a, b, c]) => `<div class="kpi"><span>${a}</span><b class="qx">${b}</b><small>${c}</small></div>`).join(''); };
const one2 = (x) => (Math.round(x * 100) / 100).toString();
const force = (d) => (d > .95 ? P.FULL_BRAKE : d * P.ROADS.dry.grip);
const ped = hold('pedal', () => { const r = run4; if (r && r.s.t < 0) { run4 = null; $('say4').textContent = '踩早了，球还没出来。再开一次。'; $('go4').hidden = false; lab.show(drive0); } });
ped.armed = () => !!run4;
const drive = (R, live) => ({
  t0: Math.max(R.t0, -1.5), T: R.f.length ? R.T : 0, live,
  frame(t) {
    const s = live ? run4?.s || R.last : R.at(t), tt = s.t, stop = s.v <= 0, tb = R.react ?? 99;
    const done = !live, strips = done ? trail(R, s) : [], labels = [];
    if (done && stop) labels.push({ x: R.xBrake / 2, z: 3.2, text: `反应 ${one(R.xBrake)} 米` }, { x: (R.xBrake + s.x) / 2, z: 3.2, text: `刹车 ${one(s.x - R.xBrake)} 米`, cls: 'big' });
    return { view: { cars: [{ s, lane: 0, color: COL.fast, brake: live ? ped.depth > 0 : tt >= tb }], ball: ballAt(tt), strips, cam: { mode: done && stop ? 'all' : 'drive', x: s.x, tilt: s.pitch, a: -7, b: Math.max(52, s.x + 6) }, labels },
      chart: done ? vt(R, Math.max(0, tt)) : { t1: 8, v1: 40, vs: 10, lines: tt > 0 ? [{ p: R.f.filter((q) => q.t >= 0).concat(s).map((q) => ({ t: q.t, v: q.v })) }] : [], dots: [{ t: Math.max(0, tt), v: s.v }] },
      mini: { a: -10, b: 80 }, read: `每秒 ${Math.round(s.v)} 米` };
  },
});
const idle = new Recorder(); idle.push(newCar({ x: -40, v: V4, t: -2 })); idle.v0 = V4; idle.road = 'dry'; idle.xBrake = 0; idle.react = 0;
const drive0 = { t0: 0, T: 0, frame: () => { const f = drive(idle, () => {}).frame(0); f.read = '等你开车'; return f; } };
$('go4').addEventListener('click', () => {
  const w = 1.6 + Math.random() * 2.6, n = Math.round(w / H), s = newCar({ t: -n * H, x: -V4 * n * H, v: V4 }), R = new Recorder(); R.push(s); R.v0 = V4; R.road = 'dry';
  let acc = 0, i = 0, hitB = false; run4 = { s, R }; const me = run4; $('go4').hidden = true; $('say4').textContent = '开着呢，盯住路边……'; kp(null);
  const sc = drive(R, (dt) => {
    if (run4 !== me) return; acc += dt;
    while (acc >= H && s.v > 0) {
      acc -= H; if (s.t >= -1e-9 && ped.depth > 0 && R.react == null) { R.react = s.t; R.xBrake = s.x; }
      stepCar(s, { brake: s.t >= -1e-9 ? force(ped.depth) : 0, road: 'dry' }); if (s.slip) R.brakeN = P.FULL_BRAKE; if (++i % 4 === 0) R.push(s); if (s.x > BALL) hitB = true;
      if (R.react == null && s.x > 100) break;
    }
    if (s.v <= 0 || (R.react == null && s.x > 100)) finish(me, hitB);
  });
  lab.show(sc);
});
function finish({ s, R }, hitB) {
  run4 = null; $('go4').hidden = false; $('go4').textContent = '再开一次';
  if (R.react == null) { $('say4').textContent = '一直没踩，车从球那里冲过去了。再来一次。'; lab.show(drive0); return; }
  R.push(s); for (let k = 0; k < 240 * 1.6; k++) { stepCar(s, {}); if (k % 4 === 0) R.push(s); }
  const r = { tr: R.react, dr: R.xBrake, db: s.x - R.xBrake }; R.dec = V4 * V4 / 2 / r.db; tries.push(r); kp(r);
  const avg = tries.reduce((a, b) => a + b.tr, 0) / tries.length;
  $('say4').textContent = `${hitB ? '冲过了球滚出来的地方。' : `停在球前面 ${one(BALL - s.x)} 米。`}你反应用了 ${one2(r.tr)} 秒，车已经走了 ${one(r.dr)} 米。${tries.length > 1 ? `${tries.length} 次平均 ${one2(avg)} 秒。` : ''}`;
  lab.show(drive(R), { end: true });
}
kp(null);

// ---------------------------------------------------------------- 课本叫法
const nameR = run3(20, 'wet'), named = wallScene(nameR, { names: true });
$('abc').addEventListener('click', () => { abc = !abc; $('abc').setAttribute('aria-pressed', abc); $('abct').hidden = !abc; $('abct').textContent = L.text; lab.dirty = true; if (STILL) lab.draw(0); });

// ---------------------------------------------------------------- 练习：摆牌子
let qs = [], qi = 0, good = 0, tried = false, cur = null, x6 = 50, sc6 = null;
const s6 = slider('s6', (v) => (cur?.kind === 'speed' ? `每秒 ${v} 米` : `第 ${v} 米`), (v) => put(v));
const pracView = (t, J) => {
  const q = cur, sp = q.kind === 'speed', v = sp ? x6 : q.v, off = q.from ?? x6, s = J ? J.rec.at(t) : newCar({ v, x: 0 }), car = { ...s, x: s.x + off }, done = J && t >= J.rec.stop.t, labels = [], pre = q.name === '会停在这';
  if (!sp) labels.push({ x: x6, z: 3.35, y: 3.4, text: `${q.name}：第 ${x6} 米`, cls: 'flag' });
  if (!pre) labels.push({ x: LINE, z: -3, text: '停车线' });
  if (done) labels.push({ x: J.stop, lane: 0, y: 1.9, text: `停在第 ${one(J.stop)} 米`, cls: J.ok ? 'good' : 'bad' });
  const strips = J ? trail(J.rec, s, { off, skid: false }) : []; if (!pre) strips.push({ a: LINE, b: LINE + .35, lane: 0, c: '#ffffff', w: 3.4, op: 1, thin: true });
  return { view: { cars: [{ s: car, lane: 0, color: COL.fast, brake: !!J && t >= q.react }], strips, flag: sp ? null : x6, cam: { mode: !J || done ? 'all' : 'follow', x: car.x, a: -6, b: 104 }, labels },
    chart: J ? vt(J.rec, t) : { t1: 8, v1: 40, vs: 10, lines: [{ p: [{ t: 0, v }, { t: .001, v }] }], dots: [{ t: 0, v }] }, mini: { a: -10, b: 105 }, read: `每秒 ${Math.round(s.v)} 米` };
};
function put(v) { x6 = v; s6.set(v); if (sc6?.J || lab.scene !== sc6) { ready6(); } lab.dirty = true; if (STILL) lab.draw(0); }
function ready6() { sc6 = { t0: 0, T: 0, frame: (t) => pracView(t, null) }; lab.show(sc6); lab.placing(cur.kind === 'flag' ? { min: 0, max: 100, set: put } : null); }
function ask() {
  cur = qs[qi]; tried = false; x6 = cur.kind === 'speed' ? 15 : 50; const e = s6.el; e.min = cur.kind === 'speed' ? 5 : 0; e.max = cur.kind === 'speed' ? 35 : 100; e.step = cur.kind === 'speed' ? 5 : 1; s6.set(x6);
  $('s6l').textContent = cur.kind === 'speed' ? '车速' : cur.name; $('pno').textContent = `第 ${qi + 1} 题，共 ${qs.length} 题`; $('pgood').textContent = `一次停准 ${good} 题`; $('pq').textContent = cur.q; $('say6').textContent = '想好了再放行。';
  $('next6').hidden = true; $('how6').open = false; $('howt').innerHTML = cur.how.map((s) => `<div>${s}</div>`).join(''); $('go6').hidden = false; if (sec.now === 'b6') ready6(); else sc6 = null;
}
function fresh() { const r = rng(); qs = TASKS.map((f) => f(r)); qi = 0; good = 0; ask(); }
$('go6').addEventListener('click', () => {
  const J = judge(cur, x6); J.rec.dec = cur.d; $('say6').textContent = '放行！';
  sc6 = { J, t0: J.rec.t0, T: J.rec.T, frame: (t) => pracView(t, J), onEnd: () => {
    const far = one(Math.abs(J.miss)), pre = cur.name === '会停在这';
    $('say6').textContent = J.ok ? '停准了！' : pre ? `车停在第 ${one(J.stop)} 米，和牌子差 ${far} 米。改一改再放行。` : J.miss > 0 ? `冲过线 ${far} 米。改一改再放行。` : `离线还差 ${far} 米就停了。改一改再放行。`;
    if (J.ok) { if (!tried) good++; $('go6').hidden = true; $('next6').hidden = false; $('next6').textContent = qi + 1 < qs.length ? '下一题' : '再来一组，数字会变'; $('how6').open = true; $('pgood').textContent = `一次停准 ${good} 题`;
      if (qi + 1 === qs.length) { const b = Math.max(good, loadProgress().k12?.best || 0); saveProgress('k12', { done: true, best: b }); $('say6').textContent = `停准了！4 题做完，一次停准 ${good} 题，最好成绩 ${b} 题。`; } }
    tried = true;
  } };
  lab.show(sc6, { play: true }); lab.placing(cur.kind === 'flag' ? { min: 0, max: 100, set: put } : null);
});
$('next6').addEventListener('click', () => { if (++qi < qs.length) ask(); else fresh(); });

// ---------------------------------------------------------------- 讲到哪一段，画面换到哪一段
$('go1').addEventListener('click', () => lab.show(look, { play: true }));
$('go2').addEventListener('click', () => lab.show(why, { play: true }));
// 提前点了那一段的按钮、画面已经是它的了，就不打断
const enter = (mine, f) => () => {
  if (mine()) return;
  if (run4) { run4 = null; $('go4').hidden = false; $('say4').textContent = '刚才那趟没开完。按“开车”再来。'; }
  lab.host.classList.remove('placing'); f();
};
const sec = follow({
  b1: enter(() => lab.scene === look, () => lab.show(look, { play: true })), b2: enter(() => lab.scene === why, () => lab.show(why, { play: true })),
  b3: enter(() => sc3 && lab.scene === sc3, () => ready3()), b4: enter(() => !!run4, () => lab.show(drive0)),
  b5: enter(() => false, () => lab.show(named, { play: true })), b6: enter(() => sc6 && lab.scene === sc6, () => { if (cur) ready6(); }),
});
fresh();
// 截图和自检用
window.__lab = { lab, look, why, named, wallScene, run3, judge, TOP, go, drive, drive0, get q() { return cur; }, put, KIDS };
