// 建模工具：放样、倒角盒、按材质合并、剖切、画布贴图。所有零件都由这里的函数拼出来。
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ---------- 几何 ---------- */
const clean = g => {
  let o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
  if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 2), 2));
  o.morphAttributes = {}; return o;
};
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w, h, d, r = 1, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r1, r2, h, n = 24, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
export const sph = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const tor = (R, r, a = 32, b = 8) => new THREE.TorusGeometry(R, r, b, a);

/** 圆角矩形轮廓，XZ 平面，四角各 n+1 点 */
export function rr(w, d, r, n = 4) {
  r = Math.min(r, w / 2, d / 2); const p = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]])
    for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; p.push([sx * (w / 2 - r) + r * Math.cos(a), sz * (d / 2 - r) + r * Math.sin(a)]); }
  return p;
}
/** 一圈一圈放样，rings = [[轮廓, y], …]；首尾收成一点就是封闭实体 */
export function loft(rings, crease = .5) {
  const n = rings[0][0].length, pos = [], idx = [];
  if (rings.some(r => r[0].length !== n)) throw new Error('loft：每圈的点数要一样');
  for (const [p, y] of rings) for (const q of p) pos.push(q[0], y, q[1]);
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
    const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d);
  }
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  if (vol < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return clean(toCreasedNormals(g, crease));
}
/** 开口朝下的薄壳（键帽、轴体外壳）：上小下大，壁厚 wall，顶厚 top */
export function shell(bw, bd, tw, td, y0, y1, wall, top, r, dish = 0) {
  const e = .001, bev = Math.min(.9, r * .45);
  return loft([[rr(e, e, e), y1 - top], [rr(tw - wall * 2, td - wall * 2, r * .6), y1 - top], [rr(bw - wall * 2, bd - wall * 2, r * .6), y0], [rr(bw, bd, r), y0],
    [rr(tw + bev * .5, td + bev * .5, r), y1 - bev], [rr(tw - bev * .5, td - bev * .5, r), y1 - bev * .3], [rr(tw - bev * 2, td - bev * 2, r), y1], [rr(tw * .5, td * .5, r), y1 - dish * .8], [rr(e, e, e), y1 - dish]]);
}
export const curve = (pts, k = .5) => new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'catmullrom', k);
export const tube = (pts, r, n = 60, m = 8) => new THREE.TubeGeometry(Array.isArray(pts) ? curve(pts) : pts, n, r, m);
export function helix(R, r, y0, y1, turns, n = 110, m = 7) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * turns * Math.PI * 2; p.push(V(R * Math.cos(a), lerp(y0, y1, i / n), R * Math.sin(a))); } return tube(curve(p), r, n, m); }

/** 收零件、按材质合并，减少绘制次数 */
export class Bin {
  constructor(parent) { this.parent = parent; this.m = new Map(); }
  add(mat, geo, p = [0, 0, 0], r = null, s = null) {
    const g = clean(geo).clone(), M = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), s ? V(...(Array.isArray(s) ? s : [s, s, s])) : V(1, 1, 1));
    g.applyMatrix4(M); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this;
  }
  done(opt = {}) {
    const out = [];
    for (const [mat, gs] of this.m) {
      const o = new THREE.Mesh(mergeGeometries(gs), mat); o.castShadow = opt.cast !== false && !mat.transparent; o.receiveShadow = opt.recv !== false; this.parent.add(o); out.push(o);
      if (mat.userData.cut) { const b = new THREE.Mesh(o.geometry, mat.userData.cut); b.userData.isCut = true; this.parent.add(b); }
    }
    this.m.clear(); return out;
  }
}

/* ---------- 材质 ---------- */
export const std = (color, rough = .5, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
export const glow = (color, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: true, ...o });
/** 可剖材质：被 plane 切开后，切口用纯色的背面填实（零件网格必须封闭） */
export function cuttable(mat, plane, cutColor) {
  mat.clippingPlanes = [plane]; mat.clipShadows = true;
  mat.userData.cut = new THREE.MeshBasicMaterial({ color: cutColor, side: THREE.BackSide, clippingPlanes: [plane] }); return mat;
}
/** 淡出一组零件（材质必须是这一组专用的） */
export function fade(root, op) {
  root.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.userData.op0 === undefined) { m.userData.op0 = m.opacity; m.userData.tr0 = m.transparent; m.userData.dw0 = m.depthWrite; }
    const tr = m.userData.tr0 || op < .995; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = m.userData.op0 * op; m.depthWrite = op > .6 && m.userData.dw0; o.visible = op > .012; o.castShadow = op > .6 && !m.userData.tr0; });
}

/* ---------- 画布贴图 ---------- */
export function canvas(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.repeat); } return t;
}
export const FONT = '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei","Hiragino Sans GB",sans-serif';
export function wood(base, dark, planks, seed = 3) {
  return canvas(1024, 1024, (g, w, h) => {
    const R = rng(seed), pw = h / planks;
    for (let i = 0; i < planks; i++) {
      g.save(); g.beginPath(); g.rect(0, i * pw, w, pw); g.clip(); g.fillStyle = base; g.fillRect(0, i * pw, w, pw); g.fillStyle = `rgba(0,0,0,${R() * .16})`; g.fillRect(0, i * pw, w, pw);
      for (let k = 0; k < 900 / planks + 30; k++) { const y = i * pw + R() * pw, a = R() * 7, l = 1 + R() * 3; g.strokeStyle = dark; g.globalAlpha = .04 + R() * .1; g.lineWidth = .6 + R() * 1.8; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .006 * l + a) * 4 + Math.sin(x * .02 + a * 3) * 1.2); g.stroke(); }
      g.globalAlpha = 1; if (planks > 1) { g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(0, i * pw, w, 2); const j = R() * w; g.fillRect(j, i * pw, 2, pw); } g.restore();
    }
  });
}
/** 影棚环境：上方冷光、一侧暖光，只给反射和补光用 */
export const LITE = /[?&]lite=1/.test(globalThis.location?.search || '');   // 只给无显卡的机器截图用
let env0 = null;
export function makeEnv(renderer, { sky = 0x8fa6c0, ground = 0x2a241f, warm = 0xffc890, k = 1 } = {}) {
  if (LITE && env0) return env0;
  const s = new THREE.Scene(), add = (c, i, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i * k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  add(0x4a5058, .55, 20, 12, .1, 0, 3, -10); add(0x4a4a50, .5, 20, 12, .1, 0, 3, 10); add(0x54504a, .5, .1, 12, 20, -10, 3, 0); add(0x54504a, .5, .1, 12, 20, 10, 3, 0);
  add(ground, .6, 20, .1, 20, 0, -3, 0); add(sky, .7, 20, .1, 20, 0, 9, 0);
  add(0xffffff, 9, 5, .1, 2, -2, 8.6, 1); add(0xffffff, 6, 1.2, .1, 6, 5, 8.6, -1); add(sky, 5, .1, 5, 4, -9.6, 4, 2); add(warm, 5, .1, 3, 3, 9.6, 3, 3); add(0xffffff, 2.5, 6, 2, .1, 0, 5, 9.7);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, LITE ? 0 : .03).texture; p.dispose(); return env0 = t;
}
export function sun(scene, color, k, pos, target, size, map = 1536) {
  const l = new THREE.DirectionalLight(color, k); l.position.set(...pos); l.target.position.set(...target); l.castShadow = true; l.shadow.mapSize.set(map, map);
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: .1, far: V(...pos).distanceTo(V(...target)) + size * 3 }); l.shadow.bias = -.0004; l.shadow.normalBias = size * .004; l.shadow.radius = 4;
  scene.add(l, l.target); return l;
}
