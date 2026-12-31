// 干燥页面的全部画面。每个函数只看传进来的东西，自己不存状态；a 是动画秒数，只管气泡和箭头的飘动
import { begin, text, rr, INK, SUB } from '../draw.js';
import { mol, recAt } from './model.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, u) => a.map((x, i) => Math.round(x + (b[i] - x) * u)), rgba = (c, k = 1) => `rgba(${c.join(',')},${k})`;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const RED = '#b3261e', HOT = '#c2410c', IPA = [18, 147, 106], CO2 = [74, 112, 168];
const steel = (g, x0, y0, x1, y1) => { const q = g.createLinearGradient(x0, y0, x1, y1); [[0, '#87929d'], [.2, '#dfe5ea'], [.5, '#aab4be'], [.8, '#d5dce2'], [1, '#76818c']].forEach(([k, c]) => q.addColorStop(k, c)); return q; };
const arrow = (g, x0, y0, x1, y1, c, w = 2) => { const a = Math.atan2(y1 - y0, x1 - x0), k = 5 + w; g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * k * .7, y1 - Math.sin(a) * k * .7); g.stroke(); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - k * Math.cos(a - .45), y1 - k * Math.sin(a - .45)); g.lineTo(x1 - k * Math.cos(a + .45), y1 - k * Math.sin(a + .45)); g.fill(); };
const dots = (g, x, y, w, h, n, a, c, r = 1.3, v = 1) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n; i++) { const X = x + ((hash(i) + a * v * .05 * (hash(i + 50) - .5)) % 1 + 1) % 1 * w, Y = y + ((hash(i + 99) + a * v * .05 * (hash(i + 20) - .5)) % 1 + 1) % 1 * h; g.moveTo(X + r, Y); g.arc(X, Y, r, 0, 7); } g.fill(); };

// 一、两种干法并排。u：0 → 1 干完
export function walls(cv, u, a) {
  const W = 400, H = 236, g = begin(cv, W, H);
  const half = (x0, sc) => {
    const base = 196, top = 84, pit = 36, n = 4, wt = 10, dry = clamp((u - .15) / .6), L = x0 + 18;
    text(g, sc ? '超临界：没有液面' : 'IPA 甩干：液面往下退', x0 + 94, 16, { b: 1, s: 13 });
    g.save(); g.beginPath(); g.rect(x0 + 4, 34, 180, base - 34); g.clip();
    if (sc) { const k = clamp(dry * 1.6), th = clamp((dry - .45) / .55), dens = 1 - .92 * th; g.fillStyle = rgba(mix(IPA, CO2, k), .2 + .3 * dens); const y0 = k < .3 ? 62 : 34; g.fillRect(x0 + 4, y0, 180, base - y0); if (k < .3) { g.fillStyle = '#f4f7f9'; g.fillRect(x0 + 4, 34, 180, 28); g.strokeStyle = rgba(IPA, 1 - k / .3); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x0 + 4, 62); g.lineTo(x0 + 184, 62); g.stroke(); } if (k > .1) dots(g, x0 + 4, 34, 180, base - 34, Math.round(150 * dens), a, rgba(CO2, .75 * clamp(k * 2))); }
    else { g.fillStyle = '#f4f7f9'; g.fillRect(x0 + 4, 34, 180, base - 34); }
    // 墙：左边两两往中间弯
    const pull = sc ? 0 : clamp((dry - .22) / .35), lean = (i) => (i % 2 ? -1 : 1) * (pit - wt) / 2 * pull * pull;
    const xs = Array.from({ length: n }, (_, i) => L + 14 + i * pit);
    if (!sc) for (let i = -1; i < n; i++) {
      const l = i < 0 ? x0 + 4 : xs[i] + wt, r = i + 1 < n ? xs[i + 1] : x0 + 184, lv = dry < .12 ? 62 + dry / .12 * 20 : clamp(84 + (dry - .12) * 160 + (hash(i + 3) - .5) * 22 * clamp(dry * 4), 84, base), bl = i < 0 ? 0 : lean(i), br = i + 1 < n ? lean(i + 1) : 0;
      if (lv >= base - 1) continue; const f = (y) => ((base - y) / (base - top)) ** 2 * (y < top ? 0 : 1); g.fillStyle = rgba(IPA, .5); g.beginPath(); g.moveTo(l, base); for (let y = base; y >= lv; y -= 6) g.lineTo(l + bl * f(y), y);
      const cl = l + bl * f(lv), cr = r + br * f(lv); g.lineTo(cl, lv); g.quadraticCurveTo((cl + cr) / 2, lv + (lv > 83 ? 9 : 0), cr, lv); for (let y = lv; y <= base; y += 6) g.lineTo(r + br * f(y), y); g.lineTo(r, base); g.fill();
      g.strokeStyle = rgba(IPA); g.lineWidth = 2.2; g.beginPath(); g.moveTo(cl, lv); g.quadraticCurveTo((cl + cr) / 2, lv + (lv > 83 ? 9 : 0), cr, lv); g.stroke();
      if (i >= 0 && i % 2 === 0 && i + 1 < n && pull > .05 && pull < .98) { arrow(g, l - 13, lv - 12, l + 3 + bl * f(lv), lv - 12, HOT, 2.2); arrow(g, r + 13, lv - 12, r - 3 + br * f(lv), lv - 12, HOT, 2.2); }
    }
    for (let i = 0; i < n; i++) { const b = lean(i), x = xs[i], q = g.createLinearGradient(x, 0, x + wt, 0); q.addColorStop(0, '#5d6a78'); q.addColorStop(.4, '#a9b4bf'); q.addColorStop(1, '#4b5764'); g.fillStyle = q; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x, (base + top) / 2, x + b, top); g.lineTo(x + wt + b, top); g.quadraticCurveTo(x + wt, (base + top) / 2, x + wt, base); g.fill(); g.strokeStyle = '#36424e'; g.lineWidth = .8; g.stroke(); }
    g.restore(); g.fillStyle = '#6d7a87'; g.fillRect(x0 + 4, base, 180, 14); g.strokeStyle = '#c3ccd4'; g.lineWidth = 1; g.strokeRect(x0 + 4, 34, 180, base - 20);
    const s = sc ? (u < .2 ? '沟里泡着 IPA' : dry < .5 ? '液体变成稠的气，界面化没了' : dry < .98 ? '再把气放掉，越来越稀' : '干了，墙站得直') : (u < .2 ? '沟里泡着 IPA' : pull < .05 ? '液面降到沟口' : pull < .98 ? '液面把两边的墙往中间拉' : '墙两两粘在一起，回不去了');
    text(g, s, x0 + 94, 224, { s: 13, b: dry > .98, c: dry > .98 ? (sc ? '#0b6b3a' : RED) : INK });
  };
  half(4, false); half(208, true);
}

// 二、压力-温度图
export const MAP = { L: 34, T: 12, R: 384, H: 300, B: 268, t1: 120, p1: 20 };
const mx = (t, M = MAP) => M.L + clamp(t, 0, M.t1) / M.t1 * (M.R - M.L), my = (p, M = MAP) => M.B - clamp(p, 0, M.p1) / M.p1 * (M.B - M.T);
export const unmap = (x, y, M = MAP) => ({ t: clamp((x - M.L) / (M.R - M.L)) * M.t1, p: clamp((M.B - y) / (M.B - M.T)) * M.p1 });
// 会分成两层的区域：一圈上沿、一圈下沿。IPA 份额按百分之四一档存起来，不用每帧重算
const kept = new Map();
function region(tb, film, w) {
  const key = film ? 'film' : Math.round(Math.log(Math.max(w, 1e-6)) * 25); if (kept.has(key)) return kept.get(key);
  if (!film) w = Math.exp(key / 25);
  const z = mol(w), up = [], lo = [];
  for (let t = 0; t <= 120; t += 1) { const top = tb.pcm(t); if (film) { up.push([t, top]); lo.push([t, 0]); continue; } let a = null, b = null; for (let p = .1; p < top; p += .05) if (z > tb.ys(t, p)) { if (a == null) a = p; b = p; } if (a != null) { if (b > top - .32) b = top; up.push([t, b]); lo.push([t, a]); } }
  if (!film) for (const L of [up, lo]) { const s = L.map((q) => q[1]); L.forEach((q, i) => { if (q[0] < tb.Tc + 2 && L === up) return; const n = Math.min(6, i, L.length - 1 - i); let k = 0; for (let j = i - n; j <= i + n; j++) k += s[j]; q[1] = k / (2 * n + 1); }); }   // 表是一格一格的，抹平锯齿
  kept.set(key, [up, lo]); return [up, lo];
}
export function map(cv, tb, o = {}) {
  const M = { ...MAP, ...(o.box || {}) }, g = begin(cv, 400, M.H), X = (t) => mx(t, M), Y = (p) => my(p, M), Tc = tb.Tc, Pc = tb.Pc;
  g.fillStyle = '#fbf6ea'; g.fillRect(M.L, M.T, M.R - M.L, M.B - M.T);
  const line = tb.sat.filter((q) => q[0] >= 0);
  g.fillStyle = '#dfe9f7'; g.beginPath(); g.moveTo(X(0), M.T); g.lineTo(X(0), Y(line[0][1])); for (const q of line) g.lineTo(X(q[0]), Y(q[1])); g.lineTo(X(Tc), M.T); g.fill();
  g.fillStyle = '#ece7f5'; g.fillRect(X(Tc), M.T, M.R - X(Tc), Y(Pc) - M.T);
  // 会分成两层的地方：film = 片上还有 IPA 液体；否则按剩下的 IPA 算哪里会结露
  if (o.film || o.w > 0) {
    const [up, lo] = region(tb, !!o.film, o.w || 0);
    if (up.length > 1) { const c = o.film ? '18,147,106' : '200,50,38'; g.beginPath(); up.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); [...lo].reverse().forEach((q) => g.lineTo(X(q[0]), Y(q[1]))); g.closePath(); g.fillStyle = `rgba(${c},.2)`; g.fill(); g.save(); g.clip(); g.strokeStyle = `rgba(${c},.35)`; g.lineWidth = 1; g.beginPath(); for (let x = -300; x < 420; x += 9) { g.moveTo(x, M.B); g.lineTo(x + 280, M.B - 280); } g.stroke(); g.restore(); g.strokeStyle = `rgba(${c},.9)`; g.lineWidth = 1.6; g.beginPath(); up.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.stroke(); }
  }
  g.strokeStyle = '#8b97a2'; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(X(Tc), M.T); g.lineTo(X(Tc), Y(Pc)); g.lineTo(M.R, Y(Pc)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); line.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(X(Tc), Y(Pc), 4.2, 0, 7); g.fill();
  const lab = (s, x, y, k = {}) => text(g, s, x, y, { halo: 'rgba(255,255,255,.85)', s: 13, ...k });
  if (M.B > 200) { lab('液体', X(12), Y(9.5), { b: 1, c: '#2b5a94' }); lab('超临界', X(104), Y(18.6), { b: 1, c: '#5b3f8c' }); lab('气体', X(110), Y(1.3), { b: 1, c: '#7a5a12' }); if (!o.quiet && !(o.marks || []).length) lab('临界点', X(Tc) + 8, Y(Pc) + 13, { a: 'left' }); }
  if (o.tag) lab(o.tag, X(o.film ? 68 : 60), Y(o.film ? 5.4 : 2.9) + (o.dot && o.dot.s && Math.abs(Y(o.dot.p) - 13 - Y(o.film ? 5.4 : 2.9)) < 17 ? 30 : 0), { b: 1, c: o.film ? '#0b6b4b' : RED });
  g.strokeStyle = '#5b6875'; g.lineWidth = 1; g.strokeRect(M.L, M.T, M.R - M.L, M.B - M.T);
  for (let t = 0; t <= 120; t += 20) text(g, `${t}`, X(t), M.B + 11, { c: SUB }); for (let p = 0; p <= 20; p += 5) text(g, `${p}`, M.L - 5, Y(p), { a: 'right', c: SUB });
  text(g, '温度 ℃', M.R, M.B + 25, { a: 'right', c: SUB }); text(g, '压力 MPa', M.L + 4, M.T + 9, { a: 'left', c: SUB, halo: '#dfe9f7' });
  const road = (L, w, c, d = []) => { if (L.length < 2) return; g.setLineDash(d); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); L.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.stroke(); g.setLineDash([]); };
  if (o.path) { road(o.path, 1.6, '#7b8894', [2, 5]); road(o.done || [], 3, HOT); }
  for (const k of o.marks || []) { const x = X(k.t), y = Y(k.p); g.strokeStyle = '#fff'; g.lineWidth = 6; for (const c of [0, 1]) { if (c) { g.strokeStyle = RED; g.lineWidth = 3; } g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); } if (k.s) lab(k.s, k.left ? x - 11 : x + 11, y + (k.left ? 0 : -12), { a: k.left ? 'right' : 'left', b: 1, c: RED }); }
  if (o.dot) { const x = X(o.dot.t), y = Y(o.dot.p); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = HOT; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); if (o.dot.s) lab(o.dot.s, x > 230 ? x - 13 : x + 13, y - 13 < M.T + 18 ? y + 15 : y - 13, { a: x > 230 ? 'right' : 'left', b: 1 }); }
}
export function runMap(cv, r, t, box) {
  const q = recAt(r, t), pts = [], done = []; for (let i = 0; i < r.rec.length; i += 4) { const k = r.rec[i]; pts.push([k.T, k.p]); if (k.t <= t) done.push([k.T, k.p]); } done.push([q.T, q.p]);
  const film = q.liq > 0 && !q.melted, e = r.ev.pull, k = e && recAt(r, e.t);
  map(cv, r.tb, { box, film, w: film ? 0 : q.wl, tag: film ? 'IPA 还是液体，盖着沟' : mol(q.wl) > .006 ? '掉进来就结出液体' : '', path: pts, done, quiet: 1, marks: e && t >= e.t - .01 ? [{ t: k.T, p: k.p, s: { line: '撞线', dew: '结露', bare: '收干' }[e.why], left: mx(k.T) <= 230 }] : [], dot: { t: q.T, p: q.p, s: `${q.T.toFixed(0)} ℃  ${q.p.toFixed(1)} MPa` } });
}

// 三、封死的玻璃管：同一管二氧化碳，看它是液、是气，还是分不出来
export function vial(cv, tb, t, p, a, lv) {
  const g = begin(cv, 400, 168), x = 40, y = 16, w = 92, h = 136, s = tb.psat(t), two = lv != null, rho = tb.rho(t, p), sc = t >= tb.Tc && p >= tb.Pc;
  g.save(); rr(g, x, y, w, h, 18); g.fillStyle = '#fff'; g.fill(); g.clip();
  const fog = (y0, y1, d) => { g.fillStyle = rgba(CO2, .06 + .62 * clamp(d / 900)); g.fillRect(x, y0, w, y1 - y0); dots(g, x, y0, w, y1 - y0, Math.round((y1 - y0) / h * clamp(d / 5, 8, 150)), a, rgba([40, 74, 128], .7), 1.5, 3); };
  if (two) { const Y = y + h * (1 - clamp(lv, .04, .96)), i = tb.sat.findIndex((q) => q[0] >= t), q = tb.sat[Math.max(0, i)]; fog(y, Y, q[3]); fog(Y, y + h, q[2]); g.strokeStyle = '#1d3f73'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, Y - 5); g.quadraticCurveTo(x + 8, Y, x + w / 2, Y); g.quadraticCurveTo(x + w - 8, Y, x + w, Y - 5); g.stroke(); }
  else fog(y, y + h, rho);
  g.restore(); rr(g, x, y, w, h, 18); g.strokeStyle = '#7f8b97'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 11, y + 22); g.lineTo(x + 11, y + h - 26); g.stroke();
  const L = 158, name = two ? '液和气分成两层' : sc ? '超临界：分不出液和气' : t < tb.Tc && p > s ? '液体' : '气体';
  text(g, name, L, 32, { a: 'left', b: 1, s: 17, c: two ? RED : INK }); text(g, `${t.toFixed(0)} ℃，${p.toFixed(1)} MPa（${Math.round(p / .1013)} 个大气压）`, L, 58, { a: 'left', s: 13, c: SUB });
  if (!two) { text(g, `每升 ${rho < 10 ? rho.toFixed(1) : Math.round(rho)} 克`, L, 84, { a: 'left', s: 14 }); rr(g, L, 96, 220, 9, 4); g.fillStyle = '#e6ebf0'; g.fill(); rr(g, L, 96, Math.max(4, 220 * clamp(rho / 1000)), 9, 4); g.fillStyle = rgba(CO2); g.fill(); text(g, '稀', L, 117, { a: 'left', c: SUB }); text(g, '和水一样重', L + 220, 117, { a: 'right', c: SUB }); }
  else { text(g, '有液面，液面就会拉东西', L, 88, { a: 'left', s: 14, c: RED }); arrow(g, L - 4, 104, x + w + 5, y + h * (1 - clamp(lv, .04, .96)), RED, 2); }
}

// 四、高压腔剖面
export function chamber(cv, r, t, a) {
  const W = 400, H = 286, g = begin(cv, W, H), q = recAt(r, t), s = r.steps[q.si], u = clamp((t - s.t0) / (s.sec || 1)), ez = (k) => k * k * (3 - 2 * k), key = s.key;
  const slide = q.v ? 1 - ez(q.v.door) : key === 'load' ? 1 - ez(clamp(u * 1.15)) : key === 'open' ? ez(clamp((u - .35) / .65)) : 0, pin = q.v ? q.v.pin : key === 'load' ? 0 : key === 'lock' ? ez(clamp((t - s.t0) / 2.2)) : key === 'open' ? 1 - ez(clamp(u / .3)) : 1;
  const x0 = 116, x1 = 340, cy = 128, half = 13, warm = clamp((r.set.temp - 20) / 80), dx = -104 * slide;
  g.fillStyle = '#f3f6f8'; g.fillRect(0, 0, W, H);
  // 厚壁
  rr(g, x0 - 6, cy - 66, x1 - x0 + 40, 132, 7); g.fillStyle = steel(g, 0, cy - 66, 0, cy + 66); g.fill(); g.strokeStyle = '#5f6b77'; g.lineWidth = 1.2; g.stroke();
  g.save(); rr(g, x0 - 6, cy - 66, x1 - x0 + 40, 132, 7); g.clip(); g.strokeStyle = 'rgba(70,84,98,.22)'; g.lineWidth = 1; for (let x = x0 - 150; x < x1 + 50; x += 8) { g.beginPath(); g.moveTo(x, cy + 70); g.lineTo(x + 140, cy - 70); g.stroke(); } g.restore();
  for (let i = 0; i < 6; i++) for (const d of [-1, 1]) { const X = x0 + 24 + i * 36, Y = cy + d * 44; g.fillStyle = `rgba(226,92,30,${.16 * warm})`; g.beginPath(); g.arc(X, Y, 11, 0, 7); g.fill(); g.fillStyle = rgba(mix([120, 126, 132], [226, 92, 30], warm)); g.beginPath(); g.arc(X, Y, 4.6, 0, 7); g.fill(); g.strokeStyle = '#4b5764'; g.lineWidth = 1; g.stroke(); }
  // 腔里的流体
  g.save(); rr(g, x0 - 6, cy - half, x1 - x0 + 6, half * 2, 4); g.fillStyle = '#fff'; g.fill(); g.clip(); const col = mix(CO2, IPA, clamp(q.w * 14)); g.fillStyle = rgba(col, .06 + .6 * clamp(q.rho / 700)); g.fillRect(x0 - 6, cy - half, x1 - x0 + 6, half * 2); dots(g, x0, cy - half, x1 - x0, half * 2, Math.round(clamp(q.rho / 4, 0, 110)), a, 'rgba(30,60,110,.55)', 1.1, 3); if (q.co2 === 'dome' || q.dew) { g.fillStyle = rgba(CO2, .8); for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(x0 + 10 + hash(i) * 200, cy - 4 + hash(i + 7) * 14, 3.5, 2.4, 0, 0, 7); g.fill(); } } g.restore();
  // 管路
  const pipe = (P, on, ink = CO2) => { g.lineCap = 'butt'; for (const [c, w] of [['#5f6b77', 11], ['#e3e8ed', 8], [on ? rgba(ink, .75) : '#f6f8fa', 5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((k, i) => g[i ? 'lineTo' : 'moveTo'](...k)); g.stroke(); } g.lineCap = 'round'; if (on) for (let i = 0; i < 3; i++) { const L = P.length - 1, f = ((a * .7 + i / 3) % 1) * L, j = Math.min(L - 1, Math.floor(f)), k = f - j, A = P[j], B = P[j + 1], X = A[0] + (B[0] - A[0]) * k, Y = A[1] + (B[1] - A[1]) * k, d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; arrow(g, X - (B[0] - A[0]) / d * 5, Y - (B[1] - A[1]) / d * 5, X + (B[0] - A[0]) / d * 5, Y + (B[1] - A[1]) / d * 5, '#fff', 2.6); } };
  const valve = (x, y, on, name, al = 'left', nx = 13) => { g.fillStyle = on ? '#1f8a4c' : '#fff'; g.strokeStyle = '#35424f'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 9, y - 7); g.lineTo(x + 9, y + 7); g.lineTo(x + 9, y - 7); g.lineTo(x - 9, y + 7); g.closePath(); g.fill(); g.stroke(); text(g, name, x + (al === 'left' ? nx : -nx), y - 6, { a: al, b: on }); text(g, on ? '开' : '关', x + (al === 'left' ? nx : -nx), y + 9, { a: al, b: 1, c: on ? '#0b6b3a' : SUB }); };
  const v = q.v, low = v ? v.low : s.in === 'low', side = v ? v.side : s.in === 'side', vent = v ? v.ex : !!s.flow || key === 'down', gas = !v || v.fin > 0;
  if (v) pipe([[178, cy + half - 1], [178, 262]], v.sv && q.p > .12, col); pipe([[228, 262], [228, cy + half - 1]], low && gas); pipe([[384, 226], [384, cy], [x1 - 1, cy]], side && gas); pipe([[150, cy + half - 1], [150, 262]], vent, col);
  valve(228, 232, low, '下面进气'); valve(384, 214, side, '侧面进气', 'right'); valve(150, 232, vent, '排气', 'right'); if (v) valve(178, 232, v.sv, '慢放');
  text(g, '二氧化碳', 236, 274, { a: 'left', c: SUB }); text(g, '二氧化碳', 396, 238, { a: 'right', c: SUB }); text(g, (vent || v?.sv) && q.w > .001 ? '二氧化碳 + IPA' : '回收 / 放掉', 142, 274, { a: 'right', c: SUB });
  // 托盘带门，片子和片上的 IPA
  g.fillStyle = steel(g, 0, cy - 40, 0, cy + 40); rr(g, x0 - 32 + dx, cy - 42, 26, 84, 4); g.fill(); g.strokeStyle = '#4f5b67'; g.lineWidth = 1.2; g.stroke(); for (const d of [-1, 1]) { g.fillStyle = '#1e252c'; g.beginPath(); g.arc(x0 - 7 + dx, cy + d * 22, 3.2, 0, 7); g.fill(); }
  g.fillStyle = steel(g, 0, cy + 4, 0, cy + 11); rr(g, x0 - 8 + dx, cy + 4, 214, 6, 2); g.fill(); g.strokeStyle = '#66727e'; g.lineWidth = .8; g.stroke(); g.fillStyle = '#66727e'; for (const k of [16, 106, 192]) g.fillRect(x0 + k + dx, cy + 1, 5, 4);
  g.fillStyle = '#39434d'; g.fillRect(x0 + 10 + dx, cy - 2, 192, 3.2); if (q.liq > 0) { const f = clamp(q.liq / q.all * r.set.ipa / 20, .06, 1.5) * 5.2; g.fillStyle = rgba(IPA, .85); rr(g, x0 + 11 + dx, cy - 2 - f, 190, f, Math.min(2, f / 2)); g.fill(); }
  if (low && gas) for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { const k = (a * .6 + i / 4) % 1; arrow(g, 228 + d * (8 + k * 80), cy + half - 2.4, 228 + d * (18 + k * 80), cy + half - 2.4, 'rgba(255,255,255,.95)', 1.6); }
  if (side && gas) for (let i = 0; i < 6; i++) { const k = (a * .5 + i / 6) % 1; arrow(g, 332 - k * 196, cy - 8.5, 320 - k * 196, cy - 8.5, 'rgba(255,255,255,.95)', 1.8); }
  // 锁销
  for (const d of [-1, 1]) { const Y = cy + d * (42 + 25 * (1 - pin)); g.fillStyle = pin > .97 ? '#d79b1f' : '#c3ccd4'; g.strokeStyle = '#5a4210'; g.lineWidth = 1.2; rr(g, x0 - 44 + 1, d < 0 ? Y - 26 : Y, 11, 26, 2); g.fill(); g.stroke(); g.fillStyle = '#7f8b97'; rr(g, x0 - 50, cy + d * 75 - 9, 24, 18, 3); g.fill(); }
  if (pin > .5) { g.fillStyle = '#d79b1f'; g.fillRect(x0 - 43, cy - 44, 11, 88); g.strokeStyle = '#5a4210'; g.strokeRect(x0 - 43, cy - 44, 11, 88); }
  text(g, pin > .97 ? '锁好' : q.v && pin > .03 ? '锁了一半' : '没锁', x0 - 54, cy - 74, { a: 'right', b: 1, c: pin > .97 ? '#0b6b3a' : HOT });
  if (q.p > 1) { const F = q.p * 1e6 / 9.81e3 * .33 * .015; arrow(g, 70, cy, 22, cy, HOT, 2 + q.p / 5); text(g, `门上顶着`, 6, cy + 20, { a: 'left', c: HOT }); text(g, `${F.toFixed(1)} 吨`, 6, cy + 36, { a: 'left', b: 1, s: 14, c: HOT }); }
  // 两只压力表
  for (const [x, n] of [[286, '压力表 A'], [350, '压力表 B']]) { const y = 30, k = Math.PI * (.75 + 1.5 * clamp((q.v ? q.v[n.slice(-1)] : q.p) / 20)); g.strokeStyle = '#5f6b77'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x, cy - 66); g.stroke(); g.fillStyle = steel(g, x - 21, 0, x + 21, 0); g.beginPath(); g.arc(x, y, 21, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 17.5, 0, 7); g.fill(); g.strokeStyle = '#34404b'; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { const z = Math.PI * (.75 + 1.5 * i / 8); g.beginPath(); g.moveTo(x + Math.cos(z) * 17, y + Math.sin(z) * 17); g.lineTo(x + Math.cos(z) * 13.5, y + Math.sin(z) * 13.5); g.stroke(); } g.strokeStyle = RED; g.lineWidth = 2; g.beginPath(); g.moveTo(x - Math.cos(k) * 4, y - Math.sin(k) * 4); g.lineTo(x + Math.cos(k) * 13, y + Math.sin(k) * 13); g.stroke(); g.fillStyle = '#34404b'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  text(g, '两只压力表', 258, 13, { a: 'right', c: SUB }); text(g, `${q.v ? '真实 ' : ''}${q.p.toFixed(1)} MPa`, 258, 31, { a: 'right', b: 1, s: 15 }); text(g, `加热棒 · 腔体 ${r.set.temp} ℃`, x0 + 4, cy - 75, { a: 'left', c: SUB, halo: '#f3f6f8' });
}

// 五、沟里放大
export function trench(cv, r, t, a) {
  const W = 400, H = 178, g = begin(cv, W, H), q = recAt(r, t), base = 150, top = 66, n = 9, pit = 40, wt = 11, x0 = 20, e = r.ev.pull, bent = e && t >= e.t ? clamp((t - e.t) / 1.5) : 0, film = q.liq > 0 && !q.melted, hot = e && t >= e.t && t < e.t + 4;
  const fluid = mix(CO2, IPA, clamp(q.wl * 5)); g.save(); g.beginPath(); g.rect(0, 0, W, base); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = rgba(film ? CO2 : fluid, .05 + .6 * clamp(q.rho / 700)); g.fillRect(0, 0, W, base); dots(g, 0, 0, W, base, Math.round(clamp(q.rho / 2.6, 0, 200)), a, 'rgba(30,60,110,.5)', 1.3, 3);
  let lv = 0; if (film) { const f = clamp(q.liq / q.all * r.set.ipa / 20, 0, 1.6); lv = top - 4 - f * 30; const k = q.free ? clamp(q.liq / q.all * 1.25) : 1; const G = g.createLinearGradient(0, lv - 26 * (1 - k), 0, lv + 60 * (1 - k) + .1); G.addColorStop(0, rgba(IPA, 0)); G.addColorStop(1, rgba(IPA, .72)); g.fillStyle = k > .97 ? rgba(IPA, .72) : G; g.fillRect(0, k > .97 ? lv : 0, W, base); if (k > .05) { g.strokeStyle = rgba([9, 92, 66], k); g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, lv); g.lineTo(W, lv); g.stroke(); } }
  const lean = (i) => (i === n - 1 ? 0 : (i % 2 ? -1 : 1)) * (pit - wt) / 2 * bent * bent, xs = Array.from({ length: n }, (_, i) => x0 + i * pit), f = (y) => ((base - y) / (base - top)) ** 2;
  if (hot) { const lq = e.why === 'line' ? CO2 : IPA; for (let i = 0; i < n - 1; i++) { const y = clamp(top + 10 + (t - e.t) / 4 * 70 + (hash(i) - .5) * 18, top + 4, base - 2), l = xs[i] + wt + lean(i) * f(y), z = xs[i + 1] + lean(i + 1) * f(y); g.fillStyle = rgba(lq, .8); g.beginPath(); g.moveTo(xs[i] + wt, base); g.lineTo(l, y); g.quadraticCurveTo((l + z) / 2, y + 9, z, y); g.lineTo(xs[i + 1], base); g.fill(); g.strokeStyle = RED; g.lineWidth = 2.2; g.beginPath(); g.moveTo(l, y); g.quadraticCurveTo((l + z) / 2, y + 9, z, y); g.stroke(); } }
  for (let i = 0; i < n; i++) { const b = lean(i), x = xs[i], G = g.createLinearGradient(x, 0, x + wt, 0); G.addColorStop(0, '#5d6a78'); G.addColorStop(.4, '#a9b4bf'); G.addColorStop(1, '#4b5764'); g.fillStyle = G; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x, (base + top) / 2, x + b, top); g.lineTo(x + wt + b, top); g.quadraticCurveTo(x + wt, (base + top) / 2, x + wt, base); g.fill(); g.strokeStyle = '#36424e'; g.lineWidth = .8; g.stroke(); }
  g.restore(); g.fillStyle = '#6d7a87'; g.fillRect(0, base, W, H - base);
  const s = hot ? { line: '沟里出现液体二氧化碳，液面在拉墙', dew: '剩下的 IPA 结成液体，液面在拉墙', bare: 'IPA 没了，液面在沟里收干，在拉墙' }[e.why] : e && t >= e.t ? '墙已经粘在一起，后面怎么做都救不回来' : film ? (q.free ? '压力够了，液面正在化开' : '液面在墙顶上面，沟一直泡着：不拉墙') : q.rho > 60 ? `没有液面，IPA 还剩 ${q.wl * 100 < .01 ? '不到 0.01' : (q.wl * 100).toFixed(q.wl > .01 ? 1 : 2)}%` : '只剩稀薄的气，墙站得直';
  text(g, s, 200, 164, { b: 1, s: 14, c: '#fff' });
  text(g, '片面放大，高度和宽度是示意', 394, 11, { a: 'right', c: SUB, halo: '#fff' });
}

// 六、时序图
const TT = { step: 0, p: 24, T: 86, w: 148, sw: 206 }, ROW = 18, LH = 336;
export const LX = 62;
export const LW = 332;
const SW = [['门锁', (q, s) => !['load', 'open'].includes(s.key)], ['下面进气', (q, s) => s.in === 'low'], ['侧面进气', (q, s) => s.in === 'side'], ['排气', (q, s) => !!s.flow || s.key === 'down'], ['加热', () => true]];
export function lanes(cv, r, t) {
  const g = begin(cv, 400, LH), X = (k) => LX + k / r.T * LW, P = r.P, E = r.rec.filter((_, i) => i % 5 === 0);
  const box = (y, h) => { g.fillStyle = '#f1f4f7'; g.fillRect(LX, y, LW, h); }, name = (s, y, k = {}) => text(g, s, LX - 5, y, { a: 'right', ...k });
  name('步骤', 10); r.steps.forEach((s, i) => { const a = X(s.t0), w = X(s.t1) - a; if (w <= 0) return; g.fillStyle = r.rec.length && recAt(r, t).si === i ? HOT : i % 2 ? '#7a8896' : '#5b6875'; g.fillRect(a, 2, Math.max(1, w - .8), 17); g.font = '600 12px system-ui'; for (const n of [s.name, s.name.slice(0, 2)]) if (w > g.measureText(n).width + 4) { text(g, n, a + w / 2, 11, { b: 1, c: '#fff' }); break; } });
  const curve = (y, h, get, max, c, w = 2.2, d = [], min = 0) => { g.save(); g.beginPath(); g.rect(LX, y - 2, LW, h + 4); g.clip(); g.setLineDash(d); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); let pen = 0; for (const q of E) { const v = get(q); if (v == null) { pen = 0; continue; } g[pen ? 'lineTo' : 'moveTo'](X(q.t), y + h - clamp((v - min) / (max - min), -.1, 1.1) * h); pen = 1; } g.stroke(); g.restore(); };
  const lim = (y, s, at = .5, c = RED) => { g.strokeStyle = c; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(LX, y); g.lineTo(LX + LW, y); g.stroke(); g.setLineDash([]); text(g, s, LX + LW * at + 3, y - 7, { a: at ? 'center' : 'left', c, halo: '#f1f4f7' }); };
  const h = 54, Yp = (p) => TT.p + h - p / 20 * h, Yt = (v) => TT.T + h - v / 120 * h, Yw = (v) => TT.w + 50 - clamp((Math.log10(Math.max(v, 1e-5)) + 5) / 5) * 50;
  box(TT.p, h); lim(Yp(P['co2.pc'].v), `临界 ${P['co2.pc'].v}`, .74); curve(TT.p, h, (q) => (q.liq > 0 || mol(q.wl) > .004 ? q.pc : null), 20, '#0b6b4b', 1.4, [4, 3]); curve(TT.p, h, (q) => q.p, 20, '#2f6fae'); name('压力', TT.p + 14, { b: 1 }); name('MPa', TT.p + 30, { c: SUB }); name('0～20', TT.p + 46, { c: SUB });
  box(TT.T, h); lim(Yt(P['co2.tc'].v), `临界 ${P['co2.tc'].v}`); curve(TT.T, h, (q) => (q.liq > 0 && !q.melted ? q.Tf : null), 120, '#0b6b4b', 1.4, [4, 3]); curve(TT.T, h, (q) => q.T, 120, HOT); name('温度', TT.T + 14, { b: 1 }); name('℃', TT.T + 30, { c: SUB }); name('0～120', TT.T + 46, { c: SUB });
  box(TT.w, 50); lim(Yw(P['lim.ipa'].v / 100), `降压前要低于 ${P['lim.ipa'].v}%`, 0); g.save(); g.beginPath(); g.rect(LX, TT.w, LW, 50); g.clip(); g.strokeStyle = rgba(IPA); g.lineWidth = 2.2; g.beginPath(); let on = false; for (const q of E) { const v = q.liq > 0 && !q.melted ? 1 : q.wl; if (q.si > 6) break; g[on ? 'lineTo' : 'moveTo'](X(q.t), Yw(v) + 1.2); on = true; } g.stroke(); g.restore(); name('片边 IPA', TT.w + 13, { b: 1 }); name('一格', TT.w + 29, { c: SUB }); name('差十倍', TT.w + 43, { c: SUB }); g.strokeStyle = 'rgba(90,104,117,.18)'; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(LX, TT.w + i * 10); g.lineTo(LX + LW, TT.w + i * 10); g.stroke(); }
  SW.forEach(([n, f], i) => { const y = TT.sw + i * ROW; box(y, 14); name(n, y + 7.5); for (const s of r.steps) if (f(null, s)) { g.fillStyle = '#33475b'; g.fillRect(X(s.t0), y + 2, Math.max(0, X(s.t1) - X(s.t0)) + .4, 10); } });
  const y = TT.sw + SW.length * ROW; box(y, 14); name('液面', y + 7.5, { b: 1 }); let p0 = null; const st = (q) => (q.pull ? 'bad' : q.liq > 0 && !q.melted ? 'on' : ''); const seg = (k, a, b) => { if (!k) return; const w = Math.max(k === 'bad' ? 3 : 0, X(b) - X(a)); g.fillStyle = k === 'bad' ? RED : rgba(IPA, .75); g.fillRect(X(a), y, w, 14); if (k === 'on' && w > 84) text(g, '在墙顶上面', X(a) + w / 2, y + 7.5, { b: 1, c: '#fff' }); if (k === 'bad') text(g, '✕ 拉墙', X(a) > 330 ? X(a) - 4 : X(a) + w + 4, y + 7.5, { a: X(a) > 330 ? 'right' : 'left', b: 1, c: RED, halo: '#fff' }); };
  let from = 0; for (const q of r.rec) { const k = st(q); if (p0 !== null && k !== p0) { seg(p0, from, q.t); from = q.t; } p0 = k; } seg(p0, from, r.T);
  const end = y + 16; const dt = r.T > 220 ? 50 : r.T > 90 ? 20 : 10; for (let k = 0; k <= r.T - dt * .2; k += dt) text(g, `${k}`, X(k), end + 8, { c: SUB }); text(g, '秒', LX - 5, end + 8, { a: 'right', c: SUB });
  g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(t), 0); g.lineTo(X(t), end); g.stroke();
}
