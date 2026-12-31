// 图纸页（干燥腔）：程序和设备就是干燥页第 5 章那一份
import { runDry } from '../dry/run-dry.js';
import { table, defaults } from '../dry/model.js';
import { nowDry } from './hw-dry.js';
import { pipesDry, pipeViewDry } from './pipes-dry.js';
import { DRY3 } from './model3-dry.js';
import { startMap } from './main-map.js';
const SPEC = /*SPEC*/null, { P, R, S, TT, M, IO } = SPEC, tb = table(SPEC.TB), set = defaults(R), at = (r, k) => r.rec.findIndex((z) => z.rk === k) * P.scan.v;
startMap({
  run: (q) => runDry({ P, R, S, TT }, tb, set, q.f ? { list: [q.f], col: S.cols.find((c) => c.k === q.col) } : {}), recAt: (r, t) => r.rec[Math.max(0, Math.min(r.rec.length - 1, Math.round(t / P.scan.v)))], now: nowDry, pipes: pipesDry, pipeView: pipeViewDry, stage: DRY3, lone: '没有线，也没有气管，只靠弹簧', stops: [['pwr', '断电'], ['air', '断气']],
  stepOf: (r) => `${R.steps.find((s) => s.key === r.rk)?.name || ''} · 腔里 ${r.x.p.toFixed(1)} MPa${r.act ? ' · ' + S.acts[r.act].n : ''}`, mechs: ['lock', 'nc', 'no', 'pos', 'motor', 'heater', 'fan', 'relief'], first: ['side', (r) => at(r, 'flow') + 10],
}, M, IO);
