// 启 34 的动手练习：一步一步算减速伞。放行以后按同样的步子跑一遍来判。Node 能直接测。
import { stepChute } from '../world/work.js';
const S = (x) => `每秒 ${x} 米`, next = (v, k, h, n) => stepChute({ v, k, h, T: h * n }).at(-1)[1];
const one = (list, n) => (r) => { const [v, k, h] = r.pick(list), a = Math.round(next(v, k, h, n)), d = v * k / 1000, first = Math.round(v - d * h); return { kind: 'step', v, k, h, n, ans: a, tag: '算出来', min: 0, max: 60, step: 1, x0: a > 20 ? 5 : 45, fmt: S, q: `伞拖的力是车速 × ${k} 牛，车 1000 千克。现在每秒 ${v} 米，一步 ${h} 秒，走 ${n} 步，车速算成多少？`, how: [`力 ${v} × ${k} = ${v * k} 牛，每秒掉 ${d}`, `${h} 秒掉 ${d * h}，变成 ${first}`, ...(n > 1 ? [`第二步每秒掉 ${first * k / 1000}，${h} 秒掉 ${first * k / 1000 * h}，变成 ${a}`] : [])] }; };
const A = [[40, 100, 1], [40, 100, 2], [40, 100, 5], [30, 100, 1], [30, 100, 2], [20, 100, 1], [20, 100, 5], [50, 100, 1], [50, 100, 2], [60, 100, 5], [30, 200, 1], [20, 200, 1], [50, 200, 1], [30, 200, 2], [40, 200, 1]], B = [[40, 100, 5], [20, 100, 5], [60, 100, 5], [50, 200, 1], [25, 200, 1], [50, 200, 2], [25, 200, 2], [48, 100, 5], [32, 100, 5]];
export const TASKS = [one(A, 1), one(B, 2), one(A, 1), one(B, 2)];
export function judge(q, x) { const p = stepChute({ v: q.v, k: q.k, h: q.h, T: q.h * q.n }), v = p.at(-1)[1], ok = Math.abs(v - x) < .5; return { p, v, ok, say: ok ? `正是每秒 ${Math.round(v)} 米。` : `一步一步走，算出来是每秒 ${Math.round(v)} 米，${x > v ? '你定高了' : '你定低了'}。` }; }
