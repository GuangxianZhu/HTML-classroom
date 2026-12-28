// 造型工具：贴图、材质、圆木、绳子、钢筋、重物、发光箭头。各幕共用
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BLOCK, LOAD } from './core.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, u) => a + (b - a) * u;
export const seg = (p, a = 0, b = 1) => { const u = clamp((p - a) / (b - a)); return u * u * (3 - 2 * u); };   // p 从 a 走到 b 时，0 → 1 缓入缓出
export const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

// ---------- 可平铺噪声和贴图 ----------
const lat = new Float32Array(65536); { const r = rng(7); for (let i = 0; i < 65536; i++) lat[i] = r(); }
const noise = (u, v, nx, ny, s = 0) => {
  const x = ((u % 1) + 1) % 1 * nx, y = ((v % 1) + 1) % 1 * ny, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  const L = (p, q) => lat[((p % nx) + (q % ny) * 251 + s * 7919) & 65535];
  return mix(mix(L(i, j), L(i + 1, j), a), mix(L(i, j + 1), L(i + 1, j + 1), a), b);
};
const fbm = (u, v, nx, ny, o = 4, s = 0) => { let r = 0, k = .5, t = 0; for (let i = 0; i < o; i++) { r += k * noise(u, v, nx << i, ny << i, s + i); t += k; k *= .5; } return r / t; };
const ramp = (c, h) => { const x = clamp(h) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x)), f = x - i; return [0, 1, 2].map((k) => mix((c[i] >> (16 - 8 * k)) & 255, (c[i + 1] >> (16 - 8 * k)) & 255, f)); };
function surf(w, h, fn, cols, rep = [1, 1]) {      // fn(u, v) 给高度 0..1，按色带上色，同一份高度当凹凸
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, A = mk(), B = mk(), a = A.getContext('2d'), b = B.getContext('2d'), I = a.createImageData(w, h), J = b.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = fn(x / w, y / h), i = (y * w + x) * 4, c = ramp(cols, q); for (let k = 0; k < 3; k++) { I.data[i + k] = c[k]; J.data[i + k] = clamp(q) * 255; } I.data[i + 3] = J.data[i + 3] = 255; }
  a.putImageData(I, 0, 0); b.putImageData(J, 0, 0);
  const t = [A, B].map((c) => { const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(...rep); x.anisotropy = 4; return x; }); t[0].colorSpace = THREE.SRGBColorSpace;
  return { map: t[0], bumpMap: t[1] };
}
let M; export function mats() {
  if (M) return M;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o });
  const barkH = (u, v) => { const w = fbm(u, v, 4, 3, 3, 9) * .12, r = 1 - Math.abs(noise(u + w, v, 13, 3, 3) * 2 - 1); return clamp(.18 + .62 * Math.pow(1 - r, .6) + .35 * (fbm(u, v, 22, 14, 3, 5) - .5)); };
  const grain = (n) => (u, v) => { const w = fbm(u, v, 3, 2, 2, 4) * .16; return clamp(.5 + .42 * Math.sin((u + w) * Math.PI * 2 * n) * .5 + .7 * (fbm(u, v, 40, 3, 3, 8) - .5)); };
  const conc = (u, v) => { const p = noise(u, v, 46, 46, 17), q = noise(u, v, 90, 90, 21); return clamp(.62 + .5 * (fbm(u, v, 5, 5, 5, 11) - .5) - (p > .93 ? (p - .93) * 7 : 0) - (q > .95 ? .25 : 0)); };
  const rings = (u, v) => { const x = u - .5, y = v - .5, r = Math.hypot(x, y) * 2, a = Math.atan2(y, x); return clamp(.55 + .25 * Math.sin(r * 46 + 1.5 * Math.sin(a * 3)) - (Math.abs(Math.sin(a * 2.5 + 1)) < .025 && r > .2 ? .4 : 0) + (r > .93 ? -.4 : 0)); };
  M = {
    bark: std({ ...surf(256, 512, barkH, [0x3a2a1f, 0x6b5340, 0x9a8168]), bumpScale: 5, roughness: .95 }),
    peeled: std({ ...surf(256, 512, grain(3), [0x8a6238, 0xb98d58, 0xd8b27c]), bumpScale: 1.2, roughness: .75 }),
    end: std({ ...surf(256, 256, rings, [0x7a5530, 0xc79a62, 0xe2bf8c]), bumpScale: 1 }),
    rope: std({ color: 0xcdb083, roughness: .95 }), ropeHot: std({ color: 0xe8b25a, roughness: .9, emissive: 0xff8a1a, emissiveIntensity: .35 }),
    earth: std({ ...surf(512, 512, (u, v) => clamp(.5 + 1.1 * (fbm(u, v, 6, 6, 6, 2) - .5)), [0x55432f, 0x7f6a4c, 0xa08a66], [30, 30]), bumpScale: 4, roughness: 1 }),
    site: std({ ...surf(512, 512, (u, v) => clamp(.5 + .9 * (fbm(u, v, 8, 8, 6, 6) - .5)), [0x6f6a60, 0x958f83, 0xb3ada0], [30, 30]), bumpScale: 3, roughness: 1 }),
    soil: std({ color: 0x5b4632, roughness: 1 }), hole: new THREE.MeshBasicMaterial({ color: 0x1b130c }), grass: std({ color: 0x6f8242, side: THREE.DoubleSide }), stone: std({ color: 0x8d8a82, flatShading: true }),
    conc: std({ ...surf(512, 512, conc, [0x55534f, 0x8f8c86, 0xc2bfb8]), bumpScale: 1.4, roughness: .9 }), concWet: std({ color: 0x6d6f6f, roughness: .35 }),
    rebar: std({ ...surf(32, 64, (u, v) => clamp(.45 + (Math.abs(((v * 4 + u * 2) % 1) - .5) < .17 ? .5 : 0)), [0x4a3b33, 0x7c5a46, 0xa78c78]), bumpScale: 3, metalness: .55, roughness: .55 }),
    tie: std({ color: 0x7a6a60, metalness: .6, roughness: .5 }), wire: std({ color: 0xd98d4a, metalness: .5, roughness: .4, emissive: 0x7a3a08, emissiveIntensity: .35 }),
    ply: std({ ...surf(256, 256, grain(2), [0x9a6a3c, 0xc4935a, 0xdcb27a]), bumpScale: .5, roughness: .6 }), timber: std({ color: 0xc9a06a, roughness: .8 }),
    steel: std({ color: 0x9aa2a8, metalness: .8, roughness: .38 }), blue: std({ color: 0x2c5f94, metalness: .3, roughness: .5 }), iron: std({ color: 0x39424a, metalness: .65, roughness: .5 }), strap: std({ color: 0xc9572b, roughness: .7 }), rubber: std({ color: 0x1c1d1f, roughness: .7 }),
    crack: new THREE.MeshBasicMaterial({ color: 0x120d0a, side: THREE.DoubleSide }),
  };
  return M;
}

// ---------- 几何 ----------
export const mesh = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p?.add(o); return o; };
export const box = (p, w, h, d, m, x, y, z, r = .004) => mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const cyl = (p, r, h, m, x, y, z, ax = 'y', n = 24) => { const g = new THREE.CylinderGeometry(r, r, h, n); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return mesh(p, g, m, x, y, z); };
// 沿一串点拉管子。rf(弧长, 角度) 给半径；closed 首尾相接；uv：u 绕一圈，v 是弧长（米）
export function tube(pts, n, rf, { closed = false, uvScale = 1, caps = false } = {}) {
  const N = pts.length, pos = [], uv = [], idx = [], t = V(), T = V(), q = new THREE.Quaternion(), a = V(), b = V(), o = V(); let s = 0;
  const tan = (i, out) => out.subVectors(pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)], pts[closed ? (i - 1 + N) % N : Math.max(0, i - 1)]).normalize();
  tan(0, T); a.set(Math.abs(T.y) > .8 ? 1 : 0, Math.abs(T.y) > .8 ? 0 : 1, 0).cross(T).normalize();
  const row = (P, s) => { b.crossVectors(T, a); for (let j = 0; j <= n; j++) { const th = j / n * Math.PI * 2, r = rf(s, j === n ? 0 : th); o.copy(P).addScaledVector(a, Math.cos(th) * r).addScaledVector(b, Math.sin(th) * r); pos.push(o.x, o.y, o.z); uv.push(j / n, s * uvScale); } };
  for (let i = 0; i < N; i++) { if (i) { s += pts[i].distanceTo(pts[i - 1]); tan(i, t); q.setFromUnitVectors(T, t); a.applyQuaternion(q); T.copy(t); a.addScaledVector(T, -a.dot(T)).normalize(); } row(pts[i], s); }
  const w = n + 1; for (let i = 0; i < N - 1; i++) for (let j = 0; j < n; j++) { const k = i * w + j; idx.push(k, k + 1, k + w, k + w, k + 1, k + w + 1); }
  if (closed) for (let j = 0; j < n; j++) { const k = (N - 1) * w + j; idx.push(k, k + 1, j, j, k + 1, j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let i = 0; i < N; i++) { const p = i * w, e = p + n; o.set(nn.getX(p) + nn.getX(e), nn.getY(p) + nn.getY(e), nn.getZ(p) + nn.getZ(e)).normalize(); nn.setXYZ(p, o.x, o.y, o.z); nn.setXYZ(e, o.x, o.y, o.z); }
  g.userData.len = s; g.userData.per = n * 6;
  if (caps) { const cs = [0, N - 1].map((i) => { const c = new THREE.BufferGeometry(), P = [pts[i].x, pts[i].y, pts[i].z], U = [.5, .5], I = []; for (let j = 0; j <= n; j++) { const k = (i * w + j) * 3, th = j / n * Math.PI * 2; P.push(pos[k], pos[k + 1], pos[k + 2]); U.push(.5 + .5 * Math.cos(th), .5 + .5 * Math.sin(th)); if (j < n) i ? I.push(0, j + 1, j + 2) : I.push(0, j + 2, j + 1); } c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); c.setIndex(I); c.computeVertexNormals(); return c; }); return [g, mergeGeometries(cs)]; }
  return g;
}
// 圆木：带一点粗细起伏和弯曲
export function log(p, pts, r, m, { n = 28, seed = 1, step = .04, wob = .035 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = c.getLength(), k = Math.ceil(L / step), P = c.getSpacedPoints(k);
  const rf = typeof r === 'function' ? r : () => r, [g, e] = tube(P, n, (s, th) => rf(s / L) * (1 + wob * (noise(th / 6.2832, s * .23, 5, 7, seed) - .5) * 2 * (rf(s / L) > .02 ? 1 : 0)), { uvScale: .9, caps: true });
  const o = new THREE.Group(); mesh(o, g, m); mesh(o, e, mats().end); p?.add(o); return o;
}
// 三股拧成的绳
export const ropeGeo = (pts, r) => tube(pts, 9, (s, th) => r * (.92 + .2 * Math.cos(3 * th - s * 95)));
// 等距重采样 + 抹平拐角
export function resample(pts, step, smooth = 3) {
  const out = [pts[0].clone()]; let left = step; const map = [0];
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = a.distanceTo(b); let u = left; while (u <= L) { out.push(a.clone().lerp(b, u / L)); u += step; } left = u - L; map[i] = out.length - 1; }
  for (let k = 0; k < smooth; k++) { const c = out.map((v) => v.clone()); for (let i = 1; i < out.length - 1; i++) out[i].copy(c[i]).multiplyScalar(2).add(c[i - 1]).add(c[i + 1]).multiplyScalar(.25); }
  return { pts: out, map };
}
// 方形绑扎的走线。局部坐标：X 沿梁、Y 沿柱、Z 从柱指向梁，接触点是原点。w = 1 跟梁走，0 跟柱走
export function lashing({ rp, rb, rr, turns, frap, slack = 0, endOn = 1 }) {
  const P = [], put = (x, y, z, w) => P.push({ x, y, z, w }), Rb = rb + rr + slack, Rp = rp + rr + slack, d = rr * 2.15, K = 14, mark = {}, pin = frap ? clamp(1 - slack / .02) : 0, EX = .42 * pin;
  const nip = (sx, sy, k) => { if (pin > 0) put(sx * mix(Rp + k * d * .5, rp * .6 + (k % 2) * d, pin), sy * mix(Rb + k * d * .5, rb * .68 + (k >> 1) * d, pin), 0, .5); };   // 勒紧时四束绳子在夹缝里被收到一起
  const n = turns, y0 = -(Rb + n * d + rr * 3.2), post = (y, a, b, R = Rp, k = K, y2 = y) => { for (let i = 0; i <= k; i++) { const f = mix(a, b, i / k); put(-R * Math.cos(f), mix(y, y2, i / k), -rp - R * Math.sin(f), 0); } };
  // 起头：柱上打一个双套结（两圈，中间一道斜压过去）
  const R0 = rp + rr, h = rr * 1.1, PI = Math.PI;
  put(-R0 - .05, y0 - .07, -rp + .02, 0); put(-R0 - .012, y0 - .02, -rp + .01, 0); post(y0 - h, 0, PI * 1.35, R0, 18); post(y0 - h, PI * 1.4, PI * 1.9, R0 + rr * 1.9, 10, y0 + h); post(y0 + h, PI * 2, PI * 4 - .5, R0, 26); mark.start = P.length - 1;
  const arc = (x, y0, y1) => { for (let i = 0; i <= K; i++) { const a = mix(-EX, Math.PI + EX, i / K), c = y0 < y1 ? -Math.cos(a) : Math.cos(a); put(x, Rb * c, rb + Rb * Math.sin(a), 1); } };
  for (let k = 0; k < n; k++) {
    const o = k * d; nip(-1, -1, k); arc(-Rp - o, 0, 1); nip(-1, 1, k); post(Rb + o, -EX, PI + EX); nip(1, 1, k); arc(Rp + o, 1, 0); nip(1, -1, k); post(-Rb - o, PI + EX, -EX);
  }
  mark.wrap = P.length - 1;
  const ax0 = mix(Rp + (n - 1) * d, rp * .6 + d, pin) + rr * 2.1, ay0 = mix(Rb + (n - 1) * d, rb * .68 + d, pin) + rr * 2.1, sg = (v) => Math.sign(v) * Math.pow(Math.abs(v), .45);
  const ring = (f, k) => put((ax0 + k * d) * sg(Math.cos(f)), (ay0 + k * d) * sg(Math.sin(f)), -Math.cos(2 * f) * rr * 1.1, .5);   // 勒紧圈：横在梁和柱的夹缝里，梁后面过、柱前面过
  const fN = frap * 48 + 12; for (let i = 0; i <= fN && frap; i++) ring(PI * 1.25 + i / 48 * PI * 2, Math.min(frap - 1, i / 48)); mark.frap = P.length - 1;
  const xe = Rp + n * d + rr * 2.6, beam = (x, a, b, R, k, x2 = x) => { for (let i = 0; i <= k; i++) { const f = mix(a, b, i / k); put(mix(x, x2, i / k), -R * Math.cos(f), rb + R * Math.sin(f), 1); } }, B0 = rb + rr;
  if (!frap) post(-Rb - n * d, PI * 2, PI * 1.15, Rp, 14, -Rb - n * d * .6);
  beam(xe - h, 0, PI * 1.35, B0, 18); beam(xe - h, PI * 1.4, PI * 1.9, B0 + rr * 1.9, 10, xe + h); beam(xe + h, PI * 2, PI * 3.9, B0, 26); put(xe + h * 2, -B0 - .03, rb - .01, 1); put(xe + h * 2.4, -B0 - .13, rb, 1);
  mark.end = P.length - 1; return { P, mark };
}
// 钢筋：给折线，拐角倒圆
export function bar(pts, r, bend = .03, n = 8, closed = false) {
  const out = [], N = pts.length; for (let i = 0; i < N; i++) {
    if (!closed && (i === 0 || i === N - 1)) { out.push(pts[i]); continue; }
    const a = pts[(i - 1 + N) % N], b = pts[i], c = pts[(i + 1) % N], k = Math.min(bend, a.distanceTo(b) / 2.1, c.distanceTo(b) / 2.1), p = b.clone().lerp(a, k / a.distanceTo(b)), q = b.clone().lerp(c, k / c.distanceTo(b));
    for (let j = 0; j <= 5; j++) { const u = j / 5; out.push(p.clone().multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(q, u * u)); }
  }
  return tube(out, n, () => r, { uvScale: 14, closed });
}
export const inst = (p, g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; p.add(o); return o; };
const sprite = (text, w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h, text); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// 五幕共用的重物：原点在梁顶面。rb > 0 时下面垫马鞍形木块、加绑带
export function weight(p, rb = 0, strap = null) {   // strap = [梁高, 梁宽]：绑带绕过方梁

  const m = mats(), g = new THREE.Group(), { w, h, d } = BLOCK, y0 = .05; p.add(g);
  if (rb) {
    const s = new THREE.Shape(), a = Math.asin(.055 / rb); s.moveTo(-.11, y0); s.lineTo(-.11, -.02); s.lineTo(-.055, rb * Math.cos(a) - rb); s.absarc(0, -rb, rb + .001, Math.PI / 2 + a, Math.PI / 2 - a, true); s.lineTo(.11, -.02); s.lineTo(.11, y0);
    for (const x of [-.13, .13]) { const e = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false, curveSegments: 20 }); e.rotateY(Math.PI / 2); mesh(g, e, m.timber, x - .035, 0, 0); }
    for (const x of [-.06, .06]) { const q = [[-d / 2 - .004, y0 + h + .004], [d / 2 + .004, y0 + h + .004], [d / 2 + .004, y0], [.06, -rb * 1.6], [0, -2 * rb - .005], [-.06, -rb * 1.6], [-d / 2 - .004, y0]].map(([z, y]) => V(x, y, z)); mesh(g, bar(q, .006, .02, 6, true), m.strap); }
  } else for (const x of [-.13, .13]) box(g, .07, y0, .2, m.timber, x, y0 / 2, 0);
  const belt = new THREE.Group(); g.add(belt); if (strap) { const [H, W] = strap, e = .005; for (const x of [-.06, .06]) mesh(belt, bar([[-d / 2 - e, y0 + h + e], [d / 2 + e, y0 + h + e], [d / 2 + e, y0], [W / 2 + e, -.01], [W / 2 + e, -H - e], [-W / 2 - e, -H - e], [-W / 2 - e, -.01], [-d / 2 - e, y0]].map(([z, y]) => V(x, y, z)), .006, .02, 6, true), m.strap); }
  box(g, w, h, d, m.iron, 0, y0 + h / 2, 0, .012);
  const t = sprite(LOAD + ' kg', 512, 256, (c, W, H, s) => { c.fillStyle = '#39424a'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2efe6'; c.font = '800 150px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, W / 2, H / 2 + 8, W - 40); }), pl = new THREE.MeshStandardMaterial({ map: t, metalness: .3, roughness: .6 });
  for (const s of [1, -1]) { const o = mesh(g, new THREE.PlaneGeometry(.32, .16), pl, 0, y0 + h / 2, s * (d / 2 + .001)); if (s < 0) o.rotation.y = Math.PI; o.castShadow = false; }
  const ring = mesh(g, new THREE.TorusGeometry(.04, .009, 10, 24), m.steel, 0, y0 + h + .035, 0), sling = new THREE.Group(); g.add(sling); cyl(sling, .008, 4, m.steel, 0, y0 + h + 2.08, 0); const hk = mesh(sling, new THREE.TorusGeometry(.03, .009, 8, 20, 4.6), m.steel, 0, y0 + h + .09, 0); hk.rotation.y = Math.PI / 2;
  // u 0 → 1：吊下来、放稳、钩子升走
  g.userData.drop = (u) => { g.visible = u > 0; const e = seg(u, 0, .72); g.userData.lift = (1 - e) * 1.5; sling.visible = u < 1; belt.visible = u > .76; sling.position.y = seg(u, .8, 1) * 3; ring.visible = true; };
  return g;
}
// 发光箭头：沿折线流动。show = 露出多少（0..1），time 是真实秒数
export class Flow {
  constructor(p, paths, gap = .24, size = 1) {
    const a = new THREE.ConeGeometry(.042 * size, .09 * size, 14), b = new THREE.CylinderGeometry(.017 * size, .017 * size, .08 * size, 10); a.translate(0, .045 * size, 0); b.translate(0, -.035 * size, 0);
    const g = mergeGeometries([a, b]), L = paths.map((q) => { const c = new THREE.CurvePath(); for (let i = 1; i < q.length; i++) c.add(new THREE.LineCurve3(q[i - 1], q[i])); return { c, L: c.getLength() }; });
    this.L = L; this.gap = gap; this.n = L.map((l) => Math.ceil(l.L / gap)); const N = this.n.reduce((x, y) => x + y, 0); this.g = new THREE.Group(); p.add(this.g);
    const mk = (o, k) => { const i = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthTest: false, depthWrite: false, fog: false, ...o }), N); i.renderOrder = k; i.frustumCulled = false; this.g.add(i); return i; };
    this.a = [mk({ color: 0xff7a00, opacity: .38, blending: THREE.AdditiveBlending }, 20), mk({ color: 0xffc63a }, 21)]; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.g.visible = false;
  }
  set(show, time) {
    this.g.visible = show > .001; if (!this.g.visible) return; let k = 0; const up = V(0, 1, 0);
    this.L.forEach((l, j) => { for (let i = 0; i < this.n[j]; i++, k++) { const s = (i * this.gap + time * .32) % (this.n[j] * this.gap), u = s / l.L, on = u < 1 && u < show * 1.001, e = on ? Math.min(1, s / .08, (l.L - s) / .05) : 0; const P = l.c.getPointAt(clamp(u)), T = l.c.getTangentAt(clamp(u)); this.q.setFromUnitVectors(up, T); this.a.forEach((o, w) => o.setMatrixAt(k, this.m.compose(P, this.q, V(1, 1, 1).multiplyScalar(Math.max(1e-4, e) * (w ? 1 : 1.55))))); } });
    this.a.forEach((o) => o.instanceMatrix.needsUpdate = true);
  }
}
// 一幕的场景底子：天、地、光
export function world(kind, lite) {
  const m = mats(), s = new THREE.Scene(), sky = kind === 'field' ? 0xcfdde2 : 0xd3d9dc; s.background = new THREE.Color(sky); s.fog = new THREE.Fog(sky, 8, 22); s.environmentIntensity = .55;
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.7); sun.position.set(-3, 5.5, 4.2); sun.target.position.set(0, .9, 0); sun.castShadow = !lite; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -2.4, near: .5, far: 14 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .006; s.add(sun, sun.target, new THREE.HemisphereLight(0xe6f0f5, 0x7a6a52, .65));
  const fl = mesh(s, new THREE.CircleGeometry(26, 48), kind === 'field' ? m.earth : m.site); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
  const r = rng(kind === 'field' ? 5 : 9), q = new THREE.Matrix4(), e = new THREE.Euler(), Q = new THREE.Quaternion();
  const st = inst(s, new THREE.IcosahedronGeometry(.05, 0), m.stone, 60); for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 1.2 + r() * 6, k = .25 + r() * .8; st.setMatrixAt(i, q.compose(V(Math.cos(a) * d * 1.3, .004, Math.sin(a) * d - .4), Q.setFromEuler(e.set(r() * 3, r() * 3, 0)), V(k, k * .6, k))); }
  if (kind === 'field') {
    const b = []; for (let i = 0; i < 9; i++) { const g = new THREE.BufferGeometry(), a = i * .7, h = .07 + (i % 4) * .025, l = .02 + (i % 3) * .015, c = Math.cos(a), n = Math.sin(a); g.setAttribute('position', new THREE.Float32BufferAttribute([-n * .004, 0, c * .004, n * .004, 0, -c * .004, c * l, h, n * l], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); b.push(g); }
    const gr = inst(s, mergeGeometries(b), m.grass, 700); gr.castShadow = false; for (let i = 0; i < 700; i++) { const a = r() * 6.28, d = 1.5 + Math.sqrt(r()) * 7.5, k = .6 + r() * 1.1; gr.setMatrixAt(i, q.compose(V(Math.cos(a) * d * 1.2, 0, Math.sin(a) * d - .6), Q.setFromEuler(e.set(0, r() * 6, 0)), V(k, k, k))); }
  }
  return s;
}
// 摆实例的小工具；圆环形的箭头；把若干几何体并成一个
export const placer = () => { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); return (o, i, x, y, z, rx = 0, ry = 0, rz = 0, k = 1) => o.setMatrixAt(i, M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(k, k, k))); };
export const bx = (w, h, d, x, y, z, s = 1) => { const g = new THREE.BoxGeometry(w, h, d, s, 1, 1); g.translate(x, y, z); return g; };
export const cy = (r, h, x, y, z, ax = 'y', n = 20) => { const g = new THREE.CylinderGeometry(r, r, h, n); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
export const join = (a) => mergeGeometries(a.map((g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); o.clearGroups(); return o; }));
export const arrowGeo = (l = .16, r = .012) => { const a = new THREE.ConeGeometry(r * 2.6, l * .4, 16), b = new THREE.CylinderGeometry(r, r, l * .6, 12); a.translate(0, -l * .2, 0); b.translate(0, -l * .7, 0); return join([a, b]); };   // 尖端在原点，指向 +y
export const over = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
