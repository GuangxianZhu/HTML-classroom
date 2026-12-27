// 第 3 批的物理：掉下来、松油门、推车、拉木块、几个力一起推、轮胎抓地、上坡、拖车、电梯。
// 写法和 sim.js 一样：把力加起来，一小步一小步往前算，记下来。不碰页面，Node 能直接测。
import { G, CAR, ROADS, VAN, SPIN, SLOPE_L, SKATE, LIFT, DIVE } from './params.js';
import { H, Recorder } from './sim.js';

const val = (f, s) => (typeof f === 'function' ? f(s) : f);
/**
 * 沿着一条直线推。push 往前推多少牛；drag 往后拖多少牛（只拖正在动的东西，不会把它往后推）。都可以是数，也可以是 (现在的样子) => 牛。
 * 停住了、推的又不比拖的大，就一直停着：再记 settle 秒收尾。
 */
export function runPush({ m = CAR.m, v = 0, x = 0, push = 0, drag = 0, T = 8, settle = .8, h = H, every = 4 }) {
  const s = { t: 0, x, v, a: 0, F: 0, push: 0, drag: 0, wheel: 0, pitch: 0, crush: 0 }, R = new Recorder(['x', 'v', 'wheel', 'pitch']); let still = 0;
  const force = () => { s.push = val(push, s); s.drag = val(drag, s); if (s.v <= 0 && s.push <= s.drag) { s.drag = s.push; s.F = 0; } else s.F = s.push - s.drag; s.a = s.F / m; };
  force(); R.push(s);
  for (let i = 1; i <= Math.round(T / h); i++) {
    force(); const x0 = s.x;
    if (s.v > 0 && s.v + s.a * h <= 1e-9) { const k = s.v / -s.a; s.x += s.v * k / 2; s.v = 0; R.halt = { t: s.t + k, x: s.x }; R.push({ ...s, t: s.t + k }); s.a = 0; } else { s.x += s.v * h + s.a * h * h / 2; s.v += s.a * h; }
    s.wheel += (s.x - x0) / CAR.wheelR; s.pitch += (-s.a * DIVE - s.pitch) * Math.min(1, h * 7); s.t += h; if (i % every === 0 && s.t > R.last.t) R.push(s);
    if (s.v <= 0 && s.push <= s.drag) { still += h; if (still >= settle) break; }
  }
  if (s.t > R.last.t) R.push(s); R.m = m; return R;
}
/** 松开油门自己滑。legs = [[到第几米, 每秒掉多少], …]，最后一段一直管到底 */
export const runCoast = ({ v = 10, legs, T = 60 }) => runPush({ v, T, drag: (s) => CAR.m * (legs.find(([b]) => s.x < b - 1e-9) || legs[legs.length - 1])[1] });

/** 竖着掉或者往上扔：y 离地多高，v 往上多快（往下是负的）。g 每秒变多少 */
export function runFall({ y = 0, v = 0, g = G, settle = .5 }) {
  const s = { t: 0, y, v, a: g }, R = new Recorder(['y', 'v']), t1 = (v + Math.sqrt(v * v + 2 * g * y)) / g; R.push(s);
  for (let i = 1; i / 60 < t1; i++) { const t = i / 60; R.push({ t, y: y + v * t - g * t * t / 2, v: v - g * t, a: g }); }
  R.land = { t: t1, v: g * t1 - v }; R.top = { t: Math.max(0, v / g), y: y + Math.max(0, v) ** 2 / 2 / g }; R.push({ t: t1, y: 0, v: v - g * t1, a: g }); R.push({ t: t1 + 1e-6, y: 0, v: 0, a: 0 }); R.push({ t: t1 + settle, y: 0, v: 0, a: 0 }); return R;
}
/** 用手往上托着一块东西：托的力和重力比，大了往上走，小了往下掉，一样大就不动 */
export function runHold({ m, F, g = G, y = 2, lo = 0, hi = 4, T = 2 }) {
  const a = F / m - g, s = { t: 0, y, v: 0, a }, R = new Recorder(['y', 'v']); R.push(s);
  for (let i = 1; i <= T * 60; i++) { const t = i / 60, q = y + a * t * t / 2, end = q <= lo || q >= hi; R.push({ t, y: Math.max(lo, Math.min(hi, q)), v: end ? 0 : a * t, a }); if (end && !R.hit) R.hit = q <= lo ? 'down' : 'up'; }
  R.a = a; return R;
}

/** 厢式货车：车速是 v 时，风和地面一共往后拖多少牛（中间按比例取） */
export const vanDrag = (v) => { const T = VAN.drag; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (v - a) / (b - a); } return T[T.length - 1][1]; };
export const runVan = (push, T = 300) => runPush({ m: VAN.m, push, drag: (s) => vanDrag(s.v), T, h: 1 / 30, every: 15 });
/** 推力一直不变，车最后稳在每秒几米 */
export const vanEnd = (push) => { let a = 0, b = 50; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (vanDrag(m) < push) a = m; else b = m; } return a; };

/** 起步：轮胎往后蹬 kick 牛。没超过抓地，地面就推这么大；超过了就打滑，只剩 SPIN 倍 */
export const tyre = (kick, grip) => (kick > grip + 1e-6 ? { slip: true, F: grip * SPIN } : { slip: false, F: kick });
export function runStart({ kick, road = 'dry', m = CAR.m, T = 4 }) {
  const q = tyre(kick, ROADS[road].grip), R = runPush({ m, push: q.F, T }); if (q.slip) R.f.forEach((s) => { s.wheel += 30 * s.t; });
  return Object.assign(R, q, { kick, road });
}

/** 坡：沿坡走 10 米升高 rise 米。往下拉的力 = 重力 × rise ÷ 10 */
export const slopePull = (rise, m = CAR.m) => m * G * rise / SLOPE_L;
/** 把车停在坡上：轮胎抓得住就不动，抓不住就往下溜。x 是溜了几米 */
export function runPark({ rise, road, m = CAR.m, T = 4, max = 5 }) {
  const down = slopePull(rise, m), grip = ROADS[road].grip * m / CAR.m, held = down <= grip + 1e-6, R = runPush({ m, push: down, drag: grip, T }); let end = R.f.findIndex((s) => s.x > max); if (end > 0) R.f.length = end + 1;
  return Object.assign(R, { held, down, grip });
}
/** 开着车上坡：一开始每秒 v 米，发动机让地面推 push 牛 */
export function runClimb({ rise, push, m = CAR.m, v = 2, T = 3, len = 5.4 }) {
  const a = (push - slopePull(rise, m)) / m, s = { t: 0, x: 0, v, a, wheel: 0 }, R = new Recorder(['x', 'v', 'wheel']); R.push(s);
  for (let i = 1; i <= T * 60; i++) { const t = i / 60, x = v * t + a * t * t / 2; if (x > len || x < -.4) break; R.push({ t, x, v: v + a * t, a, wheel: x / CAR.wheelR }); }
  R.a = a; return R;
}

/** 冰上两个人互相推：推着的时候两边一样大，松手以后各滑各的。x 都从 0 算起，各往各的方向 */
export function runSkate({ m1 = SKATE.kid, m2 = SKATE.man, F = SKATE.F, T = SKATE.T, after = 1.2 }) {
  const a1 = F / m1, a2 = F / m2, R = new Recorder(['x1', 'x2', 'v1', 'v2']);
  for (let i = 0; i <= Math.round((T + after) * 60); i++) { const t = i / 60, k = Math.min(t, T), d = t - k; R.push({ t, F: t < T ? F : 0, x1: a1 * k * k / 2 + a1 * k * d, x2: a2 * k * k / 2 + a2 * k * d, v1: a1 * k, v2: a2 * k }); }
  R.v1 = a1 * T; R.v2 = a2 * T; return R;
}
/** 前车拖后车。绳子的力 = 后车的质量 × 每秒涨多少；超过 rope 就断，断了以后前车自己走 */
export function runTow({ push, m1 = CAR.m, m2 = CAR.m, rope = Infinity, T = 4 }) {
  const a = push / (m1 + m2), pull = m2 * a, snap = pull > rope + 1e-6, tb = .5, R = new Recorder(['x1', 'x2', 'v1', 'v2', 'w1', 'w2']);
  for (let i = 0; i <= T * 60; i++) { const t = i / 60, k = snap ? Math.min(t, tb) : t, d = t - k, x = a * k * k / 2, v = a * k, b = push / m1, x1 = x + v * d + b * d * d / 2, x2 = x + v * d, on = !snap || t < tb; R.push({ t, x1, x2, v1: v + b * d, v2: v, w1: x1 / CAR.wheelR, w2: x2 / CAR.wheelR, pull: on ? pull : 0, on }); }
  return Object.assign(R, { a, pull, snap });
}

/** 电梯里的秤：a 往上为正。秤往上托的力 = 质量 ×（10 + a），最小是 0 */
export const scaleN = (a, m = LIFT.m) => Math.max(0, m * (G + a));
/** 一趟电梯。legs = [[几秒, 每秒涨多少（往上为正）], …] */
export function runLift({ legs, y = 0, v = 0, m = LIFT.m }) {
  const s = { t: 0, y, v, a: legs[0][1], N: scaleN(legs[0][1], m), leg: 0 }, R = new Recorder(['y', 'v']);
  legs.forEach(([T, a], k) => { const { t, y: y0, v: v0 } = s, n = Math.max(1, Math.round(T * 60)); for (let i = 0; i <= n; i++) { const d = T * i / n; Object.assign(s, { t: t + d + (i === 0 && k ? 1e-6 : 0), y: y0 + v0 * d + a * d * d / 2, v: v0 + a * d, a, N: scaleN(a, m), leg: k }); if (Math.abs(s.v) < 1e-9) s.v = 0; R.push(s); } });
  return R;
}
export const trip = (up) => { const { a, run, cruise } = LIFT, k = up ? 1 : -1; return runLift({ y: up ? 0 : 20, legs: [[run, a * k], [cruise, 0], [run, -a * k]] }); };
