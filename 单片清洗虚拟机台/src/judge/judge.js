// 裁判：直接看虚拟设备的真实状态，对照要求打分。控制器自己以为做对了不算数。
// 每条结果 { ok, got, t }：ok 为 null 表示这次没遇到；t 是第一次出错的秒数
export function makeJudge(P, nom) {
  const v = (k) => P[k].v, lim = v('lim.mix') / 100, late = v('scan') * 2 + 1e-6, bad = {}, ml = { rec: 0, recD: 0, drain: 0, acid: 0, base: 0, loss: 0 };
  const hit = (id, t) => { if (!(id in bad)) bad[id] = t; }, c = { dry: 0 }, max = { dry: 0 }, met = {}, alarmAt = {}, LIQ = ['sc1', 'water', 'dhf', 'ipa'], AO = { sc1: 'A_SC1', water: 'A_WTR', dhf: 'A_DHF', ipa: 'A_IPA' }, YO = { sc1: 'Y_SC1', water: 'Y_WTR', dhf: 'Y_DHF', ipa: 'Y_IPA' };
  let head = null, watered = false, path = 0, setT = 0, was = null, wet = false, f0 = {}, sc1End = null, gapAB = null, hot = [99, 0], back = 0, drips = 0, offs = 0, late17 = false, dhfT = 0, dhfDone = false, dry1 = 0, dry2 = null, fast = 0, left = null, dryRec = 0, flushed = null, badT = 0, ready = {}, sc1T = 0, dhfEnd = null, gapDI = null, ipaW = null, dryT = null, used = false; const at = {}, S = { rpm: 0 };
  // 真的出了问题 limit 秒以后，对应的报警必须已经响了
  const must = (id, name, cond, dt, limit, t, alm) => { c[name] = cond ? (c[name] || 0) + dt : 0; if (c[name] > limit + late && !(id in met)) met[id] = t; if (c[name] > limit + late && !alm) hit(id, t); };
  return {
    save: () => [bad, ml, c, max, met, alarmAt, at, S, [head, watered, path, setT, was, wet, f0, sc1End, gapAB, hot, back, drips, offs, late17, dhfT, dhfDone, dry1, dry2, fast, left, dryRec, flushed, badT, ready, sc1T, dhfEnd, gapDI, ipaW, dryT, used]], load(k) { [bad, ml, c, max, met, alarmAt, at, S].forEach((o, i) => Object.assign(o, k[i])); [head, watered, path, setT, was, wet, f0, sc1End, gapAB, hot, back, drips, offs, late17, dhfT, dhfDone, dry1, dry2, fast, left, dryRec, flushed, badT, ready, sc1T, dhfEnd, gapDI, ipaW, dryT, used] = k.at(-1); },
    see(t, x, O, st, dt) {
      const l = x.last, tot = l.sc1 + l.water + l.dhf + l.ipa, F = (m) => (tot ? l[m] / tot : 0), A = st.alm, on = (k) => A[k] !== undefined, flow = LIQ.reduce((a, m) => a + x.flow[m], 0), start = (m) => x.flow[m] > 0 && !(f0[m] > 0), stop = (m) => !(x.flow[m] > 0) && f0[m] > 0;
      // 去向
      if (l.dest === 'sc1Rec') { ml.rec += tot - l.sc1; if (1 - F('sc1') > lim) hit('REQ-001', t); if (l.sc1 > 0 && x.flow.sc1 > 0) { hot = [Math.min(hot[0], x.tout), Math.max(hot[1], x.tout)]; if (Math.abs(x.tout - v('sc1.temp')) > v('sc1.tempTol')) { hit('REQ-011', t); badT += dt; } } }
      if (l.dest === 'dhfRec') { ml.recD += tot - l.dhf; if (1 - F('dhf') > lim) hit('REQ-002', t); }
      if (/Rec$/.test(l.dest)) { dryRec += dt; if (l.back > 0 && x.back.on) hit('REQ-015', t); back += l.back; } else if (l.dest) ml.loss += l.sc1;
      if (l.dest === 'waterDrain') { const k = F('sc1') + F('dhf') + F('ipa'); ml.drain += l.sc1 + l.dhf + l.ipa; if (k > lim) hit('REQ-003', t); if (was !== 'waterDrain') { head = Math.max(head || 0, k); if (k > lim) hit('REQ-004', t); const p = x.pipe[was]; if (st.moved && p !== undefined) { flushed = p; if (p > lim) hit('REQ-028', t); } } }
      if (x.flow.water > 0) { watered = true; if (/Rec$/.test(l.dest)) hit('REQ-005', t); }
      if (l.dest === 'acidWaste') { ml.acid += l.sc1; if (st.chem === 'sc1' && !st.moved && !st.prep && !/wait|safe/.test(st.step)) { path += dt; hit('REQ-006', t); } } if (l.dest === 'baseWaste') ml.base += l.dhf; if (l.dest) was = l.dest;
      if (l.dest === 'spill' && tot > 1e-6) hit('REQ-029', t); if (tot > 1e-6) used = true;
      if (l.dest === 'orgWaste' && F('sc1') + F('dhf') > lim) hit('REQ-006', t); if (/acidWaste|baseWaste/.test(l.dest) && F('ipa') > lim) hit('REQ-008', t);
      if ((x.rpm > 1 && x.clamp < .999 && st.rk !== 'unload') || ((x.flow.sc1 > 0 || x.flow.dhf > 0) && x.a1 < .999) || ((x.flow.water > 0 || x.flow.ipa > 0) && x.a2 < .999)) hit('REQ-030', t);
      if (Math.max(x.eb, x.ea, x.eo) < .999) hit('REQ-031', t);
      if (x.flow.sc1 > 0) sc1T += dt; if (stop('dhf')) dhfEnd = t; if (start('ipa') && dhfEnd !== null) { gapDI = t - dhfEnd; if (gapDI < v('lim.rinse2')) hit('REQ-033', t); }
      if (stop('ipa')) { ipaW = x.frac.water + x.frac.sc1 + x.frac.dhf; dryT = t; if (O.Y_WTR || x.flow.water > 0) ipaW = dryT = null; else if (ipaW > v('lim.ipaWater') / 100) hit('REQ-034', t); } if (dryT !== null && t - dryT < v('lim.dry1t') && x.rpm > v('lim.dry1') * 1.001) hit('REQ-018', t);
      // 换液
      if (start('dhf')) { ready.dhf = x.gap === 'acid' && x.acid > .999 && x.base < .001 && x.ea > .999 && x.eb < .001; if (!ready.dhf) hit('REQ-007', t); if (sc1End !== null) { gapAB = t - sc1End; if (gapAB < v('lim.acidbase')) hit('REQ-010', t); } }
      if (start('ipa')) { ready.ipa = x.gap === 'org' && x.water < .001 && x.eo > .999 && x.ea < .001; if (!ready.ipa) hit('REQ-008', t); if (!(f0.water > 0)) { late17 = true; hit('REQ-017', t); } }
      if (stop('sc1')) sc1End = t; if (stop('water') && st.rk === 'ipa' && !(x.flow.ipa > 0)) { late17 = true; hit('REQ-017', t); } for (const m of LIQ) if (stop(m)) offs++;
      if (x.drips > drips) { drips = x.drips; hit('REQ-016', t); }
      if (flow > .1) wet = true; const over = /^dry|unload/.test(st.rk); c.dry = wet && !over && flow < .1 ? c.dry + dt : 0; max.dry = Math.max(max.dry, c.dry); if (c.dry > v('lim.gap') + 1e-6) hit('REQ-009', t);
      if (x.flow.dhf > 0) dhfT += dt; if (stop('dhf')) { dhfDone = true; c.dhfEnd = t; }
      // 甩干
      if (st.rk === 'dry1') { dry1 = Math.max(dry1, x.rpm); if (x.rpm > v('lim.dry1') * 1.001) hit('REQ-018', t); } if (st.rk === 'dry2') dry2 = Math.max(dry2 || 0, x.rpm);
      if (st.rk === 'unload') { if (left === null) { left = x.vol + x.back.vol; if (left > 1e-3) hit('REQ-020', t); if (dry2 < v('lim.dry2') * .999) hit('REQ-018', t); } if (x.rpm > 1 && (x.org < .999 || x.clamp < .999)) { fast = Math.max(fast, x.rpm); hit('REQ-019', t); } }
      // 下面几条：真的坏了，控制器有没有按时发现
      const steady = setT > 1.5; setT = O.A_RPM === c.set ? setT + dt : 0; c.set = O.A_RPM; const dn = O.A_RPM ? Math.abs(x.rpm - O.A_RPM) / O.A_RPM : 0;
      must('REQ-013', 'rpm', steady && Math.abs(x.rpm - c.rpm0) < 1e-6 && dn > v('lim.rpm') / 100, dt, v('lim.rpmTime'), t, on('ALM-005')); c.rpm0 = x.rpm;
      const df = LIQ.some((m) => x.flow[m] > 0 && O[AO[m]] && Math.abs(x.flow[m] - O[AO[m]]) / O[AO[m]] > v('lim.flow') / 100); must('REQ-014', 'flow', df, dt, v('lim.flowTime'), t, on('ALM-004'));
      must('REQ-023', 'valve', (!O.Y_DV && x.dv > .001) || (!O.Y_DA && x.da > .001), dt, v('lim.valve'), t, on('ALM-001') || on('ALM-007')); if ('REQ-023' in met && /Rec$/.test(l.dest) && F('water') > lim) hit('REQ-023', t);
      const rk = [['Y_RB', x.base], ['Y_RA', x.acid], ['Y_RW', x.water], ['Y_RO', x.org]].some(([y, p]) => (O[y] ? p < .999 : p > .001)); must('REQ-024', 'ring', rk, dt, v('lim.ring'), t, on('ALM-006'));
      must('REQ-025', 'noflow', LIQ.some((m) => O[YO[m]] && x.flow[m] <= 0), dt, v('lim.flowOn'), t, on('ALM-003') || on('ALM-011') || on('ALM-025') || on('ALM-026'));
      if (Object.keys(A).length && (start('dhf') || start('ipa'))) hit('REQ-027', t); Object.assign(alarmAt, A); c.auto = Object.keys(A).length && st.step === 'rinse' ? (c.auto || 0) + dt : 0; if (c.auto > .5) hit('REQ-027', t);
      // 安全：真的出了事，从那一刻开始数秒
      const since = (k, c) => { at[k] = c ? at[k] ?? t : at[k]; return c ? t - at[k] : -1; }, G = v('lim.cut') + 1e-6, wetNow = flow > 0 || x.back.on;
      { const a = since('gas', x.gas); if (a >= 0 && x.flow.ipa > 0 && a > G) hit('REQ-021', t); if (a >= 0 && Math.max(x.eb, x.ea, x.eo) < .999) hit('REQ-021', t); }
      { const a = since('dead', x.cut || x.air); if (a > v('valve.move') * 2 && (wetNow || x.dv > .001 || x.da > .001 || x.clamp < .999 || Math.max(x.eb, x.ea, x.eo) < .999)) hit('REQ-022', t); if (a > G && wetNow) hit('REQ-022', t); }
      { const a = since('cut', x.cut); if ((a > G && wetNow) || (a > v('lim.stopE') && x.rpm > 1)) hit('REQ-035', t); }
      { const a = since('exh', x.pa < v('lim.exhPa')); if (a > G && x.flow.ipa > 0) hit('REQ-036', t); if (a > v('lim.exhChem') && x.flow.sc1 + x.flow.dhf > 0) hit('REQ-036', t); }
      { const a = since('safe', st.step === 'safe' || at.cut !== undefined); if (a > .2 && (LIQ.some(start) || x.rpm > S.rpm + .5)) hit('REQ-037', t); }
      { const a = since('leak', x.wet); if (a > v('lim.leak') + G + late && wetNow) hit('REQ-038', t); }
      { const a = since('unsure', x.unsure); if (a > v('lim.sig') + late && O.A_RPM > 0) hit('REQ-039', t); if (a > 0 && x.rpm > 1 && (O.Y_RO === 0 || x.org < .999)) hit('REQ-039', t); }
      S.rpm = x.rpm; f0 = { ...x.flow };
    },
    red: () => Object.keys(bad).sort(),
    result() {
      const f = (n, k = 1) => (n < .001 ? '0' : n < .05 ? '不到 0.1' : n.toFixed(k)), al = (k) => alarmAt[k] !== undefined, o = {};
      const put = (id, seen, good, wrong) => (o[id] = id in bad ? { ok: false, t: bad[id], got: wrong() } : { ok: seen ? true : null, got: seen ? good : '这次没遇到' });
      put('REQ-001', true, `回收罐进水 ${f(ml.rec)} mL`, () => `回收罐进了 ${f(ml.rec)} mL 水`);
      put('REQ-002', gapAB !== null, `DHF 回收罐进水 ${f(ml.recD)} mL`, () => `DHF 回收罐进了 ${f(ml.recD)} mL 水`);
      put('REQ-003', head !== null, '换到水环时已经换干净', () => `${f(ml.drain)} mL 药液进了水排放`);
      put('REQ-004', head !== null, '换环时片上只剩千分之一以下', () => `换环时片上还有 ${(head * 100).toFixed(head > .01 ? 0 : 1)}% 是药液`);
      put('REQ-005', watered, '水来的时候，回收那条路已经关了', () => '水已经来了，液体还在流向回收');
      put('REQ-006', head !== null, '没有路过酸槽', () => (path ? `水甩进酸槽 ${path.toFixed(1)} 秒` : '药液进了有机排废'));
      put('REQ-007', ready.dhf !== undefined, 'DHF 来之前，环和排气都换好了', () => 'DHF 来了，环或者排气还没换好');
      put('REQ-008', ready.ipa !== undefined, 'IPA 来之前，环和排气都换好了', () => (ready.ipa ? 'IPA 进了酸或碱的排废' : 'IPA 来了，环或者排气还没换好'));
      put('REQ-009', wet, max.dry > .001 ? `最长断 ${max.dry.toFixed(2)} 秒` : '没有断过', () => `断流 ${max.dry.toFixed(1)} 秒`);
      put('REQ-010', gapAB !== null, `隔了 ${f(gapAB || 0)} 秒`, () => `只隔了 ${f(gapAB || 0)} 秒`);
      put('REQ-011', hot[1] > 0, `回收的那段，喷嘴出口 ${hot[0].toFixed(1)}～${hot[1].toFixed(1)} ℃`, () => `有 ${badT.toFixed(1)} 秒，出来的 SC1 只有 ${hot[0].toFixed(0)} ℃，也进了回收`);
      if (dhfDone && (dhfT < v('dhf.ref') || Math.abs(dhfT - nom.dhf) > v('lim.time'))) hit('REQ-012', bad['REQ-012'] ?? c.dhfEnd ?? 0);
      put('REQ-012', dhfDone, `流了 ${dhfT.toFixed(1)} 秒`, () => `流了 ${dhfT.toFixed(1)} 秒，平时是 ${nom.dhf.toFixed(1)} 秒`);
      const got = (id) => () => `真的出了问题，${id} 却没有响`;
      put('REQ-013', 'REQ-013' in met, 'ALM-005 按时响了', got('ALM-005')); put('REQ-014', 'REQ-014' in met, 'ALM-004 按时响了', got('ALM-004'));
      put('REQ-015', dryRec > 0, '接回收时背面没有喷水', () => `接回收时背面甩进来 ${f(back, 0)} mL 水`);
      put('REQ-016', offs > 0, '关阀以后没有滴', () => `喷嘴滴了 ${drips} 次`);
      put('REQ-017', ready.ipa !== undefined, '先看到 IPA，再停水', () => '水先停了，IPA 还没到');
      put('REQ-018', dry2 !== null, `先 ${dry1.toFixed(0)}，后 ${(dry2 || 0).toFixed(0)} 转/分`, () => `先 ${dry1.toFixed(0)}，后 ${(dry2 || 0).toFixed(0)} 转/分`);
      put('REQ-019', left !== null, '停稳了才降环、松爪', () => `还有 ${fast.toFixed(0)} 转/分就开始降环`);
      put('REQ-020', left !== null, '停转之前已经干了', () => `停转时片上还有 ${f(left || 0)} mL`);
      put('REQ-023', 'REQ-023' in met, `${al('ALM-007') ? 'ALM-007' : 'ALM-001'} 按时响了，水没进回收罐`, () => (al('ALM-001') || al('ALM-007') ? `${al('ALM-007') ? 'ALM-007' : 'ALM-001'} 响了，水还是进了回收罐` : 'ALM-001 没有响'));
      put('REQ-024', 'REQ-024' in met, 'ALM-006 按时响了，液体没有断', got('ALM-006')); put('REQ-025', 'REQ-025' in met, `${['ALM-025', 'ALM-026', 'ALM-011'].find(al) || 'ALM-003'} 按时响了`, got('ALM-003'));
      if (sc1End !== null && ml.loss > v('lim.loss')) hit('REQ-026', sc1End);
      put('REQ-026', sc1End !== null, `白排 ${f(ml.loss, 0)} mL`, () => `这片白排了 ${f(ml.loss, 0)} mL`);
      put('REQ-027', Object.keys(alarmAt).length > 0, '没有自动往下走', () => '响过报警，还是自动往下走了');
      put('REQ-028', flushed !== null, `借用的管子冲到只剩 ${(flushed * 100).toFixed(3)}%`, () => `借用的管子里还有 ${(flushed * 100).toFixed(1)}% 是别的药液`);
      put('REQ-029', used, '没有溅到环外', () => '没有环接着，液体溅出去了'); put('REQ-030', used, '夹紧了才转，手臂到位才喷', () => '没夹紧就转，或者手臂没到位就喷'); put('REQ-031', used, '抽气没有断过', () => '三个风门没有一个全开，抽气断了');
      if (sc1End !== null && sc1T < v('sc1.min') - 1e-6) hit('REQ-032', sc1End);
      put('REQ-032', sc1End !== null, `流了 ${sc1T.toFixed(1)} 秒`, () => `只流了 ${sc1T.toFixed(1)} 秒`); put('REQ-033', gapDI !== null, `冲了 ${f(gapDI || 0)} 秒`, () => `只冲了 ${f(gapDI || 0)} 秒`); put('REQ-034', ipaW !== null, `片上只剩 ${((ipaW || 0) * 100).toFixed(2)}% 不是 IPA`, () => `甩干前片上还有 ${((ipaW || 0) * 100).toFixed(1)}% 不是 IPA`);
      for (const [id, k, y, n] of [['REQ-021', 'gas', 'IPA 当拍断了，排气没停', 'IPA 还在流，或者排气停了'], ['REQ-022', 'dead', '阀全关，切换阀在排废，夹爪夹着，排气没停', '断了以后，有东西没停在安全的一边'], ['REQ-035', 'cut', '液体马上停，主轴停住了', '液体没有马上停，或者主轴停得太慢'], ['REQ-036', 'exh', '该停的按时停了', '抽气不足，还在喷'], ['REQ-037', 'safe', '停下以后没有再动', '没有人复位，自己又动了'], ['REQ-038', 'leak', '液体全关了', '漏着、堵着，还在喷'], ['REQ-039', 'unsure', '撤掉了转速，环一直挡着', '片子可能没夹住，还在转或者环动了']]) put(id, at[k] !== undefined, y, () => n);
      return { req: o, ml, red: Object.keys(o).filter((k) => o[k].ok === false) };
    },
  };
}

// 第 6 章的表可以随便改，不能听它自己说“我在哪一步”。裁判按真实发生的事，自己认工序
export function makeScene(P) {
  let chem = 'sc1', drain = false, dhf = false, ipa = false, rk = 'load';
  return (x, O, st) => {
    if (x.flow.dhf > 0) { chem = 'dhf'; dhf = true; } if (x.last.dest === 'waterDrain') drain = true;
    if (ipa && !O.Y_IPA) { if (!/dry|unload/.test(rk)) rk = 'dry1'; if (rk === 'dry1' && O.A_RPM > P['lim.dry1'].v) rk = 'dry2'; if (!O.A_RPM || !O.Y_RO || O.Y_UCL) rk = 'unload'; }
    else if (x.flow.ipa > 0 || (dhf && !O.Y_DHF && (O.Y_IPA || (rk === 'rinse2' && !O.Y_WTR)))) { rk = 'ipa'; if (x.flow.ipa > 0) ipa = true; } else if (dhf && !O.Y_DHF && x.flow.water > 0) rk = 'rinse2'; else if (x.flow.sc1 > 0) rk = 'sc1';
    return { ...st, rk, chem, prep: chem === 'sc1' && drain, moved: false };
  };
}
