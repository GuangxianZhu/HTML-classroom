// 图纸页（湿洗腔）：把湿洗的程序、设备和画法接到共用的界面上
import { runSafe, recAt } from '../run.js';
import { STEP_NAME } from '../control/controller.js';
import { nowOf } from './hw.js';
import { pipes, pipeView } from './pipes.js';
import { WET } from './model3.js';
import { startMap } from './main-map.js';
const SPEC = /*SPEC*/null, { P, R, S, M, IO } = SPEC;
startMap({
  run: (q) => runSafe(P, R, S, q.f ? { list: [q.f], col: S.cols.find((c) => c.k === q.col), at: q.at } : { list: [] }), recAt, now: (r) => nowOf(r, P), pipes, pipeView, stage: WET, lone: '安全继电器 → YV00，不接控制器', stops: [['pwr', '断电'], ['air', '断气'], ['cut', '急停']],
  stepOf: (r) => { const s = R.steps.find((k) => k.key === r.st.rk), n = STEP_NAME[r.st.step]; return `${s ? s.name : ''}${n && n !== s?.name ? ' · ' + n : ''}`; }, mechs: ['dump', 'nc', 'divert', 'suck', 'lock', 'clamp', 'servo', 'direct', 'heater', 'doorlock'], first: ['dv', (run) => run.sim.steps.find((s) => s.key === 'sc1').t0 + 6],
}, M, IO);
