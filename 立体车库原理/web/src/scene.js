// three.js 这一层：把车库模块描述的物体画出来，并按动作原语播放动画。
// 车库模块不直接 import three，而是通过这里的 Ctx 搭场景，所以调度逻辑能在 node 里单独自检。
// 坐标约定和车库模块一样：x 右、y 上、z 朝向观众；朝向角绕 +y 转。
import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { posesAt, stepDuration, stadiumPoint, smooth } from './motion.js';
import { carIdx } from './garages/base.js';

import * as K from './garages/parts3d.js';
import carBin from './assets/car.mesh';

// 常见的车漆：白、银、黑、深蓝、枣红、香槟、墨绿、深灰
export const CAR_COLORS = ['#e9ebea', '#aeb4b9', '#15171a', '#1d3a5f', '#6d1a20', '#b7a98a', '#23402f', '#53595f'];

// ---- 材质：颜色写在顶点上，一类材质一份 ----
const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
const MATS = {
  paint: M({ roughness: 0.55, metalness: 0.15 }),
  metal: M({ roughness: 0.38, metalness: 0.75 }),
  matte: M({ roughness: 0.95, metalness: 0 }),
};

// ---- 形状 → 几何体 ----
const BOX = new THREE.BoxGeometry(1, 1, 1);
const cylCache = new Map();
const unitCyl = (seg) => {                                     // 沿 +y 从 0 到 1
  if (!cylCache.has(seg)) cylCache.set(seg, new THREE.CylinderGeometry(1, 1, 1, seg).translate(0, 0.5, 0));
  return cylCache.get(seg);
};
const UP = new THREE.Vector3(0, 1, 0), tmpC = new THREE.Color();
const alongAxis = (pos, axis, sx, sz) => {
  const v = new THREE.Vector3(...axis), len = v.length();
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromUnitVectors(UP, v.normalize()), new THREE.Vector3(sx, len, sz));
};
function shapeGeometry(s) {
  let g, color, cls;
  if (s[0] === 'box') {
    const [, pos, size, , , rot] = s; [color, cls] = [s[3], s[4]];
    g = BOX.toNonIndexed().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...size.map((v) => Math.max(v, 1e-4)))));
  } else if (s[0] === 'cyl') {
    [color, cls] = [s[4], s[5]];
    g = unitCyl(s[3] < 0.04 ? 8 : s[3] < 0.2 ? 18 : 40).toNonIndexed().applyMatrix4(alongAxis(s[1], s[2], s[3], s[3]));
  } else if (s[0] === 'ring') {
    [color, cls] = [s[5], s[6]];
    const [ro, ri] = [s[3], s[4]];
    g = new THREE.LatheGeometry([[ri, 0], [ro, 0], [ro, 0], [ro, 1], [ro, 1], [ri, 1], [ri, 1], [ri, 0]].map(([x, y]) => new THREE.Vector2(x, y)), ro > 0.5 ? 56 : 24)
      .toNonIndexed().applyMatrix4(alongAxis(s[1], s[2], 1, 1));
    g.computeVertexNormals();
  }
  g.deleteAttribute('uv');
  tmpC.setRGB(...color, THREE.SRGBColorSpace);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tmpC.toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return [cls || 'paint', g];
}

// 一串形状合并成每类材质一个网格（一块车板上百个小件也只要两三次绘制）
function meshesOf(shapes) {
  const by = {};
  for (const s of shapes) if (s[0] !== 'label') { const [cls, g] = shapeGeometry(s); (by[cls] ||= []).push(g); }
  return Object.entries(by).map(([cls, gs]) => {
    const m = new THREE.Mesh(mergeGeometries(gs), MATS[cls]);
    m.castShadow = m.receiveShadow = true;
    return m;
  });
}

// ---- 轿车：汽车模拟器那辆老式三厢车减面后的外壳（tools/pack_car.mjs 生成），车头朝 -z ----
const CAR = (() => {
  const u = carBin, buf = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength), hl = new DataView(buf).getUint32(0, true), base = 4 + hl;
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), out = {};
  for (const g of h.groups) {
    const geo = new THREE.BufferGeometry(), q = new Int16Array(buf, base + g.pos, g.nv * 3), p = new Float32Array(g.nv * 3), c8 = new Uint8Array(buf, base + g.col, g.nv * 3), c = new Float32Array(g.nv * 3);
    for (let i = 0; i < p.length; i++) p[i] = q[i] * h.scale;
    for (let i = 0; i < g.nv; i++) tmpC.setRGB(c8[i * 3] / 255, c8[i * 3 + 1] / 255, c8[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(c, i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, base + g.nor, g.nv * 3), 3, true));
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, base + g.idx, g.ni), 1));
    out[g.name] = geo;
  }
  return out;
})();
// 车轮：轮胎、钢圈、一圈孔、中心盖
CAR.wheel = (() => {
  const out = [], R = 0.298;
  for (const z of [-1.302, 1.302]) for (const s of [-1, 1]) {
    const x = s * 0.625, X = (d) => [x + s * d, R, z];
    out.push(['ring', X(0), [s * 0.185, 0, 0], R, 0.18, [0.06, 0.06, 0.065], 'metal'], ['cyl', X(0.1), [s * 0.055, 0, 0], 0.182, [0.72, 0.74, 0.76], 'metal'], ['cyl', X(0.15), [s * 0.02, 0, 0], 0.03, [0.08, 0.08, 0.09], 'metal']);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; out.push(['cyl', [x + s * 0.15, R + 0.13 * Math.sin(a), z + 0.13 * Math.cos(a)], [s * 0.007, 0, 0], 0.016, [0.07, 0.07, 0.08], 'metal']); }
  }
  return meshesOf(out)[0].geometry;
})();
const CAR_GLASS = new THREE.MeshStandardMaterial({ color: 0x10171d, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide });
const CAR_MISC = M({ roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide });

function labelEl(text, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  return el;
}

// 一辆车只建一次模板（每种颜色一个），之后克隆，几何体和材质共享
const carTemplates = new Map();
const palletCache = new Map();
function carTemplate(idx) {
  const k = (idx - 1) % CAR_COLORS.length;
  if (!carTemplates.has(k)) {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: CAR_COLORS[k], roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide });
    for (const [n, m] of [['paint', paint], ['glass', CAR_GLASS], ['misc', CAR_MISC], ['wheel', CAR_MISC]]) {
      const o = new THREE.Mesh(CAR[n], m); o.castShadow = n !== 'glass'; o.receiveShadow = true; g.add(o);
    }
    carTemplates.set(k, g);
  }
  return carTemplates.get(k);
}

function addShapes(group, shapes) {
  for (const m of meshesOf(shapes)) group.add(m);
  for (const s of shapes) if (s[0] === 'label') {
    const l = new CSS2DObject(labelEl(s[2], 'lbl boxed'));
    l.position.set(...s[1]);
    group.add(l);
  }
}

// 移除节点时把 CSS2D 标签的 DOM 也删掉（CSS2DRenderer 只在直接移除标签本身时才会删）
function dropNode(o) {
  o.traverse((c) => { if (c.element && c.element.parentNode) c.element.parentNode.removeChild(c.element); });
  o.removeFromParent();
}

class Part {
  constructor(node, anchor, heading = 0) {
    this.node = node;
    this.setPose(anchor, heading);
  }
  setPose(anchor, heading) {
    this.anchor = [...anchor];
    this.heading = heading;
    this.node.position.set(...anchor);
    this.node.rotation.y = THREE.MathUtils.degToRad(heading);
    if (this.links) for (const f of this.links) f(anchor);       // 跟着它动的链条、链轮、配重
  }
}

export class Ctx {
  constructor(scene) {
    this.scene = scene;
    this.newRoot();
  }

  newRoot() {
    this.root = new THREE.Group();
    this.staticRoot = new THREE.Group();
    this.root.add(this.staticRoot);
    this.scene.add(this.root);
    this.parts = {};
    this.tags = {};
    this.hl = null;
    this.stat = []; this.flat = [];                            // 不动的件先攒着，finish() 里一次合并
    this.loopLinks = []; this.phase = 0; this.lamps = null;
  }

  // ---- 静态物体 ----
  box(pos, size, color = K.C.steel, cls, rot) { this.stat.push(['box', pos, size, color, cls, rot]); }
  cyl(pos, axis, radius, color = K.C.steel, cls) { this.stat.push(['cyl', pos, axis, radius, color, cls]); }
  add(...lists) { for (const l of lists) this.stat.push(...l); }
  text(pos, txt, height = 13) {
    const el = labelEl(txt, 'lbl plain');
    el.style.fontSize = `${height + 1}px`;
    const l = new CSS2DObject(el);
    l.position.set(...pos);
    this.root.add(l);
    return l;
  }
  // 车库下面的混凝土地坪：一格一格的，中间是伸缩缝
  ground(cx, cz, sx, sz) {
    const n = Math.round(sx / 4), m = Math.round(sz / 4);
    this.flat.push(['box', [cx, -0.075, cz], [sx + 0.24, 0.07, sz + 0.24], [0.40, 0.40, 0.39], 'matte']);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const v = 0.60 + 0.035 * Math.sin(i * 12.9 + j * 78.2);
      this.flat.push(['box', [cx - sx / 2 + (i + 0.5) * sx / n, -0.06, cz - sz / 2 + (j + 0.5) * sz / m], [sx / n - 0.03, 0.1, sz / m - 0.03], [v, v, v * 0.975], 'matte']);
    }
  }
  driveway(x, z0, z1, w = 2.6) {
    const F = (p, s, c, rot) => this.flat.push(['box', p, s, c, 'matte', rot]);
    const zc = (z0 + z1) / 2, L = Math.abs(z1 - z0), W = [0.90, 0.90, 0.86], zm = Math.max(z0, z1);
    F([x, -0.005, zc], [w, 0.02, L], [0.25, 0.25, 0.27]);
    for (const s of [-1, 1]) F([x + s * (w / 2 - 0.1), 0.007, zc], [0.1, 0.006, L - 0.2], W);
    const n = Math.max(1, Math.round(w / 3));                  // 每条车道一个指向车库的箭头
    for (let i = 0; i < n; i++) {
      const ax = x + (i - (n - 1) / 2) * w / n, az = zm - 2.6;
      F([ax, 0.007, az + 0.5], [0.12, 0.006, 1.3], W);
      for (const s of [-1, 1]) F([ax + s * 0.17, 0.007, az - 0.18], [0.11, 0.006, 0.62], W, [0, s * 0.62, 0]);
    }
    F([x, 0.008, Math.min(z0, z1) + 0.55], [w - 0.3, 0.006, 0.16], [0.93, 0.72, 0.1]);     // 停止线
  }
  // 出入口：操作箱、防撞柱、红绿灯（设备在动 = 红，车可以走 = 绿）
  entrance(x, z, w = 2.6) {
    const xs = x + w / 2 + 0.55;
    this.add(K.kiosk(xs, z), K.bollard(xs - 0.25, z + 0.7), K.bollard(xs + 0.35, z + 0.7), K.bollard(x - w / 2 - 0.35, z + 0.4));
    const px = x - w / 2 - 0.45;
    this.cyl([px, 0, z], [0, 2.5, 0], 0.045, K.C.galv, 'metal');
    this.box([px, 2.6, z], [0.26, 0.62, 0.18], K.C.black);
    const lamp = (y, c) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 12), new THREE.MeshStandardMaterial({ color: c, emissive: c, roughness: 0.4 }));
      m.position.set(px, y, z + 0.08); m.scale.z = 0.4; this.root.add(m); return m.material;
    };
    this.lamps = { red: lamp(2.74, 0xff2a1a), green: lamp(2.46, 0x18d860) };
    this.signal(true);
  }
  // 车库外面一圈围栏：左右两侧和后面；z1 给 null 时两侧只围到后半段
  site(x0, x1, z0, z1) {
    const zz = z1 ?? z0 + 5;
    this.add(K.fence([x0, z0], [x1, z0]), K.fence([x0, z0], [x0, zz]), K.fence([x1, z0], [x1, zz]));
  }
  signal(go) {
    if (!this.lamps) return;
    this.lamps.red.emissiveIntensity = go ? 0.02 : 1.6; this.lamps.green.emissiveIntensity = go ? 1.6 : 0.02;
    this.lamps.red.color.setHex(go ? 0x3a0f0c : 0xff2a1a); this.lamps.green.color.setHex(go ? 0x18d860 : 0x0c2f18);
  }

  // ---- 可动物体 ----
  part(name, pos, shapes, heading = 0) {
    const node = new THREE.Group();
    node.name = name;
    addShapes(node, shapes);
    this.root.add(node);
    this.parts[name] = new Part(node, pos, heading);
    return this.parts[name];
  }

  pallet(name, pos, { w = 2.5, d = 4.8, tag = null, heading = 0, extra = [] } = {}) {
    const key = JSON.stringify([w, d, extra]);
    if (!palletCache.has(key)) palletCache.set(key, meshesOf([...K.pallet(w, d), ...extra]));
    const p = this.part(name, pos, tag ? [['label', [0, 0.15, d / 2 - 0.2], tag]] : [], heading);
    for (const m of palletCache.get(key)) p.node.add(m.clone());
    return p;
  }

  // 跟着某个可动物体动的件：place(它的位置) 返回 {pos, rx, ry, rz, sy}
  linked(name, shapes, place) {
    const node = new THREE.Group(), p = this.parts[name];
    addShapes(node, shapes);
    this.root.add(node);
    const f = (a) => { const q = place(a); node.position.set(...q.pos); node.rotation.set(q.rx || 0, q.ry || 0, q.rz || 0); node.scale.set(1, q.sy || 1, 1); };
    (p.links ||= []).push(f); f(p.anchor);
    return node;
  }

  // 提升机构：物体 name 用几根链条（或钢丝绳）吊在高度 top 的链轮上。物体升降时链条变长变短、链轮转；
  // 物体横移时整套跟着走。at = 吊点 [[dx, dz], ...]，frame = 跟着横移的机架外形（坐标相对吊点平面中心）
  hoist(name, { top, at, frame = [], r = 0.12, drop = 0.05, rope = false }) {
    if (frame.length) this.linked(name, frame, ([x, , z]) => ({ pos: [x, top, z] }));
    for (const [dx, dz] of at) {
      this.linked(name, rope ? [['ring', [-0.03, 0, 0], [0.06, 0, 0], r, r * 0.6, K.C.dark], ['cyl', [-0.04, 0, 0], [0.08, 0, 0], r * 0.3, K.C.bare, 'metal'],
        ...[0, 1, 2].map((i) => ['box', [0, 0, 0], [0.03, r * 1.5, r * 0.22], K.C.bare, 'metal', [i * Math.PI / 3, 0, 0]])] : K.sprocket(r),
      ([x, y, z]) => ({ pos: [x + dx, top, z + dz], rx: y / r }));
      const link = rope ? [-0.014, 0.014].map((o) => ['cyl', [o, -1, 0], [0, 1, 0], 0.007, K.C.dark, 'metal'])
        : [['box', [0, -0.5, 0], [0.012, 1, 0.034], K.C.dark, 'metal'], ['box', [-0.013, -0.5, 0], [0.006, 1, 0.022], K.C.bare, 'metal'], ['box', [0.013, -0.5, 0], [0.006, 1, 0.022], K.C.bare, 'metal']];
      this.linked(name, link, ([x, y, z]) => ({ pos: [x + dx, top, z + dz + r], sy: Math.max(0.02, top - y - drop) }));
    }
  }

  // 垂直循环的大链条和上下两个大链轮：phase = 链条走过的长度
  bigChain(path, len, zs, wheel) {
    const n = Math.round(len / 0.2 / 2) * 2, link = meshesOf([['box', [0, 0, 0], [0.19, 0.11, 0.05], [0.2, 0.21, 0.22], 'metal'], ['cyl', [0.1, 0, -0.045], [0, 0, 0.09], 0.032, K.C.bare, 'metal']])[0];
    const inst = zs.map((z) => { const m = new THREE.InstancedMesh(link.geometry, link.material, n); m.castShadow = true; m.frustumCulled = false; this.root.add(m); return [z, m]; });
    const wheels = [];
    for (const z of zs) for (const s of [-1, 1]) {
      const g = new THREE.Group(); addShapes(g, wheel); g.position.set(path.cx, path.cy + s * path.h / 2, z); this.root.add(g); wheels.push(g);
    }
    const mtx = new THREE.Matrix4(), f = (ph) => {
      for (const [z, m] of inst) {
        for (let i = 0; i < n; i++) {
          const a = stadiumPoint(path, i * len / n + ph), b = stadiumPoint(path, i * len / n + ph + 0.02);
          mtx.makeRotationZ(Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(a[0], a[1], z);
          m.setMatrixAt(i, mtx);
        }
        m.instanceMatrix.needsUpdate = true;
      }
      for (const w of wheels) w.rotation.z = ph / path.r;
    };
    this.loopLinks.push(f); f(this.phase);
  }

  car(name, pos, idx, heading = 0) {
    const node = carTemplate(idx).clone();
    node.name = name;
    this.root.add(node);
    this.parts[name] = new Part(node, pos, heading);
    return this.parts[name];
  }

  spawnCar(a) {
    if (this.parts[a.name]) {          // 司机视角下车已经提前开到入口等着了，这里只校正位置
      this.parts[a.name].setPose(a.pos, a.heading || 0);
      return;
    }
    this.car(a.name, a.pos, carIdx(a.name), a.heading || 0);
  }

  // ---- 司机视角用：车牌标签、高亮框 ----
  tag(name, text, replace = true) {
    const old = this.tags[name];
    if (old && old.parent) {
      if (!replace) return old;
      dropNode(old);
    }
    if (!this.parts[name]) return null;
    const l = new CSS2DObject(labelEl(text, 'lbl tag'));
    l.position.set(0, 2.0, 0);
    this.parts[name].node.add(l);
    this.tags[name] = l;
    return l;
  }

  highlight({ pos = null, follow = null, size = [2.9, 2.0, 5.4] } = {}) {
    this.clearHighlight();
    const m = new THREE.MeshBasicMaterial({ color: 0xffcc1a, transparent: true, opacity: 0.35, depthWrite: false });
    const hl = new THREE.Mesh(BOX, m);
    hl.scale.set(...size);
    if (follow && this.parts[follow]) {
      hl.position.set(0, size[1] / 2, 0);
      this.parts[follow].node.add(hl);
    } else {
      hl.position.set(pos[0], pos[1] + size[1] / 2, pos[2]);
      this.root.add(hl);
    }
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(BOX), new THREE.LineBasicMaterial({ color: 0xe0a000 }));
    hl.add(edges);
    this.hl = hl;
  }

  clearHighlight() {
    if (this.hl) { this.hl.material.dispose(); dropNode(this.hl); }
    this.hl = null;
  }

  pulse(t) {
    if (this.hl) this.hl.material.opacity = 0.25 + 0.2 * Math.sin(t * 5);
  }

  remove(name) {
    delete this.tags[name];
    const p = this.parts[name];
    delete this.parts[name];
    if (p) dropNode(p.node);
  }

  // 场景搭完后调用：把不动的件按材质合并成少数几块，渲染更快
  finish() {
    for (const m of meshesOf(this.flat)) { m.castShadow = false; this.staticRoot.add(m); }
    for (const m of meshesOf(this.stat)) this.staticRoot.add(m);
    this.stat = []; this.flat = [];
  }

  clear() {
    this.clearHighlight();
    this.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    dropNode(this.root);
    this.newRoot();
  }

  // 场景的包围盒（定阴影范围用）
  bounds() {
    return new THREE.Box3().setFromObject(this.root);
  }

  // 播放一步：tick() 每帧调用一次，返回 true 表示这一步放完了
  play(step) {
    for (const a of step.actions) if (a.op === 'spawn') this.spawnCar(a);
    const names = new Set();
    for (const a of step.actions) {
      for (const n of a.names || []) names.add(n);
      for (const [ns] of a.items || []) for (const n of ns) names.add(n);
    }
    const start = {};
    for (const n of names) if (this.parts[n]) start[n] = [this.parts[n].anchor, this.parts[n].heading];
    const T = stepDuration(step);
    let tau = 0;
    const turnLoop = step.actions.find((a) => a.op === 'loop'), phase0 = this.phase;
    // 红绿灯：这一步里只有车自己在开 → 绿；有设备在动 → 红；没有动作就不变
    if (names.size) this.signal([...names].every((n) => n.startsWith('car')));
    const done = () => {
      if (turnLoop) this.phase = phase0 + turnLoop.ds;
      this.signal(true);                                       // 设备停下来了，车可以走
      for (const a of step.actions) if (a.op === 'remove') this.remove(a.name);
    };
    if (T <= 0) { done(); return { tick: () => true, get tau() { return 0; } }; }
    const self = this;
    return {
      get tau() { return tau; },
      tick(simDt) {
        tau = Math.min(T, tau + simDt);
        const p = posesAt(start, step, tau);
        for (const n of Object.keys(p)) if (self.parts[n]) self.parts[n].setPose(p[n][0], p[n][1]);
        if (turnLoop) for (const f of self.loopLinks) f(phase0 + turnLoop.ds * smooth(tau / turnLoop.t));
        if (tau >= T) { done(); return true; }
        return false;
      },
    };
  }
}
