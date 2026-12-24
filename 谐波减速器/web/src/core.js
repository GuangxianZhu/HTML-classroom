// 谐波减速器的数字和公式，网页、自检共用。deform() 和 blender/gear.py 里的是同一条，要改两边一起改。
import P from '../../params.json' with { type: 'json' };
import SPEC from '../../blender/out/spec.json' with { type: 'json' };
export { P, SPEC };
export const TAU = Math.PI * 2;

// 没变形时在 (r, a) 的点，长轴转到 theta 后去哪。amp = 压扁的程度，0 是还没压扁
export function deform(r, a, theta, amp = 1) {
  const u = 2 * (a - theta), w = P.w0 * amp * Math.cos(u), v = -P.w0 * amp / 2 * Math.sin(u), b = 1.5 * P.w0 * amp / P.rm * Math.sin(u);
  const t = r - P.rm, er = P.rm + w + t * Math.cos(b), et = v + t * Math.sin(b);
  return [er * Math.cos(a) - et * Math.sin(a), er * Math.sin(a) + et * Math.cos(a)];
}

// 波发生器转 theta 时，刚轮和柔轮本体各转多少。hold = 'circ' 刚轮不动，'flex' 柔轮不动
export const bodies = (theta, hold = 'circ', zf = P.zf, zc = P.zc) =>
  hold === 'circ' ? { circ: 0, flex: -theta * (zc - zf) / zf } : { circ: theta * (zc - zf) / zc, flex: 0 };
// 减速比：输入转几圈，输出转一圈。负号 = 方向相反
export const ratio = (zf, zc, hold = 'circ') => hold === 'circ' ? -zf / (zc - zf) : zc / (zc - zf);
// 钢球绕轴走的角度：内圈跟波发生器转，外圈跟柔轮走，球在中间滚
export function ballAngle(theta, flexAng) {
  const { rb, ball } = P.bearing, ri = rb - ball, ro = rb + ball;
  return (theta * ri + flexAng * ro) / (ri + ro);
}

// 第 i 颗柔轮齿此刻伸进刚轮齿槽多深（mm），负数 = 已经离开。theta 相对柔轮本体
export function depth(i, theta, flexAng, amp = 1) {
  const a = TAU * i / P.zf + flexAng;
  return P.flex.tip + P.w0 * amp * Math.cos(2 * (a - theta)) - P.circ.tip;
}
export const engaged = (theta, flexAng, amp = 1) => {
  let n = 0;
  for (let i = 0; i < P.zf; i++) if (depth(i, theta, flexAng, amp) > 0) n++;
  return n;
};

// 圆筒被压成椭圆，壁外表面的弯曲应力 (MPa)：E · h/2 · 3·w0/r²。只算压扁这一项，没算扭矩和齿根应力集中
export const bendStress = (h, w0 = P.w0, r = P.rm, E = P.material.E_GPa) => E * 1000 * h / 2 * 3 * w0 / (r * r);
// 每颗齿、每一点筒壁，波发生器转一圈就被来回弯两次
export const flexCyclesPerHour = (rpm) => rpm * 60 * 2;
export const fmt = (x, n = 1) => Number(x).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n });
