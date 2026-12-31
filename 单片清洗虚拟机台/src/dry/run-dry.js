// 接线：控制器 ⇄ 点表 ⇄ 虚拟设备，裁判在旁边看。设备每 0.05 秒算一小步，控制器每 0.1 秒看一次
import { makePlant } from './plant-dry.js';
import { makeController, buildRows, CFG } from './guard-dry.js';
import { makeJudge } from './judge-dry.js';
// f = { list: [故障…], col: 应对.json 里 cols 的一列, at }；lite 只要结果，不留过程
export function runDry(SP, tb, set, f = {}, cfg0 = {}, lite = false) {
  const { P, R, S, TT } = SP, cfg = { ...CFG, ...cfg0 }, ctl = makeController(P, S, buildRows(P, R, TT, set, cfg), TT.init, set, R, cfg), plant = makePlant(P, tb, set), judge = makeJudge(P, set), dt = P.scan.v, N = 2, rec = [], list = f.list || [], col = f.col, at = f.at ?? col?.at; let hit = null, tin = null, k = 0, st, still = 0, seg = {};
  for (; k < 12000; k++) {
    const t = k * dt, I = plant.inputs(), O = ctl.scan(I); st = ctl.status(); seg[st.rk] ??= t;
    if (col && hit === null && list.length && st.rk === col.rk) { tin ??= t; if (t - tin >= at - 1e-9) { hit = t; list.forEach((x) => plant.inject(x)); } }
    if (!lite) { const x = plant.truth(); delete x.bad; rec.push({ t, I, O, rk: st.rk, act: st.act, small: st.small, sp: st.sp, kg: st.kg, x }); }
    for (let j = 1; j <= N; j++) { plant.step(O, dt / N); const s = plant.s; s.bad = { power: hit !== null && list.includes('power') }; s.liq = plant.wafer.liq; judge.see(t + j * dt / N, s, O, dt / N); }
    // 什么时候算完：干完再看 2 秒；停下等人的，等压力放完（或关住 25 秒）再看几秒
    const p = plant.s.p, al = Object.keys(st.alm).length, calm = st.done || (al && ((st.act === 'seal' && st.quiet > 25) || (st.act === 'no' && st.quiet > 14) || (p < .121 && ['vent', 'cut'].includes(st.act) && st.quiet > 8) || (p < .121 && st.rk === 'open' && (st.quiet > 6 || st.act === 'go') && st.stuck) || (st.rk === 'open' && st.stuck && st.quiet > 12) || (st.rk === 'down' && p < .121 && st.stuck && st.quiet > 60) || (st.rk === 'load' || st.rk === 'lock' ? st.quiet > 20 : false))); still = calm ? still + dt : 0; if (still > 2) break;
  }
  const J = judge.result(plant.ev), T = k * dt, x = plant.truth(), L = plant.led, ipa = (x.liq + x.ipa + x.away) / x.all - 1;
  // 二氧化碳的账：进来的 - 出去的 = 腔里现在有的 - 一开始有的
  const net = L.in - L.out - L.relief - L.leak - L.air - (x.m - L.start); return { P, set, cfg, list, col, at, hit, T, rec, J, alm: st.alm, log: hit === null ? ctl.log : [...ctl.log, { t: hit, bad: 1 }].sort((a, b) => a.t - b.t), done: st.done, act: st.act, small: st.small, rk: st.rk, end: x, seg, ev: plant.ev, led: L, off: { co2: Math.abs(net) / Math.max(L.in, 1e-3), ipa: Math.abs(ipa) } };
}
export function endOf(S, r) {
  const alm = Object.keys(r.alm).sort((a, b) => r.alm[a] - r.alm[b]), red = r.J.red, floor = red.filter((k) => S.floor.includes(k)); if (r.J.line) floor.push('LINE');
  return { alm, red, floor, end: floor.length ? 'bad' : red.includes('REQ-113') || red.includes('REQ-102') || red.includes('REQ-114') ? 'lost' : r.done && !alm.length ? 'ok' : r.act === 'no' ? 'back' : r.act === 'seal' ? 'seal' : r.end.liq > 0 ? 'wet' : red.length ? 'lost' : 'mark' };
}
