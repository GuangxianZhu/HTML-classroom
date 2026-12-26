// 启 33 的动手练习：定停下的时间、定车速。放行以后由气囊的物理判。Node 能直接测。时间用“百分之几秒”当格子，显示成小数。
import { runHit } from '../world/moves.js';
import { CABIN } from '../world/params.js';
export const sec = (k) => `${Math.round(k) / 100} 秒`;
const SET = [[50, 10, 5000], [50, 10, 10000], [40, 10, 5000], [40, 10, 8000], [60, 10, 10000], [50, 5, 2500], [80, 5, 4000], [60, 5, 2000], [50, 20, 25000], [40, 20, 20000]];
const time = (who) => (r) => { const [m, v, F] = r.pick(SET), p = m * v, k = Math.round(p / F * 100); return { kind: 'time', m, v, F, ans: k, tag: '停下用', min: 1, max: 24, x0: k > 8 ? 3 : 18, fmt: sec, q: `${who} ${m} 千克，每秒 ${v} 米。想让受的力正好是 ${F} 牛，要用几秒停下？`, how: [`动量：${m} × ${v} = ${p}`, `${p} ÷ ${F} = ${k / 100} 秒`] }; };
export const TASKS = [
  time('假人'),
  (r) => { const [m, k, v] = r.pick([[50, 10, 10], [50, 10, 5], [50, 5, 10], [50, 5, 20], [50, 5, 15], [40, 5, 10], [40, 5, 20], [60, 10, 5]]), F = m * v / k * 100; return { kind: 'speed', m, k, F, ans: v, tag: '车速', min: 5, max: 25, step: 5, x0: v > 10 ? 5 : 25, fmt: (x) => `每秒 ${x} 米`, q: `假人 ${m} 千克，这个气囊用 ${k / 100} 秒把人停下。受的力正好是 ${F} 牛，车速是多少？`, how: [`力 × 时间：${F} × ${k / 100} = ${m * v}，这是动量`, `${m * v} ÷ ${m} = 每秒 ${v} 米`] }; },
  (r) => { const n = r.pick([2, 4, 5, 8]), F = 50000 / n; return { kind: 'time', m: 50, v: 10, F, ans: n, tag: '停下用', min: 1, max: 24, x0: 16, fmt: sec, q: `硬撞是 0.01 秒，50000 牛。想让力变成 ${F} 牛，停下的时间要拉长到几秒？`, how: [`50000 ÷ ${F} = ${n}，力要小 ${n} 倍`, `时间就要长 ${n} 倍`, `0.01 × ${n} = ${n / 100} 秒`] }; },
  time('这回假人'),
];
export function judge(q, x) {
  const v = q.kind === 'speed' ? x : q.v, k = q.kind === 'speed' ? q.k : x, rec = runHit({ v, T: k / 100, m: q.m }), F = Math.round(rec.peakBag / 10) * 10, ok = !rec.wheel && Math.abs(F - q.F) < q.F * .02;
  return { rec, ok, say: rec.wheel && F <= q.F ? `气囊压到底了，人撞上了方向盘。` : ok ? `力正好是 ${q.F} 牛。` : `力是 ${F} 牛，${F > q.F ? '太大了' : '太小了'}。` };
}
/** 这个车速下，最软又不压到底是百分之几秒 */
export const softest = (v) => { for (let k = 24; k >= 1; k--) if (!runHit({ v, T: k / 100 }).wheel) return k; return 0; };
export const ROOM = CABIN.room;
