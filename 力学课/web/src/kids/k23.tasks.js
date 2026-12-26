// 启 23 的动手练习：松手点、落点、车速三种，都由平抛的物理判对错。Node 能直接测。
import { runThrow } from '../world/moves.js';
const HS = [[5, 1], [20, 2], [45, 3], [80, 4]], NEAR = 2.4, m = (v) => `第 ${v} 米`, one = (x) => Math.round(x * 10) / 10;
export const TASKS = [
  (r) => { const v = r.pick([5, 10, 15, 20, 25]), D = 3 * v; return { kind: 'drop', v, h: 45, target: 90, ans: 90 - D, tag: '松手', min: 0, max: 100, x0: 50, fmt: m, q: `飞机在 45 米高，每秒 ${v} 米。靶子在第 90 米。在哪里松手？`, how: ['45 米高，3 秒落地', `横着走 ${v} × 3 = ${D} 米`, `90 − ${D} = 第 ${90 - D} 米`] }; },
  (r) => { const [h, t] = r.pick(HS), v = r.pick(t > 3 ? [10, 15, 20] : [10, 15, 20, 25]); return { kind: 'spot', v, h, from: 0, ans: v * t, tag: '靶子', min: 0, max: 110, x0: 4, fmt: m, q: `飞机在 ${h} 米高，每秒 ${v} 米，在第 0 米松手。把靶子摆到包裹会落的地方。`, how: [`${h} 米高：掉 5 × ${t} × ${t} = ${h} 米，要 ${t} 秒`, `横着走 ${v} × ${t} = ${v * t} 米`] }; },
  (r) => { const [h, t] = r.pick(HS.slice(1)), v = r.pick([10, 15, 20]); return { kind: 'speed', h, from: 20, target: 20 + v * t, ans: v, tag: '飞机速度', min: 5, max: 35, step: 5, x0: 5, fmt: (x) => `每秒 ${x} 米`, q: `飞机在 ${h} 米高，在第 20 米松手。靶子在第 ${20 + v * t} 米。飞机该飞多快？`, how: [`${h} 米高，${t} 秒落地`, `横着要走 ${20 + v * t} − 20 = ${v * t} 米`, `${v * t} ÷ ${t} = 每秒 ${v} 米`] }; },
  (r) => { const [h, t] = r.pick([[20, 2], [80, 4]]), v = r.pick([10, 15, 20]), D = v * t; return { kind: 'drop', v, h, target: 95, ans: 95 - D, tag: '松手', min: 0, max: 100, x0: 50, fmt: m, q: `这回飞机在 ${h} 米高，每秒 ${v} 米。靶子在第 95 米。在哪里松手？`, how: [`${h} 米高：掉 5 × ${t} × ${t} = ${h} 米，要 ${t} 秒`, `横着走 ${v} × ${t} = ${D} 米`, `95 − ${D} = 第 ${95 - D} 米`] }; },
];
/** 放行：x 是学的人定的数。返回记录、落点和差几米（过头为正） */
export function judge(q, x) {
  const v = q.kind === 'speed' ? x : q.v, from = q.kind === 'drop' ? x : q.from, goal = q.kind === 'spot' ? x : q.target, rec = runThrow({ v, h: q.h, x0: from }), miss = rec.land.x - goal, ok = Math.abs(miss) <= NEAR;
  return { rec, v, from, goal, miss, ok, say: ok ? `落在第 ${one(rec.land.x)} 米，正中靶子。` : `落在第 ${one(rec.land.x)} 米，${miss > 0 ? '飞过了' : '还差'} ${one(Math.abs(miss))} 米。` };
}
