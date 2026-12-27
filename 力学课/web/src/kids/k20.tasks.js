// 启 20 的动手练习：定推力、抬坡顶。放行以后由上坡 / 停坡的物理判。Node 能直接测。
import { runClimb, runPark, slopePull } from '../world/push.js';
import { ROADS } from '../world/params.js';
const N = (x) => `${x} 牛`, M = (x) => `${x} 米`, tilt = (o) => ({ tag: '走 10 米升高', min: 0, max: 5, x0: o.ans > 2 ? 1 : 5, fmt: M, ...o });
const push = (r) => { const [m, h] = r.pick([[1000, 1], [1000, 2], [1000, 3], [1000, 4], [1000, 5], [2000, 1], [2000, 2], [2000, 3], [1500, 2], [1500, 4]]), F = slopePull(h, m); return { kind: 'push', m, rise: h, ans: F, tag: '往前推', min: 500, max: 6500, step: 500, x0: F > 3000 ? 1000 : 6000, fmt: N, q: `车 ${m} 千克，坡是走 10 米升高 ${h} 米。要稳稳开上去，往前推几牛？`, how: [`重力：${m} × 10 = ${m * 10} 牛`, `往下拉：${m * 10} × ${h} ÷ 10 = ${F} 牛`, '速度不变，往前也推这么大'] }; };
export const TASKS = [
  push,
  (r) => { const [m, h] = r.pick([[1000, 1], [1000, 2], [1000, 3], [1000, 4], [2000, 1], [2000, 2], [2000, 3]]), F = slopePull(h, m); return tilt({ kind: 'rise', m, F, ans: h, q: `车 ${m} 千克，往前推的力是 ${F} 牛。坡有多陡，车正好稳稳往上开？`, how: [`重力是 ${m * 10} 牛`, `${F} 是它的十分之 ${h}`, `走 10 米升高 ${h} 米`] }); },
  (r) => { const [k, h] = r.pick([['wet', 4], ['ice', 1]]); return tilt({ kind: 'park', road: k, m: 1000, ans: h, x0: h === 4 ? 1 : 4, q: `车 1000 千克，${ROADS[k].name}最多抓 ${ROADS[k].grip} 牛。车还停得住，最陡能抬到几米？`, how: ['升高 1 米，往下拉 1000 牛', `${ROADS[k].grip} ÷ 1000 = ${h} 米`] }); },
  push,
];
export function judge(q, x) {
  if (q.kind === 'park') { const rec = runPark({ rise: x, road: q.road }), ok = rec.held && x === q.ans; return { rec, ok, say: !rec.held ? `往下拉 ${rec.down} 牛，抓不住，溜下去了。` : ok ? '停得住，再陡一点就溜了。' : '停住了，还能再陡一点。' }; }
  const rise = q.kind === 'rise' ? x : q.rise, F = q.kind === 'rise' ? q.F : x, rec = runClimb({ rise, push: F, m: q.m }), ok = Math.abs(rec.a) < 1e-9; return { rec, rise, F, ok, say: ok ? '速度一点没变，稳稳上去了。' : `往下拉 ${slopePull(rise, q.m)} 牛，${rec.a > 0 ? '推得多，越开越快。' : '推得少，越来越慢。'}` };
}
