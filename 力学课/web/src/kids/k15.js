// 启 15 · 推空车和推满车：一起拉 → 力分成四份 → 装货 → 拉弹簧 → 难推也难停 → 练习
import { open, sections, practice, chips, slider, $, one, P, T, RED } from './lab.js';
import { fa, vt, still, ease, tiles } from './push.js';
import { TASKS, judge, go, mass, rise } from './k15.tasks.js';
import { L } from './k15.letters.js';
const lab = open(15, L), M = P.MAN, HOOK = .57, len = (F) => .55 + F * .22, B2 = [[-.25, .75], [.25, .75], [-.25, 1.2], [.25, 1.2], [0, 1.65]];
const marks = (a, b) => { const l = [], s = []; for (let x = Math.max(0, Math.floor(a)); x <= b; x++) { l.push({ k: 'mark', x: x + HOOK, w: .05, c: x % 2 ? '#8b959c' : '#f2c230' }); if (x % 2 === 0) s.push({ x: x + HOOK, y: -.02, z: 1.45, text: `${x} 米` }); } return [l, s]; };
/** 一辆车 + 弹簧 + 拉车的人。F 是几格力 */
const cart = (x, z, boxes, F, c) => { const h = x + HOOK + len(F); return [{ k: 'cart', x, z, boxes }, { k: 'spring', a: [x + HOOK, .82, z], b: [h, 1.2, z] }, { k: 'person', x: h + .53, z, h: 1.72, dir: -1, arm: .97, lean: -.18, c }]; };
const scene = (runs, o = {}) => ({ t0: 0, T: runs[0].R.T, rate: o.rate || .8, frame(t) {
  const props = [], arrows = [], labels = [], S = runs.map((r) => { const q = r.R.at(t); return { ...q, x: q.x + (r.x0 || 0) }; }), hi = Math.max(...S.map((s) => s.x)), lo = Math.min(...S.map((s) => s.x)), w = Math.max(6.6, hi - lo + 5.4), cx = (hi + lo) / 2 + 1;
  runs.forEach((r, i) => { const s = S[i], z = r.z || 0; props.push(...cart(s.x, z, r.n, r.F, r.c)); arrows.push(fa([s.x + HOOK + .1, .5, z + .32], [1, 0, 0], r.F, 1.6, { w: .045 })); labels.push({ x: s.x, y: r.n > 2 ? 1.75 : r.n ? 1.3 : 1.25, z, text: `${mass(r.n)} 千克` }, { x: s.x + HOOK + .55, y: .3, z: z + .4, text: `${r.F} 格力` }); if (t >= r.R.T - 1e-6 && o.end !== false) labels.push({ x: s.x, y: 2.15, z, text: `每秒涨 ${one(rise(r.F, r.n))}`, cls: 'big' }); });
  const [m, l] = marks(cx - w / 2 - 1, cx + w / 2 + 1); return { view: { world: 'bench', floor: 'tile', props: [...m, ...props], arrows, labels: [...labels, ...l], cam: { mode: 'run', c: [cx, 1, 0], w, h: 2.9, yaw: -.2, el: .13, rigid: true } }, chart: o.chart ? o.chart(t) : vt(runs.map((r) => ({ R: r.R, c: r.line, s: r.s })), t, { t1: 2.4, ts: .5, v1: o.v1 || 10, vs: 2, ...o.vt }), read: `拉了 ${one(t)} 秒` };
} });
const E = { R: go(1, 0), n: 0, F: 1, z: .85, c: '#2f6f9e', s: '空车', line: T.v }, W = { R: go(1, 3), n: 3, F: 1, z: -.95, c: '#a5552e', s: '满车', line: '#7a8790' }, look = scene([E, W]);
$('go1').addEventListener('click', () => lab.show(look, { play: true }));

// ---------------------------------------------------------------- 为什么：一份力分给四份东西
const why = { t0: 0, T: 5, frame(t) {
  const u = ease((t - 1.6) / 1.2), k = t > 3 ? (t - 3) : 0, R0 = E.R.at(k * .8), R1 = W.R.at(k * .8), f = scene([{ ...E, R: { T: 9, f: [], at: () => R0 } }, { ...W, x0: -2.1, R: { T: 9, f: [], at: () => R1 } }], { end: false }).frame(0), z = -.95 + .3, x = R1.x - 2.1;
  f.view.arrows = [fa([R0.x + HOOK + .1, .5, 1.17], [1, 0, 0], 1, 1.6, { w: .045 })]; if (u < .02) f.view.arrows.push(fa([x + HOOK + .1, .5, z], [1, 0, 0], 1, 1.6, { w: .045 })); else [[0, .42], ...B2.slice(0, 3)].forEach(([bx, by]) => { f.view.arrows.push(fa([(x + HOOK + .1) * (1 - u) + (x + bx + .05) * u, .5 * (1 - u) + by * u, z], [1, 0, 0], .25 + .75 * (1 - u), 1.1, { w: .03 })); });
  f.view.labels = [{ x: R0.x + .9, y: -.12, z: .9, text: '1 份东西，拿到整份力' }, { x, y: 1.75, z: -.95, text: u < .5 ? '4 份东西' : '每份只拿到四分之一', cls: u < .5 ? '' : 'big' }];
  f.chart = { draw(g, w, h) { const s = Math.min(24, h / 7.2), y1 = 16, y2 = h * .42, x0 = 104, big = Math.min(w - x0 - 90, s * 9), lab1 = (s1, y) => { g.fillStyle = T.ink; g.font = '700 13px "Noto Sans SC",sans-serif'; g.textAlign = 'left'; g.fillText(s1, 10, y); }; lab1('空车：1 份', y1 + s * .7); lab1('满车：4 份', y2 + s * .7); tiles(g, x0, y1, 1, big, RED, { h: s }); const sm = big / 4; for (let i = 0; i < 4; i++) { g.fillStyle = RED; g.globalAlpha = .85; g.fillRect(x0 + i * sm * (1 - u) + 1, y2 - s * .4 + i * (s * .9) * u, sm - 2, u > .01 ? s * .9 * u + s * (1 - u) - 2 : s - 2); g.globalAlpha = 1; } lab1('', 0); g.fillStyle = T.ink2; g.fillText('每秒涨 4', x0 + big + 8, y1 + s * .7); if (t > 3) g.fillText('每秒涨 1', x0 + sm + 14, y2 + s * 1.2); } }; f.read = t < 1.6 ? '同样一份力' : t < 3 ? '满车要分成 4 小份' : '放行'; return f;
} };
$('go2').addEventListener('click', () => lab.show(why, { play: true }));

// ---------------------------------------------------------------- 装货：量到的数落成点
const dots = [], seen = new Set(); let sc3 = null, sc4 = null;
const xy = (now) => ({ xy: true, x1: 110, xs: 20, xl: '一共几千克 →', y1: 5, ys: 1, note: '↑ 1 格力，速度每秒涨多少', nc: T.a, lines: dots.length > 2 ? [{ p: Array.from({ length: 41 }, (_, i) => [18 + i * 2.2, 80 / (18 + i * 2.2)]), c: T.a, w: 2, a: .4 }] : [], dots: dots.map((d) => ({ x: d.m, y: d.a, c: T.a, r: 6 })), texts: dots.map((d) => ({ x: d.m, y: d.a, dx: 9, dy: -4, s: one(d.a) })) });
const chip3 = () => chips('chips3', [4, 2, 1].map((a) => [`每秒涨 ${a}${seen.has(a) ? '' : ' 还没有'}`, seen.has(a)])), s3 = slider('s3', (v) => `${v} 箱`, () => ready3()), mk3 = () => scene([{ R: go(1, s3.v), n: s3.v, F: 1, c: '#2f6f9e' }], { chart: () => xy() }), ready3 = () => { sc3 = { ...still(mk3()) }; lab.show(sc3); };
chip3(); $('go3').addEventListener('click', () => { const n = s3.v, a = rise(1, n); $('say3').textContent = '放行！'; sc3 = { ...mk3(), onEnd: () => { if (!dots.some((d) => d.m === mass(n))) dots.push({ m: mass(n), a }); if ([4, 2, 1].includes(a)) seen.add(a); chip3(); lab.dirty = true; $('say3').textContent = seen.size === 3 ? '20、40、80 千克，每秒涨 4、2、1。质量翻倍，涨得就慢一半。' : `一共 ${mass(n)} 千克，速度每秒涨 ${one(a)}。${n < 4 ? '' : '太重了。'}换一换装货再来。`; } }; lab.show(sc3, { play: true }); });

// ---------------------------------------------------------------- 拉弹簧
const grab = (set, x = 0) => ({ min: 1, max: 6, plane: 'z', set, map: (p) => (p.x - x - HOOK - .55) / .22 }), s4 = slider('s4', (v) => `${v} 格`, () => ready4()), ghost = { p: [{ t: 0, v: 0 }, { t: 2, v: 8 }], c: '#98a3ab', a: .6 }, mk4 = () => scene([{ R: go(s4.v, 3), n: 3, F: s4.v, c: '#a5552e' }], { v1: 14, vt: { ghost: [ghost], texts: [{ t: 2, v: 8, dx: 6, a: 'left', s: '空车', c: T.ink3 }] } });
const put4 = (v) => { s4.set(v); ready4(); }, ready4 = () => { sc4 = still(mk4()); lab.show(sc4); lab.placing(grab(put4)); };
$('go4').addEventListener('click', () => { const F = s4.v, a = rise(F, 3); $('say4').textContent = '放行！'; sc4 = { ...mk4(), onEnd: () => { $('say4').textContent = a === 4 ? '和空车一样快！质量是 4 倍，力也要 4 倍。' : `${F} 格力，每秒涨 ${one(a)}，比空车${a < 4 ? '慢，再使劲' : '还快，收一点'}。`; } }; lab.show(sc4, { play: true }); });
const prac = practice(15, lab, { TASKS, judge, scene: (q, x, J) => { const n = q.kind === 'load' ? x : q.n, F = q.kind === 'load' ? q.F : x, sc = scene([{ R: J ? J.rec : go(F, n), n, F, c: '#2f6f9e' }], { v1: 20, vt: { vs: 4, goal: { t: 2, v: q.a * 2, s: '目标' } } }); return J ? sc : still(sc); }, place: (q, put) => (q.kind === 'pull' ? grab(put) : null) });
sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [() => sc3 && lab.scene === sc3, ready3], b4: [() => sc4 && lab.scene === sc4, ready4], b5: [() => false, () => lab.show(look, { play: true })], b6: [prac.mine, prac.enter] });
window.__lab = { lab, prac, sc: { look, why } };
