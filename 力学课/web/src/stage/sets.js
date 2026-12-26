// 舞台的另外四个场景：高台（平抛）、弯道（拐弯）、地球（卫星）、撞车间（气囊）。直路在 view3.js 里。
// 每个场景：g = 一组东西；update(view) 照清单摆；cam(view, 宽高比) 说镜头放哪；sun = 影子照多大一片。
import * as THREE from 'three';
import { CABIN, EARTH } from '../world/params.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = (o) => new THREE.MeshStandardMaterial(o), UP = V(0, 1, 0);
const FOV = 30, TAN = Math.tan(FOV * Math.PI / 360);
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const grain = (r, g0, b, amp, n = 256) => canvasTex(n, n, (g) => { const im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const k = (rnd() - .5) * amp + (rnd() < .05 ? amp * .5 : 0); im.data[i * 4] = r + k; im.data[i * 4 + 1] = g0 + k; im.data[i * 4 + 2] = b + k; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
const rep = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
const mesh = (geo, m, p, o = {}) => { const k = new THREE.Mesh(geo, m); if (p) k.position.set(...p); k.castShadow = o.cast ?? true; k.receiveShadow = true; return k; };
const signTex = (s, bg, c, w = 256, h = 96) => canvasTex(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = c; g.font = `700 ${h * .62}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2); });
/** 把一框东西放进画面：中心 c，至少看得见 w 宽、h 高 */
const fit = (c, w, h, yaw, el, asp) => { const d = Math.max(h / 2 / TAN, w / 2 / TAN / asp); return { eye: V(c[0] + Math.sin(yaw) * Math.cos(el) * d, c[1] + Math.sin(el) * d, c[2] + Math.cos(yaw) * Math.cos(el) * d), look: V(...c), d }; };
/** 一条贴着面的带子，点数可以每帧变。n = 面朝哪 */
export class Ribbon {
  constructor(color, w, n = UP, op = 1, max = 900) { this.max = max; this.w = w; this.n = n; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(max * 6).map((_, i) => n.getComponent(i % 3)), 3)); const ix = []; for (let i = 0; i < max - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: op < 1, opacity: op, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false })); this.m.frustumCulled = false; }
  set(pts, w = this.w) {
    const p = this.geo.attributes.position, st = Math.ceil(pts.length / this.max) || 1, q = st > 1 ? pts.filter((_, i) => i % st === 0 || i === pts.length - 1).slice(0, this.max) : pts, d = V(0, 0, 0); this.m.visible = q.length > 1; if (!this.m.visible) return;
    q.forEach((a, i) => { const b = q[Math.min(i + 1, q.length - 1)], c = q[Math.max(i - 1, 0)]; d.set(b[0] - c[0], b[1] - c[1], b[2] - c[2]).cross(this.n); const l = d.length() || 1; d.multiplyScalar(w / 2 / l); p.setXYZ(i * 2, a[0] + d.x, a[1] + d.y, a[2] + d.z); p.setXYZ(i * 2 + 1, a[0] - d.x, a[1] - d.y, a[2] - d.z); });
    p.needsUpdate = true; this.geo.setDrawRange(0, (q.length - 1) * 6);
  }
}
const trees = (list) => {
  const g = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), T = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .24, 2.4, 7), M({ color: 0x5d4a38, roughness: 1 }), list.length), n = 5, C = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, matchMedia('(pointer:coarse)').matches ? 1 : 2), M({ roughness: 1, envMapIntensity: .5 }), list.length * n);
  list.forEach(([x, z, k], i) => { T.setMatrixAt(i, m4.compose(V(x, 1.2 * k, z), q, V(k, k, k))); for (let j = 0; j < n; j++) { const a = rnd() * 6.3, d = j ? 1 : 0; C.setMatrixAt(i * n + j, m4.compose(V(x + Math.cos(a) * d * k, (3.1 + rnd() * 1.5) * k, z + Math.sin(a) * d * k), q, V(k * (1 + rnd() * .5), k * (.9 + rnd() * .4), k * (1 + rnd() * .5)))); C.setColorAt(i * n + j, new THREE.Color(['#4f7436', '#5b8140', '#486b32', '#668b48'][j % 4])); } });
  for (const o of [T, C]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); } return g;
};

// ================================================================ 高台：45 米高的石崖；也可以收起石崖，只留空地和无人机
const BALL = 1.25;
export class Cliff {
  constructor() {
    const g = this.g = new THREE.Group(); this.bg = 'sky'; this.fog = [160, 900];
    g.add(mesh(new THREE.PlaneGeometry(1200, 900).rotateX(-Math.PI / 2), M({ map: rep(grain(196, 200, 186, 70), 160, 120), color: 0x7f9458, roughness: 1 }), [0, -.05, 0], { cast: false }));
    g.add(mesh(new THREE.PlaneGeometry(170, 9).rotateX(-Math.PI / 2), M({ map: rep(grain(214, 208, 196, 40), 60, 3), color: 0xcfc6b4, roughness: 1 }), [62, 0, 0], { cast: false }));
    const rock = rep(canvasTex(512, 512, (c) => { c.fillStyle = '#a3978a'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${70 + rnd() * 90 | 0},${62 + rnd() * 80 | 0},${54 + rnd() * 70 | 0},.28)`; c.fillRect(0, i * 20 + rnd() * 8, 512, 4 + rnd() * 14); } for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < .5 ? 'rgba(40,34,28,.16)' : 'rgba(255,248,235,.13)'; c.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 26, 1 + rnd() * 4); } }), 1, 1);
    const cl = this.cliff = new THREE.Group(), geo = new THREE.BoxGeometry(46, 45, 30, 30, 34, 22), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(y) < 22.4) { const n = Math.sin(y * .9 + z * .5) * .5 + Math.sin(y * 2.3 - z * 1.7) * .35 + Math.sin(z * 1.1 + y * .3) * .5; if (x > 22.9) p.setX(i, x - .7 + n * .45 * (Math.abs(z) < 5 ? .25 : 1)); if (z > 14.9) p.setZ(i, z + n * .8); } }
    geo.computeVertexNormals(); const body = mesh(geo, M({ map: rock, roughness: .96, color: 0xd8cbb8 }), [-23, 22.5, 0]); cl.add(body, mesh(new THREE.BoxGeometry(46.6, .8, 30.6), M({ map: rep(grain(190, 200, 170, 60), 12, 8), color: 0x86a05c, roughness: 1 }), [-23, 45, 0])); cl.add(mesh(new THREE.BoxGeometry(7, .5, 7), M({ color: 0xb8b3a8, roughness: .8 }), [-3.4, 45.4, 0])); g.add(cl);
    for (let y = 0; y <= 45; y += 5) { const big = y % 10 === 0; cl.add(mesh(new THREE.BoxGeometry(.3, .22, big ? 2.4 : 1.2), M({ color: 0xf4f1e8, roughness: .7 }), [.12, 45 - y, 8], { cast: false })); if (big) { const s = mesh(new THREE.PlaneGeometry(5.4, 2).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: signTex(`${y} 米`, null, '#fff'), transparent: true }), [.3, 45 - y - (y ? 0 : 1.4), 11.6], { cast: false }); cl.add(s); } }
    for (let x = 0; x <= 120; x += 5) { const big = x % 10 === 0; g.add(mesh(new THREE.BoxGeometry(.25, .06, big ? 9 : 2.4), M({ color: big ? 0xffffff : 0xe8dfca }), [x, .02, big ? 0 : 3.2], { cast: false })); if (big) g.add(mesh(new THREE.PlaneGeometry(6.4, 2.4).rotateX(-Math.PI / 3), new THREE.MeshBasicMaterial({ map: signTex(`${x}`, null, '#26323b'), transparent: true }), [x, 1.05, 6.4], { cast: false })); }
    const ts = []; for (let i = 0; i < 70; i++) ts.push([-10 + rnd() * 190, -26 - rnd() * 90, 1.6 + rnd() * 1.2]); g.add(trees(ts));
    this.balls = []; this.ghost = []; const sh = new THREE.MeshBasicMaterial({ color: 0x15100a, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.shG = mesh(new THREE.CircleGeometry(BALL * 1.15, 28).rotateX(-Math.PI / 2), sh, null, { cast: false }); this.shW = mesh(new THREE.CircleGeometry(BALL * 1.15, 28).rotateY(Math.PI / 2), sh, null, { cast: false }); g.add(this.shG, this.shW);
    const ray = () => { const l = mesh(new THREE.CylinderGeometry(.1, .1, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: .8, toneMapped: false }), null, { cast: false }); g.add(l); return l; }; this.rayG = ray(); this.rayW = ray();
    // 无人机和包裹
    const d = this.drone = new THREE.Group(), dk = M({ color: 0x2b3137, roughness: .5, metalness: .3 }), lt = M({ color: 0xe7eaec, roughness: .4 }); d.add(mesh(new THREE.BoxGeometry(2.4, .7, 1.7), lt), mesh(new THREE.SphereGeometry(.4, 18, 12), dk, [1.1, -.35, 0])); this.rot = [];
    for (const a of [1, -1]) for (const b of [1, -1]) { const arm = mesh(new THREE.CylinderGeometry(.12, .14, 2.6, 8).rotateZ(Math.PI / 2), dk, [a * 1.5, .1, b * 1.5]); arm.rotation.y = -a * b * Math.PI / 4; const r = mesh(new THREE.BoxGeometry(2.6, .04, .22), dk, [a * 2.3, .72, b * 2.3]); d.add(arm, mesh(new THREE.CylinderGeometry(.26, .26, .6, 12), dk, [a * 2.3, .4, b * 2.3]), r, mesh(new THREE.CylinderGeometry(1.35, 1.35, .02, 28), new THREE.MeshBasicMaterial({ color: 0x9aa4ab, transparent: true, opacity: .25 }), [a * 2.3, .74, b * 2.3], { cast: false })); this.rot.push(r); }
    this.box = new THREE.Group(); this.box.add(mesh(new THREE.BoxGeometry(2, 1.6, 1.8), M({ color: 0xb98a55, roughness: .9 })), mesh(new THREE.BoxGeometry(2.04, 1.64, .34), M({ color: 0xe8d9b5, roughness: .6 }))); g.add(d, this.box); d.scale.setScalar(1.7); this.box.scale.setScalar(1.35);
    this.tgt = mesh(new THREE.CircleGeometry(3.4, 48).rotateX(-Math.PI / 2), M({ map: canvasTex(256, 256, (c) => ['#c8281c', '#f6f2e8', '#c8281c', '#f6f2e8', '#c8281c'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(128, 128, 128 - i * 26, 0, 7); c.fill(); })), roughness: .8, polygonOffset: true, polygonOffsetFactor: -4 }), null, { cast: false }); g.add(this.tgt);
    const f = this.flag = new THREE.Group(), o = new THREE.MeshBasicMaterial({ color: 0xf28a12, toneMapped: false }); f.add(mesh(new THREE.CylinderGeometry(.13, .13, 45, 8), new THREE.MeshBasicMaterial({ color: 0xf28a12, transparent: true, opacity: .55, toneMapped: false }), [0, 22.5, 0], { cast: false }), mesh(new THREE.CylinderGeometry(1.5, 1.5, .3, 28), o, [0, .2, 0], { cast: false }), mesh(new THREE.ConeGeometry(1.4, 2.6, 20).rotateX(Math.PI), o, [0, 50.4, 0], { cast: false })); g.add(f);
    this.sun = { c: [40, 15, 0], s: 75, far: 260, dir: [50, 90, 70] };
  }
  /** view = { balls: [{ x, y, z, c, lamp }], ghosts: [{ x, y, z, c }], drone: { x, y }, box: { x, y }, target: 米, flag: 米, open: 没有石崖 } */
  update(v) {
    this.cliff.visible = !v.open; const put = (pool, list, op) => { (list || []).forEach((b, i) => { let m = pool[i]; if (!m) { m = pool[i] = mesh(new THREE.SphereGeometry(op < 1 ? BALL * .72 : BALL, 26, 18), M({ roughness: .35, transparent: op < 1, opacity: op }), null, { cast: op === 1 }); this.g.add(m); } m.visible = true; m.material.color.set(b.c); m.position.set(b.x, b.y + BALL, b.z || 0); }); for (let i = (list || []).length; i < pool.length; i++) pool[i].visible = false; };
    put(this.balls, v.balls, 1); put(this.ghost, v.ghosts, .5);
    const L = (v.balls || []).find((b) => b.lamp), on = !!L; this.shG.visible = this.shW.visible = this.rayG.visible = this.rayW.visible = on;
    if (on) { const y = L.y + BALL, z = L.z || 0; this.shG.position.set(L.x, .08, z); this.shW.position.set(.35, y, z); this.rayG.scale.y = Math.max(.01, L.y); this.rayG.position.set(L.x, L.y / 2, z); const w = Math.max(.01, L.x - BALL - .3); this.rayW.rotation.z = Math.PI / 2; this.rayW.scale.y = w; this.rayW.position.set(.3 + w / 2, y, z); }
    this.drone.visible = !!v.drone; if (v.drone) { this.drone.position.set(v.drone.x, v.drone.y + 3.6, 0); this.drone.rotation.z = -.12; this.rot.forEach((r, i) => { r.rotation.y = v.drone.x * 2.2 * (i % 2 ? 1 : -1); }); }
    this.box.visible = !!v.box; if (v.box) { this.box.position.set(v.box.x, v.box.y + 1.1, 0); } this.tgt.visible = v.target != null; if (v.target != null) this.tgt.position.set(v.target, .07, 0); this.flag.visible = v.flag != null; if (v.flag != null) this.flag.position.x = v.flag;
  }
  cam(v, asp) { const c = v.cam; return fit(c.c || [22, 23, 0], c.w || 72, c.h || 58, c.yaw ?? .42, c.el ?? .1, asp); }
}

// ================================================================ 弯道：照物理那份路（world/moves.js 的 lay）铺出来；圆圈画在一大片停车场上
export class Curve {
  constructor(st) {
    this.st = st; const g = this.g = new THREE.Group(); this.bg = 'sky'; this.fog = [140, 620];
    this.lot = M({ map: rep(grain(205, 205, 207, 74), 220, 220), color: 0x6b6e72, roughness: .93 }); this.grassM = M({ map: rep(grain(196, 200, 186, 70), 220, 220), color: 0x6f8a4c, roughness: 1 });
    this.ground = mesh(new THREE.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2), this.grassM, [40, -.04, -40], { cast: false }); g.add(this.ground); this.roadM = M({ map: rep(grain(205, 205, 207, 74), 1, 1), color: 0x5d6064, roughness: .93, side: THREE.DoubleSide }); this.white = M({ color: 0xecebe4, roughness: .7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    this.trail = new Ribbon(0x2261d8, .55); this.skid = [new Ribbon(0x101214, .2, UP, .75), new Ribbon(0x101214, .2, UP, .75)]; g.add(this.trail.m, ...this.skid.map((r) => r.m));
    const o = new THREE.MeshBasicMaterial({ color: 0xf28a12, toneMapped: false }); this.gate = new THREE.Group(); this.gate.add(mesh(new THREE.BoxGeometry(5.4, .06, .4), o, [0, .05, 0], { cast: false })); for (const s of [-1, 1]) this.gate.add(mesh(new THREE.CylinderGeometry(.09, .09, 2.2, 10), o, [s * 2.7, 1.1, 0]), mesh(new THREE.SphereGeometry(.28, 16, 10), o, [s * 2.7, 2.3, 0])); g.add(this.gate);
    this.goal = new THREE.Group(); this.goal.add(mesh(new THREE.RingGeometry(3.1, 4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17a05f, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }), [0, .04, 0], { cast: false }), mesh(new THREE.CircleGeometry(3.1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17a05f, transparent: true, opacity: .35, polygonOffset: true, polygonOffsetFactor: -3 }), [0, .035, 0], { cast: false }));
    const cone = new THREE.MeshStandardMaterial({ color: 0xe2571b, roughness: .6 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; this.goal.add(mesh(new THREE.ConeGeometry(.24, .8, 14), cone, [Math.cos(a) * 3.9, .4, Math.sin(a) * 3.9])); } g.add(this.goal); this.sun = { c: [0, 0, 0], s: 45, far: 260, dir: [30, 60, 40] };
  }
  build(p) {
    if (this.path === p) return; this.path = p; if (this.r) { this.g.remove(this.r); this.r.traverse((o) => o.geometry?.dispose()); } const R = this.r = new THREE.Group(), ring = p.arc === Infinity, N = 220, S = ring ? 2 * Math.PI * p.r : p.len, a0 = ring ? 0 : -90, a1 = ring ? S : p.len + 90;
    const band = (off, w, y, m, from = a0, to = a1, n = N) => { const pos = [], uv = [], nor = [], ix = []; for (let i = 0; i <= n; i++) { const s = from + (to - from) * i / n, q = p.at(s), nx = -Math.sin(q.psi), ny = Math.cos(q.psi); for (const e of [off - w / 2, off + w / 2]) { pos.push(q.x + nx * e, y, -(q.y + ny * e)); nor.push(0, 1, 0); uv.push(s / 3, e / 3); } if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); const o = mesh(geo, m, null, { cast: false }); R.add(o); return o; };
    this.ground.material = ring ? this.lot : this.grassM; this.ring = ring;
    if (ring) { for (const e of [-2.4, 2.4]) band(e, .16, .012, this.white); const w = this.white; for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) for (let j = 0; j < 9; j++) R.add(mesh(new THREE.PlaneGeometry(.12, 5).rotateX(-Math.PI / 2), w, [s * (62 + (i + 3) * 0) + (j - 4) * 2.7, .01, -p.r + i * 14], { cast: false })); }
    else {
      band(0, 8.6, 0, this.roadM); for (const e of [-3.95, 3.95]) band(e, .14, .012, this.white); for (let s = a0; s < a1; s += 6) band(0, .14, .012, this.white, s, s + 2.6, 4);
      const post = [], ts = []; for (let s = a0; s < a1; s += 8) { const q = p.at(s); post.push([q.x + Math.sin(q.psi) * 6, -(q.y - Math.cos(q.psi) * 6)]); }
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 1, .14), M({ color: 0xf1efe8, roughness: .6 }), post.length), rd = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, .2, .16), M({ color: 0xc8281c }), post.length), m4 = new THREE.Matrix4(); post.forEach(([x, z], i) => { im.setMatrixAt(i, m4.makeTranslation(x, .5, z)); rd.setMatrixAt(i, m4.makeTranslation(x, .82, z)); }); im.castShadow = true; im.frustumCulled = rd.frustumCulled = false; R.add(im, rd);
      seed = 5; for (let i = 0; i < 900 && ts.length < 130; i++) { const x = -110 + rnd() * 330, y = -90 + rnd() * 330; let d = 1e9; for (let s = a0; s < a1; s += 5) { const q = p.at(s); d = Math.min(d, Math.hypot(q.x - x, q.y - y)); } if (d > 38 && d < 120) ts.push([x, -y, 1 + rnd() * .8]); } R.add(trees(ts));
      const bd = signTex(`${p.r} 米弯`, '#1d5fb8', '#fff', 256, 96), e = p.at(p.lead - 12); R.add(mesh(new THREE.BoxGeometry(.08, 1.3, 3.4), [M({ color: 0x888888 }), M({ map: bd, roughness: .5 }), M({ color: 0x888888 }), M({ color: 0x888888 }), M({ color: 0x888888 }), M({ color: 0x888888 })], [e.x, 2.3, 7.2]), mesh(new THREE.CylinderGeometry(.06, .06, 1.7, 8), M({ color: 0x8c9398 }), [e.x + .05, .85, 7.2]));
    }
    this.g.add(R);
  }
  /** view = { path, car: { s, color, brake }, road, trail: [[X, Y]], skid: [[X, Y, 朝向]], gate: 走到第几米, goal: { x, y } }；X 往右、Y 往左手边（离观众远） */
  update(v) {
    this.build(v.path); this.v = v; const c = v.car, C = this.st.car(0, c.color); C.place(c.s.x, -c.s.y, c.s.psi, c.s, c.brake);
    const [col, r] = { dry: [0x5d6064, .93], wet: [0x34383d, .24], ice: [0xc3d5e0, .16] }[v.road || 'dry']; this.roadM.color.set(col); this.roadM.roughness = r; this.grassM.color.set(v.road === 'ice' ? 0xdde4e6 : 0x6f8a4c);
    this.trail.set((v.trail || []).map(([x, y]) => [x, .03, -y]), v.cam.mode === 'top' ? (this.ring ? .6 : 1.5) : .5); this.skid.forEach((k, i) => k.set((v.skid || []).map(([x, y, a]) => { const e = i ? .72 : -.72; return [x - Math.sin(a) * e, .035, -(y + Math.cos(a) * e)]; })));
    this.gate.visible = v.gate != null; if (v.gate != null) { const q = v.path.at(v.gate); this.gate.position.set(q.x, 0, -q.y); this.gate.rotation.y = q.psi + Math.PI / 2; } this.goal.visible = !!v.goal; if (v.goal) this.goal.position.set(v.goal.x, 0, -v.goal.y);
    this.sun.c = [c.s.x, 0, -c.s.y]; this.sun.s = v.cam.mode === 'top' ? 70 : 26;
  }
  cam(v, asp) {
    const s = v.car.s, m = v.cam.mode, f = V(Math.cos(s.psi), 0, -Math.sin(s.psi)), l = V(-Math.sin(s.psi), 0, -Math.cos(s.psi)), p = V(s.x, 0, -s.y), R = v.path;
    if (m === 'top') { const c = v.cam.c || [0, R.r]; return { ...fit([c[0], 0, -c[1]], v.cam.w || 84, v.cam.h || 60, 0, v.cam.el ?? 1.25, asp), up: UP }; }
    if (m === 'in') return { eye: p.clone().addScaledVector(f, .5).addScaledVector(l, .1).setY(1.42), look: p.clone().addScaledVector(f, 24).addScaledVector(l, 24 * 24 / 2 * (s.k || 0) * .8).setY(.6), rigid: true, fov: 46 };
    const far = asp < 1.3 ? 1.35 : 1; return { eye: p.clone().addScaledVector(f, -10.5 * far).addScaledVector(l, -4).setY(5.6 * far), look: p.clone().addScaledVector(f, 2.4).addScaledVector(l, 1).setY(.7), rigid: true };
  }
}

// ================================================================ 地球：山顶一门炮。1 个单位 = 1000 千米；别的星球按炮口高度缩放到一样大
export class Globe {
  constructor() {
    const g = this.g = new THREE.Group(); this.bg = 'space'; const R = this.R = EARTH.ground / 1000;
    const wrapN = (u, v, s) => { let a = 0, k = 1, t = 0; for (let o = 0; o < 5; o++) { const f = s * 2 ** o; a += k * (Math.sin(u * f + Math.sin(v * f * .8 + o * 1.7) * 1.4 + o * 2.1) * Math.cos(v * f * 1.1 + Math.sin(u * f * .7 + o) * 1.2)); t += k; k *= .55; } return a / t; };
    const map = (rock) => canvasTex(1024, 512, (c, w, h) => { const im = c.createImageData(w, h), a = new THREE.Color(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const th = x / w * 2 * Math.PI, ph = (y / h - .5) * Math.PI, X = Math.cos(ph) * Math.cos(th), Y = Math.sin(ph), Z = Math.cos(ph) * Math.sin(th), n = wrapN(X * 2.1 + Z, Y * 2.3 - Z * 1.3, 1.25), m = wrapN(X * 5 - Y * 2, Z * 5 + Y, 1.6), lat = Math.abs(Y); if (rock) a.setRGB(.46 + m * .13 + n * .06, .42 + m * .12 + n * .05, .38 + m * .11 + n * .04); else if (lat + m * .05 > .93) a.setRGB(.92, .95, .97); else if (n > .1) a.setRGB(.24 + m * .1 + (lat < .45 ? .2 : 0) * (m > -.1), .4 + m * .09, .17 + m * .06); else a.setRGB(.035, .15 + n * .1, .36 + n * .16); if (!rock) { const cl = wrapN(X * 3.7 + Y * 2.1, Z * 3.1 - Y * 4.4, 1.9); if (cl > .22) a.lerp(new THREE.Color(1, 1, 1), Math.min(.85, (cl - .22) * 3.4)); } const i = (y * w + x) * 4; im.data[i] = a.r * 255; im.data[i + 1] = a.g * 255; im.data[i + 2] = a.b * 255; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); });
    this.map = map; this.earthM = M({ map: map(false), roughness: .75 }); this.ball = mesh(new THREE.SphereGeometry(R, 96, 64), this.earthM, null, { cast: false }); this.ball.receiveShadow = false; this.ball.rotation.set(.3, 2.2, 0); g.add(this.ball);
    this.air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.045, 64, 48), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n; varying vec3 p; void main(){ n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); p = normalize(q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec3 n; varying vec3 p; void main(){ float k = pow(clamp(dot(n, p) * 2.6, 0., 1.), 2.); gl_FragColor = vec4(.35, .62, 1., k * .85); }' })); g.add(this.air);
    const cone = new THREE.ConeGeometry(.62, .56, 40, 8), q = cone.attributes.position; for (let i = 0; i < q.count; i++) { const k = .28 - q.getY(i); q.setX(i, q.getX(i) * (1 + .16 * Math.sin(i * 7.3)) * (k > .5 ? 1.15 : 1)); q.setZ(i, q.getZ(i) * (1 + .16 * Math.cos(i * 5.1))); } cone.computeVertexNormals();
    this.mt = new THREE.Group(); this.mt.add(mesh(cone, M({ color: 0x7d7265, roughness: 1, flatShading: true }), [-.16, R + .14, 0]), mesh(new THREE.ConeGeometry(.2, .18, 24), M({ color: 0xf2f5f7, roughness: .8 }), [-.16, R + .345, 0])); const dk = M({ color: 0x2d3338, metalness: .6, roughness: .4 }); this.mt.add(mesh(new THREE.CylinderGeometry(.075, .1, .52, 18).rotateZ(-Math.PI / 2), dk, [-.12, 6.4, 0]), mesh(new THREE.CylinderGeometry(.12, .12, .1, 20).rotateX(Math.PI / 2), M({ color: 0x8a5a2c }), [-.22, 6.32, .1])); g.add(this.mt);
    const st = [], cl = []; seed = 3; for (let i = 0; i < 1500; i++) { const a = rnd() * 6.283, b = Math.asin(rnd() * 2 - 1), k = .35 + rnd() * .65; st.push(300 * Math.cos(b) * Math.cos(a), 300 * Math.sin(b), 300 * Math.cos(b) * Math.sin(a)); cl.push(k, k, k); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true })));
    const F = V(0, 0, 1); this.path = new Ribbon(0xffb347, .07, F); this.old = [0, 1, 2, 3, 4, 5].map(() => new Ribbon(0x9fb4c8, .035, F, .55)); g.add(this.path.m, ...this.old.map((o) => o.m));
    this.shell = mesh(new THREE.SphereGeometry(.15, 22, 16), M({ color: 0xffa63d, roughness: .4, emissive: 0x8a4200, emissiveIntensity: .8 })); this.sat = new THREE.Group(); this.sat.add(mesh(new THREE.BoxGeometry(.24, .24, .3), M({ color: 0xd9c08a, metalness: .5, roughness: .35 }))); for (const s of [-1, 1]) this.sat.add(mesh(new THREE.BoxGeometry(.52, .02, .24), M({ color: 0x1f3f8f, roughness: .3, metalness: .4, emissive: 0x0a1c4a, side: THREE.DoubleSide }), [s * .42, 0, 0])); g.add(this.shell, this.sat); this.sun = { c: [0, 0, 0], s: 9, far: 80, dir: [14, 16, 24] };
  }
  /** view = { ball: { x, y（千米）, sat }, path: [[x, y]], old: [[[x, y]]], r0, rock: 换成灰色小行星, cam: { r } } */
  update(v) {
    const k = 6.4 / (v.r0 || EARTH.r), P = (l) => l.map(([x, y]) => [x * k, y * k, 0]); if (v.rock && !this.rockM) this.rockM = M({ map: this.map(true), roughness: 1 }); this.ball.material = v.rock ? this.rockM : this.earthM; this.air.visible = !v.rock; const w = (v.cam.r || 8) / 8;
    this.path.set(P(v.path || []), .07 * w); this.old.forEach((o, i) => o.set(P(v.old?.[i] || []), .035 * w)); const b = v.ball; this.shell.visible = !!b && !b.sat; this.sat.visible = !!b?.sat; if (b) { const o = b.sat ? this.sat : this.shell; o.position.set(b.x * k, b.y * k, 0); o.scale.setScalar(Math.max(1, w * .8)); if (b.sat) o.rotation.z = -Math.atan2(b.x, b.y); }
  }
  cam(v, asp) { const r = v.cam.r || 8, c = v.cam.c || [0, 0, 0]; return fit(c, r * 2.1, r * 2.1, 0, v.cam.el ?? .06, asp); }
}

// ================================================================ 撞车间：真的车壳切掉靠观众的一半，里面坐着假人
const HIP = [-.42, .5], CHEST = [-.44, .93], HEAD = [-.5, 1.2], KNEE = [.12, .62], FOOT = [.5, .3], ZD = -.36, WHEEL = CHEST[0] + .13 + CABIN.gap + CABIN.room;
export class Cabin {
  constructor(st) {
    this.st = st; const g = this.g = new THREE.Group(); this.bg = 'hall'; this.fog = [60, 200]; const floor = canvasTex(512, 512, (c) => { c.fillStyle = '#a9adaf'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { c.fillStyle = rnd() < .5 ? 'rgba(60,64,66,.09)' : 'rgba(255,255,255,.09)'; c.fillRect(rnd() * 512, rnd() * 512, 3, 3); } c.strokeStyle = 'rgba(50,54,58,.35)'; c.lineWidth = 2; c.strokeRect(0, 0, 512, 512); });
    g.add(mesh(new THREE.PlaneGeometry(90, 30).rotateX(-Math.PI / 2), M({ map: rep(floor, 30, 10), roughness: .55 }), [0, 0, 0], { cast: false })); const wall = canvasTex(512, 256, (c) => { c.fillStyle = '#c4cacc'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#aab2b5'; for (let i = 0; i < 16; i++) c.fillRect(i * 32, 0, 2, 256); }); g.add(mesh(new THREE.PlaneGeometry(90, 12), M({ map: rep(wall, 14, 1), roughness: .9 }), [0, 6, -6], { cast: false }));
    g.add(mesh(new THREE.PlaneGeometry(90, .5).rotateX(-Math.PI / 2), M({ map: rep(canvasTex(64, 32, (c) => { c.fillStyle = '#e6b422'; c.fillRect(0, 0, 64, 32); c.fillStyle = '#22262a'; c.beginPath(); c.moveTo(0, 32); c.lineTo(32, 0); c.lineTo(64, 0); c.lineTo(32, 32); c.fill(); }), 90, 1), roughness: .6 }), [0, .01, 1.7], { cast: false }));
    const con = M({ map: rep(grain(188, 186, 180, 46), 2, 1), color: 0xd2cec4, roughness: .95 }); this.block = mesh(new THREE.BoxGeometry(1.6, 1.7, 3.2), con, [.8, .85, -.3]); g.add(this.block); const pl = mesh(new THREE.BoxGeometry(.06, 1.5, 2.8), M({ color: 0x8b6a42, roughness: .8 }), [.02, .85, -.3]); g.add(pl);
    this.inn = new THREE.Group(); g.add(this.inn); const I = this.inn, cloth = M({ color: 0x3b4148, roughness: .95 }), dash = M({ color: 0x23272b, roughness: .8 }), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 18);
    const back = mesh(cap(.12, .52).scale(.8, 1, 2), cloth, [-.68, .78, ZD]); back.rotation.z = .22; I.add(mesh(new THREE.BoxGeometry(.52, .16, .5), cloth, [-.36, .36, ZD]), back, mesh(cap(.07, .1).scale(.8, 1, 1.7), cloth, [-.8, 1.2, ZD]), mesh(new THREE.BoxGeometry(2.5, .05, .8), dash, [-.1, .24, ZD - .04]));
    const d = mesh(cap(.13, .5).rotateX(Math.PI / 2), dash, [.86, .82, ZD - .05]); d.scale.set(1.5, .9, 1); I.add(d); const sw = this.sw = new THREE.Group(); sw.add(mesh(new THREE.TorusGeometry(.185, .017, 12, 40).rotateY(Math.PI / 2), dash), mesh(new THREE.CylinderGeometry(.075, .085, .06, 24).rotateZ(Math.PI / 2), dash), mesh(new THREE.BoxGeometry(.02, .03, .35), dash)); sw.position.set(WHEEL, .93, ZD); sw.rotation.z = -.2; I.add(sw); const col = mesh(new THREE.CylinderGeometry(.03, .03, .34, 12).rotateZ(Math.PI / 2), dash, [WHEEL + .16, .9, ZD]); col.rotation.z = -.2; I.add(col);
    this.bagM = M({ color: 0xf4f1ea, roughness: .85 }); this.bag = mesh(new THREE.SphereGeometry(1, 40, 28), this.bagM); I.add(this.bag);
    const sk = M({ color: 0xd99a3c, roughness: .55 }), dk = M({ color: 0x2a2d30, roughness: .6 }), cl2 = M({ color: 0x4d7ea8, roughness: .9 }); this.p = { torso: mesh(cap(.125, .3).scale(1, 1, 1.35), cl2), head: new THREE.Group(), neck: mesh(cap(.045, .08), sk), hip: mesh(new THREE.SphereGeometry(.14, 20, 14).scale(1.1, .9, 1.3), dk) };
    this.p.head.add(mesh(new THREE.SphereGeometry(.108, 28, 20).scale(1, 1.18, .92), sk)); const tex = canvasTex(64, 64, (c) => { c.fillStyle = '#f2c230'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#111'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32); }); this.p.head.add(mesh(new THREE.CylinderGeometry(.05, .05, .012, 28).rotateX(Math.PI / 2), M({ map: tex, roughness: .5 }), [0, .02, .1])); I.add(...Object.values(this.p));
    this.limb = {}; for (const [n, r, m] of [['thighL', .07, cl2], ['thighR', .07, cl2], ['shinL', .05, sk], ['shinR', .05, sk], ['armL', .042, cl2], ['armR', .042, cl2], ['foreL', .035, sk], ['foreR', .035, sk]]) { const o = mesh(new THREE.CapsuleGeometry(r, 1, 6, 14), m); o.userData.r = r; this.limb[n] = o; I.add(o); } for (const s of [-1, 1]) I.add(mesh(new THREE.BoxGeometry(.24, .08, .09), dk, [FOOT[0] + .06, FOOT[1] - .03, ZD + s * .1]));
    this.sun = { c: [-1, 0, 0], s: 5.5, far: 60, dir: [-5, 14, 10] }; this.plane = new THREE.Plane(V(0, 0, -1), -.02);
  }
  seg(o, a, b) { const A = V(...a), B = V(...b), l = A.distanceTo(B), r = o.userData.r; o.position.copy(A).add(B).multiplyScalar(.5); o.scale.set(1, Math.max(.1, l / (1 + 2 * r)), 1); o.quaternion.setFromUnitVectors(UP, B.sub(A).normalize()); }
  /** view = { hit: 物理算出来的状态, bag, color, cam: { w } }；墙在 0 */
  update(v) {
    const s = v.hit, C = this.st.car(0, v.color || '#8b1f1a'), x = s.xc - 2.25; if (!C.cut) { C.cut = true; C.body.traverse((o) => { if (o.isMesh) { o.material.clippingPlanes = [this.plane]; o.material.side = THREE.DoubleSide; } }); C.wheels.forEach((w, i) => { if (i % 2) w.visible = false; }); }
    const cr = Math.max(0, s.xc); C.place(x, 0, 0, { wheel: s.xc / .298, pitch: 0, crush: cr, roll: 0, turn: 0 }, false); this.inn.position.x = x;
    const d = s.xp - s.xc, H = [HIP[0] + d * .5, HIP[1]], c = [CHEST[0] + d, CHEST[1] - d * .06], h = [HEAD[0] + d * 1.02, HEAD[1] - d * .16], P = this.p, a = Math.atan2(c[0] - H[0], c[1] - H[1]);
    P.torso.position.set((H[0] + c[0]) / 2, (H[1] + c[1]) / 2 + .06, ZD); P.torso.rotation.z = -a; P.head.position.set(h[0], h[1], ZD); P.head.rotation.z = -a * .7; P.neck.position.set((c[0] + h[0]) / 2, (c[1] + h[1]) / 2 + .02, ZD); P.neck.rotation.z = -a * .5; P.hip.position.set(H[0], H[1], ZD);
    for (const [n, z] of [['L', -.11], ['R', .11]]) { const K = [KNEE[0] + d * .4, KNEE[1] + d * .05, ZD + z], S = [c[0] - .02, c[1] + .1, ZD + z * 1.75], E = [(c[0] + WHEEL) / 2, .8, ZD + z * 2], W = [WHEEL - .02, .93, ZD + z * 1.6]; this.seg(this.limb[`thigh${n}`], [H[0], H[1], ZD + z * .8], K); this.seg(this.limb[`shin${n}`], K, [FOOT[0], FOOT[1], ZD + z]); this.seg(this.limb[`arm${n}`], S, E); this.seg(this.limb[`fore${n}`], E, W); }
    this.bag.visible = v.bag !== false && s.fill > .02; if (this.bag.visible) { const th = Math.max(.04, CABIN.room * s.fill - s.dip), r = .3 * s.fill * (1 + s.dip * .55); this.bag.scale.set(th / 2, r, r * .95); this.bag.position.set(WHEEL - .02 - th / 2, .95, ZD); }
  }
  cam(v, asp) { const c = v.cam; return fit(c.c || [-1.9, .84, -.3], c.w || 4.3, c.h || 1.9, c.yaw ?? -.1, .07, asp); }
}
