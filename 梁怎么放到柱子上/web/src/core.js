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

// 第 5 幕：缩小的门式刚架。柱 H200×200，梁 H250×125，端板 20 mm，M20 的 10.9 级高强螺栓
export const S5 = {
  xc: 1.3, ch: .2, cb: .2, ctw: .008, ctf: .012, colTop: 2.22,              // 柱：截面高、宽、腹板厚、翼缘厚
  ped: .1, grout: .03, bpl: .42, bpw: .3, bpt: .02, ax: .165, az: .1, ar: .012, deep: .5,   // 短柱顶、灌浆层、底板、锚栓位置 / 半径 / 埋深
  top: 2.1, bh: .25, bb: .125, btw: .006, btf: .009, hd: .15, hl: .42,       // 梁：截面，加腋的高和长
  ept: .02, epw: .16, ep0: 1.67, ep1: 2.175, rows: [2.135, 2.055, 1.93, 1.785], bz: .045, br: .01, nut: .032, out: .052,   // 端板、螺栓排、螺栓半径、螺母对边、露头
  preload: 155, theta: .1,                                                 // 每颗螺栓的夹紧力 kN（规范取值）；接头张开的转角（示意）
};
S5.face = S5.xc - S5.ch / 2; S5.y0 = S5.ped + S5.grout + S5.bpt;
export const sag5 = (th) => th * 2 * S5.face / Math.PI;                      // 两头各转 th 时，梁中间下垂多少
export const clamp5 = () => S5.preload * 1000 / G / 1000;                    // 一颗螺栓夹多少吨

// 第 2 幕：木结构。圆柱立在石础上；柱头短榫（馒头榫）进梁底凹槽；横木两头燕尾榫从上扣进柱头
export const W2 = {
  xc: 1.3, r: .13, base: .12, top: 1.75, bw: .2, bh: .26, over: .32,          // 柱半径、石础高、柱顶、梁宽高、出头
  tn: .07, th: .055, gap: .0015,                                             // 短榫边长、高
  ty: 1.735, hh: .2, hw: .11, neck: .066, wide: .092, dep: .068,              // 横木：顶面、高、宽；燕尾榫颈宽、头宽、长
};
W2.face = W2.xc - W2.r;

// 第 3 幕：砖墙。砖 240×115×53，灰缝 10；墙厚一砖（240），垫块占三皮砖高，梁压在墙上 240 深
export const B3 = {
  xc: 1.3, t: .24, len: .74, bl: .24, bw: .115, bh: .053, j: .01, below: 25, pad: 3, beam: 5, above: 3,   // 墙中心、厚、长；砖长宽高、灰缝；垫块下 / 垫块 / 梁高 / 梁上各几皮
  padL: .5, bwid: .18, crush: 1.5e6,                                          // 垫块长、梁宽；砖墙大约能扛的压强 Pa（中等砖和砂浆的设计取值）
};
B3.c = B3.bh + B3.j; B3.yPad = B3.below * B3.c; B3.yBeam = B3.yPad + B3.pad * B3.c; B3.beamH = B3.beam * B3.c - B3.j; B3.top = B3.yBeam + B3.beamH; B3.rows = B3.below + B3.pad + B3.beam + B3.above; B3.H = B3.rows * B3.c - B3.j;
export const spread3 = () => B3.padL / B3.bwid;                              // 垫块把受压面积放大几倍
export const crush3 = () => B3.crush * B3.bwid * B3.t / G / 1000;            // 没有垫块时，一个梁头压多少吨才到头
// 一皮砖的平面布置（一顺一丁）：返回 [x 偏移, z 中心, x 长, z 长]
export function course(i) {
  const { bl, bw, j, len } = B3, a = [];
  if (i % 2 === 0) { for (let k = 0; k < 3; k++) for (const s of [-1, 1]) a.push([s * (bw + j) / 2, -len / 2 + bl / 2 + k * (bl + j), bw, bl]); }   // 顺：砖顺着墙
  else { const c = (bw - j) / 2; a.push([0, -len / 2 + c / 2, bl, c], [0, len / 2 - c / 2, bl, c]); for (let k = 0; k < 5; k++) a.push([0, -len / 2 + c + j + bw / 2 + k * (bw + j), bl, bw]); }   // 丁：砖头朝外，两端补窄砖
  return a;
}
// 整面墙的砖：pad = 有没有垫块。梁和垫块占的地方把砖切掉
export function wall3(pad) {
  const out = []; for (let i = 0; i < B3.rows; i++) {
    const k = i - B3.below, half = k >= 0 && k < B3.pad ? (pad ? B3.padL / 2 : 0) : k >= B3.pad && k < B3.pad + B3.beam ? B3.bwid / 2 : 0;
    for (const [x, z, lx, lz] of course(i)) { const lo = z - lz / 2, hi = z + lz / 2, g = half ? half + B3.j : 0; for (const [a, b] of g ? [[lo, Math.min(hi, -g)], [Math.max(lo, g), hi]] : [[lo, hi]]) if (b - a > .02) out.push({ i, x, y: i * B3.c + B3.bh / 2, z: (a + b) / 2, lx, lz: b - a }); }
  } return out;
}
