// 唯一的数字来源：尺寸、重量、受力估算。单位 m、kg、N；x 沿梁、y 向上、z 朝观众。浏览器和 Node 通用
export const LOAD = 200;                       // 五幕都压同一块铁，kg
export const G = 9.8;
export const BLOCK = { w: .42, h: .22, d: .28, rho: 7850 };   // 铁块真实大小：体积 × 密度 ≈ 200 kg

// 第 1 幕：圆木和绳
export const L1 = {
  xl: -1.3, xr: 1.3, yb: 2, rp: .09, rb: .07, rbr: .052, alpha: 27 * Math.PI / 180,   // 柱距、梁轴高度、柱 / 梁 / 树杈半径、树杈张角
  overL: .45, overR: .75, rr: .01, turns: 4, frap: 3, bury: .5, mu: .4, rhoWood: 500,
};
L1.h = (L1.rb + L1.rbr) / Math.sin(L1.alpha);  // 梁正好同时靠住两根树杈时，梁轴比分叉点高多少
L1.yc = L1.yb - L1.h; L1.span = L1.xr - L1.xl;
export const beamMass1 = () => Math.PI * L1.rb ** 2 * (L1.span + L1.overL + L1.overR) * L1.rhoWood;
// 右柱全靠摩擦：需要的压紧力 = 重量 / 摩擦系数，由 4 圈 × 每圈 4 段绳子分担
export function rope() {
  const kg = LOAD / 2 + beamMass1() / 2, press = kg / L1.mu, strands = L1.turns * 4;
  return { kg, press, strands, each: press / strands };
}
// 梁右端滑到地面时的倾角，和右柱处落下多少
export const fallAngle = () => Math.asin((L1.yb - L1.rb * .9) / (L1.span + L1.overR));

// 第 4 幕：钢筋混凝土
export const C4 = {
  xc: 1.3, cw: .3, top: 2.1, bw: .2, bh: .35, cover: .025, tie: .004, db: .008, dc: .009,   // 柱中心、柱宽、梁顶、梁宽高、保护层、箍筋 / 梁筋 / 柱筋半径
  ply: .018, bend: 15 * .016,
};
C4.face = C4.xc - C4.cw / 2; C4.sof = C4.top - C4.bh;
C4.zr = C4.bw / 2 - C4.cover - 2 * C4.tie - C4.db;       // 梁角筋的 z
C4.yTop = C4.top - C4.cover - 2 * C4.tie - C4.db; C4.yBot = C4.sof + C4.cover + 2 * C4.tie + C4.db;
C4.cr = C4.cw / 2 - C4.cover - 2 * C4.tie - C4.dc;       // 柱筋离柱中心
C4.reachT = C4.cr - C4.dc - C4.db - .002; C4.reachB = C4.reachT - .02;   // 梁筋伸过柱中心多远（上排、下排错开一根）
export const colTies = [.06, .16, .26, .36, .5, .65, .8, .95, 1.1, 1.25, 1.37, 1.47, 1.57, 1.67];
export const jointTies = [1.85, 1.935, 2.02];
export const beamTies = (() => { const a = []; for (let x = 0; x < 1.11;) { a.push(x); if (x) a.push(-x); x = +(x + (x < .59 ? .15 : .1)).toFixed(3); } return a.sort((p, q) => p - q); })();
export const embed = () => C4.cw / 2 + C4.reachT;        // 梁筋水平伸进柱子多长
export const strength = (day) => Math.min(1, day / (4 + .85 * day));   // ACI 209 的强度增长式，28 天算 100%
