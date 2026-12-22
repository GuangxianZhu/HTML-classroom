// 页面上所有的计算和参数都从这里来。带宽单位 GB/s（也就是 字节/ns），延迟单位 ns。
export const DDR5 = { lines: 64, gbps: 6.4 };          // 一条 DDR5-6400 内存
export const HBM4 = { lines: 2048, gbps: 8 };          // 一颗 HBM4
// 同一颗 CPU（Xeon Max）上测到的两种内存，整颗 CPU 一起跑
export const MEAS = { ddr: { bw: 235, lat: 112.9 }, hbm: { bw: 680, lat: 134.9 } };

export const bandwidth = (lines, gbps) => lines * gbps / 8;
export const speedNeeded = (target, lines) => target * 8 / lines;      // 靠提速追上要多少 Gb/s

export const scanMs = (gb, m) => gb / m.bw * 1e3;                      // 顺序读 gb 个 GB
export const chaseMs = (jumps, m) => jumps * m.lat / 1e6;              // 跳 jumps 次，每次都等上一次
export const jumpNs = (bytes, m) => m.lat + bytes / m.bw;              // 跳一次，再连着读 bytes 字节
export const crossover = (a = MEAS.ddr, b = MEAS.hbm) => (b.lat - a.lat) / (1 / a.bw - 1 / b.bw);

export const tokensPerSec = (modelGB, bw) => bw / modelGB;             // 每个字把参数读一遍
export const LLM = { gb: 7, ddrBw: 2 * bandwidth(DDR5.lines, DDR5.gbps), hbmBw: bandwidth(HBM4.lines, HBM4.gbps) };

export const routeWidth = (lines, pitchUm) => lines * pitchUm / 1000;  // mm
export const PCB_PITCH = 200;                                          // um，普通主板信号线的线距
export const HBM_EDGE = 11;                                            // mm，HBM 一条边的长度
export const hbmPitch = () => HBM_EDGE * 1000 / HBM4.lines;            // um，2048 根挤在一条边上

export const fmtBytes = (b) => b < 1024 ? `${b} B` : `${+(b / 1024).toFixed(b < 10240 && b % 1024 ? 1 : 0)} KB`;
export const fmtBw = (v) => v >= 1000 ? `${(v / 1000).toFixed(2)} TB/s` : `${+v.toFixed(1)} GB/s`;

// ================================================================ 制造部分
export const WAFER_T = 775;                                            // um，300 mm 晶圆的厚度，也是 HBM4 的总高上限
export const VIA = { r: 2.5, d: 50 };                                  // um，铜柱半径和孔深（资料给的范围：直径 2~5，深 30~60）
export const aspect = (depth, dia) => depth / dia;

// 挖孔（刻一下、护一下）：tau 是每次刻几秒。速率、保护用时、波纹比例是示意值
export const BOSCH = { rate: 0.25, guard: 2, scallop: 0.16 };
export function bosch(tau, d = VIA.d) {
  const dz = BOSCH.rate * tau, n = Math.ceil(d / dz);
  return { dz, cycles: n, seconds: n * (tau + BOSCH.guard), scallop: dz * BOSCH.scallop };
}
// 孔壁轮廓：depth 是已经挖了多深；protect = false 时没有保护，越挖越往旁边啃
export function holeR(y, depth, { tau = 2, protect = true } = {}) {     // y 是离孔口的深度
  if (protect) { const { dz, scallop } = bosch(tau); const u = (y % dz) / dz; return VIA.r + scallop * (4 * u * (1 - u) - 0.5); }
  return VIA.r + 9 * (1 - Math.exp(-depth / 14)) * Math.sqrt(Math.max(0, 1 - (y / Math.max(depth, 1e-6)) ** 2));
}

// 填铜：b = 0 只靠四面一起长，b = 1 孔底长得最快。t 是时间（任意单位）
export function fill(b, d = VIA.d, R = VIA.r) {
  const mouth = 1 - 0.93 * b, deep = 0.45 * mouth, bottom = 0.45 + 24 * b * b;
  const wall = (y, t) => t * (deep + (mouth - deep) * Math.exp(-y / (d * 0.22)));     // 侧壁长了多厚
  const tClose = R / mouth, tFill = d / bottom, tEnd = Math.min(tClose, tFill);
  const state = (t) => { t = Math.min(t, tEnd); const top = d - Math.min(d, bottom * t); return { t, bottomY: top, r: (y) => y >= top ? 0 : Math.max(0, R - wall(y, t)) }; };
  const end = state(tEnd); let v = 0, V = 0;
  for (let i = 0; i < 400; i++) { const y = (i + .5) / 400 * d; v += end.r(y) ** 2; V += R * R; }
  return { state, tEnd, voided: tClose < tFill, voidPct: tClose < tFill ? 100 * v / V : 0 };
}

// 露铜：磨到剩 stop，再用只吃硅的刻蚀往下吃 ETCH。spread 是孔深误差 ±
export const ETCH = 5;                                                 // um，示意
export const OFFS = [-0.6, 1, -0.15, 0.55, -1];                        // 五根铜柱各自的深浅
export function reveal(spread, stop) {
  const d = OFFS.map((o) => VIA.d + o * spread);
  return { d, ground: d.map((x) => x >= stop), out: d.map((x) => x > stop - ETCH), window: [Math.max(...d), Math.min(...d) + ETCH] };
}

// 良率
export const stackYield = (p, n) => p ** n;
export const afterTest = (p, catchRate) => p / (p + (1 - p) * (1 - catchRate));   // 测过以后，留下的芯片里真正好的比例
export const CATCH = 0.98;                                             // 假设：坏片有 98% 能被测出来

// 高度预算（um）
export const stackHeight = ({ n = 16, chip, gap, base = 60, cap = 0 }) => n * (chip + gap) + base + cap;

// 两种粘法的示意时间（秒）：热压每层 5 s；回流是每层放 1 s，最后一起加热 10 s
export const BONDING = { tc: 5, place: 1, reflow: 10 };
export const bondTime = (n) => ({ tc: n * BONDING.tc, mr: n * BONDING.place + BONDING.reflow });

// 晶圆翘曲（示意）：越薄越软，按厚度平方反比
export const bow = (t) => Math.min(60, 0.12 * (WAFER_T / t) ** 2);
export const BREAK_T = 120;                                            // um，示意：没有载片时磨到这里就碎
