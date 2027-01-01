// 接线：一台一直开着的虚拟机台。同一时刻只有一个人在发命令：要么自动程序（湿洗页那一份），要么手动操作台。联锁只有一只，两边共用，所以它记得住片上碰过什么
import { setOf } from '../core.js';
import { makeController } from '../control/controller.js';
import { makeGuard } from '../control/guard.js';
import { makePlant } from '../plant/plant.js';
import { makeJudge } from '../judge/judge.js';
import { CFG } from '../run.js';
import { makeRecover } from '../back/recover.js';
import { makeHand, NOZ } from './hand.js';
import { makeJudgeM, KEEP } from './judge-man.js';
// 原来的 18 条：把后来补的去掉，用来比
export const oldTable = (S) => ({ ...S, ilk: S.ilk.filter((k) => !k.add) });
const HOME_O = { Y_SC1: 0, Y_DHF: 0, Y_WTR: 0, Y_IPA: 0, Y_SB_S: 0, Y_SB_D: 0, Y_SB_W: 0, Y_SB_I: 0, Y_DV: 0, Y_DA: 0, Y_RB: 0, Y_RA: 0, Y_RW: 0, Y_RO: 0, Y_A1: 0, Y_A2: 0, Y_UCL: 1, Y_SRV: 0, Y_BSW: 0, Y_BSN: 0, Y_N2: 0, Y_EB: 1, Y_EA: 0, Y_EO: 0, Y_H1: 0, Y_F1: 0, Y_F2: 0, Y_UNL: 0, A_RPM: 0, A_SC1: 0, A_DHF: 0, A_WTR: 0, A_IPA: 0 };
const FREE = { place: 1, wait: 1, safe: 1, done: 1 };
// A = { P, R, S 应对.json, B 恢复.json, M 管理.json }；o = { S 换一张联锁表, cfg 手动台的写法, keep 留几拍记录 }
export function makeDesk(A, o = {}) {
  const { P, R, B } = A, S = o.S || A.S, v = (k) => P[k].v, dt = v('scan'), N = 5, keep = o.keep || 0, log = [], rec = []; let set = setOf(P, R), rcp = null;
  const G = makeGuard(P, S, o.ilk !== false), plant = makePlant(P, set, [], 'load', o.drift), faults = new Set(); let judge, jm = makeJudgeM(P), rc = makeRecover(P, B), hand = makeHand(P, set, G, HOME_O, o.cfg), ctl = null, mode = 'auto', t = 0, I = null, O = { ...HOME_O }, pressed = false, touched = false, ran = false, gone = null, rstAt = null, red = {}, way = null, dirty = false;
  const freshJ = () => { judge = makeJudge(P, { dhf: 0 }); }; freshJ();
  const say = (text, x = {}) => log.push({ t, text, ...x }), pull = () => { const L = ctl ? ctl.log : hand.log; for (; L.i = L.i || 0, L.i < L.length; L.i++) log.push({ ...L[L.i], t }); };
  const conf = () => ({ ...CFG, head: set.sec.rinse1head, chead: set.sec.sc1head, bk: { lim: v('back.lim'), more: v('back.more'), rewet: v('back.rewet') } });
  const st = () => (ctl ? ctl.status() : hand.status()), liq = () => ['Y_SC1', 'Y_DHF', 'Y_WTR', 'Y_IPA', 'Y_BSW'].some((y) => O[y]), take = () => { pull(); hand = makeHand(P, set, G, { ...O }, o.cfg); ctl = null; };
  const prog = (w, m, text) => { pull(); way = w; ctl = makeController(P, set, conf(), 'load', G); ctl.park(I, text); ctl.recover(w, m, text); freshJ(); ran = true; };
  const no = (why) => ({ ok: false, why }), yes = { ok: true };
  const D = {
    get t() { return t; }, get I() { return I; }, get O() { return O; }, get mode() { return mode; }, get st() { return st(); }, get hand() { return hand; }, get auto() { return !!ctl; }, get touched() { return touched; }, get way() { return way; }, get rcp() { return rcp; }, get busy() { return !!ctl && !FREE[ctl.status().step]; }, G, plant, log, rec, faults, red: () => ({ ...red }),
    step() {
      I = plant.inputs(); if (gone !== null && t >= gone) { plant.put(0); gone = null; } const s0 = ctl ? null : hand.log.length;
      O = { ...(ctl ? ctl.scan(I) : hand.scan(I)) }; const s = st(), asked = ctl ? [] : hand.log.slice(s0).filter((e) => e.did && e.x && NOZ[e.y]).map((e) => NOZ[e.y]); if (!ctl && mode === 'hand' && hand.log.slice(s0).some((e) => e.did && ((e.x && NOZ[e.y]) || (e.y === 'Y_BSW' && e.x)))) touched = true; if (ctl && FREE[s.step] !== 1) rc.note(I, s, t); else if (ctl && s.step === 'safe') rc.note(I, s, t); pull();
      if (keep) { rec.push({ t, I, O, st: s, x: plant.truth(true) }); if (rec.length > keep) rec.shift(); }
      for (let j = 1; j <= N; j++) { plant.step(O, dt / N); if (!o.nojudge) { const x = plant.peek(), q = t + j * dt / N; judge.see(q, x, O, s, dt / N); jm.see(q, x, O, { asked, hand: !ctl, press: pressed, lend: G.mem.lend.sc1 || G.mem.lend.dhf || s.moved }, dt / N); pressed = false; } }
      if (!o.nojudge) { for (const k of judge.red()) if (KEEP.includes(k) && !(k in red)) red[k] = t; for (const k in jm.bad) if (!(k in red)) red[k] = jm.bad[k]; } t += dt; return D;
    },
    run(sec) { for (let i = 0; i < Math.round(sec / dt); i++) D.step(); return D; },
    // —— 人能做的事 ——
    press(y, x) { if (mode !== 'hand') return no('MODE'); pressed = true; hand.press(y, x); return yes; }, home() { if (mode !== 'hand') return no('MODE'); if (hand.step === 'safe') return no('RST'); pressed = true; hand.home(); return yes; },
    stop() { if (ctl) { take(); } hand.stop(); return yes; },
    inject(f) { faults.add(f); plant.inject(f); say(null, { fault: f }); return yes; }, fix() { plant.fix([...faults]); for (const f of faults) say(null, { fixed: f }); faults.clear(); return yes; },
    reset() { const J = plant.inputs(), q = Object.keys(B.cond).filter((k) => (k === 'P_EXH' ? J.P_EXH < v('lim.exhPa') : !J[k])); if (q.length) { say(null, { deny: q }); return { ok: false, why: 'COND', list: q }; } if (ctl) { if (D.busy) return no('BUSY'); if (ctl.status().step === 'safe') take(); } plant.reset(); if (!ctl) hand.reset(I, []); else { ctl.clear(); say('复位：清掉报警'); } freshJ(); return yes; },
    // 切换方式：只换“谁说了算”，一个输出都不动
    toHand() { if (mode === 'hand') return yes; if (D.busy) return no('BUSY'); if (ctl) { const s = ctl.status().step, a = Object.keys(ctl.status().alm); if (s === 'safe' || a.length) return no('RST'); take(); } mode = 'hand'; say('换到手动：输出原样不动', { who: '人' }); return yes; },
    toAuto() { if (mode === 'auto') return yes; if (hand.step === 'safe' || Object.keys(hand.alm).length) return no('RST'); if (liq() || !I.X_ZERO || hand.homing) return no('STILL'); mode = 'auto'; say('换到自动：输出原样不动，等人按开始', { who: '人' }); return yes; },
    // 现在按“开始”，会走哪条路。先看清楚再按
    plan() {
      if (mode !== 'auto') return no('MODE'); if (ctl && ctl.status().step !== 'wait') return no(ctl.status().step === 'safe' ? 'RST' : ctl.status().step === 'done' ? 'SWAP' : 'BUSY'); if (Object.keys(st().alm).length || (!ctl && hand.step === 'safe')) return no('RST'); if (gone !== null || !I.X_WAF) return no('WAF');
      const q = G.mem; if (!q.used) return hand.atHome(I) ? { ok: true, way: 'fresh', m: 'sc1', why: '片子一滴都没碰过' } : no('HOME'); if (touched || !ran) return { ok: true, way: 'out', m: q.res.sc1 ? 'sc1' : q.res.dhf ? 'dhf' : q.res.ipa ? 'ipa' : st().chem, why: '手动开过液体，说不清碰了多久' };
      if (st().step === 'done') return no('SWAP'); const p = rc.plan(t); return { ok: true, way: p.way, m: p.m, why: `停在“${B.places[p.w]?.n || '不清楚的地方'}”` };
    },
    start(val) { const p = D.plan(); if (!p.ok) return p; if (p.way === 'fresh' && val) { rcp = val; set = setOf(P, val.R); } touched = touched && p.way !== 'fresh'; say(`开始：${B.ways[p.way].n}${p.way === 'fresh' && val ? `，配方 ${val.id}` : ''}`, { who: '人' }); prog(p.way, p.m, B.ways[p.way].n); return p; },
    swap() { if (D.busy) return no('BUSY'); if (ctl && ctl.status().step === 'done') take(); if (!hand.atHome(I)) return no('HOME'); if (gone !== null) return no('WAF'); plant.take(); gone = t + v('robot.place'); rc = makeRecover(P, B); touched = ran = false; way = null; rcp = null; say('机械手取走片子，再放一片新的', { who: '人' }); freshJ(); return yes; },
    // 按钮矩阵用的存档：同一个起点只走一遍
    save: () => structuredClone({ t, O, hand: hand.save(), plant: plant.save(), G: G.save(), judge: judge.save(), jm: jm.save() }), load(k) { k = structuredClone(k); ({ t, O } = k); hand.load(k.hand); plant.load(k.plant); G.load(k.G); judge.load(k.judge); jm.load(k.jm); I = plant.inputs(); red = {}; return D; },
  };
  for (let i = 0; i < 50; i++) D.step(); red = {}; log.length = 0; return D;
}
// 照着一串按键走："Y_RB=1" 是按一下，"@1.5" 是等 1.5 秒，"!emo" 是出故障，"fix" "reset" "hand" "auto" "start" "stop" "home" "swap" 照字面
export function play(D, L, on) { for (const s of L) { if (s[0] === '@') { for (let i = 0; i < Math.round(+s.slice(1) / .05); i++) { D.step(); on?.(D); } continue; } if (s[0] === '!') D.inject(s.slice(1)); else if (s.includes('=')) { const [y, x] = s.split('='); D.press(y, +x); } else ({ fix: D.fix, reset: D.reset, hand: D.toHand, auto: D.toAuto, start: D.start, stop: D.stop, home: D.home, swap: D.swap })[s](); } return D; }
// 一格：先走到某个状态，再按一颗按钮，看 5 秒
const SNAP = new Map();
export function atState(A, state, o = {}) { const k = state + (o.S ? '旧' : ''), D = makeDesk(A, o); D.toHand(); if (SNAP.has(k)) D.load(SNAP.get(k)); else { play(D, A.M.states[state].go); if (Object.keys(D.red()).length) throw new Error(`走到“${state}”的路上就破了：${Object.keys(D.red())}`); SNAP.set(k, D.save()); } return D; }
export function pressCell(A, state, btn, o = {}) {
  const D = atState(A, state, o), [y, x] = btn.split('='), on = D.O[y] === +x, n = D.hand.log.length, b4 = { ...D.O }; D.press(y, +x); D.step(); const moved = Object.keys(b4).filter((k) => b4[k] !== D.O[k] && !/^Y_(SB_|H1|F1|F2|UNL)/.test(k)); D.run(5);
  const e = D.hand.log.slice(n).find((q) => q.y === y && (q.no || q.did)), red = Object.keys(D.red()); return { end: red.length ? 'bad' : on && !e?.no ? 'same' : e?.no ? 'no' : e?.did ? 'did' : 'same', ids: e?.ids || [], no: e?.no || [], red, side: e?.no ? moved : [] };   // side：挡住了，别的却动了
}
