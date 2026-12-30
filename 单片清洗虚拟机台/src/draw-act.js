// 第 4 章的画面：剖面图上的故障记号、命令 / 反馈 / 真实情况三段时序图。只看传进来的 run 和 t，不存状态
import { DEST_NAME } from './core.js';
import { begin, chamber, text, rr, COL, INK, SUB } from './draw.js';
import { recAt } from './run.js';

const RED = '#b3261e', HOT = '#c2410c';
export function actChamber(cv, run, t, a) {
  chamber(cv, run.sim, t, a); const g = cv.getContext('2d'), r = recAt(run, t), f = run.fault, lab = (s, x, y, al = 'left') => text(g, s, x, y, { a: al, b: 1, s: 13, c: RED, halo: '#fff' });
  const ring = (x, y, q) => { g.strokeStyle = RED; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); };
  if ((f === 'valveStuck' || f === 'lsLie') && !r.O.Y_DV) { ring(332, 262, 14); lab('卡住', 350, 250); }
  if (f === 'valveSlow' && !r.O.Y_DV && r.x.dv > .001) { ring(332, 262, 14); lab('走得慢', 350, 250); }
  if (f === 'ringStuck' && !r.O.Y_RA) { ring(267, 88, 13); lab('卡住', 283, 76); }
  if (r.O.Y_WTR && f === 'noWater') lab('没有水', 186, 92); if (r.O.Y_WTR && f === 'lowWater') lab('水太小', 186, 92);
  if (f === 'rpmLow') lab('转速偏低', 200, 214);
}

// 行：[点名, 显示的字, 类型]。on 是亮 / 灭，an 是模拟量
const ROWS = [['step', '程序在做', 'step'], ['Y_DV', '切换阀', 'cmd'], ['X_DV_REC', '回收位', 'fb'], ['X_DV_WST', '排废位', 'fb'], ['Y_WTR', '水阀', 'cmd'], ['F_WTR', '水流量', 'an'], ['Y_SC1', 'SC1 阀', 'cmd'], ['Y_RA', '酸环升', 'cmd'], ['X_RA_DN', '酸环低位', 'fb'], ['Y_RB', '碱环升', 'cmd'], ['X_RB_DN', '碱环低位', 'fb'], ['N_RPM', '转速', 'an'], ['alm', '报警', 'alm'], ['film', '片上液体', 'film'], ['dest', '液体去向', 'dest']];
const H1 = 19, TOP = 18, GAP = 20, SPLIT = 13, L0 = 66, yOf = (i) => TOP + i * H1 + (i >= SPLIT ? GAP : 0);
export const ACT_LX = L0, ACT_H = yOf(ROWS.length) + 20;
export function actLanes(cv, run, t) {
  const W = 400, g = begin(cv, W, ACT_H), T = run.T, X = (k) => L0 + k / T * (W - L0 - 6), rec = run.rec, end = yOf(ROWS.length) - 3;
  const runs = (get) => { const o = []; let p; for (const r of rec) { const v = get(r); if (!p || p.v !== v) { if (p) p.b = r.t; o.push(p = { v, a: r.t, b: T }); } } return o; };
  const tag = (s, x, y, c) => { g.fillStyle = c; rr(g, x, y - 5, 10, 10, 2); g.fill(); text(g, s, x + 14, y + .5, { a: 'left', c: SUB }); };
  tag('程序发的命令', L0, 9, '#33475b'); tag('程序收到的反馈', L0 + 100, 9, '#2f7dbd'); text(g, '下面是真实情况，程序看不到', L0, yOf(SPLIT) - 10, { a: 'left', b: 1, c: HOT });
  ROWS.forEach(([k, name, type], i) => {
    const y = yOf(i), h = H1 - 3; g.fillStyle = '#f1f4f7'; g.fillRect(L0, y, W - L0 - 6, h); text(g, name, L0 - 5, y + h / 2 + .5, { a: 'right', c: type === 'cmd' ? INK : SUB, b: type === 'cmd' });
    const box = (r, c, label, ink = '#fff') => { const a = X(r.a), w = X(r.b) - a; g.fillStyle = c; g.fillRect(a, y, Math.max(1, w - .8), h); g.font = '600 12px system-ui'; if (label && w > g.measureText(label).width + 6) text(g, label, a + w / 2, y + h / 2 + .5, { b: 1, c: ink }); };
    if (type === 'cmd' || type === 'fb') { const c = type === 'cmd' ? '#33475b' : '#2f7dbd', get = (r) => (type === 'cmd' ? r.O[k] : r.I[k]) ? 1 : 0; for (const r of runs(get)) if (r.v) { g.fillStyle = c; g.globalAlpha = .2; g.fillRect(X(r.a), y + 2, X(r.b) - X(r.a), h - 3); g.globalAlpha = 1; } g.beginPath(); rec.forEach((r, j) => { const Y = get(r) ? y + 2 : y + h - 1.5; if (j) g.lineTo(X(r.t), g._y); g.lineTo(X(r.t), Y); g._y = Y; }); g.strokeStyle = c; g.lineWidth = 1.8; g.stroke(); }
    if (type === 'an') { const m = k === 'F_WTR' ? run.set.water * 1.1 : run.set.rpm2 * 1.1, set = (r) => (k === 'F_WTR' ? r.O.A_WTR : r.O.A_RPM), line = (get, c, w, d) => { g.setLineDash(d); g.beginPath(); rec.forEach((r) => g.lineTo(X(r.t), y + h - 1.5 - get(r) / m * (h - 4))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.setLineDash([]); }; line(set, '#33475b', 1, [3, 3]); line((r) => r.I[k], '#2f7dbd', 1.8, []); }
    if (type === 'step') runs((r) => r.st.step).forEach((r, j) => box(r, /hold|reroute|wait/.test(r.v) ? HOT : j % 2 ? '#7a8896' : '#5b6875', { main: '主段', tail: '收尾', hold: 'SC1 保湿', reroute: '改道', water: '开水', head: '头段', ring1: '降环', ring2: '降环', rinse: '后段', wait: '等人' }[r.v]));
    if (type === 'alm') for (const [id, at] of Object.entries(run.alm).sort((p, q) => q[1] - p[1])) box({ a: at, b: T }, RED, id);
    if (type === 'film') for (const [c, of] of [[COL.water, () => 1], [COL.sc1, (r) => r.x.frac.sc1]]) { g.beginPath(); g.moveTo(X(0), y + h); for (const r of rec) g.lineTo(X(r.t), y + h - (h - 1) * Math.max(.06, Math.min(1, r.x.vol / 5)) * of(r)); g.lineTo(X(T), y + h); g.closePath(); g.fillStyle = c; g.fill(); }
    if (type === 'dest') { const bad = (r) => { const l = r.x.last, s = l.sc1 + l.water; return s > 0 && ((l.dest === 'sc1Rec' && l.water / s > .001) || (l.dest === 'waterDrain' && l.sc1 / s > .001) || (l.dest === 'acidWaste' && !r.st.moved)); }; for (const r of runs((q) => (q.x.last.dest || '') + (bad(q) ? '!' : ''))) { const d = r.v.replace('!', ''), b = r.v.endsWith('!'); if (d) box(r, b ? RED : { sc1Rec: '#8a3fc0', baseWaste: '#a99bb8', acidWaste: '#c98a76', waterDrain: '#2f8fe0' }[d], b ? '✕ ' + DEST_NAME[d] : DEST_NAME[d]); } }
  });
  // 谁引起谁：从回信那一行，指到被它带动的那一行
  const row = (k) => ROWS.findIndex((r) => r[0] === k);
  for (const e of run.log) { const i = row(e.from), j = row(e.to); if (i < 0 || j < 0) continue; const x = X(e.t), y0 = yOf(i) + (H1 - 3) / 2, y1 = yOf(j) + (j > i ? 1 : H1 - 4), s = j > i ? 1 : -1; g.strokeStyle = g.fillStyle = HOT; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1 - s * 4); g.stroke(); g.beginPath(); g.arc(x, y0, 2.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(x, y1); g.lineTo(x - 3.6, y1 - s * 6); g.lineTo(x + 3.6, y1 - s * 6); g.fill(); }
  for (let k = 0; k <= T; k += T > 12 ? 2 : 1) if (X(k) < W - 8) { text(g, `${k}`, X(k), end + 11, { c: SUB }); } text(g, '秒', L0 - 5, end + 11, { a: 'right', c: SUB });
  g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(t), 16); g.lineTo(X(t), end); g.stroke();
}
