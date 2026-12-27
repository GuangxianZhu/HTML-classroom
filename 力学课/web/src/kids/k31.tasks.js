// 启 31 的动手练习：挑电机、定爬坡车速、定发动机。放行以后由物理判。Node 能直接测。
import { runPower, runHillPower, liftTime } from '../world/work.js';
const W = (x) => `${x} 瓦`;
const lift = (r) => { const [G, h, t] = r.pick([[5000, 20, 20], [5000, 20, 10], [5000, 20, 5], [5000, 10, 10], [5000, 10, 5], [10000, 20, 20], [10000, 20, 10], [10000, 10, 10], [10000, 10, 5], [5000, 20, 4]]), p = G * h / t; return { kind: 'lift', G, h, t, ans: p, tag: '电机功率', min: 5000, max: 30000, step: 5000, x0: p > 10000 ? 5000 : 30000, fmt: W, q: `电梯连人重 ${G} 牛，要用 ${t} 秒升高 ${h} 米。电机要多少瓦？`, how: [`功：${G} × ${h} = ${G * h} 焦`, `${G * h} ÷ ${t} = ${p} 瓦`] }; };
export const TASKS = [
  lift,
  (r) => { const [p, rise] = r.pick([[50000, 5], [50000, 2], [100000, 5], [100000, 4], [20000, 1], [20000, 2], [20000, 4], [60000, 2], [60000, 3], [60000, 4], [30000, 1], [30000, 2]]), F = rise * 1000, v = p / F; return { kind: 'hill', p, rise, F, ans: v, tag: '车速每秒', min: 5, max: 40, step: 5, x0: v > 15 ? 5 : 40, fmt: (x) => `${x} 米`, q: `坡往下拉 ${F} 牛，发动机 ${p} 瓦。油门到底，用多快的速度正好稳稳上去？`, how: ['推力要和往下拉的一样大', `${p} ÷ ${F} = 每秒 ${v} 米`] }; },
  (r) => { const [a, b, t] = r.pick([[10, 20, 3], [10, 20, 5], [10, 20, 2], [10, 20, 10], [20, 30, 5], [20, 30, 10], [20, 30, 2.5], [30, 40, 7], [30, 40, 5], [30, 40, 10]]), e = 500 * (b * b - a * a), p = e / t; return { kind: 'car', a, b, t, ans: p, tag: '发动机功率', min: 5000, max: 150000, step: 5000, x0: p > 60000 ? 20000 : 130000, fmt: W, q: `车 1000 千克，要用 ${t} 秒从每秒 ${a} 米加速到 ${b} 米。发动机要多少瓦？`, how: [`动能从 ${500 * a * a} 变成 ${500 * b * b} 焦`, `多了 ${e} 焦，÷ ${t} = ${p} 瓦`] }; },
  lift,
];
export function judge(q, x) {
  if (q.kind === 'lift') { const t = liftTime({ power: x, m: q.G / 10, h: q.h }), ok = Math.abs(t - q.t) < 1e-6; return { t, ok, say: `用了 ${Math.round(t * 10) / 10} 秒${ok ? '，正好' : t > q.t ? '，太慢了' : '，太快了'}。` }; }
  if (q.kind === 'hill') { const rec = runHillPower({ rise: q.rise, v: x, power: q.p, T: 4 }), F = Math.min(8000, Math.round(q.p / x)), ok = Math.abs(rec.last.v - x) < .02; return { rec, F, ok, say: ok ? `推力 ${F} 牛，正好顶住，稳稳上去了。` : F > q.F ? `推力有 ${F} 牛，还能更快。` : `推力只剩 ${F} 牛，顶不住，越爬越慢。` }; }
  const rec = runPower({ power: x, v: q.a, T: 90, to: q.b }), ok = Math.abs(rec.T - q.t) < .05; return { rec, ok, say: `用了 ${Math.round(rec.T * 10) / 10} 秒${ok ? '，正好' : rec.T > q.t ? '，太慢了' : '，太快了'}。` };
}
