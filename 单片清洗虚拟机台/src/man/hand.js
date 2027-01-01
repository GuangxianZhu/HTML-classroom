// 手动操作台：人按哪颗按钮，就想动哪个输出。报警、供液罐、异常应对、联锁，用的都是自动程序那一份，这里没有第二套规矩。
// 和自动不同的只有三处：被联锁挡住的命令当场作废；异常一律全停；没人动就自己关。
// cfg：几种写错的写法。keep 挡住的命令挂着不作废，idle 0 没人动也不关，rst 0 停下以后不用复位
import { LQ, makeWatch } from '../control/watch.js';
export const NOZ = { Y_SC1: 'sc1', Y_DHF: 'dhf', Y_WTR: 'water', Y_IPA: 'ipa' };
export function makeHand(P, set, G, O0, cfg = {}) {
  const v = (k) => P[k].v, dt = v('scan'), O = { ...O0 }, W = makeWatch(P, O), alm = {}, log = [], sb = {}, q = []; let t = -dt, step = 'hand', idle = 0, homing = null, chem = 'sc1';
  const say = (text, x = {}) => log.push({ t, text, ...x }), raise = (id, a) => { if (!(id in alm)) { alm[id] = t; log.push({ t, alm: id, from: a }); } };
  const shut = (y) => { const l = LQ[NOZ[y]]; if (!O[y]) return; O[y] = 0; O[l.a] = 0; O[l.sb] = 1; sb[l.sb] = 0; }, still = () => { O.A_RPM = 0; };
  const quiet = () => { for (const y in NOZ) shut(y); O.Y_DV = O.Y_DA = O.Y_BSW = O.Y_N2 = 0; still(); };
  const put = (y, x) => { if (y in NOZ) { if (x) { const l = LQ[NOZ[y]]; O[l.sb] = 0; O[y] = 1; O[l.a] = set.flow[NOZ[y]]; W.open[NOZ[y]] = 0; W.seen[NOZ[y]] = false; } else shut(y); } else if (y === 'A_RPM') { O.A_RPM = x; if (x) O.Y_SRV = 1; } else O[y] = x; if (y === 'Y_BSW' && x) O.Y_BSN = 0; };
  // 回原位：一颗一颗替人按，过的还是同一张联锁表，挡住了就等下一拍
  const HOMES = [['Y_SC1', 0], ['Y_DHF', 0], ['Y_IPA', 0], ['Y_WTR', 0], ['Y_BSW', 0], ['Y_N2', 0], ['Y_DV', 0], ['Y_DA', 0], ['A_RPM', 0], ['Y_RO', 0], ['Y_RW', 0], ['Y_RA', 0], ['Y_RB', 0], ['Y_A1', 0], ['Y_A2', 0], ['Y_EB', 1], ['Y_EA', 0], ['Y_EO', 0], ['Y_UCL', 1]];
  const atHome = (I) => I.X_ZERO && ['RB', 'RA', 'RW', 'RO'].every((k) => I[`X_${k}_DN`]) && I.X_A1_OUT && I.X_A2_OUT && I.X_EB_OP && I.X_EA_CL && I.X_EO_CL && I.X_UCL;
  const phase = () => (O.Y_SC1 || O.Y_DHF ? 'main' : O.Y_IPA ? 'ipa' : O.Y_WTR || O.Y_BSW ? 'wait' : O.A_RPM ? 'dry1' : 'place');
  return {
    O, log, atHome, press(y, x) { q.push([y, x]); idle = 0; homing = null; }, home() { homing = 0; idle = 0; say('回原位：一件一件自己动', { who: '人' }); },
    stop(text = '按停止：液体全关，主轴停') { quiet(); homing = null; q.length = 0; say(text, { who: '人' }); },
    // 复位：还有没好的就不接受
    reset(I, no) { if (no.length) return false; for (const k in alm) delete alm[k]; G.clear(); for (const k in W.tm) W.tm[k] = 0; step = 'hand'; idle = 0; quiet(); say('复位：解锁，什么都不动', { who: '人' }); return true; },
    scan(I) {
      t += dt; idle += dt; W.scan(I, raise); const was = { ...(G.out() || O) }, asked = []; let why = null;
      for (const k in sb) if (O[k]) { sb[k] += dt; if (sb[k] >= v('suck.time') - 1e-9) O[k] = 0; }
      for (const { e, act } of G.scan(I, O, W, step === 'safe' ? 'safe' : phase(), raise)) if (act !== 'go' && act !== 'na' && step !== 'safe') { quiet(); homing = null; q.length = 0; step = cfg.rst === 0 ? 'hand' : 'safe'; say('异常：液体全关，主轴停，环不动，等人复位', { bad: 1 }); }
      if (cfg.idle !== 0 && idle >= v('man.idle') && (Object.keys(NOZ).some((y) => O[y]) || O.Y_BSW || O.A_RPM)) { quiet(); say(`${v('man.idle')} 秒没人动：液体自己关，主轴停`, { bad: 1 }); }
      for (const [y, x] of q.splice(0)) {
        const open = (y in NOZ || /^Y_(BSW|DV|DA|N2)$/.test(y) || y === 'A_RPM') ? !!x : true;                // 关液体、停转，任何时候都可以
        if (step === 'safe' && open) { say(null, { y, x, no: ['RST'] }); why = { y, x, ids: [], no: ['RST'] }; continue; }
        if (x && /^Y_(SC1|DHF|IPA)$/.test(y) && Object.keys(alm).length) { say(null, { y, x, no: ['ALM'] }); why = { y, x, ids: [], no: ['ALM'] }; continue; }
        // 先问联锁，再动手。不然挡住的命令会牵动别的：想开水，会把正在回收的阀先赶去排废
        if (!cfg.keep) { const L = G.why({ ...O, [y]: x }, I, was, y); if (L.no.length) { why = { y, x, ...L }; say(null, { y, x, ids: L.ids, no: L.no }); continue; } }
        put(y, x); asked.push([y, x]);
      }
      if (homing !== null && step !== 'safe') { for (const [y, x] of HOMES) if (O[y] !== x) { if (G.why({ ...O, [y]: x }, I, was, y).no.length) { if (/R[BAWO]|UCL/.test(y)) break; continue; } put(y, x); asked.push([y, x, 1]); if (y[0] === 'Y' && /R[BAWO]|UCL/.test(y)) break; } if (atHome(I)) { homing = null; O.Y_SRV = 0; say('回到原位了'); } }
      if (O.Y_SC1) chem = 'sc1'; if (O.Y_DHF) chem = 'dhf';
      const want = { ...O }, o = G.filter(O, I, raise);
      // 被挡住的：查出是哪几条、差什么，命令当场作废
      for (const k in O) if (o[k] !== O[k] && !(cfg.keep && asked.length === 0)) {
        const mine = asked.find((a) => a[0] === k), L = G.why(want, I, was, k); if (mine && !mine[2]) { why = { y: k, x: mine[1], ...L }; say(null, { y: k, x: mine[1], ids: L.ids, no: L.no }); } else if (!mine) say(null, { y: k, drop: 1, ids: L.ids, no: L.no });
        if (cfg.keep) continue; if (k in NOZ) { if (was[k]) shut(k); else { O[k] = 0; O[LQ[NOZ[k]].a] = 0; } o[LQ[NOZ[k]].sb] = O[LQ[NOZ[k]].sb]; o[LQ[NOZ[k]].a] = 0; } else O[k] = o[k];
      }
      for (const [y, x, a] of asked) if (!a && o[y] === x && was[y] !== x) say(null, { y, x, did: 1 });
      this.why = why; return o;
    },
    save: () => [O, alm, sb, W.save(), [t, step, idle, chem]], load(k) { [O, alm, sb].forEach((o, i) => { for (const x in o) delete o[x]; Object.assign(o, k[i]); }); W.load(k[3]); [t, step, idle, chem] = k[4]; },   // 按钮矩阵用的存档
    why: null, get step() { return step; }, get homing() { return homing !== null; }, alm, get left() { return v('man.idle') - idle; },
    status: () => ({ step, rk: 'hand', chem, prep: false, moved: false, ts: 0, tr: 0, alm: { ...alm } }),
  };
}
