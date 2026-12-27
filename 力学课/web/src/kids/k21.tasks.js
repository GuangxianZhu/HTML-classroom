// 启 21 的动手练习：定推力、定绳子的力、背沙袋。放行以后由物理判。Node 能直接测。
import { runTow, runSkate } from '../world/push.js';
const N = (x) => `${x} 牛`, tow = (o) => ({ m1: 1000, tag: '地面推前车', min: 1000, max: 9000, step: 1000, x0: o.ans > 4000 ? 1000 : 8000, fmt: N, ...o });
const acc = (r) => { const [m2, a] = r.pick([[1000, 1], [1000, 2], [1000, 3], [1000, 4], [2000, 1], [2000, 2], [2000, 3], [3000, 1], [3000, 2]]), F = (1000 + m2) * a; return tow({ kind: 'acc', m2, a, ans: F, q: `前车 1000 千克，后车 ${m2} 千克。想让两辆车的速度每秒涨 ${a}，地面往前推前车几牛？`, how: [`绳子拉后车：${m2} × ${a} = ${m2 * a} 牛`, `绳子也往后拉前车 ${m2 * a} 牛`, `前车自己还要 ${1000 * a} 牛，一共 ${F} 牛`] }); };
export const TASKS = [
  acc,
  (r) => { const [m2, p, F] = r.pick([[1000, 1000, 2000], [1000, 2000, 4000], [1000, 3000, 6000], [1000, 4000, 8000], [2000, 2000, 3000], [2000, 4000, 6000], [3000, 3000, 4000]]), a = p / m2; return tow({ kind: 'rope', m2, p, ans: F, q: `前车 1000 千克，后车 ${m2} 千克。想让绳子上的秤正好是 ${p} 牛，地面往前推前车几牛？`, how: [`后车每秒涨 ${p} ÷ ${m2} = ${a}`, `前车也每秒涨 ${a}，自己要 ${1000 * a} 牛`, `${p} + ${1000 * a} = ${F} 牛`] }); },
  (r) => { const [k, m] = r.pick([[30, 40], [30, 50], [30, 60], [30, 70], [40, 60], [40, 70], [40, 80], [50, 80]]), n = (m - k) / 10; return { kind: 'bag', m1: k, m2: m, ans: n, tag: '沙袋', min: 0, max: 6, x0: n > 2 ? 0 : 6, fmt: (x) => `${x} 袋`, q: `小孩 ${k} 千克，大人 ${m} 千克，在冰上互相推。小孩背几袋沙，两个人滑得一样快？一袋 10 千克。`, how: ['两边的力一样大，质量也一样，就一样快', `${m} − ${k} = ${m - k} 千克，${n} 袋`] }; },
  acc,
];
export function judge(q, x) {
  if (q.kind === 'bag') { const rec = runSkate({ m1: q.m1 + 10 * x, m2: q.m2 }), d = rec.v1 - rec.v2, ok = Math.abs(d) < 1e-9; return { rec, ok, say: ok ? '滑得一样快。' : d > 0 ? '小孩还是快，再重一点。' : '小孩太重，比大人还慢。' }; }
  const rec = runTow({ push: x, m2: q.m2 }), ok = q.kind === 'acc' ? Math.abs(rec.a - q.a) < 1e-9 : Math.abs(rec.pull - q.p) < 1e-6; return { rec, ok, say: q.kind === 'acc' ? `速度每秒涨 ${Math.round(rec.a * 100) / 100}${ok ? '，正好' : rec.a > q.a ? '，太快了' : '，太慢了'}。` : `秤上是 ${Math.round(rec.pull)} 牛${ok ? '，正好' : rec.pull > q.p ? '，太大了' : '，太小了'}。` };
}
