// 启 18 的动手练习：托住铁块、挑铁块。放行以后由物理判。Node 能直接测。
import { runHold } from '../world/push.js';
import { G, MOON } from '../world/params.js';
const N = (x) => `${x} 牛`, K = (x) => `${x} 千克`;
export const g = (moon) => (moon ? MOON : G);
const hold = (moon) => (r) => { const m = r.pick(moon ? [6, 12, 18, 30, 36, 60] : [2, 3, 4, 5, 6, 7, 8, 9]), F = Math.round(m * g(moon)); return { kind: 'hold', moon, m, ans: F, tag: '往上拉', min: 5, max: 120, step: 5, x0: F > 50 ? 20 : 90, fmt: N, q: moon ? `月球上，一块 ${m} 千克的铁。每 6 千克，月球拉它 10 牛。往上拉几牛，它才停着不动？` : `地球上，一块 ${m} 千克的铁。往上拉几牛，它才停着不动？`, how: moon ? [`${m} ÷ 6 = ${m / 6} 份，每份 10 牛`, `重力 ${F} 牛，往上也要 ${F} 牛`] : [`重力：${m} × 10 = ${F} 牛`, `要不动，合力是 0，往上也拉 ${F} 牛`] }; };
export const TASKS = [
  hold(false),
  (r) => { const m = r.pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); return { kind: 'mass', m, ans: m, tag: '铁块', min: 1, max: 12, x0: m > 6 ? 2 : 11, fmt: K, F: m * 10, q: `秤往上拉 ${m * 10} 牛，铁块正好停着不动。挂的是几千克的铁块？`, how: ['不动，说明重力也是这么大', `${m * 10} ÷ 10 = ${m} 千克`] }; },
  hold(true),
  hold(false),
];
export function judge(q, x) { const m = q.kind === 'mass' ? x : q.m, F = q.kind === 'mass' ? q.F : x, rec = runHold({ m, F, g: g(q.moon), y: 1.6, lo: 0, hi: 3.4, T: 1.6 }), W = Math.round(m * g(q.moon)), ok = Math.abs(rec.a) < 1e-6; return { rec, m, F, ok, say: ok ? `托住了，重力也是 ${W} 牛。` : F > W ? `拉多了，铁块往上跑。重力只有 ${W} 牛。` : `托不住，铁块往下掉。重力有 ${W} 牛。` }; }
