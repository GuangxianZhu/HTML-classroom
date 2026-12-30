// 接线：控制器 ⇄ I/O 表 ⇄ 虚拟设备，裁判在旁边看。每次扫描 0.05 秒，设备在里面走 5 小步
import { MEDS, DEST_NAME } from './core.js';
import { makeController } from './control/controller.js';
import { makePlant } from './plant/plant.js';
import { makeJudge } from './judge/judge.js';

export const CFG = { order: 'gate', off: 'seen', ring: 'outer', head: null };            // head 为 null：用配方里的头段秒数
export function runAction(P, R, cfg0 = {}, fault = 'none') {
  const s = (k) => R.steps.find((x) => x.key === k), set = { rpm: s('sc1').rpm, sc1: s('sc1').flow, water: s('rinse1head').flow, rpm2: s('rinse1').rpm }, cfg = { ...CFG, ...cfg0 }; cfg.head ??= s('rinse1head').sec;
  const ctl = makeController(P, set, cfg), plant = makePlant(P, set, fault), judge = makeJudge(P), dt = P.scan.v, N = 5, rec = []; let stop = 0;
  for (let k = 0; k < 600; k++) {
    const t = k * dt, I = plant.inputs(), O = { ...ctl.scan(I) }, st = ctl.status(), x = plant.truth(true); rec.push({ t, I, O, st, x, red: judge.red() });
    for (let j = 1; j <= N; j++) { plant.step(O, dt / N); judge.see(t + j * dt / N, plant.truth(), O, st, dt / N); }
    // 走到水洗后段再看 3 秒；卡在哪一步等人，看 5 秒
    if ((/rinse|wait/.test(st.step) && st.ts > 3) || (Object.keys(st.alm).length && /water|ring/.test(st.step) && st.ts > 5.5)) { if (++stop > 1) break; }
  }
  const J = judge.result(), T = rec.at(-1).t, x = rec.at(-1).x, sum = (o) => o.sc1 + o.water, end = plant.truth(true);
  // 换成第 2 章剖面图认得的样子
  const led = (l) => Object.fromEntries(Object.keys(DEST_NAME).map((d) => [d, MEDS.map((m) => l[d]?.[m] || 0)]));
  const S = rec.map((r) => ({ t: r.t, step: 0, rpm: r.x.rpm, ring: [r.x.base, r.x.acid, 1, 1], gap: r.x.gap, valve: { base: r.x.dv, acid: r.x.da }, exh: { from: 'base', to: 'base', k: 1 }, med: null, on: { sc1: r.x.flow.sc1 > 0, water: r.x.flow.water > 0 }, vol: r.x.vol, frac: { ...r.x.frac, dhf: 0, ipa: 0 }, dest: r.x.last.dest, out: r.x.last.out, h: r.x.h, led: led(r.x.led) }));
  const sim = { P, R, T, S, steps: [{ key: 'act', med: 'sc1', t0: -9, t1: 99 }, { key: 'act2', med: 'water', t0: -9, t1: 99 }] };
  return { P, cfg, fault, set, rec, T, sim, J, log: ctl.log, alm: rec.at(-1).st.alm, closed: sum(end.fed) + end.start - end.vol - Object.values(end.led).reduce((a, o) => a + sum(o), 0), fed: sum(end.fed) };
}
export const recAt = (run, t) => run.rec[Math.max(0, Math.min(run.rec.length - 1, Math.round(t / run.P.scan.v)))];
