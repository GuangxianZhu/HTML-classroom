// 虚拟设备：只认 I/O 表里的命令，按真实的快慢去动，再把传感器读数交回去。故障在这里注入。
// 控制器看不到 truth()，只有裁判和画面能看。
import { filmVol, thin, area } from '../film.js';

export function makePlant(P, set, fault) {
  const v = (k) => P[k].v, valveT = fault === 'valveSlow' ? v('fault.slow') : v('valve.move'), stuck = fault === 'valveStuck' || fault === 'lsLie';
  const kW = fault === 'noWater' ? 0 : fault === 'lowWater' ? v('fault.low') / 100 : 1, kN = fault === 'rpmLow' ? v('fault.rpm') / 100 : 1;
  const s = { dv: 1, da: 0, base: 1, acid: 1, rpm: set.rpm * kN }, noz = { sc1: { cmd: 1, tm: 9, on: 1 }, water: { cmd: 0, tm: 9, on: 0 } };
  const film = { sc1: filmVol(P, 'sc1', s.rpm, set.sc1), water: 0 }, fed = { sc1: 0, water: 0 }, led = {}, start = film.sc1;
  const A = area(P); let last = { dest: null, sc1: 0, water: 0, out: 0 }, flow = { sc1: set.sc1, water: 0 };
  const go = (p, to, dt, T) => (p < to ? Math.min(to, p + dt / T) : Math.max(to, p - dt / T));
  return {
    // 传感器：到位开关只在两头亮，流量计和转速表照实读
    inputs: () => ({ X_DV_REC: s.dv > .999, X_DV_WST: s.dv < .001 || fault === 'lsLie', X_DA_WST: s.da < .001, X_RB_DN: s.base < .001, X_RA_UP: s.acid > .999, X_RA_DN: s.acid < .001, F_WTR: flow.water, N_RPM: s.rpm }),
    step(O, dt) {
      if (!stuck) s.dv = go(s.dv, O.Y_DV ? 1 : 0, dt, valveT);
      s.base = go(s.base, O.Y_RB ? 1 : 0, dt, v('ring.move')); if (fault !== 'ringStuck') s.acid = go(s.acid, O.Y_RA ? 1 : 0, dt, v('ring.move'));
      const to = O.A_RPM * kN; s.rpm += Math.max(-v('spin.down') * dt, Math.min(v('spin.up') * dt, to - s.rpm));
      for (const [m, c] of [['sc1', O.Y_SC1], ['water', O.Y_WTR]]) { const n = noz[m]; if (c !== n.cmd) { n.cmd = c; n.tm = 0; } n.tm += dt; if (n.tm >= v(c ? 'noz.on' : 'noz.off') - 1e-9) n.on = c ? 1 : 0; }
      flow = { sc1: noz.sc1.on * set.sc1, water: noz.water.on * O.A_WTR * kW };
      // 最里面那道升着的环接液。阀没走到排废位，就按还在往回收漏算
      const gap = s.base > .5 ? 'base' : s.acid > .5 ? 'acid' : 'water', dest = gap === 'base' ? (s.dv > .001 ? 'sc1Rec' : 'baseWaste') : gap === 'acid' ? (s.da > .001 ? 'dhfRec' : 'acidWaste') : 'waterDrain';
      const L = flow.sc1 + flow.water, Q = L / 60 * 1000, V = film.sc1 + film.water;
      let out = 0; if (L > 0) out = Math.max(0, Q + (V - filmVol(P, 'water', s.rpm, L)) / .15); else if (V > 0) { const h = V / (A * 1e6); out = (V - thin(P, 'water', s.rpm, h, dt) * A * 1e6) / dt; }
      const take = Math.min(V, out * dt); last = { dest: take > 1e-9 ? dest : null, sc1: 0, water: 0, out: take / dt };
      for (const m of ['sc1', 'water']) { const q = V > 0 ? take * film[m] / V : 0, add = flow[m] / 60 * 1000 * dt; last[m] = q; (led[dest] ||= { sc1: 0, water: 0 })[m] += q; film[m] += add - q; fed[m] += add; }
      last.gap = gap;
    },
    truth(ledger) { const V = film.sc1 + film.water; return { ...s, gap: s.base > .5 ? 'base' : s.acid > .5 ? 'acid' : 'water', vol: V, h: V / (A * 1e6), frac: { sc1: V ? film.sc1 / V : 0, water: V ? film.water / V : 0 }, flow: { ...flow }, last: { ...last }, led: ledger && JSON.parse(JSON.stringify(led)), fed: { ...fed }, start }; },
  };
}
