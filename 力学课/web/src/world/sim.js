// 全课共用的物理：把力加起来，一小步一小步往前算。画面、箭头、图、判定都读这里的结果。不碰页面，Node 能直接测。
// x 是车头的位置。力都沿着路：往前为正。
import { CAR, ROADS, DIVE, CRUSH } from './params.js';

export const H = 1 / 240;
export const newCar = (o = {}) => ({ t: 0, x: 0, v: 0, a: 0, F: 0, slip: false, wheel: 0, pitch: 0, pr: 0, crush: 0, hit: 0, ...o });

/** 走一小步。inp = { brake: 刹车片想给的力, road, wall: 墙在第几米 }。轮胎给得出的力以路面抓地为上限，超过就抱死打滑 */
export function stepCar(s, inp, h = H) {
  const grip = ROADS[inp.road || 'dry'].grip, want = inp.brake || 0, touch = inp.wall != null && s.x > inp.wall + 1e-6;
  const slip = want > grip && s.v > 0;
  let F = s.v > 0 ? -Math.min(want, grip) : 0;
  if (touch && s.v > 0) { if (!s.hit) s.hit = s.v; F -= CRUSH; }
  const a = F / CAR.m, x0 = s.x;
  if (s.v + a * h <= 0 && s.v > 0) { s.x += s.v * s.v / (2 * -a); s.v = 0; } else { s.x += s.v * h + a * h * h / 2; s.v += a * h; }   // 停住的那一刻算准，不让它倒着走
  s.a = s.v > 0 ? a : 0; s.F = s.v > 0 ? F : 0; s.slip = slip;
  if (inp.wall != null) s.crush = Math.max(0, s.x - inp.wall);
  if (!slip) s.wheel += (s.x - x0) / CAR.wheelR;
  // 车身点头：重心比轮胎高，往后的力在轮胎底下，车头就往下压；弹簧让它停住以后再晃一下
  const w = 2 * Math.PI * 1.4, goal = Math.max(-s.a, 0) * DIVE;
  s.pr += (w * w * (Math.min(goal, .06) - s.pitch) - 2 * .35 * w * s.pr) * h; s.pitch += s.pr * h;
  s.t += h;
  return s;
}

/** 把一趟车记下来。暂停、慢放、倒回都是读这份记录 */
export class Recorder {
  constructor(keys = ['x', 'v', 'wheel', 'pitch', 'crush']) { this.f = []; this.keys = keys; }
  push(s) { this.f.push({ ...s }); }
  get t0() { return this.f[0].t; }
  get T() { return this.f[this.f.length - 1].t; }
  get last() { return this.f[this.f.length - 1]; }
  /** t 时刻的样子（两格之间按比例取） */
  at(t) {
    const f = this.f; if (t <= f[0].t) return f[0]; if (t >= this.T) return this.last;
    let a = 0, b = f.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (f[m].t <= t) a = m; else b = m; }
    const p = f[a], q = f[b], u = (t - p.t) / (q.t - p.t), r = { ...p, t };
    for (const k of this.keys) r[k] = p[k] + (q[k] - p[k]) * u;
    return r;
  }
  /** 停住（或撞停）的时刻和位置 */
  get stop() { const k = this.f.find((q) => q.v <= 0) || this.last; return { t: k.t, x: k.x }; }
}

/**
 * 一趟刹车。t = 0、x = 0 是“看见”的那一刻；react 秒以后刹车片给 brake 牛。
 * lead：看见之前先稳稳开几秒；wall：墙在第几米。返回 Recorder，另带 xBrake（开始刹车时在哪）、hit（撞上时多快，没撞是 0）。
 */
export function runBrake({ v, react = 0, brake, road = 'dry', wall = null, lead = 0, settle = 0.9 }) {
  const n0 = Math.round(lead / H), nr = Math.round(react / H), s = newCar({ t: -n0 * H, x: -v * n0 * H, v }), R = new Recorder();
  let after = 0; R.push(s);
  for (let i = -n0; after < settle && i < 240 * 90; i++) {
    stepCar(s, { brake: i >= nr ? brake : 0, road, wall });
    if (s.v <= 0) { if (!after) { R.push(s); } after += H; }
    if ((i + n0) % 4 === 3 || i === nr - 1 || (after && after <= H)) { if (R.last.t !== s.t) R.push(s); }
  }
  R.push(s); R.react = nr * H; R.xBrake = R.at(R.react).x; R.hit = s.hit; R.v0 = v; R.road = road; R.wall = wall;
  return R;
}
