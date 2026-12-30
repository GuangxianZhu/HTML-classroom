// 裁判：直接看虚拟设备的真实状态，对照要求打分。控制器自己以为做对了不算数。
// 每条结果 { ok, got, t }：ok 为 null 表示这次没遇到；t 是第一次出错的秒数
export function makeJudge(P) {
  const v = (k) => P[k].v, lim = v('lim.mix') / 100, late = v('scan') * 2 + 1e-6, bad = {}, ml = { rec: 0, drain: 0, acid: 0 }, worst = { rec: 0, drain: 0 };
  const hit = (id, t) => { if (!(id in bad)) bad[id] = t; }, c = { valve: 0, noflow: 0, flow: 0, rpm: 0, ring: 0, dry: 0 }, max = { dry: 0, rpm: 0, flow: 0 }, met = {}, alarmAt = {};
  let head = null, watered = false, path = 0, ringT = 0;
  // 真的出了问题 lim 秒以后，对应的报警必须已经响了
  const must = (id, name, cond, dt, limit, t, alm) => { c[name] = cond ? c[name] + dt : 0; if (c[name] > limit + late && !(id in met)) met[id] = t; if (c[name] > limit + late && !alm) hit(id, t); };
  return {
    see(t, x, O, st, dt) {
      const l = x.last, tot = l.sc1 + l.water, fw = tot ? l.water / tot : 0, fc = tot ? l.sc1 / tot : 0, A = st.alm;
      if (l.dest === 'sc1Rec') { ml.rec += l.water; worst.rec = Math.max(worst.rec, fw); if (fw > lim) hit('REQ-001', t); }
      if (l.dest === 'waterDrain') { ml.drain += l.sc1; worst.drain = Math.max(worst.drain, fc); if (fc > lim) hit('REQ-003', t); if (head === null) { head = fc; if (fc > lim) hit('REQ-004', t); } }
      if (x.flow.water > 0) { watered = true; if (l.dest === 'sc1Rec') hit('REQ-005', t); }
      if (l.dest === 'acidWaste') { ml.acid += l.sc1; if (!st.moved) { path += dt; hit('REQ-006', t); } }
      c.dry = x.flow.sc1 + x.flow.water < .1 ? c.dry + dt : 0; max.dry = Math.max(max.dry, c.dry); if (c.dry > v('lim.gap') + 1e-6) hit('REQ-009', t);
      // 下面几条：真的坏了，控制器有没有按时发现
      const steady = ringT > 1.5 ? 1 : 0; ringT = O.A_RPM === c.set ? ringT + dt : 0; c.set = O.A_RPM; const dn = Math.abs(x.rpm - O.A_RPM) / O.A_RPM; if (steady || t < .1) max.rpm = Math.max(max.rpm, dn);
      must('REQ-013', 'rpm', steady && dn > v('lim.rpm') / 100, dt, v('lim.rpmTime'), t, A['ALM-005'] !== undefined);
      const df = O.Y_WTR && O.A_WTR ? Math.abs(x.flow.water - O.A_WTR) / O.A_WTR : 0; must('REQ-014', 'flow', x.flow.water > 0 && df > v('lim.flow') / 100, dt, v('lim.flowTime'), t, A['ALM-004'] !== undefined);
      must('REQ-023', 'valve', !O.Y_DV && x.dv > .001, dt, v('lim.valve'), t, A['ALM-001'] !== undefined); if ('REQ-023' in met && l.dest === 'sc1Rec' && fw > lim) hit('REQ-023', t);
      const rk = (!O.Y_RA && x.acid > .001) || (!O.Y_RB && x.base > .001); must('REQ-024', 'ring', rk, dt, v('lim.ring'), t, A['ALM-006'] !== undefined);
      must('REQ-025', 'noflow', O.Y_WTR && x.flow.water <= 0, dt, v('lim.flowOn'), t, A['ALM-003'] !== undefined);
      Object.assign(alarmAt, A); c.auto = Object.keys(A).length && st.step === 'rinse' ? (c.auto || 0) + dt : 0; if (c.auto > .5) hit('REQ-027', t);
    },
    red: () => Object.keys(bad).sort(),
    result() {
      const f = (n, k = 1) => (n < .001 ? '0' : n < .05 ? '不到 0.1' : n.toFixed(k)), ids = Object.keys(alarmAt), o = {};
      const put = (id, seen, good, wrong) => (o[id] = id in bad ? { ok: false, t: bad[id], got: wrong() } : { ok: seen ? true : null, got: seen ? good : '这次没遇到' });
      put('REQ-001', true, `回收罐进水 ${f(ml.rec)} mL`, () => `回收罐进了 ${f(ml.rec)} mL 水`);
      put('REQ-003', head !== null, '换到水环时已经换干净', () => `${f(ml.drain)} mL SC1 进了水排放`);
      put('REQ-004', head !== null, '换环时片上只剩千分之一以下', () => `换环时片上还有 ${(head * 100).toFixed(head > .01 ? 0 : 1)}% 是 SC1`);
      put('REQ-005', watered, '水来的时候，回收那条路已经关了', () => '水已经来了，液体还在流向回收');
      put('REQ-006', head !== null, '没有路过酸槽', () => `水甩进酸槽 ${path.toFixed(1)} 秒`);
      put('REQ-009', true, max.dry > .001 ? `最长断 ${max.dry.toFixed(2)} 秒` : '没有断过', () => `断流 ${max.dry.toFixed(1)} 秒`);
      const got = (id) => () => `真的出了问题，${id} 却没有响`;
      put('REQ-013', 'REQ-013' in met, 'ALM-005 按时响了', got('ALM-005')); put('REQ-014', 'REQ-014' in met, 'ALM-004 按时响了', got('ALM-004'));
      put('REQ-023', 'REQ-023' in met, 'ALM-001 按时响了，水没进回收罐', () => (alarmAt['ALM-001'] === undefined ? 'ALM-001 没有响' : 'ALM-001 响了，水还是进了回收罐'));
      put('REQ-024', 'REQ-024' in met, 'ALM-006 按时响了，液体没有断', got('ALM-006')); put('REQ-025', 'REQ-025' in met, 'ALM-003 按时响了', got('ALM-003'));
      put('REQ-027', ids.length > 0, '没有自动往下走', () => '响过报警，还是自动往下走了');
      return { req: o, ml, red: Object.keys(o).filter((k) => o[k].ok === false) };
    },
  };
}
