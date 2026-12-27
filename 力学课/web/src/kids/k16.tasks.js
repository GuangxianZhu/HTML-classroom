// 启 16 的动手练习：拉木块、推真车。放行以后由物理判。Node 能直接测。
import { runPush } from '../world/push.js';
const N = (x) => `${x} 牛`;
const block = (r) => { const [m, a] = r.pick([[1, 3], [2, 2], [2, 4], [3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [2, 5], [3, 4]]); return { kind: 'pull', m, a, ans: m * a, tag: '拉力', min: 1, max: 16, x0: m * a > 7 ? 3 : 14, fmt: N, q: `木块 ${m} 千克。想让速度每秒涨 ${a}，要拉几牛？`, how: ['力 = 质量 × 速度每秒涨多少', `${m} × ${a} = ${m * a} 牛`] }; };
export const TASKS = [
  block,
  (r) => { const [F, a, m] = r.pick([[6, 2, 3], [6, 3, 2], [8, 2, 4], [8, 4, 2], [10, 2, 5], [12, 4, 3], [12, 3, 4], [5, 1, 5]]); return { kind: 'mass', F, a, ans: m, tag: '木块', min: 1, max: 6, x0: m > 3 ? 1 : 6, fmt: (x) => `${x} 千克`, q: `用 ${F} 牛拉，速度每秒涨 ${a}。木块是几千克？选一块试试。`, how: [`力 ÷ 每秒涨多少 = 质量`, `${F} ÷ ${a} = ${m} 千克`] }; },
  (r) => { const [t, v] = r.pick([[5, 10], [5, 20], [5, 15], [5, 25], [4, 20], [4, 12], [2, 10], [10, 20]]), a = v / t; return { kind: 'car', t, v, a, ans: a * 1000, tag: '往前推', min: 1000, max: 8000, step: 1000, x0: a > 3 ? 1000 : 7000, fmt: N, q: `车 1000 千克，从停着开始。要 ${t} 秒正好到每秒 ${v} 米，往前推几牛？`, how: [`${v} ÷ ${t} = ${a}，速度每秒涨 ${a}`, `1000 × ${a} = ${a * 1000} 牛`] }; },
  block,
];
export function judge(q, x) { const m = q.kind === 'car' ? 1000 : q.kind === 'mass' ? x : q.m, F = q.kind === 'mass' ? q.F : x, rec = runPush({ m, push: F, T: q.t || 1.6 }), a = F / m, ok = Math.abs(a - q.a) < 1e-6; return { rec, m, F, ok, say: `速度每秒涨 ${Math.round(a * 100) / 100}${ok ? '，正好' : a > q.a ? '，涨得太快' : '，涨得太慢'}。` }; }
