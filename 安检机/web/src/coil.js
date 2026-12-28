// 手持探测器的数字来源：线圈、金属的反应、报警线。浏览器和 Node 通用
// 探测器自己的坐标：x 沿长度（把手在 -x）、y 朝操作员那一面、z 沿宽度；线圈平面在 y = 0。单位米
export const W = {
  L: .42, w: .083, t: .033,          // 长、宽、厚（常见款 42 × 8.3 × 4.1 厘米）
  coil: { a: .18, b: .06 },          // 长圆形线圈的长和宽（按外形估算）
  f: 53e3,                           // 每秒来回多少次
  ball: .015, near: .08,             // 小球半径；本课规定：钢球离外壳 8 厘米开始响
};
/** 长圆形线圈上的点，t 从 0 到 1 转一圈 */
export function coilAt(t, a = W.coil.a, b = W.coil.b) { const r = b / 2, s = a - b, c = Math.PI * r, P = 2 * (s + c); let q = (((t % 1) + 1) % 1) * P; if (q < s) return [-s / 2 + q, 0, r]; q -= s; if (q < c) { const k = q / r; return [s / 2 + Math.sin(k) * r, 0, Math.cos(k) * r]; } q -= c; if (q < s) return [s / 2 - q, 0, -r]; q -= s; const k = q / r; return [-s / 2 - Math.sin(k) * r, 0, -Math.cos(k) * r]; }
const N = 40, SEG = Array.from({ length: N }, (_, i) => { const p = coilAt(i / N), q = coilAt((i + 1) / N); return [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2, q[0] - p[0], q[2] - p[2]]; });
/** 线圈在一点产生的磁场（毕奥–萨伐尔，只管相对大小） */
export function field(x, y, z) { let X = 0, Y = 0, Z = 0; for (const [cx, cz, dx, dz] of SEG) { const rx = x - cx, rz = z - cz, d = (rx * rx + y * y + rz * rz) ** -1.5; X += -dz * y * d; Y += (dz * rx - dx * rz) * d; Z += dx * y * d; } return [X, Y, Z]; }
// ---------- 金属球在来回变化的磁场里被带出多大的反应 ----------
export const STUFF = { fe: { t: '钢', mu: 100, s: 6e6 }, al: { t: '铝', mu: 1, s: 3.5e7 }, cu: { t: '黄铜', mu: 1, s: 1.6e7 }, pe: { t: '塑料', mu: 1, s: 1e-14 }, water: { t: '水', mu: 1, s: .05 } };
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
/** 导电又导磁的球放进均匀交变磁场的标准解（Wait），返回复数；良导体趋近 -1 */
export function chi(R, mu, s, f = W.f) {
  const k = R * Math.sqrt(2 * Math.PI * f * 4e-7 * Math.PI * mu * s / 2), x = [k, k], x2 = mul(x, x); let q;   // q = j2 / j0
  if (k < .05) q = [x2[0] / 15, x2[1] / 15]; else { const e = Math.exp(-2 * k), c = Math.cos(2 * k), n = Math.sin(2 * k), num = [e * c + 1, e * n], den = [e * c - 1, e * n], cot = mul([0, 1], div(num, den)), a = div([3, 0], x2), b = div([3 * cot[0], 3 * cot[1]], x); q = [a[0] - 1 - b[0], a[1] - b[1]]; }
  return div([2 * (mu - 1) + (2 * mu + 1) * q[0], (2 * mu + 1) * q[1]], [mu + 2 + (mu - 1) * q[0], (mu - 1) * q[1]]);
}
const memo = {}; export const react = (k, R) => memo[k + R] ??= Math.hypot(...chi(R, STUFF[k].mu, STUFF[k].s)) * R ** 3;
/** 一块东西（当成半径 R 的球）在探测器坐标 p 处，信号有多强 */
const raw = (k, R, p) => { const [a, b, c] = field(...p); return react(k, R) * (a * a + b * b + c * c); };
const off = (gap) => gap + W.t / 2 + W.ball, LINE = raw('fe', W.ball, [0, off(W.near), 0]);
/** 信号是报警线的几倍，大于 1 就响 */
export const signal = (k, R, p) => raw(k, R, p) / LINE;
export const ballSignal = (k, gap) => signal(k, W.ball, [0, off(gap), 0]);
export const reach = (k) => { let lo = 0, hi = .5; if (ballSignal(k, 0) < 1) return 0; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; ballSignal(k, m) > 1 ? lo = m : hi = m; } return hi; };
export const DROP = Math.round(ballSignal('fe', .05) / ballSignal('fe', .10));   // 5 厘米退到 10 厘米，信号剩几分之一
// ---------- 摊在桌上的那包东西：哪几样有金属，金属从哪到哪（包的坐标，y 按摊平后算），当成多大的球（估算） ----------
export const METAL = [{ id: 'umbrella', k: 'fe', R: .021, a: [-.13, .026, .108], b: [.03, .026, .108] }, { id: 'scissors', k: 'fe', R: .021, a: [-.13, .006, .012], b: [-.01, .006, -.006] }, { id: 'bank', k: 'al', R: .02, a: [.03, .012, .012], b: [.11, .012, .012] }, { id: 'keys', k: 'cu', R: .02, a: [.155, .005, .088], b: [.187, .005, .088] }];
export const SWEEP = { y: .095, z: .03 };   // 探测器中心离桌面多高、偏外多少
/** 探测器横放在 x 处（长度方向沿 z），每样金属给出报警线的几倍 */
export const table = (x) => METAL.map((m) => { let s = 0; for (let i = 0; i < 5; i++) { const f = i / 4, p = m.a.map((v, j) => v + (m.b[j] - v) * f); s += signal(m.k, m.R, [p[2] - SWEEP.z, p[1] - SWEEP.y, p[0] - x]) / 5; } return s; });
