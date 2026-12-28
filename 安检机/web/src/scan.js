// X 光引擎：每列 = 用 x = 某个值的平面切一刀，再从光源往每个探测点打一条光线，累加穿过的厚度。真机也是这样一列一列拍的
// 不用显卡，Node 里也能跑。每个零件的网格必须封闭
import { G, MK, LIN, WF, WB, E, color } from './core.js';
export const V0 = -.30, V1 = .34;      // 图的上下边：摊平平面上的 z（上 = 靠里）
const YS = G.src.y, ZS = G.src.z, H = G.belt + G.vp - YS;
export const rowOf = (y, z, dv) => ((z - ZS) / (y - YS) * H + ZS - V0) / dv - .5;
/** parts: [{ pos: Float32Array 三角形顶点（世界坐标，皮带面 y = belt）, mat: 编号, k: 密度倍数和正负, item }] */
export function scan(parts, { x0, x1, step = .00125 }) {
  const w = Math.round((x1 - x0) / step), h = Math.round((V1 - V0) / step), M = MK.length, th = new Float32Array(w * h * M), mask = new Uint32Array(w * h), ln = new Float32Array(h), one = new Float32Array(w * h);
  for (let r = 0; r < h; r++) { const k = ((r + .5) * step + V0 - ZS) / H; ln[r] = Math.sqrt(1 + k * k); }
  const slope = (r) => ((r + .5) * step + V0 - ZS) / H;
  for (const id of [...new Set(parts.map((p) => p.item))]) {
    one.fill(0);
    for (const q of parts) if (q.item === id) { const P = q.pos, m = q.mat, kk = q.k ?? 1;
      for (let i = 0; i < P.length; i += 9) {
        const ax = P[i], bx = P[i + 3], cx = P[i + 6], lo = Math.min(ax, bx, cx), hi = Math.max(ax, bx, cx); let c0 = Math.max(0, Math.ceil((lo - x0) / step - .5)), c1 = Math.min(w - 1, Math.floor((hi - x0) / step - .5)); if (c1 < c0) continue;
        const ay = P[i + 1], az = P[i + 2], by = P[i + 4], bz = P[i + 5], cy = P[i + 7], cz = P[i + 8], ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        for (let c = c0; c <= c1; c++) {
          const X = x0 + (c + .5) * step, A = ax > X, B = bx > X, C = cx > X; if (A === B && B === C) continue;
          let y0 = NaN, z0, y1, z1; const cut = (px, py, pz, qx, qy, qz) => { if (px > qx) { let t = px; px = qx; qx = t; t = py; py = qy; qy = t; t = pz; pz = qz; qz = t; } const u = (X - px) / (qx - px), y = py + (qy - py) * u, z = pz + (qz - pz) * u; if (y0 !== y0) { y0 = y; z0 = z; } else { y1 = y; z1 = z; } };
          if (A !== B) cut(ax, ay, az, bx, by, bz); if (B !== C) cut(bx, by, bz, cx, cy, cz); if (C !== A) cut(cx, cy, cz, ax, ay, az);
          let ra = rowOf(y0, z0, step), rb = rowOf(y1, z1, step); if (ra > rb) { const t = ra; ra = rb; rb = t; } const r0 = Math.max(0, Math.ceil(ra)), r1 = Math.min(h, Math.ceil(rb)); if (r1 <= r0) continue;
          const D = ny * (y0 - YS) + nz * (z0 - ZS);
          for (let r = r0; r < r1; r++) { const den = ny + nz * slope(r); if (!den) continue; const t = Math.abs(D / den) * ln[r] * (den > 0 ? kk : -kk), o = r * w + c; th[o * M + m] += t; one[o] += t; }
        }
      } }
    const bit = 1 << id; for (let o = 0; o < one.length; o++) if (one[o] > .0002) mask[o] |= bit;
  }
  const F = new Float32Array(w * h), B = new Float32Array(w * h), n = E.length;
  for (let o = 0; o < w * h; o++) { if (!mask[o]) { F[o] = B[o] = 1; continue; } let f = 0, b = 0; for (let i = 0; i < n; i++) { let a = 0; for (let m = 0; m < M; m++) { const t = th[o * M + m]; if (t > 0) a += t * LIN[m][i]; } const q = Math.exp(-a); f += WF[i] * q; b += WB[i] * q; } F[o] = f; B[o] = b; }
  return { w, h, x0, x1, step, F, B, mask };
}
/** 上色成 RGBA；mono = 只有一层探测器时的黑白图 */
export function paint(im, mono) { const { w, h, F, B, mask } = im, d = new Uint8ClampedArray(w * h * 4); for (let o = 0; o < w * h; o++) { const c = mask[o] ? color(F[o], B[o], mono) : [255, 255, 255]; d[o * 4] = c[0]; d[o * 4 + 1] = c[1]; d[o * 4 + 2] = c[2]; d[o * 4 + 3] = 255; } return d; }
/** x = X 这一刀切出来的线段 [y0, z0, y1, z1, …]，给三维里那条亮线用 */
export function cutLines(parts, X) {
  const out = []; for (const q of parts) if ((q.k ?? 1) > 0) { const P = q.pos; for (let i = 0; i < P.length; i += 9) { const s = []; for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const p = P[i + a], r = P[i + b]; if ((p > X) !== (r > X)) { const u = (X - p) / (r - p); s.push(P[i + a + 1] + (P[i + b + 1] - P[i + a + 1]) * u, P[i + a + 2] + (P[i + b + 2] - P[i + a + 2]) * u); } } if (s.length === 4) out.push(...s); } } return out;
}
/** CT 的一片：x = X 处的截面，每个点是什么材料、多密。y 从 y0 往上 */
export function slice(parts, X, { z0 = -.24, z1 = .24, y0 = 0, y1 = .26, step = .001 }) {
  const w = Math.round((z1 - z0) / step), h = Math.round((y1 - y0) / step), M = MK.length, D = new Float32Array(w * (h + 1) * M);
  for (const q of parts) { const P = q.pos, m = q.mat, kk = q.k ?? 1; for (let i = 0; i < P.length; i += 9) {
    const x = [P[i], P[i + 3], P[i + 6]]; if ((x[0] > X) === (x[1] > X) && (x[1] > X) === (x[2] > X)) continue; const s = [];
    for (let e = 0; e < 3; e++) { let a = e, b = (e + 1) % 3; if ((x[a] > X) === (x[b] > X)) continue; if (x[a] > x[b]) [a, b] = [b, a]; const u = (X - x[a]) / (x[b] - x[a]); s.push([P[i + a * 3 + 1] + (P[i + b * 3 + 1] - P[i + a * 3 + 1]) * u, P[i + a * 3 + 2] + (P[i + b * 3 + 2] - P[i + a * 3 + 2]) * u]); }
    const ny = (P[i + 5] - P[i + 2]) * (x[2] - x[0]) - (x[1] - x[0]) * (P[i + 8] - P[i + 2]), sg = ny > 0 ? -kk : kk; if (s[0][1] > s[1][1]) s.reverse(); const [[ya, za], [yb, zb]] = s, c0 = Math.max(0, Math.ceil((za - z0) / step - .5)), c1 = Math.min(w, Math.ceil((zb - z0) / step - .5));
    for (let c = c0; c < c1; c++) { const y = ya + (yb - ya) * ((z0 + (c + .5) * step) - za) / (zb - za), r = Math.min(h, Math.max(0, Math.ceil((y - y0) / step - .5))); D[(r * w + c) * M + m] += sg; } } }
  for (let r = 1; r <= h; r++) for (let o = r * w * M, e = o + w * M; o < e; o++) D[o] += D[o - w * M]; return { w, h, M, D };
}
const CTC = { water: [240, 150, 50], pe: [250, 206, 140], pet: [236, 170, 90], glass: [70, 160, 80], al: [60, 150, 80], fe: [40, 74, 210], cu: [40, 74, 210], cell: [70, 130, 120] };
export function paintSlice({ w, h, M, D }) { const d = new Uint8ClampedArray(w * h * 4); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const o = ((h - 1 - r) * w + c) * 4, i = (r * w + c) * M; let s = 0, R = 0, g = 0, b = 0; for (let m = 0; m < M; m++) { const k = Math.min(1, D[i + m]); if (k > .02) { const q = CTC[MK[m]], v = k * (MK[m] === 'pe' ? .7 : 1); s += v; R += q[0] * v; g += q[1] * v; b += q[2] * v; } } const a = Math.min(1, s), t = s || 1; d[o] = 18 * (1 - a) + R / t * a; d[o + 1] = 22 * (1 - a) + g / t * a; d[o + 2] = 28 * (1 - a) + b / t * a; d[o + 3] = 255; } return d; }
