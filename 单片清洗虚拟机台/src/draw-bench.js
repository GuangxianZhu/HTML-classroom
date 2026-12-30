// 第 6 章的时序图：b 是现在这版，画粗条；a 是对照版，画在下面的细条。只看传进来的东西，不存状态
import { DEST_NAME, MEDS, MED_NAME } from './core.js';
import { begin, text, COL, INK, SUB } from './draw.js';
import { GET, GAP, DCOL } from './draw-wafer.js';

const RED = '#b3261e', HOT = '#c2410c', GREY = '#d5dce3', DARK = '#33475b', LX = 84, TOP = 6;
export const B_LX = LX;
export const benchW = (cv) => (cv.clientWidth > 640 ? 720 : 400);           // 宽屏时横向多摊开一些，字不跟着放大
const get = { ...GET, step: (r) => r.st.rk };
// 每一行：名字、取值、[颜色, 字, 字的颜色]（返回 null 就不画）
const onOff = (hi, lo, hiC = DARK) => (v) => (v === 1 ? [hiC, hi] : v ? ['#8793a0', ''] : [GREY, lo, INK]);
const FLOW = (R) => [
  ['step', '工序', (v, j) => [j % 2 ? '#7a8896' : '#5b6875', R.steps.find((s) => s.key === v)?.name.replace(' · ', '')]], ...MEDS.map((m) => [m, MED_NAME[m], (v) => v && [COL[m], MED_NAME[m]]]),
  ['back', '背面', (v) => v && (v === 'w' ? [COL.water, '水'] : [GREY, '氮气', INK])], ['sb', '回吸', (v) => v && [COL[v], '吸']], ['rpm', '转速'], ['gap', '接液环', (v) => [GAP[v][1], GAP[v][0]]], ['dv', 'SC1 切换阀', onOff('回收', '排废', '#1f2d3a')], ['da', 'DHF 切换阀', onOff('回收', '排废', '#1f2d3a')], ['ex', '排气', (v) => [GAP[v][1], GAP[v][0]]],
  ['a1', '药液臂', onOff('在中心', '在外面')], ['a2', '水 / IPA 臂', onOff('在中心', '在外面')], ['dest', '液体去向', (v) => v && [v === 'spill' ? RED : DCOL[v], v === 'spill' ? '溅出' : DEST_NAME[v], /baseWaste|acidWaste/.test(v) ? INK : '#fff']], ['alm', '报警', (v) => v && [RED, v]],
];
// 信号：点表里这次动过的开关量，一点一行，和平时画的时序图一样
const SIG = (runs, points) => points.filter((p) => /^D/.test(p.k) && !/供液罐/.test(p.g)).filter((p) => runs.some((q) => { const w = p.k === 'DO' ? 'O' : 'I', v = +q.rec[0][w][p.tag]; return (q._ch ||= {})[p.tag] ??= q.rec.some((r) => +r[w][p.tag] !== v); })).map((p) => ['#' + p.tag, p.tag, null, p.k === 'DO' ? (r) => r.O[p.tag] : (r) => +r.I[p.tag], p]);
const segs = (run, k, f) => (run._b ||= {})[k] ||= (() => { const o = []; let p; for (const r of run.rec) { const v = f(r); if (!p || p.v !== v) { if (p) p.b = r.t; o.push(p = { v, a: r.t, b: run.T }); } } return o; })();
export const benchWin = (T, t, z) => { const t0 = z ? Math.max(0, Math.min(t - 6, T - 12)) : 0; return { t0, t1: z ? Math.min(T, t0 + 12) : T }; };

export function benchLanes(cv, { a, b, t, zoom, mode, points, row, from, title }) {
  const W = benchW(cv), rows = mode ? SIG(a ? [b, a] : [b], points) : FLOW(b.sim.R), H1 = mode ? 17 : a ? 23 : 19, bh = mode ? (a ? 9 : 12) : 16, top = TOP + (title ? 34 : 0), T = Math.max(b.T, a?.T || 0), { t0, t1 } = benchWin(T, t, zoom), end = top + rows.length * H1, H = end + 20;
  const g = begin(cv, W, H), X = (k) => LX + (k - t0) / (t1 - t0) * (W - LX - 6), L = (k) => Math.max(LX, Math.min(W - 6, X(k)));
  if (title) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); title.forEach((s, i) => text(g, s, 6, 11 + i * 16, { a: 'left', b: !i, s: i ? 11 : 13, c: i ? SUB : INK })); }
  rows.forEach(([k, name, look, f, p], i) => {
    const y = top + i * H1; if (mode) { if (i && rows[i - 1][4].g !== p.g) { g.strokeStyle = '#9aa6b2'; g.lineWidth = .8; g.beginPath(); g.moveTo(2, y - 1); g.lineTo(W - 6, y - 1); g.stroke(); } text(g, name, LX - 5, y + bh / 2 + .5, { a: 'right', s: 11, c: p.k === 'DO' ? INK : '#1f7a45', b: p.k === 'DO' }); } else { g.fillStyle = '#f1f4f7'; g.fillRect(LX, y, W - LX - 6, bh); text(g, name, LX - 5, y + bh / 2 + .5, { a: 'right', c: SUB, b: k === 'step' }); }
    for (const [q, y0, h, thin] of [[b, y, bh, 0], [a, y + bh + 1, mode ? 3 : 4, 1]]) {
      if (!q) continue;
      if (mode) { g.strokeStyle = g.fillStyle = thin ? '#8b6fc0' : p.k === 'DO' ? DARK : '#2a9158'; for (const s of segs(q, k, f)) { if (s.b < t0 || s.a > t1) continue; const x0 = L(s.a), x1 = L(s.b); if (thin) { if (s.v) g.fillRect(x0, y0, Math.max(1, x1 - x0), h); } else { g.globalAlpha = .25; if (s.v) g.fillRect(x0, y0 + 1, x1 - x0, h - 1); g.globalAlpha = 1; g.lineWidth = 1.3; g.beginPath(); const yy = s.v ? y0 + 1 : y0 + h; g.moveTo(x0, yy); g.lineTo(x1, yy); if (s.b < q.T && s.b <= t1) { g.moveTo(x1, y0 + 1); g.lineTo(x1, y0 + h); } g.stroke(); } } continue; }
      if (k === 'rpm') { g.beginPath(); q.rec.forEach((r, j) => { if (r.t >= t0 && r.t <= t1 && (zoom || j % 4 === 0)) g.lineTo(X(r.t), y + bh - 1.5 - r.x.rpm / 2150 * (bh - 3)); }); g.strokeStyle = thin ? '#8b6fc0' : DARK; g.lineWidth = thin ? 1 : 1.8; if (thin) g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); continue; }
      segs(q, k, get[k]).forEach((s, j) => { const o = s.b >= t0 && s.a <= t1 && look(s.v, j); if (!o) return; const x0 = L(s.a), w = L(s.b) - x0; g.fillStyle = o[0]; g.fillRect(x0, y0, Math.max(1, w - .8), h); g.font = '600 12px system-ui'; if (!thin && o[1] && w > g.measureText(o[1]).width + 5) text(g, o[1], x0 + w / 2, y0 + h / 2 + .5, { b: 1, c: o[2] || '#fff' }); });
    }
  });
  const s = zoom ? 2 : 20; for (let k = Math.ceil(t0 / s) * s; k <= t1; k += s) if (X(k) < W - 10 && (X(k) > LX + 6 || !zoom)) text(g, `${k}`, X(k), end + 9, { c: SUB }); text(g, '秒', LX - 5, end + 9, { a: 'right', c: SUB });
  // 选中的那一行：从起点行画到它动作的时刻
  if (row != null && row >= t0 && row <= t1) { g.strokeStyle = '#0b6b3a'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(row), top); g.lineTo(X(row), end); g.stroke(); g.setLineDash([]); if (from != null && row - from > .01) { const x0 = L(from), x1 = X(row); g.fillStyle = 'rgba(11,107,58,.12)'; g.fillRect(x0, top, x1 - x0, end - top); } }
  if (!title) { g.strokeStyle = HOT; g.lineWidth = 2; g.beginPath(); g.moveTo(X(t), 2); g.lineTo(X(t), end); g.stroke(); }
}
