// 联锁和应对，照着 应对.json 执行，这里不写死任何一条。只读点表里的反馈。
// 事件：异常信号持续够久 → 报警 → 按“现在是哪个阶段”查表，告诉控制程序该做什么（全停 / 换成水 / 走完再停）。
// 联锁：控制程序想动一个输出，先查条件；条件不够，这条命令就送不出去，和程序写得对不对无关。
const BOTH = [['X_DV_REC', 'X_DV_WST'], ['X_DA_REC', 'X_DA_WST'], ['X_RB_UP', 'X_RB_DN'], ['X_RA_UP', 'X_RA_DN'], ['X_RW_UP', 'X_RW_DN'], ['X_RO_UP', 'X_RO_DN'], ['X_A1_IN', 'X_A1_OUT'], ['X_A2_IN', 'X_A2_OUT'], ['X_EB_OP', 'X_EB_CL'], ['X_EA_OP', 'X_EA_CL'], ['X_EO_OP', 'X_EO_CL']];
export const PHASE = { place: 'load', clamp: 'load', ready: 'load', chem: 'chem', chead: 'chem', main: 'chem', tail: 'chem', hold: 'chem', reroute: 'chem', water: 'water', head: 'water', ring1: 'water', ring2: 'water', rinse: 'water', prep: 'water', wait: 'water', ipaopen: 'ipa', ipa: 'ipa', dry1: 'spin', dry2: 'spin', stop: 'spin', down: 'out', release: 'out', done: 'out', safe: 'safe', check: 'water', rewet: 'water' };
// 一个条件满足了没有。A|B 是有一个就行
export function condOk(P, c, I, O) {
  if (c.includes('|')) return c.split('|').some((k) => condOk(P, k, I, O));
  if (c === 'NOT_REC') return !I.X_RB_DN ? !!I.X_DV_WST && !I.X_DV_REC : !I.X_RA_DN ? !!I.X_DA_WST && !I.X_DA_REC : true;   // 最里面那道没降到底的环，它下面的阀要在排废
  if (c === 'NO_WATER') return !(I.F_WTR > 0) && !O.Y_WTR && !O.Y_BSW; if (c === 'NO_CHEM') return !(I.F_SC1 > 0 || I.F_DHF > 0 || O.Y_SC1 || O.Y_DHF);
  if (c === 'P_EXH') return I.P_EXH >= P['lim.exhPa'].v; if (c === 'L_TK1') return I.L_TK1 >= P['tank.low'].v; if (c === 'T_TK1') return I.T_TK1 <= P['tank.over'].v; return !!I[c];
}
export function makeGuard(P, S, on = true) {
  const v = (k) => P[k].v, dt = v('scan'), ge = (a, b) => a >= b - 1e-9, tm = {}, fired = {}, blk = {}, log = []; let out = null, t = -dt;
  const sees = (e, I, O, W) => {
    if (e.see[0] === '!') return !I[e.see.slice(1)]; if (e.see === 'P_EXH<') return I.P_EXH < v('lim.exhPa'); if (e.see === 'TWIN') return BOTH.some(([a, b]) => I[a] && I[b]); if (e.see === 'HOT') return I.T_TK1 > v('tank.over');
    if (e.see === 'LOST_C') return ['sc1', 'dhf', 'ipa'].some((m) => W.seen[m] && !(I[W.LQ[m].f] > 0)); return W.seen.water && !(I.F_WTR > 0);
  };
  return {
    save: () => [tm, fired, blk, log, [out, t]], load(k) { [tm, fired, blk, log].forEach((o, i) => Object.assign(o, k[i])); [out, t] = k.at(-1); },
    log, fired, clear() { for (const o of [tm, fired, blk]) for (const k in o) delete o[k]; },
    // 返回这一次扫描要做的事：[{ e, act }]，重的在前
    scan(I, O, W, step, raise) {
      t += dt; const ph = PHASE[step], todo = []; if (ph === 'safe') { for (const e of S.events) if (e.act.chem === 'cut' && e.see[0] === '!' && !/X_CLP|X_WAF/.test(e.see) && sees(e, I, O, W)) raise(e.alm, e.see.replace('!', '')); return todo; }
      for (const e of S.events) {
        const act = e.act[ph]; if (act === 'na' || (e.see === '!X_CLP' && !O.A_RPM)) { tm[e.id] = 0; continue; }
        tm[e.id] = sees(e, I, O, W) ? (tm[e.id] || 0) + dt : 0; if (!tm[e.id] || !(e.t === null || (e.fast && O[e.fast]) || ge(tm[e.id], v(e.t)))) continue;
        raise(e.alm, e.see.replace(/[!<]/g, '')); if (fired[e.id] !== ph) { fired[e.id] = ph; todo.push({ e, act }); }
      }
      return todo.sort((a, b) => (b.act === 'cut') - (a.act === 'cut'));
    },
    // 命令出门之前过一遍联锁
    filter(want, I, raise) {
      const o = { ...want }; out ||= { ...want }; if (!on) { out = o; return o; }
      for (const k of S.ilk) {
        const w = k.y[0] === 'A' ? +(want[k.y] > 0) : want[k.y], was = k.y[0] === 'A' ? +(out[k.y] > 0) : out[k.y]; let stop = false;
        if (w === k.v && (k.kind === 'hold' || was !== k.v)) { stop = !k.need.every((c) => condOk(P, c, I, want)); if (stop) o[k.y] = k.y[0] === 'A' ? 0 : 1 - k.v; }
        if (stop && !blk[k.id]) log.push({ t, id: k.id, y: k.y }); blk[k.id] = stop ? (blk[k.id] || 0) + dt : 0; if (stop && ge(blk[k.id], v('lim.ilk'))) raise('ALM-027', k.y);
      }
      out = o; return o;
    },
  };
}
