// 恢复页的画面：停下前后的大图（哪一段、片上还有多少液体），和慢慢变坏的小图。只看传进来的一次运行和时间，不存状态
import { begin, text, rr, COL, INK, SUB } from '../draw.js';
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), RED = '#b3261e', L = 44, R = 392, GAP = 74, T0 = 34, B0 = 128;
const SEG = { run: ['#e6ebf0', '正常'], bad: ['#f3c9c3', '停'], wait: ['#f3dcb4', '停着'], fix: ['#fbeecb', '处理、复位'], go: ['#d5e6f7', '恢复'] };
export const segOf = (r, t) => (t < r.hit ? 'run' : r.stopped === null || t < r.stopped ? 'bad' : t < r.stopped + 1 ? 'wait' : r.plan && t >= (r.go ?? r.rst) ? 'go' : 'fix');
// 停着的那段跳过去了，图上留一格固定的宽度
const map = (r) => { const s = r.stopped, a = Math.max(0, r.hit - 12), g = s === null ? 0 : GAP, k = (R - L - g) / (r.T - a); return { a, k, x: (t) => (t < a ? L : s === null || t <= s ? L + (t - a) * k : L + (t - a) * k + g), inv: (x) => { const t = a + (x - L) / k; return s === null || t <= s ? t : x < L + (s - a) * k + g ? s : a + (x - L - g) / k; } }; };
export const tAt = (r, x) => cl(map(r).inv(x), 0, r.T);
export function filmChart(cv, r, t) {
  const g = begin(cv, 400, 168), M = map(r), top = 8, Y = (v) => B0 - Math.min(1, v / top) * (B0 - T0), s = r.stopped, xs = s === null ? R : M.x(s), cut = s === null ? [] : [['wait', xs, xs + GAP]];
  const marks = [['run', M.a], ['bad', r.hit], ...(s === null ? [] : [['fix', s + .001]]), ...(r.plan ? [['go', r.go ?? r.rst]] : [])], seg = marks.map(([k, a], i) => [k, k === 'fix' ? xs + GAP : M.x(a), marks[i + 1] ? (marks[i + 1][0] === 'fix' ? xs : M.x(marks[i + 1][1])) : R]);
  for (const [k, a, b] of [...seg, ...cut]) { g.fillStyle = SEG[k][0]; g.fillRect(a, 20, b - a, B0 - 20); }
  for (const v of [0, 4, 8]) { text(g, `${v}`, L - 6, Y(v), { a: 'right', c: SUB }); g.strokeStyle = 'rgba(90,104,117,.25)'; g.lineWidth = .7; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); } text(g, '片上液体 mL', 4, 9, { a: 'left', b: 1 });
  // 液膜：颜色是片上最多的那种液体
  const big = (f) => ['sc1', 'dhf', 'ipa', 'water'].find((m) => f[m] > .5) || 'water'; let pv = null; g.lineWidth = 2.4; for (const q of r.rec) { if (q.t < M.a) continue; const x = M.x(q.t), y = Y(q.x.vol); if (pv && !(pv.t <= s && q.t > s && s !== null)) { g.strokeStyle = COL[big(q.x.frac)]; g.beginPath(); g.moveTo(pv.x, pv.y); g.lineTo(x, y); g.stroke(); } pv = { x, y, t: q.t }; }
  if (s !== null) {
    const a = r.rec[Math.round(s / r.P.scan.v)], b = r.rec[Math.min(r.rec.length - 1, Math.round(s / r.P.scan.v) + 1)], real = Math.max(1, r.skip), dryX = r.dry !== null && r.dry > s - r.hit ? xs + GAP * cl((r.dry - (s - r.hit)) / real, 0, 1) : null; g.setLineDash([4, 3]); g.strokeStyle = COL[big(a.x.frac)]; g.beginPath(); g.moveTo(xs, Y(a.x.vol)); if (dryX) g.lineTo(dryX, Y(0)); g.lineTo(xs + GAP, Y(b.x.vol)); g.stroke(); g.setLineDash([]);
    text(g, r.skip ? `过了 ${r.skip} 秒` : '停着', xs + GAP / 2, 32, { b: 1 }); if (dryX) text(g, '干了', cl(dryX, xs + 14, xs + GAP - 14), B0 - 12, { c: RED, b: 1, halo: SEG.wait[0] });
  }
  for (const [k, a, b] of seg) { g.font = '600 12px system-ui'; const w = g.measureText(SEG[k][1]).width; if (b - a > w + 6) text(g, SEG[k][1], (a + b) / 2, B0 + 12, { b: 1 }); }
  const tags = [[r.hit, '出事', RED], [r.go, '按恢复', '#1f5f99']]; for (const [q, n, c] of tags) if (q !== null) { const x = M.x(q); g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, 20); g.lineTo(x, B0 + 22); g.stroke(); text(g, n, cl(x, L + 14, R - 20), B0 + 31, { b: 1, c }); }
  const x = M.x(t); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 16); g.lineTo(x, B0 + 4); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, 16, 3.5, 0, 7); g.fill();
}
// 慢慢变坏：横轴是第几片，两条线是读数和真值
export function driftChart(cv, d, ns, rows, n, lim) {
  const g = begin(cv, 400, 178), all = [...rows.flatMap((q) => [q[0], q[1]]), ...lim.map((l) => l[0])], lo = Math.min(...all), hi = Math.max(...all), p = (hi - lo) * .12, Y = (v) => 144 - (v - lo + p) / (hi - lo + 2 * p) * 126, X = (k) => 48 + k / ns.at(-1) * 340;
  const f = rows.findIndex((q) => q[2]), b = rows.findIndex((q) => q[4]), bx = b < 0 ? 388 : X(ns[b]); if (b >= 0) { g.fillStyle = '#f8dcd8'; g.fillRect(bx, 18, 388 - bx, 126); } g.fillStyle = '#eef3f7'; g.fillRect(48, 18, bx - 48, 126);
  for (const [v, s] of lim) { g.setLineDash([5, 4]); g.strokeStyle = RED; g.lineWidth = 1.2; g.beginPath(); g.moveTo(48, Y(v)); g.lineTo(388, Y(v)); g.stroke(); g.setLineDash([]); text(g, s, 52, Y(v) - 8, { a: 'left', c: RED, halo: '#eef3f7' }); }
  const same = d.read === '量到的时间' || d.read === d.true; for (const [i, c, w] of same ? [[1, INK, 2.4]] : [[0, '#1f6fb2', 2.2], [1, INK, 2.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); rows.forEach((q, k) => (k ? g.lineTo(X(ns[k]), Y(q[i])) : g.moveTo(X(ns[k]), Y(q[i])))); g.stroke(); }
  { const e = rows.at(-1), up = e[0] > e[1]; if (!same) text(g, d.read, 386, Y(e[0]) + (up ? -10 : 12), { a: 'right', c: '#1f6fb2', b: 1, halo: '#fff' }); text(g, d.true, 386, Y(e[1]) + (same ? 14 : up ? (Y(e[1]) > 125 ? -10 : 12) : -10), { a: 'right', b: 1, halo: '#fff' }); }
  for (const v of [lo, hi]) text(g, v.toFixed(hi < 5 ? 2 : 0), 43, Y(v), { a: 'right', c: SUB }); text(g, d.u, 43, 8, { a: 'right', c: SUB }); for (let k = 0; k <= 80; k += 20) text(g, `${k}`, X(k), 154, { c: SUB }); text(g, '第几片', 388, 170, { a: 'right', c: SUB });
  if (f >= 0) { g.strokeStyle = '#0b6b3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(ns[f]), 18); g.lineTo(X(ns[f]), 144); g.stroke(); text(g, '核对发现', X(ns[f]), 9, { b: 1, c: '#0b6b3a' }); } if (b >= 0) text(g, '开始出事', cl(bx, 60, 360), 9, { b: 1, c: RED });
  const k = ns.indexOf(n); if (k >= 0) for (const [i, c] of [[0, '#1f6fb2'], [1, INK]]) { g.fillStyle = c; g.beginPath(); g.arc(X(n), Y(rows[k][i]), 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
}
