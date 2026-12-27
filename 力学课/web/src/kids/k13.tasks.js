// 启 13 的动手练习：定高度、定出手快慢。放行以后由掉落的物理判。Node 能直接测。
import { runFall } from '../world/push.js';
const M = (x) => `${x} 米`, S = (x) => `每秒 ${x} 米`, height = (o) => ({ kind: 'drop', tag: '高度', min: 5, max: 80, step: 5, x0: o.ans === 45 ? 20 : 45, fmt: M, ...o }), up = (o) => ({ kind: 'up', tag: '出手', min: 5, max: 45, step: 5, x0: o.ans === 20 ? 35 : 20, fmt: S, ...o });
export const TASKS = [
  (r) => { const t = r.pick([1, 2, 3, 4]), v = 10 * t; return height({ ans: 5 * t * t, want: { t }, q: `想让包裹正好 ${t} 秒落地。要从几米高松手？`, how: [`${t} 秒末的速度：10 × ${t} = 每秒 ${v} 米`, `三角形的面积：${t} × ${v} ÷ 2 = ${5 * t * t} 米`] }); },
  (r) => { const t = r.pick([1, 2, 3, 4]), v = 10 * t; return height({ ans: 5 * t * t, want: { v }, q: `想让包裹落地时正好每秒 ${v} 米。要从几米高松手？`, how: [`每秒涨 10，涨到 ${v} 要 ${v} ÷ 10 = ${t} 秒`, `${t} × ${v} ÷ 2 = ${5 * t * t} 米`] }); },
  (r) => { const t = r.pick([1, 2, 3, 4]); return up({ ans: 10 * t, want: { t }, q: `往上扔一个球，想让它 ${t} 秒后正好到最高点。出手要多快？`, how: ['往上飞，速度每秒掉 10', `${t} 秒掉光：10 × ${t} = 每秒 ${10 * t} 米`] }); },
  (r) => { const t = r.pick([1, 2, 3, 4]), h = 5 * t * t; return up({ ans: 10 * t, want: { h }, q: `球从 ${h} 米高掉下来，落地是每秒 ${10 * t} 米。反过来往上扔，正好够到 ${h} 米，出手要多快？`, how: ['掉下来每秒涨 10，往上飞每秒掉 10', `一来一回正好倒着走，出手也是每秒 ${10 * t} 米`] }); },
];
export const run = (q, x) => (q.kind === 'drop' ? runFall({ y: x }) : runFall({ v: x }));
const near = (a, b) => Math.abs(a - b) < .02, one = (x) => (Math.round(x * 10) / 10).toString();
export function judge(q, x) {
  const rec = run(q, x), w = q.want, up1 = q.kind === 'up', got = up1 ? (w.t ? rec.top.t : rec.top.y) : w.t ? rec.land.t : rec.land.v, goal = w.t ?? w.v ?? w.h;
  return { rec, ok: near(got, goal), say: up1 ? (w.t ? `${one(got)} 秒到最高点。` : `最高到 ${one(got)} 米。`) : w.t ? `${one(got)} 秒落地。` : `落地时每秒 ${one(got)} 米。` };
}
