// 记录页的图。画布宽度就是屏幕上的宽度，字号不随屏幕变；每张图只看传进来的记录，不存状态
import { begin, text, rr, COL, INK, SUB, LINE } from '../draw.js';
import { SIG, cellOf, fore } from './recorder.js';
export const ST = { run: '#8fb9de', stop: '#b3261e', idle: '#dde3e8' }, LC = { F_SC1: COL.sc1, F_WTR: COL.water, F_DHF: COL.dhf, F_IPA: COL.ipa }, LN = { F_SC1: 'SC1', F_WTR: '水', F_DHF: 'DHF', F_IPA: 'IPA' }, ONE = '#1f5f99', RED = '#b3261e';
const wide = (cv) => Math.max(300, cv.clientWidth || 360), clampX = (x, a, b) => Math.max(a, Math.min(b, x));
// 一班一条横带：在洗、停着、闲着；圆圈是第几次停机
export function strip(cv, R, sel) {
  const W = wide(cv), H = 92, g = begin(cv, W, H), L = 10, X = (t) => L + (W - 2 * L) * t / R.T, q = R.msgs.filter((m) => m.ev === 'state'); g.fillStyle = ST.idle; g.fillRect(L, 42, W - 2 * L, 22);
  q.forEach((m, i) => { const a = X(m.t), b = X(q[i + 1]?.t ?? R.T); g.fillStyle = ST[m.s]; g.fillRect(a, 42, Math.max(1, b - a), 22); });
  for (const w of R.wafers) { const a = X(w.t), b = X(w.end ?? R.T); g.fillStyle = '#fff'; g.fillRect(a - 1, 42, 2, 22); if ((b - a) > 14) text(g, w.n, (a + b) / 2, 76, { s: 13, c: SUB }); }
  const hit = []; let last = -99; for (const s of R.stops) { const x = X(s.t), cx = clampX(Math.max(x, last + 27), L + 12, W - L - 12); last = cx; g.strokeStyle = RED; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, 30); g.lineTo(x, 42); g.stroke(); g.beginPath(); g.arc(cx, 18, 12, 0, 7); g.fillStyle = s.n === sel ? RED : '#fff'; g.fill(); g.stroke(); text(g, s.n, cx, 18.5, { s: 13, b: 1, c: s.n === sel ? '#fff' : RED }); hit.push({ n: s.n, x: cx }); } return hit;
}
// 一样东西在 [a, b] 里的数：每段 { a, b, lo, hi }。mode：one 每秒一个数，mm 每秒最小和最大，all 每拍
function cells(R, j, a, b, mode, shot) {
  if (mode === 'all' && shot) return shot.rows.map((r, i) => ({ a: shot.t0 + i * .05, b: shot.t0 + (i + 1) * .05, lo: r[j], hi: r[j] })); const o = []; for (let t = Math.max(R.t0, Math.floor(a)); t <= Math.min(R.t0 + R.sec[j].length - 1, b); t++) { const [lo, hi, f] = cellOf(R.sec[j][t - R.t0]); o.push(mode === 'one' ? { a: t, b: t + 1, lo: f, hi: f } : { a: t, b: t + 1, lo, hi }); } return o;
}
const bitAt = (R, k, t) => { let x = 0; for (const c of R.chg) { if (c[0] > t + 1e-6) break; if (c[1] === k) x = c[2]; } return x; };
// 一格一样东西，共用一条时间轴。o = { a, b, mode, shot, cur, lanes, bits, lim(名), pt }
export function lanes(cv, R, o) {
  const W = wide(cv), LH = 74, BH = 21, L = 42, RR = 8, bits = o.shot ? o.bits : [], TP = 16, H = TP + o.lanes.length * LH + bits.length * BH + 34, g = begin(cv, W, H), X = (t) => L + (W - L - RR) * (t - o.a) / (o.b - o.a), y1 = H - 24;
  o.lanes.forEach((l, i) => {
    const t0 = TP + i * LH + 24, h = LH - 32, Y = (v) => t0 + h - h * (clampX(v, l.r[0], l.r[1]) - l.r[0]) / (l.r[1] - l.r[0]); text(g, l.n, L, t0 - 11, { s: 13, b: 1, a: 'left' }); const w = g.measureText(l.n).width; text(g, l.u, L + w + 6, t0 - 11, { s: 12, c: SUB, a: 'left' });
    if (l.k.length > 1) { let x = L + w + 48; for (const k of l.k) { g.strokeStyle = LC[k]; g.lineWidth = 3; g.beginPath(); g.moveTo(x, t0 - 11); g.lineTo(x + 13, t0 - 11); g.stroke(); text(g, LN[k], x + 17, t0 - 11, { s: 12, c: INK, a: 'left' }); x += 24 + g.measureText(LN[k]).width + 8; } }
    g.strokeStyle = LINE; g.lineWidth = 1; for (const v of [l.r[0], l.hi ?? l.r[1]]) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - RR, Y(v)); g.stroke(); text(g, v, L - 5, Y(v), { s: 11, c: SUB, a: 'right' }); }
    if (l.lim) { const y = Y(o.lim(l.lim)); g.setLineDash([5, 4]); g.strokeStyle = RED; g.beginPath(); g.moveTo(L, y); g.lineTo(W - RR, y); g.stroke(); g.setLineDash([]); text(g, `报警线 ${o.lim(l.lim)}`, W - RR - 2, y - 8, { s: 11, c: SUB, a: 'right', halo: '#fff' }); }
    g.save(); g.beginPath(); g.rect(L, t0 - 3, W - L - RR, h + 6); g.clip();
    for (const k of l.k) {
      const C = cells(R, SIG.indexOf(k), o.a, o.b, o.mode, o.shot), c = l.k.length > 1 ? LC[k] : ONE; if (!C.length) continue;
      if (o.mode === 'mm') { g.fillStyle = c; g.globalAlpha = o.b - o.a < 60 ? .28 : .55; for (const q of C) { if (q.hi === q.lo) continue; const x = X(q.a), x2 = Math.max(x + 1, X(q.b)); g.fillRect(x, Y(q.hi), x2 - x, Math.max(1, Y(q.lo) - Y(q.hi))); } g.globalAlpha = 1; }
      g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); C.forEach((q, n) => { const m = o.mode === 'mm' ? q.hi : q.lo; if (o.mode === 'one') { n ? g.lineTo(X(q.a), Y(m)) : g.moveTo(X(q.a), Y(m)); } else { n ? g.lineTo(X(q.a), Y(m)) : g.moveTo(X(q.a), Y(m)); g.lineTo(X(q.b), Y(m)); } }); g.stroke();
      if (o.mode === 'one' && o.b - o.a < 60) { g.fillStyle = c; for (const q of C) { g.beginPath(); g.arc(X(q.a), Y(q.lo), 3.5, 0, 7); g.fill(); } }
    } g.restore();
  });
  bits.forEach((k, i) => { const y = TP + o.lanes.length * LH + i * BH + 6, x0 = Math.max(o.a, 0), ch = R.chg.filter((c) => c[1] === k && c[0] > x0 && c[0] <= o.b), E = [[x0, bitAt(R, k, x0)], ...ch.map((c) => [c[0], c[2]]), [o.b, 0]]; g.fillStyle = '#eef1f4'; g.fillRect(L, y + 2, W - L - RR, BH - 6); g.fillStyle = '#7f93a6'; for (let n = 0; n < E.length - 1; n++) if (E[n][1]) g.fillRect(X(E[n][0]), y + 2, Math.max(1, X(E[n + 1][0]) - X(E[n][0])), BH - 6); text(g, o.pt[k], L + 4, y + BH / 2, { s: 12, a: 'left', halo: '#fff' }); });
  for (const s of R.stops) if (s.t >= o.a && s.t <= o.b) { g.strokeStyle = RED; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(s.t), 17); g.lineTo(X(s.t), y1); g.stroke(); const x = clampX(X(s.t), L + 9, W - RR - 9); g.beginPath(); g.arc(x, 9, 8.5, 0, 7); g.fillStyle = RED; g.fill(); text(g, s.n, x, 9.5, { s: 11, b: 1, c: '#fff' }); }
  const sp = o.b - o.a, st = [1, 2, 5, 10, 30, 60, 120, 300, 600, 900].find((x) => sp / x <= (W < 500 ? 5 : 9)) || 1800, z = o.shot ? o.shot.t0 + o.shot.at * .05 : 0; for (let t = Math.ceil((o.a - z) / st) * st + z; t <= o.b; t += st) { const q = Math.round((t - z) * 10) / 10; g.strokeStyle = LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(X(t), y1); g.lineTo(X(t), y1 + 4); g.stroke(); text(g, o.shot ? (q > 0 ? '+' : '') + q : `${Math.round(q / 60)} 分`, clampX(X(t), L, W - 18), y1 + 13, { s: 12, c: SUB }); }
  if (o.cur !== null) { g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(X(o.cur), 14); g.lineTo(X(o.cur), y1); g.stroke(); }
  return { at: (px) => clampX(o.a + (px / cv.clientWidth * W - L) / (W - L - RR) * (o.b - o.a), o.a, o.b), read: (t) => o.lanes.flatMap((l) => l.k.map((k) => { const C = cells(R, SIG.indexOf(k), o.a, o.b, o.mode, o.shot), q = C.findLast((c) => c.a <= t + 1e-9) || C[0]; return [LN[k] || l.n, q.lo === q.hi ? String(+q.hi.toFixed(2)) : `${+q.lo.toFixed(2)}～${+q.hi.toFixed(2)}`, l.u]; })) };
}
// 每片一个点：SC1 切换阀走了几秒。n：只看到第几片，后面用虚线估
export function wear(cv, R, n, near, lim) {
  const W = wide(cv), H = 250, g = begin(cv, W, H), L = 40, RR = 12, T = 26, Bt = 34, N = Math.max(R.wafers.length, 8), lo = .4, hi = 1.15, X = (i) => L + 14 + (W - L - RR - 28) * (i - 1) / (N - 1), Y = (v) => H - Bt - (H - Bt - T) * (v - lo) / (hi - lo), see = R.wafers.filter((w) => w.n <= n && w.dv > 0), f = fore(see, lim);
  text(g, '秒', L - 6, 12, { s: 12, c: SUB, a: 'right' }); for (const v of [.4, .6, .8, 1]) { g.strokeStyle = LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - RR, Y(v)); g.stroke(); text(g, v.toFixed(1), L - 6, Y(v), { s: 12, c: SUB, a: 'right' }); }
  for (const [v, s, c] of [[lim, `${lim} 秒：超时报警`, RED], [near, `${near} 秒：提醒保养`, '#9a6200']]) { g.strokeStyle = c; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - RR, Y(v)); g.stroke(); g.setLineDash([]); text(g, s, L + 4, Y(v) + (v === lim ? -10 : 11), { s: 12, a: 'left', halo: '#fff' }); }
  if (f) { const e = Math.min(N, f.hit); g.strokeStyle = ONE; g.lineWidth = 2; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(X(1), Y(f.at(1))); g.lineTo(X(e), Y(Math.min(hi, f.at(e)))); g.stroke(); g.setLineDash([]); }
  for (const w of R.wafers) { if (w.n > n) { text(g, w.n, X(w.n), H - 18, { s: 12, c: '#a3adb7' }); continue; } text(g, w.n, X(w.n), H - 18, { s: 12, c: SUB }); if (!(w.dv > 0)) { text(g, '卡住', X(w.n), Y(.5), { s: 12 }); continue; } g.beginPath(); g.arc(X(w.n), Y(w.dv), 5, 0, 7); g.fillStyle = w.dv >= lim || (w.alm && w.dv > near) ? RED : ONE; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
  text(g, '第几片', W - RR, H - 5, { s: 12, c: SUB, a: 'right' }); return f;
}
