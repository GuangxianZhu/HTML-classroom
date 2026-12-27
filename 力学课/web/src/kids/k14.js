// 启 14 · 不踩油门，车为什么会停：被拖着停下 → 一点不拖就不停 → 自己铺路 → 踩住油门稳住 → 起名字“力” → 练习
import { open, sections, practice, chips, hold, $, one, P, Sim, T, COL, RED } from './lab.js';
import { Push, drive, vt, trace, still, fa, Z } from './push.js';
import { TASKS, judge, UNIT } from './k14.tasks.js';
import { L } from './k14.letters.js';
const lab = open(14, L), { runCoast, runPush } = Push, C = { sand: '#cfb27a', tar: '#5d6064', ice: '#cfe6f3' }, NAME = Object.fromEntries(Object.entries(P.ROLL).map(([k, r]) => [k, r.name])), grid = (F) => `${one(F / UNIT)} 格`;
const pave = (k, a, b, lane = 0) => (k === 'tar' ? [] : [{ a, b, lane, c: C[k], w: 3.7, op: 1 }]);

const R1 = runCoast({ v: 10, legs: [[1e9, 2]] }), look = drive([{ R: R1, unit: () => '往后拖', tag: (s, t, d) => d && { text: '停在第 25 米', cls: 'big' } }], { per: 900, b: 30, vt: { t1: 6, v1: 12, vs: 2 } });
const free = runPush({ v: 10, T: 21 }), ice = runCoast({ v: 10, legs: [[1e9, .5]] }), why = drive([{ R: free, lane: 0, color: COL.fast, c: '#1c4f9e', s: '一点不拖', dy: -8, tag: () => '一点不拖' }, { R: ice, lane: 1, color: '#e8e9e6', c: T.v, s: '冰面', dy: 14, unit: () => '拖一点点', tag: (s, t, d) => (d ? { text: '停在第 100 米', cls: 'flag' } : '冰面') }], { per: 500, rate: 3, b: 210, w: 15, strips: [...pave('ice', -40, 330, 1), ...pave('ice', -40, 330, 0)], vt: { t1: 22, ts: 2, v1: 14, vs: 2 }, read: (t, c) => `近的车每秒 ${one(c[0].s.v)} 米，远的 ${one(c[1].s.v)} 米` });
$('go1').addEventListener('click', () => lab.show(look, { play: true })); $('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 铺路
const pick = ['tar', 'tar', 'tar'], goals = [40, 28], hit = new Set(), B3 = [...$('pave3').querySelectorAll('button')]; let sc3 = null;
const legs = () => [...pick.map((k, i) => [10 * (i + 1), P.ROLL[k].a]), [1e9, 2]], strips3 = () => pick.flatMap((k, i) => pave(k, 10 * i, 10 * i + 10)), names = () => B3.forEach((b, i) => { b.textContent = `第 ${i + 1} 段：${NAME[pick[i]]}`; }), chip3 = () => chips('chips3', goals.map((g) => [`停在第 ${g} 米${hit.has(g) ? '' : ' 还没有'}`, hit.has(g)]));
const pave3 = () => { const R = runCoast({ v: 10, legs: legs() }), g = goals.find((q) => !hit.has(q)) ?? 28; return [R, drive([{ R, unit: grid, tag: (s, t, d) => d && { text: `停在第 ${one(R.halt.x)} 米`, cls: Math.abs(R.halt.x - g) < 1 ? 'good' : 'bad' } }], { per: 1700, b: 52, flag: g, strips: strips3(), cam: { mode: 'follow' }, vt: { t1: 10, v1: 12, vs: 2 } })]; };
const ready3 = () => { names(); sc3 = still(pave3()[1]); lab.show(sc3); }; B3.forEach((b, i) => b.addEventListener('click', () => { const K = ['tar', 'ice', 'sand']; pick[i] = K[(K.indexOf(pick[i]) + 1) % 3]; ready3(); })); names(); chip3();
$('go3').addEventListener('click', () => { const [R, sc] = pave3(); $('say3').textContent = '放行！'; sc3 = { ...sc, onEnd: () => { const x = R.halt.x, g = goals.find((q) => Math.abs(q - x) < 1), all = g && hit.add(g).size === 2; chip3(); $('say3').textContent = all ? '两个路口都停准了！冰面几乎不拖，沙地一拖就停。' : g ? `停在第 ${g} 米！再试试停在第 ${goals.find((q) => !hit.has(q))} 米。` : `停在第 ${one(x)} 米。想滑远一点，就铺得更滑。`; } }; lab.show(sc3, { play: true }); });

// ---------------------------------------------------------------- 踩住油门稳住
const ped = hold('pedal'), DRAG = 2 * UNIT; let run4 = null, sc4 = null, best = 0; ped.armed = () => !!run4;
const kpi = (v, k) => { $('k4').innerHTML = [['车速', `每秒 ${one(v)}`, '米'], ['连着稳住', one(k), '秒'], ['最久', one(best), '秒']].map(([a, b, c]) => `<div class="kpi"><span>${a}</span><b class="qv">${b}</b><small>${c}</small></div>`).join(''); }; kpi(10, 0);
const push4 = () => (ped.depth ? (ped.depth - .4) / .6 * 5 * UNIT + 200 : 0);
const frame4 = (s, R, live) => { const u = Math.max(0, s.t - 14), f = drive([{ R: { T: 1e9, at: () => s, f: R.f }, unit: grid }], { per: 1500, b: 200, mini: false, chart: () => ({ t1: Math.max(16, Math.ceil(s.t) + 2), ts: 2, v1: 20, vs: 5, fills: [{ p: [[0, 9], [Math.max(16, Math.ceil(s.t) + 2), 9], [Math.max(16, Math.ceil(s.t) + 2), 11], [0, 11]], c: '#17a05f', a: .22 }], lines: [{ p: trace(R, s.t), c: T.v }], dots: [{ t: s.t, v: s.v, c: T.v }], texts: [{ t: .2, v: 11.6, a: 'left', s: '目标：稳在这一条里', c: '#17704b' }] }) }).frame(0); return f; };
const fresh4 = () => { const s = { t: 0, x: 0, v: 10, wheel: 0, pitch: 0, push: 0, drag: DRAG, crush: 0 }, R = new Sim.Recorder(['x', 'v', 'wheel', 'pitch']); R.push(s); return { s, R }; }, idle4 = () => { const { s, R } = fresh4(); return { t0: 0, T: 0, frame: () => frame4(s, R) }; };
$('go4').addEventListener('click', () => {
  const me = run4 = fresh4(), { s, R } = me; let acc = 0, i = 0, ok = 0; $('go4').hidden = true; $('say4').textContent = '踩得太深会变快，踩得太浅会变慢。';
  const end = (win) => { run4 = null; $('go4').hidden = false; $('go4').textContent = '再来一次'; R.push(s); $('say4').textContent = win ? '稳住了！平均下来，往前推的和往后拖的一样大，都是 2 格。' : s.v <= 0 ? '停下了。油门松得太久，地面把车拖停了。' : '路开完了，还没稳住 5 秒。踩深一点或浅一点，慢慢调。'; sc4 = drive([{ R, unit: grid }], { per: 1500, b: Math.ceil(s.x), rate: 1, vt: { t1: Math.ceil(s.t) + 1, ts: 2, v1: 20, vs: 5 } }); lab.show(sc4, { end: true }); };
  sc4 = { t0: 0, T: 0, live: (dt) => { if (run4 !== me) return; acc += dt; while (acc >= Sim.H) { acc -= Sim.H; const h = Sim.H; s.push = push4(); s.drag = DRAG; const a = (s.push - DRAG) / P.CAR.m, x0 = s.x; s.v = Math.max(0, s.v + a * h); s.x += s.v * h; s.wheel += (s.x - x0) / P.CAR.wheelR; s.pitch += (-a * P.DIVE - s.pitch) * h * 7; s.t += h; ok = s.v >= 9 && s.v <= 11 && s.t > 1 ? ok + h : 0; best = Math.max(best, ok); if (++i % 4 === 0) R.push(s); if (ok >= 5 || s.v <= 0 || s.x > 300) { kpi(s.v, ok); end(ok >= 5); return; } } kpi(s.v, ok); }, frame: () => frame4(s, R) }; lab.show(sc4);
});
const prac = practice(14, lab, { TASKS, judge, scene: (q, x, J) => {
  const R = J ? J.rec : runPush({ v: q.v, push: q.kind === 'push' ? x * UNIT : 0, drag: q.kind === 'push' ? q.drag * UNIT : q.kind === 'free' ? 0 : q.a * UNIT, T: .02 }), far = q.kind === 'push' ? 60 : 125;
  const sc = drive([{ R, unit: grid, tag: (s, t) => J && t >= R.T - 1e-6 && q.kind !== 'push' && { text: `第 ${Math.round(J.X)} 米`, cls: J.ok ? 'good' : 'bad' } }], { per: 1700, b: far, flag: q.kind === 'push' ? null : x, strips: pave(q.road || (q.kind === 'free' ? 'ice' : 'tar'), -40, 330), cam: { mode: J || q.kind === 'push' ? 'follow' : 'all' }, rate: R.T > 9 ? 2 : 1, vt: { t1: Math.max(6, Math.ceil(J ? R.T : (q.t || q.v / (q.a || 2)))), ts: J && R.T > 12 ? 2 : 1, v1: 25 } }); return J ? sc : still(sc);
}, place: (q, put) => (q.kind === 'push' ? null : { min: 0, max: 120, set: (v) => put(Math.round(v / 5) * 5) }) });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => !!run4, () => { sc4 = idle4(); lab.show(sc4); }], b5: [() => false, () => lab.show(look, { play: true })], b6: [prac.mine, prac.enter] }, () => { if (run4) { run4 = null; $('go4').hidden = false; $('say4').textContent = '刚才那趟没开完。按“出发”再来。'; } });
window.__lab = { lab, prac, ped, pick, ready3, sc: { look, why }, get run4() { return run4; } };
