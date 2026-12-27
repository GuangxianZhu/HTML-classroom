// 第 4 批（启 27～31、34～36）共用：图上的方块、三层的账、坡上的车。数字都从 world/work.js 来。
import { COL, RED, T, P, Work, one, $, slider, sections, press } from './lab.js';
import { ease, still } from './push.js';
export const ES = '#D39A3C', EK = '#9C6206', EH = '#5a2408', wan = (e) => `${one(e / 10000)} 万焦`;
export const word = (g, s, x, y, c = T.ink, al = 'left', px = 12.5) => { g.fillStyle = c; g.font = `700 ${px}px "Noto Sans SC",sans-serif`; g.textAlign = al; g.fillText(s, x, y); };
/** 一排方块，一块代表一份功；n 可以带小数，最后一块画一部分 */
export const cells = (g, x, y, n, s, c, o = {}) => { const m = o.max || Math.ceil(n), per = o.per || m; for (let i = 0; i < m; i++) { const q = x + (i % per) * s, r = y - Math.floor(i / per) * s, w = Math.max(0, Math.min(1, n - i)); if (o.max) { g.strokeStyle = T.line; g.lineWidth = 1; g.strokeRect(q + 1, r + 1, s - 3, s - 3); } if (w > .001) { g.fillStyle = c; g.globalAlpha = o.a ?? .92; g.fillRect(q + 1, r + 1, (s - 3) * w, s - 3); g.globalAlpha = 1; } } };
/** 账本图：横着是时间，三层叠起来是高处存着的、动能、热；总高不变 */
export const ledger = (R, t, E0, o = {}) => ({ draw(g, w, h) {
  const x0 = 14, y0 = h - 26, W = w - 28, Hh = h - 62, X = (q) => x0 + q / (o.t1 || R.T) * W, Y = (e) => y0 - e / E0 * Hh, F = R.f.filter((q) => q.t <= t); F.push(R.at(t)); const lay = (lo, hi, c) => { g.fillStyle = c; g.beginPath(); F.forEach((q, i) => (i ? g.lineTo(X(q.t), Y(hi(q))) : g.moveTo(X(q.t), Y(hi(q))))); [...F].reverse().forEach((q) => g.lineTo(X(q.t), Y(lo(q)))); g.fill(); };
  g.strokeStyle = T.line; g.strokeRect(x0, Y(E0), W, Hh); lay(() => 0, (q) => q.Q, EH); lay((q) => q.Q, (q) => q.Q + q.Ek, EK); lay((q) => q.Q + q.Ek, (q) => q.Q + q.Ek + q.Ep, ES); let x = x0; for (const [s, c] of [[`■ ${o.top || '高处存着'}`, ES], ['■ 动能', EK], ['■ 热', EH]]) { word(g, s, x, 17, c === EH && T.panel !== '#fff' ? T.Eh : c); x += g.measureText(s).width + 16; } word(g, `总高一直是 ${wan(E0)}`, x0 + W, y0 + 17, T.ink2, 'right'); word(g, '时间往右走 →', x0, y0 + 17, T.ink3, 'left', 11.5);
} });
/** 坡上的车（放大 sc 倍好看清）和它头上的能量条 */
export const onHill = (tr, q, o = {}) => { const e = tr.at(q.s), sc = o.sc || 1.8; return { k: 'car', x: e.x, y: e.y + .06, z: o.z || 0, tilt: e.a, sc, color: o.color || COL.fast, s: { wheel: q.wheel }, glow: o.glow }; };
export const bar = (x, y, q, E0, o = {}) => ({ k: 'ebar', x, y, z: o.z || 0, w: o.w || 13, h: o.h || 1.7, parts: [q.Ep / E0, q.Ek / E0, q.Q / E0] });
/** 看坡用的场景：草地上的一条坡。cam = [正中横着几米, 正中多高, 看多宽, 看多高] */
export const field = (props, cam, o = {}) => ({ world: 'cliff', open: true, props, arrows: o.arrows || [], labels: o.labels || [], cam: { mode: 'all', c: [cam[0], cam[1], 0], w: cam[2], h: cam[3], yaw: o.yaw ?? .16, el: o.el ?? .13 } });
/** 往下、往前的长坡：高 h，沿坡长 l，坡底在 x = 0 的右边 */
export const down = (h, l, tail = 40) => { const w = Math.sqrt(l * l - h * h), pts = [[0, h], [w, 0]]; return Object.assign(Work.makeTrack(pts), { tail }); };
export { ease, P, Work, RED };
/** 一关：滑块 sN + 按钮 goN + 说明 sayN。scene(v, go) 给画面，go = false 是还没放行；say(v) 放完以后说什么；place(put) 能不能在画面上直接拖 */
export const trial = (lab, i, { fmt, scene, say, place, wait = '放行！' }) => {
  const o = { sc: null, ready: () => { o.sc = still(scene(o.s.v, false)); lab.show(o.sc); if (place) lab.placing(place(o.put)); }, put: (v) => { o.s.set(v); o.ready(); }, mine: () => o.sc && lab.scene === o.sc };
  o.s = slider(`s${i}`, fmt, () => o.ready()); $(`go${i}`).addEventListener('click', () => { const v = o.s.v; $(`say${i}`).textContent = wait; o.sc = { ...scene(v, true), onEnd: () => { $(`say${i}`).textContent = say(v); } }; lab.show(o.sc, { play: true }); }); return o;
};
/** 路只有从 -200 到 330 米。跑得远的，从路的那一头出发；再远就把路边退得慢一些，车速和图不变 */
export const fit = (R) => { if (R.fit) return R; R.fit = true; const L = R.last.x, k = L > 400 ? 400 / L : 1, o = L * k > 260 ? 150 : 0; if (k < 1 || o) R.f.forEach((s) => { s.x = s.x * k - o; s.wheel *= k; }); return R; };
/** 一排只能选一个的按钮 */
export const choose = (id, cb) => { const b = $(id); b.querySelectorAll('button').forEach((e) => e.addEventListener('click', () => { press(b, e); cb(e.dataset.v); })); };
/** 常用的收尾：六段各放什么 */
export const wire = (lab, { look, why, t3, t4, prac, end = look }) => {
  $('go1').addEventListener('click', () => lab.show(look, { play: true })); $('go2').addEventListener('click', () => lab.show(why, { play: true }));
  sections(lab, { b1: [() => lab.scene === look, () => lab.show(look, { play: true })], b2: [() => lab.scene === why, () => lab.show(why, { play: true })], b3: [t3.mine, t3.ready], b4: [t4.mine, t4.ready], b5: [() => false, () => lab.show(end, { end: true })], b6: [prac.mine, prac.enter] });
};
