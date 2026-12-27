// 启 16 · 一牛有多大：1 牛和 6 牛 → 切成两块 → 拉弹簧找三种办法 → 推真车 → 练习
import { open, sections, practice, chips, slider, press, $, one, T, RED } from './lab.js';
import { Push, fa, vt, still, ease, drive } from './push.js';
import { TASKS, judge } from './k16.tasks.js';
import { L } from './k16.letters.js';
const lab = open(16, L), { runPush } = Push, size = (m) => .3 * Math.cbrt(m), len = (F) => .56 + F * .055, C = { 1: '#1f7a8c', 2: '#b35f00', 3: '#7a4fa3', 4: '#17704b' };
/** 一块木块 + 弹簧秤 + 往右拉的绳子 */
const pull = (x, z, m, F) => { const a = size(m), h = x + a / 2 + .06; return [{ k: 'block', wood: true, m, x, z }, { k: 'spring', a: [h, a / 2, z], b: [h + len(F), a / 2, z] }, { k: 'rope', a: [h + len(F), a / 2, z], b: [h + len(F) + 9, a / 2, z] }]; };
const scene = (runs, o = {}) => ({ t0: 0, T: runs[0].R.T, rate: .8, frame(t) {
  const props = [], arrows = [], labels = [], S = runs.map((r) => r.R.at(t)), hi = Math.max(...S.map((s) => s.x)), lo = Math.min(...S.map((s) => s.x)), w = Math.max(3.4, hi - lo + 3), cx = (hi + lo) / 2 + .75;
  for (let x = Math.max(0, Math.floor(cx - w / 2 - 1)); x < cx + w / 2 + 1; x++) { props.push({ k: 'mark', x, w: .03, c: '#5a86a0' }); labels.push({ x, y: -.02, z: .95, text: `${x} 米` }); }
  runs.forEach((r, i) => { const s = S[i], z = r.z || 0, a = size(r.m), h = s.x + a / 2 + .06; props.push(...pull(s.x, z, r.m, r.F)); arrows.push(fa([h, a / 2 + .17, z], [1, 0, 0], r.F, 9, { w: .028 })); labels.unshift({ x: h + len(r.F) - .2, y: a / 2 + .32, z, text: `${r.F} 牛` }); if (t >= r.R.T - 1e-6) labels.unshift({ x: s.x - .1, y: a + .38, z, text: `每秒涨 ${one(r.F / r.m)}`, cls: 'big' }); });
  return { view: { world: 'bench', floor: 'ice', props, arrows, labels, cam: { mode: 'run', c: [cx, .42, 0], w, h: 1.5, yaw: -.22, el: .2, rigid: true } }, chart: o.chart ? o.chart() : vt(runs.map((r) => ({ R: r.R, c: r.c, s: r.s })), t, { t1: 2, ts: .5, v1: o.v1 || 6, vs: 1, ...o.vt }), read: `拉了 ${one(t)} 秒` };
} });
const go = (m, F, T1 = 1.6) => runPush({ m, push: F, T: T1 }), look = scene([{ R: go(1, 1), m: 1, F: 1, z: .4, s: '每秒涨 1', c: C[1] }, { R: go(2, 6), m: 2, F: 6, z: -.45, s: '每秒涨 3', c: C[2] }]);
$('go1').addEventListener('click', () => lab.show(look, { play: true }));
// ---------------------------------------------------------------- 为什么：切成两块，每块 3 牛
const why = { t0: 0, T: 4.6, frame(t) {
  const u = ease((t - 1) / 1), k = Math.max(0, t - 2.8), x = 1.5 * k * k * .5, z = .32 * u, f = scene([{ R: { T: 99, f: [], at: () => ({ x, v: 0 }) }, m: 1, F: 3, z }, { R: { T: 99, f: [], at: () => ({ x, v: 0 }) }, m: 1, F: 3, z: -z }]).frame(0);
  if (u < .02) { f.view.props = f.view.props.filter((p) => p.k === 'mark').concat(pull(x, 0, 2, 6)); f.view.arrows = [fa([x + .25, .37, 0], [1, 0, 0], 6, 9, { w: .028 })]; f.view.labels = [{ x: x + .5, y: .6, z: 0, text: '一整块，要几牛？' }]; } else { f.view.labels = f.view.labels.filter((l) => /牛/.test(l.text)); if (t > 2.8) f.view.labels.push({ x: x - .1, y: .85, z: 0, text: '一起走，每秒涨 3', cls: 'good' }); }
  f.chart = { draw(g, w, h) { const s = Math.min(34, (h - 60) / 2.2, (w - 150) / 4), x0 = w / 2 - s * 1.5, y0 = h / 2 - s, c = (s1, a, b, col = T.ink, al = 'center') => { g.fillStyle = col; g.font = '700 13px "Noto Sans SC",sans-serif'; g.textAlign = al; g.fillText(s1, a, b); }; for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const on = t > 1.2 + (i * 3 + j) * .3; g.globalAlpha = on ? .85 : .16; g.fillStyle = RED; g.fillRect(x0 + j * s + 1, y0 + i * (s + 8 * u), s - 2, s - 2); g.globalAlpha = 1; } c('每秒涨 3 →', w / 2, y0 - 10); c('第 1 千克', x0 - 10, y0 + s * .62, T.ink2, 'right'); c('第 2 千克', x0 - 10, y0 + s * 1.62 + 8, T.ink2, 'right'); c('一格 1 牛，2 行 3 列，一共 6 牛', w / 2, y0 + s * 2 + 30, RED); } }; f.read = t < 1 ? '2 千克，每秒涨 3' : t < 2.8 ? '切成两块' : '每块 3 牛'; return f;
} };
$('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 三种办法都每秒涨 2
const dots = [], ok3 = new Map(); let m3 = 1, sc3 = null, sc4 = null; const xy = () => ({ xy: true, x1: 11, xs: 1, xl: '拉力（牛）→', y1: 6, ys: 1, note: '↑ 速度每秒涨多少', nc: T.a, bands: [{ y: 2, c: '#f28a12', s: '目标：每秒涨 2', right: true }], lines: [1, 2, 3, 4].filter((m) => dots.filter((d) => d.m === m).length > 1).map((m) => ({ p: [[0, 0], [11, 11 / m]], c: C[m], w: 2, a: .45 })), dots: dots.map((d) => ({ x: d.F, y: Math.min(6, d.F / d.m), c: C[d.m], r: 6 })), texts: dots.slice(-6).map((d) => ({ x: d.F, y: Math.min(5.8, d.F / d.m), dx: 8, dy: -5, s: `${d.m} 千克`, c: C[d.m] })) });
const grab = (m, put, hi = 10) => ({ min: 1, max: hi, plane: 'z', set: put, map: (p) => (p.x - size(m) / 2 - .06 - .56) / .055 }), chip3 = () => chips('chips3', [0, 1, 2].map((i) => { const e = [...ok3][i]; return [e ? `${e[0]} 千克用 ${e[1]} 牛` : '还没找到', !!e]; }));
const s3 = slider('s3', (v) => `${v} 牛`, () => ready3()), put3 = (v) => { s3.set(v); ready3(); }, mk3 = () => scene([{ R: go(m3, s3.v), m: m3, F: s3.v }], { chart: xy }), ready3 = () => { sc3 = still(mk3()); lab.show(sc3); lab.placing(grab(m3, put3)); };
$('m3').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { m3 = +b.dataset.v; press($('m3'), b); ready3(); })); chip3();
$('go3').addEventListener('click', () => { const m = m3, F = s3.v, a = F / m; $('say3').textContent = '放行！'; sc3 = { ...mk3(), onEnd: () => { if (!dots.some((d) => d.m === m && d.F === F)) dots.push({ m, F }); if (a === 2) ok3.set(m, F); chip3(); lab.dirty = true; $('say3').textContent = ok3.size >= 3 ? '三种都对！每一种，力都正好是质量 × 2。' : a === 2 ? `正好！${m} 千克用 ${F} 牛。换一块再找。` : `${m} 千克用 ${F} 牛，每秒涨 ${one(a)}。${a > 2 ? '收一点。' : '再使点劲。'}`; } }; lab.show(sc3, { play: true }); });

// ---------------------------------------------------------------- 真车
const carSc = (F, t1, v) => drive([{ R: runPush({ push: F, T: t1 }), tag: (s, t) => t >= t1 - 1e-6 && { text: `每秒 ${one(s.v)} 米`, cls: Math.abs(s.v - v) < .01 ? 'good' : 'bad' } }], { per: 1500, b: 100, vt: { t1: t1 + 1, v1: 42, vs: 10, goal: { t: t1, v, s: `${t1} 秒，每秒 ${v} 米` } } });
const s4 = slider('s4', (v) => `${v} 牛`, () => ready4()), ready4 = () => { sc4 = still(carSc(s4.v, 5, 20)); lab.show(sc4); };
$('go4').addEventListener('click', () => { const F = s4.v; $('say4').textContent = '放行！'; sc4 = { ...carSc(F, 5, 20), onEnd: () => { const v = F / 1000 * 5; $('say4').textContent = v === 20 ? '正好！每秒要涨 4，1000 × 4 = 4000 牛。' : `5 秒到了每秒 ${v} 米，${v < 20 ? '不够快' : '太快了'}。`; } }; lab.show(sc4, { play: true }); });
const prac = practice(16, lab, { TASKS, judge, scene: (q, x, J) => { if (q.kind === 'car') { const sc = carSc(x, q.t, q.v); return J ? sc : still(sc); } const m = q.kind === 'mass' ? x : q.m, F = q.kind === 'mass' ? q.F : x, sc = scene([{ R: go(m, F), m, F }], { v1: 10, vt: { vs: 2, goal: { t: 1.6, v: q.a * 1.6, s: '目标' } } }); return J ? sc : still(sc); }, place: (q, put) => (q.kind === 'pull' ? grab(q.m, put, 16) : null) });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => sc4 && lab.scene === sc4, ready4], b5: [() => false, () => lab.show(look, { play: true })], b6: [prac.mine, prac.enter] });
window.__lab = { lab, prac, sc: { look, why } };
