// 唯一的数字来源：尺寸（米）、配料、一炉的时间表、感应加热 / 碳氧 / 抽气的公式。浏览器和 Node 通用
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
// 折线取值；log = true 时按对数插值（气压用）
export const key = (tab, t, log) => {
  if (t <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (t <= tab[i][0]) {
    const [t0, a] = tab[i - 1], [t1, b] = tab[i], k = (t - t0) / (t1 - t0 || 1);
    return log ? Math.exp(lerp(Math.log(a), Math.log(b), k)) : lerp(a, b, k);
  }
  return tab.at(-1)[1];
};

// ───────── 尺寸：x 向右（锭模室在右，真空机组在左），y 向上，剖面在 z = 0 ─────────
export const G = {
  ax: -.16, ay: 1.80,                       // 倾翻轴 = 炉嘴尖，浇注时出钢点几乎不动
  cx: -.56, R: .20, bot: 1.16, rim: 1.775,  // 坩埚中心、内半径、内底、出钢口高度
  ro: .265, coilR: .285, coilT: .022, turns: 14, pitch: .04, coil0: 1.155,
  ch: { r: 1.40, y0: .30, y1: 2.90 },       // 熔炼室内半径、底、顶
  mould: { r: .115, x: [.32, .66, 1.00], y: .62, h: .62, wall: .044 },
  tun: { x0: -.10, x1: 1.16, y: 1.40, top: 1.60, z: .055 },
  carOut: 2.16, plateUp: 1.45, basketUp: 1.63, lanceUp: 1.35, nozzle: .009,
};
G.H = G.rim - G.bot; G.area = Math.PI * G.R ** 2;

// ───────── 物性 ─────────
export const RHO = 7500, RES = 1.35e-6, MU0 = 4e-7 * Math.PI, LIQ = 1336, SOL = 1260;
export const RATED = 500, FREQ = 2500, MELT = 150, VOLT = 500; // 电源铭牌 kW、频率 Hz（师傅定）、熔化时实际功率 kW（师傅定）、电源额定电压 V
export const TOTAL = 500, ETA = .78, LOSS = 45, COLD = .5;  // 装炉量 kg；电源到料的效率；钢液 1540 ℃ 时的散热 kW；熔化期平均散热占它的几成。后三个是假设，按“150 kW、98 分钟化清”配出来的
// 示例合金：GH4169（同类牌号 Inconel 718），取公开成分范围的中间值，质量 %
export const ALLOY = [['Ni', '镍板', 52.5, 1], ['Fe', '纯铁', 18.4, 1], ['Cr', '金属铬', 19, 1], ['Mo', '钼条', 3.0, 1], ['C', '石墨 / 碳', .05, 1], ['Al', '铝块', .5, 2], ['Ti', '海绵钛', 1.0, 3], ['Nb', '镍铌合金（按铌算）', 5.1, 4]];
{ const s = ALLOY.reduce((a, b) => a + b[2], 0); ALLOY[1][2] += 100 - s; }
export const kg = (el) => ALLOY.find((a) => a[0] === el)[2] / 100 * TOTAL;
export const BASE = ALLOY.filter((a) => a[3] === 1).reduce((s, a) => s + a[2] / 100 * TOTAL, 0), FIRST = 280;

// ───────── 一炉的时间表（分钟） ─────────
export const PH = [
  ['pump', 0, 22, '抽真空'], ['leak', 22, 27, '测压升率'], ['melt1', 27, 72, '熔化第一篮'], ['charge', 72, 80, '加第二篮'], ['melt2', 80, 125, '全部化清'],
  ['refine', 125, 185, '精炼'], ['alloy', 185, 207, '加铝钛铌'], ['sample', 207, 213, '测温取样'], ['argon', 213, 219, '充氩'], ['pour', 219, 226, '浇注'], ['cool', 226, 246, '锭子凝固'], ['out', 246, 262, '出锭'],
];
export const END = 262, ph = (k) => PH.find((p) => p[0] === k), phaseAt = (t) => PH.find((p) => t < p[2]) || PH.at(-1);
export const KP = [[0, 101325], [7, 1000], [8, 800], [12, 20], [14, 8], [20, .8], [22, .5], [27, .85], [28, .6], [38, 3], [53, 8], [62, 15], [71, 6], [73, 4], [76, 6], [80, 3], [90, 9], [100, 6], [121, 3], [133, 2], [150, 1.2], [183, .8], [189, .8], [190, 2], [195, 1], [200, 2], [207, .8], [213, .8], [215, 2e4], [228, 2e4], [240, 5], [262, 3]];
export const KW = [[0, 0], [27, 0], [27.5, 80], [31, 80], [32, 120], [38, 120], [39, MELT], [71, MELT], [72, 90], [78, 90], [79, MELT], [133, MELT], [134, 65], [183, 65], [183.5, 0], [189, 0], [190, 70], [207, 70], [220.7, 55], [224.2, 40], [224.4, 0], [262, 0]];
export const KT = [[0, 20], [27, 20], [40, 330], [55, 780], [72, 1270], [74, 1220], [80, 1170], [95, 1310], [118, 1380], [125, 1440], [133, 1540], [183, 1540], [189, 1500], [195, 1500], [200, 1500], [203, 1465], [207, 1462], [220.7, 1450], [224.5, 1445], [226, 1150], [240, 850], [262, 600]];
export const KM = [[50, 0], [72, 195], [80, 220], [121, BASE], [189.5, BASE], [191, BASE + kg('Al')], [195, BASE + kg('Al')], [196.5, BASE + kg('Al') + kg('Ti')], [200, BASE + kg('Al') + kg('Ti')], [203, TOTAL], [220.7, TOTAL], [224.2, 0]];
export const KO = [[0, 120], [72, 110], [125, 60], [140, 30], [160, 17], [183, 12], [207, 9], [262, 10]], KN = [[0, 70], [125, 58], [150, 40], [183, 28], [262, 27]], KC = [[0, .05], [121, .048], [150, .04], [183, .036], [262, .036]];
export const ADD = [['Al', 189.5], ['Ti', 195], ['Nb', 200]], POUR = [220.7, 224.2], POURMIN = +(POUR[1] - POUR[0]).toFixed(1);

const win = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));
export const pressureRise = () => (key(KP, 27, 1) - key(KP, 22, 1)) / (5 / 60);    // Pa/h
// 任何时刻的全部状态，画面和仪表都从这里取
export function heatAt(t) {
  const M = key(KM, t), T = key(KT, t), vol = M / RHO, pouring = clamp((t - POUR[0]) / (POUR[1] - POUR[0])), poured = t > POUR[0] ? TOTAL * pouring : 0;
  const lag = clamp((t - POUR[0] - .45) / (POUR[1] - POUR[0])), inM = TOTAL * lag, inT = Math.max(0, poured - inM);
  let tilt = 0; if (t > 219.6 && t < 226) tilt = t < POUR[0] ? tiltFor(TOTAL / RHO) * ease((t - 219.6) / (POUR[0] - 219.6)) : t <= POUR[1] ? tiltFor(Math.max(0, vol)) : tiltFor(0) * (1 - ease((t - 224.5) / 1.4));
  return {
    t, phase: phaseAt(t), p: key(KP, t, 1), kW: key(KW, t), T, M, vol, level: vol / G.area, tilt, poured, inM, inT,
    solid1: clamp(1 - (t - 50) / 24), solid2: t < 72 ? 1 : clamp(1 - (t - 84) / 37),
    O: key(KO, t), N: key(KN, t), C: key(KC, t),
    basket: win(t, 73.2, 75, 77, 78.6), dropped: clamp((t - 75.1) / .8), topGate: win(t, 72.4, 73.2, 78.6, 79.2), // 0 收起 1 到坩埚口
    lance: win(t, 208, 209, 211, 212), chute: win(t, 187.5, 188.5, 204, 205), poker: win(t, 60, 61, 65, 66),
    gate: win(t, 214, 215, 218, 219) + win(t, 240, 241, 244, 245), car: t < 230 ? 1 - ease((t - 215) / 2.8) : ease((t - 241) / 2.8), // 门开度；锭模车 0 在浇注位 1 在锭模室
    door: ease((t - 250) / 3), solidIngot: clamp((t - POUR[1]) / 15.8), Ting: t < POUR[0] ? 20 : key([[224.2, 1440], [230, 1280], [240, 1050], [250, 860], [262, 720]], t),
    hump: M > 60 && T > LIQ - 30 && tilt < .02 ? hump(key(KW, t) * Math.min(1, M / 300), FREQ) : 0,
  };
}

// ───────── 倾翻出钢：角度和坩埚里剩多少一一对应（数坩埚里的点） ─────────
const PTS = []; for (let i = 0; i < 120; i++) { const r = G.R * Math.sqrt((i + .5) / 120), a = i * 2.39996; for (let j = 0; j < 40; j++) PTS.push([r * Math.cos(a), (j + .5) / 40 * G.H]); }
const FULL = G.area * G.H;
export const keep = (th) => { const s = Math.sin(th), c = Math.cos(th), lim = -G.R * s + G.H * c; let n = 0; for (const [x, y] of PTS) if (-x * s + y * c < lim) n++; return n / PTS.length * FULL; };
const TH = []; for (let i = 0; i <= 110; i++) TH.push([i * Math.PI / 180, keep(i * Math.PI / 180)]);
export function tiltFor(V) { for (let i = 1; i < TH.length; i++) if (TH[i][1] <= V + 1e-9) { const [a, va] = TH[i - 1], [b, vb] = TH[i]; return lerp(a, b, va === vb ? 1 : clamp((va - V) / (va - vb))); } return TH.at(-1)[0]; }
// 倾斜时液面的世界高度
export function levelY(th, V) { const s = Math.sin(th), c = Math.cos(th), h = PTS.map(([x, y]) => -x * s + y * c).sort((a, b) => a - b), i = clamp(Math.round(V / FULL * PTS.length), 0, PTS.length - 1), dx = G.cx - G.ax, dy = G.bot - G.ay; return G.ay + (-dx * s + dy * c) + h[i]; }

// ───────── 感应加热 ─────────
export const skin = (f) => 503.3 * Math.sqrt(RES / f);                    // 透入深度 m
const HS = (kW, f, h = .5) => Math.sqrt(2 * skin(f) * kW * 1000 * ETA / (2 * Math.PI * G.R * h) / RES); // 熔池表面磁场幅值 A/m
export const pinch = (kW, f) => MU0 * HS(kW, f) ** 2 / 4;                 // 往里推的平均压强 Pa
export const hump = (kW, f) => pinch(kW, f) / (RHO * 9.8);                // 液面隆起 m
export const perTurn = (kW, f) => { const H = HS(kW, f), gap = Math.PI * ((G.coilR) ** 2 - (G.R - skin(f) / 2) ** 2); return 2 * Math.PI * f * MU0 * H * gap / Math.SQRT2; }; // 每匝电压 V（有效值，估算）
export const coilV = (kW, f) => perTurn(kW, f) * G.turns / 2;              // 两组并联，每组一半匝数
export const coilA = (kW, f) => HS(kW, f) * .56 / (G.turns / 2) / Math.SQRT2;
// ───────── 真空 ─────────
export const bubbleDepth = (p, pco) => Math.max(0, (pco - p) / (RHO * 9.8)); // 气泡能长出来的最大深度 m
export const VOL = Math.PI * G.ch.r ** 2 * (G.ch.y1 - G.ch.y0) + 1.2;       // 熔炼室容积 m³
export const pumpTime = (V, S, p0, p1) => V / S * Math.log(p0 / p1);        // 恒定抽速，不算放气，秒
// 需要的热：先升到液相线、熔化、再过热（kJ/kg）
export const enthalpy = (T) => .56 * (Math.min(T, LIQ) - 20) + (T > LIQ ? 270 + .72 * (T - LIQ) : 0);
export const energy = (a, b) => { let s = 0; for (let t = a; t < b; t += .1) s += key(KW, t) * .1 * 60; return s; };   // 电源送出 kJ
export const fmtP = (p) => p >= 1000 ? (p / 1000).toFixed(p >= 1e4 ? 0 : 1) + ' kPa' : p >= 10 ? p.toFixed(0) + ' Pa' : p.toFixed(1) + ' Pa';
export const fmtT = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// 只要曲线用的三个量时走这条，快
export const heatAtLite = (t) => ({ p: key(KP, t, 1), T: key(KT, t), kW: key(KW, t) });
