// 三维舞台：机位、显隐、把机床摆到某个位置、毛坯网格、受力 / 发热的夸张变形、切屑
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildMachine, TOP, v3 } from './machine.js';
import { M, TOOLS, IMP, five, blade, spanH } from './core.js';
import { LEN } from './hmi.js';

const TAU = Math.PI * 2, HOME = { 1: 0, 2: 4, 3: 2, ball: 5, probe: 10 };
export class Stage {
  constructor(cv, wrap, still, lite) {
    this.lite = lite;
    this.cv = cv; this.wrap = wrap;
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: !lite, preserveDrawingBuffer: still, powerPreference: 'high-performance' });
    r.shadowMap.enabled = !lite; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0xc9d1d6); s.fog = new THREE.Fog(0xc9d1d6, 9, 22);
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .62; pm.dispose();
    const sun = this.sun = new THREE.DirectionalLight(0xfff4e4, 2.3); sun.position.set(2.6, 5.2, 4.2); sun.target.position.set(0, .9, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.2, near: .5, far: 12 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; s.add(sun, sun.target, new THREE.HemisphereLight(0xe8f1f6, 0x6a6660, .5));
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x9aa3a6, roughness: .62, metalness: 0 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .07), new THREE.MeshStandardMaterial({ color: 0xd8b13a, roughness: .7 })); line.rotation.x = -Math.PI / 2; line.position.set(0, .002, 1.95); line.receiveShadow = true; s.add(line);
    this.cam = new THREE.PerspectiveCamera(34, 1, .02, 60); this.ctl = new OrbitControls(this.cam, cv); Object.assign(this.ctl, { enableDamping: true, dampingFactor: .09, minDistance: .18, maxDistance: 9, maxPolarAngle: 1.56, enablePan: true });
    this.ctl.addEventListener('start', () => { this.fly = null; });
    this.mc = buildMachine(); s.add(this.mc.root); this.g = this.mc.groups;
    this.ghostMat = new THREE.MeshStandardMaterial({ color: 0x8fa3ad, transparent: true, opacity: .13, depthWrite: false, roughness: .6 });
    this._stock(); this._filler(); this._chips(); this._fe(); this._pick();
    this.path = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .95 })); this.path.position.y = TOP; this.g.table.add(this.path); this.path.visible = false;
    this.labels = []; this.lab = document.createElement('div'); this.lab.className = 'labels'; wrap.append(this.lab);
    this.spinA = 0; this.P = { x: 0, y: 0, z: 60, tool: 2 }; this.shellK = 1; this.shellTo = 1; this.doorK = 0; this.doorTo = 0; this.err = { bend: 0, heat: 0, shake: 0 };
    this.setFive(false); this.pose(0, 0, 60, 2); this.panelKeys(new Set(["auto"])); this.resize();
  }
  // ---------- 毛坯 ----------
  _stock() { const o = this.stockMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .36, flatShading: true })); o.position.y = TOP; o.castShadow = o.receiveShadow = true; o.userData.part = 'stock'; this.g.table.add(o); }
  setStock(st) {
    this.st = st; const { nx, ny, step } = st, { w, d, h } = M.stock, N = nx * ny, ring = []; for (let i = 0; i < nx; i++) ring.push(i); for (let j = 1; j < ny; j++) ring.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) ring.push((ny - 1) * nx + i); for (let j = ny - 2; j > 0; j--) ring.push(j * nx);
    const K = ring.length, pos = new Float32Array((N + K * 2) * 3), col = new Float32Array((N + K * 2) * 3), idx = []; this.ring = ring;
    const xz = (q) => [(q % nx) * step - w / 2, -(((q / nx) | 0) * step - d / 2)];
    for (let q = 0; q < N; q++) { const [x, z] = xz(q); pos[q * 3] = x; pos[q * 3 + 2] = z; }
    ring.forEach((q, k) => { const [x, z] = xz(q); for (const o of [N + k, N + K + k]) { pos[o * 3] = x; pos[o * 3 + 2] = z; pos[o * 3 + 1] = -h; col.set([.3, .315, .33], o * 3); } });
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    for (let k = 0; k < K; k++) { const a = N + k, b = N + (k + 1) % K; idx.push(a, a + K, b, b, a + K, b + K); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -20, 0), 110); this.stockMesh.geometry.dispose(); this.stockMesh.geometry = g; st.dirty = [0, ny - 1]; this.syncStock();
  }
  syncStock() {
    const st = this.st; if (!st?.dirty) return; const [j0, j1] = st.dirty, { nx, ny } = st, g = this.stockMesh.geometry, p = g.attributes.position, c = g.attributes.color, N = nx * ny;
    for (let q = j0 * nx; q < (j1 + 1) * nx; q++) { const h = st.h[q]; p.array[q * 3 + 1] = h; h === 0 ? c.array.set([.3, .315, .33], q * 3) : h < st.tgt[q] - .01 ? c.array.set([.85, .09, .05], q * 3) : (() => { const k = Math.max(.42, 1 + (h + 1) * .024); c.array.set([.6 * k, .64 * k, .68 * k], q * 3); })(); }
    this.ring.forEach((q, k) => { p.array[(N + k) * 3 + 1] = st.h[q]; }); p.needsUpdate = c.needsUpdate = true; st.dirty = null;
  }
  // ---------- 切屑 ----------
  _chips() { const n = 140, g = new THREE.TorusGeometry(1.5, .45, 5, 8, 4.2); this.chip = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xe6ebef, metalness: .9, roughness: .25 }), n); this.chip.frustumCulled = false; this.chip.count = n; this.cp = Array.from({ length: n }, () => ({ life: 0 })); this.ci = 0; this.mc.root.add(this.chip); this._chipTick(0); }
  spray(p, k) { for (let i = 0; i < k; i++) { const c = this.cp[this.ci++ % this.cp.length], a = Math.random() * TAU, v = 160 + Math.random() * 420; Object.assign(c, { x: p[0], y: p[1], z: p[2], vx: Math.cos(a) * v, vy: 120 + Math.random() * 340, vz: Math.sin(a) * v, r: Math.random() * 6, life: .75 }); } }
  _chipTick(dt) { const o = this._o || (this._o = new THREE.Object3D()); this.cp.forEach((c, i) => { if (c.life > 0) { c.life -= dt; c.vy -= 2400 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += dt * 14; o.position.set(c.x, c.y, c.z); o.rotation.set(c.r, c.r * 1.7, 0); o.scale.setScalar(c.life > 0 ? 1 : 0); } else { o.scale.setScalar(0); o.position.set(0, -50, 0); } o.updateMatrix(); this.chip.setMatrixAt(i, o.matrix); }); this.chip.instanceMatrix.needsUpdate = true; }
  // ---------- 摆位置 ----------
  pose(x, y, z, tool, ch) {     // 刀尖相对工件零点的位置；ch = 换刀状态
    this.P = { x, y, z, tool }; const g = this.g, mc = this.mc, len = LEN[tool] || TOOLS[tool].len;
    let ny = TOP + z + len, mag = 0;
    if (ch) { const k = ch.lift; ny = ny + (mc.magY - ny) * k + ch.up * 112; mag = ch.mag; }
    g.table.position.x = -x; g.saddle.position.z = y; this.noseY = ny; g.head.position.y = ny; g.mag.position.x = -330 * (1 - mag);
    const L = M.lead; mc.spins.x.rotation.z = -x / L * TAU; mc.spins.y.rotation.z = y / L * TAU; mc.spins.z.rotation.z = ny / L * TAU;
    for (const id of [1, 2, 3]) mc.tools[id].visible = tool === id && !(ch && !ch.inSpindle); for (const id of ['ball', 'probe']) mc[id].visible = tool === id && !(ch && !ch.inSpindle);
    if (ch) { const a = HOME[ch.from] / 12 * TAU; let b = HOME[ch.to] / 12 * TAU; g.carousel.rotation.y = a + (b - a) * ch.index; mc.pots.forEach((p, i) => { if (p.t) p.t.visible = i === HOME[ch.from] ? ch.fromIn : i === HOME[ch.to] ? ch.toIn : true; }); }
    else mc.pots.forEach((p, i) => { if (p.t) p.t.visible = HOME[tool] !== i; });
    this._err();
  }
  // 换刀：core.changeAt 的状态 → 哪把刀在哪
  poseChange(p, from, to, c, lift = 1) {
    const got = c.swapped && c.up < .02, gone = c.up > .02 || (c.swapped && c.up < .02);
    this.pose(p[0], p[1], p[2], c.swapped ? to : from, { ...c, lift, from, to, inSpindle: c.crash ? true : c.swapped ? got : !gone, fromIn: !c.crash && (c.up > .02 || c.swapped), toIn: !got });
  }
  poseFive(s, k, tilt, C0 = null) {
    const f = five(s, k, tilt); let C = f.C; if (C0 !== null) while (Math.abs(C - C0) > Math.PI) C += C0 > C ? TAU : -TAU;
    const g = this.g; g.cradle.rotation.x = f.A; g.rot.rotation.y = -C; const q = v3(f.p).applyAxisAngle(new THREE.Vector3(0, 1, 0), -C).add(new THREE.Vector3(0, -60, 0)).applyAxisAngle(new THREE.Vector3(1, 0, 0), f.A);
    this.pose(q.x, -q.z, 1075 + q.y - TOP, 'ball'); return { ...f, C };
  }
  setFive(on) { const g = this.g; g.trunnion.visible = on; g.vise.visible = this.stockMesh.visible = !on; g.setter.visible = g.bolt.visible = this.dot.visible = this.fill.visible = false; g.impeller.visible = true; g.impeller.position.y = 0; g.trunnion.position.y = 0; }
  // ---------- 五轴面板：hmi.js 的状态 → 整台机床 ----------
  poseHmi(h) {
    const g = this.g, s = h.s, q = h.pos, L = LEN[h.tool], z = q.n - TOP - L; g.cradle.rotation.x = q.a; g.rot.rotation.y = -q.c;
    h.ch ? this.poseChange([q.x, q.y, z], h.ch.from, h.ch.to, h.ch.c) : this.pose(q.x, q.y, z, h.tool);
    g.setter.visible = true; g.impeller.visible = !!s.part; g.bolt.visible = s.partK >= 1; this.dot.visible = !!s.mark; if (s.mark) this.dot.position.copy(v3([s.mark[0], s.mark[1], s.mark[2] - 2.3])); this.fill.visible = !!s.part; const k = 1 - s.partK; g.impeller.position.y = k * k * 170; this.syncFill(h.blank);
  }
  // 还没挖掉的料：七条流道各一块网面，按 Blank 的高度沿叶片方向抬起来
  _filler() { this.fill = new THREE.Group(); this.fill.visible = false; this.g.impeller.add(this.fill); this.dot = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, .5, 24), new THREE.MeshBasicMaterial({ color: 0xff3b20 })); this.dot.visible = false; this.g.impeller.add(this.dot); this.fillMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .36, side: THREE.DoubleSide }); }
  syncFill(b) {
    if (this.fb !== b) {
      this.fb = b; for (const o of this.fill.children) o.geometry.dispose(); this.fill.clear(); const { ns, nw } = b, W = nw + 1, N = (ns + 1) * W;
      for (let k = 0; k < IMP.n; k++) {
        const base = new Float32Array(N * 3), dir = new Float32Array(N * 3), idx = [], n = N + W * 2; for (let i = 0; i <= ns; i++) for (let j = 0; j <= nw; j++) { const q = blade(i / ns, 0, (k + j / nw) / IMP.n * TAU), o = (i * W + j) * 3, a = v3(q.p), d = v3(q.d); base.set([a.x, a.y, a.z], o); dir.set([d.x, d.y, d.z], o); }
        for (let i = 0; i < ns; i++) for (let j = 0; j < nw; j++) { const p = i * W + j; idx.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); } for (const [e, r] of [[N, 0], [N + W, ns * W]]) for (let j = 0; j < nw; j++) idx.push(e + j, e + j + 1, r + j, r + j, e + j + 1, r + j + 1);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 110); const o = new THREE.Mesh(g, this.fillMat); o.castShadow = o.receiveShadow = true; o.userData = { part: 'stock', base, dir }; this.fill.add(o);
      } b.dirty = new Set(b.h.keys());
    }
    if (!b.dirty.size) return; const { ns, nw } = b, W = nw + 1, N = (ns + 1) * W;
    for (const k of b.dirty) { const o = this.fill.children[k], { base, dir } = o.userData, p = o.geometry.attributes.position, c = o.geometry.attributes.color, h = b.h[k]; for (let q = 0; q < N; q++) { const full = spanH((q / W | 0) / ns) + .69, f = h[q] >= full ? .5 : .78; for (let e = 0; e < 3; e++) p.array[q * 3 + e] = base[q * 3 + e] + dir[q * 3 + e] * h[q]; c.array.set([f, f * 1.02, f * 1.05], q * 3); } for (const [e, r] of [[N, 0], [N + W, ns * W]]) for (let j = 0; j < W; j++) { p.array.set(base.subarray((r + j) * 3, (r + j) * 3 + 3), (e + j) * 3); c.array.set([.62, .63, .65], (e + j) * 3); } p.needsUpdate = c.needsUpdate = true; o.geometry.computeVertexNormals(); }
    b.dirty.clear();
  }
  // 三维操作台：键的颜色、按下去的样子、三色灯、急停蘑菇头
  panelKeys(lit, want, down) {
    const K = this.mc.keys, m = new THREE.Matrix4(), c = new THREE.Color(), base = { start: 0x2f9e58, hold: 0xc0392b, power: 0x2c7a4b, soft: 0x33454f, estop: 0x3d474e }, on = { start: 0x46d07c, hold: 0xff6a55, power: 0x3fae6c, soft: 0x1f9fb5 };
    this.mc.keyAt.forEach(([k, , , cls, x, y, w, h], i) => { const e = k === down ? -5 : 0; m.makeScale(w, h, 1).setPosition(x, y, 57 + e); K.setMatrixAt(i, m); c.setHex(k === want ? 0xffb52e : lit.has(k) ? on[cls] ?? 0x9fe3b4 : base[cls] ?? 0xc9d0d4); K.setColorAt(i, c); }); K.instanceMatrix.needsUpdate = K.instanceColor.needsUpdate = true;
  }
  lamp(k) { const C = [0x2fa35b, 0xe0a21b, 0xc93a2c]; for (const o of this.g.lamp.children) { const i = C.indexOf(o.material.color.getHex()); if (i >= 0) o.material.emissiveIntensity = i === k ? 1.3 : .05; } }
  // ---------- 夸张变形 ----------
  _err() {
    const e = this.err, g = this.g, sh = e.shake ? Math.sin(performance.now() / 1000 * 95) * e.shake : 0, ph = e.bend / 560, y = this.noseY; g.nose.position.y = -e.heat; g.nose.position.x = sh;
    // 主轴箱绕立柱前面的一点往上翘
    const t = Math.max(0, (y + 320 - 740) / 1310), back = -e.bend * .7 * t * t, c = Math.cos(ph), n = Math.sin(ph), pz = 470, py = 320;
    g.head.rotation.x = -ph; g.head.position.set(0, y + py - (py * c + pz * n) + 0, -pz + (pz * c - py * n) + back);
    if (this.bent === e.bend) return; this.bent = e.bend;
    for (const o of g.column.children) {
      if (o.isInstancedMesh) { const L = o.userData.base || (o.userData.base = Array.from(o.instanceMatrix.array)); for (let i = 0; i < o.count; i++) { const u = Math.max(0, (L[i * 16 + 13] - 740) / 1310); o.instanceMatrix.array[i * 16 + 14] = L[i * 16 + 14] - e.bend * .7 * u * u; } o.instanceMatrix.needsUpdate = true; }
      else if (o.isMesh) { const p = o.geometry.attributes.position, b = o.userData.base || (o.userData.base = p.array.slice()); for (let i = 0; i < p.count; i++) { const u = Math.max(0, (b[i * 3 + 1] + o.position.y - 740) / 1310); p.array[i * 3 + 2] = b[i * 3 + 2] - e.bend * .7 * u * u; } p.needsUpdate = true; }
      else { const u = (1420 - 740) / 1310; o.position.z = -470 - e.bend * .7 * u * u; }
    }
  }
  setErr(o) { Object.assign(this.err, o); const h = Math.min(1, this.err.heat / 40), a = new THREE.Color(0xff3a10); for (const k of ['heat', 'heatD']) { this.mc.m[k].emissive.copy(a); this.mc.m[k].emissiveIntensity = h * .38; } this._err(); }
  // ---------- 有限元：另搭一个切成小块的简化模型 ----------
  _fe() {
    const g = this.fe = new THREE.Group(); g.visible = false; this.mc.root.add(g); const parts = [[760, 330, 1560, 0, 335, -300, 'b'], [640, 236, 420, 0, 618, 0, 'b'], [900, 160, 420, 0, 816, 0, 'b'], [560, 220, 460, 0, 610, -770, 'c'], [520, 1310, 420, 0, 1375, -760, 'c'], [330, 420, 760, 0, 1500, -170, 'h'], [180, 180, 180, 0, 1200, 0, 'h'], [36, 130, 36, 0, 1045, 0, 'h']];
    this.feM = parts.map(([w, h, d, x, y, z, k]) => {
      const c = k === 'h' && w < 50 ? 18 : 62, geo = new THREE.BoxGeometry(w, h, d, Math.round(w / c), Math.round(h / c), Math.round(d / c)); geo.translate(x, y, z); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })), E = [], nx = Math.round(w / c) + 1, p = geo.attributes.position;
      for (let i = 0, off = 0; i < geo.groups.length; i++) { const seg = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]][i].map((q) => Math.round(q / c)), X = seg[0] + 1, Y = seg[1] + 1; for (let r = 0; r < Y; r++) for (let q = 0; q < X; q++) { const a = off + r * X + q; if (q < X - 1) E.push(a, a + 1); if (r < Y - 1) E.push(a, a + X); } off += X * Y; }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', p); lg.setIndex(E); const l = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x14222b, transparent: true, opacity: .55 })); o.castShadow = true; g.add(o, l); return { geo, k, base: p.array.slice(), l };
    });
  }
  setFE(on) { this.fe.visible = on; for (const k of ['bed', 'saddle', 'column', 'head', 'mag']) this.g[k].visible = !on; }
  feLoad(e) {   // e = 刀尖画出来的位移 mm（已放大）
    const col = new THREE.Color(), ph = e / 560;
    for (const { geo, k, base } of this.feM) { const p = geo.attributes.position, c = geo.attributes.color; for (let i = 0; i < p.count; i++) { let [x, y, z] = base.slice(i * 3, i * 3 + 3), dx = 0, dy = 0, dz = 0; const q = (v) => Math.max(0, (v - 640) / 1390) ** 2; if (k === 'c') dz = -e * .7 * q(y); if (k === 'h') { const ry = y - 1500, rz = z + 550; dy = ry * Math.cos(ph) + rz * Math.sin(ph) - ry; dz = rz * Math.cos(ph) - ry * Math.sin(ph) - rz - e * .7 * q(1500); } if (k === 'b') dy = -Math.abs(e) * .07 * Math.max(0, (y - 200) / 700) * Math.max(0, 1 - Math.abs(z) / 700); p.setXYZ(i, x + dx, y + dy, z + dz); const v = Math.min(1, Math.hypot(dx, dy, dz) / 38); col.setHSL(.62 * (1 - v), .8, .48); c.setXYZ(i, col.r, col.g, col.b); } p.needsUpdate = c.needsUpdate = true; geo.computeVertexNormals(); }
  }
  // ---------- 只亮几种零件，其余变成淡影 ----------
  focus(parts) {
    const all = !parts; this.mc.root.traverse((o) => { if (!(o.isMesh) || o === this.chip) return; let p = o; while (p && p !== this.fe) p = p.parent; if (p) return; o.userData.mat ??= o.material; o.userData.cs ??= o.castShadow; const part = o.userData.part || (o.isInstancedMesh ? 'rail' : ''), on = all || parts.includes(part); o.material = on ? o.userData.mat : this.ghostMat; o.castShadow = on && o.userData.cs; });
  }
  shell(on, door = 0, now) { this.shellTo = on ? 1 : 0; this.doorTo = door; if (now) { this.shellK = this.shellTo; this.doorK = door; } this._shell(); }
  _shell() { const k = this.shellK, e = this.g.shell; e.visible = k > .01; e.position.y = 0; e.position.z = (1 - k) * (1 - k) * 0; for (const m of [this.mc.m.paint, this.mc.m.paintD]) { const tr = k < .99; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = k; m.depthWrite = k > .5; } this.mc.m.glass.opacity = .22 * k; e.traverse((o) => { if (o.isMesh) o.castShadow = k > .6 && o.material !== this.mc.m.glass; }); this.mc.doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (285 + this.doorK * 395); }); }
  man(on) { this.g.man.visible = on; }
  // ---------- 刀路线 ----------
  setPath(run, at) { const p = [], c = []; for (const s of run.segs) { if (!s.len) continue; const n = s.kind === 'arc' ? Math.ceil(Math.abs(s.da) / .15) : 1, q = s.g === 0 ? [1, .62, .1] : [.05, .75, .95]; for (let i = 0; i < n; i++) { for (const u of [i / n, (i + 1) / n]) { const a = at(s, u); p.push(a[0], a[2] + .3, -a[1]); c.push(...q); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); this.path.geometry.dispose(); this.path.geometry = g; }
  // ---------- 点零件 ----------
  _pick() { let d = null; const rc = new THREE.Raycaster(); this.cv.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; }); this.cv.addEventListener('pointerup', (e) => { if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 6) return; const b = this.cv.getBoundingClientRect(); rc.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const h = rc.intersectObject(this.mc.root, true).find((q) => { let o = q.object; while (o) { if (!o.visible) return false; o = o.parent; } return q.object.isMesh && q.object.material !== this.ghostMat && q.object.material !== this.mc.m.glass && q.object.userData.part; }); if (h?.object === this.mc.keys && this.onKey) return this.onKey(this.mc.keyAt[h.instanceId][0]); this.onPick?.(h?.object.userData.part || null); }); }
  // ---------- 机位、标签 ----------
  view(p, t, now) { const a = this.cam.aspect, k = a < 1.25 ? Math.min(1.75, 1.25 / a) ** .85 : 1, T = new THREE.Vector3(...t), P = new THREE.Vector3(...p).sub(T).multiplyScalar(k).add(T); this.want = [p, t]; if (now) { this.cam.position.copy(P); this.ctl.target.copy(T); this.ctl.update(); this.fly = null; } else this.fly = { p0: this.cam.position.clone(), t0: this.ctl.target.clone(), P, T, u: 0 }; }
  setLabels(L) { this.lab.innerHTML = ''; this.labels = (L || []).map(([t, p, parent]) => { const e = document.createElement('span'); e.textContent = t; this.lab.append(e); return { e, p: new THREE.Vector3(...p), parent: parent ? this.g[parent] : this.mc.root }; }); }
  resize() { const w = this.wrap.clientWidth, h = this.wrap.clientHeight; if (!w || !h) return; this.r.setPixelRatio(this.lite ? .6 : Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); const was = this.cam.aspect; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.want && Math.abs(was - w / h) > .05) this.view(...this.want, true); }
  frame(dt, spin) {
    this.spinA += spin * dt; this.g.nose.rotation.y = -this.spinA; this._chipTick(dt);
    const go = (a, b) => Math.abs(a - b) < .002 ? b : a + (b - a) * (1 - Math.exp(-dt * 5)); if (this.shellK !== this.shellTo || this.doorK !== this.doorTo) { this.shellK = go(this.shellK, this.shellTo); this.doorK = go(this.doorK, this.doorTo); this._shell(); }
    if (this.err.shake) this._err();
    if (this.fly) { const f = this.fly; f.u = Math.min(1, f.u + dt / 1.1); const e = f.u * f.u * (3 - 2 * f.u); this.cam.position.lerpVectors(f.p0, f.P, e); this.ctl.target.lerpVectors(f.t0, f.T, e); if (f.u >= 1) this.fly = null; }
    this.ctl.update(); this.syncStock(); this.r.render(this.scene, this.cam);
    const W = this.wrap.clientWidth, H = this.wrap.clientHeight, v = new THREE.Vector3(); for (const l of this.labels) { v.copy(l.p); l.parent.localToWorld(v); v.project(this.cam); l.e.style.display = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? '' : 'none'; const hw = l.e.offsetWidth / 2 + 6; l.e.style.transform = `translate(${Math.max(hw, Math.min(W - hw, (v.x + 1) / 2 * W))}px,${(1 - v.y) / 2 * H}px) translate(-50%,-50%)`; }
  }
}
