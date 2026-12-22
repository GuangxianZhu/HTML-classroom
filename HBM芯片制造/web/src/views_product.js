// 产品：内存条、封装、芯片、剖面、存储格子；以及线束、铺线、存储阵列
import * as THREE from 'three';
import { named, relook, dress } from './look.js';
import { HBM4, PCB_PITCH, HBM_EDGE, routeWidth } from './core.js';

export const glb = {};
export function model(kit, name, freq) {
  const o = glb[name].clone(true);
  o.traverse((m) => { if (m.isMesh) { m.material = relook(m.material, freq); m.castShadow = m.receiveShadow = !m.material.transparent; } });
  kit.add(o); return o;
}
export const find = (o, n) => o.getObjectByName(n);

const product = (g, freq, frame, tags) => (kit, p) => { model(kit, g, freq); (p.tags === false ? [] : tags).forEach((t) => kit.tag(...t)); return { frame }; };

const whole = { w: 150, h: 78, az: 0.42, pol: 0.9 };
const die = { w: 15.2, h: 11.5, az: 0.3, pol: 0.74, floor: -0.11 };
const cut = { w: 3.6, h: 2.2, az: 0.32, pol: 1.2 };

// 存储格子：选中最前排的一格，写 1 / 写 0
function cells(kit) {
  const o = model(kit, 'G_cells', 2), hot = kit.color, sel = find(o, 'cell_cap_sel');
  sel.material = new THREE.MeshPhysicalMaterial({ color: '#eaf0f6', transparent: true, opacity: 0.22, roughness: 0.08, clearcoat: 1, depthWrite: false }); sel.castShadow = false;
  const x = 0.12, z = 2.15 - 0.43 - 0.10, glow = () => new THREE.MeshStandardMaterial({ color: hot, emissive: hot, emissiveIntensity: 1.7, roughness: 0.5 });
  const charge = kit.mesh(new THREE.CylinderGeometry(0.23, 0.23, 1, 28), glow());
  const wl = kit.box(0.28, 0.44, 4.36, -0.27, -0.33, 0, glow()), bl = kit.box(7.05, 0.28, 0.22, 0, 0.17, 2.15 - 0.43 + 0.24, glow());
  let q = 1, goal = 1, open = 0;
  const place = () => { charge.visible = q > 0.01; charge.scale.y = Math.max(0.01, 4.4 * q); charge.position.set(x, 0.5 + 2.2 * q, z); wl.visible = open > 0; bl.visible = open > 0 && goal > 0.5; };
  place();
  kit.tag('电容：有电是 1，没电是 0', [0.12, 4.4, 1.9]); kit.tag('晶体管：开关', [0.0, -0.25, 2.2]);
  return {
    frame: { w: 10, h: 8.6, c: [0, 1.95, 0], az: 0.5, pol: 1.16, floor: -1.11 },
    api: { write(v) { goal = v; open = 1.7; kit.dirty(); } },
    tick(dt) { if (open <= 0) return false; open -= dt; if (open < 1.3) q += (goal - q) * Math.min(1, dt * 6); if (open <= 0) q = goal; place(); return true; },
  };
}

// ---------------------------------------------------------------- 线束：一束 8 × 8 = 64 根，亮点在着色器里跑
const L = 9;
function wires(kit, p) {
  const MAX = 2048, geo = new THREE.BoxGeometry(L, 0.036, 0.036);
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, c: { value: new THREE.Color(kit.color) }, b: { value: new THREE.Color(kit.side === 'a' ? '#4a6680' : '#8a624a') } },
    vertexShader: `attribute float seed; varying float vx, vs; varying vec3 vn;
      void main(){ vec4 q = instanceMatrix * vec4(position,1.); vx = q.x; vs = seed; vn = normal; gl_Position = projectionMatrix * modelViewMatrix * q; }`,
    fragmentShader: `uniform float t; uniform vec3 c, b; varying float vx, vs; varying vec3 vn;
      void main(){ float f = fract((vx + t) / 1.5 + vs), on = smoothstep(0., .03, f) * smoothstep(.30, .24, f); float l = .30 + .45 * max(0., vn.y) + .15 * max(0., vn.z);
        gl_FragColor = vec4(mix(b * l, c * (1.9 + vn.y), on), 1.); }`,
  });
  const mesh = kit.mesh(geo, m); kit.root.remove(mesh);
  const im = new THREE.InstancedMesh(geo, m, MAX); im.userData.own = true; im.userData.noShadow = true; im.frustumCulled = false; kit.add(im);
  const seed = new Float32Array(MAX); for (let i = 0; i < MAX; i++) seed[i] = (i * 0.6180339) % 1;
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
  const mx = new THREE.Matrix4(); let speed = 1;
  const update = (q) => {
    const n = Math.round(q.lines), nb = Math.ceil(n / 64), cols = 8, rows = Math.ceil(nb / cols), pt = 0.062, sp = 0.72;
    for (let i = 0; i < n; i++) {
      const b = Math.floor(i / 64), k = i % 64, bc = b % cols, br = Math.floor(b / cols), inRow = Math.min(cols, nb - br * cols);
      mx.setPosition(0, (br - (rows - 1) / 2) * sp + (Math.floor(k / 8) - 3.5) * pt, (bc - (inRow - 1) / 2) * sp + (k % 8 - 3.5) * pt); im.setMatrixAt(i, mx);
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; speed = 1.5 * Math.log2(1 + q.gbps); kit.dirty();
  };
  update(p);
  kit.box(3.2, 0.4, 7, -L / 2 - 1.5, -1.72, 0, named('subst', 3)); kit.box(2.4, 3, 5.9, -L / 2 - 1.2, 0, 0, named('plate', 3, { color: '#4d5a73', roughness: 0.28 }));
  if (kit.side === 'b') for (let i = 0; i < 17; i++) kit.box(2.4, 0.15, 5.9, L / 2 + 1.2, -1.42 + i * 0.178, 0, named(i ? (i % 2 ? 'dram' : 'dram2') : 'base', 3));
  else { kit.box(0.26, 3.6, 7, L / 2 + 0.13, 0, 0, named('mask', 3)); for (let i = 0; i < 4; i++) kit.box(0.34, 1.9, 1.3, L / 2 + 0.43, 0.35, -2.4 + i * 1.6, named('epoxy', 6)); }
  kit.tag('处理器', [-L / 2 - 1.2, 1.55, 1]); kit.tag(kit.side === 'a' ? '内存条' : 'HBM', [L / 2 + 0.7, 1.75, 1]);
  return { frame: { w: 18.4, h: 8.8, c: [0, 0, 0], az: 0.5, pol: 1.05, floor: -1.95 }, update, tick(dt) { m.uniforms.t.value -= dt * speed; return true; } };
}

// ---------------------------------------------------------------- 2048 根线铺平，两边同一比例（单位 cm）
function lay(kit) {
  const a = kit.side === 'a', w = (a ? routeWidth(HBM4.lines, PCB_PITCH) : HBM_EDGE) / 10, n = a ? 256 : 40;
  const im = (len, x, y) => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(len, 0.05, w / n * 0.5), new THREE.MeshPhysicalMaterial({ color: a ? '#5aa2ff' : '#ff8a45', metalness: 0.7, roughness: 0.3, emissive: a ? '#0d3a78' : '#7a2c05', emissiveIntensity: 0.8 }), n), mx = new THREE.Matrix4();
    m.userData.own = true; m.frustumCulled = false; for (let i = 0; i < n; i++) { mx.setPosition(x, y, (i - (n - 1) / 2) * w / n); m.setMatrixAt(i, mx); } kit.add(m);
  };
  if (a) {
    kit.box(24.4, 0.16, 30.5, 0, -0.1, 0, named('mask', 1.5));
    for (const [x, z, sx, sz, h, mt] of [[-5, -5, 4.6, 5.2, 0.7, 'steel'], [7, -5, 0.7, 13.6, 0.9, 'black'], [8.4, -5, 0.7, 13.6, 0.9, 'black'], [-2, 7, 9, 0.8, 1, 'black'], [-2, 10, 9, 0.8, 1, 'black'], [8, 8, 3.4, 3.4, 0.9, 'alu_dark']]) kit.box(sx, h, sz, x, h / 2 - 0.02, z, named(mt, 3));
    im(7, 1.6, 0.12); kit.tag('一块标准主板，305 mm 长', [-10.5, 0, 14]); kit.tag('2048 根线，约 410 mm 宽', [1.6, 0.2, -19]);
  } else {
    kit.box(6, 0.16, 5.2, 0, -0.1, 0, named('subst', 3)); kit.box(4.8, 0.03, 3.7, 0, 0, 0, named('interposer', 3)); kit.box(2.4, 0.1, 3.3, -0.8, 0.06, 0, named('silicon', 3));
    kit.box(1.1, 0.1, 1.1, 1.35, 0.06, 0, named('epoxy', 6)); im(0.4, 0.6, 0.05);
    kit.tag('处理器', [-0.9, 0.15, -1.2]); kit.tag('2048 根线，11 mm 宽', [0.6, 0.1, 0.5]);
  }
  return { frame: { w: 44, h: 42, c: [0, 0, 0], az: 0.55, pol: 0.72, floor: -0.2 } };
}

// ---------------------------------------------------------------- 存储阵列
const GX = 32, GZ = 14; export const GN = GX * GZ;
function grid(kit) {
  const on = new THREE.Color(kit.color).multiplyScalar(1.5), off = new THREE.Color('#5a6675');
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.29, 0.34, 0.29), dress(new THREE.MeshPhysicalMaterial({ roughness: 0.28, metalness: 0.45, clearcoat: 0.4 }), {}), GN);
  im.castShadow = im.receiveShadow = true; im.userData.own = true; im.frustumCulled = false; kit.add(im);
  const mx = new THREE.Matrix4(), pos = (i) => [(i % GX - (GX - 1) / 2) * 0.38, 0, (Math.floor(i / GX) - (GZ - 1) / 2) * 0.38], lit = new Uint8Array(GN);
  const set = (i, v) => { if (i < 0 || i >= GN) return; lit[i] = v; const q = pos(i); mx.setPosition(q[0], v ? 0.14 : 0, q[2]); im.setMatrixAt(i, mx); im.setColorAt(i, v ? on : off); };
  for (let i = 0; i < GN; i++) set(i, 0);
  kit.box(GX * 0.38 + 0.5, 0.3, GZ * 0.38 + 0.5, 0, -0.34, 0, named('alu_dark', 3));
  const head = kit.mesh(new THREE.ConeGeometry(0.24, 0.62, 28), new THREE.MeshStandardMaterial({ color: '#fff', emissive: kit.color, emissiveIntensity: 1.6 })); head.rotation.x = Math.PI; head.visible = false;
  const arcs = new THREE.Group(); kit.add(arcs);
  const arcM = new THREE.MeshBasicMaterial({ color: on.clone().multiplyScalar(1.1) }); arcM.userData.shared = true;
  const flush = () => { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; kit.dirty(); };
  flush();
  const lift = (a, b) => 0.6 + 0.1 * Math.hypot(a[0] - b[0], a[2] - b[2]);
  const api = {
    reset() { for (let i = 0; i < GN; i++) if (lit[i]) set(i, 0); head.visible = false; arcs.children.forEach((a) => a.geometry.dispose()); arcs.clear(); flush(); },
    fill(n) { for (let i = 0; i < GN; i++) { const v = i < n ? 1 : 0; if (lit[i] !== v) set(i, v); } const q = pos(Math.min(GN - 1, Math.max(0, Math.floor(n)))); head.visible = n > 0 && n < GN; head.position.set(q[0], 0.78, q[2]); flush(); },
    on(from, n) { for (let i = 0; i < n; i++) if (from + i < GN && !lit[from + i]) set(from + i, 1); flush(); },
    jump(from, to, u) { const a = pos(from), b = pos(to); head.visible = true; head.position.set(a[0] + (b[0] - a[0]) * u, 0.75 + lift(a, b) * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u); kit.dirty(); },
    arc(from, to) {
      const a = pos(from), b = pos(to), c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], 0.4, a[2]), new THREE.Vector3((a[0] + b[0]) / 2, 0.4 + lift(a, b) * 2, (a[2] + b[2]) / 2), new THREE.Vector3(b[0], 0.4, b[2]));
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 28, 0.03, 6), arcM); m.userData.own = m.userData.noShadow = true; arcs.add(m); kit.dirty();
    },
  };
  return { frame: { w: 14.8, h: 8.4, c: [0, 0.3, 0], az: 0.22, pol: 0.8, floor: -0.5 }, api };
}

export const productViews = {
  dimm: product('G_dimm', 3, { ...whole, c: [0, 0, -15], floor: 0 }, [['内存芯片', [31, 2.6, -24]], ['金手指：插进主板', [-34, 1.4, -1]]]),
  package: product('G_package', 5, { ...whole, c: [0, 0, 0], floor: -1.9 }, [['处理器', [0, 1.1, 2]], ['一颗 HBM', [18, 1.1, 14]]]),
  packageBig: product('G_package', 5, { w: 72, h: 50, az: 0.5, pol: 0.86, c: [0, 0, 0], floor: -1.9 }, [['处理器', [0, 1.1, 2]], ['HBM', [18, 1.1, 14]], ['HBM', [-18, 1.1, 14]]]),
  dieDdr: product('G_dieddr', 14, { ...die, c: [0, 0, 0] }, [['一个 bank', [-2.4, 0.08, 2.6]], ['接线点', [1.7, 0.05, 0.16]]]),
  dieHbm: product('G_diehbm', 14, { ...die, c: [0, 0, 0] }, [['一个 bank', [-3.7, 0.08, 3.6]], ['一排排铜柱', [2.4, 0.08, 0.2]]]),
  chipCut: product('G_chipcut', 60, { ...cut, c: [0, 0.42, -0.5], floor: -0.27 }, [['只有一片芯片', [-0.4, 0.42, 0]], ['焊球', [0.4, -0.09, -0.09]], ['黑色外壳', [1.2, 0.72, 0]]]),
  hbmCut: product('G_hbmcut', 60, { ...cut, c: [0, 0.36, -0.5], floor: -0.03 }, [['16 片存储芯片', [0.6, 0.55, 0]], ['铜柱', [-1.03, 0.30, 0]], ['底座', [0.9, 0.03, 0]]]),
  cells, wires, lay, grid,
};
