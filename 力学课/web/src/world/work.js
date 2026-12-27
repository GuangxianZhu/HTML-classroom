// 第 4 批的物理：推雪橇、沿着坡滑、功率、减速伞、最高车速、过减速带。写法和 push.js 一样，不碰页面，Node 能直接测。
import { G, CAR, WIND, CHUTE, POWER, SLED, CORNER, ROADS, SLOPE_L } from './params.js';
import { H, Recorder } from './sim.js';
import { runPush } from './push.js';

/** 冰面上推雪橇：用 F 牛推 d 米就松手，松手以后自己滑 after 秒。W 是做到现在的功 */
export function runSled({ F, d, m = SLED, after = 1 }) {
  const a = F / m, t1 = Math.sqrt(2 * d / a), v1 = a * t1, R = new Recorder(['x', 'v', 'W']), n = Math.ceil((t1 + after) * 60);
  for (let i = 0; i <= n; i++) { const t = (t1 + after) * i / n, k = Math.min(t, t1), x = a * k * k / 2 + v1 * (t - k); R.push({ t, x, v: a * k, F: t < t1 ? F : 0, W: F * Math.min(x, d) }); }
  return Object.assign(R, { t1, v1 });
}

/** 坡的样子：几个点 [[横着几米, 高几米], …] 连成一条没有折角的线。at(沿坡走了几米) → 在哪、多高、多斜 */
export function makeTrack(pts) {
  const n = pts.length, d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0])), m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  const yx = (x) => { if (x < pts[0][0]) return [pts[0][1], 0]; if (x > pts[n - 1][0]) return [pts[n - 1][1], 0]; let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], u = (x - pts[i][0]) / h, a = pts[i][1], b = pts[i + 1][1], p = m[i] * h, q = m[i + 1] * h; return [a + u * (p + u * (3 * (b - a) - 2 * p - q + u * (p + q - 2 * (b - a)))), (p + u * (2 * (3 * (b - a) - 2 * p - q) + 3 * u * (p + q - 2 * (b - a)))) / h]; };
  const x0 = pts[0][0], X = pts[n - 1][0], N = 1600, S = [0], dx = (X - x0) / N; for (let i = 1; i <= N; i++) S.push(S[i - 1] + Math.hypot(dx, yx(x0 + i * dx)[0] - yx(x0 + (i - 1) * dx)[0])); const L = S[N];
  const at = (s) => { let x; if (s <= 0) x = x0 + s; else if (s >= L) x = X + s - L; else { let a = 0, b = N; while (b - a > 1) { const k = (a + b) >> 1; if (S[k] <= s) a = k; else b = k; } x = x0 + (a + (s - S[a]) / (S[b] - S[a])) * dx; } const [y, k] = yx(x), c = Math.hypot(1, k); return { x, y, sin: k / c, a: Math.atan(k) }; };
  return { at, yx, L, x0, X, pts, sAt: (x) => { const i = (x - x0) / dx; return i <= 0 ? x - x0 : i >= N ? L + x - X : S[Math.floor(i)] + (S[Math.floor(i) + 1] - S[Math.floor(i)]) * (i - Math.floor(i)); } };
}
/**
 * 沿着坡走。push / drag 是牛，可以是 (现在的样子) => 牛；drag 只拖正在动的东西。len：走到这么远就收。
 * 每一格记下三样：Ep 高处存着的、Ek 动能、Q 变成热的；W 是发动机做的功。前三样加起来 = 开头的 + W。
 */
export function runTrack({ track, s: s0 = 0, v = 0, m = CAR.m, push = 0, drag = 0, len = Infinity, T = 60, settle = .8, back = false }) {
  const val = (f, q) => (typeof f === 'function' ? f(q) : f), R = new Recorder(['s', 'x', 'y', 'v', 'wheel', 'Ep', 'Ek', 'Q', 'W', 'sin', 'a']), q = { t: 0, s: s0, v, Q: 0, W: 0, wheel: 0, push: 0, drag: 0 }, h = H;
  const fill = () => { const p = track.at(q.s); Object.assign(q, { x: p.x, y: p.y, sin: p.sin, a: p.a, Ep: m * G * p.y, Ek: m * q.v * q.v / 2 }); }, acc = (dir) => { q.push = val(push, q); q.drag = val(drag, q); return (q.push - dir * q.drag) / m - G * track.at(q.s).sin; }; let still = 0; fill(); acc(1); R.push(q);
  for (let i = 1; i <= T / h; i++) {
    const dir = q.v > 0 ? 1 : q.v < 0 ? -1 : 0; let a = acc(dir || 1);
    if (!dir) { const pull = q.push / m - G * track.at(q.s).sin; if (Math.abs(pull) <= q.drag / m + 1e-6 || still) a = 0; else a = pull - Math.sign(pull) * q.drag / m; if (a < 0 && !back) a = 0; }
    if (!dir && !a) { still += h; q.t += h; if (!R.halt) { R.halt = { t: q.t - h, s: q.s, x: q.x, y: q.y }; } if (still >= settle) { fill(); R.push(q); break; } continue; }
    const s1 = q.s; let v1 = q.v + a * h, ds = q.v * h + a * h * h / 2; if (dir && v1 * dir <= 0) { ds = q.v * q.v / 2 / Math.abs(a) * dir; v1 = 0; }
    q.s += ds; if (v1) { const a2 = acc(dir || Math.sign(a)); v1 = q.v + (a + a2) / 2 * h; if (dir && v1 * dir < 0) v1 = 0; } q.v = v1; q.Q += q.drag * Math.abs(ds); q.W += q.push * ds; q.wheel += (q.s - s1) / CAR.wheelR; q.t += h; fill(); if (i % 4 === 0 || !q.v) R.push(q);
    if (q.s >= len || q.s < s0 - 40) { if (R.last.t < q.t) R.push(q); R.done = q.s >= len; break; }
  }
  return R;
}
/** 直直的坡：高 h 米，沿坡长 l 米，前后各接一段平地 */
export const ramp = (h, l) => { const w = Math.sqrt(l * l - h * h); return { h, l, w }; };

/** 发动机：每秒做的功不变，推力 = 功率 ÷ 车速；起步太慢时最多只有轮胎抓得住的那么大 */
export const pushAt = (v, W = POWER) => Math.min(ROADS.dry.grip, W / Math.max(v, .1));
/** 油门到底。wind 是风的那个数（力 = wind × 车速 × 车速），不算风就写 0；to：快到多少就收 */
export function runPower({ power = POWER, v = 10, wind = 0, m = CAR.m, T = 15, to = Infinity }) {
  const R = runPush({ m, v, T, push: (s) => pushAt(s.v, power), drag: (s) => wind * s.v * s.v }), i = R.f.findIndex((s) => s.v >= to); if (i > 0) R.f.length = i + 1; return R;
}
export const windAt = (v, c = WIND) => c * v * v;
/** 最高车速：推的和风拖的一样大 */
export const topSpeed = (power = POWER, c = WIND) => Math.cbrt(power / c);
/** 开着车上长坡：发动机每秒做的功不变，坡把车往下拉 */
export const runHillPower = ({ rise, v, power = POWER, T = 6 }) => { const pull = CAR.m * G * rise / SLOPE_L; return Object.assign(runPush({ v, T, push: (s) => pushAt(s.v, power) - pull }), { pull }); };
/** 电机提着电梯匀速往上：速度 = 功率 ÷ 重力 */
export const liftTime = ({ power, m = 500, h = 20 }) => h / (power / (m * G));

/** 减速伞，一步 h 秒：这一步里假装力不变。返回每一步的 [秒, 车速] */
export function stepChute({ v = 40, h, T = 15, k = CHUTE, m = CAR.m }) { const p = [[0, v]]; for (let i = 1; i <= Math.round(T / h); i++) { v -= v * k / m * h; p.push([i * h, v]); } return p; }
/** 真的（步子切到 1/240 秒） */
export const runChute = ({ v = 40, T = 15, k = CHUTE } = {}) => runPush({ v, T, drag: (s) => s.v * k, settle: 99 });

/** 路面有多高：减速带是一个圆鼓包，在 list 里的每一处 */
export const bumpY = (x, list, { wide, high } = CORNER) => { for (const b of list) { const u = (x - b) / wide; if (u > -.5 && u < .5) return high * (1 + Math.cos(2 * Math.PI * u)) / 2; } return 0; };
/** 车的一个角开过减速带。c 是减震器多强（每秒 1 米顶回来几牛）。y 是车身比平时高几米，w 是车轮高几米 */
export function runCorner({ k = CORNER.k, c = 0, m = CORNER.m, v = CORNER.v, bumps = [1], T = 6, y = 0, x = 0 }) {
  const s = { t: 0, x, y, w: bumpY(x, bumps), vy: 0, Q: 0 }, R = new Recorder(['x', 'y', 'w', 'vy', 'Q', 'Es', 'Ek', 'wheel']), h = 1 / 960, put = () => R.push({ ...s, Es: k * (s.y - s.w) ** 2 / 2, Ek: m * s.vy * s.vy / 2, wheel: s.x / CAR.wheelR }); put();
  for (let i = 1; i <= T / h; i++) { const x1 = s.x + v * h, w1 = bumpY(x1, bumps), wv = (w1 - s.w) / h, rel = s.vy - wv, a = (-k * (s.y - s.w) - c * rel) / m; s.vy += a * h; s.y += s.vy * h; s.Q += c * rel * rel * h; s.x = x1; s.w = w1; s.t += h; if (i % 16 === 0) put(); }
  return R;
}
/** 从 t0 往后，车身离平时最远有几厘米 */
export const swing = (R, t0 = 0) => Math.max(...R.f.filter((s) => s.t >= t0).map((s) => Math.abs(s.y))) * 100;
/** 晃一个来回要几秒 */
export const period = (k = CORNER.k, m = CORNER.m) => 2 * Math.PI * Math.sqrt(m / k);
