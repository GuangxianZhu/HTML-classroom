// 交接程序：管机械手，在两只腔之间传信号，出事时按“片子在哪 × 出了什么事”查表。只看线上收到的信号，看不到真实状态。
// 机械手的一趟是一串动作，每个动作：给命令 → 看到到位信号 → 下一个
export const CFG_L = { ask: true, same: false, keep: true, rush: false, look: true, plain: false };
export function makeCarry(L, EV, cfg, dt) {
  const v = (k) => L[k].v, X = { wet: 0, mid: v('rob.dist') / 2, dry: v('rob.dist') }, O = { x: X.mid, e: 0, z: 0, use: 'W' }, alm = {}, log = [], H = cfg.same ? 'W' : 'D', tm = {};
  let G = {}, q = [], cur = null, ts = 0, t = -dt, trip = '', placed = false, order = '', act = '', back = false, got = false, eject = false, finish = false, freeT = false, ph = '', asked = false;
  const go = (k) => ({ n: { wet: '到湿洗腔门口', mid: '回中间', dry: '到干燥腔门口' }[k], do: () => (O.x = X[k]), ok: (I) => I['X_' + k.toUpperCase()] });
  const IN = (w) => ({ n: `手伸进${w}`, do: () => (O.e = 1), ok: (I) => I.X_IN }), UP = { n: '抬起片子', do: () => (O.z = 1), ok: (I) => I.X_HI, up: 1 }, DN = { n: '放下片子', do: () => (O.z = 0), ok: (I) => I.X_LO }, OUT = { n: '手缩回来', do: () => (O.e = 0), ok: (I) => I.X_BK }, end = (f) => ({ n: '', do: f, ok: () => true, q: 1 });
  // 选手：看到那一只的开关亮了，才往下走
  const use = (h) => ({ n: h === O.use ? '' : h === 'W' ? '换成湿手' : '换成干手', do: () => (O.use = h), ok: (I) => !cfg.look || (h === 'W' ? I.X_UW : I.X_UD), sel: 1 });
  const note = (text) => log.push({ t, who: '机械手', text }), send = (name, list) => { trip = name; q = list; cur = null; };
  const raise = (e, a) => { if (e.alm in alm) return; alm[e.alm] = t; log.push({ t, who: '交接', alm: e.alm, text: `${e.n} → ${a}` }); };
  const held = (k, on, sec) => { tm[k] = on ? (tm[k] || 0) + dt : 0; return tm[k] > v(sec); };                             // 连着这样多久了
  return {
    log, alm, O,
    // I 机械手自己的信号；g 线上收到的信号（信号表里的名字）
    scan(I, g, pwr) {
      t += dt; ts += dt; G = g; const busy = !!trip && trip !== 'pre', dead = !I.X_ROK, put = trip === 'carry' && got && !placed && !freeT && !O.z, hold = I.X_HW && /carry|back/.test(trip) && !put;      // put：正在往托盘上放，放完再说
      if (G.W_IPA) ph = 'ipa'; else if (G.W_STP && ph) ph = 'stp';
      if (placed && (G.D_GAS || G.D_DRY)) { placed = false; freeT = true; if (eject) { eject = false; send('leave', [go('mid')]); } }           // 已经进气了，就不许再要回来
      const some = G.W_IPA || G.W_STP || G.W_EMP || G.W_SOK, lost = ph && !some && !asked;                 // 说到一半没声了：按最后听到的那一步算
      const place = put ? 'put' : hold ? 'carry' : placed ? 'tray' : freeT ? 'dry' : trip === 'carry' && !got && (O.e || !I.X_BK) ? 'reach' : got ? 'water' : G.W_STP ? 'offer' : G.W_IPA ? 'ipa' : lost ? (ph === 'ipa' ? 'ipa' : 'offer') : 'water', near = /^(ipa|offer|reach)$/.test(place), live = near || hold || placed;
      // 1. 出事了吗。同一片只按第一件事转向，后面的只报警
      const inWet = place === 'reach' && O.e && !O.z && !cfg.rush && !G.L_OFF && !order;
      const see = {
        dryNo: (live && !placed && !G.D_RDY && trip !== 'back') || ((placed || freeT) && G.D_ALM), robNo: dead, late: cur && !cur.q && !cur.sel && ts > v('lim.step') && !dead && !cur.hold, noGrip: cur?.up && cur.wet && I.X_HI && !I.X_HW && ts > v('rob.z') + v('lim.grip'), noHand: held('hand', place === 'offer' && I.X_BK, 'lim.offer'), lockNo: placed && G.D_NO,
        selNo: cur?.sel && !dead && ts > v('lim.sel'),
        sigW: held('w', !got && !freeT && ((ph && !some) || (G.W_STP && !ph) || (G.L_OFF && !G.W_STP) || (G.W_SOK && !asked && !back)), 'lim.dis') || inWet,
        sigD: held('d', ((G.D_RDY || G.D_DRY) && !G.D_OUT) || (G.D_RDY && G.D_NO), 'lim.dis') || held('m', G.D_OUT && !G.D_RDY && !G.D_DRY && !G.D_ALM && !G.D_NO && !placed && !eject && !hold, 'lim.mute'),
        noAns: held('a', placed && !eject && G.D_OUT, 'lim.ans'), noGas: held('g', placed && !eject, 'lim.gas'), noEmp: held('e', got && !back && !freeT && !G.W_EMP, 'lim.ans'), noFree: held('f', freeT && G.W_EMP, 'lim.ans'), pwr: !pwr };
      if (cfg.ask && pwr) for (const e of EV) {
        const a = put ? (e.id === 'dryNo' ? '' : e.id === 'robNo' ? 'call' : 'go') : place === 'dry' ? 'go' : e.act[place]; if (!see[e.id] || !a || a === 'na' || e.alm in alm || (a === 'wait' && !e.loud)) continue;
        raise(e, { wait: '在水里等', water: '退回水洗', return: '送回湿洗腔', go: '继续做完', call: '叫人' }[a]); if (place === 'dry' || (act && act !== 'go')) continue; act = a;
        if (a === 'water') { if (e.id === 'noGrip') send('leave', [DN, OUT, end(() => { order = 'water'; asked = true; }), go('mid')]); else { order = 'water'; asked = true; if (!dead) send('leave', [...(O.e || !I.X_BK ? [DN, OUT] : []), go('mid')]); } }
        if (a === 'return') { if (place === 'tray') { eject = true; send('back', [{ n: '等托盘退出来', do() {}, ok: () => G.D_OUT, hold: 1 }, go('dry'), use('W'), IN('干燥腔'), UP, OUT, end(() => { placed = false; }), ...HOME()]); } else if (!got) { order = 'water'; asked = true; send('leave', [IN('湿洗腔'), DN, OUT, go('mid')]); }            // 还没出湿洗腔：放回夹爪上就行，不用绕一圈
          else send('back', [...(O.e || !I.X_BK ? [OUT] : []), ...HOME()]); }
        if (a === 'call') send('stop', []);
      } else if (!pwr) { if (!('ALM-207' in alm)) raise(EV.find((e) => e.id === 'pwr'), '叫人'); send('stop', []); }
      // 2. 该跑哪一趟
      if (!busy && !dead && trip !== 'stop' && pwr) {
        if (G.D_DRY && G.D_OUT) send('fetch', [use(H), go('dry'), IN('干燥腔'), UP, OUT, go('mid'), { n: '干片放回片盒', do: () => (O.z = 0), ok: (i) => i.X_LO && ts >= v('rob.load') - 1e-9 }, end(() => { finish = true; })]);
        else if ((G.L_OFF || (cfg.rush && G.W_STP)) && !got && order !== 'water') send('carry', [use('W'), go('wet'), IN('湿洗腔'), { ...UP, wet: 1, ok: (i) => i.X_HI && i.X_HW }, OUT, end(() => { got = true; }), go('dry'), { n: '看干燥腔能不能收', do() {}, ok: () => G.D_RDY, hold: 1 }, IN('干燥腔'), DN, OUT, end(() => { placed = true; act = act === 'go' ? 'go' : ''; }), { n: '守在门口，等它升压', do() {}, ok: () => freeT, hold: 1 }, go('mid')]);
        else if (near && order !== 'water' && !trip) send('pre', [use('W'), go('wet')]);
      }
      if (G.D_ALM && pwr && !live && !put && cfg.ask) raise(EV[0], '在水里等');
      // 3. 一个动作一个动作走
      while (!dead && pwr && (cur || q.length)) { if (!cur) { cur = q.shift(); ts = 0; const n = cur.n; cur.do(); if (n && !cur.q) note(n); if (!cur.q) break; } if (!cur.ok(I)) break; cur = null; if (!q.length && trip !== 'pre') { trip = ''; } }
      if (held('s', order === 'water' && G.W_SOK, 'lim.grip')) order = '';                        // 听到“在冲水”，再多说半秒才收声
      return { say: { L_GO: G.D_RDY && !dead && !busy && !act && !Object.keys(alm).length, L_WET: order === 'water', L_HND: !I.X_BK, L_GOT: got && !!I.X_BK, L_BACK: back && !!I.X_BK, L_FREE: freeT, L_PUT: placed && !eject, D_EJ: eject }, place, trip, n: cur?.n || '', dead };
      function HOME() { return cfg.keep ? [go('wet'), { n: '看湿洗腔空不空', do() {}, ok: () => G.W_EMP, hold: 1 }, IN('湿洗腔'), DN, OUT, end(() => { back = true; got = false; }), go('mid')] : [go('wet'), { n: '湿洗腔被占了，进不去', do() {}, ok: () => false, hold: 1 }]; }
    },
    get took() { const f = finish; finish = false; return f; },
  };
}
