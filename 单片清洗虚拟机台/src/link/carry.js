// 交接程序：管机械手，在两只腔之间传信号，出事时按“片子在哪 × 出了什么事”查表。只看信号，看不到真实状态。
// 机械手的一趟是一串动作，每个动作：给命令 → 看到到位信号 → 下一个
export const CFG_L = { ask: true, same: false, keep: true, rush: false };
export function makeCarry(L, EV, cfg, dt) {
  const v = (k) => L[k].v, X = { wet: 0, mid: v('rob.dist') / 2, dry: v('rob.dist') }, O = { x: X.mid, e: 0, z: 0, use: 'W' }, alm = {}, log = [], H = cfg.same ? 'W' : 'D';
  let S = {}, q = [], cur = null, ts = 0, t = -dt, trip = '', placed = false, order = '', act = '', back = false, got = false, eject = false, finish = false, offT = null, freeT = false;
  const go = (k) => ({ n: { wet: '到湿洗腔门口', mid: '回中间', dry: '到干燥腔门口' }[k], do: () => (O.x = X[k]), ok: (I) => I['X_' + k.toUpperCase()] }), W8 = { n: '等', do() {}, ok: () => true };
  const IN = (w) => ({ n: `手伸进${w}`, do: () => (O.e = 1), ok: (I) => I.X_IN }), UP = { n: '抬起片子', do: () => (O.z = 1), ok: (I) => I.X_HI, up: 1 }, DN = { n: '放下片子', do: () => (O.z = 0), ok: (I) => I.X_LO }, OUT = { n: '手缩回来', do: () => (O.e = 0), ok: (I) => I.X_BK }, use = (h) => ({ n: h === 'W' ? '用湿手' : '用干手', do: () => (O.use = h), ok: () => true, q: 1 }), end = (f) => ({ n: '', do: f, ok: () => true, q: 1 });
  const note = (text) => log.push({ t, who: '机械手', text }), send = (name, list) => { trip = name; q = list; cur = null; };
  const raise = (e, a) => { if (e.alm in alm) return; alm[e.alm] = t; log.push({ t, who: '交接', alm: e.alm, text: `${e.n} → ${a}` }); };
  return {
    log, alm, O,
    // I 机械手的信号；W 湿洗控制器的步骤；D 干燥腔的信号：ready 能收、dry 托盘上有干片、gas 开始升压、no 自己退门、out 托盘在外面
    scan(I, W, D, pwr) {
      t += dt; ts += dt; S = { W, D }; const busy = !!trip && trip !== 'pre', dead = !I.X_ROK, held = I.X_HW && /carry|back/.test(trip), place = held ? 'carry' : placed ? 'tray' : /^ipa/.test(W.step) ? 'ipa' : W.step === 'puddle' ? 'puddle' : /^(stop|down|release|offer)$/.test(W.step) ? 'offer' : 'water';
      offT = place === 'offer' ? (offT ?? t) : null; const near = place === 'ipa' || place === 'puddle' || place === 'offer'; if (D.gas && placed) { placed = false; freeT = true; }
      // 1. 出事了吗。同一片只按第一件事转向，后面的只报警
      const live = near || held || placed, see = { dryNo: live && !placed && !D.ready && !(trip === 'back'), robNo: dead && pwr, late: cur && !cur.q && ts > v('lim.step') && !dead && !cur.hold, noGrip: cur?.up && cur.wet && I.X_HI && !I.X_HW && ts > v('rob.z') + v('lim.grip'), noHand: offT !== null && t - offT > v('lim.offer') && I.X_BK, lockNo: placed && D.no, pwr: !pwr };
      if (placed && D.alarm) see.dryNo = true;
      if (cfg.ask) for (const e of EV) {
        const a = e.act[place]; if (!see[e.id] || a === 'na' || (e.id === 'robNo' && !live && !busy && place !== 'water')) continue; if (a === 'wait' && e.id !== 'robNo') continue; const first = !(e.alm in alm); if (!first) continue;
        raise(e, { wait: '在水里等', water: '退回水洗', return: '送回湿洗腔', go: '继续做完', call: '叫人' }[a]); if (act && act !== 'go') continue; act = a;
        if (a === 'water') { if (e.id === 'noGrip') send('leave', [DN, OUT, end(() => { order = 'water'; }), go('mid')]); else { order = 'water'; if (!dead) send('leave', [...(O.e || !I.X_BK ? [DN, OUT] : []), go('mid')]); } }
        if (a === 'return') { if (place === 'tray') { eject = true; send('back', [{ n: '等托盘退出来', do() {}, ok: () => S.D.out, hold: 1 }, go('dry'), use('W'), IN('干燥腔'), UP, OUT, end(() => { placed = false; }), ...HOME()]); } else send('back', [...(O.e || !I.X_BK ? [OUT] : []), ...HOME()]); }
        if (a === 'call') send('stop', []);
      } else if (!pwr) { if (!('ALM-207' in alm)) raise(EV.find((e) => e.id === 'pwr'), '叫人'); send('stop', []); }
      // 2. 该跑哪一趟
      if (!busy && !dead && trip !== 'stop' && pwr) {
        if (D.dry) send('fetch', [use(H), go('dry'), IN('干燥腔'), UP, OUT, go('mid'), { n: '干片放回片盒', do: () => (O.z = 0), ok: (i) => i.X_LO && ts >= v('rob.load') - 1e-9 }, end(() => { finish = true; })]);
        else if ((W.step === 'offer' || (cfg.rush && /^(stop|down|release)$/.test(W.step))) && order !== 'water') send('carry', [use('W'), go('wet'), IN('湿洗腔'), { ...UP, wet: 1, ok: (i) => i.X_HI && i.X_HW }, OUT, end(() => { got = true; }), go('dry'), { n: '看干燥腔能不能收', do() {}, ok: () => S.D.ready, hold: 1 }, IN('干燥腔'), DN, OUT, end(() => { placed = true; act = act === 'go' ? 'go' : ''; }), { n: '守在门口，等它升压', do() {}, ok: () => freeT, hold: 1 }, go('mid')]);
        else if (near && order !== 'water' && !trip) send('pre', [use('W'), go('wet')]);
      }
      if (D.alarm && !live && !('ALM-201' in alm) && cfg.ask) raise(EV[0], '在水里等');
      // 3. 一个动作一个动作走
      while (!dead && pwr && (cur || q.length)) { if (!cur) { cur = q.shift(); ts = 0; cur.do(); if (cur.n && !cur.q) note(cur.n); if (!cur.q) break; } if (!cur.ok(I)) break; cur = null; if (!q.length && trip !== 'pre') { trip = ''; } }
      if (order === 'water' && /^(soak|again)/.test(W.step)) order = ''; if (W.step === 'soak' && !Object.keys(alm).length) act = '';
      return { L_GO: D.ready && !dead && !busy && !act && !Object.keys(alm).length ? 1 : 0, L_WET: order === 'water' ? 1 : 0, L_HND: I.X_BK ? 0 : 1, L_GOT: got && I.X_BK ? 1 : 0, L_BACK: back && I.X_BK ? 1 : 0, L_FREE: freeT ? 1 : 0, start: placed && !eject, eject, place: freeT && place === 'water' ? 'dry' : place, trip, n: cur?.n || '', dead };
      function HOME() { return cfg.keep ? [go('wet'), { n: '看湿洗腔空不空', do() {}, ok: () => S.W.step === 'empty', hold: 1 }, IN('湿洗腔'), DN, OUT, end(() => { back = true; got = false; }), go('mid')] : [go('wet'), { n: '湿洗腔被占了，进不去', do() {}, ok: () => false, hold: 1 }]; }
    },
    get took() { const f = finish; finish = false; return f; },
  };
}
