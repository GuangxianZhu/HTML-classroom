// 启 24 · 拐弯也算速度在变：圆圈上的两个箭头 → 前后速度叠起来差的那段朝里 → 摆门让车滑进绿圈 → 坐在车里 → 说清楚 → 练习
import { open, sections, practice, chips, $, P, Moves, Sim, T, txt, ORANGE, RED } from './lab.js';
import { TASKS, judge, PATH, GRID, arcOf, slideTo, goalOf, release } from './k24.tasks.js';
import { L } from './k24.letters.js';
const lab = open(24, L), { v, r } = P.RING, CAMS = [['chase', '跟着车看'], ['top', '从天上看'], ['in', '坐在车里看']], WHITE = '#e8ebec', TOP = { c: [0, 25], w: 92, h: 66 };
const full = Moves.runTurn({ v, path: PATH, laps: 1.05 });
const arrows = (s, big, F = s.F) => { const f = [Math.cos(s.psi), 0, -Math.sin(s.psi)], l = [-Math.sin(s.psi), 0, -Math.cos(s.psi)], k = big ? 2.1 : 1, w = big ? .38 : .1, y = big ? 2.4 : 1.75; return [{ at: [s.x, y, -s.y], dir: f, len: v * .5 * k, c: T.v, w, front: true }, ...(F > 50 ? [{ at: [s.x, y, -s.y], dir: l, len: F / 1000 * k, c: RED, w, front: true }] : [])]; };
const arw = (g, x0, y0, x1, y1, c, w = 4) => { const a = Math.atan2(y1 - y0, x1 - x0), n = Math.hypot(x1 - x0, y1 - y0), h = Math.min(13, n * .6); if (n < 2) return; g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * h * .8, y1 - Math.sin(a) * h * .8); g.stroke(); g.beginPath(); g.moveTo(x1, y1); for (const d of [2.7, -2.7]) g.lineTo(x1 + Math.cos(a + d) * h, y1 + Math.sin(a + d) * h); g.fill(); };
/** 图：左边速度表，右边 1 秒前后的两个速度箭头叠在一起，差的那段是红的 */
const diagram = (R, t) => ({ draw(g, w, h) {
  const s = R.at(t), p = R.at(Math.max(0, t - 1)), cx = Math.min(w * .2, 110), cy = h * .56, rr = Math.min(h * .34, w * .13), A = (q) => Math.PI * (.85 + 1.3 * q / 20); g.lineWidth = 7; g.strokeStyle = T.line; g.beginPath(); g.arc(cx, cy, rr, A(0), A(20)); g.stroke(); g.strokeStyle = T.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(A(s.v)) * rr * .86, cy + Math.sin(A(s.v)) * rr * .86); g.stroke();
  txt(g, `每秒 ${Math.round(s.v)} 米`, cx, cy + rr * .62 + 8, { c: T.ink, size: 13, w: 700, a: 'center' }); txt(g, '速度表：一直没动', cx, 16, { c: T.ink3, size: 12, w: 700, a: 'center' });
  const ox = w * .62, oy = h * .58, L2 = Math.min(h * .4, w * .26), e = (q) => [ox + Math.cos(q.psi) * L2, oy - Math.sin(q.psi) * L2], a = e(p), b = e(s); txt(g, w < 500 ? '1 秒前和现在' : '1 秒前和现在的速度，尾巴对齐', w < 500 ? w * .4 : ox, 16, { c: T.ink3, size: 12, w: 700, a: w < 500 ? 'left' : 'center' });
  if (t > .02) arw(g, ox, oy, a[0], a[1], '#98a3ab', 5); arw(g, ox, oy, b[0], b[1], T.v, 5); if (s.k > 0 && !s.slid) { arw(g, a[0], a[1], b[0], b[1], RED, 4); const m = [(a[0] + b[0]) / 2 - ox, (a[1] + b[1]) / 2 - oy]; txt(g, '变的这段，朝着圆心', ox - m[0] * .45, oy - m[1] * .45 + 4, { c: T.F, size: 12, w: 700, a: 'center' }); } else txt(g, '没有力，箭头不变', ox, h - 8, { c: T.F, size: 12, w: 700, a: 'center' });
} });
const lap = (rate, mode, T1 = full.T) => ({ t0: 0, T: T1, rate, frame(t) { const s = full.at(t), top = lab.camMode ? lab.camMode === 'top' : mode === 'top', labels = top ? [{ x: s.x - Math.sin(s.psi) * 9, y: 2, z: -(s.y + Math.cos(s.psi) * 9), text: '力，朝着圆心' }, { x: s.x + Math.cos(s.psi) * 12, y: 2, z: -(s.y + Math.sin(s.psi) * 12), text: '速度', cls: 'good' }] : []; return { view: { world: 'curve', path: PATH, cams: CAMS, cam: { mode, ...TOP }, car: { s, color: WHITE }, trail: full.f.filter((q) => q.t <= t).map((q) => [q.x, q.y]), arrows: lab.camMode === 'in' ? [] : arrows(s, top), labels }, chart: diagram(full, t), read: `每秒 ${v} 米，力 ${Math.round(s.F)} 牛` }; } });
const look = lap(1, 'chase'), why = lap(.5, 'top', 9);
$('go1').addEventListener('click', () => lab.show(look, { play: true })); $('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 摆门
const GOALS = [[15, 34], [35, 36], [50, 30]].map(([g, d]) => ({ g, ...slideTo(g, d) })), got = new Set(); let gi = 0, x3 = 30, sc3 = null, J3 = null;
const ringScene = ({ goal, gate, J }) => ({ t0: 0, T: J ? Math.min(J.rec.T, J.ok ? J.tn : J.rec.T) : 0, rate: J && J.rec.cut.t > 8 ? 2 : 1.5, frame(t) {
  const s = J ? J.rec.at(t) : Sim.newCar({ ...PATH.at(0), v, k: 1 / r, F: 4000 }), end = J && t >= Math.min(J.rec.T, J.ok ? J.tn : 1e9) - 1e-6, cut = J && t >= J.rec.cut.t, q = PATH.at(arcOf(gate)), labels = [{ x: q.x + Math.sin(q.psi) * 7, y: 1, z: -(q.y - Math.cos(q.psi) * 7), text: `第 ${gate} 格`, cls: 'flag' }]; if (gate > 2 && gate < 58) labels.push({ x: 0, y: 0, z: 6, text: '第 0 格' }); if (end) labels.push({ x: goal.x, y: 1, z: -goal.y - 6, text: J.ok ? '进去了' : `差 ${Math.round(J.near)} 米`, cls: J.ok ? 'good' : 'bad' });
  return { view: { world: 'curve', path: PATH, cam: { mode: 'top', c: [0, 25], w: 100, h: 92 }, car: { s, color: WHITE }, gate: arcOf(gate), goal, trail: J ? J.rec.f.filter((k) => k.t <= t).map((k) => [k.x, k.y]) : [], arrows: arrows(s, true, cut ? 0 : 4000), labels }, chart: J ? diagram(J.rec, t) : { draw(g, w, h) { txt(g, '放行以后，这里画出速度箭头', w / 2, h / 2, { c: T.ink3, size: 13, a: 'center' }); } }, read: !J ? '还没放行' : cut ? '没有力了，直直滑' : '力一直朝着圆心' };
} });
const dragRing = (put) => ({ min: 0, max: 59, set: put, map: (p) => { const a = Math.atan2(p.x, r + p.z); return ((Math.round(a / (2 * Math.PI) * GRID)) % GRID + GRID) % GRID; } });
const chip3 = () => chips('chips3', GOALS.map((g, i) => [`绿圈 ${i + 1}`, got.has(i)]));
const ready3 = () => { J3 = null; sc3 = ringScene({ goal: GOALS[gi], gate: x3 }); lab.show(sc3); lab.placing(dragRing(put3)); };
const put3 = (x) => { x3 = x; $('s3').value = x; $('s3o').textContent = `第 ${x} 格`; ready3(); };
$('s3').addEventListener('input', () => put3(+$('s3').value)); $('s3o').textContent = '第 30 格'; chip3();
$('go3').addEventListener('click', () => {
  if (J3?.ok && got.size < 3) { gi = [0, 1, 2].find((i) => !got.has(i)); $('go3').textContent = '放行'; $('say3').textContent = '换了一个绿圈。门该挪到哪？'; ready3(); return; }
  if (got.size === 3) { got.clear(); gi = 0; $('go3').textContent = '放行'; chip3(); }
  const J = J3 = release(x3, GOALS[gi]); $('say3').textContent = '放行！'; sc3 = { ...ringScene({ goal: GOALS[gi], gate: x3, J }), onEnd: () => { if (J3 !== J) return; if (J.ok) { got.add(gi); chip3(); $('go3').textContent = got.size < 3 ? '下一个绿圈' : '从头再来'; $('say3').textContent = got.size < 3 ? '进去了！力一没，车就照着那一刻的方向直直走。' : '三个都进去了！车没有往外甩，也没有接着转。'; } else $('say3').textContent = `差 ${Math.round(J.near)} 米。看蓝线：车是擦着圆圈的边，直直出去的。`; } };
  lab.show(sc3, { play: true }); lab.placing(dragRing(put3));
});

// ---------------------------------------------------------------- 车里的人：想直直走，车拐走了，门顶住他
const T4 = 5, sit = { t0: 0, T: T4, rate: .4, frame(t) {
  const s = full.at(t), W = 5.6, H = 3;
  return { view: { world: 'curve', path: PATH, cams: [['top', '从天上看'], ['in', '坐在车里看']], cam: { mode: 'top', ...TOP, w: 46, h: 40, c: [s.x, s.y + 3] }, car: { s, color: WHITE }, trail: full.f.filter((q) => q.t <= t).map((q) => [q.x, q.y]), arrows: lab.camMode === 'in' ? [] : arrows(s, false).slice(1), labels: [] }, read: '下面是车里的样子',
    chart: { draw(g, w, h) {                         // 车厢俯视：人先直直走（相对车往右漂），碰到右门后被门推着拐
      const k = Math.min(w / (W + 4), h / H), cx = w * .44, cy = h * .54, drift = .5 * v * v / r * Math.max(0, t - .6) ** 2, side = Math.min(.55, drift), touch = drift >= .55, by = cy + side * k; g.fillStyle = T.panel2; g.strokeStyle = T.ink3; g.lineWidth = 2; g.beginPath(); g.roundRect(cx - 2.2 * k, cy - .85 * k, 4.4 * k, 1.7 * k, .45 * k); g.fill(); g.stroke(); for (const [a, b] of [[-1, -.4], [-1, .4], [.1, -.4]]) { g.fillStyle = T.line; g.fillRect(cx + a * k - .3 * k, cy + b * k - .28 * k, .6 * k, .56 * k); } g.fillStyle = touch ? RED : T.ink3; g.fillRect(cx - .5 * k, cy + .82 * k, 1.3 * k, touch ? 6 : 3);
      g.fillStyle = ORANGE; g.beginPath(); g.arc(cx + .15 * k, by, .24 * k, 0, 7); g.fill(); if (touch) arw(g, cx + .15 * k, by - .24 * k, cx + .15 * k, by - 1.05 * k, RED, 4); txt(g, '车头 →', cx + 2.3 * k, cy + 4, { c: T.ink3, size: 12 }); txt(g, t < .6 ? '还没拐弯' : touch ? '车门顶住他，往弯里推' : '他直直走，车往左拐走了', w / 2, 15, { c: touch ? T.F : T.ink, size: 13, w: 700, a: 'center' });
    } } };
} };
$('go4').addEventListener('click', () => lab.show(sit, { play: true }));

const prac = practice(24, lab, { TASKS, judge, scene: (q, x, J) => ringScene({ goal: goalOf(q, x), gate: q.kind === 'gate' ? x : q.gate, J }), place: (q, put) => (q.kind === 'gate' ? dragRing(put) : { min: 0, max: 59, set: put, map: (p) => { const c = PATH.at(arcOf(q.gate)), a = Math.atan2(-p.z - c.y, p.x - c.x); return ((Math.round(a / (2 * Math.PI) * GRID)) % GRID + GRID) % GRID; } }), note: '橙色门和绿圈都能直接在画面上拖。' });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => lab.scene === sit, () => lab.show(sit, { play: true })], b5: [() => false, () => lab.show(why, { play: true })], b6: [prac.mine, prac.enter] });
window.__lab = { lab, prac, put3, GOALS, sc: { look, why, sit } };
