// 虚拟设备：只认 I/O 表里的命令，按真实的快慢去动，再把传感器读数交回去。故障在这里注入。
// 控制器看不到 truth()，只有裁判和画面能看。每一毫升液体都记账：喷了多少、去了哪根管、罐里进出多少。
import { filmVol, thin, area } from '../film.js';
const M = ['sc1', 'water', 'dhf', 'ipa'], zero = () => ({ sc1: 0, water: 0, dhf: 0, ipa: 0 }), RINGS = ['base', 'acid', 'water', 'org'];
const R_Y = [['base', 'Y_RB'], ['acid', 'Y_RA'], ['water', 'Y_RW'], ['org', 'Y_RO']], NOZ = [['sc1', 'Y_SC1', 'Y_SB_S', 'a1', 'A_SC1'], ['dhf', 'Y_DHF', 'Y_SB_D', 'a1', 'A_DHF'], ['water', 'Y_WTR', 'Y_SB_W', 'a2', 'A_WTR'], ['ipa', 'Y_IPA', 'Y_SB_I', 'a2', 'A_IPA']], FILL = [['sc1', 'Y_F1'], ['dhf', 'Y_F2']], REC = [['sc1Rec', 'sc1'], ['dhfRec', 'dhf']], WST = [['acidWaste', 'sc1'], ['baseWaste', 'dhf']];

export function makePlant(P, set, fault, from = 'load') {
  const val = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, p.v])), v = (k) => val[k], mid = from === 'main', valveT = fault === 'valveSlow' ? v('fault.slow') : v('valve.move'), stuck = fault === 'valveStuck' || fault === 'lsLie', cold = fault === 'tankCold';
  const kW = fault === 'noWater' ? 0 : fault === 'lowWater' ? v('fault.low') / 100 : 1, kN = fault === 'rpmLow' ? v('fault.rpm') / 100 : 1, one = mid ? 1 : 0;
  const s = { dv: one, da: 0, base: one, acid: one, water: one, org: one, rpm: mid ? set.rpm.sc1 * kN : 0, a1: one, a2: one, clamp: one, eb: 1, ea: 0, eo: 0 }, waf = { t: mid ? 9 : 0 };
  const noz = Object.fromEntries(M.map((m) => [m, { cmd: 0, tm: 9, on: 0, tip: 0, ran: false }])); if (mid) Object.assign(noz.sc1, { cmd: 1, on: 1, ran: true });
  const film = zero(), fed = zero(), led = {}, drip = [], pipe = { acidWaste: 0, baseWaste: 0 }; if (mid) film.sc1 = filmVol(P, 'sc1', s.rpm, set.flow.sc1); const start = film.sc1;
  const back = { on: 0, vol: 0, fed: 0 }, tk = { sc1: { V: v('tank.start'), T: cold ? v('fault.cold') : v('sc1.temp') - .2, w: 0, out: 0, in: 0, fill: 0, heat: 0 }, dhf: { V: v('tank.start'), T: v('dhf.temp'), w: 0, out: 0, in: 0, fill: 0, heat: 0 } };
  const A = area(P); let line = mid ? 1e9 : 0, tout = v('line.temp'), last = { dest: null, ...zero(), out: 0, back: 0 }, evap = 0; const flow = zero(); if (mid) flow.sc1 = set.flow.sc1;
  const go = (p, to, dt, T) => (p < to ? Math.min(to, p + dt / T) : Math.max(to, p - dt / T)), up = (x) => x > .999, dn = (x) => x < .001, gapOf = () => RINGS.find((r) => s[r] > .5) || 'down', sum = (o) => M.reduce((a, m) => a + o[m], 0);
  return {
    // 传感器：到位开关只在两头亮，流量计、转速表、温度计照实读
    inputs: () => ({ X_WAF: waf.t >= v('robot.place'), X_CLP: up(s.clamp), X_UCL: dn(s.clamp), X_ZERO: s.rpm < 1, X_A1_IN: up(s.a1), X_A1_OUT: dn(s.a1), X_A2_IN: up(s.a2), X_A2_OUT: dn(s.a2), X_DV_REC: up(s.dv), X_DV_WST: dn(s.dv) || fault === 'lsLie', X_DA_REC: up(s.da), X_DA_WST: dn(s.da),
      X_RB_UP: up(s.base), X_RB_DN: dn(s.base), X_RA_UP: up(s.acid), X_RA_DN: dn(s.acid), X_RW_UP: up(s.water), X_RW_DN: dn(s.water), X_RO_UP: up(s.org), X_RO_DN: dn(s.org), X_EB_OP: up(s.eb), X_EB_CL: dn(s.eb), X_EA_OP: up(s.ea), X_EA_CL: dn(s.ea), X_EO_OP: up(s.eo), X_EO_CL: dn(s.eo),
      F_SC1: flow.sc1, F_DHF: flow.dhf, F_WTR: flow.water, F_IPA: flow.ipa, N_RPM: s.rpm, T_TK1: tk.sc1.T, L_TK1: tk.sc1.V, L_TK2: tk.dhf.V }),
    step(O, dt) {
      waf.t += dt; s.clamp = go(s.clamp, waf.t > 0 && O.Y_UCL ? 0 : 1, dt, v('clamp.move'));
      if (!(stuck && up(s.dv)) && fault !== 'recStuck') s.dv = go(s.dv, O.Y_DV ? 1 : 0, dt, valveT); if (!(fault === 'dhfStuck' && up(s.da))) s.da = go(s.da, O.Y_DA ? 1 : 0, dt, v('valve.move'));
      for (const [r, y] of R_Y) if (!(r === 'acid' && fault === 'ringStuck' && !O.Y_RA)) s[r] = go(s[r], O[y] ? 1 : 0, dt, v('ring.move'));
      if (fault !== 'armStuck' || O.Y_A1 === 0) s.a1 = go(s.a1, O.Y_A1, dt, v('arm.move')); else s.a1 = Math.min(.6, go(s.a1, 1, dt, v('arm.move'))); s.a2 = go(s.a2, O.Y_A2, dt, v('arm.move'));
      s.eb = go(s.eb, O.Y_EB, dt, v('exh.move')); if (fault !== 'exhStuck') s.ea = go(s.ea, O.Y_EA, dt, v('exh.move')); s.eo = go(s.eo, O.Y_EO, dt, v('exh.move'));
      const to = O.Y_SRV ? O.A_RPM * kN : 0; s.rpm += Math.max(-v('spin.down') * dt, Math.min(v('spin.up') * dt, to - s.rpm));
      // 喷嘴：开阀先把吸回去的那段填满；关阀后喷嘴口挂着一小段，不回吸就会滴下来
      for (const [m, y, b, a] of NOZ) {
        const n = noz[m], c = O[y]; if (c !== n.cmd) { n.cmd = c; n.tm = 0; if (!c && n.on) n.tip = v('noz.tip'); if (c) n.tip = 0; } n.tm += dt; if (n.tm >= v(c ? 'noz.on' : 'noz.off') - 1e-9) n.on = c ? 1 : 0;
        if (O[b]) n.tip = Math.max(0, n.tip - v('noz.tip') * dt / v('suck.time') * 1.05);
        if (n.tip > .02 && !c && n.tm > v('drip.wait')) { drip.push({ m, ml: n.tip }); if (s[a] > .1) { film[m] += n.tip; fed[m] += n.tip; } n.tip = 0; }
      }
      for (const [m, , , , a] of NOZ) { const n = noz[m]; n.q = O[a] || n.q || 0; flow[m] = n.on * n.q * (m === 'water' ? kW : m === 'ipa' && fault === 'noIpa' ? 0 : 1); }
      // 供液罐：泵出去、收回来、补新的、加热。管里放凉的那一段先出来
      if (flow.sc1 > 0) line += flow.sc1 / 60 * 1000 * dt; else if (noz.sc1.tm > 5) line = 0; tout = line > v('line.vol') ? tk.sc1.T : v('line.temp');
      for (const [m, f] of FILL) { const k = tk[m], o = flow[m] / 60 * dt, add = O[f] ? v('tank.fillFlow') / 60 * dt : 0; k.V -= o; k.out += o * 1000; k.T += (v('dhf.temp') - k.T) * add / k.V; k.V += add; k.fill += add * 1000; }
      if (O.Y_H1 && !cold) { tk.sc1.T += v('tank.heat') * 1000 * dt / (tk.sc1.V * 4180); } tk.sc1.heat = O.Y_H1 && !cold ? 1 : 0;
      // 最里面那道升着的环接液。阀没走到排废位，就按还在往回收漏算
      const gap = gapOf(), dest = gap === 'base' ? (s.dv > .001 ? 'sc1Rec' : 'baseWaste') : gap === 'acid' ? (s.da > .001 ? 'dhfRec' : 'acidWaste') : gap === 'water' ? 'waterDrain' : gap === 'org' ? 'orgWaste' : 'spill';
      const L = sum(flow), Q = L / 60 * 1000, V = sum(film), med = film.ipa > V / 2 ? 'ipa' : 'water';
      let out = 0; if (L > 0 && s.rpm > 1) out = Math.max(0, Q + (V - Math.min(40, filmVol(P, med, s.rpm, L))) / .15); else if (V > 0 && s.rpm > 1) { const h = V / (A * 1e6); out = (V - thin(P, med, s.rpm, h, dt) * A * 1e6) / dt; }
      const take = Math.min(V, out * dt), rest = L > 0 ? 0 : Math.min(V - take, v('ipa.evap') * 1e-6 * dt * A * 1e6), D = (led[dest] ||= zero()); last = { dest: take > 1e-9 ? dest : null, ...zero(), out: take / dt, back: 0 };
      for (const m of M) { const f = V > 0 ? film[m] / V : 0, q = take * f, add = flow[m] / 60 * 1000 * dt; last[m] = q; D[m] += q; film[m] += add - q - rest * f; fed[m] += add; } evap += rest;
      // 背面：水从中间喷上来，沿背面甩出去，进的是同一道环
      back.on = O.Y_BSW ? 1 : 0; const bi = back.on * v('back.flow') / 60 * 1000 * dt, bo = s.rpm > 1 ? back.vol * (1 - Math.exp(-dt / v('back.tau'))) : 0; back.vol += bi - bo; back.fed += bi; if (bo > 1e-9) { D.water += bo; last.water += bo; last.back = bo; last.dest = dest; }
      // 收回来的进罐；借用的排废管里还剩多少别人的药液
      const got = sum(last); for (const [d, m] of REC) if (dest === d && got > 0) { const k = tk[m], x = got / 1000; if (m === 'sc1') k.T += (v('ret.temp') - k.T) * x / (k.V + x); k.V += x; k.in += got; k.w += got - last[m]; }
      for (const [d, m] of WST) if (dest === d && got > 0) pipe[d] += (last[m] / got - pipe[d]) * (1 - Math.exp(-got / v('pipe.vol')));
      last.gap = gap;
    },
    truth(ledger) {
      const V = sum(film); return { ...s, gap: gapOf(), vol: V, h: V / (A * 1e6), frac: V > 1e-9 ? { sc1: film.sc1 / V, water: film.water / V, dhf: film.dhf / V, ipa: film.ipa / V } : zero(), flow: { ...flow }, last: { ...last }, tout, back: { ...back }, drips: drip.length, drip: drip.at(-1), pipe: { ...pipe }, start, evap,
        fed: ledger && { ...fed }, led: ledger && Object.fromEntries(Object.entries(led).map(([d, o]) => [d, { ...o }])), tk: ledger && { sc1: { ...tk.sc1 }, dhf: { ...tk.dhf } } };
    },
  };
}
