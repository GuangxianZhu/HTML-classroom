// 机芯运动学，和 blender/kin.py 同一套公式。角度单位：度，从正面看逆时针为正
import SPEC from '../../blender/out/spec.json' with {type: 'json'};
export {SPEC};
export const Z = SPEC.teeth, OSC = SPEC.osc, BEAT = 1 / (2 * OSC.F);
const D2R = Math.PI / 180, {AMP, RJ, D, LMAX, K, F} = OSC;
const geo = b => Math.atan2(RJ * Math.sin(b * D2R), D - RJ * Math.cos(b * D2R)) / D2R;
export const B0 = (() => { let x = 0; while (geo(x) < LMAX) x += .01; return x; })();
export const balance = t => AMP * Math.sin(2 * Math.PI * F * t);
export const lever = b => Math.abs(b) >= B0 ? -Math.sign(b) * LMAX : -geo(b);
function part(l) { // 叉子从 +LMAX 摆到 -LMAX 的过程中，擒纵轮转了几度（一拍共 12°）
  for (let i = 1; i < K.length; i++) { const [a, x] = K[i - 1], [b, y] = K[i]; if (a >= l && l >= b) return x + (y - x) * (a - l) / (a - b); }
  return l > LMAX ? 0 : 12;
}
export function osc(t) { // -> 摆轮角、叉子角、擒纵轮累计转角（相对笼架，正数）
  const b = balance(t), l = lever(b), k = Math.round(2 * F * t), s = k % 2 ? -1 : 1;
  return {b, l, e: Math.abs(b) < B0 ? 12 * k + part(s * l) : 12 * Math.floor(2 * F * t) + 12};
}
export const mesh = (a, na, nb, phi) => phi + 180 + 180 / nb - (a - phi) * na / nb;
const A = SPEC.axes, ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / D2R;
const TF = ang(A.T, A.F), FH = ang(A.F, A.H), HC = ang(A.H, A.C), CB = ang(A.C, A.B), CO = ang(A.C, A.O);
export function train(e) { // e：擒纵轮累计转角 -> 每根轴的转角
  const c = -e / 10, cage = c + SPEC.C0;
  const fourth = mesh(cage, Z.NC, Z.N4, TF), third = mesh(fourth, Z.N4P, Z.N3, FH), centre = mesh(third, Z.N3P, Z.N2, HC), barrel = mesh(centre, Z.N2P, Z.NB, CB);
  const cannon = mesh(centre, Z.NR, Z.NR, CO), minwheel = mesh(cannon, Z.NR, Z.NM, SPEC.am), hourwheel = mesh(minwheel, Z.NMP, Z.NH, SPEC.am + 180);
  return {cage, escape: 210 - e, fourth, third, centre, barrel, drive: centre, cannon, minwheel, hourwheel, hourhand: 90 + c / 720, minhand: 90 + c / 60};
}
export function pose(t, fast = false, tOsc = t) { // 快进时轮系按平均速度走，擒纵只按实速示意
  const o = osc(tOsc); return {...train(fast ? 60 * t : o.e), balance: o.b, roller: o.b, lever: o.l};
}
// 慢放：每拍占 3 秒，叉子翻转那一刻再慢约 7.7 倍
export const bullet = u => { const n = Math.floor(u), p = u - n - .5; return BEAT * (n + .5 + .13 * p + .87 * 4 * p ** 3); };
export function bulletInv(t) { let n = Math.floor(t / BEAT), a = n, b = n + 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; bullet(m) < t ? a = m : b = m; } return a; }
// 爆炸：x 0~1，越靠上的件越先走
export const ss = x => (x = Math.min(Math.max(x, 0), 1), x * x * (3 - 2 * x));
export const lift = (p, x) => p.dz * ss(x * 1.5 - .5 * (1 - p.order));
// 游丝：内端跟摆轮转，外端固定，按弧长守恒收放
const H = SPEC.hairspring;
export function spring(beta, n, put) {
  const Phi = 2 * Math.PI * H.NT, W = Phi - beta * D2R, bulge = (H.ri + H.ro) / 2 * (Phi / W - 1) * Math.PI / 2;
  for (let i = 0; i < n; i++) { const u = i / (n - 1), r = H.ri + (H.ro - H.ri) * u + bulge * Math.sin(Math.PI * u), a = Math.PI - W * (1 - u); put(i, r * Math.cos(a), r * Math.sin(a), a); }
}
