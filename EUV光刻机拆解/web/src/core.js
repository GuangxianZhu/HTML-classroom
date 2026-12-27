// 唯一的数字来源：光路坐标、收集镜椭球、能量账、气体吸收、场的排布。浏览器和 Node 通用，不 import three
// 坐标：米。x 向右（光源在左、扫描机在右），y 向上，z 朝着看的人；光路都在 z = 0 这个面里
const Y0 = 0.35, p = (x, y) => [x, +(y + Y0).toFixed(6), 0];
export const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a); return a.map((v) => v / l); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const reflect = (d, n) => add(d, n, -2 * dot(d, n));

export const IF = p(0.75, 1.35), FF = p(1.85, 2.30), PF = p(1.45, 1.15), G = p(2.34, 1.90), R = p(2.45, 2.85);
export const M = [p(2.58, 1.72), p(2.72, 2.50), p(2.86, 1.50), p(3.05, 2.30), p(3.33, 1.24), p(3.60, 1.90)], W = p(3.60, 1.00);
export const AX = unit(sub(FF, IF));                       // 收集镜的轴，对着场镜
export const NX = [-AX[1], AX[0], 0];                      // 锡滴飞行方向的反方向（垂直于轴）
export const FOC = { near: 0.20, far: 1.45, rim: 0.325, hole: 0.045 };   // 收集镜：到两个焦点的距离、半径、中间的孔
export const P = add(IF, AX, -(FOC.far - FOC.near));       // 等离子体的位置 = 近焦点
export const E = (() => { const a = (FOC.near + FOC.far) / 2, c = (FOC.far - FOC.near) / 2; return { a, c, b: Math.sqrt(a * a - c * c), o: mix(P, IF, .5) }; })();
// 椭球上离轴 r、绕轴 phi 的一点（世界坐标）和朝里的法线
export function onCollector(r, phi) {
  const u = -E.a * Math.sqrt(1 - (r / E.b) ** 2), v = r * Math.cos(phi), w = r * Math.sin(phi);
  const q = add(add(E.o, AX, u), NX, v); q[2] += w;
  const g = [u / E.a ** 2, v / E.b ** 2, w / E.b ** 2], n = add(add([0, 0, 0], AX, -g[0]), NX, -g[1]); n[2] -= g[2];
  return { q, n: unit(n) };
}
// 从 src 出发打到收集镜上的一把光，算出在中间焦点那个平面上的落点
export function trace(src, rings = [.09, .17, .25, .31], N = 16) {
  const out = [];
  for (const r of rings) for (let i = 0; i < N; i++) { const { q, n } = onCollector(r, i / N * Math.PI * 2 + r), d = reflect(unit(sub(q, src)), n), t = dot(sub(IF, q), AX) / dot(d, AX), h = add(q, d, t); out.push({ src, q, d, hit: h, off: len(sub(h, IF)) }); }
  return out;
}
export const plasmaAt = (mm) => add(P, NX, mm / 1000);
export const missMM = (mm) => { const t = trace(plasmaAt(mm)); return t.reduce((s, r) => s + r.off, 0) / t.length * 1000; };

// 光路一站一站。r = 光束在这里的半宽 [光路平面内, z 方向]（米）
export const PATH = [
  { id: 'IF', at: IF, r: [.004, .004] }, { id: 'field', at: FF, r: [.35, .35] }, { id: 'pupil', at: PF, r: [.15, .15] }, { id: 'relay', at: G, r: [.05, .06] }, { id: 'mask', at: R, r: [.010, .052] },
  { id: 'm1', at: M[0], r: [.05, .07] }, { id: 'm2', at: M[1], r: [.07, .09] }, { id: 'm3', at: M[2], r: [.04, .06] }, { id: 'm4', at: M[3], r: [.055, .08] }, { id: 'm5', at: M[4], r: [.035, .045] }, { id: 'm6', at: M[5], r: [.31, .31] }, { id: 'wafer', at: W, r: [.001, .013] }];
export const normalAt = (i) => unit(add(unit(sub(PATH[i - 1].at, PATH[i].at)), unit(sub(PATH[i + 1].at, PATH[i].at))));
// 光斑在镜面上的一圈点：斜着照就会拉长。a = 角度，k = 半径比例。画光束和查挡光都用它
export function foot(i, a, k = 1) { const s = PATH[i], c = Math.cos(a) * k * s.r[0], w = Math.sin(a) * k * s.r[1]; if (!i || i === PATH.length - 1) { const d = unit(sub(PATH[i ? i : 1].at, PATH[i ? i - 1 : 0].at)), q = add(s.at, i ? [1, 0, 0] : [-d[1], d[0], 0], i ? -c * Math.sign(d[1]) * -1 : c); q[2] += w; return q; } const n = normalAt(i), q = add(s.at, [-n[1], n[0], 0], c / dot(n, unit(sub(PATH[i - 1].at, s.at)))); q[2] += w; return q; }
// 两张台子换位，k 0→1：绕着中点转半圈。返回 1 号台相对中点的位移，2 号台取反
export const GAP = .97, swapAt = (k) => [Math.cos(k * Math.PI) * GAP / 2, Math.sin(k * Math.PI) * .60];
export const incidence = (i) => Math.acos(dot(normalAt(i), unit(sub(PATH[i - 1].at, PATH[i].at)))) * 180 / Math.PI;

// ---------- 数字 ----------
export const N = { lambda: 13.5, NA: .33, k1: .33, mag: 4, dropUm: 25, dropV: 70, rate: 50000, refl: .7, bounces: 11, powerIF: 250, field: [26, 33], wafer: 300, waferG: 7, maskG: 15 /* 课本取值，见 parts.js 的 SRC */, sense: 20000 };
export const dropGapMM = N.dropV / N.rate * 1000, dropGapUs = 1e6 / N.rate;
export const left = (refl, n) => refl ** n;
export const resolution = (NA = N.NA) => N.k1 * N.lambda / NA;            // nm
export const depthOfFocus = N.lambda / N.NA ** 2;                         // nm，总范围，取 λ / NA²
// 气体吸收：截面 m²/分子（13.5 nm 附近的量级），光程 8 m
export const GAS = { air: { name: '空气', s: 5.5e-22 }, h2: { name: '氢气', s: 5e-24 } }, PATHLEN = 8;
export const through = (gas, Pa, L = PATHLEN) => Math.exp(-(Pa / (1.38e-23 * 295)) * GAS[gas].s * L);
// 晶圆上的格子：中心对齐，四个角至少有一个在有效区里就曝
export const FIELDS = (() => {
  const [w, h] = N.field, R0 = 147, out = []; let row = 0;
  for (let j = -5; j <= 5; j++) { const line = []; for (let i = -6; i <= 6; i++) { const z = (i + .5) * w, x = j * h; if ([[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => Math.hypot(z + a * w / 2, x + b * h / 2) < R0)) line.push({ x: x / 1000, z: z / 1000 }); } if (line.length) out.push(...(row++ % 2 ? line.reverse() : line)); }
  return out;
})();
// 第 t 格（小数）时两个台子在哪：每格先走位再扫描。dx/dz 是晶圆台相对原点的位移，mx 是掩模台
export function scanAt(t) {
  const n = FIELDS.length, i = Math.min(n - 1, Math.max(0, Math.floor(t))), u = Math.min(1, Math.max(0, t - i)), f = FIELDS[i], g = FIELDS[Math.max(0, i - 1)], half = N.field[1] / 2000, sgn = i % 2 ? -1 : 1, S = .3;
  const e = (k) => k * k * (3 - 2 * k); if (u < S && i) { const k = e(u / S), x0 = -g.x + sgn * half, x1 = -f.x + sgn * half; return { i, scan: false, dx: x0 + (x1 - x0) * k, dz: -g.z + (g.z - f.z) * k, mx: -sgn * half * N.mag, k: 0 }; }
  const k = i ? (u - S) / (1 - S) : u, s = sgn * half * (1 - 2 * k); return { i, scan: true, dx: -f.x + s, dz: -f.z, mx: -s * N.mag, k };
}
// 光圈形状：瞳镜上半径归一到 1 的一点亮不亮。z 是横（晶圆上沿狭缝方向），u 是竖
export const SHAPES = {
  disc: { name: '圆盘', use: '什么图案都能印，谁也不特别清楚', on: (z, u) => Math.hypot(z, u) < .62 },
  ring: { name: '圆环', use: '横线竖线都要细的时候用', on: (z, u) => { const r = Math.hypot(z, u); return r > .55 && r < .92; } },
  dipole: { name: '两极', use: '只印一个方向的密线，这个方向最清楚', on: (z, u) => Math.hypot(Math.abs(z) - .66, u) < .3 },
  quad: { name: '四极', use: '横竖都有密线，斜线就顾不上了', on: (z, u) => Math.min(Math.hypot(Math.abs(z) - .68, u), Math.hypot(z, Math.abs(u) - .68)) < .26 } };
// 每反射一次，光束里的左右会对调；画光束时让前后两圈的点对得上，光束才不会拧成麻花
export function flip(i, a) { const A = foot(i, 0), a0 = PATH[i].at, b0 = PATH[i + 1].at, B = foot(i + 1, 0), d = unit(sub(b0, a0)), n = [-d[1], d[0], 0], s = Math.sign(dot(sub(A, a0), n)) * Math.sign(dot(sub(B, b0), n)); const cross = PATH[i].id === 'm4' ? -1 : 1; return s * cross < 0 ? Math.PI - a : a; }
