// 交接页的画面：从上往下看的两只腔和机械手，下面一张“片上的 IPA + 信号”图。只由一次运行的记录和时间决定，不存状态。
import { begin, text, rr, COL, INK, SUB, LINE } from '../draw.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), RO = 40, WX = 96, WY = 108, DX = 308, D_IN = 70, D_OUT = 178, HY = 272;
export const recOf = (r, t) => r.rec[cl(Math.round((t - r.rec[0].t) / .1), 0, r.rec.length - 1)];
export function stageOf(q, r) {
  if (/^(safe)$/.test(q.step) || (r.end === 'call' && r.hit !== null && q.t > r.hit && (q.where !== 'wet' || q.h.e > .02))) return 'stuck'; if (/^(again|soak)/.test(q.step)) return 'soak'; if (q.h.trip === 'back') return 'back'; if (q.d.fin > 0 && q.where === 'dry') return 'up'; if (q.where === 'dry') return /放下/.test(q.h.n) ? 'put' : 'tray';
  if (q.where === 'hand') return /湿洗腔|抬起|缩回/.test(q.h.n) && q.h.x < .02 ? 'pick' : /放下|伸进|看干/.test(q.h.n) ? 'put' : 'carry'; if (/^ipa/.test(q.step)) return 'ipa'; if (q.step === 'puddle') return 'puddle'; if (/^(stop|down|release)$/.test(q.step)) return 'stop'; if (q.step === 'offer') return 'pick'; return 'rinse';
}
const metal = (g, x0, x1) => { const q = g.createLinearGradient(x0, 0, x1, 0); [[0, '#8e99a4'], [.3, '#e3e8ed'], [.6, '#b6c0c9'], [1, '#86919c']].forEach(([k, c]) => q.addColorStop(k, c)); return q; };
function wafer(g, x, y, ml, ipa, water, a, spin) {                          // 片子：灰底，上面那层液体越厚颜色越实
  g.beginPath(); g.arc(x, y, RO, 0, 7); const q = g.createLinearGradient(x - RO, y - RO, x + RO, y + RO); q.addColorStop(0, '#6f7d8c'); q.addColorStop(.5, '#a9b5c1'); q.addColorStop(1, '#5d6a78'); g.fillStyle = q; g.fill();
  g.save(); g.clip(); g.translate(x, y); g.rotate(spin); g.strokeStyle = 'rgba(40,52,66,.35)'; g.lineWidth = .6; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 9, -RO); g.lineTo(i * 9, RO); g.moveTo(-RO, i * 9); g.lineTo(RO, i * 9); g.stroke(); } g.restore();
  if (ml > .3) { g.globalAlpha = cl(.3 + ml / 30, 0, .85); g.beginPath(); g.arc(x, y, RO - .5, 0, 7); g.fillStyle = water ? COL.water : ipa ? COL.ipa : COL.water; g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(x - 3, y - 3, RO - 10, 3.5, 4.5); g.stroke(); }
  g.beginPath(); g.arc(x, y, RO, 0, 7); g.strokeStyle = '#3b4753'; g.lineWidth = 1; g.stroke();
}
export function scene(cv, r, t, a) {
  const g = begin(cv, 400, 352), q = recOf(r, t), w = q.w, h = q.h, d = q.d;
  // 湿洗腔
  rr(g, 14, 22, 164, 172, 8); g.fillStyle = metal(g, 14, 178); g.fill(); rr(g, 20, 28, 152, 160, 5); g.fillStyle = '#e9eef2'; g.fill(); rr(g, 62, 184, 68, 12, 2); g.fillStyle = '#f4f6f8'; g.fill();
  [['org', 70], ['water', 63], ['acid', 56], ['base', 49]].forEach(([k, R]) => { const up = w[k] > .5, on = w.gap === k; g.beginPath(); g.arc(WX, WY, R, 0, 7); g.lineWidth = 4.5; g.strokeStyle = up ? (on ? '#e79a1c' : '#74818e') : '#ccd5dc'; g.stroke(); });
  for (let i = 0; i < 6; i++) { const u = i * Math.PI / 3 + .3, R = RO + 3 + (1 - w.clamp) * 4; g.beginPath(); g.arc(WX + Math.cos(u) * R, WY + Math.sin(u) * R, 3, 0, 7); g.fillStyle = w.clamp > .99 ? '#2b3642' : '#e79a1c'; g.fill(); }
  const spin = w.rpm > 1 ? a * (2 + w.rpm / 150) : 0; if (q.where === 'wet') wafer(g, WX, WY, q.ml, w.ipa > .5, w.fw > 0, a, spin);
  if (q.where === 'wet' && w.rpm > 80 && (w.fw > 0 || w.fi > 0)) { g.fillStyle = w.fw > 0 ? COL.water : COL.ipa; for (let i = 0; i < 18; i++) { const u = i * .35 + a * 5, R = RO + 3 + ((i * .37 + a * 3) % 1) * 12; g.beginPath(); g.arc(WX + Math.cos(u) * R, WY + Math.sin(u) * R, 1.2, 0, 7); g.fill(); } }
  { const u = -2.35 + (1 - w.a2) * -.95, px = 30, py = 38, L = Math.hypot(WX - px, WY - py), k = Math.atan2(WY - py, WX - px) - (1 - w.a2) * .95, nx = px + Math.cos(k) * L, ny = py + Math.sin(k) * L; g.lineWidth = 6; g.strokeStyle = '#5b6773'; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#d6dde3'; g.stroke(); g.beginPath(); g.arc(px, py, 6, 0, 7); g.fillStyle = '#5b6773'; g.fill(); g.beginPath(); g.arc(nx, ny, w.fw > 0 || w.fi > 0 ? 6 : 4, 0, 7); g.fillStyle = w.fw > 0 ? COL.water : w.fi > 0 ? COL.ipa : '#5b6773'; g.fill(); }
  text(g, '湿洗腔', 96, 12, { b: 1, s: 13 });
  // 干燥腔：厚壁钢块，托盘带着门板进出
  const ty = D_OUT + (D_IN - D_OUT) * d.door, inside = d.door > .5;
  const tray = () => { rr(g, DX - 49, ty - 46, 98, 94, 6); g.fillStyle = metal(g, DX - 49, DX + 49); g.fill(); g.strokeStyle = '#6c7884'; g.lineWidth = 1; g.stroke(); rr(g, DX - 60, ty + 48, 120, 11, 2); g.fillStyle = '#7b8793'; g.fill(); g.stroke(); if (q.where === 'dry') wafer(g, DX, ty, q.ml, 1, 0, a, 0); else if (d.dry || d.prev) wafer(g, DX, ty, 0, 0, 0, a, 0); };
  if (!inside) tray(); rr(g, 228, 18, 160, 104, 6); g.fillStyle = metal(g, 228, 388); g.fill(); g.strokeStyle = '#5f6b77'; g.lineWidth = 1.2; g.stroke();
  if (inside) { rr(g, 252, 22, 112, 97, 4); g.fillStyle = '#3f4b57'; g.fill(); tray(); g.globalAlpha = .3; rr(g, 228, 18, 160, 104, 6); g.fillStyle = '#8996a3'; g.fill(); g.globalAlpha = 1; } else { rr(g, 256, 108, 104, 14, 2); g.fillStyle = '#3f4b57'; g.fill(); }
  for (const x of [240, 376]) for (const y of [32, 62, 92]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#6a7682'; g.fill(); g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fillStyle = '#aab5bf'; g.fill(); }
  for (const s of [-1, 1]) { const x = DX + s * (74 - 12 * d.pin); rr(g, x - 9, 118, 18, 10, 2); g.fillStyle = d.pin > .97 ? '#0b6b3a' : '#e79a1c'; g.fill(); g.strokeStyle = '#4c5864'; g.stroke(); }
  if (d.p > .15 && q.where === 'dry') { g.fillStyle = 'rgba(70,130,190,.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(258 + (i * 37 + a * 14) % 100, 28 + (i * 53 + a * 9) % 84, 2.4, 0, 7); g.fill(); } }
  const say = d.alm ? '报警，不能收' : d.prev ? '上一片还在里面' : d.dry && q.where !== 'dry' ? '等人取走干片' : q.where === 'dry' ? (d.fin > 0 ? `升压 ${d.p.toFixed(1)} MPa` : inside ? '上锁' : '托盘') : '准备好了'; text(g, '干燥腔', 232, 9, { b: 1, s: 13, a: 'left' }); text(g, say, 280, 9, { s: 12, a: 'left', c: d.alm ? '#b3261e' : d.prev || d.dry ? '#744c00' : '#0b6b3a', b: 1 });
  // 滑轨、机械手
  rr(g, 40, 326, 324, 12, 3); g.fillStyle = metal(g, 40, 364); g.fill(); g.strokeStyle = '#7b8792'; g.beginPath(); g.moveTo(44, 332); g.lineTo(360, 332); g.stroke();
  const hx = WX + (DX - WX) * h.x / 1.2, to = h.x < .6 ? WY : D_OUT, y = HY + (to - HY) * h.e / .5, wet = h.use === 'W', bad = r.hit !== null && q.t >= r.hit && /^(rob|pwr)/.test(r.o.f);
  const fork = (yy, c, on) => { g.globalAlpha = on ? 1 : .45; g.strokeStyle = '#4c5864'; g.lineWidth = 11; g.beginPath(); g.moveTo(hx, 318); g.lineTo(hx, yy + 30); g.stroke(); g.strokeStyle = '#cfd7de'; g.lineWidth = 7; g.stroke(); for (const [cc, l] of [['#4c5864', 11], [c, 8]]) { g.strokeStyle = cc; g.lineWidth = l; g.beginPath(); g.moveTo(hx - 24, yy - 26); g.lineTo(hx - 24, yy + 14); g.quadraticCurveTo(hx - 24, yy + 32, hx, yy + 32); g.quadraticCurveTo(hx + 24, yy + 32, hx + 24, yy + 14); g.lineTo(hx + 24, yy - 26); g.stroke(); } g.globalAlpha = 1; };
  const C = { W: '#7cc7ac', D: '#e2e6ea' }; fork(y, C[h.use], 1); if (q.where === 'wet' && h.e > .1 && h.x < .02) wafer(g, WX, WY, q.ml, w.ipa > .5, w.fw > 0, a, spin); if (q.where === 'dry' && h.e > .1 && h.x > 1.1) wafer(g, DX, ty, q.ml, 1, 0, a, 0); if (d.dry && h.e > .1 && h.x > 1.1) wafer(g, DX, ty, 0, 0, 0, a, 0); if (h.W || h.D) wafer(g, hx, y, q.ml * (h.W && !h.W.dry ? 1 : 0), 1, 0, a, 0);
  rr(g, hx - 26, 314, 52, 34, 6); g.fillStyle = bad ? '#b3261e' : '#3b4856'; g.fill(); text(g, bad ? (r.o.f === 'robSlow' ? '变慢' : '停住') : wet ? '湿手' : '干手', hx, 331, { c: '#fff', s: 13, b: 1 });
}
export const NX = 74, NW = 318, G0 = 14, G1 = 124, SIG = 146, RH = 19;
const X = (r, t) => NX + (t - r.rec[0].t) / (r.rec.at(-1).t - r.rec[0].t) * NW;
export const tOf = (r, px) => r.rec[0].t + cl((px - NX) / NW) * (r.rec.at(-1).t - r.rec[0].t);
const BAND = { rinse: '#d8e9f8', soak: '#d8e9f8', ipa: '#d5efe5', puddle: '#b9e3d2', stop: '#fbeecb', pick: '#f8e2b0', carry: '#f5d596', put: '#f8e2b0', tray: '#f3cdb0', up: '#dfe3ee', back: '#f0c6c0', stuck: '#efb3ab' };
export function chart(cv, r, t, IO, need, cover) {
  const H = SIG + IO.length * RH + 24, g = begin(cv, 400, H), R = r.rec, top = 40, Y = (m) => G1 - cl(m / top) * (G1 - G0); let k = null, x0 = NX; const runs = [];
  for (const q of R) { const s = stageOf(q, r); if (s !== k) { if (k) runs.push([k, x0, X(r, q.t)]); k = s; x0 = X(r, q.t); } } runs.push([k, x0, NX + NW]); for (const [s, a, b] of runs) { g.fillStyle = BAND[s]; g.fillRect(a, G0, b - a + .3, G1 - G0); }
  for (const m of [0, 20, 40]) { text(g, m + ' mL', NX - 6, Y(m), { a: 'right', s: 12, c: SUB }); g.strokeStyle = 'rgba(90,104,117,.3)'; g.lineWidth = .7; g.beginPath(); g.moveTo(NX, Y(m)); g.lineTo(NX + NW, Y(m)); g.stroke(); }
  g.setLineDash([4, 3]); g.strokeStyle = '#b3261e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(NX, Y(need)); g.lineTo(NX + NW, Y(need)); g.stroke(); g.setLineDash([]); text(g, `升压时至少 ${need} mL`, NX + 4, Y(need) - 9, { a: 'left', s: 12, c: '#b3261e', halo: '#fff' });
  g.beginPath(); R.forEach((q, i) => { const x = X(r, q.t), y = Y(q.where === 'done' ? 0 : q.ml); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.strokeStyle = '#0b5f45'; g.lineWidth = 2.2; g.stroke(); text(g, '片上液体', 4, G0 + 34, { a: 'left', s: 12, b: 1 });
  IO.forEach((s, i) => { const y = SIG + i * RH; text(g, s.short, NX - 6, y + 6, { a: 'right', s: 12 }); g.fillStyle = '#eef1f4'; g.fillRect(NX, y, NW, 12); let on = null; g.fillStyle = s.red || /L_WET|L_BACK/.test(s.tag) ? '#b3261e' : '#1f6f9f'; R.forEach((q, j) => { const v = typeof s.on === 'function' ? s.on(q) : q.L[s.tag]; if (v && on === null) on = q.t; if ((!v || j === R.length - 1) && on !== null) { g.fillRect(X(r, on), y, Math.max(2, X(r, q.t) - X(r, on)), 12); on = null; } }); });
  const T = R.at(-1).t - R[0].t, st = T > 120 ? 30 : T > 50 ? 10 : 5; for (let s = 0; s <= T; s += st) text(g, `${s}`, X(r, R[0].t + s), H - 9, { s: 11, c: SUB }); text(g, '秒', 30, H - 9, { s: 11, c: SUB });
  if (r.hit !== null) { g.setLineDash([3, 3]); g.strokeStyle = '#b3261e'; g.lineWidth = 1.5; const x = X(r, r.hit); g.beginPath(); g.moveTo(x, 4); g.lineTo(x, H - 18); g.stroke(); g.setLineDash([]); text(g, '坏在这里', cl(x, NX + 26, NX + NW - 26), 7, { s: 11, c: '#b3261e', b: 1 }); }
  if (r.cutAt !== null && r.cutAt !== r.hit) { g.setLineDash([3, 3]); g.strokeStyle = '#b3261e'; g.lineWidth = 1.2; const x = X(r, r.cutAt); g.beginPath(); g.moveTo(x, 4); g.lineTo(x, H - 18); g.stroke(); g.setLineDash([]); text(g, '断线', cl(x, NX + 14, NX + NW - 14), 7, { s: 11, c: '#b3261e', b: 1 }); }
  const x = X(r, t); g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, G0 - 2); g.lineTo(x, H - 18); g.stroke();
}
