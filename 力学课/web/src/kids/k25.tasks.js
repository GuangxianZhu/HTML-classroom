// 启 25 的动手练习：选最快的车速、选最急的弯。放行以后由过弯的物理判。Node 能直接测。
import { lay, runTurn } from '../world/moves.js';
import { ROADS, CAR } from '../world/params.js';
const spd = (x) => `每秒 ${x} 米`, path = {}, N = (r) => ROADS[r].name, G = (r) => ROADS[r].grip;
export const pathOf = (r) => (path[r] ??= lay({ r, arc: r > 120 ? .7 : r > 60 ? 1.05 : 1.6, lead: 30, out: 40 })), need = (v, r) => CAR.m * v * v / r;
const fastest = (r) => { const [road, R, v] = r.pick([['dry', 50, 20], ['wet', 100, 20], ['wet', 25, 10], ['ice', 100, 10], ['ice', 25, 5], ['dry', 200, 40], ['wet', 225, 30]]); return { kind: 'speed', road, r: R, ans: v, tag: '车速', min: 5, max: 45, step: 5, x0: v > 20 ? 10 : 35, fmt: spd, q: `${N(road)}最多抓 ${G(road)} 牛，弯的半径 ${R} 米。最快能开多快？`, how: [`要的力 = 1000 × 车速 × 车速 ÷ ${R}`, `试每秒 ${v} 米：1000 × ${v} × ${v} ÷ ${R} = ${need(v, R)} 牛`, '正好用完抓地，再快就冲出去'] }; };
export const TASKS = [
  fastest,
  (r) => { const [road, v, R] = r.pick([['dry', 20, 50], ['wet', 20, 100], ['wet', 10, 25], ['ice', 10, 100], ['wet', 30, 225], ['dry', 10, 12.5]].slice(0, 5)); return { kind: 'bend', road, v, ans: R, tag: '弯的半径', min: 25, max: 250, step: 25, x0: R > 100 ? 50 : 200, fmt: (x) => `${x} 米`, q: `车速每秒 ${v} 米，${N(road)}最多抓 ${G(road)} 牛。弯最急能修到半径几米？`, how: [`1000 × ${v} × ${v} = ${1000 * v * v}`, `${1000 * v * v} ÷ ${G(road)} = ${R} 米`, '半径再小，要的力就超过抓地了'] }; },
  (r) => { const [R, a, road, k] = r.pick([[100, 10, 'wet', 2], [100, 5, 'ice', 2], [50, 10, 'dry', 2], [25, 5, 'wet', 2]]), F = need(a, R); return { kind: 'speed', road, r: R, ans: a * k, tag: '车速', min: 5, max: 45, step: 5, x0: a * k > 15 ? 5 : 30, fmt: spd, q: `过这个弯，每秒 ${a} 米要 ${F} 牛。${N(road)}最多抓 ${G(road)} 牛。最快能开多快？`, how: [`${G(road)} ÷ ${F} = ${k * k} 倍的力`, `${k * k} = ${k} × ${k}，车速是 ${k} 倍`, `${a} × ${k} = 每秒 ${a * k} 米`] }; },
  fastest,
];
export function judge(q, x) {
  const v = q.kind === 'speed' ? x : q.v, r = q.kind === 'speed' ? q.r : x, rec = runTurn({ v, path: pathOf(r), road: q.road }), out = rec.out, over = q.kind === 'speed' ? x < q.ans : x > q.ans, F = Math.round(need(v, r));
  return { rec, out, r, ok: !out && !over, say: out ? `要 ${F} 牛，只有 ${G(q.road)} 牛，冲出去了。` : over ? `过去了，只用了 ${F} 牛。${q.kind === 'speed' ? '还能再快。' : '弯还能再急。'}` : `用了 ${F} 牛，正好是最多能抓的。` };
}
