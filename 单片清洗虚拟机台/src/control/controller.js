// 控制器：相当于 PLC。每次扫描读一遍输入、算一遍、写一遍输出。只认 I/O 表，看不到虚拟设备里真实发生了什么。
// 整片流程和第 4 章的“一个动作”是同一套程序：from 为 main 时，从 SC1 主段的最后几秒开始跑。
// “换成水”这一段（收尾 → 保湿 / 改道 → 开水 → 头段 → 降环 → 后段）只写一遍，SC1 和 DHF 共用。
// cfg 是时序表里能改的几处：order 什么时候开水、off 什么时候关旧液、head / chead 水和药液的头段秒数、ring 先降哪道环、
// back 背面水、suck 回吸、ready 换路确不确认、stop 停稳没停稳
// recover / park 只有恢复页（恢复.html）用：recover 是复位以后怎么把片子接着处理，park 是控制器重启以后照着现状接手
// end 是结尾的两种写法：不写 = 甩干；puddle = 摊一层 IPA，湿着交给机械手（交接页用，L_ 开头的输入是两腔之间的约定）
import { LQ, BK, RING, makeWatch } from './watch.js';
export const STEP_NAME = { place: '等片子', clamp: '夹紧', ready: '准备：环、手臂、转速、罐', chem: '开药液，等流量', chead: '药液头段', main: '药液主段', tail: '药液收尾', hold: '药液保湿', reroute: '改道', water: '开水，等水流', head: '水洗头段', ring1: '降第一道环', ring2: '降第二道环', rinse: '水洗后段', prep: '换到下一种的路', wait: '停在水洗，等人', ipaopen: '开 IPA，等流量', ipa: 'IPA 置换', dry1: '甩干 · 低速', dry2: '甩干 · 高速', stop: '等主轴停稳', down: '降环、收臂', release: '松夹爪', done: '可以取片', safe: '全停，等人', puddle: '摊液膜', offer: '等机械手来取', again: '重新夹紧，准备冲水', soak: '泡在水里等', soak2: '降水环，再换 IPA', empty: '空着，留作退路', check: '开水前，逐个确认', rewet: '再冲一遍水' };
const OWN = { sc1: [1, 1, 1, 1], dhf: [0, 1, 1, 1], ipa: [0, 0, 0, 1] }, AIR = { sc1: 'Y_EB', dhf: 'Y_EA', ipa: 'Y_EO' };   // 恢复时：片上是哪种液体，就用哪道环、哪根排气管
export function makeController(P, set, cfg, from = 'load', G = null) {
  const v = (k) => P[k].v, dt = v('scan'), mid = from === 'main', on = mid ? 1 : 0, alm = {}, log = [];
  const O = { Y_SC1: on, Y_DHF: 0, Y_WTR: 0, Y_IPA: 0, Y_SB_S: 0, Y_SB_D: 0, Y_SB_W: 0, Y_SB_I: 0, Y_DV: on, Y_DA: 0, Y_RB: on, Y_RA: on, Y_RW: on, Y_RO: on, Y_A1: on, Y_A2: on, Y_UCL: 1 - on, Y_SRV: on, Y_BSW: 0, Y_BSN: on, Y_N2: 0, Y_EB: 1, Y_EA: 0, Y_EO: 0, Y_H1: 0, Y_F1: 0, Y_F2: 0, Y_UNL: 0, A_RPM: mid ? set.rpm.sc1 : 0, A_SC1: mid ? set.flow.sc1 : 0, A_DHF: 0, A_WTR: 0, A_IPA: 0 };
  const needMl = cfg.head * set.flow.water / 60 * 1000 * (1 - v('lim.flow') / 100), ge = (a, b) => a >= b - 1e-9;
  const W = makeWatch(P, O, mid), { tm, open, seen, at, ringOk, ringsOk, tankOk } = W, sb = {}, dry = {};
  let step = mid ? 'main' : 'place', rk = mid ? 'sc1' : 'load', chem = 'sc1', prep = false, t = -dt, ts = -dt, tr = 0, ml = 0, moved = false, q = [], ex = { from: null, to: 'Y_EB', ok: true };
  const note = (text, a, b) => log.push({ t, text, from: a, to: b }), raise = (id, a) => { if (!alm[id]) { alm[id] = t; log.push({ t, alm: id, from: a }); } }, has = () => Object.keys(alm).length > 0;
  const goto = (s, text, a, b, key) => { step = s; ts = 0; if (key) rk = key; if (text) note(text, a, b); };
  const flowOn = (m) => { const l = LQ[m]; O[l.y] = 1; O[l.a] = set.flow[m]; open[m] = 0; seen[m] = false; };
  // 关阀以后马上往回吸，吸完手臂才许动
  const flowOff = (m) => { const l = LQ[m]; if (!O[l.y]) return; O[l.y] = 0; O[l.a] = 0; seen[m] = false; dry[m] = cfg.suck === 'no'; if (cfg.suck !== 'no') { O[l.sb] = 1; sb[m] = 0; } };
  const openWater = (text, a) => { flowOn('water'); if (cfg.off === 'same') flowOff(chem); goto('water', text, a, 'Y_WTR'); };
  const down = (r) => { O[r] = 0; tm[r] = 0; }, up = (r) => { O[r] = 1; tm[r] = 0; };
  // 排气先开新的、再关旧的，抽气一刻不停
  const exhTo = (to) => { if (ex.to === to) return; ex = { from: ex.to, to, ok: false }; O[to] = 1; };
  const quit = (text, a) => { goto('wait', text, a, null); }, back = (w) => { if (cfg.back === 'always') w = O.Y_SRV; O.Y_BSW = w ? 1 : 0; O.Y_BSN = w ? 0 : 1; };

  // —— 下面三个只在带着联锁和应对（G）跑的时候用 ——
  // 全停：液体全关，切换阀回排废，主轴停。环、手臂、风门的命令不动
  const stopAll = (text, a) => { for (const m in LQ) flowOff(m); O.Y_DV = O.Y_DA = 0; O.Y_BSW = O.Y_N2 = 0; O.A_RPM = 0; prep = false; goto('safe', text, a, 'A_RPM'); };
  // 换成水：药液走原来的收尾（先切阀，看到位再开水）；IPA 当拍关，马上开水
  const toWater = (text, a) => {
    if (step === 'ipa' || step === 'ipaopen') { flowOff('ipa'); if (!O.Y_WTR) flowOn('water'); goto('wait', text, a, 'Y_WTR'); }
    else if (step === 'chem' && O.Y_WTR) { flowOff(chem); goto('wait', text, a, LQ[chem].y); }
    else if (/^(chem|chead|main)$/.test(step)) { const b = BK[chem]; O[b.dv] = 0; tm.rec = 0; goto('tail', text, a, b.dv, b.tail); }
  };
  // —— 下面是“湿着交出去”的结尾 ——
  const wetEnd = cfg.end === 'puddle', may = (I) => !wetEnd || chem === 'sc1' || cfg.ask === false || I.L_GO; let said = false;
  const rinseAgain = (text, a) => { O.Y_SRV = 1; O.A_RPM = set.rpm.rinse2head; flowOn('water'); goto('soak', text, a, 'Y_WTR'); };       // IPA 还开着的话，看到水流才关，中间不断
  const grab = (text, a) => { O.Y_UCL = 0; O.Y_A2 = 1; up('Y_RO'); goto('again', text, a, 'Y_UCL'); };
  function handOver(I) {                                                    // 有动作就返回 true，正常的步骤这一拍不走
    if (!I.X_PWR) { if (step !== 'safe') { for (const m in LQ) flowOff(m); O.A_RPM = O.Y_SRV = 0; goto('safe', '没电了：全停，等人', 'X_PWR', null); } return true; }
    if (step === 'release' && !I.X_UCL && ge(ts, v('lim.clamp'))) { raise('ALM-033', 'X_UCL'); grab('夹爪松不开：不交了，重新夹好', 'X_UCL'); return true; }
    if (I.L_WET && /^(ipaopen|ipa|puddle|stop)$/.test(step)) { rinseAgain('接不了：马上开水', 'L_WET'); return true; }
    if (I.L_WET && !I.L_HND && /^(down|release|offer)$/.test(step)) { grab('接不了：重新夹好，准备冲水', 'L_WET'); return true; }
    if (step === 'puddle') { if (ge(ts, cfg.pud.sec)) { flowOff('ipa'); O.A_RPM = 0; goto('stop', '液膜摊好了：IPA 和主轴一起停', null, 'Y_IPA', 'unload'); } }
    else if (step === 'offer') { if (I.L_GOT) goto(cfg.keep === false ? 'done' : 'empty', cfg.keep === false ? '拿走就叫下一片进来' : '湿片拿走了：腔空着，留作退路', 'L_GOT', null); }
    else if (step === 'empty') { if (I.L_BACK) grab('湿片退回来了：夹好，准备冲水', 'L_BACK'); else if (I.L_FREE) goto('done', '干燥腔开始升压：这只腔可以接下一片', 'L_FREE', null); }
    else if (step === 'again') { if (I.X_CLP && I.X_A2_IN && ringOk(I, 'Y_RO')) rinseAgain('夹好、环升好、手臂到位：开水', 'X_CLP'); }
    else if (step === 'soak') { if (seen.water) { rk = 'ipa'; flowOff('ipa'); } if (ge(ts, cfg.pud.flush) && !O.Y_RW) { up('Y_RW'); note('IPA 冲掉了：升水环，水改走水排放', null, 'Y_RW'); } else if (O.Y_RW && ge(ts, cfg.pud.flush * 2) && I.L_GO && !has()) { down('Y_RW'); goto('soak2', '两边都好了：降水环，再换一次 IPA', 'L_GO', 'Y_RW'); } }
    else if (step === 'soak2') { if (ringOk(I, 'Y_RW')) { flowOn('ipa'); O.A_RPM = set.rpm.ipa; goto('ipaopen', '水环让开了：开 IPA', 'X_RW_DN', 'Y_IPA', 'ipa'); } }
    else return false; return true;
  }
  // —— 下面是“停下以后接着救”（恢复页用）。way 走哪条路线，m 片上是哪种液体 ——
  let bk = null;
  const recover = (way, m, text) => {
    for (const o of [alm, tm]) for (const k in o) if (o === alm || k === 'zero') delete o[k]; else o[k] = 0;
    G?.clear(); bk = { way, m, used: false }; moved = prep = false; O.Y_DV = O.Y_DA = O.Y_N2 = 0; back(false);
    if (way === 'fresh') { chem = 'sc1'; goto('place', text, 'X_GO', 'Y_UCL', 'load'); return; }
    if (way === 'hand') { for (const x in LQ) flowOff(x); O.A_RPM = 0; goto('stop', text, 'X_GO', null, 'unload'); return; }
    chem = m; O.Y_UCL = 0; goto('check', text, 'X_GO', null, way === 'redry' ? 'dry1' : m === 'ipa' ? 'ipa' : BK[m].rh);
  };
  const recheck = (I) => {                                                  // 环、手臂、阀、排气逐个看到位，才开水。停稳了，或者水一直没断，才许动环
    const own = OWN[bk.m], to = AIR[bk.m], X = (y) => y.replace('Y', 'X'); O[to] = 1; if (I[X(to) + '_OP']) for (const y of Object.values(AIR)) if (y !== to) O[y] = 0;
    if (I.X_ZERO || O.Y_WTR) Object.keys(RING).forEach((r, i) => { O[r] = own[i]; }); O.Y_A2 = 1; if (bk.m === 'ipa') O.Y_A1 = 0;
    const air = Object.values(AIR).every((y) => I[X(y) + (y === to ? '_OP' : '_CL')]), ok = (I.X_ZERO || O.Y_WTR) && I.X_CLP && I.X_A2_IN && air && ringsOk(I) && at(I, BK.sc1) && at(I, BK.dhf) && !has();
    if (!ok) { if (ge(ts, cfg.bk.lim)) { raise('ALM-034', 'X_CLP'); if (!O.Y_WTR) stopAll('没有全部到位：不恢复，等人', null); } return; }
    ex = { from: null, to, ok: true }; O.Y_SRV = 1;
    if (bk.way === 'redry') { O.Y_N2 = 1; O.A_RPM = set.rpm.dry1; goto('dry1', '都到位：吹氮气，再甩一次', 'X_CLP', 'A_RPM', 'dry1'); return; }
    O.A_RPM = set.rpm.rinse1head; if (!O.Y_WTR) flowOn('water');
    if (bk.m === 'ipa') goto('rewet', '都到位：开水，把片上的东西冲掉', 'X_CLP', 'Y_WTR'); else goto('water', '都到位：开水，走它自己的排废', 'X_CLP', 'Y_WTR');
  };
  const respond = (I) => {
    for (const { e, act } of G.scan(I, O, W, step, raise)) { const a = e.see.replace(/[!<]/g, ''); if (act === 'cut' || act === 'no') { if (e.id === 'pwr' || e.id === 'servo') O.Y_SRV = 0; stopAll(act === 'no' ? '还没喷液：不开始，等人' : '全停：液体全关，主轴停，环不动', a); return; } if (act === 'wet') toWater('提前收尾，换成水', a); }
    if (G.fired.exh && O[LQ[chem]?.y] && (step === 'hold' || (step === 'water' && alm['ALM-003'] !== undefined))) { stopAll('药气抽不走，又换不成水：药液关掉，全停', 'P_EXH'); return; }
    if ((step === 'hold' || step === 'water') && ge(ts, v('rescue.max'))) { raise('ALM-029', step === 'hold' ? BK[chem].wst : 'F_WTR'); stopAll('等到上限还没通：药液关掉，全停', null); }
    if (step === 'place' && ge(ts, v('lim.place'))) raise('ALM-024', 'X_WAF'); if (step === 'clamp' && ge(ts, v('lim.clamp'))) raise('ALM-031', 'X_CLP'); if (step === 'stop' && ge(ts, v('lim.stop'))) raise('ALM-032', 'X_ZERO'); if (step === 'release' && !I.X_UCL && ge(ts, v('lim.clamp'))) raise('ALM-033', 'X_UCL');
  };

  return {
    scan(I) {
      t += dt; ts += dt; const b = BK[chem];
      W.scan(I, raise);                                                     // 一直在看的报警、供液罐
      if (!ex.ok) { const n = ex.to.replace('Y', 'X'), o = ex.from.replace('Y', 'X'); if (I[n + '_OP'] && O[ex.from]) O[ex.from] = 0; else if (I[n + '_OP'] && I[o + '_CL']) ex.ok = true; }
      // —— 回吸计时 ——
      for (const m in sb) if (O[LQ[m].sb]) { sb[m] += dt; if (ge(sb[m], v('suck.time'))) { O[LQ[m].sb] = 0; dry[m] = true; } }
      if (G) respond(I);                                                    // 异常先处理，再走正常的步骤

      // —— 一步一步走 ——
      if (wetEnd && handOver(I)) return O;
      if (step === 'check') recheck(I);
      else if (step === 'rewet') { if (!seen.water) ts = 0; else if (ge(ts, cfg.bk.rewet)) { O.A_RPM = set.rpm.ipa; flowOn('ipa'); goto('ipaopen', '冲够了：重新换 IPA', null, 'Y_IPA', 'ipa'); } }
      else if (step === 'place') { if (I.X_WAF && !has()) { O.Y_UCL = 0; goto('clamp', '看到片子在位：夹爪夹紧', 'X_WAF', 'Y_UCL'); } }
      else if (step === 'clamp') { if (I.X_CLP && !has()) { for (const r in RING) up(r); O.Y_A1 = O.Y_A2 = 1; O.Y_SRV = 1; O.A_RPM = set.rpm.sc1head; back(false); goto('ready', '夹紧了：升环、伸臂、开始转', 'X_CLP', 'Y_RB'); } }
      else if (step === 'ready') {
        tm.tank = tankOk(I) ? 0 : tm.tank + dt; if (ge(tm.tank, v('lim.tank'))) raise('ALM-010', 'T_TK1');
        if (!has() && ringsOk(I) && I.X_A1_IN && I.X_A2_IN && Math.abs(I.N_RPM - O.A_RPM) <= O.A_RPM * v('lim.rpm') / 100 && at(I, BK.sc1) && I.X_EB_OP && tankOk(I)) { flowOn('sc1'); goto('chem', '环、手臂、转速、罐都好了：开 SC1', 'X_RB_UP', 'Y_SC1', 'sc1head'); }
      } else if (step === 'chem') { if (seen[chem]) { const w = O.Y_WTR; flowOff('water'); goto('chead', `看到 ${LQ[chem].n}：${w ? '关水，' : ''}头段开始计时`, LQ[chem].f, w ? 'Y_WTR' : null); } else if (alm['ALM-011']) { flowOff(chem); quit(`${LQ[chem].n} 没来，不往下走`, LQ[chem].f); } }
      else if (step === 'chead') { if (ge(ts, cfg.chead)) { O[b.dv] = 1; goto('main', '头段冲完：切换阀转到回收', null, b.dv, b.main); } }
      else if (step === 'main') { if (ge(ts, mid ? v('act.main') : set.sec[b.main])) { O[b.dv] = 0; tm.rec = 0; goto('tail', '主段到时间：切换阀断电，转去排废', null, b.dv, b.tail); if (cfg.order === 'same') openWater('同时开水，没有等阀', b.dv); } }
      else if (step === 'tail') {
        if (cfg.order === 'timer') { if (ge(ts, v('valve.move'))) openWater('时间到就开水，没有看阀到没到', null); }
        else if (at(I, b)) { if (ge(ts, v('valve.min'))) openWater('看到排废位亮：开水', b.wst); }   // 来得比阀能走的还快，先不信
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
        ml += I.F_WTR / 60 * 1000 * dt; const more = moved ? v('rescue.flush') : bk && !bk.used ? cfg.bk.more : 0;
        if (ge(ts, cfg.head + more) && (ge(ml, cfg.head ? needMl * (cfg.head + more) / cfg.head : 0) || !cfg.head)) {
          q = chem === 'sc1' ? (moved ? ['Y_RA'] : cfg.ring === 'outer' ? ['Y_RA', 'Y_RB'] : ['Y_RB', 'Y_RA']) : moved ? ['Y_RA', 'Y_RB'] : ['Y_RA'];
          down(q[0]); O.A_RPM = set.rpm[b.r]; tr = 0; goto('ring1', `${moved ? `头段冲够，${b.way}管也冲过了` : '头段冲够'}：先降${RING[q[0]][1]}环`, null, q[0], b.r);
        }
      } else if (/^ring/.test(step)) {
        tr += dt; const r = q[0]; if (ringOk(I, r)) { q.shift(); if (q.length) { down(q[0]); goto('ring2', `${RING[r][1]}环到低位：再降${RING[q[0]][1]}环`, RING[r][0] + '_DN', q[0]); } else { goto('rinse', step === 'ring2' ? '两道环都到低位：水环接液' : `${RING[r][1]}环到低位：水环接液`, RING[r][0] + '_DN', null); back(true); } }
      } else if (step === 'rinse') {
        if (bk && !bk.used) { bk.used = true; if (bk.way === 'out' && chem === 'sc1') { chem = 'dhf'; rk = 'rinse2'; } dry[chem] = true; }
        tr += dt; if (dry[chem] && O.Y_A1) { O.Y_A1 = 0; note('回吸做完：药液臂收回', LQ[chem].sb, 'Y_A1'); }
        if (has()) goto('wait', '这一片响过报警：停在水洗，等人决定', null, null);
        else if (bk?.way === 'again' && !bk.redo) { if (ge(tr, set.sec[b.r])) { bk.redo = true; back(false); for (const r in RING) up(r); O.Y_A1 = 1; O.A_RPM = set.rpm.sc1head; goto('ready', '冲干净了：升环、伸臂，从 SC1 重新开始', null, 'Y_RB'); } }
        else if (!may(I)) { if (!said && ge(tr, set.sec[b.r] - set.need)) { said = true; note('干燥腔或机械手还没准备好：停在水洗等', 'L_GO', null); } } else if (ge(tr, set.sec[b.r] - set.need)) { prep = true; back(false); if (chem === 'sc1') { up('Y_RA'); O.Y_A1 = 1; exhTo('Y_EA'); goto('prep', '提前换路：背面停水，升酸环，排气换到酸，药液臂伸进来', null, 'Y_RA'); } else { down('Y_RW'); exhTo('Y_EO'); goto('prep', '提前换路：背面停水，降水环，排气换到有机', null, 'Y_RW'); } }
      } else if (step === 'prep') {
        tr += dt; const ok = cfg.ready === 'timer' || (ringsOk(I) && ex.ok && (chem !== 'sc1' || (I.X_A1_IN && at(I, BK.dhf) && tankOk(I))));
        if (has() && cfg.ready !== 'timer') quit('路没换好：水继续流，等人', chem === 'sc1' ? 'X_EA_OP' : 'X_EO_OP');
        else if (ge(tr, set.sec[b.r]) && ok && may(I)) {
          prep = false; const n = chem === 'sc1' ? 'dhf' : 'ipa', say = cfg.ready === 'timer' ? '时间到就开，没有确认路' : '环和排气都到位'; flowOn(n); if (cfg.off === 'same') flowOff('water'); O.A_RPM = set.rpm[n];
          if (n === 'dhf') { chem = 'dhf'; moved = false; goto('chem', `${say}：开 DHF`, 'X_EA_OP', 'Y_DHF', 'dhfhead'); } else { chem = 'ipa'; goto('ipaopen', `${say}：开 IPA`, 'X_EO_OP', 'Y_IPA', 'ipa'); }
        }
      } else if (step === 'ipaopen') { if (seen.ipa) { const w = O.Y_WTR; flowOff('water'); goto('ipa', w ? '看到 IPA：关水' : '看到 IPA', 'F_IPA', w ? 'Y_WTR' : null); } else if (alm['ALM-011']) { flowOff('ipa'); quit('IPA 没来：水继续流，等人', 'F_IPA'); } }
      else if (step === 'ipa') { if (ge(ts, set.sec.ipa) && wetEnd) { O.A_RPM = cfg.pud.rpm; goto('puddle', 'IPA 不停，转速降下来：液膜变厚', null, 'A_RPM'); } else if (ge(ts, set.sec.ipa)) { flowOff('ipa'); O.Y_N2 = 1; O.A_RPM = set.rpm.dry1; goto('dry1', 'IPA 到时间：关 IPA，吹氮气，先低速甩', null, 'Y_IPA', 'dry1'); } }
      else if (step === 'dry1') { if (ge(ts, set.sec.dry1)) { O.A_RPM = set.rpm.dry2; goto('dry2', '大部分液体甩掉了：加到高速', null, 'A_RPM', 'dry2'); } }
      else if (step === 'dry2') { if (ge(ts, set.sec.dry2)) { O.A_RPM = 0; O.Y_N2 = 0; goto('stop', '甩干结束：主轴减速', null, 'A_RPM', 'unload'); } }
      else if (step === 'stop') { if (cfg.stop === 'timer' ? ge(ts, v('early.stop')) : I.X_ZERO && ge(ts - (tm.zero ??= ts), v('prep.margin'))) { for (const r in RING) down(r); O.Y_A2 = 0; O.Y_BSN = 0; goto('down', cfg.stop === 'timer' ? '没看零速就降环' : '看到零速：降环、收臂', cfg.stop === 'timer' ? null : 'X_ZERO', 'Y_RO'); } }
      else if (step === 'down') { if (ringsOk(I) && I.X_A2_OUT) { O.Y_SRV = 0; O.Y_UCL = 1; if (!wetEnd) exhTo('Y_EB'); goto('release', '环和手臂都让开了：松夹爪', 'X_RO_DN', 'Y_UCL'); } }
      else if (step === 'release') { if (I.X_UCL && wetEnd) goto('offer', '夹爪松开：湿片可以取', 'X_UCL', null); else if (I.X_UCL && ex.ok) goto('done', '夹爪松开：叫机械手来取', 'X_UCL', null); }
      return G ? G.filter(O, I, raise) : O;
    },
    recover, clear: () => { for (const k in alm) delete alm[k]; G?.clear(); },
    // 重启以后：环、手臂、风门现在在哪，命令就写成哪，先停着。不这样写，安全回路一合上它们就自己动
    park(I, text) { for (const r in RING) O[r] = I[RING[r][0] + '_DN'] ? 0 : 1; O.Y_A1 = I.X_A1_OUT ? 0 : 1; O.Y_A2 = I.X_A2_OUT ? 0 : 1; for (const y of Object.values(AIR)) O[y] = I[y.replace('Y', 'X') + '_OP'] ? 1 : 0; O.Y_UCL = I.X_UCL ? 1 : 0; O.Y_SRV = 0; for (const x in LQ) O[LQ[x].y] = 0; ex.to = Object.values(AIR).find((y) => O[y]) || 'Y_EB'; stopAll(text, null); },
    // 存档和读档：故障矩阵里同一列的前半段都一样，只跑一次
    save: () => [alm, log, O, sb, dry, [step, rk, chem, prep, t, ts, tr, ml, moved, q, ex], W.save(), G?.save()], load(k) { [alm, log, O, sb, dry].forEach((o, i) => Object.assign(o, k[i])); [step, rk, chem, prep, t, ts, tr, ml, moved, q, ex] = k[5]; W.load(k[6]); G?.load(k[7]); },
    // 给操作屏和裁判看的寄存器
    status: () => ({ step, rk, chem, prep, ts, tr, alm: { ...alm }, moved, seen: seen.water, ml, needMl, tm: { ...tm } }), log,
  };
}
