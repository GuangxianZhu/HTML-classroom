// 唯一的数字来源：机器尺寸、皮带速度、材料的 X 光系数、两层探测器、上色规则。浏览器和 Node 通用
// 单位：长度米，能量 keV，密度 g/cm³，质量衰减系数 cm²/g

// ---------- 机器（x 沿皮带前进方向，y 向上，z 朝观众；光照的那条缝在 x = 0） ----------
export const G = {
  belt: .72, tunnelW: .60, tunnelH: .40,       // 皮带面高度；通道宽、高（典型值）
  box: { x: .78, z: .44, top: 1.34 },          // 机箱半长、半宽、顶高
  src: { y: .22, z: -.20 },                    // X 光管的焦点：在皮带下面、靠里
  det: { y: 1.16, z: .345, zIn: -.36, yLow: .77 },   // L 形探测器：顶上一排 + 靠外一排
  eye: -.24,                                   // 光电开关的位置
  speed: .22,                                  // 皮带速度 m/s
  kv: 160,
  vp: .08,                                     // 图按“皮带上方 8 cm 那个平面”摊平
};

// ---------- 材料：NIST 质量衰减系数表里的这 7 个能量 ----------
export const E = [30, 40, 50, 60, 80, 100, 150], DE = [10, 10, 10, 15, 20, 35, 30];
const N = {
  water: [.3756, .2683, .2269, .2059, .1837, .1707, .1505], pe: [.2706, .2275, .2084, .197, .1823, .1719, .1534], pet: [.3009, .2304, .202, .1868, .1695, .1586, .1406],
  glass: [.7987, .4341, .3022, .2417, .189, .1657, .1389], al: [1.128, .5685, .3681, .2778, .2018, .1704, .1378], fe: [8.176, 3.629, 1.958, 1.205, .5952, .3717, .1964], cu: [10.92, 4.862, 2.613, 1.593, .763, .4584, .2217],
  li: [.1644, .1551, .1488, .1438, .1356, .1289, .1158], co: [8.962, 3.981, 2.144, 1.314, .6414, .3949, .2023], o: [.3779, .2585, .2132, .1907, .1678, .1551, .1361], c: [.2562, .2076, .1871, .1753, .161, .1514, .1347], csi: [9.045, 22.97, 12.87, 7.921, 3.677, 2.035, .729],
};
const blend = (o) => E.map((_, i) => Object.entries(o).reduce((s, [k, w]) => s + w * N[k][i], 0));
export const MAT = {      // 顺序就是引擎里的编号
  water: { t: '水', rho: 1, mu: N.water }, pe: { t: '塑料、布', rho: 1.0, mu: N.pe }, pet: { t: '瓶子塑料', rho: 1.38, mu: N.pet },
  glass: { t: '玻璃、电路板', rho: 2.23, mu: N.glass }, al: { t: '铝', rho: 2.7, mu: N.al }, fe: { t: '钢', rho: 7.87, mu: N.fe }, cu: { t: '铜', rho: 8.7, mu: N.cu },
  cell: { t: '锂电池', rho: 2.4, mu: blend({ co: .16, o: .16, c: .38, cu: .09, al: .17, li: .04 }) },   // 电芯各成分占比是估算
};
export const MK = Object.keys(MAT), LIN = MK.map((k) => MAT[k].mu.map((m) => m * MAT[k].rho * 100));   // 每米衰减多少

// ---------- 前后两层探测器 ----------
const pass = (mu, rho, cm) => mu.map((m) => Math.exp(-m * rho * cm)), tube = pass(N.al, 2.7, .3), f0 = pass(N.csi, 4.51, .03), cu0 = pass(N.cu, 8.96, .05), b0 = pass(N.csi, 4.51, .4);
export const DET = { front: .3, copper: .5, back: 4 };   // 毫米，本课取值
const S0 = E.map((e, i) => Math.max(0, G.kv - e) * DE[i] * tube[i]), norm = (a) => { const s = a.reduce((x, y) => x + y); return a.map((x) => x / s); };
export const WF = norm(S0.map((s, i) => s * (1 - f0[i]))), WB = norm(S0.map((s, i) => s * f0[i] * cu0[i] * (1 - b0[i])));
/** 给每种材料的厚度（米），算两层各剩多少光（空气 = 1） */
export function read(th) { let F = 0, B = 0; for (let i = 0; i < E.length; i++) { let a = 0; for (let m = 0; m < th.length; m++) if (th[m]) a += th[m] * LIN[m][i]; const q = Math.exp(-a); F += WF[i] * q; B += WB[i] * q; } return [F, B]; }
export const one = (k, m) => read(MK.map((q) => q === k ? m : 0));

// ---------- 从两层读数猜材料：和校准过的四种标准材料比 ----------
const REF = [['pe', 5.5], ['water', 7.4], ['al', 13], ['fe', 26]], ST = .05, NT = 121;
const CAL = REF.map(([k, z]) => { const T = new Float32Array(NT); let d = 0; for (let j = 1; j < NT; j++) { const w = j * ST; let lo = d, hi = Math.max(d * 2, .001); while (-Math.log(one(k, hi)[1]) < w) hi *= 2; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; -Math.log(one(k, m)[1]) < w ? lo = m : hi = m; } d = hi; T[j] = -Math.log(one(k, d)[0]); } return { z, T }; });
export function zeff(F, B) { const b = -Math.log(B), a = -Math.log(F), j = Math.min(NT - 1.001, b / ST), i = Math.floor(j), f = j - i, at = (c) => c.T[i] * (1 - f) + c.T[i + 1] * f; let p = at(CAL[0]), z = CAL[0].z; if (a <= p) return z; for (let k = 1; k < CAL.length; k++) { const q = at(CAL[k]); if (a < q) return z + (CAL[k].z - z) * (a - p) / (q - p); p = q; z = CAL[k].z; } return 26; }
export const kind = (z) => z < 9.5 ? 0 : z < 18 ? 1 : 2, KIND = ['有机物', '玻璃、铝这一类', '钢、铜这一类'];
const RAMP = [[[255, 255, 255], [255, 222, 170], [246, 158, 52], [206, 104, 14], [120, 52, 6], [34, 16, 8]], [[255, 255, 255], [196, 232, 178], [96, 184, 92], [32, 128, 58], [12, 72, 40], [6, 22, 16]], [[255, 255, 255], [184, 204, 248], [88, 130, 232], [36, 66, 190], [16, 26, 106], [4, 6, 22]]];
const ramp = (r, v) => { const x = Math.min(.9999, Math.max(0, v)) * (r.length - 1), i = Math.floor(x), f = x - i; return [0, 1, 2].map((k) => r[i][k] * (1 - f) + r[i + 1][k] * f); };
export function color(F, B, mono) {
  const a = -Math.log(Math.max(1e-6, (F + B) / 2)), v = 1 - Math.exp(-a * .85); if (mono) { const g = 255 * (1 - v * .97); return [g, g, g]; }
  const z = zeff(F, B), h = z < 8 ? 0 : z < 11 ? (z - 8) / 3 : z < 15 ? 1 : z < 21 ? 1 + (z - 15) / 6 : 2, i = Math.min(1, Math.floor(h)), f = h - i, p = ramp(RAMP[i], v), q = ramp(RAMP[i + 1], v); return p.map((x, k) => x * (1 - f) + q[k] * f);
}
/** 讲“两层一比”用：把后层都挡到剩一半时，水和钢各要多厚、前层各剩多少 */
export const HALF = Object.fromEntries(['water', 'al', 'fe'].map((k) => { let lo = 0, hi = .5; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; one(k, m)[1] > .5 ? lo = m : hi = m; } return [k, { d: hi, front: one(k, hi)[0], back: .5 }]; }));
export const pct = (x) => Math.round(x * 100) + '%';
