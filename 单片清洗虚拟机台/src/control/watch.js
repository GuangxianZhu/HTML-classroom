// 一直在后台看着的那部分：流量、阀、环、风门、手臂、转速有没有跟上命令，没跟上就报警；供液罐自己加热、补液。
// 第 4、5 章的控制程序和第 6 章的“按表执行”共用这一份，所以两边的报警一模一样。只读点表里的反馈。
export const LQ = { sc1: { y: 'Y_SC1', a: 'A_SC1', f: 'F_SC1', sb: 'Y_SB_S', n: 'SC1' }, dhf: { y: 'Y_DHF', a: 'A_DHF', f: 'F_DHF', sb: 'Y_SB_D', n: 'DHF' }, water: { y: 'Y_WTR', a: 'A_WTR', f: 'F_WTR', sb: 'Y_SB_W', n: '水' }, ipa: { y: 'Y_IPA', a: 'A_IPA', f: 'F_IPA', sb: 'Y_SB_I', n: 'IPA' } };
export const BK = {
  sc1: { dv: 'Y_DV', rec: 'X_DV_REC', wst: 'X_DV_WST', alm: 'ALM-001', tm: 'dv', head: 'sc1head', main: 'sc1', tail: 'sc1tail', rh: 'rinse1head', r: 'rinse1', way: '酸排废' },
  dhf: { dv: 'Y_DA', rec: 'X_DA_REC', wst: 'X_DA_WST', alm: 'ALM-007', tm: 'da', head: 'dhfhead', main: 'dhf', tail: 'dhftail', rh: 'rinse2head', r: 'rinse2', way: '碱排废' },
};
export const RING = { Y_RB: ['X_RB', '碱'], Y_RA: ['X_RA', '酸'], Y_RW: ['X_RW', '水'], Y_RO: ['X_RO', '有机'] };

export function makeWatch(P, O, mid = false) {
  const v = (k) => P[k].v, dt = v('scan'), ge = (a, b) => a >= b - 1e-9, tm = { dv: 0, da: 0, rec: 0, water: 0, flow: 0, rpm: 0, tank: 0, Y_RB: 0, Y_RA: 0, Y_RW: 0, Y_RO: 0, Y_A1: 0, Y_A2: 0, Y_EB: 0, Y_EA: 0, Y_EO: 0 };
  const open = { sc1: 9, dhf: 0, water: 0, ipa: 0 }, seen = { sc1: mid, dhf: false, water: false, ipa: false }; let ref = O.A_RPM;
  const at = (I, b) => I[b.wst] && !I[b.rec];                              // 只有排废位亮，才算到位
  const ringOk = (I, r) => { const u = I[RING[r][0] + '_UP'], d = I[RING[r][0] + '_DN']; return O[r] ? u && !d : d && !u; };
  const tankOk = (I) => Math.abs(I.T_TK1 - v('sc1.temp')) <= v('sc1.tempTol') && I.L_TK1 >= v('tank.low') && I.L_TK2 >= v('tank.low');
  const rpmOk = (I) => Math.abs(I.N_RPM - O.A_RPM) <= O.A_RPM * v('lim.rpm') / 100;
  return {
    save: () => [tm, open, seen, [ref]], load(k) { [tm, open, seen].forEach((o, i) => Object.assign(o, k[i])); [ref] = k.at(-1); },
    LQ, tm, open, seen, at, ringOk, tankOk, rpmOk, ringsOk: (I) => Object.keys(RING).every((r) => ringOk(I, r)),
    scan(I, raise) {
      if (I.X_DV_WST && I.X_DV_REC) raise('ALM-002', 'X_DV_WST');
      for (const k of ['sc1', 'dhf']) { const c = BK[k]; if (!O[c.dv]) { tm[c.tm] = at(I, c) ? 0 : tm[c.tm] + dt; if (ge(tm[c.tm], v('lim.valve'))) raise(c.alm, c.wst); } else tm[c.tm] = 0; }
      { const c = O.Y_DV ? BK.sc1 : O.Y_DA ? BK.dhf : null; tm.rec = c && !I[c.rec] ? tm.rec + dt : 0; if (c && ge(tm.rec, v('lim.valve'))) raise('ALM-008', c.rec); }
      let off = false; for (const m in LQ) { const l = LQ[m]; if (!O[l.y]) { open[m] = 0; seen[m] = false; continue; } open[m] += dt; if (I[l.f] > 0 && I[l.f] >= O[l.a] * v('lim.seen') / 100) seen[m] = true; if (!seen[m] && ge(open[m], v('lim.flowOn'))) raise(m === 'water' ? 'ALM-003' : 'ALM-011', l.f); if (seen[m] && Math.abs(I[l.f] - O[l.a]) > O[l.a] * v('lim.flow') / 100) off = l.f; }
      tm.water = O.Y_WTR ? open.water : 0; tm.flow = off ? tm.flow + dt : 0; if (ge(tm.flow, v('lim.flowTime'))) raise('ALM-004', off);
      const same = Math.abs(ref - O.A_RPM) < 1; ref += Math.max(-v('spin.down') * dt, Math.min(v('spin.up') * dt, O.A_RPM - ref));   // 加速途中不判
      tm.rpm = same && O.A_RPM && Math.abs(I.N_RPM - O.A_RPM) > O.A_RPM * v('lim.rpm') / 100 ? tm.rpm + dt : 0; if (ge(tm.rpm, v('lim.rpmTime'))) raise('ALM-005', 'N_RPM');
      for (const r in RING) { tm[r] = ringOk(I, r) ? 0 : tm[r] + dt; if (ge(tm[r], v('lim.ring'))) raise('ALM-006', RING[r][0] + (O[r] ? '_UP' : '_DN')); }
      for (const y of ['Y_A1', 'Y_A2']) { const x = y.replace('Y', 'X'); tm[y] = O[y] !== +I[x + '_IN'] || O[y] === +I[x + '_OUT'] ? tm[y] + dt : 0; if (ge(tm[y], v('lim.arm'))) raise('ALM-012', x + '_IN'); }
      for (const y of ['Y_EB', 'Y_EA', 'Y_EO']) { const x = y.replace('Y', 'X') + (O[y] ? '_OP' : '_CL'); tm[y] = I[x] ? 0 : tm[y] + dt; if (ge(tm[y], v('lim.exh'))) raise('ALM-009', x); }
      O.Y_UNL = I.X_ZERO && O.Y_UCL ? 1 : 0;                                 // 门锁：主轴停稳、爪松开了，才放开
      // 供液罐自己管自己：加热、补液
      if (I.T_TK1 < v('sc1.temp') - v('tank.hys')) O.Y_H1 = 1; else if (I.T_TK1 >= v('sc1.temp')) O.Y_H1 = 0;
      for (const [y, l] of [['Y_F1', 'L_TK1'], ['Y_F2', 'L_TK2']]) if (I[l] < v('tank.fill')) O[y] = 1; else if (I[l] >= v('tank.vol')) O[y] = 0;
    },
  };
}

// 给“按表执行”用的一套：信号怎么看。X_… 亮、!X_… 灭、F_… 看到流量、N_RPM 转速到了、TANK 罐准备好了、ML_WTR 水量冲够了
export function makeKit(P, O) {
  const W = makeWatch(P, O), v = (k) => P[k].v;
  return {
    scan: W.scan, count: (I, c, dt) => { c.ml = (c.ml || 0) + I.F_WTR / 60 * 1000 * dt; },
    limit: (s) => (s === 'TANK' ? ['ALM-010', v('lim.tank')] : null),
    see(s, I, r, c) {
      if (s[0] === '!') return !I[s.slice(1)]; if (s === 'TANK') return W.tankOk(I); if (s === 'N_RPM') return W.rpmOk(I);
      if (s === 'ML_WTR') return (c.ml || 0) >= r.wait * O.A_WTR / 60 * 1000 * (1 - v('lim.flow') / 100) - 1e-6;
      const m = Object.keys(LQ).find((k) => LQ[k].f === s); return m ? W.seen[m] : !!I[s];
    },
  };
}
