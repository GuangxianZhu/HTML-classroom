// 工厂窗口：机台（Blender 模型 + 动作），以及晶圆弯曲、良率小方块
import * as THREE from 'three';
import { named } from './look.js';
import { model, find } from './views_product.js';
import { bow, BREAK_T, WAFER_T } from './core.js';

// ---------------------------------------------------------------- 刻蚀腔：等离子体在“刻”和“护”之间换颜色
function etch(kit, p0) {
  const o = model(kit, 'M_etch', 0.12), glow = find(o, 'etch_glow'), pl = find(o, 'etch_plasma');
  glow.visible = false;
  const cE = new THREE.Color('#8f7bff'), cG = new THREE.Color('#ff8a4a'), col = cE.clone();
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: col }, k: { value: 1 } },
    vertexShader: 'varying vec3 n, v; varying float y; void main(){ vec4 m = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); y = position.y; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n, v; varying float y; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(c * f * k * .42, 1.); }' });
  [[150, 96, 4], [118, 74, 0], [80, 50, -4]].forEach(([r, h, y]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), gm); m.scale.set(r, h, r); m.position.y = y - 18; m.userData.own = m.userData.noShadow = true; pl.add(m); });
  gm.userData.shared = true;
  const li = new THREE.PointLight('#8f7bff', 6e4, 900, 2); li.position.y = -30; pl.add(li);
  kit.tag('线圈：把气体点成等离子体', [150, 236, 118]); kit.tag('晶圆', [20, 80, 120]); const t2 = kit.tag('', [40, 172, 60], 'val');
  let t = 0, p = p0;
  return { frame: { w: 640, h: 560, c: [0, 165, 0], az: 0.42, pol: 1.02, floor: -34 }, update(q) { p = q; },
    tick(dt) {
      t += dt; const T = 2.6, etching = p.protect === false || (t % T) < T * 0.6; col.lerp(etching ? cE : cG, 1 - Math.exp(-dt * 9)); li.color.copy(col); gm.uniforms.k.value = 1 + 0.06 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37);
      t2.set(etching ? '刻：往下挖一点' : '护：给孔壁糊一层膜'); return true;
    } };
}

function plate(kit) {
  const o = model(kit, 'M_plate', 0.12), h = find(o, 'plate_head'), y0 = h.position.y, N = 260, pos = new Float32Array(N * 3), sd = [];
  for (let i = 0; i < N; i++) sd.push([Math.sqrt((i * 0.6180339) % 1) * 135, (i * 2.399963), (i * 0.7548776) % 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color('#ff9a55').multiplyScalar(2.2), size: 4.2, transparent: true, opacity: 0.95, depthWrite: false })); pts.userData.own = pts.userData.noShadow = true; pts.frustumCulled = false; kit.add(pts);
  kit.tag('晶圆，正面朝下', [60, 178, 142]); kit.tag('铜离子往上走', [0, 118, 40]); kit.tag('铜阳极', [-60, 46, 44]);
  let t = 0;
  return { frame: { w: 640, h: 560, c: [0, 150, 0], az: 0.38, pol: 1.08, floor: -64 }, tick(dt) {
    t += dt; h.rotation.y += dt * 1.6; h.position.y = y0 + Math.sin(t * 0.8) * 1.5;
    for (let i = 0; i < N; i++) { const u = (sd[i][2] + t * 0.16) % 1; pos[i * 3] = Math.cos(sd[i][1] + t * 0.1) * sd[i][0]; pos[i * 3 + 1] = 54 + u * 122; pos[i * 3 + 2] = Math.sin(sd[i][1] + t * 0.1) * sd[i][0]; }
    g.attributes.position.needsUpdate = true; return true;
  } };
}

function grind(kit, p0) {
  const o = model(kit, 'M_grind', 0.12), w = find(o, 'grind_wheel'), c = find(o, 'grind_chuck'), wf = find(o, 'grind_wafer'), wy = w.position.y;
  // 磨屑水：贴着砂轮甩出去的小水滴
  const N = 160, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfe6f5', size: 3.2, transparent: true, opacity: 0.75, depthWrite: false })); pts.userData.own = pts.userData.noShadow = true; pts.frustumCulled = false; kit.add(pts);
  kit.tag('砂轮', [142, 28, 150]); kit.tag('晶圆', [-80, 5, 60]); kit.tag('载片', [-118, 0, 96]); kit.tag('测厚探头', [-200, 40, -30]);
  let t = 0, u = 1;
  const update = (p) => { u = Math.max(0.12, (p.T ?? WAFER_T) / WAFER_T); wf.scale.y = 1; };
  update(p0);
  return { frame: { w: 700, h: 560, c: [40, 90, 0], az: -0.35, pol: 0.98, floor: -106 }, update, tick(dt) {
    t += dt; w.rotation.y += dt * 14; c.rotation.y -= dt * 1.1; wf.scale.y += (u - wf.scale.y) * Math.min(1, dt * 5); w.position.y = wy + 3.2 * (wf.scale.y - 1) * 0.6;
    for (let i = 0; i < N; i++) { const a = i * 2.399 + t * 3, q = ((i * 0.618) % 1 + t * 1.7) % 1; pos[i * 3] = 142 + Math.cos(a) * (150 + q * 46); pos[i * 3 + 1] = 5 + 16 * q * (1 - q) * ((i % 5) / 2); pos[i * 3 + 2] = Math.sin(a) * (150 + q * 46); }
    g.attributes.position.needsUpdate = true; return true;
  } };
}

const DX = 12.8, DY = 11, DIES = [];
for (let i = -13; i <= 13; i++) for (let j = -15; j <= 15; j++) { const x = i * (DX + 0.6), y = j * (DY + 0.6); if (Math.hypot(Math.abs(x) + DX / 2, Math.abs(y) + DY / 2) < 146) DIES.push([x, y]); }
// 蛇形走位
const PATH = DIES.map((d, i) => i).sort((a, b) => DIES[a][1] - DIES[b][1] || (Math.round(DIES[a][1] / 11.6) % 2 ? DIES[b][0] - DIES[a][0] : DIES[a][0] - DIES[b][0]));

function probe(kit, p0) {
  const o = model(kit, 'M_probe', 0.12), st = find(o, 'probe_stage'), im = new THREE.InstancedMesh(new THREE.BoxGeometry(DX - 1, 0.24, DY - 1), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.88 }), DIES.length);
  im.userData.own = im.userData.noShadow = true; const mx = new THREE.Matrix4(), good = new THREE.Color('#2fbf7f'), bad = new THREE.Color('#ff4a3a'); st.add(im); im.frustumCulled = false;
  let n = 0, t = 0, p = p0.p ?? 0.95; const isBad = (i) => ((i * 73 + 11) % 100) / 100 >= p;
  const paint = () => { for (let k = 0; k < DIES.length; k++) { const i = PATH[k], [x, y] = DIES[i]; mx.makeTranslation(x, k < n ? -2.95 : -9, -y); im.setMatrixAt(k, mx); im.setColorAt(k, isBad(i) ? bad : good); } im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; };
  paint(); n = 60; paint();
  kit.tag('探针', [0, 8, 6]); kit.tag('探针卡', [70, 40, -60]); kit.tag('绿 = 好，红 = 坏', [-60, 0, 120]);
  return { frame: { w: 520, h: 400, c: [0, 20, 0], az: 0.3, pol: 0.86, floor: -136 }, update(q) { if (q.p !== p) { p = q.p; paint(); } },
    tick(dt) {
      t += dt; const S = 0.34; if (t > S) { t -= S; n++; if (n >= PATH.length) n = 0; paint(); }
      const a = DIES[PATH[Math.max(0, n - 1)]], b = DIES[PATH[n % PATH.length]], u = Math.min(1, t / S * 1.8), e = u * u * (3 - 2 * u);
      st.position.set(-(a[0] + (b[0] - a[0]) * e), -1.4 * Math.sin(Math.PI * Math.min(1, u)), a[1] + (b[1] - a[1]) * e); return true;
    } };
}

function bond(kit) {
  const o = model(kit, 'M_bond', 0.12), h = find(o, 'bond_head'), d = find(o, 'bond_die'); let t = 0;
  kit.tag('切好的存储芯片', [-240, 0, 90]); kit.tag('底座晶圆，正在往上叠', [215, 0, 120]); kit.tag('键合头', [0, 0, 0]).pos = h;
  const ease = (u) => u * u * (3 - 2 * u);
  return { frame: { w: 880, h: 560, c: [0, 90, 10], az: 0.34, pol: 0.98, floor: -64 }, tick(dt) {
    t = (t + dt) % 4.4; const x0 = -200, x1 = 200, up = 46; let x, y, on;
    if (t < 0.5) { x = x0; y = up * (1 - ease(t / 0.5)); on = false; } else if (t < 0.8) { x = x0; y = 0; on = t > 0.6; } else if (t < 1.2) { x = x0; y = up * ease((t - 0.8) / 0.4); on = true; }
    else if (t < 2.2) { x = x0 + (x1 - x0) * ease((t - 1.2)); y = up; on = true; } else if (t < 2.6) { x = x1; y = up * (1 - ease((t - 2.2) / 0.4)); on = true; } else if (t < 3.1) { x = x1; y = 0; on = t < 2.9; } else if (t < 3.4) { x = x1; y = up * ease((t - 3.1) / 0.3); on = false; } else { x = x1 + (x0 - x1) * ease(t - 3.4); y = up; on = false; }
    h.position.x = x; h.position.y = y; d.visible = on; return true;
  } };
}

function mold(kit, p0) {
  const o = model(kit, 'M_mold', 0.12), u = find(o, 'mold_upper'); let goal = p0.close ? 1 : 0, c = goal;
  const comp = new THREE.Mesh(new THREE.CylinderGeometry(155, 155, 1, 96), named('epoxy', 0.6)); comp.userData.own = true; comp.castShadow = comp.receiveShadow = true; kit.add(comp);
  kit.tag('上模，加热', [-150, 60, 200]); kit.tag('底座晶圆，上面站满小方块', [40, -6, 150]);
  return { frame: { w: 700, h: 560, c: [0, 120, 0], az: 0.42, pol: 1.24, floor: -116 }, update(p) { goal = p.close ? 1 : 0; kit.dirty(); },
    tick(dt) { const e = goal - c; if (Math.abs(e) < 1e-3 && u.userData.set) return false; u.userData.set = true; c += Math.sign(e) * Math.min(Math.abs(e), dt * 0.7); const s = c * c * (3 - 2 * c); u.position.y = 170 * (1 - s) + 4.2; comp.visible = c > 0.7 || p0.filled; const h = 0.3 + 4.8 * Math.max(0, (c - 0.7) / 0.3); comp.scale.y = h; comp.position.y = -8.2 + h / 2; return true; } };
}

function saw(kit) {
  const o = model(kit, 'M_saw', 0.12), b = find(o, 'saw_blade'), s = find(o, 'saw_stage'); let t = 0;
  const N = 90, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#d8ecf8', size: 1.6, transparent: true, opacity: 0.8, depthWrite: false })); pts.userData.own = pts.userData.noShadow = true; pts.frustumCulled = false; kit.add(pts);
  kit.tag('刀片', [0, 40, -2]); kit.tag('一颗颗 HBM', [-70, -4, 74]); kit.tag('蓝膜绷住，切开也不散', [90, -8, 132]);
  return { frame: { w: 440, h: 330, c: [0, 18, 0], az: 0.5, pol: 0.98, floor: -76 }, tick(dt) {
    t += dt; b.rotation.z -= dt * 26; const u = (t * 0.16) % 2, k = u < 1 ? u : 2 - u; s.position.x = (k - 0.5) * 230;
    for (let i = 0; i < N; i++) { const q = ((i * 0.618) % 1 + t * 2.2) % 1, a = -0.5 + (i % 9) / 9; pos[i * 3] = 6 + q * 62; pos[i * 3 + 1] = -4 + 60 * q * (0.9 - q) * ((i % 7) / 7); pos[i * 3 + 2] = -5.8 + a * q * 22; } g.attributes.position.needsUpdate = true; return true;
  } };
}

// ---------------------------------------------------------------- 晶圆磨薄以后的弯曲（弯曲夸张了）。carrier：粘在载片上
function waferTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#7d8798'; g.fillRect(0, 0, 1024, 1024);
  const k = 512 / 150; g.fillStyle = '#5d6c8a'; DIES.forEach(([x, y]) => { const X = 512 + (x - DX / 2) * k, Y = 512 + (y - DY / 2) * k; g.fillRect(X + 1, Y + 1, DX * k - 2, DY * k * 0.44); g.fillRect(X + 1, Y + DY * k * 0.56, DX * k - 2, DY * k * 0.42); });
  g.fillStyle = '#d08a5a'; DIES.forEach(([x, y]) => g.fillRect(512 + (x - DX * 0.42) * k, 512 + (y - 0.2) * k, DX * 0.84 * k, 1.6)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function bend(kit, p0) {
  const tex = waferTex(), m = named('wafer_die', 0.1, { color: '#ffffff', map: tex, side: THREE.DoubleSide, roughness: 0.16 }), em = named('silicon', 0.1), SEC = 14, G = [];
  const carrier = p0.carrier; m.userData.shared = false;
  for (let s = 0; s < SEC; s++) {                    // 14 块扇形，平时拼成整片，碎了就散开
    const a0 = s / SEC * Math.PI * 2, a1 = (s + 1) / SEC * Math.PI * 2, NR = 14, NA = 10, P = [], U = [], I = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const r = 150 * i / NR, a = a0 + (a1 - a0) * j / NA; P.push(r * Math.cos(a), 0, r * Math.sin(a)); U.push(0.5 + r * Math.cos(a) / 300, 0.5 + r * Math.sin(a) / 300); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const q = i * (NA + 1) + j; I.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const o = kit.mesh(g, m), am = (a0 + a1) / 2;
    // 边缘的厚度
    const eg = new THREE.BufferGeometry(), EP = new Float32Array((NA + 1) * 2 * 3), EI = []; for (let j = 0; j < NA; j++) { const q = j * 2; EI.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } eg.setAttribute('position', new THREE.BufferAttribute(EP, 3)); eg.setIndex(EI);
    const e = kit.mesh(eg, em); em.side = THREE.DoubleSide; G.push({ o, e, a0, a1, am, NA, NR });
  }
  if (carrier) { const c = kit.mesh(new THREE.CylinderGeometry(152, 152, 9, 128), named('glass', 0.1, { opacity: 0.55, color: '#a5cdd6' }), 0, -7, 0); c.castShadow = false; kit.mesh(new THREE.CylinderGeometry(150, 150, 1.6, 128), named('tape', 0.1), 0, -1.6, 0); }
  else for (const x of [-150, 150]) for (const z of [-34, 34]) { kit.mesh(new THREE.CylinderGeometry(5, 7, 60, 24), named('ceramic_w', 1), x * 0.8, -33, z); }
  let T = p0.T, broke = 0, goal = 0, cur = carrier ? 0 : bow(T);
  const put = () => {
    const th = Math.max(0.5, T / WAFER_T * 6);
    G.forEach((q, k) => {
      const p = q.o.geometry.attributes.position, f = broke, dx = Math.cos(q.am) * 26 * f * (0.5 + (k * 7 % 5) / 5), dz = Math.sin(q.am) * 26 * f * (0.5 + (k * 7 % 5) / 5), dy = -f * (30 + (k * 11 % 7) * 1.5), tilt = f * (((k * 5) % 7) / 7 - 0.4) * 0.5;
      const Y = (r, a) => (carrier ? th : -cur * (r / 150) ** 2 * (0.72 + 0.5 * Math.cos(2 * a)) + th) + dy + tilt * (r - 75);
      for (let i = 0; i <= q.NR; i++) for (let j = 0; j <= q.NA; j++) { const r = 150 * i / q.NR, a = q.a0 + (q.a1 - q.a0) * j / q.NA; p.setXYZ(i * (q.NA + 1) + j, r * Math.cos(a) + dx, Y(r, a), r * Math.sin(a) + dz); }
      p.needsUpdate = true; q.o.geometry.computeVertexNormals();
      const e = q.e.geometry.attributes.position; for (let j = 0; j <= q.NA; j++) { const a = q.a0 + (q.a1 - q.a0) * j / q.NA, y = Y(150, a); e.setXYZ(j * 2, 150 * Math.cos(a) + dx, y, 150 * Math.sin(a) + dz); e.setXYZ(j * 2 + 1, 150 * Math.cos(a) + dx, y - th, 150 * Math.sin(a) + dz); } e.needsUpdate = true; q.e.geometry.computeVertexNormals();
    });
  };
  put(); kit.tag(carrier ? '粘在载片上' : '没有载片', [90, carrier ? 6 : 0, 110]);
  const update = (p) => { T = p.T; goal = !carrier && T < BREAK_T ? 1 : 0; kit.dirty(); };
  update(p0);
  return { frame: { w: 400, h: 290, c: [0, -14, 0], az: 0.4, pol: 1.12, floor: carrier ? -12 : -63 }, update, tick(dt) {
    const want = carrier ? 0 : bow(Math.max(T, BREAK_T)), a = Math.abs(want - cur) > 0.02 || Math.abs(goal - broke) > 0.002; if (!a && put.t === T) return false; put.t = T;
    cur += (want - cur) * Math.min(1, dt * 6); broke += (goal - broke) * Math.min(1, dt * (goal ? 7 : 10)); put(); return true; } };
}

// ---------------------------------------------------------------- 40 颗堆叠，坏片标红
function cubes(kit, p0) {
  const NX = 8, NZ = 5, M = NX * NZ, MAXN = 16, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshPhysicalMaterial({ roughness: 0.32, metalness: 0.4, clearcoat: 0.3 }), M * (MAXN + 1));
  im.userData.own = true; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; kit.add(im);
  const mx = new THREE.Matrix4(), cs = { base: '#2c66a8', a: '#6b7890', b: '#4b566b', bad: '#ff3a2a', dim: '#59443f', dim2: '#4a3936' }; for (const k in cs) cs[k] = new THREE.Color(cs[k]); cs.bad.multiplyScalar(1.9);
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; let ok = 0;
  const update = (p) => {
    let q = 0; ok = 0; const h = 0.115;
    for (let c = 0; c < M; c++) {
      const x = (c % NX - (NX - 1) / 2) * 1.75, z = (Math.floor(c / NX) - (NZ - 1) / 2) * 1.65; const badAt = []; for (let l = 0; l < p.n; l++) badAt.push(rnd(c * 31 + l * 7.3 + (p.seed || 0) * 97) >= p.good);
      const dead = badAt.some(Boolean); if (!dead) ok++;
      const put = (y, w, col) => { mx.makeScale(w, h * 0.86, w * 0.86); mx.setPosition(x, y, z); im.setMatrixAt(q, mx); im.setColorAt(q++, col); };
      put(h / 2, 1.28, dead ? cs.dim2 : cs.base); badAt.forEach((b, l) => put(h * (l + 1.5), 1.14, b ? cs.bad : dead ? (l % 2 ? cs.dim : cs.dim2) : l % 2 ? cs.a : cs.b));
    }
    im.count = q; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; if (p.onCount) p.onCount(ok, M); kit.dirty();
  };
  update(p0);
  return { frame: { w: 18, h: 11.6, c: [0, 0.7, 0], az: 0.42, pol: 0.92, floor: 0 }, update };
}

export const factoryViews = { etch, plate, grind, probe, bond, mold, saw, bend, cubes };
