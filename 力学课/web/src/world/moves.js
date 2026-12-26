// 第 2 批的物理：平抛、拐弯、绕地球、相撞、气囊。写法和 sim.js 一样：一小步一小步算，记下来。不碰页面，Node 能直接测。
import { G, CAR, ROADS, DROP_H, RING, GAS, EARTH, BUMP, CABIN } from './params.js';
import { H, Recorder } from './sim.js';

// ---------------------------------------------------------------- 平抛：横着没有力，竖着只有重力
/** 从 h 米高、第 x0 米处以每秒 v 米横着飞出去。x 横着走了多远，y 离地多高，vy 往下多快 */
export function runThrow({ v, h = DROP_H, x0 = 0, settle = .8 }) {
  const s = { t: 0, x: x0, y: h, vx: v, vy: 0 }, R = new Recorder(['x', 'y', 'vx', 'vy']); R.push(s);
  for (let i = 1; s.y > 1e-9 && i < 240 * 60; i++) {
    let k = H; const y1 = s.y - s.vy * k - G * k * k / 2;
    if (y1 < 0) k = (-s.vy + Math.sqrt(s.vy * s.vy + 2 * G * s.y)) / G;      // 最后一小步只走到地面
    s.x += s.vx * k; s.y = Math.max(0, s.y - s.vy * k - G * k * k / 2); s.vy += G * k; s.t += k; if (s.y < 1e-9) s.y = 0;
    if (i % 4 === 0 || s.y === 0) R.push(s);
  }
  R.land = { t: s.t, x: s.x, vy: s.vy }; R.v = v; R.x0 = x0; s.t += settle; R.push(s); return R;
}

// ---------------------------------------------------------------- 拐弯：轮胎横着抓地，抓不住就推头出去
/** 一条路：直路 lead 米 → 半径 r 的弯，转 arc 弧度 → 直路 out 米。X 往右、Y 往左手边。lead = 0、arc = Infinity 就是圆圈 */
export const lay = ({ r, arc = Math.PI / 2, lead = 60, out = 80 }) => {
  const L = r * arc, end = lead + L;
  const at = (s) => {
    if (s < lead) return { x: s - lead, y: 0, psi: 0, k: 0 };
    if (s < end) { const a = (s - lead) / r; return { x: r * Math.sin(a), y: r - r * Math.cos(a), psi: a, k: 1 / r }; }
    const d = s - end; return { x: r * Math.sin(arc) + d * Math.cos(arc), y: r - r * Math.cos(arc) + d * Math.sin(arc), psi: arc, k: 0 };
  };
  /** 离路中间多远，往弯外面为正 */
  const off = (x, y) => { if (arc === Infinity) return Math.hypot(x, y - r) - r; if (x < 0 && y < r) return -y; const ex = r * Math.sin(arc), ey = r - r * Math.cos(arc), along = (x - ex) * Math.cos(arc) + (y - ey) * Math.sin(arc); return along > 0 ? (x - ex) * Math.sin(arc) - (y - ey) * Math.cos(arc) : Math.hypot(x, y - r) - r; };
  return { r, arc, lead, out, end, len: end + out, at, off };
};
export const newTurn = (path, v, s0 = 0) => ({ t: 0, s: s0, ...path.at(s0), v, F: 0, need: 0, slid: false, off: 0, wheel: 0, pitch: 0, crush: 0, roll: 0, turn: 0 });
/** 走一小步。inp = { grip: 轮胎最多抓多少牛, gas: 踩没踩油门, m }。要的力 = 质量 × 车速 × 车速 ÷ 半径；超过 grip 就只剩 grip，车沿着更大的圈冲出去 */
export function stepTurn(s, path, inp, h = H) {
  const m = inp.m || CAR.m; if (inp.gas && !s.slid) s.v += GAS * h;
  if (!s.slid) {
    s.k = path.at(s.s + s.v * h / 2).k; s.need = m * s.v * s.v * s.k; s.F = Math.min(s.need, inp.grip); s.s += s.v * h;
    if (s.need > inp.grip * (1 + 1e-9)) s.slid = true; else { const p = path.at(s.s); s.x = p.x; s.y = p.y; s.psi = p.psi; }
  }
  if (s.slid) {
    s.F = s.v > 0 && s.psi < path.arc ? inp.grip : 0; s.ran = (s.ran || 0) + s.v * h; const w = s.v > .3 && s.F ? s.F / (m * s.v) : 0, a = s.psi + w * h / 2; s.x += s.v * Math.cos(a) * h; s.y += s.v * Math.sin(a) * h; s.psi += w * h;
    s.off = path.off(s.x, s.y); if (s.off > 4.5) s.gone = true; if (inp.verge !== false && s.gone) s.v = Math.max(0, s.v - 7 * h);         // 冲到草地上，慢慢停下来
  }
  const goal = s.F / m; s.roll += (goal * .006 - s.roll) * Math.min(1, h * 6); s.turn += ((s.slid ? .45 : Math.atan(CAR.wheelbase * s.k)) - s.turn) * Math.min(1, h * 8);
  s.wheel += s.v * h / CAR.wheelR; s.t += h; return s;
}
const TK = ['s', 'x', 'y', 'psi', 'v', 'F', 'need', 'off', 'wheel', 'roll', 'turn'];
export const turnRec = () => new Recorder(TK);
/** 一趟过弯。cut：走到第几米时摩擦力突然没了（圆圈上用）；after：没了以后再走几米 */
export function runTurn({ v, path, road = 'dry', cut = null, after = 70, laps = 1 }) {
  const s = newTurn(path, v), R = turnRec(), end = path.arc === Infinity ? (cut ?? 0) + (cut == null ? 2 * Math.PI * path.r * laps : after) : path.len; R.push(s); let go = 0, max = 0;
  for (let i = 1; i < 240 * 60; i++) {
    const free = cut != null && s.s >= cut - 1e-9; if (free && !s.slid) { s.slid = true; R.cut = { t: s.t, x: s.x, y: s.y, psi: s.psi }; go = 0; }
    const x0 = s.x, y0 = s.y; stepTurn(s, path, { grip: free ? 0 : ROADS[road].grip, verge: cut == null }); max = Math.max(max, s.need); if (s.slid) { R.slideT ??= s.t; go += Math.hypot(s.x - x0, s.y - y0); }
    if (i % 4 === 0) R.push(s); if (s.v <= 0 || (s.slid ? go > (cut != null ? after : 90) : s.s >= end)) break;
  }
  R.push(s); R.need = max; R.v0 = v; R.road = road; R.path = path; R.out = cut == null && s.slid; return R;
}
export const ringPath = () => lay({ r: RING.r, arc: Infinity, lead: 0 });

// ---------------------------------------------------------------- 绕地球：重力一直指向球心，离得越远越小
/** 单位千米、秒。从正上方 r0 处平着飞出去，每秒 v 千米。ground：地面的半径。返回的 lap = 绕满一圈，hit = 落地 */
export function runOrbit({ v, r0 = EARTH.r, g = EARTH.g, ground = EARTH.ground, max = 6 }) {
  const mu = g * r0 * r0, T = 2 * Math.PI * Math.sqrt(r0 / g), h = T / 6000, s = { t: 0, x: 0, y: r0, vx: v, vy: 0, a: 0 }, R = new Recorder(['x', 'y', 'vx', 'vy', 'a']); R.push(s);
  for (let i = 1; i < 6000 * 14; i++) {
    let r = Math.hypot(s.x, s.y), q = -mu / r ** 3; s.vx += q * s.x * h / 2; s.vy += q * s.y * h / 2; const a0 = Math.atan2(s.x, s.y); s.x += s.vx * h; s.y += s.vy * h;
    r = Math.hypot(s.x, s.y); q = -mu / r ** 3; s.vx += q * s.x * h / 2; s.vy += q * s.y * h / 2; let d = Math.atan2(s.x, s.y) - a0; if (d < -Math.PI) d += 2 * Math.PI; s.a += d; s.t += h;
    if (i % 12 === 0) R.push(s);
    if (r <= ground) { R.hit = { a: s.a, t: s.t }; break; } if (s.a >= 2 * Math.PI) { R.lap = { t: s.t, r }; break; } if (r > max * r0) { R.gone = true; break; }
  }
  R.push(s); R.v = v; R.r0 = r0; R.ground = ground; R.far = Math.max(...R.f.map((k) => Math.hypot(k.x, k.y))) / r0; R.near = Math.min(...R.f.map((k) => Math.hypot(k.x, k.y))) / r0; R.round = !!R.lap && R.far - R.near < .02; return R;
}

// ---------------------------------------------------------------- 相撞：碰上以后互相推，推的力永远一样大，推到一样快为止
/** 甲车从左边来，车头在 xa；乙车挨撞的那一面在 xb。碰上的时刻 t = 0，位置 x = 0。往右为正，v2 往左就是负数。冰面当成一点不抓地 */
export function runCrash({ m1, v1, m2, v2 = 0, lead = 1.2, after = 2.2 }) {
  const s = { t: 0, xa: 0, xb: 0, va: v1, vb: v2, F: 0, crush: 0, dent: 0 }, R = new Recorder(['xa', 'xb', 'va', 'vb', 'crush', 'dent']); R.push({ ...s, t: -lead, xa: -v1 * lead, xb: -v2 * lead });
  const h = H / 16; let i = 0; s.F = BUMP; R.push(s);
  while (s.va > s.vb) { const k = Math.min(h, (s.va - s.vb) / (BUMP / m1 + BUMP / m2)), a = BUMP / m1, b = BUMP / m2; s.xa += s.va * k - a * k * k / 2; s.xb += s.vb * k + b * k * k / 2; s.va -= a * k; s.vb += b * k; s.t += k; if (s.va - s.vb < 1e-9) s.va = s.vb; s.dent = s.crush = s.xa - s.xb; if (++i % 4 === 0) R.push(s); }
  R.u = Math.abs(s.va) < 1e-9 ? (s.va = s.vb = 0) : s.va; R.dt = s.t; R.push(s); s.F = 0; s.t += 1e-6; R.push(s); s.xa += s.va * after; s.xb += s.vb * after; s.t += after; R.push(s); Object.assign(R, { m1, m2, v1, v2 }); return R;
}

// ---------------------------------------------------------------- 气囊：车先停，人还在往前；拦住人的力 × 时间 = 人的动量
/** T：气囊打算用几秒把人停下（气囊越软越长）；bag = false 就直接撞方向盘。压到底还没停住，也会撞上方向盘 */
export function runHit({ v, T = .1, bag = true, settle = .12, lead = .1, m = CABIN.m }) {
  const { gap, room, carStop, hard } = CABIN, h = 1 / 20000, s = { t: -lead, xc: -v * lead, vc: v, xp: -v * lead, vp: v, F: 0, dip: 0, fill: 0 }, R = new Recorder(['xc', 'vc', 'xp', 'vp', 'dip', 'fill']); R.push(s); s.t = 0; s.xc = s.xp = 0; R.push(s);
  let peak = 0, stopAt = 0, Fh = 0; R.peakBag = 0;
  for (let i = 1; i < 20000 && (!stopAt || s.t < stopAt + settle); i++) {
    const a = v / carStop; if (s.vc > 0) { const n = Math.max(0, s.vc - a * h); s.xc += (s.vc + n) / 2 * h; s.vc = n; }
    const d = s.xp - s.xc - gap; let F = 0;
    if (s.vp > 0) { if (d >= room) { if (!Fh) { Fh = m * s.vp / hard; R.wheel = { t: s.t, v: s.vp }; } F = Fh; } else if (bag && d >= 0) { F = m * v / T; R.t1 ??= s.t; R.peakBag = F; } }
    if (F) { const n = Math.max(0, s.vp - F / m * h); s.xp += (s.vp + n) / 2 * h; s.vp = n; if (n === 0) { stopAt = s.t; } } else s.xp += s.vp * h;
    s.F = F; peak = Math.max(peak, F); s.dip = Math.max(0, s.xp - s.xc - gap); s.fill = bag ? Math.min(1, Math.max(0, (s.t - .012) / .03)) : 0; s.t += h; if (i % 20 === 0 || s.t < .001) R.push(s);
  }
  R.push(s); R.t1 ??= R.wheel?.t; R.t2 = stopAt; R.peak = peak; R.bag = bag; R.v = v; R.Tset = T; R.dipMax = s.dip; return R;
}
