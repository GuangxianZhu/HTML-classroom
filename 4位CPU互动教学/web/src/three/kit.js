// 三维零件库：电路板、芯片、拨动开关、发光二极管、数码管、弹珠、滑道……
// 坐标沿用平面图：平面图的 (x, y) 除以 10 就是这里的 (X, Z)，Y 朝上，电路板上表面是 Y = 0。
// 会变的件都给一个 set(…)，只在值变了才重画贴图。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export { THREE };
export const U = 0.1;
export const HUE = { on: '#ff7a1a', op: '#ff6b6b', D: '#4dabf7', A: '#51cf66', B: '#b197fc', ink: '#f1f5f2', dim: '#8fa39a', ok: '#51cf66' };
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';
const MONO = 'ui-monospace,Consolas,Menlo,"DejaVu Sans Mono",monospace';

export const std = (color, roughness = 0.6, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
export const mesh = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m; };
export const box = (w, h, d, r = 0.1) => (r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d));
export const cyl = (r, h, n = 28, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
export const group = (...c) => { const g = new THREE.Group(); if (c.length) g.add(...c); return g; };

// ─── 写字 ───
export function txt(g, s, x, y, size = 14, { f = HUE.ink, a = 'center', b = 0, m = 0 } = {}) {
  g.font = `${b ? 700 : 500} ${size}px ${m ? MONO : FONT}`; g.textAlign = a; g.textBaseline = 'middle'; g.fillStyle = f; g.fillText(s, x, y + size * 0.05);
}
export const rr = (g, x, y, w, h, r, fill, stroke, sw = 1.5) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.stroke(); } };
// 一块平放的画布，w × h 按平面图的单位。draw(g, 数据)；set(数据) 变了才重画
export function panel(w, h, draw, { lit = true, res = 3.2 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * res); c.height = Math.round(h * res);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mat = lit ? new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w * U, h * U), mat);
  p.rotation.x = -Math.PI / 2; p.receiveShadow = !lit; p.renderOrder = 1;
  let key;
  p.set = (data) => {
    const k = JSON.stringify(data) ?? ''; if (k === key) return p; key = k;
    const g = c.getContext('2d'); g.setTransform(res, 0, 0, res, 0, 0); g.clearRect(0, 0, w, h); draw(g, data); t.needsUpdate = true; return p;
  };
  p.dim = (d) => { mat.color.setScalar(d ? 0.42 : 1); };
  return p;
}
export const putPanel = (p, x, y, z) => { p.position.set(x, y, z); return p; };

// ─── 电路板 ───
export function pcb(w, h, silk, { feet = true } = {}) {
  const g = group(), W = w * U, D = h * U, mask = std(0x10382c, 0.72, 0);
  g.add(mesh(new RoundedBoxGeometry(W, 0.4, D, 2, 0.19), mask, W / 2, -0.21, D / 2));
  const top = panel(w, h, (c) => {
    // 阻焊层下面淡淡的铺铜格子，加四个角的焊盘
    c.strokeStyle = 'rgba(120,190,160,.10)'; c.lineWidth = 1; for (let i = 14; i < w - 8; i += 12) { c.beginPath(); c.moveTo(i, 8); c.lineTo(i, h - 8); c.stroke(); }
    silk?.(c);
  }, { lit: false, res: 3 }).set(1);
  g.add(putPanel(top, W / 2, 0.004, D / 2)); top.renderOrder = 0;
  if (feet) {
    const brass = std(0xc9a24a, 0.32, 0.9), steel = std(0xc8ccd0, 0.28, 0.9);
    for (const x of [0.75, W - 0.75]) for (const z of [0.75, D - 0.75]) { g.add(mesh(cyl(0.38, 1.1, 6), brass, x, -0.95, z), mesh(cyl(0.42, 0.22, 20), steel, x, 0.1, z)); }
  }
  g.floor = -1.5; return g;
}
// 板上的走线：set('off' | 'past' | 'on')
const TR = {};
const traceMat = (k) => TR[k] ??= { off: std(0x4f7f69, 0.5, 0.35), past: std(0xb9743c, 0.45, 0.3, { emissive: 0x7a3206, emissiveIntensity: 0.6 }), on: std(0xf2620c, 0.45, 0, { emissive: 0xff4a00, emissiveIntensity: 0.55 }), ctl: std(0x44705d, 0.5, 0.3) }[k];
export function trace(pts, { w = 0.42, y = 0.05, arrow = false, dash = 0 } = {}) {
  const parts = [], P = pts.map(([a, b]) => [a * U, b * U]);
  for (let i = 1; i < P.length; i++) {
    const [x0, z0] = P[i - 1], [x1, z1] = P[i], l = Math.hypot(x1 - x0, z1 - z0); if (l < 1e-4) continue;
    const n = dash ? Math.max(1, Math.round(l / dash)) : 1;
    for (let k = 0; k < n; k++) {
      const len = dash ? (l / n) * 0.6 : l + w, u = (k + 0.5) / n, q = new THREE.BoxGeometry(len, 0.12, w);
      q.rotateY(-Math.atan2(z1 - z0, x1 - x0)); q.translate(x0 + (x1 - x0) * u, 0, z0 + (z1 - z0) * u); parts.push(q);
    }
  }
  if (arrow) { const [x1, z1] = P[P.length - 1], [x0, z0] = P[P.length - 2], q = new THREE.CylinderGeometry(0, w * 1.5, w * 2.4, 3); q.rotateZ(-Math.PI / 2); q.scale(1, 0.3, 1); q.rotateY(-Math.atan2(z1 - z0, x1 - x0)); q.translate(x1, 0.02, z1); parts.push(q); }
  const m = mesh(mergeGeometries(parts.map((q) => q.toNonIndexed())), traceMat('off'), 0, y, 0, false);
  m.pts = pts; m.set = (k) => { m.material = traceMat(k === true ? 'on' : k || 'off'); m.position.y = y + (k === 'on' || k === true ? 0.05 : k === 'past' ? 0.025 : 0); return m; };
  return m;
}
export const ring = (x, y, w, h, color = 0xff7a1a) => { const m = trace([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], { w: 0.28, y: 0.07 }); m.material = std(color, 0.4, 0, { emissive: color, emissiveIntensity: 0.35 }); m.visible = false; return m; };

// ─── 元件 ───
const black = () => std(0x1b1d20, 0.5, 0.05), tin = () => std(0xc4c9ce, 0.3, 0.9);
// 双列直插芯片，(x, y) 是中心
export function dip(x, y, w, h, label, { pins = 7, sub = '', high = 0.95, size = 15 } = {}) {
  const g = group(), W = w * U, D = h * U, legs = [];
  g.add(mesh(box(W, high, D, 0.12), black(), 0, 0.28 + high / 2, 0));
  for (let i = 0; i < pins; i++) for (const s of [-1, 1]) { const px = ((i + 0.5) / pins - 0.5) * W * 0.94; const a = new THREE.BoxGeometry(0.2, 0.1, 0.42), b = new THREE.BoxGeometry(0.15, 0.7, 0.09); a.translate(px, 0.62, s * (D / 2 + 0.17)); b.translate(px, 0.32, s * (D / 2 + 0.36)); legs.push(a, b); }
  g.add(mesh(mergeGeometries(legs), tin()));
  const p = panel(w, h, (c, s) => { c.fillStyle = '#0b0c0e'; c.beginPath(); c.arc(0, h / 2, 5, -1.6, 1.6); c.fill(); txt(c, s, w / 2 + 2, sub ? h / 2 - 7 : h / 2, size, { b: 1, f: '#eceff1' }); if (sub) txt(c, sub, w / 2 + 2, h / 2 + 11, 11.5, { f: '#a7b0b6', m: 1 }); });
  g.add(putPanel(p.set(label), 0, 0.29 + high, 0)); g.top = 0.3 + high; g.label = p;
  g.position.set(x * U, 0, y * U); return g;
}
let glowTex;
const glow = (color, size) => {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), l = g.createRadialGradient(32, 32, 2, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,.9)'); l.addColorStop(0.35, 'rgba(255,255,255,.28)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(size); return s;
};
export { glow };
export function led(x, y, color = 0xff3b30, r = 0.75) {
  const mat = std(color, 0.22, 0, { emissive: color, emissiveIntensity: 0, transparent: true, opacity: 0.93 }), g = group();
  const pts = [[0, 0], [r * 1.18, 0], [r * 1.18, r * 0.28], [r, r * 0.3], [r, r * 1.2]]; for (let i = 1; i <= 8; i++) { const t = (i / 8) * Math.PI / 2; pts.push([r * Math.cos(t), r * 1.2 + r * Math.sin(t)]); }
  g.add(mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(a, 0.0001), b)), 28), mat, 0, 0.12, 0));
  const h = glow(color, r * 7); h.position.y = r * 1.5; g.add(h);
  g.set = (v) => { mat.emissiveIntensity = v ? 1.0 : 0; mat.color.set(color).multiplyScalar(v ? 1 : 0.42); h.material.opacity = v ? 0.75 : 0; h.visible = !!v; return g; };
  g.set(0); g.position.set(x * U, 0, y * U); return g;
}
// 拨动开关，前面一块小屏显示 0 / 1。k = 点它等于点平面图里的哪个按钮
export function toggle(ctx, x, y, k, { color = HUE.on, w = 30, num = true } = {}) {
  const g = group(), s = w / 30, lever = group();
  g.add(mesh(box(2.3 * s, 1.1, 2.0 * s, 0.12), std(0x22516e, 0.5), 0, 0.55, 0), mesh(cyl(0.72 * s, 0.34, 6), tin(), 0, 1.24, 0), mesh(cyl(0.5 * s, 0.5, 20), tin(), 0, 1.4, 0));
  lever.add(mesh(cyl(0.17 * s, 1.9 * s + 0.4, 16, 0.3 * s), std(0xdfe3e6, 0.18, 0.95), 0, 0.95 * s + 0.2, 0), mesh(new THREE.SphereGeometry(0.31 * s, 18, 12), std(0xdfe3e6, 0.18, 0.95), 0, 1.9 * s + 0.4, 0));
  lever.position.y = 1.45; g.add(lever);
  const p = num ? panel(w * 0.94, 24, (c, v) => { rr(c, 0.5, 0.5, w * 0.94 - 1, 23, 4, v ? color : '#0c1512', v ? color : '#6d8279', 1.5); txt(c, String(v), w * 0.47, 12, 19, { b: 1, m: 1, f: v ? '#14110d' : '#dfe9e4' }); }) : null;
  if (p) { p.position.set(0, 0.03, 2.5 * s); g.add(p); }
  g.position.set(x * U, 0, y * U);
  ctx.hit(g, k, [Math.max(2.8 * s, w * U * 0.98), 4.4, 5.2 * s], [0, 1.6, 0.7 * s]);
  let old;
  g.set = (v) => { p?.set(v); if (v === old) return g; const to = v ? -0.42 : 0.42; if (old === undefined) lever.rotation.x = to; else ctx.to(lever.rotation, 'x', to, 160); old = v; return g; };
  return g;
}
// 数码管：n 位十进制，null = 不亮
const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011', '1111110', '0101111', '1100101', '0011111', '1101101', '1101100'];
export function drawDigit(g, d, x, y, w, h, on = '#ff4b2b', off = '#2b1512') {
  const t = w * 0.2, s = d === null || d === '' ? '0000000' : SEG[d];
  g.save(); g.translate(x, y); g.transform(1, 0, -0.08, 1, h * 0.08, 0);
  const H = (i, yy) => { g.fillStyle = s[i] === '1' ? on : off; g.beginPath(); g.moveTo(t * 0.6, yy); g.lineTo(t * 1.1, yy - t / 2); g.lineTo(w - t * 1.1, yy - t / 2); g.lineTo(w - t * 0.6, yy); g.lineTo(w - t * 1.1, yy + t / 2); g.lineTo(t * 1.1, yy + t / 2); g.fill(); };
  const V = (i, xx, y0) => { g.fillStyle = s[i] === '1' ? on : off; const l = h / 2 - t / 2; g.beginPath(); g.moveTo(xx, y0 + t * 0.15); g.lineTo(xx + t / 2, y0 + t * 0.6); g.lineTo(xx + t / 2, y0 + l - t * 0.6); g.lineTo(xx, y0 + l - t * 0.15); g.lineTo(xx - t / 2, y0 + l - t * 0.6); g.lineTo(xx - t / 2, y0 + t * 0.6); g.fill(); };
  H(0, t / 2); V(1, t / 2, t / 2); V(2, w - t / 2, t / 2); H(3, h / 2); V(4, t / 2, h / 2); V(5, w - t / 2, h / 2); H(6, h - t / 2);
  g.restore();
}
export const drawNum = (g, v, x, y, w, h, n = 2, on, off, hex) => { const s = v === null || v === undefined || v === '' ? '' : (hex ? v.toString(16) : String(v)); for (let i = 0; i < n; i++) { const ch = s[s.length - n + i]; drawDigit(g, ch === undefined ? null : parseInt(ch, 16), x + (i * w) / n, y, (w / n) * 0.8, h, on, off); } };
export function seg7(x, y, w, h, n = 2, { color = '#ff4b2b', hex = false, high = 0.8 } = {}) {
  const g = group(mesh(box(w * U, high, h * U, 0.08), std(0x15171a, 0.35), 0, high / 2 + 0.05, 0));
  const p = panel(w, h, (c, v) => { rr(c, 2, 2, w - 4, h - 4, 3, '#130a09'); drawNum(c, v, w * 0.14, h * 0.17, w * 0.78, h * 0.66, n, color, '#2b1512', hex); });
  g.add(putPanel(p, 0, high + 0.06, 0)); g.set = (v) => { p.set(v); return g; }; g.position.set(x * U, 0, y * U); return g;
}
// 贴片小件和电解电容，纯装饰
export function bits3(list) {
  const g = group(), a = std(0xb08d62, 0.6), e = tin(), al = std(0xb9bfc5, 0.3, 0.85), dk = std(0x23272b, 0.5);
  for (const [t, x, y, rot] of list) {
    if (t === 'r') { const q = group(mesh(box(0.9, 0.34, 0.55, 0.04), dk, 0, 0.18, 0), mesh(box(0.22, 0.36, 0.57, 0.03), e, -0.42, 0.18, 0), mesh(box(0.22, 0.36, 0.57, 0.03), e, 0.42, 0.18, 0)); q.rotation.y = rot ? Math.PI / 2 : 0; q.position.set(x * U, 0, y * U); g.add(q); }
    if (t === 'c') { const q = group(mesh(box(0.8, 0.5, 0.55, 0.05), a, 0, 0.25, 0), mesh(box(0.2, 0.52, 0.57, 0.03), e, -0.38, 0.25, 0), mesh(box(0.2, 0.52, 0.57, 0.03), e, 0.38, 0.25, 0)); q.rotation.y = rot ? Math.PI / 2 : 0; q.position.set(x * U, 0, y * U); g.add(q); }
    if (t === 'e') g.add(mesh(cyl(0.62, 1.5, 28), al, x * U, 0.8, y * U), mesh(cyl(0.66, 0.2, 28), dk, x * U, 0.1, y * U));
  }
  return g;
}
export function tube(pts, r, mat, n = 60) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.35); const m = mesh(new THREE.TubeGeometry(c, n, r, 10), mat); m.curve = c; return m; }

// 带数字的弹珠，数字始终朝镜头
const capGeo = (r) => new THREE.SphereGeometry(r * 1.012, 20, 14, Math.PI / 2 - 0.72, 1.44, Math.PI / 2 - 0.72, 1.44);
export function ball(ctx, val, color, r = 1.3) {
  const g = group(), face = group(), p = panel(60, 60, (c, v) => { rr(c, 4, 4, 52, 52, 26, '#fff'); txt(c, String(v), 30, 31, String(v).length > 1 ? 32 : 40, { b: 1, f: '#1d2227' }); }, { res: 2.4 });
  g.add(mesh(new THREE.SphereGeometry(r, 32, 22), std(color, 0.22, 0.05)));
  const cap = new THREE.Mesh(capGeo(r), p.material); cap.renderOrder = 2; face.add(cap); g.add(face);
  g.set = (v) => { p.set(v); return g; }; g.set(val); ctx.face(face); g.r = r; return g;
}
// U 形滑道：从 a 到 b
export function chute(a, b, w = 3.2, mat = std(0xd9b88a, 0.6)) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), g = group(mesh(box(w, 0.3, l + 0.2, 0.05), mat, 0, -0.15, 0), mesh(box(0.28, 1.2, l + 0.2, 0.05), mat, -w / 2 + 0.05, 0.35, 0), mesh(box(0.28, 1.2, l + 0.2, 0.05), mat, w / 2 - 0.05, 0.35, 0));
  g.position.copy(A).lerp(B, 0.5); g.lookAt(B); return g;
}
export const glass = (o = 0.2) => std(0xcfe6ef, 0.08, 0, { transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false });
// 立着的小字牌，跟着镜头转
export function sign(s, { size = 26, f = '#1d2b36', bg = 'rgba(255,255,255,.92)', h = 2.1 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `700 ${size * 2}px ${FONT}`; const w = g.measureText(s).width + 36; c.width = w; c.height = size * 3.1;
  rr(g, 1, 1, w - 2, c.height - 2, 14, bg, 'rgba(0,0,0,.18)', 2); txt(g, s, w / 2, c.height / 2, size * 2, { b: 1, f });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); q.scale.set((h * w) / c.height, h, 1); q.renderOrder = 5; return q;
}
