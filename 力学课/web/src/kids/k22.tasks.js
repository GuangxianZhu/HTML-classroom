// 启 22 的动手练习：定电梯的快慢、挑人。放行以后由电梯的物理判。Node 能直接测。
import { runLift, scaleN } from '../world/push.js';
const acc = (list) => (r) => { const [m, up, a] = r.pick(list), N = scaleN(up ? a : -a, m), d = m * a; return { kind: 'acc', m, up, N, a, ans: a, tag: up ? '往上每秒涨' : '往下每秒涨', min: 0, max: 10, x0: a > 4 ? 1 : 8, fmt: (x) => `${x}`, q: `人 ${m} 千克，电梯往${up ? '上' : '下'}越来越快。想让秤上正好是 ${N} 牛，速度每秒涨多少？`, how: [`重力 ${m * 10} 牛，秤上 ${N} 牛，差 ${d} 牛`, `${d} ÷ ${m} = ${a}`] }; };
const UP = [[50, true, 1], [50, true, 2], [50, true, 4], [40, true, 1], [40, true, 2], [40, true, 5], [60, true, 1], [60, true, 3]], DN = [[50, false, 2], [50, false, 4], [50, false, 10], [40, false, 5], [40, false, 1], [60, false, 5], [60, false, 10], [60, false, 2]];
export const TASKS = [
  acc(UP),
  acc(DN),
  (r) => { const m = r.pick([30, 40, 50, 60, 70]), [up, a] = r.pick([[true, 1], [true, 2], [false, 1], [false, 2]]), N = scaleN(up ? a : -a, m), k = up ? 10 + a : 10 - a; return { kind: 'mass', up, a, N, m, ans: m, tag: '体重', min: 20, max: 90, step: 10, x0: m > 50 ? 20 : 90, fmt: (x) => `${x} 千克`, q: `电梯往${up ? '上' : '下'}越来越快，每秒涨 ${a}。秤上是 ${N} 牛，站着的人是几千克？`, how: [`每 1 千克，秤要托 10 ${up ? '+' : '−'} ${a} = ${k} 牛`, `${N} ÷ ${k} = ${m} 千克`] }; },
  acc([...UP, ...DN]),
];
export const ride = (up, a, m) => runLift({ m, y: up ? 1 : 23, legs: [[1.8, up ? a : -a]] });
export function judge(q, x) { const m = q.kind === 'mass' ? x : q.m, a = q.kind === 'mass' ? q.a : x, rec = ride(q.up, a, m), N = Math.round(scaleN(q.up ? a : -a, m)), ok = N === q.N; return { rec, m, a, N, ok, say: ok ? `秤上正好 ${N} 牛。` : `秤上是 ${N} 牛，${N > q.N ? '大了' : '小了'}。` }; }
