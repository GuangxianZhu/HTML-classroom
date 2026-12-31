// 虚拟设备：高压干燥腔。只认点表里的输出，算真实的压力、温度、克数，再给出传感器读数（可能是坏的）。
// 控制器看不到这里的真实状态；坏在哪由 inject() 决定。压力由“腔里有多少克、多热”反推，所以每一克都对得上账。
import { makeWafer, mol } from './model.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), PA = .1;
// drift 是慢慢变坏的那几样，只有恢复页用：tw 腔壁温度计偏多少度，f 流量计读数的倍数，pa 压力表 A 偏多少，sv 慢放阀还剩几成
export function makePlant(P, tb, set, drift = {}) {
  const v = (k) => P[k].v, V = v('cham.v') / 1e3, share = v('mix.layer'), F0 = 1.5 / 60, bad = {}, latch = {}, W = makeWafer(P, tb, set.ipa), ev = {}, rho16 = Math.sqrt(tb.rho(80, 16) * 16);
  const s = { t: 0, door: 0, pin: 0, pump: 1, low: 0, side: 0, ex: 0, sv: 0, zin: 0, zbp: 0, Tw: set.temp, T: set.temp, p: PA, m: tb.rho(set.temp, PA) * V, dome: false, ta: set.temp, tb: set.temp, ppm: 0, relief: false, wl: 0, dew: false, pull: false, pc: 0, fin: 0, fout: 0, burst: false, side0: 0, heat: 0 };
  const led = { in: 0, out: 0, relief: 0, leak: 0, air: 0, start: s.m }, frozen = {}, pinBad = () => bad.lockStick || bad.lockLie;
  const mark = (k, t, why) => { if (!(k in ev)) ev[k] = { t, why }; };
  const go = (k, to, sec, dt) => { s[k] = s[k] < to ? Math.min(to, s[k] + dt / sec) : Math.max(to, s[k] - dt / sec); };
  // 温度和克数已知，反推压力。落在液和气之间，就是撞线了
  const pOf = (m, T, p0) => {
    const r = m / V; if (T < tb.Tc) { const ps = tb.psat(T), g = tb.sat, i = clamp(g.findIndex((q) => q[0] > T), 1, g.length - 1), u = (T - g[i - 1][0]) / (g[i][0] - g[i - 1][0]), l = g[i - 1][2] + (g[i][2] - g[i - 1][2]) * u, d = g[i - 1][3] + (g[i][3] - g[i - 1][3]) * u; if (r > d && r < l) return [ps, true]; }
    let a = .1, b = 26; if (p0 > .3) { const w = .15; if (tb.rho(T, p0 - w) < r && tb.rho(T, p0 + w) > r) { a = p0 - w; b = p0 + w; } } if (r < tb.rho(T, .1)) return [.1 * r / tb.rho(T, .1), false];
    for (let i = 0; i < 40 && b - a > 1e-5; i++) { const c = (a + b) / 2; if (tb.rho(T, c) < r) a = c; else b = c; } return [(a + b) / 2, false];
  };
  function step(O, dt) {
    s.t += dt; const pw = !bad.power && !latch.all, aw = pw && !bad.air && !latch.air, mv = aw && !latch.move, o = (k) => (pw ? O[k] : 0), oa = (k) => (aw ? O[k] : 0), P0 = s.p, tv = v('eq.valve');
    // 1. 机构和阀
    if (mv && !pinBad() && (O.Y_LK || s.door > .98)) go('pin', O.Y_LK && s.door > .98 ? 1 : O.Y_LK ? s.pin : 0, v('eq.pin'), dt); if (mv && s.pin < .02) go('door', O.Y_DR ? 1 : 0, v('eq.door'), dt);
    go('pump', o('Y_PMP') && !bad.pump ? 1 : 0, 1, dt); go('low', oa('Y_LOW') ? 1 : 0, tv, dt); go('side', bad.sideOpen || oa('Y_SIDE') ? 1 : 0, tv, dt); go('ex', oa('Y_EX') ? 1 : 0, tv, dt); go('sv', latch.keep || oa('Y_SV') ? 0 : 1, tv, dt);
    go('zin', bad.inOpen ? 1 : oa('A_IN') / 100, .8, dt); if (!bad.bpShut) go('zbp', bad.bpOpen ? 1 : oa('A_BP') / 100, .8, dt); else s.zbp = 0;
    // 2. 腔壁：加热棒、散热、给流体的热
    const hot = (bad.heatRun || o('Y_HT')) && !bad.heatOff && s.Tw < v('lim.trip'); s.heat = hot ? 1 : 0;
    // 3. 门开着：和外面一样
    if (s.door < .98) {
      if (P0 > PA + v('ctl.zero')) { s.burst = true; mark('burst', s.t, P0); } led.air += s.m - tb.rho(s.Tw, PA) * V; s.m = tb.rho(s.Tw, PA) * V; s.p = PA; s.T = s.Tw; s.fin = s.fout = 0; s.dome = false;
      s.Tw += ((hot ? v('eq.heat') * 1e3 : 0) - v('eq.lose') * (s.Tw - 25)) * dt / (v('eq.wall') * 1e3);
    } else {
      // 4. 进多少、出多少
      const push = s.pump * Math.sqrt(clamp(1 - P0 / v('eq.pump'))), k = v('eq.in') / 60 * s.zin * push * (bad.filter ? v('fault.few') / 100 * .62 : 1), fl = k * s.low * (1 - s.side) * v('eq.low'), fs = k * s.side, fin = fl + fs;
      const rho = s.m / V, suck = Math.sqrt(Math.max(0, rho * (P0 - PA))) / rho16, open = P0 > PA + .01 && s.pin < .6 ? .03 : 0;             // 没锁好就有压力：门缝喷气
      if (!s.relief && P0 > v('eq.relief')) { s.relief = true; mark('relief', s.t, P0); } else if (s.relief && P0 < v('eq.relief') - 1) s.relief = false;
      const fb = v('eq.bp') / 60 * s.zbp * s.ex * suck, fv = v('eq.slow') / 60 * s.sv * suck * (drift.sv ?? 1), fr = s.relief ? .15 * suck : 0, fk = (bad.leak ? v('eq.leak') / 60 : 0) * suck + open * suck, fout = fb + fv + fr + fk;
      const add = fin * dt, sub = Math.min(fout * dt, s.m * .5), m1 = s.m + add - sub; led.in += add; led.relief += fr / (fout || 1) * sub; led.leak += fk / (fout || 1) * sub; led.out += (fb + fv) / (fout || 1) * sub; s.fin = fin; s.fout = fout; s.fleak = fk;
      if (open && P0 > .3) mark('gap', s.t, P0); if (fs > 1e-4 && P0 < v('lim.gentle') - .3) s.side0 += dt;
      // 5. 温度：压缩变热、放气变凉、进来的气、腔壁补热
      const UA = v('cham.ua') / 1e3 * (bad.uaLow ? v('fault.ua') / 100 : 1), Tin = bad.gasCold ? v('eq.cold') : set.temp, T0 = s.T; let T1 = T0, p1, dm;
      if (s.dome) { const L = 220 * clamp((tb.Tc - T0) / 51, .002) ** .38, q = UA * (s.Tw - T0) * dt; T1 = Math.min(T0 + (q - L * sub * .7) / (s.m * 2.6), tb.Tc - .01); if (T1 < -45) T1 = -45;[p1, dm] = pOf(m1, T1, P0); if (!dm) T1 = T0; }
      else {
        // 内能守恒：进来的带多少热、出去的带走多少热，剩下的平均到每一克，再反推温度。查表的误差不会越积越多（和 CoolProp 单独算的结果比过）
        const uAt = (T) => { const p = pOf(m1, T, P0)[0]; return tb.h(T, p) - 1e3 * p * V / m1; }, want = (s.m * (tb.h(T0, P0) - 1e3 * P0 * V / s.m) + add * tb.h(Tin, P0) - sub * tb.h(T0, P0)) / m1; let T2 = T0, cv = .8;
        for (let i = 0; i < 4; i++) { const u = uAt(T2); cv = clamp(uAt(T2 + .5) - u, .3, 2) / .5; const d = clamp((want - u) / cv, -3, 3); T2 += d; if (Math.abs(d) < 1e-4) break; }
        T1 = clamp(T2 + (s.Tw - T2) * (1 - Math.exp(-UA * dt / m1 / cv)), -45, 160); [p1, dm] = pOf(m1, T1, P0);
      }
      s.Tw += ((hot ? v('eq.heat') * 1e3 : 0) - v('eq.lose') * (s.Tw - 25) - UA * 1e3 * (s.Tw - T1)) * dt / (v('eq.wall') * 1e3);
      const less = Math.max(0, 1 - m1 / s.m), lost = Math.max(0, s.m - m1); s.m = m1; s.T = T1; s.p = p1; s.dome = dm; if (dm) mark('line', s.t, p1);
      const thru = fin > 0 ? sub - lost : 0, r = clamp(thru / dt / F0), r0 = 1 / v('mix.still'); s.tau = 1 / (r0 + (1 / v('mix.flow') - r0) * r); s.thru = Math.max(0, thru); s.less = less; s.lost = lost;
    }
    // 6. 片上的 IPA 和有没有液面拉墙
    const shut = s.door >= .98 && (s.pin > .5 || s.p > PA + .01), q = W.step({ t: s.t, dt, shut, gone: s.door < .98 && W.s.melted, p: s.p, T: s.T, rho: s.m / V, Tw: s.Tw, tau: s.tau || v('mix.still'), thru: s.thru || 0, less: s.less || 0, lost: s.lost || 0 }, mark), x = W.s;
    s.pc = q.pc; s.free = q.free; s.wl = x.layer / (q.M * share + x.layer); s.w = (x.layer + x.bulk) / (q.M + x.layer + x.bulk); s.dew = shut && x.melted && !q.free && s.p > .3 && mol(s.wl) > q.y; if (s.dew) mark('dew', s.t, s.p);
    s.pull = (s.dome && x.liq <= 0) || s.dew || (x.bare && !x.melted && s.p < q.pc && s.t - ev.bare.t < 3); if (s.pull) mark('pull', s.t, s.dome ? 'line' : s.dew ? 'dew' : 'bare');
    // 7. 温度计慢一拍；外罩里的二氧化碳
    for (const k of ['ta', 'tb']) s[k] += (s.T - s[k]) * dt / v('eq.lag'); s.ppm += ((s.fleak || 0) * (s.door < .98 ? 0 : 1) / 1.8 * 100 - s.ppm * v('eq.fan') * (O.Y_FAN || !pw ? 3 : 1)) * dt / v('eq.box');
  }
  function inputs() {
    const pg = Math.max(0, s.p - PA), on = (x) => +(x > .5); if (bad.gaugeHold) frozen.p ??= pg; const lit = +(s.pin > .97);
    return { X_WET: 1, X_DR: +(s.door > .98), X_OUT: +(s.door < .02), X_LK1: bad.lockLie ? 1 : lit, X_LK2: bad.lockOff ? 0 : lit, X_UL: +(s.pin < .03), X_LOW: on(s.low), X_SIDE: on(s.side), X_EX: on(s.ex), Z_IN: s.zin * 100, Z_BP: s.zbp * 100, F_IN: s.fin * 60 * (drift.f ?? 1),
      P_A: bad.gaugeZero ? 0 : bad.gaugeHold ? frozen.p : pg + (drift.pa || 0), P_B: pg, T_A: s.ta + (bad.tempHigh ? v('fault.tc') : 0), T_B: s.tb, T_W: s.Tw + (drift.tw || 0), X_AIR: bad.air ? 0 : 1, X_PWR: bad.power ? 0 : 1, X_GAS: +(s.ppm < v('lim.gas')) };
  }
  return { step, inputs, ev, led, inject: (k) => { bad[k] = true; if (k === 'power') latch.all = latch.move = true; if (k === 'air') latch.air = latch.move = true; },
    // 恢复页用：fix 修好；trip 看门狗切断全部输出（keep：慢放阀另有备用电，先撑住）；切断以后要 reset（复位）才重新送电送气，门和锁还要等 enable（恢复）才动得了
    fix: (l) => { for (const k of l) { delete bad[k]; if (/^gauge/.test(k)) delete frozen.p; } }, trip(keep) { latch.all = latch.move = true; latch.keep = !!keep; }, stop() { latch.move = true; }, reset() { latch.all = latch.air = latch.keep = false; }, enable() { latch.move = false; }, get cut() { return !!latch.all; },
    truth: () => ({ ...s, bad: { ...bad }, liq: W.s.liq, ipa: W.s.layer + W.s.bulk, away: W.s.out, all: W.s.all, melted: W.s.melted, bareNow: W.s.bare, Tf: W.s.Tf }), get s() { return s; }, wafer: W.s };
}
