// 接线：控制器 ⇄ I/O 表 ⇄ 虚拟设备，裁判在旁边看。每次扫描 0.05 秒，设备在里面走 5 小步
import { MEDS, DEST_NAME } from './core.js';
import { makeController } from './control/controller.js';
import { makePlant } from './plant/plant.js';
import { makeJudge, makeScene } from './judge/judge.js';
import { makeKit } from './control/watch.js';
import { makeTable } from './control/table.js';
import { makeGuard } from './control/guard.js';

export const CFG = { order: 'gate', off: 'seen', ring: 'outer', head: null, chead: null, back: 'n2', suck: 'yes', ready: 'gate', stop: 'zero' };   // null：用配方里的头段秒数
export const ACT_REQ = ['REQ-001', 'REQ-003', 'REQ-004', 'REQ-005', 'REQ-006', 'REQ-009', 'REQ-013', 'REQ-014', 'REQ-023', 'REQ-024', 'REQ-025', 'REQ-027', 'REQ-028'];   // 第 4 章只看这几条
const sum = (o) => o.sc1 + o.water + o.dhf + o.ipa;

// 第 4 章：从 SC1 主段最后几秒跑到水洗后段
export const runAction = (P, R, cfg = {}, fault = 'none') => run(P, R, cfg, fault, 'main');
// 第 5 章：从等片子跑到可以取片
export const runWafer = (P, R, cfg = {}, fault = 'none') => run(P, R, cfg, fault, 'load');
// 只要裁判结果，不留每一刻的记录，省时间
export const scoreWafer = (P, R, cfg = {}, fault = 'none') => run(P, R, cfg, fault, 'load', true);

// 第 7 章：带着联锁和应对跑整片。f = { list: [故障名…], col: 应对.json 里 cols 的一列, at: 进去几秒 }，cfg.ilk = false 是把联锁拆掉
export const runSafe = (P, R, S, f, cfg = {}, lite = false) => run(P, R, cfg, f, 'load', lite, null, S);
// 一格的结局。报警按响的先后排，第一条就是起因。lost 名单里的要求只伤片子，其余都是底线
export function endOf(S, r) {
  const alm = Object.keys(r.alm).sort((a, b) => r.alm[a] - r.alm[b]), red = r.J.red, floor = red.filter((k) => !S.lost.includes(k)), fed = sum(r.end.fed), wet = r.end.flow.water > 0 || r.end.flow.sc1 > 0 || r.end.flow.dhf > 0;
  return { end: floor.length ? 'bad' : r.done ? (alm.length ? 'mark' : 'ok') : !fed ? 'back' : wet ? 'wet' : r.end.vol < 1e-3 && (r.rk === 'unload' || (r.rk === 'dry2' && r.dryHit)) ? 'mark' : 'lost', alm, red, floor };
}

// 第 6 章：按一张时序表跑
export const runTable = (P, R, tab, fault = 'none', lite = false) => run(P, R, {}, fault, 'load', lite, tab);
const setOf = (P, R) => {
  const by = (k) => Object.fromEntries(R.steps.map((s) => [s.key, typeof s[k] === 'string' ? P[s[k]].v : s[k]])), rpm = by('rpm'), sec = by('sec'), fl = by('flow');
  // need：换路要提前多久动手。排气先开新的再关旧的，要两趟
  return { rpm, sec, flow: { sc1: fl.sc1, water: fl.rinse1head, dhf: fl.dhf, ipa: fl.ipa }, need: Math.max(P['exh.move'].v * 2, P['ring.move'].v, P['arm.move'].v) + P['prep.margin'].v, water: fl.rinse1head, rpm2: rpm.rinse1, fl };
};
// 把时序表里 sc1.sec、suck.time、rinse1.sec-need 这样的名字换成数字；例子（preset）在基准表上改几行
export function buildTable(P, R, T, preset) {
  const S = setOf(P, R), one = (x) => { const m = x.match(/^(\w+)\.(sec|rpm|flow)$/); if (m && m[1] in S.sec) return m[2] === 'flow' ? S.fl[m[1]] : S[m[2]][m[1]]; if (x === 'need') return S.need; if (!P[x]) throw new Error('时序表里没有这个数：' + x); return P[x].v; }, num = (x) => (typeof x === 'number' ? x : +x.split('-').map(one).reduce((a, b) => a - b).toFixed(3));
  let rows = T.rows.map((r) => ({ ...r, ...preset?.set?.[r.id], del: preset?.set?.[r.id] === null })).filter((r) => !r.del); for (const a of preset?.add || []) { const i = rows.findLastIndex((r) => r.k === a.k); rows.splice(i + 1, 0, a); }
  return { init: T.init, rows: rows.map((r) => ({ id: r.id, k: r.k, from: r.from, wait: num(r.wait), see: [...r.see], do: r.do.map(([y, x]) => [y, num(x)]), gate: r.gate ? 1 : 0 })) };
}

// 故障矩阵用的存档：坏之前那一段，同一列都一样
const SNAP = new Map(); let snapOf = null;
function run(P, R, cfg0, fault, from, lite, tab, SF) {
  const plan = SF && fault.col ? fault : null, ids = plan ? plan.list : SF ? fault.list : fault === 'none' ? [] : [fault]; if (SF) fault = ids[0] || 'none'; let hit = null, tin = null, dryHit = false;
  const set = setOf(P, R), { rpm, sec } = set, mid = from === 'main';
  const cfg = { ...CFG, ...cfg0 }; cfg.head ??= sec.rinse1head; cfg.chead ??= sec.sc1head;
  const G = SF ? makeGuard(P, SF, cfg.ilk !== false) : null, nom = { dhf: sec.dhfhead + sec.dhf + sec.dhftail + P['noz.on'].v }, ctl = tab ? tableCtl(P, tab) : makeController(P, set, cfg, from, G), scene = tab && makeScene(P), plant = makePlant(P, set, plan && !(plan.col.rk === 'load' && !plan.at) ? [] : ids, from), judge = makeJudge(P, nom), dt = P.scan.v, N = 5, rec = []; let stop = 0, open = 0, off = 0, z = null;
  if (plan && plan.col.rk === 'load' && !plan.at) { hit = 0; if (ids.includes('doorBlip')) plant.inject('doorBlip'); }
  let from0 = 0, snap = null; const key = lite && plan && hit === null ? JSON.stringify([cfg0, plan.col.k, plan.at]) : '', now = JSON.stringify([P, R]); if (key) { if (snapOf !== now) { SNAP.clear(); snapOf = now; } snap = SNAP.has(key) ? structuredClone(SNAP.get(key)) : null; if (snap) { plant.load(snap.plant); ctl.load(snap.ctl); judge.load(snap.judge); from0 = snap.k; open = snap.open; off = snap.off; dryHit = snap.dryHit; } }
  const strike = (k, I, O, st) => { hit = k * dt; dryHit = plant.truth().vol < 1e-3; if (key) { if (SNAP.size > 60) SNAP.clear(); SNAP.set(key, structuredClone({ k, I, O, st, open, off, dryHit, plant: plant.save(), ctl: ctl.save(), judge: judge.save() })); } ids.forEach((f) => plant.inject(f)); };
  for (let k = from0; k < (mid ? 700 : 5000); k++) {
    const t = k * dt, old = snap && k === from0, I = old ? snap.I : plant.inputs(), O = old ? snap.O : lite && SF ? ctl.scan(I) : { ...ctl.scan(I) }, st = old ? snap.st : ctl.status(); if (old) { hit = t; ids.forEach((f) => plant.inject(f)); } if (lite) z = { t, st }; else rec.push(z = { t, I, O, st, x: plant.truth(true), red: judge.red() });
    if (plan && hit === null) { const at = st.prep ? (st.chem === 'sc1' ? 'prep1' : 'prep2') : st.rk; if (at === plan.col.rk) { tin ??= t; if (t - tin >= plan.at - 1e-9) strike(k, I, O, st); } else if (tin !== null) strike(k, I, O, st); }
    if (!open && st.rk === 'sc1head') open = t; if (!off && st.rk === 'unload') off = t;
    for (let j = 1; j <= N; j++) { plant.step(O, dt / N); const x = lite && SF ? plant.peek() : plant.truth(); judge.see(t + j * dt / N, x, O, scene ? scene(x, O, st) : st, dt / N); }
    // 第 4 章：走到水洗后段再看 3 秒；卡在哪一步等人，看 5 秒。第 5 章：做完看 1 秒，卡住看 8 秒
    const al = Object.keys(st.alm).length; if (SF && !al && st.step !== 'done' && st.step !== 'wait') continue;
    if (SF ? (st.step === 'done' && st.ts > 1) || (st.step === 'safe' && ((st.ts > 3 && I.N_RPM < 1) || st.ts > 18)) || (st.step === 'wait' && st.ts > 5 && (hit === null || t - hit > 6)) || (al && /ready|chem|ring|down|release|place|clamp|stop/.test(st.step) && st.ts > 12) || (al && /water|hold/.test(st.step) && st.ts > 30) : tab ? (st.step === 'done' && st.ts > 1) || (st.step === 'wait' && al && st.ts > 8 && Math.max(...Object.values(st.alm)) < t - 5) : mid ? (/rinse|wait/.test(st.step) && st.ts > 3) || (al && /water|ring/.test(st.step) && st.ts > 5.5) : (st.step === 'done' && st.ts > 1) || (st.step === 'wait' && st.ts > 8) || (al && /ready|chem|water|ring|hold|down/.test(st.step) && st.ts > 13)) { if (++stop > 1) break; }
  }
  const J = judge.result(), T = z.t, end = plant.truth(true); if (mid) for (const k in J.req) if (!ACT_REQ.includes(k)) { delete J.req[k]; } J.red = J.red.filter((k) => k in J.req);
  const over = { P, cfg, fault, ids, hit, dryHit, last: z.st.step, rk: z.st.rk, T, end, J, alm: z.st.alm, done: z.st.step === 'done', wet: off - open, fired: z.st.fired, block: z.st.block }; if (lite) return over;
  // 换成第 2 章剖面图认得的样子
  const led = (l) => Object.fromEntries(Object.keys(DEST_NAME).map((d) => [d, MEDS.map((m) => l[d]?.[m] || 0)])), idx = Object.fromEntries(R.steps.map((s, i) => [s.key, i]));
  const S = rec.map((r) => ({ t: r.t, step: idx[r.st.rk], rpm: r.x.rpm, ring: [r.x.base, r.x.acid, r.x.water, r.x.org], gap: r.x.gap, valve: { base: r.x.dv, acid: r.x.da }, dmp: { base: r.x.eb, acid: r.x.ea, org: r.x.eo }, arms: [r.x.a1, r.x.a2], med: null, on: Object.fromEntries(MEDS.map((m) => [m, r.x.flow[m] > 0])), n2: r.O.Y_N2, back: r.x.back, bsn: r.O.Y_BSN, wafer: r.I.X_WAF, vol: r.x.vol, frac: r.x.frac, dest: r.x.last.dest, out: r.x.last.out, h: r.x.h, led: led(r.x.led) }));
  const steps = R.steps.map((s, i) => { const a = S.find((x) => x.step === i), b = S.findLast((x) => x.step === i); return { ...s, t0: a ? a.t : null, t1: b ? b.t : null }; });
  const gone = Object.values(end.led).reduce((a, o) => a + sum(o), 0), fed = sum(end.fed) + end.back.fed;
  return { ...over, set, rec, sim: { P, R, T, S, steps }, log: G ? [...ctl.log, ...G.log.map((e) => ({ t: e.t, ilk: e.id, from: null, to: e.y, text: `联锁 ${e.id} 挡住：${SF.ilk.find((k) => k.id === e.id).name}` })), ...(hit === null ? [] : [{ t: hit, bad: 1, text: '这里坏了：' + ids.map((i) => SF.faults[i]?.name || SF.old?.[i]?.name || i).join('、') }])].sort((a, b) => a.t - b.t) : ctl.log, fed, closed: fed + end.start - end.vol - end.back.vol - end.evap - gone };
}
function tableCtl(P, tab) {
  const O = Object.fromEntries(OUT.map((y) => [y, tab.init[y] || 0])); return makeTable(tab.rows, O, makeKit(P, O), { dt: P.scan.v, stall: P['lim.row'].v });
}
const OUT = 'Y_SC1 Y_DHF Y_WTR Y_IPA Y_SB_S Y_SB_D Y_SB_W Y_SB_I Y_DV Y_DA Y_RB Y_RA Y_RW Y_RO Y_A1 Y_A2 Y_UCL Y_SRV Y_BSW Y_BSN Y_N2 Y_EB Y_EA Y_EO Y_H1 Y_F1 Y_F2 Y_UNL A_RPM A_SC1 A_DHF A_WTR A_IPA'.split(' ');
export const recAt = (run, t) => run.rec[Math.max(0, Math.min(run.rec.length - 1, Math.round(t / run.P.scan.v)))];

