// 全部画面。每个函数只看传进来的 sim 和 t，自己不存状态；a 是动画用的秒数（飞沫、转动），暂停时不变
import { MEDS, MED_NAME, RINGS, DEST_NAME, EXH_NAME, stateAt } from './core.js';
import { filmAt, thin, swap } from './film.js';

export const COL = { sc1: '#8a3fc0', water: '#2f8fe0', dhf: '#d9562b', ipa: '#12936a' };
export const INK = '#1c2733', SUB = '#5b6875', LINE = '#c9d1d9', FONT = 'system-ui,-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const blend = (fr, a = 1) => { const c = [0, 0, 0]; let s = 0; for (const m of MEDS) { const w = fr[m] || 0, k = rgb(COL[m]); s += w; for (let i = 0; i < 3; i++) c[i] += k[i] * w; } return s ? `rgba(${c.map((x) => Math.round(x / s)).join(',')},${a})` : `rgba(120,140,160,${a})`; };
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pick = (fr, r) => { for (const m of MEDS) { r -= fr[m] || 0; if (r <= 0) return m; } return 'water'; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// 画布按逻辑尺寸 W × H 画，自动适应宽度和清晰度
export function begin(cv, W, H) {
  const w = cv.clientWidth || W, d = Math.min(3, window.devicePixelRatio || 1), pw = Math.round(w * d), ph = Math.round(w * H / W * d);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; cv.style.aspectRatio = `${W}/${H}`; }
  const g = cv.getContext('2d'); g.setTransform(pw / W, 0, 0, pw / W, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; return g;
}
export const text = (g, s, x, y, o = {}) => { g.font = `${o.b ? 600 : 400} ${o.s || 12}px ${FONT}`; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; if (o.halo) { g.lineWidth = 3; g.strokeStyle = o.halo; g.strokeText(s, x, y); } g.fillStyle = o.c || INK; g.fillText(s, x, y); };
export const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const steel = (g, x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x1, y1); [[0, '#8f9aa5'], [.25, '#e9eef2'], [.5, '#b3bcc5'], [.75, '#dfe5ea'], [1, '#7d8893']].forEach(([k, c]) => q.addColorStop(k, c)); return q; };

const CX = 170, WY = 112, RW = 70, RAD = (k) => 84 + 13 * k, TR = (k) => 77 + 13 * k;
const ringTop = (k, p) => 80 + 2 * k + (1 - p) * 40;
// 手臂伸到片子上方几成：用到它的那几步之前 1.2 秒开始伸，之后收
function arm(sim, t, use) { let d = 99; for (const s of sim.steps) if (use(s)) d = Math.min(d, Math.max(s.t0 - t, t - s.t1, 0)); const x = clamp(1 - d / 1.2); return x * x * (3 - 2 * x); }

export function chamber(cv, sim, t, a) {
  const W = 400, H = 334, g = begin(cv, W, H), x = stateAt(sim, t), s = sim.steps[x.step], sp = x.rpm / 60;
  // 腔体
  let q = g.createLinearGradient(0, 18, 0, 226); q.addColorStop(0, '#f3f6f8'); q.addColorStop(1, '#d5dce3');
  rr(g, 16, 16, 308, 212, 8); g.fillStyle = steel(g, 16, 0, 324, 0); g.fill(); rr(g, 21, 21, 298, 202, 5); g.fillStyle = q; g.fill();
  // 顶上的过滤器和往下吹的干净空气
  rr(g, 60, 21, 220, 13, 2); g.fillStyle = '#aeb9c3'; g.fill(); g.strokeStyle = '#8794a0'; g.lineWidth = .8; for (let i = 0; i < 22; i++) { g.beginPath(); g.moveTo(64 + i * 10, 23); g.lineTo(69 + i * 10, 32); g.stroke(); }
  g.strokeStyle = 'rgba(90,130,170,.35)'; g.lineWidth = 1; for (let i = 0; i < 9; i++) { const u = (a * .5 + hash(i)) % 1, X = 78 + i * 23, Y = 38 + u * 34; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y + 8); g.moveTo(X - 2, Y + 5); g.lineTo(X, Y + 8); g.lineTo(X + 2, Y + 5); g.stroke(); }
  // 电机、主轴、托盘
  rr(g, 146, 196, 48, 26, 3); g.fillStyle = steel(g, 146, 0, 194, 0); g.fill(); g.strokeStyle = '#6d7883'; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(146 + i * 8, 199); g.lineTo(146 + i * 8, 219); g.stroke(); }
  g.fillStyle = steel(g, 162, 0, 178, 0); g.fillRect(162, 130, 16, 66); rr(g, CX - 46, 122, 92, 9, 3); g.fillStyle = steel(g, CX - 46, 0, CX + 46, 0); g.fill();
  if (x.back) backside(g, x, a);
  // 后侧的槽底和隔板
  for (const d of [-1, 1]) for (let k = 0; k < 4; k++) {
    const l = CX + d * (RAD(k) - 13 + 1), r = CX + d * (RAD(k) - 1), lo = Math.min(l, r); rr(g, lo, 196, 11, 14, 2); g.fillStyle = '#c3ccd4'; g.fill(); g.strokeStyle = '#8b97a2'; g.lineWidth = 1; g.beginPath(); g.moveTo(lo, 180); g.lineTo(lo, 210); g.lineTo(lo + 11, 210); g.lineTo(lo + 11, 180); g.stroke();
  }
  // 挡液环（剖面）
  const ring = (k, d) => { const X = CX + d * RAD(k), y = ringTop(k, x.ring[k]), on = RINGS[k] === x.gap; g.beginPath(); g.moveTo(X - d * 11, y); g.lineTo(X, y + 11); g.lineTo(X, y + 86); g.strokeStyle = '#5f6b77'; g.lineWidth = 4.6; g.stroke(); g.strokeStyle = on ? '#f4b63f' : '#dfe6ec'; g.lineWidth = 2.6; g.stroke(); };
  for (const d of [-1, 1]) for (let k = 3; k >= 0; k--) ring(k, d);
  // 飞出去的液滴：打到接液的环，顺着环流进槽
  const gi = RINGS.indexOf(x.gap);
  if (x.out > .4 && x.vol > .05) {
    const N = Math.round(clamp(x.out / 33, .15, 1) * 34), xo = gi < 0 ? 140 : RAD(gi) - 4;
    for (let i = 0; i < N; i++) for (const d of [-1, 1]) {
      const u = (a * 1.1 + hash(i + d * 50)) % 1, fly = .42; g.fillStyle = COL[pick(x.frac, hash(i * 7.3 + d))]; let X, Y;
      if (u < fly) { const v = u / fly; X = RW + (xo - RW) * v; Y = WY + 5 * v * v + (hash(i * 3.1) - .5) * 5 * v; } else { const v = (u - fly) / (1 - fly); X = xo - v * 3; Y = WY + 5 + v * v * 86; }
      g.beginPath(); g.arc(CX + d * X, Y, 1.7, 0, 7); g.fill();
    }
  }
  // 晶圆、夹爪、液膜
  g.save(); g.translate(CX, WY); if (x.wafer === false) g.globalAlpha = .15; g.beginPath(); g.ellipse(0, 3, RW, 7.5, 0, 0, 7); g.fillStyle = '#4e5a66'; g.fill(); q = g.createLinearGradient(-RW, 0, RW, 0); q.addColorStop(0, '#8d99b0'); q.addColorStop(.35, '#d9e0ee'); q.addColorStop(.55, '#a9b2c9'); q.addColorStop(1, '#78839b'); g.beginPath(); g.ellipse(0, 0, RW, 7.5, 0, 0, 7); g.fillStyle = q; g.fill();
  const ang = a * Math.min(sp, 2.2) * 2.4; g.strokeStyle = 'rgba(50,60,85,.5)'; g.lineWidth = .8; for (let i = 0; i < 4; i++) { const c = ang + i * Math.PI / 2; g.beginPath(); g.moveTo(Math.cos(c) * 12, Math.sin(c) * 1.3); g.lineTo(Math.cos(c) * (RW - 6), Math.sin(c) * 6.8); g.stroke(); }
  if (x.vol > .02) { const th = clamp(x.h * 1e6 / 95 * 5, .8, 7); g.fillStyle = blend(x.frac, .62); g.beginPath(); g.ellipse(0, 0, RW, 7.5, 0, 0, Math.PI); g.lineTo(-RW, -th); g.ellipse(0, -th, RW, 7.5, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.fillStyle = blend(x.frac, .45); g.beginPath(); g.ellipse(0, -th, RW, 7.5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1; g.beginPath(); g.ellipse(-8, -th - .5, RW - 18, 5, 0, 3.4, 4.9); g.stroke(); }
  for (const d of [-1, 1]) { rr(g, d * RW - 2.5, -4, 5, 16, 1.5); g.fillStyle = '#39434e'; g.fill(); } g.restore();
  // 两支手臂
  const armOf = (side, pos, on, label, second) =>   // 一支手臂两个喷嘴，两种液体不共用
    { const c = side < 0 ? 31 : 309, n = CX + side * (5 + (1 - pos) * 96); g.fillStyle = steel(g, c - 5, 0, c + 5, 0); g.fillRect(c - 5, 56, 10, 166); g.strokeStyle = '#66727e'; g.lineWidth = 8; g.beginPath(); g.moveTo(c, 56); g.lineTo(n, 56); g.stroke(); g.strokeStyle = '#d3dbe2'; g.lineWidth = 5; g.stroke(); for (const z of [n, n + side * 10]) { g.beginPath(); g.moveTo(z - 4, 58); g.lineTo(z + 4, 58); g.lineTo(z + 2, 75); g.lineTo(z - 2, 75); g.closePath(); g.fillStyle = '#4a5561'; g.fill(); } if (on) { const z = n + (second ? side * 10 : 0); g.strokeStyle = on; g.lineWidth = 3.2; g.beginPath(); g.moveTo(z, 75); g.lineTo(z, WY - 5); g.stroke(); } if (label) text(g, label, n + side * 26, 46, { b: 1, halo: '#eef2f5' }); };
  const dry = x.n2 ?? s.key.startsWith('dry'), on = (m) => (x.on ? x.on[m] : x.med === m);      // x.on：两种液体同时在流（第 4 章换液那一刻）
  armOf(-1, x.arms ? x.arms[0] : arm(sim, t, (k) => k.med === 'sc1' || k.med === 'dhf'), on('sc1') ? COL.sc1 : on('dhf') ? COL.dhf : null, on('sc1') ? 'SC1' : on('dhf') ? 'DHF' : '', on('dhf'));
  armOf(1, x.arms ? x.arms[1] : arm(sim, t, (k) => k.med === 'water' || k.med === 'ipa' || k.key.startsWith('dry')), on('water') ? COL.water : on('ipa') ? COL.ipa : dry ? 'rgba(110,130,150,.45)' : null, on('water') ? '纯水' : on('ipa') ? 'IPA' : dry ? '氮气' : '', on('ipa') || dry);
  text(g, x.gap === 'down' ? '环全低' : `${{ base: '碱', acid: '酸', water: '水', org: '有机' }[x.gap]}环在接液`, CX, 176, { s: 12, b: 1, halo: '#dde3e9' });
  // 排液管、切换阀、去向
  const BX = { orgWaste: 35, waterDrain: 101, acidWaste: 167, dhfRec: 233, baseWaste: 299, sc1Rec: 365 }, act = x.dest, tube = (pts, on) => { g.beginPath(); pts.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.strokeStyle = '#7f8b96'; g.lineWidth = 6.5; g.stroke(); g.strokeStyle = on ? blend(x.frac) : '#eef2f5'; g.lineWidth = 4; g.stroke(); if (on) { g.setLineDash([3, 9]); g.lineDashOffset = -a * 40; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); } };
  const px = (k) => CX - TR(k), A = act === 'acidWaste' || act === 'dhfRec', B = act === 'baseWaste' || act === 'sc1Rec';
  tube([[px(3), 210], [px(3), 256], [35, 256], [35, 288]], act === 'orgWaste'); tube([[px(2), 210], [px(2), 256], [101, 256], [101, 288]], act === 'waterDrain');
  for (const [k, y, vx, w, r, on, v] of [[1, 244, 200, 'acidWaste', 'dhfRec', A, x.valve.acid], [0, 234, 332, 'baseWaste', 'sc1Rec', B, x.valve.base]]) {
    tube([[vx, 262], [BX[w], 272], [BX[w], 288]], act === w); tube([[vx, 262], [BX[r], 272], [BX[r], 288]], act === r); tube([[px(k), 210], [px(k), y], [vx, y], [vx, 262]], on);
    g.beginPath(); g.arc(vx, 262, 9, 0, 7); g.fillStyle = '#f7f9fb'; g.fill(); g.strokeStyle = '#4a5561'; g.lineWidth = 2; g.stroke(); const an = Math.PI / 2 + .95 - v * 1.9; g.beginPath(); g.moveTo(vx, 262); g.lineTo(vx + Math.cos(an) * 7, 262 + Math.sin(an) * 7); g.lineWidth = 3; g.strokeStyle = '#c2410c'; g.stroke();
  }
  for (const d in BX) {
    const X = BX[d], v = x.led[d], sum = v.reduce((p, c) => p + c, 0), on = act === d; rr(g, X - 31, 286, 62, 44, 5); g.fillStyle = on ? '#fff7e6' : '#fff'; g.fill(); g.strokeStyle = on ? '#e59a12' : LINE; g.lineWidth = on ? 2 : 1; g.stroke();
    text(g, DEST_NAME[d], X, 297, { b: on }); text(g, sum < .5 ? '0 mL' : `${sum.toFixed(0)} mL`, X, 312, { c: SUB });
    let b = X - 27; v.forEach((q2, i) => { if (sum > .5 && q2 / sum > .004) { const w = 54 * q2 / sum; g.fillStyle = COL[MEDS[i]]; g.fillRect(b, 321, Math.max(1, w - 1), 5); b += w; } });
  }
  // 排气：一根管，三个风门
  const du = (pts, w) => { g.beginPath(); pts.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.strokeStyle = '#84909b'; g.lineWidth = w + 2.5; g.stroke(); g.strokeStyle = '#dfe5ea'; g.lineWidth = w; g.stroke(); };
  du([[322, 190], [341, 190], [341, 60]], 8); const EY = { base: 60, acid: 105, org: 150 };
  for (const e in EY) { const o = x.dmp ? x.dmp[e] : (x.exh.to === e ? x.exh.k : 0) + (x.exh.from === e && x.exh.to !== e ? 1 - x.exh.k : 0), y = EY[e]; du([[341, y], [358, y]], 6); g.strokeStyle = o > .5 ? '#c2410c' : '#3d4852'; g.lineWidth = 2.4; g.beginPath(); const an = Math.PI / 2 * (1 - o); g.moveTo(352 - Math.cos(an) * 5, y - Math.sin(an) * 5); g.lineTo(352 + Math.cos(an) * 5, y + Math.sin(an) * 5); g.stroke(); text(g, EXH_NAME[e], 373, y + 15, { b: o > .5, c: o > .5 ? INK : SUB }); if (o > .5) for (let i = 0; i < 3; i++) { const u = (a * .9 + i / 3) % 1; g.fillStyle = `rgba(80,110,140,${.7 * (1 - u)})`; g.beginPath(); g.arc(360 + u * 30, y, 2.4, 0, 7); g.fill(); } }
}

// 背面：水从转轴中间喷上来，沿背面甩出去；不喷水的时候吹氮气护着
function backside(g, x, a) {
  if (x.back.vol > .4) { g.fillStyle = COL.water; g.globalAlpha = .75; g.fillRect(CX - 3, 121, 6, 6); g.beginPath(); g.ellipse(CX, 119, RW - 3, 5, 0, 0, Math.PI); g.fill(); g.globalAlpha = 1; const gi = Math.max(0, RINGS.indexOf(x.gap)); for (let i = 0; i < 12; i++) for (const d of [-1, 1]) { const u = (a * 1.3 + hash(i + d * 9)) % 1, xo = RAD(gi) - 4 - RW; g.beginPath(); g.arc(CX + d * (RW + xo * Math.min(1, u * 1.6)), 120 + Math.max(0, u - .62) * 190, 1.6, 0, 7); g.fillStyle = COL.water; g.fill(); } }
  else if (x.bsn) { g.strokeStyle = 'rgba(90,110,130,.7)'; g.lineWidth = 1.2; for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const X = CX + d * (14 + ((a * 30 + i * 20) % 58)); g.beginPath(); g.moveTo(X, 120.5); g.lineTo(X + d * 8, 120.5); g.stroke(); } }
}

// 片面放大：颗粒、氧化层、液体
const PT = [[52, 7], [104, 5], [150, 8], [212, 6], [262, 5], [318, 8], [356, 5]];
export function micro(cv, sim, t, a) {
  const W = 400, H = 156, g = begin(cv, W, H), x = stateAt(sim, t), top = 112, ox = 10 * x.ox / sim.P['wafer.oxide'].v; let q;
  g.fillStyle = '#eef3f7'; g.fillRect(0, 0, W, H);
  if (x.vol > .001) { const h = clamp(x.h * 1e6 / 95, .05, 1) * 92; q = g.createLinearGradient(0, top - h, 0, top); q.addColorStop(0, blend(x.frac, .22)); q.addColorStop(1, blend(x.frac, .42)); g.fillStyle = q; g.fillRect(0, top - h, W, h); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.2; for (let i = 0; i < 14; i++) { const Y = top - h * (.12 + .8 * hash(i)), v = (h > 5 ? (top - Y) / h : 0) * 70, X = (hash(i + 9) * W + a * v) % (W + 30) - 30; if (h > 8) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + 6 + v * .25, Y); g.stroke(); } } }
  // 硅：斜格子像晶格
  q = g.createLinearGradient(0, top, 0, H); q.addColorStop(0, '#8792a8'); q.addColorStop(1, '#5d6880'); g.fillStyle = q; g.fillRect(0, top, W, H - top); g.fillStyle = 'rgba(255,255,255,.22)'; for (let r = 0; r < 4; r++) for (let c = 0; c < 34; c++) { g.beginPath(); g.arc(6 + c * 12 + (r % 2) * 6, top + 9 + r * 11, 1.8, 0, 7); g.fill(); }
  if (ox > .3) { g.fillStyle = '#e6d9b8'; g.fillRect(0, top - ox, W, ox); g.strokeStyle = '#b79d5f'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, top - ox); g.lineTo(W, top - ox); g.stroke(); }
  else for (let c = 0; c < 20; c++) { g.strokeStyle = '#46536b'; g.lineWidth = 1; g.beginPath(); g.moveTo(12 + c * 20, top); g.lineTo(12 + c * 20, top - 5); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(12 + c * 20, top - 7, 2.6, 0, 7); g.fill(); g.stroke(); }
  PT.forEach(([X, r], i) => {
    const th = .25 + i * .1; let td = sim._td?.[i]; if (td === undefined) { (sim._td ||= [])[i] = td = sim.S.find((k) => k.lift >= th)?.t ?? 1e9; }
    const u = t - td, y0 = top - ox - r; if (u > 3.2) return; const Y = u > 0 ? y0 - 14 * Math.min(u, 2.4) : y0, XX = u > 0 ? X + 40 * u * u : X; g.globalAlpha = u > 2.4 ? clamp(1 - (u - 2.4) / .8) : 1;
    q = g.createRadialGradient(XX - r * .3, Y - r * .4, 1, XX, Y, r); q.addColorStop(0, '#9b8776'); q.addColorStop(1, '#3f322a'); g.fillStyle = q; g.beginPath(); for (let k = 0; k < 9; k++) { const c = k / 9 * 6.283, rr2 = r * (.85 + .25 * hash(i * 9 + k)); g.lineTo(XX + Math.cos(c) * rr2, Y + Math.sin(c) * rr2); } g.closePath(); g.fill(); g.globalAlpha = 1;
  });
  text(g, '硅', 14, 140, { c: '#fff', b: 1 }); if (ox > 5) text(g, '薄氧化层', 372, top - ox - 9, { halo: '#fff' }); if (ox <= .3) text(g, '氢封住的硅面，不沾水', 330, 134, { c: '#fff' });
  text(g, '片面放大（示意，不按比例）', 8, 11, { a: 'left', c: SUB, halo: '#eef3f7' });
}

// 时序图。z 为真时只看当前时刻前后 6 秒
export const LX = 52;
export function lanes(cv, sim, t, z) {
  const W = 400, H = 214, g = begin(cv, W, H), T = sim.T, t0 = z ? clamp(t - 6, 0, T - 12) : 0, t1 = z ? t0 + 12 : T, X = (k) => LX + (k - t0) / (t1 - t0) * (W - LX - 6);
  const rows = [['喷液', 6], ['转速', 40], ['接液环', 82], ['SC1 阀', 114], ['DHF 阀', 142], ['排气', 170]], pad = 2;
  for (const [n, y] of rows) { const h = n === '转速' ? 34 : 22; g.fillStyle = '#f1f4f7'; g.fillRect(LX, y, W - LX - 6, h); text(g, n, LX - 6, y + h / 2, { a: 'right', c: SUB }); }
  const run = (get) => { const o = []; let p = null; for (const s of sim.S) { const v = get(s); if (!p || p.v !== v) { p && (p.b = s.t); o.push(p = { v, a: s.t, b: T }); } } return o; };
  const bar = (y, r, fill, label, ink = '#fff') => { const a = Math.max(LX, X(r.a)), b = Math.min(W - 6, X(r.b)); if (b <= a) return; g.fillStyle = fill; rr(g, a, y, Math.max(1, b - a - (b - a > 6 ? pad : 0)), 22, Math.min(4, (b - a) / 3)); g.fill(); g.font = `600 12px ${FONT}`; if (label && b - a > g.measureText(label).width + 6) text(g, label, (a + b) / 2 - 1, y + 11.5, { b: 1, c: ink }); else if (label && y === 6 && b - a > 12) text(g, label, b + 4, y + 11.5, { a: 'left', b: 1 }); };
  const R = (sim._runs ||= { med: run((s) => s.med), gap: run((s) => (s.ring.some((r) => r > .01 && r < .99) ? 'mv' : s.gap)), vb: run((s) => (s.valve.base > .999 ? 1 : s.valve.base < .001 ? 0 : .5)), va: run((s) => (s.valve.acid > .999 ? 1 : s.valve.acid < .001 ? 0 : .5)), ex: run((s) => (s.exh.k < .99 ? 'mv' : s.exh.to)) });
  for (const r of R.med) if (r.v) bar(6, r, COL[r.v], MED_NAME[r.v]);
  const mx = 2000; g.beginPath(); sim.S.forEach((s, i) => { if (s.t >= t0 - .1 && s.t <= t1 + .1) { const x = clamp(X(s.t), LX, W - 6), y = 71 - s.rpm / mx * 27; i && s.t > t0 ? g.lineTo(x, y) : g.moveTo(x, y); } }); g.strokeStyle = '#3b4856'; g.lineWidth = 2; g.stroke();
  const now = stateAt(sim, t); text(g, `${Math.round(now.rpm)} 转/分`, X(t) > 300 ? X(t) - 6 : X(t) + 6, 48, { a: X(t) > 300 ? 'right' : 'left', b: 1, halo: '#f1f4f7' });
  const RC = { base: ['碱', COL.sc1], acid: ['酸', COL.dhf], water: ['水', COL.water], org: ['有机', COL.ipa], down: ['', '#d5dce3'], mv: ['', '#4a5561'] };
  for (const r of R.gap) bar(82, r, RC[r.v][1], z && r.v === 'mv' ? '换' : z && r.v !== 'mv' && r.v !== 'down' ? RC[r.v][0] + '环' : RC[r.v][0]);
  for (const [y, k] of [[114, 'vb'], [142, 'va']]) for (const r of R[k]) bar(y, r, r.v === 1 ? '#1f2d3a' : r.v === 0 ? '#d5dce3' : '#8793a0', r.v === 1 ? '回收' : r.v === 0 ? '排废' : z ? '走' : '', r.v === 0 ? INK : '#fff');
  for (const r of R.ex) bar(170, r, RC[r.v][1], z && r.v === 'mv' ? '换' : RC[r.v][0]);
  const st = z ? 2 : 30; for (let k = Math.ceil(t0 / st) * st; k <= t1; k += st) if (X(k) < W - 14) { text(g, `${k}`, X(k), 204, { c: SUB }); } text(g, '秒', LX - 6, 204, { a: 'right', c: SUB });
  g.strokeStyle = '#c2410c'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(t), 2); g.lineTo(X(t), 196); g.stroke();
  return { t0, t1 };
}

// 一条曲线 + 手指划过的读数。pts: [x, y]；mark: [{ x, label }]
export function curve(cv, o) {
  const W = 400, H = 190, g = begin(cv, W, H), L = 44, B = 158, X = (v) => L + v / o.xm * (W - L - 12), Y = (v) => B - v / o.ym * (B - 16);
  for (const k of o.yt) { g.strokeStyle = '#e3e8ed'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(k)); g.lineTo(W - 12, Y(k)); g.stroke(); text(g, `${k}${o.yu}`, L - 5, Y(k), { a: 'right', c: SUB }); }
  for (const k of o.xt) text(g, `${k}`, X(k), B + 12, { c: SUB }); text(g, o.xl, (L + W - 12) / 2, B + 26, { c: SUB });
  for (const m of o.mark) if (m.x <= o.xm) { g.strokeStyle = m.c || '#5b6875'; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(m.x), 14); g.lineTo(X(m.x), B); g.stroke(); g.setLineDash([]); text(g, m.label, X(m.x) + (X(m.x) > 290 ? -5 : 5), m.y ?? 22, { a: X(m.x) > 290 ? 'right' : 'left', b: 1, halo: '#fff' }); }
  g.beginPath(); for (let i = 0; i <= 160; i++) { const v = o.xm * i / 160; g.lineTo(X(v), Y(o.f(v))); } g.strokeStyle = o.c; g.lineWidth = 2.2; g.stroke();
  if (o.hx != null) { const v = clamp((o.hx * W - L) / (W - L - 12)) * o.xm, y = o.f(v); g.strokeStyle = '#8793a0'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(v), 14); g.lineTo(X(v), B); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(v), Y(y), 6, 0, 7); g.fill(); g.fillStyle = o.c; g.beginPath(); g.arc(X(v), Y(y), 4, 0, 7); g.fill(); text(g, `${v.toFixed(2)} 秒：${y < .1 ? y.toFixed(3) : y.toFixed(1)}${o.yu || ' μm'}`, X(v) > 230 ? X(v) - 9 : X(v) + 9, 92, { a: X(v) > 230 ? 'right' : 'left', b: 1, halo: '#fff' }); }
}
export function leftCurve(cv, sim, hx) {
  const k = sim.steps.find((s) => s.key === 'rinse1head'), tau = swap(sim.P, 'water', k.rpm, k.flow), need = tau * Math.log(100 / sim.P['lim.mix'].v);
  curve(cv, { f: (t) => 100 * Math.exp(-t / tau), xm: 4, ym: 100, yt: [0, 25, 50, 75, 100], xt: [0, 1, 2, 3, 4], yu: '%', xl: '开水以后的时间（秒）', c: COL.sc1, hx, mark: [{ x: need, label: '换干净', c: '#12936a' }, { x: k.sec, label: '换到水环', c: '#c2410c', y: 40 }] });
}
export function gapCurve(cv, sim, hx) {
  const P = sim.P, k = sim.steps.find((s) => s.key === 'rinse1head'), h0 = filmAt(P, 'water', k.rpm, k.flow, P['wafer.d'].v / 4000), ym = Math.ceil(h0 * 1e6 / 50) * 50;
  curve(cv, { f: (t) => thin(P, 'water', k.rpm, h0, t) * 1e6, xm: 2, ym, yt: [0, ym / 2, ym], xt: [0, .5, 1, 1.5, 2], yu: '', xl: '断流以后的时间（秒）· 竖轴：液膜厚度 μm', c: COL.water, hx, mark: [{ x: P['lim.gap'].v, label: '断流上限', c: '#c2410c' }] });
}

// 第 1 章：一粒颗粒怎么让两根线短路。灰挡住刻蚀，底下那块金属留了下来
export function defect(cv) {
  const W = 400, H = 158, g = begin(cv, W, H), names = [['① 铺好金属', '落了一粒灰'], ['② 刻出一根根线', '灰底下刻不到'], ['③ 把灰洗掉', '两根线连上了']];
  const al = (x, y, w, h) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#f2f5f8'); q.addColorStop(.45, '#c3ccd6'); q.addColorStop(1, '#8b97a5'); g.fillStyle = q; g.fillRect(x, y, w, h); };
  const blob = (x, y, r) => { g.beginPath(); for (let k = 0; k < 11; k++) { const c = k / 11 * 6.283, R = r * (.82 + .3 * hash(k + 3)); g.lineTo(x + Math.cos(c) * R, y + Math.sin(c) * R); } g.closePath(); };
  for (let i = 0; i < 3; i++) {
    const x = 6 + i * 132; g.save(); rr(g, x, 6, 124, 116, 6); g.clip(); g.fillStyle = '#4b5a78'; g.fillRect(x, 6, 124, 116);
    if (i === 0) al(x, 6, 124, 116); else { for (const y of [16, 54, 92]) al(x, y, 124, 18); blob(x + 62, 44, 21); g.fillStyle = '#c3ccd6'; g.fill(); }
    if (i < 2) { blob(x + 62, 44, 21); const q = g.createRadialGradient(x + 55, 37, 1, x + 62, 44, 22); q.addColorStop(0, '#8d7b6c'); q.addColorStop(1, '#2f2520'); g.fillStyle = q; g.fill(); }
    g.restore(); if (i === 2) { g.strokeStyle = '#e23b2e'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x + 62, 44, 33, 29, 0, 0, 7); g.stroke(); }
    names[i].forEach((n, k) => text(g, n, x + 62, 134 + k * 15));
  }
}

// 第 1 章：槽式和单片的脏东西各往哪走
export function compare(cv, sim, a) {
  const W = 400, H = 226, g = begin(cv, W, H), u = (a % 12) / 12, waf = (x, y, w, h) => { const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, '#7f8aa2'); q.addColorStop(.5, '#dbe2ef'); q.addColorStop(1, '#8c97ae'); g.fillStyle = q; rr(g, x, y, w, h, 2); g.fill(); };
  text(g, '槽式：一起泡', 98, 12, { b: 1, s: 13 }); text(g, '单片：一片一片冲', 300, 12, { b: 1, s: 13 });
  rr(g, 8, 34, 180, 150, 6); g.fillStyle = 'rgba(225,235,242,.9)'; g.fill(); g.strokeStyle = '#7d8995'; g.lineWidth = 4; g.stroke(); g.fillStyle = 'rgba(138,63,192,.20)'; g.fillRect(11, 52, 174, 129); g.strokeStyle = 'rgba(138,63,192,.5)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 29; i++) g.lineTo(11 + i * 6, 52 + Math.sin(i * .8 + a * 2) * 1.2); g.stroke();
  for (let i = 0; i < 9; i++) waf(26 + i * 17, 66, 5, 96); rr(g, 18, 163, 158, 7, 2); g.fillStyle = '#f7f9fa'; g.fill(); g.strokeStyle = '#8b97a2'; g.stroke();
  for (let i = 0; i < 44; i++) { const far = (hash(i) - .5) * 2, sp = clamp(u * 1.35 - hash(i + 70) * .25), X = 98 + far * 78 * sp + Math.sin(a * .9 + i) * 2.5 * sp, Y = 72 + hash(i * 5.3) * 84 + Math.cos(a * .7 + i * 2) * 3 * sp; g.fillStyle = '#b3261e'; g.beginPath(); g.arc(clamp(X, 16, 180), Y, 1.9, 0, 7); g.fill(); }
  text(g, `${sim.P['batch.dirty'].v} 片脏，别的片也沾上`, 98, 202, { b: 1 }); text(g, '药液泡完还留着，下一批接着用', 98, 218, { c: SUB, s: 11.5 });
  // 单片
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(300 + d * 76, 88); g.lineTo(300 + d * 88, 100); g.lineTo(300 + d * 88, 176); g.strokeStyle = '#5f6b77'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#dfe6ec'; g.lineWidth = 2.6; g.stroke(); }
  g.fillStyle = steel(g, 293, 0, 307, 0); g.fillRect(293, 122, 14, 58); g.save(); g.translate(300, 114); g.beginPath(); g.ellipse(0, 3, 62, 8, 0, 0, 7); g.fillStyle = '#4e5a66'; g.fill(); const q = g.createLinearGradient(-62, 0, 62, 0); q.addColorStop(0, '#8d99b0'); q.addColorStop(.4, '#dde4f0'); q.addColorStop(1, '#78839b'); g.beginPath(); g.ellipse(0, 0, 62, 8, 0, 0, 7); g.fillStyle = q; g.fill(); g.beginPath(); g.ellipse(0, -2, 62, 8, 0, 0, 7); g.fillStyle = 'rgba(138,63,192,.3)'; g.fill(); g.strokeStyle = 'rgba(50,60,85,.5)'; g.lineWidth = .8; for (let i = 0; i < 3; i++) { const c = a * 4 + i * 2.1; g.beginPath(); g.moveTo(Math.cos(c) * 10, Math.sin(c) * 1.3); g.lineTo(Math.cos(c) * 56, Math.sin(c) * 7); g.stroke(); } g.restore();
  g.fillStyle = '#4a5561'; g.beginPath(); g.moveTo(294, 40); g.lineTo(306, 40); g.lineTo(302, 62); g.lineTo(298, 62); g.closePath(); g.fill(); g.strokeStyle = COL.sc1; g.lineWidth = 3.4; g.beginPath(); g.moveTo(300, 62); g.lineTo(300, 108); g.stroke(); text(g, '干净药液', 340, 50, {});
  for (let i = 0; i < 40; i++) { const d = i % 2 ? 1 : -1, v = (a * .55 + hash(i)) % 1; g.fillStyle = i % 4 === 0 ? '#b3261e' : COL.sc1; let X, Y; if (v < .6) { X = 8 + v / .6 * 76; Y = X < 62 ? 113 : 113 + ((X - 62) / 22) ** 2 * 4; } else { X = 84; Y = 117 + ((v - .6) / .4) * 60; } g.beginPath(); g.arc(300 + d * X, Y, 1.9, 0, 7); g.fill(); }
  text(g, '脏东西直接甩出去', 300, 202, { b: 1 }); text(g, '不会再落回这一片', 300, 218, { c: SUB, s: 11.5 });
}
