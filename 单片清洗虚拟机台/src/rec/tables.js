// 把记录摆成表：导出用的、页面上看的，都从这里来。N = { alm 报警名, rk 工序名, pt 点名, way 路线名, base 起始时刻, say(msg) }
import { SIG, cellOf } from './recorder.js';
import { stamp } from './csv.js';
const gap = (a, b) => (a === null || a === undefined || b === null || b === undefined ? '' : +(a - b).toFixed(2));
export const TABLES = {
  alms: (R, N) => [['序号', '时刻', '第几秒', '报警', '名称', '是不是第一条', '第几次停机', '第几片', '哪道工序', '配方', '哪个信号', '复位时刻', '谁复位'], ...R.alms.map((a) => [a.n, stamp(N.base, a.t), a.t, a.id, N.alm[a.id], a.first ? '第一条' : '', a.stop, a.w, N.rk[a.rk], a.rcp, N.pt[a.from] || a.from, a.clr === null ? '' : stamp(N.base, a.clr), a.who])],
  stops: (R, N) => [['第几次', '响的时刻', '第几片', '哪道工序', '第一条报警', '名称', '一共响了几条', '响了以后又走了（秒）', '停下到复位（秒）', '停下到重新动（秒）', '后来怎么走', '谁复位'], ...R.stops.map((s) => [s.n, stamp(N.base, s.t), s.w, N.rk[s.rk], s.first, N.alm[s.first], R.alms.filter((a) => a.stop === s.n).length, gap(s.halt, s.t), gap(s.reset, s.halt), gap(s.go, s.halt), N.way[s.way] || '', s.who])],
  wafers: (R, N) => [['第几片', '配方', '开始', '结束', '用了（秒）', 'SC1 流了（秒）', 'DHF 流了（秒）', 'SC1 切换阀走了（秒）', '抽力最低（Pa）', '报警几条', '中途走过的路线', '结果'], ...R.wafers.map((w) => [w.n, w.rcp, stamp(N.base, w.t), w.end === null ? '' : stamp(N.base, w.end), gap(w.end, w.t), w.sc1, w.dhf, w.dv, w.exh, w.alm, w.way.map((k) => N.way[k]).join('、'), w.ok === 'ok' ? '正常' : '等人判定'])],
  sec: (R, N) => [['时刻', '第几秒', ...SIG.flatMap((k) => [`${N.pt[k]} 最小（${N.u[k]}）`, `${N.pt[k]} 最大（${N.u[k]}）`])], ...R.sec[0].map((_, i) => [stamp(N.base, R.t0 + i), R.t0 + i, ...SIG.flatMap((_, j) => cellOf(R.sec[j][i]).slice(0, 2))])],
  shot: (R, N, n) => { const s = R.shots.find((q) => q.n === n); return [['时刻', '离报警（秒）', ...SIG.map((k) => `${N.pt[k]}（${N.u[k]}）`)], ...s.rows.map((r, i) => [stamp(N.base, s.t0 + i * .05), +((i - s.at) * .05).toFixed(2), ...r])]; },
  chg: (R, N) => [['时刻', '第几秒', '点', '名称', '变成'], ...R.chg.filter((c) => c[0] > 0).map(([t, k, x]) => [stamp(N.base, t), t, k, N.pt[k] || k, x])],
  msgs: (R, N) => [['时刻', '第几秒', '编号', '事件', '带的内容'], ...R.msgs.map((m) => [stamp(N.base, m.t), m.t, N.ev[m.ev].id, N.ev[m.ev].n, N.say(m)])],
};
