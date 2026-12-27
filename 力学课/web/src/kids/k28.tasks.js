// 启 28 的动手练习：推多远、停在哪、多快。放行以后由直路上推拉的物理判。Node 能直接测。
import { runPush } from '../world/push.js';
const M = (x) => `${x} 米`, S = (x) => `每秒 ${x} 米`, E = (m, v) => m * v * v / 2;
const stop = (r) => { const [m, v, F] = r.pick([[1000, 10, 5000], [1000, 20, 5000], [1000, 30, 5000], [1000, 10, 2000], [1000, 20, 8000], [2000, 10, 5000], [2000, 20, 5000], [2000, 20, 8000], [2000, 10, 4000], [1000, 20, 4000]]), d = E(m, v) / F; return { kind: 'stop', m, v, F, ans: d, tag: '会停在', min: 0, max: 100, step: 5, x0: d > 40 ? 15 : 75, fmt: M, q: `车 ${m} 千克，每秒 ${v} 米。地面用 ${F} 牛往后拖，拖多远才停？`, how: [`动能：${m} × ${v} × ${v} ÷ 2 = ${E(m, v)} 焦`, `${E(m, v)} ÷ ${F} = ${d} 米`] }; };
export const TASKS = [
  (r) => { const [m, v, F] = r.pick([[1000, 10, 2000], [1000, 10, 1000], [1000, 20, 4000], [1000, 20, 2000], [1000, 20, 5000], [2000, 10, 2000], [2000, 10, 4000], [2000, 20, 5000], [1000, 30, 5000]]), d = E(m, v) / F; return { kind: 'push', m, v, F, ans: d, tag: '推多远', min: 5, max: 105, step: 5, x0: d > 40 ? 15 : 80, fmt: M, q: `车 ${m} 千克，停着。用 ${F} 牛推，推几米才到每秒 ${v} 米？`, how: [`动能：${m} × ${v} × ${v} ÷ 2 = ${E(m, v)} 焦`, `${E(m, v)} ÷ ${F} = ${d} 米`] }; },
  stop,
  (r) => { const [F, v] = r.pick([[5000, 10], [5000, 20], [5000, 30], [2000, 10], [4000, 20], [8000, 20], [2000, 20]]), d = E(1000, v) / F; return { kind: 'speed', m: 1000, F, d, ans: v, tag: '原来每秒', min: 5, max: 40, step: 5, x0: v > 15 ? 5 : 35, fmt: S, q: `车 1000 千克，被 ${F} 牛拖了 ${d} 米才停。它原来有多快？`, how: [`拿走的动能：${F} × ${d} = ${E(1000, v)} 焦`, `${E(1000, v)} × 2 ÷ 1000 = ${v * v}`, `${v} × ${v} = ${v * v}，每秒 ${v} 米`] }; },
  stop,
];
export function judge(q, x) {
  if (q.kind === 'push') { const rec = runPush({ m: q.m, push: (s) => (s.x < x - 1e-9 ? q.F : 0), T: Math.sqrt(2 * x * q.m / q.F) + 1.2 }), ok = Math.abs(rec.last.v - q.v) < .06; return { rec, ok, say: `推了 ${x} 米，每秒 ${Math.round(rec.last.v * 10) / 10} 米${ok ? '，正好' : rec.last.v > q.v ? '，太快了' : '，还不够快'}。` }; }
  const v = q.kind === 'speed' ? x : q.v, goal = q.kind === 'speed' ? q.d : x, rec = runPush({ m: q.m, v, drag: q.F, T: 60 }), at = rec.halt.x, ok = Math.abs(at - goal) < .5; return { rec, goal, ok, say: `停在第 ${Math.round(at * 10) / 10} 米${ok ? '，正好' : at > goal ? '，冲过了' : '，还没到'}。` };
}
