// 启 26 的动手练习：给一颗小行星定速度、猜卫星过一会儿到哪。由真的轨道计算判。Node 能直接测。
import { runOrbit } from '../world/moves.js';
import { EARTH } from '../world/params.js';
export const RATIO = EARTH.ground / EARTH.r, GRID = 60;
/** 第 1 秒掉 drop 米、往前 dist 千米地面弯 drop 米的星球：重力和大小由这两个数定出来 */
export const planet = (drop, dist) => { const g = 2 * drop / 1000, r0 = dist * dist / g; return { g, r0, ground: r0 * RATIO }; };
const rock = (r) => { const [d, D] = r.pick([[5, 10], [2, 3], [1, 2], [2, 4], [3, 6], [1, 3], [4, 5], [3, 5]]); return { kind: 'speed', drop: d, ...planet(d, D), ans: D, tag: '炮弹', min: 1, max: 12, step: 1, x0: D > 5 ? 3 : 9, fmt: (x) => `每秒 ${x} 千米`, q: `一颗小行星上，东西第 1 秒掉 ${d} 米。往前走 ${D} 千米，地面正好弯下去 ${d} 米。平着扔多快，才能一直一样高地转圈？`, how: [`第 1 秒掉 ${d} 米`, `地面也要在这 1 秒里弯下去 ${d} 米`, `所以 1 秒要飞 ${D} 千米`] }; };
const where = (r) => { const [t, g, s] = r.pick([[1250, 15, '四分之一'], [2500, 30, '一半'], [3750, 45, '四分之三'], [1000, 12, '五分之一'], [2000, 24, '五分之二'], [500, 6, '十分之一']]); return { kind: 'where', t, ans: g, tag: '标记', min: 0, max: 59, step: 1, x0: (g + 20) % 60, fmt: (x) => `第 ${x} 格`, q: `卫星绕一圈 40000 千米，每秒 8 千米。从山顶出发 ${t} 秒以后，它在哪？把标记摆过去。`, how: ['绕一圈：40000 ÷ 8 = 5000 秒', `${t} 秒是一圈的${s}`, `一圈分 60 格，就是第 ${g} 格`] }; };
export const TASKS = [rock, where, rock, where];
export function judge(q, x) {
  if (q.kind === 'where') { const rec = runOrbit({ v: 8 }), a = rec.at(q.t).a / (2 * Math.PI) * GRID, d = Math.abs(((a - x + 90) % 60) - 30); return { rec, stop: q.t, ok: d <= 1.5, say: d <= 1.5 ? '卫星正好到了标记这里。' : `离标记还差 ${Math.round(d)} 格。` }; }
  const rec = runOrbit({ v: x, r0: q.r0, g: q.g, ground: q.ground }); return { rec, ok: rec.round, say: rec.round ? '转了一圈，一直一样高。' : rec.hit ? '太慢，掉到地上了。' : rec.gone ? '太快，飞走不回来了。' : '太快，圈被拉长了，越飞越高。' };
}
