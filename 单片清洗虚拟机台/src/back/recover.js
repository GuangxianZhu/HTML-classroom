// 恢复程序：停下以后，记住片子停在哪；人按“复位”先查起因，人按“恢复”再查表选路线。只读点表里的反馈，不知道哪里真的坏了。
// mem 存在断电也不丢的地方，控制器重启以后靠它。cfg 是几种写法（恢复.json 的 progs）
export function makeRecover(P, B, cfg = {}, mem = { rk: 'load', where: null, m: null, last: null, alm: null, log: [] }) {
  const MED = (rk) => (/^(sc1|rinse1)/.test(rk) ? 'sc1' : /^(dhf|rinse2)/.test(rk) ? 'dhf' : /^(ipa|dry1)/.test(rk) ? 'ipa' : 'dry'), place = (rk) => Object.keys(B.places).find((k) => B.places[k].rk.includes(rk)); let armed = false, lost = false;
  return {
    mem, get armed() { return armed; },
    // 平时每次扫描都记：做到哪一步、最后一次有液体是几点
    note(I, st, now) {
      const a = Object.keys(st.alm); if (!mem.where) { mem.rk = st.rk; if (a.length) { mem.where = st.rk; mem.alm = a[0]; } } mem.m = MED(st.rk);
      if (a.includes('ALM-023') || a.includes('ALM-024')) lost = mem.lost = true; if (I.F_SC1 > 0 || I.F_DHF > 0 || I.F_WTR > 0 || I.F_IPA > 0) mem.last = now;
    },
    // 按复位：返回还没好的那几样；空的才算数
    reset(I) { const no = Object.keys(B.cond).filter((k) => (k === 'P_EXH' ? I.P_EXH < P['lim.exhPa'].v : !I[k])); armed = !no.length || !!cfg.blind; return no; },
    // 该走哪条路线：停在哪 × 片子还湿不湿
    plan(now) {
      const w = cfg.mem === 0 ? 'blank' : lost || mem.lost ? 'lost' : place(mem.where || mem.rk), dry = mem.last === null ? 0 : now - mem.last, col = dry > P['back.wet'].v ? 'dry' : 'wet';
      let way = B.table[w][col], m = mem.m === 'dry' ? 'ipa' : mem.m; if (cfg.same && /sc1|rinse1|dhf|rinse2/.test(w)) { way = 'on'; m = 'sc1'; } return { w, dry, col, way, m };
    },
    done(p, now) { armed = false; mem.log.push({ where: mem.where || mem.rk, w: p.w, dry: p.dry, way: p.way, now }); mem.where = null; mem.lost = lost = false; },
  };
}
