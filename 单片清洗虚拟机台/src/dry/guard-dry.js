// 干燥腔的控制：时序表（table.js 执行）+ 压力回路 + 一直在看的异常 + 联锁。只读点表里的反馈，数字和应对都来自 JSON。
import { makeTable } from '../control/table.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const CFG = { down: 'temp', kg: 1, gauge: 2, look: 1, ilk: 1 };
// 时序表里的 slow.p、set.peak 换成数字；写错的几种程序在这里改行
export function buildRows(P, R, T, set, cfg = CFG) {
  const st = Object.fromEntries(R.steps.map((s) => [s.key, s])), v = (x) => (typeof x === 'string' ? set[x] : x), pk = { slow: Math.min(v(st.slow.p), set.peak), fast: set.peak };
  const one = (x) => { const [a, b] = x.split('.'); if (x === 'kgmin') return R.kgmin.v; if (b === 'sec') return v(st[a].sec); if (b === 'p') return pk[a]; if (b === 'v') return (pk[a] - (a === 'fast' ? pk.slow : 0)) / v(st[a].sec); if (!P[x]) throw new Error('时序表里没有这个数：' + x); return P[x].v; }, num = (x) => (typeof x === 'number' ? x : one(x));
  return T.rows.map((r) => ({ ...r, gate: r.gate ? 1 : 0, wait: num(r.wait), see: r.see.filter((s) => cfg.look || r.id !== '30-1' || !/^X_LK|^!X_UL/.test(s)), do: r.do.map(([y, x]) => [y, num(x)]) }))
    .map((r) => (r.id === '70-1' && !cfg.kg ? { ...r, wait: set.flow, see: [] } : r));
}
const hi = (I) => Math.max(I.P_A, I.P_B), lo = (I) => Math.min(I.P_A, I.P_B), cool = (I) => Math.min(I.T_A, I.T_B);
export const condOk = (P, c, I, O, cfg = CFG) => (c === 'P_0' ? (cfg.gauge === 1 ? I.P_A : hi(I)) < P['ctl.zero'].v : c === 'P_MAX' ? hi(I) < P['lim.high'].v : c === 'P_FLOW' ? !(O.A_F > 0) || lo(I) > P['lim.flowP'].v : c === 'T_OK' ? I.T_W < P['lim.cut'].v : !!I[c]);
// 断气的时候，阀和锁销对不上命令是当然的，所以那几样先看 X_AIR。
// 异常怎么看出来。c 是控制器自己知道的事：升压目标、走到哪一步、哪条排气路
const SEE = {
  power: (I) => !I.X_PWR, air: (I) => !I.X_AIR, gas: (I) => !I.X_GAS, lockSlow: (I, O, c) => I.X_AIR && O.Y_LK && !(I.X_LK1 && I.X_LK2) && !c.locked, lockLost: (I, O, c) => O.Y_LK && c.locked && !(I.X_LK1 && I.X_LK2), lockBack: (I, O) => I.X_AIR && !O.Y_LK && (!I.X_UL || I.X_LK1 || I.X_LK2),
  gapP: (I, O, c) => Math.abs(I.P_A - I.P_B) > c.v('lim.gapP'), gapT: (I, O, c) => Math.abs(I.T_A - I.T_B) > c.v('lim.gapT'), pHigh: (I, O, c) => hi(I) > c.v('lim.high'), pLow: (I, O, c) => O.A_F > 0 && lo(I) < c.v('lim.flowP'),
  inPos: (I, O, c) => I.X_AIR && Math.abs(I.Z_IN - O.A_IN) > c.v('lim.pos'), bpPos: (I, O, c) => I.X_AIR && Math.abs(I.Z_BP - O.A_BP) > c.v('lim.pos'), inValve: (I, O) => I.X_AIR && (I.X_SIDE !== O.Y_SIDE || I.X_LOW !== O.Y_LOW), lag: (I, O, c) => c.sp - hi(I) > c.v('lim.lag'),
  noFlow: (I, O, c) => O.A_F > 0 && I.F_IN < c.need * c.v('lim.none') / 100, fewFlow: (I, O, c) => O.A_F > 0 && I.F_IN < c.need * c.v('lim.few') / 100, cold: (I, O, c) => cool(I) < c.set - c.v('lim.cold'), wallCold: (I, O, c) => I.T_W < c.set - c.v('lim.wall'), wallHot: (I, O, c) => I.T_W > c.set + c.v('lim.hot'), long: () => true,
};
export function makeController(P, S, rows0, init, set, R, cfg0 = {}) {
  const cfg = { ...CFG, ...cfg0 }, v = (k) => P[k].v, dt = v('scan'), O = { Y_DR: 0, Y_LK: 0, Y_PMP: 0, Y_LOW: 0, Y_SIDE: 0, A_IN: 0, A_P: 0, A_V: 0, A_F: 0, Y_EX: 0, A_BP: 0, Y_SV: 1, Y_HT: 0, Y_FAN: 0, ...init };
  const c = { v, sp: 0, set: set.temp, locked: false, need: R.kgmin.v, small: false, act: '', kg: 0 }, tm = {}, fired = {}, alm = {}, log = [], blk = {}, total = R.kgmin.v * set.flow / 60; let rows = rows0, t = -dt, ii = 0, ib = 0, t0 = null, p0 = 0, out = null, rk = 'load', quiet = 0;
  const kit = { scan: (I, raise) => { for (const a in alm) raise(a); }, count: (I, k) => { k.kg = (k.kg || 0) + I.F_IN / 60 * dt; c.kg = k.kg; }, see: (s, I, r, k) => (s[0] === '!' ? !I[s.slice(1)] : s === 'P_0' ? condOk(P, s, I, O, cfg) : s === 'P_SP' ? hi(I) > O.A_P - v('ctl.near') : s === 'KG' ? (k.kg || 0) >= total - 1e-6 : s === 'READY' ? hi(I) < v('ctl.zero') && Math.abs(I.T_W - set.temp) < v('lim.wall') : !!I[s]) };
  let tab = makeTable(rows, O, kit, { dt, stall: 1e9 });
  // 压力回路：升压和保压用进气调节阀，流通时用背压阀，降压时看着温度放
  function loop(I, O) {
    const p = hi(I), gas = O.Y_LOW || O.Y_SIDE, fl = O.A_F > 0, room = v('eq.in') / 60 * Math.sqrt(clamp(1 - p / v('eq.pump'), .02)) * (O.Y_SIDE ? 1 : v('eq.low')), down = !gas && O.Y_DR && O.Y_LK && O.A_P === 0 && c.act !== 'seal' && (rk === 'down' || rk === 'open' || c.act === 'vent'), Tm = cool(I); c.need = R.kgmin.v; O.A_IN = 0; O.A_BP = 0; O.Y_SV = 1;
    if (gas) {
      if (c.sp < O.A_P && c.sp - p < v('lim.lag') * 1.3) c.sp = Math.min(O.A_P, c.sp + O.A_V * dt); const e = c.sp - p; ii = clamp(ii + e * .012 * dt, -.002, .02);
      const f = fl && !c.small ? R.kgmin.v / 60 : Math.max(0, e * .02 + ii); O.A_IN = clamp(f / room) * 100; c.need = fl && c.small ? 0 : R.kgmin.v; if (c.small && fl) c.need = v('eq.slow') * .8;
    } else ii = 0;
    if (fl) { if (c.small) { O.Y_EX = 0; c.hold = lo(I) < v('lim.flowP') || (c.hold && lo(I) < v('lim.flowP') + .2); O.Y_SV = c.hold ? 1 : 0; } else { const e = p - O.A_P; ib = clamp(ib + e * .012 * dt, -.02, .03); O.A_BP = clamp((R.kgmin.v / 60 + e * .03 + ib) / (v('eq.bp') / 60)) * 100; } }
    if (down) {
      if (t0 === null) { t0 = t; p0 = p; c.sp = p; ib = 0; } const g = clamp((Tm - v('ctl.floor')) / v('ctl.band'));
      if (cfg.down === 'time') c.sp = p0 * (1 - clamp((t - t0) / set.down)) ** 1.5; else if (p - c.sp < .5) c.sp = Math.max(0, c.sp - v('ctl.fast') * g * dt); if (Tm < v('ctl.floor') && cfg.down !== 'time') c.sp = Math.min(p, c.sp + .02);
      if (c.small) { O.Y_EX = 0; O.Y_SV = Tm < v('ctl.floor') ? 1 : 0; } else { O.Y_EX = 1; const e = p - c.sp; ib = clamp(ib + e * .02 * dt, 0, .067); O.A_BP = p < .6 && g > .3 ? 100 : cfg.down !== 'time' && Tm < v('ctl.floor') ? 0 : clamp((e * .08 + ib) / (v('eq.bp') / 60)) * 100; }
    } else if (!fl) O.Y_EX = 0;
    if (I.T_W < set.temp - .5) O.Y_HT = 1; else if (I.T_W > set.temp) O.Y_HT = 0;
  }
  const clear = () => { for (const q of [tm, fired, alm, blk]) for (const k in q) delete q[k]; };
  return {
    log, alm, clear, 
    // warm：按了复位、还没按恢复。切断过的，先关住剩下的压力、把腔壁热回来，别的不动
    warm: () => { c.warm = true; },
    // 下面两个只有恢复页（干燥恢复.html）用。park：控制器重启以后，照着门和锁现在的位置写命令，其余全关，停着等人
    park(I, k) { for (const y in O) O[y] = 0; O.Y_DR = I.X_OUT ? 0 : 1; O.Y_LK = I.X_UL ? 0 : 1; c.act = 'cut'; c.locked = !!(I.X_LK1 && I.X_LK2); rk = k; quiet = 0; },
    // recover：从时序表的某一行接着做。前面的行当作做过了，报警清掉，后面照常盯着
    recover(from, I) {
      clear(); const i = rows0.findIndex((r) => r.id === from); rows = rows0.slice(i).map((r, j) => (j ? r : { ...r, from: '', wait: 0, see: r.id === '70-1' ? [] : r.see })); tab = makeTable(rows, O, kit, { dt, stall: 1e9 });
      Object.assign(c, { act: '', warm: false, small: false, hold: 0, sp: hi(I), kg: 0, locked: !!(I.X_LK1 && I.X_LK2) }); ii = ib = quiet = 0; t0 = null; rk = rows[0].k; for (const y of ['Y_LOW', 'Y_SIDE', 'Y_EX', 'A_F', 'A_P', 'A_IN', 'A_BP', 'Y_FAN']) O[y] = 0; O.Y_SV = 1; O.A_V = rows0.find((r) => r.id === '30-1').do.find(([y]) => y === 'A_V')[1];
    },
    scan(I) {
      t += dt; if (I.X_LK1 && I.X_LK2 && O.Y_LK) c.locked = true; if (!O.Y_LK) c.locked = false;
      if (!['no', 'seal', 'vent', 'cut'].includes(c.act)) { const n = tab.log.length; tab.scan(I); const st = tab.status(); if (st.rk && st.rk !== rk) rk = st.rk; for (const l of tab.log.slice(n)) if (l.row) log.push({ t, row: l.row, k: rows.find((r) => r.id === l.row).k }); quiet = st.ts; } else quiet += dt;
      const ph = c.act === 'vent' ? 'down' : S.phaseOf[rk];     // 放空也是降压，照降压那一列应对，小口照样能用
      for (const e of S.events) {
        if (cfg.off?.includes(e.id)) continue;
        const act = e.act[ph], on = act !== 'na' && !(c.act === 'cut' || (c.act && c.act !== 'slow' && c.act !== 'go' && e.act.up !== 'vent' && e.act.up !== 'cut' && !(c.act === 'vent' && act === 'slow'))) && (e.id !== 'fewFlow' || !c.small) && SEE[e.see](I, out || O, c); tm[e.id] = on ? (tm[e.id] || 0) + dt : 0; if (!on || !(e.t === null || tm[e.id] >= v(e.t) - 1e-9) || fired[e.id] === ph) continue;
        fired[e.id] = ph; if (!(e.alm in alm)) { alm[e.alm] = t; log.push({ t, alm: e.alm, act }); } const rank = { go: 0, slow: 1, seal: 2, no: 3, vent: 4, cut: 5 }; if (act === 'slow') c.small = true; if (rank[act] > (rank[c.act] ?? -1)) { c.act = act; quiet = 0; }
      }
      if (c.act === 'cut') { for (const y in O) if (y !== 'Y_FAN') O[y] = y === 'Y_LK' || y === 'Y_DR' ? O[y] : 0; O.Y_FAN = 1; if (c.warm) { O.Y_SV = 1; O.Y_HT = I.T_W < set.temp ? 1 : 0; } } else {
        if (c.act === 'no') { O.Y_LOW = O.Y_SIDE = 0; O.A_P = O.A_F = 0; if (condOk(P, 'P_0', I, O, cfg) && I.X_PWR) { O.Y_LK = 0; if (I.X_UL && !I.X_LK1 && !I.X_LK2) O.Y_DR = 0; } }
        if (c.act === 'seal') { O.Y_LOW = O.Y_SIDE = O.Y_EX = 0; O.A_F = 0; } if (c.act === 'vent') { O.Y_LOW = O.Y_SIDE = 0; O.A_F = O.A_P = 0; } if (!I.X_GAS) O.Y_FAN = 1; O.Y_PMP = ['down', 'open'].includes(rk) || ['seal', 'vent', 'no'].includes(c.act) ? 0 : 1; loop(I, O);
      }
      const o = { ...O }; if (cfg.ilk && c.act !== 'cut') for (const k of S.ilk) for (const y of k.y) { const stop = o[y] === k.v && !k.need.every((n) => condOk(P, n, I, O, cfg)), id = k.id + y; if (stop) { o[y] = 1 - k.v; if (!blk[id]) log.push({ t, ilk: k.id, y }); } blk[id] = stop; }
      out = o; return o;
    },
    status: () => { const st = tab.status(), done = st.step === 'done'; return { rk, act: c.act, small: c.small, done, sp: c.sp, kg: c.kg, quiet, alm: { ...alm }, stuck: st.block.length > 0 && !st.running, block: st.block }; },
  };
}
