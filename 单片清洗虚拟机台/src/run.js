// 接线：控制器 ⇄ I/O 表 ⇄ 虚拟设备，裁判在旁边看。每次扫描 0.05 秒，设备在里面走 5 小步
import { MEDS, DEST_NAME } from './core.js';
import { makeController } from './control/controller.js';
import { makePlant } from './plant/plant.js';
import { makeJudge } from './judge/judge.js';

export const CFG = { order: 'gate', off: 'seen', ring: 'outer', head: null, chead: null, back: 'n2', suck: 'yes', ready: 'gate', stop: 'zero' };   // null：用配方里的头段秒数
export const ACT_REQ = ['REQ-001', 'REQ-003', 'REQ-004', 'REQ-005', 'REQ-006', 'REQ-009', 'REQ-013', 'REQ-014', 'REQ-023', 'REQ-024', 'REQ-025', 'REQ-027', 'REQ-028'];   // 第 4 章只看这几条
const sum = (o) => o.sc1 + o.water + o.dhf + o.ipa;

// 第 4 章：从 SC1 主段最后几秒跑到水洗后段
export const runAction = (P, R, cfg = {}, fault = 'none') => run(P, R, cfg, fault, 'main');
// 第 5 章：从等片子跑到可以取片
export const runWafer = (P, R, cfg = {}, fault = 'none') => run(P, R, cfg, fault, 'load');
// 只要裁判结果，不留每一刻的记录，省时间
export const scoreWafer = (P, R, cfg = {}, fault = 'none') => run(P, R, cfg, fault, 'load', true);

function run(P, R, cfg0, fault, from, lite) {
  const by = (k) => Object.fromEntries(R.steps.map((s) => [s.key, typeof s[k] === 'string' ? P[s[k]].v : s[k]])), rpm = by('rpm'), sec = by('sec'), fl = by('flow'), mid = from === 'main';
  // need：换路要提前多久动手。排气先开新的再关旧的，要两趟
  const set = { rpm, sec, flow: { sc1: fl.sc1, water: fl.rinse1head, dhf: fl.dhf, ipa: fl.ipa }, need: Math.max(P['exh.move'].v * 2, P['ring.move'].v, P['arm.move'].v) + P['prep.margin'].v, water: fl.rinse1head, rpm2: rpm.rinse1 };
  const cfg = { ...CFG, ...cfg0 }; cfg.head ??= sec.rinse1head; cfg.chead ??= sec.sc1head;
  const nom = { dhf: sec.dhfhead + sec.dhf + sec.dhftail + P['noz.on'].v }, ctl = makeController(P, set, cfg, from), plant = makePlant(P, set, fault, from), judge = makeJudge(P, nom), dt = P.scan.v, N = 5, rec = []; let stop = 0, open = 0, off = 0, z = null;
  for (let k = 0; k < (mid ? 700 : 5000); k++) {
    const t = k * dt, I = plant.inputs(), O = { ...ctl.scan(I) }, st = ctl.status(); if (lite) z = { t, st }; else rec.push(z = { t, I, O, st, x: plant.truth(true), red: judge.red() });
    if (!open && st.rk === 'sc1head') open = t; if (!off && st.rk === 'unload') off = t;
    for (let j = 1; j <= N; j++) { plant.step(O, dt / N); judge.see(t + j * dt / N, plant.truth(), O, st, dt / N); }
    // 第 4 章：走到水洗后段再看 3 秒；卡在哪一步等人，看 5 秒。第 5 章：做完看 1 秒，卡住看 8 秒
    const al = Object.keys(st.alm).length;
    if (mid ? (/rinse|wait/.test(st.step) && st.ts > 3) || (al && /water|ring/.test(st.step) && st.ts > 5.5) : (st.step === 'done' && st.ts > 1) || (st.step === 'wait' && st.ts > 8) || (al && /ready|chem|water|ring|hold|down/.test(st.step) && st.ts > 13)) { if (++stop > 1) break; }
  }
  const J = judge.result(), T = z.t, end = plant.truth(true); if (mid) for (const k in J.req) if (!ACT_REQ.includes(k)) { delete J.req[k]; } J.red = J.red.filter((k) => k in J.req);
  const over = { P, cfg, fault, T, end, J, alm: z.st.alm, done: z.st.step === 'done', wet: off - open }; if (lite) return over;
  // 换成第 2 章剖面图认得的样子
  const led = (l) => Object.fromEntries(Object.keys(DEST_NAME).map((d) => [d, MEDS.map((m) => l[d]?.[m] || 0)])), idx = Object.fromEntries(R.steps.map((s, i) => [s.key, i]));
  const S = rec.map((r) => ({ t: r.t, step: idx[r.st.rk], rpm: r.x.rpm, ring: [r.x.base, r.x.acid, r.x.water, r.x.org], gap: r.x.gap, valve: { base: r.x.dv, acid: r.x.da }, dmp: { base: r.x.eb, acid: r.x.ea, org: r.x.eo }, arms: [r.x.a1, r.x.a2], med: null, on: Object.fromEntries(MEDS.map((m) => [m, r.x.flow[m] > 0])), n2: r.O.Y_N2, back: r.x.back, bsn: r.O.Y_BSN, wafer: r.I.X_WAF, vol: r.x.vol, frac: r.x.frac, dest: r.x.last.dest, out: r.x.last.out, h: r.x.h, led: led(r.x.led) }));
  const steps = R.steps.map((s, i) => { const a = S.find((x) => x.step === i), b = S.findLast((x) => x.step === i); return { ...s, t0: a ? a.t : null, t1: b ? b.t : null }; });
  const gone = Object.values(end.led).reduce((a, o) => a + sum(o), 0), fed = sum(end.fed) + end.back.fed;
  return { ...over, set, rec, sim: { P, R, T, S, steps }, log: ctl.log, fed, closed: fed + end.start - end.vol - end.back.vol - end.evap - gone };
}
export const recAt = (run, t) => run.rec[Math.max(0, Math.min(run.rec.length - 1, Math.round(t / run.P.scan.v)))];

