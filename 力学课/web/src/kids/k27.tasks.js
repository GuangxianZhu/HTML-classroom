// 启 27 的动手练习：定推多远、定力、定板长。放行以后由推雪橇的物理判。Node 能直接测。
import { runSled } from '../world/work.js';
import { SLED } from '../world/params.js';
const M = (x) => `${x} 米`, N = (x) => `${x} 牛`, needs = { 2: 200, 4: 800, 6: 1800 };
const far = (r) => { const [v, F] = r.pick([[2, 100], [2, 200], [2, 50], [4, 100], [4, 200], [4, 400], [6, 300], [6, 600], [6, 200]]), d = needs[v] / F; return { kind: 'far', v, F, ans: d, tag: '推几米松手', min: 1, max: 10, x0: d > 5 ? 2 : 8, fmt: M, q: `雪橇 100 千克。要做 ${needs[v]} 焦的功，它才有每秒 ${v} 米。用 ${F} 牛推，推几米松手？`, how: ['功 = 力 × 推过的距离', `${needs[v]} ÷ ${F} = ${d} 米`] }; };
export const TASKS = [
  far,
  (r) => { const [v, d] = r.pick([[2, 1], [2, 2], [4, 1], [4, 2], [4, 4], [4, 8], [6, 3], [6, 6], [6, 9]]), F = needs[v] / d; return { kind: 'force', v, d, ans: F, tag: '用多大的力', min: 50, max: 900, step: 50, x0: F > 400 ? 100 : 700, fmt: N, q: `雪橇 100 千克，只能推 ${d} 米。要做 ${needs[v]} 焦的功，用多大的力？`, how: ['功 = 力 × 推过的距离', `${needs[v]} ÷ ${d} = ${F} 牛`] }; },
  (r) => { const [G, F] = r.pick([[500, 100], [600, 100], [600, 200], [800, 100], [800, 200], [400, 50], [400, 100], [900, 100], [500, 50]]), l = G / F; return { kind: 'board', G, F, ans: l, tag: '木板长', min: 2, max: 10, x0: l > 5 ? 2 : 9, fmt: M, q: `箱子重 ${G} 牛，要推上 1 米高的车。只用 ${F} 牛，木板最短要几米？`, how: [`直着抬要做 ${G} × 1 = ${G} 焦的功`, `${G} ÷ ${F} = ${l} 米`] }; },
  far,
];
export function judge(q, x) {
  if (q.kind === 'board') { const need = q.G / x, ok = x === q.ans; return { need, ok, say: need > q.F + 1e-6 ? `这块板要推 ${Math.round(need)} 牛，推不动。` : ok ? `正好用 ${q.F} 牛推上去了。` : `推上去了，只用 ${Math.round(need)} 牛。板还能再短一点。` }; }
  const F = q.kind === 'far' ? q.F : x, d = q.kind === 'far' ? x : q.d, rec = runSled({ F, d, m: SLED }), ok = Math.abs(rec.v1 - q.v) < 1e-6; return { rec, F, d, ok, say: ok ? `做了 ${F * d} 焦的功，正好每秒 ${q.v} 米。` : `做了 ${F * d} 焦的功，${rec.v1 > q.v ? '太快了' : '还不够快'}。` };
}
