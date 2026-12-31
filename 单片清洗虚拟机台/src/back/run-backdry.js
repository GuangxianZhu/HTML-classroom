// 接线：干燥腔跑到一半停下 → 人处理起因 → 按复位 → 按恢复 → 接着跑到底。控制程序、联锁、虚拟设备、裁判都是干燥页那一份
import { makePlant } from '../dry/plant-dry.js';
import { makeController, buildRows, CFG } from '../dry/guard-dry.js';
import { makeJudge } from '../dry/judge-dry.js';
import { makeGear } from './gear.js';
import { makeRecoverDry } from './recover-dry.js';
import { makeJudgeBD } from './judge-backdry.js';
const FLOOR = (S, J) => [...J.red.filter((k) => S.floor.includes(k)), ...(J.line ? ['LINE'] : [])];
// A = { P 干燥参数 + 恢复参数, R, S 应对.json, TT, B 干燥恢复.json, tb, set }；o = { f 起因, c 停在哪一列, at, wait 出事多久以后才处理好, prog 写法, nofix, pick 人改选的路线 }
export function runBackDry(A, o, lite = false) {
  const { P, R, S, TT, B, tb, set } = A, v = (k) => P[k].v, dt = v('scan'), pg = B.progs[o.prog || 'std'].set, col = S.cols.find((c) => c.k === o.c), at = o.at ?? col.at, cfg = { ...CFG, off: pg.air === 0 ? ['air'] : [], ilk: pg.ilk ?? CFG.ilk }, rows = buildRows(P, R, TT, set, cfg), mk = () => makeController(P, S, rows, TT.init, set, R, cfg);
  const plant = makePlant(P, tb, set), judge = makeJudge(P, set), jb = makeJudgeBD(P), gear = makeGear(P, plant, pg.wd !== 0, pg.hold), rec = [], log = [], old = [], seg = {}, lost0 = ['leak', 'lockOff'].includes(o.f);
  let ctl = mk(), rc = makeRecoverDry(P, B, pg), hit = null, tin = null, hang = false, hb = 0, stopped = null, fixed = null, rst = null, go = null, plan = null, no = [], O = null, dead = null, end = null, blind = false, k = 0, st = null, tail = 0, base = 0, alm0 = {};
  const say = (t, text, x = {}) => log.push({ t, text, ...x }), take = () => { old.push(...ctl.log.map((e) => ({ ...e, t: e.t + base }))); };
  const start = (t, I) => { plan = rc.plan(I, t, o.pick); alm0 = { ...alm0, ...ctl.status().alm }; plant.enable(); ctl.recover(plan.from, I); say(t, `走“${B.ways[plan.way].n}”`, { way: 1 }); rc.done(plan, t); };
  for (; k < 24000; k++) {
    const t = k * dt, I = plant.inputs(); if (!hang) { O = { ...ctl.scan(I) }; hb = 1 - hb; } st = ctl.status(); if (!hang && plan === null && !blind) rc.note(I, st, t); seg[st.rk] ??= t;
    if (!lite) { const x = plant.truth(); delete x.bad; rec.push({ t, I, O, rk: st.rk, act: hang ? 'hang' : st.act, small: st.small, sp: st.sp, x, cut: plant.cut }); }
    if (hit === null && st.rk === col.rk) { tin ??= t; if (t - tin >= at - 1e-9) { hit = t; say(t, B.faults[o.f].n, { bad: 1 }); if (o.f === 'hang') hang = true; else plant.inject(o.f); } }
    if (hang && pg.wd === 0 && t - hit >= o.wait - 1e-9 && dead === null) { dead = t; plant.trip(); say(t, '有人发现画面不动了，按急停', { who: '人' }); }
    // 停下来了没有：关住、放压、切断，或者自己放完以后门不开
    const al = Object.keys(st.alm).length, idle = hang ? plant.cut : ['seal', 'vent', 'cut'].includes(st.act) || (al && st.rk === 'open' && st.stuck && st.quiet > 5) || (al && st.rk === 'load' && st.stuck && st.quiet > 5);
    if (hit !== null && stopped === null) { if (idle) { stopped = t; say(t, hang || st.act === 'cut' ? '输出全部切断，慢慢放压' : st.act === 'seal' ? '关住了，等人' : st.act === 'vent' ? '正在放压，等人' : '压力放完，门不开，等人', { stop: 1 }); } else if (st.act === 'no' && I.X_OUT && st.quiet > 4) { end = 'back'; break; } else if (st.done && ++tail > 20) { end = 'ok'; break; } }
    if (stopped !== null && fixed === null && t >= Math.max(hit + o.wait, stopped + 1) - 1e-9) {
      fixed = t; if (!o.nofix) { plant.fix([o.f]); say(t, B.faults[o.f].fix, { who: '人' }); }
      if (hang) { hang = false; take(); base = t + dt; const mem = { ...structuredClone(rc.mem), held: true }; alm0 = { ...ctl.status().alm }; ctl = mk(); rc = makeRecoverDry(P, B, pg, pg.mem === 0 ? undefined : mem); gear.clear(); if (pg.boot) blind = true; else { if (pg.mem === 0) Object.assign(rc.mem, { wet0: 0, held: true }); ctl.park(I, rc.mem.rk); say(t, pg.mem === 0 ? '不记得做到哪了' : `读出记忆：做到“${R.steps.find((s) => s.key === mem.rk).name}”，当时 ${mem.p.toFixed(1)} MPa`); } }
    }
    if (fixed !== null && rst === null && t >= fixed + 2 - 1e-9 && (o.nofix || o.f !== 'leak' || I.X_GAS)) {
      no = rc.reset(I); rst = t; say(t, '按复位', { who: '人' }); if (no.length) say(t, '不接受：' + no.map((q) => B.cond[q]).join('、'), { bad: 1 }); if (!no.length || pg.blind) { plant.reset(); gear.clear(); ctl.warm(); say(t, no.length ? '程序没有拦，照样往下走' : '起因都没了：阀和加热有电有气，门和锁还锁着'); if (blind) { plant.enable(); say(t, '程序从第一步跑起，输出先全部归零', { bad: 1 }); } else if (pg.auto) start(t, I); }
    }
    if (rst !== null && go === null && !pg.auto && !blind && t - rst >= v('back.think') - 1e-9 && (no.length || rc.warm(I, set.temp) || t - rst > 300)) { if (no.length && !pg.blind) { if (t - rst > v('back.think') + 2) { end = 'no'; break; } } else { go = t; if (t - rst > v('back.think') + .2) say(t - dt, `腔壁回到 ${I.T_W.toFixed(0)} ℃，可以恢复了`); say(t, '按恢复', { who: '人' }); start(t, I); } }
    for (let j = 1; j <= 2; j++) {
      const s = t + j * dt / 2; if (gear.step(hb, dt / 2) && dead === null) { dead = s; say(t, `心跳停了 ${v('wd.time')} 秒：看门狗${pg.hold ? '关掉进气和大口，慢放阀先撑住' : '切断全部输出'}`, { bad: 1 }); } if (gear.late) { gear.late = false; say(t, `撑满 ${v('wd.hold')} 秒没人来，慢放阀弹开`, { bad: 1 }); }
      plant.step(O, dt / 2); const x = plant.s; x.bad = { power: hit !== null && fixed === null && o.f === 'power' }; x.liq = plant.wafer.liq; judge.see(s, x, O, dt / 2);
      jb.see(s, x, { stopped: stopped !== null && t > stopped, go: go !== null, run: plan !== null || (blind && rst !== null), cause: no.length > 0, hang, lost: lost0 && stopped !== null, way: plan?.way, noair: o.f === 'air' && hit !== null && fixed === null, said: 'ALM-120' in st.alm }, dt / 2);
    }
    if (rst !== null && (plan || blind)) { const s = ctl.status(), n = Object.keys(s.alm).length; if ((s.done || (n && (s.quiet > 20 || s.act === 'no'))) && ++tail > 20) break; if (blind && t - rst > 500) break; }
  }
  const J = judge.result(plant.ev), done = ctl.status().done, way = plan?.way, good = end === null && done && ['rise', 'flow', 'down'].includes(way), JB = jb.result(good, J.pull, end || pg.auto || blind || go === null ? [1] : rc.mem.log), fl = FLOOR(S, J), red = [...JB.red, ...fl].sort();
  if (red.length) end = 'bad'; else end ??= !done ? 'again' : way === 'redo' ? 'check' : way === 'back' || way === 'hand' ? way : 'full';
  const x = plant.truth(), r = { o, P, tb, set, hit, stopped, fixed, rst, go, end, plan, no, red, cost: J.red.filter((q) => !fl.includes(q)), J, bad: { ...JB.bad, ...Object.fromEntries(fl.map((q) => [q, q === 'LINE' ? J.line.t : J.req[q].t])) }, low: JB.c.low, risk: JB.c.risk, T: k * dt, over: k >= 24000, dead, ev: plant.ev, pull: J.pull, liq: x.liq, alm: { ...alm0, ...ctl.status().alm }, mem: rc.mem, seg, list: [o.f] }; if (lite) return r;
  take(); r.log = [...log, ...old].sort((a, b) => Math.round((a.t - b.t) / dt) || (b.who || b.bad ? 1 : 0) - (a.who || a.bad ? 1 : 0)); return { ...r, rec };
}
// 第 n 片：慢慢偏了 n 次以后，把这一片真的跑一遍。返回读数、真值、核对发现没有、直接报警响没响、真的出事没有
const svDrop = new WeakMap();
export function runDriftDry(A, k, n) {
  const { P, R, S, TT, B, tb, set } = A, v = (q) => P[q].v, d = B.drift[k], x = n * d.step, dt = v('scan'), dr = { tw: { tw: -x }, f: { f: 1 + x / 100 }, pa: { pa: x }, sv: { sv: 1 - x / 100 } }[k], plant = makePlant(P, tb, set, dr), judge = makeJudge(P, set), ctl = makeController(P, S, buildRows(P, R, TT, set), TT.init, set, R); let kg = 0, m0 = null, got = null, cup = null, t0 = null, tz = null, drop = null, found = false, read = 0, real = 0, i = 0;
  if (k === 'tw') { plant.s.Tw = set.temp + x; for (const q of ['T', 'ta', 'tb']) plant.s[q] = set.temp + x; const I = plant.inputs(); read = I.T_W; real = plant.s.Tw; found = Math.abs(I.T_W - (I.T_A + I.T_B) / 2) > v('lim.tw2'); }
  if (k === 'pa') { const I = plant.inputs(); found = Math.abs(I.P_A) > v('lim.pz'); }
  for (; i < 12000; i++) {
    const I = plant.inputs(); let O = ctl.scan(I); const st = ctl.status(), s = plant.s;
    // 量杯：从开始进气到升到顶，流量计说进了多少，和“灌满一腔要多少克”比
    if (k === 'f') { if (['slow', 'fast'].includes(st.rk)) { m0 ??= s.m; kg += I.F_IN / 60 * dt; } if (st.rk === 'soak' && cup === null) { cup = kg; got = (tb.rho((I.T_A + I.T_B) / 2, Math.min(I.P_A, I.P_B) + .1) - tb.rho(set.temp, .1)) * v('cham.v') / 1e3; found = Math.abs(cup / got - 1) > v('lim.fm') / 100; } if (st.rk === 'flow') read = st.kg; if (st.rk === 'down') { real = read / (1 + x / 100); if (s.p < v('co2.pc')) break; } }
    // 试开慢放阀一秒，看压力掉多少；然后断电，看多久放空
    if (k === 'sv') { if (t0 === null && st.rk === 'soak' && i * dt > 0) { tz ??= [i, I.P_B]; const q = (i - tz[0]) * dt; if (q >= 3) O = { ...O, Y_SIDE: 0, A_IN: 0, Y_SV: q >= 3.95 && q < 4.95 ? 0 : 1 }; if (q >= 3.95 && q < 4.05) drop = I.P_B; if (q >= 6) { drop -= I.P_B; t0 = i; plant.inject('power'); } } else if (t0 !== null && s.p < .1 + v('ctl.zero')) { real = read = (i - t0) * dt; break; } else if (t0 !== null && (i - t0) * dt > 1.4 * v('lim.down')) { real = read = (i - t0) * dt; break; } }
    for (let j = 1; j <= 2; j++) { plant.step(O, dt / 2); const q = plant.s; q.bad = {}; q.liq = plant.wafer.liq; judge.see(i * dt, q, O, dt / 2); }
    if (k === 'tw' && st.rk === 'slow' && s.p > 1) break; if (k === 'pa' && st.rk === 'down' && s.p < .1001 + 1e-4) { t0 ??= i; if ((i - t0) * dt > 20) break; } if (k === 'pa') { read = I.P_A; real = Math.max(0, s.p - .1); } if (st.done && st.quiet > 1) break;
  }
  if (k === 'sv') { if (n === 0) svDrop.set(A, drop); else if (!svDrop.has(A)) runDriftDry(A, k, 0); found = drop < svDrop.get(A) * v('lim.sv') / 100; }
  const J = judge.result(plant.ev), st = ctl.status(), alarm = Object.keys(st.alm).length > 0; return { n, read, real, found, alarm, drop, cup, got, bad: k === 'tw' ? trayTime(A, x) < v('back.tray') : k === 'f' ? !(J.req['REQ-104']?.ok ?? true) : k === 'pa' ? !st.done && st.rk !== 'open' : read > v('lim.down') };
}
// 湿片放在热托盘上，多久只剩 need 毫升
export function trayTime(A, over = 0) { const p = makePlant(A.P, A.tb, A.set), O = { Y_SV: 1 }, to = A.set.temp + over; p.s.Tw = to; let t = 0; while (p.wafer.liq > A.P['ipa.need'].v * 1e-6 * A.P['ipa.rho'].v && t < 600) { p.step({ ...O, Y_HT: p.s.Tw < to ? 1 : 0 }, .05); t += .05; } return t; }
export const recNow = (r, t) => r.rec[Math.max(0, Math.min(r.rec.length - 1, Math.round(t / r.P.scan.v)))];
