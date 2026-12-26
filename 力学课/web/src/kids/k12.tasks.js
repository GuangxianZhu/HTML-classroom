// 启 12 的动手练习：每题给一组随机数，答案用摆牌子 / 调车速做出来，物理判对错。Node 能直接测（test_mech.mjs 每种跑 200 遍）。
import { runBrake } from '../world/sim.js';
const PAIRS = [[20, 5], [20, 4], [20, 8], [10, 5], [10, 2], [30, 6]];      // [车速, 每秒掉多少]，刹车距离都是整数
export const LINE = 90, NEAR = 1.5;                                        // 停车线在第 90 米；差 1.5 米以内算停准
const db = (v, d) => v * v / (2 * d);
export const TASKS = [
  (r) => { const [v, d] = r.pick(PAIRS), D = db(v, d); return { kind: 'flag', name: '开始刹车', v, d, react: 0, ans: LINE - D,
    q: `车速每秒 ${v} 米，刹车时每秒掉 ${d}。停车线在第 ${LINE} 米。从哪里开始刹车，正好停在线上？`,
    how: [`${v} ÷ ${d} = ${v / d} 秒停住`, `刹车距离：${v / d} × ${v} ÷ 2 = ${D} 米`, `往回数：${LINE} − ${D} = 第 ${LINE - D} 米`] }; },
  (r) => { const [v, d] = r.pick(PAIRS.slice(0, 5)), D = db(v, d); return { kind: 'flag', name: '看见', v, d, react: 1, ans: LINE - D - v,
    q: `车速每秒 ${v} 米，每秒掉 ${d}。从看见到踩下要 1 秒。最晚在哪里看见，才能停在第 ${LINE} 米的线上？`,
    how: [`反应距离：${v} × 1 = ${v} 米`, `刹车距离：${v / d} × ${v} ÷ 2 = ${D} 米`, `往回数：${LINE} − ${v} − ${D} = 第 ${LINE - v - D} 米`] }; },
  (r) => { const a = r.pick([5, 10]), k = r.pick(a === 5 ? [2, 4] : [2, 3]), d = 5, D = db(a, d), v = a * k; return { kind: 'flag', name: '会停在这', v, d, react: 0, from: 0, ans: D * k * k,
    q: `车速每秒 ${a} 米时，刹车距离是 ${D} 米。这回车速是每秒 ${v} 米，刹得一样狠，从第 0 米开始刹。车会停在哪？`,
    how: [`车速是原来的 ${k} 倍`, `三角形高 ${k} 倍，宽也是 ${k} 倍，一共 ${k} × ${k} = ${k * k} 块`, `${D} × ${k * k} = ${D * k * k} 米`] }; },
  (r) => { const [v, d] = r.pick([[20, 5], [20, 4], [20, 8], [10, 5], [30, 6], [10, 1]]), D = db(v, d); return { kind: 'speed', v: null, d, react: 0, from: LINE - D, ans: v,
    q: `每秒掉 ${d}，从第 ${LINE - D} 米开始刹车。车速选多少，正好停在第 ${LINE} 米的线上？`,
    how: [`能用的路：${LINE} − ${LINE - D} = ${D} 米`, `试每秒 ${v} 米：${v} ÷ ${d} = ${v / d} 秒停住`, `${v / d} × ${v} ÷ 2 = ${D} 米，正好`] }; },
];
/** 放行。x = 学的人定下来的数（第几米，或者车速）。返回 { rec, off（看见 / 开始刹车在第几米）, stop, miss（差几米，过头为正）, ok } */
export function judge(q, x) {
  const v = q.kind === 'speed' ? x : q.v, off = q.from ?? x, rec = runBrake({ v, react: q.react, brake: q.d * 1000, lead: Math.min(1.2, (off + 24) / v), settle: 1.4 });
  const stop = off + rec.stop.x, goal = q.name === '会停在这' ? x : LINE, miss = stop - goal; return { rec, off, stop, goal, miss, ok: Math.abs(miss) <= NEAR };
}
