// 试验台和道具的平面画法（没有三维时用）。和 bench.js 吃同一张清单。
import { drawCar } from '../ui.js';
import { CAR, LIFT, SLOPE_L } from '../world/params.js';
const size = (m) => .3 * Math.cbrt(m);
/** P(x, y) → 画布上的点；k = 一米几个像素 */
export function drawProps(g, list, P0, k) {
  let z = 0; const P = (x, y) => P0(x, y, z);
  const line = (pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); }, rect = (x, y, w, h, c) => { const [a, b] = P(x, y + h); g.fillStyle = c; g.fillRect(a, b, w * k, h * k); }, disc = (x, y, r, c) => { const [a, b] = P(x, y); g.fillStyle = c; g.beginPath(); g.arc(a, b, Math.max(1, r * k), 0, 7); g.fill(); }, word = (s, x, y, px, c = '#1c242b') => { const [a, b] = P(x, y); g.fillStyle = c; g.font = `700 ${Math.max(9, px)}px "Noto Sans SC",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, a, b); g.textBaseline = 'alphabetic'; };
  const D = {
    mark: (p) => rect(p.x - (p.w || .12) / 2, -.04, p.w || .12, .04, p.c || '#f28a12'),
    cart: (p) => { for (let i = 0; i < (p.boxes || 0); i++) { const [x, y] = [[-.25, .75], [.25, .75], [-.25, 1.2], [.25, 1.2], [0, 1.65]][i]; rect(p.x + x - .22, y - .22, .44, .44, '#b98a55'); word('20', p.x + x, y, .18 * k); } line([P(p.x - .8, 1.06), P(p.x - .55, .94), P(p.x + .55, .94), P(p.x + .55, .52), P(p.x - .5, .52), P(p.x - .5, .94)], '#8c979f', 3); line([P(p.x - .5, .52), P(p.x - .5, .22), P(p.x + .46, .22)], '#8c979f', 3); for (const x of [-.46, .44]) disc(p.x + x, .09, .09, '#17181a'); },
    block: (p) => { const a = p.size || size(p.m); rect(p.x - a / 2, p.y || 0, a, a, p.wood ? '#c69a63' : '#8b959c'); word(p.name ?? `${p.m} 千克`, p.x, (p.y || 0) + a / 2, a * k * .2); },
    ball: (p) => disc(p.x, p.y + p.r, p.r, p.c || '#7b858c'),
    spring: (p) => { const [ax, ay] = P(p.a[0], p.a[1]), [bx, by] = P(p.b[0], p.b[1]), n = 14, dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, q = []; for (let i = 0; i <= n; i++) { const u = i / n * .75, s = i % 2 ? 5 : -5; q.push([ax + dx * u - dy / l * s, ay + dy * u + dx / l * s]); } line(q, '#6d7a83', 2); line([[ax + dx * .75, ay + dy * .75], [bx, by]], '#f28a12', 9); },
    rope: (p) => line([P(p.a[0], p.a[1]), P(p.b[0], p.b[1])], '#c88f2a', 3),
    person: (p) => { const s = p.h / 1.75, y = p.y || 0, d = p.dir || 1, ln = Math.sin(p.lean || 0), q = (x, h) => P(p.x + x * s * d, y + h * s); line([q(-.06, 0), q(-.03, .45), q(0, .85)], '#39424c', .13 * s * k); line([q(.08, 0), q(.05, .45), q(0, .85)], '#39424c', .13 * s * k); line([q(0, .9), q(ln * .5, 1.38)], p.c || '#2f6f9e', .27 * s * k); const a = (p.arm || 0) * 1.5; line([q(ln * .5, 1.34), q(ln * .5 + Math.sin(a) * .55, 1.34 - Math.cos(a) * .55)], '#d99a6c', .08 * s * k); if (p.bag) rect(p.x - (d > 0 ? .42 : -.17) * s, y + .95 * s, .26 * s, .34 * s, '#b98a55'); disc(p.x + ln * .75 * s * d, y + 1.62 * s, .13 * s * (p.h < 1.5 ? 1.2 : 1), '#e2ae86'); if (p.skate) rect(p.x - .16, y - .01, .34, .03, '#5b646b'); },
    scale: (p) => rect(p.x - .26, p.y || 0, .52, .06, '#5b646b'),
    screen: (p) => { const w = p.w || .9; rect(p.x - w / 2, p.y - w * .2, w, w * .4, '#0d1a14'); word(p.text, p.x, p.y, w * k * .2, p.bad ? '#ff7a5c' : '#7dffb0'); },
    frame: (p) => { for (const s of [-1, 1]) rect(p.x + s * p.w / 2 - .06, 0, .12, p.h, '#d79a18'); rect(p.x - p.w / 2 - .06, p.h - .07, p.w + .12, .14, '#d79a18'); },
    lift: (p) => { rect(-1.75, 0, 3.5, 29, '#b9b5aa'); for (let i = 0; i < 7; i++) { rect(-1.7, i * LIFT.floor - .1, 3.4, .1, '#f2c230'); word(`${i + 1} 楼`, -1.2, i * LIFT.floor + 3.1, .32 * k, '#26323b'); } line([P(0, p.y + 2.6), P(0, 30)], '#2b3137', 2); rect(-1.25, p.y - .1, 2.5, 2.7, '#8c979f'); rect(-1.18, p.y, 2.36, 2.52, '#e6eaec'); },
    slope: (p) => { const a = Math.asin(Math.max(0, p.rise) / SLOPE_L), w = Math.cos(a) * SLOPE_L, q = [P(0, 0), P(w, 0), P(w, p.rise)]; g.fillStyle = '#c9c3b6'; g.beginPath(); q.forEach((e, i) => (i ? g.lineTo(...e) : g.moveTo(...e))); g.fill(); if (p.top) rect(w, 0, 5, p.rise, '#c9c3b6'); line([P(-9, 0), q[0], q[2], ...(p.top ? [P(w + 5, p.rise)] : [])], { dry: '#5d6468', wet: '#3a3f45', ice: '#8fb8d0' }[p.road || 'dry'], 5); if (p.grab) disc(w, p.rise + .1, .24, '#f28a12'); },
    car: (p) => { const [x, y] = P(p.x, p.y || 0); g.save(); g.translate(x, y); g.rotate(-(p.tilt || 0)); drawCar(g, 0, 0, CAR.len * k, { color: p.color, wheel: p.s?.wheel || 0, dir: 1 }); g.restore(); },
  };
  for (const p of [...(list || [])].sort((a, b) => (a.z ?? a.a?.[2] ?? 0) - (b.z ?? b.a?.[2] ?? 0))) { z = p.z ?? p.a?.[2] ?? 0; D[p.k]?.(p); }
}
export const FLOOR2 = { tile: ['#dfe5e7', '#b4b9bb'], ice: ['#dfe8ec', '#bcd9e8'], moon: ['#0b0e14', '#8f8f8c'] };
