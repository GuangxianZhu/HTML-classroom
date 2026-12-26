// 启 25 · 弯道为什么限速：10 和 20 各过一次 → 两个 2 倍 → 三种路找最快 → 急弯自己踩油门 → 算 → 练习
import { open, sections, practice, chips, hold, $, one, press, P, Moves, Sim, T, txt, RED } from './lab.js';
import { TASKS, judge, pathOf, need } from './k25.tasks.js';
import { L } from './k25.letters.js';
const lab = open(25, L), { runTurn, newTurn, stepTurn, turnRec, lay } = Moves, CAMS = [['chase', '跟着车看'], ['top', '从天上看'], ['in', '坐在车里看']], PAINT = '#1c4f9e', C = { dry: '#6d7478', wet: '#2f6fb5', ice: '#5aa7c7' };
const topCam = (p) => { const e = p.at(p.end + 10), a = p.at(p.lead + p.r * p.arc / 2), x0 = -26, x1 = Math.max(e.x, a.x), y1 = e.y; return { c: [(x0 + x1) / 2, y1 / 2 - 4], w: x1 - x0 + 30, h: y1 + 44 }; };
/** 图：横着是车速，竖着是要的力；量到的点一个一个落上去，虚线是这种路最多能抓多少 */
const chart = ({ pts = [], now, grip, road, v1 = 40, r }) => ({ xy: true, x1: v1, xs: 10, xl: '车速（每秒几米）→', y1: 10000, ys: 2000, note: '↑ 拐弯要的力（牛）', bands: grip ? [{ y: grip, right: true, c: C[road], s: `${P.ROADS[road].name}最多 ${grip} 牛` }] : [], lines: now ? [{ p: Array.from({ length: 21 }, (_, i) => [now.v * i / 20, need(now.v * i / 20, r)]), c: RED, a: .35, w: 2 }] : [], dots: [...pts.map((p) => ({ x: p.v, y: Math.min(p.F, 10000), c: p.out ? '#a8352a' : '#17704b', r: 6 })), ...(now ? [{ x: now.v, y: Math.min(now.F, 10000), c: RED, r: 6 }] : [])], texts: pts.slice(-4).map((p) => ({ x: p.v, y: Math.min(p.F, 9200), s: `${Math.round(p.F)}${p.out ? '，冲出去' : ''}`, dx: 9, dy: 4 })) });
const run = (R, { pts = [], grip, rate = 1, r }) => ({ t0: 0, T: R.T, rate, frame(t) {
  const s = R.at(t), top = (lab.camMode || (t >= R.T - 1e-6 ? 'top' : 'chase')) === 'top', out = R.slideT != null && t >= R.slideT, inB = s.F > 50, l = [-Math.sin(s.psi), 0, -Math.cos(s.psi)], big = top ? 9 : 1, tail = R.f.filter((q) => q.t <= t);
  const labels = inB && !top ? [{ x: s.x + l[0] * (1.4 + s.F / 2000), y: 2.2, z: -s.y + l[2] * (1.4 + s.F / 2000), text: `${Math.round(s.F)} 牛` }] : []; if (out) labels.push({ x: s.x, y: 3, z: -s.y, text: `要 ${Math.round(R.need)} 牛，抓不住了`, cls: 'bad' });
  return { view: { world: 'curve', path: R.path, road: R.road, cams: CAMS, cam: { mode: t >= R.T - 1e-6 ? 'top' : 'chase', ...topCam(R.path) }, car: { s, color: PAINT }, trail: top ? tail.map((q) => [q.x, q.y]) : [], skid: tail.filter((q) => R.slideT != null && q.t >= R.slideT).map((q) => [q.x, q.y, q.psi]), arrows: inB ? [{ at: [s.x, top ? 2.5 : 1.6, -s.y], dir: l, len: s.F / 1000 * (top ? 3.2 : .62), c: RED, w: .1 * (top ? 7 : 1.2), front: true }] : [], labels }, chart: chart({ pts, now: inB || t >= R.T - 1e-6 ? { v: R.v0, F: R.need } : null, grip: P.ROADS[R.road].grip, road: R.road, r: r || R.path.r }), read: out ? '推头，冲出弯道' : `每秒 ${one(s.v)} 米` };
} });

// ---------------------------------------------------------------- 先看
const pts1 = [], go1 = (v) => { const R = runTurn({ v, path: pathOf(100) }), sc = run(R, { pts: pts1 }); return { ...sc, onEnd: () => { if (!pts1.some((p) => p.v === v)) { pts1.push({ v, F: R.need }); lab.dirty = true; } } }; };
let look = go1(20); pts1.push({ v: 10, F: 1000 });
$('v1').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { look = go1(+b.dataset.v); lab.show(look, { play: true }); }));

// ---------------------------------------------------------------- 为什么：先变长，再多转，红的那段是 4 倍（用半径 50 米的弯，角度大一点看得清）
const arw = (g, x0, y0, x1, y1, c, w = 4) => { const a = Math.atan2(y1 - y0, x1 - x0), n = Math.hypot(x1 - x0, y1 - y0), h = Math.min(12, n * .6); if (n < 2) return; g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * h * .8, y1 - Math.sin(a) * h * .8); g.stroke(); g.beginPath(); g.moveTo(x1, y1); for (const d of [2.7, -2.7]) g.lineTo(x1 + Math.cos(a + d) * h, y1 + Math.sin(a + d) * h); g.fill(); };
const tight = lay({ r: 50, arc: 1.6, lead: 30, out: 40 }), RW = runTurn({ v: 20, path: tight }), ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const why = { t0: 0, T: 6.5, frame(t) {
  const a = ease((t - .8) / 1.4), b = ease((t - 2.8) / 1.6), f = run(RW, {}).frame(1.7 + t * .55), step = t < .8 ? '每秒 10 米' : t < 2.8 ? '第一个 2 倍：箭头长一倍' : t < 4.6 ? '第二个 2 倍：多转一倍' : '红的那段是 4 倍';
  f.read = step; f.chart = { draw(g, w, h) {
    const k = Math.min((h - 50) / 9.4, w * .3 / 21), y0 = h - 18, one1 = (ox, v, th, name) => { const L1 = v * k * 1; arw(g, ox, y0, ox + L1, y0, '#98a3ab', 4); const x2 = ox + Math.cos(th) * L1, y2 = y0 - Math.sin(th) * L1; arw(g, ox, y0, x2, y2, T.v, 4); arw(g, ox + L1, y0, x2, y2, RED, 5); txt(g, name, ox, 16, { c: T.ink, size: 12.5, w: 700 }); return [ox + L1, y0 - Math.sin(th / 2) * L1]; };
    const p = one1(w * .06, 10, .2, '每秒 10 米'), q = one1(w * .46, 10 + 10 * a, .2 + .2 * b, a < .5 ? '同一个弯' : '每秒 20 米'); txt(g, '1 份', p[0] + 8, p[1] + 4, { c: T.F, size: 14, w: 700 }); txt(g, t > 4.5 ? '4 份' : t > 2.3 && t < 2.9 ? '2 份' : '', q[0] + 8, q[1] + 4, { c: T.F, size: 16, w: 700 }); txt(g, '灰：1 秒前　绿：现在　红：要补的', w - 8, h - 3, { c: T.ink3, size: 11, a: 'right' });
  } }; return f;
} };
$('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 第一关
const TOP = Object.fromEntries(['dry', 'wet', 'ice'].map((k) => [k, [35, 30, 25, 20, 15, 10, 5].find((v) => need(v, 100) <= P.ROADS[k].grip)])), got = new Set(), pts3 = []; let road = 'wet', sc3 = null;
const s3 = $('s3'), chip3 = () => chips('chips3', Object.keys(TOP).map((k) => [`${P.ROADS[k].name}${got.has(k) ? ` 每秒 ${TOP[k]} 米` : ' 还没找到'}`, got.has(k)])), show3 = () => { $('s3o').textContent = `每秒 ${s3.value} 米`; };
const run3 = (v, rd, quiet) => { const R = runTurn({ v, path: pathOf(100), road: rd }), sc = run(R, { pts: pts3 }); sc3 = quiet ? { ...sc, T: 0 } : { ...sc, onEnd: () => { if (!pts3.some((p) => p.v === v && p.out === !!R.out)) pts3.push({ v, F: R.need, out: !!R.out }); if (!R.out && v === TOP[rd]) got.add(rd); chip3(); lab.dirty = true;
  $('say3').textContent = got.size === 3 ? '三种路都找到了！绿点连起来是一条越来越陡的弯线。' : R.out ? `要 ${Math.round(R.need)} 牛，${P.ROADS[rd].name}只有 ${P.ROADS[rd].grip} 牛。前轮抓不住，车头推着往外冲。` : v === TOP[rd] ? `用了 ${Math.round(R.need)} 牛，过去了。再快一档就不行了。` : `只用了 ${Math.round(R.need)} 牛，还有余地，加一档再来。`; } }; lab.show(sc3, { play: !quiet }); };
$('road3').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { road = b.dataset.v; press($('road3'), b); run3(+s3.value, road, true); }));
s3.addEventListener('input', () => { show3(); run3(+s3.value, road, true); }); show3(); chip3(); $('go3').addEventListener('click', () => { $('say3').textContent = '放行！'; run3(+s3.value, road); });

// ---------------------------------------------------------------- 第二关：自己踩油门
const bend4 = lay({ r: P.BEND.tight, arc: 1.8, lead: 60, out: 20 }), ped = hold('pedal'); let run4 = null, best = 0, sc4 = null; ped.armed = () => !!run4;
const kpi = (r) => { $('k4').innerHTML = [['弯里最快', r ? one(r.v) : '？', '米每秒'], ['要的力', r ? Math.round(r.F) : '？', '牛'], ['最好成绩', best ? one(best) : '？', '米每秒']].map(([a, b, c]) => `<div class="kpi"><span>${a}</span><b class="qx">${b}</b><small>${c}</small></div>`).join(''); }; kpi(null);
const live4 = (s, R) => { const sc = run(Object.assign(R, { v0: s.v, need: s.need, road: 'dry', path: bend4 }), {}); const f = sc.frame(R.T); f.view.cam = { mode: 'chase' }; f.view.trail = []; f.chart = chart({ now: { v: s.v, F: need(s.v, 50) }, grip: 8000, road: 'dry', r: 50 }); const d = bend4.lead - s.s; f.read = `每秒 ${one(s.v)} 米${d > 0 ? `，离弯道 ${Math.ceil(d)} 米` : ''}`; return f; };
const start4 = () => { const s = newTurn(bend4, 10), R = turnRec(); R.push(s); return { s, R }; }, idle4 = () => { const { s, R } = start4(); return { t0: 0, T: 0, frame: () => live4(s, R) }; };
$('go4').addEventListener('click', () => {
  const me = run4 = start4(), { s, R } = me; let acc = 0, i = 0, top = 0, F = 0; $('go4').hidden = true; $('say4').textContent = '按住油门加速，觉得够快了就松开。'; kpi(null);
  sc4 = { t0: 0, T: 0, live: (dt) => { if (run4 !== me) return; acc += dt; while (acc >= Sim.H) { acc -= Sim.H; stepTurn(s, bend4, { grip: P.ROADS.dry.grip, gas: ped.depth > 0 }); if (s.need > 0) { top = Math.max(top, s.v); F = Math.max(F, s.need); } if (s.slid) R.slideT ??= s.t; if (++i % 4 === 0) R.push(s); if (s.v <= 0 || (!s.slid && s.s > bend4.len) || (s.slid && (s.off > 26 || s.ran > 110))) { end4(me, top, F); return; } } }, frame: () => live4(s, R) }; lab.show(sc4);
});
function end4({ s, R }, v, F) {
  run4 = null; $('go4').hidden = false; $('go4').textContent = '再来一次'; R.push(s); Object.assign(R, { v0: v, need: F, road: 'dry', path: bend4, out: s.slid }); if (!s.slid) best = Math.max(best, v); kpi({ v, F });
  $('say4').textContent = s.slid ? `轮胎抓不住了，车头推着往外跑。每秒 ${one(v)} 米要 ${Math.round(F)} 牛，干路最多 8000 牛。` : v > 19 ? `漂亮！每秒 ${one(v)} 米，离每秒 20 米的极限只差一点。` : `过去了。弯里每秒 ${one(v)} 米，还能再快一点。`; sc4 = run(R, { r: 50 }); lab.show(sc4, { end: true });
}
const prac = practice(25, lab, { TASKS, judge, scene: (q, x, J) => (J ? run(J.rec, {}) : { ...run(runTurn({ v: q.kind === 'speed' ? x : q.v, path: pathOf(q.kind === 'speed' ? q.r : x), road: q.road }), {}), T: 0 }) });
const sum = run(runTurn({ v: 20, path: pathOf(50) }), {});
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, () => run3(+s3.value, road, true)], b4: [() => !!run4, () => { sc4 = idle4(); lab.show(sc4); }], b5: [() => false, () => lab.show(sum, { play: true })], b6: [prac.mine, prac.enter] }, () => { if (run4) { run4 = null; $('go4').hidden = false; $('say4').textContent = '刚才那趟没开完。按“出发”再来。'; } });
window.__lab = { lab, prac, run3, TOP, ped, sc: { look, why, sum }, get run4() { return run4; } };
