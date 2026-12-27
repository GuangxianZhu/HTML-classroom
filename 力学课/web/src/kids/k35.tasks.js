// 启 35 的动手练习：稳在多快、风拖多大、要多少瓦。放行以后由直路上的物理判。Node 能直接测。
import { runPush } from '../world/push.js';
import { windAt, pushAt } from '../world/work.js';
const N = (x) => `${x} 牛`, Wt = (x) => `${x} 瓦`;
const watt = (r) => { const v = r.pick([10, 20, 30, 40, 50]), F = windAt(v), p = F * v; return { kind: 'watt', v, F, ans: p, tag: '发动机出', min: 400, max: 60000, step: 400, x0: p > 12000 ? 4000 : 40000, fmt: Wt, q: `每秒 ${v} 米时，风往后拖 ${F} 牛。要稳在这个车速，发动机要出多少瓦？`, how: ['稳住时，推的力和拖的力一样大', `每秒走 ${v} 米：${F} × ${v} = ${p} 瓦`] }; };
export const TASKS = [
  watt,
  (r) => { const v = r.pick([10, 15, 20, 25]), a = windAt(v), F = 4 * a; return { kind: 'force', v: 2 * v, ans: F, tag: '往前推', min: 10, max: 1200, step: 10, x0: F > 400 ? 100 : 900, fmt: N, q: `每秒 ${v} 米时，风拖 ${a} 牛。要稳在每秒 ${2 * v} 米，往前推几牛？`, how: ['车速 2 倍，风的力是 4 倍', `${a} × 4 = ${F} 牛`] }; },
  (r) => { const p = r.pick([[400, 40, 10], [3200, 160, 20], [10800, 360, 30], [25600, 640, 40], [50000, 1000, 50]]); return { kind: 'speed', p: p[0], F: p[1], v: p[2], ans: p[2], tag: '最高每秒', min: 5, max: 60, step: 5, x0: p[2] > 25 ? 10 : 45, fmt: (x) => `${x} 米`, q: `发动机出 ${p[0]} 瓦，稳住的时候风拖 ${p[1]} 牛。车稳在每秒几米？`, how: ['功率 = 力 × 每秒走几米', `${p[0]} ÷ ${p[1]} = 每秒 ${p[2]} 米`] }; },
  watt,
];
/** 从要的车速开始放手开 T 秒，看它变不变 */
export function judge(q, x) {
  const v = q.kind === 'speed' ? x : q.v, push = q.kind === 'watt' ? (s) => pushAt(s.v, x) : q.kind === 'force' ? x : (s) => pushAt(s.v, q.p), rec = runPush({ v, T: 6, push, drag: (s) => windAt(s.v) }), a = rec.f[0].a, ok = Math.abs(a) < 1e-9 && Math.abs(rec.last.v - v) < 1e-6;
  return { rec, v, ok, say: ok ? `推的和拖的都是 ${Math.round(windAt(v))} 牛，稳住了。` : a > 0 ? '推的比拖的大，车还在变快。' : '拖的比推的大，车在变慢。' };
}
