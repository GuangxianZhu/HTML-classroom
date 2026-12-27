// 启 30 的动手练习：铺多长、从多高、停在哪。放行以后由沿坡滑的物理判。Node 能直接测。
import { runTrack, makeTrack } from '../world/work.js';
export const LEN = 60;
/** 高 h 米的坡，沿坡 60 米长；坡底往上 rough 米是粗糙的（F 牛）；坡底以后平地用 flat 牛往后拖 */
export const hill = (h) => makeTrack([[0, h], [Math.sqrt(LEN * LEN - h * h), 0]]);
export const roll = ({ h, rough = 0, F = 5000, flat = 0, after = 12, settle = .8 }) => { const tr = hill(h), a = rough ? tr.L - rough - .03 : tr.L; return Object.assign(runTrack({ track: tr, len: flat ? Infinity : tr.L + after, settle, drag: (q) => (q.s >= tr.L ? flat : q.s >= a ? F : 0) }), { tr, h, rough, F }); };
const M = (x) => `${x} 米`, E = (v) => 500 * v * v;
const lay = (r) => { const [h, v, F] = r.pick([[20, 10, 5000], [20, 0, 5000], [20, 10, 10000], [20, 0, 10000], [45, 20, 10000], [45, 10, 10000], [45, 20, 5000], [45, 0, 10000], [25, 20, 5000], [25, 10, 5000], [25, 10, 10000]]), d = (10000 * h - E(v)) / F; return { kind: 'rough', h, v, F, ans: d, tag: '铺多长', min: 0, max: 60, step: 5, x0: d > 25 ? 5 : 50, fmt: M, q: `坡高 ${h} 米，车 1000 千克。粗糙路面往后拖 ${F} 牛。要${v ? `到坡底每秒 ${v} 米` : '正好停在坡底'}，铺多长？`, how: [`坡顶存着 ${10000 * h} 焦`, v ? `每秒 ${v} 米要留 ${E(v)} 焦` : '停住，动能就是 0', `变成热：${10000 * h - E(v)} ÷ ${F} = ${d} 米`] }; };
export const TASKS = [
  lay,
  (r) => { const [v, d] = r.pick([[10, 10], [10, 20], [10, 30], [20, 10], [20, 20], [20, 30], [10, 40]]), h = (E(v) + 5000 * d) / 10000; return { kind: 'high', v, d, F: 5000, ans: h, tag: '从多高放手', min: 5, max: 45, step: 5, x0: h > 20 ? 5 : 40, fmt: (x) => `${x} 米高`, q: `坡底有 ${d} 米粗糙路面，往后拖 5000 牛。要到坡底每秒 ${v} 米，坡要多高？`, how: [`变成热：5000 × ${d} = ${5000 * d} 焦`, `动能：1000 × ${v} × ${v} ÷ 2 = ${E(v)} 焦`, `一共 ${5000 * d + E(v)} 焦，÷ 10000 = ${h} 米`] }; },
  (r) => { const [h, F] = r.pick([[5, 5000], [10, 5000], [15, 5000], [20, 5000], [25, 5000], [20, 4000], [10, 2000], [20, 8000]]), d = 10000 * h / F; return { kind: 'stop', h, F, ans: d, tag: '会停在平地第', min: 0, max: 60, step: 5, x0: d > 30 ? 10 : 55, fmt: M, q: `车从 ${h} 米高滑到平地，踩刹车，${F} 牛往后拖。停在平地上第几米？把旗子插好。`, how: [`坡顶存着 10000 × ${h} = ${10000 * h} 焦`, `全变成热：${10000 * h} ÷ ${F} = ${d} 米`] }; },
  lay,
];
export function judge(q, x) {
  if (q.kind === 'stop') { const rec = roll({ h: q.h, flat: q.F }), at = rec.halt.s - rec.tr.L, ok = Math.abs(at - x) < .5; return { rec, ok, say: `停在平地第 ${Math.round(at)} 米${ok ? '，正好' : at > x ? '，冲过了旗子' : '，没到旗子'}。` }; }
  const h = q.kind === 'high' ? x : q.h, rough = q.kind === 'high' ? q.d : x, rec = roll({ h, rough, F: q.F }), v = rec.done ? rec.last.v : 0, near = rec.halt && Math.abs(rec.halt.s - rec.tr.L) < 1, ok = q.v ? rec.done && Math.abs(v - q.v) < .1 : !!near || (rec.done && v < .6); return { rec, ok, say: ok ? (q.v ? `到底正好每秒 ${q.v} 米。` : '正好停在坡底。') : !rec.done ? '停在半坡，热太多了。' : `到底每秒 ${Math.round(v * 10) / 10} 米，${v > q.v ? '太快了' : '太慢了'}。` };
}
