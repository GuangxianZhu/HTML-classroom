// 控制器：相当于 PLC。每次扫描读一遍输入、算一遍、写一遍输出。只认 I/O 表，看不到虚拟设备里真实发生了什么。
// cfg 是时序表里能改的四处：order 什么时候开水、off 什么时候关 SC1、head 头段秒数、ring 先降哪道环
export const STEP_NAME = { main: 'SC1 主段', tail: 'SC1 收尾', hold: 'SC1 保湿', reroute: '改道：降碱环', water: '开水，等水流', head: '水洗头段', ring1: '降第一道环', ring2: '降第二道环', rinse: '水洗后段', wait: '停在水洗，等人' };

export function makeController(P, set, cfg) {
  const v = (k) => P[k].v, dt = v('scan'), O = { Y_SC1: 1, Y_WTR: 0, Y_DV: 1, Y_RB: 1, Y_RA: 1, A_RPM: set.rpm, A_WTR: 0 }, alm = {}, log = [];
  const needMl = cfg.head * set.water / 60 * 1000 * (1 - v('lim.flow') / 100), ge = (a, b) => a >= b - 1e-9;
  const tm = { dv: 0, water: 0, flow: 0, rpm: 0, ring: 0 }; let step = 'main', t = -dt, ts = -dt, ml = 0, seen = false, ref = set.rpm, moved = false;
  const note = (text, from, to) => log.push({ t, text, from, to }), raise = (id, from) => { if (!alm[id]) { alm[id] = t; log.push({ t, alm: id, from }); } };
  const goto = (s, text, from, to) => { step = s; ts = 0; if (text) note(text, from, to); };
  const openWater = (text, from) => { O.Y_WTR = 1; O.A_WTR = set.water; if (cfg.off === 'same') O.Y_SC1 = 0; goto('water', text, from, 'Y_WTR'); };
  const down = (r) => { O[r] = 0; tm.ring = 0; }, dn = (I) => (O.Y_RA ? true : I.X_RA_DN) && (O.Y_RB ? true : I.X_RB_DN);

  return {
    scan(I) {
      t += dt; ts += dt;
      // —— 一直在看的报警 ——
      const atWaste = I.X_DV_WST && !I.X_DV_REC;                          // 只有排废位亮，才算到位
      if (I.X_DV_WST && I.X_DV_REC) raise('ALM-002', 'X_DV_WST');
      if (!O.Y_DV) { tm.dv = atWaste ? 0 : tm.dv + dt; if (ge(tm.dv, v('lim.valve'))) raise('ALM-001', 'X_DV_WST'); }
      if (O.Y_WTR) {
        tm.water += dt; if (I.F_WTR >= O.A_WTR * v('lim.seen') / 100) seen = true;
        if (!seen && ge(tm.water, v('lim.flowOn'))) raise('ALM-003', 'F_WTR');
        tm.flow = seen && Math.abs(I.F_WTR - O.A_WTR) > O.A_WTR * v('lim.flow') / 100 ? tm.flow + dt : 0; if (ge(tm.flow, v('lim.flowTime'))) raise('ALM-004', 'F_WTR');
      }
      const same = Math.abs(ref - O.A_RPM) < 1; ref += Math.max(-v('spin.down') * dt, Math.min(v('spin.up') * dt, O.A_RPM - ref));   // 加速途中不判
      tm.rpm = same && Math.abs(I.N_RPM - O.A_RPM) > O.A_RPM * v('lim.rpm') / 100 ? tm.rpm + dt : 0; if (ge(tm.rpm, v('lim.rpmTime'))) raise('ALM-005', 'N_RPM');
      if (!O.Y_RA || !O.Y_RB) { tm.ring = dn(I) ? 0 : tm.ring + dt; if (ge(tm.ring, v('lim.ring'))) raise('ALM-006', O.Y_RB ? 'X_RA_DN' : 'X_RB_DN'); }

      // —— 一步一步走 ——
      if (step === 'main' && ge(ts, v('act.main'))) { O.Y_DV = 0; goto('tail', '主段到时间：切换阀断电，转去排废', null, 'Y_DV'); if (cfg.order === 'same') openWater('同时开水，没有等阀', 'Y_DV'); }
      else if (step === 'tail') {
        if (cfg.order === 'timer') { if (ge(ts, v('valve.move'))) openWater('时间到就开水，没有看阀到没到', null); }
        else if (atWaste) openWater('看到排废位亮：开水', 'X_DV_WST');
        else if (alm['ALM-001'] !== undefined) goto('hold', '水不开。SC1 继续流，片子保持湿润', 'X_DV_WST', null);
      } else if (step === 'hold') {
        if (atWaste) openWater('阀终于到位：开水', 'X_DV_WST');
        else if (ge(ts, v('rescue.hold')) && I.X_DA_WST && I.X_RA_UP) { down('Y_RB'); moved = true; goto('reroute', '保湿到时限：确认酸环升着、DHF 阀在排废，降碱环改道', 'X_DA_WST', 'Y_RB'); }
      } else if (step === 'reroute') { if (I.X_RB_DN) openWater('碱环到低位，液体改走酸排废：开水', 'X_RB_DN'); }
      else if (step === 'water') { if (seen) { O.Y_SC1 = 0; ml = 0; goto('head', cfg.off === 'same' ? '看到水流：头段开始计时' : '看到水流：关 SC1，头段开始计时', 'F_WTR', 'Y_SC1'); } }
      // 头段又看时间又看水量：水小了，自动多冲一会儿
      if (step === 'head') {
        ml += I.F_WTR / 60 * 1000 * dt;
        if (ge(ts, cfg.head) && (ge(ml, needMl) || !cfg.head)) { const r = moved || cfg.ring === 'outer' ? 'Y_RA' : 'Y_RB'; down(r); O.A_RPM = set.rpm2; goto('ring1', `头段冲够：先降${r === 'Y_RA' ? '酸' : '碱'}环`, null, r); }
      } else if (step === 'ring1') { if (dn(I)) { if (moved) goto('rinse', '酸环到低位：水环接液', 'X_RA_DN', null); else { const r = O.Y_RA ? 'Y_RA' : 'Y_RB', f = O.Y_RA ? 'X_RB_DN' : 'X_RA_DN'; down(r); goto('ring2', `${f === 'X_RA_DN' ? '酸' : '碱'}环到低位：再降${r === 'Y_RA' ? '酸' : '碱'}环`, f, r); } } }
      else if (step === 'ring2') { if (dn(I)) goto('rinse', '两道环都到低位：水环接液', O.Y_RB ? 'X_RA_DN' : 'X_RB_DN', null); }
      else if (step === 'rinse' && Object.keys(alm).length) goto('wait', '这一片响过报警：停在水洗，等人决定', null, null);
      return O;
    },
    // 给操作屏和裁判看的寄存器
    status: () => ({ step, ts, alm: { ...alm }, moved, seen, ml, needMl, tm: { ...tm } }), log,
  };
}
