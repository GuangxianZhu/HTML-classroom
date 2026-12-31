// 第 5 章的画面：两种降压对比、故障矩阵、控制程序的时序图。只看传进来的东西，自己不存状态
import { begin, text, INK, SUB } from '../draw.js';
import { recAt } from './model.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), RED = '#b3261e', HOT = '#c2410c', BLUE = '#2f6fae', GREEN = '#12936a';
export const END = { ok: ['#dcefe3', '○', '#0b6b3a'], mark: ['#fbe7a8', '△', '#5f4700'], seal: ['#8fc1ea', '关', '#0d3557'], back: ['#dfe5ea', '退', '#334251'], wet: ['#cfc3ea', '湿', '#3c2a6b'], lost: ['#f0b27a', '损', '#5a2a00'], bad: ['#b3261e', '✕', '#fff'] };

// 把控制器和设备的一次运行，换成剖面图、压力-温度图认得的样子
export function viewDry(SP, tb, r) {
  const { P, R, S } = SP, keys = R.steps.map((s) => s.key), seen = keys.filter((k) => r.seg[k] != null), V = P['cham.v'].v / 1e3, on = (x) => x > .5;
  r.dt = P.scan.v; r.tb = tb; r.steps = seen.map((k, i) => ({ ...R.steps.find((s) => s.key === k), t0: r.seg[k], t1: i + 1 < seen.length ? r.seg[seen[i + 1]] : r.T, sec: 1 }));
  r.liar = r.list.some((f) => /^gauge/.test(f)); r.hotLiar = r.list.includes('tempHigh');
  r.rec = r.rec.map(({ t, I, O, rk, act: a, sp, x }) => ({ t, O, sp: ['down', 'open'].includes(rk) && r.small ? 0 : sp, si: seen.indexOf(rk), p: x.p, T: x.T, Tf: x.Tf, Tw: x.Tw, rho: x.m / V, liq: x.liq, all: x.all, w: x.w, wl: x.wl, pc: x.pc, co2: x.dome ? 'dome' : '', dew: x.dew, pull: x.pull, free: x.free, melted: x.melted, ppm: x.ppm, say: a ? S.acts[a]?.n || '死机' : '', v: { door: x.door, pin: x.pin, low: on(x.low), side: on(x.side), ex: on(x.ex), sv: on(x.sv), pump: on(x.pump), heat: x.heat, fin: x.fin, A: I.P_A, B: I.P_B, ta: I.T_A } }));
  return r;
}

// 一、同一台机器，两种降压：看着温度 / 只看时间。横轴是降压开始以后的秒数
export function downs(cv, P, A) {
  const W = 400, H = 300, g = begin(cv, W, H), L = 44, R = 392, T = Math.max(40, ...A.map((r) => r.pts.at(-1).t)), X = (t) => L + t / T * (R - L), box = (y, h) => { g.fillStyle = '#f4f7f9'; g.fillRect(L, y, R - L, h); };
  const t0 = 24, th = 130, p0 = 182, ph = 84, Yt = (v) => t0 + th - clamp((v - 10) / 80) * th, Yp = (v) => p0 + ph - clamp(v / 17) * ph; box(t0, th); box(p0, ph);
  const crit = P['co2.tc'].v, need = crit + P['lim.dt'].v, line = (y, s, c, x = R - 4) => { g.strokeStyle = c; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.setLineDash([]); text(g, s, x, y + 9, { a: 'right', c, halo: '#f4f7f9' }); };
  g.fillStyle = 'rgba(179,38,30,.08)'; g.fillRect(L, Yt(crit), R - L, t0 + th - Yt(crit));
  for (let v = 20; v <= 80; v += 20) text(g, `${v}`, L - 5, Yt(v), { a: 'right', c: SUB }); for (const v of [0, 8, 16]) text(g, `${v}`, L - 5, Yp(v), { a: 'right', c: SUB }); text(g, '温度 ℃', L, 11, { a: 'left', b: 1 }); text(g, '压力 MPa', L, p0 - 11, { a: 'left', b: 1 });
  line(Yt(need), `要求：不低于 ${need.toFixed(1)}`, '#7a5a12'); line(Yt(crit), `临界 ${crit}`, RED); line(Yp(P['co2.pc'].v), `临界 ${P['co2.pc'].v}`, RED);
  for (const r of A) for (const [k, Y] of [['T', Yt], ['p', Yp]]) { g.strokeStyle = r.time ? HOT : BLUE; g.lineWidth = 2.6; g.setLineDash(r.time ? [7, 3] : []); g.beginPath(); r.pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q.t), Y(q[k]))); g.stroke(); g.setLineDash([]); if (r.line != null) { const q = r.pts.reduce((a, b) => (Math.abs(b.t - r.line) < Math.abs(a.t - r.line) ? b : a)), x = X(q.t), y = Y(q[k]); g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); if (k === 'T') text(g, '撞线', x + 11, y + 2, { a: 'left', b: 1, c: RED, halo: '#fff' }); } }
  const n = T > 200 ? 50 : T > 90 ? 20 : 10; for (let t = 0; t <= T; t += n) text(g, `${t}`, X(t), p0 + ph + 10, { c: SUB }); text(g, '降压开始以后（秒）', R, p0 + ph + 26, { a: 'right', c: SUB });
  let x = 150; for (const [s, c, d] of [['看着温度降', BLUE, []], ['只看时间', HOT, [7, 3]]]) { g.strokeStyle = c; g.lineWidth = 3; g.setLineDash(d); g.beginPath(); g.moveTo(x, 11); g.lineTo(x + 26, 11); g.stroke(); g.setLineDash([]); text(g, s, x + 31, 11, { a: 'left', b: 1, c }); x += 128; }
}

// 二、故障矩阵
const LX = 112, TOP = 26, RH = 23, GAP = 7;
const layout = (S) => { const rows = []; let y = TOP, g = null; for (const f in S.faults) { if (g && S.faults[f].g !== g) y += GAP; g = S.faults[f].g; rows.push({ f, y }); y += RH; } return { rows, H: y + 4, cw: (400 - LX - 4) / S.cols.length }; };
export function matrix(cv, S, cells, sel) {
  const { rows, H, cw } = layout(S), g = begin(cv, 400, H), X = (i) => LX + i * cw; S.cols.forEach((c, k) => text(g, c.s, X(k) + cw / 2, 12, { b: sel?.c === c.k, c: sel?.c === c.k ? INK : SUB }));
  for (const { f, y } of rows) { const on = sel?.f === f; text(g, S.faults[f].n, LX - 5, y + RH / 2, { a: 'right', b: on, c: on ? INK : SUB }); S.cols.forEach((c, k) => { const e = cells[f][k]; g.fillStyle = END[e[0]][0]; g.fillRect(X(k) + .7, y + .7, cw - 1.4, RH - 1.4); text(g, END[e[0]][1], X(k) + cw / 2, y + RH / 2 + .5, { c: END[e[0]][2], b: 1 }); }); }
  if (sel) { const k = S.cols.findIndex((c) => c.k === sel.c), r = rows.find((q) => q.f === sel.f); if (r && k >= 0) { g.strokeStyle = INK; g.lineWidth = 2.4; g.strokeRect(X(k), r.y, cw, RH); } }
}
export function matrixHit(S, x, y) { const { rows, cw } = layout(S), r = rows.find((q) => y >= q.y && y < q.y + RH), k = Math.floor((x - LX) / cw); return r && k < S.cols.length ? { f: r.f, c: S.cols[Math.max(0, k)].k } : null; }

// 三、时序图：真实压力、两只表各说什么、目标、温度、各个输出，红虚线是坏的那一刻
export const GX = 64;
export const GW = 330;
export const winOf = (r, t, z) => { if (!z) return [0, r.T]; const c = r.hit ?? r.seg.down ?? 0, w = Math.min(40, r.T), a = clamp(c - 8, 0, r.T - w); return t < a || t > a + w ? [clamp(t - w / 2, 0, r.T - w), clamp(t - w / 2, 0, r.T - w) + w] : [a, a + w]; };
const ROWS = [['锁销', 'Y_LK', (q) => q.v.pin > .97], ['下面进气', 'Y_LOW', (q) => q.v.low], ['侧面进气', 'Y_SIDE', (q) => q.v.side], ['排气', 'Y_EX', (q) => q.v.ex], ['慢放阀开', '!Y_SV', (q) => q.v.sv], ['高压泵', 'Y_PMP', (q) => q.v.pump], ['加热', 'Y_HT', (q) => q.v.heat]];
export function live(cv, r, t, z) {
  const H = 366, g = begin(cv, 400, H), [a, b] = winOf(r, t, z), X = (k) => GX + (k - a) / (b - a) * GW, E = r.rec.filter((q, i) => q.t >= a - .3 && q.t <= b + .3 && (z || i % 5 === 0)), box = (y, h) => { g.fillStyle = '#f1f4f7'; g.fillRect(GX, y, GW, h); }, name = (s, y, k = {}) => text(g, s, GX - 5, y, { a: 'right', ...k }), inX = (f) => { g.save(); g.beginPath(); g.rect(GX, 0, GW, H); g.clip(); f(); g.restore(); };
  const bars = (y, h, get, col, lab) => inX(() => { let s = 0; for (let i = 1; i <= E.length; i++) if (i === E.length || get(E[i]) !== get(E[s])) { const v = get(E[s]), x = X(E[s].t), w = X((E[i] || E.at(-1)).t) - x + .4; if (v) { g.fillStyle = col(v); g.fillRect(x, y, w, h); if (lab) { g.font = '600 12px system-ui'; const n = [lab(v), lab(v).slice(0, 2)].find((k) => w > g.measureText(k).width + 4); if (n) text(g, n, x + w / 2, y + h / 2 + .5, { b: 1, c: '#fff' }); } } s = i; } });
  name('步骤', 10); bars(2, 17, (q) => q.si + 1, (v) => (v % 2 ? '#5b6875' : '#7a8896'), (v) => r.steps[v - 1].name);
  const curve = (y, h, get, max, c, w = 2.2, d = []) => inX(() => { g.setLineDash(d); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); let pen = 0; for (const q of E) { const v = get(q); if (v == null) { pen = 0; continue; } g[pen ? 'lineTo' : 'moveTo'](X(q.t), y + h - clamp(v / max) * h); pen = 1; } g.stroke(); g.setLineDash([]); });
  const lim = (y, s, c = RED) => { g.strokeStyle = c; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(GX, y); g.lineTo(GX + GW, y); g.stroke(); g.setLineDash([]); text(g, s, GX + 3, y - 7, { a: 'left', c, halo: '#f1f4f7' }); };
  box(24, 74); lim(98 - r.P['co2.pc'].v / 20 * 74, `临界 ${r.P['co2.pc'].v}`); curve(24, 74, (q) => (q.sp > 0 ? q.sp : null), 20, '#7b8894', 1.4, [2, 3]); curve(24, 74, (q) => q.p, 20, BLUE, 3); if (r.liar) curve(24, 74, (q) => (q.t >= r.hit ? q.v.A : null), 20, HOT, 2, [6, 3]); name('压力', 38, { b: 1 }); name('MPa', 54, { c: SUB }); name('0～20', 70, { c: SUB }); if (r.liar) text(g, '橙虚线：表 A 说的', GX + GW - 4, 33, { a: 'right', c: HOT, halo: '#f1f4f7' });
  box(104, 60); lim(164 - r.P['co2.tc'].v / 120 * 60, `临界 ${r.P['co2.tc'].v}`); if (r.hotLiar) curve(104, 60, (q) => (q.t >= r.hit ? q.v.ta : null), 120, '#8b6fc0', 2, [6, 3]); curve(104, 60, (q) => q.T, 120, HOT, 2.6); name('温度', 118, { b: 1 }); name('℃', 134, { c: SUB }); name('0～120', 150, { c: SUB }); if (r.hotLiar) text(g, '紫虚线：温度计 A 说的', GX + GW - 4, 156, { a: 'right', c: '#6a4fa3', halo: '#f1f4f7' });
  ROWS.forEach(([n, y, f], i) => { const Y = 170 + i * 18; box(Y, 14); name(n, Y + 7.5); bars(Y + 2, 6, (q) => (y[0] === '!' ? !q.O[y.slice(1)] : q.O[y]) ? 1 : 0, () => '#33475b'); bars(Y + 9, 4, (q) => (f(q) ? 1 : 0), () => GREEN); });
  const y1 = 170 + ROWS.length * 18; box(y1, 14); name('液面', y1 + 7.5, { b: 1 }); bars(y1, 14, (q) => (q.pull ? 2 : q.liq > 0 && !q.melted ? 1 : 0), (v) => (v === 2 ? RED : 'rgba(18,147,106,.75)'), (v) => (v === 2 ? '拉墙' : '在墙顶上面')); box(y1 + 18, 14); name('应对', y1 + 25.5, { b: 1 }); bars(y1 + 18, 14, (q) => q.say || '', () => HOT, (v) => v);
  const end = y1 + 34, T = b - a, n = T > 400 ? 100 : T > 220 ? 50 : T > 90 ? 20 : T > 30 ? 5 : 2; for (let k = Math.ceil(a / n) * n; k <= b - T * .02; k += n) text(g, `${k}`, X(k), end + 8, { c: SUB }); name('秒', end + 8, { c: SUB });
  if (r.hit != null && r.hit >= a && r.hit <= b) { g.strokeStyle = RED; g.lineWidth = 1.8; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(r.hit), 20); g.lineTo(X(r.hit), end); g.stroke(); g.setLineDash([]); text(g, '坏', X(r.hit) + (X(r.hit) > 370 ? -8 : 8), 90, { b: 1, c: RED, halo: '#fff' }); }
  g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(t), 0); g.lineTo(X(t), end); g.stroke();
}
