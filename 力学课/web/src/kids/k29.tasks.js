// 启 29 的动手练习：从多高放手、冲到多高。放行以后由沿坡滑的物理判。Node 能直接测。
import { makeTrack, runTrack } from '../world/work.js';
const M = (x) => `${x} 米高`, H0 = 50, W0 = 80;
/** 往下的长坡：左边 50 米高，坡底在第 80 米；low 是坡底平台多高 */
export const DOWN = (low = 0) => makeTrack([[0, H0], [W0 * (H0 - low) / H0, low]]);
export const UP = makeTrack([[0, 0], [70, H0]]);
export const sAtH = (tr, h) => { let a = 0, b = tr.L; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (tr.at(m).y > h) a = m; else b = m; } return a; };
export const slide = (h, low = 0, m = 1000) => { const tr = DOWN(low); return Object.assign(runTrack({ track: tr, s: sAtH(tr, h), len: tr.L + 14, m }), { tr }); };
export const climb = (v, m = 1000) => Object.assign(runTrack({ track: UP, s: -12, v, m, settle: .7 }), { tr: UP });
const hs = { 10: 5, 20: 20, 30: 45 }, base = { min: 0, max: 50, step: 5, fmt: M };
const rise = (r) => { const v = r.pick([10, 20, 30]), m = r.pick([1000, 2000, 1500]), h = hs[v]; return { ...base, kind: 'up', v, m, ans: h, tag: '能冲到', x0: h > 15 ? 5 : 40, q: `车 ${m} 千克，每秒 ${v} 米冲上坡，不踩油门。最多冲到多高？把旗子插好。`, how: ['冲上去和滑下来是反过来的同一件事', `从 ${h} 米高滑下来，正好是每秒 ${v} 米`, '车重多少，结果都一样'] }; };
export const TASKS = [
  (r) => { const v = r.pick([10, 20, 30]), m = r.pick([1000, 2000, 1500]), h = hs[v]; return { ...base, min: 5, kind: 'down', v, m, low: 0, ans: h, tag: '从多高放手', x0: h > 15 ? 10 : 35, q: `车 ${m} 千克。从多高的地方放手，到坡底正好每秒 ${v} 米？`, how: [`动能：${m} × ${v} × ${v} ÷ 2 = ${m * v * v / 2} 焦`, `重力是 ${m * 10} 牛`, `${m * v * v / 2} ÷ ${m * 10} = ${h} 米`] }; },
  rise,
  (r) => { const [low, v] = r.pick([[5, 10], [10, 10], [5, 20], [10, 20], [15, 20], [20, 10], [20, 20], [5, 30], [25, 20]]), h = low + hs[v]; return { ...base, min: low + 5, kind: 'down', v, m: 1000, low, ans: h, tag: '从多高放手', x0: h > low + 5 ? low + 5 : low + 20, q: `坡底是一块 ${low} 米高的平台。到平台上要正好每秒 ${v} 米，从多高放手？`, how: [`每秒 ${v} 米，要往下走 ${hs[v]} 米`, `${low} + ${hs[v]} = ${h} 米`] }; },
  rise,
];
export function judge(q, x) {
  if (q.kind === 'up') { const rec = climb(q.v, q.m), y = rec.halt.y, ok = Math.abs(y - x) < .5; return { rec, y, ok, say: `冲到了 ${Math.round(y)} 米高${ok ? '，正好到旗子' : y > x ? '，冲过了旗子' : '，没到旗子'}。` }; }
  const rec = slide(x, q.low, q.m), v = rec.last.v, ok = Math.abs(v - q.v) < .1; return { rec, ok, say: `到底是每秒 ${Math.round(v * 10) / 10} 米${ok ? '，正好' : v > q.v ? '，太快了' : '，太慢了'}。` };
}
