// 第 3 批（力，启 13～22）共用：红箭头、速度图、一辆或两辆车在直路上跑、数量图。数字都从 world/push.js 来。
import { COL, RED, T, Push, one } from './lab.js';
export const Z = [1.85, -1.85], GOLD = '#f2c230';
/** 力的箭头：per = 多少牛画 1 米 */
export const fa = (at, dir, F, per, o = {}) => ({ at, dir, len: Math.max(.02, F / per), c: RED, w: .08, front: true, ...o });
/** 到 t 为止的速度线 */
export const trace = (R, t, key = 'v') => { const k = Math.min(t, R.T), n = R.f.length, st = Math.max(1, Math.floor(n / 240)); return [...R.f.filter((q, i) => q.t < k && i % st === 0).map((q) => ({ t: q.t, v: q[key] })), { t: k, v: R.at(k)[key] }]; };
/** 速度图。runs = [{ R, c, s 线旁边写什么 }] */
export const vt = (runs, t, o) => ({ ts: 1, vs: 5, ...o, lines: [...(o.ghost || []), ...runs.map((r) => ({ p: trace(r.R, t), c: r.c || T.v, a: r.a }))], dots: [...(o.goal ? [{ ...o.goal, c: '#f28a12' }] : []), ...runs.map((r) => { const k = Math.min(t, r.R.T); return { t: k, v: r.R.at(k).v, c: r.c || T.v }; })], texts: [...(o.texts || []), ...(o.goal ? [{ ...o.goal, dy: -10, s: o.goal.s, c: '#b35f00', a: 'right' }] : []), ...runs.filter((r) => r.s && t > .3).map((r) => { const k = Math.min(t, r.R.T); return { t: k, v: r.R.at(k).v, dx: 8, dy: r.dy ?? -6, a: 'left', s: r.s, c: r.c || T.v }; })] });
/** 在直路上跑。runs = [{ R, lane, color, c 线的颜色, s, tag 车顶写什么, unit(牛) 箭头旁边怎么写 }] */
export const drive = (runs, o) => ({ t0: 0, T: o.T ?? Math.max(...runs.map((r) => r.R.T)), rate: o.rate || 1, frame(t) {
  const arrows = [], labels = [], cars = runs.map((r, i) => {
    const s = r.R.at(Math.min(t, r.R.T)), lane = r.lane ?? i, z = Z[lane], done = t >= r.R.T - 1e-6 && s.v <= 0, per = o.per || 1100, w = r.unit || ((F) => `${Math.round(F)} 牛`);
    if (!done && o.forces !== false) { if (s.push > 1) { arrows.push(fa([s.x + .08, .78, z], [1, 0, 0], s.push, per)); labels.push({ x: s.x + .2 + s.push / per / 2, y: 1.3, z, text: w(s.push) }); } if (s.drag > 1) { arrows.push(fa([s.x - 4.6, .78, z], [-1, 0, 0], s.drag, per)); labels.push({ x: s.x - 4.8 - s.drag / per / 2, y: 1.3, z, text: w(s.drag) }); } }
    const g = r.tag?.(s, t, done); if (g) labels.push({ x: s.x - 2.2, y: 2.05, z, ...(typeof g === 'string' ? { text: g } : g) }); return { s, lane, color: r.color || COL.fast };
  }), lead = Math.max(...cars.map((c) => c.s.x)), back = Math.min(...cars.map((c) => c.s.x)), spread = lead - back;
  return { view: { road: o.road, strips: o.strips, flag: o.flag, props: o.props?.(t, cars), cars, arrows, labels: [...labels, ...(o.labels?.(t, cars) || [])], cam: { mode: 'follow', x: (lead + back) / 2 + (o.dx || 0), w: Math.max(o.w || 13.5, spread * 1.25 + 10), a: o.a ?? -8, b: o.b ?? 60, ...(o.cam || {}) } }, mini: o.mini === false ? null : { a: o.a ?? -8, b: o.b ?? 60 }, chart: o.chart ? o.chart(t, cars) : vt(runs.map((r) => ({ R: r.R, c: r.c, s: r.s })), t, o.vt), read: o.read ? o.read(t, cars) : `每秒 ${one(cars[0].s.v)} 米` };
} });
/** 还没放行：停在第一格 */
export const still = (sc) => ({ ...sc, T: sc.t0, onEnd: undefined });
export const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
/** 图上画一排方块，一块代表一份力 */
export const tiles = (g, x, y, n, s, c, o = {}) => { for (let i = 0; i < n - 1e-6; i++) { const w = Math.min(1, n - i); g.fillStyle = c; g.globalAlpha = o.a ?? .85; g.fillRect(x + (o.left ? -(i + w) * s : i * s) + 1, y, w * s - 2, (o.h || s) - 2); g.globalAlpha = 1; } };
export { Push };
