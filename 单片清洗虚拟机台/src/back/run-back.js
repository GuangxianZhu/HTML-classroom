// 接线：湿洗腔跑到一半停下 → 人处理起因 → 按复位 → 按恢复 → 接着跑到底。控制程序、联锁、虚拟设备、裁判都是湿洗页那一份
import { setOf } from '../core.js';
import { makeController } from '../control/controller.js';
import { makeGuard } from '../control/guard.js';
import { makePlant } from '../plant/plant.js';
import { makeJudge } from '../judge/judge.js';
import { CFG, viewOf } from '../run.js';
import { makeRecover } from './recover.js';
import { makeGear, crossCheck } from './gear.js';
import { makeJudgeB } from './judge-back.js';
const conf = (P, set) => ({ ...CFG, head: set.sec.rinse1head, chead: set.sec.sc1head, bk: { lim: P['back.lim'].v, more: P['back.more'].v, rewet: P['back.rewet'].v } }), nomOf = (P, s) => ({ dhf: s.dhfhead + s.dhf + s.dhftail + P['noz.on'].v });
// A = { P 湿洗参数 + 恢复参数, R, S 应对.json, B 恢复.json }；o = { f 起因, c 停在哪一列, at, wait 停下多久才处理好, prog 写法, nofix, way 人改选的路线 }
// 故障矩阵用的存档：坏之前那一段，同一列都一样。第一次记下在第几拍坏，第二次存档，之后直接从那里接着跑
const SNAP = new Map(); let snapOf = null;
export function runBack(A, o, lite = false) {
  const { P, R, S, B } = A, v = (k) => P[k].v, dt = v('scan'), N = 5, set = setOf(P, R), pg = B.progs[o.prog || 'std'].set, col = S.cols.find((c) => c.k === o.c), at = o.at ?? col.at, cfg = conf(P, set), mk = () => { const G = makeGuard(P, S), c = makeController(P, set, cfg, 'load', G); return { c, G }; };
  let { c: ctl } = mk(), judge = makeJudge(P, nomOf(P, set.sec)); const plant = makePlant(P, set, [], 'load'), gear = makeGear(P, plant, pg.wd !== 0), jb = makeJudgeB(P), rec = [], log = [], red = new Set(); let old = [];
  let rc = makeRecover(P, B, pg), hit = null, tin = null, hang = false, stopped = null, skip = 0, fixed = false, rst = null, go = null, plan = null, no = [], O = null, hb = 0, end = null, z = null, tail = 0, blind = false, dead = null, first = null, left = null;
  const say = (t, text, x = {}) => log.push({ t, text, ...x }), done = () => z.st.step === 'done';
  if (snapOf !== A) { SNAP.clear(); snapOf = A; } const key = JSON.stringify([o.c, at, pg]), sn = lite ? SNAP.get(key) : null;
  let k = 0; if (sn?.save) { const q = structuredClone(sn.save); plant.load(q.plant); ctl.load(q.ctl); judge.load(q.judge); jb.load(q.jb); rc = makeRecover(P, B, pg, q.mem); ({ k, hb, tin, O } = q); }
  for (; k < 9000; k++) {
    if (sn && !sn.save && k === sn.k) sn.save = structuredClone({ k, hb, tin, O, plant: plant.save(), ctl: ctl.save(), judge: judge.save(), jb: jb.save(), mem: rc.mem });
    const t = k * dt, now = t + skip, I = plant.inputs(); I.X_SAF = !plant.peek().cut; I.X_RST = rst !== null && t - rst < .3; I.X_GO = go !== null && t - go < .3;
    if (!hang) { O = lite ? ctl.scan(I) : { ...ctl.scan(I) }; hb = 1 - hb; } const st = ctl.status(); if (!hang && stopped === null && !blind) rc.note(I, st, now); z = { t, st };
    if (!lite) rec.push({ t, now, I, O: { ...O, Y_HB: hb }, st: hang ? { ...st, alm: { ...st.alm } } : st, x: plant.truth(true), hang });
    // 在哪一步弄坏
    if (hit === null) { const q = st.prep ? (st.chem === 'sc1' ? 'prep1' : 'prep2') : st.rk; let on = false; if (q === col.rk) { tin ??= t; on = t - tin >= at - 1e-9; } else on = tin !== null; if (on) { hit = t; if (lite && !sn) SNAP.set(key, { k }); say(t, B.faults[o.f].n, { bad: 1 }); if (o.f === 'hang') hang = true; else plant.inject(o.f); } }
    // 没有看门狗，要等人发现画面不动了，去按急停
    if (hang && pg.wd === 0 && t - hit >= o.wait - 1e-9 && dead === null) { dead = t; plant.inject('emo'); say(t, '有人发现画面不动了，按急停', { who: '人' }); }
    const px = plant.peek(), al = Object.keys(st.alm).length, still = px.rpm < 1 && !Object.values(px.flow).some((q) => q > 0);
    if (hit !== null && stopped === null && !(hang && pg.wd === 0 && dead === null)) { if (hang ? still && t - hit > 1 : (st.step === 'safe' && st.ts > 2 && still) || (st.step === 'wait' && st.ts > 4) || (al && st.ts > v('rescue.max') + 5)) { stopped = t; left = px.vol; say(t, still ? '停下来了，等人' : '停在水洗，水一直流着，等人', { stop: 1 }); } else if (done() && st.ts > 1) { end = 'ok'; break; } }
    // 停着的那段时间，一秒一大步跳过去：没有液体流动，只有片上那层慢慢变少
    if (stopped === t) { const n = Math.max(0, Math.round(o.wait - (t - hit))); if (still) { const Q = { ...O, Y_H1: 0, Y_F1: 0, Y_F2: 0 }; for (let i = 0; i < n; i++) { plant.step(Q, 1); const x = plant.peek(); if (first === null && x.vol < 1e-3) first = now + i + 1 - hit; jb.see(t, x, { stopped: true, go: false, spin: /dry2|unload|load/.test(st.rk), hang }, 1); } } skip += n; if (n) say(t + dt, `就这样过了 ${n} 秒`, { gap: n }); }
    if (first === null && hit !== null && px.vol < 1e-3 && !plan && !(blind && rst !== null)) first = now - hit;
    // 处理起因；死机的，重启
    if (stopped !== null && !fixed && t >= stopped + 1) { fixed = true; if (!o.nofix) { plant.fix([o.f, 'emo']); say(t, B.faults[o.f].fix, { who: '人' }); } if (hang) { hang = false; const mem = structuredClone(rc.mem); old = ctl.log; ({ c: ctl } = mk()); rc = pg.mem === 0 ? makeRecover(P, B, pg) : makeRecover(P, B, pg, mem); gear.clear(); if (pg.boot) { blind = true; ctl.park(plant.inputs(), '重启好了'); } else { ctl.park(plant.inputs(), '重启好了：照着现在的位置接手，先停着'); say(t, pg.mem === 0 ? '不记得片子做到哪' : `读出记忆：做到“${R.steps.find((s) => s.key === mem.rk).name}”`); } old = old.map((e) => ({ ...e })); } }
    if (fixed && rst === null && t >= stopped + 2) {
      rst = t; no = rc.reset(plant.inputs()); say(t, '按复位', { who: '人' }); if (no.length) say(t, '不接受：' + no.map((q) => B.cond[q]).join('、'), { bad: 1 }); if (!no.length || pg.blind) { plant.reset(); gear.clear(); ctl.clear(); say(t, pg.blind && no.length ? '程序没有拦，照样往下走' : '起因都没了：解锁，什么都不动'); }
      if (pg.auto) start(t, now); if (blind) { ({ c: ctl } = mk()); swap(); say(t, '程序从第一步跑起：看到片子在位，当成新来的', { bad: 1 }); }
    }
    if (rst !== null && go === null && !pg.auto && t - rst >= v('back.think') - 1e-9) { if (no.length && !pg.blind) { end = 'no'; if (t - rst > v('back.think') + 1) break; } else if (!blind) { go = t; say(t, '按恢复', { who: '人' }); start(t, now); } }
    for (let j = 1; j <= N; j++) { if (gear.step(hb, dt / N) && dead === null) { dead = t; say(t, `心跳停了 ${v('wd.time')} 秒：看门狗切断`, { bad: 1 }); } plant.step(O, dt / N); const x = plant.peek(), s = t + j * dt / N; if (!hang) judge.see(s, x, O, st.step === 'check' ? { ...st, prep: true } : st, dt / N); jb.see(s, x, { stopped: stopped !== null && t > stopped, go: go !== null, run: plan !== null || (blind && rst !== null), cause: fixed && no.length > 0, hang, spin: /dry2|unload|load/.test(st.rk) }, dt / N); }
    if (rst !== null && (go !== null || pg.auto || blind)) { const s = ctl.status(); if ((s.step === 'done' && s.ts > 1) || (s.step === 'safe' && s.ts > 4) || (s.step === 'wait' && s.ts > 6) || (Object.keys(s.alm).length && s.ts > 16)) { if (++tail > 1) break; } }
  }
  function swap() { for (const q of judge.result().red) red.add(q); judge = makeJudge(P, nomOf(P, set.sec)); }
  function start(t, now) { swap(); plan = rc.plan(now); if (o.way && plan.way !== 'hand') plan = { ...plan, way: o.way, mine: true }; say(t, `走“${B.ways[plan.way].n}”`, { way: 1 }); ctl.recover(plan.way, plan.m, `恢复：${B.ways[plan.way].n}`); rc.done(plan, now); }
  const J = judge.result(); for (const q of J.red) red.add(q); const JB = jb.result(z.st.step === 'done', blind || pg.auto || end || go === null ? [1] : rc.mem.log), over = plan?.way, wd = [...JB.red, ...[...red].filter((q) => !S.lost.includes(q))].sort(), cost = [...red].filter((q) => S.lost.includes(q)).sort();
  if (wd.length) end = 'bad'; else end ??= z.st.step !== 'done' ? 'again' : over === 'hand' ? 'hand' : over === 'out' ? 'out' : 'full';
  const E = plant.truth(true), r = { o, P, hit, stopped, rst, go, end, plan, no, red: wd, cost, req: { ...J.req }, bad: JB.bad, c: JB.c, T: z.t, dead, dry: first, left, alm: z.st.alm, tank: [E.tk.sc1.w, E.tk.dhf.w], mem: rc.mem, ids: [o.f], fault: 'none', skip }; if (lite) return r;
  const own = [...old, ...ctl.log], ord = (e) => (e.who || e.bad ? 0 : 1); r.log = [...log, ...own].filter((e) => e.t !== undefined && !/^恢复：/.test(e.text || '')).sort((a, b) => Math.round((a.t - b.t) / dt) || ord(a) - ord(b)); const V = viewOf(R, rec); return { ...r, rec, sim: { P, R, T: z.t, S: V.S, steps: V.steps } };
}
// 第 n 片：慢慢偏了 n 次以后，把这一片真的跑一遍。返回读数、真值、破了没有、直接报警响没响、核对发现没有
export function runDrift(A, k, n) {
  const { P, R, S, B } = A, d = B.drift[k], x = n * d.step, set = setOf(P, R), cfg = conf(P, set), dt = P.scan.v, Q = k === 'valve' ? { ...P, 'valve.move': { ...P['valve.move'], v: P['valve.move'].v + x } } : P;
  const dr = k === 'T_TK1' ? { T_TK1: -x } : k === 'F_WTR' ? { F_WTR: 1 + x / 100 } : k === 'P_EXH' ? { P_EXH: x } : {}, plant = makePlant(Q, set, [], 'load', dr), gear = makeGear(P, plant), ctl = makeController(P, set, cfg, 'load', makeGuard(P, S)), judge = makeJudge(P, nomOf(P, set.sec)); let found = false, odd = 0, read = 0, real = 0, t0 = null, took = 0, off = null;
  for (let i = 0; i < 3600; i++) {
    const t = i * dt, I = { ...plant.inputs(), ...gear.extra() }, O = ctl.scan(I), st = ctl.status(), p = plant.peek();
    if (k === 'P_EXH' && off === null && st.rk === 'dhf' && st.ts > 5) { off = t; plant.inject('exhLow'); } if (O.Y_DV) t0 = -1; else if (t0 === -1) t0 = t; if (t0 > 0 && I.X_DV_WST && !took) took = t - t0;
    if (k === 'T_TK1' && st.rk === 'sc1' && st.ts > 20) { read = I.T_TK1; real = I.T_TK1B; } if (k === 'F_WTR' && st.rk === 'rinse1head' && I.F_WTR > 0) { read = I.F_WTR; real = p.flow.water; } if (k === 'P_EXH' && off !== null && t < off + .3) { read = I.P_EXH; real = p.pa; }
    if (k !== 'valve' && k !== 'P_EXH') { odd = crossCheck(P, I, { k, back: O.Y_BSW }) ? odd + dt : 0; if (odd > P['lim.flowTime'].v) found = true; }   // 阀刚开刚关的那一下不算
    for (let j = 1; j <= 5; j++) { plant.step(O, dt / 5); judge.see(t + j * dt / 5, plant.peek(), O, st, dt / 5); }
    if ((k === 'T_TK1' && st.rk === 'rinse1head') || (k === 'F_WTR' && st.rk === 'rinse1' && st.ts > 5) || (off !== null && t > off + 4) || (k === 'valve' && took && t > t0 + 3)) break;   // 要看的都看到了
    if ((st.step === 'done' && st.ts > .5) || (st.step === 'safe' && st.ts > 3) || (st.step === 'wait' && st.ts > 3)) break;
  }
  const J = judge.result(), alm = Object.keys(ctl.status().alm); if (k === 'P_EXH') found = crossCheck(P, null, { k, zero: x }); if (k === 'valve') { read = real = took; found = crossCheck(P, null, { k, took }); }
  return { n, read, real, found, alarm: alm.length > 0, bad: k === 'valve' ? alm.length > 0 : J.red.includes(d.red) };
}
export const recNow = (r, t) => r.rec[Math.max(0, Math.min(r.rec.length - 1, Math.round(t / r.P.scan.v)))];
