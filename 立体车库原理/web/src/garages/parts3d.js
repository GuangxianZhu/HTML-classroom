// 机械件的外形描述（纯数据，不依赖 three.js）：型钢、车板、电机、链轮、围栏、信号灯这些六种车库都用得上的东西。
// 一个形状 = ['box', 中心, 尺寸, 颜色, 材质类?, 绕 x/y/z 的转角?] 或 ['cyl', 起点, 轴向量, 半径, 颜色, 材质类?]
//           或 ['ring', 中心, 轴向量, 外半径, 内半径, 颜色, 材质类?] 或 ['label', 位置, 文字]
// 材质类：paint 刷漆的钢（默认）· metal 裸金属 · matte 混凝土、橡胶
export const C = {
  steel: [0.30, 0.38, 0.47], beam: [0.36, 0.44, 0.53], galv: [0.66, 0.69, 0.71], dark: [0.11, 0.12, 0.13], bare: [0.62, 0.64, 0.66],
  yellow: [0.93, 0.68, 0.06], black: [0.06, 0.06, 0.07], motor: [0.13, 0.32, 0.52], red: [0.78, 0.10, 0.08], white: [0.93, 0.94, 0.94],
  cabinet: [0.80, 0.81, 0.79], concrete: [0.60, 0.60, 0.58],
};
const box = (p, s, c, cls, rot) => ['box', p, s, c, cls, rot];
const cyl = (p, a, r, c, cls) => ['cyl', p, a, r, c, cls];

// H 型钢立柱：两片翼缘夹一片腹板，底下柱脚板、两块加劲板、四颗地脚螺栓
export function column(x, z, h, { w = 0.2, y = 0, base = true, color = C.steel } = {}) {
  const t = 0.022, out = [
    box([x, y + h / 2, z - w / 2 + t / 2], [w, h, t], color), box([x, y + h / 2, z + w / 2 - t / 2], [w, h, t], color),
    box([x, y + h / 2, z], [t, h, w - 2 * t], color)];
  if (!base) return out;
  out.push(box([x, y + 0.012, z], [w * 1.9, 0.024, w * 1.9], C.galv, 'metal'));
  for (const sx of [-1, 1]) {
    out.push(box([x + sx * w * 0.55, y + 0.10, z], [w * 0.55, 0.16, 0.015], color));
    for (const sz of [-1, 1]) out.push(cyl([x + sx * w * 0.74, y + 0.02, z + sz * w * 0.74], [0, 0.05, 0], 0.016, C.bare, 'metal'));
  }
  return out;
}

// H 型钢横梁，沿 x 或沿 z。c 是中心
export function beam(c, len, axis = 'x', { h = 0.2, w = 0.13, color = C.beam } = {}) {
  const t = 0.02, S = (l, a, b) => (axis === 'x' ? [l, a, b] : [b, a, l]);
  return [box([c[0], c[1] + h / 2 - t / 2, c[2]], S(len, t, w), color), box([c[0], c[1] - h / 2 + t / 2, c[2]], S(len, t, w), color),
    box(c, S(len, h - 2 * t, 0.016), color)];
}

// 斜撑：两点之间一根圆钢，中间一个花篮螺丝
export function brace(a, b, r = 0.018) {
  const d = a.map((v, i) => b[i] - v), m = a.map((v, i) => v + d[i] * 0.46);
  return [cyl(a, d, r, C.galv, 'metal'), cyl(m, d.map((v) => v * 0.06), r * 2, C.galv, 'metal')];
}
export const crossBrace = (x0, x1, y0, y1, z) => [...brace([x0, y0, z], [x1, y1, z]), ...brace([x1, y0, z], [x0, y1, z])];

// 减速电机：机壳带散热筋、接线盒、减速箱，出轴沿 x
export function motor([x, y, z], s = 1, dir = 1) {
  const out = [cyl([x, y, z], [dir * 0.34 * s, 0, 0], 0.115 * s, C.motor), cyl([x + dir * 0.34 * s, y, z], [dir * 0.06 * s, 0, 0], 0.10 * s, C.dark),
    box([x - dir * 0.09 * s, y, z], [0.2 * s, 0.27 * s, 0.25 * s], C.galv), box([x + dir * 0.16 * s, y + 0.13 * s, z], [0.12 * s, 0.06 * s, 0.1 * s], C.dark)];
  for (let i = 0; i < 6; i++) out.push(['ring', [x + dir * (0.05 + i * 0.048) * s, y, z], [0.012 * s, 0, 0], 0.13 * s, 0.11 * s, C.motor]);
  return out;
}

// 链轮（轴沿 x，圆心在原点）：齿、减重孔、轮毂，转起来看得出来
export function sprocket(r = 0.13, w = 0.035, teeth = 14) {
  const out = [['ring', [0, 0, 0], [w, 0, 0], r, r * 0.68, C.bare, 'metal'], cyl([-w * 0.9, 0, 0], [w * 1.8, 0, 0], r * 0.32, C.dark)];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    out.push(box([0, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.5], [w * 0.7, r * 0.2, r * 0.5], C.bare, 'metal', [-a, 0, 0]));
  }
  for (let i = 0; i < teeth; i++) {
    const a = i * 2 * Math.PI / teeth;
    out.push(box([0, Math.sin(a) * r * 1.05, Math.cos(a) * r * 1.05], [w * 0.6, r * 0.14, r * 0.16], C.bare, 'metal', [-a, 0, 0]));
  }
  return out;
}

// 黄黑警示条：沿 x 的一根，斜条用小平行四边形近似（一段黄一段黑）
export function hazard(c, len, h, t, axis = 'x') {
  const n = Math.max(4, Math.round(len / 0.14)), out = [];
  for (let i = 0; i < n; i++) {
    const u = -len / 2 + (i + 0.5) * len / n;
    out.push(box(axis === 'x' ? [c[0] + u, c[1], c[2]] : [c[0], c[1], c[2] + u], axis === 'x' ? [len / n, h, t] : [t, h, len / n], i % 2 ? C.black : C.yellow));
  }
  return out;
}

// 载车板：两条走轮子的凹槽（槽底带防滑筋）、中间鼓起来的梁、两侧边梁、入口的警示边、后轮挡
export function pallet(w = 2.5, d = 4.8) {
  const g = [0.62, 0.65, 0.66], g2 = [0.52, 0.55, 0.57], x0 = 0.47, x1 = 0.99, hw = w / 2, out = [];
  for (const s of [-1, 1]) {
    out.push(box([s * (x0 + x1) / 2, -0.03, 0], [x1 - x0, 0.03, d], g2, 'metal'));                      // 槽底
    for (let z = -d / 2 + 0.12; z < d / 2 - 0.05; z += 0.24) out.push(box([s * (x0 + x1) / 2, -0.012, z], [x1 - x0 - 0.04, 0.012, 0.05], g, 'metal'));
    out.push(box([s * (x1 + hw) / 2, 0.0, 0], [hw - x1, 0.09, d], g, 'metal'));                          // 外侧踏板
    out.push(box([s * (hw - 0.03), 0.02, 0], [0.06, 0.17, d], C.beam));                                   // 边梁
    out.push(box([s * (x0 + x1) / 2, 0.03, -d / 2 + 0.36], [x1 - x0 - 0.06, 0.09, 0.09], C.yellow));      // 挡轮
  }
  out.push(box([0, -0.005, 0], [2 * x0, 0.08, d], g, 'metal'));
  for (const x of [-0.3, -0.1, 0.1, 0.3]) out.push(box([x, 0.042, 0], [0.05, 0.016, d - 0.1], g2, 'metal'));
  out.push(...hazard([0, -0.02, d / 2 + 0.01], w, 0.09, 0.03));
  out.push(box([0, -0.02, -d / 2 - 0.01], [w, 0.09, 0.03], C.beam));
  return out;
}

export const roller = (x, y, z, r = 0.06, axis = 'x') => [cyl(axis === 'x' ? [x - 0.03, y, z] : [x, y, z - 0.03], axis === 'x' ? [0.06, 0, 0] : [0, 0, 0.06], r, C.dark, 'metal'),
  cyl(axis === 'x' ? [x - 0.035, y, z] : [x, y, z - 0.035], axis === 'x' ? [0.07, 0, 0] : [0, 0, 0.07], r * 0.4, C.bare, 'metal')];

// 一段围栏（沿 x 或沿 z）
export function fence(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.5)), out = [];
  const d = [b[0] - a[0], 0, b[1] - a[1]];
  for (let i = 0; i <= n; i++) {
    const x = a[0] + d[0] * i / n, z = a[1] + d[2] * i / n;
    out.push(cyl([x, 0, z], [0, 1.12, 0], 0.028, C.yellow), box([x, 0.01, z], [0.14, 0.02, 0.14], C.galv, 'metal'));
  }
  for (const [y, r] of [[1.10, 0.024], [0.60, 0.016], [0.16, 0.016]]) out.push(cyl([a[0], y, a[1]], d, r, C.yellow));
  return out;
}

export const bollard = (x, z) => [cyl([x, 0, z], [0, 0.8, 0], 0.07, C.yellow), cyl([x, 0.28, z], [0, 0.12, 0], 0.073, C.black),
  cyl([x, 0.54, z], [0, 0.12, 0], 0.073, C.black), cyl([x, 0.8, z], [0, 0.02, 0], 0.06, C.black)];

// 出入口的操作箱：立柱、箱体、屏幕、刷卡区、急停
export const kiosk = (x, z) => [box([x, 0.45, z], [0.14, 0.9, 0.12], C.steel), box([x, 0.012, z], [0.34, 0.024, 0.34], C.galv, 'metal'),
  box([x, 1.22, z], [0.46, 0.66, 0.2], C.cabinet), box([x, 1.38, z + 0.105], [0.34, 0.22, 0.012], [0.05, 0.16, 0.24], 'metal'),
  box([x - 0.08, 1.12, z + 0.105], [0.17, 0.12, 0.012], C.dark), cyl([x + 0.12, 1.12, z + 0.1], [0, 0, 0.05], 0.04, C.red),
  box([x, 1.57, z + 0.04], [0.54, 0.03, 0.34], C.steel)];
