// 控制器：相当于 PLC。每次扫描读一遍输入、算一遍、写一遍输出。只认 I/O 表，看不到虚拟设备里真实发生了什么。
// 整片流程和第 4 章的“一个动作”是同一套程序：from 为 main 时，从 SC1 主段的最后几秒开始跑。
// “换成水”这一段（收尾 → 保湿 / 改道 → 开水 → 头段 → 降环 → 后段）只写一遍，SC1 和 DHF 共用。
// cfg 是时序表里能改的几处：order 什么时候开水、off 什么时候关旧液、head / chead 水和药液的头段秒数、ring 先降哪道环、
// back 背面水、suck 回吸、ready 换路确不确认、stop 停稳没停稳
export const STEP_NAME = { place: '等片子', clamp: '夹紧', ready: '准备：环、手臂、转速、罐', chem: '开药液，等流量', chead: '药液头段', main: '药液主段', tail: '药液收尾', hold: '药液保湿', reroute: '改道', water: '开水，等水流', head: '水洗头段', ring1: '降第一道环', ring2: '降第二道环', rinse: '水洗后段', prep: '换到下一种的路', wait: '停在水洗，等人', ipaopen: '开 IPA，等流量', ipa: 'IPA 置换', dry1: '甩干 · 低速', dry2: '甩干 · 高速', stop: '等主轴停稳', down: '降环、收臂', release: '松夹爪', done: '可以取片' };
const LQ = { sc1: { y: 'Y_SC1', a: 'A_SC1', f: 'F_SC1', sb: 'Y_SB_S', n: 'SC1' }, dhf: { y: 'Y_DHF', a: 'A_DHF', f: 'F_DHF', sb: 'Y_SB_D', n: 'DHF' }, water: { y: 'Y_WTR', a: 'A_WTR', f: 'F_WTR', sb: 'Y_SB_W', n: '水' }, ipa: { y: 'Y_IPA', a: 'A_IPA', f: 'F_IPA', sb: 'Y_SB_I', n: 'IPA' } };
const BK = {
  sc1: { dv: 'Y_DV', rec: 'X_DV_REC', wst: 'X_DV_WST', alm: 'ALM-001', tm: 'dv', head: 'sc1head', main: 'sc1', tail: 'sc1tail', rh: 'rinse1head', r: 'rinse1', way: '酸排废' },
  dhf: { dv: 'Y_DA', rec: 'X_DA_REC', wst: 'X_DA_WST', alm: 'ALM-007', tm: 'da', head: 'dhfhead', main: 'dhf', tail: 'dhftail', rh: 'rinse2head', r: 'rinse2', way: '碱排废' },
};
const RING = { Y_RB: ['X_RB', '碱'], Y_RA: ['X_RA', '酸'], Y_RW: ['X_RW', '水'], Y_RO: ['X_RO', '有机'] };

export function makeController(P, set, cfg, from = 'load') {
  const v = (k) => P[k].v, dt = v('scan'), mid = from === 'main', on = mid ? 1 : 0, alm = {}, log = [];
  const O = { Y_SC1: on, Y_DHF: 0, Y_WTR: 0, Y_IPA: 0, Y_SB_S: 0, Y_SB_D: 0, Y_SB_W: 0, Y_SB_I: 0, Y_DV: on, Y_DA: 0, Y_RB: on, Y_RA: on, Y_RW: on, Y_RO: on, Y_A1: on, Y_A2: on, Y_UCL: 1 - on, Y_SRV: on, Y_BSW: 0, Y_BSN: on, Y_N2: 0, Y_EB: 1, Y_EA: 0, Y_EO: 0, Y_H1: 0, Y_F1: 0, Y_F2: 0, A_RPM: mid ? set.rpm.sc1 : 0, A_SC1: mid ? set.flow.sc1 : 0, A_DHF: 0, A_WTR: 0, A_IPA: 0 };
  const needMl = cfg.head * set.flow.water / 60 * 1000 * (1 - v('lim.flow') / 100), ge = (a, b) => a >= b - 1e-9;
  const tm = { dv: 0, da: 0, rec: 0, water: 0, flow: 0, rpm: 0, ring: 0, arm: 0, exh: 0, tank: 0 }, open = { sc1: 9, dhf: 0, water: 0, ipa: 0 }, seen = { sc1: mid, dhf: false, water: false, ipa: false }, sb = {}, dry = {};
  let step = mid ? 'main' : 'place', rk = mid ? 'sc1' : 'load', chem = 'sc1', prep = false, t = -dt, ts = -dt, tr = 0, ml = 0, ref = O.A_RPM, moved = false, q = [], ex = { from: null, to: 'Y_EB', ok: true };
  const note = (text, a, b) => log.push({ t, text, from: a, to: b }), raise = (id, a) => { if (!alm[id]) { alm[id] = t; log.push({ t, alm: id, from: a }); } }, has = () => Object.keys(alm).length > 0;
  const goto = (s, text, a, b, key) => { step = s; ts = 0; if (key) rk = key; if (text) note(text, a, b); };
  const flowOn = (m) => { const l = LQ[m]; O[l.y] = 1; O[l.a] = set.flow[m]; open[m] = 0; seen[m] = false; };
  // 关阀以后马上往回吸，吸完手臂才许动
  const flowOff = (m) => { const l = LQ[m]; if (!O[l.y]) return; O[l.y] = 0; O[l.a] = 0; seen[m] = false; dry[m] = cfg.suck === 'no'; if (cfg.suck !== 'no') { O[l.sb] = 1; sb[m] = 0; } };
  const at = (I, b) => I[b.wst] && !I[b.rec];                              // 只有排废位亮，才算到位
  const openWater = (text, a) => { flowOn('water'); if (cfg.off === 'same') flowOff(chem); goto('water', text, a, 'Y_WTR'); };
  const down = (r) => { O[r] = 0; tm.ring = 0; }, up = (r) => { O[r] = 1; tm.ring = 0; }, ringOk = (I, r) => (O[r] ? I[RING[r][0] + '_UP'] : I[RING[r][0] + '_DN']), ringsOk = (I) => Object.keys(RING).every((r) => ringOk(I, r));
  // 排气先开新的、再关旧的，抽气一刻不停
  const exhTo = (to) => { ex = { from: ex.to, to, ok: false }; O[to] = 1; tm.exh = 0; }, tankOk = (I) => Math.abs(I.T_TK1 - v('sc1.temp')) <= v('sc1.tempTol') && I.L_TK1 >= v('tank.low') && I.L_TK2 >= v('tank.low');
  const quit = (text, a) => { goto('wait', text, a, null); }, back = (w) => { if (cfg.back === 'always') w = O.Y_SRV; O.Y_BSW = w ? 1 : 0; O.Y_BSN = w ? 0 : 1; };

  return {
    scan(I) {
      t += dt; ts += dt; const b = BK[chem];
      // —— 一直在看的报警 ——
      if (I.X_DV_WST && I.X_DV_REC) raise('ALM-002', 'X_DV_WST');
      for (const k of ['sc1', 'dhf']) { const c = BK[k]; if (!O[c.dv]) { tm[c.tm] = at(I, c) ? 0 : tm[c.tm] + dt; if (ge(tm[c.tm], v('lim.valve'))) raise(c.alm, c.wst); } }
      { const c = O.Y_DV ? BK.sc1 : O.Y_DA ? BK.dhf : null; tm.rec = c && !I[c.rec] ? tm.rec + dt : 0; if (c && ge(tm.rec, v('lim.valve'))) raise('ALM-008', c.rec); }
      let off = false; for (const m in LQ) { const l = LQ[m]; if (!O[l.y]) continue; open[m] += dt; if (I[l.f] >= O[l.a] * v('lim.seen') / 100) seen[m] = true; if (!seen[m] && ge(open[m], v('lim.flowOn'))) raise(m === 'water' ? 'ALM-003' : 'ALM-011', l.f); if (seen[m] && Math.abs(I[l.f] - O[l.a]) > O[l.a] * v('lim.flow') / 100) off = l.f; }
      tm.water = O.Y_WTR ? open.water : 0; tm.flow = off ? tm.flow + dt : 0; if (ge(tm.flow, v('lim.flowTime'))) raise('ALM-004', off);
      const same = Math.abs(ref - O.A_RPM) < 1; ref += Math.max(-v('spin.down') * dt, Math.min(v('spin.up') * dt, O.A_RPM - ref));   // 加速途中不判
      tm.rpm = same && O.A_RPM && Math.abs(I.N_RPM - O.A_RPM) > O.A_RPM * v('lim.rpm') / 100 ? tm.rpm + dt : 0; if (ge(tm.rpm, v('lim.rpmTime'))) raise('ALM-005', 'N_RPM');
      { const r = Object.keys(RING).find((k) => !ringOk(I, k)); tm.ring = r ? tm.ring + dt : 0; if (r && ge(tm.ring, v('lim.ring'))) raise('ALM-006', RING[r][0] + (O[r] ? '_UP' : '_DN')); }
      { const a = O.Y_A1 !== +I.X_A1_IN || O.Y_A1 === +I.X_A1_OUT ? 'X_A1_IN' : O.Y_A2 !== +I.X_A2_IN || O.Y_A2 === +I.X_A2_OUT ? 'X_A2_IN' : null; tm.arm = a ? tm.arm + dt : 0; if (a && ge(tm.arm, v('lim.arm'))) raise('ALM-012', a); }
      if (!ex.ok) { tm.exh += dt; const n = ex.to.replace('Y', 'X'), o = ex.from.replace('Y', 'X'); if (I[n + '_OP'] && O[ex.from]) { O[ex.from] = 0; tm.exh = 0; } else if (I[n + '_OP'] && I[o + '_CL']) ex.ok = true; else if (ge(tm.exh, v('lim.exh'))) raise('ALM-009', n + '_OP'); }
      // —— 供液罐自己管自己：加热、补液 ——
      if (I.T_TK1 < v('sc1.temp') - v('tank.hys')) O.Y_H1 = 1; else if (I.T_TK1 >= v('sc1.temp')) O.Y_H1 = 0;
      for (const [y, l] of [['Y_F1', 'L_TK1'], ['Y_F2', 'L_TK2']]) if (I[l] < v('tank.fill')) O[y] = 1; else if (I[l] >= v('tank.vol')) O[y] = 0;
      // —— 回吸计时 ——
      for (const m in sb) if (O[LQ[m].sb]) { sb[m] += dt; if (ge(sb[m], v('suck.time'))) { O[LQ[m].sb] = 0; dry[m] = true; } }

      // —— 一步一步走 ——
      if (step === 'place') { if (I.X_WAF) { O.Y_UCL = 0; goto('clamp', '看到片子在位：夹爪夹紧', 'X_WAF', 'Y_UCL'); } }
      else if (step === 'clamp') { if (I.X_CLP) { for (const r in RING) up(r); O.Y_A1 = O.Y_A2 = 1; O.Y_SRV = 1; O.A_RPM = set.rpm.sc1head; back(false); goto('ready', '夹紧了：升环、伸臂、开始转', 'X_CLP', 'Y_RB'); } }
      else if (step === 'ready') {
        tm.tank = tankOk(I) ? 0 : tm.tank + dt; if (ge(tm.tank, v('lim.tank'))) raise('ALM-010', 'T_TK1');
        if (!has() && ringsOk(I) && I.X_A1_IN && I.X_A2_IN && Math.abs(I.N_RPM - O.A_RPM) <= O.A_RPM * v('lim.rpm') / 100 && at(I, BK.sc1) && I.X_EB_OP && tankOk(I)) { flowOn('sc1'); goto('chem', '环、手臂、转速、罐都好了：开 SC1', 'X_RB_UP', 'Y_SC1', 'sc1head'); }
      } else if (step === 'chem') { if (seen[chem]) { const w = O.Y_WTR; flowOff('water'); goto('chead', `看到 ${LQ[chem].n}：${w ? '关水，' : ''}头段开始计时`, LQ[chem].f, w ? 'Y_WTR' : null); } else if (alm['ALM-011']) quit(`${LQ[chem].n} 没来，不往下走`, LQ[chem].f); }
      else if (step === 'chead') { if (ge(ts, cfg.chead)) { O[b.dv] = 1; goto('main', '头段冲完：切换阀转到回收', null, b.dv, b.main); } }
      else if (step === 'main') { if (ge(ts, mid ? v('act.main') : set.sec[b.main])) { O[b.dv] = 0; tm.rec = 0; goto('tail', '主段到时间：切换阀断电，转去排废', null, b.dv, b.tail); if (cfg.order === 'same') openWater('同时开水，没有等阀', b.dv); } }
      else if (step === 'tail') {
        if (cfg.order === 'timer') { if (ge(ts, v('valve.move'))) openWater('时间到就开水，没有看阀到没到', null); }
        else if (at(I, b)) openWater('看到排废位亮：开水', b.wst);
        else if (alm[b.alm] !== undefined) goto('hold', `水不开。${LQ[chem].n} 继续流，片子保持湿润`, b.wst, null);
      } else if (step === 'hold') {
        if (at(I, b)) openWater('阀终于到位：开水', b.wst);
        else if (ge(ts, v('rescue.hold'))) {
          if (chem === 'sc1' && I.X_DA_WST && I.X_RA_UP) { down('Y_RB'); moved = true; goto('reroute', '保湿到时限：确认酸环升着、DHF 阀在排废，降碱环改道', 'X_DA_WST', 'Y_RB'); }
          else if (chem === 'dhf' && at(I, BK.sc1)) { up('Y_RB'); moved = true; goto('reroute', '保湿到时限：确认 SC1 阀在排废，升碱环改道', 'X_DV_WST', 'Y_RB'); }
        }
      } else if (step === 'reroute') { if (ringOk(I, 'Y_RB')) openWater(`碱环到位，液体改走${b.way}：开水`, chem === 'sc1' ? 'X_RB_DN' : 'X_RB_UP'); }
      else if (step === 'water') { if (seen.water) { const w = O[LQ[chem].y]; flowOff(chem); ml = 0; goto('head', w ? `看到水流：关 ${LQ[chem].n}，头段开始计时` : '看到水流：头段开始计时', 'F_WTR', LQ[chem].y, b.rh); } }
      // 头段又看时间又看水量：水小了，自动多冲一会儿。改过道的，再多冲几秒，把借用的那根管冲干净
      if (step === 'head') {
        ml += I.F_WTR / 60 * 1000 * dt; const more = moved ? v('rescue.flush') : 0;
        if (ge(ts, cfg.head + more) && (ge(ml, needMl) || !cfg.head)) {
          q = chem === 'sc1' ? (moved ? ['Y_RA'] : cfg.ring === 'outer' ? ['Y_RA', 'Y_RB'] : ['Y_RB', 'Y_RA']) : moved ? ['Y_RA', 'Y_RB'] : ['Y_RA'];
          down(q[0]); O.A_RPM = set.rpm[b.r]; tr = 0; goto('ring1', `${more ? `头段冲够，${b.way}管也冲过了` : '头段冲够'}：先降${RING[q[0]][1]}环`, null, q[0], b.r);
        }
      } else if (/^ring/.test(step)) {
        tr += dt; const r = q[0]; if (ringOk(I, r)) { q.shift(); if (q.length) { down(q[0]); goto('ring2', `${RING[r][1]}环到低位：再降${RING[q[0]][1]}环`, RING[r][0] + '_DN', q[0]); } else { goto('rinse', step === 'ring2' ? '两道环都到低位：水环接液' : `${RING[r][1]}环到低位：水环接液`, RING[r][0] + '_DN', null); back(true); } }
      } else if (step === 'rinse') {
        tr += dt; if (dry[chem] && O.Y_A1) { O.Y_A1 = 0; note('回吸做完：药液臂收回', LQ[chem].sb, 'Y_A1'); }
        if (has()) goto('wait', '这一片响过报警：停在水洗，等人决定', null, null);
        else if (ge(tr, set.sec[b.r] - set.need)) { prep = true; back(false); if (chem === 'sc1') { up('Y_RA'); O.Y_A1 = 1; exhTo('Y_EA'); goto('prep', '提前换路：背面停水，升酸环，排气换到酸，药液臂伸进来', null, 'Y_RA'); } else { down('Y_RW'); exhTo('Y_EO'); goto('prep', '提前换路：背面停水，降水环，排气换到有机', null, 'Y_RW'); } }
      } else if (step === 'prep') {
        tr += dt; const ok = cfg.ready === 'timer' || (ringsOk(I) && ex.ok && (chem !== 'sc1' || (I.X_A1_IN && at(I, BK.dhf) && tankOk(I))));
        if (has() && cfg.ready !== 'timer') quit('路没换好：水继续流，等人', chem === 'sc1' ? 'X_EA_OP' : 'X_EO_OP');
        else if (ge(tr, set.sec[b.r]) && ok) {
          prep = false; const n = chem === 'sc1' ? 'dhf' : 'ipa', say = cfg.ready === 'timer' ? '时间到就开，没有确认路' : '环和排气都到位'; flowOn(n); if (cfg.off === 'same') flowOff('water'); O.A_RPM = set.rpm[n];
          if (n === 'dhf') { chem = 'dhf'; moved = false; goto('chem', `${say}：开 DHF`, 'X_EA_OP', 'Y_DHF', 'dhfhead'); } else { chem = 'ipa'; goto('ipaopen', `${say}：开 IPA`, 'X_EO_OP', 'Y_IPA', 'ipa'); }
        }
      } else if (step === 'ipaopen') { if (seen.ipa) { const w = O.Y_WTR; flowOff('water'); goto('ipa', w ? '看到 IPA：关水' : '看到 IPA', 'F_IPA', w ? 'Y_WTR' : null); } else if (alm['ALM-011']) { flowOff('ipa'); quit('IPA 没来：水继续流，等人', 'F_IPA'); } }
      else if (step === 'ipa') { if (ge(ts, set.sec.ipa)) { flowOff('ipa'); O.Y_N2 = 1; O.A_RPM = set.rpm.dry1; goto('dry1', 'IPA 到时间：关 IPA，吹氮气，先低速甩', null, 'Y_IPA', 'dry1'); } }
      else if (step === 'dry1') { if (ge(ts, set.sec.dry1)) { O.A_RPM = set.rpm.dry2; goto('dry2', '大部分液体甩掉了：加到高速', null, 'A_RPM', 'dry2'); } }
      else if (step === 'dry2') { if (ge(ts, set.sec.dry2)) { O.A_RPM = 0; O.Y_N2 = 0; goto('stop', '甩干结束：主轴减速', null, 'A_RPM', 'unload'); } }
      else if (step === 'stop') { if (cfg.stop === 'timer' ? ge(ts, v('early.stop')) : I.X_ZERO && ge(ts - (tm.zero ??= ts), v('prep.margin'))) { for (const r in RING) down(r); O.Y_A2 = 0; O.Y_BSN = 0; goto('down', cfg.stop === 'timer' ? '没看零速就降环' : '看到零速：降环、收臂', cfg.stop === 'timer' ? null : 'X_ZERO', 'Y_RO'); } }
      else if (step === 'down') { if (ringsOk(I) && I.X_A2_OUT) { O.Y_SRV = 0; O.Y_UCL = 1; exhTo('Y_EB'); goto('release', '环和手臂都让开了：松夹爪', 'X_RO_DN', 'Y_UCL'); } }
      else if (step === 'release') { if (I.X_UCL && ex.ok) goto('done', '夹爪松开：叫机械手来取', 'X_UCL', null); }
      return O;
    },
    // 给操作屏和裁判看的寄存器
    status: () => ({ step, rk, chem, prep, ts, tr, alm: { ...alm }, moved, seen: seen.water, ml, needMl, tm: { ...tm } }), log,
  };
}
