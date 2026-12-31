// 干燥腔的恢复程序：停下以后，记住停在哪、停下时压力多少；人按“复位”先查起因，人按“恢复”再查表选路线。只读点表里的反馈。
// 和湿洗腔最大的不同：片子怎么样看不见，压力看得见。压力一直高过分层线，就没有出过液面。mem 存在断电也不丢的地方，cfg 是几种写法（干燥恢复.json 的 progs）
export function makeRecoverDry(P, B, cfg = {}, mem = { rk: 'load', p: 0, wet0: null, held: false, lost: false, log: [] }) {
  const v = (k) => P[k].v, lo = (I) => Math.min(I.P_A, I.P_B), hi = (I) => Math.max(I.P_A, I.P_B), place = (rk) => Object.keys(B.places).find((k) => B.places[k].rk.includes(rk));
  const test = { LOCK: (I) => (hi(I) > v('ctl.zero') ? I.X_LK1 && I.X_LK2 && !I.X_UL : I.X_LK1 === I.X_LK2 && !(I.X_LK1 && I.X_UL)), GAP_P: (I) => Math.abs(I.P_A - I.P_B) < v('lim.gapP'), GAP_T: (I) => Math.abs(I.T_A - I.T_B) < v('lim.gapT') };
  return {
    mem,
    // 平时每次扫描都记：做到哪一步、现在压力多少。一停下（关住、放压、切断）就不再改
    note(I, st, now) {
      const a = Object.keys(st.alm); if (a.some((k) => /ALM-10[2345]/.test(k)) && st.rk !== 'load') mem.lost = true; if (mem.wet0 === null && I.X_WET) mem.wet0 = now;
      if (!mem.held) { mem.rk = st.rk; mem.p = hi(I); if (['seal', 'vent', 'cut', 'no'].includes(st.act)) mem.held = true; } else if (st.act === 'vent' && ['down', 'open'].includes(st.rk)) mem.rk = st.rk;
    },
    // 按复位：返回还没好的那几样；空的才算数
    reset: (I) => Object.keys(B.cond).filter((k) => !(test[k] ? test[k](I) : I[k])),
    // 断电久了腔壁会凉。凉着升压、降压都危险，先回温，热够了“恢复”才按得下去
    warm: (I, set) => Math.abs(I.T_W - set) < v('back.warm'),
    // 该走哪条路线：停在哪 × 压力掉过没有。压力停下以后只会往下掉，所以现在看一眼就够了
    plan(I, now, pick) {
      const w = mem.lost && !cfg.nolost ? 'lost' : cfg.mem === 0 ? 'blank' : place(mem.rk), p = lo(I), tray = mem.wet0 === null ? 0 : now - mem.wet0, mix = v('back.mix'), need = w === 'blank' || mem.p > mix - v('back.drop') ? mix : mem.p - v('back.drop'), kept = cfg.nodrop ? true : w === 'load' ? tray <= v('back.tray') : p >= need, col = kept ? 'kept' : 'gone', table = cfg.same || B.table[w][col], mine = !!pick && !['hand', 'back'].includes(table), way = mine ? pick : table;
      return { w, p, was: mem.p, need, tray, col, way, mine, from: B.ways[way].from || (way === 'flow' && p > v('lim.gentle') ? '40-1' : p < v('ctl.zero') ? '10-1' : '20-1') };
    },
    done(p, now) { mem.log.push({ where: mem.rk, w: p.w, was: p.was, p: p.p, way: p.way, now }); mem.held = mem.lost = false; },
  };
}
