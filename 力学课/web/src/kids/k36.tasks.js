// 启 36 的动手练习：哪个车速最颠、隔多远最颠、人坐上去沉多少。放行以后由车的一个角的物理判。Node 能直接测。
import { runCorner, swing } from '../world/work.js';
import { CORNER } from '../world/params.js';
export const WORN = 200;                               // 快坏了的减震器
/** 每隔 gap 米一条减速带，用每秒 v 米开过 12 条 */
export const washboard = (gap, v, c = WORN) => runCorner({ c, v, bumps: Array.from({ length: 30 }, (_, i) => 4 + gap * i), T: Math.min(14, (4 + gap * 12) / v) });
const M = (x) => `${x} 米`, speed = (r) => { const gap = r.pick([5, 6, 7]); return { kind: 'speed', gap, ans: gap, tag: '车速每秒', min: 4, max: 12, x0: gap === 5 ? 9 : 4, fmt: M, q: `减速带每隔 ${gap} 米一条，车身 1 秒晃一个来回。每秒开几米，晃得最厉害？`, how: ['每晃一个来回，正好再撞一条，就越晃越大', `1 秒走一段：每秒 ${gap} 米`] }; };
const sink = (r) => { const kg = r.pick([20, 30, 40, 50, 60, 70, 80]), per = r.pick([100, 200]), cm = kg * 10 / per; return { kind: 'sink', kg, per, ans: cm, tag: '沉下去', min: 0, max: 10, step: .5, x0: cm > 4 ? 1 : 9, fmt: (x) => `${x} 厘米`, q: `这个角的弹簧，压 1 厘米要 ${per} 牛。再加 ${kg} 千克的东西，车身沉几厘米？`, how: [`${kg} 千克重 ${kg * 10} 牛`, `${kg * 10} ÷ ${per} = ${cm} 厘米`] }; };
export const TASKS = [
  sink,
  speed,
  (r) => { const v = r.pick([4, 5, 6, 8]); return { kind: 'gap', v, ans: v, tag: '每隔', min: 3, max: 9, x0: v > 5 ? 3 : 8, fmt: M, q: `车身 1 秒晃一个来回，车每秒开 ${v} 米。减速带隔几米一条，晃得最厉害？`, how: ['晃一个来回的时间里，正好走到下一条', `每秒 ${v} 米，1 秒走 ${v} 米`] }; },
  sink,
];
const memo = new Map(), peak = (gap, v) => { const k = `${gap}_${v}`; if (!memo.has(k)) memo.set(k, swing(washboard(gap, v))); return memo.get(k); };
export function judge(q, x) {
  if (q.kind === 'sink') { const rec = runCorner({ k: q.per * 100, m: CORNER.m + q.kg, c: 2500, y: q.kg * 10 / q.per / 100, bumps: [], v: 0, T: 2.5 }), cm = q.kg * 10 / q.per, ok = Math.abs(cm - x) < .01; return { rec, cm, ok, say: ok ? `正好沉 ${cm} 厘米。` : `沉了 ${cm} 厘米，${x > cm ? '你定多了' : '你定少了'}。` }; }
  const at = (y) => (q.kind === 'speed' ? peak(q.gap, y) : peak(y, q.v)), here = at(x); let best = q.min; for (let y = q.min; y <= q.max; y++) if (at(y) > at(best)) best = y;
  const ok = best === x; return { rec: q.kind === 'speed' ? washboard(q.gap, x) : washboard(x, q.v), ok, say: `最远晃到 ${Math.round(here * 10) / 10} 厘米${ok ? '，这就是最颠的' : '，还有更颠的'}。` };
}
