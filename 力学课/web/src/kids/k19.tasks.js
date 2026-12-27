// 启 19 的动手练习：定蹬地的力、插刹车的旗子。放行以后由物理判。Node 能直接测。
import { runStart } from '../world/push.js';
import { runBrake } from '../world/sim.js';
import { ROADS, FULL_BRAKE } from '../world/params.js';
const N = (x) => `${x} 牛`, S = Object.entries(ROADS), kick = (o) => ({ kind: 'kick', tag: '往后蹬', min: 1000, max: 9000, step: 1000, x0: o.ans > 4000 ? 2000 : 8000, fmt: N, ...o });
export const TASKS = [
  (r) => { const [k, w] = r.pick(S); return kick({ road: k, best: true, ans: w.grip, q: `${w.name}最多抓 ${w.grip} 牛。轮胎往后蹬几牛，起步最快？`, how: ['没超过上限，蹬多大，地面就推多大', `最多 ${w.grip} 牛，再多就打滑`] }); },
  (r) => { const [k, a] = r.pick([['dry', 2], ['dry', 3], ['dry', 5], ['dry', 6], ['wet', 2], ['wet', 3]]); return kick({ road: k, a, ans: a * 1000, q: `车 1000 千克，在${ROADS[k].name}上。想让速度每秒涨 ${a}，轮胎往后蹬几牛？`, how: [`合力要 1000 × ${a} = ${a * 1000} 牛`, `没超过 ${ROADS[k].grip} 牛，不会打滑`] }); },
  (r) => { const [k, v, d] = r.pick([['dry', 20, 25], ['wet', 20, 50], ['ice', 10, 50], ['dry', 40, 100]]), a = ROADS[k].grip / 1000, t = v / a; return { kind: 'stop', road: k, v, ans: d, tag: '旗子', min: 0, max: 120, step: 5, x0: d > 40 ? 15 : 90, fmt: (x) => `第 ${x} 米`, q: `${ROADS[k].name}最多抓 ${ROADS[k].grip} 牛，车 1000 千克，每秒 ${v} 米。一脚踩死，停在第几米？`, how: [`速度每秒掉 ${ROADS[k].grip} ÷ 1000 = ${a}`, `${v} ÷ ${a} = ${t} 秒停住`, `${v} × ${t} ÷ 2 = ${d} 米`] }; },
  (r) => { const [k, w] = r.pick(S.filter((s) => s[0] !== 'dry')); return kick({ road: k, best: true, ans: w.grip, q: `起步时想一点不打滑，又要最快。${w.name}最多抓 ${w.grip} 牛，往后蹬几牛？`, how: ['正好用完抓地，就是最快', `蹬 ${w.grip} 牛`] }); },
];
export function judge(q, x) {
  if (q.kind === 'stop') { const rec = runBrake({ v: q.v, brake: FULL_BRAKE, road: q.road }), X = Math.round(rec.stop.x), ok = Math.abs(rec.stop.x - x) < 1; return { rec, X, ok, say: ok ? `正好停在第 ${X} 米。` : `差了 ${Math.abs(X - x)} 米，旗子插得太${x < X ? '近' : '远'}。` }; }
  const rec = runStart({ kick: x, road: q.road }), a = Math.round(rec.F / 100) / 10, ok = !rec.slip && (q.best ? x === q.ans : a === q.a); return { rec, ok, say: rec.slip ? `打滑了！地面只推了 ${rec.F} 牛。` : `没打滑，速度每秒涨 ${a}${ok ? '，正好' : q.best || a < q.a ? '，还能再快' : '，太快了'}。` };
}
