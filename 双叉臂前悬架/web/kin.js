// 双叉臂的运动学：和 blender/suspension_kinematics.py 同一套闭式解，杆长是方程的输入。改公式两边要同步改。
// 汽车模拟器「拆 → 前悬架」用这一份。单位 mm，X 前 / Y 外 / Z 上。data = 导出文件里的 { hp 硬点, spindle, low }
export const MAXT = 80;                                                       // 跳动范围 ±80 mm
const RAD = Math.PI / 180;
export const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], mul = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1/len(a)), dist = (a, b) => len(sub(a, b));
export const mv = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];           // M 为行数组
const cols = (a, b, c) => [[a[0], b[0], c[0]], [a[1], b[1], c[1]], [a[2], b[2], c[2]]], tr = M => cols(M[0], M[1], M[2]);
const mm = (A, B) => { const T = tr(B); return A.map(r => T.map(c => dot(r, c))); };
function rot([x, y, z], a) { const c = Math.cos(a), s = Math.sin(a), t = 1-c; return [[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]]; }
function frame(a, b, c) { const e1 = unit(sub(b, a)), e3 = unit(cross(e1, sub(c, a))); return cols(e1, cross(e3, e1), e3); }
function tri(p1, r1, p2, r2, p3, r3, side) {
  const ex = unit(sub(p2, p1)), q = sub(p3, p1), i = dot(ex, q), ey = unit(sub(q, mul(ex, i))), ez = cross(ex, ey), d = dist(p1, p2), j = dot(ey, q);
  const x = (r1*r1-r2*r2+d*d)/(2*d), y = (r1*r1-r3*r3+i*i+j*j)/(2*j)-i*x/j, z = Math.sqrt(r1*r1-x*x-y*y);
  return add(p1, add(mul(ex, x), add(mul(ey, y), mul(ez, side*z))));
}
export function makeKin(data) {
  const HP = data.hp;
  const al = unit(sub(HP.LCA_F, HP.LCA_R)), au = unit(sub(HP.UCA_F, HP.UCA_R));
  const LK = dist(HP.LBJ, HP.UBJ), LLT = dist(HP.LBJ, HP.TO), LUT = dist(HP.UBJ, HP.TO), LTIE = dist(HP.TI, HP.TO);
  const uc = add(HP.UCA_R, mul(au, dot(sub(HP.UBJ, HP.UCA_R), au))), ur = dist(HP.UBJ, uc), ue1 = unit(sub(HP.UBJ, uc)), ue2 = cross(au, ue1);
  const side = (() => { const ex = unit(sub(HP.UBJ, HP.LBJ)), t = sub(HP.TI, HP.LBJ), ez = cross(ex, unit(sub(t, mul(ex, dot(t, ex))))); return Math.sign(dot(ez, sub(HP.TO, HP.LBJ))); })();
  const F0T = tr(frame(HP.LBJ, HP.UBJ, HP.TO));
  const wrap = a => { a = (a+Math.PI) % (2*Math.PI); return (a < 0 ? a+2*Math.PI : a)-Math.PI; };
  function atTheta(th) {
    const RL = rot(al, th), LBJ = add(HP.LCA_R, mv(RL, sub(HP.LBJ, HP.LCA_R))), w = sub(LBJ, uc), A = dot(w, ue1), B = dot(w, ue2), C = (ur*ur+dot(w, w)-LK*LK)/(2*ur);
    const b = Math.atan2(B, A), d = Math.acos(C/Math.hypot(A, B)), p = wrap(b+d), q = wrap(b-d), phi = Math.abs(p) < Math.abs(q) ? p : q;
    const RU = rot(au, phi), UBJ = add(HP.UCA_R, mv(RU, sub(HP.UBJ, HP.UCA_R))), TO = tri(LBJ, LLT, UBJ, LUT, HP.TI, LTIE, side), RK = mm(frame(LBJ, UBJ, TO), F0T);
    return { th, phi, RL, RU, RK, LBJ, UBJ, TO, WC: add(LBJ, mv(RK, sub(HP.WC, HP.LBJ))) };
  }
  function solve(travel) {
    const zt = HP.WC[2]+travel, f = t => atTheta(t).WC[2]-zt; let a = 0, b = (Math.abs(travel) > 1e-6 ? travel : 1e-3)/345, fa = f(a), fb = f(b);
    for (let i = 0; i < 30 && Math.abs(fb) > 1e-10 && fb !== fa; i++) { const c = b-fb*(b-a)/(fb-fa); a = b; fa = fb; b = c; fb = f(b); }
    const s = atTheta(b), n = mv(s.RK, data.spindle); s.travel = travel; s.DL = add(HP.LCA_R, mv(s.RL, sub(HP.DL, HP.LCA_R)));
    s.damper = dist(HP.DT, s.DL); s.camber = -Math.asin(n[2])/RAD; s.toe = Math.atan2(n[0], n[1])/RAD; return s;
  }
  const tieF = (a, b) => { const e1 = unit(sub(b, a)), e3 = unit(sub([0, 0, 1], mul(e1, e1[2]))); return cols(e1, cross(e3, e1), e3); };
  const dmpF = (a, b) => { const e3 = unit(sub(b, a)), e1 = unit(sub([1, 0, 0], mul(e3, e3[0]))); return cols(e1, cross(e3, e1), e3); };
  const tie0 = tr(tieF(HP.TI, HP.TO)), dmp0 = tr(dmpF(HP.DL, HP.DT));
  const lerpT = (arr, t) => { const x = Math.min(arr.length-1.000001, Math.max(0, (t+MAXT)/(2*MAXT)*(arr.length-1))), i = Math.floor(x); return arr[i]+(arr[i+1]-arr[i])*(x-i); };
  function poses(s) {      // [R, 设计点, 当前点]
    const Rt = mm(tieF(HP.TI, s.TO), tie0), Rd = mm(dmpF(s.DL, HP.DT), dmp0), I = rot([0, 0, 1], 0);
    return { chassis: [I, [0, 0, 0], [0, 0, 0]], lca: [s.RL, HP.LCA_R, HP.LCA_R], uca: [s.RU, HP.UCA_R, HP.UCA_R], knuckle: [s.RK, HP.LBJ, s.LBJ], tierod: [Rt, HP.TI, HP.TI], damper_lo: [Rd, HP.DL, s.DL], damper_up: [Rd, HP.DT, HP.DT], pad: [I, [0, 0, 0], [0, 0, lerpT(data.low, s.travel)]] };
  }
  return { HP, solve, poses, dist };
}
