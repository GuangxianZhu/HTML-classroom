// 虚拟设备：只认 I/O 表里的命令，按真实的快慢去动，再把传感器读数交回去。故障在这里注入。
// 控制器看不到 truth()，只有裁判和画面能看。每一毫升液体都记账：喷了多少、去了哪根管、罐里进出多少。
import { filmVol, thin, area } from '../film.js';
const M = ['sc1', 'water', 'dhf', 'ipa'], zero = () => ({ sc1: 0, water: 0, dhf: 0, ipa: 0 }), RINGS = ['base', 'acid', 'water', 'org'];
const R_Y = [['base', 'Y_RB'], ['acid', 'Y_RA'], ['water', 'Y_RW'], ['org', 'Y_RO']], NOZ = [['sc1', 'Y_SC1', 'Y_SB_S', 'a1', 'A_SC1'], ['dhf', 'Y_DHF', 'Y_SB_D', 'a1', 'A_DHF'], ['water', 'Y_WTR', 'Y_SB_W', 'a2', 'A_WTR'], ['ipa', 'Y_IPA', 'Y_SB_I', 'a2', 'A_IPA']], DRY = { sc1: 'noSc1', dhf: 'noDhf', ipa: 'noIpa' }, FILL = [['sc1', 'Y_F1'], ['dhf', 'Y_F2']], REC = [['sc1Rec', 'sc1'], ['dhfRec', 'dhf']], WST = [['acidWaste', 'sc1'], ['baseWaste', 'dhf']];

// 安全回路（急停、门、断电、IPA 气体）也在这里：它是硬件，不听程序的，切断以后要人复位才放开
// drift：传感器读数偏了多少（恢复页用），真实的东西不变，只有读数变；dv 例外，是 SC1 切换阀真的走多少秒（记录页用）
export function makePlant(P, set, faults, from = 'load', drift = {}) {
  const bad = new Set(faults), has = (k) => bad.has(k);
  const val = new Map(Object.entries(P).map(([k, p]) => [k, p.v])), v = (k) => val.get(k), mid = from === 'main', cold0 = has('tankCold');
  const kn = () => (has('rpmLow') ? v('fault.rpm') / 100 : 1), one = mid ? 1 : 0, sf = { door: 0, cut: false, gas: false, pa: v('exh.pa') };
  const s = { dv: one, da: 0, base: one, acid: one, water: one, org: one, rpm: mid ? set.rpm.sc1 * kn() : 0, a1: one, a2: one, clamp: one, eb: 1, ea: 0, eo: 0 }, waf = { t: mid ? 9 : 0 };
  const noz = Object.fromEntries(M.map((m) => [m, { cmd: 0, tm: 9, on: 0, tip: 0, ran: false }])); if (mid) Object.assign(noz.sc1, { cmd: 1, on: 1, ran: true });
  const film = zero(), fed = zero(), led = {}, drip = [], pipe = { acidWaste: 0, baseWaste: 0 }; if (mid) film.sc1 = filmVol(P, 'sc1', s.rpm, set.flow.sc1); const start = film.sc1;
  const back = { on: 0, vol: 0, fed: 0 }, tk = { sc1: { V: v('tank.start'), T: cold0 ? v('fault.cold') : v('sc1.temp') - .2 - (drift.T_TK1 || 0), w: 0, out: 0, in: 0, fill: 0, heat: 0 }, dhf: { V: v('tank.start'), T: v('dhf.temp'), w: 0, out: 0, in: 0, fill: 0, heat: 0 } };
  const A = area(P); let line = mid ? 1e9 : 0, tout = v('line.temp'), last = { dest: null, ...zero(), out: 0, back: 0 }, evap = 0; const flow = zero(); if (mid) flow.sc1 = set.flow.sc1;
  const go = (p, to, dt, T) => (p < to ? Math.min(to, p + dt / T) : Math.max(to, p - dt / T)), up = (x) => x > .999, dn = (x) => x < .001, gapOf = () => RINGS.find((r) => s[r] > .5) || 'down', sum = (o) => M.reduce((a, m) => a + o[m], 0);
  const SK = Object.keys(s), PK = { ...s, frac: zero() };
  return {
    // 传感器：到位开关只在两头亮，流量计、转速表、温度计照实读
    inputs: () => ({ X_WAF: waf.t >= v('robot.place') && !has('wafLost') && !waf.gone, X_CLP: up(s.clamp) && !has('clampLost'), X_UCL: dn(s.clamp) && !has('uclFail'), X_ZERO: s.rpm < 1, X_A1_IN: up(s.a1), X_A1_OUT: dn(s.a1), X_A2_IN: up(s.a2), X_A2_OUT: dn(s.a2), X_DV_REC: up(s.dv), X_DV_WST: dn(s.dv) || has('lsLie'), X_DA_REC: up(s.da), X_DA_WST: dn(s.da),
      X_RB_UP: up(s.base), X_RB_DN: dn(s.base), X_RA_UP: up(s.acid), X_RA_DN: dn(s.acid) || has('ringLie'), X_RW_UP: up(s.water), X_RW_DN: dn(s.water), X_RO_UP: up(s.org), X_RO_DN: dn(s.org), X_EB_OP: up(s.eb), X_EB_CL: dn(s.eb), X_EA_OP: up(s.ea), X_EA_CL: dn(s.ea), X_EO_OP: up(s.eo), X_EO_CL: dn(s.eo),
      F_SC1: flow.sc1, F_DHF: flow.dhf, F_WTR: flow.water * (drift.F_WTR || 1), F_IPA: flow.ipa, N_RPM: s.rpm, T_TK1: tk.sc1.T + (drift.T_TK1 || 0), L_TK1: tk.sc1.V, L_TK2: tk.dhf.V,
      X_EMO: !has('emo'), X_DOOR: !sf.door, X_PWR: !has('pwr'), X_AIR: !has('air'), X_GAS: !has('gas'), X_LEAK: !has('leak'), X_DRN: !has('drain'), X_SRV_OK: !has('servo') && !has('pwr'), P_EXH: sf.pa + (drift.P_EXH || 0) }),
    save: () => [s, waf, noz, film, fed, led, drip, pipe, back, tk, flow, sf, [line, tout, last, evap]], load(k) { [s, waf, noz, film, fed, led, drip, pipe, back, tk, flow, sf].forEach((o, i) => Object.assign(o, k[i])); [line, tout, last, evap] = k.at(-1); },
    // 机械手拿走湿片、放回湿片（交接页用）。片子上多少 mL IPA 跟着走
    take() { const ml = sum(film); for (const m of M) film[m] = 0; waf.gone = 1; return ml; }, put(ml) { film.ipa += ml; waf.gone = 0; },
    inject(id) { bad.add(id); if (id === 'doorBlip') sf.blip = v('fault.blip'); },
    // 恢复页用：修好、人按复位（起因还在，下一拍又会切断）、看门狗切断
    fix(ids) { for (const k of ids) bad.delete(k); }, reset() { sf.cut = sf.gas = false; }, trip() { sf.cut = true; },
    step(cmd, dt) {
      if (sf.blip > 0) sf.blip -= dt; sf.door = has('door') || sf.blip > 0 ? 1 : 0; if (has('emo') || has('pwr') || sf.door) sf.cut = true; if (has('gas')) sf.gas = true;
      // 安全回路和弹簧：切断以后，液体全关，切换阀弹回排废，夹爪靠弹簧夹住；没有电或没有气，环、手臂、风门停在原位
      const off = sf.cut || has('air'), held = off, O = off || sf.gas ? { ...cmd } : cmd; if (off) { O.Y_SC1 = O.Y_DHF = O.Y_WTR = O.Y_IPA = O.Y_DV = O.Y_DA = O.Y_BSW = O.Y_BSN = O.Y_N2 = O.Y_UCL = 0; O.Y_SB_S = O.Y_SB_D = O.Y_SB_W = O.Y_SB_I = 1; } if (sf.cut) { O.A_RPM = 0; O.Y_H1 = O.Y_F1 = O.Y_F2 = 0; } if (sf.gas) O.Y_IPA = 0;
      waf.t += dt; s.clamp = go(s.clamp, waf.t > 0 && O.Y_UCL && !has('uclFail') ? 0 : 1, dt, v('clamp.move'));
      if (!((has('valveStuck') || has('lsLie')) && up(s.dv)) && !(has('recStuck') && dn(s.dv))) s.dv = go(s.dv, O.Y_DV ? 1 : 0, dt, drift.dv || v(has('valveSlow') ? 'fault.slow' : 'valve.move')); if (!(has('dhfStuck') && up(s.da))) s.da = go(s.da, O.Y_DA ? 1 : 0, dt, v('valve.move'));
      if (!held) {
      for (const [r, y] of R_Y) if (!(r === 'acid' && has('ringStuck') && !O.Y_RA)) s[r] = go(s[r], O[y] ? 1 : 0, dt, v('ring.move'));
      if (!has('armStuck') || O.Y_A1 === 0 || s.a1 > .6) s.a1 = go(s.a1, O.Y_A1, dt, v('arm.move')); else s.a1 = Math.min(.6, go(s.a1, 1, dt, v('arm.move'))); s.a2 = go(s.a2, O.Y_A2, dt, v('arm.move'));
      s.eb = go(s.eb, O.Y_EB, dt, v('exh.move')); if (!has('exhStuck')) s.ea = go(s.ea, O.Y_EA, dt, v('exh.move')); s.eo = go(s.eo, O.Y_EO, dt, v('exh.move'));
      } sf.pa = v('exh.pa') * Math.min(1, Math.max(s.eb, s.ea, s.eo)) * (has('exhLow') ? v('fault.exh') / 100 : 1);
      const dead = has('pwr') || has('servo'), to = O.Y_SRV && !dead ? Math.max(O.A_RPM * kn(), has('noStop') ? Math.min(s.rpm, v('fault.creep')) : 0) : 0; s.rpm += Math.max(-v(dead ? 'spin.coast' : 'spin.down') * dt, Math.min(v('spin.up') * dt, to - s.rpm));
      // 喷嘴：开阀先把吸回去的那段填满；关阀后喷嘴口挂着一小段，不回吸就会滴下来
      for (const [m, y, b, a] of NOZ) {
        const n = noz[m], c = O[y]; if (c !== n.cmd) { n.cmd = c; n.tm = 0; if (!c && n.on) n.tip = v('noz.tip'); if (c) n.tip = 0; } n.tm += dt; if (n.tm >= v(c ? 'noz.on' : 'noz.off') - 1e-9) n.on = c ? 1 : 0;
        if (O[b]) n.tip = Math.max(0, n.tip - v('noz.tip') * dt / v('suck.time') * 1.05);
        if (n.tip > .02 && !c && n.tm > v('drip.wait')) { drip.push({ m, ml: n.tip }); if (s[a] > .1) { film[m] += n.tip; fed[m] += n.tip; } n.tip = 0; }
      }
      for (const [m, , , , a] of NOZ) { const n = noz[m]; n.q = (O[a] || n.q || 0); flow[m] = n.on * n.q / (m === 'water' ? drift.F_WTR || 1 : 1) * (m === 'water' ? (has('noWater') ? 0 : has('lowWater') ? v('fault.low') / 100 : 1) : has(DRY[m]) ? 0 : 1); }
      // 供液罐：泵出去、收回来、补新的、加热。管里放凉的那一段先出来
      if (flow.sc1 > 0) line += flow.sc1 / 60 * 1000 * dt; else if (noz.sc1.tm > 5) line = 0; tout = line > v('line.vol') ? tk.sc1.T : v('line.temp');
      for (const [m, f] of FILL) { const k = tk[m], o = flow[m] / 60 * dt, add = O[f] ? v('tank.fillFlow') / 60 * dt : 0; k.V -= o; k.out += o * 1000; k.T += (v('dhf.temp') - k.T) * add / k.V; k.V += add; k.fill += add * 1000; }
      const cold = has('tankCold'), heat = (O.Y_H1 || (has('heatRun') && !sf.cut)) && !cold; if (heat) { tk.sc1.T += v('tank.heat') * 1000 * dt / (tk.sc1.V * 4180); } tk.sc1.heat = heat ? 1 : 0;
      // 最里面那道升着的环接液。阀没走到排废位，就按还在往回收漏算
      const gap = gapOf(), dest = gap === 'base' ? (s.dv > .001 ? 'sc1Rec' : 'baseWaste') : gap === 'acid' ? (s.da > .001 ? 'dhfRec' : 'acidWaste') : gap === 'water' ? 'waterDrain' : gap === 'org' ? 'orgWaste' : 'spill';
      const L = sum(flow), Q = L / 60 * 1000, V = sum(film), med = film.ipa > V / 2 ? 'ipa' : 'water';
      let out = 0; if (L > 0 && s.rpm > 1) out = Math.max(0, Q + (V - Math.min(40, filmVol(P, med, s.rpm, L))) / .15); else if (V > 0 && s.rpm > 1) { const h = V / (A * 1e6); out = (V - thin(P, med, s.rpm, h, dt) * A * 1e6) / dt; }
      const take = Math.min(V, out * dt), rest = L > 0 ? 0 : Math.min(V - take, v('ipa.evap') * 1e-6 * dt * A * 1e6), D = (led[dest] ||= zero()); last = { dest: take > 1e-9 ? dest : null, sc1: 0, water: 0, dhf: 0, ipa: 0, out: take / dt, back: 0, gap };
      for (const m of M) { const f = V > 0 ? film[m] / V : 0, q = take * f, add = flow[m] / 60 * 1000 * dt; last[m] = q; D[m] += q; film[m] += add - q - rest * f; fed[m] += add; } evap += rest;
      // 背面：水从中间喷上来，沿背面甩出去，进的是同一道环
      back.on = O.Y_BSW ? 1 : 0; const bi = back.on * v('back.flow') / 60 * 1000 * dt, bo = s.rpm > 1 ? back.vol * (1 - Math.exp(-dt / v('back.tau'))) : 0; back.vol += bi - bo; back.fed += bi; if (bo > 1e-9) { D.water += bo; last.water += bo; last.back = bo; last.dest = dest; }
      // 收回来的进罐；借用的排废管里还剩多少别人的药液
      const got = sum(last); for (const [d, m] of REC) if (dest === d && got > 0) { const k = tk[m], x = got / 1000; if (m === 'sc1') k.T += (v('ret.temp') - k.T) * x / (k.V + x); k.V += x; k.in += got; k.w += got - last[m]; }
      for (const [d, m] of WST) if (dest === d && got > 0) pipe[d] += (last[m] / got - pipe[d]) * (1 - Math.exp(-got / v('pipe.vol')));
      last.gap = gap;
    },
    // 只要裁判结果的时候用：同一个对象反复填，不留存，省时间
    peek() {
      const V = sum(film), k = V > 1e-9 ? 1 / V : 0, f = PK.frac; for (const m of M) f[m] = film[m] * k; for (const q of SK) PK[q] = s[q];
      PK.cut = sf.cut; PK.air = has('air'); PK.gas = has('gas'); PK.pa = sf.pa; PK.wet = has('leak') || has('drain'); PK.unsure = has('clampLost') || has('wafLost') || has('servo'); PK.gap = gapOf(); PK.vol = V; PK.h = V / (A * 1e6); PK.flow = flow; PK.last = last; PK.tout = tout; PK.back = back; PK.drips = drip.length; PK.pipe = pipe; return PK;
    },
    truth(ledger) {                                                       // 裁判每一小步都看，不抄一份，省时间；要留下来的（ledger）才抄
      const V = sum(film); return { dv: s.dv, da: s.da, base: s.base, acid: s.acid, water: s.water, org: s.org, rpm: s.rpm, a1: s.a1, a2: s.a2, clamp: s.clamp, eb: s.eb, ea: s.ea, eo: s.eo, cut: sf.cut, air: has('air'), gas: has('gas'), pa: sf.pa, wet: has('leak') || has('drain'), unsure: has('clampLost') || has('wafLost') || has('servo'), gap: gapOf(), vol: V, h: V / (A * 1e6), frac: V > 1e-9 ? { sc1: film.sc1 / V, water: film.water / V, dhf: film.dhf / V, ipa: film.ipa / V } : zero(), flow: ledger ? { ...flow } : flow, last: ledger ? { ...last } : last, tout, back: ledger ? { ...back } : back, drips: drip.length, drip: drip.at(-1), pipe: ledger ? { ...pipe } : pipe, start, evap,
        fed: ledger && { ...fed }, led: ledger && Object.fromEntries(Object.entries(led).map(([d, o]) => [d, { ...o }])), tk: ledger && { sc1: { ...tk.sc1 }, dhf: { ...tk.dhf } } };
    },
  };
}
