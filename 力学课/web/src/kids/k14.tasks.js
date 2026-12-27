// 启 14 的动手练习：插旗子猜停在哪、定推力。放行以后由滑行的物理判。Node 能直接测。
import { runPush, runCoast } from '../world/push.js';
import { CAR, ROLL } from '../world/params.js';
export const UNIT = 1000;                              // 一格力。这一课还没有“牛”这个单位
const M = (x) => `第 ${x} 米`, flag = (o) => ({ kind: 'stop', tag: '旗子', min: 0, max: 120, step: 5, x0: o.ans > 50 ? 20 : 80, fmt: M, ...o }), SET = [['sand', 10, 10], ['sand', 20, 40], ['tar', 10, 25], ['tar', 20, 100], ['ice', 5, 25], ['ice', 10, 100]];
const stop = (list) => (r) => { const [k, v, d] = r.pick(list), a = ROLL[k].a, t = v / a; return flag({ road: k, v, a, ans: d, q: `${ROLL[k].name}上，速度每秒掉 ${a}。车每秒 ${v} 米松开油门，停在第几米？把旗子插过去。`, how: [`${v} ÷ ${a} = ${t} 秒停住`, `三角形的面积：${v} × ${t} ÷ 2 = ${d} 米`] }); };
export const TASKS = [
  stop(SET.filter((s) => s[0] !== 'ice')),
  (r) => { const v = r.pick([5, 10, 15, 20]), t = r.pick([3, 4, 5, 6]); return flag({ kind: 'free', v, t, ans: v * t, x0: v * t > 50 ? 20 : 110, q: `这条路一点都不拖车。车每秒 ${v} 米松开油门，${t} 秒后到第几米？`, how: ['没有力，速度就不变', `${v} × ${t} = ${v * t} 米`] }); },
  (r) => { const d = r.pick([1, 2, 3, 4, 5]); return { kind: 'push', drag: d, v: 10, ans: d, tag: '往前推', min: 0, max: 6, x0: d > 3 ? 1 : 6, fmt: (x) => `${x} 格`, q: `地面和空气往后拖 ${d} 格。往前推几格，车才一直是每秒 10 米？`, how: ['速度要不变，两边就得抵掉', `往后 ${d} 格，往前也要 ${d} 格`] }; },
  stop(SET.filter((s) => s[0] === 'ice' || s[1] === 20)),
];
export const run = (q, x) => (q.kind === 'push' ? runPush({ v: 10, push: x * UNIT, drag: q.drag * UNIT, T: 5 }) : q.kind === 'free' ? runPush({ v: q.v, T: q.t }) : runCoast({ v: q.v, legs: [[1e9, q.a]] }));
export function judge(q, x) {
  const rec = run(q, x); if (q.kind === 'push') { const v = rec.last.v, ok = Math.abs(v - 10) < .01; return { rec, ok, say: ok ? '速度一点没变。' : v > 10 ? '推得太多，越来越快了。' : '推得不够，越来越慢了。' }; }
  const X = Math.round((rec.halt || rec.last).x * 10) / 10, d = Math.round(Math.abs(X - x)), ok = Math.abs(X - x) < 1; return { rec, ok, X, say: ok ? `正好在第 ${Math.round(X)} 米。` : `差了 ${d} 米，旗子插得太${x < X ? '近' : '远'}。` };
}
