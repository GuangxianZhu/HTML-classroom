// 启 17 的动手练习：定推力、定拖的力、让货车稳住。放行以后由物理判。Node 能直接测。
import { runPush, runVan, vanEnd, vanDrag } from '../world/push.js';
const N = (x) => `${x} 牛`, net = (a) => (a > 0 ? `每秒涨 ${a}` : a < 0 ? `每秒掉 ${-a}` : '一点不变'), F0 = (o) => ({ min: 0, max: 8000, step: 1000, fmt: N, ...o });
const push = (r) => { const [d, a] = r.pick([[1000, 1], [1000, 3], [2000, 2], [2000, 0], [3000, 1], [3000, -1], [3000, 0], [4000, 2], [4000, -2], [5000, 1]]), ans = d + a * 1000; return F0({ kind: 'push', drag: d, a, ans, tag: '往前推', x0: ans > 4000 ? 1000 : 7000, q: `车 1000 千克，往后拖 ${d} 牛。想让速度${net(a)}，往前推几牛？`, how: [a ? `合力要 1000 × ${Math.abs(a)} = ${Math.abs(a) * 1000} 牛，往${a > 0 ? '前' : '后'}` : '速度不变，合力就是 0', a > 0 ? `${d} + ${a * 1000} = ${ans} 牛` : a < 0 ? `${d} − ${-a * 1000} = ${ans} 牛` : `推的和拖的一样大：${ans} 牛`] }); };
export const TASKS = [
  push,
  (r) => { const [p, a] = r.pick([[3000, 2], [4000, 1], [4000, 0], [5000, 2], [6000, 3], [2000, -1], [3000, -2], [5000, -1]]), ans = p - a * 1000; return F0({ kind: 'drag', push: p, a, ans, tag: '往后拖', x0: ans > 3000 ? 1000 : 7000, q: `车 1000 千克，往前推 ${p} 牛，速度${net(a)}。往后拖的力是几牛？`, how: [a ? `合力是 1000 × ${Math.abs(a)} = ${Math.abs(a) * 1000} 牛，往${a > 0 ? '前' : '后'}` : '速度不变，合力是 0', a > 0 ? `${p} − ${a * 1000} = ${ans} 牛` : a < 0 ? `${p} + ${-a * 1000} = ${ans} 牛` : `拖的也是 ${ans} 牛`] }); },
  (r) => { const v = r.pick([10, 20, 30, 40]), d = vanDrag(v); return F0({ kind: 'van', v, ans: d, tag: '往前推', min: 500, max: 4000, step: 500, x0: d > 1500 ? 500 : 3000, q: `货车每秒 ${v} 米时，往后一共拖 ${d} 牛。推力定成几牛，最后就稳在这个车速？`, how: ['稳住就是合力为 0', `推的和拖的一样大：${d} 牛`] }); },
  push,
];
export function judge(q, x) {
  if (q.kind === 'van') { const rec = runVan(x, 260), v = Math.round(vanEnd(x)), ok = Math.abs(v - q.v) < 1; return { rec, ok, say: `最后稳在每秒 ${v} 米${ok ? '，正好' : v > q.v ? '，太快了' : '，太慢了'}。` }; }
  const p = q.kind === 'push' ? x : q.push, d = q.kind === 'push' ? q.drag : x, a = (p - d) / 1000, rec = runPush({ v: 10, push: p, drag: d, T: 3 }), ok = Math.abs(a - q.a) < 1e-6; return { rec, p, d, ok, say: `合力${a ? `往${a > 0 ? '前' : '后'} ${Math.abs(a) * 1000} 牛` : '是 0'}，速度${net(a)}。` };
}
