// 干燥恢复页的画面：停下前后的大图。压力、分层线、腔里还有没有 IPA、门锁着没有。只看传进来的一次运行和时间，不存状态
import { begin, text, INK, SUB } from '../draw.js';
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), RED = '#b3261e', L = 46, R = 394, TOP = 22, BOT = 128, W1 = 142, W2 = 164;
const SEG = { run: ['#e6ebf0', '正常'], bad: ['#f3c9c3', '出事'], wait: ['#f3dcb4', '等人'], fix: ['#fbeecb', '复位'], go: ['#d5e6f7', '恢复'] };
export const segD = (r, t) => (t < r.hit ? 'run' : r.stopped === null || t < r.stopped ? 'bad' : r.rst === null || t < r.rst ? 'wait' : r.plan && t >= (r.go ?? r.rst) ? 'go' : 'fix');
// 等人的那一段很长，横轴分三截：出事前后、等人、恢复，各占固定的宽度
const map = (r) => { const a = Math.max(0, r.hit - 12), s = r.stopped, q = r.rst ?? r.T, K = s === null ? [[a, L], [r.T, R]] : [[a, L], [s, L + 78], [Math.max(q, s + .1), L + 190], [Math.max(r.T, q + .2), R]], f = (v, i, j) => { const k = cl(K.findIndex((p, n) => n && v <= p[i]), 1, K.length - 1) || 1, n = v > K.at(-1)[i] ? K.length - 1 : k, [A, B] = [K[n - 1], K[n]]; return A[j] + (v - A[i]) / (B[i] - A[i]) * (B[j] - A[j]); }; return { a, K, x: (t) => cl(f(t, 0, 1), L, R), inv: (x) => f(x, 1, 0) }; };
export const tAtD = (r, x) => cl(map(r).inv(x), 0, r.T);
export function presChart(cv, r, t) {
  const g = begin(cv, 400, 212), M = map(r), Y = (v) => BOT - cl(v / 20, 0, 1) * (BOT - TOP), P = r.P, mix = P['back.mix'].v;
  const marks = [['run', M.a], ['bad', r.hit], ...(r.stopped === null ? [] : [['wait', r.stopped]]), ...(r.rst === null ? [] : [['fix', r.rst]]), ...(r.plan ? [['go', r.go ?? r.rst]] : [])], seg = marks.map(([k, a], i) => [k, M.x(a), marks[i + 1] ? M.x(marks[i + 1][1]) : R]);
  for (const [k, a, b] of seg) { g.fillStyle = SEG[k][0]; g.fillRect(a, TOP - 4, b - a, BOT - TOP + 4); }
  for (const v of [0, 10, 20]) { text(g, `${v}`, L - 6, Y(v), { a: 'right', c: SUB }); g.strokeStyle = 'rgba(90,104,117,.25)'; g.lineWidth = .7; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); } text(g, '压力 MPa', 4, 8, { a: 'left', b: 1 });
  g.setLineDash([5, 4]); g.strokeStyle = RED; g.lineWidth = 1.2; g.beginPath(); g.moveTo(L, Y(mix)); g.lineTo(R, Y(mix)); g.stroke(); g.setLineDash([]);
  const rec = r.rec, i0 = Math.floor(M.a / r.dt), n = Math.max(1, Math.floor((rec.length - i0) / 900)); g.strokeStyle = '#2f6fae'; g.lineWidth = 2.6; g.beginPath(); for (let i = i0, k = 0; i < rec.length; i += n, k++) g[k ? 'lineTo' : 'moveTo'](M.x(rec[i].t), Y(rec[i].p)); g.stroke();
  text(g, `没冲干净以前，掉到 ${mix} 以下就可疑`, R - 3, Y(mix) + 9, { a: 'right', c: RED, halo: '#fff' });
  // 两条带子：腔里的 IPA；门锁
  const lane = (y, name, get, col, lab) => { text(g, name, L - 6, y + 8, { a: 'right', b: 1 }); g.fillStyle = '#f1f4f7'; g.fillRect(L, y, R - L, 16); let s = i0; for (let i = i0 + 1; i <= rec.length; i++) { const e = i === rec.length; if (!e && get(rec[i]) === get(rec[s])) continue; const v = get(rec[s]), a = M.x(rec[s].t), b = e ? R : M.x(rec[i].t); if (v) { g.fillStyle = col[v]; g.fillRect(a, y, b - a + .4, 16); g.font = '600 12px system-ui'; const w = [lab[v][0], lab[v][1]].find((k) => k && b - a > g.measureText(k).width + 4); if (w) text(g, w, (a + b) / 2, y + 8.5, { b: 1, c: '#fff' }); } s = i; } };
  lane(W1, 'IPA', (q) => (q.v.door < .98 && q.liq <= 0 ? 0 : q.pull ? 3 : q.liq > 0 && !q.melted ? 1 : q.wl * 100 >= P['lim.ipa'].v ? 2 : 0), [0, '#12936a', '#6a55b0', RED], [0, ['液体，盖着沟', '液体'], ['化在气里，没冲净', '没冲净'], ['露出液面', '液面']]);
  lane(W2, '门', (q) => (q.v.pin > .97 ? 1 : q.v.door < .03 ? 3 : 2), [0, '#4b5a68', '#c2410c', '#8a97a3'], [0, ['锁着', '锁'], ['在动', ''], ['退出来了', '开']]);
  for (const [k, a, b] of seg) { g.font = '600 12px system-ui'; if (b - a > g.measureText(SEG[k][1]).width + 6) text(g, SEG[k][1], (a + b) / 2, TOP + 5, { b: 1, c: INK }); }
  const tags = [[r.hit, '出事', RED], [r.rst, '复位', '#7a5a12'], [r.go, '恢复', '#1f5f99']]; let last = -99; for (const [q, s, c] of tags) if (q !== null) { const x = M.x(q); g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, TOP - 4); g.lineTo(x, 184); g.stroke(); const X = cl(Math.max(x, last + 28), L + 12, R - 14); text(g, s, X, 191, { b: 1, c }); if (!(s === '复位' && r.go !== null && M.x(r.go) - x < 40)) text(g, `${Math.round(q - r.hit)} 秒`, X, 205, { c: SUB }); last = X; if (s === '复位') last += 6; }
  if (r.T - (r.go ?? r.rst ?? r.hit) > 20) text(g, `${Math.round(r.T - r.hit)} 秒`, R, 205, { a: 'right', c: SUB });
  const x = M.x(t); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 14); g.lineTo(x, 182); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, 14, 3.5, 0, 7); g.fill();
}
