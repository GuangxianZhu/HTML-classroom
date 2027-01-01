// 联锁和应对，照着 应对.json 执行，这里不写死任何一条。只读点表里的反馈。
// 事件：异常信号持续够久 → 报警 → 按“现在是哪个阶段”查表，告诉控制程序该做什么（全停 / 换成水 / 走完再停）。
// 联锁：控制程序想动一个输出，先查条件；条件不够，这条命令就送不出去，和程序写得对不对无关。
const BOTH = [['X_DV_REC', 'X_DV_WST'], ['X_DA_REC', 'X_DA_WST'], ['X_RB_UP', 'X_RB_DN'], ['X_RA_UP', 'X_RA_DN'], ['X_RW_UP', 'X_RW_DN'], ['X_RO_UP', 'X_RO_DN'], ['X_A1_IN', 'X_A1_OUT'], ['X_A2_IN', 'X_A2_OUT'], ['X_EB_OP', 'X_EB_CL'], ['X_EA_OP', 'X_EA_CL'], ['X_EO_OP', 'X_EO_CL']];
export const PHASE = { place: 'load', clamp: 'load', ready: 'load', chem: 'chem', chead: 'chem', main: 'chem', tail: 'chem', hold: 'chem', reroute: 'chem', water: 'water', head: 'water', ring1: 'water', ring2: 'water', rinse: 'water', prep: 'water', wait: 'water', ipaopen: 'ipa', ipa: 'ipa', dry1: 'spin', dry2: 'spin', stop: 'spin', down: 'out', release: 'out', done: 'out', safe: 'safe', check: 'water', rewet: 'water' };
// 联锁要记住的几样（片上碰过什么、冲了多久），每一拍挂在输入的 mem 上。没有人装联锁的时候当作什么都没有
const NOMEM = { wet: 0, used: 0, res: { sc1: 0, dhf: 0, ipa: 0 }, lend: { sc1: 0, dhf: 0 }, rin: 0, ab: { sc1: 1e3, dhf: 1e3 }, fr: { sc1: 0, dhf: 0 }, spin: 0 }, HOME = { sc1: 'base', dhf: 'acid', ipa: 'org' }, LEND = { sc1: 'acid', dhf: 'base' }, GAPS = [['base', 'RB'], ['acid', 'RA'], ['water', 'RW'], ['org', 'RO']], LIQS = [['sc1', 'SC1'], ['dhf', 'DHF'], ['water', 'WTR'], ['ipa', 'IPA']];
const flows = (I, O, y) => I['F_' + y] > 0 || !!O['Y_' + y], sealed = (I, k) => !!I[k + '_WST'] && !I[k + '_REC'];
// 液体要是被 g 这道环接住，走的路对不对：片上剩的、马上要喷的，都得认这道环；下面的阀要在排废，除非正在回收纯的药液
function pathOk(P, g, I, O) {
  const q = I.mem || NOMEM, on = LIQS.filter(([, y]) => flows(I, O, y)).map(([m]) => m), chem = ['sc1', 'dhf', 'ipa'].filter((m) => q.res[m] || on.includes(m)), any = q.wet || on.length || O.Y_BSW; if (!any) return true; if (g === 'down' || g === 'mv') return false;
  if (!chem.every((m) => HOME[m] === g || (q.lend[m] && LEND[m] === g))) return false; const m = g === 'base' ? 'sc1' : g === 'acid' ? 'dhf' : null; if (!m || sealed(I, m === 'sc1' ? 'X_DV' : 'X_DA')) return true;
  return q.fr[m] >= P['ilk.head'].v - 1e-9 && on.length === 1 && on[0] === m && !O.Y_BSW;
}
// 一个条件满足了没有。A|B 是有一个就行
export function condOk(P, c, I, O) {
  if (c.includes('|')) return c.split('|').some((k) => condOk(P, k, I, O));
  if (c === 'NOT_REC') return !I.X_RB_DN ? !!I.X_DV_WST && !I.X_DV_REC : !I.X_RA_DN ? !!I.X_DA_WST && !I.X_DA_REC : true;   // 最里面那道没降到底的环，它下面的阀要在排废
  if (c === 'NO_WATER') return !(I.F_WTR > 0) && !O.Y_WTR && !O.Y_BSW; if (c === 'NO_CHEM') return !(I.F_SC1 > 0 || I.F_DHF > 0 || O.Y_SC1 || O.Y_DHF);
  const q = I.mem || NOMEM, off = (...y) => !y.some((k) => flows(I, O, k));
  if (c === 'PATH') return pathOk(P, GAPS.reduce((g, [n, k]) => g || (I[`X_${k}_DN`] && !I[`X_${k}_UP`] ? null : I[`X_${k}_UP`] ? n : 'mv'), null) || 'down', I, O);
  if (c === 'ROUTE') return (I.X_ZERO && off('SC1', 'DHF', 'WTR', 'IPA') && !O.Y_BSW) || pathOk(P, (GAPS.find(([, k]) => O['Y_' + k]) || ['down'])[0], I, O);
  if (c === 'TURN') return O.A_RPM > 0; if (c === 'PURE_S') return q.fr.sc1 >= P['ilk.head'].v - 1e-9; if (c === 'PURE_D') return q.fr.dhf >= P['ilk.head'].v - 1e-9; if (c === 'FAR_S') return q.ab.sc1 >= P['lim.acidbase'].v - 1e-9; if (c === 'FAR_D') return q.ab.dhf >= P['lim.acidbase'].v - 1e-9;
  if (c === 'AIR_B') return off('DHF', 'IPA'); if (c === 'AIR_A') return off('SC1', 'IPA'); if (c === 'AIR_O') return off('SC1', 'DHF'); if (c === 'NO_A2') return off('WTR', 'IPA');
  if (c === 'P_EXH') return I.P_EXH >= P['lim.exhPa'].v; if (c === 'L_TK1') return I.L_TK1 >= P['tank.low'].v; if (c === 'T_TK1') return I.T_TK1 <= P['tank.over'].v; return !!I[c];
}
export function makeGuard(P, S, on = true) {
  const v = (k) => P[k].v, dt = v('scan'), ge = (a, b) => a >= b - 1e-9, tm = {}, fired = {}, blk = {}, log = [], mem = structuredClone(NOMEM); let out = null, t = -dt;
  const sees = (e, I, O, W) => {
    if (e.see[0] === '!') return !I[e.see.slice(1)]; if (e.see === 'P_EXH<') return I.P_EXH < v('lim.exhPa'); if (e.see === 'TWIN') return BOTH.some(([a, b]) => I[a] && I[b]); if (e.see === 'HOT') return I.T_TK1 > v('tank.over');
    if (e.see === 'LOST_C') return ['sc1', 'dhf', 'ipa'].some((m) => W.seen[m] && !(I[W.LQ[m].f] > 0)); return W.seen.water && !(I.F_WTR > 0);
  };
  const copy = () => ({ ...mem, res: { ...mem.res }, lend: { ...mem.lend }, ab: { ...mem.ab }, fr: { ...mem.fr } }), wipe = () => { const z = structuredClone(NOMEM); for (const k in z) mem[k] = z[k]; };
  // 只从点表里的反馈推：喷过什么、清水冲了几秒、药液纯不纯。片子取走才忘掉
  const remember = (I, O) => {
    const F = (y) => I['F_' + y] > 0, chem = F('SC1') || F('DHF') || F('IPA'), q = mem; if (!I.X_WAF && I.X_UCL && I.X_ZERO) { wipe(); return; }
    if (chem || F('WTR') || O.Y_BSW) { q.wet = q.used = 1; q.spin = 0; } else if (I.N_RPM >= v('lim.dry2') * .95) { q.spin += dt; if (ge(q.spin, v('ilk.dry'))) { q.wet = 0; q.res.ipa = 0; } }
    for (const [m, y] of LIQS) if (m !== 'water' && F(y)) { q.res[m] = 1; q.rin = 0; if (m in q.ab) q.ab[m] = 0; }
    if (F('WTR') && !chem) { q.rin += dt; for (const m in q.ab) if (q.ab[m] < 1e3) q.ab[m] += dt; if (ge(q.rin, v('ilk.rinse'))) for (const o of [q.res, q.lend]) for (const m in o) o[m] = 0; }
    for (const [m, y, o] of [['sc1', 'SC1', 'DHF'], ['dhf', 'DHF', 'SC1']]) q.fr[m] = F(y) && !F(o) && !F('WTR') && !F('IPA') && !O.Y_BSW ? q.fr[m] + dt : 0;
    if (q.res.sc1 && !O.Y_RB && !O.Y_DV && !sealed(I, 'X_DV')) q.lend.sc1 = 1; if (q.res.dhf && O.Y_RB && !O.Y_DA && !sealed(I, 'X_DA')) q.lend.dhf = 1;   // 阀卡住了，才许借别人的环
  };
  return {
    mem, out: () => out, wipe, save: () => [tm, fired, blk, log, mem, [out, t]], load(k) { [tm, fired, blk, log, mem].forEach((o, i) => Object.assign(o, k[i])); [out, t] = k.at(-1); },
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
    // 手动台用：y 这个输出是被哪几条挡住的，各差什么
    why(want, I, was, y) { I.mem ||= copy(); const K = S.ilk.filter((k) => k.y === y).map((k) => { const w = y[0] === 'A' ? +(want[y] > 0) : want[y], b = y[0] === 'A' ? +(was[y] > 0) : was[y]; return [k.id, (k.v === 2 ? w !== b : w === k.v && (k.kind === 'hold' || b !== k.v)) ? k.need.filter((c) => !condOk(P, c, I, want)) : []]; }).filter((k) => k[1].length); return { ids: K.map((k) => k[0]), no: [...new Set(K.flatMap((k) => k[1]))] }; },
    // 命令出门之前过一遍联锁
    filter(want, I, raise) {
      const o = { ...want }; out ||= { ...want }; remember(I, want); I.mem = copy(); if (!on) { out = o; return o; }
      for (const k of S.ilk) {
        const w = k.y[0] === 'A' ? +(want[k.y] > 0) : want[k.y], was = k.y[0] === 'A' ? +(out[k.y] > 0) : out[k.y]; let stop = false;
        if (k.v === 2 ? w !== was : w === k.v && (k.kind === 'hold' || was !== k.v)) { stop = !k.need.every((c) => condOk(P, c, I, want)); if (stop) o[k.y] = k.v === 2 ? out[k.y] : k.y[0] === 'A' ? 0 : 1 - k.v; }   // v 是 2：往哪边动都要查
        if (stop && !blk[k.id]) log.push({ t, id: k.id, y: k.y }); blk[k.id] = stop ? (blk[k.id] || 0) + dt : 0; if (stop && ge(blk[k.id], v('lim.ilk'))) raise('ALM-027', k.y);
      }
      out = o; return o;
    },
  };
}
